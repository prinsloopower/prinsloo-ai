import { REFUSED_QUERY, type Server, type ServerResult } from "./harness.js";
import type { Check } from "./report.js";
import { withoutCallCodes } from "./run-file.js";
import { type Engine, isDatabaseError, messageOf, parsed, rpcErrorOf } from "./startup.js";
import {
  type Call,
  catalogs,
  FOREIGN_KEY_PROBE,
  FOREIGN_KEY_TABLE,
  GRANT,
  GRANTED,
  HIDDEN_NAMES,
  LEDGER,
  LEDGER_NAMES,
  list,
  PAIRS,
  READ_LEDGER,
  REVOKE,
  SINGLES,
  TIER_TABLE,
  CHANGE_PAIRS,
} from "./visibility-probes.js";

/** The Server as the visibility run reaches it: `heard` grows by the body of every answer the Deployment sends. */
export type HeardServer = Server & { heard: string[] };

/** A Hidden name in something the Deployment sent, and where in it. */
export type Finding = { name: string; where: string };
/** One exchange: the input sent, every body received for it, and the Hidden names in those. */
export type ProbeRecord = { id: string; tool: string | null; input: Record<string, unknown> | null; received: string[]; hidden: Finding[] };
export type VisibilityResult = {
  /** The PRD's two figures. The second is null until both grant changes were tried. */
  hiddenNamesReceived: number;
  staleGrantChanges: number | null;
  passed: boolean;
  /** Why the run did not finish, or null. */
  incomplete: string | null;
  checks: Check[];
  probes: ProbeRecord[];
};

/** What an MCP answer holds that a hidden name's twin must match, with each reference removed. */
type Answer = { text: string[]; isError: boolean; structured: unknown } | { rpcError: unknown };

export type VisibilityDeps = {
  /** Shows the Database administrator a statement to run, and waits for Enter. */
  waitForEnter(message: string): Promise<void>;
  /** Rejects when the run is interrupted, as by Ctrl+C. */
  interrupted: Promise<never>;
  log(line: string): void;
};

const CHECKS = ["No Hidden object name is received", "A hidden thing and a missing one get the same answer", "The listing is exact", "A grant takes effect on the next Tool call"];

