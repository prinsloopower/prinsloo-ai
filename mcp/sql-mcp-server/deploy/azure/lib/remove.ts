import { dropAccountSql, readAccount } from "./account.js";
import { AzFailed, isForbidden, isNotFound } from "./az.js";
import { type DeletedVault, type Found, type SqlServer, deletedVault, findResources, graph, groups } from "./azure-view.js";
import { SetupStopped } from "./deps.js";
import { Door, FirewallBlocked, SignInRefused, removeLeftoverRules } from "./door.js";
import { canonical, markOf, sha256 } from "./names.js";
import { type Opened, type Registration, findDatabase, findRegistration, findServer, newRandom } from "./survey.js";
import { appPath, basePath, setupPath } from "./store.js";

type Listed = {
  mark: string;
  resources: Found[];
  deletedVault?: DeletedVault;
  registration?: Registration;
  server: SqlServer;
  database: string;
  account: string;
  accountState: "ours" | "not ours" | "absent" | "not checked";
};

/** `remove`: without a code, lists what would be deleted; with it, deletes that and nothing else. */
export async function remove(o: Opened, code?: string): Promise<void> {
  const { run, store, app, azure } = o;
  const { removal } = o.saved;
  if (code !== undefined && removal?.code !== code) {
    throw new SetupStopped(`${code} is not the code of this Deployment's latest removal, so nothing was deleted. See what would be deleted, with its code: npm run setup:azure -- remove`);
  }
  const group = o.saved.values["resource-group"];
  if (!group) throw new SetupStopped("Setup needs the Deployment's resource group to find what it made there: npm run setup:azure -- set resource-group <name>");
  const server = await findServer(o);
  await removeLeftoverRules(azure, store, app, server);
  const door = new Door(azure, store, app, server, code !== undefined);
  try {
    const listed = await list(o, door, server, group);
    if (code === undefined) {
      const random = newRandom(run);
      const next = removalCode(listed, random);
      store.update(app, (s) => (s.removal = { code: next, random, target: "", databaseRead: listed.accountState !== "not checked" }));
      run.say(`${describe(o, listed)}\n\nRemoval code: ${next}\nNothing is deleted yet. To delete exactly this: npm run setup:azure -- remove ${next}`);
      return;
    }
    // Once approved, a run that stopped part-way carries on, and what is gone by then is not a change.
    // An account `remove` could not check before the firewall was opened is checked now, and dropped only if it is marked.
    const asListed = removal!.databaseRead ? listed : { ...listed, accountState: "not checked" as const };
    if (!removal!.approved && removalCode(asListed, removal!.random) !== code) {
      throw new SetupStopped("What setup would delete has changed since that list, so nothing was deleted. See it again: npm run setup:azure -- remove");
    }
    store.update(app, (s) => {
      s.removal = { ...removal!, approved: true };
      delete s.plan;
      delete s.approved;
    });
    const left = await removeListed(o, door, listed);
    await door.close();
    for (const path of [basePath(app), appPath(app), setupPath(app)]) run.deps.files.remove(path);
    run.step(
      [
        `The Deployment ${app} is removed.`,
        ...left.map((l) => `- ${l}`),
        `- The resource group ${group}, the Database server and the Database are as they were. Setup never deletes them. If nothing else is in the resource group, you can delete it in the Azure portal.`,
        `- "Allow Azure services" is still on for ${server.name}, because something else may need it. Turn it off in the Azure portal, under Networking, if nothing does.`,
      ].join("\n"),
    );
  } finally {
    await door.close();
  }
}

const removalCode = (l: Listed, random: string) =>
  sha256(canonical([random, l.mark, l.resources.map((r) => [r.key, r.state]), l.deletedVault?.ours ?? null, l.registration?.appId ?? null, l.server.address, l.database, l.account, l.accountState])).slice(0, 12);

async function list(o: Opened, door: Door, server: SqlServer, wantedGroup: string): Promise<Listed> {
  const { azure, app } = o;
  const group = (await groups(azure)).find((g) => g.name.toLowerCase() === wantedGroup.toLowerCase())?.name ?? wantedGroup;
  const mark = markOf(o.subscription.id, group, app);
  const [resources, registration, database] = await Promise.all([findResources(azure, group, app, mark), findRegistration(azure, mark, o.saved.registration), findDatabase(o, server)]);
  const vault = resources.find((r) => r.key === "vault")!;
  const gone = vault.state === "absent" ? await deletedVault(azure, vault.name, mark) : undefined;
  const account = o.saved.values["database-account"] ?? "sqlmcp_reader";
  return {
    mark, resources, server, database, account,
    accountState: await accountState(o, door, database, account, mark),
    ...(registration ? { registration } : {}),
    ...(gone?.ours ? { deletedVault: gone } : {}),
  };
}

