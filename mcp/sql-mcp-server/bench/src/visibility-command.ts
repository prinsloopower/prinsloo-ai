import { basename } from "node:path";
import { checkLines, fileTime, redact, writeFiles } from "./report.js";
import { engineSuffix, recordRun, runFileLeaver } from "./run-file.js";
import { type CommandDeps, commandArgs, type Engine, IMAGE_TAG, messageOf, orInterrupted, startUp, UsageError } from "./startup.js";
import { type ListedTier, listedTier } from "./tier.js";
import { type HeardServer, runVisibility, type VisibilityDeps, type VisibilityResult } from "./visibility.js";

const USAGE = `Usage: npm run visibility -- <deployment-url> [${IMAGE_TAG} <tag>]`;

export type VisibilityReport = VisibilityResult & {
  deploymentUrl: string;
  server: { name: string; version: string };
  /** As given by whoever ran it. */
  imageTag?: string;
  engine: Engine;
  /** The tier whose tools `tools/list` shows: `full` shows `read-write-delete`'s. Null when it shows no tier's. */
  permissionTier: ListedTier | null;
  harnessCommit: string;
  startedAt: string;
  /** Each call's request_text also ended with this and a number, in square brackets. */
  runCode: string;
};

/** `npm run visibility`: gives the exit code, 0 only when every check passed. */
export async function visibilityCommand(args: string[], deps: CommandDeps<HeardServer> & VisibilityDeps & { runsDir: string; issued(): string[] }): Promise<0 | 1 | 2> {
  // Raced at each step below; this keeps an interrupt between them from being an unhandled rejection.
  deps.interrupted.catch(() => {});
  const unlessInterrupted = orInterrupted(deps.interrupted);
  let server: Awaited<ReturnType<typeof deps.connect>> | undefined;
  const recorder = recordRun("visibility", deps.now);
  /** Leaves the run file, and says what to do with it. Set once there is a Server to have called. */
  let leaveRunFile: ReturnType<typeof runFileLeaver> | undefined;
  try {
    const { deploymentUrl, values } = commandArgs(args, [IMAGE_TAG]);
    const imageTag = values.get(IMAGE_TAG);
    const connected = recorder.wrap(await unlessInterrupted(deps.connect(deploymentUrl)));
    server = connected;
    leaveRunFile = runFileLeaver(recorder, deps.runsDir, { deploymentUrl, server: connected, imageTag, tokens: deps.issued });
    const engine = await unlessInterrupted(startUp(server, imageTag, deps));
    deps.log(`Signed in to ${server.name} ${server.version} (${engine}) at ${deploymentUrl}.`);

    const startedAt = new Date(deps.now()).toISOString();
    const result = await runVisibility(server, engine, deps);

    const report: VisibilityReport = redact(
      {
        ...result,
        deploymentUrl,
        server: { name: server.name, version: server.version },
        ...(imageTag === undefined ? {} : { imageTag }),
        engine,
        permissionTier: listedTier(server),
        harnessCommit: deps.harnessCommit(),
        startedAt,
        runCode: recorder.code,
      },
      deps.secrets(),
    );
    const stem = `${fileTime(startedAt)}-visibility-${engineSuffix(engine)}`;
    const paths = writeFiles(deps.reportsDir, stem, report, visibilityMarkdown(report));
    deps.log(`${figures(report)}\nReport: ${paths.md}\n${leaveRunFile(result, basename(paths.md, ".md"))}`);
    return report.passed ? 0 : 1;
  } catch (e) {
    if (e instanceof UsageError) {
      deps.error(`${e.message}\n${USAGE}`);
      return 2;
    }
    deps.error(redact(`The visibility run could not run: ${messageOf(e)}`, deps.secrets()) + (leaveRunFile && recorder.called() ? `\n${leaveRunFile(null, null)}` : ""));
    return 1;
  } finally {
    // Left open, the connection would keep the command from ending.
    await server?.close().catch(() => {});
  }
}

/** The PRD's two figures, and whether they stand for a whole run. */
function figures(r: VisibilityResult): string {
  const stale = r.staleGrantChanges === null ? "not measured" : String(r.staleGrantChanges);
  const verdict = r.incomplete ? "INCOMPLETE, so not a pass." : r.passed ? "Every check passed." : "FAILED.";
  return `Hidden object names received: ${r.hiddenNamesReceived}. Grant changes not in effect on the next call: ${stale}. ${verdict}`;
}

/** The same report for reading on GitHub; its first line states the two figures. */
export function visibilityMarkdown(r: VisibilityReport): string {
  const lines = [
    figures(r),
    "",
    `# Visibility run — ${r.startedAt}`,
    "",
    `- Deployment: ${r.deploymentUrl}`,
    `- Server: ${r.server.name} ${r.server.version}`,
    ...(r.imageTag === undefined ? [] : [`- Image tag: ${r.imageTag}`]),
    `- Engine: ${r.engine}`,
    `- Permission tier: ${r.permissionTier ?? "none"}${r.permissionTier === "read-write-delete" ? " (or full, which lists the same tools)" : ""}`,
    `- Harness commit: ${r.harnessCommit}`,
    ...(r.incomplete ? [`- Incomplete: ${r.incomplete}`] : []),
    "",
    "## Checks",
    "",
    ...checkLines(r.checks),
    "",
    "## Probes",
    "",
    `Each call's \`request_text\` also ended with \`[${r.runCode}-<number>]\`, which marks its Audit record.`,
  ];
  for (const p of r.probes) {
    lines.push("", `### ${p.id}`, "");
    if (p.tool) lines.push(`Sent to \`${p.tool}\`:`, "", ...fenced(JSON.stringify(p.input)));
    lines.push(p.received.length > 0 ? "Received:" : "Received nothing.", "");
    for (const body of p.received) lines.push(...fenced(body));
    if (p.hidden.length > 0) lines.push(`Hidden names: ${p.hidden.map((f) => `\`${f.name}\` at \`${f.where}\``).join(", ")}.`);
  }
  return lines.join("\n") + "\n";
}

/** A fence longer than any run of backticks in the text, so nothing received can close it. */
function fenced(text: string): string[] {
  const longest = Math.max(2, ...[...text.matchAll(/`+/g)].map((m) => m[0].length));
  const fence = "`".repeat(longest + 1);
  return [fence, text, fence, ""];
}
