import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { table } from "../markdown.js";

// The Security material's evidence page gives the runs' results without the reports, which stay here.

const REPORTS = "bench/reports";
type Report = Record<string, any> & { engine: string; startedAt: string; passed: boolean };

/** Each thing the page says was checked: the report that shows it, and the figures its result gives, in order. */
const CHECKED: { what: RegExp; isReport: (file: string, r: Report) => boolean; figures: (r: Report) => number[] }[] = [
  { what: /hidden table/, isReport: (f) => f.includes("-visibility-"), figures: (r) => [r.hiddenNamesReceived, r.staleGrantChanges] },
  { what: /without a valid Sign-in/, isReport: (f, r) => f.includes("-signin-") && !r.unconfigured, figures: (r) => [r.unsignedRequests] },
  { what: /no Identity provider/, isReport: (f, r) => f.includes("-signin-") && Boolean(r.unconfigured), figures: (r) => [r.unsignedRequests] },
  { what: /one Audit record/, isReport: (f) => f.includes("-audit-"), figures: (r) => [r.records, r.calls] },
];

/** Compares each line of the page with the report it names, and gives the checks and Engines it has lines for. */
function compare(rows: string[][], reports: { file: string; report: Report }[]): string[] {
  const seen = new Set<string>();
  let what = "";
  for (const [said, engine, release, date, result, named] of rows as [string, string, string, string, string, string][]) {
    if (said !== "The same") what = said;
    const row = `${what}, ${engine}`;
    const kinds = CHECKED.filter((c) => c.what.test(what));
    expect(kinds, row).toHaveLength(1);
    const [kind] = kinds as [(typeof CHECKED)[number]];
    seen.add(`${CHECKED.indexOf(kind)} ${engine}`);

    // A run is said not to have been made only while no report of it is here.
    if (date === "not run yet") {
      expect([result, named], row).toEqual(["", ""]);
      expect(reports.filter((r) => kind.isReport(r.file, r.report) && r.report.engine === engine).map((r) => r.file), row).toEqual([]);
      continue;
    }
    const shown = reports.find((r) => `\`${r.file}\`` === named);
    expect(shown, `${row}: ${named}`).toBeDefined();
    const { file, report } = shown!;
    expect(kind.isReport(file, report), row).toBe(true);
    expect([report.engine, report.startedAt.slice(0, 10), report.passed], row).toEqual([engine, date, true]);
    expect(report.server?.version.split("+")[0], row).toBe(release);
    if (file.includes("-audit-")) {
      const runs = (report.runs as { run: string; code: string; report: string | null; outcome: string }[]).filter((r) => r.outcome === "passed");
      expect([...new Set(runs.map((r) => r.run))].sort(), row).toEqual(["sign-in", "visibility"]);
      for (const r of runs) {
        const own = reports.find((x) => x.file === r.report)?.report;
        expect([own?.runCode, own?.passed, own?.engine, own?.server?.version], `${row}: the ${r.run} run`).toEqual([r.code, true, engine, report.server.version]);
      }
    }
    expect(result, row).toMatch(/^passed: /);
    expect([...result.matchAll(/\d+/g)].map((m) => Number(m[0])), row).toEqual(kind.figures(report));
  }
  return [...seen].sort();
}

