import { beforeEach, describe, expect, it } from "vitest";
import { PostgresDatabase } from "../../src/engine/postgres.js";
import { admin, as, resetSql } from "../query/pg-fixture.js";
import { call, writer } from "./write-helpers.js";

// PostgreSQL from `npm run db:up`. The fixture's table lives in it_w; the Server writes as it_writer.
const ROLE = "it_writer";
const SCHEMA = "it_w";

beforeEach(async () => {
  await admin(resetSql([ROLE], [SCHEMA]));
  await admin(`
    CREATE ROLE ${ROLE} LOGIN PASSWORD '${ROLE}_pw';
    CREATE SCHEMA ${SCHEMA};
    CREATE TABLE ${SCHEMA}.items (
      id integer PRIMARY KEY,
      name text NOT NULL,
      amount numeric(12, 2) CHECK (amount >= 0),
      on_date date
    );
    CREATE TABLE ${SCHEMA}.pairs (a integer, b text, note text, PRIMARY KEY (a, b));
    GRANT USAGE ON SCHEMA ${SCHEMA} TO ${ROLE};
    GRANT SELECT, INSERT, UPDATE, DELETE ON ${SCHEMA}.items, ${SCHEMA}.pairs TO ${ROLE};`);
});

const items = () => admin<{ id: number; name: string; amount: string | null; on_date: string | null }>(
  `SELECT id, name, amount::text AS amount, on_date::text AS on_date FROM ${SCHEMA}.items ORDER BY id`,
);

describe("insert_rows on PostgreSQL", () => {
  it("insert_rows_adds_rows_on_postgres", async () => {
    const { h, token } = await writer(new PostgresDatabase(as(ROLE)), "read-write");
    const { result, records } = await call(h, token, "insert_rows", {
      schema: SCHEMA,
      table: "items",
      rows: [
        { id: 1, name: "first", amount: "12.50", on_date: "2026-01-02" },
        { id: 2, name: "second", amount: 3, on_date: null },
      ],
    });
    expect(result.isError).toBeFalsy();
    expect(result.structuredContent).toEqual({ inserted: 2 });
    expect(JSON.parse(result.content[0]!.text)).toEqual({ inserted: 2 });
    expect(await items()).toEqual([
      { id: 1, name: "first", amount: "12.50", on_date: "2026-01-02" },
      { id: 2, name: "second", amount: "3.00", on_date: null },
    ]);
    expect(records).toHaveLength(1);
    expect(records[0]).toMatchObject({ tool: "insert_rows", outcome: { kind: "ok", row_count: 2 } });
    expect(records[0]!.statements).toHaveLength(2);
  });

  it("insert_rows_rolls_back_on_any_failure", async () => {
    const { h, token } = await writer(new PostgresDatabase(as(ROLE)), "read-write");
    // The second row breaks the check, the fourth repeats the first's key: nothing of either call is kept.
    for (const rows of [
      [{ id: 10, name: "kept?" }, { id: 11, name: "bad", amount: -1 }],
      [{ id: 20, name: "a" }, { id: 21, name: "b" }, { id: 22, name: "c" }, { id: 20, name: "again" }],
    ]) {
      const { result, records } = await call(h, token, "insert_rows", { schema: SCHEMA, table: "items", rows });
      expect(result.isError).toBe(true);
      expect(result.content[0]!.text).toContain("The database refused the change because it breaks a rule on the data.");
      expect(records[0]).toMatchObject({ outcome: { kind: "database_error", reason_class: "constraint" } });
    }
    expect(await items()).toEqual([]);
  });
});

const seed = () => admin(`
  INSERT INTO ${SCHEMA}.items (id, name, amount) VALUES (1, 'a', 1), (2, 'b', 2), (3, 'c', 3);
  INSERT INTO ${SCHEMA}.pairs (a, b, note) VALUES (1, 'x', 'one x'), (1, 'y', 'one y'), (2, 'x', 'two x');`);

