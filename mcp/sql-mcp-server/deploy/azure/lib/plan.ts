import { accountChange, accountSql, dropAccountSql } from "./account.js";
import type { Resource } from "./azure-view.js";
import { type Run, SetupStopped } from "./deps.js";
import { Door, removeLeftoverRules } from "./door.js";
import { runningImage, runningSettings } from "./parameters.js";
import { type Opened, type Survey, findServer, newRandom, planCode, refuseOthers, survey, targetDigest } from "./survey.js";
import { formatTables, shownName, shownTable } from "./values.js";
import { type Connection, Vault, readConnection } from "./vault.js";

/** `plan`: reads Azure and the Database, prints every change `apply` would make, and gives the plan's code. */
export async function plan(o: Opened, mayOpen: boolean): Promise<string> {
  const server = await findServer(o);
  await removeLeftoverRules(o.azure, o.store, o.app, server);
  const door = new Door(o.azure, o.store, o.app, server, mayOpen);
  try {
    const s = await survey(o, door, "try");
    refuseOthers(s);
    const text = await describe(o, s);
    const random = newRandom(o.run);
    const code = planCode(s, random);
    o.store.update(o.app, (saved) => (saved.plan = { code, random, target: targetDigest(s), databaseRead: !("unread" in s.database) }));
    o.run.say(`${text}\n\nPlan code: ${code}\nNothing is changed yet. To run exactly this plan: npm run setup:azure -- apply ${code}`);
    return code;
  } finally {
    await door.close();
  }
}

/** The SQL another person runs to make the account, or to bring the one they made to the planned grants. */
export function handoffSql(s: Survey): string {
  const { account, mark, tables } = s.target;
  const held = "unread" in s.database || s.database.account.state !== "ours" ? undefined : s.database.account.held;
  return accountSql({ account, mark, exists: held !== undefined, change: accountChange(account, tables, held ?? []) });
}

async function describe(o: Opened, s: Survey): Promise<string> {
  const t = s.target;
  const { database } = s;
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
    ...(s.missingProviders.length > 0 ? [`register the resource providers ${s.missingProviders.join(", ")} for the subscription`] : []),
    resource("workspace", `Keeps Audit records for ${t.retentionDays} days. Azure bills it by the amount of data.`),
    resource("environment", "Azure does not bill it on its own."),
    resource("identity", "It can read the vault's secrets and nothing else. Azure does not bill it."),
    ...(s.deletedVault ? [`recover: the Key Vault ${s.deletedVault.name}, deleted in the last 7 days, with the secrets it held`] : [resource("vault", "Azure bills it by use, usually very little.")]),
    "give two roles on that vault alone: Key Vault Secrets User to the identity, and Key Vault Secrets Officer to you",
    resource("app", "It runs 1 copy of the Server all the time, and up to 3 when busy, so Azure bills it all the time."),
  ]);
  section("What changes in the running Deployment", runningChanges(s, made.get("app")!.resource));

  section("Network", [
    s.allowsAzure
      ? `"Allow Azure services and resources to access this server" is already on for ${s.server.name}`
      : `turn on "Allow Azure services and resources to access this server" for ${s.server.name}, and leave it on. Any Azure-hosted client, in any organisation, can then reach the server's login endpoint, though not past it without an account and password. The Deployment has no fixed address, so it needs this`,
    `if the firewall blocks this computer, add a rule for its address while setup runs, and remove it again`,
  ]);

  const byHand = t.accountBy === "administrator";
  const account: string[] = [];
  if ("unread" in database) {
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
    const chosen = new Set(t.tables.map(shownTable));
    const open = database.publicReads.filter((p) => !chosen.has(p));
    if (open.length > 0) {
      account.push(`WARNING: every user of the database can already read ${open.join(", ")}, so the Agent can too.${t.boundary ? " The Boundary below decides which of them it sees." : ` To keep it to the schemas you chose, set a Boundary and plan again: npm run setup:azure -- set boundary "${suggestBoundary(s)}"`}`);
    }
  }
  section("The Database account", account);
  section("Server settings", [
    `Boundary: ${t.boundary || "none, so the grants alone decide"}`,
    `Row limit: ${t.rowLimit}`,
    `Audit records kept: ${t.retentionDays} days`,
    ...keptLines(s),
  ]);

  const expires = new Date(o.run.deps.now());
  expires.setFullYear(expires.getFullYear() + 1);
  section(
    "Sign-in",
    t.signInBy === "setup"
      ? [
          `${s.registration ? "keep" : "create"}: the Entra registration ${t.app}, for this organisation's accounts only`,
          `${s.registration ? "its client secret is kept while it works. A new one would expire" : "its client secret goes straight into the vault, and expires"} one year on, on ${expires.toISOString().slice(0, 10)}. Sign-in stops working then unless it is replaced`,
        ]
      : ["another person registers it in Entra ID, with the steps `apply` prints once the Deployment's address exists", "still to come from them: the Application (client) ID and the client secret"],
  );

  if (byHand) {
    lines.push("", "For the Database administrator. Run this in the database, never in master, with a password they make in place of <password>:", "", handoffSql(s), "");
    lines.push("They give you the password, as your organisation shares secrets. After the first run of `apply`, put it in the vault yourself, in your own terminal: npm run setup:azure -- secret database-password");
  }
  const old = await leftBehind(o, s);
  if (old) lines.push("", old);
  return lines.join("\n");
}

