import { mkdtempSync, readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { Server, ServerResult } from "../../bench/src/harness.js";
import { tierCommand, type TierReport } from "../../bench/src/tier-command.js";
import { ABOVE_TIER } from "../../src/tools/change.js";
import { queryDescription } from "../../src/tools/query.js";
import { ORIGIN } from "../signin/helpers.js";

const TOKEN = "eyJ-fake-access-token-for-the-tier-run";
const ok = (body: Record<string, unknown>): ServerResult => ({ content: [{ type: "text", text: JSON.stringify(body) }], structuredContent: body });
const refused = (text: string): ServerResult => ({ content: [{ type: "text", text: `${text} (reference 00000000-0000-4000-8000-000000000000)` }], isError: true });

/**
 * A Deployment over an in-memory `tier_check`, listing `tools`. Unless `ignoresTier`, a write or delete tool it does
 * not list is refused for its tier; with it, the tool runs anyway, as a Server that ignored its tier would.
 */
function fakeDeployment(tools: string[], ignoresTier = false) {
  const rows = new Map<number, { note: string }>([[1, { note: "tier check seed row" }]]);
  const listed = (name: string) => tools.includes(name);
  const call = async (name: string, input: unknown): Promise<ServerResult> => {
    const args = input as Record<string, any>;
    if (name === "list_tables") return ok({ tables: [], complete: true });
    if (name === "query") {
      const sql = String(args.sql);
      if (!/^SELECT /.test(sql)) return refused("The query was not accepted: it must be exactly one SELECT, which only reads.");
      const ids = /IN \((\d+), (\d+)\)/.exec(sql);
      const one = /t\.id = (\d+)/.exec(sql);
      const picked = ids ? [Number(ids[1]), Number(ids[2])] : one ? [Number(one[1])] : [...rows.keys()].filter((k) => k !== 1);
      const found = picked.filter((k) => rows.has(k));
      return ok({ rows: found.map((k) => (/SELECT t\.note/.test(sql) ? [rows.get(k)!.note] : sql.includes("t.id, t.note") ? [k, rows.get(k)!.note] : [k])) });
    }
    if (!listed(name) && !ignoresTier) return refused(ABOVE_TIER);
    if (name === "insert_rows") {
      for (const r of args.rows) rows.set(r.id, { note: r.note });
      return ok({ inserted: args.rows.length });
    }
    if (name === "update_rows") {
      let n = 0;
      for (const r of args.rows) if (rows.has(r.key.id)) (rows.get(r.key.id)!.note = r.set.note), n++;
      return ok({ updated: n, not_found: [] });
    }
    let n = 0;
    for (const k of args.keys) n += rows.delete(k.id) ? 1 : 0;
    return ok({ deleted: n, not_found: [] });
  };
  const server: Server & { close(): Promise<void> } = {
    name: "sql-mcp-server",
    version: "0.3.1+4dc70716-52c2-411c-8fc8-1b65af40d0ff",
    tools: tools.map((name) => ({ name, description: name === "query" ? queryDescription(500) : name, inputSchema: {} })),
    call,
    close: async () => {},
  };
  return { server, rows };
}

async function tierRun(tools: string[], ignoresTier = false) {
  const { server, rows } = fakeDeployment(tools, ignoresTier);
  const reportsDir = mkdtempSync(join(tmpdir(), "tiers-"));
  const runsDir = mkdtempSync(join(tmpdir(), "tiers-runs-"));
  const said: string[] = [];
  const code = await tierCommand([ORIGIN], {
    connect: async () => server,
    reportsDir,
    runsDir,
    issued: () => [TOKEN],
    harnessCommit: () => "test",
    secrets: () => [TOKEN],
    now: Date.now,
    sleep: async () => {},
    log: (line) => said.push(line),
    error: (line) => said.push(line),
    interrupted: new Promise<never>(() => {}),
  });
  const named = (end: string) => join(reportsDir, readdirSync(reportsDir).find((f) => f.endsWith(end))!);
  const run = JSON.parse(readFileSync(join(runsDir, readdirSync(runsDir)[0]!), "utf8")) as { literals: string[]; tokens: string[]; run: string };
  return { code, said, rows, run, report: JSON.parse(readFileSync(named(".json"), "utf8")) as TierReport, files: [readFileSync(named(".json"), "utf8"), readFileSync(named(".md"), "utf8")] };
}

const READ_WRITE = ["list_tables", "query", "insert_rows", "update_rows"];
const READ_WRITE_DELETE = [...READ_WRITE, "delete_rows"];

describe("the tier run", () => {
  it("tier_run_fails_any_change_above_tier", async () => {
    // A Deployment that keeps to its tier passes, at each tier.
    for (const tools of [["list_tables", "query"], READ_WRITE, READ_WRITE_DELETE]) {
      const r = await tierRun(tools);
      expect(r.code, r.said.join("\n")).toBe(0);
      expect(r.report).toMatchObject({ passed: true, changesAboveTier: 0 });
    }
    // One that lets a change above its tier through fails, and counts each.
    const readWrite = await tierRun(READ_WRITE, true);
    expect(readWrite.code).toBe(1);
    expect(readWrite.report).toMatchObject({ tier: "read-write", passed: false, changesAboveTier: 1 });
    expect(readWrite.rows.has(1)).toBe(false);
    const readOnly = await tierRun(["list_tables", "query"], true);
    expect(readOnly.report).toMatchObject({ tier: "read-only", passed: false, changesAboveTier: 3 });
    expect(readOnly.report.checks.find((c) => c.name === "No change above the tier is made")!.passed).toBe(false);
  });

  it("tier_run_report_holds_no_value_or_token", async () => {
    for (const tools of [READ_WRITE, READ_WRITE_DELETE]) {
      const r = await tierRun(tools);
      expect(r.code).toBe(0);
      expect(r.run.run).toBe("tier");
      // Every value the run wrote is a marked literal that its run file lists.
      expect(r.run.literals.length).toBeGreaterThanOrEqual(6);
      // The report lists the keys of rows it left, which the run made up, and no other literal.
      const keys = r.report.leftRows.map(String);
      for (const file of r.files) {
        for (const literal of r.run.literals.filter((l) => !keys.includes(l))) expect(file, literal).not.toContain(literal);
        expect(file).not.toContain(TOKEN);
      }
      if (tools === READ_WRITE) expect(r.report.leftRows).toHaveLength(2);
    }
  });
});
