import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { StreamableHTTPError } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { McpError } from "@modelcontextprotocol/sdk/types.js";
import type { Server, ServerResult } from "./harness.js";
import { fileTime } from "./report.js";
import { type Engine, engineOf, rpcErrorOf } from "./startup.js";

/** What a run leaves for the audit check (S-009 spec, Run files): every call it sent, and what no Audit record may hold. */

/** `maybe`: the Server gave the call no answer, so it may never have reached it. `none`: it was sent without a valid Sign-in. */
type Recorded = "one" | "maybe" | "none";
export type SentCall = { at: string; tool: string; input: Record<string, unknown>; code: string | null; recorded: Recorded };
/** `stopped`: the run ended before it had made every check. */
type RunOutcome = "passed" | "failed" | "stopped";
/**
 * The kinds of run, each of which every audit check needs one of that passed (D-192): only the sign-in run proves
 * the AI tools signed in and gives Redaction marked values, and only the visibility run probes the rows.
 */
export const RUN_KINDS = ["sign-in", "visibility"] as const;
export type RunFile = {
  run: (typeof RUN_KINDS)[number];
  code: string;
  deploymentUrl: string;
  engine: Engine;
  startedAt: string;
  endedAt: string;
  /** The file of a run that did not pass explains the records it left, and is evidence of nothing. */
  outcome: RunOutcome;
  server: { name: string; version: string };
  /** The running image, when whoever ran it named one. */
  imageTag?: string;
  /** The name of the run's report, without its ending; null when the run stopped before it had one. */
  report: string | null;
  calls: SentCall[];
  /** The code each person-driven AI tool was given for its question. */
  aiTools: { name: string; code: string }[];
  /** Every text value of RECEIVED_MIN characters or more that came back in a row. */
  received: string[];
  /** Literals put in SQL for Redaction to replace. */
  literals: string[];
  /** Every credential the run held. */
  tokens: string[];
};

/** A run file holds tokens, so git ignores this folder, and the audit check deletes the files it was given after a pass. */
export const RUNS_DIR = "bench/.runs";
/** A shorter value turns up in a record by chance. */
export const RECEIVED_MIN = 6;

const hex = (bytes: number) => Buffer.from(crypto.getRandomValues(new Uint8Array(bytes))).toString("hex");

/** A run's code and a call's number, as they end a Request text. Every one is the same length. */
const CALL_CODE = / ?\[[0-9a-f]{8}-\d{3}\]/g;
export const withoutCallCodes = (text: string) => text.replace(CALL_CODE, "");
/** Everything shaped as a run's code and a number, however many digits it has and whatever is around it. */
export const codesIn = (text: string): string[] => text.toLowerCase().match(/[0-9a-f]{8}-\d+/g) ?? [];

/** How the MCP client itself says that no answer came. */
const NO_ANSWER = /^MCP error -3200[01]: (Connection closed|Request was cancelled|Request timed out|Maximum total timeout exceeded)$/;
/** Whether a failed call was answered by the Server. An HTTP error alone can be the Host's, sent before the call got there. */
function isAnswer(e: unknown): boolean {
  if (e instanceof StreamableHTTPError) return rpcErrorOf(e.message.slice(e.message.indexOf("{"))) !== undefined;
  return e instanceof McpError && !NO_ANSWER.test(e.message);
}

