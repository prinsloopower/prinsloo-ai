import type { ChildProcess, SpawnOptions } from "node:child_process";
import { existsSync } from "node:fs";
import { win32 } from "node:path";
import { type Run, type RunResult, SetupStopped } from "./deps.js";

type Spawn = (command: string, args: string[], options: SpawnOptions) => ChildProcess;
type Cli = { command: string; before: string[]; env: Record<string, string> };
type Environment = Record<string, string | undefined>;

/**
 * How to start the Azure CLI without a shell. On Windows it is `az.cmd`, which Node will not start
 * without one, so this finds that file and runs the Python beside it, as the file itself does.
 */
export function findAz(env: Environment, platform: string = process.platform, exists: (p: string) => boolean = existsSync): Cli | undefined {
  if (platform !== "win32") return { command: "az", before: [], env: {} };
  const path = Object.entries(env).find(([k]) => k.toLowerCase() === "path")?.[1] ?? "";
  for (const folder of path.split(";").map((p) => p.trim().replace(/^"|"$/g, "")).filter(Boolean)) {
    if (exists(win32.join(folder, "az.exe"))) return { command: win32.join(folder, "az.exe"), before: [], env: {} };
    const python = win32.join(folder, "..", "python.exe");
    if (exists(win32.join(folder, "az.cmd")) && exists(python)) return { command: python, before: ["-IBm", "azure.cli"], env: { AZ_INSTALLER: "MSI" } };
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
      child.stdout?.on("data", (d: Buffer) => (stdout += d.toString()));
      child.stderr?.on("data", (d: Buffer) => (stderr += d.toString()));
      child.on("error", reject);
      child.on("close", (code: number | null) => {
        signal.removeEventListener("abort", end);
        resolve({ code: code ?? 1, stdout, stderr });
      });
    });
  };
}

/** An Azure CLI call that failed: what was called, and what Azure said. */
export class AzFailed extends Error {
  constructor(
    readonly call: string,
    readonly detail: string,
  ) {
    super(`${call} failed: ${detail}`);
  }
}

const NOT_FOUND = /ERROR: Not Found\(|\b(?:ResourceNotFound|ResourceGroupNotFound|Request_ResourceNotFound|DeploymentNotFound|ParentResourceNotFound)\b/;
const FORBIDDEN = /\bAuthorizationFailed\b|ERROR: Forbidden\(|\bAuthorization_RequestDenied\b|does not have authorization/;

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
    if (/\baz login\b/.test(detail)) throw new SetupStopped("Azure needs you to sign in. Run az login, choose the right account in the browser, then run the same command again.");
    throw new AzFailed(callName(args), detail);
  }

  async json<T>(args: string[]): Promise<T> {
    return readJson<T>(await this.command(args), callName(args));
  }

  /** A resource, or undefined when there is none. */
  async get<T>(url: string): Promise<T | undefined> {
    try {
      return await this.json<T>(["rest", "--method", "get", "--url", url]);
    } catch (e) {
      if (isNotFound(e)) return undefined;
      throw e;
    }
  }

  /** Every page of a list. */
  async list<T>(url: string): Promise<T[]> {
    const all: T[] = [];
    for (let next: string | undefined = url; next; ) {
      const page: { value?: T[]; nextLink?: string; "@odata.nextLink"?: string } | undefined = await this.get(next);
      all.push(...(page?.value ?? []));
      next = page?.nextLink ?? page?.["@odata.nextLink"];
    }
    return all;
  }

  /** A request whose JSON body never holds a secret. Its answer can, so it is never printed. */
  async send<T = void>(method: "post" | "patch", url: string, body: unknown): Promise<T> {
    const args = ["rest", "--method", method, "--url", url, "--body", JSON.stringify(body)];
    const out = await this.command(args);
    return (out.trim() ? readJson<T>(out, callName(args)) : undefined) as T;
  }

  /** An access token for another service, remembered so it is never printed. */
  async token(resource: string): Promise<string> {
    const { accessToken } = await this.json<{ accessToken: string }>(["account", "get-access-token", "--resource", resource]);
    return this.run.hide(accessToken);
  }
}

export const NO_AZ =
  "The Azure CLI is not installed, or this terminal cannot find it. Install it from https://aka.ms/installazurecli, open a new terminal, then run the same command again.";

export const isNotFound = (e: unknown) => e instanceof AzFailed && NOT_FOUND.test(e.detail);
export const isForbidden = (e: unknown) => e instanceof AzFailed && FORBIDDEN.test(e.detail);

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
