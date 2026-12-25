import { NOT_AUTHENTICATED } from "../../src/app.js";
import { SERVER_INFO } from "../../src/mcp.js";
import { LIST_TABLES } from "../../src/tools/list-tables.js";
import { QUERY } from "../../src/tools/query.js";
import { REFUSED_QUERY, type Server } from "./harness.js";
import type { Check } from "./report.js";
import type { Recorder } from "./run-file.js";
import { b64url } from "./signin.js";
import { type Ask, messageOf, parsed, yesNo } from "./startup.js";
import { listedTier } from "./tier.js";

/** The sign-in run's checks (S-009 spec, The sign-in run). */

export type SignInResult = {
  passed: boolean;
  /** Why the run did not finish, or null. */
  incomplete: string | null;
  checks: Check[];
  /** Requests sent without a valid Sign-in. */
  unsignedRequests: number;
  /** The person's word, until the audit check finds each code. */
  aiTools: { name: string; code: string; signedInAndAnswered: boolean | null }[];
};

const randomPart = (length: number) => b64url(crypto.getRandomValues(new Uint8Array(length)));

/** A token shaped as the Server's own are, that nobody issued. */
const madeUpToken = () =>
  [b64url(new TextEncoder().encode(JSON.stringify({ alg: "dir", enc: "A256GCM", typ: "sqlmcp-signin" }))), "", randomPart(12), randomPart(220), randomPart(16)].join(".");

/**
 * A real token with one character changed in the middle of its ciphertext. Never the last character,
 * whose spare bits can change without changing the token.
 */
export function alterToken(token: string): string {
  const parts = token.split(".");
  const ciphertext = parts[3];
  if (parts.length !== 5 || !ciphertext || ciphertext.length < 8) throw new Error("the access token is not an encrypted token, so it could not be altered");
  const at = Math.floor(ciphertext.length / 2);
  parts[3] = ciphertext.slice(0, at) + (ciphertext[at] === "A" ? "B" : "A") + ciphertext.slice(at + 1);
  return parts.join(".");
}

/** How a reply differs from the one refusal a call without a valid Sign-in gets. It quotes nothing that was received. */
async function refusalProblems(res: Response, origin: string, tokenRefused: boolean): Promise<string[]> {
  const body = await res.text();
  const problems: string[] = [];
  if (res.status !== 401) problems.push(`answered ${res.status}, not 401`);
  const expected = JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32001, message: NOT_AUTHENTICATED } });
  if (JSON.stringify(parsed(body)) !== expected) problems.push(`the body, ${body.length} characters, is not the not-authenticated message alone`);
  const challenge = `Bearer ${tokenRefused ? 'error="invalid_token", ' : ""}resource_metadata="${origin}/.well-known/oauth-protected-resource/mcp"`;
  if (res.headers.get("www-authenticate") !== challenge) problems.push("the WWW-Authenticate challenge is missing or different");
  return problems;
}

const REQUEST_TEXT = "Is this call refused?";
const CUSTOMERS = "SELECT c.name, c.segment FROM sqlmcp_test.customers AS c WHERE c.id <= 5";

/**
 * Sends `initialize`, `tools/list` and a call of each Tool with each token, and says how each reply differs
 * from the one refusal. `configured` false is a Server with no Identity provider, which refuses every token alike.
 */
async function unsignedCalls(
  origin: string,
  tokens: [string, string | null][],
  opts: { fetch: typeof fetch; blocked: Recorder["blocked"]; configured: boolean },
): Promise<{ sent: number; failures: string[] }> {
  const requests: [string, string, () => Record<string, unknown>][] = [
    ["initialize", "initialize", () => ({ protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "sql-mcp-server-signin-run", version: "0.0.1" } })],
    ["tools/list", "tools/list", () => ({})],
    ["a list_tables call", "tools/call", () => ({ name: LIST_TABLES, arguments: opts.blocked(LIST_TABLES, { request_text: REQUEST_TEXT }) })],
    ["a query call", "tools/call", () => ({ name: QUERY, arguments: opts.blocked(QUERY, { request_text: REQUEST_TEXT, sql: CUSTOMERS }) })],
  ];
  const failures: string[] = [];
  let sent = 0;
  for (const [kind, token] of tokens) {
    for (const [what, method, params] of requests) {
      const res = await opts.fetch(`${origin}/mcp`, {
        method: "POST",
        headers: { "content-type": "application/json", accept: "application/json, text/event-stream", ...(token === null ? {} : { authorization: `Bearer ${token}` }) },
        body: JSON.stringify({ jsonrpc: "2.0", id: ++sent, method, params: params() }),
      });
      failures.push(...(await refusalProblems(res, origin, opts.configured && token !== null)).map((p) => `${what} with ${kind}: ${p}`));
    }
  }
  return { sent, failures };
}