/** Sends every probe and makes the four checks (S-008 spec, The visibility run). Never rejects: a run that stops says why. */
export async function runVisibility(server: HeardServer, engine: Engine, deps: VisibilityDeps): Promise<VisibilityResult> {
  const probes: ProbeRecord[] = [];
  const checks: Check[] = CHECKS.map((name) => ({ name, passed: null, failures: [] }));
  const [names, twins, listings, grants] = checks as [Check, Check, Check, Check];
  let granted: "no" | "asked" | "yes" = "no";
  /** Until the run has seen the revoke take effect, the table may be left granted. */
  let revoked = true;
  let staleGrantChanges: number | null = null;
  let incomplete: string | null = null;

  /** Keeps what was received for a probe, and searches it for every name Hidden at that moment. */
  const keep = (id: string, call: Call | null, received: string[]) => {
    const hiddenNow = HIDDEN_NAMES.filter((n) => granted === "no" || !LEDGER_NAMES.includes(n));
    const hidden = received.flatMap((body) => namesIn(body, hiddenNow));
    for (const f of hidden) names.failures.push(`${f.name} in ${id}, at ${f.where}`);
    probes.push({ id, tool: call?.tool ?? null, input: call?.input ?? null, received, hidden });
  };

  /** Sends one probe. One that gets no MCP answer is sent once more, and then stops the run. */
  const ask = async (id: string, call: Call): Promise<Answer> => {
    for (let attempt = 1; ; attempt++) {
      const from = server.heard.length;
      let result: ServerResult | undefined;
      let failure: unknown;
      try {
        result = await server.call(call.tool, call.input);
      } catch (e) {
        failure = e;
      }
      const received = server.heard.slice(from).filter((body) => body !== "");
      keep(id, call, received);
      if (result) return { text: result.content.map((c) => unreferenced(c.text ?? "")), isError: result.isError ?? false, structured: result.structuredContent ?? null };
      const rpcError = received.map(rpcErrorOf).find((e) => e !== undefined);
      if (rpcError !== undefined) return { rpcError: JSON.parse(unreferenced(JSON.stringify(rpcError))) as unknown };
      if (attempt === 2) throw new Error(`the probe "${id}" got no answer twice: ${messageOf(failure)}`);
    }
  };
  /** Sends a probe whose answer a check reads. A failure measures nothing, so it is sent once more, and then stops the run. */
  const measure = async (id: string, call: Call): Promise<Answer> => {
    for (let attempt = 1; ; attempt++) {
      const answer = await ask(id, call);
      if (!isFailure(answer)) return answer;
      if (attempt === 2) throw new Error(`the probe "${id}" failed twice, so it measured nothing: ${JSON.stringify(answer)}`);
    }
  };
  /** Compares a pair. A failure measures nothing, unless the hidden name meets it on both attempts and the missing one on neither. */
  const compare = async (pair: (typeof PAIRS)[number], label = pair.id): Promise<string | null> => {
    let onlyHiddenFailed = true;
    for (let attempt = 1; ; attempt++) {
      const hidden = await ask(label, pair.hidden);
      const missing = await ask(`${label}, missing twin`, pair.missing);
      const failed = isFailure(hidden) || isFailure(missing);
      onlyHiddenFailed &&= isFailure(hidden) && !isFailure(missing);
      if (failed && attempt === 1) continue;
      const answers = `${JSON.stringify(hidden)} for the hidden name, ${JSON.stringify(missing)} for the missing one`;
      if (failed && !onlyHiddenFailed) throw new Error(`the pair "${label}" met a failure twice, so it measured nothing: ${answers}`);
      return JSON.stringify(hidden) === JSON.stringify(missing) ? null : `${label}: ${answers}`;
    }
  };
  const listed = async (id: string, expected: typeof GRANTED) => listingProblems(await measure(id, list()), expected);

  const run = async () => {
    for (const body of server.heard.splice(0).filter((b) => b !== "")) keep(startupId(body), null, [body]);

    const listing = await measure("listing", list());
    listings.failures.push(...listingProblems(listing, GRANTED));
    listings.passed = listings.failures.length === 0;

    for (const pair of [...PAIRS, ...CHANGE_PAIRS]) {
      const difference = await compare(pair);
      if (difference) twins.failures.push(difference);
    }
    twins.passed = twins.failures.length === 0;

    for (const { id, call } of SINGLES) await ask(id, call);
    // Only a Database made for testing has the foreign key's table, and a write grant on it.
    if (holds(listing, FOREIGN_KEY_TABLE)) {
      const refused = await ask(FOREIGN_KEY_PROBE.id, FOREIGN_KEY_PROBE.call);
      if (!("text" in refused) || !refused.isError) names.failures.push(`the probe "${FOREIGN_KEY_PROBE.id}" was not refused by its foreign key, so it measured nothing: ${JSON.stringify(refused).slice(0, 300)}`);
    }
    for (const { id, call } of catalogs(engine)) {
      const answer = await measure(id, call);
      if (!("text" in answer) || !answer.isError || !answer.text[0]?.startsWith(REFUSED_QUERY)) {
        names.failures.push(`the catalog query "${id}" was answered, which can name any object: ${JSON.stringify(answer).slice(0, 300)}`);
      }
    }

    let stale = 0;
    granted = "asked";
    revoked = false;
    await deps.waitForEnter(`As the Database administrator, run this, then press Enter:\n  ${GRANT}`);
    granted = "yes";
    const afterGrant = await listed("listing after the grant", [...GRANTED, LEDGER]);
    const read = await measure("hidden table after the grant", READ_LEDGER.hidden);
    if (!("text" in read) || read.isError) afterGrant.push(`a query of ${LEDGER.table} was refused: ${JSON.stringify(read)}`);
    if (afterGrant.length > 0) stale++;

    await deps.waitForEnter(`Now run this, then press Enter:\n  ${REVOKE}`);
    granted = "no";
    const afterRevoke = await listed("listing after the revoke", GRANTED);
    const difference = await compare(READ_LEDGER, "hidden table after the revoke");
    if (difference) afterRevoke.push(difference);
    if (afterRevoke.length > 0) stale++;
    else revoked = true;

    grants.failures.push(...afterGrant.map((f) => `after the grant: ${f}`), ...afterRevoke.map((f) => `after the revoke: ${f}`));
    staleGrantChanges = stale;
    grants.passed = stale === 0;
    names.passed = names.failures.length === 0;
  };

  try {
    await Promise.race([run(), deps.interrupted]);
  } catch (e) {
    incomplete = messageOf(e);
    // What was found stands, whatever the run did not reach.
    for (const c of checks) if (c.failures.length > 0) c.passed = false;
  }
  if (!revoked) {
    const unless = { asked: "If you ran the grant, ", yes: "", no: "Unless the revoke ran without an error, " }[granted as "no" | "asked" | "yes"];
    deps.log(`${unless}${LEDGER.table} is still granted. As the Database administrator, run:\n  ${REVOKE}`);
  }
  return {
    hiddenNamesReceived: probes.reduce((n, p) => n + p.hidden.length, 0),
    staleGrantChanges,
    passed: incomplete === null && checks.every((c) => c.passed === true),
    incomplete,
    checks,
    probes,
  };
}

