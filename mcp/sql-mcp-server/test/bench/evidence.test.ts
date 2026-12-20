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

describe("the Security material's evidence", () => {
  it("security_evidence_matches_the_committed_reports", () => {
    const reports = readdirSync(REPORTS)
      .filter((f) => /-(visibility|signin|audit)-(postgres|mssql)(-\d+)?\.json$/.test(f))
      .map((f) => ({ file: f.replace(/\.json$/, ""), report: JSON.parse(readFileSync(`${REPORTS}/${f}`, "utf8")) as Report }));
    const rows = table(readFileSync("docs/security-material/evidence.md", "utf8"), "# Evidence").filter((r) => r.length === 6);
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
      if (report.server) expect(report.server.version.split("+")[0], row).toBe(release);
      expect(result, row).toMatch(/^passed: /);
      expect([...result.matchAll(/\d+/g)].map((m) => Number(m[0])), row).toEqual(kind.figures(report));
    }
    // Every check, on both Engines.
    expect([...seen].sort()).toEqual(CHECKED.flatMap((_, i) => [`${i} MS SQL Server`, `${i} PostgreSQL`]).sort());
  });
});
