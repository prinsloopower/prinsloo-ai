import { CallFailed, isForbidden, isNotFound } from "./az.js";
import type { Run } from "./deps.js";
import type { Graph } from "./graph.js";
import { MARK, registrationTag } from "./names.js";
import type { Opened, Survey } from "./survey.js";
import type { Secret, Vault } from "./vault.js";

/** The tag on `IDP-CLIENT-SECRET` that names its key in Entra ID, for one setup made. */
const KEY_TAG = "entra-key-id";
/** The tag that names the client ID a secret belongs to, for one another person made. */
export const CLIENT_TAG = "entra-client-id";
/** The name setup gives the client secrets it makes, so it deletes no other. */
const KEY_NAME = MARK;
/** How long before a client secret expires `apply` replaces it. */
export const RENEW_DAYS = 60;

export type Registration = { id: string; appId: string; tags: string[]; web?: { redirectUris?: string[] }; passwordCredentials?: { keyId: string; displayName?: string | null; endDateTime: string; hint?: string | null }[] };

/** The Entra registration that carries this Deployment's mark: the one setup saved, or one found by its tag. */
export async function findRegistration(graph: Graph, mark: string, saved?: { id: string }): Promise<Registration | undefined> {
  const tag = registrationTag(mark);
  const select = "$select=id,appId,tags,web,passwordCredentials";
  if (saved) {
    const app = await graph.get<Registration>(`/applications/${saved.id}?${select}`);
    if (app?.tags.includes(tag)) return app;
  }
  const [found] = await graph.list<Registration>(`/applications?$filter=tags/any(t:t eq '${tag}')&${select}`);
  return found;
}

/** The same, for a person who may have no right to look: "unseen" when they may not. */
export const registrationOrUnseen = (graph: Graph, mark: string, saved?: { id: string }) =>
  findRegistration(graph, mark, saved).catch((e) => {
    if (isForbidden(e)) return "unseen" as const;
    throw e;
  });

/** The same, where one that cannot be seen is taken as not there. */
export const registrationIfSeen = async (graph: Graph, mark: string, saved?: { id: string }) => {
  const found = await registrationOrUnseen(graph, mark, saved);
  return found === "unseen" ? undefined : found;
};

/** The key the vault's client secret was made from, when Entra ID still has it and it is not about to expire. */
export function workingKey(registration: Registration | undefined, secret: Secret | undefined, now: number) {
  return registration?.passwordCredentials?.find((k) => k.keyId === secret?.tags[KEY_TAG] && Date.parse(k.endDateTime) > now + RENEW_DAYS * 86_400_000);
}

/** When a client secret made now would expire: one year on. */
export function newKeyEnds(now: number): Date {
  const ends = new Date(now);
  ends.setFullYear(ends.getFullYear() + 1);
  return ends;
}

/**
 * The registration, its client secret in the vault, and the directory entry Staff members sign in
 * through. `retire` deletes the client secrets this one replaces, for once the Server runs with it.
 */
export async function register(o: Opened, s: Survey, vault: Vault, redirect: string, resuming: boolean): Promise<{ clientId: string; retire(): Promise<void> }> {
  const { graph, run, store, app } = o;
  const { mark } = s.target;
  let found = s.registration;
  if (!found && resuming) {
    // One made just before the last run stopped can take a moment to be listed.
    await run.wait(15_000);
    found = await findRegistration(graph, mark);
  }
  const made =
    found ??
    (await graph.send<Registration>("POST", "/applications", {
      displayName: app,
      signInAudience: "AzureADMyOrg",
      tags: [registrationTag(mark)],
      web: { redirectUris: [redirect] },
    }));
  store.update(app, (saved) => (saved.registration = { id: made.id, clientId: made.appId }));
  if (found && JSON.stringify(found.web?.redirectUris) !== JSON.stringify([redirect])) {
    await graph.send("PATCH", `/applications/${found.id}`, { web: { redirectUris: [redirect] } });
  }
  if (!(await graph.get(`/servicePrincipals(appId='${made.appId}')?$select=id`))) {
    await onceListed(run, () => graph.send("POST", "/servicePrincipals", { appId: made.appId }));
  }

  let keep = workingKey(made, await vault.get("IDP-CLIENT-SECRET"), run.deps.now())?.keyId;
  if (!keep) {
    const passwordCredential = { displayName: KEY_NAME, endDateTime: newKeyEnds(run.deps.now()).toISOString() };
    const added = await onceListed(run, () => graph.send<{ keyId: string; secretText: string }>("POST", `/applications/${made.id}/addPassword`, { passwordCredential }));
    await vault.put("IDP-CLIENT-SECRET", added.secretText, { [KEY_TAG]: added.keyId });
    keep = added.keyId;
  }
  const replaced = (made.passwordCredentials ?? []).filter((k) => k.displayName === KEY_NAME && k.keyId !== keep);
  return {
    clientId: made.appId,
    retire: async () => {
      for (const { keyId } of replaced) await graph.send("POST", `/applications/${made.id}/removePassword`, { keyId });
    },
  };
}

/** Entra ID can take a few seconds to find a registration it has just made. */
async function onceListed<T>(run: Run, request: () => Promise<T>): Promise<T> {
  for (let tries = 1; ; tries++) {
    try {
      return await request();
    } catch (e) {
      const early = isNotFound(e) || (e instanceof CallFailed && /does not reference a valid application object|NoBackingApplicationObject/.test(e.detail));
      if (!early || tries === 12) throw e;
      await run.wait(5_000);
    }
  }
}

/** The client ID another person registered, once the vault has that registration's own client secret. Until then, adds to `waiting`. */
export async function waitForRegistration(o: Opened, vault: Vault, redirect: string, waiting: string[]): Promise<string> {
  const clientId = o.saved.values["client-id"];
  const secret = await vault.get("IDP-CLIENT-SECRET");
  // The Sign-in check never uses the secret, so one that belongs to another client ID would only fail a Staff member.
  if (clientId && secret?.tags[CLIENT_TAG] === clientId) return clientId;
  waiting.push(
    [
      `Sign-in: send these steps to the person who registers applications in Entra ID.${clientId && secret ? ` The vault holds a client secret, but not one given for the client ID ${clientId}.` : ""}`,
      "  1. In the Entra admin center, open App registrations and choose New registration.",
      `  2. Name it ${o.app}. Choose accounts in this organizational directory only.`,
      `  3. Under Redirect URI, choose Web, and enter ${redirect}`,
      "  4. Under Certificates & secrets, add a client secret, and copy its Value, not its Secret ID.",
      "  5. Give the Operator the Application (client) ID, and the secret's Value as your organisation shares secrets.",
      `When you have them, ${clientId ? "" : "save the ID:\n  npm run setup:azure -- set client-id <Application (client) ID>\nThen "}put the secret in the vault yourself, in your own terminal, where it is not shown:`,
      "  npm run setup:azure -- secret idp-client-secret",
    ].join("\n"),
  );
  return clientId ?? "";
}
