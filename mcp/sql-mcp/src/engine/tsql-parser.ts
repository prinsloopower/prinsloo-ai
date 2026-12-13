import { lexTsql, type Token } from "./tsql-lexer.js";

/**
 * The T-SQL parser: exactly the supported constructs of MS SQL Server's Query check, and nothing
 * else. It builds only what the structure step and Redaction need: column references, the
 * scopes they resolve in, the tables named, and which numbers Redaction keeps. A construct the
 * grammar recognises but does not support sets `unsupported` and parsing goes on, because a later
 * grammar error decides the query's sentence first.
 */

/** The text is not in the grammar: "not valid T-SQL". */
export class GrammarError extends Error {}
/** The text holds something other than exactly one SELECT: "exactly one SELECT". */
export class NotSelect extends Error {}
/** The text nests deeper than the parser follows. */
export class TooDeep extends Error {}

export type Expr =
  | { kind: "col"; parts: string[] }
  | { kind: "lit"; token?: Token }
  | { kind: "sub"; query: QueryExpr }
  | { kind: "group"; children: Expr[] };

export type SelectItem = { kind: "expr"; expr: Expr; alias: string | null; as: boolean } | { kind: "star"; qualifier: string[] | null };

export type Source =
  | { kind: "table"; parts: string[]; alias: string | null }
  | { kind: "derived"; query: QueryExpr; alias: string }
  /** A refused construct's result, such as a rowset function or a PIVOT: the query is refused anyway. */
  | { kind: "opaque"; alias: string | null }
  | { kind: "join"; left: Source; right: Source; on: Expr | null; lateral: boolean };

export interface Select {
  top: Expr | null;
  items: SelectItem[];
  from: Source[];
  where: Expr | null;
  groupBy: Expr[];
  having: Expr | null;
}

export type SetBody = { kind: "select"; select: Select } | { kind: "set"; left: SetBody; right: SetBody } | { kind: "paren"; query: QueryExpr };

export interface QueryExpr {
  body: SetBody;
  orderBy: Expr[] | null;
  /** OFFSET and FETCH counts. */
  limits: Expr[];
}

export interface Statement {
  ctes: { name: string; query: QueryExpr }[];
  query: QueryExpr;
}

export interface Parsed {
  statement: Statement;
  /** The text uses a construct the grammar recognises and refuses. */
  unsupported: boolean;
  /** Start offsets of the number tokens Redaction keeps: type modifiers, CONVERT styles and ordinals. */
  keep: Set<number>;
  /** Every token of the text, whitespace and comments included. */
  tokens: Token[];
}

/** Statement keywords: a query beginning with one is not a SELECT (the spec's Refusals table). */
const STATEMENT_KEYWORDS = new Set(
  (
    "INSERT UPDATE DELETE MERGE TRUNCATE EXEC EXECUTE DECLARE SET USE WAITFOR REVERT GRANT REVOKE DENY CREATE ALTER DROP BEGIN " +
    "COMMIT ROLLBACK SAVE IF WHILE PRINT RAISERROR THROW GO DBCC BULK BACKUP RESTORE RECEIVE SEND KILL CHECKPOINT OPEN FETCH " +
    "CLOSE DEALLOCATE RECONFIGURE SHUTDOWN READTEXT WRITETEXT UPDATETEXT"
  ).split(" "),
);

/** Keywords that cannot continue a SELECT, so one following a complete SELECT starts another statement. `FETCH` can continue it. */
const ENDS_SELECT = new Set([...STATEMENT_KEYWORDS, "SELECT"].filter((k) => k !== "FETCH"));

