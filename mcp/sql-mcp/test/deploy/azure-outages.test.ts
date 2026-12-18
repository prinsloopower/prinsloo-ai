import { describe, expect, it } from "vitest";
import { ADDRESS, APP, type World, azureWorld, stopped } from "./azure-world.js";

// What setup does while Azure, Microsoft Graph or Key Vault answers badly for a moment, and after Ctrl+C.

const SETUP_FILE = `${APP}.setup.json`;
const GRAPH = "https://graph.microsoft.com/v1.0";
/** The statuses a service gives while it is out for a moment, with the words `az rest` gives for each. */
const OUT = { 429: "Too Many Requests", 502: "Bad Gateway", 503: "Service Unavailable", 504: "Gateway Timeout" } as const;
const STATUSES = [429, 502, 503, 504] as const;
type Status = (typeof STATUSES)[number];

const names = (w: World) => [...w.state.resources.values()].map((r) => r.name);
const announced = (w: World) => w.said.filter((t) => t.includes("is not answering properly")).length;

async function deployed(): Promise<World> {
  const w = azureWorld();
  await w.ready();
  await w.run("apply", await w.plan());
  return w;
}

/** Makes Azure's reads of one resource answer as an outage does, `times` times, and gives when each was. */
function azureOut(w: World, name: string, status: Status, times = Infinity): number[] {
  const az = w.deps.az;
  const at: number[] = [];
  w.deps.az = async (args) => {
    if (args[0] === "rest" && args[2] === "get" && args[4]!.includes(`/${name}?`) && at.length < times) {
      at.push(w.state.now);
      return { code: 1, stdout: "", stderr: `ERROR: ${OUT[status]}(<!DOCTYPE html><html><body>Our services aren't available right now</body></html>)` };
    }
    return az(args);
  };
  return at;
}

/** The same, once Azure has accepted the resource's deletion: `remove` reads everything again before it deletes. */
function azureOutWhileDeleting(w: World, name: string, status: Status) {
  const az = w.deps.az;
  let deleting = false;
  w.deps.az = async (args) => {
    if (args[0] === "rest" && args[4]!.includes(`/${name}?`)) {
      if (args[2] === "delete") deleting = true;
      else if (deleting) return { code: 1, stdout: "", stderr: `ERROR: ${OUT[status]}(<!DOCTYPE html><html><body>down</body></html>)` };
    }
    return az(args);
  };
}

/** The same, for a request setup sends itself, to Microsoft Graph or Key Vault. */
function fetchOut(w: World, hit: (url: string, method: string) => boolean, status: Status, times = Infinity): number[] {
  const fetch = w.deps.fetch;
  const at: number[] = [];
  w.deps.fetch = (async (url: string, init?: RequestInit) => {
    if (hit(url, init?.method ?? "GET") && at.length < times) {
      at.push(w.state.now);
      return new Response("<html><body>down</body></html>", { status });
    }
    return fetch(url, init);
  }) as typeof globalThis.fetch;
  return at;
}

const vaultRead = (url: string, method: string) => url.includes(".vault.azure.net/") && method === "GET";

