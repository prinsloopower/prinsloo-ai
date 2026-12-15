import { type DatabaseView, matchTables, readDatabase } from "./account.js";
import { Azure } from "./az.js";
import {
  type DeletedVault, type Found, type SqlServer, type Subscription, allowsAzureServices, databases, deletedVault, findResources, groups, isDatabaseAdmin, mayRegister, missingProviders, myId,
  sqlServers, subscriptions,
} from "./azure-view.js";
import { type Run, SetupStopped } from "./deps.js";
import { DATABASE_RESOURCE, type Door, FirewallBlocked, SignInRefused } from "./door.js";
import { Graph } from "./graph.js";
import { canonical, markOf, sha256 } from "./names.js";
import { type Kept, keptSettings } from "./parameters.js";
import { type Registration, findRegistration, registrationIfSeen } from "./sign-in.js";
import { type Saved, Store } from "./store.js";
import { type Chosen, DEFAULT_ACCOUNT, DEFAULT_ROW_LIMIT, type ValueName, parseTables, valueNamed } from "./values.js";

/** One Deployment, its saved values and its subscription: what every form that looks at Azure starts from. */
export type Opened = { run: Run; store: Store; app: string; saved: Saved; azure: Azure; graph: Graph; subscription: Subscription };

const command = (form: string) => `npm run setup:azure -- ${form}`;

export async function openDeployment(run: Run): Promise<Opened> {
  const store = new Store(run.deps.files);
  const { app, saved } = store.require();
  const all = await subscriptions(new Azure(run));
  const subscription = saved.values.subscription ? all.find((s) => s.id === saved.values.subscription) : all.length === 1 ? all[0] : undefined;
  if (!subscription) {
    throw new SetupStopped(
      saved.values.subscription
        ? `Your Azure sign-in does not reach the subscription ${saved.values.subscription}. Run az login with the right account, or set another: ${command("set subscription <id>")}`
        : `Your Azure sign-in reaches several subscriptions. Choose one: ${command("set subscription <id>")}\n${all.map((s) => `  ${s.id}  ${s.name}`).join("\n")}`,
    );
  }
  const azure = new Azure(run, subscription.id);
  return { run, store, app, saved, azure, graph: new Graph(azure), subscription };
}

/** The Database server or the Database is gone, which is not the same as not being chosen yet. */
export class NotThere extends SetupStopped {}

/** The Database server: the one named, or the only one there is. */
export async function findServer(o: Opened): Promise<SqlServer> {
  const all = await sqlServers(o.azure);
  const wanted = o.saved.values["database-server"];
  const server = wanted ? all.find((s) => s.name.toLowerCase() === wanted) : all.length === 1 ? all[0] : undefined;
  if (server) return server;
  const list = all.map((s) => `  ${s.name}`).join("\n");
  if (all.length === 0) throw new NotThere(`There is no Azure SQL server in the subscription ${o.subscription.name}. Set the subscription that holds it: ${command("set subscription <id>")}`);
  throw new (wanted ? NotThere : SetupStopped)(`${wanted ? `There is no SQL server ${wanted} in this subscription.` : "There are several SQL servers in this subscription."} Choose one: ${command("set database-server <name>")}\n${list}`);
}

export async function findDatabase(o: Opened, server: SqlServer): Promise<string> {
  const all = await databases(o.azure, server);
  const wanted = o.saved.values.database;
  const database = wanted ? all.find((d) => d.toLowerCase() === wanted.toLowerCase()) : all.length === 1 ? all[0] : undefined;
  if (database) return database;
  throw new (wanted || all.length === 0 ? NotThere : SetupStopped)(`${wanted ? `There is no database ${wanted} on ${server.name}.` : `Choose a database on ${server.name}.`} Set it: ${command("set database <name>")}\n${all.map((d) => `  ${d}`).join("\n")}`);
}

