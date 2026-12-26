import { describe, expect, it } from "vitest";
import { queryDatabase } from "../query/catalog.js";
import { ASK, auditLines, signedIn } from "../query/mcp-helpers.js";
import { callMcp, captureConsole } from "../signin/helpers.js";

describe("the Permission tier, in a batch", () => {
  it("tier_batch_with_inputs_not_an_object_is_refused_and_recorded", async () => {
    const db = queryDatabase();
    const { h, token } = await signedIn(db, { PERMISSION_TIER: "read-write" });
    const batch = [
      { jsonrpc: "2.0", id: 31, method: "tools/call", params: { name: "insert_rows", arguments: "abc" } },
      { jsonrpc: "2.0", id: 32, method: "tools/call", params: { name: "query", arguments: 7 } },
      { jsonrpc: "2.0", id: 33, method: "tools/call", params: { name: "delete_rows", arguments: { request_text: ASK, schema: "sales", table: "orders", keys: [{ id: 1 }] } } },
    ];
    let status = 0;
    let answers: { id: number; result?: { isError?: boolean } }[] = [];
    const lines = await captureConsole(async () => {
      const res = await callMcp(h, token, "/mcp", batch);
      status = res.status;
      answers = (await res.json()) as typeof answers;
    });
    // Inputs that are not an object are no inputs at all: the batch is still answered, and every call in it recorded.
    expect(status).toBe(200);
    expect(auditLines(lines).map((r) => [r.tool, r.outcome])).toEqual([
      ["insert_rows", expect.objectContaining({ kind: "refusal", reason_class: "invalid_input" })],
      ["query", expect.objectContaining({ kind: "refusal", reason_class: "invalid_input" })],
      ["delete_rows", expect.objectContaining({ kind: "refusal", reason_class: "tier" })],
    ]);
    expect(answers.map((a) => [a.id, a.result?.isError])).toEqual([[31, true], [32, true], [33, true]]);
    expect(db.queries).toEqual([]);
    expect(db.catalogReads).toBe(0);
  });
});