describe("when Azure answers badly for longer", () => {
  it("azure_outage_is_waited_out_for_two_minutes_then_stops", async () => {
    for (const status of STATUSES) {
      // A plan takes a vault it cannot read as NOT CHECKED, so Key Vault's is met by an approved apply.
      const outages: [string, (w: World) => number[], (w: World, code: string) => Promise<unknown>][] = [
        ["Azure", (w) => azureOut(w, `cae-${APP}`, status), (w) => w.run("remove")],
        ["Microsoft Graph", (w) => fetchOut(w, (url, method) => url.startsWith(`${GRAPH}/applications`) && method === "GET", status), (w) => w.run("remove")],
        ["Key Vault", (w) => fetchOut(w, vaultRead, status), (w, code) => w.run("apply", code)],
      ];
      for (const [service, out, command] of outages) {
        const w = await deployed();
        const code = await w.plan();
        const at = out(w);
        const message = await stopped(command(w, code));
        const tried = at.at(-1)! - at[0]!;
        expect(tried, `${service} ${status}`).toBeGreaterThanOrEqual(2 * 60_000);
        expect(tried, `${service} ${status}`).toBeLessThan(2 * 60_000 + 15_000);
        expect(message, `${service} ${status}`).toContain(`${service} did not answer`);
        expect(message, `${service} ${status}`).toContain("for 2 minutes");
        expect(message, `${service} ${status}`).not.toContain("<html>");
        // While `remove` is still listing, nothing is deleted.
        expect(names(w), `${service} ${status}`).toHaveLength(5);
      }
    }
  });

  it("azure_long_outage_names_the_part_that_may_be_left", async () => {
    const w = await deployed();
    const code = await w.removal();
    azureOutWhileDeleting(w, `cae-${APP}`, 503);
    const message = await stopped(w.run("remove", code));
    expect(message).toContain(`The Container Apps environment cae-${APP} may still be there: Azure did not answer`);
    expect(message).not.toContain("az rest");
    expect(w.files.has(SETUP_FILE)).toBe(true);
  });
});

describe("when Azure answers badly for a moment, in any read", () => {
  it("azure_brief_outage_in_any_read_is_waited_out", async () => {
    // Key Vault.
    const w = await deployed();
    const vault = fetchOut(w, vaultRead, 503, 2);
    await w.plan();
    expect(vault).toHaveLength(2);
    expect(announced(w)).toBe(1);
    // A read Microsoft Graph takes as a POST: whether the person is in the group that administers the Database server.
    const group = azureWorld();
    group.state.server.adminSid = "dba-group";
    group.state.server.adminType = "Group";
    group.state.myGroups = ["dba-group"];
    const asked = fetchOut(group, (url, method) => url.startsWith(`${GRAPH}/me/checkMemberGroups`) && method === "POST", 502, 1);
    await group.ready();
    await group.run("check");
    expect(asked).toHaveLength(1);
    expect(group.output()).toContain("Microsoft Entra administrator");
  });

  it("azure_one_outage_is_announced_once", async () => {
    const w = await deployed();
    // Every resource is read at once, and each read meets the same outage.
    for (const name of names(w)) azureOut(w, name, 503, 2);
    await w.removal();
    expect(announced(w)).toBe(1);
  });

  it("azure_sends_other_changes_once_through_an_outage", async () => {
    // Azure may have made the change the first time: a purge.
    const purged = await deployed();
    const az = purged.deps.az;
    let sent = 0;
    purged.deps.az = async (args) => (args[0] === "keyvault" && args[1] === "purge" ? (sent++, { code: 1, stdout: "", stderr: "ERROR: Service Unavailable(<html><body>down</body></html>)" }) : az(args));
    await purged.run("remove", await purged.removal());
    expect(sent).toBe(1);
    expect(purged.output()).not.toContain("<html>");
    // And a Microsoft Graph POST that makes something: the registration.
    const made = azureWorld();
    await made.ready();
    const code = await made.plan();
    const posted = fetchOut(made, (url, method) => url === `${GRAPH}/applications` && method === "POST", 503);
    await stopped(made.run("apply", code));
    expect(posted).toHaveLength(1);
  });
});

describe("Ctrl+C while setup connects to the Database", () => {
  it("azure_interrupted_connection_is_closed_when_it_arrives", async () => {
    const w = azureWorld();
    await w.ready();
    w.state.rules.set("office", { start: ADDRESS, end: ADDRESS });
    const connect = w.deps.connect;
    let closed = 0;
    let arrived!: () => void;
    const late = new Promise<void>((resolve) => (arrived = resolve));
    w.deps.connect = (target, auth) => {
      // Ctrl+C is pressed while the connection is under way, and it opens after that.
      w.interrupt();
      return new Promise((resolve, reject) =>
        setTimeout(() => {
          connect(target, auth).then((session) => resolve({ ...session, close: async () => void closed++ }), reject).finally(arrived);
        }, 20),
      );
    };
    await stopped(w.run("tables", "open-firewall"));
    await late;
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(closed).toBe(1);
  });
});
