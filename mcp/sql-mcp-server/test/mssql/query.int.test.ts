import mssql from "mssql";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { NamedTable, QueryOutcome } from "../../src/engine/database.js";
import { classifyMssqlError, MssqlDatabase, READABLE_TYPE_IDS } from "../../src/engine/mssql.js";
import { mssqlQueryEngine } from "../../src/engine/mssql-query-engine.js";
import { answerQuery, queryRefusals } from "../../src/tools/query.js";
import { visibleObjects, visibleTables } from "../../src/visibility.js";
import { SUPPORTED } from "../tsql/constructs.js";
import { READER, READER_PASSWORD } from "./connection.js";
import { asAdmin, databaseAs, dropUser, FIXTURE_PASSWORD, freshUser } from "./fixtures.js";

// SQL Server 2022 from `npm run db:mssql:seed`. Fixtures live in the schema it_q, read as it_querier;
// the seeded sqlmcp_reader, which the seed grants SHOWPLAN, is only read, never changed.
const QUERIER = "it_querier";
const REF = "00000000-0000-4000-8000-000000000000";
const opened: MssqlDatabase[] = [];
const pools: mssql.ConnectionPool[] = [];

const as = (user: string, password?: string) => {
  const d = databaseAs(user, password);
  opened.push(d);
  return d;
};

/** A Database whose pool holds one connection, which the test can also reach directly. */
function single<T extends MssqlDatabase>(make: (connection: mssql.config, makePool: (c: mssql.config) => mssql.ConnectionPool) => T): { db: T; pool: () => mssql.ConnectionPool } {
  let pool: mssql.ConnectionPool | undefined;
  const base = databaseAs(QUERIER) as unknown as { connection: mssql.config };
  const db = make(base.connection, (config) => {
    pool = new mssql.ConnectionPool({ ...config, pool: { max: 1, min: 0 } });
    pools.push(pool);
    return pool;
  });
  opened.push(db);
  return { db, pool: () => pool! };
}

const t = (schema: string, table: string): NamedTable => ({ schema, table });
const rowsOf = (outcome: QueryOutcome) => {
  if (outcome.kind !== "ok") throw new Error(`expected rows, got ${JSON.stringify(outcome)}`);
  return outcome.run;
};

async function runChecked(db: MssqlDatabase, sql: string, rowLimit = 100) {
  const checked = mssqlQueryEngine.checkStructure(sql, visibleObjects(await db.catalog()));
  if (!checked.ok) throw new Error(`${checked.refusal}: ${sql}`);
  return db.query(sql, checked.tables, rowLimit);
}

const DROP = `
  DROP TABLE IF EXISTS it_q.orders, it_q.customers, it_q.odd;
  DROP TYPE IF EXISTS it_q.variantish;
  DROP SCHEMA IF EXISTS it_q;`;

beforeAll(async () => {
  await freshUser(QUERIER);
  await asAdmin(DROP);
  await asAdmin(`CREATE SCHEMA it_q AUTHORIZATION dbo;`);
  await asAdmin(`CREATE TYPE it_q.variantish FROM sql_variant;`);
  await asAdmin(`
    CREATE TABLE it_q.customers (id int PRIMARY KEY, name nvarchar(50));
    INSERT INTO it_q.customers VALUES (1, N'Ann'), (2, N'Bob'), (3, N'Cy');
    CREATE TABLE it_q.orders (id int PRIMARY KEY, customer_id int, total decimal(10, 2), placed_at datetime2);
    WITH n AS (SELECT 1 AS i UNION ALL SELECT n.i + 1 FROM n WHERE n.i < 501)
    INSERT INTO it_q.orders SELECT n.i, 1 + n.i % 3, n.i * 1.25, DATEADD(hour, n.i - 1, '2026-01-05T22:30:00') FROM n OPTION (MAXRECURSION 600);
    CREATE TABLE it_q.odd (id int, g geography, v sql_variant, av it_q.variantish);
    INSERT INTO it_q.odd VALUES (1, geography::Point(1, 1, 4326), 1, 2);
    GRANT SHOWPLAN TO ${QUERIER};
    GRANT SELECT ON it_q.customers TO ${QUERIER};
    GRANT SELECT ON it_q.orders TO ${QUERIER};
    GRANT SELECT ON it_q.odd TO ${QUERIER};`);
}, 120_000);

afterAll(async () => {
  await Promise.all(opened.map((d) => d.close()));
  await Promise.all(pools.map((p) => p.close().catch(() => {})));
  await asAdmin(DROP);
  await dropUser(QUERIER);
}, 120_000);

