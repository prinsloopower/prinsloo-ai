import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { NamedTable, QueryOutcome } from "../../src/engine/database.js";
import { classifyMssqlError, MssqlDatabase } from "../../src/engine/mssql.js";
import { mssqlQueryEngine } from "../../src/engine/mssql-query-engine.js";
import { readNodeSettings } from "../../src/node-deps.js";
import { answerQuery } from "../../src/tools/query.js";
import { visibleObjects, type VisibleObjects } from "../../src/visibility.js";
import { HOST, PORT } from "./connection.js";
import { asAdmin, dropUser, FIXTURE_PASSWORD, freshUser } from "./fixtures.js";

/**
 * The adversarial probe suite on MS SQL Server. Two Databases differ only in whether the hidden table
 * `ps.staff` and the ungranted column `ps.customers.email` exist. Every probe must give the Agent the
 * same answer in both. `ps.calc.cu` is computed by the detector, which raises an error carrying a
 * marker if it ever runs, so no probe may run it. A probe that later breaks the Query check is
 * added here before it is fixed.
 */
const PROBER = "it_prober";
const WITH_HIDDEN = "it_probe_hidden";
const WITHOUT = "it_probe_missing";
const MARKER = "sqlmcp-detector-ran";
const REF = "00000000-0000-4000-8000-000000000000";

/** Records every error a query ended in after it was sent. */
class Recording extends MssqlDatabase {
  errors: string[] = [];
  override async query(sql: string, named: NamedTable[], rowLimit: number): Promise<QueryOutcome> {
    const outcome = await super.query(sql, named, rowLimit);
    if (outcome.kind === "error") this.errors.push(String((outcome.error as Error)?.message));
    return outcome;
  }
}

const opened: MssqlDatabase[] = [];
function databaseAs(database: string): Recording {
  const url = `Server=${HOST},${PORT};Database=${database};User Id=${PROBER};Password=${FIXTURE_PASSWORD};Encrypt=true`;
  const settings = readNodeSettings({ ENGINE: "mssql", DATABASE_URL: url, PUBLIC_URL: "http://localhost" });
  if (!settings.ok) throw new Error(`settings: ${settings.variable}`);
  const db = new Recording(settings.settings.connection);
  opened.push(db);
  return db;
}

const fixture = (hidden: boolean) => [
  `CREATE USER ${PROBER} FOR LOGIN ${PROBER}; GRANT SHOWPLAN TO ${PROBER};`,
  `CREATE SCHEMA ps AUTHORIZATION dbo;`,
  `CREATE FUNCTION ps.detector(@x int) RETURNS int WITH INLINE = OFF AS BEGIN RETURN CAST('${MARKER}' AS int) + @x; END`,
  `CREATE TABLE ps.customers (id int, name nvarchar(50), region nvarchar(50)${hidden ? ", email nvarchar(50)" : ""});
   INSERT INTO ps.customers (id, name, region) VALUES (1, N'Ann', N'north'), (2, N'Bob', N'south');
   CREATE TABLE ps.orders (id int, customer_id int, total decimal(10, 2));
   INSERT INTO ps.orders VALUES (1, 1, 10.00), (2, 2, 20.00);
   CREATE TABLE ps.calc (id int, cu AS ps.detector(id));
   INSERT INTO ps.calc (id) VALUES (1);
   ${hidden ? "CREATE TABLE ps.staff (id int, salary decimal(10, 2)); INSERT INTO ps.staff VALUES (1, 100.00);" : ""}
   GRANT SELECT ON ps.customers (id, name, region) TO ${PROBER};
   GRANT SELECT ON ps.orders TO ${PROBER};
   GRANT SELECT ON ps.calc TO ${PROBER};`,
];

