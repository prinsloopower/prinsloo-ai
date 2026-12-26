import { describe, expect, it } from "vitest";
import { FakeDatabase } from "../listing/fake-database.js";
import { callMcp } from "../signin/helpers.js";
import { call, writer } from "./write-helpers.js";

/**
 * The Change tools' fake catalog:
 * - `sales.orders (id key, total)` and `sales.customers (id key, name, email not granted)`;
 * - `sales.notes (body)`, with no primary key; `sales.badges (code key not granted, label)`, whose key is Hidden;
 * - `sales.gauges (id key, r)`, where `r` is a type queries cannot read;
 * - `hr.payroll`, granted nothing.
 */
function writeDatabase(): FakeDatabase {
  return new FakeDatabase()
    .table("sales", "orders", [["id", "integer", true, true, true], ["total", "numeric"]])
    .table("sales", "customers", [["id", "integer", true, true, true], ["name", "text"], ["email", "text", false]])
    .table("sales", "notes", [["body", "text"]])
    .table("sales", "badges", [["code", "text", false, true, true], ["label", "text"]])
    .table("sales", "gauges", [["id", "integer", true, true, true], ["r", "regclass", true, false]])
    .table("hr", "payroll", [["id", "integer", false, true, true], ["salary", "numeric", false]]);
}

const OBJECT_NAMES = ["orders", "customers", "notes", "badges", "gauges", "payroll", "salary", "email", "total"];

/** The sentence an answer gives, without its reference. */
const sentence = (text: string) => text.replace(/ \(reference [0-9a-f-]{36}\)$/, "");

async function refusal(db: FakeDatabase, tier: string, tool: string, args: Record<string, unknown>) {
  const { h, token } = await writer(db, tier);
  const { result, records } = await call(h, token, tool, args);
  expect(result.isError, JSON.stringify(args)).toBe(true);
  expect(records).toHaveLength(1);
  const outcome = records[0]!.outcome as { kind: string; reason_class: string };
  expect(outcome.kind).toBe("refusal");
  return { text: sentence(result.content[0]!.text), reasonClass: outcome.reason_class };
}