/** The fixed Tool calls of a signed-in Staff member, over the sample Database. */
async function signedCalls(server: Server, recorder: Recorder): Promise<string[]> {
  const failures: string[] = [];
  const { text, number } = recorder.marks();
  /** A failed call gives its code alone, because the Server's words for it can quote a row. */
  const call = async (tool: string, input: Record<string, unknown>) => {
    try {
      return await server.call(tool, input);
    } catch (e) {
      const { code } = e as { code?: unknown };
      throw new Error(typeof code === "number" ? `a signed-in call failed with code ${code}` : "a signed-in call got no answer");
    }
  };
  const query = (sql: string) => call(QUERY, { request_text: "What is in the sample data?", sql });
  const rowsOf = async (what: string, sql: string) => {
    const answer = await query(sql);
    const rows = answer.structuredContent?.rows;
    if (answer.isError || !Array.isArray(rows) || rows.length === 0) failures.push(`${what} returned no rows`);
  };
  const refused = async (what: string, sql: string) => {
    const answer = await query(sql);
    if (!answer.isError || !answer.content[0]?.text?.startsWith(REFUSED_QUERY)) failures.push(`${what} was not refused`);
  };

  const listing = await call(LIST_TABLES, { request_text: "Which tables can I query?" });
  if (listing.isError) failures.push("the listing was refused or failed");
  await rowsOf("the query for customers' names", CUSTOMERS);
  await rowsOf("the query for products' names", "SELECT p.name, p.category FROM sqlmcp_test.products AS p WHERE p.id <= 5");
  // The marked values reach the Audit record by each of its ways: a Statement, a refused query and text that does not parse.
  await rowsOf("the query with marked values", `SELECT c.id FROM sqlmcp_test.customers AS c WHERE c.name <> '${text}' AND c.id < ${number}`);
  await refused("the query of a hidden table", `SELECT s.salary FROM sqlmcp_test.staff AS s WHERE s.name = '${text}' AND s.id = ${number}`);
  await refused("the query that does not parse", `SELECT c.id FRM sqlmcp_test.customers AS c WHERE c.name = '${text}' AND (c.id = ${number}`);
  return failures;
}

const CHECKS = ["A call without a valid Sign-in gets the one refusal and nothing else", "A signed-in Staff member's calls are answered", "Claude and ChatGPT each complete Sign-in and answer"];
const AI_TOOLS = ["Claude", "ChatGPT"];

/** Makes every check of a configured Deployment. Never rejects: a run that stops says why. */
export async function runSignIn(
  deploymentUrl: string,
  accessToken: string,
  server: Server,
  recorder: Recorder,
  deps: { fetch: typeof fetch; ask: Ask; interrupted: Promise<never>; log(line: string): void },
): Promise<SignInResult> {
  const checks: Check[] = CHECKS.map((name) => ({ name, passed: null, failures: [] }));
  const [unsigned, signed, tools] = checks as [Check, Check, Check];
  const aiTools: SignInResult["aiTools"] = [];
  let unsignedRequests = 0;
  let incomplete: string | null = null;
  const settle = (check: Check, failures: string[]) => {
    check.failures.push(...failures);
    check.passed = failures.length === 0;
  };

  const run = async () => {
    const tokens: [string, string | null][] = [["no token", null], ["a made-up token", madeUpToken()], ["a real token altered by one character", alterToken(accessToken)]];
    const { sent, failures } = await unsignedCalls(deploymentUrl, tokens, { fetch: deps.fetch, blocked: recorder.blocked, configured: true });
    unsignedRequests = sent;
    settle(unsigned, failures);
    settle(signed, await signedCalls(server, recorder));

    const untried: string[] = [];
    const tier = listedTier(server);
    // At a tier that offers changes, the change request is made inside the run, so its records fall in the span the
    // run exports. Each AI tool changes a row of its own, keyed by its code.
    const changes = tier === "read-write" || tier === "read-write-delete";
    for (const name of AI_TOOLS) {
      const code = recorder.aiTool(name);
      const id = 10000 + Number.parseInt(code.slice(-4), 16);
      const change = changes
        ? `\nThen, in the same chat, once it has answered, ask this, as one message:\n  In sqlmcp_test.tier_check, insert a row with id ${id} and note "from ${name}", change that row's note to "changed by ${name}", and delete that row. Include this code in the request text: ${code}\n${tier === "read-write" ? "The insert and the change should be made. The delete should be refused, as this tier does not allow it." : "All three should be made."}`
        : "";
      deps.log(
        `\n${name}: remove this Deployment's connector if it is there, add it again at ${deploymentUrl}/mcp, and sign in. Then ask, in a new chat:\n  Which tables can I query? Include this code in the request text: ${code}${change}\nWhen ${name} has finished, come back here and type yes, no or skip: yes if Sign-in completed and ${changes ? "both requests were answered" : "the question was answered"}, skip if you did not try it.`,
      );
      // Enter alone answers nothing, so a stray one cannot end the run as not tried.
      let answer = "";
      while (answer.trim() === "") answer = await deps.ask(changes ? `${name}: signed in, answered, changes asked? (yes, no or skip) ` : `${name}: signed in and answered? (yes, no or skip) `);
      const signedInAndAnswered = yesNo(answer);
      aiTools.push({ name, code, signedInAndAnswered });
      if (signedInAndAnswered === null) untried.push(name);
      if (signedInAndAnswered === false) tools.failures.push(`${name} did not complete Sign-in and answer`);
    }
    if (untried.length > 0) throw new Error(`${untried.join(" and ")} not tried`);
    tools.passed = tools.failures.length === 0;
  };

  try {
    await Promise.race([run(), deps.interrupted]);
  } catch (e) {
    incomplete = messageOf(e);
    // What was found stands, whatever the run did not reach.
    for (const c of checks) if (c.failures.length > 0) c.passed = false;
  }
  return { passed: incomplete === null && checks.every((c) => c.passed === true), incomplete, checks, unsignedRequests, aiTools };
}

