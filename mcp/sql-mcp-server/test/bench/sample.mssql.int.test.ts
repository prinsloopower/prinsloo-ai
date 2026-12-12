import { afterAll, beforeAll, describe, expect, it } from "vitest";
import * as sample from "../../bench/src/sample.js";
import { bypassesGrants, visibleTables } from "../../src/visibility.js";
import { BENCH, dropPostgres, freshMssqlBench, freshPostgres, mssqlAdmin, mssqlReader, postgresRows, SAMPLE_MSSQL, SAMPLE_POSTGRES } from "./bench-databases.js";

// SQL Server 2022 from `npm run db:mssql:seed` and PostgreSQL 17 from `npm run db:up`, each in a
// database of its own.
const PG = `${BENCH}_rows`;

/** A column as text, written the same way by both Engines: its PostgreSQL and its T-SQL expression. */
const same = (c: string): [string, string] => [`${c}::text`, `CONVERT(nvarchar(200), ${c})`];
const TABLES: Record<string, { key: string; columns: [string, string][] }> = {
  regions: { key: "id", columns: [same("id"), same("name")] },
  customers: {
    key: "id",
    columns: [same("id"), same("name"), same("region_id"), same("segment"), ["to_char(joined_on, 'YYYY-MM-DD')", "CONVERT(char(10), joined_on, 23)"], same("email")],
  },
  products: { key: "id", columns: [same("id"), same("name"), same("category"), same("unit_price"), ["active::int::text", "CONVERT(char(1), active)"]] },
  orders: {
    key: "id",
    columns: [
      same("id"),
      same("customer_id"),
      ["to_char(placed_at AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS')", "CONVERT(char(19), SWITCHOFFSET(placed_at, '+00:00'), 120)"],
      same("status"),
    ],
  },
  order_lines: { key: "order_id, product_id", columns: ["order_id", "product_id", "quantity", "unit_price", "discount_rate"].map(same) },
  targets: { key: "region_id, year, quarter", columns: ["region_id", "year", "quarter", "revenue_target"].map(same) },
  staff: { key: "id", columns: [same("id"), same("name"), same("salary")] },
};
const select = (table: string, engine: 0 | 1) => {
  const t = TABLES[table]!;
  return `SELECT ${t.columns.map((c, i) => `${c[engine]} AS c${i}`).join(", ")} FROM sqlmcp_test.${table} ORDER BY ${t.key}`;
};

type Summary = { table_name: string; row_count: number; checksum: number };
const load = () => mssqlAdmin<Summary>(SAMPLE_MSSQL);

beforeAll(async () => {
  await freshMssqlBench();
  await freshPostgres(PG);
  await postgresRows(PG, SAMPLE_POSTGRES);
  await load();
}, 120_000);

afterAll(async () => {
  await dropPostgres(PG);
});

