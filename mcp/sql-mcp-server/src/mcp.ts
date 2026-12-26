import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { ListToolsRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import * as z from "zod";
import { unparsedSql, writeAudit, type StatementRecord } from "./audit.js";
import type { Boundary, PermissionTier } from "./config.js";
import type { Catalog, Database, QueryEngine, ReasonClass } from "./engine/database.js";
import { op } from "./oplog.js";
import { page, type Staff } from "./signin/broker.js";
import { answerDatabaseError, answerRefusal, type ToolAnswer } from "./tools/answer.js";
import { ABOVE_TIER, answerChange, CHANGE_DESCRIPTION, CHANGE_TOOLS, changeInputs, isObject, offered, ROWS_INPUT, validateChange, type ChangeTool } from "./tools/change.js";
import { answerListing, LIST_TABLES, LIST_TABLES_DESCRIPTION, listing, validateListTables } from "./tools/list-tables.js";
import { answerQuery, QUERY, queryDescription, validateQuery } from "./tools/query.js";
import { bypassesGrants, visibleObjects } from "./visibility.js";

export const SERVER_INFO = { name: "sql-mcp-server", version: "0.3.1" };

const UNSAFE_ACCOUNT = "Deployment misconfigured: Database account bypasses grants";

/** What the Tools need for one request to the MCP endpoint. */
export interface ToolContext {
  database: Database;
  boundary?: Boundary;
  /** The Deployment's origin, as Audit records name it. */
  deployment: string;
  /** The setting that names the Database account: HYPERDRIVE on Workers, DATABASE_URL on Azure. */
  connectionSetting: string;
  classify: (error: unknown) => ReasonClass;
  now: () => number;
  /** The Engine's half of the Query check and of Redaction; without it the query tool is not offered. */
  queryEngine?: () => Promise<QueryEngine>;
  rowLimit: number;
  redaction: boolean;
  /** The Engine's sentence the query tool's description adds, such as MS SQL Server's value limits. */
  querySentence?: string;
  /** Which of the Typed tools that change rows the Deployment offers. */
  tier: PermissionTier;
}

type CatalogRead = { catalog: Catalog } | { error: unknown };

/** One Tool, as the MCP endpoint offers, checks, runs and audits it. */
interface ToolSpec {
  description: string;
  inputSchema: Record<string, z.ZodType>;
  /**
   * Checks the inputs, which needs no Database: a Refusal's sentence, or the work to do once the
   * catalog is read. It runs before dispatch, so a valid call reads the catalog once, and again in
   * the handler on the SDK's arguments.
   */
  prepare(args: Record<string, unknown>): { ok: false; sentence: string } | { ok: true; run(catalog: Catalog, id: string): Promise<ToolAnswer> };
  /** The inputs the Audit record keeps, other than `request_text`. */
  inputs(args: Record<string, unknown>): Record<string, unknown>;
  /**
   * The SQL the Audit record keeps for this call, redacted when Redaction is on. Redaction
   * happens here, not in the Audit logger, because it needs the Engine's parser.
   */
  auditSql?(args: Record<string, unknown>, answer: ToolAnswer, faulted: boolean, id: string): Promise<{ statements?: StatementRecord[]; submittedSql?: string }>;
}

/** The Tools a Deployment offers. */
function toolSpecs(tools: ToolContext): Map<string, ToolSpec> {
  const specs = new Map<string, ToolSpec>([
    [
      LIST_TABLES,
      {
        description: LIST_TABLES_DESCRIPTION,
        inputSchema: { request_text: z.unknown().optional(), schema: z.unknown().optional() },
        prepare(args) {
          const valid = validateListTables(args);
          return valid.ok ? { ok: true, run: async (catalog) => answerListing(listing(catalog, tools.boundary, valid.schema)) } : valid;
        },
        // A schema name is an identifier, so Redaction keeps it; the Audit logger bounds it.
        inputs: (args) => ("schema" in args ? { schema: args.schema } : {}),
      },
    ],
  ]);
  const queryEngine = tools.queryEngine;
  if (queryEngine) {
    specs.set(QUERY, {
      description: queryDescription(tools.rowLimit, tools.querySentence),
      inputSchema: { request_text: z.unknown().optional(), sql: z.unknown().optional() },
      prepare(args) {
        const valid = validateQuery(args);
        if (!valid.ok) return valid;
        return {
          ok: true,
          run: async (catalog, id) =>
            answerQuery(valid.sql, {
              queryEngine: await queryEngine(),
              database: tools.database,
              visible: visibleObjects(catalog, tools.boundary),
              rowLimit: tools.rowLimit,
              classify: tools.classify,
              id,
            }),
        };
      },
      // A query's SQL is recorded as its Statement or submitted SQL instead.
      inputs: () => ({}),
      // The Statement it was sent as, or else the SQL as submitted, however the call was refused.
      async auditSql(args, answer, faulted, id) {
        const submitted = answer.submittedSql ?? (typeof args.sql === "string" && args.sql ? args.sql : undefined);
        // Whatever goes wrong while redacting, the Tool call still leaves its Audit record:
        // the SQL is then kept by its length only.
        const redact = async (sql: string) => {
          // After a fault in the Server's own work, the query engine is not loaded again within the same Tool call.
          if (faulted) return tools.redaction ? unparsedSql(sql) : sql;
          try {
            return (await queryEngine()).redact(sql, tools.redaction);
          } catch {
            // A fault in Redaction itself: the Operator is told, the SQL is kept by its length.
            op("server_fault", { path: "/mcp", tool: QUERY, id, step: "redaction" });
            return tools.redaction ? unparsedSql(sql) : sql;
          }
        };
        if (answer.statements?.length) {
          return { statements: await Promise.all(answer.statements.map(async (s) => ({ ...s, sql: await redact(s.sql) }))) };
        }
        return submitted === undefined ? {} : { submittedSql: await redact(submitted) };
      },
    });
  }
  for (const tool of CHANGE_TOOLS) {
    if (!offered(tool, tools.tier)) continue;
    specs.set(tool, {
      description: CHANGE_DESCRIPTION[tool],
      inputSchema: {
        request_text: z.unknown().optional(),
        schema: z.unknown().optional(),
        table: z.unknown().optional(),
        [ROWS_INPUT[tool]]: z.unknown().optional(),
      },
      prepare(args) {
        const valid = validateChange(tool, args);
        if (!valid.ok) return valid;
        return {
          ok: true,
          run: (catalog, id) => answerChange(tool, valid.change, catalog, { database: tools.database, boundary: tools.boundary, classify: tools.classify, id }),
        };
      },
      inputs: (args) => changeInputs(tool, args, tools.redaction),
      // Each Statement is kept as sent: its SQL is parameterised, so it carries no value.
      auditSql: async (_args, answer) => (answer.statements?.length ? { statements: answer.statements } : {}),
    });
  }
  return specs;
}

/** The answer to a Tool call sent alone whose inputs are not an object. */
const INPUTS_NOT_AN_OBJECT = "The Tool call's inputs must be an object naming each input.";

/** The answer to each request in a batch that holds a Tool call, other than a call above the tier. */
const BATCH_REFUSAL = "A batch that holds a Tool call is not accepted: send each request on its own.";

/** A `tools/call` naming a Typed tool that changes rows which this Deployment's tier does not offer. */
function aboveTier(body: unknown, specs: Map<string, ToolSpec>): { name: ChangeTool; id: unknown; args: Record<string, unknown> } | undefined {
  if (!isObject(body)) return undefined;
  const b = body as { method?: unknown; id?: unknown; params?: { name?: unknown; arguments?: Record<string, unknown> } };
  const name = b.params?.name;
  if (b.method !== "tools/call" || !CHANGE_TOOLS.some((t) => t === name) || specs.has(name as string)) return undefined;
  return { name: name as ChangeTool, id: b.id, args: argsOf(b.params?.arguments) };
}

/** The Tool a `tools/call` names, when it is one this Deployment offers. */
function toolCallOf(body: unknown, specs: Map<string, ToolSpec>): { name: string; spec: ToolSpec; id: unknown; args: Record<string, unknown>; notAnObject: boolean } | undefined {
  if (!isObject(body)) return undefined;
  const b = body as { method?: unknown; id?: unknown; params?: { name?: unknown; arguments?: unknown } };
  const spec = typeof b.params?.name === "string" ? specs.get(b.params.name) : undefined;
  if (b.method !== "tools/call" || !spec) return undefined;
  const given = b.params!.arguments;
  return { name: b.params!.name as string, spec, id: b.id, args: argsOf(given), notAnObject: given !== undefined && !isObject(given) };
}

/** A Tool call's inputs, or none when they are not an object. */
function argsOf(args: unknown): Record<string, unknown> {
  return isObject(args) ? args : {};
}

async function readCatalog(database: Database): Promise<CatalogRead> {
  try {
    return { catalog: await database.catalog() };
  } catch (error) {
    return { error };
  }
}

/**
 * Answers one MCP request with the SDK's web-standard transport, statelessly:
 * a fresh server and transport per request, no session ID, JSON responses rather than SSE.
 * The signed-in Staff member reaches tool handlers as `extra.authInfo.extra.staff`.
 * Without a Database there are no Tools, and `tools/list` answers an empty list.
 */
export async function handleMcp(request: Request, staff?: Staff, tools?: ToolContext, workerVersion?: string): Promise<Response> {
  // The deployed Worker's version id names the release that is running.
  const server = new McpServer(workerVersion ? { ...SERVER_INFO, version: SERVER_INFO.version + "+" + workerVersion } : SERVER_INFO);
  const body: unknown = await request
    .clone()
    .json()
    .catch(() => undefined);

  if (!tools || !staff) {
    server.server.registerCapabilities({ tools: {} });
    server.server.setRequestHandler(ListToolsRequestSchema, () => ({ tools: [] }));
  } else {
    const specs = toolSpecs(tools);
    const audit = async (name: string, spec: ToolSpec, args: Record<string, unknown>, id: string, started: number, answer: ToolAnswer, faulted = false) =>
      writeAudit({
        id, started, ended: tools.now(), deployment: tools.deployment, staff, requestText: args.request_text, tool: name,
        inputs: spec.inputs(args), outcome: answer.outcome, ...(spec.auditSql ? await spec.auditSql(args, answer, faulted, id) : {}),
      });

    // A Change tool above the tier is still a Tool call: it is refused and recorded here,
    // before anything reads the Database, though `tools/list` never offers it.
    const refuseAboveTier = async (above: NonNullable<ReturnType<typeof aboveTier>>) => {
      const id = crypto.randomUUID();
      const started = tools.now();
      const answer = answerRefusal("tier", ABOVE_TIER, id);
      await writeAudit({ id, started, ended: tools.now(), deployment: tools.deployment, staff, requestText: above.args.request_text, tool: above.name, inputs: changeInputs(above.name, above.args, tools.redaction), outcome: answer.outcome });
      return { jsonrpc: "2.0", id: above.id ?? null, result: answer.result };
    };
    const above = aboveTier(body, specs);
    if (above) return Response.json(await refuseAboveTier(above));
    // A batch that holds a Tool call is answered here, so that no call in it escapes the checks made below on a
    // single request: each call above the tier is refused and recorded as it is alone, every other Tool call is
    // refused and recorded as one to send on its own, and every other request is to be sent on its own.
    if (Array.isArray(body) && body.some((m) => (m as { method?: unknown } | null)?.method === "tools/call")) {
      const answers = [];
      for (const message of body as { id?: unknown }[]) {
        const refused = aboveTier(message, specs);
        const call = toolCallOf(message, specs);
        if (refused) answers.push(await refuseAboveTier(refused));
        else if (call) {
          const id = crypto.randomUUID();
          const answer = answerRefusal("invalid_input", BATCH_REFUSAL, id);
          await audit(call.name, call.spec, call.args, id, tools.now(), answer);
          answers.push({ jsonrpc: "2.0", id: message.id ?? null, result: answer.result });
        } else if (message && typeof message === "object" && "id" in message) answers.push({ jsonrpc: "2.0", id: message.id ?? null, error: { code: -32600, message: BATCH_REFUSAL } });
      }
      return Response.json(answers);
    }

    // The account check needs the catalog, and an unsafe account must answer with an HTTP 503,
    // which a tool handler cannot set. So a Tool call with valid inputs reads the catalog here,
    // once, and the handler uses that read.
    let read: CatalogRead | undefined;
    let readStarted: number | undefined;
    const call = toolCallOf(body, specs);
    // Inputs that are not an object are refused and recorded here, as in a batch: the MCP SDK would answer
    // them with a protocol error before any handler runs, and the Tool call would leave no Audit record.
    if (call?.notAnObject) {
      const id = crypto.randomUUID();
      const answer = answerRefusal("invalid_input", INPUTS_NOT_AN_OBJECT, id);
      await audit(call.name, call.spec, call.args, id, tools.now(), answer);
      return Response.json({ jsonrpc: "2.0", id: call.id ?? null, result: answer.result });
    }
    if (call && call.spec.prepare(call.args).ok) {
      const started = (readStarted = tools.now());
      read = await readCatalog(tools.database);
      if ("catalog" in read && bypassesGrants(read.catalog.flags)) {
        const id = crypto.randomUUID();
        const answer = answerRefusal("unsafe_account", UNSAFE_ACCOUNT, id);
        op("config_invalid", { variable: tools.connectionSetting, id });
        await audit(call.name, call.spec, call.args, id, started, answer);
        return page(answer.result.content[0]!.text, 503);
      }
    }

    for (const [name, spec] of specs) {
      server.registerTool(name, { description: spec.description, inputSchema: spec.inputSchema }, async (args: Record<string, unknown>) => {
        // A catalog read made before dispatch is part of this Tool call's time.
        const started = readStarted ?? tools.now();
        const id = crypto.randomUUID();
        let answer: ToolAnswer;
        let faulted = false;
        const prepared = spec.prepare(args);
        if (!prepared.ok) {
          answer = answerRefusal("invalid_input", prepared.sentence, id);
        } else {
          const r = read ?? (await readCatalog(tools.database));
          if ("error" in r) {
            answer = answerDatabaseError(tools.classify(r.error), id);
          } else if (bypassesGrants(r.catalog.flags)) {
            op("config_invalid", { variable: tools.connectionSetting, id });
            answer = answerRefusal("unsafe_account", UNSAFE_ACCOUNT, id);
          } else {
            try {
              answer = await prepared.run(r.catalog, id);
            } catch {
              // A fault in the Server's own work, such as the parser failing to load, still ends the
              // Tool call with an Audit record. The line names no detail, which can carry paths.
              op("server_fault", { path: "/mcp", tool: name, id });
              faulted = true;
              answer = answerDatabaseError("other", id);
            }
          }
        }
        await audit(name, spec, args, id, started, answer, faulted);
        return answer.result;
      });
    }
  }

  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  await server.connect(transport);
  // The access token itself is not passed on: nothing after the Sign-in broker needs it.
  return transport.handleRequest(request, {
    ...(body === undefined ? {} : { parsedBody: body }),
    ...(staff ? { authInfo: { token: "", clientId: "", scopes: [], extra: { staff } } } : {}),
  });
}
