import { type AddressInfo, type Socket, connect, createServer } from "node:net";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { accountChange, accountSql, dropAccountSql, matchTables, readDatabase } from "../../deploy/azure/lib/account.js";
import type { SqlSession } from "../../deploy/azure/lib/deps.js";
import { connectProblem, connectSql } from "../../deploy/azure/lib/sql.js";
import { parseTables } from "../../deploy/azure/lib/values.js";
import { connectionString, readConnection } from "../../deploy/azure/lib/vault.js";
import { accountCheckSql, MssqlDatabase } from "../../src/engine/mssql.js";
import { readNodeSettings } from "../../src/node-deps.js";
import { DATABASE, HOST, PORT, SA_PASSWORD } from "../mssql/connection.js";
import { asAdmin } from "../mssql/fixtures.js";

// The SQL setup runs, on the SQL Server of `npm run db:mssql:seed`, whose database holds contained users
// as Azure SQL Database does. `sa` stands in for the server's Microsoft Entra administrator.
const ACCOUNT = "it_azure_reader";
const MARK = "11111111-2222-4333-8444-555555555555/sql-mcp-rg/o'brien";
const PASSWORD = "Generated-by-the-test-1};'x";
const CHOSEN = "it_setup.orders, it_setup.customers(name, id), it_setup.[a.b]]c]([odd col])";
const server = `${HOST},${PORT}`;

let admin: SqlSession;
const asAccount = (password = PASSWORD) => connectSql({ server, database: DATABASE }, { user: ACCOUNT, password });

/** Brings the account to the chosen tables, as `apply` does, and gives what it ran. */
async function bring(chosen: string, o: { mark?: string; password?: string } = {}): Promise<string> {
  const mark = o.mark ?? MARK;
  const view = await readDatabase(admin, ACCOUNT, mark);
  const exists = view.account.state === "ours";
  const change = accountChange(ACCOUNT, matchTables(parseTables(chosen), view.tables), view.account.state === "ours" ? view.account.held : []);
  const sql = accountSql({ account: ACCOUNT, mark, exists, password: o.password ?? (exists ? undefined : PASSWORD), change });
  await admin.query(sql);
  return sql;
}

/** The tables and columns the Server would list for the account, as `schema.table(columns)`. */
async function listed(): Promise<string[]> {
  const url = connectionString({ server: HOST, database: DATABASE, account: ACCOUNT, password: PASSWORD }).replace(",1433;", `,${PORT};`);
  const settings = readNodeSettings({ ENGINE: "mssql", DATABASE_URL: url, PUBLIC_URL: "http://localhost" });
  if (!settings.ok) throw new Error(settings.variable);
  const database = new MssqlDatabase(settings.settings.connection);
  try {
    const { rows } = await database.catalog();
    const tables = new Map<string, string[]>();
    for (const r of rows.filter((r) => r.granted)) tables.set(`${r.schema}.${r.table}`, [...(tables.get(`${r.schema}.${r.table}`) ?? []), r.column]);
    return [...tables].map(([t, columns]) => `${t}(${columns.join(", ")})`).sort();
  } finally {
    await (await (database as unknown as { pool: Promise<{ close(): Promise<void> }> }).pool).close();
  }
}

const drop = () => asAdmin(`IF USER_ID('${ACCOUNT}') IS NOT NULL DROP USER [${ACCOUNT}]; IF USER_ID('it_azure_other') IS NOT NULL DROP USER [it_azure_other];`);
const dropTables = () => asAdmin("DROP TABLE IF EXISTS it_setup.orders, it_setup.customers, it_setup.staff, it_setup.[a.b]]c]; DROP SCHEMA IF EXISTS it_setup;");

beforeAll(async () => {
  admin = await connectSql({ server, database: DATABASE }, { user: "sa", password: SA_PASSWORD });
  await drop();
  await dropTables();
  await asAdmin("CREATE SCHEMA it_setup;");
  await asAdmin(`CREATE TABLE it_setup.orders (id int NOT NULL, total decimal(10, 2) NULL);
    CREATE TABLE it_setup.customers (id int NOT NULL, name nvarchar(100) NULL, email nvarchar(200) NULL);
    CREATE TABLE it_setup.staff (id int NOT NULL, salary decimal(10, 2) NULL);
    CREATE TABLE it_setup.[a.b]]c] ([odd col] int NULL, other int NULL);`);
});
beforeEach(drop);
afterAll(async () => {
  await admin.close();
  await drop();
  await dropTables();
});