describe("S-008 the sample Database on MS SQL Server", () => {
  it("both_samples_rebuild_from_one_seed", () => {
    const seed = sample.seedOf(SAMPLE_POSTGRES);
    expect(sample.seedOf(SAMPLE_MSSQL)).toBe(seed);
    // Compared as booleans, so a mismatch does not print two files of thousands of rows.
    expect(sample.sampleSql(seed) === SAMPLE_POSTGRES).toBe(true);
    expect(sample.sampleMssql(seed) === SAMPLE_MSSQL).toBe(true);
  });

  it("mssql_sample_rows_equal_postgres", async () => {
    for (const table of Object.keys(TABLES)) {
      const onPostgres = await postgresRows(PG, select(table, 0));
      const onMssql = await mssqlAdmin(select(table, 1));
      expect(onMssql.length, table).toBeGreaterThan(0);
      expect(onMssql, table).toEqual(onPostgres);
    }
  });

  it("mssql_sample_rerun_is_identical", async () => {
    const first = await load();
    expect(first.map((r) => r.table_name)).toEqual(Object.keys(TABLES).sort());
    expect(first.find((r) => r.table_name === "customers")!.row_count).toBe(60);
    expect(await load()).toEqual(first);
    // The checksum is what tells a changed row, so it has to move when one does.
    await mssqlAdmin(`UPDATE sqlmcp_test.order_lines SET quantity = quantity + 1 WHERE order_id = 10001;`);
    const [changed] = await mssqlAdmin<Summary>(`SELECT CHECKSUM_AGG(BINARY_CHECKSUM(*)) AS checksum FROM sqlmcp_test.order_lines`);
    expect(changed!.checksum).not.toBe(first.find((r) => r.table_name === "order_lines")!.checksum);
    expect(await load()).toEqual(first);
  });

  it("mssql_sample_replaces_known_fixtures_only", async () => {
    for (const t of ["order_lines", "targets", "orders", "customers", "products", "regions", "staff"]) await mssqlAdmin(`DROP TABLE IF EXISTS sqlmcp_test.${t};`);
    // The earlier test tables, whose `orders` and `customers` have other columns, and a visibility fixture.
    await mssqlAdmin(`IF SCHEMA_ID('sqlmcp_test') IS NULL EXEC('CREATE SCHEMA sqlmcp_test AUTHORIZATION dbo');`);
    await mssqlAdmin(`CREATE TYPE sqlmcp_test.phone FROM nvarchar(20);`);
    await mssqlAdmin(`
      CREATE TABLE sqlmcp_test.orders (id int PRIMARY KEY, total decimal(10, 2), contact sqlmcp_test.phone);
      CREATE TABLE sqlmcp_test.customers (id int PRIMARY KEY, region nvarchar(50));
      CREATE TABLE sqlmcp_test.staff (id int, name nvarchar(100));
      CREATE TABLE sqlmcp_test.[a.b]]c] (id int);
      CREATE TABLE sqlmcp_test.vis_hidden_ledger (id int);`);
    expect((await load()).map((r) => r.table_name)).toEqual(Object.keys(TABLES).sort());

    await mssqlAdmin(`CREATE TABLE sqlmcp_test.somebody_elses (id int); UPDATE sqlmcp_test.regions SET name = N'Kept' WHERE id = 1;`);
    try {
      await expect(load()).rejects.toThrow(/sqlmcp_test/);
      expect(await mssqlAdmin(`SELECT name FROM sqlmcp_test.regions WHERE id = 1`)).toEqual([{ name: "Kept" }]);
      expect(await mssqlAdmin(`SELECT COUNT(*) AS n FROM sqlmcp_test.somebody_elses`)).toEqual([{ n: 0 }]);
    } finally {
      await mssqlAdmin(`DROP TABLE sqlmcp_test.somebody_elses;`);
      await load();
    }
  });

  it("mssql_sample_grants_exactly_the_reader", async () => {
    const grants = await mssqlAdmin<{ granted: string }>(`
      SELECT CONCAT(p.permission_name COLLATE DATABASE_DEFAULT, ' ' + OBJECT_NAME(p.major_id), '.' + c.name) AS granted
      FROM sys.database_permissions AS p LEFT JOIN sys.columns AS c ON p.class = 1 AND c.object_id = p.major_id AND c.column_id = p.minor_id
      WHERE p.grantee_principal_id = USER_ID('sqlmcp_reader');`);
    expect(grants.map((g) => g.granted).sort()).toEqual(
      [
        "CONNECT",
        "SHOWPLAN",
        ...["order_lines", "orders", "products", "regions", "targets"].map((t) => `SELECT ${t}`),
        ...["id", "joined_on", "name", "region_id", "segment"].map((c) => `SELECT customers.${c}`),
      ].sort(),
    );
    expect(await mssqlAdmin(`SELECT USER_NAME(principal_id) AS owner FROM sys.schemas WHERE name = 'sqlmcp_test'`)).toEqual([{ owner: "dbo" }]);

    const db = mssqlReader();
    try {
      const catalog = await db.catalog();
      expect(bypassesGrants(catalog.flags)).toBe(false);
      expect(visibleTables(catalog).map((t) => [t.table, t.all_columns])).toEqual([
        ["customers", false],
        ["order_lines", true],
        ["orders", true],
        ["products", true],
        ["regions", true],
        ["targets", true],
      ]);
    } finally {
      await db.close();
    }
  });

  it("mssql_sample_is_one_batch_within_limits", () => {
    expect(SAMPLE_MSSQL).not.toMatch(/^\s*GO\b/im);
    const rows = SAMPLE_MSSQL.split(/INSERT INTO /)
      .slice(1)
      .map((i) => i.split("\n").filter((l) => l.startsWith("(")).length);
    // SQL Server refuses more than 1,000 rows in one VALUES list.
    expect(Math.max(...rows)).toBeLessThanOrEqual(1000);
    expect(rows.reduce((a, b) => a + b, 0)).toBeGreaterThan(4000);
  });
});
