import { accountChange, accountSql } from "./account.js";
import { AzFailed, isNotFound } from "./az.js";
import { AZURE_SERVICES_RULE, type Resource, findResources, graph } from "./azure-view.js";
import { type CheckScript, type Run, SetupStopped } from "./deps.js";
import { Door, SignInRefused, removeLeftoverRules } from "./door.js";
import { MARK, registrationTag } from "./names.js";
import { type Outputs, appParameters, baseParameters, revisionTime, runsAsPlanned } from "./parameters.js";
import { planFor, sameAccount } from "./plan.js";
import { type Opened, type Registration, type Survey, findRegistration, findServer, planCode, refuseOthers, survey, targetDigest } from "./survey.js";
import { appPath, basePath } from "./store.js";
import { KEY_TAG, Vault, connectionString, readConnection } from "./vault.js";

const STEPS = 11;
const BUSY_MS = 30 * 60_000;
const BUSY_RETRY_MS = 20_000;
const CHECKS_MS = 3 * 60_000;
const CHECKS_RETRY_MS = 10_000;
/** The name setup gives the client secrets it makes, so it deletes no other. */
const KEY_NAME = "sql-mcp-setup";

/** `apply`: does what the plan says, in order, skipping what is already so, and stops at the first failure. */
export async function apply(o: Opened, code: string): Promise<void> {
  const { run, azure, store, app } = o;
  const { record, resuming } = planFor(o, code, run);
  const server = await findServer(o);
  const step = (n: number, text: string) => run.step(`Step ${n} of ${STEPS}: ${text}`);
  await removeLeftoverRules(azure, store, app, server);
  const door = new Door(azure, store, app, server, true);
  try {
    step(1, "checking that this is still the plan you approved");
    const s = await survey(o, door, record.databaseRead ? "must" : "no");
    if (resuming ? targetDigest(s) !== record.target : planCode(s, record.random) !== code) {
      throw new SetupStopped("Something has changed since that plan: a value, a grant, or what is in Azure. Nothing was changed. Make a new plan, and check it before you approve it: npm run setup:azure -- plan");
    }
    refuseOthers(s);
    store.update(app, (saved) => {
      saved.approved = record;
      delete saved.plan;
    });

    step(2, "the resource providers and the resource group");
    for (const provider of s.missingProviders) await azure.command(["provider", "register", "--namespace", provider, "--wait"]);
    if (!s.groupExists) await azure.command(["group", "create", "--name", s.target.group, "--location", s.target.location, "--tags", `${MARK}=${s.target.mark}`]);

    step(3, "stage 1: the workspace, the environment, the identity and the vault. This takes a few minutes");
    run.deps.files.write(basePath(app), baseParameters(s.target));
    const outputs = await deploy<Outputs>(o, s, "base", basePath(app), s.deletedVault ? ["recoverVault=true"] : []);

    step(4, `"Allow Azure services" on ${server.name}`);
    if (!s.allowsAzure) {
      await azure.command([
        "sql", "server", "firewall-rule", "create", "--resource-group", server.group, "--server", server.name,
        "--name", AZURE_SERVICES_RULE, "--start-ip-address", "0.0.0.0", "--end-ip-address", "0.0.0.0",
      ]);
    }

    step(5, "the Server's own secret");
    const vault = await Vault.open(azure, outputs.vaultName, true);
    if (!(await vault.get("SERVER-SECRET"))) await vault.put("SERVER-SECRET", randomSecret(run));

    step(6, `the Database account ${s.target.account}`);
    const waiting: string[] = [];
    if (s.target.accountBy === "setup") await makeAccount(o, s, door, vault);
    else await waitForAccount(s, door, vault, waiting);

    step(7, "Sign-in in Entra ID");
    const redirect = `${outputs.publicUrl}/oauth/callback`;
    const clientId = s.target.signInBy === "setup" ? await register(o, s, vault, redirect, resuming) : await waitForRegistration(o, vault, redirect, waiting);
    if (waiting.length > 0) throw new SetupStopped(`The rest waits for another person.\n\n${waiting.join("\n\n")}\n\nThen carry on with the same code: npm run setup:azure -- apply ${code}`);

    step(8, "stage 2: the Container App. This takes a few minutes");
    run.deps.files.write(appPath(app), appParameters(s.target, outputs, clientId));
    const running = await containerApp(o, s);
    const secrets = await Promise.all((["DATABASE-URL", "SERVER-SECRET", "IDP-CLIENT-SECRET"] as const).map((n) => vault.get(n)));
    // A revision reads the secrets when it starts, so one that is older than a secret still has the old value.
    const current = runsAsPlanned(running, s.target, outputs, clientId) && secrets.every((secret) => secret !== undefined && secret.updated < revisionTime(running));
    if (!current) await deploy(o, s, "app", appPath(app), []);

    step(9, "removing the temporary firewall rule, if there is one");
    await door.close();

    step(10, "checking the Deployment");
    await check(run, "scripts/smoke.mjs", outputs.publicUrl);
    await check(run, "scripts/smoke-signin.mjs", outputs.publicUrl);

    store.update(app, (saved) => {
      delete saved.approved;
      delete saved.plan;
    });
    step(
      11,
      [
        `the Deployment ${app} is ready, and every check passed`,
        "",
        `The connector address: ${outputs.publicUrl}/mcp`,
        "Send Staff members that address with the steps in deploy/cloudflare/staff.md, which are the same on every cloud.",
        `Keep ${app}.setup.json, ${basePath(app)} and ${appPath(app)}. They hold no secret.`,
      ].join("\n"),
    );
  } finally {
    await door.close();
  }
}

