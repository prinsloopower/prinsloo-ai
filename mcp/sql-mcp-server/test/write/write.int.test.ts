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
    GRANT USAGE ON SCHEMA ${SCHEMA} TO ${ROLE};
    GRANT SELECT, INSERT, UPDATE, DELETE ON ${SCHEMA}.items TO ${ROLE};`);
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
