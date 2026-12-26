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

describe("the Change tools' Statements on PostgreSQL", () => {
  it("write_audit_records_parameterised_statements", async () => {
    await seed();
    // With Redaction off as well: a Statement carries no value either way.
    for (const env of [{}, { REDACTION: "off" }]) {
      const { h, token } = await writer(new PostgresDatabase(as(ROLE)), "read-write-delete", undefined, env);
      const inserted = await call(h, token, "insert_rows", { schema: SCHEMA, table: "items", rows: [{ id: 8101, name: "zq-literal-one", amount: "4.25" }] });
      const updated = await call(h, token, "update_rows", { schema: SCHEMA, table: "items", rows: [{ key: { id: 8101 }, set: { name: "zq-literal-two" } }] });
      const deleted = await call(h, token, "delete_rows", { schema: SCHEMA, table: "items", keys: [{ id: 8101 }] });
      expect(inserted.records[0]!.statements).toEqual([{ sql: `INSERT INTO "it_w"."items" ("id", "name", "amount") VALUES ($1, $2, $3)`, rows: 1, ms: expect.any(Number) }]);
      expect(updated.records[0]!.statements).toEqual([{ sql: `UPDATE "it_w"."items" SET "name" = $1 WHERE "id" = $2`, rows: 1, ms: expect.any(Number) }]);
      expect(deleted.records[0]!.statements).toEqual([{ sql: `DELETE FROM "it_w"."items" WHERE "id" = $1`, rows: 1, ms: expect.any(Number) }]);
    }
  });
});

describe("Database errors from the Change tools on PostgreSQL", () => {
  it("write_constraint_error_names_no_hidden_object", async () => {
    // A foreign key from a Visible table to one the account cannot see, and a check, both named after Hidden objects.
    await admin(`
      CREATE SCHEMA it_w_secret;
      CREATE TABLE it_w_secret.salary_bands (id integer PRIMARY KEY);
      INSERT INTO it_w_secret.salary_bands VALUES (1);
      CREATE TABLE ${SCHEMA}.staff (id integer PRIMARY KEY, band integer CONSTRAINT staff_salary_bands_fk REFERENCES it_w_secret.salary_bands (id),
        bonus integer CONSTRAINT bonus_under_secret_cap CHECK (bonus < 1000));
      GRANT SELECT, INSERT, UPDATE, DELETE ON ${SCHEMA}.staff TO ${ROLE};`);
    try {
      const { h, token } = await writer(new PostgresDatabase(as(ROLE)), "read-write-delete");
      for (const rows of [[{ id: 1, band: 2 }], [{ id: 2, bonus: 5000 }], [{ id: 3, band: 1 }, { id: 3, band: 1 }]]) {
        const { result, records } = await call(h, token, "insert_rows", { schema: SCHEMA, table: "staff", rows });
        expect(result.isError).toBe(true);
        const text = result.content[0]!.text;
        expect(text).toMatch(/^The database refused the change because it breaks a rule on the data\. \(reference [0-9a-f-]{36}\)$/);
        const record = JSON.stringify(records[0]);
        for (const hidden of ["salary_bands", "it_w_secret", "staff_salary_bands_fk", "bonus_under_secret_cap", "staff_pkey", "violates", "Key ("]) {
          expect(text, hidden).not.toContain(hidden);
          expect(record, hidden).not.toContain(hidden);
        }
      }
    } finally {
      await admin("DROP TABLE IF EXISTS it_w.staff; DROP SCHEMA IF EXISTS it_w_secret CASCADE;");
    }
  });

  it("write_without_grant_is_a_permission_error", async () => {
    await admin(`CREATE TABLE ${SCHEMA}.read_only_here (id integer PRIMARY KEY, name text);
      INSERT INTO ${SCHEMA}.read_only_here VALUES (1, 'kept');
      GRANT SELECT ON ${SCHEMA}.read_only_here TO ${ROLE};`);
    const { h, token } = await writer(new PostgresDatabase(as(ROLE)), "read-write-delete");
    for (const [tool, args] of [
      ["insert_rows", { rows: [{ id: 2, name: "new" }] }],
      ["update_rows", { rows: [{ key: { id: 1 }, set: { name: "changed" } }] }],
      ["delete_rows", { keys: [{ id: 1 }] }],
    ] as const) {
      const { result, records } = await call(h, token, tool, { schema: SCHEMA, table: "read_only_here", ...args });
      expect(result.isError, tool).toBe(true);
      expect(result.content[0]!.text).toMatch(/^The database refused this for lack of permission\. \(reference/);
      expect(records[0]).toMatchObject({ outcome: { kind: "database_error", reason_class: "permission" } });
    }
    expect(await admin(`SELECT id, name FROM ${SCHEMA}.read_only_here`)).toEqual([{ id: 1, name: "kept" }]);
  });

  it("write_numbers_sent_as_strings_are_written_exactly_on_postgres", async () => {
    await admin(`CREATE TABLE ${SCHEMA}.big (id bigint PRIMARY KEY, amount numeric(30, 10), note text);
      GRANT SELECT, INSERT, UPDATE, DELETE ON ${SCHEMA}.big TO ${ROLE};`);
    const big = () => admin<{ id: string; amount: string | null; note: string | null }>(`SELECT id::text AS id, amount::text AS amount, note FROM ${SCHEMA}.big ORDER BY id`);
    const { h, token } = await writer(new PostgresDatabase(as(ROLE)), "read-write-delete");
    // A whole number past 2^53-1 and a decimal of more than 15 significant digits, which JSON numbers cannot carry.
    const key = "9007199254740993";
    const amount = "12345678901234567890.0123456789";
    const inserted = await call(h, token, "insert_rows", { schema: SCHEMA, table: "big", rows: [{ id: key, amount, note: "a" }] });
    expect(inserted.result.isError).toBeFalsy();
    expect(await big()).toEqual([{ id: key, amount, note: "a" }]);
    // The same key, as a string, finds that row again to change and to delete it.
    const updated = await call(h, token, "update_rows", { schema: SCHEMA, table: "big", rows: [{ key: { id: key }, set: { note: "b" } }] });
    expect(updated.result.structuredContent).toEqual({ updated: 1, not_found: [] });
    expect(await big()).toEqual([{ id: key, amount, note: "b" }]);
    const deleted = await call(h, token, "delete_rows", { schema: SCHEMA, table: "big", keys: [{ id: key }] });
    expect(deleted.result.structuredContent).toEqual({ deleted: 1, not_found: [] });
    expect(await big()).toEqual([]);
  });
});
