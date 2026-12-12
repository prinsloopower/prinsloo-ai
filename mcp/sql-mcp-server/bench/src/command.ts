import { createHash } from "node:crypto";
import { EFFORT, MODEL, type Model, type Server, SYSTEM_PROMPT, exitCodeFor, runBenchmark } from "./harness.js";
import type { Question } from "./reference.js";
import { buildReport, writeReport } from "./report.js";
import { type CommandDeps, commandArgs, IMAGE_TAG, startUp, UsageError } from "./startup.js";

const RUNS = "--runs";
const USAGE = `Usage: npm run benchmark -- <deployment-url> [${RUNS} N] [${IMAGE_TAG} <tag>]`;

/** `npm run benchmark` (S-004): gives the exit code. */
export async function benchmarkCommand(args: string[], deps: CommandDeps & { model(): Model; questionFile: Buffer }): Promise<0 | 1 | 2> {
  let server: (Server & { close(): Promise<void> }) | undefined;
  try {
    const { deploymentUrl, values } = commandArgs(args, [RUNS, IMAGE_TAG]);
    const imageTag = values.get(IMAGE_TAG);
    const runs = Number(values.get(RUNS) ?? 1);
    if (!Number.isInteger(runs) || runs < 1) throw new UsageError(`${RUNS} takes a whole number of at least 1.`);
    const questions = JSON.parse(deps.questionFile.toString("utf8")) as Question[];
    // Made before Sign-in, so a missing API key stops the command first.
    const model = deps.model();
    server = await deps.connect(deploymentUrl);
    const engine = await startUp(server, imageTag, deps);
    deps.log(`Signed in to ${server.name} ${server.version} (${engine}) at ${deploymentUrl}. ${questions.length} Questions, ${runs} run(s).`);

    const startedAt = new Date(deps.now()).toISOString();
    let done = 0;
    const result = await runBenchmark({
      questions,
      runs,
      server,
      model: async (params) => {
        const reply = await model(params);
        if (reply.content.every((b) => b.type !== "tool_use")) deps.log(`  ${++done}/${questions.length * runs} answered`);
        return reply;
      },
    });

    const report = buildReport(
      {
        deploymentUrl,
        server: { name: server.name, version: server.version },
        engine,
        ...(imageTag === undefined ? {} : { imageTag }),
        model: MODEL,
        effort: EFFORT,
        systemPrompt: SYSTEM_PROMPT,
        harnessCommit: deps.harnessCommit(),
        questionSetSha256: createHash("sha256").update(deps.questionFile).digest("hex"),
        runs,
        startedAt,
      },
      result,
      deps.secrets(),
    );
    const paths = writeReport(deps.reportsDir, report);
    for (const [i, r] of report.results.entries()) {
      deps.log(`Run ${i + 1}: ${(r.totals.correctness * 100).toFixed(1)}% correct, ${(r.totals.giveUp * 100).toFixed(1)}% given up.`);
    }
    if (report.stopped) deps.log(`Stopped early (${report.stopped}).`);
    deps.log(`About US$${report.costUsd.toFixed(2)}. Report: ${paths.md}`);
    return exitCodeFor(result.stoppedBy);
  } catch (e) {
    if (e instanceof UsageError) {
      deps.error(`${e.message}\n${USAGE}`);
      return 2;
    }
    deps.error(`The benchmark could not run: ${e instanceof Error ? e.message : String(e)}`);
    return 1;
  } finally {
    // Left open, the connection would keep the command from ending.
    await server?.close().catch(() => {});
  }
}
