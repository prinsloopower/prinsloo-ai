import { describe, expect, it } from "vitest";
import { createApp, type Deps } from "../../src/app.js";
import type { QueryEngine } from "../../src/engine/database.js";
import { MSSQL_VALUE_LIMITS } from "../../src/engine/mssql.js";
import { mssqlQueryEngine } from "../../src/engine/mssql-query-engine.js";
import { redactTsql } from "../../src/engine/tsql-redact.js";
import { nodeDeps } from "../../src/node-deps.js";
import { queryDescription } from "../../src/tools/query.js";
import type { FakeDatabase } from "../listing/fake-database.js";
import { ASK, auditLines, callQuery, opLinesOf, resultOf } from "../query/mcp-helpers.js";
import { baseEnv, callMcp, captureConsole, Clock, FakeIdentityProvider, ORIGIN, signIn, type Env, type Harness } from "../signin/helpers.js";
import { tsqlDatabase } from "../tsql/catalog.js";

const DATABASE_URL = "Server=tcp:sales.database.windows.net,1433;Database=sales;User Id=sqlmcp_reader;Password=p@ss;w0rd";
const SQL = "SELECT o.id FROM sqlmcp_test.orders AS o WHERE o.id = 42 AND o.notes = N'x'";
const REDACTED = "SELECT o.id FROM sqlmcp_test.orders AS o WHERE o.id = ? AND o.notes = ?";
// "staff" is left out: every description says "Staff member".
const OBJECT_NAMES = ["sqlmcp_test", "orders", "customers", "shapes", "salary", "email", "region"];

/** The shared app as the Node adapter builds it, over a fake Identity provider and the fake T-SQL catalog. */
async function nodeHarness(over: Env = {}, database: FakeDatabase = tsqlDatabase(), extra: Partial<Deps> = {}): Promise<Harness> {
  const clock = new Clock();
  const env = baseEnv({ ENGINE: "mssql", DATABASE_URL, PUBLIC_URL: ORIGIN, ...over });
  const idp = await FakeIdentityProvider.create(clock, env.IDP_ISSUER);
  const hono = createApp({ ...nodeDeps(env, () => database), fetch: idp.fetch, now: clock.now, ...extra });
  return { app: { request: (input, init) => hono.request(input ?? "", init) }, idp, clock, staffSeen: [] };
}

async function signedIn(over: Env = {}, database: FakeDatabase = tsqlDatabase(), extra: Partial<Deps> = {}) {
  const h = await nodeHarness(over, database, extra);
  return { h, token: (await signIn(h)).access_token };
}

async function toolsOf(over: Env = {}, database: FakeDatabase = tsqlDatabase()) {
  const { h, token } = await signedIn(over, database);
  return ((await (await callMcp(h, token)).json()) as { result: { tools: { name: string; description: string }[] } }).result.tools;
}

async function auditOf(over: Env, args: Record<string, unknown>, database: FakeDatabase = tsqlDatabase()) {
  const { h, token } = await signedIn(over, database);
  const lines = await captureConsole(async () => {
    await resultOf(await callQuery(h, token, args));
  });
  return { audit: auditLines(lines), raw: lines.filter((l) => l.includes('"type":"audit"')) };
}

