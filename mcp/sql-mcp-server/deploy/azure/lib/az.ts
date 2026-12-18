import { existsSync } from "node:fs";
import { win32 } from "node:path";
import type { Spawn } from "../../cloudflare/lib/wrangler.js";
import { type Run, type RunResult, SetupStopped } from "./deps.js";

type Cli = { command: string; before: string[]; env: Record<string, string> };
type Environment = Record<string, string | undefined>;

/**
 * How to start the Azure CLI without a shell. On Windows it is `az.cmd`, which Node will not start
 * without one, so this finds that file and runs the Python beside it, as the file itself does. That
 * Python would write the Windows code page to a pipe, so it is told to write UTF-8.
 */
export function findAz(env: Environment, platform: string = process.platform, exists: (p: string) => boolean = existsSync): Cli | undefined {
  if (platform !== "win32") return { command: "az", before: [], env: {} };
  const path = Object.entries(env).find(([k]) => k.toLowerCase() === "path")?.[1] ?? "";
  for (const folder of path.split(";").map((p) => p.trim().replace(/^"|"$/g, "")).filter(Boolean)) {
    if (exists(win32.join(folder, "az.exe"))) return { command: win32.join(folder, "az.exe"), before: [], env: {} };
    const python = win32.join(folder, "..", "python.exe");
    if (exists(win32.join(folder, "az.cmd")) && exists(python)) return { command: python, before: ["-X", "utf8", "-IBm", "azure.cli"], env: { AZ_INSTALLER: "MSI" } };
  }
  return undefined;
}

/** Runs the Azure CLI with an argument array: no shell, so no id is rewritten and no value needs quoting. */
export function azRunner(spawn: Spawn, signal: AbortSignal, env: Environment = process.env, platform?: string, exists?: (p: string) => boolean) {
  return (args: string[]): Promise<RunResult> => {
    const cli = findAz(env, platform, exists);
    if (!cli) return Promise.reject(Object.assign(new Error("the Azure CLI was not found"), { code: "ENOENT" }));
    return new Promise((resolve, reject) => {
      const child = spawn(cli.command, [...cli.before, ...args], {
        env: { ...env, ...cli.env },
        shell: false,
        stdio: ["ignore", "pipe", "pipe"],
        windowsHide: true,
      });
      let stdout = "";
      let stderr = "";
      // Ctrl+C ends the call in progress, but not the ones that clean up after it.
      const end = () => child.kill();
      if (!signal.aborted) signal.addEventListener("abort", end, { once: true });
      // Set on the stream, so a character that arrives in two pieces is still read as one.
      child.stdout?.setEncoding("utf8").on("data", (text: string) => (stdout += text));
      child.stderr?.setEncoding("utf8").on("data", (text: string) => (stderr += text));
      child.on("error", reject);
      child.on("close", (code: number | null) => {
        signal.removeEventListener("abort", end);
        resolve({ code: code ?? 1, stdout, stderr });
      });
    });
  };
}

/** A call to Azure that failed: what was called, what Azure said, and the HTTP status where setup saw one. */
export class CallFailed extends Error {
  constructor(
    readonly call: string,
    readonly detail: string,
    readonly status?: number,
  ) {
    super(`${call} failed: ${detail}`);
  }
}

