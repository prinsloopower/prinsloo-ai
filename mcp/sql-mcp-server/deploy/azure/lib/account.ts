import { type SqlSession, SetupStopped } from "./deps.js";
import { MARK } from "./names.js";
import { type Chosen, shownName, shownTable } from "./values.js";

/** A name in SQL, whatever characters it holds. */
export const quoteName = (name: string) => `[${name.replace(/]/g, "]]")}]`;
export const quoteText = (text: string) => `N'${text.replace(/'/g, "''")}'`;
const onTable = (t: { schema: string; table: string }) => `${quoteName(t.schema)}.${quoteName(t.table)}`;

export type CatalogTable = { schema: string; table: string; columns: { name: string; type: string }[] };

/** Every user table with its columns, from the catalog alone: no row of any table is read. */
export const CATALOG_SQL = `SELECT s.name AS schema_name, t.name AS table_name, c.name AS column_name,
  CASE
    WHEN ty.name IN ('nvarchar', 'nchar') THEN ty.name + '(' + CASE WHEN c.max_length = -1 THEN 'max' ELSE CAST(c.max_length / 2 AS varchar(10)) END + ')'
    WHEN ty.name IN ('varchar', 'char', 'varbinary', 'binary') THEN ty.name + '(' + CASE WHEN c.max_length = -1 THEN 'max' ELSE CAST(c.max_length AS varchar(10)) END + ')'
    WHEN ty.name IN ('decimal', 'numeric') THEN ty.name + '(' + CAST(c.precision AS varchar(3)) + ',' + CAST(c.scale AS varchar(3)) + ')'
    ELSE ty.name
  END AS column_type
FROM sys.tables t
JOIN sys.schemas s ON s.schema_id = t.schema_id
JOIN sys.columns c ON c.object_id = t.object_id
JOIN sys.types ty ON ty.user_type_id = c.user_type_id
WHERE t.is_ms_shipped = 0
ORDER BY s.name, t.name, c.column_id;`;

/** What every database user can read through the `public` role, beyond SQL Server's own objects. */
export const PUBLIC_SQL = `SELECT p.class, COALESCE(s.name, os.name) AS schema_name, o.name AS object_name
FROM sys.database_permissions p
LEFT JOIN sys.schemas s ON p.class = 3 AND s.schema_id = p.major_id
LEFT JOIN sys.all_objects o ON p.class = 1 AND o.object_id = p.major_id
LEFT JOIN sys.schemas os ON os.schema_id = o.schema_id
WHERE p.grantee_principal_id = DATABASE_PRINCIPAL_ID(N'public') AND p.state IN ('G', 'W') AND p.permission_name IN (N'SELECT', N'CONTROL')
  AND (p.class IN (0, 3) OR (p.class = 1 AND o.is_ms_shipped = 0))
ORDER BY schema_name, object_name;`;

/** The account, if it exists, with the mark setup gave it. */
export const userSql = (account: string) => `SELECT u.type, u.authentication_type, CAST(x.value AS nvarchar(400)) AS mark
FROM sys.database_principals u
LEFT JOIN sys.extended_properties x ON x.class = 4 AND x.major_id = u.principal_id AND x.name = ${quoteText(MARK)}
WHERE u.name = ${quoteText(account)};`;

/** What the account holds itself, one row for each grant or denial. */
export const heldSql = (account: string) => `SELECT p.class, RTRIM(p.state) AS state, p.permission_name, COALESCE(s.name, os.name) AS schema_name, o.name AS object_name, c.name AS column_name
FROM sys.database_permissions p
LEFT JOIN sys.schemas s ON p.class = 3 AND s.schema_id = p.major_id
LEFT JOIN sys.all_objects o ON p.class = 1 AND o.object_id = p.major_id
LEFT JOIN sys.schemas os ON os.schema_id = o.schema_id
LEFT JOIN sys.columns c ON p.class = 1 AND p.minor_id > 0 AND c.object_id = p.major_id AND c.column_id = p.minor_id
WHERE p.grantee_principal_id = DATABASE_PRINCIPAL_ID(${quoteText(account)})
ORDER BY p.class, schema_name, object_name, column_name, p.permission_name;`;

