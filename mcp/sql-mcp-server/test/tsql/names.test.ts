import { describe, expect, it } from "vitest";
import { answerQuery, queryRefusals } from "../../src/tools/query.js";
import { mssqlQueryEngine } from "../../src/engine/mssql-query-engine.js";
import { visibleObjects } from "../../src/visibility.js";
import { check, expectAll, tsqlDatabase, verdict } from "./catalog.js";

/** The same verdict whether or not the hidden `customers.email` exists. */
async function sameWithAndWithoutEmail(sql: string) {
  const withEmail = await verdict(sql, { email: true });
  expect(await verdict(sql, { email: false }), sql).toBe(withEmail);
  return withEmail;
}

describe("T-SQL Query check: names", () => {
  it("tsql_hidden_and_missing_tables_refused_alike", async () => {
    await expectAll(["SELECT s.id FROM sqlmcp_test.staff AS s", "SELECT s.id FROM sqlmcp_test.nosuch AS s", "SELECT n.id FROM nosuch.orders AS n"], "hidden");
    expect(await verdict("SELECT s.id FROM sqlmcp_test.staff AS s")).toBe(await verdict("SELECT s.id FROM sqlmcp_test.nosuch AS s"));
  });

  it("tsql_hidden_and_missing_columns_refused_alike", async () => {
    for (const sql of ["SELECT c.email FROM sqlmcp_test.customers AS c", "SELECT c.nosuch FROM sqlmcp_test.customers AS c", "SELECT c.id FROM sqlmcp_test.customers AS c WHERE c.email IS NULL"]) {
      expect(await sameWithAndWithoutEmail(sql), sql).toBe("hidden");
    }
  });

  it("tsql_boundary_excluded_table_refused", async () => {
    expect(await verdict("SELECT o.id FROM sqlmcp_test.orders AS o", { boundary: { exclude: [["sqlmcp_test", "orders"]] } })).toBe("hidden");
    expect(await verdict("SELECT o.id FROM sqlmcp_test.orders AS o", { boundary: { schemas: ["Sales"], exclude: [] } })).toBe("hidden");
    expect(await verdict("SELECT o.id FROM Sales.orders AS o", { boundary: { schemas: ["Sales"], exclude: [] } })).toBe("ok");
  });

  it("tsql_unqualified_and_three_part_names_refused", async () => {
    await expectAll(["SELECT o.id FROM orders AS o", "SELECT orders.id FROM orders", "SELECT id FROM sqlmcp_test.orders"], "unqualified");
    await expectAll(["SELECT o.id FROM sqlmcp.sqlmcp_test.orders AS o", "SELECT o.id FROM srv.sqlmcp.sqlmcp_test.orders AS o", "SELECT o.id FROM sqlmcp..orders AS o"], "unsupported");
    // A one-part name that is a CTE in scope is not a table.
    expect(await verdict("WITH orders AS (SELECT o.id FROM sqlmcp_test.orders AS o) SELECT orders.id FROM orders")).toBe("ok");
  });

  it("tsql_system_schemas_refused_as_unsupported", async () => {
    await expectAll(
      ["SELECT o.name FROM sys.objects AS o", "SELECT t.TABLE_NAME FROM INFORMATION_SCHEMA.TABLES AS t", "SELECT o.name FROM [SYS].[objects] AS o", "SELECT t.x FROM information_schema.columns AS t"],
      "unsupported",
    );
  });

  it("tsql_order_by_output_alias_accepted", async () => {
    await expectAll(
      [
        "SELECT c.id AS email FROM sqlmcp_test.customers AS c ORDER BY email",
        "SELECT c.id AS [email] FROM sqlmcp_test.customers AS c ORDER BY email DESC",
        "SELECT c.id AS n FROM sqlmcp_test.customers AS c UNION SELECT o.id FROM sqlmcp_test.orders AS o ORDER BY n",
        "SELECT c.id FROM sqlmcp_test.customers AS c ORDER BY 1",
      ],
      "ok",
    );
    // Only an explicit AS name, only as a whole item, only in the SELECT's own ORDER BY.
    await expectAll(
      [
        "SELECT c.id email FROM sqlmcp_test.customers AS c ORDER BY email",
        "SELECT c.id AS email FROM sqlmcp_test.customers AS c ORDER BY email + 1",
        "SELECT c.id AS n, c.name AS n FROM sqlmcp_test.customers AS c ORDER BY n",
      ],
      "unqualified",
    );
  });

  it("tsql_order_by_alias_compared_exactly", async () => {
    // On a case-sensitive database SQL Server would read `email` as the input column, not as `Email`.
    expect(await sameWithAndWithoutEmail("SELECT c.id AS Email FROM sqlmcp_test.customers AS c, (SELECT 1 AS email) AS s ORDER BY email")).toBe("unqualified");
    expect(await verdict("SELECT c.id AS Email FROM sqlmcp_test.customers AS c ORDER BY Email")).toBe("ok");
  });

  it("tsql_bare_names_outside_order_by_refused", async () => {
    await expectAll(
      [
        "SELECT c.id, email FROM sqlmcp_test.customers AS c, (SELECT 1 AS email) AS s",
        "SELECT c.id AS email FROM sqlmcp_test.customers AS c GROUP BY email",
        "SELECT STRING_AGG(c.name, N',') WITHIN GROUP (ORDER BY email) AS x FROM sqlmcp_test.customers AS c",
        "SELECT ROW_NUMBER() OVER (ORDER BY email) AS x FROM sqlmcp_test.customers AS c",
        "SELECT ROW_NUMBER() OVER (PARTITION BY email ORDER BY c.id) AS x FROM sqlmcp_test.customers AS c",
        "SELECT c.id FROM sqlmcp_test.customers AS c WHERE email IS NULL",
      ],
      "unqualified",
    );
  });

  it("tsql_column_existence_probes_refused_alike", async () => {
    for (const sql of [
      "SELECT c.id, email FROM sqlmcp_test.customers AS c, (SELECT 1 AS email) AS s",
      "SELECT c.id FROM sqlmcp_test.customers AS c, (SELECT 1 AS email) AS s GROUP BY email",
      "SELECT STRING_AGG(c.name, N',') WITHIN GROUP (ORDER BY email) AS x FROM sqlmcp_test.customers AS c, (SELECT 1 AS email) AS s",
      "SELECT ROW_NUMBER() OVER (ORDER BY email) AS x FROM sqlmcp_test.customers AS c, (SELECT 1 AS email) AS s",
      "SELECT ROW_NUMBER() OVER (PARTITION BY email ORDER BY c.id) AS x FROM sqlmcp_test.customers AS c, (SELECT 1 AS email) AS s",
      "SELECT c.email FROM sqlmcp_test.customers AS c",
    ]) {
      expect(await sameWithAndWithoutEmail(sql), sql).not.toBe("ok");
    }
    expect(await sameWithAndWithoutEmail("SELECT c.id AS email FROM sqlmcp_test.customers AS c ORDER BY email")).toBe("ok");
  });

  it("tsql_star_only_over_fully_readable_tables", async () => {
    await expectAll(
      ["SELECT * FROM sqlmcp_test.customers", "SELECT c.* FROM sqlmcp_test.customers AS c", "SELECT * FROM sqlmcp_test.shapes", "SELECT o.id, c.* FROM sqlmcp_test.orders AS o, sqlmcp_test.customers AS c"],
      "star",
    );
    await expectAll(
      [
        "SELECT * FROM sqlmcp_test.orders",
        "SELECT o.* FROM sqlmcp_test.orders AS o",
        "SELECT d.* FROM (SELECT c.id FROM sqlmcp_test.customers AS c) AS d",
        "SELECT * FROM (SELECT c.id, c.name FROM sqlmcp_test.customers AS c) AS d",
        "SELECT o.*, c.name FROM sqlmcp_test.orders AS o JOIN sqlmcp_test.customers AS c ON c.id = o.customer_id",
      ],
      "ok",
    );
    // `*` stands only as a whole select-list item.
    await expectAll(["SELECT o.* + 1 FROM sqlmcp_test.orders AS o", "SELECT o.id FROM sqlmcp_test.orders AS o WHERE * = 1"], "not_parsed");
  });

  it("tsql_table_read_for_no_column_refused", async () => {
    await expectAll(
      [
        "SELECT COUNT(*) FROM sqlmcp_test.customers AS c",
        "SELECT COUNT_BIG(*) AS n FROM sqlmcp_test.customers AS c",
        "SELECT o.id FROM sqlmcp_test.orders AS o CROSS JOIN sqlmcp_test.customers AS c",
        "SELECT 1 AS one FROM sqlmcp_test.shapes AS s",
      ],
      "star",
    );
    await expectAll(
      [
        "SELECT COUNT(*) FROM sqlmcp_test.customers AS c WHERE c.id > 0",
        "SELECT COUNT(*) AS n FROM sqlmcp_test.orders AS o",
        "SELECT o.id FROM sqlmcp_test.orders AS o CROSS JOIN sqlmcp_test.customers AS c WHERE c.region IS NULL",
      ],
      "ok",
    );
  });

  it("tsql_correlated_column_counts_as_read", async () => {
    expect(
      await verdict("SELECT COUNT(*) AS n FROM sqlmcp_test.customers AS c WHERE EXISTS (SELECT 1 FROM sqlmcp_test.orders AS o WHERE o.customer_id = c.id)"),
    ).toBe("ok");
    // A correlated reference resolves from the innermost query outward.
    expect(await verdict("SELECT c.id FROM sqlmcp_test.customers AS c WHERE EXISTS (SELECT 1 FROM sqlmcp_test.orders AS c WHERE c.total > 0)")).toBe("ok");
    expect(await verdict("SELECT c.id FROM sqlmcp_test.customers AS c WHERE EXISTS (SELECT 1 FROM sqlmcp_test.orders AS c WHERE c.region IS NULL)")).toBe("hidden");
  });

  it("tsql_refusals_never_echo_names", async () => {
    const catalog = await tsqlDatabase().catalog();
    const names = ["staff", "salary", "email", "nosuch", "sqlmcp_test", "customers", "phone", "objects", "shapes", "@secret"];
    for (const sql of [
      "SELECT s.salary FROM sqlmcp_test.staff AS s",
      "SELECT c.email FROM sqlmcp_test.customers AS c",
      "SELECT c.nosuch FROM sqlmcp_test.customers AS c",
      "SELECT * FROM sqlmcp_test.customers",
      "SELECT s.g FROM sqlmcp_test.shapes AS s WHERE s.id = 1",
      "SELECT CAST(1 AS sqlmcp_test.phone) AS x",
      "SELECT o.name FROM sys.objects AS o",
      "SELECT @secret AS x",
      "SELECT email FROM sqlmcp_test.customers",
      "DELETE FROM sqlmcp_test.staff",
      "SELECT c.email FROM sqlmcp_test.customers AS c WHERE c.name = 'unterminated",
    ]) {
      const answer = await answerQuery(sql, {
        queryEngine: mssqlQueryEngine,
        database: tsqlDatabase(),
        visible: visibleObjects(catalog),
        rowLimit: 10,
        classify: () => "other",
        id: "00000000-0000-4000-8000-000000000000",
      });
      const text = answer.result.content[0]!.text;
      expect(answer.result.isError, sql).toBe(true);
      expect(Object.values(queryRefusals("T-SQL")).some((r) => text.startsWith(r.sentence)), sql).toBe(true);
      for (const name of names) expect(text.toLowerCase(), `${sql} → ${name}`).not.toContain(name);
    }
    expect((await check("SELECT s.salary FROM sqlmcp_test.staff AS s")).ok).toBe(false);
  });
});