/** T-SQL's reserved keywords: never a regular identifier. */
const RESERVED = new Set(
  (
    "ADD ALL ALTER AND ANY AS ASC AUTHORIZATION BACKUP BEGIN BETWEEN BREAK BROWSE BULK BY CASCADE CASE CHECK CHECKPOINT CLOSE " +
    "CLUSTERED COALESCE COLLATE COLUMN COMMIT COMPUTE CONSTRAINT CONTAINS CONTAINSTABLE CONTINUE CONVERT CREATE CROSS CURRENT " +
    "CURRENT_DATE CURRENT_TIME CURRENT_TIMESTAMP CURRENT_USER CURSOR DATABASE DBCC DEALLOCATE DECLARE DEFAULT DELETE DENY DESC " +
    "DISK DISTINCT DISTRIBUTED DOUBLE DROP DUMP ELSE END ERRLVL ESCAPE EXCEPT EXEC EXECUTE EXISTS EXIT EXTERNAL FETCH FILE " +
    "FILLFACTOR FOR FOREIGN FREETEXT FREETEXTTABLE FROM FULL FUNCTION GOTO GRANT GROUP HAVING HOLDLOCK IDENTITY IDENTITY_INSERT " +
    "IDENTITYCOL IF IN INDEX INNER INSERT INTERSECT INTO IS JOIN KEY KILL LEFT LIKE LINENO LOAD MERGE NATIONAL NOCHECK " +
    "NONCLUSTERED NOT NULL NULLIF OF OFF OFFSETS ON OPEN OPENDATASOURCE OPENQUERY OPENROWSET OPENXML OPTION OR ORDER OUTER OVER " +
    "PERCENT PIVOT PLAN PRECISION PRIMARY PRINT PROC PROCEDURE PUBLIC RAISERROR READ READTEXT RECONFIGURE REFERENCES REPLICATION " +
    "RESTORE RESTRICT RETURN REVERT REVOKE RIGHT ROLLBACK ROWCOUNT ROWGUIDCOL RULE SAVE SCHEMA SECURITYAUDIT SELECT " +
    "SEMANTICKEYPHRASETABLE SEMANTICSIMILARITYDETAILSTABLE SEMANTICSIMILARITYTABLE SESSION_USER SET SETUSER SHUTDOWN SOME " +
    "STATISTICS SYSTEM_USER TABLE TABLESAMPLE TEXTSIZE THEN TO TOP TRAN TRANSACTION TRIGGER TRUNCATE TRY_CONVERT TSEQUAL UNION " +
    "UNIQUE UNPIVOT UPDATE UPDATETEXT USE USER VALUES VARYING VIEW WAITFOR WHEN WHERE WHILE WITH WITHIN WRITETEXT"
  ).split(" "),
);

/** Words that may not stand as an alias without `AS`, because they can follow a select item or a table. */
const NOT_ALIAS = new Set([...RESERVED, ...STATEMENT_KEYWORDS, "OFFSET", "APPLY", "WINDOW"]);

/** Reserved words that are still function names when a `(` follows. */
const RESERVED_FUNCTIONS = new Set(["LEFT", "RIGHT", "COALESCE", "NULLIF", "CONTAINS", "FREETEXT", "OPENROWSET", "OPENQUERY", "OPENDATASOURCE", "OPENXML", "TRY_CONVERT"]);

/** Reserved words that are values on their own, none of them supported. */
const NILADIC = new Set(["CURRENT_TIMESTAMP", "CURRENT_USER", "SESSION_USER", "SYSTEM_USER", "USER", "CURRENT_DATE", "CURRENT_TIME", "IDENTITYCOL", "ROWGUIDCOL"]);

const AGGREGATES = new Set("COUNT COUNT_BIG SUM AVG MIN MAX STRING_AGG STDEV STDEVP VAR VARP".split(" "));

/** The supported MS SQL Server functions, `CAST`, `TRY_CAST` and `CONVERT` aside. */
export const FUNCTIONS = new Set(
  (
    "COUNT COUNT_BIG SUM AVG MIN MAX STRING_AGG STDEV STDEVP VAR VARP ROW_NUMBER RANK DENSE_RANK PERCENT_RANK CUME_DIST NTILE LAG " +
    "LEAD FIRST_VALUE LAST_VALUE GETDATE GETUTCDATE SYSDATETIME DATEADD DATEDIFF DATEDIFF_BIG DATEPART DATENAME DATEFROMPARTS " +
    "DATETRUNC EOMONTH YEAR MONTH DAY LOWER UPPER LEN SUBSTRING TRIM LTRIM RTRIM REPLACE CONCAT CONCAT_WS LEFT RIGHT CHARINDEX " +
    "REPLICATE ABS ROUND CEILING FLOOR POWER SQRT SIGN COALESCE NULLIF ISNULL IIF"
  ).split(" "),
);

/** Functions whose first argument is a date part from SQL Server's fixed list, not an expression. */
const DATEPART_FUNCTIONS = new Set(["DATEADD", "DATEDIFF", "DATEDIFF_BIG", "DATEPART", "DATENAME", "DATETRUNC"]);
const DATEPARTS = new Set(
  (
    "year yy yyyy quarter qq q month mm m dayofyear dy y day dd d week wk ww weekday dw w hour hh minute mi n second ss s " +
    "millisecond ms microsecond mcs nanosecond ns iso_week isowk isoww tzoffset tz"
  ).split(" "),
);