/** The roles the account was added to. Setup adds it to none, and what a role may read is not among its own grants. */
export const rolesSql = (account: string) => `SELECT r.name AS role_name
FROM sys.database_role_members m
JOIN sys.database_principals r ON r.principal_id = m.role_principal_id
WHERE m.member_principal_id = DATABASE_PRINCIPAL_ID(${quoteText(account)})
ORDER BY r.name;`;

export type Held = { class: number; state: string; permission_name: string; schema_name: string | null; object_name: string | null; column_name: string | null };
export type Account = { state: "absent" } | { state: "unmarked" } | { state: "ours"; held: Held[]; roles: string[] };

/** What the Database holds that a plan depends on. */
export type DatabaseView = { tables: CatalogTable[]; publicReads: string[]; account: Account };

export async function readCatalog(session: SqlSession): Promise<CatalogTable[]> {
  const rows = await session.query<{ schema_name: string; table_name: string; column_name: string; column_type: string }>(CATALOG_SQL);
  const tables = new Map<string, CatalogTable>();
  for (const r of rows) {
    const key = JSON.stringify([r.schema_name, r.table_name]);
    const t = tables.get(key) ?? { schema: r.schema_name, table: r.table_name, columns: [] };
    t.columns.push({ name: r.column_name, type: r.column_type });
    tables.set(key, t);
  }
  return [...tables.values()];
}

export async function readAccount(session: SqlSession, account: string, mark: string): Promise<Account> {
  const [user] = await session.query<{ type: string; authentication_type: number; mark: string | null }>(userSql(account));
  if (!user) return { state: "absent" };
  if (user.mark !== mark) return { state: "unmarked" };
  const held = await session.query<Held>(heldSql(account));
  const roles = await session.query<{ role_name: string }>(rolesSql(account));
  return { state: "ours", held, roles: roles.map((r) => r.role_name) };
}

export async function readDatabase(session: SqlSession, account: string, mark: string): Promise<DatabaseView> {
  const publicRows = await session.query<{ class: number; schema_name: string | null; object_name: string | null }>(PUBLIC_SQL);
  return {
    tables: await readCatalog(session),
    publicReads: publicRows.map((r) =>
      r.class === 0 ? "every table in the database" : r.class === 3 ? `every table in the schema ${shownName(r.schema_name!)}` : shownTable({ schema: r.schema_name!, table: r.object_name! }),
    ),
    account: await readAccount(session, account, mark),
  };
}

/** The chosen tables as the Database spells them. A name that differs only in case is taken as that table's. */
export function matchTables(chosen: Chosen[], tables: CatalogTable[]): Chosen[] {
  const problems: string[] = [];
  const pick = <T>(all: T[], nameOf: (t: T) => string, wanted: string): T | undefined => {
    const loose = all.filter((t) => nameOf(t).toLowerCase() === wanted.toLowerCase());
    return all.find((t) => nameOf(t) === wanted) ?? (loose.length === 1 ? loose[0] : undefined);
  };
  const matched = chosen.map((c) => {
    const t = pick(tables, shownTable, shownTable(c));
    if (!t) {
      problems.push(`there is no table ${shownTable(c)}`);
      return c;
    }
    const columns = c.columns?.map((wanted) => {
      const column = pick(t.columns, (x) => x.name, wanted);
      if (!column) problems.push(`${shownTable(t)} has no column ${shownName(wanted)}`);
      return column?.name ?? wanted;
    });
    // In the table's own order, so the same columns chosen in another order are the same choice.
    return { schema: t.schema, table: t.table, ...(columns ? { columns: t.columns.map((x) => x.name).filter((n) => columns.includes(n)) } : {}) };
  });
  if (problems.length > 0) throw new SetupStopped(`The Database does not match the tables you chose: ${problems.join("; ")}. See them with npm run setup:azure -- tables, then set tables again.`);
  return matched.sort((a, b) => (shownTable(a) < shownTable(b) ? -1 : 1));
}

export type AccountChange = { revoke: string[]; grant: string[]; notes: string[] };

const isSelect = (h: Held) => h.class === 1 && h.permission_name === "SELECT";
const sameTable = (h: Held, t: { schema: string; table: string }) => h.schema_name === t.schema && h.object_name === t.table;

/**
 * The statements that take the account from what it holds to exactly the chosen tables, columns and
 * `SHOWPLAN`. A denial is the Database administrator's, so it is never lifted: one on a chosen table stops.
 */
