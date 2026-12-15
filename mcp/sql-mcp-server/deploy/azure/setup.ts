/**
 * The Azure Deployment kit's setup command: `npm run setup:azure [-- <form>]`. It prints its forms when
 * given a wrong one, and deploy/azure/operating.md lists every change it makes.
 */
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { hostname } from "node:os";
import { join } from "node:path";
import { setTimeout } from "node:timers/promises";
import { terminalAsk } from "../cloudflare/lib/terminal.js";
import { nodeRunner } from "../cloudflare/lib/wrangler.js";
import { azRunner } from "./lib/az.js";
import { INTERRUPTED, SetupStopped, UsageError } from "./lib/deps.js";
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

const ask = terminalAsk({ command: `run setup:azure -- ${args.join(" ")}`, interrupted: INTERRUPTED, onInterrupt: () => stop.abort() });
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
