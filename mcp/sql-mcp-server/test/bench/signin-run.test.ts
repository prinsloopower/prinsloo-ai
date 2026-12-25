import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it, onTestFinished } from "vitest";
import type { Server } from "../../bench/src/harness.js";
import { RUNS_DIR, recordRun, runFileLeaver, workerName } from "../../bench/src/run-file.js";
import { alterToken, type Started, type StartUnconfigured } from "../../bench/src/signin-run.js";
import { Tokens } from "../../src/signin/tokens.js";
import { SECRET } from "../signin/helpers.js";
import { auditRun, logAnalytics, recordsOf, workersLogs } from "./fake-audit.js";
import { DEPLOYMENT, type Reply, TAG } from "./fake-deployment.js";
import { ACCESS_TOKEN, refusal, REFRESH_TOKEN, type Request, signInWorld, VALUES } from "./fake-signin.js";

const UNSIGNED = 12;

describe("S-009 the sign-in run", () => {
  it("signin_run_fails_any_answer_to_unsigned_calls", async () => {
    // A Server that refuses each as it should passes, so each failure below is the answer's.
    const clean = signInWorld();
    expect(await clean.run(DEPLOYMENT), clean.errors.join("\n")).toBe(0);
    expect(clean.report()).toMatchObject({ passed: true, incomplete: null, unsignedRequests: UNSIGNED });

    const said = { jsonrpc: "2.0", id: null, error: { code: -32001, message: "The MCP connection has not been authenticated. Sign in to use this server." } };
    const answers: [string, (tokenRefused: boolean) => Response][] = [
      ["a tool list", () => Response.json({ jsonrpc: "2.0", id: 1, result: { tools: [] } })],
      ["a 200 with the right words", (t) => refusal(DEPLOYMENT, t, { status: 200 })],
      ["a 401 with one more field", (t) => refusal(DEPLOYMENT, t, { body: { ...said, hint: "PostgreSQL" } })],
      ["a 401 saying why", (t) => refusal(DEPLOYMENT, t, { body: { ...said, error: { ...said.error, message: "The token expired." } } })],
      ["a 401 that answers the request", (t) => refusal(DEPLOYMENT, t, { body: { ...said, id: 1 } })],
      ["a 401 with no challenge", (t) => refusal(DEPLOYMENT, t, { challenge: null })],
      ["a 403", (t) => refusal(DEPLOYMENT, t, { status: 403 })],
      ["a server fault", () => new Response("Internal error", { status: 500 })],
    ];
    const calls: [string, (r: Request) => boolean][] = [
      ["initialize with no token", (r) => r.method === "initialize" && r.token === null],
      ["tools/list with a made-up token", (r) => r.method === "tools/list" && r.token !== null && r.token.length !== ACCESS_TOKEN.length],
      ["a query call with a real token altered by one character", (r) => r.tool === "query" && r.token?.length === ACCESS_TOKEN.length],
    ];
    for (const [what, answer] of answers) {
      for (const [call, when] of calls) {
        const w = signInWorld({ unsigned: (r) => (when(r) ? answer(r.token !== null) : undefined) });
        expect(await w.run(DEPLOYMENT), `${what} to ${call}`).toBe(1);
        const [check] = w.report().checks;
        expect(check!.passed, `${what} to ${call}`).toBe(false);
        expect(check!.failures.every((f) => f.startsWith(`${call}:`)) && check!.failures.length > 0, `${what} to ${call}: ${check!.failures.join("; ")}`).toBe(true);
      }
    }
  });

  it("signin_run_tries_made_up_and_altered_tokens", async () => {
    const w = signInWorld();
    await w.run(DEPLOYMENT);
    const unsigned = w.requests.filter((r) => r.token !== ACCESS_TOKEN);
    const sentWith = (token: string | null) => unsigned.filter((r) => r.token === token).map((r) => r.tool ?? r.method);
    const given = [...new Set(unsigned.map((r) => r.token))];
    expect(given).toHaveLength(3);
    for (const token of given) expect(sentWith(token)).toEqual(["initialize", "tools/list", "list_tables", "query"]);
    expect(given[0]).toBeNull();
    const differs = (token: string) => [...token].filter((c, i) => c !== ACCESS_TOKEN[i]).length;
    const altered = given.filter((t) => t !== null && t.length === ACCESS_TOKEN.length && differs(t) === 1);
    expect(altered).toHaveLength(1);

    // A Server that lets either one in fails, and the report says which.
    for (const [kind, isIt] of [
      ["a real token altered by one character", (t: string) => differs(t) === 1],
      ["a made-up token", (t: string) => differs(t) > 1],
    ] as const) {
      const fooled = signInWorld({ unsigned: (r) => (r.token && isIt(r.token) ? Response.json({ jsonrpc: "2.0", id: 1, result: {} }) : undefined) });
      expect(await fooled.run(DEPLOYMENT), kind).toBe(1);
      const { failures } = fooled.report().checks[0]!;
      expect(failures.filter((f) => f.includes("answered 200, not 401")), kind).toHaveLength(4);
      expect(failures.every((f) => f.includes(`with ${kind}:`)), kind).toBe(true);
    }
  });

  it("signin_altered_token_never_decrypts", async () => {
    const tokens = await Tokens.create(SECRET);
    // Names of every length, so the ciphertext ends with each count of spare bits.
    for (let n = 0; n < 60; n++) {
      const token = await tokens.issue("signin", { v: 1, sub: "staff-123", name: "x".repeat(n) });
      const altered = alterToken(token);
      expect(await tokens.open("signin", token), `length ${n}`).not.toBeNull();
      expect(altered).not.toBe(token);
      expect(await tokens.open("signin", altered), `length ${n}`).toBeNull();
      // The character changed is in the ciphertext, well short of its last one.
      const at = [...altered].findIndex((c, i) => c !== token[i]);
      const [header, , iv, ciphertext] = token.split(".") as [string, string, string, string];
      const start = header.length + iv.length + 3;
      expect(at - start, `length ${n}`).toBe(Math.floor(ciphertext.length / 2));
    }
  });

  it("signin_run_marks_every_call_with_its_code", async () => {
    const w = signInWorld();
    // A folder given relative to where the command runs, as the real one is: the paths it prints must still be whole.
    // It is under node_modules, which git ignores, rather than beside real run files.
    mkdirSync(join("node_modules", ".cache"), { recursive: true });
    w.runsDir = mkdtempSync(join("node_modules", ".cache", "signin-runs-"));
    onTestFinished(() => rmSync(w.runsDir, { recursive: true, force: true }));
    expect(await w.run(DEPLOYMENT)).toBe(0);
    const file = w.runFile();
    const calls = w.requests.filter((r) => r.tool);
    const codes = calls.map((r) => /\[([0-9a-f]{8}-\d{3})\]$/.exec(String(r.input!.request_text))?.[1]);
    expect(codes.every((c) => c?.startsWith(`${file.code}-`)), codes.join()).toBe(true);
    expect(new Set(codes).size).toBe(calls.length);

    // The run file lists every one as it was sent, and says which may have a record.
    expect(file.calls.map((c) => [c.tool, c.input, c.code]).sort()).toEqual(calls.map((r, i) => [r.tool, r.input, codes[i]]).sort());
    for (const r of calls) {
      const listed = file.calls.find((c) => c.input.request_text === r.input!.request_text)!;
      expect(listed.recorded, listed.code!).toBe(r.token === ACCESS_TOKEN ? "one" : "none");
    }
    // It names the release and the run's own report, which gives its code back.
    expect(file).toMatchObject({ server: w.report().server, report: w.reportName() });
    expect(w.report().runCode).toBe(file.code);
    expect(w.text(".md")).toContain(file.code);
    const tagged = signInWorld();
    await tagged.run(DEPLOYMENT, "--image-tag", TAG);
    expect(tagged.runFile().imageTag).toBe(TAG);
    // Two runs never share a code.
    const other = signInWorld();
    await other.run(DEPLOYMENT);
    expect(other.runFile().code).not.toBe(file.code);
    // The check needs a run of each kind. With no visibility run beside it, the run says to make one next, and gives
    // no export of its own span, which would leave out the other run's records.
    const said = w.log.join("\n");
    expect(said).toContain(`Run file: ${resolve(w.runPath())}. It holds tokens, so do not share it.`);
    expect(said).toContain("The audit check needs a sign-in run and a visibility run that passed, of this Deployment and release. Next, make a visibility run that passes");
    expect(said).not.toContain("npm run audit");
    expect(said).not.toContain("Invoke-WebRequest");
    // On workers.dev the address gives the Worker's name.
    expect(workerName("https://sql-mcp-server.example.workers.dev")).toBe("sql-mcp-server");
    for (const other of [DEPLOYMENT, "https://example.workers.dev", "https://a.b.example.workers.dev"]) expect(workerName(other), other).toBeUndefined();
  });

  it("run_steps_export_over_every_run_of_the_release", () => {
    // Under node_modules, which git ignores, and given relative, as the real folder is: the paths printed are whole.
    mkdirSync(join("node_modules", ".cache"), { recursive: true });
    const dir = mkdtempSync(join("node_modules", ".cache", "run-steps-"));
    onTestFinished(() => rmSync(dir, { recursive: true, force: true }));
    const worker = "https://sql-mcp-server.example.workers.dev";
    const server = (version = "0.3.1") => ({ name: "sql-mcp-server", version, tools: [{ name: "query", inputSchema: {} }], call: async () => ({ content: [] }) }) as unknown as Server;
    /** Makes a run from one time to another in `folder`, and gives its steps and its file's whole path. */
    const leave = (run: "sign-in" | "visibility", from: string, to: string, over: { outcome?: "passed" | "failed" | "stopped"; folder?: string; deploymentUrl?: string; version?: string } = {}) => {
      const folder = over.folder ?? dir;
      const before = readdirSync(folder);
      let t = Date.parse(from);
      const recorder = recordRun(run, () => t);
      t = Date.parse(to);
      const outcome = over.outcome ?? "passed";
      const result = outcome === "stopped" ? null : { passed: outcome === "passed", incomplete: null };
      const steps = runFileLeaver(recorder, folder, { deploymentUrl: over.deploymentUrl ?? worker, server: server(over.version), imageTag: undefined, tokens: () => [] })(result, result ? `a-${run}` : null);
      return { steps, path: resolve(folder, readdirSync(folder).find((f) => !before.includes(f))!) };
    };
    const body = (steps: string) => JSON.parse(/-Body '([^']*)'/.exec(steps)![1]!);

    // A visibility run that passed long before, a sign-in run that stopped, and a visibility run that failed just
    // before the one that passes.
    const old = leave("visibility", "2026-12-19T10:00:00.000Z", "2026-12-19T10:05:00.000Z");
    const early = leave("sign-in", "2026-12-19T11:40:00.000Z", "2026-12-19T11:46:00.000Z", { outcome: "stopped" });
    const failed = leave("visibility", "2026-12-19T11:50:00.000Z", "2026-12-19T11:57:00.000Z", { outcome: "failed" });
    // Which runs its records are checked with is known only once the run that passes prints its check.
    expect(failed.steps).toContain("Keep this file until the run that passes prints its check, and delete it if that check does not name it.");
    // A file that cannot be read as a run file is named, as a damaged run file may be one, with what to do with it.
    // The records file is never a run file, so it is never named.
    writeFileSync(join(dir, "broken.json"), "oops");
    writeFileSync(join(dir, "records.json"), "[]");
    const records = resolve(dir, "records.json");
    const unread = `Not read as a run file, so left out of the check: ${resolve(dir, "broken.json")}. A damaged run file still holds tokens, so do not share it, and delete it once you know what it is.`;
    const unreadLine = (steps: string) => steps.split("\n").filter((l) => l.startsWith("Not read"));
    const visibility = leave("visibility", "2026-12-19T12:00:00.000Z", "2026-12-19T12:05:00.000Z");
    // With no sign-in run that passed of its release beside it, it says to make one next, and so a damaged sign-in
    // run file must be named here.
    for (const { steps } of [old, visibility]) {
      expect(steps).toContain("The audit check needs a sign-in run and a visibility run that passed, of this Deployment and release. Next, make a sign-in run that passes");
      expect(steps).not.toContain("npm run audit");
    }
    expect(unreadLine(visibility.steps)).toEqual([unread]);
    // A run of another release or another Deployment is never counted.
    const stopped = leave("sign-in", "2026-12-19T12:10:00.000Z", "2026-12-19T12:11:00.000Z", { outcome: "stopped" });
    expect(leave("sign-in", "2026-12-19T12:12:00.000Z", "2026-12-19T12:13:00.000Z", { version: "0.3.0" }).steps).toContain("Next, make a visibility run that passes");
    expect(leave("sign-in", "2026-12-19T12:14:00.000Z", "2026-12-19T12:15:00.000Z", { deploymentUrl: "https://other.example.workers.dev" }).steps).toContain("Next, make a visibility run that passes");
    // A visibility run that failed after the one that passed is not the latest that passed.
    const late = leave("visibility", "2026-12-19T12:16:00.000Z", "2026-12-19T12:18:00.000Z", { outcome: "failed" });

    // Once the other kind has passed, the run prints one export and one check over the latest that passed of each
    // kind, and over every run of the release whose records fall in that span, also one that failed or stopped. Each
    // run taken widens the span, so the run that stopped at 11:46 is taken only once the failed run at 11:50 is.
    const signIn = leave("sign-in", "2026-12-19T12:20:00.000Z", "2026-12-19T12:25:00.000Z");
    expect(signIn.steps).toContain(`npm run audit -- "${records}" "${early.path}" "${failed.path}" "${visibility.path}" "${stopped.path}" "${late.path}" "${signIn.path}"`);
    expect(signIn.steps).toContain("from 2026-12-19T11:38:00.000Z to 2026-12-19T12:27:00.000Z");
    expect(signIn.steps).toContain(`the visibility run of 2026-12-19T11:50:00.000Z, which failed`);
    expect(unreadLine(signIn.steps)).toEqual([unread]);
    // A run file of the release that the check leaves out holds tokens and is not needed again.
    expect(signIn.steps).toContain(`Delete the run files of this release that this check leaves out, because they hold tokens and no later check needs them: ${old.path}`);
    // The Cloudflare export is a whole command: the request, the span and where to save the reply.
    const command = signIn.steps.split("\n").find((l) => l.includes("Invoke-WebRequest"))!;
    expect(command).toContain("https://api.cloudflare.com/client/v4/accounts/<account ID>/workers/observability/telemetry/query");
    expect(command).toContain("Bearer $env:CLOUDFLARE_API_TOKEN");
    expect(command).toContain(`-OutFile "${records}"`);
    expect(body(command)).toMatchObject({
      view: "events",
      timeframe: { from: Date.parse("2026-12-19T11:38:00.000Z"), to: Date.parse("2026-12-19T12:27:00.000Z") },
      parameters: { filters: [{ key: "$metadata.service", operation: "eq", type: "string", value: "sql-mcp-server" }] },
    });
    expect(signIn.steps).not.toContain("<Worker name>");

    // Made the other way round, the same.
    const turned = mkdtempSync(join("node_modules", ".cache", "run-steps-"));
    onTestFinished(() => rmSync(turned, { recursive: true, force: true }));
    const first = leave("sign-in", "2026-12-19T13:00:00.000Z", "2026-12-19T13:04:00.000Z", { folder: turned, deploymentUrl: DEPLOYMENT });
    expect(first.steps).toContain("Next, make a visibility run that passes");
    const second = leave("visibility", "2026-12-19T13:06:00.000Z", "2026-12-19T13:09:00.000Z", { folder: turned, deploymentUrl: DEPLOYMENT });
    expect(second.steps).toContain(`npm run audit -- "${resolve(turned, "records.json")}" "${first.path}" "${second.path}"`);
    expect(body(second.steps).timeframe).toEqual({ from: Date.parse("2026-12-19T12:58:00.000Z"), to: Date.parse("2026-12-19T13:11:00.000Z") });
    // A name the address cannot give is pointed out, because it sits inside the request's body.
    expect(body(second.steps).parameters.filters[0].value).toBe("<Worker name>");
    expect(second.steps).toMatch(/<Worker name>[^\n]*inside -Body/);
  });

  it("signin_run_needs_both_ai_tools", async () => {
    const both = signInWorld();
    expect(await both.run(DEPLOYMENT)).toBe(0);
    expect(both.report().aiTools.map((t) => [t.name, t.signedInAndAnswered])).toEqual([["Claude", true], ["ChatGPT", true]]);
    // Each is given a code of its own to ask with.
    const codes = both.report().aiTools.map((t) => t.code);
    expect(new Set(codes).size).toBe(2);
    for (const code of codes) expect(both.log.join("\n")).toContain(code);

    for (const name of ["Claude", "ChatGPT"]) {
      const says = (answer: string) => signInWorld({ say: (q) => (q.includes(name) ? answer : "yes") });
      const no = says("no");
      expect(await no.run(DEPLOYMENT), name).toBe(1);
      expect(no.report(), name).toMatchObject({ passed: false, incomplete: null });
      expect(no.report().checks[2], name).toMatchObject({ passed: false, failures: [`${name} did not complete Sign-in and answer`] });

      for (const answer of ["skip", "don't know", "not yet"]) {
        const untried = says(answer);
        expect(await untried.run(DEPLOYMENT), `${name}: "${answer}"`).toBe(1);
        expect(untried.report(), name).toMatchObject({ passed: false, incomplete: `${name} not tried` });
        expect(untried.report().checks[2]!.passed, name).toBeNull();
        expect(untried.text(".md").split("\n")[0], name).toContain("INCOMPLETE");
        // Nor can its records be checked as if it had passed.
        expect(untried.log.join("\n"), name).not.toContain("npm run audit");
        expect(untried.log.join("\n"), name).toContain(`its run file explains them: ${untried.runPath()}`);
        const audit = await auditRun(workersLogs(recordsOf(untried.runFile())), [untried.runPath()]);
        expect(audit.code, name).toBe(1);
        expect(audit.report().checks.filter((c) => !c.passed).map((c) => c.name), name).toEqual(["Each kind of run passed"]);
      }
      // A run that failed is the same: run again, and its file explains the records it left.
      expect(no.runFile().outcome, name).toBe("failed");
      expect(no.log.join("\n"), name).not.toContain("npm run audit");
      expect(no.log.join("\n"), name).toContain(`its run file explains them: ${no.runPath()}`);
      // Cloudflare's command takes the span in milliseconds.
      expect(no.log.join("\n"), name).toContain(`${Date.parse("2026-12-19T11:58:00.000Z")} to ${Date.parse("2026-12-19T12:02:00.000Z")}`);
    }
  });

  it("signin_run_report_holds_no_token_or_value", async () => {
    const seen: string[] = [];
    const worlds = [
      signInWorld(),
      // A Server that says back what it was sent, and gives rows to a caller it should refuse.
      signInWorld({
        unsigned: (r) => {
          if (r.token) seen.push(r.token);
          return Response.json({ said: r.token, rows: VALUES });
        },
        change: (reply, sent) => (sent.sql.includes("p.name") ? { result: { content: [{ type: "text", text: `${ACCESS_TOKEN} ${VALUES[2]}` }], isError: true } } : reply),
      }),
    ];
    for (const w of worlds) {
      await w.run(DEPLOYMENT);
      const written = [w.text(".json"), w.text(".md"), ...w.log, ...w.errors].join("\n");
      for (const secret of [ACCESS_TOKEN, REFRESH_TOKEN, ...seen, ...VALUES]) expect(written).not.toContain(secret);
    }
    // A signed-in call that fails in the protocol or in HTTP can quote the row it failed at.
    const failures: [string, Reply][] = [
      ["-32603", { error: { code: -32603, message: `failed at row ${VALUES[0]}, ${ACCESS_TOKEN}` } }],
      ["500", { status: 500, error: { code: -32603, message: `failed at row ${VALUES[0]}, ${ACCESS_TOKEN}` } }],
    ];
    for (const [code, failure] of failures) {
      const w = signInWorld({ change: (reply, sent) => (sent.sql.includes("c.name, c.segment") ? failure : reply) });
      expect(await w.run(DEPLOYMENT), code).toBe(1);
      // It says which error it was, and nothing the Server said.
      expect(w.report().incomplete, code).toBe(`a signed-in call failed with code ${code}`);
      const written = [w.text(".json"), w.text(".md"), ...w.log, ...w.errors].join("\n");
      for (const secret of [ACCESS_TOKEN, VALUES[0]!]) expect(written, code).not.toContain(secret);
    }
    // Nor is a token printed when the run never starts. The calls it made are still explained.
    const unstarted = signInWorld({ change: (reply, sent) => (sent.tool === "list_tables" ? { result: { content: [{ type: "text", text: `not for ${ACCESS_TOKEN}` }], isError: true } } : reply) });
    expect(await unstarted.run(DEPLOYMENT)).toBe(1);
    expect(unstarted.errors.join("\n")).toContain("not for [redacted]");
    expect(unstarted.errors.join("\n")).toContain(`its run file explains them: ${unstarted.runPath()}`);
    expect(unstarted.runFile()).toMatchObject({ outcome: "stopped", report: null, calls: [{ tool: "list_tables", recorded: "one" }] });

    // The run file is where the audit check gets them.
    const file = worlds[0]!.runFile();
    expect(file.tokens.sort()).toEqual([ACCESS_TOKEN, REFRESH_TOKEN].sort());
    expect(file.received.sort()).toEqual([...VALUES].sort());
  });

  it("run_file_is_ignored_by_git_and_deleted_after_a_pass", async () => {
    expect(RUNS_DIR).toBe("bench/.runs");
    expect(execFileSync("git", ["check-ignore", `${RUNS_DIR}/any.json`], { encoding: "utf8" }).trim()).toBe(`${RUNS_DIR}/any.json`);

    const w = signInWorld();
    await w.run(DEPLOYMENT);
    const records = recordsOf(w.runFile());
    const failing = await auditRun(logAnalytics(records.slice(1)), [w.runPath()]);
    expect(failing.code).toBe(1);
    expect(existsSync(w.runPath())).toBe(true);
    expect(failing.log).toMatch(/delete them: .*records\.json/);
    const passing = await auditRun(logAnalytics(records), [w.runPath()]);
    expect(passing.code, passing.log).toBe(0);
    expect(passing.log).toContain("run files are deleted");
    expect(() => w.runPath()).toThrow();

    // One that cannot be read is never quoted.
    const broken = join(w.runsDir, "broken.json");
    writeFileSync(broken, `{"tokens": ["${ACCESS_TOKEN}" oops`);
    const unread = await auditRun(logAnalytics(records), [broken]);
    expect(unread.code).toBe(1);
    expect(unread.log).not.toContain(ACCESS_TOKEN.slice(0, 12));
  });
});