export type Recorder = ReturnType<typeof recordRun>;
/** Marks every Tool call of one run with its code, and keeps what the audit check needs to know about it. */
export function recordRun(run: RunFile["run"], now: () => number) {
  const code = hex(4);
  const startedAt = new Date(now()).toISOString();
  const calls: SentCall[] = [];
  const received = new Set<string>();
  const aiTools: RunFile["aiTools"] = [];
  const literals: string[] = [];

  const send = (tool: string, input: Record<string, unknown>, recorded: Recorded): SentCall => {
    const coded = typeof input.request_text === "string" ? `${code}-${String(calls.length + 1).padStart(3, "0")}` : null;
    const sent = { at: new Date(now()).toISOString(), tool, input: coded ? { ...input, request_text: `${input.request_text} [${coded}]` } : input, code: coded, recorded };
    calls.push(sent);
    return sent;
  };
  const keepRows = (value: unknown): void => {
    if (typeof value === "string" && value.length >= RECEIVED_MIN) received.add(value);
    else if (value && typeof value === "object") Object.values(value).forEach(keepRows);
  };

  return {
    code,
    /** Whether any Tool call was sent. */
    called: () => calls.length > 0,
    /** The same Server, with each Tool call marked and kept. */
    wrap: <S extends Server>(server: S): S & Server => ({
      ...server,
      call: async (tool: string, input: unknown): Promise<ServerResult> => {
        const sent = send(tool, input as Record<string, unknown>, "maybe");
        try {
          const result = await server.call(tool, sent.input);
          sent.recorded = "one";
          keepRows(result.structuredContent?.rows);
          return result;
        } catch (e) {
          if (isAnswer(e)) sent.recorded = "one";
          throw e;
        }
      },
    }),
    /** The input of a Tool call that is sent without a valid Sign-in, so that nothing may record it. */
    blocked: (tool: string, input: Record<string, unknown>) => send(tool, input, "none").input,
    /** A code for a person to put in their question to an AI tool. */
    aiTool: (name: string): string => {
      const given = `CHECK-${hex(4).toUpperCase()}`;
      aiTools.push({ name, code: given });
      return given;
    },
    /** A text and a number for Redaction to replace in logged SQL. */
    marks: (): { text: string; number: number } => {
      const mark = { text: `mark${hex(6)}`, number: 1_000_000_000 + crypto.getRandomValues(new Uint32Array(1))[0]! % 1_000_000_000 };
      literals.push(mark.text, String(mark.number));
      return mark;
    },
    file: (deploymentUrl: string, engine: Engine, tokens: string[], outcome: RunOutcome, of: Pick<RunFile, "server" | "report"> & { imageTag?: string | undefined }): RunFile => ({
      run,
      code,
      deploymentUrl,
      engine,
      startedAt,
      endedAt: new Date(now()).toISOString(),
      outcome,
      server: { name: of.server.name, version: of.server.version },
      ...(of.imageTag === undefined ? {} : { imageTag: of.imageTag }),
      report: of.report,
      calls,
      aiTools,
      received: [...received],
      literals,
      tokens: [...new Set(tokens.filter((t) => t !== ""))],
    }),
  };
}

export const engineSuffix = (engine: Engine) => (engine === "PostgreSQL" ? "postgres" : "mssql");

/** Writes the run file, readable by its owner alone, and gives its path. */
function writeRunFile(dir: string, file: RunFile): string {
  mkdirSync(dir, { recursive: true });
  const path = join(dir, `${fileTime(file.startedAt)}-${file.run}-${engineSuffix(file.engine)}-${file.code}.json`);
  writeFileSync(path, JSON.stringify(file, null, 2) + "\n", { mode: 0o600 });
  // Whole, so the commands that name it work from any folder.
  return resolve(path);
}

/**
 * How a command leaves its run file, and gives what to do with it. The run's result and its report's name are
 * null when the run stopped before it had them.
 */
export const runFileLeaver =
  (recorder: Recorder, dir: string, of: { deploymentUrl: string; server: Server; imageTag: string | undefined; tokens(): string[] }) =>
  (result: { passed: boolean; incomplete: string | null } | null, report: string | null): string => {
    const outcome = !result || result.incomplete !== null ? "stopped" : result.passed ? "passed" : "failed";
    const file = recorder.file(of.deploymentUrl, engineOf(of.server), of.tokens(), outcome, { server: of.server, imageTag: of.imageTag, report });
    return exportSteps(file, writeRunFile(dir, file));
  };

