import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { NamedTable, QueryEngine } from "../../src/engine/database.js";
import { classifyMssqlError, MssqlDatabase } from "../../src/engine/mssql.js";
import { mssqlQueryEngine } from "../../src/engine/mssql-query-engine.js";
import { readNodeSettings } from "../../src/node-deps.js";
import { answerQuery, queryRefusals } from "../../src/tools/query.js";
import { visibleObjects } from "../../src/visibility.js";
import { HOST, PORT } from "./connection.js";
import { asAdmin, dropUser, FIXTURE_PASSWORD, freshUser } from "./fixtures.js";

// SQL Server 2022 from `npm run db:mssql:seed`. Fixtures live in the schemas it_plan and [x]]y] of sqlmcp,
// and in the case-sensitive database it_plan_cs, read as it_planner (with SHOWPLAN) and it_noplan (without).
const PLANNER = "it_planner";
const NOPLAN = "it_noplan";
const CS = "it_plan_cs";
const REF = "00000000-0000-4000-8000-000000000000";
const PLAN = queryRefusals("T-SQL").plan.sentence;
const opened: MssqlDatabase[] = [];

/** The Database the Node adapter would make for a login, connected to `database` as the URL spells it. */
function databaseAs(user: string, database = "sqlmcp"): MssqlDatabase {
  const url = `Server=${HOST},${PORT};Database=${database};User Id=${user};Password=${FIXTURE_PASSWORD};Encrypt=true`;
  const settings = readNodeSettings({ ENGINE: "mssql", DATABASE_URL: url, PUBLIC_URL: "http://localhost" });
  if (!settings.ok) throw new Error(`settings: ${settings.variable}`);
  const db = new MssqlDatabase(settings.settings.connection);
  opened.push(db);
  return db;
}

const t = (schema: string, table: string): NamedTable => ({ schema, table });

/** A structure step that passes everything, so a test reaches the plan step directly. */
const bypass = (tables: NamedTable[]): QueryEngine => ({ name: "T-SQL", checkStructure: () => ({ ok: true, tables }), redact: (s) => s });

async function answer(db: MssqlDatabase, sql: string, tables: NamedTable[]) {
  return answerQuery(sql, { queryEngine: bypass(tables), database: db, visible: { tables: new Map() }, rowLimit: 100, classify: classifyMssqlError, id: REF });
}

const DROP = `
  IF OBJECT_ID('it_plan.p_members') IS NOT NULL DROP SECURITY POLICY it_plan.p_members;
  IF OBJECT_ID('it_plan.p_guarded') IS NOT NULL DROP SECURITY POLICY it_plan.p_guarded;
  IF OBJECT_ID('it_plan.p_fenced') IS NOT NULL DROP SECURITY POLICY it_plan.p_fenced;
  DROP FUNCTION IF EXISTS it_plan.via_is_even, it_plan.even_only, it_plan.secret_only;
  DROP TABLE IF EXISTS it_plan.orders, it_plan.customers, it_plan.secret, it_plan.calc, it_plan.members, it_plan.guarded, it_plan.fenced, [x]]y].[a.b]]c];
  DROP FUNCTION IF EXISTS it_plan.detector, it_plan.times3, it_plan.is_even;
  DROP SCHEMA IF EXISTS it_plan;
  DROP SCHEMA IF EXISTS [x]]y];`;

