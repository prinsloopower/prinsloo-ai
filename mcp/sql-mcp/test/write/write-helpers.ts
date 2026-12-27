import { expect } from "vitest";
import type { Database, ReasonClass } from "../../src/engine/database.js";
import { nodeQueryEngine } from "../query/node-parser.js";
import { callMcp, captureConsole, harness, signIn, type Harness } from "../signin/helpers.js";

export const ASK = "Add the two new items, please.";

export interface WriteResult {
  isError?: boolean;
  content: { type: string; text: string }[];
  structuredContent?: Record<string, unknown>;
}

/** A signed-in Staff member on a Deployment at `tier`, over a real Database. */
export async function writer(database: Database, tier: string, classify?: (e: unknown) => ReasonClass, env: Record<string, string | undefined> = {}) {
  const h = await harness({ PERMISSION_TIER: tier, ...env }, { realMcp: true, database, queryEngine: nodeQueryEngine, ...(classify ? { classify } : {}) });
  const s = await signIn(h);
  return { h, token: s.access_token };
}

/** One Tool call, its answer, and the Audit records it left. */
export async function call(h: Harness, token: string, tool: string, args: Record<string, unknown>) {
  let result: WriteResult | undefined;
  const lines = await captureConsole(async () => {
    const res = await callMcp(h, token, "/mcp", { jsonrpc: "2.0", id: 21, method: "tools/call", params: { name: tool, arguments: { request_text: ASK, ...args } } });
    expect(res.status).toBe(200);
    result = ((await res.json()) as { result: WriteResult }).result;
  });
  const records = lines
    .map((l) => { try { return JSON.parse(l) as Record<string, unknown>; } catch { return null; } })
    .filter((l): l is Record<string, unknown> => l?.type === "audit");
  return { result: result!, records, lines };
}