describe("MS SQL Server readability", () => {
  it("mssql_clr_and_sql_variant_columns_unreadable", async () => {
    const catalog = await as(QUERIER).catalog();
    const odd = catalog.rows.filter((r) => r.schema === "it_q" && r.table === "odd");
    expect(odd.map((r) => [r.column, r.readable])).toEqual([["id", true], ["g", false], ["v", false], ["av", false]]);
    const visible = visibleObjects(catalog);
    for (const column of ["g", "v", "av"]) {
      for (const sql of [`SELECT x.${column} FROM it_q.odd AS x`, `SELECT x.id FROM it_q.odd AS x WHERE x.${column} IS NULL`, `SELECT COUNT(x.${column}) AS n FROM it_q.odd AS x`]) {
        expect(mssqlQueryEngine.checkStructure(sql, visible), sql).toEqual({ ok: false, refusal: "unreadable_type" });
      }
    }
    // list_tables still lists them.
    expect(visibleTables(catalog).find((v) => v.table === "odd")?.columns.map((c) => c.name)).toEqual(["id", "g", "v", "av"]);
  });

  it("mssql_unlisted_types_unreadable", () => {
    // Exactly the system_type_ids of the types Values lists; any other id, json's and vector's included, is unreadable.
    const values = {
      bit: 104, tinyint: 48, smallint: 52, int: 56, bigint: 127, real: 59, float: 62, decimal: 106, numeric: 108, money: 60, smallmoney: 122,
      date: 40, datetime: 61, datetime2: 42, smalldatetime: 58, time: 41, datetimeoffset: 43, char: 175, varchar: 167, nchar: 239, nvarchar: 231,
      text: 35, ntext: 99, xml: 241, uniqueidentifier: 36, binary: 173, varbinary: 165, image: 34, rowversion: 189,
    };
    expect([...READABLE_TYPE_IDS].sort((a, b) => a - b)).toEqual(Object.values(values).sort((a, b) => a - b));
    for (const unreadable of [98, 240, 244, 255, 0, 1000]) expect(READABLE_TYPE_IDS.has(unreadable), String(unreadable)).toBe(false);
  });
});

