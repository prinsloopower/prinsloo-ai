import { type Azure, CallFailed, isForbidden } from "./az.js";
import { SetupStopped } from "./deps.js";
import type { Graph } from "./graph.js";
import { MARK, PROVIDERS, type ResourceKey, resourcesOf } from "./names.js";

/** The API version of the SQL server requests, its firewall rules among them. */
export const SQL_API = "2021-11-01";

export type Subscription = { id: string; name: string; tenantId: string };
export type SqlServer = {
  id: string;
  name: string;
  group: string;
  address: string;
  location: string;
  publicAccess: boolean;
  /** It accepts Entra sign-in only, so no Database account with a password can sign in. */
  entraOnly: boolean;
  admin?: { sid: string; login: string; isGroup: boolean };
};
export type Group = { name: string; location: string };

/** The subscriptions the Azure sign-in reaches. */
export async function subscriptions(azure: Azure): Promise<Subscription[]> {
  const all = await azure.json<(Subscription & { state: string; cloudName: string })[]>(["account", "list"]);
  if (all.length === 0) throw new SetupStopped("Azure needs you to sign in. Run az login, choose the right account in the browser, then run the same command again.");
  return all.filter((s) => s.state === "Enabled" && s.cloudName === "AzureCloud").map(({ id, name, tenantId }) => ({ id, name, tenantId }));
}

export async function sqlServers(azure: Azure): Promise<SqlServer[]> {
  type Raw = {
    id: string;
    name: string;
    location: string;
    properties: {
      fullyQualifiedDomainName: string;
      publicNetworkAccess?: string;
      administrators?: { sid?: string; login?: string; principalType?: string; azureADOnlyAuthentication?: boolean };
    };
  };
  const all = await azure.list<Raw>(`/subscriptions/${azure.subscription}/providers/Microsoft.Sql/servers?api-version=${SQL_API}&$expand=administrators/activedirectory`);
  return all.map((s) => {
    const a = s.properties.administrators;
    return {
      id: s.id,
      name: s.name,
      group: /\/resourceGroups\/([^/]+)\//i.exec(s.id)![1]!,
      address: s.properties.fullyQualifiedDomainName,
      location: s.location.toLowerCase().replace(/\s+/g, ""),
      publicAccess: s.properties.publicNetworkAccess !== "Disabled",
      entraOnly: a?.azureADOnlyAuthentication === true,
      ...(a?.sid ? { admin: { sid: a.sid, login: a.login ?? a.sid, isGroup: a.principalType !== "User" } } : {}),
    };
  });
}

export async function databases(azure: Azure, server: SqlServer): Promise<string[]> {
  const all = await azure.list<{ name: string }>(`${server.id}/databases?api-version=${SQL_API}`);
  return all.map((d) => d.name).filter((n) => n !== "master");
}

/** Where a resource group is, as Azure gives it. */
const groupUrl = (subscription: string, group: string) => `/subscriptions/${subscription}/resourcegroups/${group}?api-version=2021-04-01`;
export const groupExists = async (azure: Azure, group: string) => (await azure.get(groupUrl(azure.subscription!, group))) !== undefined;

export async function groups(azure: Azure): Promise<Group[]> {
  const all = await azure.list<Group>(`/subscriptions/${azure.subscription}/resourcegroups?api-version=2021-04-01`);
  return all.map(({ name, location }) => ({ name, location }));
}

export const groupId = (subscription: string, group: string) => `/subscriptions/${subscription}/resourceGroups/${group}`;

/** The firewall rule that is "Allow Azure services and resources to access this server". */
export const AZURE_SERVICES_RULE = "AllowAllWindowsAzureIps";
export async function allowsAzureServices(azure: Azure, server: SqlServer): Promise<boolean> {
  const rules = await azure.list<{ properties: { startIpAddress: string; endIpAddress: string } }>(`${server.id}/firewallRules?api-version=${SQL_API}`);
  return rules.some((r) => r.properties.startIpAddress === "0.0.0.0" && r.properties.endIpAddress === "0.0.0.0");
}

