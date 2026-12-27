import { describe, expect, it } from "vitest";
import { FakeDatabase } from "../listing/fake-database.js";
import { call, writer } from "./write-helpers.js";

function database(): FakeDatabase {
  return new FakeDatabase().table("sales", "orders", [["id", "integer", true, true, true], ["note", "text"], ["total", "numeric"], ["paid", "boolean"]]);
}

const MARK = "zq-marked-literal";

const calls: [string, Record<string, unknown>][] = [
  ["insert_rows", { rows: [{ id: 7001, note: `${MARK}-a`, total: 12.5, paid: true }, { id: 7002, note: null }] }],
  ["update_rows", { rows: [{ key: { id: 7003 }, set: { note: `${MARK}-b`, total: 99.25 } }] }],
  ["delete_rows", { keys: [{ id: 7004 }] }],
];

describe("the Change tools' Audit records", () => {
  it("write_audit_redacts_values", async () => {
    const { h, token } = await writer(database(), "read-write-delete");
    const expected: Record<string, unknown> = {
      insert_rows: { schema: "sales", table: "orders", rows: [{ id: "<redacted>", note: "<redacted>", total: "<redacted>", paid: "<redacted>" }, { id: "<redacted>", note: "<redacted>" }] },
      update_rows: { schema: "sales", table: "orders", rows: [{ key: { id: "<redacted>" }, set: { note: "<redacted>", total: "<redacted>" } }] },
      delete_rows: { schema: "sales", table: "orders", keys: [{ id: "<redacted>" }] },
    };
    for (const [tool, args] of calls) {
      const { records } = await call(h, token, tool, { schema: "sales", table: "orders", ...args });
      expect(records).toHaveLength(1);
      expect(records[0]!.inputs, tool).toEqual(expected[tool]);
      const line = JSON.stringify(records[0]);
      for (const value of [MARK, "7001", "7002", "7003", "7004", "12.5", "99.25"]) expect(line, `${tool}: ${value}`).not.toContain(value);
    }
    // A refused call's values are redacted too.
    const refused = await call(h, token, "insert_rows", { schema: "sales", table: "orders", rows: [{ id: 7005, note: { nested: MARK } }] });
    expect(refused.result.isError).toBe(true);
    expect(JSON.stringify(refused.records[0])).not.toMatch(new RegExp(`${MARK}|7005`));
  });

  it("write_audit_keeps_values_when_redaction_off", async () => {
    const { h, token } = await writer(database(), "read-write-delete", undefined, { REDACTION: "off" });
    for (const [tool, args] of calls) {
      const { records } = await call(h, token, tool, { schema: "sales", table: "orders", ...args });
      expect(records[0]!.inputs, tool).toEqual({ schema: "sales", table: "orders", ...args });
    }
  });

  it("write_audit_cuts_long_values", async () => {
    const { h, token } = await writer(database(), "read-write", undefined, { REDACTION: "off" });
    const long = (c: string) => c.repeat(30_000);
    const { result, records, lines } = await call(h, token, "insert_rows", {
      schema: "sales",
      table: "orders",
      rows: [{ id: 1, note: long("a") }, { id: 2, note: long("b") }, { id: 3, note: long("c") }, { id: 4, note: "short" }],
    });
    expect(result.isError).toBeFalsy();
    const line = lines.find((l) => l.startsWith('{"type":"audit"'))!;
    expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(64 * 1024);
    expect(records[0]!.shortened).toBe(true);
    const rows = (records[0]!.inputs as { rows: { id: number; note: string }[] }).rows;
    expect(rows.map((r) => r.id)).toEqual([1, 2, 3, 4]);
    expect(rows[3]!.note).toBe("short");
    for (const r of rows.slice(0, 3)) expect(r.note).toMatch(/…\[cut\]$/);
    expect(records[0]!.outcome).toEqual({ kind: "ok", row_count: 4, cut_short: false });
  });

  it("write_audit_wide_call_stays_within_the_line_cap", async () => {
    // 100 rows of 25 columns with long names: names and numbers, which cutting strings cannot shorten, fill the line.
    const columns = Array.from({ length: 25 }, (_, i) => `column_with_a_long_name_${String(i).padStart(2, "0")}`);
    const wide = new FakeDatabase().table("sales", "wide", [["id", "integer", true, true, true], ...columns.map((c) => [c, "integer"] as [string, string])]);
    const rows = Array.from({ length: 100 }, (_, r) => Object.fromEntries([["id", r + 1], ...columns.map((c, i) => [c, 1_000_000 + r * 100 + i])]));
    for (const redaction of ["on", "off"]) {
      const { h, token } = await writer(wide, "read-write", undefined, { REDACTION: redaction });
      const { result, records, lines } = await call(h, token, "insert_rows", { schema: "sales", table: "wide", rows });
      expect(result.isError, redaction).toBeFalsy();
      const line = lines.find((l) => l.startsWith('{"type":"audit"'))!;
      expect(new TextEncoder().encode(line).length, redaction).toBeLessThanOrEqual(64 * 1024);
      const record = records[0]!;
      expect(record.shortened, redaction).toBe(true);
      // What the record is for stays whole: who, which tool, what it changed, and how it ended.
      expect(record.outcome, redaction).toEqual({ kind: "ok", row_count: 100, cut_short: false });
      expect(record.statements, redaction).toBeDefined();
      // The rows kept are whole and in order; the rest are counted in the one marker that ends the list.
      const kept = (record.inputs as { rows: unknown[] }).rows;
      const marker = kept.at(-1);
      expect(marker, redaction).toMatch(/^…\[cut: \d+ more\]$/);
      const shown = kept.slice(0, -1) as Record<string, unknown>[];
      expect(shown.length + Number(/\d+/.exec(marker as string)![0]), redaction).toBe(100);
      expect(shown.length, redaction).toBeGreaterThan(0);
      for (const row of shown) expect(Object.keys(row), redaction).toEqual(["id", ...columns]);
      if (redaction === "off") expect(shown.map((r) => r.id)).toEqual(Array.from({ length: shown.length }, (_, i) => i + 1));
    }
  });
});
