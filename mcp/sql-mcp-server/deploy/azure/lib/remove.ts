import { dropAccountSql, readAccount } from "./account.js";
import { CallFailed, isForbidden, isNotFound } from "./az.js";
import { type DeletedVault, type Found, type SqlServer, deletedVault, findResources, groups } from "./azure-view.js";
import { SetupStopped } from "./deps.js";
import { Door, FirewallBlocked, SignInRefused, removeLeftoverRules } from "./door.js";
import { canonical, markOf, sha256 } from "./names.js";
import { type Registration, findRegistration } from "./sign-in.js";
import { NotThere, type Opened, findDatabase, findServer, newRandom } from "./survey.js";
import { appPath, basePath, setupPath } from "./store.js";
import { DEFAULT_ACCOUNT } from "./values.js";

const DELETE_MS = 30 * 60_000;
const DELETE_RETRY_MS = 10_000;

type Listed = {
  mark: string;
  resources: Found[];
  deletedVault?: DeletedVault | "unseen";
  registration?: Registration;
  database: Place;
  account: string;
  accountState: AccountState;
};
/** Where the Database is: found in Azure, or only named in the values because it is gone. */
type Place = { name: string; server?: SqlServer; serverName: string };
type AccountState = { is: "ours" | "not ours" | "absent" } | { is: "not checked"; why: string };

/** `remove`: without a code, lists what would be deleted; with it, deletes that and nothing else. */
export async function remove(o: Opened, code?: string): Promise<void> {
  const { run, store, app, azure } = o;
  const { removal } = o.saved;
  if (code !== undefined && removal?.code !== code) {
    throw new SetupStopped(`${code} is not the code of this Deployment's latest removal, so nothing was deleted. See what would be deleted, with its code: npm run setup:azure -- remove`);
  }
  const group = o.saved.values["resource-group"];
  if (!group) throw new SetupStopped("Setup needs the Deployment's resource group to find what it made there: npm run setup:azure -- set resource-group <name>");
  const { database, gone } = await findPlace(o);
  const { server } = database;
  if (server) await removeLeftoverRules(azure, store, app, server);
  const door = server && new Door(azure, store, app, server, code !== undefined);
  try {
    const listed = await list(o, door, database, gone, group);
    if (code === undefined) {
      const random = newRandom(run);
      const next = removalCode(listed, random);
      store.update(app, (s) => (s.removal = { code: next, random, target: "", databaseRead: listed.accountState.is !== "not checked" }));
      run.say(`${describe(o, listed)}\n\nRemoval code: ${next}\nNothing is deleted yet. To delete exactly this: npm run setup:azure -- remove ${next}`);
      return;
    }
    // Once approved, a run that stopped part-way carries on, and what is gone by then is not a change.
    // An account `remove` could not check before the firewall was opened is checked now, and dropped only if it is marked.
    const asListed = removal!.databaseRead ? listed : { ...listed, accountState: { is: "not checked", why: "" } as const };
    if (!removal!.approved && removalCode(asListed, removal!.random) !== code) {
      throw new SetupStopped("What setup would delete has changed since that list, so nothing was deleted. See it again: npm run setup:azure -- remove");
    }
    store.update(app, (s) => {
      s.removal = { ...removal!, approved: true };
      delete s.plan;
      delete s.approved;
    });
    const left = await removeListed(o, door, listed);
    await door?.close();
    for (const path of [basePath(app), appPath(app), setupPath(app)]) run.deps.files.remove(path);
    run.step(
      [
        `The Deployment ${app} is removed.`,
        ...left.map((l) => `- ${l}`),
        `- The resource group ${group}, the Database server and the Database are as they were. Setup never deletes them. If nothing else is in the resource group, you can delete it in the Azure portal.`,
        ...(server ? [`- "Allow Azure services" is still on for ${server.name}, because something else may need it. Turn it off in the Azure portal, under Networking, if nothing does.`] : []),
      ].join("\n"),
    );
  } finally {
    await door?.close();
  }
}

const removalCode = (l: Listed, random: string) => {
  const gone = l.deletedVault === "unseen" ? "unseen" : (l.deletedVault?.ours ?? null);
  return sha256(canonical([random, l.mark, l.resources.map((r) => [r.key, r.state]), gone, l.registration?.appId ?? null, l.database.serverName, l.database.name, l.account, l.accountState.is])).slice(0, 12);
};

