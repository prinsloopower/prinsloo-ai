import { execFileSync } from "node:child_process";
import { createInterface } from "node:readline/promises";
import type { CommandDeps } from "./startup.js";
import { listenOnLoopback, openSystemBrowser, type SignInDeps } from "./signin.js";

/** The first Ctrl+C stops the run, which then says what is left to undo. A second ends the process at once. */
export function interruptible(): { interrupt: () => void; interrupted: Promise<never> } {
  let interrupt: () => void = () => {};
  const interrupted = new Promise<never>((_, reject) => (interrupt = () => reject(new Error("interrupted"))));
  process.once("SIGINT", interrupt);
  return { interrupt, interrupted };
}

/** Prints a question in the terminal and gives the line typed. Rejects when there is no terminal to type in. */
export const terminalAsk = (interrupt?: () => void) => async (question: string): Promise<string> => {
  const terminal = createInterface({ input: process.stdin, output: process.stdout });
  // The terminal takes Ctrl+C for itself while it waits for a line.
  if (interrupt) terminal.once("SIGINT", interrupt);
  const closed = new Promise<never>((_, reject) => terminal.once("close", () => reject(new Error("there is no terminal to answer in"))));
  try {
    // A question that ends in a line break makes the terminal redraw over the lines above it.
    return await Promise.race([terminal.question(question.includes("\n") ? `${question}\n` : question), closed]);
  } finally {
    closed.catch(() => {});
    terminal.close();
  }
};

/** The machine a measuring command runs on: its Sign-in, clock, console and git checkout. */
export function machine(): { signInDeps: SignInDeps } & Omit<CommandDeps, "connect" | "secrets"> {
  return {
    signInDeps: { fetch, openBrowser: openSystemBrowser, listen: listenOnLoopback, cachePath: "bench/.signin.json" },
    reportsDir: "bench/reports",
    harnessCommit: () => {
      const commit = execFileSync("git", ["rev-parse", "--short", "HEAD"], { encoding: "utf8" }).trim();
      const dirty = execFileSync("git", ["status", "--porcelain", "--", "bench", "src", ":(exclude)bench/reports"], { encoding: "utf8" }).trim() !== "";
      return dirty ? `${commit} with uncommitted changes` : commit;
    },
    now: Date.now,
    sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
    log: (line) => console.log(line),
    error: (line) => console.error(line),
  };
}