/** A way to the test server that lets only so many connections through, as a firewall does that has just closed. */
async function narrowDoor(allowed: number) {
  let used = 0;
  const open = new Set<Socket>();
  const door = createServer((from) => {
    open.add(from);
    from.on("error", () => undefined);
    if (++used > allowed) return void from.destroy();
    const to = connect(PORT, HOST);
    open.add(to);
    to.on("error", () => from.destroy());
    to.on("close", () => from.destroy());
    from.on("close", () => to.destroy());
    from.pipe(to).pipe(from);
  });
  await new Promise<void>((resolve) => door.listen(0, HOST, resolve));
  return {
    target: { server: `${HOST},${(door.address() as AddressInfo).port}`, database: DATABASE },
    used: () => used,
    close: () => {
      for (const s of open) s.destroy();
      door.close();
    },
  };
}

describe("setup's connection to the Database, on SQL Server", () => {
  it("azure_connection_is_refused_before_it_is_used", async () => {
    const sa = { user: "sa", password: SA_PASSWORD };
    // The driver signs in once to test the way, and again to work. A door that closes between them refuses the connection itself.
    const closing = await narrowDoor(1);
    try {
      await expect(connectSql(closing.target, sa)).rejects.toThrow();
    } finally {
      closing.close();
    }
    // Once connected, the work needs no further connection, so nothing can refuse it.
    const open = await narrowDoor(100);
    try {
      const session = await connectSql(open.target, sa);
      const used = open.used();
      expect(await session.query("SELECT 1 AS one")).toEqual([{ one: 1 }]);
      expect(await session.query("SELECT 2 AS two")).toEqual([{ two: 2 }]);
      expect(open.used()).toBe(used);
      await session.close();
    } finally {
      open.close();
    }
  });
});

describe("setup's connection to the Database, while it waits", () => {
  it("azure_connection_is_kept_while_idle", { timeout: 90_000 }, async () => {
    // The driver closes a connection that has been idle for 30 seconds, unless one is to be kept. A plan can wait that long on Azure.
    const open = await narrowDoor(100);
    try {
      const session = await connectSql(open.target, { user: "sa", password: SA_PASSWORD });
      const used = open.used();
      await new Promise((resolve) => setTimeout(resolve, 35_000));
      expect(await session.query("SELECT 1 AS one")).toEqual([{ one: 1 }]);
      expect(open.used()).toBe(used);
      await session.close();
    } finally {
      open.close();
    }
  });
});

