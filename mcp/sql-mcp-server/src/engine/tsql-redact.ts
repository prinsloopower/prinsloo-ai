import { unparsedSql } from "../audit.js";
import { QUERY_MAX_BYTES, utf8Length } from "./database.js";
import { TsqlLexError } from "./tsql-lexer.js";
import { GrammarError, NotSelect, parseTsql, TooDeep } from "./tsql-parser.js";

/**
 * Redaction of logged T-SQL. With Redaction on, SQL the parser accepts as one supported SELECT is
 * logged with each comment as one space and every string and number literal as `?`, keeping only the
 * numbers that are not values: a cast target's whole-number modifiers, a `CONVERT` style the
 * structure step accepts, and an ordinal of a SELECT's own `ORDER BY` that names an output column
 *. Anything else is logged by its length.
 */
export function redactTsql(sql: string, on: boolean): string {
  if (!on) return sql;
  const unparsed = unparsedSql(sql);
  if (utf8Length(sql) > QUERY_MAX_BYTES) return unparsed;
  let parsed: ReturnType<typeof parseTsql>;
  try {
    parsed = parseTsql(sql);
  } catch (e) {
    if (e instanceof TsqlLexError || e instanceof GrammarError || e instanceof NotSelect || e instanceof TooDeep || e instanceof RangeError) return unparsed;
    throw e;
  }
  if (parsed.unsupported) return unparsed;
  return parsed.tokens
    .map((t) => {
      if (t.kind === "comment") return " ";
      if (t.kind === "string") return "?";
      if (t.kind === "number") return parsed.keep.has(t.start) ? t.text : "?";
      return t.text;
    })
    .join("");
}
