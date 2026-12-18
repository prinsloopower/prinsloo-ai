import { type CheckScript, type Files, type Prompt, SetupStopped } from "../../cloudflare/lib/setup.js";
import type { RunResult } from "../../cloudflare/lib/wrangler.js";

export { SetupStopped };
export type { CheckScript, Files, Prompt, RunResult };

/** How setup signs in to the Database: the person's own Azure access token, or the Database account's password. */
export type SqlAuth = { token: string } | { user: string; password: string };
export type SqlTarget = { server: string; database: string };
/** One open connection. `query` gives the first result set's rows. */
export interface SqlSession {
  query<T = Record<string, unknown>>(sql: string): Promise<T[]>;
  close(): Promise<void>;
}

/** Everything the setup command touches outside itself, so tests can stand in for each. */
export interface AzureDeps {
  /** The Azure CLI, started with an argument array and no shell. */
  az(args: string[]): Promise<RunResult>;
  connect(target: SqlTarget, auth: SqlAuth): Promise<SqlSession>;
  /** Used for Key Vault, so a secret goes in a request's body and never on a command line, and for Microsoft Graph. */
  fetch: typeof fetch;
  script(path: CheckScript, url: string): Promise<RunResult>;
  ask(prompt: Prompt): Promise<string>;
  say(text: string): void;
  files: Files;
  randomBytes(n: number): Uint8Array;
  sleep(ms: number): Promise<void>;
  now(): number;
  /** Aborted by Ctrl+C or a request to end. */
  signal: AbortSignal;
  /** This computer and process, which a firewall rule's name records, so a later run can tell whether it is in use. */
  process: { host: string; pid: number; isRunning(pid: number): boolean };
}

/** Wrong arguments: the command says how to use it and exits 2. */
export class UsageError extends Error {}

/** One run of the command: what it says, what it must never say, and whether it was told to stop. */
export class Run {
  private readonly hidden = new Set<string>();
  private readonly stopped: Promise<never>;

  constructor(readonly deps: AzureDeps) {
    this.stopped = new Promise((_, reject) => {
      const stop = () => reject(interrupted());
      if (deps.signal.aborted) stop();
      else deps.signal.addEventListener("abort", stop, { once: true });
    });
    this.stopped.catch(() => undefined);
  }

  /** Remembers a secret, so nothing this run prints can hold it. */
  hide(secret: string): string {
    if (secret) this.hidden.add(secret);
    return secret;
  }

  clean(text: string): string {
    let out = text;
    for (const secret of [...this.hidden].sort((a, b) => b.length - a.length)) out = out.split(secret).join("***");
    return out;
  }

  say(text: string): void {
    this.deps.say(this.clean(text));
  }

  /** A line that opens with the clock time, so nobody has to time a deployment by hand. */
  step(text: string): void {
    const t = new Date(this.deps.now());
    const two = (n: number) => String(n).padStart(2, "0");
    this.say(`[${two(t.getHours())}:${two(t.getMinutes())}:${two(t.getSeconds())}] ${text}`);
  }

  /** Stops here if Ctrl+C was pressed. */
  check(): void {
    if (this.deps.signal.aborted) throw interrupted();
  }

  /** Waits for `work`, or stops at once on Ctrl+C. Only for work that leaves nothing behind when abandoned. */
  async orStop<T>(work: Promise<T>): Promise<T> {
    this.check();
    return Promise.race([work, this.stopped]);
  }

  wait(ms: number): Promise<void> {
    return this.orStop(this.deps.sleep(ms));
  }
}

export const INTERRUPTED = "setup was interrupted. Run the same command again to carry on from here.";
const interrupted = () => new SetupStopped(INTERRUPTED);
