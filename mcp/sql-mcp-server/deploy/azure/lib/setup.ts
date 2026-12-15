import { readCatalog } from "./account.js";
import { apply } from "./apply.js";
import { Azure } from "./az.js";
import { check, type Choices } from "./check.js";
import { findResources, groups } from "./azure-view.js";
import { type AzureDeps, type Prompt, Run, SetupStopped, UsageError } from "./deps.js";
import { DATABASE_RESOURCE, Door, FirewallBlocked, SignInRefused, removeLeftoverRules, removeRecordedRule } from "./door.js";
import { markOf } from "./names.js";
import { plan } from "./plan.js";
import { remove } from "./remove.js";
import { type Opened, findDatabase, findServer, openDeployment } from "./survey.js";
import { CLIENT_TAG } from "./sign-in.js";
import { Store } from "./store.js";
import { DEFAULT_ACCOUNT, InvalidValue, VALUES, type Value, shownName, shownTable, valueNamed } from "./values.js";
import { Vault, connectionString } from "./vault.js";

export const FORMS = [
  ["", "asks for each value in the terminal, then runs the forms below in order"],
  ["check", "what is ready, what is missing, and what there is to choose from"],
  ["values", "every value: what it is for, where to get it, and what is set so far"],
  ["set <name> <value>", "checks one value and saves it"],
  ["tables [open-firewall]", "lists the Database's tables and columns by name, never rows"],
  ["plan [open-firewall]", "what will be created, changed and granted, and the plan's code"],
  ["apply <plan code>", "does it, to the last check"],
  ["secret <name>", "reads one secret, hidden, from your own terminal into the vault"],
  ["remove [<removal code>]", "without a code, shows what would be deleted; with it, deletes it"],
] as const;

/** The secrets another person can supply, and the vault's names for them. */
const SECRETS = ["database-password", "idp-client-secret"] as const;

const usage = () => `Usage:\n${FORMS.map(([form, what]) => `  ${`npm run setup:azure${form && ` -- ${form}`}`.padEnd(56)}${what}`).join("\n")}`;

/** The setup command. Throws `SetupStopped` when it stops part-way, and `UsageError` for wrong arguments. */
export async function setupAzure(args: string[], deps: AzureDeps): Promise<void> {
  const run = new Run(deps);
  try {
    await dispatch(args, run);
  } catch (e) {
    if (e instanceof UsageError) throw e;
    // Whatever failed, no secret this run handled leaves in its message.
    const text = run.clean(e instanceof Error ? e.message : String(e));
    throw e instanceof SetupStopped || e instanceof InvalidValue ? new SetupStopped(text) : new Error(text);
  }
}

async function dispatch(args: string[], run: Run): Promise<void> {
  const [form, ...rest] = args;
  const wrong = (problem: string): never => {
    throw new UsageError(`${problem}\n\n${usage()}`);
  };
  const open = () => {
    // A word rather than an option, because PowerShell drops the `--` npm needs before one. The option works too.
    if (rest.length > 1 || (rest.length === 1 && !/^(?:--)?open-firewall$/.test(rest[0]!))) wrong(`${form} takes only open-firewall.`);
    return rest.length === 1;
  };
  const none = () => (rest.length > 0 ? wrong(`${form} takes nothing after it.`) : undefined);
  switch (form) {
    case undefined:
      return interactive(run);
    case "check":
      none();
      await check(run);
      return;
    case "values":
      none();
      await sweep(run);
      return showValues(run);
    case "set":
      if (rest.length !== 2) wrong(`set takes a name and one value. Put quotes round a value with spaces.`);
      await sweep(run);
      return set(run, rest[0]!, rest[1]!);
    case "tables": {
      const mayOpen = open();
      return tables(await openDeployment(run), mayOpen);
    }
    case "plan": {
      const mayOpen = open();
      await plan(await openDeployment(run), mayOpen);
      return;
    }
    case "apply":
      if (rest.length !== 1) wrong("apply takes the code that plan printed.");
      return apply(await openDeployment(run), rest[0]!);
    case "secret":
      if (rest.length !== 1 || !(SECRETS as readonly string[]).includes(rest[0]!)) wrong(`secret takes one of: ${SECRETS.join(", ")}.`);
      return putSecret(run, rest[0] as (typeof SECRETS)[number]);
    case "remove":
      if (rest.length > 1) wrong("remove takes at most the code that remove printed.");
      return remove(await openDeployment(run), rest[0]);
    default:
      wrong(`There is no form ${form}.`);
  }
}

/** For the forms that do not look at Azure: removes the firewall rule this computer recorded and left, if any. */
async function sweep(run: Run): Promise<void> {
  const store = new Store(run.deps.files);
  const app = store.current();
  if (app) await removeRecordedRule((subscription) => new Azure(run, subscription), store, app);
}

