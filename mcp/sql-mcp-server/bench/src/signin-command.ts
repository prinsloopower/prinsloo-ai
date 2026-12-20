import { basename } from "node:path";
import { checkLines, fileTime, redact, writeFiles } from "./report.js";
import { engineSuffix, exportSteps, recordRun, writeRunFile } from "./run-file.js";
import { connectServer } from "./server.js";
import { runSignIn, runUnconfigured, type SignInResult, type StartUnconfigured } from "./signin-run.js";
import { type Ask, type CommandDeps, commandArgs, type Engine, engineOf, IMAGE_TAG, messageOf, orInterrupted, startUp, UsageError } from "./startup.js";

const UNCONFIGURED = "--unconfigured";
const USAGE = `Usage: npm run signin -- <deployment-url> [${IMAGE_TAG} <tag>]\n       npm run signin -- ${UNCONFIGURED} <image tag | worker>`;

export type SignInReport = SignInResult & {
  /** Absent for a Server the run started itself. */
  deploymentUrl?: string;
  /** What was started with no Identity provider: an image's tag, or the Worker. */
  unconfigured?: string;
  server?: { name: string; version: string };
  imageTag?: string;
  engine: Engine;
  harnessCommit: string;
  startedAt: string;
  /** Each signed-in call's request_text ended with this and a number, in square brackets. Absent for a Server the run started itself. */
  runCode?: string;
};

export type SignInCommandDeps = Omit<CommandDeps, "connect"> & {
  fetch: typeof fetch;
  /** Signs in to the Deployment, in the browser if need be. */
  signIn(deploymentUrl: string): Promise<{ accessToken: string; refreshToken?: string }>;
  ask: Ask;
  /** Rejects when the run is interrupted, as by Ctrl+C. */
  interrupted: Promise<never>;
  runsDir: string;
  startUnconfigured(target: string): StartUnconfigured;
};

/** `npm run signin`: gives the exit code, 0 only when every check passed. */
export async function signInCommand(args: string[], deps: SignInCommandDeps): Promise<0 | 1 | 2> {
  deps.interrupted.catch(() => {});
  try {
    return args.includes(UNCONFIGURED) ? await unconfigured(args, deps) : await configured(args, deps);
  } catch (e) {
    if (e instanceof UsageError) {
      deps.error(`${e.message}\n${USAGE}`);
      return 2;
    }
    deps.error(`The sign-in run could not run: ${messageOf(e)}`);
    return 1;
  }
}

async function configured(args: string[], given: SignInCommandDeps): Promise<0 | 1> {
  const unlessInterrupted = orInterrupted(given.interrupted);
  const { deploymentUrl, values } = commandArgs(args, [IMAGE_TAG]);
  const imageTag = values.get(IMAGE_TAG);
  const session = await unlessInterrupted(given.signIn(deploymentUrl));
  const issued = [session.accessToken, session.refreshToken ?? ""];
  // What the Server says can hold the run's own tokens, so nothing is printed or written before they are taken out.
  const clean = <T>(value: T): T => redact(value, [...given.secrets(), ...issued]);
  const deps = { ...given, log: (line: string) => given.log(clean(line)) };
  const recorder = recordRun("sign-in", deps.now);
  let connection: Awaited<ReturnType<typeof connectServer>> | undefined;
  /** Leaves the run file, and says what to do with it. Set once there is a Server to have called. */
  let leaveRunFile: ((finished: boolean, report: string | null) => string) | undefined;
  try {
    connection = await unlessInterrupted(connectServer(deploymentUrl, session.accessToken, deps.fetch));
    const server = recorder.wrap(connection);
    leaveRunFile = (finished, report) => {
      const file = recorder.file(deploymentUrl, engineOf(server), issued, finished, { server, ...(imageTag === undefined ? {} : { imageTag }), report });
      return exportSteps(file, writeRunFile(deps.runsDir, file));
    };
    const engine = await unlessInterrupted(startUp(server, imageTag, deps));
    deps.log(`Signed in to ${server.name} ${server.version} (${engine}) at ${deploymentUrl}.`);
    const startedAt = new Date(deps.now()).toISOString();
    const result = await runSignIn(deploymentUrl, session.accessToken, server, recorder, deps);
    const path = write(deps, clean<SignInReport>({
      ...result,
      deploymentUrl,
      server: { name: server.name, version: server.version },
      ...(imageTag === undefined ? {} : { imageTag }),
      engine,
      harnessCommit: deps.harnessCommit(),
      startedAt,
      runCode: recorder.code,
    }));
    deps.log(`${verdict(result)}\nReport: ${path}\n${leaveRunFile(result.incomplete === null, basename(path, ".md"))}`);
    return result.passed ? 0 : 1;
  } catch (e) {
    if (e instanceof UsageError) throw e;
    throw new Error(clean(messageOf(e)) + (leaveRunFile && recorder.called() ? `\n${leaveRunFile(false, null)}` : ""));
  } finally {
    // Left open, the connection would keep the command from ending.
    await connection?.close().catch(() => {});
  }
}

