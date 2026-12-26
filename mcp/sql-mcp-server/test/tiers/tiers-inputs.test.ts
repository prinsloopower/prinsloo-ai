import { describe, expect, it } from "vitest";
import { queryDatabase } from "../query/catalog.js";
import { auditLines, signedIn } from "../query/mcp-helpers.js";
import { callMcp, captureConsole } from "../signin/helpers.js";

describe("a Tool call whose inputs are not an object", () => {
  it("tier_call_with_inputs_not_an_object_is_refused_and_recorded", async () => {
    const calls: [string, unknown][] = [["insert_rows", "abc"], ["update_rows", 7], ["query", null], ["list_tables", [1]]];
    for (const [tool, args] of calls) {
      const db = queryDatabase();
      const { h, token } = await signedIn(db, { PERMISSION_TIER: "read-write" });
      let answer: { id?: number; result?: { isError?: boolean; content: { text: string }[] } } = {};
      const lines = await captureConsole(async () => {
        const res = await callMcp(h, token, "/mcp", { jsonrpc: "2.0", id: 41, method: "tools/call", params: { name: tool, arguments: args } });
        answer = (await res.json()) as typeof answer;
      });
      // Sent alone, as in a batch, it is a call with no inputs: refused as a Tool result, and recorded.
      expect(answer.id, tool).toBe(41);
      expect(answer.result?.isError, tool).toBe(true);
      expect(answer.result!.content[0]!.text, tool).toMatch(/\(reference /);
      expect(auditLines(lines).map((r) => [r.tool, r.outcome]), tool).toEqual([[tool, expect.objectContaining({ kind: "refusal", reason_class: "invalid_input" })]]);
      expect(db.queries, tool).toEqual([]);
      expect(db.catalogReads, tool).toBe(0);
    }
  });
});