export function accountChange(account: string, chosen: Chosen[], held: Held[]): AccountChange {
  const to = `TO ${quoteName(account)};`;
  const from = (h: Held) => `FROM ${quoteName(account)}${h.state === "W" ? " CASCADE" : ""};`;
  const revoke: string[] = [];
  const grant: string[] = [];
  const notes: string[] = [];
  const denied = held.filter((h) => h.state === "D");
  const given = held.filter((h) => h.state !== "D");

  for (const t of chosen) {
    if (denied.some((h) => isSelect(h) && sameTable(h, t) && (h.column_name === null || !t.columns || t.columns.includes(h.column_name)))) {
      throw new SetupStopped(`The Database administrator has denied ${account} something in ${shownTable(t)}, and setup does not lift a denial. Leave it out of the tables, or have the Database administrator lift it, then plan again.`);
    }
    const now = given.filter((h) => isSelect(h) && sameTable(h, t));
    const columns = now.map((h) => h.column_name).filter((c): c is string => c !== null);
    const whole = now.some((h) => h.column_name === null);
    const asChosen = now.every((h) => h.state === "G") && (t.columns ? !whole && columns.length === t.columns.length && t.columns.every((c) => columns.includes(c)) : whole && columns.length === 0);
    if (asChosen) continue;
    // Revoking on the table takes its column grants with it, so what is granted next is all there is.
    if (now.length > 0) revoke.push(`REVOKE SELECT ON ${onTable(t)} ${from(now.find((h) => h.state === "W") ?? now[0]!)}`);
    grant.push(`GRANT SELECT ON ${onTable(t)}${t.columns ? ` (${t.columns.map(quoteName).join(", ")})` : ""} ${to}`);
  }
  for (const h of given) {
    if (h.class === 0) {
      if (h.permission_name !== "CONNECT" && h.permission_name !== "SHOWPLAN") revoke.push(`REVOKE ${h.permission_name} ${from(h)}`);
    } else if (h.class === 1 && h.schema_name !== null && h.object_name !== null) {
      if (isSelect(h) && chosen.some((t) => sameTable(h, t))) continue;
      const column = h.column_name === null ? "" : ` (${quoteName(h.column_name)})`;
      revoke.push(`REVOKE ${h.permission_name} ON ${onTable({ schema: h.schema_name, table: h.object_name })}${column} ${from(h)}`);
    } else if (h.class === 3 && h.schema_name !== null) {
      revoke.push(`REVOKE ${h.permission_name} ON SCHEMA::${quoteName(h.schema_name)} ${from(h)}`);
    } else {
      notes.push(`${account} also holds ${h.permission_name} on something setup does not manage, so setup does not count the account as done, and the Server may refuse it, until a Database administrator revokes it.`);
    }
  }
  // The query that finds them goes with the last of them, so it is not one more difference of its own.
  if (notes.length > 0) {
    notes[notes.length - 1] += ` This finds ${notes.length === 1 ? "it" : "them"}: SELECT class_desc, major_id, permission_name FROM sys.database_permissions WHERE grantee_principal_id = DATABASE_PRINCIPAL_ID(${quoteText(account)}) AND class NOT IN (0, 1, 3);`;
  }
  if (!given.some((h) => h.class === 0 && h.permission_name === "SHOWPLAN")) grant.push(`GRANT SHOWPLAN ${to}`);
  return { revoke, grant, notes };
}

/**
 * Makes the account, or changes the one setup made, in one transaction: the account, its mark and its
 * grants are all there, or none is. An account that does not carry the mark stops it.
 */
export function accountSql(o: { account: string; mark: string; exists: boolean; password?: string; change: AccountChange }): string {
  const user = quoteName(o.account);
  const start = o.exists
    ? [
        `IF NOT EXISTS (SELECT 1 FROM sys.extended_properties WHERE class = 4 AND major_id = DATABASE_PRINCIPAL_ID(${quoteText(o.account)}) AND name = ${quoteText(MARK)} AND CAST(value AS nvarchar(400)) = ${quoteText(o.mark)})`,
        `  THROW 50001, 'This Database account was not made by setup for this Deployment, so it was not changed.', 1;`,
        ...(o.password === undefined ? [] : [`ALTER USER ${user} WITH PASSWORD = ${quoteText(o.password)};`]),
      ]
    : [
        `CREATE USER ${user} WITH PASSWORD = ${quoteText(o.password ?? "<password>")};`,
        `EXEC sys.sp_addextendedproperty @name = ${quoteText(MARK)}, @value = ${quoteText(o.mark)}, @level0type = N'USER', @level0name = ${quoteText(o.account)};`,
      ];
  return ["SET XACT_ABORT ON;", "BEGIN TRANSACTION;", ...start, ...o.change.revoke, ...o.change.grant, "COMMIT TRANSACTION;"].join("\n");
}