describe("MS SQL Server execution", () => {
  it("mssql_query_runs_in_rolled_back_transaction", async () => {
    const { db, pool } = single((c, p) => new MssqlDatabase(c, p));
    expect(rowsOf(await db.query("SELECT @@TRANCOUNT AS n", [], 10)).rows).toEqual([[1]]);
    expect((await pool().request().query("SELECT @@TRANCOUNT AS n")).recordset).toEqual([{ n: 0 }]);
  });

  it("mssql_query_returns_columns_and_rows", async () => {
    const run = rowsOf(
      await runChecked(
        as(READER, READER_PASSWORD),
        "SELECT c.region, COUNT(o.id) AS n FROM sqlmcp_test.orders AS o JOIN sqlmcp_test.customers AS c ON c.id = o.customer_id GROUP BY c.region",
      ),
    );
    expect(run.columns).toEqual([{ name: "region", type: "nvarchar(50)" }, { name: "n", type: "int" }]);
    expect([...run.rows].sort()).toEqual([["North", 1], ["South", 1]]);
    expect(run.cutShort).toBe(false);
    expect(run.ms).toBeGreaterThanOrEqual(0);
  });

  it("mssql_query_cut_short_at_row_limit", async () => {
    const db = as(QUERIER);
    const run = rowsOf(await db.query("SELECT o.id FROM it_q.orders AS o", [t("it_q", "orders")], 500));
    expect(run.rows).toHaveLength(500);
    expect(run.cutShort).toBe(true);
    const small = rowsOf(await db.query("SELECT o.id FROM it_q.orders AS o WHERE o.id <= 4", [t("it_q", "orders")], 3));
    expect(small.rows).toHaveLength(3);
    expect(small.cutShort).toBe(true);
  });

  it("mssql_query_at_exactly_row_limit_not_cut_short", async () => {
    const run = rowsOf(await as(QUERIER).query("SELECT o.id FROM it_q.orders AS o WHERE o.id <= 500", [t("it_q", "orders")], 500));
    expect(run.rows).toHaveLength(500);
    expect(run.cutShort).toBe(false);
  });

  it("mssql_session_restored_after_every_query", async () => {
    const { db, pool } = single((c, p) => new MssqlDatabase(c, p));
    const endings: [string, string][] = [
      ["SELECT o.id FROM it_q.orders AS o WHERE o.id <= 4", "ok"],
      ["SELECT 1 AS a; SELECT 2 AS b", "plan_refused"],
      ["SELECT s.id FROM it_q.nosuch AS s", "plan_refused"],
      ["SELECT 1 / (o.id - o.id) AS x FROM it_q.orders AS o", "error"],
    ];
    for (const [sql, kind] of endings) {
      expect((await db.query(sql, [t("it_q", "orders")], 3)).kind, sql).toBe(kind);
      // On the connection's next use: no transaction, rows rather than a plan, and no row cap.
      const raw = await pool().request().query("SELECT @@TRANCOUNT AS n");
      expect(raw.recordset, sql).toEqual([{ n: 0 }]);
      expect((await pool().request().query("SELECT o.id FROM it_q.orders AS o")).recordset, sql).toHaveLength(501);
    }
    // And the next Tool call on the pool gets rows, not a plan.
    expect(rowsOf(await db.query("SELECT o.id FROM it_q.orders AS o WHERE o.id = 1", [t("it_q", "orders")], 10)).rows).toEqual([[1]]);
  });

  it("mssql_connection_closed_when_session_cannot_be_restored", async () => {
    class Unrestorable extends MssqlDatabase {
      failNext = false;
      protected override async restoreSession(connection: unknown): Promise<void> {
        if (this.failNext) {
          this.failNext = false;
          throw new Error("restore failed");
        }
        return super.restoreSession(connection);
      }
    }
    const { db, pool } = single((c, p) => new Unrestorable(c, p));
    // SQL Server reuses session ids, so the session is marked instead: a new connection starts unmarked.
    const session = async () => rowsOf(await db.query("SELECT CAST(CONTEXT_INFO() AS varbinary(1)) AS c, @@TRANCOUNT AS t", [], 10)).rows[0]!;
    await session();
    await pool().request().batch("SET CONTEXT_INFO 0x01");
    expect(await session()).toEqual(["0x01", 1]);
    db.failNext = true;
    await session();
    // The connection that could not be restored was closed, so the next call gets a fresh one, with no transaction but its own.
    expect(await session()).toEqual([null, 1]);
    expect(rowsOf(await db.query("SELECT o.id FROM it_q.orders AS o WHERE o.id = 2", [t("it_q", "orders")], 10)).rows).toEqual([[2]]);
  });

  it("mssql_supported_constructs_run", async () => {
    const db = as(READER, READER_PASSWORD);
    for (const [name, sql] of Object.entries(SUPPORTED)) {
      // The reader is granted orders and part of customers only; bracketed names have their own test.
      if (name === "bracketedName") continue;
      expect((await runChecked(db, sql)).kind, name).toBe("ok");
    }
  });

  it("mssql_at_time_zone_groups_by_local_day", async () => {
    // Order 1 was placed at 22:30 UTC on Monday 5 January 2026: Tuesday in South Africa.
    const run = rowsOf(
      await runChecked(
        as(QUERIER),
        "SELECT CAST(o.placed_at AT TIME ZONE 'UTC' AT TIME ZONE 'South Africa Standard Time' AS date) AS d, DATENAME(weekday, o.placed_at AT TIME ZONE 'UTC' AT TIME ZONE 'South Africa Standard Time') AS w FROM it_q.orders AS o WHERE o.id = 1",
      ),
    );
    expect(run.rows).toEqual([["2026-01-06", "Tuesday"]]);
  });
});

