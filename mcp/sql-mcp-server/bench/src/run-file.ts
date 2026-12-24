import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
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
/** Every kind of run that leaves a run file. */
export type RunKind = "sign-in" | "visibility" | "tier";
/**
 * The kinds every audit check needs a run that passed of (D-192): only the sign-in run proves the AI tools signed in
 * and gives Redaction marked values, and nearly every query that returns rows is the visibility run's. A kind added
 * later, such as S-010's matrix, is given beside these and is not one of them.
 */
export const REQUIRED_KINDS: readonly RunKind[] = ["sign-in", "visibility"];
export type RunFile = {
  run: RunKind;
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
/** The exported records go beside the run files, where git ignores them, because they name the Staff member. */
const RECORDS_FILE = "records.json";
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

/** The value as a run file, or undefined when it is not one. */
export function asRunFile(value: unknown): RunFile | undefined {
  const f = value as Partial<RunFile> | null;
  const whole = f?.code && f.deploymentUrl && f.engine && ["passed", "failed", "stopped"].includes(f.outcome!) && f.server?.version && [f.calls, f.aiTools, f.received, f.literals, f.tokens].every(Array.isArray);
  return whole ? (f as RunFile) : undefined;
}

/**
 * One audit check is of one Deployment and one release, deployed once. The run uses these to choose the files its
 * check names, and the check to refuse files that differ, so the two never disagree.
 */
export const sameDeployment = (a: RunFile, b: RunFile) => a.deploymentUrl === b.deploymentUrl && a.engine === b.engine;
/** The release a run was made on, as the check names it. A Worker deployed again has a new version. */
export const releaseOf = (f: RunFile) => f.server.version + (f.imageTag === undefined ? "" : `, image ${f.imageTag}`);
const sameRelease = (a: RunFile, b: RunFile) => sameDeployment(a, b) && releaseOf(a) === releaseOf(b);

type Placed = { path: string; file: RunFile };
/**
 * The other run files in the folder of `placed` that are of the same Deployment and release, and every other
 * `.json` file there that could not be read as a run file. The records file is never one, so it is not named.
 */
function runsBeside(placed: Placed): { runs: Placed[]; unread: string[] } {
  const dir = dirname(placed.path);
  const runs: Placed[] = [];
  const unread: string[] = [];
  for (const name of readdirSync(dir).filter((n) => n.endsWith(".json") && n !== RECORDS_FILE)) {
    const path = join(dir, name);
    if (path === placed.path) continue;
    let file: RunFile | undefined;
    try {
      file = asRunFile(JSON.parse(readFileSync(path, "utf8")));
    } catch {
      // The parser's own message can quote the file, which holds tokens, so only its name is given.
      file = undefined;
    }
    if (!file) unread.push(path);
    else if (sameRelease(file, placed.file)) runs.push({ path, file });
  }
  return { runs, unread };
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

/** The time a run's records can be stamped in. */
const spanOf = (f: RunFile) => ({ from: Date.parse(f.startedAt) - MARGIN_MS, to: Date.parse(f.endedAt) + MARGIN_MS });

/**
 * What the person does next: which records to export, how, and the command that checks them. A check needs a run
 * that passed of each kind it requires, so the steps are given once the run's folder holds them all, over the latest
 * of each and over every run of the release whose records fall among theirs.
 */
function exportSteps(file: RunFile, path: string): string {
  if (file.outcome !== "passed") {
    return [
      `This run did not ${file.outcome === "failed" ? "pass" : "finish"}, so it is evidence of nothing. It left Audit records from ${spanText(file.engine, spanOf(file))}, and its run file explains them: ${path}`,
      "Once the cause is fixed, run it again. Keep this file until the run that passes prints its check, and delete it if that check does not name it. It holds tokens, so do not share it.",
    ].join("\n");
  }
  const placed = { path, file };
  const { runs: beside, unread } = runsBeside(placed);
  const unreadLine =
    unread.length > 0 ? [`Not read as a run file, so left out of the check: ${unread.join(", ")}. A damaged run file still holds tokens, so do not share it, and delete it once you know what it is.`] : [];
  const latest = (kind: RunKind) => beside.filter((b) => b.file.run === kind && b.file.outcome === "passed").sort((a, b) => b.file.startedAt.localeCompare(a.file.startedAt))[0];
  const others = REQUIRED_KINDS.filter((k) => k !== file.run);
  const needs = `The audit check needs ${REQUIRED_KINDS.map((k) => `a ${k} run`).join(" and ")} that passed, of this Deployment and release.`;
  const notMade = others.filter((k) => !latest(k));
  if (notMade.length > 0) {
    return [
      `Run file: ${path}. It holds tokens, so do not share it.`,
      `${needs} Next, make a ${notMade.join(" and a ")} run that passes: it finds this file, and prints how to export the records of every run the check needs and the command that checks them.`,
      ...unreadLine,
    ].join("\n");
  }
  const chosen = [placed, ...others.map((k) => latest(k)!)];
  let { from, to } = spanOf(file);
  for (let more: Placed[] = chosen; more.length > 0; ) {
    for (const c of more) ({ from, to } = { from: Math.min(from, spanOf(c.file).from), to: Math.max(to, spanOf(c.file).to) });
    // A run whose records fall in the span must be given too, and then its own span is exported.
    more = beside.filter((b) => !chosen.includes(b) && spanOf(b.file).from <= to && spanOf(b.file).to >= from);
    chosen.push(...more);
  }
  chosen.sort((a, b) => a.file.startedAt.localeCompare(b.file.startedAt));
  const leftOut = beside.filter((b) => !chosen.includes(b)).map((b) => b.path);
  const records = join(dirname(path), RECORDS_FILE);
  const how =
    file.engine === "MS SQL Server"
      ? [
          "Wait ten minutes, because Log Analytics is late by a few. Then run this, with the Deployment's own names. The first time, az asks to install its log-analytics extension:",
          `  az monitor log-analytics query --workspace <workspace ID> -o json --analytics-query "ContainerAppConsoleLogs_CL | where ContainerAppName_s == '<app name>' | where TimeGenerated between (datetime(${new Date(from).toISOString()}) .. datetime(${new Date(to).toISOString()})) | project TimeGenerated, Log_s" > "${records}"`,
        ]
      : [
          "Wait two minutes, because Workers Logs is late by up to one. In a PowerShell window, set $env:CLOUDFLARE_API_TOKEN to an API token with the Workers Observability Read permission with this line. It asks for the token at a hidden prompt: paste it there with a right-click, since Ctrl+V types a character instead, and press Enter.",
          // Only the characters a token is made of, so a line break or a Ctrl+V cannot reach the request's header.
          "  $env:CLOUDFLARE_API_TOKEN = [Net.NetworkCredential]::new('', (Read-Host 'Cloudflare API token' -AsSecureString)).Password -replace '[^\\x21-\\x7E]', ''",
          `Then run this there, with the Deployment's own account ID${workerName(file.deploymentUrl) ? "" : ", and its Worker name in place of <Worker name> inside -Body"}:`,
          `  Invoke-WebRequest -UseBasicParsing -Method Post -Uri "https://api.cloudflare.com/client/v4/accounts/<account ID>/workers/observability/telemetry/query" -Headers @{ Authorization = "Bearer $env:CLOUDFLARE_API_TOKEN" } -ContentType "application/json" -Body '${telemetryQuery(from, to, workerName(file.deploymentUrl) ?? "<Worker name>")}' -OutFile "${records}"`,
        ];
  const named = chosen.filter((c) => c !== placed).map((c) => `the ${c.file.run} run of ${c.file.startedAt}${c.file.outcome === "passed" ? "" : `, which ${c.file.outcome === "failed" ? "failed" : "stopped early"}`}`);
  return [
    `Run file: ${path}. It holds tokens, so do not share it.`,
    `${needs} This check covers this run and, from the same folder, ${named.join(", ")}.`,
    `Next, export every Audit record from ${spanText(file.engine, { from, to })}.`,
    ...how,
    `Then: npm run audit -- "${records}" ${chosen.map((c) => `"${c.path}"`).join(" ")}`,
    // Older than every run the check takes, so no later check needs them.
    ...(leftOut.length > 0 ? [`Delete the run files of this release that this check leaves out, because they hold tokens and no later check needs them: ${leftOut.join(", ")}`] : []),
    ...unreadLine,
  ].join("\n");
}

/** A span as the person reads it, and in milliseconds too where Cloudflare's query takes those. */
const spanText = (engine: Engine, { from, to }: { from: number; to: number }) =>
  `${new Date(from).toISOString()} to ${new Date(to).toISOString()}${engine === "PostgreSQL" ? ` (${from} to ${to} in Cloudflare's timeframe)` : ""}`;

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
