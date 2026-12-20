/**
 * The visibility run (S-008): `npm run visibility -- <deployment-url> [--image-tag <tag>]`.
 * Needs a browser for the first Sign-in, and the Database administrator for two statements.
 */
import { interruptible, machine, terminalAsk } from "./src/machine.js";
import { credentialsInUse } from "./src/report.js";
import { RUNS_DIR } from "./src/run-file.js";
import { connectHeard } from "./src/server.js";
import { signIn } from "./src/signin.js";
import { visibilityCommand } from "./src/visibility-command.js";

const { signInDeps, ...here } = machine();
const issued: string[] = [];

const { interrupt, interrupted } = interruptible();
const ask = terminalAsk(interrupt);

process.exitCode = await visibilityCommand(process.argv.slice(2), {
  ...here,
  // One Sign-in and one connection for the whole run, never renewed, so the grant check stays on both.
  connect: async (deploymentUrl) => {
    const session = await signIn(deploymentUrl, signInDeps);
    issued.push(session.accessToken, session.refreshToken ?? "");
    return connectHeard(deploymentUrl, session.accessToken, fetch);
  },
  secrets: () => [...credentialsInUse(process.env, signInDeps.cachePath), ...issued],
  issued: () => issued,
  runsDir: RUNS_DIR,
  waitForEnter: async (message) => void (await ask(message)),
  interrupted,
});
// An interrupted Sign-in can leave its listener open. Nothing is left to wait for.
setTimeout(() => process.exit(), 1000).unref();