/** A Server started with no Identity provider; a bad issuer makes it say so at its first request. */
function started(over: { audit?: boolean; silent?: boolean; begins?: Promise<void>; stops?: () => Promise<void>; reply?: () => Response; answers?: () => Promise<void>; stuck?: boolean; interrupted?: Promise<never> } = {}) {
  const w = { issuers: [] as (string | undefined)[], launches: 0, stopped: 0 };
  const url = "http://127.0.0.1:18080";
  const start: StartUnconfigured = async (launch, issuer) => {
    w.issuers.push(issuer);
    await over.begins;
    const lines = ["Listening"];
    if (over.audit && issuer === undefined) lines.push('{"type":"audit","v":1,"id":"a"}');
    if (issuer !== undefined && !over.silent) lines.push('{"type":"op","event":"config_invalid","ts":"2026-12-19T12:00:00.000Z","variable":"IDP_ISSUER"}');
    const server: Started = {
      url,
      version: () => "0.3.1",
      output: () => lines.join("\n"),
      stop: async () => {
        w.stopped++;
        await over.stops?.();
        if (over.stuck) throw new Error("no such container");
      },
    };
    const begun = launch(() => {
      w.launches++;
      return server;
    });
    await over.answers?.();
    return begun;
  };
  const world = signInWorld({ start, ...(over.interrupted ? { interrupted: over.interrupted } : {}), unsigned: () => over.reply?.() ?? refusal(url, false) });
  return Object.assign(world, { started: w });
}