beforeAll(async () => {
  await asAdmin(`IF DB_ID('${CS}') IS NOT NULL BEGIN ALTER DATABASE ${CS} SET SINGLE_USER WITH ROLLBACK IMMEDIATE; DROP DATABASE ${CS}; END`, "master");
  await freshUser(PLANNER);
  await freshUser(NOPLAN);
  await asAdmin(DROP);
  await asAdmin(`CREATE SCHEMA it_plan AUTHORIZATION dbo;`);
  await asAdmin(`CREATE SCHEMA [x]]y] AUTHORIZATION dbo;`);
  // The detector raises its own error, carrying a marker, if it ever runs (D-158).
  await asAdmin(`CREATE FUNCTION it_plan.detector(@x int) RETURNS int WITH INLINE = OFF AS BEGIN RETURN CAST('sqlmcp-detector-ran' AS int) + @x; END`);
  await asAdmin(`CREATE FUNCTION it_plan.times3(@x int) RETURNS int WITH SCHEMABINDING AS BEGIN RETURN @x * 3; END`);
  await asAdmin(`CREATE FUNCTION it_plan.even_only(@id int) RETURNS TABLE WITH SCHEMABINDING AS RETURN SELECT 1 AS ok WHERE @id % 2 = 0`);
  await asAdmin(`CREATE FUNCTION it_plan.is_even(@id int) RETURNS bit WITH SCHEMABINDING, INLINE = OFF AS BEGIN RETURN IIF(@id % 2 = 0, 1, 0); END`);
  await asAdmin(`CREATE FUNCTION it_plan.via_is_even(@id int) RETURNS TABLE WITH SCHEMABINDING AS RETURN SELECT 1 AS ok WHERE it_plan.is_even(@id) = 1`);
  await asAdmin(`
    CREATE TABLE it_plan.orders (id int PRIMARY KEY, total decimal(10, 2));
    INSERT INTO it_plan.orders VALUES (1, 10.00), (2, 20.00), (3, 30.00);
    CREATE TABLE it_plan.customers (id int, name nvarchar(50), email nvarchar(50));
    INSERT INTO it_plan.customers VALUES (1, N'Ann', N'a@x');
    CREATE TABLE it_plan.secret (id int);
    INSERT INTO it_plan.secret VALUES (1), (2);
    CREATE TABLE it_plan.calc (id int, c2 AS id * 2, cp AS it_plan.times3(id) PERSISTED, cu AS it_plan.detector(id), g geography, gt AS g.STAsText());
    INSERT INTO it_plan.calc (id, g) VALUES (1, geography::Point(1, 1, 4326)), (2, geography::Point(2, 2, 4326));
    CREATE TABLE it_plan.members (id int);
    INSERT INTO it_plan.members VALUES (1), (2), (3), (4);
    CREATE TABLE it_plan.guarded (id int);
    INSERT INTO it_plan.guarded VALUES (1), (2), (3);
    CREATE TABLE it_plan.fenced (id int);
    INSERT INTO it_plan.fenced VALUES (1), (2);
    CREATE TABLE [x]]y].[a.b]]c] (id int);
    INSERT INTO [x]]y].[a.b]]c] VALUES (7);`);
  await asAdmin(`CREATE FUNCTION it_plan.secret_only(@id int) RETURNS TABLE WITH SCHEMABINDING AS RETURN SELECT 1 AS ok FROM it_plan.secret AS s WHERE s.id = @id`);
  await asAdmin(`
    CREATE SECURITY POLICY it_plan.p_members ADD FILTER PREDICATE it_plan.even_only(id) ON it_plan.members WITH (STATE = ON);
    CREATE SECURITY POLICY it_plan.p_guarded ADD FILTER PREDICATE it_plan.secret_only(id) ON it_plan.guarded WITH (STATE = ON);
    CREATE SECURITY POLICY it_plan.p_fenced ADD FILTER PREDICATE it_plan.via_is_even(id) ON it_plan.fenced WITH (STATE = ON);`);
  await asAdmin(`
    GRANT SHOWPLAN TO ${PLANNER};
    GRANT SELECT ON it_plan.orders TO ${PLANNER}, ${NOPLAN};
    GRANT SELECT ON it_plan.customers (id, name) TO ${PLANNER};
    GRANT SELECT ON it_plan.calc TO ${PLANNER};
    GRANT SELECT ON it_plan.members TO ${PLANNER};
    GRANT SELECT ON it_plan.guarded TO ${PLANNER};
    GRANT SELECT ON it_plan.fenced TO ${PLANNER};
    GRANT SELECT ON [x]]y].[a.b]]c] TO ${PLANNER};`);
  await asAdmin(`CREATE DATABASE ${CS} COLLATE Latin1_General_CS_AS;`, "master");
  await asAdmin(
    `CREATE USER ${PLANNER} FOR LOGIN ${PLANNER};
     GRANT SHOWPLAN TO ${PLANNER};`,
    CS,
  );
  await asAdmin(`CREATE SCHEMA Sales AUTHORIZATION dbo;`, CS);
  await asAdmin(`CREATE SCHEMA sales AUTHORIZATION dbo;`, CS);
  await asAdmin(`CREATE SCHEMA h AUTHORIZATION dbo;`, CS);
  await asAdmin(`CREATE SCHEMA m AUTHORIZATION dbo;`, CS);
  await asAdmin(
    `CREATE TABLE Sales.orders (id int); INSERT INTO Sales.orders VALUES (1);
     CREATE TABLE sales.orders (id int); INSERT INTO sales.orders VALUES (2);
     CREATE TABLE h.customers (id int, email int); INSERT INTO h.customers VALUES (1, 1);
     CREATE TABLE m.customers (id int); INSERT INTO m.customers VALUES (1);
     GRANT SELECT ON Sales.orders TO ${PLANNER};
     GRANT SELECT ON sales.orders TO ${PLANNER};
     GRANT SELECT ON h.customers (id) TO ${PLANNER};
     GRANT SELECT ON m.customers TO ${PLANNER};`,
    CS,
  );
}, 120_000);

