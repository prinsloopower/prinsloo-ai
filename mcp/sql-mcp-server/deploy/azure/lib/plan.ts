import { type Account, type CatalogTable, accountChange, accountSql, anyAccountSql, dropAccountSql, quoteName, readAccount, readCatalog } from "./account.js";
import { isForbidden } from "./az.js";
import type { Resource } from "./azure-view.js";
import { SetupStopped } from "./deps.js";
import { Door, SignInRefused, removeLeftoverRules } from "./door.js";
import { isCustom, runningImage, runningSettings } from "./parameters.js";
import { CLIENT_TAG, RENEW_DAYS, newKeyEnds, workingKey } from "./sign-in.js";
import { type Opened, type Survey, findServer, newRandom, planCode, refuseOthers, survey, targetDigest } from "./survey.js";
import { type Chosen, DEFAULT_ROW_LIMIT, formatTables, shownName, shownTable } from "./values.js";
import { type Connection, type Secret, Vault, readConnection } from "./vault.js";

/** `plan`: reads Azure and the Database, prints every change `apply` would make, and gives the plan's code. */
export async function plan(o: Opened, mayOpen: boolean): Promise<string> {
  const server = await findServer(o);
  await removeLeftoverRules(o.azure, o.store, o.app, server);
  const door = new Door(o.azure, o.store, o.app, server, mayOpen);
  try {
    const s = await survey(o, door, "try");
    refuseOthers(s);
    const text = await describe(o, s, door);
    const random = newRandom(o.run);
    const code = planCode(s, random);
    o.store.update(o.app, (saved) => (saved.plan = { code, random, target: targetDigest(s), databaseRead: !("unread" in s.database) }));
    o.run.say(`${text}\n\nPlan code: ${code}\nNothing is changed yet. To run exactly this plan: npm run setup:azure -- apply ${code}`);
    return code;
  } finally {
    await door.close();
  }
}

/**
 * The SQL another person runs to make the account, or to bring the one they made to the planned grants. Where
 * nobody could read what it holds, the SQL works whether it is there or not.
 */
function handoffSql(s: Survey): string {
  const { account, mark, tables } = s.target;
  if ("unread" in s.database) return anyAccountSql({ account, mark, chosen: tables });
  const held = s.database.account.state !== "ours" ? undefined : s.database.account.held;
  return accountSql({ account, mark, exists: held !== undefined, change: accountChange(account, tables, held ?? []) });
}

/** What the account signed in as itself, with the password in the vault: whether it signs in, and what it holds. */
export type AsItself = { state: "missing" | "other" | "refused" } | { state: "yes"; account: Account; catalog: CatalogTable[] };

export async function asItself(s: Survey, door: Door, connection: Connection | undefined): Promise<AsItself> {
  if (!connection) return { state: "missing" };
  if (!sameAccount(connection, s.target)) return { state: "other" };
  try {
    const session = await door.connect(s.target.database, { user: connection.account, password: connection.password });
    return { state: "yes", account: await readAccount(session, s.target.account, s.target.mark), catalog: await readCatalog(session) };
  } catch (e) {
    if (e instanceof SignInRefused) return { state: "refused" };
    throw e;
  }
}

/** The chosen tables, spelt as the Database spells those the account can see. The Database compares names without case. */
function asSpelt(chosen: Chosen[], catalog: CatalogTable[]): Chosen[] {
  const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
  return chosen.map((c) => {
    const t = catalog.find((x) => same(x.schema, c.schema) && same(x.table, c.table));
    if (!t) return c;
    return { schema: t.schema, table: t.table, ...(c.columns ? { columns: c.columns.map((n) => t.columns.find((x) => same(x.name, n))?.name ?? n) } : {}) };
  });
}

