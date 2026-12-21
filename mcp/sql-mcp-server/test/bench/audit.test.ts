import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { recordRun, type RunFile } from "../../bench/src/run-file.js";
import { type AnyRecord, auditRun, logAnalytics, record, recordsOf, saved, STAFF, workersLogs } from "./fake-audit.js";
import { DEPLOYMENT, TAG } from "./fake-deployment.js";

const NOW = Date.parse("2026-12-19T12:00:00.000Z");
const TOKEN = "eyJhbGciOiJkaXIifQ..aaaaaaaaaaaaaaaa.bbbbbbbbbbbbbbbbbbbbbbbb.cccccccccccccccccccccc";
const HOSTS = [["Log Analytics", logAnalytics], ["Workers Logs", workersLogs]] as const;

/** A run as the sign-in run leaves it: signed-in calls, one of them with no request_text, two blocked ones and both AI tools. */
async function aRun(over: Partial<RunFile> = {}): Promise<RunFile> {
  const recorder = recordRun("sign-in", () => NOW);
  const server = recorder.wrap({
    name: "sql-mcp-server",
    version: "0.3.1",
    tools: [],
    call: async () => ({ content: [], structuredContent: { rows: [["Acacia Traders", "retail", 7]] } }),
  });
  recorder.blocked("list_tables", { request_text: "Is this call refused?" });
  recorder.blocked("query", { request_text: "Is this call refused?", sql: "SELECT 1" });
  const { text, number } = recorder.marks();
  await server.call("list_tables", { request_text: "Which tables can I query?" });
  await server.call("query", { request_text: "Who buys?", sql: `SELECT c.name FROM sqlmcp_test.customers AS c WHERE c.name <> '${text}' AND c.id < ${number}` });
  await server.call("list_tables", {});
  await server.call("list_tables", { schema: "sqlmcp_test" });
  for (const name of ["Claude", "ChatGPT"]) recorder.aiTool(name);
  return { ...recorder.file(DEPLOYMENT, "MS SQL Server", [TOKEN], "passed", { server: { name: "sql-mcp-server", version: "0.3.1" }, imageTag: TAG, report: "2026-12-19T12-00-00Z-signin-mssql" }), ...over };
}

const failed = (r: Awaited<ReturnType<typeof auditRun>>) => r.report().checks.filter((c) => c.passed === false).map((c) => c.name);

/** Records changed one way fail, and fail the one check, in either Host's format. */
async function fails(check: string, change: (records: AnyRecord[], run: RunFile) => AnyRecord[] | void, say?: (q: string) => string) {
  for (const [host, exported] of HOSTS) {
    const run = await aRun();
    const records = recordsOf(run);
    const changed = change(records, run) ?? records;
    const r = await auditRun(exported(changed), [saved(run)], say);
    expect(r.code, `${check}, ${host}`).toBe(1);
    expect(failed(r), `${host}: ${JSON.stringify(r.report().checks)}`).toEqual([check]);
    expect(r.text(".md"), host).toContain(`${check}: **FAILED**`);
  }
}
/** The record of the run's own query. */
const queried = (records: AnyRecord[]) => records.find((r) => r.tool === "query" && r.request_text.startsWith("Who buys?"))!;