/** The types `CAST`, `TRY_CAST` and `CONVERT` may name, and those that take `max`. */
export const CAST_TYPES = new Set(
  (
    "bit tinyint smallint int bigint decimal numeric money smallmoney float real date time datetime datetime2 smalldatetime " +
    "datetimeoffset char varchar nchar nvarchar uniqueidentifier"
  ).split(" "),
);
const MAX_LENGTH_TYPES = new Set(["varchar", "nvarchar"]);
/** The largest type modifier accepted. */
const MAX_MODIFIER = 8000;

/** SQL Server's documented `CONVERT` style codes: 0–14, 20–25, 100–114, 120, 121 and 126–131. */
const STYLES = new Set<number>();
for (const [from, to] of [[0, 14], [20, 25], [100, 114], [120, 121], [126, 131]] as const) for (let s = from; s <= to; s++) STYLES.add(s);

const COMPARISONS = new Set(["=", "<>", "!=", "<", ">", "<=", ">=", "!<", "!>"]);

/** How deep the parser follows nesting; deeper text is refused. */
const MAX_DEPTH = 128;

const upper = (t: Token | undefined) => (t?.kind === "ident" ? t.text.toUpperCase() : undefined);

class Parser {
  i = 0;
  depth = 0;
  unsupported = false;
  readonly keep = new Set<number>();
  constructor(private readonly t: Token[]) {}

  peek(ahead = 0): Token | undefined {
    return this.t[this.i + ahead];
  }
  next(): Token {
    const tok = this.t[this.i++];
    if (!tok) this.fail();
    return tok!;
  }
  done(): boolean {
    return this.i >= this.t.length;
  }

  /** Ends the parse at the current token: another statement when it is one that cannot continue a SELECT, a grammar error otherwise. */
  fail(): never {
    const word = upper(this.peek());
    if (word && ENDS_SELECT.has(word)) throw new NotSelect();
    throw new GrammarError();
  }

  kw(word: string, ahead = 0): boolean {
    return upper(this.peek(ahead)) === word;
  }
  eatKw(word: string): boolean {
    if (!this.kw(word)) return false;
    this.i++;
    return true;
  }
  expectKw(...words: string[]): void {
    if (!words.some((w) => this.kw(w))) this.fail();
    this.i++;
  }
  punct(p: string, ahead = 0): boolean {
    const tok = this.peek(ahead);
    return tok?.kind === "punct" && tok.text === p;
  }
  eatPunct(p: string): boolean {
    if (!this.punct(p)) return false;
    this.i++;
    return true;
  }
  expectPunct(p: string): void {
    if (!this.eatPunct(p)) this.fail();
  }
  op(o: string, ahead = 0): boolean {
    const tok = this.peek(ahead);
    return tok?.kind === "op" && tok.text === o;
  }
  refused(text?: string, ahead = 0): boolean {
    const tok = this.peek(ahead);
    return tok?.kind === "refused" && (text === undefined || tok.text === text);
  }

  enter(): void {
    if (++this.depth > MAX_DEPTH) throw new TooDeep();
  }
  leave(): void {
    this.depth--;
  }

  /** Whether a token can be a name: a delimited identifier, or a regular one that is not reserved. */
  isName(tok: Token | undefined): boolean {
    return tok?.kind === "qident" || (tok?.kind === "ident" && !RESERVED.has(tok.text.toUpperCase()));
  }
  name(): string {
    const tok = this.peek();
    if (!this.isName(tok)) this.fail();
    this.i++;
    return tok!.value!;
  }
  /** An optional alias: after `AS`, any name; without it, a name that cannot be taken for what follows. */
  alias(): { alias: string | null; as: boolean } {
    if (this.eatKw("AS")) return { alias: this.name(), as: true };
    const tok = this.peek();
    if (tok?.kind === "qident" || (tok?.kind === "ident" && !NOT_ALIAS.has(tok.text.toUpperCase()))) {
      this.i++;
      return { alias: tok.value!, as: false };
    }
    return { alias: null, as: false };
  }

  /** Consumes a parenthesised run whatever it holds, for refused constructs whose insides do not matter. */
  skipParens(): void {
    this.expectPunct("(");
    let depth = 1;
    while (depth > 0) {
      const tok = this.next();
      if (tok.kind === "punct" && tok.text === "(") depth++;
      else if (tok.kind === "punct" && tok.text === ")") depth--;
    }
  }

  statement(): Statement {
    const ctes: Statement["ctes"] = [];
    if (this.eatKw("WITH")) {
      do {
        const name = this.name();
        if (this.punct("(")) this.nameList();
        this.expectKw("AS");
        this.expectPunct("(");
        const query = this.queryExpr(false);
        this.expectPunct(")");
        ctes.push({ name, query });
      } while (this.eatPunct(","));
      if (!this.kw("SELECT") && !this.punct("(")) this.fail();
    }
    return { ctes, query: this.queryExpr(true) };
  }

