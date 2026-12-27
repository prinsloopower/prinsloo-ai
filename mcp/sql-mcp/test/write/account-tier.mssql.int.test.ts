import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import type { PermissionTier } from "../../src/config.js";
import { MssqlDatabase } from "../../src/engine/mssql.js";
import { nodeDeps, readNodeSettings } from "../../src/node-deps.js";
import { bypassesGrants } from "../../src/visibility.js";
import { databaseUrl } from "../mssql/connection.js";
import { asAdmin, dropUser, FIXTURE_PASSWORD, freshUser } from "../mssql/fixtures.js";
import { baseEnv, ORIGIN } from "../signin/helpers.js";

// SQL Server 2022 from `npm run db:mssql:seed`. The account it_tiered is granted per case on it_t.
const USER = "it_tiered";
const SCHEMA = "it_t";
const TIERS: PermissionTier[] = ["read-only", "read-write", "read-write-delete", "full"];
const opened: MssqlDatabase[] = [];

function settingsAt(tier: string) {
  const s = readNodeSettings(baseEnv({ ENGINE: "mssql", DATABASE_URL: databaseUrl(USER, FIXTURE_PASSWORD), PUBLIC_URL: ORIGIN, PERMISSION_TIER: tier }));
  if (!s.ok) throw new Error(`settings: ${s.variable}`);
  return s.settings;
}

/** Whether the check refuses the account at a tier, as the Deployment at that tier would run it. */
async function refusedAt(tier: PermissionTier): Promise<boolean> {
  const s = settingsAt(tier);
  const db = new MssqlDatabase(s.connection, MssqlDatabase.defaultPool, s.tier);
  opened.push(db);
  return bypassesGrants(await db.accountFlags());
}

async function grantedOnly(grants: string) {
  await freshUser(USER);
  await asAdmin(grants);
}

beforeAll(async () => {
  await asAdmin(`DROP TABLE IF EXISTS ${SCHEMA}.items; DROP SCHEMA IF EXISTS ${SCHEMA};`);
  await asAdmin(`CREATE SCHEMA ${SCHEMA} AUTHORIZATION dbo;`);
  await asAdmin(`CREATE TABLE ${SCHEMA}.items (id int PRIMARY KEY, name nvarchar(100));`);
});

afterAll(async () => {
  await Promise.all(opened.map((d) => d.close()));
  await dropUser(USER);
});

describe("MS SQL Server's account check per tier", () => {
  it("mssql_account_check_per_tier", async () => {
    const cases: [string, Record<PermissionTier, boolean>][] = [
      [`GRANT SELECT ON ${SCHEMA}.items TO [${USER}];`, { "read-only": false, "read-write": false, "read-write-delete": false, full: false }],
      [`GRANT SELECT, INSERT, UPDATE ON ${SCHEMA}.items TO [${USER}];`, { "read-only": true, "read-write": false, "read-write-delete": false, full: false }],
      [`GRANT SELECT, INSERT ON SCHEMA::${SCHEMA} TO [${USER}];`, { "read-only": true, "read-write": false, "read-write-delete": false, full: false }],
      [`GRANT SELECT, INSERT, UPDATE, DELETE ON ${SCHEMA}.items TO [${USER}];`, { "read-only": true, "read-write": true, "read-write-delete": false, full: false }],
      // Outside every tier's list.
      [`GRANT SELECT, ALTER ON ${SCHEMA}.items TO [${USER}];`, { "read-only": true, "read-write": true, "read-write-delete": true, full: true }],
      [`GRANT SELECT, INSERT, UPDATE, DELETE, REFERENCES ON ${SCHEMA}.items TO [${USER}];`, { "read-only": true, "read-write": true, "read-write-delete": true, full: true }],
      [`GRANT INSERT TO [${USER}];`, { "read-only": true, "read-write": true, "read-write-delete": true, full: true }],
    ];
    for (const [grants, expected] of cases) {
      await grantedOnly(grants);
      for (const tier of TIERS) expect(await refusedAt(tier), `${tier}: ${grants}`).toBe(expected[tier]);
    }
  }, 600_000);

  it("mssql_write_tier_no_longer_refused_at_start", async () => {
    const grants: [string, string][] = [["read-write", "SELECT, INSERT, UPDATE"], ["read-write-delete", "SELECT, INSERT, UPDATE, DELETE"], ["full", "SELECT, INSERT, UPDATE, DELETE"]];
    for (const [tier, granted] of grants) {
      await grantedOnly(`GRANT ${granted} ON ${SCHEMA}.items TO [${USER}];`);
      expect(settingsAt(tier).tier).toBe(tier);
      const env = baseEnv({ ENGINE: "mssql", DATABASE_URL: databaseUrl(USER, FIXTURE_PASSWORD), PUBLIC_URL: ORIGIN, PERMISSION_TIER: tier });
      const app = createApp(nodeDeps(env, (connection, t) => {
        const db = new MssqlDatabase(connection, MssqlDatabase.defaultPool, t);
        opened.push(db);
        return db;
      }));
      const health = await app.request(`${ORIGIN}/healthz`);
      expect(await health.json(), tier).toEqual({ status: "ok", database: "ok" });
    }
  }, 120_000);
});