/**
 * For a Database setup could not read: the SQL a Database administrator runs, whether the account is there or
 * not. It makes the account, or gives the one this Deployment made the new password; then takes back every grant
 * it holds and grants exactly the chosen tables. An account of that name without the mark stops it.
 */
export function anyAccountSql(o: { account: string; mark: string; chosen: Chosen[] }): string {
  const user = quoteName(o.account);
  const name = quoteText(o.account);
  const password = quoteText("<password>");
  // Made from what the account holds when the SQL runs: a statement that takes back each permission granted to it,
  // with or without the right to pass it on, except CONNECT, which lets it sign in; and one for each role it is in.
  // A denial is the Database administrator's, so it stays, as it does in the SQL setup runs itself.
  const revokeAll = `DECLARE @revoke nvarchar(max) = N'';
SELECT @revoke += N'REVOKE ' + p.permission_name
  + CASE p.class WHEN 1 THEN N' ON OBJECT::' + QUOTENAME(OBJECT_SCHEMA_NAME(p.major_id)) + N'.' + QUOTENAME(OBJECT_NAME(p.major_id)) + ISNULL(N' (' + QUOTENAME(COL_NAME(p.major_id, NULLIF(p.minor_id, 0))) + N')', N'')
      WHEN 3 THEN N' ON SCHEMA::' + QUOTENAME(SCHEMA_NAME(p.major_id)) ELSE N'' END
  + N' FROM ' + QUOTENAME(${name}) + N' CASCADE;'
FROM sys.database_permissions p
WHERE p.grantee_principal_id = DATABASE_PRINCIPAL_ID(${name}) AND p.state IN ('G', 'W') AND p.class IN (0, 1, 3)
  AND NOT (p.class = 0 AND p.permission_name = 'CONNECT');
SELECT @revoke += N'ALTER ROLE ' + QUOTENAME(r.name) + N' DROP MEMBER ' + QUOTENAME(${name}) + N';'
FROM sys.database_role_members m JOIN sys.database_principals r ON r.principal_id = m.role_principal_id
WHERE m.member_principal_id = DATABASE_PRINCIPAL_ID(${name});
EXEC sys.sp_executesql @revoke;`;
  return [
    "SET XACT_ABORT ON;",
    "BEGIN TRANSACTION;",
    `IF DATABASE_PRINCIPAL_ID(${name}) IS NULL`,
    "BEGIN",
    `  CREATE USER ${user} WITH PASSWORD = ${password};`,
    `  EXEC sys.sp_addextendedproperty @name = ${quoteText(MARK)}, @value = ${quoteText(o.mark)}, @level0type = N'USER', @level0name = ${name};`,
    "END",
    `ELSE IF NOT EXISTS (SELECT 1 FROM sys.extended_properties WHERE class = 4 AND major_id = DATABASE_PRINCIPAL_ID(${name}) AND name = ${quoteText(MARK)} AND CAST(value AS nvarchar(400)) = ${quoteText(o.mark)})`,
    `  THROW 50001, 'This Database account was not made by setup for this Deployment, so it was not changed.', 1;`,
    "ELSE",
    `  ALTER USER ${user} WITH PASSWORD = ${password};`,
    revokeAll,
    ...accountChange(o.account, o.chosen, []).grant,
    "COMMIT TRANSACTION;",
  ].join("\n");
}

/** Drops the account only if it carries this Deployment's mark; any other of that name is left alone. */
export const dropAccountSql = (account: string, mark: string) =>
  [
    `IF EXISTS (SELECT 1 FROM sys.extended_properties WHERE class = 4 AND major_id = DATABASE_PRINCIPAL_ID(${quoteText(account)}) AND name = ${quoteText(MARK)} AND CAST(value AS nvarchar(400)) = ${quoteText(mark)})`,
    `  DROP USER ${quoteName(account)};`,
  ].join("\n");