  nameList(): string[] {
    this.expectPunct("(");
    const names = [this.name()];
    while (this.eatPunct(",")) names.push(this.name());
    this.expectPunct(")");
    return names;
  }

  queryExpr(top: boolean): QueryExpr {
    this.enter();
    let body = this.setPrimary();
    while (this.kw("UNION") || this.kw("EXCEPT") || this.kw("INTERSECT")) {
      if (this.next().text.toUpperCase() === "UNION") this.eatKw("ALL");
      body = { kind: "set", left: body, right: this.setPrimary() };
    }
    let orderBy: Expr[] | null = null;
    const limits: Expr[] = [];
    let offset = false;
    if (this.eatKw("ORDER")) {
      this.expectKw("BY");
      orderBy = this.orderItems();
      const outputs = leftmost(body).items.length;
      for (const item of orderBy) {
        // An ordinal of the SELECT's own ORDER BY that names an output column is kept by Redaction.
        if (item.kind === "lit" && item.token?.kind === "number" && /^\d+$/.test(item.token.text)) {
          const n = Number(item.token.text);
          if (n >= 1 && n <= outputs) this.keep.add(item.token.start);
        }
      }
      if (this.eatKw("OFFSET")) {
        offset = true;
        limits.push(this.expr());
        this.expectKw("ROW", "ROWS");
        if (this.eatKw("FETCH")) {
          this.expectKw("FIRST", "NEXT");
          limits.push(this.expr());
          this.expectKw("ROW", "ROWS");
          this.expectKw("ONLY");
        }
      }
    }
    if (this.kw("FOR") && (this.kw("XML", 1) || this.kw("JSON", 1) || this.kw("BROWSE", 1))) {
      this.unsupported = true;
      this.i += 2;
      // The rest of a FOR XML or FOR JSON clause, up to what closes the query.
      while (!this.done() && !this.punct(")") && !this.kw("OPTION")) {
        if (this.punct("(")) this.skipParens();
        else this.i++;
      }
    }
    if (top && this.kw("OPTION")) {
      this.unsupported = true;
      this.i++;
      this.skipParens();
    }
    // An inner ORDER BY needs TOP or OFFSET, as SQL Server requires.
    if (!top && orderBy && !offset && !(body.kind === "select" && body.select.top)) throw new GrammarError();
    this.leave();
    return { body, orderBy, limits };
  }

  setPrimary(): SetBody {
    if (this.kw("SELECT")) return { kind: "select", select: this.select() };
    if (this.eatPunct("(")) {
      const query = this.queryExpr(false);
      this.expectPunct(")");
      return { kind: "paren", query };
    }
    this.fail();
  }

  select(): Select {
    this.expectKw("SELECT");
    if (!this.eatKw("ALL")) this.eatKw("DISTINCT");
    let top: Expr | null = null;
    if (this.eatKw("TOP")) {
      if (this.eatPunct("(")) {
        top = this.expr();
        this.expectPunct(")");
      } else if (this.peek()?.kind === "number") {
        top = { kind: "lit", token: this.next() };
      } else this.fail();
      if (this.eatKw("PERCENT")) this.unsupported = true;
      if (this.kw("WITH") && this.kw("TIES", 1)) {
        this.unsupported = true;
        this.i += 2;
      }
    }
    const items = [this.selectItem()];
    while (this.eatPunct(",")) items.push(this.selectItem());
    if (this.kw("INTO")) throw new NotSelect();
    const from: Source[] = [];
    if (this.eatKw("FROM")) {
      from.push(this.source());
      while (this.eatPunct(",")) from.push(this.source());
    }
    const where = this.eatKw("WHERE") ? this.expr() : null;
    let groupBy: Expr[] = [];
    if (this.eatKw("GROUP")) {
      this.expectKw("BY");
      if (this.eatKw("ALL")) this.unsupported = true;
      groupBy = this.groupItems();
      if (this.kw("WITH") && (this.kw("ROLLUP", 1) || this.kw("CUBE", 1))) {
        this.unsupported = true;
        this.i += 2;
      }
    }
    const having = this.eatKw("HAVING") ? this.expr() : null;
    return { top, items, from, where, groupBy, having };
  }