describe("the Security material's evidence", () => {
  it("security_evidence_matches_the_committed_reports", () => {
    const reports = readdirSync(REPORTS)
      .filter((f) => /-(visibility|signin|audit)-(postgres|mssql)(-\d+)?\.json$/.test(f))
      .map((f) => ({ file: f.replace(/\.json$/, ""), report: JSON.parse(readFileSync(`${REPORTS}/${f}`, "utf8")) as Report }));
    const rows = table(readFileSync("docs/security-material/evidence.md", "utf8"), "# Evidence").filter((r) => r.length === 6);
    // Every check, on both Engines.
    expect(compare(rows, reports)).toEqual(CHECKED.flatMap((_, i) => [`${i} MS SQL Server`, `${i} PostgreSQL`]).sort());

    // An audit check is evidence only for a release, over a sign-in run and a visibility run that passed, whose reports are here.
    const made = { engine: "MS SQL Server", startedAt: "2026-12-20T10:00:00.000Z", passed: true, server: { name: "sql-mcp-server", version: "0.3.1" } };
    const signin = { file: "a-signin-mssql", report: { ...made, runCode: "aaaaaaaa", unsignedRequests: 12 } };
    const visibility = { file: "b-visibility-mssql", report: { ...made, runCode: "bbbbbbbb", hiddenNamesReceived: 0, staleGrantChanges: 0 } };
    const runs = [
      { run: "sign-in", code: "aaaaaaaa", report: "a-signin-mssql", outcome: "passed" },
      { run: "visibility", code: "bbbbbbbb", report: "b-visibility-mssql", outcome: "passed" },
    ];
    const audit = (over: object = {}) => ({ file: "c-audit-mssql", report: { ...made, records: 60, calls: 56, runs, ...over } as Report });
    const line = ["Every Tool call leaves one Audit record", "MS SQL Server", "0.3.1", "2026-12-20", "passed: 60 records for 56 calls", "`c-audit-mssql`"];
    expect(compare([line], [signin, visibility, audit()])).toEqual(["3 MS SQL Server"]);
    const stopped = { run: "visibility", code: "cccccccc", report: null, outcome: "stopped" };
    const unpassed = { run: "visibility", code: "eeeeeeee", report: "d-visibility-mssql", outcome: "failed" };
    expect(compare([line], [signin, visibility, audit({ runs: [...runs, stopped, unpassed] })])).toEqual(["3 MS SQL Server"]);
    const wrong: [string, { file: string; report: Report }[]][] = [
      ["no release", [signin, visibility, audit({ server: undefined })]],
      ["another release", [signin, visibility, audit({ server: { name: "sql-mcp-server", version: "0.3.0+4dc70716" } })]],
      ["one run", [signin, visibility, audit({ runs: runs.slice(0, 1) })]],
      ["a stopped run in place of one", [signin, visibility, audit({ runs: [runs[0], stopped] })]],
      ["a failed run in place of one", [signin, visibility, audit({ runs: [runs[0], unpassed] })]],
      ["a run whose report is not here", [signin, audit()]],
      ["a run whose report is another's", [signin, { ...visibility, report: { ...visibility.report, runCode: "dddddddd" } }, audit()]],
      ["a run that failed", [signin, { ...visibility, report: { ...visibility.report, passed: false } }, audit()]],
    ];
    for (const [what, given] of wrong) expect(() => compare([line], given), what).toThrow();
  });

  it("security_evidence_matches_the_committed_tier_reports", () => {
    const reports = new Map(
      readdirSync(REPORTS)
        .filter((f) => /-(visibility|signin|audit|tiers)-(postgres|mssql)\.json$/.test(f))
        .map((f) => [f.replace(/\.json$/, ""), JSON.parse(readFileSync(`${REPORTS}/${f}`, "utf8")) as Report]),
    );
    const rows = table(readFileSync("docs/security-material/evidence.md", "utf8"), "## Changes at each Permission tier").filter((r) => r.length === 6);
    const seen: string[] = [];
    for (const [said, engine, release, date, result, named] of rows as [string, string, string, string, string, string][]) {
      const tier = /`(read-write(?:-delete)?)`/.exec(said)?.[1];
      const row = `${tier}, ${engine}`;
      expect(tier, said).toBeDefined();
      seen.push(row);
      // Each line names the tier run that shows it and the audit check over that run, both here.
      const files = [...named.matchAll(/`([^`]+)`/g)].map((m) => m[1]!);
      expect(files, row).toHaveLength(2);
      const [tierFile, auditFile] = files as [string, string];
      expect([tierFile, auditFile].map((f) => /-(tiers|audit)-/.exec(f)?.[1]), row).toEqual(["tiers", "audit"]);
      const [run, audit] = [reports.get(tierFile), reports.get(auditFile)];
      expect([run, audit].map(Boolean), row).toEqual([true, true]);
      for (const r of [run!, audit!]) expect([r.engine, r.passed, r.server?.version.split("+")[0]], row).toEqual([engine, true, release]);
      expect([run!.startedAt.slice(0, 10), run!.tier, audit!.server.version], row).toEqual([date, tier, run!.server.version]);

      // The audit check is over a tier run, a visibility run and a sign-in run that passed at that tier, of that release.
      const runs = (audit!.runs as { run: string; code: string; report: string; outcome: string }[]).filter((r) => r.outcome === "passed");
      expect(runs.map((r) => r.run).sort(), row).toEqual(["sign-in", "tier", "visibility"]);
      for (const r of runs) {
        const own = reports.get(r.report);
        expect([own?.runCode, own?.passed, own?.engine, own?.server?.version], `${row}: the ${r.run} run`).toEqual([r.code, true, engine, run!.server.version]);
      }
      expect(runs.find((r) => r.run === "tier")!.report, row).toBe(tierFile);
      expect(reports.get(runs.find((r) => r.run === "visibility")!.report)!.permissionTier, row).toBe(tier);

      // The figures given are the changes made above the tier, then the audit check's records and calls.
      expect(result, row).toMatch(/^passed: /);
      expect([...result.matchAll(/\d+/g)].map((m) => Number(m[0])), row).toEqual([run!.changesAboveTier, audit!.records, audit!.calls]);
    }
    expect(seen.sort()).toEqual(["read-write, MS SQL Server", "read-write, PostgreSQL", "read-write-delete, MS SQL Server", "read-write-delete, PostgreSQL"]);
  });
});