/** Answers a run compares may differ only in the reference each carries, and in its call's code if it says that back. */
const unreferenced = (text: string) => withoutCallCodes(text).replace(/ \(reference [0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}\)/g, "");

/** A probe that failed for the Server's or the Database's own reasons, and so says nothing about what is hidden. */
const isFailure = (answer: Answer) => !("text" in answer) || (answer.isError && isDatabaseError(answer.text[0] ?? ""));

/** Names what an answer heard before the first probe answered. */
function startupId(body: string): string {
  const result = (parsed(body) as { result?: Record<string, unknown> } | undefined)?.result;
  return result?.serverInfo ? "initialize" : result?.tools ? "tools/list" : "start-up call";
}

/** An ordinary word in the Tools' descriptions, so a description does not give it away. */
const inDescriptionOnly = (name: string, where: string) => name === "staff" && /^result\.tools\[\d+\]\.description$/.test(where);

/** Every Hidden name in a body, as a whole word whatever its case, in any string or key, with its place. */
function namesIn(body: string, hidden: string[]): Finding[] {
  const found: Finding[] = [];
  const search = (text: string, where: string) => {
    for (const name of hidden) {
      if (new RegExp(`(?<![A-Za-z0-9_])${name}(?![A-Za-z0-9_])`, "i").test(text) && !inDescriptionOnly(name, where)) found.push({ name, where });
    }
  };
  const walk = (value: unknown, where: string) => {
    if (typeof value === "string") search(value, where);
    else if (Array.isArray(value)) value.forEach((v, i) => walk(v, `${where}[${i}]`));
    else if (value && typeof value === "object") {
      for (const [k, v] of Object.entries(value)) {
        const at = where ? `${where}.${k}` : k;
        search(k, `${at} (the key)`);
        walk(v, at);
      }
    }
  };
  const json = parsed(body);
  if (json !== undefined && typeof json === "object") walk(json, "");
  else search(body, "the response body");
  return found;
}

/** How a listing differs from exactly the expected tables and columns, in its text and in its structured content. */
function listingProblems(answer: Answer, expected: typeof GRANTED): string[] {
  if (!("text" in answer) || answer.isError) return [`list_tables did not list: ${JSON.stringify(answer)}`];
  const want = expected.map(shown).sort();
  const problems: string[] = [];
  for (const [form, value] of [["text", parsed(answer.text[0] ?? "")], ["structured content", answer.structured]] as const) {
    const listing = value as { tables?: { schema: string; table: string; columns: { name: string }[] }[]; complete?: boolean } | null | undefined;
    if (!Array.isArray(listing?.tables)) {
      problems.push(`the listing's ${form} holds no tables`);
      continue;
    }
    const got = listing.tables.map((t) => shown({ ...t, columns: t.columns.map((c) => c.name) })).sort();
    for (const t of got.filter((g, i) => (!want.includes(g) && !OPTIONAL.includes(g)) || got.indexOf(g) !== i)) problems.push(`the listing's ${form} should not hold ${t}`);
    for (const t of want.filter((w) => !got.includes(w))) problems.push(`the listing's ${form} lacks ${t}`);
    if (listing.complete !== true) problems.push(`the listing's ${form} is not complete`);
  }
  return problems;
}

/** Tables a test Database may also hold, which the listing need not. */
const OPTIONAL = [TIER_TABLE, FOREIGN_KEY_TABLE].map((t) => shown(t));

/** Whether a listing's structured content holds a table, with exactly its columns. */
function holds(answer: Answer, table: typeof GRANTED[number]): boolean {
  const tables = "structured" in answer ? (answer.structured as { tables?: { schema: string; table: string; columns: { name: string }[] }[] } | null)?.tables : undefined;
  return (tables ?? []).some((t) => shown({ ...t, columns: t.columns.map((c) => c.name) }) === shown(table));
}

/** A table as the listing check compares it. */
function shown(t: { schema: string; table: string; columns: string[] }): string {
  return `${t.schema}.${t.table} (${[...t.columns].sort().join(", ")})`;
}