  selectItem(): SelectItem {
    if (this.op("*")) {
      this.i++;
      return { kind: "star", qualifier: null };
    }
    // `qualifier.*`, the qualifier one or more names.
    let j = 0;
    if (this.isName(this.peek())) {
      while (this.punct(".", j + 1) && this.isName(this.peek(j + 2))) j += 2;
      if (this.punct(".", j + 1) && this.op("*", j + 2)) {
        const qualifier: string[] = [];
        for (let k = 0; k <= j; k += 2) qualifier.push(this.peek(k)!.value!);
        this.i += j + 3;
        return { kind: "star", qualifier };
      }
    }
    // `alias = expression`, recognised and refused.
    if (this.isName(this.peek()) && this.op("=", 1)) {
      this.unsupported = true;
      this.i += 2;
      return { kind: "expr", expr: this.expr(), alias: null, as: false };
    }
    const expr = this.expr();
    return { kind: "expr", expr, ...this.alias() };
  }

  source(): Source {
    let left = this.primarySource();
    for (;;) {
      if ((this.kw("CROSS") || this.kw("OUTER")) && this.kw("APPLY", 1)) {
        this.i += 2;
        left = { kind: "join", left, right: this.primarySource(), on: null, lateral: true };
        continue;
      }
      if (this.kw("CROSS") && this.kw("JOIN", 1)) {
        this.i += 2;
        left = { kind: "join", left, right: this.primarySource(), on: null, lateral: false };
        continue;
      }
      let typed = false;
      if (this.eatKw("INNER")) typed = true;
      else if (this.eatKw("LEFT") || this.eatKw("RIGHT") || this.eatKw("FULL")) {
        typed = true;
        this.eatKw("OUTER");
      }
      if (["LOOP", "HASH", "MERGE", "REMOTE"].some((h) => this.kw(h)) && this.kw("JOIN", 1)) {
        this.unsupported = true;
        this.i++;
      }
      if (this.eatKw("JOIN")) {
        const right = this.primarySource();
        this.expectKw("ON");
        left = { kind: "join", left, right, on: this.expr(), lateral: false };
        continue;
      }
      if (typed) this.fail();
      return left;
    }
  }

  primarySource(): Source {
    this.enter();
    let source: Source;
    if (this.punct("(")) {
      let k = 1;
      while (this.punct("(", k)) k++;
      if (this.kw("VALUES", 1)) {
        this.unsupported = true;
        this.skipParens();
        source = { kind: "opaque", alias: this.requiredAlias() };
        if (this.punct("(")) this.nameList();
      } else if (this.kw("SELECT", k)) {
        this.i++;
        const query = this.queryExpr(false);
        this.expectPunct(")");
        source = { kind: "derived", query, alias: this.requiredAlias() };
        if (this.punct("(")) this.nameList();
      } else {
        this.i++;
        source = this.source();
        this.expectPunct(")");
      }
    } else {
      const parts = [this.sourceName()];
      while (this.eatPunct(".")) parts.push(this.punct(".") ? "" : this.sourceName());
      if (this.punct("(")) {
        // A rowset or table-valued function: none is supported.
        this.unsupported = true;
        this.skipParens();
        while (this.eatPunct(".")) this.sourceName();
        source = { kind: "opaque", alias: null };
      } else {
        source = { kind: "table", parts, alias: null };
      }
      if (this.kw("FOR") && this.kw("SYSTEM_TIME", 1)) {
        this.unsupported = true;
        this.i += 2;
        this.temporal();
      }
      const { alias } = this.alias();
      source = { ...source, alias } as Source;
      if (this.kw("WITH") && this.punct("(", 1)) {
        this.unsupported = true;
        this.i++;
        this.skipParens();
      }
      if (this.eatKw("TABLESAMPLE")) {
        this.unsupported = true;
        this.eatKw("SYSTEM");
        this.skipParens();
        if (this.eatKw("REPEATABLE")) this.skipParens();
      }
    }
    while (this.kw("PIVOT") || this.kw("UNPIVOT")) {
      this.unsupported = true;
      this.i++;
      this.skipParens();
      source = { kind: "opaque", alias: this.requiredAlias() };
    }
    this.leave();
    return source;
  }

  /** A part of a table name: a name, a refused `#` name, or a rowset function's reserved name. */
  sourceName(): string {
    const tok = this.peek();
    if (tok?.kind === "refused" && tok.text.startsWith("#")) {
      this.unsupported = true;
      this.i++;
      return tok.text;
    }
    if (tok?.kind === "ident" && RESERVED_FUNCTIONS.has(tok.text.toUpperCase()) && this.punct("(", 1)) {
      this.i++;
      return tok.text;
    }
    return this.name();
  }

  requiredAlias(): string {
    const { alias } = this.alias();
    if (alias === null) this.fail();
    return alias;
  }

