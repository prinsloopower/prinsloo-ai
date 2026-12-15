import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Held } from "../../deploy/azure/lib/account.js";
import { APP, GROUP, VALUES_SET, type World, azureWorld, mark, stopped } from "./azure-world.js";

// When another person holds a right, on every run and not only the first (S-014, "When another person holds the rights").

const CLIENT_ID = "dddddddd-0000-4000-8000-000000000001";
const ADDRESS_OF = `https://${APP}.kindhill.westeurope.azurecontainerapps.io`;
const tempRules = (w: World) => [...w.state.rules.keys()].filter((n) => n.startsWith("sql-mcp-setup-"));
const held = (permission: string, schema: string | null = null, table: string | null = null, column: string | null = null): Held => ({ class: schema === null ? 0 : 1, state: "G", permission_name: permission, schema_name: schema, object_name: table, column_name: column });
/** What the planned tables come to, as the Database administrator would grant them. */
const PLANNED_HELD = () => [held("CONNECT"), held("SELECT", "sales", "orders"), held("SELECT", "sales", "customers", "id"), held("SELECT", "sales", "customers", "name"), held("SHOWPLAN")];
const theirAccount = (w: World, password: string, grants = PLANNED_HELD()) => w.database().users.set("sqlmcp_reader", { type: "S", mark: mark(), password, held: grants });
const theirRegistration = (w: World) => {
  w.state.registrations.set("theirs", { id: "theirs", appId: CLIENT_ID, displayName: "x", tags: [], web: { redirectUris: [`${ADDRESS_OF}/oauth/callback`] }, passwordCredentials: [{ keyId: "k", displayName: "x", endDateTime: "2028-01-01T00:00:00Z" }], secrets: new Map([["k", "their-client-secret"]]) });
  w.state.servicePrincipals.add(CLIENT_ID);
};
async function deployed(): Promise<World> {
  const w = azureWorld();
  await w.ready();
  await w.run("apply", await w.plan());
  return w;
}

describe("apply, when a Database administrator makes the account", () => {
  it("azure_apply_waits_until_handed_off_account_matches_plan", async () => {
    const w = azureWorld({ answers: { "database-password": "their-password" } });
    await w.ready({ "account-by": "administrator" });
    const code = await w.plan();
    expect(await stopped(w.run("apply", code))).toContain("secret database-password");
    // The administrator makes the account, with one table too many and one too few.
    theirAccount(w, "their-password", [held("CONNECT"), held("SELECT", "sales", "orders"), held("SELECT", "hr", "staff")]);
    await w.run("secret", "database-password");
    w.said.length = 0;
    const message = await stopped(w.run("apply", code));
    expect(message).toContain("does not have exactly the planned access");
    expect(message).toContain("REVOKE SELECT ON [hr].[staff] FROM [sqlmcp_reader];");
    expect(message).toContain("GRANT SELECT ON [sales].[customers] ([id], [name]) TO [sqlmcp_reader];");
    expect(message).toContain(`apply ${code}`);
    expect(w.output()).not.toContain("is ready");
    expect(w.resource("Microsoft.App/containerApps", APP)).toBeUndefined();
    // Once they have run it, the same code finishes, and setup itself changed nothing in the Database.
    theirAccount(w, "their-password");
    await w.run("apply", code);
    expect(w.output()).toContain("every check passed");
    expect(w.statements.filter((s) => /CREATE|ALTER|GRANT|REVOKE/.test(s))).toEqual([]);
    // A later plan that takes a table back is not done until the administrator has taken it back.
    await w.run("set", "tables", "sales.orders");
    const next = await w.plan();
    w.said.length = 0;
    expect(await stopped(w.run("apply", next))).toContain("REVOKE SELECT ON [sales].[customers] ([id]) FROM [sqlmcp_reader];");
    expect(w.output()).not.toContain("every check passed");
    theirAccount(w, "their-password", PLANNED_HELD().filter((h) => h.object_name !== "customers"));
    await w.run("apply", next);
    expect(w.output()).toContain("every check passed");

    // When setup cannot sign in to check, the access is NOT CONFIRMED, and the Server is not started.
    const blind = azureWorld({ answers: { "database-password": "their-password" } });
    blind.state.server.adminSid = "someone-else";
    await blind.ready();
    const third = await blind.plan();
    await stopped(blind.run("apply", third));
    theirAccount(blind, "their-password");
    await blind.run("secret", "database-password");
    blind.state.portBlocked = true;
    blind.said.length = 0;
    const unconfirmed = await stopped(blind.run("apply", third));
    expect(unconfirmed).toContain("NOT CONFIRMED");
    expect(unconfirmed).toContain("outbound port 1433");
    expect(unconfirmed).toContain(`apply ${third}`);
    expect(blind.output()).not.toContain("is ready");
    expect(blind.resource("Microsoft.App/containerApps", APP)).toBeUndefined();
    blind.state.portBlocked = false;
    await blind.run("apply", third);
    expect(blind.output()).toContain("every check passed");
  });
});