describe("MS SQL Server values", () => {
  it("mssql_query_values_follow_driver_forms", async () => {
    const db = as(QUERIER);
    const one = async (sql: string) => rowsOf(await db.query(sql, [], 10)).rows[0];
    expect(await one("SELECT CAST(1 AS bit) AS a, CAST(7 AS tinyint) AS b, CAST(2 AS int) AS c, CAST(1.5 AS real) AS d, NULL AS e, CAST(3 AS smallint) AS f, CAST(2.25 AS float) AS g")).toEqual([
      true, 7, 2, 1.5, null, 3, 2.25,
    ]);
    expect(
      await one(
        "SELECT CAST(120.50 AS decimal(10,2)) AS a, CAST(1234567890123.45 AS decimal(19,2)) AS b, CAST(1.5 AS money) AS c, " +
          "CAST(9007199254740993 AS bigint) AS d, CAST(1000000000000000000000 AS decimal(38,0)) AS e, CAST(2 AS smallmoney) AS f, CAST(-0.5 AS numeric(4,1)) AS g",
      ),
    ).toEqual(["120.50", "1234567890123.45", "1.5000", "9007199254740993", "1000000000000000000000", "2.0000", "-0.5"]);
    expect(
      await one(
        "SELECT CAST('2026-01-01 01:02:03.1234567' AS datetime2(7)) AS a, CAST('2026-01-01' AS date) AS b, " +
          "CAST('2026-01-01 01:02:03 +02:00' AS datetimeoffset) AS c, CAST('2026-01-01 01:02:03.123' AS datetime) AS d, " +
          "CAST('2026-01-01 01:02:29' AS smalldatetime) AS e, CAST('01:02:03.5' AS time(1)) AS f, CAST('2026-01-01 01:02:03.9' AS datetime2(0)) AS g",
      ),
    ).toEqual(["2026-01-01 01:02:03.123", "2026-01-01", "2025-12-31 23:02:03.000 +00:00", "2026-01-01 01:02:03.123", "2026-01-01 01:02:00", "01:02:03.5", "2026-01-01 01:02:04"]);
    expect(await one("SELECT CAST(0x0102 AS varbinary(10)) AS a, CAST(0xABCD AS binary(2)) AS b, CAST(N'é' AS nvarchar(5)) AS c, CAST('x' AS varchar(max)) AS d")).toEqual([
      "0x0102", "0xABCD", "é", "x",
    ]);
    const [guid] = (await one("SELECT CAST('6F9619FF-8B86-D011-B42D-00C04FC964FF' AS uniqueidentifier) AS g"))!;
    expect(guid).toBe("6F9619FF-8B86-D011-B42D-00C04FC964FF");
  });

  it("mssql_query_column_types_named_as_list_tables", async () => {
    const run = rowsOf(
      await as(QUERIER).query(
        "SELECT CAST(1 AS decimal(10,2)) AS a, CAST('2026-01-01' AS datetime2(7)) AS b, CAST(N'x' AS nvarchar(50)) AS c, CAST('x' AS varchar(max)) AS d, " +
          "CAST(1 AS int) AS e, CAST('01:00' AS time(3)) AS f, CAST(0x01 AS varbinary(4)) AS g, CAST(N'x' AS nchar(3)) AS h, CAST(1 AS numeric(5,0)) AS i",
        [],
        10,
      ),
    );
    expect(run.columns.map((c) => c.type)).toEqual(["decimal(10,2)", "datetime2(7)", "nvarchar(50)", "varchar(max)", "int", "time(3)", "varbinary(4)", "nchar(3)", "numeric(5,0)"]);
    // An alias type arrives as its base type.
    const contact = rowsOf(await runChecked(as(READER, READER_PASSWORD), "SELECT o.contact FROM sqlmcp_test.orders AS o"));
    expect(contact.columns).toEqual([{ name: "contact", type: "nvarchar(20)" }]);
  });

  it("mssql_rows_read_positionally_with_duplicate_names", async () => {
    const run = rowsOf(
      await runChecked(
        as(QUERIER),
        "SELECT c.id, o.id, COUNT(o.id) FROM it_q.customers AS c JOIN it_q.orders AS o ON o.customer_id = c.id WHERE o.id <= 2 GROUP BY c.id, o.id ORDER BY o.id",
      ),
    );
    expect(run.columns.map((c) => c.name)).toEqual(["id", "id", ""]);
    expect(run.rows).toEqual([[2, 1, 1], [3, 2, 1]]);
  });
});

describe("MS SQL Server Database errors", () => {
  it("mssql_query_execution_error_classed_without_driver_text", async () => {
    const db = as(QUERIER);
    const outcome = await db.query("SELECT 1/0 AS x", [], 10);
    expect(outcome).toMatchObject({ kind: "error", sent: true });
    const answer = await answerQuery("SELECT 1/0 AS x", {
      queryEngine: mssqlQueryEngine,
      database: db,
      visible: visibleObjects(await db.catalog()),
      rowLimit: 10,
      classify: classifyMssqlError,
      id: REF,
    });
    expect(answer.outcome).toEqual({ kind: "database_error", reason_class: "other", reason: `The database could not complete this. (reference ${REF})` });
    expect(answer.result.content[0]!.text).not.toMatch(/divide|zero|8134/i);
    expect(Object.values(queryRefusals("T-SQL")).map((r) => r.sentence)).not.toContain(answer.result.content[0]!.text);
  });

  it("mssql_failure_after_fetch_keeps_statement", async () => {
    const db = as(QUERIER);
    const sql = "SELECT 10 / (3 - o.id) AS x FROM it_q.orders AS o WHERE o.id <= 5 ORDER BY o.id";
    expect(await runChecked(db, sql)).toMatchObject({ kind: "error", sent: true });
    const answer = await answerQuery(sql, {
      queryEngine: mssqlQueryEngine,
      database: db,
      visible: visibleObjects(await db.catalog()),
      rowLimit: 10,
      classify: classifyMssqlError,
      id: REF,
    });
    expect(answer.statements).toEqual([{ sql, rows: 0, ms: expect.any(Number) }]);
    expect(answer.submittedSql).toBeUndefined();
  });
});

void FIXTURE_PASSWORD;