  /** The rest of `FOR SYSTEM_TIME`, refused already. */
  temporal(): void {
    if (this.eatKw("ALL")) return;
    if (this.eatKw("AS")) {
      this.expectKw("OF");
      this.additive();
    } else if (this.eatKw("FROM")) {
      this.additive();
      this.expectKw("TO");
      this.additive();
    } else if (this.eatKw("BETWEEN")) {
      this.additive();
      this.expectKw("AND");
      this.additive();
    } else if (this.eatKw("CONTAINED")) {
      this.expectKw("IN");
      this.skipParens();
    } else this.fail();
  }

  groupItems(): Expr[] {
    const items: Expr[] = [];
    const element = () => {
      if (this.eatPunct("(")) {
        if (!this.eatPunct(")")) {
          items.push(this.expr());
          while (this.eatPunct(",")) items.push(this.expr());
          this.expectPunct(")");
        }
      } else items.push(this.expr());
    };
    do {
      if ((this.kw("ROLLUP") || this.kw("CUBE")) && this.punct("(", 1)) {
        this.i += 2;
        element();
        while (this.eatPunct(",")) element();
        this.expectPunct(")");
      } else if (this.kw("GROUPING") && this.kw("SETS", 1)) {
        this.i += 2;
        this.expectPunct("(");
        element();
        while (this.eatPunct(",")) element();
        this.expectPunct(")");
      } else element();
    } while (this.eatPunct(","));
    return items;
  }

  orderItems(): Expr[] {
    const items: Expr[] = [];
    do {
      items.push(this.expr());
      if (!this.eatKw("ASC")) this.eatKw("DESC");
    } while (this.eatPunct(","));
    return items;
  }

  expr(): Expr {
    this.enter();
    let e = this.and();
    while (this.eatKw("OR")) e = group(e, this.and());
    this.leave();
    return e;
  }

  and(): Expr {
    let e = this.not();
    while (this.eatKw("AND")) e = group(e, this.not());
    return e;
  }

  not(): Expr {
    if (this.eatKw("NOT")) {
      this.enter();
      const e = this.not();
      this.leave();
      return e;
    }
    return this.predicate();
  }

  predicate(): Expr {
    if (this.eatKw("EXISTS")) return this.subquery();
    let e = this.additive();
    for (;;) {
      const tok = this.peek();
      if (tok?.kind === "op" && COMPARISONS.has(tok.text)) {
        this.i++;
        if (this.eatKw("ANY") || this.eatKw("SOME") || this.eatKw("ALL")) e = group(e, this.subquery());
        else e = group(e, this.additive());
        continue;
      }
      if (this.eatKw("IS")) {
        this.eatKw("NOT");
        this.expectKw("NULL");
        continue;
      }
      const negated = this.kw("NOT") && (this.kw("IN", 1) || this.kw("BETWEEN", 1) || this.kw("LIKE", 1));
      if (negated) this.i++;
      if (this.eatKw("IN")) {
        if (this.punct("(") && this.kw("SELECT", 1)) e = group(e, this.subquery());
        else {
          this.expectPunct("(");
          const list = [this.expr()];
          while (this.eatPunct(",")) list.push(this.expr());
          this.expectPunct(")");
          e = group(e, ...list);
        }
        continue;
      }
      if (this.eatKw("BETWEEN")) {
        const low = this.additive();
        this.expectKw("AND");
        e = group(e, low, this.additive());
        continue;
      }
      if (this.eatKw("LIKE")) {
        e = group(e, this.additive());
        if (this.eatKw("ESCAPE")) e = group(e, this.additive());
        continue;
      }
      if (negated) this.fail();
      return e;
    }
  }

  /** `( query )`, for EXISTS, IN, ANY, SOME and ALL. */
  subquery(): Expr {
    this.expectPunct("(");
    const query = this.queryExpr(false);
    this.expectPunct(")");
    return { kind: "sub", query };
  }

  additive(): Expr {
    let e = this.multiplicative();
    for (;;) {
      if (this.op("+") || this.op("-")) this.i++;
      else if (this.refused("&") || this.refused("|") || this.refused("^")) {
        this.unsupported = true;
        this.i++;
      } else return e;
      e = group(e, this.multiplicative());
    }
  }

  multiplicative(): Expr {
    let e = this.unary();
    while (this.op("*") || this.op("/") || this.op("%")) {
      this.i++;
      e = group(e, this.unary());
    }
    return e;
  }

  unary(): Expr {
    if (this.op("+") || this.op("-") || this.refused("~")) {
      if (this.refused("~")) this.unsupported = true;
      this.i++;
      this.enter();
      const e = this.unary();
      this.leave();
      return e;
    }
    return this.postfix(this.primary());
  }