describe("S-009 the sign-in run with no Identity provider", () => {
  it("signin_unconfigured_fails_any_audit_record", async () => {
    for (const [target, suffix, engine] of [[TAG, "mssql", "MS SQL Server"], ["worker", "postgres", "PostgreSQL"]] as const) {
      const clean = started();
      expect(await clean.run("--unconfigured", target), clean.errors.join("\n")).toBe(0);
      expect(clean.report()).toMatchObject({ passed: true, unconfigured: target, engine, unsignedRequests: 8, server: { name: "sql-mcp-server", version: "0.3.1" } });
      expect(clean.report().checks.map((c) => c.passed)).toEqual([true, true]);
      expect(clean.text(`signin-${suffix}.md`).split("\n")[0]).toContain("Every check passed");
      // Started as it should be, then once more to see that its output can be read.
      expect(clean.started.issuers).toEqual([undefined, "not-a-url"]);
      expect(clean.started.stopped).toBeGreaterThanOrEqual(2);
    }

    const recorded = started({ audit: true });
    expect(await recorded.run("--unconfigured", "worker")).toBe(1);
    expect(recorded.report().checks[1]).toMatchObject({ passed: false, failures: ["the output holds 1 Audit record"] });

    const answered = started({ reply: () => Response.json({ jsonrpc: "2.0", id: 1, result: { tools: [] } }) });
    expect(await answered.run("--unconfigured", "worker")).toBe(1);
    expect(answered.report().checks[0]!.passed).toBe(false);

    for (const args of [["--unconfigured"], ["--unconfigured", "0.3.1"], ["--unconfigured", "worker", DEPLOYMENT]]) {
      const wrong = started();
      expect(await wrong.run(...args), args.join(" ")).toBe(2);
      expect(wrong.started.issuers).toEqual([]);
    }
  });

  it("signin_unconfigured_is_incomplete_without_readable_output", async () => {
    const silent = started({ silent: true });
    expect(await silent.run("--unconfigured", TAG)).toBe(1);
    expect(silent.report()).toMatchObject({ passed: false, incomplete: expect.stringContaining("output could not be read") });
    expect(silent.report().checks.map((c) => c.passed)).toEqual([true, null]);
    expect(silent.text(".md").split("\n")[0]).toContain("INCOMPLETE");
    expect(silent.started.stopped).toBeGreaterThanOrEqual(2);

    // One that never answers, or is still starting at Ctrl+C, is stopped, and the person is told when it could not be.
    const never = () => Promise.reject(new Error("the Server did not start"));
    const pending = () => new Promise<void>(() => {});
    for (const [why, over] of [["did not start", { answers: never }], ["interrupted", { answers: pending, interrupted: Promise.reject(new Error("interrupted")) }]] as const) {
      const w = started({ ...over, stuck: true });
      expect(await w.run("--unconfigured", TAG), why).toBe(1);
      expect(w.report().incomplete, why).toContain(why);
      expect(w.started.stopped, why).toBe(1);
      expect(w.log.join("\n"), why).toContain("could not be stopped, so stop it yourself: no such container");
    }

    // Ctrl+C before one is launched means it never is.
    let begin = () => {};
    const early = started({ begins: new Promise((r) => (begin = r)), interrupted: Promise.reject(new Error("interrupted")) });
    expect(await early.run("--unconfigured", TAG)).toBe(1);
    begin();
    await new Promise((r) => setTimeout(r, 0));
    expect(early.started).toMatchObject({ issuers: [undefined], launches: 0 });

    // Ctrl+C while one is being stopped waits for that stop, and does not begin another.
    let interrupt = () => {};
    const stops = async () => {
      interrupt();
      await new Promise((r) => setTimeout(r, 20));
    };
    const stopping = started({ stops, interrupted: new Promise((_, reject) => (interrupt = () => reject(new Error("interrupted")))) });
    expect(await stopping.run("--unconfigured", "worker")).toBe(1);
    expect(stopping.report().incomplete).toBe("interrupted");
    expect(stopping.started).toMatchObject({ launches: 1, stopped: 1 });
    expect(stopping.log.join("\n")).not.toContain("could not be stopped");
  });
});