/** How the access the account holds differs from the plan, and the SQL that brings it to the plan. Nothing differs when the list is empty. */
export function accessChange(s: Survey, seen: Extract<AsItself, { state: "yes" }>): { differences: string[]; sql: string } {
  const { account: name, mark, tables } = s.target;
  const { account } = seen;
  if (account.state !== "ours") {
    return { differences: [`it does not carry this Deployment's mark, so it is not the account the plan's SQL makes`], sql: anyAccountSql({ account: name, mark, chosen: tables }) };
  }
  const change = accountChange(name, asSpelt(tables, seen.catalog), account.held);
  const roles = account.roles.map((r) => `ALTER ROLE ${quoteName(r)} DROP MEMBER ${quoteName(name)};`);
  return {
    differences: [...change.revoke.map((r) => `take back: ${r}`), ...change.grant.map((g) => `grant: ${g}`), ...change.notes, ...roles.map((r) => `take it out of a role: ${r}`)],
    sql: [accountSql({ account: name, mark, exists: true, change }), ...roles].join("\n"),
  };
}

async function describe(o: Opened, s: Survey, door: Door): Promise<string> {
  const t = s.target;
  const { database } = s;
  const vault = await readVault(o, s);
  const byHand = t.accountBy === "administrator";
  const handedOver = byHand ? await accountHandedOver(s, door, vault) : undefined;
  const lines: string[] = [];
  const section = (title: string, items: string[]) => {
    if (items.length > 0) lines.push("", `${title}:`, ...items.map((i) => `- ${i}`));
  };
  lines.push(`The plan for the Deployment ${t.app}, version ${t.version}, in the subscription ${o.subscription.name}`);

  const made = new Map(s.resources.map((r) => [r.key, r]));
  const resource = (key: "app" | "environment" | "workspace" | "identity" | "vault", note: string) => {
    const r = made.get(key)!;
    return `${r.state === "ours" ? "already there" : "create"}: the ${r.label} ${r.name}. ${note}`;
  };
  section("Azure resources", [
    `${s.groupExists ? "use" : "create"}: the resource group ${t.group}, in ${t.location}`,
    ...(s.providers.missing.length > 0 ? [`register the resource providers ${s.providers.missing.join(", ")} for the subscription`] : []),
    ...(s.providers.unseen.length > 0 ? [`NOT CHECKED: whether the resource providers ${s.providers.unseen.join(", ")} are registered, because you may not see that. If one is not, stage 1 stops and names it`] : []),
    resource("workspace", `Keeps Audit records for ${t.retentionDays} days. Azure bills it by the amount of data.`),
    resource("environment", "Azure does not bill it on its own."),
    resource("identity", "It can read the vault's secrets and nothing else. Azure does not bill it."),
    ...(s.deletedVault && s.deletedVault !== "unseen" ? [`recover: the Key Vault ${s.deletedVault.name}, deleted in the last 7 days, with the secrets it held`] : [resource("vault", "Azure bills it by use, usually very little.")]),
    ...(s.deletedVault === "unseen" ? ["NOT CHECKED: whether a vault of that name was deleted in the last 7 days, because seeing that needs a right on the subscription. If one was, stage 1 stops and says what to do"] : []),
    "give two roles on that vault alone: Key Vault Secrets User to the identity, and Key Vault Secrets Officer to you",
    resource("app", "It runs 1 copy of the Server all the time, and up to 3 when busy, so Azure bills it all the time."),
  ]);
  const running = made.get("app")!.state === "ours" ? made.get("app")!.resource : undefined;
  section("What changes in the running Deployment", runningChanges(s, running));

  section("Network", [
    s.allowsAzure
      ? `"Allow Azure services and resources to access this server" is already on for ${s.server.name}`
      : `turn on "Allow Azure services and resources to access this server" for ${s.server.name}, and leave it on. Any Azure-hosted client, in any organisation, can then reach the server's login endpoint, though not past it without an account and password. The Deployment has no fixed address, so it needs this`,
    `if the firewall blocks this computer, add a rule for its address while setup runs, and remove it again`,
  ]);

  const account: string[] = [];
  if (handedOver?.done) {
    account.push(`done: the account ${t.account} signs in with exactly the planned access, to: ${formatTables(t.tables)}`);
  } else if (handedOver?.change) {
    account.push(`the account ${t.account} signs in, and a Database administrator runs the SQL below to give it exactly the planned access:`, ...handedOver.change.differences);
  } else if ("unread" in database) {
    account.push(
      `the account ${t.account}, made by a Database administrator with the SQL below, may read: ${formatTables(t.tables)}`,
      `NOT CHECKED: setup did not read the Database (${database.unread}). The names and the account's present grants, and what every user can already read, are not checked`,
    );
  } else {
    const held = database.account.state === "ours" ? database.account.held : [];
    const change = accountChange(t.account, t.tables, held);
    const verb = database.account.state === "ours" ? "keep" : byHand ? "a Database administrator creates" : "create";
    account.push(`${verb}: the account ${t.account} in the database ${t.database} on ${s.server.name}, with a password ${byHand ? "they make" : "setup makes and nobody sees"}`);
    account.push(`it may read: ${formatTables(t.tables)}`);
    for (const c of t.tables.filter((x) => x.columns)) {
      const out = database.tables.find((d) => d.schema === c.schema && d.table === c.table)!.columns.filter((x) => !c.columns!.includes(x.name));
      if (out.length > 0) account.push(`left out of ${shownTable(c)}: ${out.map((x) => shownName(x.name)).join(", ")}`);
    }
    account.push(...change.revoke.map((r) => `take back: ${r}`), ...change.grant.map((g) => `grant: ${g}`), ...change.notes.map((n) => `NOTE: ${n}`));
    if (database.account.state === "ours" && database.account.roles.length > 0) {
      const roles = database.account.roles.map(shownName);
      account.push(
        `WARNING: the account was added to ${roles.length === 1 ? "the role" : "the roles"} ${roles.join(", ")}, so the Agent can read whatever ${roles.length === 1 ? "that role" : "those roles"} can. Setup did not do this and does not change it. ` +
          `A Database administrator can undo it: ${database.account.roles.map((r) => `ALTER ROLE ${quoteName(r)} DROP MEMBER ${quoteName(t.account)};`).join(" ")}`,
      );
    }
    const chosen = new Set(t.tables.map(shownTable));
    const open = database.publicReads.filter((p) => !chosen.has(p));
    if (open.length > 0) {
      account.push(`WARNING: every user of the database can already read ${open.join(", ")}, so the Agent can too.${t.boundary ? " The Boundary below decides which of them it sees." : ` To keep it to the schemas you chose, set a Boundary and plan again: npm run setup:azure -- set boundary "${suggestBoundary(s)}"`}`);
    }
  }
  section("The Database account", account);
  section("Server settings", settingLines(s, running, made.get("workspace")!.resource));

  section(
    "Sign-in",
    t.signInBy === "setup"
      ? [`${s.registration ? "keep" : "create"}: the Entra registration ${t.app}, for this organisation's accounts only`, clientSecretLine(s, vault, o.run.deps.now())]
      : [
          ...(await theirSignIn(o, vault)),
          ...(s.registration ? [`left behind: the registration setup made earlier, with the client ID ${s.registration.appId}. \`remove\` deletes it with the Deployment, or you can delete it now in the Entra admin center, under App registrations`] : []),
        ],
  );

  if (handedOver?.change) {
    lines.push("", "For the Database administrator. Run this in the database, never in master. The password stays as it is:", "", handedOver.change.sql, "");
  } else if (byHand && !handedOver?.done) {
    lines.push("", "For the Database administrator. Run this in the database, never in master, with a password they make in place of <password>:", "", handoffSql(s), "");
    lines.push("They give you the password, as your organisation shares secrets. After the first run of `apply`, put it in the vault yourself, in your own terminal: npm run setup:azure -- secret database-password");
  }
  const old = leftBehind(s, vault);
  if (old) lines.push("", old);
  return lines.join("\n");
}

