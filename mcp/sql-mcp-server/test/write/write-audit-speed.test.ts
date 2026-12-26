import { afterEach, describe, expect, it, vi } from "vitest";
import { writeAudit } from "../../src/audit.js";

afterEach(() => vi.restoreAllMocks());

describe("the cost of cutting an Audit record", () => {
  it("write_audit_wide_call_is_cut_in_milliseconds", () => {
    // The widest call a Change tool takes: 100 rows of 25 columns, every value a string to cut, and its 100 Statements.
    // The record is written after the change has committed, so cutting it must not use the request's CPU time.
    const columns = Array.from({ length: 25 }, (_, i) => `column_with_a_long_name_${String(i).padStart(2, "0")}`);
    const rows = Array.from({ length: 100 }, (_, r) => Object.fromEntries(columns.map((c, i) => [c, `${r}-${i}-`.padEnd(200, "x")])));
    const statements = rows.map(() => ({ sql: `INSERT INTO "sales"."wide" (${columns.map((c) => `"${c}"`).join(", ")}) VALUES (${columns.map((_, i) => `$${i + 1}`).join(", ")})`, rows: 1, ms: 1 }));
    const lines: string[] = [];
    vi.spyOn(console, "log").mockImplementation((line: string) => void lines.push(line));
    const write = () =>
      writeAudit({
        id: "00000000-0000-4000-8000-000000000000", started: 0, ended: 1, deployment: "https://example.test",
        staff: { sub: "s", name: "n", iss: "https://issuer.test" }, requestText: "add these rows", tool: "insert_rows",
        inputs: { schema: "sales", table: "wide", rows: structuredClone(rows) }, outcome: { kind: "ok", row_count: 100, cut_short: false }, statements,
      });
    write(); // once to warm up, as a running Server is
    const started = performance.now();
    write();
    const ms = performance.now() - started;
    expect(new TextEncoder().encode(lines[1]!).length).toBeLessThanOrEqual(64 * 1024);
    expect(JSON.parse(lines[1]!).shortened).toBe(true);
    expect(ms).toBeLessThan(100);
  });
});