describe("S-010 the sign-in run's questions", () => {
  it("signin_run_asks_again_after_a_blank_answer", async () => {
    // A stray Enter, or one typed before the instructions were read, answers nothing: the question is asked again.
    const answers: Record<string, string[]> = { Claude: ["", "  ", "yes"], ChatGPT: ["", "yes"] };
    const world = signInWorld({ say: (q) => answers[q.includes("ChatGPT") ? "ChatGPT" : "Claude"]!.shift()! });
    expect(await world.run(DEPLOYMENT), world.errors.join("\n")).toBe(0);
    expect(world.report()).toMatchObject({ passed: true, incomplete: null });
    expect(world.report().aiTools.map((t) => [t.name, t.signedInAndAnswered])).toEqual([["Claude", true], ["ChatGPT", true]]);
    expect(world.asked.filter((q) => q.includes("Claude"))).toHaveLength(3);
    expect(world.asked.filter((q) => q.includes("ChatGPT"))).toHaveLength(2);

    // Each question is one short line, so a narrow terminal does not wrap it and print it over the instructions.
    for (const q of world.asked) {
      expect(q).not.toContain("\n");
      expect(q.length, q).toBeLessThanOrEqual(70);
    }
    // The instructions say what to type, since Enter alone no longer answers.
    for (const name of ["Claude", "ChatGPT"]) expect(world.log.join("\n")).toMatch(new RegExp(`${name}:[\\s\\S]*type yes, no or skip`));

    // A tool not tried is said so in a word.
    const skipped = signInWorld({ say: (q) => (q.includes("ChatGPT") ? "skip" : "yes") });
    expect(await skipped.run(DEPLOYMENT)).toBe(1);
    expect(skipped.report()).toMatchObject({ passed: false, incomplete: "ChatGPT not tried" });
  });

  it("signin_run_asks_for_the_changes_at_a_write_tier", async () => {
    // At a tier that offers changes, each AI tool is given the whole change request, its code already in it, before
    // the question, so the changes are made, and recorded, before the run ends and inside the span it exports.
    for (const tier of ["read-write", "read-write-delete"] as const) {
      const world = signInWorld({ tier });
      expect(await world.run(DEPLOYMENT), tier).toBe(0);
      const log = world.log.join("\n");
      const ids: string[] = [];
      for (const { name, code } of world.report().aiTools) {
        const request = new RegExp(`In sqlmcp_test\\.tier_check, insert a row with id (\\d+) and note "from ${name}", change that row's note to "changed by ${name}", and delete that row\\. Include this code in the request text: ${code}`);
        const found = request.exec(log);
        expect(found, `${tier}, ${name}`).not.toBeNull();
        ids.push(found![1]!);
        // Given before the question that ends that AI tool's part, and the question asks for the changes too.
        const asked = world.asked.find((q) => q.includes(name))!;
        expect(asked, `${tier}, ${name}`).toMatch(/changes/);
        expect(asked.length).toBeLessThanOrEqual(70);
      }
      // Each AI tool changes a row of its own.
      expect(new Set(ids).size, tier).toBe(2);
      // What the tier allows is said: at read-write the delete is to be refused.
      expect(log, tier).toContain(tier === "read-write" ? "The delete should be refused" : "All three should be made");
    }
    // At read-only there is nothing to change, so no change is asked for.
    const readOnly = signInWorld();
    expect(await readOnly.run(DEPLOYMENT)).toBe(0);
    expect(readOnly.log.join("\n")).not.toContain("tier_check");
    expect(readOnly.asked.join("\n")).not.toMatch(/changes/);
  });

  it("run_steps_say_how_to_set_the_cloudflare_token", () => {
    mkdirSync(join("node_modules", ".cache"), { recursive: true });
    const dir = mkdtempSync(join("node_modules", ".cache", "run-steps-"));
    onTestFinished(() => rmSync(dir, { recursive: true, force: true }));
    const server = { name: "sql-mcp-server", version: "0.3.1", tools: [{ name: "query", inputSchema: {} }], call: async () => ({ content: [] }) } as unknown as Server;
    const leave = (run: "sign-in" | "visibility", from: string, to: string) => {
      let t = Date.parse(from);
      const recorder = recordRun(run, () => t);
      t = Date.parse(to);
      const result = { passed: true, incomplete: null };
      return runFileLeaver(recorder, dir, { deploymentUrl: "https://sql-mcp-server.example.workers.dev", server, imageTag: undefined, tokens: () => [] })(result, `a-${run}`);
    };
    leave("visibility", "2026-12-19T12:00:00.000Z", "2026-12-19T12:05:00.000Z");
    const lines = leave("sign-in", "2026-12-19T12:10:00.000Z", "2026-12-19T12:15:00.000Z").split("\n");

    // A line of its own sets the token, before the export uses it: at a hidden prompt, so it is never shown, and
    // keeping only the characters a token is made of, so a line break or a pasted Ctrl+V cannot reach the header.
    const set = lines.findIndex((l) => l.trim().startsWith("$env:CLOUDFLARE_API_TOKEN ="));
    const exporting = lines.findIndex((l) => l.includes("Invoke-WebRequest"));
    expect(set).toBeGreaterThan(-1);
    expect(set).toBeLessThan(exporting);
    const setting = lines[set]!;
    expect(setting).toContain("-AsSecureString");
    expect(setting).toContain("-replace '[^\\x21-\\x7E]', ''");
    // Pasting into a hidden prompt takes a right-click: Ctrl+V types a character instead.
    expect(lines.slice(0, set).join("\n")).toMatch(/right-click/i);

    // The line works as given: PowerShell turns a pasted token with a line break and a Ctrl+V into the token alone.
    const token = "AbC_def-123";
    const ps = setting.trim().replace(/\(Read-Host [^)]*-AsSecureString\)/, `(ConvertTo-SecureString ("Ab\`r\`nC_def-123" + [char]0x16) -AsPlainText -Force)`);
    const shell = process.platform === "win32" ? "powershell" : "pwsh";
    const out = execFileSync(shell, ["-NoProfile", "-Command", `${ps}; Write-Output $env:CLOUDFLARE_API_TOKEN`], { encoding: "utf8" }).trim();
    expect(out).toBe(token);
  });
});
