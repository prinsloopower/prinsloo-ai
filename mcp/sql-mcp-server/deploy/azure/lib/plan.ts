import { accountChange, accountSql, dropAccountSql, quoteName } from "./account.js";
import type { Resource } from "./azure-view.js";
import { SetupStopped } from "./deps.js";
import { Door, removeLeftoverRules } from "./door.js";
import { runningImage, runningSettings } from "./parameters.js";
import { RENEW_DAYS, newKeyEnds, workingKey } from "./sign-in.js";
import { type Opened, type Survey, findServer, newRandom, planCode, refuseOthers, survey, targetDigest } from "./survey.js";
import { formatTables, shownName, shownTable } from "./values.js";
import { type Connection, type Secret, Vault, readConnection } from "./vault.js";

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
function handoffSql(s: Survey): string {
  const { account, mark, tables } = s.target;
  const held = "unread" in s.database || s.database.account.state !== "ours" ? undefined : s.database.account.held;
  return accountSql({ account, mark, exists: held !== undefined, change: accountChange(account, tables, held ?? []) });
}

async function describe(o: Opened, s: Survey): Promise<string> {
  const t = s.target;
  const { database } = s;
  const vault = await readVault(o, s);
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
  section("Server settings", [
    `Boundary: ${t.boundary || "none, so the grants alone decide"}`,
    `Row limit: ${t.rowLimit}`,
    `Audit records kept: ${t.retentionDays} days`,
    ...keptLines(s),
  ]);

  section(
    "Sign-in",
    t.signInBy === "setup"
      ? [`${s.registration ? "keep" : "create"}: the Entra registration ${t.app}, for this organisation's accounts only`, clientSecretLine(s, vault, o.run.deps.now())]
      : [
          "another person registers it in Entra ID, with the steps `apply` prints once the Deployment's address exists",
          "still to come from them: the Application (client) ID and the client secret",
          ...(s.registration ? [`left behind: the registration setup made earlier, with the client ID ${s.registration.appId}. \`remove\` deletes it with the Deployment, or you can delete it now in the Entra admin center, under App registrations`] : []),
        ],
  );

  if (byHand) {
    lines.push("", "For the Database administrator. Run this in the database, never in master, with a password they make in place of <password>:", "", handoffSql(s), "");
    lines.push("They give you the password, as your organisation shares secrets. After the first run of `apply`, put it in the vault yourself, in your own terminal: npm run setup:azure -- secret database-password");
  }
  const old = leftBehind(s, vault);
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