describe("the Database account setup makes, on SQL Server", () => {
  it("azure_account_passes_server_account_check", async () => {
    await bring(CHOSEN);
    const session = await asAccount();
    try {
      // The check the Server makes on Azure SQL Database: a contained user with a password, holding nothing else.
      expect(await session.query(accountCheckSql(true))).toEqual([{ unlisted: false }]);
      // It finds an account that holds more.
      await asAdmin(`GRANT SELECT TO [${ACCOUNT}];`);
      expect(await session.query(accountCheckSql(true))).toEqual([{ unlisted: true }]);
    } finally {
      await session.close();
    }
    // Planning again takes that back.
    expect(await bring(CHOSEN)).toContain(`REVOKE SELECT FROM [${ACCOUNT}];`);
    const again = await asAccount();
    expect(await again.query(accountCheckSql(true))).toEqual([{ unlisted: false }]);
    await again.close();
    // The connection string setup writes is read back by the Server's own parser, whatever the password holds.
    expect(readConnection(connectionString({ server: "s.database.windows.net", database: DATABASE, account: ACCOUNT, password: PASSWORD }))).toEqual({ server: "s.database.windows.net", database: DATABASE, account: ACCOUNT, password: PASSWORD });
  });

  it("azure_account_grants_exactly_the_plan", async () => {
    await bring(CHOSEN);
    expect(await listed()).toEqual(["it_setup.a.b]c(odd col)", "it_setup.customers(id, name)", "it_setup.orders(id, total)"]);
    // The same choice again changes nothing.
    expect(await bring(CHOSEN)).not.toMatch(/^(?:GRANT|REVOKE)/m);
    // From a whole table to some columns, from some columns to the whole, one dropped and one added.
    await bring("it_setup.orders(id), it_setup.customers, it_setup.staff(id)");
    expect(await listed()).toEqual(["it_setup.customers(id, name, email)", "it_setup.orders(id)", "it_setup.staff(id)"]);
    // Grants given by hand, of every kind setup manages, are taken back.
    await asAdmin(`GRANT INSERT ON it_setup.staff TO [${ACCOUNT}]; GRANT SELECT ON SCHEMA::it_setup TO [${ACCOUNT}]; GRANT VIEW DEFINITION TO [${ACCOUNT}]; GRANT SELECT ON it_setup.orders TO [${ACCOUNT}] WITH GRANT OPTION;`);
    await bring("it_setup.orders(id)");
    expect(await listed()).toEqual(["it_setup.orders(id)"]);
    const { account } = await readDatabase(admin, ACCOUNT, MARK);
    expect(account.state === "ours" && account.held.map((h) => `${h.state} ${h.permission_name} ${h.column_name ?? ""}`.trim()).sort()).toEqual(["G CONNECT", "G SELECT id", "G SHOWPLAN"]);
    // What the Database administrator denied is never lifted.
    await asAdmin(`DENY SELECT ON it_setup.customers (email) TO [${ACCOUNT}];`);
    await expect(bring("it_setup.customers")).rejects.toThrow(/has denied it_azure_reader something in it_setup\.customers/);
    await bring("it_setup.customers(id)");
    expect(await listed()).toEqual(["it_setup.customers(id)"]);
  });

  it("azure_account_and_mark_are_made_together", async () => {
    await bring("it_setup.orders");
    expect((await readDatabase(admin, ACCOUNT, MARK)).account.state).toBe("ours");
    // A new password is the same transaction as the grants, and the old one stops working.
    await bring("it_setup.orders, it_setup.staff", { password: "Another-password-2" });
    const refused = await asAccount().then(() => undefined, (e: unknown) => e);
    expect(connectProblem(refused)).toEqual({ kind: "refused" });
    await (await asAccount("Another-password-2")).close();
    await drop();
    // A grant that fails takes the account and its mark with it.
    const broken = accountSql({ account: ACCOUNT, mark: MARK, exists: false, password: PASSWORD, change: { revoke: [], grant: [`GRANT SELECT ON it_setup.gone TO [${ACCOUNT}];`], notes: [] } });
    await expect(admin.query(broken)).rejects.toThrow(/it_setup|gone|object/i);
    expect((await readDatabase(admin, ACCOUNT, MARK)).account.state).toBe("absent");
    expect(await admin.query("SELECT @@TRANCOUNT AS open_transactions;")).toEqual([{ open_transactions: 0 }]);
  });

  it("azure_account_roles_are_read", async () => {
    const roles = async () => {
      const { account } = await readDatabase(admin, ACCOUNT, MARK);
      return account.state === "ours" ? account.roles : account.state;
    };
    await drop();
    await bring("it_setup.orders");
    expect(await roles()).toEqual([]);
    try {
      await asAdmin(`CREATE ROLE [it_azure]]role]; GRANT SELECT ON it_setup.staff TO [it_azure]]role]; ALTER ROLE [it_azure]]role] ADD MEMBER [${ACCOUNT}];`);
      expect(await roles()).toEqual(["it_azure]role"]);
      // The grants setup reads do not show it, though the account can read the table.
      const view = await readDatabase(admin, ACCOUNT, MARK);
      expect(view.account.state === "ours" && view.account.held.some((h) => h.object_name === "staff")).toBe(false);
      expect(await listed()).toContain("it_setup.staff(id, salary)");
    } finally {
      await drop();
      await asAdmin("IF DATABASE_PRINCIPAL_ID('it_azure]role') IS NOT NULL DROP ROLE [it_azure]]role];");
    }
  });

  it("azure_unmarked_account_is_never_touched", async () => {
    const state = async () => JSON.stringify(await admin.query(`SELECT u.name, u.modify_date, p.permission_name, p.major_id FROM sys.database_principals u LEFT JOIN sys.database_permissions p ON p.grantee_principal_id = u.principal_id WHERE u.name = '${ACCOUNT}' ORDER BY 3, 4;`));
    for (const mark of [undefined, "another/deployment/mark"]) {
      await drop();
      await asAdmin(`CREATE USER [${ACCOUNT}] WITH PASSWORD = 'By-hand-3'; GRANT SELECT ON it_setup.staff TO [${ACCOUNT}];`);
      if (mark) await asAdmin(`EXEC sys.sp_addextendedproperty @name = N'sql-mcp-setup', @value = N'${mark}', @level0type = N'USER', @level0name = N'${ACCOUNT}';`);
      const before = await state();
      expect((await readDatabase(admin, ACCOUNT, MARK)).account.state).toBe("unmarked");
      // Even when asked directly, each statement checks the mark itself.
      const change = accountChange(ACCOUNT, [{ schema: "it_setup", table: "orders" }], []);
      await expect(admin.query(accountSql({ account: ACCOUNT, mark: MARK, exists: true, password: PASSWORD, change }))).rejects.toThrow(/was not made by setup for this Deployment/);
      await expect(admin.query(accountSql({ account: ACCOUNT, mark: MARK, exists: false, password: PASSWORD, change }))).rejects.toThrow(/already exists/);
      await admin.query(dropAccountSql(ACCOUNT, MARK));
      expect(await state()).toBe(before);
    }
    // Its own is dropped by the same statement, and no other user.
    await drop();
    await asAdmin("CREATE USER [it_azure_other] WITHOUT LOGIN;");
    await bring("it_setup.orders");
    await admin.query(dropAccountSql(ACCOUNT, MARK));
    expect(await admin.query(`SELECT name FROM sys.database_principals WHERE name IN ('${ACCOUNT}', 'it_azure_other');`)).toEqual([{ name: "it_azure_other" }]);
  });
});
