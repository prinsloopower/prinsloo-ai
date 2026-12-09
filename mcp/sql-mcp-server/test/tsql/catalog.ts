import type { Boundary } from "../../src/config.js";
import { mssqlQueryEngine } from "../../src/engine/mssql-query-engine.js";
import { visibleObjects } from "../../src/visibility.js";
import { FakeDatabase } from "../listing/fake-database.js";

/**
 * The fake MS SQL Server catalog the T-SQL Query check's unit tests run over, shaped like
 * `test/mssql/schema.sql`:
 * - `sqlmcp_test.orders (id, customer_id, total, notes, placed_at, contact)`, fully granted;
 * - `sqlmcp_test.customers (id, name, region)`, with `email` not granted (or, with `email: false`, absent);
 * - `sqlmcp_test.shapes (id, g, v)`, where `g` is `geography` and `v` is `sql_variant`, both unreadable;
 * - `sqlmcp_test.[a.b]]c] (id)`, fully granted;
 * - `sqlmcp_test.staff`, granted nothing;
 * - `Sales.orders`, fully granted, for case-sensitive matching.
 */
export function tsqlDatabase(opts: { email?: boolean; lowerSales?: boolean } = {}): FakeDatabase {
  const customers: [string, string, boolean?, boolean?][] = [["id", "int"], ["name", "nvarchar(100)"], ["region", "nvarchar(50)"]];
  if (opts.email !== false) customers.push(["email", "nvarchar(200)", false]);
  const db = new FakeDatabase()
    .table("sqlmcp_test", "orders", [["id", "int"], ["customer_id", "int"], ["total", "decimal(10,2)"], ["notes", "nvarchar(max)"], ["placed_at", "datetime2(7)"], ["contact", "nvarchar(20)"]])
    .table("sqlmcp_test", "customers", customers)
    .table("sqlmcp_test", "shapes", [["id", "int"], ["g", "geography", true, false], ["v", "sql_variant", true, false]])
    .table("sqlmcp_test", "a.b]c", [["id", "int"]])
    .table("sqlmcp_test", "staff", [["id", "int", false], ["salary", "decimal(10,2)", false]])
    .table("Sales", "orders", [["id", "int"]]);
  if (opts.lowerSales) db.table("sales", "orders", [["id", "int"]]);
  return db;
}

/** Runs the T-SQL structure step over the fake catalog. */
export async function check(sql: string, opts: { boundary?: Boundary; email?: boolean; lowerSales?: boolean } = {}) {
  return mssqlQueryEngine.checkStructure(sql, visibleObjects(await tsqlDatabase(opts).catalog(), opts.boundary));
}

/** The reason a query was refused, or "ok". */
export async function verdict(sql: string, opts: { boundary?: Boundary; email?: boolean; lowerSales?: boolean } = {}) {
  const r = await check(sql, opts);
  return r.ok ? "ok" : r.refusal;
}

/** Expects every query to get the same verdict, naming the query that did not. */
export async function expectAll(queries: string[], expected: string, opts: { boundary?: Boundary; email?: boolean } = {}) {
  const { expect } = await import("vitest");
  for (const sql of queries) expect(await verdict(sql, opts), sql).toBe(expected);
}