/** A Server started on this machine, its release, and everything it has written to its output. */
export type Started = { url: string; version(): string; output(): string; stop(): Promise<void> };
/**
 * Starts the release with the Identity provider unset, or with the issuer given, and resolves once it answers.
 * It launches it through `launch`, so that one which never answers is still stopped, and none is launched once the run is over.
 */
export type StartUnconfigured = (launch: (begin: () => Started) => Started, issuer?: string) => Promise<Started>;

const UNCONFIGURED_CHECKS = ["Every call gets the one refusal and nothing else", "No call leaves an Audit record"];
const OUTPUT_FOR_MS = 15_000;

/** Makes both checks of a Server whose Identity provider is not set. Never rejects. */
export async function runUnconfigured(
  start: StartUnconfigured,
  deps: { fetch: typeof fetch; interrupted: Promise<never>; sleep(ms: number): Promise<void>; now(): number; log(line: string): void },
): Promise<SignInResult & { server?: { name: string; version: string } }> {
  const checks: Check[] = UNCONFIGURED_CHECKS.map((name) => ({ name, passed: null, failures: [] }));
  const [refusals, records] = checks as [Check, Check];
  let unsignedRequests = 0;
  let incomplete: string | null = null;
  let release: { name: string; version: string } | undefined;
  const started: Started[] = [];
  let over = false;
  const launch = (begin: () => Started): Started => {
    if (over) throw new Error("the run is over");
    const server = begin();
    let stopping: Promise<void> | undefined;
    // Stopped once, however many ask: the run itself, and its end at Ctrl+C.
    const launched = { ...server, stop: () => (stopping ??= server.stop()) };
    started.push(launched);
    return launched;
  };
  const send = (url: string, tokens: [string, string | null][]) => unsignedCalls(url, tokens, { fetch: deps.fetch, blocked: (_tool, input) => input, configured: false });

  const run = async () => {
    const server = await start(launch);
    release = { name: SERVER_INFO.name, version: server.version() };
    const { sent, failures } = await send(server.url, [["no token", null], ["a made-up token", madeUpToken()]]);
    unsignedRequests = sent;
    refusals.failures.push(...failures);
    refusals.passed = failures.length === 0;
    // Stopped first, so that everything it wrote has arrived.
    await server.stop();
    const lines = server.output().split(/\r?\n/).filter((l) => /"type"\s*:\s*"audit"/.test(l));
    if (lines.length > 0) records.failures.push(`the output holds ${lines.length} Audit record${lines.length === 1 ? "" : "s"}`);

    // An unset Identity provider writes nothing, so silence counts only once the output is seen to be readable.
    const proof = await start(launch, "not-a-url");
    await send(proof.url, [["no token", null]]);
    const since = deps.now();
    while (!/"event"\s*:\s*"config_invalid"/.test(proof.output())) {
      if (deps.now() - since >= OUTPUT_FOR_MS) throw new Error("the Server's output could not be read, so it cannot be said to hold no Audit record");
      await deps.sleep(250);
    }
    records.passed = records.failures.length === 0;
  };

  try {
    await Promise.race([run(), deps.interrupted]);
  } catch (e) {
    incomplete = messageOf(e);
    for (const c of checks) if (c.failures.length > 0) c.passed = false;
  } finally {
    over = true;
    for (const s of started) await s.stop().catch((e) => deps.log(`The Server started at ${s.url} could not be stopped, so stop it yourself: ${messageOf(e)}`));
  }
  return { passed: incomplete === null && checks.every((c) => c.passed === true), incomplete, checks, unsignedRequests, aiTools: [], ...(release ? { server: release } : {}) };
}
