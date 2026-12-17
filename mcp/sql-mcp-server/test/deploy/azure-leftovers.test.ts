import { describe, expect, it } from "vitest";
import type { Held } from "../../deploy/azure/lib/account.js";
import { APP, GROUP, type World, azureWorld, mark, stopped } from "./azure-world.js";

// What `remove` leaves and who deals with it, and what a later plan says about parts another person holds.

const CLIENT_ID = "dddddddd-0000-4000-8000-000000000002";
const ADDRESS_OF = `https://${APP}.kindhill.westeurope.azurecontainerapps.io`;
const SETUP_FILE = `${APP}.setup.json`;
const held = (permission: string, schema: string | null = null, table: string | null = null, column: string | null = null): Held => ({ class: schema === null ? 0 : 1, state: "G", permission_name: permission, schema_name: schema, object_name: table, column_name: column });
const PLANNED_HELD = () => [held("CONNECT"), held("SELECT", "sales", "orders"), held("SELECT", "sales", "customers", "id"), held("SELECT", "sales", "customers", "name"), held("SHOWPLAN")];
const names = (w: World) => [...w.state.resources.values()].map((r) => r.name);
const lineWith = (w: World, part: string) => w.output().split("\n").find((l) => l.includes(part)) ?? "";

async function deployed(): Promise<World> {
  const w = azureWorld();
  await w.ready();
  await w.run("apply", await w.plan());
  return w;
}

/** A Deployment whose account and Sign-in another person gave, up to the plan that lists them as done. */
async function handedOver(credentials: { keyId: string; endDateTime: string; secret: string }[]): Promise<World> {
  const w = azureWorld({ answers: { "database-password": "their-password", "idp-client-secret": "their-client-secret" } });
  w.state.server.adminSid = "someone-else";
  w.state.mayCreateApps = false;
  await w.ready();
  await stopped(w.run("apply", await w.plan()));
  w.database().users.set("sqlmcp_reader", { type: "S", mark: mark(), password: "their-password", held: PLANNED_HELD() });
  w.state.registrations.set("theirs", {
    id: "theirs", appId: CLIENT_ID, displayName: "x", tags: [], web: { redirectUris: [`${ADDRESS_OF}/oauth/callback`] },
    passwordCredentials: credentials.map(({ keyId, endDateTime }) => ({ keyId, displayName: "x", endDateTime })),
    secrets: new Map(credentials.map((c) => [c.keyId, c.secret])),
  });
  w.state.servicePrincipals.add(CLIENT_ID);
  await w.run("secret", "database-password");
  await w.run("set", "client-id", CLIENT_ID);
  await w.run("secret", "idp-client-secret");
  return w;
}

