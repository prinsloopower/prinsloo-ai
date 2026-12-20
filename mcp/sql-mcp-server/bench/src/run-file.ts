import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { Server, ServerResult } from "./harness.js";
import { fileTime } from "./report.js";
import type { Engine } from "./startup.js";

/** What a run leaves for the audit check (S-009 spec, Run files): every call it sent, and what no Audit record may hold. */

/** `maybe`: the call got no answer, so it may never have reached the Server. `none`: it was sent without a valid Sign-in. */
export type Recorded = "one" | "maybe" | "none";
export type SentCall = { at: string; tool: string; input: Record<string, unknown>; code: string | null; recorded: Recorded };
export type RunFile = {
  run: "sign-in" | "visibility";
  code: string;
  deploymentUrl: string;
  engine: Engine;
  startedAt: string;
  endedAt: string;
  /** False for a run that stopped early: it sent less than the audit check relies on. */
  finished: boolean;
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

/** A run file holds tokens, so git ignores this folder and the audit check empties it. */
export const RUNS_DIR = "bench/.runs";
/** A shorter value turns up in a record by chance. */
export const RECEIVED_MIN = 6;

const hex = (bytes: number) => Buffer.from(crypto.getRandomValues(new Uint8Array(bytes))).toString("hex");

/** A run's code and a call's number, as they end a Request text. Every one is the same length. */
const CALL_CODE = / ?\[([0-9a-f]{8}-\d{3})\]/g;
export const callCodes = (text: string): string[] => [...text.matchAll(CALL_CODE)].map((m) => m[1]!);
export const withoutCallCodes = (text: string) => text.replace(CALL_CODE, "");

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
        const result = await server.call(tool, sent.input);
        sent.recorded = "one";
        keepRows(result.structuredContent?.rows);
        return result;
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
    file: (deploymentUrl: string, engine: Engine, tokens: string[], finished: boolean): RunFile => ({
      run,
      code,
      deploymentUrl,
      engine,
      startedAt,
      endedAt: new Date(now()).toISOString(),
      finished,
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
export function writeRunFile(dir: string, file: RunFile): string {
  mkdirSync(dir, { recursive: true });
  const path = join(dir, `${fileTime(file.startedAt)}-${file.run}-${engineSuffix(file.engine)}-${file.code}.json`);
  writeFileSync(path, JSON.stringify(file, null, 2) + "\n", { mode: 0o600 });
  return path;
}

/** Records can be stamped a little either side of the run's own clock. */
const MARGIN_MS = 2 * 60_000;

/** For a run that cannot be checked: longer than the margins of its export and the next one's. */
export const RUN_AGAIN = "Run again at least five minutes from now, so that this run's records stay out of the next export.";

/** What the person does next: which records to export, how, and the command that checks them. */
export function exportSteps(file: RunFile, path: string): string {
  if (!file.finished) return `This run did not finish, so its records cannot be checked. Its run file holds tokens: delete ${path}. ${RUN_AGAIN}`;
  // Beside the run file, where git ignores it: the records name the Staff member.
  const records = join(dirname(path), "records.json");
  const from = Date.parse(file.startedAt) - MARGIN_MS;
  const to = Date.parse(file.endedAt) + MARGIN_MS;
  const span = `${new Date(from).toISOString()} to ${new Date(to).toISOString()}`;
  const how =
    file.engine === "MS SQL Server"
      ? [
          "Wait ten minutes, because Log Analytics is late by a few. Then run this, with the Deployment's own names. The first time, az asks to install its log-analytics extension:",
          `  az monitor log-analytics query --workspace <workspace ID> -o json --analytics-query "ContainerAppConsoleLogs_CL | where ContainerAppName_s == '<app name>' | where TimeGenerated between (datetime(${new Date(from).toISOString()}) .. datetime(${new Date(to).toISOString()})) | project TimeGenerated, Log_s" > "${records}"`,
        ]
      : [
          "Wait two minutes, because Workers Logs is late by up to one. In a PowerShell window, set $env:CLOUDFLARE_API_TOKEN to an API token with the Workers Observability Read permission. Then run this there, with the Deployment's own account ID and Worker name:",
          `  Invoke-WebRequest -UseBasicParsing -Method Post -Uri "https://api.cloudflare.com/client/v4/accounts/<account ID>/workers/observability/telemetry/query" -Headers @{ Authorization = "Bearer $env:CLOUDFLARE_API_TOKEN" } -ContentType "application/json" -Body '${telemetryQuery(from, to)}' -OutFile "${records}"`,
        ];
  return [
    `Run file: ${path}. It holds tokens, so do not share it.`,
    `Next, export every Audit record from ${span}. For one check over several runs, export from the first run's start to the last one's end, and give every run file.`,
    ...how,
    `Then: npm run audit -- "${records}" "${path}"`,
  ].join("\n");
}

/** Cloudflare's telemetry query for every event of one Worker. 2,000 is the most it gives. */
const telemetryQuery = (from: number, to: number) =>
  JSON.stringify({
    queryId: "audit-records",
    view: "events",
    limit: 2000,
    timeframe: { from, to },
    parameters: { filters: [{ key: "$metadata.service", operation: "eq", type: "string", value: "<Worker name>" }] },
  });