async function unconfigured(args: string[], deps: SignInCommandDeps): Promise<0 | 1> {
  const target = args[1] ?? "";
  if (args.length !== 2 || args[0] !== UNCONFIGURED || !/^([0-9a-f]{40}|worker)$/.test(target)) {
    throw new UsageError(`${UNCONFIGURED} takes the 40-character commit SHA of an image, or the word worker, and nothing else.`);
  }
  const startedAt = new Date(deps.now()).toISOString();
  const result = await runUnconfigured(deps.startUnconfigured(target), deps);
  const report: SignInReport = {
    ...result,
    unconfigured: target,
    engine: target === "worker" ? "PostgreSQL" : "MS SQL Server",
    harnessCommit: deps.harnessCommit(),
    startedAt,
  };
  const path = write(deps, redact(report, deps.secrets()));
  deps.log(`${verdict(result)}\nReport: ${path}`);
  return result.passed ? 0 : 1;
}

/** Writes a report that already holds no credential. */
function write(deps: SignInCommandDeps, report: SignInReport): string {
  return writeFiles(deps.reportsDir, `${fileTime(report.startedAt)}-signin-${engineSuffix(report.engine)}`, report, signInMarkdown(report)).md;
}

const verdict = (r: SignInResult) => (r.incomplete ? `INCOMPLETE, so not a pass: ${r.incomplete}.` : r.passed ? "Every check passed." : "FAILED.");

/** The same report for reading on GitHub; its first line is the verdict. */
function signInMarkdown(r: SignInReport): string {
  return [
    verdict(r),
    "",
    `# Sign-in run — ${r.startedAt}`,
    "",
    ...(r.deploymentUrl === undefined ? [] : [`- Deployment: ${r.deploymentUrl}`]),
    ...(r.unconfigured === undefined ? [] : [`- Started on this machine with no Identity provider: ${r.unconfigured === "worker" ? "the Worker" : `image ${r.unconfigured}`}`]),
    ...(r.server === undefined ? [] : [`- Server: ${r.server.name} ${r.server.version}`]),
    ...(r.imageTag === undefined ? [] : [`- Image tag: ${r.imageTag}`]),
    `- Engine: ${r.engine}`,
    `- Harness commit: ${r.harnessCommit}`,
    ...(r.runCode === undefined ? [] : [`- Run code: ${r.runCode}`]),
    `- Requests sent without a valid Sign-in: ${r.unsignedRequests}`,
    ...r.aiTools.map((t) => `- ${t.name}, code ${t.code}: ${{ true: "signed in and answered", false: "did not", null: "not tried" }[String(t.signedInAndAnswered) as "true" | "false" | "null"]}, by the person's word until the audit check finds the code`),
    "",
    "## Checks",
    "",
    ...checkLines(r.checks),
  ].join("\n") + "\n";
}