function runningChanges(s: Survey, app: Resource | undefined): string[] {
  if (!app) return [];
  const tag = runningImage(app)?.split(":").at(-1) ?? "";
  return tag === s.target.imageTag ? [] : [`image: from ${tag} to ${s.target.imageTag}`];
}

/**
 * Each Server setting, and where the Deployment runs, what it is now: as "from … to …" when the plan changes
 * it. That includes the settings an Operator changes by hand in the parameter files.
 */
function settingLines({ target: t }: Survey, app: Resource | undefined, workspace: Resource | undefined): string[] {
  const env = runningSettings(app);
  const { kept } = t;
  const shown = (v: string) => v || "none";
  const line = (label: string, now: string | undefined, next: string, unit = "") =>
    app && now !== undefined && now !== next ? `${label}: from ${shown(now)} to ${shown(next)}${unit}` : `${label}: ${shown(next)}${unit}`;
  const retention = workspace?.properties.retentionInDays;
  const runningUrl = isCustom(env.PUBLIC_URL) ? env.PUBLIC_URL! : "";
  const optional = (label: string, now: string, next: string) => (now || next ? [line(label, now, next)] : []);
  return [
    t.boundary || !app || env.BOUNDARY ? line("Boundary", env.BOUNDARY ?? "", t.boundary) : "Boundary: none, so the grants alone decide",
    line("Row limit", env.ROW_LIMIT ?? DEFAULT_ROW_LIMIT, t.rowLimit),
    line("Audit records kept", retention === undefined ? undefined : String(retention), String(t.retentionDays), " days"),
    ...optional("Redaction", env.REDACTION ?? "", kept.redaction),
    ...optional("Sign-in scopes", env.IDP_SCOPES ?? "", kept.idpScopes),
    ...optional("Permission tier", env.PERMISSION_TIER ?? "", kept.permissionTier),
    ...optional("address", runningUrl, kept.customUrl),
    ...("SERVER_SECRET_PREVIOUS" in env || kept.rotating ? [line("a SERVER_SECRET rotation under way", String("SERVER_SECRET_PREVIOUS" in env), String(kept.rotating))] : []),
  ];
}