describe("a later plan", () => {
  it("azure_plan_lists_handed_over_parts_as_done", async () => {
    const w = azureWorld({ answers: { "database-password": "their-password", "idp-client-secret": "their-client-secret" } });
    w.state.server.adminSid = "someone-else";
    w.state.mayCreateApps = false;
    await w.ready();
    const code = await w.plan();
    expect(w.output()).toContain("still to come from them: the Application (client) ID and the client secret");
    await stopped(w.run("apply", code));
    theirAccount(w, "their-password");
    theirRegistration(w);
    await w.run("secret", "database-password");
    await w.run("set", "client-id", CLIENT_ID);
    // Half of Sign-in's handover: only what is missing is still to come.
    await w.plan();
    expect(w.output()).toContain("still to come from them: the client secret");
    expect(w.output()).not.toContain("the Application (client) ID and the client secret");
    await w.run("secret", "idp-client-secret");
    await w.run("apply", (await w.plan(), /Plan code: (\w+)/.exec(w.output())![1]!));
    expect(w.output()).toContain("every check passed");
    // Everything they gave is done, and nobody is asked for it again.
    await w.plan();
    const text = w.output();
    expect(text).not.toContain("still to come");
    expect(text).toContain(`done: the Application (client) ID ${CLIENT_ID}, with its client secret in the vault`);
    expect(text).toContain("expires on 2028-01-01");
    expect(text).toContain("done: the account sqlmcp_reader signs in with exactly the planned access");
    expect(text).not.toContain("For the Database administrator");
    expect(text).not.toContain("<password>");
  });

  it("azure_plan_shows_each_setting_that_changes", async () => {
    const w = await deployed();
    const file = `${APP}.app.bicepparam`;
    const edit = (from: string, to: string) => w.files.set(file, w.files.get(file)!.replace(from, to));
    // Settings an Operator changes by hand in the parameter file, as operating.md says.
    edit("param redaction = ''", "param redaction = 'on'");
    await w.run("apply", await w.plan());
    expect(w.output()).toContain("Redaction: from none to on");
    edit("param redaction = 'on'", "param redaction = 'off'");
    edit("param idpScopes = ''", "param idpScopes = 'api://sql-mcp/read'");
    await w.run("set", "audit-retention-days", "30");
    await w.plan();
    const text = w.output();
    expect(text).toContain("Redaction: from on to off");
    expect(text).toContain("Sign-in scopes: from none to api://sql-mcp/read");
    expect(text).toContain("Audit records kept: from 90 to 30 days");
    expect(text).not.toContain("as it is set now");
    // What does not change is not shown as a change.
    expect(text).not.toMatch(/Row limit: from|Permission tier: from|image: from/);
  });
});

describe("remove, for someone without every right", () => {
  it("azure_remove_lists_what_it_may_not_see_or_delete", async () => {
    // May not see registrations at all: the rest goes, and the registration is left to whoever administers Entra ID.
    const hidden = await deployed();
    const clientId = [...hidden.state.registrations.values()][0]!.appId;
    hidden.state.mayReadApps = false;
    const code = await hidden.removal();
    expect(hidden.output()).toContain("NOT CHECKED: whether the Entra registration");
    await hidden.run("remove", code);
    expect([hidden.state.resources.size, hidden.database().users.has("sqlmcp_reader"), hidden.state.registrations.size]).toEqual([0, false, 1]);
    expect(hidden.output()).toContain("whoever administers Entra ID");
    expect(hidden.output()).toContain(clientId);
    expect(hidden.output()).toContain("App registrations");

    // May see it but not delete it: no stop on a refusal, and the same steps.
    const kept = await deployed();
    kept.state.mayDeleteApps = false;
    await kept.run("remove", await kept.removal());
    expect([kept.state.resources.size, kept.database().users.has("sqlmcp_reader"), kept.state.registrations.size]).toEqual([0, false, 1]);
    expect(kept.output()).toMatch(/Entra ID did not let you delete the registration with the client ID [0-9a-f-]+\. Ask whoever administers Entra ID/);

    // A resource Azure will not delete does not keep the others: they go, and it is named, with the way on.
    const locked = await deployed();
    locked.state.locked.add(`log-${APP}`);
    const message = await stopped(locked.run("remove", await locked.removal()));
    expect([...locked.state.resources.values()].map((r) => r.name)).toEqual([`log-${APP}`]);
    expect([locked.state.registrations.size, locked.database().users.has("sqlmcp_reader")]).toEqual([0, false]);
    expect(message).toContain(`The Log Analytics workspace log-${APP} is still there`);
    expect(message).toContain("run the same command again");
    expect(locked.files.has(`${APP}.setup.json`)).toBe(true);
  });

  it("azure_remove_keeps_record_of_a_rule_left_behind", async () => {
    const w = await deployed();
    const code = await w.removal();
    // Azure refuses to delete the rule remove added to drop the account.
    w.state.keepsRules = true;
    await w.run("remove", code);
    expect(w.state.resources.size).toBe(0);
    expect(tempRules(w)).toHaveLength(1);
    expect(w.files.has(`${APP}.setup.json`)).toBe(true);
    expect(w.files.has(`${APP}.app.bicepparam`)).toBe(false);
    expect(w.output()).toContain(`Kept ${APP}.setup.json`);
    // The next run of any form removes it, and then remove finishes.
    w.state.keepsRules = false;
    w.deps.process.pid++;
    await w.run("values");
    expect(tempRules(w)).toEqual([]);
    await w.run("remove", code);
    expect(w.files.has(`${APP}.setup.json`)).toBe(false);
  });
});

