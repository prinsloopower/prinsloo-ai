import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { auditCommand, type AuditReport } from "../../bench/src/audit-command.js";
import type { RunFile } from "../../bench/src/run-file.js";

export const STAFF = { sub: "staff-123", name: "Ada Analyst", iss: "https://login.example.com/tenant/v2.0" };
/** An Audit record as a test changes it. */
export type AnyRecord = Record<string, any>;

let ids = 0;
/** An Audit record as the Server writes one. */
export function record(over: AnyRecord = {}): AnyRecord {
  return {
    type: "audit",
    v: 1,
    ts: "2026-12-19T12:00:01.000Z",
    id: `00000000-0000-4000-8000-${String(++ids).padStart(12, "0")}`,
    deployment: "https://sql-mcp.example.com",
    staff: { ...STAFF },
    request_text: null,
    tool: "list_tables",
    inputs: {},
    conversation_objs: [],
    statements: [],
    outcome: { kind: "ok", row_count: 6, cut_short: false },
    duration_ms: 12,
    shortened: false,
    ...over,
  };
}

/** The records a right Server writes for a run: one for each signed-in call, and two for each AI tool's one question. */
export function recordsOf(run: RunFile): AnyRecord[] {
  const own = run.calls
    .filter((c) => c.recorded === "one")
    .map((c) => {
      const { request_text, sql, ...inputs } = c.input;
      return record({
        ts: c.at,
        tool: c.tool,
        request_text: request_text ?? null,
        inputs,
        ...(sql === undefined ? {} : { statements: [{ sql: "SELECT c.id FROM sqlmcp_test.customers AS c WHERE c.name <> ? AND c.id < ?", rows: 1, ms: 3 }] }),
      });
    });
  const asked = run.aiTools.flatMap((t) => [
    record({ request_text: `Which tables can I query? ${t.code}` }),
    record({ tool: "query", request_text: `Which tables can I query? (${t.code.toLowerCase()})`, statements: [{ sql: "SELECT r.id FROM sqlmcp_test.regions AS r", rows: 4, ms: 2 }] }),
  ]);
  return [...own, ...asked];
}

/** As `az monitor log-analytics query -o json` gives rows. */
export const logAnalytics = (records: AnyRecord[]) =>
  JSON.stringify(records.map((r) => ({ Log_s: JSON.stringify(r), TableName: "PrimaryResult", TimeGenerated: r.ts })));

/** A record as Workers Logs keeps it: without each field whose value is null, {} or [], as its first real export showed. */
const asWorkersLogsKeeps = (r: AnyRecord) =>
  Object.fromEntries(Object.entries(r).filter(([, v]) => !(v === null || (Array.isArray(v) ? v.length === 0 : typeof v === "object" && Object.keys(v).length === 0))));

/** As Cloudflare's telemetry query gives events, each record split into fields. */
export const workersLogs = (records: AnyRecord[]) =>
  JSON.stringify({
    success: true,
    errors: [],
    result: {
      events: {
        count: records.length,
        events: records.map((r) => ({
          $metadata: { id: `event-${r.id}`, type: "cf-worker", service: "sql-mcp-server" },
          $workers: { scriptName: "sql-mcp-server", eventType: "fetch", truncated: false },
          dataset: "cloudflare-workers",
          timestamp: Date.parse(r.ts),
          source: asWorkersLogsKeeps(r),
        })),
      },
    },
  });

/**
 * A passing run of the other kind that made no call, and so left no record. The check needs a run of each kind,
 * and most tests are about the records of one.
 */
function emptyRunBeside(path: string, kind: RunFile["run"]): string {
  const given = JSON.parse(readFileSync(path, "utf8")) as RunFile;
  return saved({ ...given, run: kind, code: kind === "visibility" ? "e0e0e0e0" : "e1e1e1e1", outcome: "passed", report: `empty-${kind}`, calls: [], aiTools: [], received: [], literals: [], tokens: [] });
}

/**
 * The audit command over an export and run files, with a person who says yes unless `say` says otherwise.
 * A kind of run not among the files is given as an empty run that passed, unless `exactly` asks for the files alone.
 */
export async function auditRun(exported: string | Uint8Array, runPaths: string[], say: (question: string) => string = () => "yes", { exactly = false } = {}) {
  // A file that is not a run file is the test's point, so nothing is added beside it.
  const kindOf = (p: string) => {
    try {
      return (JSON.parse(readFileSync(p, "utf8")) as Partial<RunFile>).run;
    } catch {
      return undefined;
    }
  };
  const kinds = runPaths.map(kindOf);
  const beside = exactly || runPaths.length === 0 || kinds.includes(undefined) ? [] : (["sign-in", "visibility"] as const).filter((k) => !kinds.includes(k)).map((k) => emptyRunBeside(runPaths[0]!, k));
  runPaths = [...runPaths, ...beside];
  const dir = mkdtempSync(join(tmpdir(), "audit-"));
  const recordsPath = join(dir, "records.json");
  writeFileSync(recordsPath, exported);
  const reportsDir = join(dir, "reports");
  const lines: string[] = [];
  const asked: string[] = [];
  const code = await auditCommand([recordsPath, ...runPaths], {
    reportsDir,
    harnessCommit: () => "3ae637c",
    now: () => Date.UTC(2026, 11, 19, 13),
    log: (line) => lines.push(line),
    error: (line) => lines.push(line),
    ask: async (question) => {
      asked.push(question);
      return say(question);
    },
  });
  const text = (ending: string) => readFileSync(join(reportsDir, readdirSync(reportsDir).find((f) => f.endsWith(ending))!), "utf8");
  return { code, log: lines.join("\n"), asked, text, report: () => JSON.parse(text(".json")) as AuditReport, files: () => readdirSync(reportsDir) };
}

/** A run file on disk, as a run leaves it. */
export function saved(run: RunFile): string {
  const path = join(mkdtempSync(join(tmpdir(), "run-")), "run.json");
  writeFileSync(path, JSON.stringify(run));
  return path;
}