/** For a Database account another person makes: whether it already signs in with exactly the planned access, and if not, what differs. */
async function accountHandedOver(s: Survey, door: Door, vault: VaultView | "unreadable"): Promise<{ done?: true; change?: ReturnType<typeof accessChange> } | undefined> {
  if (vault === "unreadable") return undefined;
  let seen: AsItself;
  try {
    seen = await asItself(s, door, vault.connection);
  } catch (e) {
    // The plan says the account was not checked, as it does when the Database was not read.
    if (e instanceof SetupStopped) return undefined;
    throw e;
  }
  if (seen.state !== "yes") return undefined;
  const change = accessChange(s, seen);
  return change.differences.length === 0 ? { done: true } : { change };
}

/** Sign-in that another person registers: what they have given, and what is still to come from them. */
async function theirSignIn(o: Opened, vault: VaultView | "unreadable"): Promise<string[]> {
  const clientId = o.saved.values["client-id"];
  const steps = clientId ? [] : ["another person registers it in Entra ID, with the steps `apply` prints once the Deployment's address exists"];
  if (clientId && vault === "unreadable") return [`NOT CHECKED: setup could not read the vault, so it cannot say whether the client secret for the client ID ${clientId} is there`];
  const secret = vault !== "unreadable" && clientId !== undefined && vault.clientSecret?.tags[CLIENT_TAG] === clientId;
  const missing = [...(clientId ? [] : ["the Application (client) ID"]), ...(secret ? [] : ["the client secret"])];
  if (missing.length > 0) return [...steps, `still to come from them: ${missing.join(" and ")}`];
  return [`done: the Application (client) ID ${clientId}, with its client secret in the vault. ${await theirExpiry(o, clientId!)}`];
}