/** What the Deployment will be. Its digest is the half of a plan's code that a resumed `apply` checks. */
export type Target = {
  mark: string;
  app: string;
  subscription: string;
  tenant: string;
  operator: string;
  group: string;
  location: string;
  server: string;
  database: string;
  account: string;
  accountBy: "setup" | "administrator";
  signInBy: "setup" | "administrator";
  tables: Chosen[];
  boundary: string;
  rowLimit: string;
  retentionDays: number;
  kept: Kept;
  version: string;
  imageTag: string;
};

/** Azure and the Database as they are, beside the Deployment the values describe. */
export type Survey = {
  target: Target;
  server: SqlServer;
  groupExists: boolean;
  providers: { missing: string[]; unseen: string[] };
  resources: Found[];
  deletedVault?: DeletedVault | "unseen";
  allowsAzure: boolean;
  /** The one setup made, whoever registers Sign-in now. */
  registration?: Registration;
  database: DatabaseView | { unread: string };
};

const releaseOf = (run: Run) => JSON.parse(run.deps.files.read("deploy/azure/release.json")!) as { version: string; imageTag: string };

const REQUIRED: ValueName[] = ["resource-group", "audit-retention-days", "tables"];

/**
 * Reads everything a plan depends on. Where the door may open the firewall, that rule is all it changes. `read` says whether the Database must be
 * read, may stay unread, or is left alone because the plan being applied could not read it either.
 */
export async function survey(o: Opened, door: Door, read: "must" | "try" | "no"): Promise<Survey> {
  const { values } = o.saved;
  const missing = REQUIRED.filter((name) => values[name] === undefined);
  if (missing.length > 0) {
    throw new SetupStopped(`These values are still needed:\n${missing.map((n) => `  ${n}: ${valueNamed(n)!.purpose}. ${valueNamed(n)!.source}.`).join("\n")}\nSet each one with ${command("set <name> <value>")}`);
  }
  const { azure, graph, run, app } = o;
  const server = door.server;
  const wantedGroup = values["resource-group"]!;
  const [database, allGroups, operator, providers, allowsAzure] = await Promise.all([findDatabase(o, server), groups(azure), myId(graph), missingProviders(azure), allowsAzureServices(azure, server)]);
  const existing = allGroups.find((g) => g.name.toLowerCase() === wantedGroup.toLowerCase());
  const group = existing?.name ?? wantedGroup;
  const mark = markOf(o.subscription.id, group, app);
  const [resources, accountBy, signInBy] = await Promise.all([
    findResources(azure, group, app, mark),
    values["account-by"] ?? isDatabaseAdmin(graph, server, operator).then((yes) => (yes ? "setup" : "administrator")),
    values["sign-in-by"] ?? mayRegister(graph).then((yes) => (yes ? "setup" : "administrator")),
  ]);
  const vault = resources.find((r) => r.key === "vault")!;
  const [gone, registration] = await Promise.all([
    vault.state === "absent" ? deletedVault(azure, vault.name, mark) : undefined,
    (signInBy === "setup" ? findRegistration : registrationIfSeen)(graph, mark, o.saved.registration),
  ]);
  const account = values["database-account"] ?? DEFAULT_ACCOUNT;
  const view = await readView(o, door, database, account, mark, accountBy === "setup" && read === "try" ? "must" : read);
  const chosen = parseTables(values.tables!);
  const release = releaseOf(run);
  return {
    target: {
      mark, app, operator, group, database, account, ...release,
      subscription: o.subscription.id,
      tenant: o.subscription.tenantId,
      location: (existing?.location ?? values.region ?? server.location).toLowerCase(),
      server: server.address,
      accountBy: accountBy as Target["accountBy"],
      signInBy: signInBy as Target["signInBy"],
      tables: "unread" in view ? chosen : matchTables(chosen, view.tables),
      boundary: values.boundary ?? "",
      rowLimit: values["row-limit"] ?? DEFAULT_ROW_LIMIT,
      retentionDays: Number(values["audit-retention-days"]),
      kept: keptSettings(run.deps.files, app, resources.find((r) => r.key === "app" && r.state === "ours")?.resource),
    },
    server,
    groupExists: existing !== undefined,
    providers,
    resources,
    ...(gone ? { deletedVault: gone } : {}),
    allowsAzure,
    ...(registration ? { registration } : {}),
    database: view,
  };
}