const pairs = () => admin<{ a: number; b: string; note: string }>(`SELECT a, b, note FROM ${SCHEMA}.pairs ORDER BY a, b`);

describe("update_rows and delete_rows on PostgreSQL", () => {
  it("update_rows_changes_keyed_rows_on_postgres", async () => {
    await seed();
    const { h, token } = await writer(new PostgresDatabase(as(ROLE)), "read-write");
    const { result, records } = await call(h, token, "update_rows", {
      schema: SCHEMA,
      table: "items",
      rows: [
        { key: { id: 1 }, set: { name: "A", amount: "10.5" } },
        { key: { id: 3 }, set: { on_date: "2026-02-03" } },
      ],
    });
    expect(result.isError, result.content[0]?.text).toBeFalsy();
    expect(result.structuredContent).toEqual({ updated: 2, not_found: [] });
    expect(await items()).toEqual([
      { id: 1, name: "A", amount: "10.50", on_date: null },
      { id: 2, name: "b", amount: "2.00", on_date: null },
      { id: 3, name: "c", amount: "3.00", on_date: "2026-02-03" },
    ]);
    expect(records[0]).toMatchObject({ tool: "update_rows", outcome: { kind: "ok", row_count: 2 } });
    const statements = records[0]!.statements as { sql: string; rows: number }[];
    expect(statements.map((s) => s.rows)).toEqual([1, 1]);
    for (const s of statements) expect(s.sql).not.toMatch(/10\.5|2026-02-03|'A'/);

    // A key of more than one column.
    const both = await call(h, token, "update_rows", { schema: SCHEMA, table: "pairs", rows: [{ key: { a: 1, b: "y" }, set: { note: "changed" } }] });
    expect(both.result.structuredContent).toEqual({ updated: 1, not_found: [] });
    expect((await pairs()).map((p) => p.note)).toEqual(["one x", "changed", "two x"]);
  });

  it("delete_rows_removes_keyed_rows_on_postgres", async () => {
    await seed();
    const { h, token } = await writer(new PostgresDatabase(as(ROLE)), "read-write-delete");
    const { result, records } = await call(h, token, "delete_rows", { schema: SCHEMA, table: "items", keys: [{ id: 1 }, { id: 3 }] });
    expect(result.isError, result.content[0]?.text).toBeFalsy();
    expect(result.structuredContent).toEqual({ deleted: 2, not_found: [] });
    expect((await items()).map((r) => r.id)).toEqual([2]);
    expect(records[0]).toMatchObject({ tool: "delete_rows", outcome: { kind: "ok", row_count: 2 } });

    const both = await call(h, token, "delete_rows", { schema: SCHEMA, table: "pairs", keys: [{ a: 1, b: "x" }] });
    expect(both.result.structuredContent).toEqual({ deleted: 1, not_found: [] });
    expect((await pairs()).map((p) => `${p.a}${p.b}`)).toEqual(["1y", "2x"]);
  });

  it("keyed_tools_list_keys_not_found", async () => {
    await seed();
    const { h, token } = await writer(new PostgresDatabase(as(ROLE)), "read-write-delete");
    const updated = await call(h, token, "update_rows", {
      schema: SCHEMA,
      table: "items",
      rows: [{ key: { id: 2 }, set: { name: "B" } }, { key: { id: 99 }, set: { name: "nobody" } }],
    });
    expect(updated.result.structuredContent).toEqual({ updated: 1, not_found: [1] });
    expect(updated.records[0]).toMatchObject({ outcome: { kind: "ok", row_count: 1 } });
    const deleted = await call(h, token, "delete_rows", { schema: SCHEMA, table: "items", keys: [{ id: 42 }, { id: 2 }, { id: 43 }] });
    expect(deleted.result.structuredContent).toEqual({ deleted: 1, not_found: [0, 2] });
    expect((await items()).map((r) => r.id)).toEqual([1, 3]);
  });
});
