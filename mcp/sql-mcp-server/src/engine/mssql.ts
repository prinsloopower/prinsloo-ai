import mssql from "mssql";
import { tierAllows, type PermissionTier } from "../config.js";
import { changeStatements, type AccountFlags, type Catalog, type Change, type ChangeOutcome, type ChangeStatement, type Database, type NamedTable, type QueryOutcome, type ReasonClass } from "./database.js";

/** An identifier as MS SQL Server quotes it. */
const quoteMssql = (name: string) => `[${name.replace(/]/g, "]]")}]`;

/** The Database connect limit: the pool gives up after this, whatever `Connect Timeout` says. */
export const CONNECT_MS = 5_000;

/** The Database error classes by the server's error number, which decides before the driver's code. */
const BY_NUMBER = new Map<number, ReasonClass>([
  ...[18456, 4060, 40613, 40615, 40532, 40197, 40501, 40549, 10928, 10929].map((n) => [n, "connection"] as const),
  [1222, "timeout"],
  ...[229, 230, 262].map((n) => [n, "permission"] as const),
  ...[547, 2601, 2627, 515].map((n) => [n, "constraint"] as const),
]);
const CONNECTION_CODES = new Set(["ESOCKET", "ECONNCLOSED", "ELOGIN", "ETIMEOUT"]);

type DriverError = { number?: unknown; code?: unknown; originalError?: { number?: unknown; code?: unknown; info?: { number?: unknown } } };

/** The server's error number, from wherever `mssql` and `tedious` put it. */
function numberOf(error: unknown): number | undefined {
  if (!error || typeof error !== "object") return undefined;
  const e = error as DriverError;
  return [e.number, e.originalError?.number, e.originalError?.info?.number].find((n): n is number => typeof n === "number");
}

/**
 * Maps a `tedious` error, as `mssql` wraps it, to the Database error classes. The server's number is on
 * the error, or on tedious's own error or its `info`. At connect time tedious keeps only the code.
 */
export function classifyMssqlError(error: unknown): ReasonClass {
  if (!error || typeof error !== "object") return "other";
  const number = numberOf(error);
  if (number !== undefined) return BY_NUMBER.get(number) ?? "other";
  const e = error as DriverError;
  const code = e.code ?? e.originalError?.code;
  return typeof code === "string" && CONNECTION_CODES.has(code) ? "connection" : "other";
}

/** A plan-step failure: one the connection caused, or a missing SHOWPLAN, is a Database error; anything else SQL Server raised is a Refusal. */
export function mssqlPlanFailure(error: unknown): QueryOutcome {
  const reason = classifyMssqlError(error);
  if (reason === "connection" || reason === "permission" && numberOf(error) === 262) return { kind: "error", error, sent: false, ms: 0 };
  return { kind: "plan_refused", unaccounted: false };
}

/**
 * The `system_type_id`s of the types the Values section lists; a column of any other type, an alias
 * type over one, a CLR type, `sql_variant`, `json` or `vector`, cannot be read.
 */
export const READABLE_TYPE_IDS = new Set<number>([
  104, 48, 52, 56, 127, 59, 62, 106, 108, 60, 122, // bit, the integers, real, float, decimal, numeric, money, smallmoney
  40, 61, 42, 58, 41, 43, // date, datetime, datetime2, smalldatetime, time, datetimeoffset
  175, 167, 239, 231, 35, 99, 241, 36, // char, varchar, nchar, nvarchar, text, ntext, xml, uniqueidentifier
  173, 165, 34, 189, // binary, varbinary, image, rowversion
]);

/** The value limits, which the query tool's description states on MS SQL Server. */
export const MSSQL_VALUE_LIMITS = "Decimal values past 15 significant digits are approximate, times are given to the millisecond, and datetimeoffset values are given in UTC.";