/** The Database's place. One that is gone, or that setup cannot reach, must not keep a Deployment running that bills. */
async function findPlace(o: Opened): Promise<{ database: Place; gone?: string }> {
  const { database: name = "the Database", "database-server": serverName = "its server" } = o.saved.values;
  let server: SqlServer | undefined;
  try {
    server = await findServer(o);
    return { database: { name: await findDatabase(o, server), server, serverName: server.name } };
  } catch (e) {
    if (!(e instanceof NotThere)) throw e;
    return { database: { name, ...(server ? { server } : {}), serverName: server?.name ?? serverName }, gone: server ? `${name} is no longer on ${server.name}` : `${serverName} is no longer in this subscription` };
  }
}

async function list(o: Opened, door: Door | undefined, database: Place, databaseGone: string | undefined, wantedGroup: string): Promise<Listed> {
  const { azure, graph, app } = o;
  const group = (await groups(azure)).find((g) => g.name.toLowerCase() === wantedGroup.toLowerCase())?.name ?? wantedGroup;
  const mark = markOf(o.subscription.id, group, app);
  const [resources, registration] = await Promise.all([findResources(azure, group, app, mark), findRegistration(graph, mark, o.saved.registration)]);
  const vault = resources.find((r) => r.key === "vault")!;
  const gone = vault.state === "absent" ? await deletedVault(azure, vault.name, mark) : undefined;
  const account = o.saved.values["database-account"] ?? DEFAULT_ACCOUNT;
  return {
    mark, resources, database, account,
    accountState: databaseGone || !door ? { is: "not checked", why: databaseGone ?? "" } : await accountState(o, door, database.name, account, mark),
    ...(registration ? { registration } : {}),
    ...(gone === "unseen" || gone?.ours ? { deletedVault: gone } : {}),
  };
}

async function accountState(o: Opened, door: Door, database: string, account: string, mark: string): Promise<AccountState> {
  try {
    const session = await door.connect(database, { token: await o.azure.token("https://database.windows.net/") });
    const { state } = await readAccount(session, account, mark);
    return { is: state === "ours" ? "ours" : state === "absent" ? "absent" : "not ours" };
  } catch (e) {
    o.run.check();
    if (!(e instanceof SetupStopped)) throw e;
    if (e instanceof FirewallBlocked) return { is: "not checked", why: "the firewall blocks this computer. With your yes, setup adds a temporary rule for it, and checks" };
    if (e instanceof SignInRefused) return { is: "not checked", why: "your Azure sign-in cannot open the Database" };
    return { is: "not checked", why: e.message.replace(/\.$/, "") };
  }
}

const whereOf = (l: Listed) => `${l.database.name} on ${l.database.serverName}`;

function describe(o: Opened, l: Listed): string {
  const others = l.resources.filter((r) => r.state === "other").map((r) => `the ${r.label} ${r.name}`);
  if (l.accountState.is === "not ours") others.push(`the Database account ${l.account}`);
  const gone = [
    ...l.resources.filter((r) => r.state === "ours").map((r) => `the ${r.label} ${r.name}${r.key === "workspace" ? ", with its Audit records. Azure keeps it for 14 days in case you want it back" : ""}${r.key === "vault" ? ", with the secrets it holds" : ""}`),
    ...(l.deletedVault && l.deletedVault !== "unseen" ? [`the deleted Key Vault ${l.deletedVault.name}, for good`] : []),
    ...(l.accountState.is === "ours" ? [`the Database account ${l.account} in ${whereOf(l)}`] : []),
    ...(l.registration ? [`the Entra registration with the client ID ${l.registration.appId}. Staff members can no longer sign in`] : []),
    `the files ${[basePath(o.app), appPath(o.app), setupPath(o.app)].join(", ")}`,
  ];
  return [
    `Removing the Deployment ${o.app} deletes:`,
    ...gone.map((g) => `- ${g}`),
    ...(l.accountState.is === "not checked" ? ["", `NOT CHECKED: whether the Database account ${l.account} is in ${whereOf(l)}: ${l.accountState.why}. If setup can check it then, it drops the account it made; if not, it prints the SQL that does.`] : []),
    ...(l.deletedVault === "unseen" ? ["", `NOT CHECKED: whether the Key Vault was deleted earlier and still holds its name, because seeing that needs a right on the subscription.`] : []),
    ...(others.length > 0 ? ["", `Left alone, because setup did not make it: ${others.join(", ")}.`] : []),
  ].join("\n");
}

