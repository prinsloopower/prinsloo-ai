import { existsSync, readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { READER } from "../mssql/connection.js";
import { dropPostgres, freshMssqlBench, freshPostgres, mssqlAdmin, postgresRows } from "./bench-databases.js";

// The settings sheet's SQL, run as the Database administrator runs it, on both Engines (S-009).

const DATABASE = "sheet_grants";
const SHEET = "docs/security-material/settings-sheet.md";

/** The SQL the sheet gives under an Engine's heading. */
function sheetSql(engine: string): string {
  const sheet = existsSync(SHEET) ? readFileSync(SHEET, "utf8").replace(/\r\n/g, "\n") : "";
  return sheet.split(`### ${engine}\n`)[1]?.match(/```sql\n([\s\S]*?)```/)?.[1] ?? "";
}

type Row = { schema_name: string; table_name: string; column_name: string };
const shown = (rows: Row[]) => rows.map((r) => `${r.schema_name}.${r.table_name}.${r.column_name}`).sort();
const EXPECTED = ["grants.by_public.id", "grants.by_role.id", "grants.direct.id"];
/** Each table also holds a column nobody granted, and one table has no grant at all. */
const TABLES = ["direct", "by_role", "by_public", "ungranted"].map((t) => `CREATE TABLE grants.${t} (id int, hidden int);`).join("\n");

beforeAll(async () => {
  await freshPostgres(DATABASE);
  await postgresRows("postgres", "DROP ROLE IF EXISTS sheet_role");
  await postgresRows(
    DATABASE,
    `CREATE SCHEMA grants; ${TABLES} CREATE ROLE sheet_role; GRANT sheet_role TO ${READER}; GRANT USAGE ON SCHEMA grants TO ${READER};
     GRANT SELECT (id) ON grants.direct TO ${READER}; GRANT SELECT (id) ON grants.by_role TO sheet_role; GRANT SELECT (id) ON grants.by_public TO PUBLIC;
     CREATE TABLE grants.parted (id int, hidden int) PARTITION BY LIST (id); CREATE TABLE grants.parted_1 PARTITION OF grants.parted FOR VALUES IN (1);
     GRANT SELECT (id) ON grants.parted, grants.parted_1 TO ${READER};
     CREATE TABLE grants.owned (id int); ALTER TABLE grants.owned OWNER TO ${READER};`,
  );
  await freshMssqlBench();
  await mssqlAdmin("EXEC('CREATE SCHEMA grants');");
  await mssqlAdmin(TABLES);
  await mssqlAdmin(
    `CREATE ROLE sheet_role; ALTER ROLE sheet_role ADD MEMBER ${READER};
     GRANT SELECT ON grants.direct (id) TO ${READER}; GRANT SELECT ON grants.by_role (id) TO sheet_role; GRANT SELECT ON grants.by_public (id) TO public;
     CREATE TABLE grants.shipped (id int); GRANT SELECT ON grants.shipped TO ${READER}; EXEC sp_MS_marksystemobject 'grants.shipped';`,
  );
});
afterAll(async () => {
  await dropPostgres(DATABASE);
  await postgresRows("postgres", "DROP ROLE IF EXISTS sheet_role");
});

describe("the settings sheet's SQL", () => {
  it("security_sheet_grants_sql_counts_roles_and_public", async () => {
    for (const engine of ["PostgreSQL", "MS SQL Server"]) expect(sheetSql(engine), engine).toContain(READER);
    // The Server leaves out a partition and a table the account owns, so the sheet does too.
    expect(shown(await postgresRows<Row>(DATABASE, sheetSql("PostgreSQL")))).toEqual([...EXPECTED, "grants.parted.id"]);
    // Nor does the Server show a table marked as Microsoft's own.
    expect(await mssqlAdmin("SELECT name FROM sys.tables WHERE is_ms_shipped = 1 AND name = 'shipped'")).toHaveLength(1);
    expect(shown(await mssqlAdmin<Row>(sheetSql("MS SQL Server")))).toEqual(EXPECTED);
  });
});
