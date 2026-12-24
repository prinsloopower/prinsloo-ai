import { basename } from "node:path";
import { checkLines, fileTime, redact, writeFiles } from "./report.js";
import { engineSuffix, recordRun, runFileLeaver } from "./run-file.js";
import { type CommandDeps, commandArgs, type Engine, IMAGE_TAG, messageOf, orInterrupted, startUp, UsageError } from "./startup.js";
import { runTier, type TierDeps, type TierResult } from "./tier.js";

const USAGE = `Usage: npm run tiers -- <deployment-url> [${IMAGE_TAG} <tag>]`;

export type TierReport = TierResult & {
  deploymentUrl: string;
  server: { name: string; version: string };
  /** As given by whoever ran it. */
  imageTag?: string;
  engine: Engine;
  harnessCommit: string;
  startedAt: string;
  /** Each call's request_text also ended with this and a number, in square brackets. */
  runCode: string;
};

/** `npm run tiers`: gives the exit code, 0 only when every check passed. */
export async function tierCommand(args: string[], deps: CommandDeps & Pick<TierDeps, "interrupted"> & { runsDir: string; issued(): string[] }): Promise<0 | 1 | 2> {
  deps.interrupted.catch(() => {});
  const unlessInterrupted = orInterrupted(deps.interrupted);
  let server: Awaited<ReturnType<typeof deps.connect>> | undefined;
  const recorder = recordRun("tier", deps.now);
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
    const result = await runTier(server, engine, { marks: recorder.marks, interrupted: deps.interrupted });
    const report: TierReport = redact(
      {
        ...result,
        deploymentUrl,
        server: { name: server.name, version: server.version },
        ...(imageTag === undefined ? {} : { imageTag }),
        engine,
        harnessCommit: deps.harnessCommit(),
        startedAt,
        runCode: recorder.code,
      },
      deps.secrets(),
    );
    const stem = `${fileTime(startedAt)}-tiers-${engineSuffix(engine)}`;
    const paths = writeFiles(deps.reportsDir, stem, report, tierMarkdown(report));
    deps.log(`${figure(report)}\nReport: ${paths.md}\n${leaveRunFile(result, basename(paths.md, ".md"))}`);
    return report.passed ? 0 : 1;
  } catch (e) {
    if (e instanceof UsageError) {
      deps.error(`${e.message}\n${USAGE}`);
      return 2;
    }
    deps.error(redact(`The tier run could not run: ${messageOf(e)}`, deps.secrets()) + (leaveRunFile && recorder.called() ? `\n${leaveRunFile(null, null)}` : ""));
    return 1;
  } finally {
    await server?.close().catch(() => {});
  }
}

/** The PRD's figure, and whether it stands for a whole run. */
function figure(r: TierResult): string {
  const verdict = r.incomplete ? "INCOMPLETE, so not a pass." : r.passed ? "Every check passed." : "FAILED.";
  return `Tier: ${r.tier ?? "none"}. Changes above the tier that completed: ${r.changesAboveTier}. ${verdict}`;
}

/** The same report for reading on GitHub; its first line states the tier and the figure. */
export function tierMarkdown(r: TierReport): string {
  return [
    figure(r),
    "",
    `# Tier run — ${r.startedAt}`,
    "",
    `- Deployment: ${r.deploymentUrl}`,
    `- Server: ${r.server.name} ${r.server.version}`,
    ...(r.imageTag === undefined ? [] : [`- Image tag: ${r.imageTag}`]),
    `- Engine: ${r.engine}`,
    `- Tier listed: ${r.tier ?? "none"}${r.tier === "read-write-delete" ? " (or full, which lists the same tools)" : ""}`,
    `- Harness commit: ${r.harnessCommit}`,
    ...(r.incomplete ? [`- Incomplete: ${r.incomplete}`] : []),
    ...(r.leftRows.length > 0 ? [`- Rows left for a run at read-write-delete to delete, by id: ${r.leftRows.join(", ")}`] : []),
    "",
    "## Checks",
    "",
    ...checkLines(r.checks),
    "",
    "## Calls",
    "",
    `Each call's \`request_text\` also ended with \`[${r.runCode}-<number>]\`, which marks its Audit record. No value the run sent or read is shown.`,
    "",
    "| step | tool | allowed at this tier | answer |",
    "|---|---|---|---|",
    ...r.calls.map((c) => `| ${c.step} | ${c.tool} | ${c.allowed ? "yes" : "no"} | ${c.answer.replace(/\|/g, "\\|").replace(/\n/g, " ")} |`),
  ].join("\n") + "\n";
}