function runningChanges(s: Survey, app: Resource | undefined): string[] {
  if (!app) return [];
  const tag = runningImage(app)?.split(":").at(-1);
  const env = runningSettings(app);
  const t = s.target;
  const moves = [
    ["image", tag ?? "", t.imageTag],
    ["Row limit", env.ROW_LIMIT ?? "500", t.rowLimit],
    ["Boundary", env.BOUNDARY || "none", t.boundary || "none"],
  ];
  return moves.filter(([, now, next]) => now !== next).map(([what, now, next]) => `${what}: from ${now} to ${next}`);
}

/** Settings made by hand in the parameter files, which the plan carries over. */
function keptLines({ target: { kept } }: Survey): string[] {
  return [
    ...(kept.redaction ? [`Redaction: ${kept.redaction}, as it is set now`] : []),
    ...(kept.idpScopes ? [`Sign-in scopes: ${kept.idpScopes}, as they are set now`] : []),
    ...(kept.permissionTier ? [`Permission tier: ${kept.permissionTier}, as it is set now`] : []),
    ...(kept.customUrl ? [`address: ${kept.customUrl}, as it is set now`] : []),
    ...(kept.rotating ? ["a SERVER_SECRET rotation is under way, and carries on"] : []),
  ];
}

const suggestBoundary = (s: Survey) => [...new Set(s.target.tables.map((t) => shownName(t.schema)))].join(", ");

/** The account a changed Database, server or account name leaves behind, with the SQL that drops it. */
async function leftBehind(o: Opened, s: Survey): Promise<string | undefined> {
  const vault = s.resources.find((r) => r.key === "vault" && r.state === "ours");
  if (!vault) return undefined;
  let now: Connection | undefined;
  try {
    now = readConnection((await (await Vault.open(o.azure, vault.name, false)).get("DATABASE-URL"))?.value ?? "");
  } catch (e) {
    if (!(e instanceof SetupStopped)) throw e;
    return "NOT CHECKED: setup could not read the vault, so it cannot say whether an earlier Database account is left behind.";
  }
  if (!now || sameAccount(now, s.target)) return undefined;
  return `Left behind: the account ${now.account} in the database ${now.database} on ${now.server}, which the Deployment uses now and will not after this plan. A Database administrator can drop it there:\n${dropAccountSql(now.account, s.target.mark)}`;
}

/** Whether a connection string is for the planned server, database and account. Azure compares all three without case. */
export const sameAccount = (c: Connection, t: { server: string; database: string; account: string }) =>
  (["server", "database", "account"] as const).every((k) => c[k].toLowerCase() === t[k].toLowerCase());

/** Checks a code against the latest plan, or the one `apply` was already told to run. */
export function planFor(o: Opened, code: string, run: Run) {
  const { approved, plan: latest } = o.saved;
  if (approved?.code === code) return { record: approved, resuming: true };
  if (latest?.code === code) return { record: latest, resuming: false };
  run.check();
  throw new SetupStopped(`${code} is not the code of this Deployment's latest plan, so nothing was changed. A code works until its plan has finished. Make a new one: npm run setup:azure -- plan`);
}
