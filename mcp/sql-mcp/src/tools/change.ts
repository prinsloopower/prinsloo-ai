import { tierAllows, type Boundary, type PermissionTier } from "../config.js";
import type { Catalog, Change, ChangeRow, Database, ReasonClass } from "../engine/database.js";
import { visibleKey, visibleObjects, writable } from "../visibility.js";
import { answerDatabaseError, answerRefusal, isRequestText, REQUEST_TEXT_REFUSAL, type ToolAnswer } from "./answer.js";

/** The three Change tools: the Typed tools that change rows, and the change each needs its tier to allow. */
export const INSERT_ROWS = "insert_rows";
export const UPDATE_ROWS = "update_rows";
export const DELETE_ROWS = "delete_rows";

export type ChangeTool = typeof INSERT_ROWS | typeof UPDATE_ROWS | typeof DELETE_ROWS;

export const CHANGE_TOOLS: readonly ChangeTool[] = [INSERT_ROWS, UPDATE_ROWS, DELETE_ROWS];

const TIER_CHANGE: Record<ChangeTool, "write" | "delete"> = { insert_rows: "write", update_rows: "write", delete_rows: "delete" };

/** The most rows one Tool call may change. */
export const ROWS_MAX = 100;
/** The longest schema, table or column name accepted. */
export const NAME_MAX = 128;

const SHARED =
  " Pass request_text: the Staff member's request in their own words; schema and table, as list_tables gives them. " +
  "Values are JSON strings, numbers, booleans or null; send a whole number beyond 2^53-1, or a fraction with more than 15 significant digits, as a string. " +
  "All rows change together or none do. Nothing can be undone.";

/** Static: names no Object, so the tool list can never reveal one. */
export const CHANGE_DESCRIPTION: Record<ChangeTool, string> = {
  insert_rows: `Adds rows to a table you may see. Pass rows: 1–${ROWS_MAX} objects, each mapping column names to values.` + SHARED,
  update_rows:
    `Changes rows found by their key, the columns list_tables marks "key": true. Pass rows: 1–${ROWS_MAX} objects {key, set}, ` +
    "where key maps every key column to its value and set maps the columns to change to their new values." + SHARED,
  delete_rows: `Deletes rows found by their key, the columns list_tables marks "key": true. Pass keys: 1–${ROWS_MAX} objects, each mapping every key column to its value.` + SHARED,
};

/** The rows input each tool takes. */
export const ROWS_INPUT: Record<ChangeTool, "rows" | "keys"> = { insert_rows: "rows", update_rows: "rows", delete_rows: "keys" };

/** Whether the Deployment's tier offers this tool. */
export const offered = (tool: ChangeTool, tier: PermissionTier) => tierAllows(tier, TIER_CHANGE[tool]);

const KIND: Record<ChangeTool, Change["kind"]> = { insert_rows: "insert", update_rows: "update", delete_rows: "delete" };

const refused = (why: string) => ({ ok: false as const, sentence: `The request was not accepted: ${why}` });

/** The Agent's sentence for a Change tool its Deployment's tier does not offer; the tier run checks for it. */
export const ABOVE_TIER = "This Deployment does not allow changes of this kind.";

/** The same sentence for a Hidden table or column as for one that does not exist. */
export const HIDDEN_SENTENCE = "The request was not accepted: it names a table or column that is not available to you. Use list_tables to see what you may change.";

/** One sentence for a table without a primary key and for one whose key has a column the Agent cannot see. */
export const NO_KEY_SENTENCE = "This table has no key the tool can use.";

const isName = (v: unknown): v is string => typeof v === "string" && v.length >= 1 && v.length <= NAME_MAX;
/** A plain object: not null, and not an array. */
export const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** The significant digits of a number's shortest form. */
function significantDigits(n: number): number {
  const mantissa = Math.abs(n).toExponential().split("e")[0]!;
  return mantissa.replace(".", "").length;
}

/** A value a JSON parse holds exactly: a string, boolean, null, or a number within the limits. */
function valueProblem(v: unknown): string | undefined {
  if (v === null || typeof v === "string" || typeof v === "boolean") return undefined;
  if (typeof v === "number") {
    if (!Number.isFinite(v)) return "is not a finite number";
    if (Number.isInteger(v) ? Math.abs(v) > Number.MAX_SAFE_INTEGER : significantDigits(v) > 15) {
      return "is a number that cannot be passed exactly: send it as a string";
    }
    return undefined;
  }
  return "must be a string, number, boolean or null";
}

/** One map of column names to values, checked: where it sits is named in the sentence, the column never is. */
function columnsOf(v: unknown, where: string): { ok: true; pairs: [string, unknown][] } | { ok: false; sentence: string } {
  if (!isObject(v) || Object.keys(v).length === 0) return refused(`${where} must be an object naming at least one column.`);
  const pairs = Object.entries(v);
  for (const [name, value] of pairs) {
    if (!isName(name)) return refused(`${where} names a column that is empty or longer than ${NAME_MAX} characters.`);
    const problem = valueProblem(value);
    if (problem) return refused(`a value in ${where} ${problem}.`);
  }
  return { ok: true, pairs };
}

export type ValidatedChange = { ok: true; change: Change } | { ok: false; sentence: string };

