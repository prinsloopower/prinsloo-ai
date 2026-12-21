import { readFileSync, rmSync } from "node:fs";
import { type AuditResult, checkAudit } from "./audit-check.js";
import { decode, readRecords } from "./audit-records.js";
import { checkLines, fileTime, redact, writeFiles } from "./report.js";
import { asRunFile, engineSuffix, REQUIRED_KINDS, type RunFile } from "./run-file.js";
import { type Ask, type CommandDeps, type Engine, messageOf, UsageError } from "./startup.js";

const USAGE = "Usage: npm run audit -- <records file> <run file> [<run file> …]";

export type AuditReport = AuditResult & {
  deploymentUrl: string;
  engine: Engine;
  /** The release every run was made on. */
  server: RunFile["server"];
  imageTag?: string;
  runs: (Pick<RunFile, "run" | "code" | "report" | "outcome" | "startedAt" | "endedAt"> & { calls: number })[];
  harnessCommit: string;
  startedAt: string;
};

type AuditCommandDeps = Pick<CommandDeps, "reportsDir" | "harnessCommit" | "now" | "log" | "error"> & { ask: Ask };

/** `npm run audit`: gives the exit code, 0 only when every check passed. A pass deletes the run files. */
export async function auditCommand(args: string[], deps: AuditCommandDeps): Promise<0 | 1 | 2> {
  try {
    const [recordsPath, ...runPaths] = args;
    if (!recordsPath || runPaths.length === 0) throw new UsageError("Give the exported records file, then each run file.");
    const runs = runPaths.map(readRun);
    const [first] = runs as [RunFile];
    if (runs.some((r) => r.deploymentUrl !== first.deploymentUrl || r.engine !== first.engine)) throw new UsageError("The run files are of different Deployments. Check each Deployment on its own.");
    const releases = [...new Set(runs.map((r) => r.server.version + (r.imageTag === undefined ? "" : `, image ${r.imageTag}`)))];
    if (releases.length > 1) throw new UsageError(`The run files are of different releases, or of one release deployed more than once: ${releases.join(" and ")}. Check each on its own.`);
    const { records, broken } = readRecords(decode(readFileSync(recordsPath)));

    const startedAt = new Date(deps.now()).toISOString();
    const result = await checkAudit(records, broken, runs, deps.ask);
    const report: AuditReport = redact(
      {
        ...result,
        deploymentUrl: first.deploymentUrl,
        engine: first.engine,
        server: first.server,
        ...(first.imageTag === undefined ? {} : { imageTag: first.imageTag }),
        runs: runs.map(({ run, code, report, outcome, startedAt: began, endedAt, calls }) => ({ run, code, report, outcome, startedAt: began, endedAt, calls: calls.length })),
        harnessCommit: deps.harnessCommit(),
        startedAt,
      },
      runs.flatMap((r) => r.tokens),
    );
    const { md } = writeFiles(deps.reportsDir, `${fileTime(startedAt)}-audit-${engineSuffix(first.engine)}`, report, auditMarkdown(report));
    if (report.passed) for (const path of runPaths) rmSync(path);
    // With a kind not passed, the run files given are still needed beside its next run's, so they are kept.
    const unpassed = REQUIRED_KINDS.filter((k) => !runs.some((r) => r.run === k && r.outcome === "passed"));
    const after = report.passed
      ? `The run files are deleted. Delete the records file too, because it names the Staff member: ${recordsPath}`
      : unpassed.length > 0
        ? `Keep the run files, which are still needed: make a ${unpassed.join(" and a ")} run that passes. If another check failed too, find its cause first. The run that passes prints how to export the records of every run beside it, and the check over all of them. The run files hold tokens, so do not share them. The records file names the Staff member, and the new export replaces it: ${recordsPath}`
        : `The run files hold tokens, and the records file names the Staff member. Once the failure is understood, delete them: ${[...runPaths, recordsPath].join(", ")}`;
    deps.log(`${verdict(report)}\nReport: ${md}\n${after}`);
    return report.passed ? 0 : 1;
  } catch (e) {
    if (e instanceof UsageError) {
      deps.error(`${e.message}\n${USAGE}`);
      return 2;
    }
    deps.error(`The audit check could not run: ${messageOf(e)}`);
    return 1;
  }
}

function readRun(path: string): RunFile {
  let value: unknown;
  try {
    value = JSON.parse(readFileSync(path, "utf8"));
  } catch (e) {
    // The parser's own message can quote the file, which holds tokens.
    throw new Error(`${path} could not be read as a run file${(e as { code?: string }).code ? ` (${(e as { code?: string }).code})` : ""}`);
  }
  const file = asRunFile(value);
  if (!file) throw new Error(`${path} is not a run file`);
  return file;
}

const verdict = (r: AuditResult) => `${r.records} Audit records for ${r.calls} signed-in Tool calls. ${r.passed ? "Every check passed." : "FAILED."}`;

/** The same report for reading on GitHub; its first line gives the counts and the verdict. */
function auditMarkdown(r: AuditReport): string {
  return [
    verdict(r),
    "",
    `# Audit check — ${r.startedAt}`,
    "",
    `- Deployment: ${r.deploymentUrl}`,
    `- Server: ${r.server.name} ${r.server.version}`,
    ...(r.imageTag === undefined ? [] : [`- Image tag: ${r.imageTag}`]),
    `- Engine: ${r.engine}`,
    ...r.runs.map((run) => {
      const of = `the ${run.run} run of ${run.startedAt} to ${run.endedAt}, code ${run.code}, ${run.calls} calls, ${run.report ? `report \`${run.report}\`` : "no report"}`;
      return run.outcome === "passed" ? `- Checked: ${of}` : `- Also given, to explain its records: ${of}. It ${run.outcome === "failed" ? "failed" : "stopped early"}, so it is evidence of nothing`;
    }),
    ...r.aiTools.map((t) => `- Records holding ${t.name}'s code: ${t.records}`),
    ...(r.unexplained.ids.length === 0
      ? []
      : [`- Records that match nothing: ${r.unexplained.ids.join(", ")}. Someone else's use, by the person's word: ${{ true: "yes", false: "no", null: "not said" }[String(r.unexplained.someoneElses) as "true" | "false" | "null"]}`]),
    `- Harness commit: ${r.harnessCommit}`,
    "",
    "## Checks",
    "",
    ...checkLines(r.checks),
  ].join("\n") + "\n";
}
