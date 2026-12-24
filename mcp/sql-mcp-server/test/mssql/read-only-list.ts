import { readFileSync } from "node:fs";

/**
 * The MS SQL Server read-only list as security.md states it, read from the document itself so the
 * tests follow an amendment and never keep a second copy.
 */
function ownershipCatalogs(): { database: string[]; server: string[]; notOwners: string[] } {
  const text = readFileSync("docs/system-spec/security.md", "utf8");
  const views = (line: string | undefined) => [...(line ?? "").matchAll(/`sys\.(\w+)`/g)].map((m) => m[1]!);
  const block = text.slice(text.indexOf("**It owns nothing.**"));
  const lines = block.split("\n");
  return {
    database: views(lines.find((l) => l.trim().startsWith("- in the database:"))),
    server: views(lines.find((l) => l.trim().startsWith("- where the server level can be read:"))),
    // Each not-owner line gives its reason, then after the colon the views it covers.
    notOwners: lines.filter((l) => l.trim().startsWith("- not owners")).flatMap((l) => views(l.slice(l.indexOf(":")))),
  };
}

export const OWNERSHIP_CATALOGS = ownershipCatalogs();

/**
 * The grants each Permission tier's list allows beyond `SELECT`, as security.md's "At higher tiers"
 * paragraph states them: each tier adds to the one before it, or has the same list as the tier it names.
 */
export function tierGrants(): Record<string, string[]> {
  const text = readFileSync("docs/system-spec/security.md", "utf8");
  const block = text.slice(text.indexOf("**At higher tiers.**")).split("\n\n")[0]!;
  const lists: Record<string, string[]> = { "read-only": [] };
  let previous: string[] = [];
  for (const line of block.split("\n").filter((l) => l.startsWith("- `"))) {
    const [tier, ...named] = [...line.matchAll(/`([\w-]+)`/g)].map((m) => m[1]!);
    const same = /same list as `([\w-]+)`/.exec(line)?.[1];
    previous = same ? [...lists[same]!] : [...previous, ...named.filter((n) => /^[A-Z]+$/.test(n))];
    lists[tier!] = previous;
  }
  return lists;
}

/** One permission row as the measurement reads it. */
export interface PermissionRow {
  principal: string;
  class_desc: string;
  permission_name: string;
  state_desc: string;
  major_id: number;
}

/** Whether security.md's list covers a database permission row held by one of the account's principals. */
export function databaseRowCovered(row: PermissionRow): boolean {
  if (row.state_desc === "DENY") return true;
  if (row.class_desc === "DATABASE") {
    return ["CONNECT", "SHOWPLAN", "VIEW ANY COLUMN ENCRYPTION KEY DEFINITION", "VIEW ANY COLUMN MASTER KEY DEFINITION"].includes(row.permission_name);
  }
  if (row.permission_name === "SELECT" && (row.class_desc === "SCHEMA" || row.class_desc === "OBJECT_OR_COLUMN")) return true;
  return row.principal === "public" && row.class_desc === "OBJECT_OR_COLUMN" && row.major_id < 0;
}

/** Whether security.md's list covers a server permission row held by one of the login's principals. */
export function serverRowCovered(row: PermissionRow): boolean {
  if (row.state_desc === "DENY") return true;
  if (row.class_desc === "SERVER") return ["CONNECT SQL", "VIEW ANY DATABASE"].includes(row.permission_name);
  return row.class_desc === "ENDPOINT" && row.permission_name === "CONNECT";
}
