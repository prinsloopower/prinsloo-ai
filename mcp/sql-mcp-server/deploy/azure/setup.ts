/**
 * The Azure Deployment kit's setup command: `npm run setup:azure [-- <form>]`. deploy/azure/guide.md
 * explains each form, and deploy/azure/operating.md lists every change it makes.
 */
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { hostname } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { setTimeout } from "node:timers/promises";
import { nodeRunner } from "../cloudflare/lib/wrangler.js";
import { azRunner } from "./lib/az.js";
import { type Prompt, SetupStopped, UsageError } from "./lib/deps.js";
import { setupAzure } from "./lib/setup.js";
import { connectSql } from "./lib/sql.js";

const ROOT = process.cwd();
const args = process.argv.slice(2);
if (!existsSync(join(ROOT, "deploy", "azure", "base.bicep"))) {
  console.error("Run this from the folder that holds package.json.");
  process.exit(2);
}

// Ctrl+C, or a request to end, stops setup at its next step, so it can put back what it opened first.
const stop = new AbortController();
for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"] as const) process.on(signal, () => stop.abort());

const tty = Boolean(process.stdin.isTTY);

/** One line from the terminal. A hidden one shows nothing of what is typed, or is refused where the terminal itself would. */
function ask(p: Prompt): Promise<string> {
  if (p.hidden && !tty) {
    throw new SetupStopped(
      `This terminal cannot hide what you type, and the next answer is a secret. ` +
        `Run the same command in PowerShell or Windows Terminal, or in Git Bash as: winpty npm.cmd run setup:azure -- ${args.join(" ")}`,
    );
  }
  const options = p.choices ? ` [${p.choices.join(" / ")}]` : "";
  const fallback = p.default ? ` (${p.default})` : "";
  const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: tty });
  if (p.hidden) {
    // readline cannot hide input. Replacing its private echo once the prompt is written is the usual way in Node.
    const internal = rl as unknown as { _writeToOutput: (s: string) => void };
    const write = internal._writeToOutput.bind(rl);
    let prompted = false;
    internal._writeToOutput = (s) => {
      if (!prompted) write(s);
      prompted = true;
    };
  }
  return new Promise((resolve, reject) => {
    let answered = false;
    rl.on("SIGINT", () => {
      stop.abort();
      rl.close();
    });
    rl.on("close", () => {
      if (!answered) reject(new SetupStopped("setup was interrupted. Run the same command again to carry on from here."));
    });
    rl.question(`${p.text}${options}${fallback}: `, (answer) => {
      answered = true;
      rl.close();
      if (p.hidden) process.stdout.write("\n");
      resolve(answer.trim() || p.default || "");
    });
  });
}

const node = nodeRunner(ROOT, spawn);

try {
  await setupAzure(args, {
    az: azRunner(spawn, stop.signal),
    connect: connectSql,
    fetch,
    script: (path, url) => node(path, [url]),
    ask,
    say: (text) => console.log(text),
    files: {
      read: (p) => (existsSync(join(ROOT, p)) ? readFileSync(join(ROOT, p), "utf8") : undefined),
      write: (p, text) => writeFileSync(join(ROOT, p), text),
      remove: (p) => rmSync(join(ROOT, p), { force: true }),
      list: () => readdirSync(ROOT),
    },
    randomBytes: (n) => randomBytes(n),
    // Ends early on Ctrl+C, so the process does not stay for the rest of the wait.
    sleep: (ms) => setTimeout(ms, undefined, { signal: stop.signal }).catch(() => undefined),
    now: () => Date.now(),
    signal: stop.signal,
    process: {
      host: hostname(),
      pid: process.pid,
      isRunning: (pid) => {
        try {
          process.kill(pid, 0);
          return true;
        } catch (e) {
          // It is running, as another user.
          return (e as NodeJS.ErrnoException).code === "EPERM";
        }
      },
    },
  });
} catch (e) {
  if (e instanceof UsageError) console.error(e.message);
  else console.error(e instanceof SetupStopped ? `\nStopped: ${e.message}` : `\nSetup could not run: ${e instanceof Error ? e.message : String(e)}`);
  process.exitCode = e instanceof UsageError ? 2 : 1;
}