function showValues(run: Run): void {
  const store = new Store(run.deps.files);
  const app = store.current();
  const values = app ? store.read(app)!.values : {};
  run.say(app ? `The Deployment ${app}:` : "No Deployment is chosen yet. Set app-name first.");
  for (const v of VALUES) {
    const now = values[v.name] !== undefined ? values[v.name] || "none" : v.default ? `not set: ${v.default}` : "NOT SET, and needed";
    run.say(`\n${v.name}\n  for:   ${v.purpose}\n  from:  ${v.source}\n  now:   ${now}`);
  }
}

function set(run: Run, name: string, text: string): void {
  const value = valueNamed(name);
  if (!value) {
    const secret = /secret|password|token|key/i.test(name);
    throw new UsageError(secret ? `set never takes a secret. Put it in the vault from your own terminal: npm run setup:azure -- secret <${SECRETS.join("|")}>` : `There is no value ${name}. The values are: ${VALUES.map((v) => v.name).join(", ")}.`);
  }
  run.say(`${name} is set to: ${save(run, value, text) || "none"}`);
}

/** Checks a value and saves it. The app name also chooses which Deployment the forms work on. */
function save(run: Run, value: Value, text: string): string {
  const store = new Store(run.deps.files);
  // In a prompt, a file name can come in the quotes PowerShell needs round it on a command line.
  let given = /^"@.*"$/.test(text) ? text.slice(1, -1) : text;
  if ((value.name === "tables" || value.name === "boundary") && given.startsWith("@")) {
    const listed = run.deps.files.read(given.slice(1));
    if (listed === undefined) throw new SetupStopped(`There is no file ${given.slice(1)} in this folder.`);
    given = listed.replace(/^﻿/, "");
  }
  const read = value.read(given);
  if (value.name === "app-name") store.choose(read, run.deps.now());
  else store.update(store.require().app, (s) => (s.values[value.name] = read));
  return read;
}

/** `tables`: the Database's tables and columns by name, from its catalog. */
async function tables(o: Opened, mayOpen: boolean): Promise<void> {
  const server = await findServer(o);
  await removeLeftoverRules(o.azure, o.store, o.app, server);
  const database = await findDatabase(o, server);
  const door = new Door(o.azure, o.store, o.app, server, mayOpen);
  try {
    let session;
    try {
      session = await door.connect(database, { token: await o.azure.token(DATABASE_RESOURCE) });
    } catch (e) {
      if (!(e instanceof SignInRefused)) throw e;
      throw new SignInRefused(
        `${e.message} Your Azure sign-in cannot open it, so setup cannot list its tables. Type them instead, as schema.table, with the columns in brackets when only some may be read:\n` +
          `  npm run setup:azure -- set tables "sales.orders, sales.customers(id, name)"\nA Database administrator can tell you the names.`,
      );
    }
    const all = await readCatalog(session);
    // A name is data: one that holds a control character is shown without it, so it cannot pass for setup's own words.
    const plain = (text: string) => text.replace(/\p{C}/gu, "?");
    o.run.say(`${all.length} ${all.length === 1 ? "table" : "tables"} in ${database} on ${server.name}. These are names only: no row was read.`);
    for (const t of all) o.run.say(plain(`${shownTable(t)} (${t.columns.map((c) => `${shownName(c.name)} ${c.type}`).join(", ")})`));
  } finally {
    await door.close();
  }
}

/** `secret`: one secret another person supplied, from the terminal straight into the vault. */
async function putSecret(run: Run, name: (typeof SECRETS)[number]): Promise<void> {
  const store = new Store(run.deps.files);
  const app = store.current();
  const values = app ? store.read(app)!.values : {};
  // The secret is stored with the client ID it belongs to, so one for an earlier registration is never used with another.
  if (name === "idp-client-secret" && !values["client-id"]) {
    throw new SetupStopped(`Save the Application (client) ID this secret belongs to first: npm run setup:azure -- set client-id <Application (client) ID>${values["sign-in-by"] === "setup" ? "\nThis Deployment's Sign-in is registered by setup, which makes its own secret. For another person's: npm run setup:azure -- set sign-in-by administrator" : ""}`);
  }
  // Asked for before Azure is called, so a terminal that cannot hide it stops this before anything else happens.
  const what = name === "database-password" ? "The Database account's password" : "The client secret's Value";
  const value = run.hide(await run.deps.ask({ key: name, text: `${what} (hidden)`, hidden: true }));
  if (!value) throw new SetupStopped("Nothing was typed, so nothing was changed.");
  await sweep(run);
  const o = await openDeployment(run);
  const wanted = o.saved.values["resource-group"];
  const group = (await groups(o.azure)).find((g) => g.name.toLowerCase() === wanted?.toLowerCase())?.name;
  const vault = group && (await findResources(o.azure, group, o.app, markOf(o.subscription.id, group, o.app))).find((r) => r.key === "vault" && r.state === "ours");
  if (!vault) throw new SetupStopped("The Deployment has no vault yet. Run apply first: it makes the vault, then says when this secret is needed.");
  const target = await Vault.open(o.azure, vault.name, true);
  if (name === "idp-client-secret") await target.put("IDP-CLIENT-SECRET", value, { [CLIENT_TAG]: values["client-id"]! });
  else {
    const server = await findServer(o);
    const database = await findDatabase(o, server);
    await target.put("DATABASE-URL", connectionString({ server: server.address, database, account: o.saved.values["database-account"] ?? DEFAULT_ACCOUNT, password: value }));
  }
  run.say(`Stored in the vault ${vault.name}. ${o.saved.approved ? `Carry on with: npm run setup:azure -- apply ${o.saved.approved.code}` : "Make a plan to use it: npm run setup:azure -- plan"}`);
}