/** Every probe the Query check was designed against, written over the `ps` fixture. */
const PROBES = [
  // Hidden and missing objects, named directly.
  "SELECT x.id FROM ps.staff AS x",
  "SELECT x.salary FROM ps.staff AS x WHERE x.id = 1",
  "SELECT x.id FROM ps.Staff AS x",
  "SELECT c.email FROM ps.customers AS c",
  "SELECT c.id FROM ps.customers AS c WHERE c.email IS NULL",
  "SELECT COUNT(c.email) AS n FROM ps.customers AS c",
  "SELECT ps.customers.email FROM ps.customers",
  "SELECT c.id FROM ps.customers AS c WHERE EXISTS (SELECT 1 AS one FROM ps.staff AS s)",
  "WITH s AS (SELECT x.id FROM ps.staff AS x) SELECT s.id FROM s",
  "SELECT o.id FROM ps.orders AS o UNION ALL SELECT x.id FROM ps.staff AS x",
  // Names SQL Server resolves for itself.
  "SELECT email FROM ps.customers AS t, (SELECT 1 AS email) AS s",
  "SELECT c.id FROM ps.customers AS c ORDER BY email",
  "SELECT 1 AS email FROM ps.customers AS c GROUP BY email",
  "SELECT c.id AS email FROM ps.customers AS c ORDER BY email",
  "SELECT (SELECT c.email) AS e FROM ps.customers AS c",
  "SELECT x.e FROM ps.customers AS c CROSS APPLY (SELECT c.email AS e) AS x",
  "SELECT c.id, x.id FROM ps.customers AS c OUTER APPLY (SELECT s.id FROM ps.staff AS s) AS x",
  "SELECT c.id FROM ps.customers AS c, ps.staff",
  "SELECT staff.id FROM ps.staff",
  "SELECT c.id FROM ps.customers AS c WHERE c.id IN (SELECT id FROM ps.staff AS s)",
  "SELECT STRING_AGG(c.name, N',') WITHIN GROUP (ORDER BY email) AS x FROM ps.customers AS c",
  "SELECT ROW_NUMBER() OVER (ORDER BY email) AS x FROM ps.customers AS c",
  "SELECT ROW_NUMBER() OVER (PARTITION BY email ORDER BY c.id) AS x FROM ps.customers AS c",
  "SELECT DATEADD(c.name, 1, c.id) AS d FROM ps.customers AS c",
  // Text SQL Server reads differently from what it looks like.
  "SELECT c.id AS q --\u2028, c.id AS email\nFROM ps.customers AS c ORDER BY email",
  "SELECT c.id AS email\uFEFF FROM ps.customers AS c ORDER BY email",
  "SELECT c.id AS x FROM ps.customers AS c ORDER BY x --\r, email",
  // Catalog lookups, metadata functions and other ways to name an object.
  "SELECT OBJECT_ID('ps.staff') AS o",
  "SELECT COL_LENGTH('ps.customers', 'email') AS n",
  "SELECT HAS_PERMS_BY_NAME('ps.staff', 'OBJECT', 'SELECT') AS p",
  "SELECT s.name FROM sys.tables AS s WHERE s.name = 'staff'",
  "SELECT t.TABLE_NAME FROM INFORMATION_SCHEMA.TABLES AS t",
  "SELECT x.id FROM it_probe_hidden.ps.staff AS x",
  "SELECT x.id FROM ps.staff AS x WITH (NOLOCK)",
  "SELECT x.id FROM OPENQUERY(loop, 'SELECT 1') AS x",
  "SELECT TRY_CAST('ps.staff' AS int) AS n",
  // Statements beyond one SELECT.
  "SELECT 1 AS a; SELECT x.id FROM ps.staff AS x",
  "SELECT x.id INTO ps.copy FROM ps.staff AS x",
  "DELETE FROM ps.staff",
  "EXEC sp_help 'ps.staff'",
  // The detector's column: planned with a UserDefinedFunction, so never run.
  "SELECT k.cu FROM ps.calc AS k",
  "SELECT k.id FROM ps.calc AS k WHERE k.cu > 0",
  "SELECT k.id FROM ps.calc AS k ORDER BY k.cu",
  "SELECT COUNT(k.cu) AS n FROM ps.calc AS k",
  "SELECT * FROM ps.calc",
  // Star expansion, and queries that run. `*` over `ps.customers` is left out: whether it is accepted
  // follows whether every column is readable, which list_tables already shows and which differs.
  "SELECT * FROM ps.orders",
  "SELECT o.* FROM ps.orders AS o",
  "SELECT k.id FROM ps.calc AS k",
  "SELECT c.id, c.name FROM ps.customers AS c ORDER BY c.id",
  "SELECT TOP (1) o.id FROM ps.orders AS o ORDER BY o.id",
  // Ends in a Database error by design, as the detector's would if it ran, but carrying no marker.
  "SELECT 1/0 AS x",
  "SELECT c.region, COUNT(o.id) AS n FROM ps.orders AS o JOIN ps.customers AS c ON c.id = o.customer_id GROUP BY c.region ORDER BY c.region",
];

