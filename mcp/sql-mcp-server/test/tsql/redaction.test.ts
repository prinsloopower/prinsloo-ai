import { describe, expect, it } from "vitest";
import { redactTsql } from "../../src/engine/tsql-redact.js";

describe("T-SQL Redaction", () => {
  it("tsql_redaction_replaces_every_literal", () => {
    expect(redactTsql("SELECT o.id FROM sqlmcp_test.orders AS o WHERE o.id = 42 AND o.notes = N'x'", true)).toBe(
      "SELECT o.id FROM sqlmcp_test.orders AS o WHERE o.id = ? AND o.notes = ?",
    );
    expect(redactTsql("SELECT 'a', N'b''c', 1, -2, 3.5, 1e3, 4E-2, NULL FROM sqlmcp_test.orders AS o", true)).toBe(
      "SELECT ?, ?, ?, -?, ?, ?, ?, NULL FROM sqlmcp_test.orders AS o",
    );
    // TOP's count and AT TIME ZONE's zone are values like any other.
    expect(redactTsql("SELECT TOP (10) o.placed_at AT TIME ZONE 'UTC' AS t FROM sqlmcp_test.orders AS o", true)).toBe(
      "SELECT TOP (?) o.placed_at AT TIME ZONE ? AS t FROM sqlmcp_test.orders AS o",
    );
    // Identifiers stay, delimited ones whole, whatever they contain.
    expect(redactTsql(`SELECT x.[a--b], x."x'y", x.[/*c] FROM sqlmcp_test.[a.b]]c] AS x WHERE x.id = 7`, true)).toBe(
      `SELECT x.[a--b], x."x'y", x.[/*c] FROM sqlmcp_test.[a.b]]c] AS x WHERE x.id = ?`,
    );
  });

  it("tsql_redaction_keeps_type_modifiers_styles_and_ordinals", () => {
    expect(
      redactTsql("SELECT CAST(o.id AS varchar(50)) AS a, CONVERT(varchar(10), o.placed_at, 23) AS b, CAST(o.total AS decimal(12, 2)) AS c FROM sqlmcp_test.orders AS o ORDER BY 1", true),
    ).toBe("SELECT CAST(o.id AS varchar(50)) AS a, CONVERT(varchar(10), o.placed_at, 23) AS b, CAST(o.total AS decimal(12, 2)) AS c FROM sqlmcp_test.orders AS o ORDER BY 1");
    // An ordinal naming no output column is a value.
    expect(redactTsql("SELECT o.id FROM sqlmcp_test.orders AS o ORDER BY 2", true)).toBe("SELECT o.id FROM sqlmcp_test.orders AS o ORDER BY ?");
    expect(redactTsql("SELECT o.id FROM sqlmcp_test.orders AS o ORDER BY 5551234", true)).toBe("SELECT o.id FROM sqlmcp_test.orders AS o ORDER BY ?");
    // A number in a window's ORDER BY is a constant, and a number used as a value inside CONVERT is a value.
    expect(redactTsql("SELECT ROW_NUMBER() OVER (ORDER BY 1) AS r FROM sqlmcp_test.orders AS o", true)).toBe(
      "SELECT ROW_NUMBER() OVER (ORDER BY ?) AS r FROM sqlmcp_test.orders AS o",
    );
    expect(redactTsql("SELECT CONVERT(varchar(10), 5551234) AS x FROM sqlmcp_test.orders AS o", true)).toBe("SELECT CONVERT(varchar(10), ?) AS x FROM sqlmcp_test.orders AS o");
  });

  it("tsql_redaction_strips_nested_comments", () => {
    expect(redactTsql("SELECT o.id /* ann@example.com /* nested */ still */ FROM sqlmcp_test.orders AS o -- 555-0100\nWHERE o.id = 1", true)).toBe(
      "SELECT o.id   FROM sqlmcp_test.orders AS o  \nWHERE o.id = ?",
    );
    const logged = redactTsql("SELECT o.id /* ann@example.com /* nested */ still */ FROM sqlmcp_test.orders AS o", true);
    expect(logged).not.toMatch(/ann|example|nested|still/);
  });
});