describe("remove, for parts setup may not see or delete", () => {
  it("azure_remove_lists_a_resource_it_may_not_see", async () => {
    const w = await deployed();
    w.state.unseen.add(`id-${APP}`);
    const code = await w.removal();
    expect(lineWith(w, `id-${APP}`)).toMatch(/^NOT CHECKED: whether the .+ is there/);
    await w.run("remove", code);
    // The rest goes, and the one it could not see is left to whoever administers the subscription, with where it is.
    expect(names(w)).toEqual([`id-${APP}`]);
    expect([w.state.registrations.size, w.database().users.has("sqlmcp_reader")]).toEqual([0, false]);
    const left = lineWith(w, `id-${APP} could not be checked`);
    expect(left).toContain("whoever administers the subscription");
    expect(left).toContain(`resource group ${GROUP}`);
    expect(left).toContain(mark());
  });

  it("azure_remove_says_who_deletes_a_refused_resource", async () => {
    const w = await deployed();
    w.state.undeletable.add(`cae-${APP}`);
    const code = await w.removal();
    // Refused for lack of rights: not a stop, but a part left, with who deals with it.
    await w.run("remove", code);
    expect(names(w)).toEqual([`cae-${APP}`]);
    expect(w.output()).toMatch(/did not let you delete the [^\n]+cae-[^\n]+\. Ask whoever administers the subscription/);
    expect(w.files.has(SETUP_FILE)).toBe(true);
    expect(w.output()).toContain(`Kept ${SETUP_FILE}`);
    // Once they have given the right, the same code carries on, and then the setup file goes too.
    w.state.undeletable.clear();
    await w.run("remove", code);
    expect([names(w), w.files.has(SETUP_FILE)]).toEqual([[], false]);
  });

  it("azure_remove_keeps_setup_file_while_parts_are_left", async () => {
    const refusals: [string, (w: World) => void][] = [
      ["the registration", (w) => (w.state.mayDeleteApps = false)],
      ["the purge", (w) => (w.state.purgeAllowed = false)],
    ];
    for (const [what, refuse] of refusals) {
      const w = await deployed();
      refuse(w);
      const code = await w.removal();
      await w.run("remove", code);
      expect(w.files.has(SETUP_FILE), what).toBe(true);
      expect(w.output(), what).toContain(`Kept ${SETUP_FILE}`);
      expect(w.files.has(`${APP}.app.bicepparam`), what).toBe(false);
      w.state.mayDeleteApps = true;
      w.state.purgeAllowed = true;
      await w.run("remove", code);
      expect([w.state.registrations.size, w.state.deletedVaults.size, w.files.has(SETUP_FILE)], what).toEqual([0, 0, false]);
    }
  });

  it("azure_remove_goes_on_when_it_may_not_open_the_firewall", async () => {
    const w = await deployed();
    w.state.rulesRefused = true;
    const code = await w.removal();
    await w.run("remove", code);
    // The rest goes, and the account is left to a Database administrator, with why and the SQL that drops it.
    expect([names(w), w.state.registrations.size]).toEqual([[], 0]);
    expect(w.database().users.has("sqlmcp_reader")).toBe(true);
    expect(lineWith(w, "The Database account sqlmcp_reader may still be in")).toContain("did not let you add a firewall rule");
    expect(w.output()).toContain("DROP USER [sqlmcp_reader]");
    expect(w.files.has(SETUP_FILE)).toBe(true);
  });

  it("azure_remove_keeps_setup_file_for_parts_it_could_not_check", async () => {
    const w = await deployed();
    w.state.unseen.add(`id-${APP}`);
    w.state.mayReadApps = false;
    const code = await w.removal();
    await w.run("remove", code);
    // What it could not check may still be there, so the run does not call the Deployment removed, and keeps the code.
    expect(w.output()).not.toContain(`The Deployment ${APP} is removed.`);
    expect(w.files.has(SETUP_FILE)).toBe(true);
    expect(lineWith(w, `Kept ${SETUP_FILE}`)).toContain(`id-${APP}`);
    // Once they may see them again, the same code deletes them, and then the setup file.
    w.state.unseen.clear();
    w.state.mayReadApps = true;
    await w.run("remove", code);
    expect([names(w), w.state.registrations.size, w.files.has(SETUP_FILE)]).toEqual([[], 0, false]);
  });

  it("azure_remove_names_a_deleted_vault_it_may_not_see", async () => {
    const w = await deployed();
    w.state.subscriptionActions = [];
    const code = await w.removal();
    await w.run("remove", code);
    expect(w.files.has(SETUP_FILE)).toBe(true);
    // Run again, it cannot see the deleted vault: it names it, and keeps the setup file for it.
    await w.run("remove", code);
    expect(w.output()).toMatch(/could not check whether the deleted Key Vault kv-\w+ still holds its name/);
    expect(w.output()).not.toContain(`The Deployment ${APP} is removed.`);
    expect(w.files.has(SETUP_FILE)).toBe(true);
  });

  it("azure_remove_list_says_when_it_keeps_the_setup_file", async () => {
    const w = await deployed();
    w.state.unseen.add(`id-${APP}`);
    await w.removal();
    expect(lineWith(w, "- the files")).not.toContain(SETUP_FILE);
    expect(w.output()).toContain(`It keeps ${SETUP_FILE}`);
    // A firewall it opens once approved does not keep the file, unless Azure refuses the rule, which it says.
    const all = await deployed();
    await all.removal();
    expect(lineWith(all, "- the files")).toContain(SETUP_FILE);
    expect(lineWith(all, "If Azure does not let you add the firewall rule")).toContain(`keeps ${SETUP_FILE}`);
  });
});

