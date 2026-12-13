/**
 * The visibility run (S-008): `npm run visibility -- <deployment-url> [--image-tag <tag>]`.
 * Needs a browser for the first Sign-in, and the Database administrator for two statements.
 */
import { createInterface } from "node:readline/promises";
import { machine } from "./src/machine.js";
import { credentialsInUse } from "./src/report.js";
import { connectHeard } from "./src/server.js";
import { signIn as signInTo } from "./src/signin.js";
import { visibilityCommand } from "./src/visibility-command.js";

const { signIn, ...here } = machine();
const issued: string[] = [];

// The first Ctrl+C stops the run, which then says what is left to undo. A second ends the process at once.
let interrupt: () => void = () => {};
const interrupted = new Promise<never>((_, reject) => (interrupt = () => reject(new Error("interrupted"))));
process.once("SIGINT", interrupt);

process.exitCode = await visibilityCommand(process.argv.slice(2), {
  ...here,
  // One Sign-in and one connection for the whole run, never renewed, so the grant check stays on both.
  connect: async (deploymentUrl) => {
    const session = await signInTo(deploymentUrl, signIn);
    issued.push(session.accessToken, session.refreshToken ?? "");
    return connectHeard(deploymentUrl, session.accessToken, fetch);
  },
  secrets: () => [...credentialsInUse(process.env, signIn.cachePath), ...issued].filter(Boolean),
  waitForEnter: async (message) => {
    const terminal = createInterface({ input: process.stdin, output: process.stdout });
    // The terminal takes Ctrl+C for itself while it waits for a line.
    terminal.once("SIGINT", interrupt);
    const closed = new Promise<never>((_, reject) => terminal.once("close", () => reject(new Error("there is no terminal to press Enter in"))));
    try {
      await Promise.race([terminal.question(`${message}\n`), closed]);
    } finally {
      closed.catch(() => {});
      terminal.close();
    }
  },
  interrupted,
});
// An interrupted Sign-in can leave its listener open. Nothing is left to wait for.
setTimeout(() => process.exit(), 1000).unref();
