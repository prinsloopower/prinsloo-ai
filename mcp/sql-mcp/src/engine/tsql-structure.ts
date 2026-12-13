import { QUERY_MAX_BYTES, utf8Length, type NamedTable, type RefusalCase, type StructureCheckResult } from "./database.js";
import { TsqlLexError } from "./tsql-lexer.js";
import { GrammarError, leftmost, NotSelect, parseTsql, TooDeep, type Expr, type QueryExpr, type Select, type SetBody, type Source, type Statement } from "./tsql-parser.js";
import { visibleKey, type VisibleObjects, type VisibleTableInfo } from "../visibility.js";

/**
 * The T-SQL Query check's first two steps: size, then structure. Every Refusal here depends only on
 * the query's text and on what `list_tables` shows: Visible tables and columns, `all_columns` and
 * readability. The plan step runs after it, in `MssqlDatabase.query`.
 */

/** When a query breaks several rules, the first in the spec's Refusals table decides its sentence. */
const RANK: Record<RefusalCase, number> = {
  too_long: 0,
  not_parsed: 1,
  not_select: 2,
  unsupported: 3,
  unqualified: 4,
  star: 5,
  unreadable_type: 6,
  hidden: 7,
  unnamed_output: 8,
};

/** `sys` and `INFORMATION_SCHEMA`, in any letter case SQL Server would resolve them in. */
const TSQL_SYSTEM_SCHEMA = /^(sys|information_schema)$/i;

/** Lower-cases ASCII letters only, so non-ASCII names, which only delimited identifiers hold, match exactly. */
const asciiLower = (s: string) => s.replace(/[A-Z]/g, (c) => c.toLowerCase());

/** The one entry matching a name exactly, else the one matching it in ASCII letter case, else none. */
function match<T>(name: string, candidates: [string, T][]): T | undefined {
  const exact = candidates.filter(([n]) => n === name);
  if (exact.length) return exact.length === 1 ? exact[0]![1] : undefined;
  const folded = candidates.filter(([n]) => asciiLower(n) === asciiLower(name));
  return folded.length === 1 ? folded[0]![1] : undefined;
}

type Rel =
  | { kind: "table"; refname: string; aliased: boolean; schema: string; table: string; info: VisibleTableInfo; reads: number }
  /** A derived table, APPLY, CTE, or a name already refused: its columns are left to SQL Server. */
  | { kind: "other"; refname: string };

class Scope {
  readonly rels: Rel[] = [];
  constructor(
    readonly parent: Scope | undefined,
    readonly ctes: string[] = [],
  ) {}

  isCte(name: string): boolean {
    return this.ctes.some((c) => c === name || asciiLower(c) === asciiLower(name)) || (this.parent?.isCte(name) ?? false);
  }
}

class Walk {
  worst: RefusalCase | undefined;
  readonly named = new Map<string, NamedTable>();
  readonly tableRels: Extract<Rel, { kind: "table" }>[] = [];
  private readonly tables: [string, { schema: string; table: string; info: VisibleTableInfo }][];

  constructor(visible: VisibleObjects) {
    this.tables = [...visible.tables].map(([key, info]) => {
      const [schema, table] = key.split("\u0000") as [string, string];
      return [key, { schema, table, info }];
    });
  }

  flag(refusal: RefusalCase): void {
    if (this.worst === undefined || RANK[refusal] < RANK[this.worst]) this.worst = refusal;
  }

  statement(st: Statement): void {
    const scope = new Scope(undefined);
    for (const cte of st.ctes) {
      // A CTE sees the CTEs before it and itself, for recursion.
      scope.ctes.push(cte.name);
      this.query(cte.query, scope);
    }
    this.query(st.query, scope);
    // SQL Server needs SELECT on the whole table when a query reads none of its columns.
    for (const rel of this.tableRels) if (!rel.info.allReadable && rel.reads === 0) this.flag("star");
  }

  query(q: QueryExpr, parent: Scope): void {
    const scope = this.body(q.body, parent);
    const asNames = leftmost(q.body).items.map((i) => (i.kind === "expr" && i.as ? i.alias : null));
    for (const item of q.orderBy ?? []) {
      if (item.kind === "lit") continue;
      // A bare name that is, as a whole, exactly one explicit AS name of this SELECT: SQL Server resolves it to that output column.
      if (item.kind === "col" && item.parts.length === 1 && asNames.filter((n) => n === item.parts[0]).length === 1) continue;
      this.expr(item, scope);
    }
    for (const limit of q.limits) this.expr(limit, parent);
  }

  /** Walks a query's body, returning the scope its leftmost SELECT's names resolve in. */
  body(body: SetBody, parent: Scope): Scope {
    if (body.kind === "select") return this.select(body.select, parent);
    if (body.kind === "paren") {
      this.query(body.query, parent);
      return new Scope(parent);
    }
    const scope = this.body(body.left, parent);
    this.body(body.right, parent);
    return scope;
  }

  select(s: Select, parent: Scope): Scope {
    const scope = new Scope(parent);
    for (const source of s.from) this.source(source, scope);
    if (s.top) this.expr(s.top, scope);
    for (const item of s.items) {
      if (item.kind === "expr") this.expr(item.expr, scope);
      else if (item.qualifier === null) for (const rel of scope.rels) this.star(rel);
      else {
        const rel = this.qualifier(item.qualifier, scope, false);
        if (rel) this.star(rel);
      }
    }
    for (const e of [s.where, ...s.groupBy, s.having]) if (e) this.expr(e, scope);
    return scope;
  }

  /** `*` and `alias.*` read every column: over a table, each must be Visible and readable (`all_columns`). */
  star(rel: Rel): void {
    if (rel.kind !== "table") return;
    rel.reads++;
    if (!rel.info.allReadable) this.flag("star");
  }