/** The resource providers that are not registered, and those whose state this person may not see. */
export async function missingProviders(azure: Azure): Promise<{ missing: string[]; unseen: string[] }> {
  const states = await Promise.all(
    PROVIDERS.map((p) =>
      azure.get<{ registrationState: string }>(`/subscriptions/${azure.subscription}/providers/${p}?api-version=2021-04-01`).then(
        (found) => found?.registrationState,
        (e) => {
          if (isForbidden(e)) return "unseen";
          throw e;
        },
      ),
    ),
  );
  return { missing: PROVIDERS.filter((_, i) => states[i] !== "Registered" && states[i] !== "unseen"), unseen: PROVIDERS.filter((_, i) => states[i] === "unseen") };
}

/** Registering one is a right on the subscription, which rights on a resource group do not give. */
export const mayRegisterProviders = (azure: Azure, providers: string[]) => may(azure, `/subscriptions/${azure.subscription}`, providers.map((p) => `${p}/register/action`));
export const askToRegister = (providers: string[]) =>
  `That is a right on the whole subscription. Ask whoever manages it to run, once: ${providers.map((p) => `az provider register --namespace ${p}`).join(", then ")}`;

/** Whether the person may do each action at a scope: a resource group, a server or the subscription. */
export async function may(azure: Azure, scope: string, actions: string[]): Promise<boolean> {
  const held = await azure.list<{ actions: string[]; notActions: string[] }>(`${scope}/providers/Microsoft.Authorization/permissions?api-version=2022-04-01`).catch((e) => {
    // Someone with no rights at a scope may not ask what they are.
    if (isForbidden(e)) return [];
    throw e;
  });
  const covers = (pattern: string, action: string) => new RegExp(`^${pattern.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*")}$`, "i").test(action);
  return actions.every((a) => held.some((h) => h.actions.some((p) => covers(p, a)) && !h.notActions.some((p) => covers(p, a))));
}

/** What stage 1 creates, and the two roles it gives on the vault. */
export const CREATE_ACTIONS = [
  "Microsoft.Resources/deployments/write",
  "Microsoft.App/containerApps/write",
  "Microsoft.App/managedEnvironments/write",
  "Microsoft.OperationalInsights/workspaces/write",
  "Microsoft.ManagedIdentity/userAssignedIdentities/write",
  "Microsoft.KeyVault/vaults/write",
];
export const ASSIGN_ACTIONS = ["Microsoft.Authorization/roleAssignments/write"];
export const FIREWALL_ACTIONS = ["Microsoft.Sql/servers/firewallRules/write", "Microsoft.Sql/servers/firewallRules/delete"];

/** The object id, in Entra ID, of the person running setup. */
export async function myId(graph: Graph): Promise<string> {
  try {
    const me = await graph.get<{ id: string }>("/me?$select=id");
    if (me) return me.id;
  } catch (e) {
    // What Microsoft Graph answers to a sign-in that is not a person's.
    if (!(e instanceof CallFailed && e.status === 400)) throw e;
  }
  throw new SetupStopped("Setup needs a person's Azure sign-in, not a service principal's. Run az login, then run the same command again.");
}

/** Whether the person is the server's Microsoft Entra administrator, or in the group that is. */
export async function isDatabaseAdmin(graph: Graph, server: SqlServer, me: string): Promise<boolean> {
  if (!server.admin) return false;
  if (server.admin.sid === me) return true;
  if (!server.admin.isGroup) return false;
  const found = await graph.ask<{ value: string[] }>("/me/checkMemberGroups", { groupIds: [server.admin.sid] });
  return found.value.includes(server.admin.sid);
}

const APP_ROLES = new Set(["Global Administrator", "Application Administrator", "Cloud Application Administrator", "Application Developer"]);

