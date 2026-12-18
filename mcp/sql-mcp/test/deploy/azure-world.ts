import type { Prompt } from "../../deploy/cloudflare/lib/setup.js";
import { CATALOG_SQL, type Held, PUBLIC_SQL, heldSql, rolesSql, userSql } from "../../deploy/azure/lib/account.js";
import type { AzureDeps, RunResult, SqlAuth, SqlSession, SqlTarget } from "../../deploy/azure/lib/deps.js";
import { uniqueString } from "../../deploy/azure/lib/names.js";
import { setupAzure } from "../../deploy/azure/lib/setup.js";

/** A stand-in for an Azure subscription, its Entra ID directory, a Database server and the Operator's terminal and files. */
export type World = ReturnType<typeof azureWorld>;

export const SUB = "11111111-2222-4333-8444-555555555555";
export const OTHER_SUB = "99999999-2222-4333-8444-555555555555";
export const TENANT = "aaaaaaaa-2222-4333-8444-555555555555";
/** The directory of another organisation, which the Azure CLI's default subscription can be in. */
export const OTHER_TENANT = "aaaaaaaa-9999-4333-8444-555555555555";
export const ME = "bbbbbbbb-2222-4333-8444-555555555555";
export const APP = "sql-mcp";
export const GROUP = "sql-mcp-rg";
export const ADDRESS = "203.0.113.7";
export const MARK_TAG = "sql-mcp-setup";
export const mark = (app = APP, group = GROUP) => `${SUB}/${group}/${app}`;
export const SERVER_ID = `/subscriptions/${SUB}/resourceGroups/data-rg/providers/Microsoft.Sql/servers/contoso-sql`;
const GRAPH = "https://graph.microsoft.com/v1.0";
const OTHER_GRAPH_TOKEN = "graph-access-token-of-another-directory";
/** The access tokens the stand-in gives, which no output may hold. */
export const TOKENS = { database: "database-access-token-value", vault: "vault-access-token-value", graph: "graph-access-token-value" };

type Resource = { id: string; name: string; type: string; location: string; tags: Record<string, string>; properties: Record<string, any> };
type User = { type: string; mark?: string; password?: string; held: Held[]; roles?: string[] };
type Registration = { id: string; appId: string; displayName: string; tags: string[]; web: { redirectUris: string[] }; passwordCredentials: { keyId: string; displayName: string; endDateTime: string }[]; secrets: Map<string, string> };
type Secret = { value: string; tags: Record<string, string>; updated: number };

export type FakeDatabase = { tables: { schema: string; name: string; columns: [string, string][] }[]; users: Map<string, User>; publicGrants: { class: number; schema_name: string | null; object_name: string | null }[]; pausedFor: number };

export const VALUES_SET: Record<string, string> = { "app-name": APP, "resource-group": GROUP, "audit-retention-days": "90", tables: "sales.orders, sales.customers(id, name)" };

