import { mkdtempSync, readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { RunFile } from "../../bench/src/run-file.js";
import { connectHeard } from "../../bench/src/server.js";
import type { ListedTier } from "../../bench/src/tier.js";
import { visibilityCommand, type VisibilityReport } from "../../bench/src/visibility-command.js";
import { GRANT, GRANTED, LEDGER, REVOKE } from "../../bench/src/visibility-probes.js";
import { DATABASE_ERROR_SENTENCE } from "../../src/tools/answer.js";
import { ABOVE_TIER, CHANGE_TOOLS, DELETE_ROWS, HIDDEN_SENTENCE, INSERT_ROWS, UPDATE_ROWS } from "../../src/tools/change.js";
import { LIST_TABLES, LIST_TABLES_DESCRIPTION } from "../../src/tools/list-tables.js";
import { QUERY, queryDescription, queryRefusals } from "../../src/tools/query.js";

export const DEPLOYMENT = "https://sql-mcp.example.com";
export const TAG = "c8ce96e0123456789abcdef0123456789abcdef0";

/** A JSON-RPC answer as the Deployment sends it, for a test to change before it goes. */
export type Reply = { result?: Record<string, any>; error?: { code: number; message: string; data?: unknown }; id?: null; status?: number };
export type Sent = { method: string; tool?: string; sql: string; schema?: string; requestText?: string; input?: Record<string, unknown> };

export const isListing = (s: Sent) => s.tool === LIST_TABLES && s.schema === undefined;

/**
 * The visibility command against a Deployment that answers MCP over HTTP as the Server does, with the
 * ledger's grant switched by the statements the command prints. `change` edits an answer before it goes;
 * a `null` from it drops the connection instead.
 */
export function world(
  over: {
    version?: string;
    tools?: string[];
    /** The tier whose tools it lists; read-only when not given. A Change tool it does not list gets the tier Refusal. */
    tier?: ListedTier;
    engineSentence?: string;
    /** Calls each grant change takes to show. */
    lag?: { grant?: number; revoke?: number };
    change?: (reply: Reply, sent: Sent, state: { granted: boolean; call: number }) => Reply | null;
    onPrompt?: (message: string, interrupt: () => void) => void | Promise<never>;
    secrets?: string[];
  } = {},
) {
  let reference = 0;
  const w = {
    t: Date.UTC(2026, 11, 13),
    connects: 0,
    calls: [] as (Sent & { at: number })[],
    prompts: [] as string[],
    log: [] as string[],
    errors: [] as string[],
    reportsDir: mkdtempSync(join(tmpdir(), "visibility-")),
    runsDir: mkdtempSync(join(tmpdir(), "visibility-runs-")),
  };
  const started = w.t;
  /** The grant as the Server sees it, and how many more calls see the old one. */
  let granted = false;
  let stale = 0;
  const offered = { "read-only": [], "read-write": [INSERT_ROWS, UPDATE_ROWS], "read-write-delete": [INSERT_ROWS, UPDATE_ROWS, DELETE_ROWS] }[over.tier ?? "read-only"] as string[];

  const refused = (sentence: string) => ({
    content: [{ type: "text", text: `${sentence} (reference 00000000-0000-4000-8000-${String(++reference).padStart(12, "0")})` }],
    isError: true,
  });
  const ok = (body: Record<string, unknown>) => ({ content: [{ type: "text", text: JSON.stringify(body) }], structuredContent: body });

  function answer(sent: Sent, seesGrant: boolean): Record<string, any> {
    if (sent.method === "initialize") {
      return { protocolVersion: "2025-06-18", capabilities: { tools: {} }, serverInfo: { name: "sql-mcp-server", version: over.version ?? "0.3.0+4dc70716-52c2-411c-8fc8-1b65af40d0ff" } };
    }
    if (sent.method === "tools/list") {
      const inputSchema = { type: "object", properties: { request_text: {}, sql: {} } };
      const tools = [
        { name: LIST_TABLES, description: LIST_TABLES_DESCRIPTION, inputSchema },
        { name: QUERY, description: queryDescription(1000, over.engineSentence), inputSchema },
        ...offered.map((name) => ({ name, description: name, inputSchema })),
      ];
      return { tools: tools.filter((t) => !over.tools || over.tools.includes(t.name)) };
    }
    if (sent.tool === LIST_TABLES) {
      const visible = (seesGrant ? [...GRANTED, LEDGER] : GRANTED).filter((t) => sent.schema === undefined || t.schema === sent.schema);
      return ok({ tables: visible.map((t) => ({ ...t, columns: t.columns.map((name) => ({ name, type: "int" })), all_columns: t.table !== "customers" })), complete: true });
    }
    if (sent.tool && (CHANGE_TOOLS as readonly string[]).includes(sent.tool)) return refused(offered.includes(sent.tool) ? HIDDEN_SENTENCE : ABOVE_TIER);
    const refusals = queryRefusals("PostgreSQL");
    if (seesGrant && /^SELECT[^;]*vis_hidden_ledger/.test(sent.sql)) return ok({ columns: ["id", "vis_hidden_margin"], rows: [[1, 12.5]], row_count: 1, cut_short: false });
    if (/FRM/.test(sent.sql)) return refused(refusals.not_parsed.sentence);
    if (/^DELETE|;/.test(sent.sql)) return refused(refusals.not_select.sentence);
    if (/\*/.test(sent.sql)) return refused(refusals.star.sentence);
    if (/CAST| \/ /.test(sent.sql)) return refused(DATABASE_ERROR_SENTENCE.other);
    return refused(refusals.hidden.sentence);
  }

  const fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    if ((init?.method ?? "GET") !== "POST") return new Response(null, { status: 405 });
    const message = JSON.parse(String(init!.body)) as { id?: number; method: string; params?: { name?: string; arguments?: { sql?: string; schema?: string; request_text?: string } & Record<string, unknown> } };
    if (message.id === undefined) return new Response(null, { status: 202 });
    const sent: Sent = {
      method: message.method,
      sql: message.params?.arguments?.sql ?? "",
      ...(message.params?.name ? { tool: message.params.name } : {}),
      ...(message.params?.arguments?.schema === undefined ? {} : { schema: message.params.arguments.schema }),
      ...(message.params?.arguments?.request_text === undefined ? {} : { requestText: message.params.arguments.request_text }),
      ...(message.params?.arguments === undefined ? {} : { input: message.params.arguments }),
    };
    if (sent.tool) w.calls.push({ ...sent, at: w.t - started });
    const seesGrant = sent.tool && stale > 0 ? (stale--, !granted) : granted;
    const reply = { result: answer(sent, seesGrant) } as Reply;
    const changed = over.change ? over.change(reply, sent, { granted, call: w.calls.length }) : reply;
    if (changed === null) throw new TypeError("fetch failed");
    const { status = 200, ...body } = changed;
    return Response.json({ jsonrpc: "2.0", id: message.id, ...body }, { status });
  };

  let interrupt: () => void = () => {};
  const interrupted = new Promise<never>((_, reject) => (interrupt = () => reject(new Error("interrupted"))));
  const run = (...args: string[]) =>
    visibilityCommand(args, {
      connect: async (url) => {
        w.connects++;
        return connectHeard(url, "an-access-token", fetch as typeof globalThis.fetch);
      },
      reportsDir: w.reportsDir,
      runsDir: w.runsDir,
      issued: () => ["an-access-token"],
      harnessCommit: () => "3ae637c",
      secrets: () => over.secrets ?? [],
      now: () => w.t,
      sleep: async (ms) => {
        w.t += ms;
      },
      log: (line) => w.log.push(line),
      error: (line) => w.errors.push(line),
      waitForEnter: async (message) => {
        w.prompts.push(message);
        await over.onPrompt?.(message, interrupt);
        // The Database administrator does what the prompt says.
        if (message.includes(GRANT)) [granted, stale] = [true, over.lag?.grant ?? 0];
        if (message.includes(REVOKE)) [granted, stale] = [false, over.lag?.revoke ?? 0];
      },
      interrupted,
    });
  const files = () => readdirSync(w.reportsDir);
  const text = (ending: string) => readFileSync(join(w.reportsDir, files().find((f) => f.endsWith(ending))!), "utf8");
  const runFile = () => JSON.parse(readFileSync(join(w.runsDir, readdirSync(w.runsDir)[0]!), "utf8")) as RunFile;
  return Object.assign(w, { fetch, run, files, text, runFile, report: () => JSON.parse(text(".json")) as VisibilityReport });
}
