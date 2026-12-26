import { QUERY } from "../../src/tools/query.js";
import { parsed } from "./startup.js";

/** Reads Audit records out of what each Host exports (S-009 spec, The audit check). */

/** One Audit record as the Host kept it, known to have every field but not yet to be right. */
export type KeptRecord = {
  ts: string;
  id: string;
  deployment: string;
  staff: Record<string, unknown>;
  request_text: string | null;
  tool: string;
  inputs: Record<string, unknown>;
  statements: Record<string, unknown>[];
  submitted_sql?: unknown;
  outcome: Record<string, unknown>;
} & Record<string, unknown>;

const isObject = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === "object" && !Array.isArray(v);
const isString = (v: unknown) => typeof v === "string";
const isNumber = (v: unknown) => typeof v === "number";
const isBoolean = (v: unknown) => typeof v === "boolean";

/** Every field a whole record has, and whether a value is of its type. */
const WHOLE: Record<string, (v: unknown) => boolean> = {
  type: (v) => v === "audit",
  v: (v) => v === 1,
  ts: (v) => isString(v) && !Number.isNaN(Date.parse(v as string)),
  id: isString,
  deployment: isString,
  staff: isObject,
  request_text: (v) => v === null || isString(v),
  tool: isString,
  inputs: isObject,
  conversation_objs: Array.isArray,
  statements: (v) => Array.isArray(v) && v.every(isObject),
  outcome: isObject,
  duration_ms: isNumber,
  shortened: isBoolean,
};
export const RECORD_FIELDS = [...Object.keys(WHOLE), "submitted_sql"];

type Fields = Record<string, (v: unknown) => boolean>;
const FAILED_WITH = { reason_class: isString, reason: isString };
/** What each kind of outcome holds besides its kind. */
const OUTCOMES = new Map<unknown, Fields>([["ok", { row_count: isNumber, cut_short: isBoolean }], ["refusal", FAILED_WITH], ["database_error", FAILED_WITH]]);
/** Every field within a record that the data model lists, and whether a value is of its kind: a row can sit in a known field as well as in a new one. */
export const FIELDS = {
  staff: { sub: isString, name: isString, iss: isString },
  statements: { sql: isString, rows: isNumber, ms: isNumber },
  outcome: Object.assign({ kind: (v: unknown) => OUTCOMES.has(v) }, ...OUTCOMES.values()) as Fields,
  // `table`, `rows` and `keys` are the Change tools' inputs.
  inputs: { schema: (v: unknown) => v === null || typeof v !== "object", table: isString, rows: Array.isArray, keys: Array.isArray },
} satisfies Record<string, Fields>;

/** The fields a record of this kind has that this one lost. Those of `staff` have a check of their own. */
function lostFields(r: KeptRecord): string[] {
  const lost = (value: Record<string, unknown>, fields: Fields, at: string) => Object.keys(fields).filter((f) => value[f] === undefined || value[f] === null || value[f] === "").map((f) => at + f);
  const { kind, reason_class } = r.outcome;
  const fields = [...lost(r.outcome, { kind: FIELDS.outcome.kind!, ...OUTCOMES.get(kind) }, "outcome."), ...r.statements.flatMap((s) => lost(s, FIELDS.statements, "statements."))];
  // A query's SQL is its Statement or, when it was never sent, the SQL as submitted. Only one sent without any has none.
  if (r.tool === QUERY && r.statements.length === 0) {
    if (kind === "ok") fields.push("statements");
    else if (!r.submitted_sql && reason_class !== "invalid_input") fields.push("statements or submitted_sql");
  }
  return [...new Set(fields)];
}

/** An exported file's text, whichever encoding the shell that saved it used. */
export function decode(bytes: Uint8Array): string {
  const encoding = bytes[0] === 0xff && bytes[1] === 0xfe ? "utf-16le" : "utf-8";
  return new TextDecoder(encoding).decode(bytes);
}

/** The rows or events of an export: Log Analytics gives a list, and Cloudflare's API wraps one. */
function itemsOf(file: unknown): unknown[] {
  if (Array.isArray(file)) return file;
  const result = isObject(file) && isObject(file.result) ? file.result : file;
  const events = isObject(result) && isObject(result.events) ? result.events.events : undefined;
  if (Array.isArray(events)) return events;
  throw new Error("the records file is neither Log Analytics rows nor Workers Logs events");
}

/** What an empty field is. Workers Logs leaves such a field out of a record it splits, and the Server always writes it, so one missing there is empty. */
const EMPTY: Record<string, () => unknown> = { request_text: () => null, inputs: () => ({}), conversation_objs: () => [], statements: () => [] };
const withEmptyFields = (line: unknown) =>
  isObject(line) && line.type === "audit" ? { ...Object.fromEntries(Object.entries(EMPTY).map(([field, empty]) => [field, empty()])), ...line } : line;

/** What the Server logged in one row or event; undefined when the Host wrote the event itself. */
function loggedIn(item: unknown): { line: unknown; cut: boolean } | undefined {
  if (isObject(item) && isString(item.Log_s)) return { line: parsed(item.Log_s as string), cut: false };
  if (isObject(item) && isObject(item.$metadata) && "source" in item) {
    // Cloudflare adds an event of its own for each request.
    if (item.$metadata.type !== "cf-worker") return undefined;
    const cut = isObject(item.$workers) && item.$workers.truncated === true;
    // A record kept as one line of text was not split, so nothing was left out of it.
    return { line: isString(item.source) ? parsed(item.source as string) : withEmptyFields(item.source), cut };
  }
  throw new Error("the records file holds an entry that is neither a Log Analytics row nor a Workers Logs event");
}

/** Every Audit record in an export, and each line that is not a whole one. Operational lines are passed over. */
export function readRecords(text: string): { records: KeptRecord[]; broken: string[] } {
  const file = parsed(text);
  if (file === undefined) throw new Error("the records file is not JSON");
  const records: KeptRecord[] = [];
  const broken: string[] = [];
  itemsOf(file).forEach((item, i) => {
    const logged = loggedIn(item);
    if (!logged) return;
    const { line, cut } = logged;
    if (isObject(line) && line.type === "op") return;
    if (!isObject(line)) broken.push(`entry ${i + 1} is not a whole record: it may be part of one the Host split`);
    else {
      const malformed = Object.keys(WHOLE).filter((field) => !WHOLE[field]!(line[field]));
      const wrong = malformed.length > 0 ? malformed : lostFields(line as KeptRecord);
      if (cut || wrong.length > 0) broken.push(`entry ${i + 1} is not a whole record: ${cut ? "the Host cut it" : `missing or malformed ${wrong.join(", ")}`}`);
      else records.push(line as KeptRecord);
    }
  });
  return { records, broken };
}