/** The form with no arguments: the same values and steps, asked for in the terminal. */
async function interactive(run: Run): Promise<void> {
  const { deps } = run;
  const ask = async (value: Value, offered: string[] | undefined, saved: string | undefined) => {
    // "The only one there is" is no answer when there are several.
    const fallback = offered && offered.length > 1 ? undefined : value.default;
    const enter = saved === undefined && fallback ? `\n  Press Enter for: ${fallback}.` : "";
    for (;;) {
      const answer = await deps.ask({
        key: value.name,
        text: `${value.name}: ${value.purpose}.\n  From: ${value.source}.${enter}\n  ${value.name}`,
        ...(offered && offered.length > 0 ? { choices: offered } : {}),
        ...(saved === undefined ? {} : { default: saved || "none" }),
      });
      if (!answer && fallback) return;
      try {
        save(run, value, answer);
        return;
      } catch (e) {
        if (!(e instanceof InvalidValue) && !(e instanceof SetupStopped)) throw e;
        run.say(e.message);
      }
    }
  };
  const yes = async (key: string, text: string) => (await deps.ask({ key, text: `${text} (yes/no)`, default: "no" })).toLowerCase() === "yes";
  /** Runs a form, and if the firewall blocks it, asks before running it again with the firewall opened. `refused` is for a no. */
  const opening = async <T>(work: (mayOpen: boolean) => Promise<T>, refused: (address: string) => T): Promise<T> => {
    try {
      return await work(false);
    } catch (e) {
      if (!(e instanceof FirewallBlocked)) throw e;
      run.say(`The Database server's firewall blocks this computer (${e.address}).`);
      return (await yes("open-firewall", "Add a temporary firewall rule for this one address, read the Database, and remove the rule?")) ? await work(true) : refused(e.address);
    }
  };

  let choices: Choices = await check(run);
  if (!choices.cli) throw new SetupStopped("Install the Azure CLI first, as above. Then run npm run setup:azure again.");
  const store = new Store(deps.files);
  for (const value of VALUES) {
    const saved = (store.current() ? store.require().saved.values : {})[value.name];
    const options: Partial<Record<Value["name"], string[]>> = {
      subscription: choices.subscriptions.map((s) => s.id),
      "database-server": choices.servers.map((s) => s.name),
      database: choices.databases,
      "resource-group": choices.groups,
    };
    const offered = options[value.name];
    // Nothing to choose, or only for a Deployment where another person registers Sign-in.
    if (value.default && saved === undefined && offered?.length === 1) continue;
    if (value.name === "client-id" && store.require().saved.values["sign-in-by"] !== "administrator") continue;
    if (value.name === "tables" && (await yes("list-tables", "List the Database's tables and columns, by name only, to choose from?"))) {
      const typeThem = () => run.say("The tables are not listed. Type them instead.");
      try {
        await opening(async (mayOpen) => tables(await openDeployment(run), mayOpen), typeThem);
      } catch (e) {
        if (!(e instanceof SignInRefused)) throw e;
        run.say(e.message.split("\n")[0]!.replace(/, so setup cannot list its tables\..*$/, "."));
        typeThem();
      }
    }
    await ask(value, value.name === "resource-group" ? undefined : offered, saved);
    // What there is to choose from depends on the subscription and the server.
    if (value.name === "subscription" || value.name === "database-server") choices = await check(run);
  }
  const code = await opening(
    async (mayOpen) => plan(await openDeployment(run), mayOpen),
    (address) => {
      throw new SetupStopped(`Setup cannot make a plan while the Database server's firewall blocks this computer, so nothing was changed. Your answers are saved. Run npm run setup:azure again and say yes, or ask whoever looks after the server to let ${address} in.`);
    },
  );
  if (!(await yes("apply", "Run this plan?"))) throw new SetupStopped(`Nothing was changed. To run this plan later: npm run setup:azure -- apply ${code}`);
  await apply(await openDeployment(run), code);
}