  postfix(e: Expr): Expr {
    for (;;) {
      if (this.kw("AT") && this.kw("TIME", 1) && this.kw("ZONE", 2)) {
        this.i += 3;
        e = group(e, this.primary());
      } else if (this.eatKw("COLLATE")) {
        this.unsupported = true;
        this.name();
      } else if (this.refused("::") || this.punct(".")) {
        // A static call on a type, or a method or property of a value.
        this.unsupported = true;
        this.i++;
        this.next();
        if (this.punct("(")) this.skipParens();
      } else return e;
    }
  }

  primary(): Expr {
    this.enter();
    const e = this.primaryInner();
    this.leave();
    return e;
  }

  primaryInner(): Expr {
    const tok = this.peek();
    if (!tok) this.fail();
    if (tok.kind === "number" || tok.kind === "string") {
      this.i++;
      return { kind: "lit", token: tok };
    }
    if (tok.kind === "refused") {
      this.unsupported = true;
      this.i++;
      if (tok.text === "{") {
        // An ODBC escape, read to its closing brace.
        let depth = 1;
        while (depth > 0) {
          const t = this.next();
          if (t.kind === "refused" && t.text === "{") depth++;
          if (t.kind === "refused" && t.text === "}") depth--;
        }
      } else if (this.punct("(")) this.skipParens();
      return { kind: "lit" };
    }
    if (this.punct("(")) {
      let k = 1;
      while (this.punct("(", k)) k++;
      if (this.kw("SELECT", k)) return this.subquery();
      this.i++;
      const e = this.expr();
      this.expectPunct(")");
      return e;
    }
    const word = upper(tok);
    if (word === "NULL") {
      this.i++;
      return { kind: "lit" };
    }
    if (word === "CASE") return this.caseExpr();
    if ((word === "CAST" || word === "TRY_CAST") && this.punct("(", 1)) {
      this.i += 2;
      const e = this.expr();
      this.expectKw("AS");
      this.castType();
      this.expectPunct(")");
      return e;
    }
    if (word === "CONVERT" && this.punct("(", 1)) {
      this.i += 2;
      this.castType();
      this.expectPunct(",");
      const e = this.expr();
      if (this.eatPunct(",")) this.style();
      this.expectPunct(")");
      return e;
    }
    if (word === "NEXT" && this.kw("VALUE", 1) && this.kw("FOR", 2)) {
      this.unsupported = true;
      this.i += 3;
      this.name();
      while (this.eatPunct(".")) this.name();
      return { kind: "lit" };
    }
    if (word && NILADIC.has(word)) {
      this.unsupported = true;
      this.i++;
      return { kind: "lit" };
    }
    if (word && RESERVED_FUNCTIONS.has(word) && this.punct("(", 1)) {
      this.i++;
      return this.call([tok.text], true);
    }
    if (!this.isName(tok)) this.fail();
    const parts = [this.name()];
    let regular = tok.kind === "ident";
    while (this.punct(".") && this.isName(this.peek(1))) {
      this.i++;
      parts.push(this.name());
      regular = false;
    }
    if (this.punct("(")) return this.call(parts, regular);
    return { kind: "col", parts };
  }

  /** A function call, `(` next. Only the supported functions, unqualified and undelimited, are accepted. */
  call(parts: string[], regular: boolean): Expr {
    const name = regular && parts.length === 1 ? parts[0]!.toUpperCase() : "";
    if (!FUNCTIONS.has(name)) this.unsupported = true;
    this.expectPunct("(");
    const args: Expr[] = [];
    if (DATEPART_FUNCTIONS.has(name)) {
      const part = this.peek();
      if (part?.kind !== "ident" || !DATEPARTS.has(part.text.toLowerCase())) throw new GrammarError();
      this.i++;
      while (this.eatPunct(",")) args.push(this.expr());
    } else if (name === "TRIM") {
      args.push(this.expr());
      if (this.eatKw("FROM")) args.push(this.expr());
    } else if ((name === "COUNT" || name === "COUNT_BIG") && this.op("*")) {
      this.i++;
    } else if (!this.punct(")")) {
      if (AGGREGATES.has(name) && !this.eatKw("DISTINCT")) this.eatKw("ALL");
      args.push(this.expr());
      while (this.eatPunct(",")) args.push(this.expr());
    }
    this.expectPunct(")");
    if (this.kw("WITHIN") && this.kw("GROUP", 1)) {
      if (name !== "STRING_AGG") this.unsupported = true;
      this.i += 2;
      this.expectPunct("(");
      this.expectKw("ORDER");
      this.expectKw("BY");
      args.push(...this.orderItems());
      this.expectPunct(")");
    }
    if (this.eatKw("OVER")) {
      this.expectPunct("(");
      if (this.eatKw("PARTITION")) {
        this.expectKw("BY");
        args.push(this.expr());
        while (this.eatPunct(",")) args.push(this.expr());
      }
      if (this.eatKw("ORDER")) {
        this.expectKw("BY");
        args.push(...this.orderItems());
      }
      if (this.eatKw("ROWS") || this.eatKw("RANGE")) {
        if (this.eatKw("BETWEEN")) {
          args.push(...this.frameBound());
          this.expectKw("AND");
        }
        args.push(...this.frameBound());
      }
      this.expectPunct(")");
    }
    return { kind: "group", children: args };
  }