afterAll(async () => {
  await Promise.all(opened.map((d) => d.close()));
  await asAdmin(`IF DB_ID('${CS}') IS NOT NULL BEGIN ALTER DATABASE ${CS} SET SINGLE_USER WITH ROLLBACK IMMEDIATE; DROP DATABASE ${CS}; END`, "master");
  await asAdmin(DROP);
  await dropUser(PLANNER);
  await dropUser(NOPLAN);
}, 120_000);

describe("the MS SQL Server plan step", () => {
  it("mssql_plan_refuses_hidden_and_missing_alike", async () => {
    const db = databaseAs(PLANNER);
    const probes: [string, NamedTable[]][] = [
      ["SELECT s.id FROM it_plan.secret AS s", [t("it_plan", "secret")]],
      ["SELECT s.id FROM it_plan.nosuch AS s", [t("it_plan", "nosuch")]],
      ["SELECT c.email FROM it_plan.customers AS c", [t("it_plan", "customers")]],
      ["SELECT c.nosuch FROM it_plan.customers AS c", [t("it_plan", "customers")]],
    ];
    for (const [sql, tables] of probes) {
      expect(await db.query(sql, tables, 10), sql).toEqual({ kind: "plan_refused", unaccounted: false });
      const a = await answer(db, sql, tables);
      expect(a.result.content[0]!.text, sql).toBe(`${PLAN} (reference ${REF})`);
      expect(a.outcome).toMatchObject({ kind: "refusal", reason_class: "query_check" });
    }
  });

  it("mssql_plan_refuses_unaccounted_relation", async () => {
    const db = databaseAs(PLANNER);
    // The policy's predicate reads it_plan.secret, which the query does not name.
    expect(await db.query("SELECT g.id FROM it_plan.guarded AS g", [t("it_plan", "guarded")], 10)).toEqual({ kind: "plan_refused", unaccounted: true });
    const a = await answer(db, "SELECT g.id FROM it_plan.guarded AS g", [t("it_plan", "guarded")]);
    expect(a.outcome).toMatchObject({ kind: "refusal", reason_class: "hidden_object", reason: `${PLAN} (reference ${REF})` });
  });

  it("mssql_plan_refuses_user_defined_function", async () => {
    // Refused at the plan step, never a Database error: the detector never ran.
    expect(await databaseAs(PLANNER).query("SELECT x.cu FROM it_plan.calc AS x", [t("it_plan", "calc")], 10)).toEqual({ kind: "plan_refused", unaccounted: false });
  });

  it("mssql_plan_requires_exactly_one_select_statement", async () => {
    const db = databaseAs(PLANNER);
    for (const sql of ["SELECT o.id FROM it_plan.orders AS o; USE tempdb", "SELECT 1 AS a; SELECT 2 AS b", "IF 1 = 1 SELECT 1 AS a", "SET NOCOUNT ON"]) {
      expect(await db.query(sql, [t("it_plan", "orders")], 10), sql).toEqual({ kind: "plan_refused", unaccounted: false });
    }
    // None of them ran: the database and the session's settings are unchanged.
    const after = await db.query("SELECT DB_NAME() AS d, @@OPTIONS & 512 AS nocount", [], 10);
    expect(after).toMatchObject({ kind: "ok", run: { rows: [["sqlmcp", 0]] } });
  });

  it("mssql_plan_accepts_select_without_query", async () => {
    const db = databaseAs(PLANNER);
    expect(await db.query("SELECT GETDATE() AS now", [], 10)).toMatchObject({ kind: "ok", run: { columns: [{ name: "now", type: "datetime" }] } });
    expect(await db.query("SELECT CAST(1 AS bit) AS b", [], 10)).toMatchObject({ kind: "ok", run: { rows: [[true]] } });
    expect(await db.query("SELECT (SELECT COUNT(o.id) FROM it_plan.orders AS o) AS n", [t("it_plan", "orders")], 10)).toMatchObject({ kind: "ok", run: { rows: [[3]] } });
  });

  it("mssql_plan_reads_plain_computed_columns", async () => {
    expect(await databaseAs(PLANNER).query("SELECT x.id, x.c2 FROM it_plan.calc AS x ORDER BY x.id", [t("it_plan", "calc")], 10)).toMatchObject({
      kind: "ok",
      run: { rows: [[1, 2], [2, 4]] },
    });
  });

  it("mssql_plan_reads_persisted_computed_columns", async () => {
    const db = databaseAs(PLANNER);
    // Read from storage: the plan holds no UserDefinedFunction element, so times3 never runs (D-157).
    expect(await db.query("SELECT x.cp FROM it_plan.calc AS x ORDER BY x.id", [t("it_plan", "calc")], 10)).toMatchObject({ kind: "ok", run: { rows: [[3], [6]] } });
    // Filtering and grouping on it read the stored value too (D-158).
    expect(
      await db.query("SELECT x.cp, COUNT(x.id) AS n FROM it_plan.calc AS x WHERE x.cp > 3 GROUP BY x.cp", [t("it_plan", "calc")], 10),
    ).toMatchObject({ kind: "ok", run: { rows: [[6, 1]] } });
  });

  it("mssql_plan_refuses_clr_function", async () => {
    expect(await databaseAs(PLANNER).query("SELECT x.gt FROM it_plan.calc AS x", [t("it_plan", "calc")], 10)).toEqual({ kind: "plan_refused", unaccounted: false });
  });

  it("mssql_policy_with_non_inlined_function_refused", async () => {
    expect(await databaseAs(PLANNER).query("SELECT f.id FROM it_plan.fenced AS f", [t("it_plan", "fenced")], 10)).toEqual({ kind: "plan_refused", unaccounted: false });
  });

  it("mssql_plan_compares_catalog_spelling_exactly", async () => {
    const db = databaseAs(PLANNER);
    // The plan names the catalog's spelling whatever the query's; the comparison with what the structure step handed on is exact.
    expect(await db.query("SELECT o.id FROM IT_PLAN.ORDERS AS o WHERE o.id = 1", [t("it_plan", "orders")], 10)).toMatchObject({ kind: "ok", run: { rows: [[1]] } });
    expect(await db.query("SELECT o.id FROM IT_PLAN.ORDERS AS o WHERE o.id = 1", [t("IT_PLAN", "ORDERS")], 10)).toEqual({ kind: "plan_refused", unaccounted: true });
  });

  it("mssql_plan_compares_database_with_db_name", async () => {
    expect(await databaseAs(PLANNER, "SQLMCP").query("SELECT o.id FROM it_plan.orders AS o WHERE o.id = 2", [t("it_plan", "orders")], 10)).toMatchObject({
      kind: "ok",
      run: { rows: [[2]] },
    });
  });

  it("mssql_plan_unquotes_bracketed_names", async () => {
    expect(await databaseAs(PLANNER).query("SELECT t.id FROM [x]]y].[a.b]]c] AS t", [t("x]y", "a.b]c")], 10)).toMatchObject({ kind: "ok", run: { rows: [[7]] } });
  });

  it("mssql_case_sensitive_boundary_not_bypassed", async () => {
    const db = databaseAs(PLANNER, CS);
    const visible = visibleObjects(await db.catalog(), { schemas: ["Sales"], exclude: [] });
    const run = async (sql: string) => {
      const checked = mssqlQueryEngine.checkStructure(sql, visible);
      return checked.ok ? (await db.query(sql, checked.tables, 10)).kind : checked.refusal;
    };
    expect(await run("SELECT o.id FROM sales.orders AS o")).not.toBe("ok");
    expect(await run("SELECT o.id FROM Sales.orders AS o")).toBe("ok");
  });

  it("mssql_case_sensitive_order_by_alias_probe_refused", async () => {
    const db = databaseAs(PLANNER, CS);
    const visible = visibleObjects(await db.catalog());
    // Refused by the structure step whether or not the hidden email exists, so never sent.
    for (const schema of ["h", "m"]) {
      expect(mssqlQueryEngine.checkStructure(`SELECT c.id AS Email FROM ${schema}.customers AS c, (SELECT 1 AS email) AS s ORDER BY email`, visible)).toEqual({
        ok: false,
        refusal: "unqualified",
      });
    }
  });

  it("mssql_security_policy_predicate_runs_as_written", async () => {
    expect(await databaseAs(PLANNER).query("SELECT m.id FROM it_plan.members AS m ORDER BY m.id", [t("it_plan", "members")], 10)).toMatchObject({
      kind: "ok",
      run: { rows: [[2], [4]] },
    });
  });

  it("mssql_plan_without_showplan_is_permission_error", async () => {
    const outcome = await databaseAs(NOPLAN).query("SELECT o.id FROM it_plan.orders AS o", [t("it_plan", "orders")], 10);
    expect(outcome).toMatchObject({ kind: "error", sent: false });
    expect(classifyMssqlError((outcome as { error: unknown }).error)).toBe("permission");
  });
});
