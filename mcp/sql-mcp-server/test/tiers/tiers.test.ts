import { describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { nodeDeps } from "../../src/node-deps.js";
import { workerDeps, type WorkerEnv } from "../../src/worker-deps.js";
import { salesDatabase } from "../listing/fake-database.js";
import { queryDatabase } from "../query/catalog.js";
import { ASK, auditLines, callQuery, resultOf, signedIn } from "../query/mcp-helpers.js";
import { baseEnv, callMcp, captureConsole, ORIGIN } from "../signin/helpers.js";

const OBJECT_NAMES = ["sales", "orders", "customers", "kinds", "items", "shapes", "payroll", "salary", "email", "region"];

interface ListedTool {
  name: string;
  description: string;
  inputSchema: unknown;
}

async function toolsAt(tier: string | undefined): Promise<ListedTool[]> {
  const { h, token } = await signedIn(queryDatabase(), { PERMISSION_TIER: tier });
  return ((await (await callMcp(h, token)).json()) as { result: { tools: ListedTool[] } }).result.tools;
}

const names = (tools: ListedTool[]) => tools.map((t) => t.name);

describe("the Permission tier", () => {
  it("tier_tools_listed_per_tier", async () => {
    const expected: [string | undefined, string[]][] = [
      [undefined, ["list_tables", "query"]],
      ["read-only", ["list_tables", "query"]],
      ["read-write", ["list_tables", "query", "insert_rows", "update_rows"]],
      ["read-write-delete", ["list_tables", "query", "insert_rows", "update_rows", "delete_rows"]],
      // A setting is trimmed before it is matched.
      [" read-write\n", ["list_tables", "query", "insert_rows", "update_rows"]],
    ];
    for (const [tier, tools] of expected) {
      const listed = await toolsAt(tier);
      expect(names(listed), String(tier)).toEqual(tools);
      // Every description is static and names no Object.
      for (const t of listed) for (const name of OBJECT_NAMES) expect(t.description.toLowerCase(), `${t.name}: ${name}`).not.toContain(name);
    }
  });

  it("tier_full_lists_read_write_delete_tools", async () => {
    expect(await toolsAt("full")).toEqual(await toolsAt("read-write-delete"));
  });

  it("tier_call_above_tier_is_refused_and_recorded", async () => {
    const above: [string, string, Record<string, unknown>][] = [
      ["read-only", "insert_rows", { rows: [{ id: 1, total: 2 }] }],
      ["read-only", "update_rows", { rows: [{ key: { id: 1 }, set: { total: 2 } }] }],
      ["read-only", "delete_rows", { keys: [{ id: 1 }] }],
      ["read-write", "delete_rows", { keys: [{ id: 1 }] }],
    ];
    for (const [tier, tool, rows] of above) {
      const db = queryDatabase();
      const { h, token } = await signedIn(db, { PERMISSION_TIER: tier });
      const lines = await captureConsole(async () => {
        const res = await callMcp(h, token, "/mcp", { jsonrpc: "2.0", id: 11, method: "tools/call", params: { name: tool, arguments: { request_text: ASK, schema: "sales", table: "orders", ...rows } } });
        const r = await resultOf(res);
        expect(r.isError, `${tier} ${tool}`).toBe(true);
        expect(r.content[0]!.text).toContain("This Deployment does not allow changes of this kind.");
      });
      const records = auditLines(lines);
      expect(records, `${tier} ${tool}`).toHaveLength(1);
      expect(records[0]).toMatchObject({ tool, outcome: { kind: "refusal", reason_class: "tier" } });
      expect(records[0]!.statements).toEqual([]);
      // Nothing reached the Database.
      expect(db.queries).toEqual([]);
      expect(db.catalogReads).toBe(0);
    }
    // A name that is no tool at all is the MCP SDK's to answer, and leaves no record.
    const { h, token } = await signedIn(queryDatabase(), { PERMISSION_TIER: "read-only" });
    const lines = await captureConsole(async () => {
      await callMcp(h, token, "/mcp", { jsonrpc: "2.0", id: 12, method: "tools/call", params: { name: "drop_table", arguments: { request_text: ASK } } });
    });
    expect(auditLines(lines)).toEqual([]);
  });

  it("tier_call_above_tier_in_a_batch_is_refused_and_recorded", async () => {
    const db = queryDatabase();
    const { h, token } = await signedIn(db, { PERMISSION_TIER: "read-write" });
    const args = { request_text: ASK, schema: "sales", table: "orders" };
    const batch = [
      { jsonrpc: "2.0", id: 21, method: "tools/call", params: { name: "delete_rows", arguments: { ...args, keys: [{ id: 1 }] } } },
      { jsonrpc: "2.0", id: 22, method: "tools/call", params: { name: "delete_rows", arguments: { ...args, keys: [{ id: 2 }] } } },
      { jsonrpc: "2.0", id: 23, method: "tools/call", params: { name: "query", arguments: { request_text: ASK, sql: "SELECT o.id FROM sales.orders o" } } },
      { jsonrpc: "2.0", id: 24, method: "tools/list" },
    ];
    let answers: { id: number; result?: { isError?: boolean; content: { text: string }[] }; error?: { message: string } }[] = [];
    const lines = await captureConsole(async () => {
      answers = (await (await callMcp(h, token, "/mcp", batch)).json()) as typeof answers;
    });
    // Each call above the tier in a batch is refused, and recorded, as it is alone. Every other Tool call in it is
    // refused as well, and recorded too: no Tool call goes unrecorded.
    const records = auditLines(lines);
    expect(records.map((r) => [r.tool, r.outcome])).toEqual([
      ["delete_rows", expect.objectContaining({ kind: "refusal", reason_class: "tier" })],
      ["delete_rows", expect.objectContaining({ kind: "refusal", reason_class: "tier" })],
      ["query", expect.objectContaining({ kind: "refusal", reason_class: "invalid_input" })],
    ]);
    for (const id of [21, 22]) {
      const answer = answers.find((a) => a.id === id)!;
      expect(answer.result?.isError, String(id)).toBe(true);
      expect(answer.result!.content[0]!.text).toContain("This Deployment does not allow changes of this kind.");
    }
    // The rest of such a batch is not run: each request is to be sent on its own. Nothing reached the Database.
    const query = answers.find((a) => a.id === 23)!;
    expect(query.result?.isError).toBe(true);
    expect(query.result!.content[0]!.text).toMatch(/on its own\. \(reference /);
    expect(answers.find((a) => a.id === 24)?.error?.message).toMatch(/on its own/);
    expect(db.queries).toEqual([]);
    expect(db.catalogReads).toBe(0);
  });

  it("query_refuses_writes_at_every_tier", async () => {
    const writes = ["INSERT INTO sales.orders (id, total) VALUES (1, 2)", "UPDATE sales.orders SET total = 2 WHERE id = 1", "DELETE FROM sales.orders WHERE id = 1"];
    for (const tier of ["read-only", "read-write", "read-write-delete", "full"]) {
      const db = queryDatabase();
      const { h, token } = await signedIn(db, { PERMISSION_TIER: tier });
      for (const sql of writes) {
        const r = await resultOf(await callQuery(h, token, { request_text: ASK, sql }));
        expect(r.isError, `${tier}: ${sql}`).toBe(true);
        expect(r.content[0]!.text).toContain("it must be exactly one SELECT");
      }
      expect(db.queries, tier).toEqual([]);
    }
  });

  it("tier_unknown_value_answers_503_on_both_runtimes", async () => {
    const worker = (tier: string) =>
      createApp({
        ...workerDeps({ HYPERDRIVE: { connectionString: "postgres://u:p@localhost:1/x" } } as unknown as WorkerEnv, async () => { throw new Error(); }),
        env: baseEnv({ PERMISSION_TIER: tier }),
      });
    const node = (tier: string) =>
      createApp(
        nodeDeps(
          baseEnv({ ENGINE: "mssql", DATABASE_URL: "Server=a;Database=b;User Id=u;Password=p", PUBLIC_URL: ORIGIN, PERMISSION_TIER: tier }),
          () => salesDatabase(),
        ),
      );
    for (const tier of ["READ-ONLY", "Read-Write", "write", "readonly", "read_write", "full-access"]) {
      for (const [runtime, app] of [["worker", worker(tier)], ["node", node(tier)]] as const) {
        const mcp = await app.request(`${ORIGIN}/mcp`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
        expect(mcp.status, `${runtime} ${tier}`).toBe(503);
        expect(await mcp.text()).toBe("Deployment misconfigured: PERMISSION_TIER");
        const health = (await (await app.request(`${ORIGIN}/healthz`)).json()) as Record<string, unknown>;
        expect(health, `${runtime} ${tier}`).toEqual({ status: "degraded", config: "invalid", variable: "PERMISSION_TIER" });
      }
    }
  });
});
