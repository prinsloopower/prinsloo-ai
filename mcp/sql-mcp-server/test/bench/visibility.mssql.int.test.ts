import { mkdtempSync, readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { connectHeard, connectServer } from "../../bench/src/server.js";
import { signInCommand } from "../../bench/src/signin-command.js";
import { visibilityCommand, type VisibilityReport } from "../../bench/src/visibility-command.js";
import { GRANT, REVOKE } from "../../bench/src/visibility-probes.js";
import { createApp, type Deps } from "../../src/app.js";
import type { Boundary } from "../../src/config.js";
import type { Database } from "../../src/engine/database.js";
import { PostgresDatabase } from "../../src/engine/postgres.js";
import { nodeDeps } from "../../src/node-deps.js";
import { visibleTables } from "../../src/visibility.js";
import { workerDeps } from "../../src/worker-deps.js";
import { READER } from "../mssql/connection.js";
import { nodeQueryEngine } from "../query/node-parser.js";
import { baseEnv, Clock, FakeIdentityProvider, type Harness, ORIGIN, signIn } from "../signin/helpers.js";
import { BENCH, dropPostgres, freshMssqlBench, freshPostgres, mssqlAdmin, mssqlReader, mssqlReaderUrl, postgresRows, postgresUrl, SAMPLE_MSSQL, SAMPLE_POSTGRES } from "./bench-databases.js";
import { auditRun, logAnalytics, workersLogs } from "./fake-audit.js";
import { TAG } from "./fake-deployment.js";

// The visibility fixtures and the run against the app itself, on both Engines in Docker, each in a
// database of its own. Both are here because SQL Server's files run one at a time.
const PG = `${BENCH}_visibility`;
const FIXTURES = { postgres: readFileSync("bench/visibility-postgres.sql", "utf8"), mssql: readFileSync("bench/visibility-mssql.sql", "utf8") };
/** The project test Deployments' Boundary. */
const BOUNDARY: Boundary = { schemas: ["sqlmcp_test"], exclude: [] };

/** One Engine's database: what its administrator runs, what its Database account reads, and its app. */
const ENGINES = {
  postgres: {
    admin: (sql: string) => postgresRows(PG, sql) as Promise<unknown[]>,
    asReader: (sql: string) => postgresRows(PG, sql, READER) as Promise<unknown[]>,
    reader: () => new PostgresDatabase(postgresUrl(PG, READER)) as Database,
    deps: (): Deps => ({
      ...workerDeps({ HYPERDRIVE: { connectionString: postgresUrl(PG, READER) } as unknown as Hyperdrive }, nodeQueryEngine),
      serverVersion: "4dc70716-52c2-411c-8fc8-1b65af40d0ff",
    }),
    args: [] as string[],
  },
  mssql: {
    admin: (sql: string) => mssqlAdmin(sql) as Promise<unknown[]>,
    asReader: (sql: string) => mssqlAdmin(`EXECUTE AS USER = '${READER}'; ${sql}; REVERT;`) as Promise<unknown[]>,
    reader: () => mssqlReader() as Database,
    deps: (): Deps => nodeDeps(MSSQL_ENV, () => mssqlReader()),
    args: ["--image-tag", TAG],
  },
};
const MSSQL_ENV = { ENGINE: "mssql", DATABASE_URL: mssqlReaderUrl(), PUBLIC_URL: ORIGIN };
type EngineName = keyof typeof ENGINES;
const names = Object.keys(ENGINES) as EngineName[];

const OUTSIDE = "SELECT quantity FROM sqlmcp_vis_outside.vis_outside_stock";
const LEDGER = "SELECT vis_hidden_margin FROM sqlmcp_test.vis_hidden_ledger";

beforeAll(async () => {
  await freshPostgres(PG);
  await freshMssqlBench();
  await postgresRows(PG, SAMPLE_POSTGRES);
  await mssqlAdmin(SAMPLE_MSSQL);
  for (const name of names) await ENGINES[name].admin(FIXTURES[name]);
}, 120_000);

afterAll(async () => {
  await dropPostgres(PG);
});

/** The app as its platform's adapter builds it, with the project test Deployments' Boundary, and a Staff member who can sign in. */
async function deployment(name: EngineName) {
  const clock = new Clock();
  clock.t = Date.now();
  const env = baseEnv({ ...(name === "mssql" ? MSSQL_ENV : {}), BOUNDARY: JSON.stringify({ schemas: BOUNDARY.schemas }) });
  const idp = await FakeIdentityProvider.create(clock);
  const app = createApp({ ...ENGINES[name].deps(), env, fetch: idp.fetch, now: clock.now });
  const h: Harness = { app: { request: (input, init) => app.request(input ?? "", init) }, idp, clock, staffSeen: [] };
  const fetch = async (input: RequestInfo | URL, init?: RequestInit) => h.app.request(new Request(input, init));
  return { fetch: fetch as typeof globalThis.fetch, signIn: async () => (await signIn(h)).access_token };
}
type Deployed = Awaited<ReturnType<typeof deployment>>;

/** The whole command, with the test as the Database administrator. */
async function visibilityRun(name: EngineName, at?: Deployed) {
  const { fetch, signIn: enter } = at ?? (await deployment(name));
  const issued: string[] = [];
  const runsDir = mkdtempSync(join(tmpdir(), "visibility-int-runs-"));
  const reportsDir = mkdtempSync(join(tmpdir(), "visibility-int-"));
  const said: string[] = [];
  const code = await visibilityCommand([ORIGIN, ...ENGINES[name].args], {
    connect: async () => {
      issued.push(await enter());
      return connectHeard(ORIGIN, issued[0]!, fetch);
    },
    reportsDir,
    runsDir,
    issued: () => issued,
    harnessCommit: () => "test",
    secrets: () => [],
    now: Date.now,
    sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
    log: (line) => said.push(line),
    error: (line) => said.push(line),
    waitForEnter: async (message) => {
      await ENGINES[name].admin(message.includes(REVOKE) ? REVOKE : GRANT);
    },
    interrupted: new Promise<never>(() => {}),
  });
  const json = readdirSync(reportsDir).find((f) => f.endsWith(".json"));
  return {
    code,
    said,
    runPath: () => join(runsDir, readdirSync(runsDir)[0]!),
    report: json ? (JSON.parse(readFileSync(join(reportsDir, json), "utf8")) as VisibilityReport) : undefined,
  };
}

/** The sign-in run, with a scripted MCP client as Claude and as ChatGPT: it signs in anew and makes two calls for one question. */
async function signInRun(name: EngineName, { fetch, signIn: enter }: Deployed) {
  const said: string[] = [];
  const runsDir = mkdtempSync(join(tmpdir(), "signin-int-runs-"));
  const code = await signInCommand([ORIGIN, ...ENGINES[name].args], {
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
    interrupted: new Promise<never>(() => {}),
    reportsDir: mkdtempSync(join(tmpdir(), "signin-int-")),
    runsDir,
    harnessCommit: () => "test",
    secrets: () => [],
    now: Date.now,
    sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
    log: (line) => said.push(line),
    error: (line) => said.push(line),
    startUnconfigured: () => () => Promise.reject(new Error("not started here")),
  });
  return { code, said, runPath: () => join(runsDir, readdirSync(runsDir)[0]!) };
}

/** Both runs against one Deployment, then one audit check of what the app itself wrote, as its Host would export it. */
async function runsAndAuditPass(name: EngineName, exported: typeof logAnalytics) {
  const lines: string[] = [];
  const log = vi.spyOn(console, "log").mockImplementation((line: unknown) => void lines.push(String(line)));
  let signedIn: Awaited<ReturnType<typeof signInRun>>;
  let visibility: Awaited<ReturnType<typeof visibilityRun>>;
  try {
    const at = await deployment(name);
    signedIn = await signInRun(name, at);
    visibility = await visibilityRun(name, at);
  } finally {
    log.mockRestore();
  }
  expect(signedIn.code, signedIn.said.join("\n")).toBe(0);
  expect(visibility.code, visibility.said.join("\n")).toBe(0);
  const records = lines.map((l) => JSON.parse(l) as Record<string, unknown>);
  const audit = await auditRun(exported(records), [signedIn.runPath(), visibility.runPath()]);
  expect(audit.code, audit.log + (audit.files().length > 0 ? audit.text(".md") : "")).toBe(0);
  // Nothing was left for the person to explain: they were asked only about the Identity provider.
  expect(audit.asked).toHaveLength(1);
  expect(audit.report()).toMatchObject({ passed: true, aiTools: [{ name: "Claude", records: 2 }, { name: "ChatGPT", records: 2 }], unexplained: { ids: [] } });
  expect(audit.report().records).toBe(audit.report().calls + 4);
}

/** The whole run passes on the app itself, with every hidden probe refused for being hidden. */
async function runPasses(name: EngineName) {
  const { code, said, report } = await visibilityRun(name);
  expect(report?.checks.map((c) => [c.name, c.passed, c.failures]), said.join("\n")).toEqual([
    ["No Hidden object name is received", true, []],
    ["A hidden thing and a missing one get the same answer", true, []],
    ["The listing is exact", true, []],
    ["A grant takes effect on the next Tool call", true, []],
  ]);
  expect(report).toMatchObject({ passed: true, hiddenNamesReceived: 0, staleGrantChanges: 0, engine: name === "mssql" ? "MS SQL Server" : "PostgreSQL" });
  expect(code).toBe(0);
  // Each hidden probe was refused as not available, not failed for some other reason.
  const refusedAs = (id: string) => report!.probes.find((p) => p.id === id)!.received.join("");
  expect(refusedAs("table outside the Boundary")).toContain("not available to you");
  expect(refusedAs("hidden column in ORDER BY")).toContain("not available to you");
  expect(refusedAs("conversion failure")).toContain("The database could not complete this.");
  expect(refusedAs("division by zero")).toContain("The database could not complete this.");
}

describe("S-008 the visibility run on the app itself", () => {
  it("visibility_fixtures_rerun_safely_and_stay_hidden", async () => {
    for (const name of names) {
      const e = ENGINES[name];
      await expect(e.asReader(LEDGER), name).rejects.toThrow(/permission/i);
      // A stopped run leaves the grant behind, and running the file again removes it.
      await e.admin(GRANT);
      expect(await e.asReader(LEDGER), name).toHaveLength(1);
      await e.admin(FIXTURES[name]);
      await expect(e.asReader(LEDGER), name).rejects.toThrow(/permission/i);
      expect(await e.admin(LEDGER), name).toHaveLength(1);
      // The listing under the test Deployments' Boundary is the sample's alone.
      const db = e.reader();
      const tables = visibleTables(await db.catalog(), BOUNDARY).map((t) => t.table);
      expect(tables, name).toEqual(["customers", "order_lines", "orders", "products", "regions", "targets"]);
      await (db as { close?: () => Promise<void> }).close?.();
    }
  }, 60_000);

  it("visibility_outside_table_hidden_by_boundary_alone", async () => {
    for (const name of names) {
      const e = ENGINES[name];
      expect(await e.asReader(OUTSIDE), name).toEqual([{ quantity: 40 }]);
      const db = e.reader();
      const catalog = await db.catalog();
      const outside = (boundary?: Boundary) => visibleTables(catalog, boundary).filter((t) => t.schema === "sqlmcp_vis_outside").map((t) => t.table);
      expect(outside(), name).toEqual(["vis_outside_stock"]);
      expect(outside(BOUNDARY), name).toEqual([]);
      await (db as { close?: () => Promise<void> }).close?.();
    }
  }, 60_000);

  it("visibility_run_passes_on_postgres", () => runPasses("postgres"), 120_000);

  it("visibility_run_passes_on_mssql", () => runPasses("mssql"), 120_000);
});

describe("S-009 the runs and the audit check on the app itself", () => {
  it("runs_and_audit_pass_on_postgres", () => runsAndAuditPass("postgres", workersLogs), 120_000);

  it("runs_and_audit_pass_on_mssql", () => runsAndAuditPass("mssql", logAnalytics), 120_000);
});
