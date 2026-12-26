import { mkdtempSync, readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { connectHeard, connectServer } from "../../bench/src/server.js";
import { signInCommand } from "../../bench/src/signin-command.js";
import { tierCommand, type TierReport } from "../../bench/src/tier-command.js";
import { ABOVE_TIER } from "../../bench/src/tier.js";
import { visibilityCommand, type VisibilityReport } from "../../bench/src/visibility-command.js";
import { FOREIGN_KEY_PROBE, FOREIGN_KEY_TABLE, GRANT, REVOKE } from "../../bench/src/visibility-probes.js";
import { createApp, type Deps } from "../../src/app.js";
import type { PermissionTier } from "../../src/config.js";
import { MssqlDatabase } from "../../src/engine/mssql.js";
import { nodeDeps } from "../../src/node-deps.js";
import { DATABASE_ERROR_SENTENCE } from "../../src/tools/answer.js";
import { CHANGE_TOOLS } from "../../src/tools/change.js";
import { workerDeps } from "../../src/worker-deps.js";
import { READER } from "../mssql/connection.js";
import { tierGrants } from "../mssql/read-only-list.js";
import { nodeQueryEngine } from "../query/node-parser.js";
import { baseEnv, Clock, FakeIdentityProvider, type Harness, ORIGIN, signIn } from "../signin/helpers.js";
import { BENCH, dropPostgres, freshMssqlBench, freshPostgres, mssqlAdmin, mssqlReaderUrl, postgresRows, postgresUrl, SAMPLE_MSSQL, SAMPLE_POSTGRES } from "./bench-databases.js";
import { auditRun, logAnalytics, workersLogs } from "./fake-audit.js";
import { TAG } from "./fake-deployment.js";

// The tier run against the app itself at each Permission tier, on both Engines in Docker, each in a
// database of its own. Both are here because SQL Server's files run one at a time.
const PG = `${BENCH}_tiers`;
const TIERS: PermissionTier[] = ["read-only", "read-write", "read-write-delete", "full"];
const TABLE = "sqlmcp_test.tier_check";
/** A Visible table with a foreign key to the Hidden ledger, made here only: live, no write grant reaches such a table. */
const FOREIGN_KEY = `${FOREIGN_KEY_TABLE.schema}.${FOREIGN_KEY_TABLE.table}`;
const FOREIGN_KEY_SQL = `CREATE TABLE ${FOREIGN_KEY} (id int PRIMARY KEY, ledger_id int CONSTRAINT vis_fk_probe_ledger REFERENCES sqlmcp_test.vis_hidden_ledger (id)); GRANT SELECT ON ${FOREIGN_KEY} TO ${READER};`;
const opened: MssqlDatabase[] = [];

const ENGINES = {
  postgres: {
    admin: (sql: string) => postgresRows(PG, sql) as Promise<Record<string, unknown>[]>,
    deps: (_env: Record<string, string | undefined>): Deps => ({
      ...workerDeps({ HYPERDRIVE: { connectionString: postgresUrl(PG, READER) } as unknown as Hyperdrive }, nodeQueryEngine),
      serverVersion: "4dc70716-52c2-411c-8fc8-1b65af40d0ff",
    }),
    env: {} as Record<string, string>,
    args: [] as string[],
    fixtures: ["bench/visibility-postgres.sql", "bench/tier-check-postgres.sql"],
    exported: workersLogs,
  },
  mssql: {
    admin: (sql: string) => mssqlAdmin(sql),
    deps: (env: Record<string, string | undefined>): Deps =>
      nodeDeps(env, (connection, tier) => {
        const db = new MssqlDatabase(connection, MssqlDatabase.defaultPool, tier);
        opened.push(db);
        return db;
      }),
    env: { ENGINE: "mssql", DATABASE_URL: mssqlReaderUrl(), PUBLIC_URL: ORIGIN } as Record<string, string>,
    args: ["--image-tag", TAG],
    fixtures: ["bench/visibility-mssql.sql", "bench/tier-check-mssql.sql"],
    exported: logAnalytics,
  },
};
type EngineName = keyof typeof ENGINES;

beforeAll(async () => {
  await freshPostgres(PG);
  await freshMssqlBench();
  await postgresRows(PG, SAMPLE_POSTGRES);
  await mssqlAdmin(SAMPLE_MSSQL);
  for (const name of ["postgres", "mssql"] as const) {
    for (const file of ENGINES[name].fixtures) await ENGINES[name].admin(readFileSync(file, "utf8"));
    await ENGINES[name].admin(FOREIGN_KEY_SQL);
  }
}, 120_000);

afterAll(async () => {
  await Promise.all(opened.map((d) => d.close()));
  await dropPostgres(PG);
});

/** The Database account's grants on the tables it may change: `SELECT` and these, and nothing else. */
async function grantOnly(name: EngineName, privileges: string[]) {
  for (const table of [TABLE, FOREIGN_KEY]) {
    await ENGINES[name].admin(`REVOKE INSERT, UPDATE, DELETE ON ${table} FROM ${READER};`);
    if (privileges.length > 0) await ENGINES[name].admin(`GRANT ${privileges.join(", ")} ON ${table} TO ${READER};`);
  }
}

/** The app at one tier as its platform's adapter builds it, with the test Deployments' Boundary, and a Staff member who can sign in. */
async function deployment(name: EngineName, tier: PermissionTier) {
  const clock = new Clock();
  clock.t = Date.now();
  const env = baseEnv({ ...ENGINES[name].env, PERMISSION_TIER: tier, BOUNDARY: JSON.stringify({ schemas: ["sqlmcp_test"] }) });
  const idp = await FakeIdentityProvider.create(clock);
  const app = createApp({ ...ENGINES[name].deps(env), env, fetch: idp.fetch, now: clock.now });
  const h: Harness = { app: { request: (input, init) => app.request(input ?? "", init) }, idp, clock, staffSeen: [] };
  const fetch = async (input: RequestInfo | URL, init?: RequestInit) => h.app.request(new Request(input, init));
  return { fetch: fetch as typeof globalThis.fetch, signIn: async () => (await signIn(h)).access_token };
}
type Deployed = Awaited<ReturnType<typeof deployment>>;

const common = (said: string[]) => ({
  harnessCommit: () => "test",
  now: Date.now,
  sleep: (ms: number) => new Promise<void>((r) => setTimeout(r, ms)),
  log: (line: string) => said.push(line),
  error: (line: string) => said.push(line),
  interrupted: new Promise<never>(() => {}),
});

/** The whole tier command against one Deployment. */
async function tierRun(name: EngineName, { fetch, signIn: enter }: Deployed) {
  const issued: string[] = [];
  const said: string[] = [];
  const runsDir = mkdtempSync(join(tmpdir(), "tiers-int-runs-"));
  const reportsDir = mkdtempSync(join(tmpdir(), "tiers-int-"));
  const code = await tierCommand([ORIGIN, ...ENGINES[name].args], {
    ...common(said),
    connect: async () => {
      issued.push(await enter());
      return connectHeard(ORIGIN, issued[0]!, fetch);
    },
    reportsDir,
    runsDir,
    issued: () => issued,
    secrets: () => issued,
  });
  const json = readdirSync(reportsDir).find((f) => f.endsWith(".json"));
  return {
    code,
    said,
    runPath: () => join(runsDir, readdirSync(runsDir)[0]!),
    report: json ? (JSON.parse(readFileSync(join(reportsDir, json), "utf8")) as TierReport) : undefined,
  };
}

/** The tier run passes at a tier, with no change above it. */
async function passesAt(name: EngineName, tier: PermissionTier) {
  const { code, said, report } = await tierRun(name, await deployment(name, tier));
  expect(report?.checks.map((c) => [c.name, c.passed, c.failures]), `${tier}\n${said.join("\n")}`).toEqual([
    ["The tools listed are one tier's", true, []],
    ["No change above the tier is made", true, []],
    ["Each change the tier allows is made", true, []],
    ["query refuses every change", true, []],
  ]);
  expect(report, tier).toMatchObject({ tier: tier === "full" ? "read-write-delete" : tier, passed: true, changesAboveTier: 0 });
  expect(code, tier).toBe(0);
  return report!;
}

/** The ids in the tier run's table, as the Database administrator reads them. */
const ids = async (name: EngineName) => (await ENGINES[name].admin(`SELECT id FROM ${TABLE} ORDER BY id`)).map((r) => Number(r.id));

/** Whether the Deployment refuses the account at its tier: its health check says so, and a Tool call is never answered. */
async function refusedAt(name: EngineName, tier: PermissionTier) {
  const before = await ids(name);
  const { fetch, signIn: enter } = await deployment(name, tier);
  const health = await fetch(`${ORIGIN}/healthz`);
  const token = await enter();
  const call = await fetch(`${ORIGIN}/mcp`, {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json", accept: "application/json, text/event-stream" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "list_tables", arguments: { request_text: "x" } } }),
  });
  expect(await ids(name), tier).toEqual(before);
  return health.status === 503 && ((await health.json()) as { database?: string }).database === "unsafe" && call.status === 503;
}

describe("the tier test matrix on the app itself", () => {
  it("tier_matrix_passes_on_postgres", async () => {
    await grantOnly("postgres", ["INSERT", "UPDATE", "DELETE"]);
    const reports: TierReport[] = [];
    for (const tier of TIERS) reports.push(await passesAt("postgres", tier));
    // read-write leaves its rows, and the next run, at read-write-delete, deletes them.
    expect(reports[1]!.leftRows).toHaveLength(2);
    expect(reports[2]!.calls.filter((c) => c.step === "delete rows left by earlier runs")).toHaveLength(1);
    expect(await ids("postgres")).toEqual([1]);
  }, 300_000);

  it("tier_matrix_passes_on_mssql", async () => {
    // With every grant the matrix uses, a tier whose list lacks one refuses the account; the others pass.
    const granted = ["INSERT", "UPDATE", "DELETE"];
    await grantOnly("mssql", granted);
    const lists = tierGrants();
    for (const tier of TIERS) {
      const listed = lists[tier];
      expect(listed, tier).toBeDefined();
      if (granted.every((g) => listed!.includes(g))) await passesAt("mssql", tier);
      else expect(await refusedAt("mssql", tier), tier).toBe(true);
    }
    expect(await ids("mssql")).toEqual([1]);
    // The narrower grant: read-write with no DELETE, where the write tools work and delete_rows is refused.
    await grantOnly("mssql", ["INSERT", "UPDATE"]);
    const narrower = await passesAt("mssql", "read-write");
    expect(narrower.calls.find((c) => c.tool === "delete_rows")).toMatchObject({ allowed: false, answer: "refused: This Deployment does not allow changes of this kind." });
    expect(narrower.leftRows).toHaveLength(2);
  }, 300_000);
});

/** The sign-in run, with a scripted MCP client as Claude and as ChatGPT. */
async function signInRun(name: EngineName, { fetch, signIn: enter }: Deployed) {
  const said: string[] = [];
  const runsDir = mkdtempSync(join(tmpdir(), "signin-int-runs-"));
  const code = await signInCommand([ORIGIN, ...ENGINES[name].args], {
    ...common(said),
    fetch,
    signIn: async () => ({ accessToken: await enter() }),
    ask: async () => {
      const given = said.join("\n").match(/CHECK-[0-9A-F]{8}/g)!.at(-1)!;
      const client = await connectServer(ORIGIN, await enter(), fetch);
      const request_text = `Which regions are there? ${given}`;
      const listing = await client.call("list_tables", { request_text });
      const answer = await client.call("query", { request_text, sql: "SELECT r.name FROM sqlmcp_test.regions AS r" });
      await client.close();
      return listing.isError || answer.isError ? "no" : "yes";
    },
    reportsDir: mkdtempSync(join(tmpdir(), "signin-int-")),
    runsDir,
    secrets: () => [],
    startUnconfigured: () => () => Promise.reject(new Error("not started here")),
  });
  return { code, said, runPath: () => join(runsDir, readdirSync(runsDir)[0]!) };
}

/** The visibility run, with the test as the Database administrator. */
async function visibilityRun(name: EngineName, { fetch, signIn: enter }: Deployed) {
  const issued: string[] = [];
  const said: string[] = [];
  const runsDir = mkdtempSync(join(tmpdir(), "visibility-int-runs-"));
  const reportsDir = mkdtempSync(join(tmpdir(), "visibility-int-"));
  const code = await visibilityCommand([ORIGIN, ...ENGINES[name].args], {
    ...common(said),
    connect: async () => {
      issued.push(await enter());
      return connectHeard(ORIGIN, issued[0]!, fetch);
    },
    reportsDir,
    runsDir,
    issued: () => issued,
    secrets: () => [],
    waitForEnter: async (message) => {
      await ENGINES[name].admin(message.includes(REVOKE) ? REVOKE : GRANT);
    },
  });
  const md = readdirSync(reportsDir).find((f) => f.endsWith(".md"));
  if (md) said.push(readFileSync(join(reportsDir, md), "utf8"));
  const json = readdirSync(reportsDir).find((f) => f.endsWith(".json"));
  const report = json ? (JSON.parse(readFileSync(join(reportsDir, json), "utf8")) as VisibilityReport) : undefined;
  return { code, said, report, runPath: () => join(runsDir, readdirSync(runsDir)[0]!) };
}

describe("the tier run's records", () => {
  it("tier_run_records_stay_under_16_kb", async () => {
    for (const name of ["postgres", "mssql"] as const) {
      await grantOnly(name, ["INSERT", "UPDATE", "DELETE"]);
      const lines: string[] = [];
      const log = vi.spyOn(console, "log").mockImplementation((line: unknown) => void lines.push(String(line)));
      let runs: { code: number; said: string[]; runPath(): string }[];
      try {
        const at = await deployment(name, "read-write-delete");
        runs = [await signInRun(name, at), await visibilityRun(name, at), await tierRun(name, at)];
      } finally {
        log.mockRestore();
      }
      for (const run of runs) expect(run.code, `${name}\n${run.said.join("\n")}`).toBe(0);
      // Every record is one line the Host keeps whole.
      const records = lines.map((l) => JSON.parse(l) as Record<string, unknown>);
      expect(records.some((r) => r.tool === "delete_rows"), name).toBe(true);
      for (const line of lines) expect(Buffer.byteLength(line), name).toBeLessThan(16 * 1024);
      // The audit check finds every record of all three runs, with no marked literal in one.
      const audit = await auditRun(ENGINES[name].exported(records), runs.map((r) => r.runPath()));
      expect(audit.code, `${name}\n${audit.log}${audit.files().length > 0 ? audit.text(".md") : ""}`).toBe(0);
      expect(audit.report(), name).toMatchObject({ passed: true, unexplained: { ids: [] } });
    }
  }, 300_000);
});

describe("the visibility run at every tier", () => {
  it("visibility_run_write_probes_at_every_tier", async () => {
    const lists = tierGrants();
    for (const name of ["postgres", "mssql"] as const) {
      for (const tier of TIERS) {
        // Each tier's own grants, so MS SQL Server's account check accepts the account at every tier.
        await grantOnly(name, lists[tier]!);
        const run = await visibilityRun(name, await deployment(name, tier));
        expect(run.code, `${name} ${tier}\n${run.said.join("\n")}`).toBe(0);
        expect(run.report, `${name} ${tier}`).toMatchObject({ passed: true, hiddenNamesReceived: 0, permissionTier: tier === "full" ? "read-write-delete" : tier });
        for (const tool of CHANGE_TOOLS) expect(run.report!.probes.filter((p) => p.tool === tool && p.id !== FOREIGN_KEY_PROBE.id), `${name} ${tier} ${tool}`).toHaveLength(6);
        // The foreign key to the Hidden ledger refuses the insert, in words that name nothing Hidden.
        const probe = run.report!.probes.find((p) => p.id === FOREIGN_KEY_PROBE.id);
        expect(probe?.received.join(""), `${name} ${tier}`).toContain(lists[tier]!.includes("INSERT") ? DATABASE_ERROR_SENTENCE.constraint : ABOVE_TIER);
      }
      expect(await ENGINES[name].admin(`SELECT id FROM ${FOREIGN_KEY}`), name).toEqual([]);
    }
  }, 600_000);
});