describe("the other forms", () => {
  it("azure_tables_refused_says_type_them_instead", async () => {
    const w = azureWorld();
    w.state.server.adminSid = "someone-else";
    await w.ready();
    const message = await stopped(w.run("tables", "open-firewall"));
    expect(message).toContain("refused the sign-in");
    expect(message).toContain("npm run setup:azure -- set tables");
    // The form that asks goes on to ask for the tables.
    const answers = { "app-name": APP, "resource-group": GROUP, "audit-retention-days": "90", tables: VALUES_SET.tables!, "list-tables": "yes", "open-firewall": "yes", apply: "no" };
    const asking = azureWorld({ answers });
    asking.state.server.adminSid = "someone-else";
    expect(await stopped(asking.run())).toContain("Nothing was changed");
    expect(asking.output()).toContain("The tables are not listed. Type them instead.");
    expect(asking.asked.some((p) => p.key === "tables")).toBe(true);
  });

  it("azure_secret_form_removes_leftover_rule", async () => {
    const w = azureWorld({ answers: { "database-password": "their-password" } });
    await w.ready({ "account-by": "administrator" });
    await stopped(w.run("apply", await w.plan()));
    w.state.keepsRules = true;
    await w.run("tables", "open-firewall");
    expect(tempRules(w)).toHaveLength(1);
    w.state.keepsRules = false;
    w.deps.process.pid++;
    w.said.length = 0;
    await w.run("secret", "database-password");
    expect(tempRules(w)).toEqual([]);
    expect(w.output()).toContain("that an earlier run left");
  });

  it("azure_client_id_prompt_says_enter_waits_for_apply", async () => {
    const w = azureWorld({ answers: { "app-name": APP, "resource-group": GROUP, "audit-retention-days": "90", tables: VALUES_SET.tables!, "sign-in-by": "administrator", "open-firewall": "yes", apply: "no" } });
    await stopped(w.run());
    const prompt = w.asked.find((p) => p.key === "client-id")!.text;
    expect(prompt).toContain("Press Enter for: none yet");
    expect(prompt).toContain("`apply` stops and prints the steps");
    expect(prompt).not.toContain("setup's own registration");
  });
});

describe("the documents", () => {
  const read = (path: string) => readFileSync(path, "utf8");

  it("azure_operating_lists_the_secret_form", () => {
    const rows = read("deploy/azure/operating.md").split("\n").filter((l) => l.startsWith("| "));
    const row = rows.find((r) => r.includes("`secret database-password`"));
    expect(row).toBeDefined();
    for (const part of ["`secret idp-client-secret`", "DATABASE-URL", "IDP-CLIENT-SECRET"]) expect(row, part).toContain(part);
  });

  it("azure_skill_says_how_to_change_a_deployment", () => {
    const skill = read("deploy/azure/claude/skills/deploy-azure/SKILL.md");
    const section = skill.slice(skill.indexOf("## Changing a Deployment"), skill.indexOf("## Removing a Deployment"));
    expect(section).toContain("npm run setup:azure -- secret idp-client-secret");
    expect(section).toMatch(/new version[^\n]*operating\.md/);
    expect(section).not.toMatch(/For a new version or a client secret, there is nothing to save/);
  });
});
