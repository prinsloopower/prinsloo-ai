import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { type Held, anyAccountSql, quoteText, readAccount } from "../../deploy/azure/lib/account.js";
import type { SqlSession } from "../../deploy/azure/lib/deps.js";
import { connectSql } from "../../deploy/azure/lib/sql.js";
import { parseTables } from "../../deploy/azure/lib/values.js";
import { DATABASE, HOST, PORT, SA_PASSWORD } from "../mssql/connection.js";
import { asAdmin } from "../mssql/fixtures.js";

// The hand-off SQL, for an account of this Deployment that a Database administrator added to roles.
const ACCOUNT = "it_azure_handoff_roles";
const MARK = "11111111-2222-4333-8444-555555555555/sql-mcp-rg/handoff-roles";
const CHOSEN = "it_handoff_roles.orders";

let admin: SqlSession;
const summary = (held: Held[]) => held.map((h) => [h.state, h.permission_name, h.schema_name && `${h.schema_name}.${h.object_name}`].filter(Boolean).join(" ")).sort();
const handoff = (password: string) => anyAccountSql({ account: ACCOUNT, mark: MARK, chosen: parseTables(CHOSEN) }).replaceAll("N'<password>'", quoteText(password));
const drop = () => asAdmin(`IF USER_ID('${ACCOUNT}') IS NOT NULL DROP USER [${ACCOUNT}];`);
const dropTables = () => asAdmin("DROP TABLE IF EXISTS it_handoff_roles.orders; DROP SCHEMA IF EXISTS it_handoff_roles;");

beforeAll(async () => {
  admin = await connectSql({ server: `${HOST},${PORT}`, database: DATABASE }, { user: "sa", password: SA_PASSWORD });
  await drop();
  await dropTables();
  await asAdmin("CREATE SCHEMA it_handoff_roles;");
  await asAdmin("CREATE TABLE it_handoff_roles.orders (id int NOT NULL);");
});
afterAll(async () => {
  await admin.close();
  await drop();
  await dropTables();
});

describe("the hand-off SQL, on SQL Server", () => {
  it("azure_handoff_sql_takes_the_account_out_of_roles", async () => {
    await admin.query(handoff("First-pass-1"));
    await asAdmin(`ALTER ROLE db_datareader ADD MEMBER [${ACCOUNT}]; ALTER ROLE db_datawriter ADD MEMBER [${ACCOUNT}];`);
    // Run again, it leaves the account in no role, with exactly the planned grants.
    await admin.query(handoff("Second-pass-2"));
    const account = await readAccount(admin, ACCOUNT, MARK);
    expect(account.state === "ours" && [summary(account.held), account.roles]).toEqual([["G CONNECT", "G SELECT it_handoff_roles.orders", "G SHOWPLAN"], []]);
  });
});