/** One stage's template. An earlier run of it can still be going in Azure after setup stopped, so this waits for that one. */
async function deploy<T>(o: Opened, s: Survey, stage: "base" | "app", file: string, overrides: string[]): Promise<T> {
  const args = [
    "deployment", "group", "create", "--name", `sql-mcp-setup-${o.app}-${stage}`, "--resource-group", s.target.group,
    "--parameters", file, ...overrides.flatMap((v) => ["--parameters", v]),
  ];
  const until = o.run.deps.now() + BUSY_MS;
  for (let said = false; ; said = true) {
    try {
      const done = await o.azure.json<{ properties: { outputs?: Record<string, { value: unknown }> } }>(args);
      return Object.fromEntries(Object.entries(done.properties.outputs ?? {}).map(([k, v]) => [k, v.value])) as T;
    } catch (e) {
      if (!(e instanceof AzFailed)) throw e;
      if (!/DeploymentActive/.test(e.detail) || o.run.deps.now() >= until) {
        throw new SetupStopped(`Stage ${stage === "base" ? 1 : 2} did not finish: ${o.run.clean(e.detail)}\nFix what it names, then run the same command again: it carries on from here.`);
      }
      if (!said) o.run.step("Waiting for an earlier run of this stage to finish in Azure.");
      await o.run.wait(BUSY_RETRY_MS);
    }
  }
}

async function containerApp(o: Opened, s: Survey): Promise<Resource | undefined> {
  return (await findResources(o.azure, s.target.group, o.app, s.target.mark)).find((r) => r.key === "app" && r.state === "ours")?.resource;
}

const randomSecret = (run: Run) => run.hide(Buffer.from(run.deps.randomBytes(32)).toString("base64url"));
/** Random, and with each kind of character, because SQL Server refuses a password that lacks them. */
const randomPassword = (run: Run) => run.hide(`${Buffer.from(run.deps.randomBytes(32)).toString("base64url")}aA1-`);

/** Whether the vault's connection string signs in as the planned account. A failure to reach the Database is not a refusal, and stops. */
async function signsIn(s: Survey, door: Door, vault: Vault): Promise<"yes" | "refused" | "other" | "missing"> {
  const secret = await vault.get("DATABASE-URL");
  if (!secret) return "missing";
  const c = readConnection(secret.value);
  if (!c || !sameAccount(c, s.target)) return "other";
  try {
    const session = await door.connect(s.target.database, { user: c.account, password: c.password });
    await session.query("SELECT 1 AS ok;");
    return "yes";
  } catch (e) {
    if (e instanceof SignInRefused) return "refused";
    throw e;
  }
}