/** Deletes one resource and waits until it is gone. Through `az rest`, because `az resource delete` leaves out Azure's reason for refusing. */
async function deleteResource(o: Opened, r: Found): Promise<void> {
  const { azure, run } = o;
  const url = `${r.id}?api-version=${r.api}`;
  try {
    await azure.delete(url);
  } catch (e) {
    if (isNotFound(e)) return;
    if (e instanceof CallFailed) throw new SetupStopped(`Azure did not delete the ${r.label} ${r.name}: ${run.clean(e.detail)}\nDeal with what it names, then run the same command again to carry on.`);
    throw e;
  }
  for (const until = run.deps.now() + DELETE_MS; await azure.get(url); ) {
    if (run.deps.now() >= until) throw new SetupStopped(`Azure accepted the deletion of the ${r.label} ${r.name}, but it is still there after 30 minutes. Its Activity log in the Azure portal says why. Then run the same command again to carry on.`);
    await run.wait(DELETE_RETRY_MS);
  }
}

/** Deletes each listed thing, and gives what is left for a person to do. */
async function removeListed(o: Opened, door: Door | undefined, l: Listed): Promise<string[]> {
  const { azure, graph, run } = o;
  const left: string[] = [];
  for (const r of l.resources.filter((r) => r.state === "ours")) {
    run.step(`Deleting the ${r.label} ${r.name}`);
    await deleteResource(o, r);
  }
  const vault = l.resources.find((r) => r.key === "vault" && r.state === "ours");
  const purge = vault ? { name: vault.name, location: vault.resource!.location } : l.deletedVault === "unseen" ? undefined : l.deletedVault;
  if (purge) {
    run.step(`Deleting the Key Vault ${purge.name} for good`);
    try {
      await azure.command(["keyvault", "purge", "--name", purge.name, "--location", purge.location]);
    } catch (e) {
      if (!(e instanceof CallFailed)) throw e;
      // It no longer runs or bills, so it does not hold back the rest.
      if (!isNotFound(e)) {
        const why = isForbidden(e) ? "Doing it now needs the Key Vault Contributor role on the subscription." : `Azure did not do it now: ${run.clean(e.detail)}`;
        left.push(
          `The Key Vault ${purge.name} is deleted, and Azure removes it for good 7 days on. ${why} ` +
            `Until then, deploying again under the same app name in the same resource group recovers it, if you may see deleted vaults there; if not, choose another app name.`,
        );
      }
    }
  }
  const sql = dropAccountSql(l.account, l.mark);
  if (l.accountState.is === "ours") {
    run.step(`Dropping the Database account ${l.account}`);
    try {
      const session = await door!.connect(l.database.name, { token: await azure.token("https://database.windows.net/") });
      await session.query(sql);
    } catch (e) {
      run.check();
      left.push(`The Database did not drop the account ${l.account}: ${(e instanceof Error ? e.message : String(e)).replace(/\.?$/, ".")} A Database administrator can drop it in ${whereOf(l)}:\n${sql}`);
    }
  } else if (l.accountState.is === "not checked") {
    left.push(`The Database account ${l.account} may still be in ${whereOf(l)}, which setup could not check: ${l.accountState.why}. If it is, a Database administrator can drop it there:\n${sql}`);
  }
  if (l.registration) {
    run.step("Deleting the Entra registration");
    try {
      await graph.send("DELETE", `/applications/${l.registration.id}`);
    } catch (e) {
      if (!isNotFound(e)) throw e;
    }
  }
  if (o.saved.values["sign-in-by"] === "administrator" || (!l.registration && o.saved.values["client-id"])) {
    left.push(`The Entra registration${o.saved.values["client-id"] ? ` with the client ID ${o.saved.values["client-id"]}` : ""} was made by another person. Ask them to delete it, under App registrations in the Entra admin center.`);
  }
  return left;
}