describe("S-009 the audit check reads each Host's records", () => {
  it("audit_check_reads_log_analytics_rows", async () => {
    const run = await aRun();
    const exported = logAnalytics([...recordsOf(run), { type: "op", event: "idp_unreachable", ts: "2026-12-19T12:00:00.000Z" }]);
    const r = await auditRun(exported, [saved(run)]);
    expect(r.code, r.log).toBe(0);
    expect(r.report()).toMatchObject({ passed: true, records: 8, calls: 4, engine: "MS SQL Server", deploymentUrl: DEPLOYMENT });
    expect(r.files().sort()).toEqual(["2026-12-19T13-00-00Z-audit-mssql.json", "2026-12-19T13-00-00Z-audit-mssql.md"]);

    // Windows PowerShell saves redirected output as UTF-16, and some tools begin a file with a byte order mark.
    const utf16 = Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(exported, "utf16le")]);
    for (const bytes of [utf16, Buffer.from(`\ufeff${exported}`)]) expect((await auditRun(bytes, [saved(run)])).code).toBe(0);
  });

  it("audit_check_reads_workers_logs_events", async () => {
    const run = await aRun({ engine: "PostgreSQL" });
    const records = recordsOf(run);
    const reply = JSON.parse(workersLogs([...records, { type: "op", event: "server_fault", ts: "2026-12-19T12:00:00.000Z" }]));
    // Cloudflare's own event for each request is no line of the Server's.
    reply.result.events.events.push({ $metadata: { type: "cf-worker-event" }, $workers: {}, source: { message: "POST https://sql-mcp.example.com/mcp" }, timestamp: NOW });
    const whole = await auditRun(JSON.stringify(reply), [saved(run)]);
    expect(whole.code, whole.log).toBe(0);
    expect(whole.report()).toMatchObject({ passed: true, records: 8, engine: "PostgreSQL" });
    // Workers Logs leaves out an empty field, so a missing one is read as empty.
    expect(reply.result.events.events.filter((e: AnyRecord) => e.source.type === "audit" && !("conversation_objs" in e.source))).toHaveLength(8);
    // The events alone, and a whole record kept as one line of text, which Workers Logs did not split, read the same.
    const events = reply.result.events.events as AnyRecord[];
    events[0]!.source = JSON.stringify(records[0]);
    expect((await auditRun(JSON.stringify(events), [saved(run)])).code).toBe(0);

    for (const other of ["not JSON", "{}", '[{"message":"hello"}]']) {
      const r = await auditRun(other, [saved(run)]);
      expect(r.code, other).toBe(1);
      expect(r.log, other).toContain("could not run: the records file");
    }
  });

  it("audit_check_fails_split_or_cut_records", async () => {
    const run = await aRun();
    const rows = JSON.parse(logAnalytics(recordsOf(run))) as { Log_s: string }[];
    // A long record that the platform split in two, and one it cut short.
    const long = rows[0]!.Log_s;
    const split = [{ ...rows[0]!, Log_s: long.slice(0, 200) }, { ...rows[0]!, Log_s: long.slice(200) }, ...rows.slice(1)];
    const cut = [{ ...rows[0]!, Log_s: long.slice(0, 200) }, ...rows.slice(1)];
    for (const [what, exported, broken] of [["split", split, 2], ["cut", cut, 1]] as const) {
      const r = await auditRun(JSON.stringify(exported), [saved(run)]);
      expect(r.code, what).toBe(1);
      expect(r.report().checks[0], what).toMatchObject({ name: "Every line is a whole Audit record", passed: false });
      expect(r.report().checks[0]!.failures, what).toHaveLength(broken);
    }

    // A field Workers Logs drops when it is empty is still lost when it is missing anywhere else: from a Log Analytics
    // row, or from a record Workers Logs kept as one line of text, which it did not split.
    for (const field of ["request_text", "inputs", "conversation_objs", "statements"]) {
      const records = recordsOf(run);
      const lostOne = { ...records[1]! };
      delete lostOne[field];
      const rows = JSON.parse(logAnalytics(records)) as { Log_s: string }[];
      rows[1]!.Log_s = JSON.stringify(lostOne);
      const events = JSON.parse(workersLogs(records));
      events.result.events.events[1].source = JSON.stringify(lostOne);
      for (const [host, exported] of [["Log Analytics", rows], ["Workers Logs as text", events]] as const) {
        const r = await auditRun(JSON.stringify(exported), [saved(run)]);
        expect(r.report().checks[0]!.failures, `${field}, ${host}`).toEqual([expect.stringMatching(new RegExp(`missing or malformed .*${field}`))]);
      }
    }

    // Workers Logs: one the Host says it cut, one that lost a field, and one with a field of the wrong kind.
    for (const change of [
      (e: AnyRecord) => (e.$workers.truncated = true),
      (e: AnyRecord) => delete e.source.tool,
      (e: AnyRecord) => (e.source.shortened = "false"),
    ]) {
      const reply = JSON.parse(workersLogs(recordsOf(run)));
      change(reply.result.events.events[1]);
      const r = await auditRun(JSON.stringify(reply), [saved(run)]);
      expect(r.code).toBe(1);
      expect(r.report().checks[0]!.failures).toHaveLength(1);
    }

    // A field lost from within another, whichever Host lost it.
    const refused = { kind: "refusal", reason_class: "query_check", reason: "The query was not accepted" };
    const lost: [string, (r: AnyRecord) => unknown][] = [
      ["outcome.kind", (r) => delete r.outcome.kind],
      ["outcome.row_count", (r) => delete r.outcome.row_count],
      ["outcome.cut_short", (r) => (r.outcome.cut_short = null)],
      ["outcome.reason", (r) => (r.outcome = { ...refused, reason: "" })],
      ["outcome.reason_class", (r) => (r.outcome = { kind: "database_error", reason: "The database could not complete this." })],
      ["statements.sql", (r) => delete r.statements[0].sql],
      ["statements.rows", (r) => delete r.statements[0].rows],
      ["statements.ms", (r) => delete r.statements[0].ms],
      ["statements", (r) => (r.statements = [])],
      // A refused query keeps its SQL as it was submitted.
      ["statements or submitted_sql", (r) => Object.assign(r, { statements: [], outcome: refused })],
    ];
    for (const [field, lose] of lost) {
      for (const exported of [logAnalytics, workersLogs]) {
        const records = recordsOf(run);
        lose(queried(records));
        const r = await auditRun(exported(records), [saved(run)]);
        expect(r.code, field).toBe(1);
        expect(r.report().checks[0]!.failures, field).toEqual([expect.stringMatching(new RegExp(`missing or malformed ${field}$`))]);
      }
    }
    // A query sent without any SQL is refused, and its record has none to keep.
    const none = record({ tool: "query", request_text: `Which tables? ${run.aiTools[0]!.code}`, outcome: { kind: "refusal", reason_class: "invalid_input", reason: "The request was not accepted" } });
    const r = await auditRun(logAnalytics([...recordsOf(run), none]), [saved(run)]);
    expect(r.code, r.log).toBe(0);
  });
});

