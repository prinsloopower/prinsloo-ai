import { readNodeSettings } from "../../../src/node-deps.js";
import { type Azure, CallFailed, OUTAGE_STATUSES, throughOutage } from "./az.js";
import { type Run, SetupStopped } from "./deps.js";

const API = "api-version=7.4";
const ROLE_MS = 10 * 60_000;
const RETRY_MS = 15_000;

/** The secrets, as the templates name them in the vault. */
export type SecretName = "DATABASE-URL" | "SERVER-SECRET" | "IDP-CLIENT-SECRET";
export type Secret = { value: string; tags: Record<string, string>; updated: number };

/**
 * The Deployment's Key Vault. Its secrets are read and written in the body of an HTTPS request, never
 * through the Azure CLI, whose arguments and files would hold them.
 */
export class Vault {
  private constructor(
    private readonly run: Run,
    readonly name: string,
    private readonly token: string,
    private readonly patient: boolean,
  ) {}

  /** `patient` waits up to 10 minutes for the role stage 1 gives on a new vault to take effect. */
  static async open(azure: Azure, name: string, patient: boolean): Promise<Vault> {
    return new Vault(azure.run, name, await azure.token("https://vault.azure.net"), patient);
  }

  /** A secret, or undefined when there is none. A read is tried again through a short outage. */
  async get(name: SecretName): Promise<Secret | undefined> {
    const response = await throughOutage(this.run, "Key Vault", async () => {
      const r = await this.request("GET", name);
      if (OUTAGE_STATUSES.includes(r.status)) throw new CallFailed(`GET https://${this.name}.vault.azure.net/secrets/${name}`, `it answered with status ${r.status}`, r.status);
      return r;
    });
    if (response.status === 404) return undefined;
    if (!response.ok) throw await this.refused("read", name, response);
    const s = (await response.json()) as { value: string; tags?: Record<string, string>; attributes: { updated: number } };
    return { value: this.run.hide(s.value), tags: s.tags ?? {}, updated: s.attributes.updated * 1000 };
  }

  async put(name: SecretName, value: string, tags: Record<string, string> = {}): Promise<void> {
    this.run.hide(value);
    const response = await this.request("PUT", name, JSON.stringify({ value, tags }));
    if (!response.ok) throw await this.refused("write", name, response);
  }

  private async request(method: string, name: SecretName, body?: string): Promise<Response> {
    const until = this.run.deps.now() + ROLE_MS;
    for (let said = false; ; said = true) {
      let response: Response | undefined;
      let problem: unknown;
      try {
        response = await this.run.orStop(
          this.run.deps.fetch(`https://${this.name}.vault.azure.net/secrets/${name}?${API}`, {
            method,
            headers: { authorization: `Bearer ${this.token}`, ...(body ? { "content-type": "application/json" } : {}) },
            ...(body ? { body } : {}),
          }),
        );
      } catch (e) {
        if (e instanceof SetupStopped) throw e;
        problem = e;
      }
      // 403 until the new role applies; a new vault's name can also take a while to resolve.
      const waits = this.patient && (problem !== undefined || response?.status === 403);
      if (!waits || this.run.deps.now() >= until) {
        if (response) return response;
        throw new SetupStopped(`Setup could not reach the vault ${this.name}: ${this.run.clean(String((problem as Error)?.message ?? problem))}. Check this computer's network, then run the same command again.`);
      }
      if (!said) this.run.step("Waiting for your new role on the vault to take effect. It can take up to 10 minutes.");
      await this.run.wait(RETRY_MS);
    }
  }

  private async refused(what: "read" | "write", name: SecretName, response: Response): Promise<Error> {
    const body = (await response.json().catch(() => ({}))) as { error?: { code?: string; message?: string } };
    const why = body.error?.message ?? body.error?.code ?? `status ${response.status}`;
    const role = response.status === 403 ? " You need the Key Vault Secrets Officer role on that vault, which stage 1 gives the person who runs it." : "";
    return new SetupStopped(`The vault ${this.name} refused to ${what} ${name}: ${this.run.clean(why)}.${role} Then run the same command again.`);
  }
}

export type Connection = { server: string; database: string; account: string; password: string };

/** The Database account's connection string, in the form the Server reads. Braces keep any character in a value from ending it. */
export function connectionString(c: Connection): string {
  const value = (v: string) => `{${v.replace(/}/g, "}}")}}`;
  return `Server=tcp:${c.server},1433;Database=${value(c.database)};User Id=${c.account};Password=${value(c.password)};Encrypt=true`;
}

/** Reads a connection string as the Server does; undefined when the Server would refuse it. */
export function readConnection(text: string): Connection | undefined {
  const read = readNodeSettings({ ENGINE: "mssql", DATABASE_URL: text, PUBLIC_URL: "https://unused.invalid" });
  if (!read.ok) return undefined;
  const { server, database, user, password } = read.settings.connection;
  return server && database && user && password ? { server, database, account: user, password } : undefined;
}
