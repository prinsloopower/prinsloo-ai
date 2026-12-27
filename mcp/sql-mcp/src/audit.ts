import type { ReasonClass } from "./engine/database.js";
import type { Staff } from "./signin/broker.js";

/** Request text is accepted, and kept, up to this length. */
export const REQUEST_TEXT_MAX = 4000;
/** A string input is kept up to this length; schema names are never longer. */
const INPUT_MAX = 128;

/** A Refusal's class in the Audit record; fixed for both Engines. */
export type RefusalClass = "hidden_object" | "query_check" | "tier" | "boundary" | "invalid_input" | "unsafe_account";

export type Outcome =
  | { kind: "ok"; row_count: number; cut_short: boolean }
  | { kind: "refusal"; reason_class: RefusalClass; reason: string }
  | { kind: "database_error"; reason_class: ReasonClass; reason: string };

/** One Statement a Tool call sent, as its Audit record keeps it. */
export interface StatementRecord {
  /** Already redacted when Redaction is on. */
  sql: string;
  rows: number;
  ms: number;
}

/** What the Audit logger is given for one Tool call; it writes the Audit record from it. */
export interface AuditRecord {
  id: string;
  started: number;
  ended: number;
  deployment: string;
  staff: Staff;
  /** As received; anything that is not a string is recorded as null. */
  requestText: unknown;
  tool: string;
  inputs: Record<string, unknown>;
  outcome: Outcome;
  /** Every Statement the Tool call sent; Server statements are not among them. */
  statements?: StatementRecord[];
  /** An Agent-written query's SQL when it was not sent: refused, or ended before sending. Already redacted when Redaction is on. */
  submittedSql?: string;
}

/** Logged SQL that is kept by its length only: what Redaction writes when it cannot vouch for the text. */
export const unparsedSql = (sql: string) => `<unparsed: ${sql.length} chars>`;

/** An Audit record's line stays within this many bytes. */
const LINE_MAX = 64 * 1024;
const CUT = "…[cut]";
const bytes = (s: string) => new TextEncoder().encode(s).length;

/**
 * Writes one Audit record per Tool call to standard output, which the Host log facility keeps.
 * It never holds result rows, tokens or the Allow-list itself.
 */
export function writeAudit(record: AuditRecord): void {
  let requestText = typeof record.requestText === "string" ? record.requestText : null;
  let shortened = false;
  if (requestText !== null && requestText.length > REQUEST_TEXT_MAX) {
    requestText = `${requestText.slice(0, REQUEST_TEXT_MAX)}${CUT}`;
    shortened = true;
  }
  // Inputs as received: strings bounded, numbers and booleans as they are. A Change tool's rows keep each
  // name bounded and each value whole, until the record is over the line cap: see below.
  const bound = (name: string) => {
    shortened ||= name.length > INPUT_MAX;
    return name.length > INPUT_MAX ? `${name.slice(0, INPUT_MAX)}${CUT}` : name;
  };
  const copy = (v: unknown): unknown =>
    Array.isArray(v) ? v.map(copy) : v !== null && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [bound(k), copy(x)])) : v;
  const inputs: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(record.inputs)) {
    if (typeof value === "string") {
      inputs[key] = bound(value);
    } else if (typeof value === "number" || typeof value === "boolean") {
      inputs[key] = value;
    } else if (value !== null && typeof value === "object") {
      inputs[key] = copy(value);
    }
  }
  const statements = (record.statements ?? []).map((s) => ({ ...s }));
  let submittedSql = record.submittedSql;
  const build = () =>
    JSON.stringify({
      type: "audit",
      v: 1,
      ts: new Date(record.started).toISOString(),
      id: record.id,
      deployment: record.deployment,
      staff: { sub: record.staff.sub, name: record.staff.name, iss: record.staff.iss },
      request_text: requestText,
      tool: record.tool,
      inputs,
      conversation_objs: [],
      statements,
      ...(submittedSql === undefined ? {} : { submitted_sql: submittedSql }),
      outcome: record.outcome,
      duration_ms: Math.max(0, record.ended - record.started),
      shortened,
    });
  // Over the line cap, the longest strings are cut first: every SQL string and input value longer than one
  // limit is cut to it, the limit being the longest that lets the record fit, or nothing but the marker.
  const values: { text: string; set: (v: string) => void }[] = [];
  const collect = (holder: Record<string, unknown> | unknown[], depth: number) => {
    for (const [k, v] of Object.entries(holder)) {
      if (typeof v === "string" && depth > 0) values.push({ text: v, set: (s: string) => ((holder as Record<string, unknown>)[k] = s) });
      else if (v !== null && typeof v === "object") collect(v as Record<string, unknown>, depth + 1);
    }
  };
  collect(inputs, 0);
  const cuttable = [
    ...statements.map((s) => ({ text: s.sql, set: (v: string) => (s.sql = v) })),
    ...(submittedSql === undefined ? [] : [{ text: submittedSql, set: (v: string) => (submittedSql = v) }]),
    ...values,
  ];
  let line = build();
  const excess = () => bytes(line) - LINE_MAX;
  if (excess() > 0 && cuttable.some((s) => s.text.length > CUT.length)) {
    shortened = true;
    const lengths = cuttable.map((s) => s.text.length).sort((a, b) => b - a);
    // Cutting a string to the limit saves at least its length past the limit, less 2 bytes for the marker's "…".
    // So the limit comes from the lengths in one pass, and serialising the record again only confirms it.
    const limitFor = (over: number) => {
      let total = 0;
      for (let k = 1; k <= lengths.length; k++) {
        total += lengths[k - 1]!;
        const limit = Math.floor((total - over) / k) - 2;
        if (limit >= Math.max(lengths[k] ?? 0, CUT.length)) return Math.min(limit, lengths[k - 1]! - 1);
      }
      return CUT.length;
    };
    const cutTo = (limit: number) => {
      for (const s of cuttable) s.set(s.text.length > limit ? s.text.slice(0, limit - CUT.length) + CUT : s.text);
      line = build();
    };
    let limit = limitFor(excess());
    cutTo(limit);
    while (excess() > 0 && limit > CUT.length) {
      limit = Math.max(CUT.length, limit - Math.ceil(excess() / lengths.filter((n) => n > limit).length));
      cutTo(limit);
    }
  }
  // Names and numbers are never cut, so a wide call can stay over the cap: its last rows or keys are then left out,
  // whole, and counted in one marker that ends the list, longest list first. The outcome and the Statements stay.
  for (const list of Object.values(inputs).filter((v): v is unknown[] => Array.isArray(v)).sort((a, b) => b.length - a.length)) {
    if (excess() <= 0) break;
    shortened = true;
    const all = list.slice();
    const sizes = all.map((item) => bytes(JSON.stringify(item)) + 1);
    const marker = (n: number) => `…[cut: ${n} more]`;
    const keep = (n: number) => {
      list.splice(0, list.length, ...all.slice(0, n), marker(all.length - n));
      line = build();
    };
    // Each row left out saves its own bytes and its comma; the marker costs its own.
    let kept = all.length;
    let saved = 0;
    const over = excess();
    while (kept > 0 && saved - bytes(JSON.stringify(marker(all.length - kept))) - 1 < over) saved += sizes[--kept]!;
    keep(kept);
    while (excess() > 0 && kept > 0) keep(--kept);
  }
  console.log(line);
}

/** Every message about a refused or failed Tool call names its Audit record. */
export function withReference(sentence: string, id: string): string {
  return `${sentence} (reference ${id})`;
}
