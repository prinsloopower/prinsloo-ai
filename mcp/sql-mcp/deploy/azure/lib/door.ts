import { type Azure, isForbidden, isNotFound } from "./az.js";
import { type SqlAuth, type SqlSession, SetupStopped } from "./deps.js";
import { MARK, sha256 } from "./names.js";
import { SQL_API, type SqlServer } from "./azure-view.js";
import { connectProblem } from "./sql.js";
import type { Store } from "./store.js";

const WAKE_MS = 3 * 60_000;
const RETRY_MS = 5_000;
/** Longer than any run takes. A rule older than this is not in use, wherever it was opened. */
const RULE_LIFE_MS = 2 * 3_600_000;

/** The firewall stopped this computer, and this run was not told it may open it. */
export class FirewallBlocked extends SetupStopped {
  constructor(readonly address: string) {
    super(
      `The Database server's firewall blocks this computer (${address}). ` +
        `Run the same command with open-firewall after it to let setup add a rule for this one address, read what it needs, and remove the rule again.`,
    );
  }
}
/** Azure did not let this person add a firewall rule on the Database server, so setup cannot reach it from this computer. */
export class FirewallRefused extends SetupStopped {
  constructor(address: string, server: string) {
    super(
      `Azure did not let you add a firewall rule for this computer (${address}) on the Database server ${server}, so setup cannot reach the Database from here. ` +
        `Whoever administers that server can add the rule in the Azure portal, on the SQL server, under Networking, or give you the right to.`,
    );
  }
}
/** The Database refused a sign-in, which is not the same as not being reachable. */
export class SignInRefused extends SetupStopped {
  /** `brief` says it in one sentence, for where the steps after it do not apply. */
  constructor(message: string, readonly brief = message) {
    super(message);
  }
}

export const publicAccessOff = (server: string) =>
  new SetupStopped(
    `The Database server ${server} does not accept connections from public networks, so neither setup nor the Deployment can reach it. ` +
      `The setting is in the Azure portal, on that SQL server, under Networking, Public access. ` +
      `Turning it on reaches every database on the server, and makes its existing firewall rules apply again, so setup leaves that to whoever looks after the server.`,
  );

const prefixOf = (subscription: string, app: string) => `${MARK}-${sha256(`${subscription}/${app}`).slice(0, 10)}-`;
const hostOf = (host: string) => sha256(host).slice(0, 8);

/** The resource an Azure access token for the Database is asked for. */
export const DATABASE_RESOURCE = "https://database.windows.net/";

/**
 * The way to the Database. When the firewall blocks this computer and the run may open it, a rule for
 * this computer's address is added, and `close` removes it. The rule's name says which computer and
 * process made it, and when, so a later run can tell one left behind from one in use.
 */
export class Door {
  private rule: string | undefined;
  private readonly sessions: SqlSession[] = [];

  constructor(
    private readonly azure: Azure,
    private readonly store: Store,
    private readonly app: string,
    readonly server: SqlServer,
    private readonly mayOpen: boolean,
  ) {}

  private get run() {
    return this.azure.run;
  }

  /** A connection to a database on the server. Waits up to 3 minutes for a paused one to wake. */
  async connect(database: string, auth: SqlAuth): Promise<SqlSession> {
    if (!this.server.publicAccess) throw publicAccessOff(this.server.name);
    let until = this.run.deps.now() + WAKE_MS;
    let said = false;
    let answered = false;
    for (;;) {
      const attempt = this.run.deps.connect({ server: this.server.address, database }, auth);
      try {
        const session = await this.run.orStop(attempt);
        this.sessions.push(session);
        return session;
      } catch (e) {
        if (e instanceof SetupStopped) {
          // Ctrl+C left the connection on its way. Once it opens, it is closed, or it would keep setup running.
          attempt.then((s) => s.close(), () => undefined).catch(() => undefined);
          throw e;
        }
        const problem = connectProblem(e);
        if (problem.kind === "public_access_off") throw publicAccessOff(this.server.name);
        if (problem.kind === "refused") throw new SignInRefused(`The database ${database} on ${this.server.name} refused the sign-in.`);
        if (problem.kind === "unreachable") {
          throw new SetupStopped(`Setup could not reach ${this.server.address}: ${this.run.clean(String((e as Error)?.message ?? e))}. Check this computer's network, and that outbound port 1433 is open, then run the same command again.`);
        }
        if (problem.kind === "firewall" && !this.rule) {
          if (!this.mayOpen) throw new FirewallBlocked(problem.address);
          await this.open(problem.address);
          until = this.run.deps.now() + WAKE_MS;
          continue;
        }
        answered ||= problem.kind !== "no_answer";
        if (this.run.deps.now() >= until) {
          throw new SetupStopped(
            problem.kind === "firewall"
              ? `The Database server still refuses this computer after 3 minutes, though setup added a rule for it. Run the same command again.`
              : answered
                ? `The database ${database} did not wake within 3 minutes. Check it in the Azure portal, then run the same command again.`
                : `${this.server.address} did not answer within 3 minutes. Most likely this network blocks outbound port 1433, as many office networks do. Try another network, or ask whoever runs this one to allow it, then run the same command again.`,
          );
        }
        if (!said) {
          this.run.step(
            problem.kind === "firewall"
              ? "Waiting for the new firewall rule to take effect."
              : problem.kind === "paused"
                ? `Waiting for the database ${database} to wake. It can take a minute or two.`
                : `Waiting for ${this.server.address} to answer, for up to 3 minutes.`,
          );
        }
        said = true;
        await this.run.wait(RETRY_MS);
      }
    }
  }

