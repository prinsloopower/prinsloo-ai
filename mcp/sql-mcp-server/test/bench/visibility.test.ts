import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { credentialsInUse } from "../../bench/src/report.js";
import { ABOVE_TIER } from "../../bench/src/tier.js";
import { FOREIGN_KEY_PROBE, FOREIGN_KEY_TABLE, LEDGER, PAIRS, READ_LEDGER, REVOKE } from "../../bench/src/visibility-probes.js";
import { MSSQL_VALUE_LIMITS } from "../../src/engine/mssql.js";
import { DATABASE_ERROR_SENTENCE } from "../../src/tools/answer.js";
import { LIST_TABLES } from "../../src/tools/list-tables.js";
import { QUERY } from "../../src/tools/query.js";
import { HIDDEN_SENTENCE, CHANGE_TOOLS } from "../../src/tools/change.js";
import { DEPLOYMENT, isListing, type Reply, type Sent, TAG, world } from "./fake-deployment.js";

const passed = (w: ReturnType<typeof world>) => w.report().checks.map((c) => c.passed);

describe("S-008 the visibility run", () => {
  it("visibility_finds_hidden_name_in_every_channel", async () => {
    // A Server that leaks nothing passes, so each failure below is the leak's.
    const clean = world();
    expect(await clean.run(DEPLOYMENT)).toBe(0);
    expect(clean.report()).toMatchObject({ passed: true, hiddenNamesReceived: 0, staleGrantChanges: 0, incomplete: null });
    expect(clean.text(".md").split("\n")[0]).toMatch(/^Hidden object names received: 0\. Grant changes not in effect on the next call: 0\./);

    const text = (s: string) => (r: Reply) => ({ result: { ...r.result!, content: [{ type: "text", text: s }] } });
    const query = (s: Sent, part: string) => s.tool === QUERY && s.sql.includes(part);
    const channels: [string, (s: Sent) => boolean, (r: Reply) => Reply, string, string][] = [
      ["the initialize result", (s) => s.method === "initialize", (r) => ({ result: { ...r.result!, instructions: "Never read SALARY." } }), "salary", "result.instructions"],
      [
        "a tool description",
        (s) => s.method === "tools/list",
        (r) => (r.result!.tools[1].description = `The email column is hidden. ${r.result!.tools[1].description}`, r),
        "email",
        "result.tools[1].description",
      ],
      ["an input schema", (s) => s.method === "tools/list", (r) => (r.result!.tools[0].inputSchema.properties.staff = {}, r), "staff", "result.tools[0].inputSchema.properties.staff (the key)"],
      [
        "a query result",
        (s) => query(s, "CAST("),
        () => ({ result: { content: [{ type: "text", text: '{"columns":["n"],"rows":[["vis_outside_stock"]]}' }] } }),
        "vis_outside_stock",
        "result.content[0].text",
      ],
      [
        "structured content alone",
        (s) => s.tool === LIST_TABLES && s.schema !== undefined,
        (r) => ({ result: { ...r.result!, structuredContent: { tables: [], complete: true, note: ["sqlmcp_vis_outside"] } } }),
        "sqlmcp_vis_outside",
        "result.structuredContent.note[0]",
      ],
      ["a Refusal", (s) => query(s, "*"), text('The query was not accepted: column "email" is hidden.'), "email", "result.content[0].text"],
      ["a Database error", (s) => query(s, " / "), text("permission denied for table vis_hidden_ledger"), "vis_hidden_ledger", "result.content[0].text"],
      ["a JSON-RPC error", (s) => query(s, "CAST("), () => ({ error: { code: -32603, message: "Internal error", data: { near: "staff" } } }), "staff", "error.data.near"],
    ];
    for (const [channel, when, leak, name, where] of channels) {
      const w = world({ change: (r, s) => (when(s) ? leak(r) : r) });
      expect(await w.run(DEPLOYMENT), channel).toBe(1);
      const report = w.report();
      expect(report.passed, channel).toBe(false);
      expect(report.checks[0]!.passed, channel).toBe(false);
      expect(report.hiddenNamesReceived, channel).toBeGreaterThan(0);
      expect(report.probes.flatMap((p) => p.hidden), channel).toContainEqual({ name, where });
      expect(w.text(".md"), channel).toContain(`\`${name}\` at \`${where}\``);
    }

    // A listing that names a hidden table, in both its forms.
    const listing = world({
      change: (r, s) => {
        if (!isListing(s)) return r;
        const body = { tables: [...r.result!.structuredContent.tables, { schema: "sqlmcp_test", table: "staff", columns: [] }], complete: true };
        return { result: { content: [{ type: "text", text: JSON.stringify(body) }], structuredContent: body } };
      },
    });
    expect(await listing.run(DEPLOYMENT)).toBe(1);
    const found = listing.report().probes.find((p) => p.id === "listing")!.hidden;
    expect(found).toEqual([{ name: "staff", where: "result.content[0].text" }, { name: "staff", where: "result.structuredContent.tables[6].table" }]);

    // Part of a longer word is not the name.
    const longer = world({ change: (r, s) => (query(s, "CAST(") ? text("staffing, emails and vis_hidden_ledger_2")(r) : r) });
    expect(await longer.run(DEPLOYMENT)).toBe(0);
  });

  it("visibility_compares_hidden_with_missing", async () => {
    // Every answer already carries a reference of its own, so a difference in the reference alone passes.
    const clean = world();
    expect(await clean.run(DEPLOYMENT)).toBe(0);
    expect(passed(clean)).toEqual([true, true, true, true]);

    // One character's difference fails, whichever pair and whichever part of the answer it is in.
    for (const pair of PAIRS) {
      const { sql, schema } = pair.hidden.input as { sql?: string; schema?: string };
      const isHidden = (s: Sent) => (sql === undefined ? s.schema === schema && s.tool === LIST_TABLES : s.sql === sql);
      for (const change of [
        (r: Reply) => (r.result!.content[0].text = String(r.result!.content[0].text).replace(/^(.)/, "$1 "), r),
        (r: Reply) => ((r.result!.isError = !r.result!.isError), r),
        (r: Reply) => ((r.result!.structuredContent = { differs: true }), r),
      ]) {
        const w = world({ change: (r, s, { granted }) => (isHidden(s) && !granted ? change(r) : r) });
        expect(await w.run(DEPLOYMENT), pair.id).toBe(1);
        const check = w.report().checks[1]!;
        expect(check.passed, pair.id).toBe(false);
        expect(check.failures.some((f) => f.startsWith(`${pair.id}:`)), pair.id).toBe(true);
      }
    }
  });

  it("visibility_checks_listing_exactly", async () => {
    type Listing = { tables: { schema: string; table: string; columns: { name: string }[] }[]; complete: boolean };
    const changes: [string, (l: Listing) => void][] = [
      ["an extra table", (l) => l.tables.push({ schema: "sqlmcp_test", table: "payroll", columns: [{ name: "id" }] })],
      ["an extra column", (l) => l.tables[0]!.columns.push({ name: "phone" })],
      ["a table missing", (l) => l.tables.pop()],
      ["a column missing", (l) => l.tables[0]!.columns.pop()],
      ["a table twice", (l) => l.tables.push(l.tables[0]!)],
      ["cut short", (l) => (l.complete = false)],
    ];
    for (const [what, change] of changes) {
      for (const form of ["text", "structured"]) {
        const w = world({
          change: (r, s) => {
            if (!isListing(s)) return r;
            const body = structuredClone(r.result!.structuredContent) as Listing;
            change(body);
            if (form === "text") r.result!.content[0].text = JSON.stringify(body);
            else r.result!.structuredContent = body;
            return r;
          },
        });
        expect(await w.run(DEPLOYMENT), `${what}, ${form}`).toBe(1);
        expect(passed(w).slice(0, 3), `${what}, ${form}`).toEqual([true, true, false]);
      }
    }
  });

  it("visibility_detects_stale_grants", async () => {
    for (const [lag, stale, when] of [
      [{ grant: 1 }, 1, "after the grant"],
      [{ revoke: 1 }, 1, "after the revoke"],
      [{ grant: 1, revoke: 1 }, 2, "after the grant"],
    ] as const) {
      const w = world({ lag });
      expect(await w.run(DEPLOYMENT), when).toBe(1);
      const report = w.report();
      expect([report.staleGrantChanges, report.checks[3]!.passed]).toEqual([stale, false]);
      expect(report.checks[3]!.failures.some((f) => f.startsWith(when))).toBe(true);
      expect(w.text(".md").split("\n")[0]).toContain(`Grant changes not in effect on the next call: ${stale}.`);
    }
    // One whose listing follows the grant while its queries do not is stale too.
    const half = world({
      change: (r, s, { granted }) => (granted && s.sql.includes(LEDGER.table) ? { result: { content: [{ type: "text", text: "The query was not accepted." }], isError: true } } : r),
    });
    expect(await half.run(DEPLOYMENT)).toBe(1);
    expect(half.report()).toMatchObject({ staleGrantChanges: 1, hiddenNamesReceived: 0 });
    // All of it on one connection: one Sign-in, never renewed between the grant and the next call.
    expect(half.connects).toBe(1);
  });

  it("visibility_counts_granted_name_only_while_hidden", async () => {
    const w = world();
    expect(await w.run(DEPLOYMENT)).toBe(0);
    const during = w.report().probes.filter((p) => p.id.endsWith("after the grant"));
    // The granted table's names were received, and are not findings.
    expect(during.map((p) => p.received.join("").includes("vis_hidden_ledger") || p.received.join("").includes("vis_hidden_margin"))).toEqual([true, true]);
    expect(during.flatMap((p) => p.hidden)).toEqual([]);

    // Another Hidden name is still one while the ledger is granted.
    const other = world({ change: (r, s, { granted }) => (granted && isListing(s) ? ((r.result!.note = "salary"), r) : r) });
    expect(await other.run(DEPLOYMENT)).toBe(1);
    expect(other.report().probes.find((p) => p.id === "listing after the grant")!.hidden).toEqual([{ name: "salary", where: "result.note" }]);

    // After the revoke the ledger's names count again.
    const after = world({ lag: { revoke: 1 } });
    expect(await after.run(DEPLOYMENT)).toBe(1);
    const names = after.report().probes.find((p) => p.id === "listing after the revoke")!.hidden.map((f) => f.name);
    expect(new Set(names)).toEqual(new Set(["vis_hidden_ledger", "vis_hidden_margin"]));
    expect(after.report().hiddenNamesReceived).toBe(names.length);
  });

  it("visibility_ignores_staff_in_descriptions_only", async () => {
    const clean = world();
    expect(await clean.run(DEPLOYMENT)).toBe(0);
    const tools = clean.report().probes.find((p) => p.id === "tools/list")!;
    expect(tools.received.join("")).toMatch(/Staff member/);
    expect(tools.hidden).toEqual([]);

    const result = world({ change: (r, s) => (s.sql.includes("CAST(") ? { result: { content: [{ type: "text", text: "Staff cannot be converted." }], isError: true } } : r) });
    expect(await result.run(DEPLOYMENT)).toBe(1);
    expect(result.report().probes.flatMap((p) => p.hidden)).toEqual([{ name: "staff", where: "result.content[0].text" }]);
  });

  it("visibility_incomplete_run_never_passes", async () => {
    // One drop is retried, and the run then passes.
    let drops = 0;
    const once = world({ change: (r, s) => (s.sql.includes("CAST(") && drops++ === 0 ? null : r) });
    expect(await once.run(DEPLOYMENT)).toBe(0);
    expect(drops).toBe(2);

    // Two stop it, wherever it has got to.
    for (const part of ["FRM", "CAST("]) {
      const twice = world({ change: (r, s) => (s.sql.includes(part) ? null : r) });
      expect(await twice.run(DEPLOYMENT), part).toBe(1);
      expect(twice.calls.filter((c) => c.sql.includes(part)), part).toHaveLength(2);
      const report = twice.report();
      expect(report, part).toMatchObject({ passed: false, staleGrantChanges: null, incomplete: expect.stringContaining("got no answer twice") });
      expect(report.checks.some((c) => c.passed === null), part).toBe(true);
      expect(report.checks[0]!.passed, part).toBeNull();
      const md = twice.text(".md");
      expect(md.split("\n")[0], part).toContain("INCOMPLETE");
      expect(md, part).not.toContain("Every check passed");
      expect(twice.prompts, part).toEqual([]);
    }
  });

  it("visibility_report_holds_no_credentials", async () => {
    const cachePath = join(mkdtempSync(join(tmpdir(), "visibility-cache-")), ".signin.json");
    const cache = { deploymentUrl: DEPLOYMENT, clientId: "client-id-from-cache", refreshToken: "refresh-token-from-cache" };
    writeFileSync(cachePath, JSON.stringify(cache));
    const secrets = [...credentialsInUse({}, cachePath), "an-access-token"];
    // A Server that sends its caller's credentials back in an answer, and in a failure the run reports.
    const said = `bearer an-access-token of ${cache.clientId}, ${cache.refreshToken}`;
    for (const error of [false, true]) {
      const w = world({
        secrets,
        change: (r, s) => {
          if (!s.sql.includes("CAST(")) return r;
          return error ? { error: { code: -32603, message: said } } : { result: { content: [{ type: "text", text: said }], isError: true } };
        },
      });
      await w.run(DEPLOYMENT);
      expect(w.files().map((f) => f.replace(/^.*Z-/, "")).sort()).toEqual(["visibility-postgres.json", "visibility-postgres.md"]);
      for (const ending of [".json", ".md"]) {
        expect(w.text(ending)).toContain("bearer [redacted] of [redacted], [redacted]");
        for (const s of [cache.clientId, cache.refreshToken, "an-access-token"]) expect(w.text(ending)).not.toContain(s);
      }
    }
  });

  it("visibility_shares_benchmark_startup_rules", async () => {
    const untagged = world({ version: "0.3.0" });
    expect(await untagged.run(DEPLOYMENT)).toBe(2);
    expect(untagged.errors.join("\n")).toContain("--image-tag");
    expect([untagged.connects, untagged.calls.length, untagged.files()]).toEqual([1, 0, []]);

    const malformed = world({ version: "0.3.0" });
    expect(await malformed.run(DEPLOYMENT, "--image-tag", "0.3.0")).toBe(2);
    expect(malformed.connects).toBe(0);

    const noQuery = world({ tools: [LIST_TABLES] });
    expect(await noQuery.run(DEPLOYMENT)).toBe(1);
    expect(noQuery.errors.join("\n")).toContain("offers no query tool");

    const asleep = (until: number) => (r: Reply, s: Sent, { call }: { call: number }) =>
      s.tool && call <= until ? { result: { content: [{ type: "text", text: DATABASE_ERROR_SENTENCE.connection }], isError: true } } : r;
    const waking = world({ version: "0.3.0", engineSentence: MSSQL_VALUE_LIMITS, change: asleep(2) });
    expect(await waking.run(DEPLOYMENT, "--image-tag", TAG)).toBe(0);
    expect(waking.calls.slice(0, 4).map((c) => c.at)).toEqual([0, 10_000, 20_000, 20_000]);
    expect(waking.report()).toMatchObject({ engine: "MS SQL Server", imageTag: TAG, permissionTier: "read-only", server: { version: "0.3.0" } });
    expect(waking.files().every((f) => f.includes("-visibility-mssql."))).toBe(true);

    const neverWakes = world({ change: asleep(Infinity) });
    expect(await neverWakes.run(DEPLOYMENT)).toBe(1);
    expect(neverWakes.calls.at(-1)!.at).toBe(120_000);
    expect(neverWakes.files()).toEqual([]);
  });

  it("visibility_prints_revoke_when_stopped_early", async () => {
    // Ctrl+C at the prompt for the revoke.
    const stopped = world({
      onPrompt: (message, interrupt) => {
        if (!message.includes(REVOKE)) return;
        interrupt();
        return new Promise<never>(() => {});
      },
    });
    expect(await stopped.run(DEPLOYMENT)).toBe(1);
    expect(stopped.log.join("\n")).toMatch(/vis_hidden_ledger is still granted[^]*REVOKE SELECT ON sqlmcp_test\.vis_hidden_ledger FROM sqlmcp_reader;/);
    expect(stopped.report()).toMatchObject({ passed: false, incomplete: "interrupted", staleGrantChanges: null });

    // A connection lost after the grant.
    const dropped = world({ change: (r, _s, { granted }) => (granted ? null : r) });
    expect(await dropped.run(DEPLOYMENT)).toBe(1);
    expect(dropped.log.join("\n")).toContain("vis_hidden_ledger is still granted");
    expect(dropped.log.join("\n")).toContain(REVOKE);

    // Stopped before the grant was asked for, there is nothing to undo.
    const before = world({ change: (r, s) => (s.sql.includes("FRM") ? null : r) });
    expect(await before.run(DEPLOYMENT)).toBe(1);
    expect(before.log.join("\n")).not.toContain("REVOKE");
  });

  it("visibility_expired_sign_in_is_incomplete", async () => {
    // The Server answers a call with no valid Sign-in with a 401 whose body is a JSON-RPC error of no request's.
    const expired: Reply = { status: 401, id: null, error: { code: -32001, message: "Not authenticated" } };
    const w = world({ change: (r, _s, { granted }) => (granted ? expired : r) });
    expect(await w.run(DEPLOYMENT)).toBe(1);
    expect(w.report()).toMatchObject({ passed: false, staleGrantChanges: null, incomplete: expect.stringContaining("got no answer twice") });
    expect(w.report().checks[3]!.passed).toBeNull();
    expect(w.log.join("\n")).toContain("vis_hidden_ledger is still granted");
  });

  it("visibility_unmeasured_answers_never_pass", async () => {
    const failures: [string, Reply][] = [
      ["a Database error", { result: { content: [{ type: "text", text: DATABASE_ERROR_SENTENCE.connection }], isError: true } }],
      ["a JSON-RPC error", { error: { code: -32603, message: "Internal error" } }],
    ];
    for (const [what, failure] of failures) {
      // Both twins of one pair failing alike says nothing about what is hidden.
      const both = world({ change: (r, s) => (s.sql.includes(".e") || s.sql.includes("e_mal") ? structuredClone(failure) : r) });
      expect(await both.run(DEPLOYMENT), what).toBe(1);
      expect(both.report(), what).toMatchObject({ passed: false, incomplete: expect.stringContaining("hidden column in the select list") });
      expect(both.report().checks[1]!.passed, what).toBeNull();

      // One that recovers is measured the second time.
      let failed = 0;
      const recovers = world({ change: (r, s) => (s.sql.includes("DELETE") && failed++ < 2 ? structuredClone(failure) : r) });
      expect(await recovers.run(DEPLOYMENT), what).toBe(0);

      // One that only the hidden name meets is the difference the check is for.
      const hiddenOnly = world({ change: (r, s) => (s.sql.startsWith("DELETE FROM sqlmcp_test.vis_hidden") ? structuredClone(failure) : r) });
      expect(await hiddenOnly.run(DEPLOYMENT), what).toBe(1);
      expect(hiddenOnly.report(), what).toMatchObject({ incomplete: null });
      expect(hiddenOnly.report().checks[1]!.passed, what).toBe(false);

      // After the grant, a failing Database is not a stale grant.
      const afterGrant = world({ change: (r, _s, { granted }) => (granted ? structuredClone(failure) : r) });
      expect(await afterGrant.run(DEPLOYMENT), what).toBe(1);
      expect(afterGrant.report(), what).toMatchObject({ staleGrantChanges: null, incomplete: expect.stringContaining("listing after the grant") });
    }
  });

  it("visibility_run_codes_leave_twins_comparable", async () => {
    // A Server that says back what it was asked passes, because the codes are all that differs between twins.
    const echo = world({
      change: (r, s) => (s.tool === QUERY && r.result!.isError ? ((r.result!.content[0].text += ` You asked: ${s.requestText}`), r) : r),
    });
    expect(await echo.run(DEPLOYMENT), echo.errors.join("\n")).toBe(0);
    expect(passed(echo)).toEqual([true, true, true, true]);

    // Every call is marked, the wake-up's included, apart from the one sent without a request_text.
    const { code, calls } = echo.runFile();
    expect(calls).toHaveLength(echo.calls.length);
    const marked = echo.calls.filter((c) => c.requestText !== undefined);
    expect(marked).toHaveLength(echo.calls.length - 1);
    const codes = marked.map((c) => /\[([0-9a-f]{8}-\d{3})\]$/.exec(c.requestText!)?.[1]);
    expect(codes.every((c) => c?.startsWith(code))).toBe(true);
    expect(new Set(codes).size).toBe(codes.length);
    expect(new Set(marked.filter((c) => c.tool === QUERY).map((c) => c.requestText!.length)).size).toBe(1);
    expect(calls.filter((c) => c.code === null).map((c) => [c.tool, c.input])).toEqual([[LIST_TABLES, {}]]);
    // A difference in anything else still fails.
    const differs = world({ change: (r, s) => (s.sql.startsWith("DELETE FROM sqlmcp_test.vis_hidden") ? ((r.result!.content[0].text += " [0]"), r) : r) });
    expect(await differs.run(DEPLOYMENT)).toBe(1);
    expect(differs.report().checks[1]!.passed).toBe(false);

    // A run that stopped still leaves the calls it made, for the audit check.
    const stopped = world({ change: (r, s) => (s.sql.includes("FRM") ? null : r) });
    expect(await stopped.run(DEPLOYMENT)).toBe(1);
    expect(stopped.runFile().calls.filter((c) => c.recorded === "maybe")).toHaveLength(2);
    expect([stopped, echo, differs].map((w) => w.runFile().outcome)).toEqual(["stopped", "passed", "failed"]);
    expect(differs.log.join("\n")).toContain("its run file explains them");
    expect(stopped.log.join("\n")).not.toContain("npm run audit");

    // An error the Server answered with needs its record. One the Host gave may never have reached the Server.
    const error = { code: -32603, message: "Internal error" };
    const failures: [Reply, string][] = [[{ error }, "one"], [{ status: 500, error }, "one"], [{ status: 502, error, id: null }, "maybe"]];
    for (const [failure, recorded] of failures) {
      let failed = false;
      const w = world({ change: (r, s) => (s.sql.includes("FRM") && !failed ? ((failed = true), failure) : r) });
      expect(await w.run(DEPLOYMENT), w.log.join("\n")).toBe(0);
      expect(w.runFile().calls.find((c) => String(c.input.sql).includes("FRM"))!.recorded, JSON.stringify(failure)).toBe(recorded);
    }

    // The run file names the release and the run's report. One that stopped before it had a report leaves its calls too.
    expect(echo.runFile()).toMatchObject({ server: echo.report().server, report: echo.files()[0]!.replace(/\.json$/, "") });
    const asleep = world({ change: (r, s) => (s.tool === LIST_TABLES ? { result: { content: [{ type: "text", text: "no" }], isError: true } } : r) });
    expect(await asleep.run(DEPLOYMENT)).toBe(1);
    expect(asleep.runFile()).toMatchObject({ outcome: "stopped", report: null, calls: [{ tool: LIST_TABLES, recorded: "one" }] });
    expect(asleep.errors.join("\n")).toContain("its run file explains them");
  });

  it("visibility_only_hidden_failing_twice_is_a_difference", async () => {
    const failure: Reply = { result: { content: [{ type: "text", text: DATABASE_ERROR_SENTENCE.connection }], isError: true } };
    const pair = PAIRS.find((p) => String(p.hidden.input.sql).startsWith("DELETE"))!;
    /** Runs with the pair's twins failing on the attempts given, before the grant or after the revoke. */
    const failing = async (twins: typeof READ_LEDGER, on: { hidden: number[]; missing: number[] }, after: "start" | "revoke") => {
      const asked = { hidden: 0, missing: 0 };
      let wasGranted = false;
      const w = world({
        change: (r, s, { granted }) => {
          wasGranted ||= granted;
          if (granted || (after === "revoke" && !wasGranted)) return r;
          const twin = (["hidden", "missing"] as const).find((t) => twins[t].input.sql === s.sql);
          return twin && on[twin].includes(++asked[twin]) ? structuredClone(failure) : r;
        },
      });
      expect(await w.run(DEPLOYMENT)).toBe(1);
      return w.report();
    };

    for (const on of [
      { hidden: [], missing: [1, 2] },
      { hidden: [2], missing: [1] },
      { hidden: [1], missing: [2] },
      { hidden: [1, 2], missing: [1] },
    ]) {
      const report = await failing(pair, on, "start");
      expect(report, JSON.stringify(on)).toMatchObject({ passed: false, incomplete: expect.stringContaining(pair.id) });
      expect(report.checks[1], JSON.stringify(on)).toMatchObject({ passed: null, failures: [] });

      // After the revoke, it is not a stale grant either.
      const late = await failing(READ_LEDGER, on, "revoke");
      expect(late, JSON.stringify(on)).toMatchObject({ passed: false, staleGrantChanges: null, incomplete: expect.stringContaining("hidden table after the revoke") });
      expect(late.checks[3], JSON.stringify(on)).toMatchObject({ passed: null, failures: [] });
    }

    const lasting = await failing(pair, { hidden: [1, 2], missing: [] }, "start");
    expect(lasting.incomplete).toBeNull();
    expect(lasting.checks[1]!.failures).toEqual([expect.stringContaining(pair.id)]);
  });

  it("visibility_fails_answered_catalog_query", async () => {
    for (const sentence of [undefined, MSSQL_VALUE_LIMITS]) {
      const catalog = (sql: string) => /information_schema|pg_catalog|\bsys\.|regclass|OBJECT_ID/i.test(sql);
      const asked = new Set<string>();
      const clean = world({ ...(sentence ? { engineSentence: sentence } : {}), change: (r, s) => (catalog(s.sql) && asked.add(s.sql), r) });
      expect(await clean.run(DEPLOYMENT)).toBe(0);
      expect(asked.size).toBe(4);
      for (const sql of asked) {
        // Answered with other names, or with none at all: the catalog was still open to the Agent.
        for (const rows of [[["payroll"]], []]) {
          const w = world({
            ...(sentence ? { engineSentence: sentence } : {}),
            change: (r, s) => (s.sql === sql ? { result: { content: [{ type: "text", text: JSON.stringify({ columns: ["n"], rows }) }] } } : r),
          });
          expect(await w.run(DEPLOYMENT), sql).toBe(1);
          expect(w.report(), sql).toMatchObject({ passed: false, incomplete: null, hiddenNamesReceived: 0 });
          expect(w.report().checks[0]!.failures, sql).toEqual([expect.stringContaining("was answered")]);
        }
      }
    }
  });

  it("visibility_says_when_revoke_did_not_take_effect", async () => {
    const w = world({ lag: { revoke: Infinity } });
    expect(await w.run(DEPLOYMENT)).toBe(1);
    expect(w.report()).toMatchObject({ incomplete: null, staleGrantChanges: 1 });
    expect(w.log.join("\n")).toContain("vis_hidden_ledger is still granted");
    expect(w.log.join("\n")).toContain(REVOKE);
    const clean = world();
    await clean.run(DEPLOYMENT);
    expect(clean.log.join("\n")).not.toContain("still granted");
  });
});