/** Checked by the tool itself, not the SDK, so a bad value is still a Tool call with an Audit record. Needs no Database. */
export function validateChange(tool: ChangeTool, args: Record<string, unknown>): ValidatedChange {
  if (!isRequestText(args.request_text)) return { ok: false, sentence: REQUEST_TEXT_REFUSAL };
  const { schema, table } = args;
  if (!isName(schema)) return refused(`schema must be 1–${NAME_MAX} characters.`);
  if (!isName(table)) return refused(`table must be 1–${NAME_MAX} characters.`);
  const input = ROWS_INPUT[tool];
  const list = args[input];
  if (!Array.isArray(list) || list.length < 1 || list.length > ROWS_MAX) return refused(`${input} must be a list of 1–${ROWS_MAX} items.`);
  const rows: ChangeRow[] = [];
  for (const [i, item] of list.entries()) {
    const where = `${input}[${i}]`;
    if (tool === INSERT_ROWS) {
      const set = columnsOf(item, where);
      if (!set.ok) return set;
      rows.push({ set: set.pairs, key: [] });
    } else if (tool === UPDATE_ROWS) {
      if (!isObject(item) || Object.keys(item).sort().join() !== "key,set") return refused(`${where} must be an object with exactly key and set.`);
      const key = columnsOf(item.key, `${where}.key`);
      if (!key.ok) return key;
      const set = columnsOf(item.set, `${where}.set`);
      if (!set.ok) return set;
      rows.push({ set: set.pairs, key: key.pairs });
    } else {
      const key = columnsOf(item, where);
      if (!key.ok) return key;
      rows.push({ set: [], key: key.pairs });
    }
  }
  return { ok: true, change: { kind: KIND[tool], schema, table, rows } };
}

export interface ChangeContext {
  database: Database;
  boundary?: Boundary;
  classify: (error: unknown) => ReasonClass;
  id: string;
}

/** One change Tool call once its inputs are valid: checked against the Visible objects, then sent in one transaction. */
export async function answerChange(tool: ChangeTool, change: Change, catalog: Catalog, ctx: ChangeContext): Promise<ToolAnswer> {
  const visible = visibleObjects(catalog, ctx.boundary).tables.get(visibleKey(change.schema, change.table));
  if (!visible) return answerRefusal("hidden_object", HIDDEN_SENTENCE, ctx.id);
  for (const row of change.rows) {
    for (const [name] of [...row.set, ...row.key]) {
      const column = visible.columns.get(name);
      if (!column) return answerRefusal("hidden_object", HIDDEN_SENTENCE, ctx.id);
      if (!writable(column)) return answerRefusal("invalid_input", "This column cannot be written through this tool.", ctx.id);
    }
  }
  if (tool !== INSERT_ROWS) {
    // The same sentence for a table with no primary key as for one whose key has a Hidden column.
    if (!visible.key) return answerRefusal("invalid_input", NO_KEY_SENTENCE, ctx.id);
    const wanted = [...visible.key].sort().join("\u0000");
    for (const row of change.rows) {
      if (row.key.map(([c]) => c).sort().join("\u0000") !== wanted) {
        return answerRefusal("invalid_input", `The request was not accepted: each key must name exactly the table's key columns: ${visible.key.join(", ")}.`, ctx.id);
      }
    }
  }
  const outcome = await ctx.database.change(change);
  if (outcome.kind === "error") return { ...answerDatabaseError(ctx.classify(outcome.error), ctx.id), statements: outcome.statements };
  // One Statement per row, so each row's count is its Statement's.
  const counts = outcome.statements.map((s) => s.rows);
  const changed = counts.reduce((a, b) => a + b, 0);
  // A key that matched no row is not an error: its index is listed.
  const notFound = counts.flatMap((n, i) => (n === 0 ? [i] : []));
  const body = tool === INSERT_ROWS ? { inserted: changed } : tool === UPDATE_ROWS ? { updated: changed, not_found: notFound } : { deleted: changed, not_found: notFound };
  return {
    result: { content: [{ type: "text", text: JSON.stringify(body) }], structuredContent: body },
    outcome: { kind: "ok", row_count: changed, cut_short: false },
    statements: outcome.statements,
  };
}

/** What Redaction writes in place of every value a Change tool was given. */
export const REDACTED = "<redacted>";

/** How deep an Audit record follows a Change tool's inputs: rows, then a row's key or set, then its columns. */
const INPUT_DEPTH = 3;

/**
 * What a change Tool call's Audit record keeps of its inputs: the schema, the table and every column
 * name as given, and each value, or `<redacted>` in its place when Redaction is on. A malformed input
 * is kept the same way, so a refused call's values are redacted too.
 */
export function changeInputs(tool: ChangeTool, args: Record<string, unknown>, redaction: boolean): Record<string, unknown> {
  const walk = (v: unknown, depth: number): unknown => {
    if (Array.isArray(v)) return depth < INPUT_DEPTH ? v.slice(0, ROWS_MAX + 1).map((x) => walk(x, depth + 1)) : REDACTED;
    if (isObject(v)) return depth < INPUT_DEPTH ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x, depth + 1)])) : REDACTED;
    return redaction ? REDACTED : v;
  };
  const input = ROWS_INPUT[tool];
  return {
    ...(typeof args.schema === "string" ? { schema: args.schema } : {}),
    ...(typeof args.table === "string" ? { table: args.table } : {}),
    ...(input in args ? { [input]: walk(args[input], 0) } : {}),
  };
}
