import { accountChange, accountSql } from "./account.js";
import { CallFailed, isForbidden } from "./az.js";
import { AZURE_SERVICES_RULE, type Resource, askToRegister, findResources, groupExists } from "./azure-view.js";
import { type CheckScript, type Run, SetupStopped } from "./deps.js";
import { DATABASE_RESOURCE, Door, removeLeftoverRules } from "./door.js";
import { MARK } from "./names.js";
import { type Outputs, appParameters, baseParameters, revisionTime, runsAsPlanned } from "./parameters.js";
import { accessChange, asItself, planFor, toPlannedAccess } from "./plan.js";
import { register, waitForRegistration } from "./sign-in.js";
import { type Opened, type Survey, findServer, planCode, refuseOthers, survey, targetDigest } from "./survey.js";
import { appPath, basePath } from "./store.js";
import { Vault, connectionString, readConnection } from "./vault.js";

const STEPS = 11;
const BUSY_MS = 30 * 60_000;
const BUSY_RETRY_MS = 20_000;
const ROLE_MS = 10 * 60_000;
const CHECKS_MS = 3 * 60_000;
const CHECKS_RETRY_MS = 10_000;

/** `apply`: does what the plan says, in order, skipping what is already so, and stops at the first failure. */
export async function apply(o: Opened, code: string): Promise<void> {
  const { run, azure, store, app } = o;
  const { record, resuming } = planFor(o, code);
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
    for (const provider of s.providers.missing) await registerProvider(o, provider);
    if (!s.groupExists) await makeGroup(o, s);

    step(3, "stage 1: the workspace, the environment, the identity and the vault. This takes a few minutes");
    run.deps.files.write(basePath(app), baseParameters(s.target));
    const outputs = await deploy<Outputs>(o, s, "base", basePath(app), s.deletedVault && s.deletedVault !== "unseen" ? ["recoverVault=true"] : []);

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
    else await waitForAccount(o, s, door, vault, waiting, code);

    step(7, "Sign-in in Entra ID");
    const redirect = `${outputs.publicUrl}/oauth/callback`;
    const { clientId, retire } =
      s.target.signInBy === "setup" ? await register(o, s, vault, redirect, resuming) : { clientId: await waitForRegistration(o, vault, redirect, waiting), retire: async () => undefined };
    if (waiting.length > 0) throw new SetupStopped(`The rest waits for another person.\n\n${waiting.join("\n\n")}\n\nThen carry on with the same code: npm run setup:azure -- apply ${code}`);

    step(8, "stage 2: the Container App. This takes a few minutes");
    run.deps.files.write(appPath(app), appParameters(s.target, outputs, clientId));
    const running = await containerApp(o, s);
    const secrets = await Promise.all((["DATABASE-URL", "SERVER-SECRET", "IDP-CLIENT-SECRET"] as const).map((n) => vault.get(n)));
    // A revision reads the secrets when it starts, so one that is older than a secret still has the old value.
    const current = runsAsPlanned(running, s.target, outputs, clientId) && secrets.every((secret) => secret !== undefined && secret.updated < revisionTime(running));
    if (!current) await deploy(o, s, "app", appPath(app), []);

    step(9, "removing the temporary firewall rule, and any client secret that was replaced");
    await retire();
    await door.close();

    step(10, "checking the Deployment");
    await runChecks(run, "scripts/smoke.mjs", outputs.publicUrl);
    await runChecks(run, "scripts/smoke-signin.mjs", outputs.publicUrl);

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

async function registerProvider(o: Opened, provider: string): Promise<void> {
  try {
    await o.azure.command(["provider", "register", "--namespace", provider, "--wait"]);
  } catch (e) {
    if (!isForbidden(e)) throw e;
    throw new SetupStopped(`You cannot register the resource provider ${provider}, which the Deployment needs. ${askToRegister([provider])}. Then run the same command again.`);
  }
}

/** Makes the planned resource group. Azure's command would replace the tags of one that is there, so this looks again first. */
async function makeGroup(o: Opened, s: Survey): Promise<void> {
  const { group, location, mark } = s.target;
  if (await groupExists(o.azure, group)) throw new SetupStopped(`There is a resource group ${group} now, which the plan was going to create, so it was not changed. Make a new plan, which uses it as it is: npm run setup:azure -- plan`);
  await o.azure.command(["group", "create", "--name", group, "--location", location, "--tags", `${MARK}=${mark}`]);
}

/** One stage's template. An earlier run of it can still be going in Azure after setup stopped, so this waits for that one. */
async function deploy<T>(o: Opened, s: Survey, stage: "base" | "app", file: string, overrides: string[]): Promise<T> {
  const args = [
    "deployment", "group", "create", "--name", `${MARK}-${o.app}-${stage}`, "--resource-group", s.target.group,
    "--parameters", file, ...overrides.flatMap((v) => ["--parameters", v]),
  ];
  const from = o.run.deps.now();
  /** Why Azure would take the same template a little later, and for how long to ask again. */
  const passing = (detail: string) =>
    /DeploymentActive/.test(detail)
      ? { what: "an earlier run of this stage to finish in Azure", ms: BUSY_MS }
      : /using Managed identity/i.test(detail)
        ? { what: "the Deployment's role on the vault to take effect. It can take up to 10 minutes", ms: ROLE_MS }
        : undefined;
  for (let said = false; ; said = true) {
    try {
      const done = await o.azure.json<{ properties: { outputs?: Record<string, { value: unknown }> } }>(args);
      return Object.fromEntries(Object.entries(done.properties.outputs ?? {}).map(([k, v]) => [k, v.value])) as T;
    } catch (e) {
      if (!(e instanceof CallFailed)) throw e;
      const wait = passing(e.detail);
      if (!wait || o.run.deps.now() - from >= wait.ms) {
        const held = /deleted state/i.test(e.detail)
          ? "A vault with the name this Deployment needs was deleted in the last 7 days, and you may not see or recover it. Choose another name with npm run setup:azure -- set app-name <name>, then plan again. Or ask someone with the Key Vault Contributor role on the subscription to purge it, in the Azure portal under Key vaults, Manage deleted vaults, then run the same command again."
          : "Fix what it names, then run the same command again: it carries on from here.";
        throw new SetupStopped(`Stage ${stage === "base" ? 1 : 2} did not finish: ${o.run.clean(e.detail)}\n${held}`);
      }
      if (!said) o.run.step(`Waiting for ${wait.what}.`);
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

/** How the planned account signs in with the vault's connection string. A failure to reach the Database is not a refusal, and stops. */
async function signsIn(s: Survey, door: Door, vault: Vault) {
  const secret = await vault.get("DATABASE-URL");
  return asItself(s, door, secret && readConnection(secret.value));
}

/** The account, its mark and exactly the planned grants, then the connection string the Server signs in with. */
async function makeAccount(o: Opened, s: Survey, door: Door, vault: Vault): Promise<void> {
  if ("unread" in s.database) throw new Error("the Database was not read");
  const { account: name, mark, tables, server, database } = s.target;
  const { account } = s.database;
  const exists = account.state === "ours";
  const change = accountChange(name, tables, exists ? account.held : []);
  const password = exists && (await signsIn(s, door, vault)).state === "yes" ? undefined : randomPassword(o.run);
  if (password !== undefined || change.revoke.length + change.grant.length > 0) {
    const session = await door.connect(database, { token: await o.azure.token(DATABASE_RESOURCE) });
    try {
      await session.query(accountSql({ account: name, mark, exists, password, change }));
    } catch (e) {
      o.run.check();
      throw new SetupStopped(`The Database did not make the account ${name}, and nothing in it was changed: ${o.run.clean(e instanceof Error ? e.message : String(e))}`);
    }
  }
  if (password !== undefined) await vault.put("DATABASE-URL", connectionString({ server, database, account: name, password }));
}

/**
 * For an account another person makes: carries on only once it signs in with exactly the planned access, which
 * setup reads signed in as the account itself. Until then, adds to `waiting` what is still to do.
 */
async function waitForAccount(o: Opened, s: Survey, door: Door, vault: Vault, waiting: string[], code: string): Promise<void> {
  const { account, database } = s.target;
  let seen: Awaited<ReturnType<typeof signsIn>>;
  try {
    seen = await signsIn(s, door, vault);
  } catch (e) {
    o.run.check();
    if (!(e instanceof SetupStopped)) throw e;
    throw new SetupStopped(`The access of the Database account ${account} is NOT CONFIRMED, so the Server was not started: setup could not sign in as it to check. ${e.message}\nThen carry on with the same code: npm run setup:azure -- apply ${code}`);
  }
  if (seen.state === "yes") {
    const { differences, sql } = accessChange(s, seen);
    if (differences.length === 0) return;
    const forThem = sql ? `\nFor the Database administrator, in the database ${database}. ${toPlannedAccess(sql)}` : "";
    waiting.push(`The Database account: ${account} signs in, but does not have exactly the planned access:\n${differences.map((d) => `- ${d}`).join("\n")}${forThem}`);
    return;
  }
  const why = {
    missing: `The Database administrator runs the SQL that plan printed, in the database ${database}, and gives you the password of ${account}.`,
    other: `The vault still holds the connection of another server, database or account. Get the password of ${account} in the database ${database} from the Database administrator.`,
    refused: `The Database refused ${account} with the password in the vault. Check with the Database administrator that the SQL ran, and that this is the password.`,
  }[seen.state];
  waiting.push(`The Database account: ${why}\nPut the password in the vault yourself, in your own terminal, where it is not shown:\n  npm run setup:azure -- secret database-password`);
}

/** Runs one set of checks until it passes, for up to 3 minutes while the Deployment starts. */
async function runChecks(run: Run, script: CheckScript, url: string): Promise<void> {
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
  if (/"config":"invalid"/.test(out)) return "The likely cause: a Server setting it cannot use. The line above names it. Correct it with `set`, then make a new plan and apply it. For a secret another person gave, put the right one in the vault with `secret`, then run the same command again.";
  if (/"database":"unsafe"/.test(out)) return "The likely cause: the Database account can do more than read its tables. Ask the Database administrator what else it was given, and to take that back.";
  if (/"database":"unreachable"/.test(out)) return 'The likely cause: the Server cannot sign in to the Database. Check that the database is not paused or moved, and that "Allow Azure services" is still on for the Database server.';
  if (aadsts) return `The likely cause: Entra ID does not accept the registration yet (${aadsts}). A new one can take a few minutes. If it goes on, check its client ID and redirect URI.`;
  if (/fetch failed|Unexpected end|body \{\}/.test(out)) return "The likely cause: something between this computer and the Deployment changes or blocks its answers, such as software that inspects HTTPS. Exclude the Deployment's host from it.";
  return "deploy/azure/operating.md says what each check means.";
}