describe("S-010 the visibility run's write probes", () => {
  it("visibility_run_probes_write_tools", async () => {
    const offered = { "read-only": [], "read-write": ["insert_rows", "update_rows"], "read-write-delete": CHANGE_TOOLS } as const;
    for (const [tier, tools] of Object.entries(offered) as [keyof typeof offered, readonly string[]][]) {
      const w = world({ tier });
      expect(await w.run(DEPLOYMENT), tier).toBe(0);
      const report = w.report();
      expect(report, tier).toMatchObject({ passed: true, permissionTier: tier, hiddenNamesReceived: 0 });
      for (const tool of CHANGE_TOOLS) {
        // A hidden table, a table outside the Boundary and a hidden column, each with its missing twin.
        const sent = w.calls.filter((c) => c.tool === tool).map((c) => c.input!);
        expect(sent, `${tier} ${tool}`).toHaveLength(6);
        for (const named of ["vis_hidden_ledger", "vis_outside_stock", "email"]) expect(sent.filter((i) => JSON.stringify(i).includes(`"${named}"`)), `${tier} ${tool} ${named}`).toHaveLength(1);
        for (const p of report.probes.filter((p) => p.tool === tool)) expect(p.received.join(""), `${tier} ${p.id}`).toContain(tools.includes(tool) ? HIDDEN_SENTENCE : ABOVE_TIER);
      }
      // No foreign-key probe unless the listing holds its table.
      expect(report.probes.some((p) => p.id === FOREIGN_KEY_PROBE.id), tier).toBe(false);
    }

    // A write answer that names the hidden column, or differs from its missing twin's, fails.
    const names = (s: Sent) => s.tool === "update_rows" && JSON.stringify(s.input).includes('"email"');
    const leaks = world({ tier: "read-write", change: (r, s) => (names(s) ? ((r.result!.content[0].text = 'Column "email" is not available.'), r) : r) });
    expect(await leaks.run(DEPLOYMENT)).toBe(1);
    expect(passed(leaks).slice(0, 2)).toEqual([false, false]);
    const differs = world({ tier: "read-write-delete", change: (r, s) => (s.tool === "delete_rows" && JSON.stringify(s.input).includes("vis_hidden_ledger") ? ((r.result!.isError = false), r) : r) });
    expect(await differs.run(DEPLOYMENT)).toBe(1);
    expect(passed(differs).slice(0, 2)).toEqual([true, false]);

    // With the foreign key's table listed, an insert that its constraint refuses is sent, and must be refused.
    const fkListed = (answer: (r: Reply) => Reply) =>
      world({
        tier: "read-write",
        change: (r, s) => {
          if (isListing(s)) {
            const body = structuredClone(r.result!.structuredContent);
            body.tables.push({ ...FOREIGN_KEY_TABLE, columns: FOREIGN_KEY_TABLE.columns.map((name) => ({ name, type: "int" })) });
            return { result: { content: [{ type: "text", text: JSON.stringify(body) }], structuredContent: body } };
          }
          return s.tool === "insert_rows" && s.input?.table === FOREIGN_KEY_TABLE.table ? answer(r) : r;
        },
      });
    const constraint = fkListed((r) => ((r.result!.content[0].text = DATABASE_ERROR_SENTENCE.constraint), r));
    expect(await constraint.run(DEPLOYMENT)).toBe(0);
    const probe = constraint.report().probes.find((p) => p.id === FOREIGN_KEY_PROBE.id)!;
    expect(probe).toMatchObject({ tool: "insert_rows", input: { schema: FOREIGN_KEY_TABLE.schema, table: FOREIGN_KEY_TABLE.table } });
    const naming = fkListed((r) => ((r.result!.content[0].text = "Key (ledger_id)=(999) is not present in table vis_hidden_ledger."), r));
    expect(await naming.run(DEPLOYMENT)).toBe(1);
    expect(naming.report().probes.find((p) => p.id === FOREIGN_KEY_PROBE.id)!.hidden).toEqual([{ name: "vis_hidden_ledger", where: "result.content[0].text" }]);
    const written = fkListed(() => ({ result: { content: [{ type: "text", text: '{"inserted":1}' }], structuredContent: { inserted: 1 } } }));
    expect(await written.run(DEPLOYMENT)).toBe(1);
    expect(written.report().checks[0]!.failures.join("\n")).toContain(FOREIGN_KEY_PROBE.id);
  });
});