/** When another person's client secrets expire, when this person may read their registration. */
async function theirExpiry(o: Opened, clientId: string): Promise<string> {
  const renew = "They renew it before then, and you put the new one in the vault: npm run setup:azure -- secret idp-client-secret";
  try {
    const theirs = await o.graph.get<{ passwordCredentials?: { endDateTime: string }[] }>(`/applications(appId='${clientId}')?$select=passwordCredentials`);
    const last = (theirs?.passwordCredentials ?? []).map((k) => k.endDateTime).sort().at(-1);
    if (last) return `The latest of its client secrets expires on ${last.slice(0, 10)}. ${renew}`;
  } catch (e) {
    if (!isForbidden(e)) throw e;
  }
  return `NOT CHECKED: when its client secret expires, because you may not read that registration. ${renew}`;
}

const suggestBoundary = (s: Survey) => [...new Set(s.target.tables.map((t) => shownName(t.schema)))].join(", ");

type VaultView = { connection?: Connection; clientSecret?: Secret };

/** What the vault holds that the plan has to mention; "unreadable" when this person may not read it. */
async function readVault(o: Opened, s: Survey): Promise<VaultView | "unreadable"> {
  const found = s.resources.find((r) => r.key === "vault" && r.state === "ours");
  if (!found) return {};
  try {
    const vault = await Vault.open(o.azure, found.name, false);
    return { connection: readConnection((await vault.get("DATABASE-URL"))?.value ?? ""), clientSecret: await vault.get("IDP-CLIENT-SECRET") };
  } catch (e) {
    if (!(e instanceof SetupStopped)) throw e;
    o.run.check();
    return "unreadable";
  }
}

/** What happens to the client secret setup makes, and the day Sign-in would stop without another. */
function clientSecretLine(s: Survey, vault: VaultView | "unreadable", now: number): string {
  const day = (d: Date) => d.toISOString().slice(0, 10);
  const renews = `An \`apply\` in its last ${RENEW_DAYS} days replaces it; without one, Sign-in stops working that day`;
  const made = `goes straight into the vault, and expires one year on, on ${day(newKeyEnds(now))}. ${renews}`;
  if (!s.registration) return `create: its client secret, which ${made}`;
  if (vault === "unreadable") return `NOT CHECKED: setup could not read the vault, so it cannot say when the client secret expires. \`apply\` replaces one that is missing, expired or in its last ${RENEW_DAYS} days`;
  const key = workingKey(s.registration, vault.clientSecret, now);
  return key ? `keep: its client secret, which expires on ${day(new Date(key.endDateTime))}. ${renews}` : `replace: its client secret, which is missing, expired or in its last ${RENEW_DAYS} days. The new one ${made}`;
}

/** The account a changed Database, server or account name leaves behind, with the SQL that drops it. */
function leftBehind(s: Survey, vault: VaultView | "unreadable"): string | undefined {
  if (vault === "unreadable") return "NOT CHECKED: setup could not read the vault, so it cannot say whether an earlier Database account is left behind.";
  const now = vault.connection;
  if (!now || sameAccount(now, s.target)) return undefined;
  return `Left behind: the account ${now.account} in the database ${now.database} on ${now.server}, which the Deployment uses now and will not after this plan. A Database administrator can drop it there:\n${dropAccountSql(now.account, s.target.mark)}`;
}

/** Whether a connection string is for the planned server, database and account. Azure compares all three without case. */
export const sameAccount = (c: Connection, t: { server: string; database: string; account: string }) =>
  (["server", "database", "account"] as const).every((k) => c[k].toLowerCase() === t[k].toLowerCase());

/** Checks a code against the latest plan, or the one `apply` was already told to run. */
export function planFor(o: Opened, code: string) {
  const { approved, plan: latest } = o.saved;
  if (approved?.code === code) return { record: approved, resuming: true };
  if (latest?.code === code) return { record: latest, resuming: false };
  throw new SetupStopped(`${code} is not the code of this Deployment's latest plan, so nothing was changed. A code works until its plan has finished. Make a new one: npm run setup:azure -- plan`);
}