export function azureWorld(opts: { values?: Record<string, string>; answers?: Record<string, string | string[]> } = {}) {
  let stop = new AbortController();
  const state = {
    cli: "2.93.0" as string | null,
    bicep: true,
    signedIn: true,
    subscriptions: [{ id: SUB, name: "Contoso", tenantId: TENANT, state: "Enabled", cloudName: "AzureCloud" }],
    providers: new Map([["Microsoft.App", "Registered"], ["Microsoft.OperationalInsights", "NotRegistered"], ["Microsoft.ManagedIdentity", "Registered"], ["Microsoft.KeyVault", "Registered"]]),
    groups: new Map<string, { name: string; location: string; tags: Record<string, string> }>([["data-rg", { name: "data-rg", location: "westeurope", tags: {} }]]),
    resources: new Map<string, Resource>(),
    deletedVaults: new Map<string, { name: string; location: string; tags: Record<string, string>; secrets: Map<string, Secret> }>(),
    vaults: new Map<string, Map<string, Secret>>(),
    server: { publicNetworkAccess: "Enabled", entraOnly: false, adminSid: ME as string | null, adminType: "User" },
    /** The other SQL servers in the subscription. */
    otherServers: [] as string[],
    rules: new Map<string, { start: string; end: string }>(),
    databases: new Map<string, FakeDatabase>(),
    /** What the person may do where the Deployment goes, and, when it is less, on the whole subscription. */
    actions: ["*"],
    subscriptionActions: undefined as string[] | undefined,
    mayCreateApps: true,
    /** Whether the person may list and read registrations in Entra ID, and delete one setup made. */
    mayReadApps: true,
    mayDeleteApps: true,
    directoryRoles: [] as string[],
    myGroups: [] as string[],
    registrations: new Map<string, Registration>(),
    servicePrincipals: new Set<string>(),
    /** What was registered in the other organisation's directory, by mistake. */
    strayRegistrations: new Map<string, Registration>(),
    /** How many requests a new vault refuses while the person's role takes effect. */
    roleDelay: 0,
    /** How many times stage 2 fails because the new identity's role has not taken effect. */
    identityDelay: 0,
    /** Names of resources a lock keeps. */
    locked: new Set<string>(),
    /** Names of resources the person may not read, and those they may read but not delete. */
    unseen: new Set<string>(),
    undeletable: new Set<string>(),
    /** How many more times a deleted resource is still listed while Azure deletes it. */
    deleting: new Map<string, { resource: Resource; left: number }>(),
    /** How many times a stage answers that an earlier run of it is still going. */
    busy: 0,
    smokeOutput: "" as string,
    rulesBlock: true,
    /** The network this computer is on blocks port 1433, so nothing answers. */
    portBlocked: false,
    /** The Database server was deleted. */
    serverGone: false,
    purgeAllowed: true,
    /** Azure refuses to delete a firewall rule. */
    keepsRules: false,
    /** The person may not add firewall rules on the Database server. */
    rulesRefused: false,
    running: new Set<number>(),
    now: Date.UTC(2026, 11, 14, 9, 0, 0),
    /** The change at which something goes wrong, counting from 1, and what: a failure before or after it takes effect, or Ctrl+C. */
    trouble: undefined as undefined | { at: number; what: "fails before" | "fails after" | "interrupts" },
  };
  state.databases.set("sales", {
    tables: [
      { schema: "sales", name: "orders", columns: [["id", "int"], ["customer_id", "int"], ["total", "decimal(10,2)"]] },
      { schema: "sales", name: "customers", columns: [["id", "int"], ["name", "nvarchar(100)"], ["email", "nvarchar(200)"]] },
      { schema: "hr", name: "staff", columns: [["id", "int"], ["salary", "decimal(10,2)"]] },
    ],
    users: new Map([["dbo", { type: "S", held: [] }]]),
    publicGrants: [],
    pausedFor: 0,
  });

  const calls: string[][] = [];
  const said: string[] = [];
  const asked: Prompt[] = [];
  const files = new Map<string, string>([["deploy/azure/release.json", JSON.stringify({ version: "0.3.0", imageTag: "a".repeat(40) })]]);
  const requests: { method: string; url: string; body?: string }[] = [];
  /** Each request to Microsoft Graph, without its query. */
  const graphRequests: string[] = [];
  const statements: string[] = [];
  const connections: { target: SqlTarget; auth: SqlAuth }[] = [];
  /** Every change made in Azure, the Database or the vault, in order. */
  const changes: string[] = [];
  /** Every secret made anywhere, which nothing printed, written to a file or put in an argument may hold. */
  const secrets = new Set<string>(Object.values(TOKENS));
  let counter = 0;
  let changeCount = 0;

  /** Whether the person may do something that only a right on the whole subscription gives. */
  const mayOnSubscription = (action: string) =>
    (state.subscriptionActions ?? state.actions).some((p) => new RegExp(`^${p.replace(/[.]/g, "\\.").replace(/\*/g, ".*")}$`, "i").test(action));
  const inSubscription = (path: string) => /^\/subscriptions\/[^/]+\/providers\//.test(path);

  /** Makes one change, unless this is where the test wants trouble. */
  function change<T>(what: string, make: () => T): T {
    changeCount++;
    const trouble = state.trouble?.at === changeCount ? state.trouble.what : undefined;
    if (trouble === "fails before") throw new Error(`planted failure before ${what}`);
    changes.push(what);
    const made = make();
    if (trouble === "fails after") throw new Error(`planted failure after ${what}`);
    if (trouble === "interrupts") stop.abort();
    return made;
  }

  const ok = (value?: unknown): RunResult => ({ code: 0, stdout: value === undefined ? "" : JSON.stringify(value), stderr: "" });
  const bad = (stderr: string): RunResult => ({ code: 1, stdout: "", stderr: `ERROR: ${stderr}` });
  const notFound = () => bad('Not Found({"error":{"code":"ResourceNotFound","message":"not found"}})');
  const forbidden = (action: string) => bad(`Forbidden({"error":{"code":"AuthorizationFailed","message":"The client does not have authorization to perform action '${action}' over scope '/subscriptions/${SUB}'"}})`);
  const id = (type: string, name: string, group = GROUP) => `/subscriptions/${SUB}/resourceGroups/${group}/providers/${type}/${name}`;
  const vaultName = (app: string, group: string) => `kv-${uniqueString(`/subscriptions/${SUB}/resourceGroups/${group}`, app)}`;

  function put(type: string, name: string, group: string, tags: Record<string, string>, properties: Record<string, any>) {
    const key = id(type, name, group);
    state.resources.set(key.toLowerCase(), { id: key, name, type, location: state.groups.get(group)!.location, tags, properties });
  }

  /** A parameter file as Bicep reads it, where a string ends on its own line. */
  function parameters(file: string): Record<string, string> {
    const text = files.get(file);
    if (text === undefined) throw new Error(`no parameter file ${file}`);
    const escaped: Record<string, string> = { n: "\n", r: "\r", t: "\t" };
    return Object.fromEntries(
      text.split("\n").filter((line) => line && !/^(?:\/\/|using )/.test(line)).map((line) => {
        const m = /^param (\w+) = (?:'((?:\\.|[^'\\])*)'|([^\s']+))$/.exec(line);
        if (!m) throw new Error(`planted failure: ${file}: Error BCP004: The string at this location is not terminated: ${line}`);
        return [m[1]!, m[2] !== undefined ? m[2].replace(/\\(.)/g, (_, c: string) => escaped[c] ?? c) : m[3]!];
      }),
    );
  }

  /** Runs a stage as Azure would: all its resources exist afterwards, with the mark the parameter file gives. */
  function deploy(group: string, file: string, overrides: string[]) {
    const p = parameters(file);
    const tags: Record<string, string> = p.setupMark ? { [MARK_TAG]: p.setupMark } : {};
    const app = p.appName!;
    if (file.endsWith(".base.bicepparam")) {
      const vault = vaultName(app, group);
      const deleted = state.deletedVaults.get(vault);
      if (deleted && !overrides.includes("recoverVault=true")) return bad("ConflictError: a vault with the same name already exists in deleted state");
      put("Microsoft.OperationalInsights/workspaces", `log-${app}`, group, tags, { retentionInDays: Number(p.logRetentionDays) });
      put("Microsoft.App/managedEnvironments", `cae-${app}`, group, tags, {});
      put("Microsoft.ManagedIdentity/userAssignedIdentities", `id-${app}`, group, tags, {});
      put("Microsoft.KeyVault/vaults", vault, group, tags, {});
      if (!state.vaults.has(vault)) state.vaults.set(vault, deleted?.secrets ?? new Map());
      state.deletedVaults.delete(vault);
      const value = (v: string) => ({ type: "String", value: v });
      return ok({ properties: { outputs: { publicUrl: value(p.publicUrl || `https://${app}.kindhill.westeurope.azurecontainerapps.io`), environmentName: value(`cae-${app}`), identityName: value(`id-${app}`), vaultName: value(vault) } } });
    }
    const vault = state.vaults.get(p.vaultName!)!;
    if (state.identityDelay > 0) return state.identityDelay--, bad(`(ContainerAppOperationError) Failed to provision revision for container app '${app}'. Unable to get value using Managed identity id-${app} for secret database-url.`);
    for (const secret of ["DATABASE-URL", "SERVER-SECRET", "IDP-CLIENT-SECRET"]) if (!vault?.has(secret)) return bad(`ContainerAppSecretKeyVaultUrlInvalid: no ${secret}`);
    const optional = { IDP_SCOPES: p.idpScopes, PERMISSION_TIER: p.permissionTier, ROW_LIMIT: p.rowLimit, REDACTION: p.redaction, BOUNDARY: p.boundary };
    const env = [
      ...Object.entries({ ENGINE: "mssql", PUBLIC_URL: p.publicUrl, IDP_ISSUER: p.idpIssuer, IDP_CLIENT_ID: p.idpClientId, ...optional }).filter(([, v]) => v).map(([name, value]) => ({ name, value })),
      { name: "DATABASE_URL", secretRef: "database-url" },
      ...(p.rotating === "true" ? [{ name: "SERVER_SECRET_PREVIOUS", secretRef: "server-secret-previous" }] : []),
    ];
    state.now += 60_000;
    const stamp = new Date(state.now).toISOString().replace(/\D/g, "").slice(0, 14);
    put("Microsoft.App/containerApps", app, group, tags, { latestReadyRevisionName: `${app}--r${stamp}`, template: { containers: [{ image: `ghcr.io/prinsloopower/sql-mcp:${p.imageTag}`, env }] }, secretsRead: Object.fromEntries([...vault].map(([k, s]) => [k, s.value])) });
    return ok({ properties: { outputs: {} } });
  }

  /** Microsoft Graph, as one directory answers it. */
  function graph(method: string, path: string, body: any, directory: string): RunResult {
    const missing = () => bad('Not Found({"error":{"code":"Request_ResourceNotFound","message":"Resource does not exist"}})');
    const denied = () => bad('Forbidden({"error":{"code":"Authorization_RequestDenied","message":"Insufficient privileges to complete the operation."}})');
    if (!state.mayReadApps && path.startsWith("/applications") && method === "get") return denied();
    const shown = ({ secrets, ...r }: Registration) => ({ ...r, passwordCredentials: r.passwordCredentials.map((k) => ({ ...k, hint: secrets.get(k.keyId)?.slice(0, 3) ?? null })) });
    const registrations = directory === TENANT ? state.registrations : state.strayRegistrations;
    if (path.startsWith("/me?")) return ok({ id: directory === TENANT ? ME : "my-id-in-another-directory" });
    if (path.startsWith("/me/checkMemberGroups")) return ok({ value: (body.groupIds as string[]).filter((g) => state.myGroups.includes(g)) });
    if (path.startsWith("/me/transitiveMemberOf/")) return ok({ value: state.directoryRoles.map((displayName) => ({ displayName })) });
    if (path.startsWith("/policies/authorizationPolicy")) return ok({ defaultUserRolePermissions: { allowedToCreateApps: state.mayCreateApps } });
    if (path === "/applications" && method === "post") {
      return change("graph: create registration", () => {
        const n = ++counter;
        const r: Registration = { id: `object-${n}`, appId: `cccccccc-0000-4000-8000-${String(n).padStart(12, "0")}`, displayName: body.displayName, tags: body.tags, web: body.web, passwordCredentials: [], secrets: new Map() };
        registrations.set(r.id, r);
        return ok(shown(r));
      });
    }
    if (path.startsWith("/applications?")) {
      const tag = /t eq '([^']+)'/.exec(path)?.[1];
      return ok({ value: [...registrations.values()].filter((r) => r.tags.includes(tag!)).map(shown) });
    }
    if (path === "/servicePrincipals" && method === "post") return change("graph: create service principal", () => (state.servicePrincipals.add(body.appId), ok({ id: "sp" })));
    const byAppId = /^\/applications\(appId='([^']+)'\)/.exec(path)?.[1];
    if (byAppId) {
      const found = [...registrations.values()].find((x) => x.appId === byAppId);
      return found ? ok(shown(found)) : missing();
    }
    const principal = /^\/servicePrincipals\(appId='([^']+)'\)/.exec(path)?.[1];
    if (principal) return state.servicePrincipals.has(principal) ? ok({ id: "sp" }) : missing();
    const [, objectId, action] = /^\/applications\/([^/?]+)(?:\/(\w+))?/.exec(path) ?? [];
    const r = registrations.get(objectId ?? "");
    if (!r) return missing();
    if (method === "get") return ok(shown(r));
    if (method === "patch") return change("graph: change registration", () => (Object.assign(r, body), ok()));
    if (method === "delete") return state.mayDeleteApps ? change("graph: delete registration", () => (registrations.delete(r.id), ok())) : denied();
    if (action === "addPassword") {
      return change("graph: add client secret", () => {
        const keyId = `key-${++counter}`;
        const secretText = `client-secret-value-${counter}`;
        secrets.add(secretText);
        r.passwordCredentials.push({ keyId, displayName: body.passwordCredential.displayName, endDateTime: body.passwordCredential.endDateTime });
        r.secrets.set(keyId, secretText);
        return ok({ keyId, secretText });
      });
    }
    if (action === "removePassword") return change("graph: remove client secret", () => ((r.passwordCredentials = r.passwordCredentials.filter((k) => k.keyId !== body.keyId)), ok()));
    throw new Error(`the stand-in has no ${method} ${path}`);
  }

  function arm(method: string, url: string, body: any): RunResult {
    // The real CLI asks the directory of its default subscription, whichever one the call names.
    if (url.startsWith(GRAPH)) return graph(method, url.slice(GRAPH.length), body, state.subscriptions[0]!.tenantId);
    const path = url.split("?")[0]!;
    if (method === "delete") {
      const r = state.resources.get(path.toLowerCase());
      if (!r) return notFound();
      if (state.unseen.has(r.name) || state.undeletable.has(r.name)) return forbidden(`${r.type}/delete`);
      if (state.locked.has(r.name)) return bad(`Conflict({"error":{"code":"ScopeLocked","message":"The scope '${r.id}' cannot perform delete operation because following scope(s) are locked: 'keep-it'. Please remove the lock and try again."}})`);
      // Azure accepts it, and goes on deleting after it has answered.
      state.deleting.set(r.id.toLowerCase(), { resource: r, left: 2 });
      return deleteResource(r, `az rest delete ${r.name}`);
    }
    if (method !== "get") throw new Error(`the stand-in has no ${method} ${path}`);
    const provider = new RegExp(`^/subscriptions/${SUB}/providers/([\\w.]+)$`).exec(path)?.[1];
    if (provider) return ok({ registrationState: state.providers.get(provider) ?? "NotRegistered" });
    if (path.endsWith("/providers/Microsoft.Authorization/permissions")) return ok({ value: [{ actions: (inSubscription(path) && state.subscriptionActions) || state.actions, notActions: [] }] });
    if (path === `/subscriptions/${SUB}/resourcegroups`) return ok({ value: [...state.groups.values()] });
    const group = new RegExp(`^/subscriptions/${SUB}/resourcegroups/([^/]+)$`, "i").exec(path)?.[1];
    if (group) {
      const found = [...state.groups.values()].find((g) => g.name.toLowerCase() === group.toLowerCase());
      return found ? ok(found) : bad('Not Found({"error":{"code":"ResourceGroupNotFound","message":"not found"}})');
    }
    if (path === `/subscriptions/${SUB}/providers/Microsoft.KeyVault/deletedVaults`) {
      if (!mayOnSubscription("Microsoft.KeyVault/deletedVaults/read")) return forbidden("Microsoft.KeyVault/deletedVaults/read");
      return ok({ value: [...state.deletedVaults.values()].map((v) => ({ name: v.name, properties: { location: v.location, tags: v.tags } })) });
    }
    if (path === `/subscriptions/${SUB}/providers/Microsoft.Sql/servers`) {
      const server = (name: string) => ({
        id: SERVER_ID.replace("contoso-sql", name), name, location: "West Europe",
        properties: {
          fullyQualifiedDomainName: `${name}.database.windows.net`,
          publicNetworkAccess: state.server.publicNetworkAccess,
          ...(state.server.adminSid ? { administrators: { sid: state.server.adminSid, login: "dba@contoso.example", principalType: state.server.adminType, azureADOnlyAuthentication: state.server.entraOnly } } : {}),
        },
      });
      return ok({ value: [...(state.serverGone ? [] : ["contoso-sql"]), ...state.otherServers].map(server) });
    }
    if (path === `${SERVER_ID}/databases`) return ok({ value: ["master", ...state.databases.keys()].map((name) => ({ name })) });
    if (path === `${SERVER_ID}/firewallRules`) return ok({ value: [...state.rules].map(([name, r]) => ({ name, properties: { startIpAddress: r.start, endIpAddress: r.end } })) });
    const resource = state.resources.get(path.toLowerCase());
    if (resource && state.unseen.has(resource.name)) return forbidden(`${resource.type}/read`);
    const going = state.deleting.get(path.toLowerCase());
    if (!resource && going && going.left-- > 0) return ok(going.resource);
    return resource ? ok(resource) : notFound();
  }

  function deleteResource(r: Resource, what: string): RunResult {
    return change(what, () => {
      state.resources.delete(r.id.toLowerCase());
      if (r.type === "Microsoft.KeyVault/vaults") {
        state.deletedVaults.set(r.name, { name: r.name, location: r.location, tags: r.tags, secrets: state.vaults.get(r.name)! });
        state.vaults.delete(r.name);
      }
      return ok();
    });
  }

  async function az(args: string[]): Promise<RunResult> {
    calls.push(args);
    const option = (name: string) => args[args.indexOf(name) + 1]!;
    const options = (name: string) => args.flatMap((a, i) => (a === name ? [args[i + 1]!] : []));
    const is = (...words: string[]) => words.every((w, i) => args[i] === w);
    if (state.cli === null) throw Object.assign(new Error("spawn az ENOENT"), { code: "ENOENT" });
    try {
      if (is("version")) return ok({ "azure-cli": state.cli });
      if (is("bicep", "version")) return state.bicep ? ok("Bicep CLI version 0.49.2") : bad("Bicep CLI not found");
      if (!state.signedIn) return bad("Please run 'az login' to setup account.");
      if (is("account", "list")) return ok(state.subscriptions);
      if (is("account", "get-access-token")) {
        const resource = option("--resource");
        // A token for Microsoft Graph is for the directory of the subscription the call names.
        const tenant = state.subscriptions.find((s) => s.id === (args.includes("--subscription") ? option("--subscription") : state.subscriptions[0]!.id))!.tenantId;
        return ok({ accessToken: resource.includes("graph") ? (tenant === TENANT ? TOKENS.graph : OTHER_GRAPH_TOKEN) : resource.includes("vault") ? TOKENS.vault : TOKENS.database });
      }
      if (is("rest")) return arm(option("--method"), option("--url"), args.includes("--body") ? JSON.parse(option("--body")) : undefined);
      if (is("provider", "register") && !mayOnSubscription(`${option("--namespace")}/register/action`)) return forbidden(`${option("--namespace")}/register/action`);
      if (is("provider", "register")) return change("az provider register", () => (state.providers.set(option("--namespace"), "Registered"), ok()));
      if (is("group", "create")) {
        return change("az group create", () => {
          const [k, v] = option("--tags").split("=") as [string, string];
          state.groups.set(option("--name"), { name: option("--name"), location: option("--location"), tags: { [k]: v } });
          return ok({});
        });
      }
      if (is("deployment", "group", "create")) {
        if (state.busy > 0) return state.busy--, bad("(DeploymentActive) Unable to edit or replace deployment: previous deployment is still active");
        const [file, ...overrides] = options("--parameters") as [string, ...string[]];
        return change(`az deployment group create ${file.endsWith(".base.bicepparam") ? "stage 1" : "stage 2"}`, () => deploy(option("--resource-group"), file, overrides));
      }
      if (is("sql", "server", "firewall-rule", "create")) {
        if (state.rulesRefused) return forbidden("Microsoft.Sql/servers/firewallRules/write");
        return change("az sql server firewall-rule create", () => (state.rules.set(option("--name"), { start: option("--start-ip-address"), end: option("--end-ip-address") }), ok({})));
      }
      if (is("sql", "server", "firewall-rule", "delete")) {
        if (state.keepsRules) return bad("(Conflict) the server is busy");
        return change("az sql server firewall-rule delete", () => (state.rules.delete(option("--name")), ok()));
      }
      if (is("resource", "delete")) {
        const r = state.resources.get(option("--ids").toLowerCase());
        if (!r) return notFound();
        // The real command says this much and no more.
        if (state.locked.has(r.name)) return bad(`Some resources failed to be deleted (run with \`--verbose\` for more information):\n${r.id}`);
        return deleteResource(r, "az resource delete");
      }
      if (is("keyvault", "purge")) {
        if (!state.purgeAllowed || !mayOnSubscription("Microsoft.KeyVault/locations/deletedVaults/purge/action")) return bad("(AuthorizationFailed) The client does not have authorization to perform action 'purge'");
        return change("az keyvault purge", () => (state.deletedVaults.delete(option("--name")), ok()));
      }
    } catch (e) {
      // A planted failure reaches setup as the CLI's own would.
      if (e instanceof Error && e.message.startsWith("planted failure")) return bad(`(InternalServerError) ${e.message}`);
      throw e;
    }
    throw new Error(`the stand-in has no az ${args.join(" ")}`);
  }

  function session(db: FakeDatabase): SqlSession {
    const query = async (sql: string): Promise<unknown[]> => {
      statements.push(sql);
      if (sql === CATALOG_SQL) return db.tables.flatMap((t) => t.columns.map(([column_name, column_type]) => ({ schema_name: t.schema, table_name: t.name, column_name, column_type })));
      if (sql === PUBLIC_SQL) return db.publicGrants;
      for (const [name, u] of db.users) {
        if (sql === userSql(name)) return [{ type: u.type, authentication_type: 2, mark: u.mark ?? null }];
        if (sql === heldSql(name)) return u.held;
        if (sql === rolesSql?.(name)) return (u.roles ?? []).map((role_name) => ({ role_name }));
      }
      if (/^SELECT\b/.test(sql)) return [];
      return write(db, sql), [];
    };
    return { query: query as SqlSession["query"], close: async () => undefined };
  }

  /** Applies a batch setup sends: all of it, or none when it fails. */
  function write(db: FakeDatabase, sql: string) {
    change(sql.includes("DROP USER") ? "sql: drop account" : "sql: make or change account", () => {
      const unquote = (n: string) => n.slice(1, -1).replace(/]]/g, "]");
      const N = String.raw`\[(?:[^\]]|\]\])+\]`;
      const wanted = /AS nvarchar\(400\)\) = N'([^']*)'/.exec(sql)?.[1];
      const name = unquote(new RegExp(`(?:USER|TO|FROM) (${N})`).exec(sql)![1]!);
      const user = db.users.get(name);
      if (sql.includes("DROP USER")) return void (user?.mark === wanted && db.users.delete(name));
      const made = /CREATE USER/.test(sql);
      if (made && user) throw new Error(`User '${name}' already exists in the current database.`);
      if (!made && user?.mark !== wanted) throw new Error("This Database account was not made by setup for this Deployment, so it was not changed.");
      const next: User = made ? { type: "S", mark: /@value = N'([^']*)'/.exec(sql)![1]!, held: [{ class: 0, state: "G", permission_name: "CONNECT", schema_name: null, object_name: null, column_name: null }] } : { ...user!, held: [...user!.held] };
      const password = /WITH PASSWORD = N'([^']*)'/.exec(sql)?.[1];
      if (password) secrets.add((next.password = password));
      for (const m of sql.matchAll(new RegExp(String.raw`^(GRANT|REVOKE) ([A-Z ]+?)(?: ON (?:SCHEMA::(${N})|(${N})\.(${N})))?(?: \((.+)\))? (?:TO|FROM) ${N}`, "gm"))) {
        const [, verb, permission, schemaScope, schema, table, columns] = m;
        const scope = { class: schemaScope ? 3 : schema ? 1 : 0, schema_name: schemaScope ? unquote(schemaScope) : schema ? unquote(schema) : null, object_name: table ? unquote(table) : null };
        const listed: (string | null)[] = columns ? [...columns.matchAll(new RegExp(N, "g"))].map((c) => unquote(c[0])) : [null];
        if (verb === "REVOKE") next.held = next.held.filter((h) => !(h.permission_name === permission && h.class === scope.class && h.schema_name === scope.schema_name && h.object_name === scope.object_name && (columns ? listed.includes(h.column_name) : true)));
        else next.held.push(...listed.map((column_name) => ({ ...scope, state: "G", permission_name: permission!, column_name })));
      }
      db.users.set(name, next);
    });
  }

  async function connect(target: SqlTarget, auth: SqlAuth): Promise<SqlSession> {
    connections.push({ target, auth });
    const refuse = (message: string, code = "ELOGIN") => Object.assign(new Error(message), { code });
    if (state.portBlocked) {
      state.now += 15_000;
      throw refuse(`Failed to connect to ${target.server}:1433 in 15000ms`, "ETIMEOUT");
    }
    if (state.server.publicNetworkAccess === "Disabled") throw refuse("Connection was denied because Deny Public Network Access is set to Yes");
    if (state.rulesBlock && ![...state.rules.values()].some((r) => r.start <= ADDRESS && ADDRESS <= r.end && r.start !== "0.0.0.0")) {
      throw refuse(`Cannot open server 'contoso-sql' requested by the login. Client with IP address '${ADDRESS}' is not allowed to access the server.`);
    }
    const db = state.databases.get(target.database);
    if (!db) throw refuse(`Cannot open database "${target.database}" requested by the login. The login failed.`);
    if (db.pausedFor > 0) {
      db.pausedFor--;
      throw refuse(`Database '${target.database}' on server 'contoso-sql' is not currently available. Please retry the connection later.`);
    }
    if ("token" in auth) {
      const admin = state.server.adminSid === ME || state.myGroups.includes(state.server.adminSid ?? "");
      if (!admin || auth.token !== TOKENS.database) throw refuse("Login failed for user '<token-identified principal>'.");
    } else if (state.server.entraOnly || db.users.get(auth.user)?.password !== auth.password) throw refuse(`Login failed for user '${auth.user}'.`);
    return session(db);
  }

  /** Microsoft Graph over HTTPS, for the directory the token is for. */
  function graphFetch(url: URL, init: RequestInit): Response {
    const method = init.method ?? "GET";
    const path = decodeURIComponent(`${url.pathname.slice("/v1.0".length)}${url.search}`);
    graphRequests.push(`${method} ${GRAPH}${path.split("?")[0]}`);
    const token = (init.headers as Record<string, string>).authorization?.replace("Bearer ", "");
    const directory = token === TOKENS.graph ? TENANT : token === OTHER_GRAPH_TOKEN ? OTHER_TENANT : undefined;
    if (!directory) return Response.json({ error: { code: "InvalidAuthenticationToken", message: "Access token is empty." } }, { status: 401 });
    try {
      const { code, stdout, stderr } = graph(method.toLowerCase(), path, init.body ? JSON.parse(String(init.body)) : undefined, directory);
      if (code === 0) return new Response(stdout || null, { status: stdout ? 200 : 204 });
      return new Response(/\{.*\}/.exec(stderr)?.[0] ?? "", { status: stderr.includes("Not Found(") ? 404 : stderr.includes("Forbidden(") ? 403 : 500 });
    } catch (e) {
      return Response.json({ error: { code: "InternalServerError", message: (e as Error).message } }, { status: 500 });
    }
  }

  const vaultFetch = (async (input: string, init: RequestInit = {}) => {
    const url = new URL(input);
    if (url.hostname === "graph.microsoft.com") return graphFetch(url, init);
    requests.push({ method: init.method ?? "GET", url: input, ...(init.body ? { body: String(init.body) } : {}) });
    const json = (status: number, value: unknown) => new Response(JSON.stringify(value), { status, headers: { "content-type": "application/json" } });
    const vault = state.vaults.get(url.hostname.split(".")[0]!);
    if (!vault) throw new TypeError("fetch failed");
    if ((init.headers as Record<string, string>).authorization !== `Bearer ${TOKENS.vault}`) return json(401, { error: { code: "Unauthorized" } });
    if (state.roleDelay > 0) return state.roleDelay--, json(403, { error: { code: "Forbidden", message: "Caller is not authorized to perform action on resource." } });
    const name = url.pathname.split("/")[2]!;
    if (init.method === "PUT") {
      const { value, tags } = JSON.parse(String(init.body)) as { value: string; tags?: Record<string, string> };
      secrets.add(value);
      try {
        change(`vault: write ${name}`, () => vault.set(name, { value, tags: tags ?? {}, updated: Math.floor(state.now / 1000) }));
      } catch (e) {
        return json(500, { error: { code: "InternalServerError", message: (e as Error).message } });
      }
      return json(200, {});
    }
    const s = vault.get(name);
    return s ? json(200, { value: s.value, tags: s.tags, attributes: { updated: s.updated } }) : json(404, { error: { code: "SecretNotFound" } });
  }) as unknown as typeof fetch;

  const deps: AzureDeps = {
    az,
    connect,
    fetch: vaultFetch,
    script: async (path, url) => {
      const app = [...state.resources.values()].find((r) => r.type === "Microsoft.App/containerApps" && `https://${r.name}.kindhill.westeurope.azurecontainerapps.io` === url);
      if (!app) return { code: 1, stdout: "FAIL  healthz reaches the Database  (fetch failed)\n", stderr: "" };
      if (state.smokeOutput) return { code: 1, stdout: state.smokeOutput, stderr: "" };
      // The revision signs in with the secrets it read when it started.
      const read = app.properties.secretsRead as Record<string, string>;
      const env = Object.fromEntries((app.properties.template.containers[0].env as { name: string; value?: string }[]).map((e) => [e.name, e.value]));
      if (path === "scripts/smoke.mjs") {
        const c = /Database=\{(.+?)\};User Id=(.+?);Password=\{(.+)\};/.exec(read["DATABASE-URL"]!);
        const signsIn = c && state.databases.get(c[1]!)?.users.get(c[2]!)?.password === c[3] && state.rules.has("AllowAllWindowsAzureIps");
        return signsIn ? { code: 0, stdout: "PASS\n", stderr: "" } : { code: 1, stdout: 'FAIL  healthz reaches the Database  (status 200, body {"status":"ok","database":"unreachable"})\n', stderr: "" };
      }
      // As much as the real check sees: it stops at Entra ID's sign-in page, so it never uses the client secret.
      const registration = [...state.registrations.values()].find((r) => r.appId === env.IDP_CLIENT_ID);
      const works = registration && state.servicePrincipals.has(registration.appId) && registration.web.redirectUris.includes(`${url}/oauth/callback`);
      return works ? { code: 0, stdout: "PASS\n", stderr: "" } : { code: 1, stdout: "FAIL  the Identity provider accepts the Server's client ID and redirect URI  (status 200, AADSTS700016)\n", stderr: "" };
    },
    ask: async (p) => {
      asked.push(p);
      const answer = opts.answers?.[p.key];
      const given = Array.isArray(answer) ? answer.shift() : answer;
      if (p.hidden && given) secrets.add(given);
      return given ?? p.default ?? "";
    },
    say: (text) => void said.push(text),
    files: {
      read: (p) => files.get(p),
      write: (p, text) => void files.set(p, text),
      remove: (p) => void files.delete(p),
      list: () => [...files.keys()].filter((f) => !f.includes("/")),
    },
    randomBytes: (n) => new Uint8Array(n).map((_, i) => (i * 7 + ++counter * 13) % 256),
    sleep: async (ms) => void (state.now += ms),
    now: () => (state.now += 1),
    get signal() {
      return stop.signal;
    },
    process: { host: "operator-pc", pid: 4242, isRunning: (pid) => state.running.has(pid) },
  };

  const run = (...args: string[]) => setupAzure(args, deps);
  return {
    state, calls, said, asked, files, requests, graphRequests, statements, connections, changes, secrets, deps, run,
    database: () => state.databases.get("sales")!,
    output: () => said.join("\n"),
    /** The values a Deployment needs, saved through \`set\`. */
    async ready(values: Record<string, string> = {}) {
      for (const [name, value] of Object.entries({ ...VALUES_SET, ...opts.values, ...values })) await run("set", name, value);
    },
    /** Makes a plan with the firewall opened, and gives its code. */
    async plan() {
      said.length = 0;
      await run("plan", "open-firewall");
      return /Plan code: (\w+)/.exec(said.join("\n"))![1]!;
    },
    async removal() {
      said.length = 0;
      await run("remove");
      return /Removal code: (\w+)/.exec(said.join("\n"))![1]!;
    },
    /** The client secret the running Server signs Staff members in with, which none of setup's checks uses. */
    clientSecretRunning: () => state.resources.get(id("Microsoft.App/containerApps", APP).toLowerCase())!.properties.secretsRead["IDP-CLIENT-SECRET"] as string,
    /** Starts counting changes afresh, with trouble at one of them. */
    plant(trouble: NonNullable<typeof state.trouble>) {
      changeCount = 0;
      state.trouble = trouble;
    },
    vaultName: vaultName(APP, GROUP),
    resource: (type: string, name: string) => state.resources.get(id(type, name).toLowerCase()),
    addResource: put,
    /** As if the command were started again: nothing is planted, and Ctrl+C has not been pressed. */
    restart() {
      stop = new AbortController();
      state.trouble = undefined;
    },
    interrupt: () => stop.abort(),
  };
}

/** The message of the error \`work\` ends with; fails if it ends without one. */
export async function stopped(work: Promise<unknown>): Promise<string> {
  const error = await work.then(() => undefined, (e: unknown) => e);
  if (!(error instanceof Error)) throw new Error("expected setup to stop, and it finished");
  return error.message;
}
