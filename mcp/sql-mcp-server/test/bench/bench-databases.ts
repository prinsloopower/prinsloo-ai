import { readFileSync } from "node:fs";
import pg from "pg";
import { MssqlDatabase } from "../../src/engine/mssql.js";
import { readNodeSettings } from "../../src/node-deps.js";
import { adminPool, databaseUrl, DATABASE, READER, READER_PASSWORD } from "../mssql/connection.js";
import { ADMIN } from "../query/pg-fixture.js";

/** The measuring tests' own database on Docker SQL Server, so no other test's `sqlmcp_test` is touched. */
export const BENCH = "sqlmcp_bench";

export const SAMPLE_MSSQL = readFileSync("bench/sample-db.mssql.sql", "utf8");
export const SAMPLE_POSTGRES = readFileSync("bench/sample-db.sql", "utf8");

/** Runs one T-SQL batch as `sa` in `sqlmcp_bench`, and gives its last result set's rows. */
export async function mssqlAdmin<T = Record<string, unknown>>(sql: string): Promise<T[]> {
  const pool = await adminPool(BENCH);
  try {
    const sets = (await pool.request().batch(sql)).recordsets as unknown as T[][];
    // Spread into plain objects: the driver's rows and arrays carry extra members.
    return (sets[sets.length - 1] ?? []).map((row) => ({ ...row }));
  } finally {
    await pool.close();
  }
}

/** Makes `sqlmcp_bench` on SQL Server, with the seed's reader login as a user in it, and nothing else. */
export async function freshMssqlBench(): Promise<void> {
  const master = await adminPool("master");
  try {
    await master.request().batch(`IF DB_ID('${BENCH}') IS NOT NULL ALTER DATABASE ${BENCH} SET SINGLE_USER WITH ROLLBACK IMMEDIATE;`);
    await master.request().batch(`DROP DATABASE IF EXISTS ${BENCH};`);
    await master.request().batch(`CREATE DATABASE ${BENCH};`);
  } finally {
    await master.close();
  }
  await mssqlAdmin(`CREATE USER ${READER} FOR LOGIN ${READER};`);
}

/** The DATABASE_URL of a Deployment that reads `sqlmcp_bench`. */
export const mssqlReaderUrl = () => databaseUrl(READER, READER_PASSWORD).replace(`Database=${DATABASE};`, `Database=${BENCH};`);

/** `sqlmcp_bench` as the Deployment's Database account reads it. */
export function mssqlReader(): MssqlDatabase {
  const settings = readNodeSettings({ ENGINE: "mssql", DATABASE_URL: mssqlReaderUrl(), PUBLIC_URL: "http://localhost" });
  if (!settings.ok) throw new Error(`settings: ${settings.variable}`);
  return new MssqlDatabase(settings.settings.connection);
}

/** A URL for a database on Docker PostgreSQL, as the superuser or as a role of the fixtures. */
export function postgresUrl(database: string, role?: string): string {
  const u = new URL(ADMIN);
  u.pathname = `/${database}`;
  if (role) {
    u.username = role;
    u.password = `${role}_pw`;
  }
  return u.toString();
}

/** Runs SQL in a database of the caller's, as the superuser or a role, and gives the last statement's rows. */
export async function postgresRows<T = Record<string, unknown>>(database: string, sql: string, role?: string): Promise<T[]> {
  const client = new pg.Client({ connectionString: postgresUrl(database, role) });
  await client.connect();
  try {
    const r = await client.query(sql);
    const last = Array.isArray(r) ? r[r.length - 1] : r;
    return (last?.rows ?? []) as T[];
  } finally {
    await client.end();
  }
}

/** Makes an empty database of that name on Docker PostgreSQL, and the reader role if it is missing. */
export async function freshPostgres(database: string): Promise<void> {
  await dropPostgres(database);
  await postgresRows("postgres", `CREATE DATABASE ${database}`);
  await postgresRows(
    database,
    `DO $$ BEGIN CREATE ROLE ${READER} LOGIN PASSWORD '${READER}_pw'; EXCEPTION WHEN duplicate_object OR unique_violation THEN NULL; END $$;`,
  );
}

export const dropPostgres = (database: string) => postgresRows("postgres", `DROP DATABASE IF EXISTS ${database} WITH (FORCE)`);
