/**
 * The Deployment kit's setup command: `npm run setup [-- deploy|signin|password|remove]`.
 * deploy/cloudflare/guide.md explains each form and every call it makes.
 */
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { type Form, SetupStopped, interruptedMessage, message, setup } from "./lib/setup.js";
import { terminalAsk } from "./lib/terminal.js";
import { nodeRunner, wranglerRunner } from "./lib/wrangler.js";

const ROOT = process.cwd();
const FORMS: Form[] = ["setup", "deploy", "signin", "password", "remove"];

const form = (process.argv[2] ?? "setup") as Form;
if (!FORMS.includes(form)) {
  console.error(`Unknown form ${form}. Usage: npm run setup [-- ${FORMS.slice(1).join("|")}]`);
  process.exit(2);
}
if (!existsSync(join(ROOT, "node_modules", "wrangler", "bin", "wrangler.js"))) {
  console.error("Run this from the folder that holds package.json, after npm ci.");
  process.exit(2);
}

const command = `run setup${form === "setup" ? "" : ` -- ${form}`}`;
const ask = terminalAsk({ command, interrupted: interruptedMessage(`npm ${command}`) });
const node = nodeRunner(ROOT, spawn);

try {
  await setup(form, {
    ask,
    // Printed before the prompt, not as part of it: readline redraws its whole prompt on each refresh,
    // so a long multi-line prompt, such as the Database account's SQL, would appear several times.
    pause: (text) => {
      console.log(`${text}\n`);
      return ask({ key: "pause", text: "Press Enter when done" }).then(() => undefined);
    },
    say: (text) => console.log(text),
    wrangler: wranglerRunner(ROOT, spawn),
    fetch,
    script: (path, url) => node(path, [url]),
    files: {
      read: (p) => (existsSync(join(ROOT, p)) ? readFileSync(join(ROOT, p), "utf8") : undefined),
      write: (p, text) => writeFileSync(join(ROOT, p), text),
      remove: (p) => rmSync(join(ROOT, p), { force: true }),
      list: () => readdirSync(ROOT),
    },
    randomBytes: (n) => randomBytes(n),
    sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
  });
} catch (e) {
  // One line. A stop already says what to do; anything else is named, not traced.
  console.error(e instanceof SetupStopped ? `\nStopped: ${e.message}` : `\nSetup could not run: ${message(e)}`);
  process.exitCode = 1;
}
