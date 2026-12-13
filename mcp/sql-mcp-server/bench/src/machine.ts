import { execFileSync } from "node:child_process";
import type { CommandDeps } from "./startup.js";
import { listenOnLoopback, openSystemBrowser, type SignInDeps } from "./signin.js";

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
