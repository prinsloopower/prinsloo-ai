import { mkdtempSync, readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { RunFile } from "../../bench/src/run-file.js";
import { signInCommand, type SignInReport } from "../../bench/src/signin-command.js";
import type { StartUnconfigured } from "../../bench/src/signin-run.js";
import { NOT_AUTHENTICATED } from "../../src/app.js";
import { Tokens } from "../../src/signin/tokens.js";
import { SECRET } from "../signin/helpers.js";
import { DEPLOYMENT, world } from "./fake-deployment.js";

const tokens = await Tokens.create(SECRET);
/** As the Server issues them. */
export const ACCESS_TOKEN = await tokens.issue("signin", { v: 1, sub: "staff-123", name: "Ada Analyst" });
export const REFRESH_TOKEN = await tokens.issue("refresh", { v: 1, sub: "staff-123" });
/** Values the sample queries get back in rows. */
export const VALUES = ["Acacia Traders", "wholesale", "Blue Kettle", "kitchen"];

/** One request the Deployment got, as a test sees it. */
export type Request = { token: string | null; method: string; tool?: string; input?: Record<string, any> };

/** The one refusal a call without a valid Sign-in gets. */
export function refusal(origin: string, tokenRefused: boolean, over: { status?: number; body?: unknown; challenge?: string | null } = {}): Response {
  const challenge = over.challenge === undefined ? `Bearer ${tokenRefused ? 'error="invalid_token", ' : ""}resource_metadata="${origin}/.well-known/oauth-protected-resource/mcp"` : over.challenge;
  return Response.json(over.body ?? { jsonrpc: "2.0", id: null, error: { code: -32001, message: NOT_AUTHENTICATED } }, {
    status: over.status ?? 401,
    headers: challenge === null ? {} : { "www-authenticate": challenge },
  });
}

const rows = (columns: string[], data: unknown[][]) => {
  const body = { columns, rows: data, row_count: data.length, cut_short: false };
  return { result: { content: [{ type: "text", text: JSON.stringify(body) }], structuredContent: body } };
};

/** The sign-in command against a Deployment that checks its Sign-in token and answers the sample queries. */
export function signInWorld(
  over: {
    /** Replaces the reply to a call without a valid Sign-in. */
    unsigned?: (r: Request) => Response | undefined;
    /** What the person types, by AI tool. */
    say?: (question: string) => string;
    /** Replaces a signed-in query's answer. */
    change?: NonNullable<Parameters<typeof world>[0]>["change"];
    start?: StartUnconfigured;
    interrupted?: Promise<never>;
    /** The tier whose tools the Deployment lists. */
    tier?: NonNullable<Parameters<typeof world>[0]>["tier"];
  } = {},
) {
  const server = world({
    ...(over.tier ? { tier: over.tier } : {}),
    change: (reply, sent, state) => {
      const changed = over.change?.(reply, sent, state);
      if (changed !== undefined && changed !== reply) return changed;
      if (sent.sql.includes("c.name, c.segment")) return rows(["name", "segment"], [["Acacia Traders", "wholesale"]]);
      if (sent.sql.includes("p.name, p.category")) return rows(["name", "category"], [["Blue Kettle", "kitchen"]]);
      if (/^SELECT c\.id FROM .*<>/.test(sent.sql)) return rows(["id"], [[1]]);
      return reply;
    },
  });
  const w = {
    requests: [] as Request[],
    asked: [] as string[],
    log: [] as string[],
    errors: [] as string[],
    t: Date.UTC(2026, 11, 19, 12),
    reportsDir: mkdtempSync(join(tmpdir(), "signin-")),
    runsDir: mkdtempSync(join(tmpdir(), "signin-runs-")),
  };
  const fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    if ((init?.method ?? "GET") !== "POST") return server.fetch(input, init);
    const token = new Headers(init!.headers).get("authorization")?.replace(/^Bearer /, "") ?? null;
    const body = JSON.parse(String(init!.body)) as { method: string; params?: { name?: string; arguments?: Record<string, unknown> } };
    const request: Request = { token, method: body.method, ...(body.params?.name ? { tool: body.params.name, input: body.params.arguments } : {}) };
    w.requests.push(request);
    if (token === ACCESS_TOKEN) return server.fetch(input, init);
    return over.unsigned?.(request) ?? refusal(DEPLOYMENT, token !== null);
  }) as typeof globalThis.fetch;
  const run = (...args: string[]) =>
    signInCommand(args, {
      fetch,
      signIn: async () => ({ accessToken: ACCESS_TOKEN, refreshToken: REFRESH_TOKEN }),
      ask: async (question) => {
        w.asked.push(question);
        return over.say ? over.say(question) : "yes";
      },
      interrupted: over.interrupted ?? new Promise<never>(() => {}),
      reportsDir: w.reportsDir,
      runsDir: w.runsDir,
      harnessCommit: () => "3ae637c",
      secrets: () => [],
      now: () => w.t,
      sleep: async (ms) => {
        w.t += ms;
      },
      log: (line) => w.log.push(line),
      error: (line) => w.errors.push(line),
      startUnconfigured: () => over.start ?? (() => Promise.reject(new Error("nothing to start"))),
    });
  const text = (dir: string, ending: string) => readFileSync(join(dir, readdirSync(dir).find((f) => f.endsWith(ending))!), "utf8");
  return Object.assign(w, {
    run,
    text: (ending: string) => text(w.reportsDir, ending),
    report: () => JSON.parse(text(w.reportsDir, ".json")) as SignInReport,
    reportName: () => readdirSync(w.reportsDir).find((f) => f.endsWith(".json"))!.replace(/\.json$/, ""),
    runPath: () => join(w.runsDir, readdirSync(w.runsDir)[0]!),
    runFile: () => JSON.parse(text(w.runsDir, ".json")) as RunFile,
  });
}