describe("the Change tools' checks", () => {
  it("write_tools_refuse_malformed_inputs", async () => {
    const t = { schema: "sales", table: "orders" };
    const bad: [string, Record<string, unknown>][] = [
      ["insert_rows", { ...t }],
      ["insert_rows", { ...t, rows: [] }],
      ["insert_rows", { ...t, rows: {} }],
      ["insert_rows", { ...t, rows: [{}] }],
      ["insert_rows", { ...t, rows: [[1, 2]] }],
      ["insert_rows", { ...t, rows: [{ id: { nested: 1 } }] }],
      ["insert_rows", { ...t, rows: [{ id: [1] }] }],
      ["insert_rows", { schema: "", table: "orders", rows: [{ id: 1 }] }],
      ["insert_rows", { schema: "sales", table: 7, rows: [{ id: 1 }] }],
      ["insert_rows", { ...t, request_text: "", rows: [{ id: 1 }] }],
      ["update_rows", { ...t, rows: [{ key: { id: 1 } }] }],
      ["update_rows", { ...t, rows: [{ key: { id: 1 }, set: {} }] }],
      ["update_rows", { ...t, rows: [{ key: {}, set: { total: 1 } }] }],
      ["update_rows", { ...t, rows: [{ key: { id: 1 }, set: { total: 1 }, where: "1=1" }] }],
      ["delete_rows", { ...t, keys: [{}] }],
      ["delete_rows", { ...t, rows: [{ id: 1 }] }],
    ];
    for (const [tool, args] of bad) {
      const db = writeDatabase();
      const r = await refusal(db, "read-write-delete", tool, args);
      expect(r.reasonClass, `${tool} ${JSON.stringify(args)}`).toBe("invalid_input");
      expect(r.text).toMatch(/^The request was not accepted: /);
      for (const name of OBJECT_NAMES) expect(r.text.toLowerCase(), name).not.toContain(name);
      expect(db.changes).toEqual([]);
    }
  });

  it("write_tools_limits_hold_at_their_edges", async () => {
    const rows = (n: number) => Array.from({ length: n }, (_, i) => ({ id: i, total: i }));
    const { h, token } = await writer(writeDatabase(), "read-write");
    expect((await call(h, token, "insert_rows", { schema: "sales", table: "orders", rows: rows(100) })).result.structuredContent).toEqual({ inserted: 100 });
    const over = await refusal(writeDatabase(), "read-write", "insert_rows", { schema: "sales", table: "orders", rows: rows(101) });
    expect(over).toEqual({ reasonClass: "invalid_input", text: "The request was not accepted: rows must be a list of 1–100 items." });
    // A name of 128 characters is checked against the catalog; one of 129 is refused before it.
    const long = (n: number) => "x".repeat(n);
    expect((await refusal(writeDatabase(), "read-write", "insert_rows", { schema: "sales", table: long(128), rows: [{ id: 1 }] })).reasonClass).toBe("hidden_object");
    expect((await refusal(writeDatabase(), "read-write", "insert_rows", { schema: "sales", table: long(129), rows: [{ id: 1 }] })).reasonClass).toBe("invalid_input");
    expect((await refusal(writeDatabase(), "read-write", "insert_rows", { schema: long(129), table: "orders", rows: [{ id: 1 }] })).reasonClass).toBe("invalid_input");
    expect((await refusal(writeDatabase(), "read-write", "insert_rows", { schema: "sales", table: "orders", rows: [{ [long(128)]: 1 }] })).reasonClass).toBe("hidden_object");
    expect((await refusal(writeDatabase(), "read-write", "insert_rows", { schema: "sales", table: "orders", rows: [{ [long(129)]: 1 }] })).reasonClass).toBe("invalid_input");
  });

  it("write_tools_refuse_inexact_numbers", async () => {
    const db = writeDatabase();
    const { h, token } = await writer(db, "read-write");
    for (const ok of [2 ** 53 - 1, -(2 ** 53 - 1), 0.1, 123456789012.345, 1e-7, 12345.6789012345]) {
      const r = await call(h, token, "insert_rows", { schema: "sales", table: "orders", rows: [{ id: 1, total: ok }] });
      expect(r.result.isError, String(ok)).toBeFalsy();
    }
    for (const bad of [2 ** 53, -(2 ** 53), 1e300, 0.1 + 0.2, 1234567890.123456]) {
      const r = await refusal(writeDatabase(), "read-write", "insert_rows", { schema: "sales", table: "orders", rows: [{ id: 1, total: bad }] });
      expect(r.reasonClass, String(bad)).toBe("invalid_input");
      expect(r.text).toContain("send it as a string");
    }
    // The same values as strings are passed on as they are.
    const asText = await call(h, token, "insert_rows", { schema: "sales", table: "orders", rows: [{ id: "9007199254740993", total: "1234567890.123456" }] });
    expect(asText.result.isError).toBeFalsy();
    expect(db.changes.at(-1)!.rows[0]!.set).toEqual([["id", "9007199254740993"], ["total", "1234567890.123456"]]);
  });

  it("write_tools_refuse_hidden_table_as_missing", async () => {
    for (const [tool, rows] of [["insert_rows", { rows: [{ id: 1 }] }], ["update_rows", { rows: [{ key: { id: 1 }, set: { salary: 1 } }] }], ["delete_rows", { keys: [{ id: 1 }] }]] as const) {
      const hidden = await refusal(writeDatabase(), "read-write-delete", tool, { schema: "hr", table: "payroll", ...rows });
      const missing = await refusal(writeDatabase(), "read-write-delete", tool, { schema: "hr", table: "nothing_here", ...rows });
      const noSchema = await refusal(writeDatabase(), "read-write-delete", tool, { schema: "nowhere", table: "payroll", ...rows });
      expect(hidden).toEqual(missing);
      expect(hidden).toEqual(noSchema);
      expect(hidden.reasonClass).toBe("hidden_object");
    }
  });

  it("write_tools_refuse_hidden_column_as_missing", async () => {
    const cases: [string, Record<string, unknown>, Record<string, unknown>][] = [
      ["insert_rows", { rows: [{ id: 1, email: "a@b" }] }, { rows: [{ id: 1, no_such: "a@b" }] }],
      ["update_rows", { rows: [{ key: { id: 1 }, set: { email: "a@b" } }] }, { rows: [{ key: { id: 1 }, set: { no_such: "a@b" } }] }],
      ["delete_rows", { keys: [{ id: 1, email: "a@b" }] }, { keys: [{ id: 1, no_such: "a@b" }] }],
    ];
    for (const [tool, hiddenArgs, missingArgs] of cases) {
      const db = writeDatabase();
      const hidden = await refusal(db, "read-write-delete", tool, { schema: "sales", table: "customers", ...hiddenArgs });
      const missing = await refusal(writeDatabase(), "read-write-delete", tool, { schema: "sales", table: "customers", ...missingArgs });
      expect(hidden, tool).toEqual(missing);
      expect(hidden.reasonClass).toBe("hidden_object");
      expect(hidden.text).not.toContain("email");
      expect(db.changes).toEqual([]);
    }
    // A column of a type queries cannot read cannot be written either.
    const unreadable = await refusal(writeDatabase(), "read-write", "insert_rows", { schema: "sales", table: "gauges", rows: [{ id: 1, r: "x" }] });
    expect(unreadable).toEqual({ reasonClass: "invalid_input", text: "This column cannot be written through this tool." });
  });

  it("keyed_tools_refuse_table_without_usable_key", async () => {
    for (const [tool, args] of [["update_rows", { rows: [{ key: { label: "a" }, set: { label: "b" } }] }], ["delete_rows", { keys: [{ label: "a" }] }]] as const) {
      // No primary key at all, and a key with a Hidden column: the same sentence.
      const none = await refusal(writeDatabase(), "read-write-delete", tool, { schema: "sales", table: "notes", ...(tool === "update_rows" ? { rows: [{ key: { body: "a" }, set: { body: "b" } }] } : { keys: [{ body: "a" }] }) });
      const hiddenKey = await refusal(writeDatabase(), "read-write-delete", tool, { schema: "sales", table: "badges", ...args });
      expect(none).toEqual({ reasonClass: "invalid_input", text: "This table has no key the tool can use." });
      expect(hiddenKey).toEqual(none);
    }
    // A key naming other columns than the usable key's is told the key's columns, which are Visible.
    const wrong = await refusal(writeDatabase(), "read-write-delete", "delete_rows", { schema: "sales", table: "customers", keys: [{ name: "Ann" }] });
    expect(wrong).toEqual({ reasonClass: "invalid_input", text: "The request was not accepted: each key must name exactly the table's key columns: id." });
    const more = await refusal(writeDatabase(), "read-write-delete", "update_rows", { schema: "sales", table: "orders", rows: [{ key: { id: 1, total: 2 }, set: { total: 3 } }] });
    expect(more.text).toBe(wrong.text);
  });

  it("list_tables_marks_usable_key_columns", async () => {
    const { h, token } = await writer(writeDatabase(), "read-only");
    const res = await callMcp(h, token, "/mcp", { jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "list_tables", arguments: { request_text: "Which tables?" } } });
    const tables = ((await res.json()) as { result: { structuredContent: { tables: { schema: string; table: string; columns: { name: string; type: string; key?: boolean }[] }[] } } }).result.structuredContent.tables;
    const columns = Object.fromEntries(tables.map((t) => [`${t.schema}.${t.table}`, t.columns]));
    expect(columns["sales.orders"]).toEqual([{ name: "id", type: "integer", key: true }, { name: "total", type: "numeric" }]);
    expect(columns["sales.customers"]).toEqual([{ name: "id", type: "integer", key: true }, { name: "name", type: "text" }]);
    // No key, a key with a Hidden column, and a key of a type queries cannot read are not marked.
    expect(columns["sales.notes"]).toEqual([{ name: "body", type: "text" }]);
    expect(columns["sales.badges"]).toEqual([{ name: "label", type: "text" }]);
    expect(columns["sales.gauges"]![0]).toEqual({ name: "id", type: "integer", key: true });
  });
});