  private async open(address: string) {
    const { host, pid } = this.run.deps.process;
    const name = `${prefixOf(this.azure.subscription!, this.app)}${hostOf(host)}-${pid}-${this.run.deps.now().toString(36)}`;
    this.run.step(`Adding a temporary firewall rule for this computer (${address}) on ${this.server.name}.`);
    // Recorded before it is made, so whatever happens next, this run or a later one looks for it.
    this.rule = name;
    this.store.update(this.app, (s) => (s.openRule = { subscription: this.azure.subscription!, group: this.server.group, server: this.server.name, name }));
    try {
      await this.azure.command([
        "sql", "server", "firewall-rule", "create", "--resource-group", this.server.group, "--server", this.server.name,
        "--name", name, "--start-ip-address", address, "--end-ip-address", address,
      ]);
    } catch (e) {
      if (!isForbidden(e)) throw e;
      // Refused, so there is no rule for this run or a later one to remove.
      this.rule = undefined;
      this.store.update(this.app, (s) => delete s.openRule);
      throw new FirewallRefused(address, this.server.name);
    }
  }

  /** Ends the connections and removes this run's rule, after success, failure and Ctrl+C alike. */
  async close(): Promise<void> {
    for (const s of this.sessions.splice(0)) await s.close().catch(() => undefined);
    if (!this.rule) return;
    const name = this.rule;
    this.rule = undefined;
    if (await removeRule(this.azure, this.store, this.app, this.server, name)) this.run.step("Removed the temporary firewall rule.");
  }
}

async function removeRule(azure: Azure, store: Store, app: string, server: { group: string; name: string }, name: string): Promise<boolean> {
  try {
    await azure.command(["sql", "server", "firewall-rule", "delete", "--resource-group", server.group, "--server", server.name, "--name", name], { evenIfStopped: true });
  } catch (e) {
    if (!isNotFound(e)) {
      azure.run.say(`Azure did not remove the temporary firewall rule ${name} on ${server.name}. The next run of setup removes it. You can also delete it in the Azure portal, on the SQL server, under Networking.`);
      return false;
    }
  }
  if (store.read(app)?.openRule?.name === name) store.update(app, (s) => delete s.openRule);
  return true;
}

/** Whether the run that opened a rule may still be using it. */
function inUse(name: string, prefix: string, me: { host: string; pid: number; isRunning(pid: number): boolean }, now: number): boolean {
  const m = /^([0-9a-f]{8})-(\d+)-([0-9a-z]+)$/.exec(name.slice(prefix.length));
  if (!m) return false;
  const [, host, pid, since] = m;
  if (now - parseInt(since!, 36) > RULE_LIFE_MS) return false;
  // On another computer, only its age can tell.
  if (host !== hostOf(me.host)) return true;
  return Number(pid) !== me.pid && me.isRunning(Number(pid));
}

/** Removes any rule an earlier run of this Deployment's left behind, and leaves one that is in use. */
export async function removeLeftoverRules(azure: Azure, store: Store, app: string, server: SqlServer): Promise<void> {
  const prefix = prefixOf(azure.subscription!, app);
  for (const rule of await azure.list<{ name: string }>(`${server.id}/firewallRules?api-version=${SQL_API}`)) {
    if (!rule.name.startsWith(prefix) || inUse(rule.name, prefix, azure.run.deps.process, azure.run.deps.now())) continue;
    if (await removeRule(azure, store, app, server, rule.name)) azure.run.say(`Removed a temporary firewall rule that an earlier run left on ${server.name}.`);
  }
}

/** The same for the forms that do not otherwise look at Azure: only a rule this computer recorded is looked for. */
export async function removeRecordedRule(azureFor: (subscription: string) => Azure, store: Store, app: string): Promise<void> {
  const rule = store.read(app)?.openRule;
  if (!rule) return;
  const azure = azureFor(rule.subscription);
  if (inUse(rule.name, prefixOf(rule.subscription, app), azure.run.deps.process, azure.run.deps.now())) return;
  if (await removeRule(azure, store, app, { group: rule.group, name: rule.server }, rule.name)) azure.run.say(`Removed a temporary firewall rule that an earlier run left on ${rule.server}.`);
}