/** Where a subscription has never used a kind of resource, Azure refuses to look for one rather than finding none. */
const NOT_FOUND = /ERROR: Not Found(?:\(|\s*$)|\b(?:ResourceNotFound|ResourceGroupNotFound|Request_ResourceNotFound|DeploymentNotFound|ParentResourceNotFound|MissingSubscriptionRegistration)\b/;
const FORBIDDEN = /\bAuthorizationFailed\b|ERROR: Forbidden\(|\bAuthorization_RequestDenied\b|does not have authorization/;

/** Azure is out for a moment, or asks for fewer requests. `az rest` gives the status in words, and does not try again itself. */
const OUTAGE = /ERROR: (Too Many Requests|Bad Gateway|Service Unavailable|Gateway Time-?out)(?:\(|\s*$)/i;
/** The same statuses, where a service gives the number. */
export const OUTAGE_STATUSES = [429, 502, 503, 504];
const OUTAGE_MS = 2 * 60_000;
const OUTAGE_RETRY_MS = 10_000;
const OUTAGE_LIMIT = `${OUTAGE_MS / 60_000} minutes`;

const outageIn = (e: unknown): string | undefined => {
  if (!(e instanceof CallFailed)) return undefined;
  return e.status === undefined ? OUTAGE.exec(e.detail)?.[1] : OUTAGE_STATUSES.includes(e.status) ? `status ${e.status}` : undefined;
};

/** A service that answered badly for longer than setup waits. `brief` says it without the call. */
export class Outage extends SetupStopped {
  readonly brief: string;
  constructor(service: string, call: string, why: string) {
    const after = `This usually passes: wait a few minutes, then run the same command again.`;
    super(`${service} did not answer ${call} properly for ${OUTAGE_LIMIT} (${why}). ${after}`);
    this.brief = `${service} did not answer properly for ${OUTAGE_LIMIT} (${why}). ${after}`;
  }
}

/** Until when each service's outage has been announced, for each run, so requests sent together say it once. */
const announced = new WeakMap<Run, Map<string, number>>();

/** Repeats a request through a short outage. Only for a read or a deletion, which can be sent twice without harm. */
export async function throughOutage<T>(run: Run, service: string, send: () => Promise<T>): Promise<T> {
  const until = run.deps.now() + OUTAGE_MS;
  for (let said = false; ; said = true) {
    try {
      return await send();
    } catch (e) {
      const why = outageIn(e);
      if (!why) throw e;
      if (run.deps.now() >= until) throw new Outage(service, (e as CallFailed).call, why);
      const quiet = announced.get(run) ?? new Map<string, number>();
      announced.set(run, quiet);
      if (!said && (quiet.get(service) ?? -Infinity) <= run.deps.now()) {
        quiet.set(service, until);
        run.step(`${service} is not answering properly just now (${why}). Trying again for up to ${OUTAGE_LIMIT}.`);
      }
      await run.wait(OUTAGE_RETRY_MS);
    }
  }
}

/** The Azure CLI for one subscription, which every call names, so the CLI's own default never matters. */
export class Azure {
  constructor(
    readonly run: Run,
    readonly subscription?: string,
  ) {}

  /** The call's output. `evenIfStopped` is for putting things back after Ctrl+C. */
  async command(args: string[], opts: { evenIfStopped?: boolean } = {}): Promise<string> {
    if (!opts.evenIfStopped) this.run.check();
    const named = this.subscription ? ["--subscription", this.subscription] : [];
    let result: RunResult;
    try {
      result = await this.run.deps.az([...args, ...named, "--only-show-errors", "--output", "json"]);
    } catch (e) {
      if ((e as { code?: string }).code === "ENOENT") throw new SetupStopped(NO_AZ);
      throw e;
    }
    if (!opts.evenIfStopped) this.run.check();
    if (result.code === 0) return result.stdout;
    const detail = result.stderr.trim().slice(0, 3000) || `it exited with code ${result.code} and said nothing`;
    if (/\baz login\b/.test(detail)) {
      // For a sign-in to one directory, Azure gives the whole command.
      const command = /^az login .+$/m.exec(detail)?.[0].trim() ?? "az login";
      throw new SetupStopped(`Azure needs you to sign in. Run ${command}, choose the right account in the browser, then run the same command again.`);
    }
    // During an outage Azure sends a web page, which says nothing the status does not.
    throw new CallFailed(callName(args), OUTAGE.test(detail) ? `ERROR: ${OUTAGE.exec(detail)![1]}` : detail);
  }

  async json<T>(args: string[]): Promise<T> {
    return readJson<T>(await this.command(args), callName(args));
  }

  /** A resource, or undefined when there is none. */
  async get<T>(url: string): Promise<T | undefined> {
    try {
      return await throughOutage(this.run, "Azure", () => this.json<T>(["rest", "--method", "get", "--url", url]));
    } catch (e) {
      if (isNotFound(e)) return undefined;
      throw e;
    }
  }

  /** Every page of a list. */
  list<T>(url: string): Promise<T[]> {
    return everyPage<T>(url, (next) => this.get(next));
  }

  async delete(url: string): Promise<void> {
    await throughOutage(this.run, "Azure", () => this.command(["rest", "--method", "delete", "--url", url]));
  }

  /** An access token for another service, remembered so it is never printed. */
  async token(resource: string): Promise<string> {
    const { accessToken } = await this.json<{ accessToken: string }>(["account", "get-access-token", "--resource", resource]);
    return this.run.hide(accessToken);
  }
}

/** Follows a list's links from page to page. Azure and Microsoft Graph name the link differently. */
export async function everyPage<T>(first: string, get: (url: string) => Promise<{ value?: T[]; nextLink?: string; "@odata.nextLink"?: string } | undefined>): Promise<T[]> {
  const all: T[] = [];
  for (let next: string | undefined = first; next; ) {
    const page = await get(next);
    all.push(...(page?.value ?? []));
    next = page?.nextLink ?? page?.["@odata.nextLink"];
  }
  return all;
}

export const NO_AZ =
  "The Azure CLI is not installed, or this terminal cannot find it. Install it from https://aka.ms/installazurecli, open a new terminal, then run the same command again.";

export const isNotFound = (e: unknown) => e instanceof CallFailed && (e.status === 404 || NOT_FOUND.test(e.detail));
export const isForbidden = (e: unknown) => e instanceof CallFailed && (e.status === 403 || FORBIDDEN.test(e.detail));

/** The call as a person would name it: its words, and a request's address without its query. */
function callName(args: string[]): string {
  if (args[0] === "rest") return `az rest ${args[2]} ${args[4]!.split("?")[0]}`;
  const flag = args.findIndex((a) => a.startsWith("-"));
  return `az ${args.slice(0, flag === -1 ? undefined : flag).join(" ")}`;
}

/** Parses the CLI's output. A failure never echoes it, because it can hold a token. */
function readJson<T>(text: string, call: string): T {
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new SetupStopped(`${call} gave output setup cannot read. Run az upgrade, then run the same command again.`);
  }
}