/** The account, its mark and exactly the planned grants, then the connection string the Server signs in with. */
async function makeAccount(o: Opened, s: Survey, door: Door, vault: Vault): Promise<void> {
  if ("unread" in s.database) throw new Error("the Database was not read");
  const { account: name, mark, tables, server, database } = s.target;
  const { account } = s.database;
  const exists = account.state === "ours";
  const change = accountChange(name, tables, exists ? account.held : []);
  const password = exists && (await signsIn(s, door, vault)) === "yes" ? undefined : randomPassword(o.run);
  if (password !== undefined || change.revoke.length + change.grant.length > 0) {
    const session = await door.connect(database, { token: await o.azure.token("https://database.windows.net/") });
    try {
      await session.query(accountSql({ account: name, mark, exists, password, change }));
    } catch (e) {
      o.run.check();
      throw new SetupStopped(`The Database did not make the account ${name}, and nothing in it was changed: ${o.run.clean(e instanceof Error ? e.message : String(e))}`);
    }
  }
  if (password !== undefined) await vault.put("DATABASE-URL", connectionString({ server, database, account: name, password }));
}

async function waitForAccount(s: Survey, door: Door, vault: Vault, waiting: string[]): Promise<void> {
  const state = await signsIn(s, door, vault);
  if (state === "yes") return;
  const { account, database } = s.target;
  const why = {
    missing: `The Database administrator runs the SQL that plan printed, in the database ${database}, and gives you the password of ${account}.`,
    other: `The vault still holds the connection of another server, database or account. Get the password of ${account} in the database ${database} from the Database administrator.`,
    refused: `The Database refused ${account} with the password in the vault. Check with the Database administrator that the SQL ran, and that this is the password.`,
  }[state];
  waiting.push(`The Database account: ${why}\nPut the password in the vault yourself, in your own terminal, where it is not shown:\n  npm run setup:azure -- secret database-password`);
}

/** The registration, its client secret in the vault, and the directory entry Staff members sign in through. */
async function register(o: Opened, s: Survey, vault: Vault, redirect: string, resuming: boolean): Promise<string> {
  const { azure, run, store, app } = o;
  const { mark } = s.target;
  let found = s.registration;
  if (!found && resuming) {
    // One made just before the last run stopped can take a moment to be listed.
    await run.wait(15_000);
    found = await findRegistration(azure, mark);
  }
  const made =
    found ??
    (await azure.send<Registration>("post", graph("/applications"), {
      displayName: app,
      signInAudience: "AzureADMyOrg",
      tags: [registrationTag(mark)],
      web: { redirectUris: [redirect] },
    }));
  store.update(app, (saved) => (saved.registration = { id: made.id, clientId: made.appId }));
  if (found && JSON.stringify(found.web?.redirectUris) !== JSON.stringify([redirect])) {
    await azure.send("patch", graph(`/applications/${found.id}`), { web: { redirectUris: [redirect] } });
  }
  if (!(await azure.get(graph(`/servicePrincipals(appId='${made.appId}')?$select=id`)))) {
    await onceListed(run, () => azure.send("post", graph("/servicePrincipals"), { appId: made.appId }));
  }

  const keys = made.passwordCredentials ?? [];
  const secret = await vault.get("IDP-CLIENT-SECRET");
  let keep = keys.find((k) => k.keyId === secret?.tags[KEY_TAG] && Date.parse(k.endDateTime) > run.deps.now())?.keyId;
  if (!keep) {
    const ends = new Date(run.deps.now());
    ends.setFullYear(ends.getFullYear() + 1);
    const added = await onceListed(run, () =>
      azure.send<{ keyId: string; secretText: string }>("post", graph(`/applications/${made.id}/addPassword`), { passwordCredential: { displayName: KEY_NAME, endDateTime: ends.toISOString() } }),
    );
    await vault.put("IDP-CLIENT-SECRET", added.secretText, { [KEY_TAG]: added.keyId });
    keep = added.keyId;
  }
  for (const k of keys.filter((k) => k.displayName === KEY_NAME && k.keyId !== keep)) await azure.send("post", graph(`/applications/${made.id}/removePassword`), { keyId: k.keyId });
  return made.appId;
}