describe("the query tool on MS SQL Server", () => {
  it("mssql_tools_list_has_query_and_list_tables", async () => {
    const tools = await toolsOf();
    expect(tools.map((t) => t.name)).toEqual(["list_tables", "query"]);
    const query = tools.find((t) => t.name === "query")!;
    expect(query.description).toBe(queryDescription(500, MSSQL_VALUE_LIMITS));
    expect(query.description).toContain("at most 500 rows");
    for (const t of tools) for (const name of OBJECT_NAMES) expect(t.description.toLowerCase(), `${t.name}: ${name}`).not.toContain(name);
    // The same text whatever the Database holds.
    expect((await toolsOf({}, tsqlDatabase({ email: false }))).find((t) => t.name === "query")!.description).toBe(query.description);
  });

  it("query_description_appends_engine_value_limits", () => {
    expect(MSSQL_VALUE_LIMITS).toBe("Decimal values past 15 significant digits are approximate, times are given to the millisecond, and datetimeoffset values are given in UTC.");
    expect(queryDescription(37, MSSQL_VALUE_LIMITS)).toBe(`${queryDescription(37)} ${MSSQL_VALUE_LIMITS}`);
    // Without an Engine sentence, PostgreSQL's description is unchanged.
    expect(queryDescription(37)).toMatch(/^Runs one read-only SELECT .* at most 37 rows\. .*own words\.$/);
  });

  it("mssql_query_requires_request_text_and_sql", async () => {
    const db = tsqlDatabase();
    const { h, token } = await signedIn({}, db);
    const sql = "SELECT o.id FROM sqlmcp_test.orders AS o";
    const bad: Record<string, unknown>[] = [
      { sql },
      { request_text: "", sql },
      { request_text: "x".repeat(4001), sql },
      { request_text: ASK },
      { request_text: ASK, sql: "" },
      { request_text: ASK, sql: 42 },
    ];
    for (const args of bad) {
      const lines = await captureConsole(async () => {
        const r = await resultOf(await callQuery(h, token, args));
        expect(r.isError).toBe(true);
        expect(r.content[0]!.text).toMatch(/^The request was not accepted: (request_text must be 1–4,000 characters|sql must be a non-empty string)\. \(reference [0-9a-f-]{36}\)$/);
      });
      const audit = auditLines(lines);
      expect(audit, JSON.stringify(args).slice(0, 60)).toHaveLength(1);
      expect(audit[0]).toMatchObject({ tool: "query", outcome: { kind: "refusal", reason_class: "invalid_input" } });
    }
    expect(db.queries).toHaveLength(0);
    const ok = await resultOf(await callQuery(h, token, { request_text: "x".repeat(4000), sql }));
    expect(ok.isError).toBeFalsy();
    expect(db.queries).toHaveLength(1);
  });

  it("mssql_query_unsafe_account_answers_503_with_audit", async () => {
    const db = tsqlDatabase();
    const { h, token } = await signedIn({}, db);
    db.flags.unlisted = true;
    const lines = await captureConsole(async () => {
      const res = await callQuery(h, token, { request_text: ASK, sql: "SELECT o.id FROM sqlmcp_test.orders AS o" });
      expect(res.status).toBe(503);
      expect(await res.text()).toMatch(/^Deployment misconfigured: Database account bypasses grants \(reference [0-9a-f-]{36}\)$/);
    });
    expect(opLinesOf(lines).filter((l) => l.event === "config_invalid")).toEqual([expect.objectContaining({ variable: "DATABASE_URL" })]);
    const audit = auditLines(lines);
    expect(audit).toHaveLength(1);
    expect(audit[0]).toMatchObject({ tool: "query", outcome: { kind: "refusal", reason_class: "unsafe_account" } });
    expect(db.queries).toHaveLength(0);
  });

  it("node_adapter_validates_row_limit_and_redaction", async () => {
    for (const [variable, text] of [["ROW_LIMIT", "0"], ["ROW_LIMIT", "10001"], ["ROW_LIMIT", "abc"], ["REDACTION", "maybe"]] as const) {
      const h = await nodeHarness({ [variable]: text });
      const lines = await captureConsole(async () => {
        const res = await callMcp(h, null);
        expect(res.status, `${variable}=${text}`).toBe(503);
        expect(await res.text()).toBe(`Deployment misconfigured: ${variable}`);
      });
      expect(auditLines(lines)).toHaveLength(0);
    }
    // A valid Row limit reaches the query tool, and its runs.
    const tools = await toolsOf({ ROW_LIMIT: "37" });
    expect(tools.find((t) => t.name === "query")?.description).toBe(queryDescription(37, MSSQL_VALUE_LIMITS));
    const db = tsqlDatabase();
    const { h, token } = await signedIn({ ROW_LIMIT: "37", REDACTION: "off" }, db);
    const lines = await captureConsole(async () => {
      await resultOf(await callQuery(h, token, { request_text: ASK, sql: SQL }));
    });
    expect(db.queries.map((q) => q.rowLimit)).toEqual([37]);
    expect(auditLines(lines)[0]!.statements).toEqual([{ sql: SQL, rows: 0, ms: 0 }]);
  });
});

