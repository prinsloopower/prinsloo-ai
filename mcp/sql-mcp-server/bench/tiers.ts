/**
 * The tier run: `npm run tiers -- <deployment-url> [--image-tag <tag>]`.
 * Needs a browser for the first Sign-in, and `sqlmcp_test.tier_check`, made from `bench/tier-check-<engine>.sql`.
 */
import { interruptible, machine } from "./src/machine.js";
import { credentialsInUse } from "./src/report.js";
import { RUNS_DIR } from "./src/run-file.js";
import { connectServer } from "./src/server.js";
import { signIn } from "./src/signin.js";
import { tierCommand } from "./src/tier-command.js";

const { signInDeps, ...here } = machine();
const issued: string[] = [];
const { interrupted } = interruptible();

process.exitCode = await tierCommand(process.argv.slice(2), {
  ...here,
  connect: async (deploymentUrl) => {
    const session = await signIn(deploymentUrl, signInDeps);
    issued.push(session.accessToken, session.refreshToken ?? "");
    return connectServer(deploymentUrl, session.accessToken, fetch);
  },
  secrets: () => [...credentialsInUse(process.env, signInDeps.cachePath), ...issued],
  issued: () => issued,
  runsDir: RUNS_DIR,
  interrupted,
});
// An interrupted Sign-in can leave its listener open. Nothing is left to wait for.
setTimeout(() => process.exit(), 1000).unref();