/** Entra ID can take a few seconds to find a registration it has just made. */
async function onceListed<T>(run: Run, request: () => Promise<T>): Promise<T> {
  for (let tries = 1; ; tries++) {
    try {
      return await request();
    } catch (e) {
      const early = isNotFound(e) || (e instanceof AzFailed && /does not reference a valid application object|NoBackingApplicationObject/.test(e.detail));
      if (!early || tries === 12) throw e;
      await run.wait(5_000);
    }
  }
}

async function waitForRegistration(o: Opened, vault: Vault, redirect: string, waiting: string[]): Promise<string> {
  const clientId = o.saved.values["client-id"];
  const secret = await vault.get("IDP-CLIENT-SECRET");
  if (clientId && secret) return clientId;
  waiting.push(
    [
      "Sign-in: send these steps to the person who registers applications in Entra ID.",
      "  1. In the Entra admin center, open App registrations and choose New registration.",
      `  2. Name it ${o.app}. Choose accounts in this organizational directory only.`,
      `  3. Under Redirect URI, choose Web, and enter ${redirect}`,
      "  4. Under Certificates & secrets, add a client secret, and copy its Value, not its Secret ID.",
      "  5. Give the Operator the Application (client) ID, and the secret's Value as your organisation shares secrets.",
      `When you have them${clientId ? "" : ", save the ID:\n  npm run setup:azure -- set client-id <Application (client) ID>\nand"}${clientId ? "," : ""} put the secret in the vault yourself, in your own terminal, where it is not shown:`,
      "  npm run setup:azure -- secret idp-client-secret",
    ].join("\n"),
  );
  return clientId ?? "";
}

/** Runs one set of checks until it passes, for up to 3 minutes while the Deployment starts. */
async function check(run: Run, script: CheckScript, url: string): Promise<void> {
  const until = run.deps.now() + CHECKS_MS;
  for (;;) {
    const r = await run.deps.script(script, url);
    run.check();
    if (r.code === 0) return;
    if (run.deps.now() >= until) {
      const out = run.clean(`${r.stdout}${r.stderr}`.trim());
      throw new SetupStopped(`The Deployment is running, but its checks still fail after 3 minutes:\n${out}\n\n${likelyCause(out)}\nThen run the same command again: it carries on from here.`);
    }
    await run.wait(CHECKS_RETRY_MS);
  }
}

function likelyCause(out: string): string {
  const aadsts = /AADSTS\d+/.exec(out)?.[0];
  if (/"config":"invalid"/.test(out)) return "The likely cause: a Server setting it cannot use. The line above names it. Correct it, with `set` or in the vault.";
  if (/"database":"unsafe"/.test(out)) return "The likely cause: the Database account can do more than read its tables. Ask the Database administrator what else it was given, and to take that back.";
  if (/"database":"unreachable"/.test(out)) return 'The likely cause: the Server cannot sign in to the Database. Check that the database is not paused or moved, and that "Allow Azure services" is still on for the Database server.';
  if (aadsts) return `The likely cause: Entra ID does not accept the registration yet (${aadsts}). A new one can take a few minutes. If it goes on, check its client ID and redirect URI.`;
  if (/fetch failed|Unexpected end|body \{\}/.test(out)) return "The likely cause: something between this computer and the Deployment changes or blocks its answers, such as software that inspects HTTPS. Exclude the Deployment's host from it.";
  return "deploy/azure/operating.md says what each check means.";
}