async function accountState(o: Opened, door: Door, database: string, account: string, mark: string): Promise<Listed["accountState"]> {
  try {
    const session = await door.connect(database, { token: await o.azure.token("https://database.windows.net/") });
    const { state } = await readAccount(session, account, mark);
    return state === "ours" ? "ours" : state === "absent" ? "absent" : "not ours";
  } catch (e) {
    if (e instanceof FirewallBlocked || e instanceof SignInRefused) return "not checked";
    throw e;
  }
}

function describe(o: Opened, l: Listed): string {
  const others = l.resources.filter((r) => r.state === "other").map((r) => `the ${r.label} ${r.name}`);
  const gone = [
    ...l.resources.filter((r) => r.state === "ours").map((r) => `the ${r.label} ${r.name}${r.key === "workspace" ? ", with its Audit records. Azure keeps it for 14 days in case you want it back" : ""}${r.key === "vault" ? ", with the secrets it holds" : ""}`),
    ...(l.deletedVault ? [`the deleted Key Vault ${l.deletedVault.name}, for good`] : []),
    ...(l.accountState === "ours" ? [`the Database account ${l.account} in ${l.database} on ${l.server.name}`] : []),
    ...(l.accountState === "not checked" ? [`the Database account ${l.account} in ${l.database} on ${l.server.name}, if setup made it. Setup could not read the Database to check; with your yes, it adds a temporary firewall rule for this computer to do so`] : []),
    ...(l.registration ? [`the Entra registration with the client ID ${l.registration.appId}. Staff members can no longer sign in`] : []),
    `the files ${[basePath(o.app), appPath(o.app), setupPath(o.app)].join(", ")}`,
  ];
  return [
    `Removing the Deployment ${o.app} deletes:`,
    ...gone.map((g) => `- ${g}`),
    ...(others.length + (l.accountState === "not ours" ? 1 : 0) > 0
      ? ["", `Left alone, because setup did not make it: ${[...others, ...(l.accountState === "not ours" ? [`the Database account ${l.account}`] : [])].join(", ")}.`]
      : []),
  ].join("\n");
}

/** Deletes each listed thing, and gives what is left for a person to do. */
async function removeListed(o: Opened, door: Door, l: Listed): Promise<string[]> {
  const { azure, run } = o;
  const left: string[] = [];
  for (const r of l.resources.filter((r) => r.state === "ours")) {
    run.step(`Deleting the ${r.label} ${r.name}`);
    try {
      await azure.command(["resource", "delete", "--ids", r.id, "--api-version", r.api]);
    } catch (e) {
      if (isNotFound(e)) continue;
      if (e instanceof AzFailed) throw new SetupStopped(`Azure did not delete the ${r.label} ${r.name}: ${run.clean(e.detail)}\nRun the same command again to carry on.`);
      throw e;
    }
  }
  const vault = l.resources.find((r) => r.key === "vault" && r.state === "ours");
  const purge = vault ? { name: vault.name, location: vault.resource!.location } : l.deletedVault;
  if (purge) {
    run.step(`Deleting the Key Vault ${purge.name} for good`);
    try {
      await azure.command(["keyvault", "purge", "--name", purge.name, "--location", purge.location]);
    } catch (e) {
      if (!isNotFound(e) && !isForbidden(e)) throw e;
      if (isForbidden(e)) left.push(`The Key Vault ${purge.name} is deleted, and Azure removes it for good 7 days on. Doing it now needs the Key Vault Contributor role on the subscription. Until then, the same app name in the same resource group recovers it.`);
    }
  }
  const sql = dropAccountSql(l.account, l.mark);
  if (l.accountState === "ours") {
    run.step(`Dropping the Database account ${l.account}`);
    const session = await door.connect(l.database, { token: await azure.token("https://database.windows.net/") });
    try {
      await session.query(sql);
    } catch (e) {
      run.check();
      left.push(`The Database did not drop the account ${l.account}: ${e instanceof Error ? e.message : String(e)}. A Database administrator can drop it in ${l.database}:\n${sql}`);
    }
  } else if (l.accountState === "not checked") {
    left.push(`The Database account ${l.account} may still be in ${l.database}: your Azure sign-in cannot open the Database. A Database administrator can drop it there:\n${sql}`);
  }
  if (l.registration) {
    run.step("Deleting the Entra registration");
    try {
      await azure.command(["rest", "--method", "delete", "--url", graph(`/applications/${l.registration.id}`)]);
    } catch (e) {
      if (!isNotFound(e)) throw e;
    }
  } else if (o.saved.values["sign-in-by"] === "administrator" || o.saved.values["client-id"]) {
    left.push(`The Entra registration${o.saved.values["client-id"] ? ` with the client ID ${o.saved.values["client-id"]}` : ""} was made by another person. Ask them to delete it, under App registrations in the Entra admin center.`);
  }
  return left;
}
