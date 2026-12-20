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
  duration_ms: (v) => typeof v === "number",
  shortened: (v) => typeof v === "boolean",
};
export const RECORD_FIELDS = [...Object.keys(WHOLE), "submitted_sql"];

/** An exported file's text, whichever encoding the shell that saved it used. */
export function decode(bytes: Uint8Array): string {
  const encoding = bytes[0] === 0xff && bytes[1] === 0xfe ? "utf-16le" : "utf-8";
  return new TextDecoder(encoding).decode(bytes);
}

const parsed = (text: string): unknown => {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
};

/** The rows or events of an export: Log Analytics gives a list, and Cloudflare's API wraps one. */
function itemsOf(file: unknown): unknown[] {
  if (Array.isArray(file)) return file;
  const result = isObject(file) && isObject(file.result) ? file.result : file;
  const events = isObject(result) && isObject(result.events) ? result.events.events : undefined;
  if (Array.isArray(events)) return events;
  throw new Error("the records file is neither Log Analytics rows nor Workers Logs events");
}

/** What the Server logged in one row or event; undefined when the Host wrote the event itself. */
function loggedIn(item: unknown): { line: unknown; cut: boolean } | undefined {
  if (isObject(item) && isString(item.Log_s)) return { line: parsed(item.Log_s as string), cut: false };
  if (isObject(item) && isObject(item.$metadata) && "source" in item) {
    // Cloudflare adds an event of its own for each request.
    if (item.$metadata.type !== "cf-worker") return undefined;
    const cut = isObject(item.$workers) && item.$workers.truncated === true;
    return { line: isString(item.source) ? parsed(item.source as string) : item.source, cut };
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
      const wrong = Object.keys(WHOLE).filter((field) => !WHOLE[field]!(line[field]));
      if (cut || wrong.length > 0) broken.push(`entry ${i + 1} is not a whole record: ${cut ? "the Host cut it" : `missing or malformed ${wrong.join(", ")}`}`);
      else records.push(line as KeptRecord);
    }
  });
  return { records, broken };
}
