import { dropAccountSql, readAccount } from "./account.js";
import { CallFailed, Outage, isForbidden, isNotFound } from "./az.js";
import { type DeletedVault, type Found, type FoundOrUnseen, PURGE_WHERE, type SqlServer, VAULT_KEPT_DAYS, deletedVault, findResourcesOrUnseen, groups } from "./azure-view.js";
import { SetupStopped } from "./deps.js";
import { DATABASE_RESOURCE, Door, FirewallBlocked, SignInRefused, removeLeftoverRules } from "./door.js";
import { MARK, canonical, markOf, registrationTag, sha256 } from "./names.js";
import { type Registration, registrationOrUnseen } from "./sign-in.js";
import { NotThere, type Opened, findDatabase, findServer, newRandom } from "./survey.js";
import { appPath, basePath, setupPath } from "./store.js";
import { DEFAULT_ACCOUNT } from "./values.js";

const DELETE_MS = 30 * 60_000;
const DELETE_RETRY_MS = 10_000;
/** What happens to a deleted Key Vault that nobody purges. */
const FOR_GOOD = `Azure removes it for good ${VAULT_KEPT_DAYS} days on`;

type Listed = {
  mark: string;
  group: string;
  resources: FoundOrUnseen[];
  deletedVault?: DeletedVault | "unseen";
  registration?: Registration | "unseen";
  database: Place;
  account: string;
  accountState: AccountState;
};
/** Where the Database is: found in Azure, or only named in the values because setup cannot find it. */
type Place = { name: string; server?: SqlServer; serverName: string };
/**
 * "not checked" with `accountGone` when the account went with its Database, and with `untilOpened` when the firewall
 * blocked the list: the approved run adds a rule and checks, unless Azure refuses the rule.
 */
type AccountState = { is: "ours" | "not ours" | "absent" } | { is: "not checked"; why: string; accountGone?: true; untilOpened?: true };