  frameBound(): Expr[] {
    if (this.eatKw("UNBOUNDED")) {
      this.expectKw("PRECEDING", "FOLLOWING");
      return [];
    }
    if (this.eatKw("CURRENT")) {
      this.expectKw("ROW");
      return [];
    }
    const e = this.additive();
    this.expectKw("PRECEDING", "FOLLOWING");
    return [e];
  }

  caseExpr(): Expr {
    this.i++;
    const parts: Expr[] = [];
    if (!this.kw("WHEN")) parts.push(this.expr());
    if (!this.kw("WHEN")) this.fail();
    while (this.eatKw("WHEN")) {
      parts.push(this.expr());
      this.expectKw("THEN");
      parts.push(this.expr());
    }
    if (this.eatKw("ELSE")) parts.push(this.expr());
    this.expectKw("END");
    return { kind: "group", children: parts };
  }

  /** A cast target: one of the listed built-in types, unqualified, with modifiers up to 8000 or `max`. */
  castType(): void {
    const tok = this.next();
    if (tok.kind !== "ident" && tok.kind !== "qident") this.fail();
    let supported = tok.kind === "ident" && CAST_TYPES.has(tok.text.toLowerCase());
    while (this.eatPunct(".")) {
      this.next();
      supported = false;
    }
    if (!supported) this.unsupported = true;
    const type = tok.text.toLowerCase();
    if (this.eatPunct("(")) {
      do {
        const mod = this.next();
        if (mod.kind === "ident" && mod.text.toUpperCase() === "MAX") {
          if (!MAX_LENGTH_TYPES.has(type)) this.unsupported = true;
        } else if (mod.kind === "number" && /^\d+$/.test(mod.text)) {
          if (Number(mod.text) > MAX_MODIFIER) this.unsupported = true;
          else this.keep.add(mod.start);
        } else this.fail();
      } while (this.eatPunct(","));
      this.expectPunct(")");
    }
  }

  /** A CONVERT style: an integer literal among SQL Server's documented codes. */
  style(): void {
    const tok = this.peek();
    if (tok?.kind === "number" && /^\d+$/.test(tok.text) && STYLES.has(Number(tok.text)) && (this.punct(")", 1))) {
      this.i++;
      this.keep.add(tok.start);
      return;
    }
    this.unsupported = true;
    this.expr();
  }
}

const group = (...children: Expr[]): Expr => ({ kind: "group", children });

/** The SELECT whose output names a set operation's ORDER BY uses: its leftmost. */
export function leftmost(body: SetBody): Select {
  if (body.kind === "select") return body.select;
  if (body.kind === "set") return leftmost(body.left);
  return leftmost(body.query.body);
}

/**
 * Parses T-SQL text as exactly one supported SELECT. Throws `TsqlLexError` or `GrammarError` (not valid
 * T-SQL), `NotSelect` (not exactly one SELECT) or `TooDeep`; refused constructs set `unsupported`.
 */
export function parseTsql(sql: string): Parsed {
  const tokens = lexTsql(sql);
  const significant = tokens.filter((t) => t.kind !== "ws" && t.kind !== "comment");
  const first = upper(significant[0]);
  if (first && STATEMENT_KEYWORDS.has(first)) throw new NotSelect();
  // One `;` may end the text; anything after one is another statement.
  const semicolon = significant.findIndex((t) => t.kind === "punct" && t.text === ";");
  if (semicolon >= 0) {
    if (semicolon !== significant.length - 1) throw new NotSelect();
    significant.pop();
  }
  if (!significant.length) throw new GrammarError();
  const parser = new Parser(significant);
  const statement = parser.statement();
  if (!parser.done()) parser.fail();
  return { statement, unsupported: parser.unsupported, keep: parser.keep, tokens };
}
