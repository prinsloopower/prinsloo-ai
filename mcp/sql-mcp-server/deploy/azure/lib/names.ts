import { createHash } from "node:crypto";

export const sha256 = (text: string) => createHash("sha256").update(text).digest("hex");

/** JSON with every object's keys in order, so equal things give equal text. */
export function canonical(value: unknown): string {
  return JSON.stringify(value, (_, v: unknown) =>
    v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v,
  );
}

/** The tag on an Azure resource, and the extended property on the Database account, that hold the mark. Setup's other names start with it. */
export const MARK = "sql-mcp-setup";
/** How setup knows its own: this Deployment's subscription, resource group and app name, in lower case because Azure ignores case. */
export const markOf = (subscription: string, group: string, app: string) => `${subscription}/${group}/${app}`.toLowerCase();
/** The mark as the Entra registration carries it, where a tag is one string. */
export const registrationTag = (mark: string) => `${MARK}:${mark}`;

const MIX_1 = 0x239b961b;
const MIX_2 = 0xab0e9789;
const times = (a: number, b: number) => Math.imul(a, b) >>> 0;
const turn = (x: number, by: number) => ((x << by) | (x >>> (32 - by))) >>> 0;
const mix1 = (k: number) => times(turn(times(k, MIX_1), 15), MIX_2);
const mix2 = (k: number) => times(turn(times(k, MIX_2), 17), MIX_1);
function finish(h: number): number {
  let v = times((h ^ (h >>> 16)) >>> 0, 0x85ebca6b);
  v = times((v ^ (v >>> 13)) >>> 0, 0xc2b2ae35);
  return (v ^ (v >>> 16)) >>> 0;
}

/**
 * Azure's `uniqueString`, which the stage-1 template names the vault with, so setup can look for that
 * vault before the template runs. It is a 64-bit MurmurHash of the parts, written in base 32.
 */
export function uniqueString(...parts: string[]): string {
  const data = Buffer.from(parts.join("-"), "utf8");
  const word = (from: number, length: number) => {
    let v = 0;
    for (let i = 0; i < length; i++) v |= data[from + i]! << (8 * i);
    return v >>> 0;
  };
  let h1 = 0;
  let h2 = 0;
  let i = 0;
  for (; i + 8 <= data.length; i += 8) {
    h1 = (turn((h1 ^ mix1(word(i, 4))) >>> 0, 19) + h2) >>> 0;
    h1 = (times(h1, 5) + 0x561ccd1b) >>> 0;
    h2 = (turn((h2 ^ mix2(word(i + 4, 4))) >>> 0, 13) + h1) >>> 0;
    h2 = (times(h2, 5) + 0x0bcaa747) >>> 0;
  }
  const left = data.length - i;
  if (left > 0) h1 = (h1 ^ mix1(word(i, Math.min(4, left)))) >>> 0;
  if (left > 4) h2 = (h2 ^ mix2(word(i + 4, left - 4))) >>> 0;
  const combine = () => {
    h1 = (h1 + h2) >>> 0;
    h2 = (h2 + h1) >>> 0;
  };
  h1 = (h1 ^ data.length) >>> 0;
  h2 = (h2 ^ data.length) >>> 0;
  combine();
  h1 = finish(h1);
  h2 = finish(h2);
  combine();
  let hash = (BigInt(h2) << 32n) | BigInt(h1);
  let out = "";
  for (let n = 0; n < 13; n++) {
    out += "abcdefghijklmnopqrstuvwxyz234567"[Number(hash >> 59n)];
    hash = (hash << 5n) & 0xffffffffffffffffn;
  }
  return out;
}

/** The names the two templates give their resources, in the order `remove` deletes them. */
export const resourcesOf = (groupId: string, app: string) =>
  [
    { key: "app", label: "Container App", name: app, type: "Microsoft.App/containerApps", api: "2024-03-01" },
    { key: "environment", label: "Container Apps environment", name: `cae-${app}`, type: "Microsoft.App/managedEnvironments", api: "2024-03-01" },
    { key: "workspace", label: "Log Analytics workspace", name: `log-${app}`, type: "Microsoft.OperationalInsights/workspaces", api: "2023-09-01" },
    { key: "identity", label: "managed identity", name: `id-${app}`, type: "Microsoft.ManagedIdentity/userAssignedIdentities", api: "2023-01-31" },
    { key: "vault", label: "Key Vault", name: `kv-${uniqueString(groupId, app)}`, type: "Microsoft.KeyVault/vaults", api: "2023-07-01" },
  ] as const;
export type ResourceKey = ReturnType<typeof resourcesOf>[number]["key"];

/** The resource providers the templates use. */
export const PROVIDERS = ["Microsoft.App", "Microsoft.OperationalInsights", "Microsoft.ManagedIdentity", "Microsoft.KeyVault"];