/** `remove`: without a code, lists what would be deleted; with it, deletes that and nothing else. */
export async function remove(o: Opened, code?: string): Promise<void> {
  const { run, store, app, azure } = o;
  const { removal } = o.saved;
  if (code !== undefined && removal?.code !== code) {
    throw new SetupStopped(`${code} is not the code of this Deployment's latest removal, so nothing was deleted. See what would be deleted, with its code: npm run setup:azure -- remove`);
  }
  const group = o.saved.values["resource-group"];
  if (!group) throw new SetupStopped("Setup needs the Deployment's resource group to find what it made there: npm run setup:azure -- set resource-group <name>");
  const { database, unreached } = await findPlace(o);
  const { server } = database;
  if (server) await removeLeftoverRules(azure, store, app, server);
  const door = server && new Door(azure, store, app, server, code !== undefined);
  try {
    const listed = await list(o, door, database, unreached, group);
    if (code === undefined) {
      const random = newRandom(run);
      const next = removalCode(listed, random);
      store.update(app, (s) => (s.removal = { code: next, random, databaseRead: listed.accountState.is !== "not checked" }));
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
    const { left, stuck, remains, unchecked } = await removeListed(o, door, listed);
    await door?.close();
    for (const path of [basePath(app), appPath(app)]) run.deps.files.remove(path);
    // The setup file holds the approved code, which carries on with what is left, so it stays until all setup made is known to be gone.
    const rule = store.read(app)?.openRule;
    const kept = [...remains, ...(rule ? [`the temporary firewall rule ${rule.name} on ${rule.server}, which the next run of setup removes`] : [])];
    const why = [
      ...(kept.length > 0 ? [`not everything setup made is gone yet: ${kept.join("; ")}`] : []),
      ...(unchecked.length > 0 ? [`setup could not check whether ${unchecked.join(", ")} ${unchecked.length === 1 ? "is" : "are"} gone`] : []),
    ];
    if (stuck.length === 0 && why.length === 0) run.deps.files.remove(setupPath(app));
    const others = [
      ...left.map((l) => `- ${l}`),
      `- The resource group ${group}, the Database server and the Database are as they were. Setup never deletes them. If nothing else is in the resource group, you can delete it in the Azure portal.`,
      ...(server ? [`- "Allow Azure services" is still on for ${server.name}, because something else may need it. Turn it off in the Azure portal, under Networking, if nothing does.`] : []),
    ];
    if (stuck.length > 0) {
      throw new SetupStopped([`Setup deleted what it could of the Deployment ${app}. Not everything is gone yet:`, ...stuck.map((s) => `- ${s}`), "Deal with what each names, then run the same command again to carry on.", "", "Left for you or another person:", ...others].join("\n"));
    }
    run.step(
      [
        why.length > 0 ? `The Deployment ${app} is removed, apart from what is listed below.` : `The Deployment ${app} is removed.`,
        ...others,
        ...(why.length > 0
          ? [
              `- Kept ${setupPath(app)}, because ${why.join(", and ")}. Once it is, run this command again, and it deletes the file.` +
                (unchecked.length > 0 ? " If you still may not see a part then, delete the file yourself once you know it is gone." : ""),
            ]
          : []),
      ].join("\n"),
    );
  } finally {
    await door?.close();
  }
}

const removalCode = (l: Listed, random: string) => {
  const gone = l.deletedVault === "unseen" ? "unseen" : (l.deletedVault?.ours ?? null);
  const registration = l.registration === "unseen" ? "unseen" : (l.registration?.appId ?? null);
  return sha256(canonical([random, l.mark, l.resources.map((r) => [r.key, r.state]), gone, registration, l.database.serverName, l.database.name, l.account, l.accountState.is])).slice(0, 12);
};

/** Why setup cannot reach the Database, and whether its account is surely gone with it. */
type Unreached = { why: string; accountGone: boolean };

/** The Database's place. One that is gone, or that setup cannot reach, must not keep a Deployment running that bills. */
async function findPlace(o: Opened): Promise<{ database: Place; unreached?: Unreached }> {
  const { database: name = "the Database", "database-server": serverName = "its server" } = o.saved.values;
  let server: SqlServer | undefined;
  try {
    server = await findServer(o);
    return { database: { name: await findDatabase(o, server), server, serverName: server.name } };
  } catch (e) {
    if (!(e instanceof NotThere)) throw e;
    return {
      database: { name, ...(server ? { server } : {}), serverName: server?.name ?? serverName },
      unreached: server ? { why: `${name} is no longer on ${server.name}`, accountGone: true } : { why: `${serverName} is not in this subscription, or you may no longer see it`, accountGone: false },
    };
  }
}

async function list(o: Opened, door: Door | undefined, database: Place, unreached: Unreached | undefined, wantedGroup: string): Promise<Listed> {
  const { azure, graph, app } = o;
  const group = (await groups(azure)).find((g) => g.name.toLowerCase() === wantedGroup.toLowerCase())?.name ?? wantedGroup;
  const mark = markOf(o.subscription.id, group, app);
  const [resources, registration] = await Promise.all([findResourcesOrUnseen(azure, group, app, mark), registrationOrUnseen(graph, mark, o.saved.registration)]);
  const vault = resources.find((r) => r.key === "vault")!;
  const gone = vault.state === "absent" ? await deletedVault(azure, vault.name, mark) : undefined;
  const account = o.saved.values["database-account"] ?? DEFAULT_ACCOUNT;
  return {
    mark, group, resources, database, account,
    accountState: unreached
      ? { is: "not checked", why: unreached.why, ...(unreached.accountGone ? { accountGone: true as const } : {}) }
      : !door
        ? { is: "not checked", why: "" }
        : await accountState(o, door, database.name, account, mark),
    ...(registration ? { registration } : {}),
    ...(gone === "unseen" || gone?.ours ? { deletedVault: gone } : {}),
  };
}

async function accountState(o: Opened, door: Door, database: string, account: string, mark: string): Promise<AccountState> {
  try {
    const session = await door.connect(database, { token: await o.azure.token(DATABASE_RESOURCE) });
    const { state } = await readAccount(session, account, mark);
    return { is: state === "ours" ? "ours" : state === "absent" ? "absent" : "not ours" };
  } catch (e) {
    o.run.check();
    if (!(e instanceof SetupStopped)) throw e;
    if (e instanceof FirewallBlocked) return { is: "not checked", why: "the firewall blocks this computer. With your yes, setup adds a temporary rule for it, and checks", untilOpened: true };
    if (e instanceof SignInRefused) return { is: "not checked", why: "your Azure sign-in cannot open the Database" };
    return { is: "not checked", why: e.message.replace(/\.$/, "") };
  }
}

const whereOf = (l: Listed) => `${l.database.name} on ${l.database.serverName}`;
const vaultName = (l: Listed) => l.resources.find((r) => r.key === "vault")!.name;

/** The parts setup cannot check, which may be left and so keep the setup file. An account behind a firewall the approved run opens is checked then. */
const uncheckedParts = (l: Listed) => [
  ...l.resources.filter((r) => r.state === "unseen").map((r) => `the ${r.label} ${r.name}`),
  ...(l.deletedVault === "unseen" ? [`the deleted Key Vault ${vaultName(l)}`] : []),
  ...(l.accountState.is === "not checked" && !l.accountState.accountGone && !l.accountState.untilOpened ? [`the Database account ${l.account}`] : []),
  ...(l.registration === "unseen" ? ["the Entra registration setup made"] : []),
];
const mayBeLeft = (l: Listed) => uncheckedParts(l).length > 0;

function describe(o: Opened, l: Listed): string {
  const others = l.resources.filter((r) => r.state === "other").map((r) => `the ${r.label} ${r.name}`);
  if (l.accountState.is === "not ours") others.push(`the Database account ${l.account}`);
  const gone = [
    ...l.resources.filter((r) => r.state === "ours").map((r) => `the ${r.label} ${r.name}${r.key === "workspace" ? ", with its Audit records. Azure keeps it for 14 days in case you want it back" : ""}${r.key === "vault" ? ", with the secrets it holds" : ""}`),
    ...(l.deletedVault && l.deletedVault !== "unseen" ? [`the deleted Key Vault ${l.deletedVault.name}, for good`] : []),
    ...(l.accountState.is === "ours" ? [`the Database account ${l.account} in ${whereOf(l)}`] : []),
    ...(l.registration && l.registration !== "unseen" ? [`the Entra registration with the client ID ${l.registration.appId}. Staff members can no longer sign in`] : []),
    `the files ${[basePath(o.app), appPath(o.app), ...(mayBeLeft(l) ? [] : [setupPath(o.app)])].join(", ")}`,
  ];
  return [
    `Removing the Deployment ${o.app} deletes:`,
    ...gone.map((g) => `- ${g}`),
    ...(mayBeLeft(l) ? [`It keeps ${setupPath(o.app)} while a part below that is NOT CHECKED may be there, so that running \`remove\` again carries on.`] : []),
    ...(l.accountState.is === "not checked" ? ["", `NOT CHECKED: whether the Database account ${l.account} is in ${whereOf(l)}: ${l.accountState.why}. If setup can check it then, it drops the account it made; if not, it prints the SQL that does.`] : []),
    ...(l.accountState.is === "not checked" && l.accountState.untilOpened
      ? [`If Azure does not let you add the firewall rule, setup cannot check the Database account either, and keeps ${setupPath(o.app)} for it.`]
      : []),
    ...l.resources.filter((r) => r.state === "unseen").flatMap((r) => ["", `NOT CHECKED: whether the ${r.label} ${r.name} is there, because you may not see it. Setup cannot delete it, and says who can.`]),
    ...(l.deletedVault === "unseen" ? ["", `NOT CHECKED: whether the Key Vault ${vaultName(l)} was deleted earlier and still holds its name, because seeing that needs a right on the subscription.`] : []),
    ...(l.registration === "unseen" ? ["", `NOT CHECKED: whether the Entra registration setup made is there, because you may not see registrations in Entra ID. Setup cannot delete it, and says who can.`] : []),
    ...(others.length > 0 ? ["", `Left alone, because setup did not make it: ${others.join(", ")}.`] : []),
  ].join("\n");
}

/**
 * Deletes one resource and waits until it is gone. Through `az rest`, because `az resource delete` leaves out Azure's reason for refusing.
 * A refusal for lack of rights is thrown as Azure gave it; any other names the resource and why it is still there,
 * or, after an outage, that it may be.
 */
async function deleteResource(o: Opened, r: Found, until: number): Promise<void> {
  const { azure, run } = o;
  const url = `${r.id}?api-version=${r.api}`;
  try {
    try {
      await azure.delete(url);
    } catch (e) {
      if (isNotFound(e)) return;
      if (isForbidden(e) || e instanceof Outage) throw e;
      if (e instanceof CallFailed) throw new SetupStopped(`Azure did not delete the ${r.label} ${r.name}: ${run.clean(e.detail)}`);
      throw e;
    }
    while (await azure.get(url)) {
      if (run.deps.now() >= until) throw new SetupStopped(`Azure accepted the deletion of the ${r.label} ${r.name}, but it is still there after 30 minutes. Its Activity log in the Azure portal says why.`);
      await run.wait(DELETE_RETRY_MS);
    }
  } catch (e) {
    if (e instanceof Outage) throw new SetupStopped(`The ${r.label} ${r.name} may still be there: ${e.brief}`);
    throw e;
  }
}

/**
 * Deletes each listed thing. A part setup may not delete never stops the others: `left` is what is for a person
 * to do, `stuck` what setup itself could not delete yet, which running it again carries on with, `remains`
 * names each thing setup made that is still there, and `unchecked` each it could not check.
 */
async function removeListed(o: Opened, door: Door | undefined, l: Listed): Promise<{ left: string[]; stuck: string[]; remains: string[]; unchecked: string[] }> {
  const { azure, graph, run } = o;
  const left: string[] = [];
  const stuck: string[] = [];
  const remains: string[] = [];
  const unchecked = uncheckedParts(l);
  const failed = new Set<string>();
  const askThem = (start: "Ask" | "ask") => `${start} whoever administers the subscription to delete it in the Azure portal, in the resource group ${l.group}`;
  const ours = l.resources.filter((r): r is Found => r.state === "ours");
  // One limit for them all, so a removal that Azure never finishes is reported within 30 minutes.
  const until = run.deps.now() + DELETE_MS;
  for (const r of ours) {
    run.step(`Deleting the ${r.label} ${r.name}`);
    try {
      await deleteResource(o, r, until);
    } catch (e) {
      run.check();
      failed.add(r.key);
      if (isForbidden(e)) {
        remains.push(`the ${r.label} ${r.name}`);
        left.push(`Azure did not let you delete the ${r.label} ${r.name}. ${askThem("Ask")}, or to give you the right to, and run the same command again.`);
      } else if (e instanceof SetupStopped) {
        stuck.push(e.message);
      } else throw e;
    }
  }
  for (const r of l.resources.filter((r) => r.state === "unseen")) {
    left.push(`The ${r.label} ${r.name} could not be checked, because you may not see it. If it is there, ${askThem("ask")}. Setup made it with the tag ${MARK} set to ${l.mark}.`);
  }
  if (l.deletedVault === "unseen") {
    left.push(
      `Setup could not check whether the deleted Key Vault ${vaultName(l)} still holds its name, because seeing deleted vaults needs a right on the subscription. ` +
        `If it does, it goes by itself: ${FOR_GOOD}, counting from when it was deleted. Whoever administers the subscription can purge it sooner, ${PURGE_WHERE}. ` +
        `Until it is gone, deploy again in this resource group under another app name.`,
    );
  }
  const vault = ours.find((r) => r.key === "vault" && !failed.has(r.key));
  const purge = vault ? { name: vault.name, location: vault.resource!.location } : l.deletedVault === "unseen" || failed.has("vault") ? undefined : l.deletedVault;
  if (purge) {
    run.step(`Deleting the Key Vault ${purge.name} for good`);
    try {
      await azure.command(["keyvault", "purge", "--name", purge.name, "--location", purge.location]);
    } catch (e) {
      if (!(e instanceof CallFailed)) throw e;
      // It no longer runs or bills, so it does not hold back the rest.
      if (!isNotFound(e)) {
        remains.push(`the deleted Key Vault ${purge.name}`);
        const why = isForbidden(e)
          ? `Doing it now needs the Key Vault Contributor role on the subscription: ask whoever administers the subscription to purge it, ${PURGE_WHERE}, or to give you that role, and run the same command again.`
          : `Azure did not do it now: ${run.clean(e.detail)}`;
        left.push(
          `The Key Vault ${purge.name} is deleted. ${FOR_GOOD}. ${why} ` +
            `Until then, deploying again under the same app name in the same resource group recovers it, if you may see deleted vaults there; if not, choose another app name.`,
        );
      }
    }
  }
  const sql = dropAccountSql(l.account, l.mark);
  if (l.accountState.is === "ours") {
    run.step(`Dropping the Database account ${l.account}`);
    try {
      const session = await door!.connect(l.database.name, { token: await azure.token(DATABASE_RESOURCE) });
      await session.query(sql);
    } catch (e) {
      run.check();
      remains.push(`the Database account ${l.account}`);
      left.push(`The Database did not drop the account ${l.account}: ${(e instanceof Error ? e.message : String(e)).replace(/\.?$/, ".")} A Database administrator can drop it in ${whereOf(l)}:\n${sql}`);
    }
  } else if (l.accountState.is === "not checked") {
    left.push(`The Database account ${l.account} may still be in ${whereOf(l)}, which setup could not check: ${l.accountState.why}. If it is, a Database administrator can drop it there:\n${sql}`);
  }
  const steps = "Ask whoever administers Entra ID to delete it, in the Entra admin center under App registrations.";
  if (l.registration === "unseen") {
    const known = o.saved.registration?.clientId;
    left.push(`The Entra registration setup made could not be checked, because you may not see registrations in Entra ID. ${steps} It is named ${o.app}${known ? `, with the client ID ${known}` : ""}, and carries the tag ${registrationTag(l.mark)}.`);
  } else if (l.registration) {
    run.step("Deleting the Entra registration");
    try {
      await graph.send("DELETE", `/applications/${l.registration.id}`);
    } catch (e) {
      run.check();
      if (isForbidden(e)) {
        remains.push(`the Entra registration with the client ID ${l.registration.appId}`);
        left.push(`Entra ID did not let you delete the registration with the client ID ${l.registration.appId}. ${steps}`);
      }
      else if (e instanceof SetupStopped) stuck.push(`The Entra registration with the client ID ${l.registration.appId} may still be there: ${e.message}`);
      else if (e instanceof CallFailed && !isNotFound(e)) stuck.push(`The Entra registration with the client ID ${l.registration.appId} is still there: ${run.clean(e.detail)}`);
      else if (!isNotFound(e)) throw e;
    }
  }
  const theirs = o.saved.values["client-id"];
  if (theirs && (l.registration === undefined || (l.registration !== "unseen" && l.registration.appId !== theirs))) {
    left.push(`The Entra registration with the client ID ${theirs} was made by another person. Ask them to delete it, under App registrations in the Entra admin center.`);
  }
  return { left, stuck, remains, unchecked };
}