describe("Audit records for T-SQL queries", () => {
  it("mssql_query_audit_records_statement_and_submitted_sql", async () => {
    const db = tsqlDatabase();
    db.queryOutcome = { kind: "ok", run: { columns: [{ name: "id", type: "int" }], rows: [[1], [2]], cutShort: false, ms: 7 } };
    const { audit } = await auditOf({}, { request_text: ASK, sql: SQL }, db);
    expect(audit).toHaveLength(1);
    expect(audit[0]).toMatchObject({
      tool: "query",
      request_text: ASK,
      inputs: {},
      staff: { sub: expect.any(String), iss: expect.any(String) },
      statements: [{ sql: REDACTED, rows: 2, ms: 7 }],
      outcome: { kind: "ok", row_count: 2, cut_short: false },
    });
    expect(audit[0]).not.toHaveProperty("submitted_sql");

    const refused = await auditOf({}, { request_text: ASK, sql: "SELECT s.salary FROM sqlmcp_test.staff AS s WHERE s.id = 7" });
    expect(refused.audit[0]).toMatchObject({
      statements: [],
      submitted_sql: "SELECT s.salary FROM sqlmcp_test.staff AS s WHERE s.id = ?",
      outcome: { kind: "refusal", reason_class: "hidden_object" },
    });

    const planned = tsqlDatabase();
    planned.queryOutcome = { kind: "plan_refused", unaccounted: false };
    const plan = await auditOf({}, { request_text: ASK, sql: SQL }, planned);
    expect(plan.audit[0]).toMatchObject({ statements: [], submitted_sql: REDACTED, outcome: { kind: "refusal", reason_class: "query_check" } });

    const failing = tsqlDatabase();
    failing.queryOutcome = { kind: "error", error: Object.assign(new Error("Divide by zero error encountered."), { number: 8134 }), sent: true, ms: 3 };
    const failed = await auditOf({}, { request_text: ASK, sql: SQL }, failing);
    expect(failed.audit[0]).toMatchObject({ statements: [{ sql: REDACTED, rows: 0, ms: 3 }], outcome: { kind: "database_error", reason_class: "other" } });
    expect(failed.raw.join("\n")).not.toMatch(/divide/i);
  });

  it("mssql_query_audit_never_holds_result_values", async () => {
    const db = tsqlDatabase();
    db.queryOutcome = { kind: "ok", run: { columns: [{ name: "colname_zz9", type: "nvarchar(10)" }], rows: [["value_zz7"], ["value_zz8"]], cutShort: false, ms: 1 } };
    const { raw } = await auditOf({}, { request_text: ASK, sql: "SELECT o.id AS r FROM sqlmcp_test.orders AS o" }, db);
    expect(raw).toHaveLength(1);
    expect(raw[0]).not.toMatch(/zz7|zz8|zz9/);
  });

  it("tsql_redaction_off_keeps_sql_as_submitted", async () => {
    expect(redactTsql(SQL, false)).toBe(SQL);
    expect(redactTsql("SELECT 1 -- note", false)).toBe("SELECT 1 -- note");
    const { audit } = await auditOf({ REDACTION: "off" }, { request_text: ASK, sql: SQL });
    expect(audit[0]!.statements).toEqual([{ sql: SQL, rows: 0, ms: 0 }]);
    const refused = await auditOf({ REDACTION: "off" }, { request_text: ASK, sql: "SELEC 'kept'" });
    expect(refused.audit[0]!.submitted_sql).toBe("SELEC 'kept'");
  });

  it("tsql_unparsed_sql_logged_by_length", async () => {
    expect(redactTsql("SELEC 1", true)).toBe("<unparsed: 7 chars>");
    expect(redactTsql("SELEC N'é\u{1F600}'", true)).toBe("<unparsed: 12 chars>");
    const long = "SELECT o.id FROM sqlmcp_test.orders AS o WHERE o.notes = N'" + "x".repeat(70_000) + "'";
    expect(redactTsql(long, true)).toBe(`<unparsed: ${long.length} chars>`);
    // SQL that is not one supported SELECT is kept by its length too.
    for (const sql of ["DELETE FROM sqlmcp_test.orders WHERE id = 5551234", "SELECT 1; SELECT 'second-secret'", "SELECT @secret_var", "SELECT o.id FROM sqlmcp_test.orders AS o WITH (NOLOCK) WHERE o.id = 5551234"]) {
      expect(redactTsql(sql, true), sql).toBe(`<unparsed: ${sql.length} chars>`);
    }
    // SQL the lexer cannot finish is unparsed, and its Tool call still leaves one Audit record.
    for (const sql of ["SELECT o.id FROM sqlmcp_test.orders AS o WHERE o.notes = N'secret-unterminated", "SELECT 1 /* unterminated /* nested */"]) {
      expect(redactTsql(sql, true), sql).toBe(`<unparsed: ${sql.length} chars>`);
      const { h, token } = await signedIn();
      const lines = await captureConsole(async () => {
        const r = await resultOf(await callQuery(h, token, { request_text: ASK, sql }));
        expect(r.content[0]!.text).toMatch(/^The query was not accepted: it is not valid T-SQL\. \(reference [0-9a-f-]{36}\)$/);
      });
      expect(auditLines(lines).map((a) => a.submitted_sql)).toEqual([`<unparsed: ${sql.length} chars>`]);
    }
  });

  it("tsql_redaction_failure_writes_server_fault_line", async () => {
    const broken = async (): Promise<QueryEngine> => ({ ...mssqlQueryEngine, redact: () => { throw new Error("redaction bug at /internal/path"); } });
    const { h, token } = await signedIn({}, tsqlDatabase(), { queryEngine: broken });
    const lines = await captureConsole(async () => {
      await resultOf(await callQuery(h, token, { request_text: ASK, sql: SQL }));
    });
    const [record] = auditLines(lines);
    expect(record!.statements).toEqual([{ sql: `<unparsed: ${SQL.length} chars>`, rows: 0, ms: 0 }]);
    expect(opLinesOf(lines)).toContainEqual(expect.objectContaining({ event: "server_fault", tool: "query", id: record!.id }));
    expect(lines.join("\n")).not.toContain("/internal/path");
  });
});
