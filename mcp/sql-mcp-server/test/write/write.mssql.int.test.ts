import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { classifyMssqlError, type MssqlDatabase } from "../../src/engine/mssql.js";
import { adminPool } from "../mssql/connection.js";
import { asAdmin, databaseAs, freshUser } from "../mssql/fixtures.js";
import { call, writer } from "./write-helpers.js";

// SQL Server 2022 from `npm run db:mssql:seed`. The fixture's table lives in it_w; the Server writes as it_writer.
const USER = "it_writer";
const SCHEMA = "it_w";
const opened: MssqlDatabase[] = [];

const database = () => {
  // The account holds DELETE, which only the delete tiers' list allows.
  const d = databaseAs(USER, undefined, "read-write-delete");
  opened.push(d);
  return d;
};

beforeEach(async () => {
  await freshUser(USER);
  await asAdmin(`DROP TABLE IF EXISTS ${SCHEMA}.items; DROP SCHEMA IF EXISTS ${SCHEMA};`);
  await asAdmin(`CREATE SCHEMA ${SCHEMA} AUTHORIZATION dbo;`);
  await asAdmin(`
    CREATE TABLE ${SCHEMA}.items (
      id int PRIMARY KEY,
      name nvarchar(100) NOT NULL,
      amount decimal(12, 2) CHECK (amount >= 0),
      on_date date
    );
    GRANT SELECT, INSERT, UPDATE, DELETE ON ${SCHEMA}.items TO [${USER}];`);
});

afterAll(async () => {
  await Promise.all(opened.map((d) => d.close()));
});

async function items() {
  const pool = await adminPool();
  try {
    const r = await pool.request().query(`SELECT id, name, CAST(amount AS varchar(20)) AS amount, CONVERT(varchar(10), on_date, 23) AS on_date FROM ${SCHEMA}.items ORDER BY id`);
    return r.recordset as { id: number; name: string; amount: string | null; on_date: string | null }[];
  } finally {
    await pool.close();
  }
}

describe("insert_rows on MS SQL Server", () => {
  it("insert_rows_adds_rows_on_mssql", async () => {
    const { h, token } = await writer(database(), "read-write-delete", classifyMssqlError);
    const { result, records } = await call(h, token, "insert_rows", {
      schema: SCHEMA,
      table: "items",
      rows: [
        { id: 1, name: "first", amount: "12.50", on_date: "2026-01-02" },
        { id: 2, name: "sécond", amount: 3, on_date: null },
      ],
    });
    expect(result.isError, result.content[0]?.text).toBeFalsy();
    expect(result.structuredContent).toEqual({ inserted: 2 });
    expect(await items()).toEqual([
      { id: 1, name: "first", amount: "12.50", on_date: "2026-01-02" },
      { id: 2, name: "sécond", amount: "3.00", on_date: null },
    ]);
    expect(records[0]).toMatchObject({ tool: "insert_rows", outcome: { kind: "ok", row_count: 2 } });
    expect(records[0]!.statements).toHaveLength(2);

    // A failing row rolls the whole call back here too.
    const failed = await call(h, token, "insert_rows", { schema: SCHEMA, table: "items", rows: [{ id: 3, name: "c" }, { id: 1, name: "again" }] });
    expect(failed.result.isError).toBe(true);
    expect(failed.records[0]).toMatchObject({ outcome: { kind: "database_error", reason_class: "constraint" } });
    expect((await items()).map((r) => r.id)).toEqual([1, 2]);
  });
});

describe("update_rows and delete_rows on MS SQL Server", () => {
  it("update_rows_changes_keyed_rows_on_mssql", async () => {
    await asAdmin(`INSERT INTO ${SCHEMA}.items (id, name, amount) VALUES (1, N'a', 1), (2, N'b', 2), (3, N'c', 3);`);
    const { h, token } = await writer(database(), "read-write-delete", classifyMssqlError);
    const { result, records } = await call(h, token, "update_rows", {
      schema: SCHEMA,
      table: "items",
      rows: [
        { key: { id: 1 }, set: { name: "Á", amount: "10.5" } },
        { key: { id: 3 }, set: { on_date: "2026-02-03" } },
        { key: { id: 7 }, set: { name: "nobody" } },
      ],
    });
    expect(result.isError, result.content[0]?.text).toBeFalsy();
    expect(result.structuredContent).toEqual({ updated: 2, not_found: [2] });
    expect(await items()).toEqual([
      { id: 1, name: "Á", amount: "10.50", on_date: null },
      { id: 2, name: "b", amount: "2.00", on_date: null },
      { id: 3, name: "c", amount: "3.00", on_date: "2026-02-03" },
    ]);
    expect(records[0]).toMatchObject({ tool: "update_rows", outcome: { kind: "ok", row_count: 2 } });
    for (const s of records[0]!.statements as { sql: string }[]) expect(s.sql).not.toMatch(/10\.5|2026-02-03|nobody/);
  });

  it("delete_rows_removes_keyed_rows_on_mssql", async () => {
    await asAdmin(`INSERT INTO ${SCHEMA}.items (id, name, amount) VALUES (1, N'a', 1), (2, N'b', 2), (3, N'c', 3);`);
    const { h, token } = await writer(database(), "read-write-delete", classifyMssqlError);
    const { result, records } = await call(h, token, "delete_rows", { schema: SCHEMA, table: "items", keys: [{ id: 1 }, { id: 9 }, { id: 3 }] });
    expect(result.isError, result.content[0]?.text).toBeFalsy();
    expect(result.structuredContent).toEqual({ deleted: 2, not_found: [1] });
    expect((await items()).map((r) => r.id)).toEqual([2]);
    expect(records[0]).toMatchObject({ tool: "delete_rows", outcome: { kind: "ok", row_count: 2 } });
  });
});
