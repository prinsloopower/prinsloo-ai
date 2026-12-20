import { StreamableHTTPError } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { MSSQL_VALUE_LIMITS } from "../../src/engine/mssql.js";
import { DATABASE_ERROR_SENTENCE } from "../../src/tools/answer.js";
import { LIST_TABLES } from "../../src/tools/list-tables.js";
import { QUERY } from "../../src/tools/query.js";
import type { Server } from "./harness.js";

/** What the commands that use a Deployment share: their arguments, how they ask, and what each settles before it measures. */

/** Asks the person something, and gives what they typed. */
export type Ask = (question: string) => Promise<string>;

/** Yes, no, or neither: "don't know" and no answer are never a yes. */
export const yesNo = (answer: string): boolean | null => (/^\s*y(es)?\s*$/i.test(answer) ? true : /^\s*no?\s*$/i.test(answer) ? false : null);

/** Ends a step as soon as the run is interrupted, whatever the step is waiting for. */
export const orInterrupted =
  (interrupted: Promise<never>) =>
  <T>(work: Promise<T>): Promise<T> =>
    Promise.race([work, interrupted]);

export const messageOf = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** What a JSON text holds; undefined when it is not JSON. */
export const parsed = (text: string): unknown => {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
};

/** The JSON-RPC error in a body that answers a request. One with no id answers none, such as the 401 an expired Sign-in gets. */
export function rpcErrorOf(body: string): object | undefined {
  const { id, error } = (parsed(body) ?? {}) as { id?: unknown; error?: unknown };
  return id !== undefined && id !== null && error && typeof error === "object" ? error : undefined;
}

/** What a measuring command needs from the machine it runs on, so a test can stand in for it. */
export type CommandDeps<S extends Server = Server> = {
  /** Signs in to the Deployment, in the browser if need be, and connects. */
  connect(deploymentUrl: string): Promise<S & { close(): Promise<void> }>;
  reportsDir: string;
  harnessCommit(): string;
  /** Every credential the run holds, for redaction. */
  secrets(): string[];
  now(): number;
  sleep(ms: number): Promise<void>;
  log(line: string): void;
  error(line: string): void;
};

/** Wrong arguments: the command says why, gives its usage and exits 2. */
export class UsageError extends Error {}

/** A command's arguments: the Deployment's origin, and each named option's value. */
export function commandArgs(args: string[], options: string[]): { deploymentUrl: string; values: Map<string, string> } {
  const values = new Map<string, string>();
  let url: string | undefined;
  for (let i = 0; i < args.length; i++) {
    const a = args[i]!;
    if (options.includes(a)) {
      const value = args[++i] ?? "";
      if (a === IMAGE_TAG && !/^[0-9a-f]{40}$/.test(value)) throw new UsageError(`${IMAGE_TAG} takes the 40-character commit SHA of the running image.`);
      values.set(a, value);
    } else if (a.startsWith("--")) throw new UsageError(`There is no option ${a}.`);
    else if (url !== undefined) throw new UsageError(`There is nothing to do with ${a}: give one Deployment URL.`);
    else url = a;
  }
  if (!url) throw new UsageError("No Deployment URL given.");
  if (!/^https?:\/\//.test(url) || !URL.canParse(url)) throw new UsageError(`${url} is not an http or https URL.`);
  return { deploymentUrl: new URL(url).origin, values };
}

export const IMAGE_TAG = "--image-tag";

export type Engine = "PostgreSQL" | "MS SQL Server";

const WAKE_EVERY_MS = 10_000;
const WAKE_FOR_MS = 120_000;
/** Whether a Tool's text is a Database error's, apart from its reference. */
export const isDatabaseError = (text: string) => Object.values(DATABASE_ERROR_SENTENCE).some((sentence) => text.startsWith(sentence));

/**
 * What must hold before anything is measured: the release is named, the Server answers questions, and
 * its Database is awake. Gives the Engine, which the `query` tool's description tells apart.
 */
export async function startUp(server: Server, imageTag: string | undefined, deps: Pick<CommandDeps, "now" | "sleep" | "log">): Promise<Engine> {
  // A Worker's version carries its version id after a `+`; a container's is the package version alone.
  if (!server.version.includes("+") && imageTag === undefined) {
    throw new UsageError(`The Server reports only version ${server.version}, so name the running image with ${IMAGE_TAG} <its 40-character commit SHA>.`);
  }
  const engine = engineOf(server);
  await wakeDatabase(server, deps);
  return engine;
}

export function engineOf(server: Server): Engine {
  const query = server.tools.find((t) => t.name === QUERY);
  if (!query) throw new Error(`the Server (${server.name} ${server.version}) offers no query tool, so there is nothing to measure`);
  return query.description?.endsWith(MSSQL_VALUE_LIMITS) ? "MS SQL Server" : "PostgreSQL";
}

/** Calls `list_tables` until a paused Database answers, so its wake-up is charged to nothing measured. */
async function wakeDatabase(server: Server, deps: Pick<CommandDeps, "now" | "sleep" | "log">): Promise<void> {
  const started = deps.now();
  for (;;) {
    const asleep = await whyAsleep(server);
    if (!asleep) return;
    if (deps.now() - started >= WAKE_FOR_MS) throw new Error(`the Database did not answer within ${WAKE_FOR_MS / 60_000} minutes: ${asleep}`);
    deps.log(`Waiting for the Database: ${asleep}`);
    await deps.sleep(WAKE_EVERY_MS);
  }
}

/** A Database error's text or a 503's message; undefined once the Database has answered. */
async function whyAsleep(server: Server): Promise<string | undefined> {
  try {
    const answer = await server.call(LIST_TABLES, { request_text: "Which tables can I query?" });
    const text = answer.content[0]?.text ?? "";
    if (!answer.isError) return undefined;
    if (isDatabaseError(text)) return text;
    throw new Error(`the Server refused list_tables: ${text}`);
  } catch (e) {
    if (e instanceof StreamableHTTPError && e.code === 503) return e.message;
    throw e;
  }
}