/** Records can be stamped a little either side of the run's own clock. */
const MARGIN_MS = 2 * 60_000;

/** What the person does next: which records to export, how, and the command that checks them. */
function exportSteps(file: RunFile, path: string): string {
  const from = Date.parse(file.startedAt) - MARGIN_MS;
  const to = Date.parse(file.endedAt) + MARGIN_MS;
  const inMs = file.engine === "PostgreSQL" ? ` (${from} to ${to} in Cloudflare's timeframe)` : "";
  const span = `${new Date(from).toISOString()} to ${new Date(to).toISOString()}${inMs}`;
  if (file.outcome !== "passed") {
    return [
      `This run did not ${file.outcome === "failed" ? "pass" : "finish"}, so it is evidence of nothing. It left Audit records from ${span}, and its run file explains them: ${path}`,
      "Once the cause is fixed, run it again. Then give the audit check this run file with the others, and export the records of this time too. The file holds tokens, so do not share it, and delete it if you will not check these records.",
    ].join("\n");
  }
  // Beside the run file, where git ignores it: the records name the Staff member.
  const records = join(dirname(path), "records.json");
  const how =
    file.engine === "MS SQL Server"
      ? [
          "Wait ten minutes, because Log Analytics is late by a few. Then run this, with the Deployment's own names. The first time, az asks to install its log-analytics extension:",
          `  az monitor log-analytics query --workspace <workspace ID> -o json --analytics-query "ContainerAppConsoleLogs_CL | where ContainerAppName_s == '<app name>' | where TimeGenerated between (datetime(${new Date(from).toISOString()}) .. datetime(${new Date(to).toISOString()})) | project TimeGenerated, Log_s" > "${records}"`,
        ]
      : [
          `Wait two minutes, because Workers Logs is late by up to one. In a PowerShell window, set $env:CLOUDFLARE_API_TOKEN to an API token with the Workers Observability Read permission. Then run this there, with the Deployment's own account ID${workerName(file.deploymentUrl) ? "" : ", and its Worker name in place of <Worker name> inside -Body"}:`,
          `  Invoke-WebRequest -UseBasicParsing -Method Post -Uri "https://api.cloudflare.com/client/v4/accounts/<account ID>/workers/observability/telemetry/query" -Headers @{ Authorization = "Bearer $env:CLOUDFLARE_API_TOKEN" } -ContentType "application/json" -Body '${telemetryQuery(from, to, workerName(file.deploymentUrl) ?? "<Worker name>")}' -OutFile "${records}"`,
        ];
  const other = RUN_KINDS.find((k) => k !== file.run)!;
  return [
    `Run file: ${path}. It holds tokens, so do not share it.`,
    `The audit check needs a sign-in run and a visibility run that passed, of this Deployment and release. If the ${other} run is still to make, make it now, and export once, after both.`,
    `Next, export every Audit record from ${span}. For one check over several runs, export from the first run's start to the last one's end, and give every run file, also of a run that stopped or failed.`,
    ...how,
    `Then: npm run audit -- "${records}" "${path}" "<the ${other} run's file>"`,
  ].join("\n");
}

/** A Worker's name, which its workers.dev address begins with; a custom domain does not give it. */
export function workerName(deploymentUrl: string): string | undefined {
  const labels = new URL(deploymentUrl).hostname.split(".");
  return labels.length === 4 && labels.slice(2).join(".") === "workers.dev" ? labels[0] : undefined;
}

/** Cloudflare's telemetry query for every event of one Worker. 2,000 is the most it gives. */
const telemetryQuery = (from: number, to: number, worker: string) =>
  JSON.stringify({
    queryId: "audit-records",
    view: "events",
    limit: 2000,
    timeframe: { from, to },
    parameters: { filters: [{ key: "$metadata.service", operation: "eq", type: "string", value: worker }] },
  });