  source(source: Source, scope: Scope): void {
    switch (source.kind) {
      case "join":
        this.source(source.left, scope);
        if (source.lateral && source.right.kind === "derived") {
          // APPLY's right side sees what precedes it in the same FROM.
          this.query(source.right.query, scope);
          scope.rels.push({ kind: "other", refname: source.right.alias });
        } else this.source(source.right, scope);
        if (source.on) this.expr(source.on, scope);
        return;
      case "derived":
        // A derived table sees the outer queries, not its siblings.
        this.query(source.query, scope.parent ?? new Scope(undefined, scope.ctes));
        scope.rels.push({ kind: "other", refname: source.alias });
        return;
      case "opaque":
        if (source.alias !== null) scope.rels.push({ kind: "other", refname: source.alias });
        return;
      case "table":
        this.table(source, scope);
    }
  }

  table(source: Extract<Source, { kind: "table" }>, scope: Scope): void {
    const { parts, alias } = source;
    const refname = alias ?? parts[parts.length - 1]!;
    if (parts.length === 1) {
      if (!scope.isCte(parts[0]!)) this.flag("unqualified");
      scope.rels.push({ kind: "other", refname });
      return;
    }
    if (parts.length > 2) {
      // Three- and four-part names reach other databases and linked servers.
      this.flag("unsupported");
      scope.rels.push({ kind: "other", refname });
      return;
    }
    const [schema, table] = parts as [string, string];
    if (TSQL_SYSTEM_SCHEMA.test(schema)) {
      this.flag("unsupported");
      scope.rels.push({ kind: "other", refname });
      return;
    }
    // Exactly its spelling, else the one Visible table differing only in ASCII letter case.
    const folded = this.tables.filter(([, t]) => asciiLower(t.schema) === asciiLower(schema) && asciiLower(t.table) === asciiLower(table));
    const found = this.tables.find(([key]) => key === visibleKey(schema, table))?.[1] ?? (folded.length === 1 ? folded[0]![1] : undefined);
    if (!found) {
      this.flag("hidden");
      scope.rels.push({ kind: "other", refname });
      return;
    }
    // The plan step compares the plan to the catalog's spelling, not the query's.
    this.named.set(visibleKey(found.schema, found.table), { schema: found.schema, table: found.table });
    const rel = { kind: "table" as const, refname, aliased: alias !== null, schema, table, info: found.info, reads: 0 };
    this.tableRels.push(rel);
    scope.rels.push(rel);
  }

  /** The relation a qualifier names, innermost query outward, as SQL Server resolves a correlated reference. */
  qualifier(parts: string[], scope: Scope, outward = true): Rel | undefined {
    for (let s: Scope | undefined = scope; s; s = outward ? s.parent : undefined) {
      const candidates: [string, Rel][] = [];
      for (const rel of s.rels) {
        if (parts.length === 1) candidates.push([rel.refname, rel]);
        else if (parts.length === 2 && rel.kind === "table" && !rel.aliased) {
          // `schema.table.column` names an unaliased table by both parts.
          if (asciiLower(rel.schema) === asciiLower(parts[0]!)) candidates.push([rel.table, rel]);
        }
      }
      const key = parts[parts.length - 1]!;
      const hits = candidates.filter(([n]) => n === key || asciiLower(n) === asciiLower(key));
      if (hits.length > 1 && match(key, hits) === undefined) {
        this.flag("unsupported");
        return hits[0]![1];
      }
      if (hits.length) return match(key, hits) ?? hits[0]![1];
    }
    return undefined;
  }

  expr(e: Expr, scope: Scope): void {
    switch (e.kind) {
      case "lit":
        return;
      case "sub":
        this.query(e.query, scope);
        return;
      case "group":
        for (const child of e.children) this.expr(child, scope);
        return;
      case "col":
        this.column(e.parts, scope);
    }
  }

  column(parts: string[], scope: Scope): void {
    if (parts.length === 1) {
      // A bare name could resolve to a column SQL Server does not show: refused.
      this.flag("unqualified");
      return;
    }
    if (parts.length > 3) {
      this.flag("unsupported");
      return;
    }
    const rel = this.qualifier(parts.slice(0, -1), scope);
    if (!rel) {
      // Three parts that name no table are a property of a value.
      this.flag(parts.length === 3 ? "unsupported" : "unqualified");
      return;
    }
    if (rel.kind !== "table") return;
    // Every reference counts as reading its table, correlated ones included.
    rel.reads++;
    const name = parts[parts.length - 1]!;
    const column = match(name, [...rel.info.columns]);
    if (!column) this.flag("hidden");
    else if (!column.readable) this.flag("unreadable_type");
  }
}

/** The size and structure steps of the T-SQL Query check. */
export function checkTsqlStructure(sql: string, visible: VisibleObjects): StructureCheckResult {
  if (utf8Length(sql) > QUERY_MAX_BYTES) return { ok: false, refusal: "too_long" };
  let statement: Statement;
  try {
    const parsed = parseTsql(sql);
    if (parsed.unsupported) return { ok: false, refusal: "unsupported" };
    statement = parsed.statement;
  } catch (e) {
    if (e instanceof TsqlLexError || e instanceof GrammarError) return { ok: false, refusal: "not_parsed" };
    if (e instanceof NotSelect) return { ok: false, refusal: "not_select" };
    if (e instanceof TooDeep || e instanceof RangeError) return { ok: false, refusal: "unsupported" };
    throw e;
  }
  const walk = new Walk(visible);
  walk.statement(statement);
  return walk.worst ? { ok: false, refusal: walk.worst } : { ok: true, tables: [...walk.named.values()] };
}