async function readView(o: Opened, door: Door, database: string, account: string, mark: string, read: "must" | "try" | "no"): Promise<Survey["database"]> {
  if (read === "no") return { unread: "this plan was made without reading the Database" };
  try {
    const session = await door.connect(database, { token: await o.azure.token(DATABASE_RESOURCE) });
    return await readDatabase(session, account, mark);
  } catch (e) {
    if (e instanceof SignInRefused) {
      if (read === "try") return { unread: "your Azure sign-in cannot open the Database" };
      throw new SetupStopped(
        `${e.message} Setup uses your own Azure sign-in, which must be the server's Microsoft Entra administrator or in the group that is. ` +
          `The setting is in the Azure portal, on that SQL server, under Microsoft Entra ID. If a Database administrator will make the account instead: ${command("set account-by administrator")}`,
      );
    }
    if (e instanceof FirewallBlocked && read === "try") return { unread: "the firewall blocks this computer; with open-firewall after the command, setup would try" };
    throw e;
  }
}

/** Anything under a name setup needs that does not carry this Deployment's mark: setup never takes it over. */
export function refuseOthers(s: Survey): void {
  const others = s.resources.filter((r) => r.state === "other").map((r) => `the ${r.label} ${r.name}`);
  const { account, app, group } = s.target;
  if (others.length > 0) {
    throw new SetupStopped(`The resource group ${group} already has ${others.join(", ")}, which setup did not make for this Deployment, so nothing was changed. Choose another name: ${command("set app-name <name>")}`);
  }
  if (s.deletedVault && s.deletedVault !== "unseen" && !s.deletedVault.ours) {
    throw new SetupStopped(`A deleted vault named ${s.deletedVault.name} still holds the name the Deployment ${app} needs, and setup did not make it. Choose another name with ${command("set app-name <name>")}, or have it purged in the Azure portal under Key vaults, Manage deleted vaults.`);
  }
  if (!("unread" in s.database) && s.database.account.state === "unmarked") {
    throw new SetupStopped(`The Database already has an account ${account} that setup did not make for this Deployment, so nothing was changed. Choose another name: ${command("set database-account <name>")}`);
  }
  if (s.server.entraOnly) {
    throw new SetupStopped(
      `The Database server ${s.server.name} accepts Microsoft Entra sign-in only, so the Database account, which signs in with a password, cannot use it. ` +
        `The setting is in the Azure portal, on that SQL server, under Microsoft Entra ID, "Support only Microsoft Entra authentication for this server". It changes how everyone signs in to the server, so setup never changes it.`,
    );
  }
}

/** The state a plan was made against, as plain data. */
function startingState(s: Survey) {
  const appResource = s.resources.find((r) => r.key === "app" && r.state === "ours")?.resource;
  const { database } = s;
  return {
    group: s.groupExists,
    providers: s.providers,
    resources: s.resources.map((r) => [r.key, r.state]),
    deletedVault: s.deletedVault === "unseen" ? "unseen" : s.deletedVault !== undefined,
    allowsAzure: s.allowsAzure,
    registration: s.registration?.appId ?? null,
    running: appResource ? (appResource.properties.template ?? null) : null,
    database:
      "unread" in database
        ? null
        : { account: database.account, publicReads: database.publicReads, columns: s.target.tables.map((t) => database.tables.find((d) => d.schema === t.schema && d.table === t.table)) },
  };
}

export const targetDigest = (s: Survey) => sha256(canonical(s.target));
/** The plan's code: what the Deployment will be, what was there when it was planned, and a value new to each plan. */
export const planCode = (s: Survey, random: string) => sha256(canonical([random, targetDigest(s), startingState(s)])).slice(0, 12);
export const newRandom = (run: Run) => Buffer.from(run.deps.randomBytes(16)).toString("hex");