describe("S-009 the audit check finds each way a record can be wrong", () => {
  it("audit_check_needs_one_record_per_run_call", async () => {
    const check = "Every call is recorded once";
    await fails(check, (records) => records.filter((r) => r !== queried(records)));
    await fails(check, (records) => [...records, { ...queried(records), id: "a-second-record" }]);
    // The call with no request_text is matched by its tool, inputs and time, and no other record stands in for it.
    const uncoded = (r: AnyRecord) => r.request_text === null && r.inputs.schema === undefined;
    await fails(check, (records) => records.filter((r) => !uncoded(r)));
    const run = await aRun();
    const late = recordsOf(run).map((r) => (uncoded(r) ? { ...r, ts: "2026-12-19T12:30:00.000Z" } : r));
    expect(failed(await auditRun(logAnalytics(late), [saved(run)]))).toContain(check);

    // Nor does a record stand for a call with a code when it lost an input that the call sent.
    const asked = await aRun();
    asked.calls.find((c) => c.code && c.tool === "list_tables" && c.recorded === "one")!.input.schema = "sqlmcp_test";
    const whole = recordsOf(asked);
    expect((await auditRun(logAnalytics(whole), [saved(asked)])).code).toBe(0);
    const lost = whole.map((r) => (r.request_text?.startsWith("Which tables can I query? [") ? { ...r, inputs: {} } : r));
    expect(failed(await auditRun(logAnalytics(lost), [saved(asked)]))).toEqual([check]);

    const missing = await auditRun(logAnalytics(recordsOf(run).slice(1)), [saved(run)]);
    expect(missing.text(".md")).toContain("export again");

    // Sent again after no answer, a call with no code leaves one record, which is the answered one's.
    const retried = await aRun();
    const answered = retried.calls.findIndex((c) => c.code === null);
    retried.calls.splice(answered, 0, { ...retried.calls[answered]!, recorded: "maybe" });
    const once = await auditRun(logAnalytics(recordsOf(retried)), [saved(retried)]);
    expect(once.code, once.log).toBe(0);

    // A call that got no answer may never have reached the Server, so it may have a record or none.
    run.calls.find((c) => c.code && c.tool === "query" && c.recorded === "one")!.recorded = "maybe";
    expect((await auditRun(logAnalytics(recordsOf(run)), [saved(run)])).code).toBe(0);
  });

  it("audit_check_accepts_several_records_per_ai_tool_code", async () => {
    const run = await aRun();
    const r = await auditRun(logAnalytics(recordsOf(run)), [saved(run)]);
    expect(r.code).toBe(0);
    expect(r.report().aiTools).toEqual([{ name: "Claude", records: 2 }, { name: "ChatGPT", records: 2 }]);
    for (const name of ["Claude", "ChatGPT"]) {
      await fails("Each AI tool is recorded", (records, made) => {
        const { code } = made.aiTools.find((t) => t.name === name)!;
        return records.filter((x) => !String(x.request_text).toUpperCase().includes(code));
      });
    }
  });

  it("audit_check_fails_unexplained_records_unless_claimed", async () => {
    const stranger = record({ id: "a-stranger", request_text: "How many orders are late?" });
    const run = await aRun();
    const exported = logAnalytics([...recordsOf(run), stranger]);
    const about = (answer: string) => (q: string) => (q.includes("a-stranger") ? answer : "yes");
    const claimed = await auditRun(exported, [saved(run)], about("yes"));
    expect(claimed.code, claimed.log).toBe(0);
    expect(claimed.report().unexplained).toEqual({ ids: ["a-stranger"], someoneElses: true });
    expect(claimed.text(".md")).toContain("Records that match nothing: a-stranger");
    // The person is shown its id and time.
    expect(claimed.asked[0]).toContain("record a-stranger at 2026-12-19T12:00:01.000Z");
    for (const answer of ["no", "don't know", ""]) {
      const r = await auditRun(exported, [saved(run)], about(answer));
      expect(r.code, answer).toBe(1);
      expect(failed(r), answer).toEqual(["Nothing is unexplained"]);
      expect(r.report().unexplained.someoneElses, answer).toBe(answer === "no" ? false : null);
    }
  });

  it("audit_check_fails_unknown_numbers_under_a_run_code", async () => {
    // The person is never asked to claim it.
    for (const said of ["[CODE-999]", "CODE-999", "(CODE-12)", "[CODE-0011]"]) {
      await fails("Nothing is unexplained", (records, run) => [...records, record({ request_text: `Who buys? ${said.replace("CODE", run.code)}` })]);
    }
  });

  it("audit_check_needs_a_named_staff_member", async () => {
    const check = "Each record names a Staff member";
    for (const field of ["sub", "name", "iss"]) {
      await fails(check, (records) => void delete queried(records).staff[field]);
      await fails(check, (records) => void (queried(records).staff[field] = ""));
    }
    await fails(check, (records) => void (queried(records).staff.iss = "https://login.example.com/another/v2.0"));
    // Another Deployment's record is not this one's, whoever it names.
    await fails("Each record is of this Deployment", (records) => void (queried(records).deployment = "https://other.example.com"));
    // The person says whether the one Identity provider the records name is the Deployment's.
    await fails(check, () => {}, (q) => (q.includes("IDP_ISSUER") ? "no" : "yes"));
  });

  it("audit_check_fails_recorded_blocked_calls", async () => {
    await fails("Blocked calls are not recorded", (records, run) => {
      const blocked = run.calls.find((c) => c.recorded === "none")!;
      return [...records, record({ request_text: blocked.input.request_text })];
    });
  });

  it("audit_check_fails_unknown_fields", async () => {
    const check = "No result row is recorded";
    for (const change of [
      (r: AnyRecord) => (r.rows = [[1]]),
      (r: AnyRecord) => (r.staff.email = "ada"),
      (r: AnyRecord) => (r.statements[0].params = []),
      (r: AnyRecord) => (r.outcome.first_row = [1]),
      (r: AnyRecord) => (r.inputs.sql = "SELECT 1"),
      // A row inside a field every record has.
      (r: AnyRecord) => (r.statements[0].rows = [["Oslo"]]),
      (r: AnyRecord) => (r.statements[0].sql = { text: "SELECT 1", first: "Oslo" }),
      (r: AnyRecord) => (r.statements[0].ms = "Oslo"),
      (r: AnyRecord) => (r.outcome.row_count = [["Oslo"]]),
      (r: AnyRecord) => (r.outcome.cut_short = "Oslo"),
      (r: AnyRecord) => (r.outcome.reason = ["Oslo"]),
      (r: AnyRecord) => (r.outcome.reason_class = { first: "Oslo" }),
      (r: AnyRecord) => (r.outcome.kind = "Oslo"),
      (r: AnyRecord) => (r.conversation_objs = [["Oslo"]]),
      (r: AnyRecord) => (r.inputs.schema = ["Oslo"]),
      (r: AnyRecord) => (r.submitted_sql = ["Oslo"]),
    ]) {
      await fails(check, (records) => void change(queried(records)));
    }
  });

  it("audit_check_fails_received_values", async () => {
    const check = "No result row is recorded";
    await fails(check, (records) => void (queried(records).outcome.reason = "The first is Acacia Traders"));
    await fails(check, (records) => void (queried(records).statements[0].sql = "SELECT 'retail'"));
    // One the run sent itself says nothing about a row, and a short one turns up by chance.
    const run = await aRun();
    run.calls.find((c) => c.tool === "query" && c.recorded === "one")!.input.sql = "SELECT c.id FROM customers AS c WHERE c.segment = 'retail'";
    const records = recordsOf(run);
    queried(records).statements[0].sql = "SELECT c.id FROM customers AS c WHERE c.segment = 'retail' AND c.id = 7";
    expect((await auditRun(logAnalytics(records), [saved(run)])).code).toBe(0);
  });

  it("audit_check_fails_marked_literals", async () => {
    const check = "Redaction holds";
    for (const i of [0, 1]) {
      await fails(check, (records, run) => void (queried(records).statements[0].sql = `SELECT c.id FROM customers AS c WHERE c.name = '${run.literals[i]}'`));
      await fails(check, (records, run) => void (queried(records).submitted_sql = `SELECT ${run.literals[i]}`));
      await fails(check, (records, run) => void (queried(records).inputs.schema = run.literals[i]));
    }
  });

  it("audit_check_fails_credentials", async () => {
    await fails("No credential is recorded", (records) => void (queried(records).outcome.reason = `refused Bearer ${TOKEN}`));
  });

  it("audit_check_fails_a_file_with_no_record", async () => {
    for (const [host, exported] of HOSTS) {
      const run = await aRun();
      const path = saved(run);
      const r = await auditRun(exported([]), [path]);
      expect(r.code, host).toBe(1);
      expect(r.report().checks[0], host).toMatchObject({ passed: false, failures: ["the file holds no Audit record"] });
      expect(existsSync(path), host).toBe(true);
      // Nor does a run that sent nothing make an empty file whole: it is still failed for holding no record.
      const idle = await aRun({ run: "visibility", calls: [], aiTools: [] });
      const empty = await auditRun(exported([]), [saved(idle)]);
      expect(empty.code, host).toBe(1);
      expect(empty.report().checks[0], host).toMatchObject({ passed: false, failures: ["the file holds no Audit record"] });
    }
  });

  it("audit_check_needs_a_run_of_each_kind", async () => {
    const signIn = await aRun();
    const visibility = await aRun({ run: "visibility", aiTools: [] });
    // One kind of run alone shows nothing of the other, so the check fails and names the kind not given.
    for (const [given, missing] of [[signIn, "visibility"], [visibility, "sign-in"]] as const) {
      const path = saved(given);
      const alone = await auditRun(logAnalytics(recordsOf(given)), [path], undefined, { exactly: true });
      expect(alone.code, missing).toBe(1);
      expect(alone.report().checks.filter((c) => !c.passed), missing).toEqual([{ name: "Each kind of run passed", passed: false, failures: [`no ${missing} run is given`] }]);
      expect(alone.text(".md").split("\n")[0], missing).toContain("FAILED");
      expect(existsSync(path), missing).toBe(true);
      // The file is still needed beside the missing run's, so the person is told to keep it. The new export goes
      // where this one is, so they are not told to delete that.
      expect(alone.log, missing).toContain(`Keep the run files, which are still needed: make a ${missing} run that passes.`);
      expect(alone.log, missing).toContain("the new export replaces it");
      expect(alone.log, missing).not.toContain("delete");
    }
    // A kind given only by a run that failed is missing too, and the file of the one that passed is still needed.
    const failedVisibility = await aRun({ run: "visibility", aiTools: [], outcome: "failed" });
    const kept = [saved(signIn), saved(failedVisibility)];
    const unpassed = await auditRun(logAnalytics([...recordsOf(signIn), ...recordsOf(failedVisibility)]), kept, undefined, { exactly: true });
    expect(unpassed.code).toBe(1);
    expect(unpassed.log).toContain("Keep the run files, which are still needed: make a visibility run that passes.");
    expect(unpassed.log).not.toContain("delete");
    expect(kept.every((p) => existsSync(p))).toBe(true);
    const both = await auditRun(logAnalytics([...recordsOf(signIn), ...recordsOf(visibility)]), [saved(signIn), saved(visibility)], undefined, { exactly: true });
    expect(both.code, both.log).toBe(0);
    // A sign-in run that names no AI tool shows none signed in, so it cannot stand for one.
    const noTools = await aRun({ aiTools: [] });
    const silent = await auditRun(logAnalytics([...recordsOf(noTools), ...recordsOf(visibility)]), [saved(noTools), saved(visibility)], undefined, { exactly: true });
    expect(silent.report().checks.filter((c) => !c.passed)).toEqual([{ name: "Each AI tool is recorded", passed: false, failures: [`the sign-in run of ${noTools.startedAt} names no AI tool`] }]);
  });

  it("audit_check_takes_several_run_files", async () => {
    const first = await aRun();
    const second = await aRun({ run: "visibility", aiTools: [] });
    const records = [...recordsOf(first), ...recordsOf(second)];
    const paths = [saved(first), saved(second)];
    const r = await auditRun(logAnalytics(records), paths);
    expect(r.code, r.log).toBe(0);
    expect(r.report()).toMatchObject({ calls: 8, records: 12, server: { name: "sql-mcp-server", version: "0.3.1" }, imageTag: TAG });
    // It names the release, and each run by its code and its own report.
    expect(r.report().runs).toMatchObject([first, second].map(({ run, code, report }) => ({ run, code, report, outcome: "passed" })));
    for (const said of ["0.3.1", TAG, first.code, second.code, first.report]) expect(r.text(".md"), said!).toContain(said);
    expect(paths.map((p) => existsSync(p))).toEqual([false, false]);

    // One of the runs alone leaves the other's records unexplained, and the calls of both must be there.
    expect(failed(await auditRun(logAnalytics(records), [saved(first)], (q) => (q.includes("match no call") ? "no" : "yes")))).toEqual(["Nothing is unexplained"]);
    expect(failed(await auditRun(logAnalytics(recordsOf(first)), [saved(first), saved(second)]))).toEqual(["Every call is recorded once"]);
    // The file of a run that stopped explains the records it left, once a run of its kind has passed.
    const stopped = await aRun({ outcome: "stopped", report: null });
    const withStopped = [...records, ...recordsOf(stopped)];
    const again = [saved(first), saved(stopped), saved(second)];
    const explained = await auditRun(logAnalytics(withStopped), again, (q) => (q.includes("match no call") ? "no" : "yes"));
    expect(explained.code, explained.log).toBe(0);
    expect(explained.report().runs.map((x) => x.outcome)).toEqual(["passed", "stopped", "passed"]);
    expect(explained.text(".md")).toContain("stopped early");
    expect(again.map((p) => existsSync(p))).toEqual([false, false, false]);
    // So does the file of one that failed, as when an AI tool did not answer and so left no record of its code.
    const didNot = await aRun({ outcome: "failed" });
    const silent = didNot.aiTools[1]!.code;
    const left = recordsOf(didNot).filter((x) => !String(x.request_text).toUpperCase().includes(silent));
    const beside = await auditRun(logAnalytics([...records, ...left]), [first, didNot, second].map(saved), (q) => (q.includes("match no call") ? "no" : "yes"));
    expect(beside.code, beside.log).toBe(0);
    expect(beside.text(".md")).toMatch(new RegExp(`Also given, to explain its records: .*${didNot.code}.* It failed, so it is evidence of nothing`));
    expect(failed(await auditRun(logAnalytics(recordsOf(didNot)), [saved(didNot)]))).toEqual(["Each kind of run passed"]);
    // It shows nothing by itself: not its run, and not that an AI tool was recorded.
    for (const others of [[], [second]]) {
      const kept = [stopped, ...others].map(saved);
      expect(failed(await auditRun(logAnalytics([stopped, ...others].flatMap(recordsOf)), kept))).toEqual(["Each kind of run passed"]);
      expect(kept.every((p) => existsSync(p))).toBe(true);
    }
    const ofCode = (code: string) => (x: AnyRecord) => String(x.request_text).toUpperCase().includes(code);
    const untried = withStopped.filter((x) => !stopped.aiTools.some((t) => ofCode(t.code)(x)));
    expect((await auditRun(logAnalytics(untried), [first, stopped, second].map(saved))).code).toBe(0);
    const onlyStopped = withStopped.filter((x) => !ofCode(first.aiTools[0]!.code)(x));
    expect(failed(await auditRun(logAnalytics(onlyStopped), [first, stopped, second].map(saved)))).toEqual(["Each AI tool is recorded"]);
    // Each call of its that was answered must still have left a record.
    const lacking = withStopped.filter((x) => !String(x.request_text).includes(`${stopped.code}-003`));
    expect(failed(await auditRun(logAnalytics(lacking), [first, stopped, second].map(saved)))).toEqual(["Every call is recorded once"]);

    const { outcome: _outcome, ...unsaid } = stopped;
    expect((await auditRun(logAnalytics(records), [saved(unsaid as RunFile)])).log).toContain("is not a run file");
    // Runs of two Deployments, or of two releases, are never checked as one.
    for (const other of [{ deploymentUrl: "https://other.example.com" }, { server: { name: "sql-mcp-server", version: "0.3.0" } }, { imageTag: TAG.replace("c", "d") }]) {
      expect((await auditRun(logAnalytics(records), [saved(first), saved(await aRun(other))])).code, JSON.stringify(other)).toBe(2);
    }
    // A Worker deployed again has the same release number, so the two are named.
    const workers = [];
    for (const id of ["4dc70716", "9ab31c22"]) workers.push(await aRun({ server: { name: "sql-mcp-server", version: `0.3.1+${id}` } }));
    expect((await auditRun(logAnalytics(records), workers.map(saved))).log).toMatch(/0\.3\.1\+4dc70716.* and 0\.3\.1\+9ab31c22/);
    expect((await auditRun(logAnalytics(records), [])).code).toBe(2);
  });

  it("audit_report_holds_no_name_token_or_value", async () => {
    const run = await aRun();
    const clean = recordsOf(run);
    // Every check failing at once, each with something the report must not repeat.
    const dirty = structuredClone(clean).slice(1);
    const q = queried(dirty);
    Object.assign(q.outcome, { reason: `Acacia Traders ${TOKEN}`, extra: "retail", "Acacia Traders": 1 });
    q.retail = 1;
    q.statements[0].sql = `SELECT '${run.literals[0]}'`;
    dirty.push(record({ request_text: "Where is Ada Analyst?", staff: { ...STAFF, iss: "" } }));
    for (const [records, say] of [[clean, "yes"], [dirty, "no"]] as const) {
      const r = await auditRun(logAnalytics([...records]), [saved(run)], () => say);
      const written = [r.text(".json"), r.text(".md"), r.log].join("\n");
      for (const secret of [STAFF.name, STAFF.sub, STAFF.iss, TOKEN, "Acacia Traders", "retail", ...run.literals]) expect(written).not.toContain(secret);
    }
  });
});