/** The plan's elements, as a SHOWPLAN XML document holds them: names and decoded attributes. */
function planElements(xml: string): { name: string; attrs: Map<string, string> }[] {
  const out: { name: string; attrs: Map<string, string> }[] = [];
  const tag = /<([A-Za-z_][\w.:-]*)((?:\s+[\w.:-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*\/?>/g;
  const attr = /([\w.:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  for (const m of xml.matchAll(tag)) {
    const attrs = new Map<string, string>();
    for (const a of m[2]!.matchAll(attr)) attrs.set(a[1]!, decodeXml(a[2] ?? a[3] ?? ""));
    out.push({ name: m[1]!, attrs });
  }
  return out;
}

function decodeXml(text: string): string {
  return text.replace(/&(#x[0-9a-fA-F]+|#\d+|lt|gt|amp|quot|apos);/g, (_, e: string) => {
    if (e[0] === "#") return String.fromCodePoint(e[1] === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10));
    return { lt: "<", gt: ">", amp: "&", quot: '"', apos: "'" }[e]!;
  });
}

/** A name as the plan writes it, `[a]]b]`, back to the catalog's `a]b`. */
const unbracket = (name: string) => (name.startsWith("[") && name.endsWith("]") ? name.slice(1, -1).replace(/\]\]/g, "]") : name);

/**
 * The plan check: exactly one statement, a SELECT; no user-defined or CLR function; and every relation
 * the plan reads is in this database and named by the query, compared exactly with the catalog's spelling.
 */
export function checkMssqlPlan(xml: string, database: string, named: NamedTable[]): QueryOutcome | undefined {
  const elements = planElements(xml);
  const statements = elements.filter((e) => /^Stmt/.test(e.name));
  if (statements.length !== 1 || statements[0]!.name !== "StmtSimple" || !["SELECT", "SELECT WITHOUT QUERY"].includes(statements[0]!.attrs.get("StatementType") ?? "")) {
    return { kind: "plan_refused", unaccounted: false };
  }
  const accounted = new Set(named.map((n) => `${n.schema}\u0000${n.table}`));
  for (const e of elements.filter((e) => e.name === "Object" || e.name === "ColumnReference")) {
    const db = e.attrs.get("Database");
    const schema = e.attrs.get("Schema");
    const table = e.attrs.get("Table");
    if (db === undefined || schema === undefined || table === undefined) continue;
    if (unbracket(db) !== database || !accounted.has(`${unbracket(schema)}\u0000${unbracket(table)}`)) return { kind: "plan_refused", unaccounted: true };
  }
  if (elements.some((e) => e.name === "UserDefinedFunction" || e.name === "CLRFunction")) return { kind: "plan_refused", unaccounted: false };
  return undefined;
}

/** A result column's metadata, as `mssql` gives it in `arrayRowMode`. */
interface ColumnMeta {
  name: string;
  length?: number;
  scale?: number;
  precision?: number;
  type?: { declaration?: string };
}

/** The column's type, named as list_tables names a column of it. */
function typeName(c: ColumnMeta): string {
  const name = c.type?.declaration ?? "unknown";
  const max = c.length === 65535 || c.length === undefined || c.length < 0;
  if (name === "nvarchar" || name === "nchar") return `${name}(${max ? "max" : c.length! / 2})`;
  if (["varchar", "char", "varbinary", "binary"].includes(name)) return `${name}(${max ? "max" : c.length})`;
  if (name === "decimal" || name === "numeric") return `${name}(${c.precision},${c.scale})`;
  if (["datetime2", "time", "datetimeoffset"].includes(name)) return `${name}(${c.scale})`;
  return name;
}

const pad = (n: number, width = 2) => String(n).padStart(width, "0");
const fraction = (d: Date, digits: number) => (digits > 0 ? `.${pad(d.getUTCMilliseconds(), 3).slice(0, digits)}` : "");
const datePart = (d: Date) => `${pad(d.getUTCFullYear(), 4)}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
const timePart = (d: Date, digits: number) => `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}${fraction(d, digits)}`;

/** A decimal in plain digits at the column's scale, never in exponent form. */
function plainDecimal(v: number, scale: number): string {
  if (Math.abs(v) < 1e21) return v.toFixed(scale);
  return `${BigInt(Math.trunc(v)).toString()}${scale > 0 ? `.${"0".repeat(scale)}` : ""}`;
}

/** One value in its JSON form, from the driver's value and the column's metadata. */
function formatValue(value: unknown, c: ColumnMeta): unknown {
  if (value === null || value === undefined) return null;
  const name = c.type?.declaration;
  const scale = c.scale ?? 0;
  switch (name) {
    case "decimal":
    case "numeric":
      return typeof value === "number" ? plainDecimal(value, scale) : String(value);
    case "money":
    case "smallmoney":
      return typeof value === "number" ? plainDecimal(value, 4) : String(value);
    case "bigint":
      return String(value);
  }
  if (value instanceof Date) {
    switch (name) {
      case "date":
        return datePart(value);
      case "time":
        return timePart(value, Math.min(scale, 3));
      case "datetime":
        return `${datePart(value)} ${timePart(value, 3)}`;
      case "smalldatetime":
        return `${datePart(value)} ${timePart(value, 0)}`;
      case "datetimeoffset":
        return `${datePart(value)} ${timePart(value, 3)} +00:00`;
      default:
        return `${datePart(value)} ${timePart(value, Math.min(scale, 3))}`;
    }
  }
  if (value instanceof Uint8Array) return `0x${Buffer.from(value).toString("hex").toUpperCase()}`;
  return value;
}

interface CatalogQueryRow {
  schema_name: string;
  table_name: string;
  column_name: string;
  column_type: string;
  granted: number | null;
  readable: number;
  is_key: number;
}

/**
 * Every column of every user table the account can see, and whether it may SELECT it, counting
 * table-, schema- and column-level grants and denies through roles. A built-in type is shown by name,
 * with its length in characters, `max`, or its precision and scale. Any other type is `user-defined`,
 * because its name can carry a hidden object's name.
 */
const CATALOG_SQL = `
SELECT s.name AS schema_name, t.name AS table_name, c.name AS column_name,
  CASE
    WHEN ty.user_type_id IS NULL OR ty.is_user_defined = 1 THEN 'user-defined'
    WHEN ty.name IN ('nvarchar', 'nchar')
      THEN ty.name + '(' + CASE WHEN c.max_length = -1 THEN 'max' ELSE CAST(c.max_length / 2 AS varchar(10)) END + ')'
    WHEN ty.name IN ('varchar', 'char', 'varbinary', 'binary')
      THEN ty.name + '(' + CASE WHEN c.max_length = -1 THEN 'max' ELSE CAST(c.max_length AS varchar(10)) END + ')'
    WHEN ty.name IN ('decimal', 'numeric') THEN ty.name + '(' + CAST(c.precision AS varchar(3)) + ',' + CAST(c.scale AS varchar(3)) + ')'
    WHEN ty.name IN ('datetime2', 'time', 'datetimeoffset') THEN ty.name + '(' + CAST(c.scale AS varchar(3)) + ')'
    ELSE ty.name
  END AS column_type,
  HAS_PERMS_BY_NAME(QUOTENAME(s.name) + N'.' + QUOTENAME(t.name), N'OBJECT', N'SELECT', c.name, N'COLUMN') AS granted,
  CASE WHEN c.system_type_id IN (${[...READABLE_TYPE_IDS].join(", ")}) THEN 1 ELSE 0 END AS readable,
  CASE WHEN EXISTS (SELECT 1 FROM sys.indexes i JOIN sys.index_columns ic ON ic.object_id = i.object_id AND ic.index_id = i.index_id
    WHERE i.object_id = t.object_id AND i.is_primary_key = 1 AND ic.column_id = c.column_id) THEN 1 ELSE 0 END AS is_key
FROM sys.tables t
JOIN sys.schemas s ON s.schema_id = t.schema_id
JOIN sys.columns c ON c.object_id = t.object_id
-- Built-in types are visible to every account; a user-defined one the account cannot see is not.
LEFT JOIN sys.types ty ON ty.user_type_id = c.user_type_id
WHERE t.is_ms_shipped = 0
ORDER BY s.name, t.name, c.column_id;`;

/** The catalogs of owned securables the check reads in the database, and where the server level can be read. */
export const OWNED_IN_DATABASE = [
  "schemas", "objects", "types", "xml_schema_collections", "assemblies", "certificates", "asymmetric_keys", "symmetric_keys",
  "fulltext_catalogs", "fulltext_stoplists", "registered_search_property_lists", "service_contracts", "service_message_types",
  "services", "routes", "remote_service_bindings", "event_notifications", "database_scoped_credentials", "external_languages",
  "external_libraries", "external_models", "external_streams", "external_streaming_jobs", "database_principals",
];
export const OWNED_ON_SERVER = ["server_principals", "endpoints", "server_audits", "server_event_notifications"];

/** The two catalogs only one supported edition has, skipped where the instance lacks them. Any other missing one fails. */
const EDITION_SPECIFIC = new Set(["external_models", "external_languages"]);

/** A principal's owner is `owning_principal_id`; every other catalog's is `principal_id`. */
function ownedBy(view: string, principals: string): string {
  const column = view.endsWith("_principals") ? "owning_principal_id" : "principal_id";
  const test = `IF EXISTS (SELECT 1 FROM sys.${view} WHERE ${column} IN (SELECT principal_id FROM ${principals})) SET @unlisted = 1;`;
  return EDITION_SPECIFIC.has(view) ? `IF OBJECT_ID(N'sys.${view}') IS NOT NULL ${test}` : test;
}

/**
 * The MS SQL Server Database account check: `unlisted` is 1 when the account holds anything outside
 * its tier's closed list. The account's principals are its session tokens, so roles at any depth
 * and groups count. On Azure SQL Database (`azure`), which cannot read the server level, the account
 * must instead be a contained SQL-authenticated user. DENY rows only narrow, so they never refuse.
 */
export function accountCheckSql(azure: boolean, tier: PermissionTier = "read-only"): string {
  // Each higher tier's list adds its changes, on the same securables as SELECT.
  const onObjects = ["SELECT", ...(tierAllows(tier, "write") ? ["INSERT", "UPDATE"] : []), ...(tierAllows(tier, "delete") ? ["DELETE"] : [])]
    .map((p) => `N'${p}'`)
    .join(", ");
  const database = [
    "DECLARE @unlisted bit = 0;",
    "DECLARE @db TABLE (principal_id int);",
    "INSERT INTO @db SELECT principal_id FROM sys.user_token;",
    // It is not dbo, and holds no fixed database role but public.
    "IF EXISTS (SELECT 1 FROM @db WHERE principal_id = 1) SET @unlisted = 1;",
    "IF EXISTS (SELECT 1 FROM @db p JOIN sys.database_principals r ON r.principal_id = p.principal_id WHERE r.is_fixed_role = 1) SET @unlisted = 1;",
    ...OWNED_IN_DATABASE.map((v) => ownedBy(v, "@db")),
    `IF EXISTS (SELECT 1 FROM sys.database_permissions g
  WHERE g.grantee_principal_id IN (SELECT principal_id FROM @db) AND g.state IN ('G', 'W')
    AND NOT ((g.class = 0 AND g.permission_name IN (N'CONNECT', N'SHOWPLAN', N'VIEW ANY COLUMN ENCRYPTION KEY DEFINITION', N'VIEW ANY COLUMN MASTER KEY DEFINITION'))
      OR (g.class IN (1, 3) AND g.permission_name IN (${onObjects}))
      OR (g.grantee_principal_id = 0 AND g.class = 1 AND g.major_id < 0)))
  SET @unlisted = 1;`,
  ];
  const contained =
    "IF NOT EXISTS (SELECT 1 FROM sys.database_principals WHERE principal_id = DATABASE_PRINCIPAL_ID() AND type = 'S' AND authentication_type = 2) SET @unlisted = 1;";
  const server = [
    "DECLARE @server TABLE (principal_id int);",
    "INSERT INTO @server SELECT principal_id FROM sys.login_token;",
    // No server role but public (principal 2), fixed or user-defined.
    "IF EXISTS (SELECT 1 FROM sys.login_token WHERE type = 'SERVER ROLE' AND principal_id <> 2) SET @unlisted = 1;",
    "IF EXISTS (SELECT 1 FROM @server p JOIN sys.server_principals r ON r.principal_id = p.principal_id WHERE r.type = 'R' AND r.principal_id <> 2) SET @unlisted = 1;",
    ...OWNED_ON_SERVER.map((v) => ownedBy(v, "@server")),
    `IF EXISTS (SELECT 1 FROM sys.server_permissions g
  WHERE g.grantee_principal_id IN (SELECT principal_id FROM @server) AND g.state IN ('G', 'W')
    AND NOT ((g.class = 100 AND g.permission_name IN (N'CONNECT SQL', N'VIEW ANY DATABASE'))
      OR (g.class = 105 AND g.permission_name = N'CONNECT')))
  SET @unlisted = 1;`,
  ];
  return [...database, ...(azure ? [contained] : server), "SELECT @unlisted AS unlisted;"].join("\n");
}

const flagsOf = (unlisted: boolean): AccountFlags => ({ superuser: false, bypassRls: false, readAllData: false, writeAllData: false, createRole: false, unlisted });

/** An account denied the catalogs the check reads, such as one in db_denydatareader, is refused as unlisted: the check fails closed. */
const deniedTheCheck = (e: unknown): boolean => classifyMssqlError(e) === "permission";

/** MS SQL Server through `mssql`: one pool per process, made from DATABASE_URL on first use. */
export class MssqlDatabase implements Database {
  private pool: Promise<mssql.ConnectionPool> | undefined;
  private check: Promise<string> | undefined;
  private dbName: Promise<string> | undefined;

  constructor(
    private readonly connection: mssql.config,
    private readonly makePool: (config: mssql.config) => mssql.ConnectionPool = MssqlDatabase.defaultPool,
    /** The Deployment's tier, whose closed list the account check holds the account to. */
    private readonly tier: PermissionTier = "read-only",
  ) {}

  static defaultPool(config: mssql.config): mssql.ConnectionPool {
    return new mssql.ConnectionPool(config);
  }

  /**
   * The pool, connected. A pool whose first connect fails is discarded, so a Database that comes up
   * later is reached on the next call without a restart.
   */
  private connect(): Promise<mssql.ConnectionPool> {
    this.pool ??= this.makePool({
      ...this.connection,
      connectionTimeout: CONNECT_MS,
      // Statements get no Server-side time limit.
      requestTimeout: 0,
      // Always encrypted, with the certificate checked against Node's trusted CAs; no setting turns the check off.
      options: { ...this.connection.options, encrypt: true, trustServerCertificate: false },
    })
      .connect()
      .catch((e: unknown) => {
        this.pool = undefined;
        throw e;
      });
    return this.pool;
  }

  async ping(): Promise<void> {
    await (await this.connect()).request().query("SELECT 1");
  }

  /** The account check for this server's edition, read once: Azure SQL Database is EngineEdition 5. */
  private checkSql(pool: mssql.ConnectionPool): Promise<string> {
    this.check ??= pool
      .request()
      .query<{ edition: number | null }>("SELECT CAST(SERVERPROPERTY('EngineEdition') AS int) AS edition")
      .then((r) => accountCheckSql(r.recordset[0]?.edition === 5, this.tier))
      .catch((e: unknown) => {
        this.check = undefined;
        throw e;
      });
    return this.check;
  }

  async accountFlags(): Promise<AccountFlags> {
    const pool = await this.connect();
    const sql = await this.checkSql(pool);
    try {
      const result = await pool.request().query<{ unlisted: boolean }>(sql);
      return flagsOf(result.recordset[0]?.unlisted !== false);
    } catch (e) {
      if (deniedTheCheck(e)) return flagsOf(true);
      throw e;
    }
  }

  /** The account check and every visible column with its `granted` flag, in one catalog Server statement; the resolver filters the rows to the Allow-list. */
  async catalog(): Promise<Catalog> {
    const pool = await this.connect();
    const sql = `${await this.checkSql(pool)}\n${CATALOG_SQL}`;
    let result: mssql.IResult<unknown>;
    try {
      result = await pool.request().query(sql);
    } catch (e) {
      if (deniedTheCheck(e)) return { flags: flagsOf(true), rows: [] };
      throw e;
    }
    const [check, rows] = result.recordsets as unknown as [{ unlisted: boolean }[], CatalogQueryRow[]];
    return {
      flags: flagsOf(check[0]?.unlisted !== false),
      rows: rows.map((r) => ({ schema: r.schema_name, table: r.table_name, column: r.column_name, type: r.column_type, granted: r.granted === 1, readable: r.readable === 1, key: r.is_key === 1 })),
    };
  }

  /** The database's name as SQL Server spells it, which the plan's relations are compared with; read once per pool. */
  private databaseName(pool: mssql.ConnectionPool): Promise<string> {
    this.dbName ??= pool
      .request()
      .query<{ d: string }>("SELECT DB_NAME() AS d")
      .then((r) => r.recordset[0]!.d)
      .catch((e: unknown) => {
        this.dbName = undefined;
        throw e;
      });
    return this.dbName;
  }

  /**
   * One Agent-written SELECT on one connection of the pool: planned with SHOWPLAN and checked, then run in
   * a transaction that is always rolled back, capped at the Row limit plus one. The session is restored
   * before the connection goes back to the pool; one that cannot be restored is closed.
   */
  async query(sql: string, named: NamedTable[], rowLimit: number): Promise<QueryOutcome> {
    let pool: mssql.ConnectionPool;
    let database: string;
    let connection: PooledConnection;
    try {
      pool = await this.connect();
      database = await this.databaseName(pool);
      connection = (await internals(pool).acquire(this)) as PooledConnection;
    } catch (error) {
      return { kind: "error", error, sent: false, ms: 0 };
    }
    try {
      return await this.planAndRun(pinned(pool, connection), sql, database, named, rowLimit);
    } finally {
      try {
        await this.restoreSession(connection);
      } catch {
        // A session that cannot be restored is not reused: closing it is the whole recovery.
        await closed(connection);
      }
      internals(pool).release(connection);
    }
  }

  private async planAndRun(on: () => mssql.Request, sql: string, database: string, named: NamedTable[], rowLimit: number): Promise<QueryOutcome> {
    try {
      await on().batch("BEGIN TRANSACTION");
    } catch (error) {
      return { kind: "error", error, sent: false, ms: 0 };
    }
    let plan: string;
    try {
      await on().batch("SET SHOWPLAN_XML ON");
      const planned = await on().batch(sql);
      plan = (planned.recordsets as unknown as Record<string, unknown>[][]).flatMap((rs) => rs.map((row) => String(Object.values(row)[0] ?? ""))).join("\n");
      await on().batch("SET SHOWPLAN_XML OFF");
    } catch (error) {
      return mssqlPlanFailure(error);
    }
    const refused = checkMssqlPlan(plan, database, named);
    if (refused) return refused;
    try {
      await on().batch(`SET ROWCOUNT ${rowLimit + 1};`);
    } catch (error) {
      return { kind: "error", error, sent: false, ms: 0 };
    }
    const request = on();
    request.arrayRowMode = true;
    const started = performance.now();
    let result: mssql.IResult<unknown>;
    try {
      result = await request.batch(sql);
    } catch (error) {
      return { kind: "error", error, sent: true, ms: Math.round(performance.now() - started) };
    }
    const ms = Math.round(performance.now() - started);
    const recordset = result.recordset as unknown as (unknown[][] & { columns?: ColumnMeta[] }) | undefined;
    const meta = recordset?.columns ?? [];
    const all = (recordset ?? []).map((row) => row.map((v, i) => formatValue(v, meta[i]!)));
    const cutShort = all.length > rowLimit;
    return {
      kind: "ok",
      run: { columns: meta.map((c) => ({ name: c.name, type: typeName(c) })), rows: cutShort ? all.slice(0, rowLimit) : all, cutShort, ms },
    };
  }

  /**
   * A write tool's Statements on one connection of the pool, in one transaction: committed whole, or
   * rolled back whole when the session is restored. Each Statement's own row count is read with it, so
   * rows a trigger changes are not counted.
   */
  async change(change: Change): Promise<ChangeOutcome> {
    let pool: mssql.ConnectionPool;
    let connection: PooledConnection;
    try {
      pool = await this.connect();
      connection = (await internals(pool).acquire(this)) as PooledConnection;
    } catch (error) {
      return { kind: "error", error, statements: [] };
    }
    const on = pinned(pool, connection);
    const statements: ChangeStatement[] = [];
    try {
      await on().batch("BEGIN TRANSACTION");
      const counts: number[] = [];
      for (const s of changeStatements(change, quoteMssql, (n) => `@p${n}`)) {
        const request = on();
        s.values.forEach((v, i) => request.input(`p${i + 1}`, v));
        const started = performance.now();
        try {
          const r = await request.query<{ n: number }>(`${s.sql}; SELECT @@ROWCOUNT AS n;`);
          const n = r.recordset[0]?.n ?? 0;
          counts.push(n);
          statements.push({ sql: s.sql, rows: n, ms: Math.round(performance.now() - started) });
        } catch (error) {
          statements.push({ sql: s.sql, rows: 0, ms: Math.round(performance.now() - started) });
          throw error;
        }
      }
      await on().batch("COMMIT TRANSACTION");
      return { kind: "ok", counts, statements };
    } catch (error) {
      return { kind: "error", error, statements: statements.map((s) => ({ ...s, rows: 0 })) };
    } finally {
      try {
        await this.restoreSession(connection);
      } catch {
        await closed(connection);
      }
      internals(pool).release(connection);
    }
  }

  /** Turns SHOWPLAN off, rolls back and lifts the row cap, each in its own batch, since SHOWPLAN on would only plan the rest. */
  protected async restoreSession(connection: unknown): Promise<void> {
    const pool = await this.connect();
    const on = pinned(pool, connection as PooledConnection);
    await on().batch("SET SHOWPLAN_XML OFF");
    await on().batch("IF @@TRANCOUNT > 0 ROLLBACK; SET ROWCOUNT 0;");
  }

  async close(): Promise<void> {
    const pool = this.pool;
    this.pool = undefined;
    this.check = undefined;
    this.dbName = undefined;
    await (await pool?.catch(() => undefined))?.close();
  }
}

/** A tedious connection as the pool lends it. */
interface PooledConnection {
  close(): void;
  closed?: boolean;
  once(event: "end", listener: () => void): void;
}

/** Closes a connection and waits until it is, so the pool discards it rather than lending it again. */
function closed(connection: PooledConnection): Promise<void> {
  if (connection.closed) return Promise.resolve();
  return new Promise((resolve) => {
    connection.once("end", resolve);
    connection.close();
  });
}

/** The parts of `mssql`'s pool its typings leave out, which pinning a connection uses. */
interface PoolInternals {
  config: mssql.config;
  acquire(requester: unknown): Promise<unknown>;
  release(connection: unknown): void;
}
const internals = (pool: mssql.ConnectionPool) => pool as unknown as PoolInternals;

/** Requests that run on one borrowed connection, which stays borrowed until the query is done. */
function pinned(pool: mssql.ConnectionPool, connection: PooledConnection): () => mssql.Request {
  const parent = {
    config: internals(pool).config,
    connected: true,
    acquire(_requester: unknown, callback: (error: null, connection: PooledConnection, config: unknown) => void) {
      process.nextTick(callback, null, connection, internals(pool).config);
      return parent;
    },
    release() {
      return parent;
    },
  };
  return () => new mssql.Request(parent as unknown as mssql.ConnectionPool);
}
