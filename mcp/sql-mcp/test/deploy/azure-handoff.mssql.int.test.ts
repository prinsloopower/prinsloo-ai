import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { type Held, accountChange, accountSql, anyAccountSql, matchTables, quoteText, readAccount, readCatalog } from "../../deploy/azure/lib/account.js";
import type { SqlSession } from "../../deploy/azure/lib/deps.js";
import { connectProblem, connectSql } from "../../deploy/azure/lib/sql.js";
import { parseTables } from "../../deploy/azure/lib/values.js";
import { DATABASE, HOST, PORT, SA_PASSWORD } from "../mssql/connection.js";
import { asAdmin } from "../mssql/fixtures.js";

// The SQL a Database administrator runs for another person's Deployment, and what that account can read of itself,
// on the SQL Server of `npm run db:mssql:seed`, whose database holds contained users as Azure SQL Database does.
const ACCOUNT = "it_azure_handoff";
const MARK = "11111111-2222-4333-8444-555555555555/sql-mcp-rg/handoff";
const server = `${HOST},${PORT}`;
const CHOSEN = "it_handoff.orders, it_handoff.customers(id, name)";

let admin: SqlSession;
const asAccount = (password: string) => connectSql({ server, database: DATABASE }, { user: ACCOUNT, password });
const summary = (held: Held[]) => held.map((h) => [h.state, h.permission_name, h.schema_name && `${h.schema_name}.${h.object_name}`, h.column_name].filter(Boolean).join(" ")).sort();
const PLANNED = ["G CONNECT", "G SELECT it_handoff.customers id", "G SELECT it_handoff.customers name", "G SELECT it_handoff.orders", "G SHOWPLAN"];

/** The hand-off SQL for the chosen tables, as a plan prints it when it could not read the Database, with the administrator's password put in. */
const handoff = (password: string) => anyAccountSql({ account: ACCOUNT, mark: MARK, chosen: parseTables(CHOSEN) }).replaceAll("N'<password>'", quoteText(password));

const drop = () => asAdmin(`IF USER_ID('${ACCOUNT}') IS NOT NULL DROP USER [${ACCOUNT}];`);
const dropTables = () => asAdmin("DROP TABLE IF EXISTS it_handoff.orders, it_handoff.customers, it_handoff.staff; DROP SCHEMA IF EXISTS it_handoff;");

beforeAll(async () => {
  admin = await connectSql({ server, database: DATABASE }, { user: "sa", password: SA_PASSWORD });
  await drop();
  await dropTables();
  await asAdmin("CREATE SCHEMA it_handoff;");
  await asAdmin(`CREATE TABLE it_handoff.orders (id int NOT NULL, total decimal(10, 2) NULL);
    CREATE TABLE it_handoff.customers (id int NOT NULL, name nvarchar(100) NULL, email nvarchar(200) NULL);
    CREATE TABLE it_handoff.staff (id int NOT NULL, salary decimal(10, 2) NULL);`);
});
beforeEach(drop);
afterAll(async () => {
  await admin.close();
  await drop();
  await dropTables();
});

describe("another person's Database account, on SQL Server", () => {
  it("azure_account_reads_its_own_access", async () => {
    const tables = matchTables(parseTables(CHOSEN), await readCatalog(admin));
    await admin.query(accountSql({ account: ACCOUNT, mark: MARK, exists: false, password: "Own-access-1};'x", change: accountChange(ACCOUNT, tables, []) }));
    await asAdmin(`ALTER ROLE db_datareader ADD MEMBER [${ACCOUNT}]; GRANT SELECT ON it_handoff.staff TO [${ACCOUNT}];`);
    const self = await asAccount("Own-access-1};'x");
    try {
      // Signed in as itself, it reads what the administrator reads: its grants, its roles and its mark.
      const asSelf = await readAccount(self, ACCOUNT, MARK);
      expect(asSelf).toEqual(await readAccount(admin, ACCOUNT, MARK));
      expect(asSelf.state === "ours" && [summary(asSelf.held), asSelf.roles]).toEqual([[...PLANNED, "G SELECT it_handoff.staff"].sort(), ["db_datareader"]]);
      // And it can tell another Deployment's mark from its own.
      expect((await readAccount(self, ACCOUNT, `${MARK}-other`)).state).toBe("unmarked");
    } finally {
      await self.close();
    }
  });

  it("azure_handoff_sql_works_without_reading_the_database", async () => {
    // No account yet: it is made, with its mark and exactly the planned access.
    await admin.query(handoff("First-pass-1};'x"));
    let account = await readAccount(admin, ACCOUNT, MARK);
    expect(account.state === "ours" && summary(account.held)).toEqual(PLANNED);
    await (await asAccount("First-pass-1};'x")).close();

    // An account of this Deployment that holds more, and other grants: all taken back, and the new password set.
    await asAdmin(`GRANT SELECT ON it_handoff.staff TO [${ACCOUNT}]; GRANT SELECT ON SCHEMA::it_handoff TO [${ACCOUNT}]; GRANT VIEW DEFINITION TO [${ACCOUNT}];
      GRANT SELECT ON it_handoff.customers (email) TO [${ACCOUNT}]; GRANT INSERT ON it_handoff.orders TO [${ACCOUNT}] WITH GRANT OPTION;`);
    await admin.query(handoff("Second-pass-2"));
    account = await readAccount(admin, ACCOUNT, MARK);
    expect(account.state === "ours" && summary(account.held)).toEqual(PLANNED);
    await (await asAccount("Second-pass-2")).close();
    expect(connectProblem(await asAccount("First-pass-1};'x").then(() => undefined, (e: unknown) => e))).toEqual({ kind: "refused" });

    // An account of that name without this Deployment's mark: the SQL stops, and nothing is changed.
    await drop();
    await asAdmin(`CREATE USER [${ACCOUNT}] WITH PASSWORD = 'Theirs-pass-3'; GRANT SELECT ON it_handoff.staff TO [${ACCOUNT}];`);
    await expect(admin.query(handoff("Fourth-pass-4"))).rejects.toThrow(/not made by setup for this Deployment/);
    const theirs = await readAccount(admin, ACCOUNT, "");
    expect((await readAccount(admin, ACCOUNT, MARK)).state).toBe("unmarked");
    expect(theirs.state).toBe("unmarked");
    const [count] = await admin.query<{ n: number }>(`SELECT COUNT(*) AS n FROM sys.database_permissions WHERE grantee_principal_id = DATABASE_PRINCIPAL_ID('${ACCOUNT}') AND permission_name = 'SELECT'`);
    expect(count?.n).toBe(1);
    await (await asAccount("Theirs-pass-3")).close();
  });

  it("azure_handoff_sql_takes_the_account_out_of_roles", async () => {
    await admin.query(handoff("First-pass-1"));
    await asAdmin(`ALTER ROLE db_datareader ADD MEMBER [${ACCOUNT}]; ALTER ROLE db_datawriter ADD MEMBER [${ACCOUNT}];`);
    // Run again, it leaves the account in no role, with exactly the planned grants.
    await admin.query(handoff("Second-pass-2"));
    const account = await readAccount(admin, ACCOUNT, MARK);
    expect(account.state === "ours" && [summary(account.held), account.roles]).toEqual([PLANNED, []]);
  });
});