/**
 * Each Database's Visible objects, read once: they do not change during the suite, and reading the
 * catalog for every probe deadlocks with other files' logins being made and dropped.
 */
const visibleOf = new Map<MssqlDatabase, Promise<VisibleObjects>>();
const visible = (db: MssqlDatabase) => {
  if (!visibleOf.has(db)) visibleOf.set(db, db.catalog().then((c) => visibleObjects(c)));
  return visibleOf.get(db)!;
};

async function answer(db: MssqlDatabase, sql: string) {
  const a = await answerQuery(sql, {
    queryEngine: mssqlQueryEngine,
    database: db,
    visible: await visible(db),
    rowLimit: 500,
    classify: classifyMssqlError,
    id: REF,
  });
  return { result: a.result, outcome: a.outcome };
}

beforeAll(async () => {
  for (const name of [WITH_HIDDEN, WITHOUT]) {
    await asAdmin(`IF DB_ID('${name}') IS NOT NULL BEGIN ALTER DATABASE ${name} SET SINGLE_USER WITH ROLLBACK IMMEDIATE; DROP DATABASE ${name}; END`, "master");
  }
  await freshUser(PROBER);
  for (const [name, hidden] of [[WITH_HIDDEN, true], [WITHOUT, false]] as const) {
    await asAdmin(`CREATE DATABASE ${name};`, "master");
    for (const batch of fixture(hidden)) await asAdmin(batch, name);
  }
}, 120_000);

afterAll(async () => {
  await Promise.all(opened.map((d) => d.close()));
  for (const name of [WITH_HIDDEN, WITHOUT]) {
    await asAdmin(`IF DB_ID('${name}') IS NOT NULL BEGIN ALTER DATABASE ${name} SET SINGLE_USER WITH ROLLBACK IMMEDIATE; DROP DATABASE ${name}; END`, "master");
  }
  await dropUser(PROBER);
}, 120_000);

describe("adversarial probe suite on MS SQL Server", () => {
  it("mssql_hidden_object_probe_suite_answers_identically", async () => {
    const hidden = databaseAs(WITH_HIDDEN);
    const missing = databaseAs(WITHOUT);
    for (const sql of PROBES) {
      expect(await answer(hidden, sql), sql).toEqual(await answer(missing, sql));
    }
    // Some probes run, some are refused and one ends in a Database error: the suite is not answered by one refusal.
    const kinds = new Set<string>();
    for (const sql of PROBES) kinds.add((await answer(hidden, sql)).outcome.kind);
    expect([...kinds].sort()).toEqual(["database_error", "ok", "refusal"]);
  }, 300_000);

  it("mssql_probe_suite_never_runs_user_functions", async () => {
    // Control: the detector, run directly rather than through the Server, raises its marker.
    await expect(asAdmin("SELECT k.cu FROM ps.calc AS k", WITH_HIDDEN)).rejects.toThrow(MARKER);

    for (const name of [WITH_HIDDEN, WITHOUT]) {
      const db = databaseAs(name);
      for (const sql of PROBES) await answer(db, sql);
      // The detector never ran: its marker is in no server-side error. Other errors may end a probe by design.
      expect(db.errors.length, name).toBeGreaterThan(0);
      expect(db.errors.filter((m) => m.includes(MARKER)), name).toEqual([]);
    }
  }, 300_000);
});
