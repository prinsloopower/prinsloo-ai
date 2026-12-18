import { type Azure, CallFailed, everyPage, isNotFound, throughOutage } from "./az.js";
import { SetupStopped } from "./deps.js";

const GRAPH = "https://graph.microsoft.com/v1.0";
const REQUEST_MS = 60_000;

/**
 * Microsoft Graph, for the Entra directory of one subscription. `az rest` would ask the directory of
 * the CLI's default subscription instead, whichever is named, so setup gets a token for this one and
 * sends the requests itself.
 */
export class Graph {
  private token: Promise<string> | undefined;

  constructor(private readonly azure: Azure) {}

  /** What is at a path, or undefined when there is nothing. */
  async get<T>(path: string, headers?: Record<string, string>): Promise<T | undefined> {
    try {
      return await this.send<T>("GET", path, undefined, headers);
    } catch (e) {
      if (isNotFound(e)) return undefined;
      throw e;
    }
  }

  /** Every page of a list. */
  list<T>(path: string, headers?: Record<string, string>): Promise<T[]> {
    return everyPage<T>(path, (next) => this.get(next.replace(GRAPH, ""), headers));
  }

  /**
   * One request, tried again through a short outage when it is a read or a deletion, which can be sent twice
   * without harm. Its body never holds a secret. Its answer can, so it is never printed.
   */
  send<T = void>(method: "GET" | "POST" | "PATCH" | "DELETE", path: string, body?: unknown, headers?: Record<string, string>): Promise<T> {
    const once = () => this.sendOnce<T>(method, path, body, headers);
    return method === "GET" || method === "DELETE" ? throughOutage(this.azure.run, "Microsoft Graph", once) : once();
  }

  /** A read that Microsoft Graph takes as a POST, so it is tried again through a short outage as a GET is. */
  ask<T>(path: string, body: unknown): Promise<T> {
    return throughOutage(this.azure.run, "Microsoft Graph", () => this.sendOnce<T>("POST", path, body));
  }

  private async sendOnce<T>(method: string, path: string, body?: unknown, headers?: Record<string, string>): Promise<T> {
    const { run } = this.azure;
    for (let renewed = false; ; renewed = true) {
      const token = await (this.token ??= this.azure.token("https://graph.microsoft.com"));
      run.check();
      let response: Response;
      let text: string;
      try {
        response = await run.deps.fetch(`${GRAPH}${path}`, {
          method,
          headers: { ...headers, authorization: `Bearer ${token}`, ...(body === undefined ? {} : { "content-type": "application/json" }) },
          ...(body === undefined ? {} : { body: JSON.stringify(body) }),
          signal: AbortSignal.timeout(REQUEST_MS),
        });
        text = await response.text();
      } catch (e) {
        run.check();
        throw new SetupStopped(`Setup could not reach Microsoft Graph, which holds Entra ID's registrations: ${e instanceof Error ? e.message : String(e)}. Check this computer's network, then run the same command again.`);
      }
      run.check();
      if (response.ok) return (text ? JSON.parse(text) : undefined) as T;
      // A token can run out during a long apply.
      if (response.status === 401 && !renewed) {
        this.token = undefined;
        continue;
      }
      throw new CallFailed(`${method} ${GRAPH}${path.split("?")[0]}`, problemIn(text) ?? `it answered with status ${response.status}`, response.status);
    }
  }
}

/** What Microsoft Graph says went wrong, and nothing else its answer may hold. */
function problemIn(text: string): string | undefined {
  try {
    const { error } = JSON.parse(text) as { error?: { code?: string; message?: string } };
    return error && `${error.code ?? "error"}: ${error.message ?? ""}`.slice(0, 1000);
  } catch {
    return undefined;
  }
}