/** Whether the person may register an application: the directory lets every member, or a role lets them. */
export async function mayRegister(graph: Graph): Promise<boolean> {
  const policy = await graph.get<{ defaultUserRolePermissions?: { allowedToCreateApps?: boolean } }>("/policies/authorizationPolicy?$select=defaultUserRolePermissions").catch((e) => {
    if (isForbidden(e)) return undefined;
    throw e;
  });
  if (policy?.defaultUserRolePermissions?.allowedToCreateApps) return true;
  // Microsoft documents a cast like this one as needing an advanced query.
  const roles = await graph.list<{ displayName: string }>("/me/transitiveMemberOf/microsoft.graph.directoryRole?$select=displayName&$count=true", { ConsistencyLevel: "eventual" });
  return roles.some((r) => APP_ROLES.has(r.displayName));
}

export type Resource = { id: string; name: string; location: string; tags?: Record<string, string> | null; properties: Record<string, unknown> };
export type Found = { key: ResourceKey; label: string; name: string; id: string; api: string; state: "absent" | "ours" | "other"; resource?: Resource };
/** A resource as `remove` sees it: found, or "unseen" when the person may not read it. */
export type FoundOrUnseen = Found | (Omit<Found, "state" | "resource"> & { state: "unseen" });

/** Each resource the templates would make, as it is now: absent, carrying this Deployment's mark, or something else's. */
export async function findResources(azure: Azure, group: string, app: string, mark: string): Promise<Found[]> {
  return Promise.all(spotsOf(azure, group, app).map(async (s) => asFound(s, await azure.get<Resource>(`${s.id}?api-version=${s.api}`), mark)));
}

/** The same, for a person who may have no right to look at some of them: those are "unseen" rather than a stop. */
export async function findResourcesOrUnseen(azure: Azure, group: string, app: string, mark: string): Promise<FoundOrUnseen[]> {
  return Promise.all(
    spotsOf(azure, group, app).map(async (s): Promise<FoundOrUnseen> => {
      try {
        return asFound(s, await azure.get<Resource>(`${s.id}?api-version=${s.api}`), mark);
      } catch (e) {
        if (isForbidden(e)) return { ...s, state: "unseen" };
        throw e;
      }
    }),
  );
}

/** Where each resource the templates would make is, whether or not it is there. */
function spotsOf(azure: Azure, group: string, app: string) {
  const scope = groupId(azure.subscription!, group);
  return resourcesOf(scope, app).map(({ key, label, name, type, api }) => ({ key, label, name, api, id: `${scope}/providers/${type}/${name}` }));
}

function asFound(spot: Omit<Found, "state" | "resource">, resource: Resource | undefined, mark: string): Found {
  const state = !resource ? "absent" : resource.tags?.[MARK] === mark ? "ours" : "other";
  return { ...spot, state, ...(resource ? { resource } : {}) };
}

/** How many days Azure keeps a deleted Key Vault, which holds its name until then. */
export const VAULT_KEPT_DAYS = 7;

/** Where a deleted Key Vault is purged by hand. */
export const PURGE_WHERE = "in the Azure portal, under Key vaults, Manage deleted vaults";

export type DeletedVault = { name: string; location: string; ours: boolean };
/**
 * A soft-deleted vault of this name. Names are the same for the same resource group and app name alone.
 * Seeing deleted vaults is a right on the subscription: "unseen" is the answer for a person without it.
 */
export async function deletedVault(azure: Azure, name: string, mark: string): Promise<DeletedVault | "unseen" | undefined> {
  try {
    const all = await azure.list<{ name: string; properties: { location: string; tags?: Record<string, string> | null } }>(
      `/subscriptions/${azure.subscription}/providers/Microsoft.KeyVault/deletedVaults?api-version=2023-07-01`,
    );
    const vault = all.find((v) => v.name === name);
    return vault && { name, location: vault.properties.location, ours: vault.properties.tags?.[MARK] === mark };
  } catch (e) {
    if (isForbidden(e)) return "unseen";
    throw e;
  }
}
