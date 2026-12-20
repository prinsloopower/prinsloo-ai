/**
 * The sign-in run (S-009): `npm run signin -- <deployment-url> [--image-tag <tag>]`, or
 * `npm run signin -- --unconfigured <image tag | worker>`. The first needs a browser, and a person with
 * Claude and ChatGPT. The second needs Docker for an image.
 */
import { interruptible, machine, terminalAsk } from "./src/machine.js";
import { credentialsInUse } from "./src/report.js";
import { RUNS_DIR } from "./src/run-file.js";
import { signIn } from "./src/signin.js";
import { signInCommand } from "./src/signin-command.js";
import { startUnconfigured } from "./src/unconfigured.js";

const { signInDeps, ...here } = machine();
const { interrupt, interrupted } = interruptible();

process.exitCode = await signInCommand(process.argv.slice(2), {
  ...here,
  fetch,
  signIn: (deploymentUrl) => signIn(deploymentUrl, signInDeps),
  secrets: () => credentialsInUse(process.env, signInDeps.cachePath),
  ask: terminalAsk(interrupt),
  interrupted,
  runsDir: RUNS_DIR,
  startUnconfigured,
});
// An interrupted Sign-in can leave its listener open. Nothing is left to wait for.
setTimeout(() => process.exit(), 1000).unref();