/** Azure's answer while it is out for a moment, as the CLI passes it on: a web page. */
const OUTAGE = "ERROR: Service Unavailable(<!DOCTYPE html><html><body><h2>Our services aren't available right now</h2></body></html>)";

/** Makes the reads of a resource fail for a while once it is being deleted. */
function outage(w: World, name: string, times: number) {
  const az = w.deps.az;
  let left = times;
  w.deps.az = async (args) => {
    const polls = args[0] === "rest" && args[2] === "get" && args[4]!.includes(`/${name}?`) && [...w.state.deleting.keys()].some((id) => id.endsWith(`/${name}`));
    return polls && left-- > 0 ? { code: 1, stdout: "", stderr: OUTAGE } : az(args);
  };
}

describe("when Azure answers badly for a moment", () => {
  it("azure_waits_out_a_brief_outage", async () => {
    const w = await deployed();
    const code = await w.removal();
    outage(w, `cae-${APP}`, 3);
    // Microsoft Graph has a moment of its own.
    const fetch = w.deps.fetch;
    let graphLeft = 2;
    w.deps.fetch = (async (url: string, init?: RequestInit) =>
      url.startsWith("https://graph.microsoft.com") && init?.method === "DELETE" && graphLeft-- > 0 ? new Response("", { status: 503 }) : fetch(url, init)) as typeof globalThis.fetch;
    await w.run("remove", code);
    expect([names(w), w.state.registrations.size, w.files.has(SETUP_FILE)]).toEqual([[], 0, false]);
    expect(graphLeft).toBeLessThanOrEqual(0);
    expect(w.said.filter((t) => t.includes("is not answering properly"))).toHaveLength(2);
    expect(w.output()).not.toContain("<html>");
  });

  it("azure_long_outage_stops_one_part_not_the_rest", async () => {
    const w = await deployed();
    const code = await w.removal();
    outage(w, `cae-${APP}`, Infinity);
    const from = w.state.now;
    const message = await stopped(w.run("remove", code));
    expect(message).toContain(`cae-${APP}`);
    expect(message).toContain("run the same command again to carry on");
    expect(message).not.toContain("<html>");
    expect(w.state.now - from).toBeLessThan(10 * 60_000);
    // The rest is gone, and the setup file stays for the next run.
    expect([names(w), w.state.registrations.size, w.database().users.has("sqlmcp_reader")]).toEqual([[], 0, false]);
    expect(w.files.has(SETUP_FILE)).toBe(true);
    // Any other change is sent once, because Azure may have made it the first time.
    const once = await deployed();
    const az = once.deps.az;
    let sent = 0;
    once.deps.az = async (args) => (args[0] === "keyvault" && args[1] === "purge" ? (sent++, { code: 1, stdout: "", stderr: OUTAGE }) : az(args));
    await once.run("remove", await once.removal());
    expect(sent).toBe(1);
  });

  it("azure_reads_not_found_without_details", async () => {
    const w = await deployed();
    const code = await w.removal();
    const az = w.deps.az;
    // Some Azure services say only this, with nothing after it.
    w.deps.az = async (args) => {
      const r = await az(args);
      return r.stderr.startsWith("ERROR: Not Found(") ? { ...r, stderr: "ERROR: Not Found\n" } : r;
    };
    await w.run("remove", code);
    expect([names(w), w.state.registrations.size, w.files.has(SETUP_FILE)]).toEqual([[], 0, false]);
  });
});

