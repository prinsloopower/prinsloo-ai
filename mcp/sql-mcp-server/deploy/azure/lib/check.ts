import { Azure, NO_AZ } from "./az.js";
import {
  ASSIGN_ACTIONS, CREATE_ACTIONS, FIREWALL_ACTIONS, type SqlServer, type Subscription, allowsAzureServices, databases, groupId, groups, isDatabaseAdmin, may, mayRegister, missingProviders, mayRegisterProviders, askToRegister, myId,
  sqlServers, subscriptions,
} from "./azure-view.js";
import { type Run, type RunResult, SetupStopped } from "./deps.js";
import { publicAccessOff, removeLeftoverRules } from "./door.js";
import { Graph } from "./graph.js";
import { Store } from "./store.js";

const MIN_CLI = "2.54.0";

/** What `check` found to choose from, for the prompts of the interactive form. */
export type Choices = { cli: boolean; subscriptions: Subscription[]; servers: SqlServer[]; databases: string[]; groups: string[] };

/** `check`: reports what is ready and what is not, each with one thing to do. Changes nothing but a leftover rule of its own. */
export async function check(run: Run): Promise<Choices> {
  const store = new Store(run.deps.files);
  const app = store.current();
  const values = app ? store.read(app)!.values : {};
  const choices: Choices = { cli: false, subscriptions: [], servers: [], databases: [], groups: [] };
  let missing = 0;
  const ready = (what: string) => run.say(`ready    ${what}`);
  const todo = (what: string, action: string) => {
    missing++;
    run.say(`MISSING  ${what}\n         ${action}`);
  };
  /** A value can only be set once there is a Deployment to hold it. */
  const setting = (form: string) => `npm run setup:azure -- ${app ? form : `set app-name <name>, then npm run setup:azure -- ${form}`}`;
  const found = (what: string, items: string[]) => run.say(`found    ${what}:${items.length > 0 ? `\n${items.map((i) => `         ${i}`).join("\n")}` : " none"}`);
  const finish = () => {
    run.say(missing === 0 ? "\nEverything setup needs is ready." : `\n${missing} ${missing === 1 ? "thing needs" : "things need"} doing first. Then run check again.`);
    return choices;
  };

  // 1. The tools.
  const version = await toolVersion(run);
  if (!version) {
    todo("the Azure CLI", NO_AZ);
    return finish();
  }
  choices.cli = true;
  if (older(version, MIN_CLI)) todo(`the Azure CLI ${MIN_CLI} or later; this is ${version}`, "Run az upgrade.");
  else ready(`the Azure CLI ${version}`);
  if ((await run.deps.az(["bicep", "version"])).code === 0) ready("Bicep, which the Azure CLI uses for the templates");
  else todo("Bicep, which the Azure CLI uses for the templates", "Run az bicep install.");

  // 2. The sign-in and the subscription.
  try {
    choices.subscriptions = await subscriptions(new Azure(run));
  } catch (e) {
    if (!(e instanceof SetupStopped)) throw e;
    run.check();
    if (/az login|AADSTS|expired|refresh token/i.test(e.message)) todo("your Azure sign-in", "Run az login, and choose the account that will deploy.");
    else todo("the list of your subscriptions", `Azure did not give it: ${e.message}`);
    return finish();
  }
  const subs = choices.subscriptions;
  const subscription = values.subscription ? subs.find((s) => s.id === values.subscription) : subs.length === 1 ? subs[0] : undefined;
  if (!subscription) {
    found("subscriptions your Azure sign-in reaches", subs.map((s) => `${s.id}  ${s.name}`));
    todo("the subscription", `Choose one of those: ${setting("set subscription <id>")}`);
    return finish();
  }
  ready(`your Azure sign-in, with the subscription ${subscription.name} (${subscription.id})`);
  const azure = new Azure(run, subscription.id);
  const graph = new Graph(azure);

  // 3. What the subscription holds.
  const [servers, allGroups, providers, me, registers] = await Promise.all([sqlServers(azure), groups(azure), missingProviders(azure), myId(graph), mayRegister(graph)]);
  choices.servers = servers;
  choices.groups = allGroups.map((g) => g.name);
  found("SQL servers", servers.map((s) => `${s.name}  (${s.location})`));
  found("resource groups", allGroups.map((g) => `${g.name}  (${g.location})`));
  if (providers.unseen.length > 0) run.say(`note     you may not see whether the resource providers ${providers.unseen.join(", ")} are registered. If one is not, apply stops and names it.`);
  if (providers.missing.length > 0) {
    const names = providers.missing.join(", ");
    if (await mayRegisterProviders(azure, providers.missing)) ready(`the resource providers, except ${names}, which apply registers`);
    else todo(`the resource providers ${names}, which you cannot register`, askToRegister(providers.missing));
  } else if (providers.unseen.length === 0) ready("the resource providers the templates use");

  // 4. The rights to create resources.
  const wanted = values["resource-group"];
  const group = allGroups.find((g) => g.name.toLowerCase() === wanted?.toLowerCase())?.name;
  const scope = group ? groupId(subscription.id, group) : `/subscriptions/${subscription.id}`;
  const on = group ? `the resource group ${group}` : "the subscription";
  const [creates, assigns] = await Promise.all([may(azure, scope, CREATE_ACTIONS), may(azure, scope, ASSIGN_ACTIONS)]);
  const roles = "You need Owner there, or Contributor together with User Access Administrator or Role Based Access Control Administrator. Ask whoever manages the subscription.";
  if (creates && assigns) {
    ready(`your rights to create the Deployment on ${on}`);
    run.say("         If your right to assign roles has a condition, it must allow Key Vault Secrets User and Key Vault Secrets Officer.");
  } else if (group || wanted) todo(`your rights on ${on}: ${creates ? "you cannot assign roles there" : "you cannot create what the Deployment needs"}`, roles);
  else run.say(`note     you cannot create a resource group in this subscription. Set an existing one you have rights on, then check again: ${setting("set resource-group <name>")}`);

  // 5. Sign-in, which another person can register.
  if (registers) ready("your right to register an application in Entra ID");
  else run.say("note     you cannot register an application in Entra ID. Another person can: apply prints the steps for them.");

  // 6. The Database server.
  const server = values["database-server"] ? servers.find((s) => s.name.toLowerCase() === values["database-server"]) : servers.length === 1 ? servers[0] : undefined;
  if (!server) {
    todo("the Database server", servers.length === 0 ? "Choose the subscription that holds it." : `Choose one of the SQL servers above: ${setting("set database-server <name>")}`);
    return finish();
  }
  if (app) await removeLeftoverRules(azure, store, app, server);
  choices.databases = await databases(azure, server);
  found(`databases on ${server.name}`, choices.databases);
  if (server.publicAccess) ready(`public network access on ${server.name}`);
  else todo(`public network access on ${server.name}`, publicAccessOff(server.name).message);
  if (server.entraOnly) todo(`sign-in with a password on ${server.name}`, `It accepts Microsoft Entra sign-in only, and the Database account signs in with a password. The setting is in the Azure portal, on that SQL server, under Microsoft Entra ID. It changes how everyone signs in, so setup never changes it.`);
  else ready(`sign-in with a password on ${server.name}`);
  if (await isDatabaseAdmin(graph, server, me)) ready(`your Azure sign-in as ${server.name}'s Microsoft Entra administrator, which makes the Database account`);
  else {
    run.say(
      `note     you are not ${server.name}'s Microsoft Entra administrator${server.admin ? `, which is ${server.admin.login}` : "; it has none"}. ` +
        `Either become one, in the Azure portal, on that SQL server, under Microsoft Entra ID, or let a Database administrator run the SQL that plan prints.`,
    );
  }
  const [firewall, open] = await Promise.all([may(azure, server.id, FIREWALL_ACTIONS), allowsAzureServices(azure, server)]);
  if (firewall) ready(`your right to change ${server.name}'s firewall`);
  else todo(`your right to change ${server.name}'s firewall`, "You need SQL Security Manager, Contributor or Owner on that server. Ask whoever manages it.");
  if (open) ready(`"Allow Azure services" on ${server.name}`);
  else run.say(`note     "Allow Azure services" is off on ${server.name}. The plan turns it on, because the Deployment needs it.`);
  return finish();
}

async function toolVersion(run: Run): Promise<string | undefined> {
  let result: RunResult;
  try {
    result = await run.deps.az(["version", "--output", "json"]);
  } catch (e) {
    if ((e as { code?: string }).code === "ENOENT") return undefined;
    throw e;
  }
  return /"azure-cli":\s*"([\d.]+)/.exec(result.stdout)?.[1];
}

/** Compares versions number by number, so 2.9 is older than 2.54. */
function older(a: string, b: string): boolean {
  const [x, y] = [a, b].map((v) => v.split(".").map(Number)) as [number[], number[]];
  for (let i = 0; i < 3; i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) < (y[i] ?? 0);
  return false;
}
