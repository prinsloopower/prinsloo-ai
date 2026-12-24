import type { VisibleObjects } from "../visibility.js";

/** Agent-written query text is accepted up to this many bytes, on every Engine. */
export const QUERY_MAX_BYTES = 64 * 1024;

/** A text's length in UTF-8 bytes, which the size step counts. */
export const utf8Length = (s: string) => new TextEncoder().encode(s).length;

/**
 * Whether the Database account can reach every table at once: itself, through any
 * role it is a member of (with or without inherited rights), or through the session it connected as.
 */
export interface AccountFlags {
  superuser: boolean;
  bypassRls: boolean;
  readAllData: boolean;
  writeAllData: boolean;
  createRole: boolean;
  /** MS SQL Server only: the account holds something outside the read-only tier's closed list. */
  unlisted: boolean;
}

/** One column of a user table the account can reach, and whether SELECT on it is granted. */
export interface CatalogRow {
  schema: string;
  table: string;
  column: string;
  type: string;
  granted: boolean;
  /** False when the type reaches a `reg*` type or a composite at any depth. */
  readable: boolean;
  /** Part of the table's primary key, which the tools that change rows find rows by. */
  key?: boolean;
}

export interface Catalog {
  flags: AccountFlags;
  rows: CatalogRow[];
}

/**
 * Why the size and structural steps refused an Agent-written query. Each case maps to one of
 * the fixed Refusal sentences, and to the Refusal class the Audit record logs (`hidden` → `hidden_object`,
 * every other case → `query_check`), in `tools/query.ts`.
 */
export type RefusalCase =
  | "too_long"
  | "not_parsed"
  | "not_select"
  | "unsupported"
  | "unqualified"
  | "star"
  | "unreadable_type"
  | "unnamed_output"
  | "hidden";

/** What the size and structural steps decided; the plan layer still runs after a pass. */
export type StructureCheckResult = { ok: true; tables: NamedTable[] } | { ok: false; refusal: RefusalCase };

/** An Engine's own half of the Query check and of Redaction: the parts that read its SQL dialect. */
export interface QueryEngine {
  /** The name of the Engine's SQL dialect, as the Agent's sentences give it: "PostgreSQL", "T-SQL". */
  readonly name: string;
  checkStructure(sql: string, visible: VisibleObjects): StructureCheckResult;
  /** The SQL an Audit record keeps: redacted when `on`, as submitted otherwise. */
  redact(sql: string, on: boolean): string;
}

/** A table an Agent-written query names, as the Query check found it. */
export interface NamedTable {
  schema: string;
  table: string;
}

/** An Agent-written query that ran: at most the Row limit of rows, and whether more matched. */
export interface QueryRun {
  columns: { name: string; type: string }[];
  rows: unknown[][];
  cutShort: boolean;
  /** From the cursor's declaration to its last fetch. */
  ms: number;
}

/**
 * How an Agent-written query ended in the Engine adapter:
 * - `ok`: it ran;
 * - `plan_refused`: the plan layer refused it, so it was never sent. `unaccounted` marks a
 *   relation the plan reads that no named table accounts for;
 * - `error`: the Database failed it. `sent` says whether the query itself had been sent.
 */
export type QueryOutcome =
  | { kind: "ok"; run: QueryRun }
  | { kind: "plan_refused"; unaccounted: boolean; code?: string }
  | { kind: "error"; error: unknown; sent: boolean; ms: number };

/** What the Server asks of a Database: one interface per Engine. */
export interface Database {
  ping(): Promise<void>;
  accountFlags(): Promise<AccountFlags>;
  catalog(): Promise<Catalog>;
  /** Plans, then runs, an Agent-written query that has passed the structural layer. */
  query(sql: string, named: NamedTable[], rowLimit: number): Promise<QueryOutcome>;
  /** Sends a write tool's Statements, one per row, in one transaction that commits or rolls back whole. */
  change(change: Change): Promise<ChangeOutcome>;
}

/** Database error classes. */
export type ReasonClass = "connection" | "timeout" | "permission" | "constraint" | "other";

/**
 * One row of a change a write tool asks for: `set` holds the columns to insert or update with
 * their values, `key` the key columns that find the row for an update or delete.
 */
export interface ChangeRow {
  set: [string, unknown][];
  key: [string, unknown][];
}

/** The rows one write Tool call changes in one Visible table, after its names were checked. */
export interface Change {
  kind: "insert" | "update" | "delete";
  schema: string;
  table: string;
  rows: ChangeRow[];
}

/** A Statement a change sent: its parameterised SQL, which carries no value, the rows it changed, and its time. */
export interface ChangeStatement {
  sql: string;
  rows: number;
  ms: number;
}

/**
 * How a change ended: `ok`, committed, with the rows each Statement changed; or `error`, rolled
 * back whole, with every Statement sent before and including the one that failed.
 */
export type ChangeOutcome = { kind: "ok"; counts: number[]; statements: ChangeStatement[] } | { kind: "error"; error: unknown; statements: ChangeStatement[] };

/**
 * One Statement per row, the Engine quoting each identifier and naming each parameter its own way.
 * Values are never part of the text.
 */
export function changeStatements(change: Change, quote: (name: string) => string, param: (n: number) => string): { sql: string; values: unknown[] }[] {
  const target = `${quote(change.schema)}.${quote(change.table)}`;
  return change.rows.map((row) => {
    const values: unknown[] = [];
    const next = (v: unknown) => {
      values.push(v);
      return param(values.length);
    };
    const where = () => row.key.map(([c, v]) => `${quote(c)} = ${next(v)}`).join(" AND ");
    if (change.kind === "insert") {
      const columns = row.set.map(([c]) => quote(c)).join(", ");
      const params = row.set.map(([, v]) => next(v)).join(", ");
      return { sql: `INSERT INTO ${target} (${columns}) VALUES (${params})`, values };
    }
    if (change.kind === "update") {
      const set = row.set.map(([c, v]) => `${quote(c)} = ${next(v)}`).join(", ");
      return { sql: `UPDATE ${target} SET ${set} WHERE ${where()}`, values };
    }
    return { sql: `DELETE FROM ${target} WHERE ${where()}`, values };
  });
}