describe("a later plan, for parts another person holds", () => {
  it("azure_plan_gives_no_sql_for_an_unmarked_account", async () => {
    const w = azureWorld({ answers: { "database-password": "their-password" } });
    w.state.server.adminSid = "someone-else";
    await w.ready();
    await stopped(w.run("apply", await w.plan()));
    // The administrator made an account of that name by hand, without this Deployment's mark.
    w.database().users.set("sqlmcp_reader", { type: "S", password: "their-password", held: PLANNED_HELD() });
    await w.run("secret", "database-password");
    const code = await w.plan();
    const text = w.output();
    expect(text).toContain("does not carry this Deployment's mark");
    expect(text).toContain("npm run setup:azure -- set database-account <name>");
    expect(text).not.toContain("THROW 50001");
    expect(text).not.toContain("The password stays as it is");
    const message = await stopped(w.run("apply", code));
    expect(message).toContain("set database-account <name>");
    expect(message).not.toMatch(/THROW|The password stays as it is/);
  });

  it("azure_plan_keeps_warnings_for_a_handed_over_account", async () => {
    const w = azureWorld({ answers: { "database-password": "their-password" } });
    await w.ready({ "account-by": "administrator" });
    w.database().publicGrants = [{ class: 1, schema_name: "hr", object_name: "staff" }];
    await stopped(w.run("apply", await w.plan()));
    // They made it with the planned access, and something setup does not manage.
    const extra = (permission: string): Held => ({ class: 4, state: "G", permission_name: permission, schema_name: null, object_name: null, column_name: null });
    w.database().users.set("sqlmcp_reader", { type: "S", mark: mark(), password: "their-password", held: [...PLANNED_HELD(), extra("IMPERSONATE"), extra("ALTER")] });
    await w.run("secret", "database-password");
    await w.plan();
    let text = w.output();
    expect(text).toContain("NOTE: sqlmcp_reader also holds IMPERSONATE");
    expect(text).toContain("NOTE: sqlmcp_reader also holds ALTER");
    // The query that finds them is given once.
    expect(text.split("class NOT IN (0, 1, 3)").length).toBe(2);
    expect(text).toContain("WARNING: every user of the database can already read hr.staff");
    expect(text).toContain("left out of sales.customers: email");
    // And once the account is done, the warnings stay.
    w.database().users.set("sqlmcp_reader", { type: "S", mark: mark(), password: "their-password", held: PLANNED_HELD() });
    await w.plan();
    text = w.output();
    expect(text).toContain("done: the account sqlmcp_reader signs in with exactly the planned access");
    expect(text).toContain("WARNING: every user of the database can already read hr.staff");
    expect(text).toContain("left out of sales.customers: email");
  });

  it("azure_plan_shows_expiry_of_the_secret_in_the_vault", async () => {
    // Their registration has two client secrets; the one in the vault expires first.
    const w = await handedOver([
      { keyId: "k1", endDateTime: "2027-03-01T00:00:00Z", secret: "their-client-secret" },
      { keyId: "k2", endDateTime: "2029-06-01T00:00:00Z", secret: "zzz-another-secret" },
    ]);
    await w.plan();
    const line = lineWith(w, `ID ${CLIENT_ID}`);
    expect(line).toContain("expires on 2027-03-01");
    expect(line).not.toContain("2029-06-01");
  });

  it("azure_plan_names_a_registration_that_is_gone", async () => {
    const w = await handedOver([{ keyId: "k1", endDateTime: "2028-01-01T00:00:00Z", secret: "their-client-secret" }]);
    w.state.registrations.delete("theirs");
    await w.plan();
    const text = w.output();
    expect(text).toContain(`Entra ID has no registration with the client ID ${CLIENT_ID}`);
    expect(text).not.toContain(`done: the Application (client) ID ${CLIENT_ID}`);
    expect(text).not.toContain("you may not read");
    // A client secret that is not one of theirs is not done either.
    const other = await handedOver([{ keyId: "k1", endDateTime: "2028-01-01T00:00:00Z", secret: "zzz-another-secret" }]);
    await other.plan();
    expect(other.output()).toContain("is not one of the client secrets of the registration");
    expect(other.output()).not.toContain(`done: the Application (client) ID ${CLIENT_ID}`);
  });

  it("azure_plan_says_settings_in_words_not_values", async () => {
    const first = azureWorld();
    await first.ready();
    await first.plan();
    expect(first.output()).toContain("Boundary: none, so the grants alone decide");
    const w = await deployed();
    const file = `${APP}.app.bicepparam`;
    w.files.set(file, w.files.get(file)!.replace("param rotating = false", "param rotating = true"));
    await w.plan();
    expect(w.output()).toContain("SERVER_SECRET rotation: from none to under way");
    expect(w.output()).not.toMatch(/from (true|false) to/);
  });
});
