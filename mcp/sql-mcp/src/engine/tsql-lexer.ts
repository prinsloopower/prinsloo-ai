/**
 * The T-SQL lexer. It reads text as SQL Server does with `QUOTED_IDENTIFIER ON`, but accepts a
 * narrower text, never a different reading of it: whitespace is space, tab, CR and LF only, and
 * anything else outside comments, strings and delimited identifiers that is not listed here does not
 * lex. Constructs it recognises and refuses, such as variables and binary literals, become `refused`
 * tokens, so the parser can still decide which Refusal sentence the query gets.
 */

/** A token of T-SQL text. Offsets are UTF-16 code units, and the tokens cover the text exactly. */
export interface Token {
  kind: "ident" | "qident" | "string" | "number" | "op" | "punct" | "comment" | "ws" | "refused";
  text: string;
  start: number;
  end: number;
  /** An identifier's name: its text, or a delimited one's content with the doubled delimiter undone. */
  value?: string;
}

/** Text the lexer does not read; the Query check refuses it as not valid T-SQL. */
export class TsqlLexError extends Error {}

const isLetter = (c: string) => (c >= "A" && c <= "Z") || (c >= "a" && c <= "z");
const isDigit = (c: string) => c >= "0" && c <= "9";
const isWordChar = (c: string) => isLetter(c) || isDigit(c) || c === "_";
const isHex = (c: string) => isDigit(c) || (c >= "A" && c <= "F") || (c >= "a" && c <= "f");

/** Characters that end, or would end, a line somewhere: refused inside a `--` comment, where SQL Server ends it only at CR or LF. */
const LINE_LIKE = new Set(["\u000b", "\u000c", "\u0085", " ", " "]);

const OPERATORS = ["<>", "!=", "<=", ">=", "!<", "!>", "<", ">", "=", "+", "-", "*", "/", "%"];
const PUNCTUATION = new Set(["(", ")", ",", ".", ";"]);
const REFUSED_OPERATORS = new Set(["&", "|", "^", "~", "{", "}"]);

export function lexTsql(sql: string): Token[] {
  if (sql.includes("\u0000")) throw new TsqlLexError("NUL");
  const tokens: Token[] = [];
  let i = 0;
  const push = (kind: Token["kind"], end: number, value?: string) => {
    tokens.push({ kind, text: sql.slice(i, end), start: i, end, ...(value === undefined ? {} : { value }) });
    i = end;
  };
  /** The end of a quoted run opened at `i` by `open` and closed by `close`, which is doubled to escape it. */
  const quoted = (close: string): { end: number; value: string } => {
    let value = "";
    let j = i + 1;
    for (;;) {
      if (j >= sql.length) throw new TsqlLexError("unterminated");
      const c = sql[j]!;
      if (c === close) {
        if (sql[j + 1] === close) {
          value += close;
          j += 2;
          continue;
        }
        return { end: j + 1, value };
      }
      value += c;
      j++;
    }
  };

  while (i < sql.length) {
    const c = sql[i]!;
    const next = sql[i + 1] ?? "";
    if (c === " " || c === "\t" || c === "\n" || c === "\r") {
      let j = i + 1;
      while (j < sql.length && " \t\n\r".includes(sql[j]!)) j++;
      push("ws", j);
    } else if (c === "-" && next === "-") {
      let j = i + 2;
      while (j < sql.length && sql[j] !== "\n" && sql[j] !== "\r") {
        if (LINE_LIKE.has(sql[j]!)) throw new TsqlLexError("line separator in a comment");
        j++;
      }
      push("comment", j);
    } else if (c === "/" && next === "*") {
      // Block comments nest, as in T-SQL; nothing else inside them has any effect.
      let depth = 1;
      let j = i + 2;
      while (depth > 0) {
        if (j >= sql.length) throw new TsqlLexError("unterminated comment");
        if (sql[j] === "/" && sql[j + 1] === "*") {
          depth++;
          j += 2;
        } else if (sql[j] === "*" && sql[j + 1] === "/") {
          depth--;
          j += 2;
        } else j++;
      }
      push("comment", j);
    } else if (c === "'" || (c === "N" && next === "'")) {
      const start = i;
      if (c === "N") i++;
      const { end } = quoted("'");
      i = start;
      push("string", end);
    } else if (c === "[") {
      const { end, value } = quoted("]");
      push("qident", end, value);
    } else if (c === '"') {
      const { end, value } = quoted('"');
      push("qident", end, value);
    } else if (c === "@" || c === "#" || c === "$") {
      // Variables, system functions, `#` and `##` names, money literals and `$` names: recognised, refused.
      let j = i + 1;
      while (j < sql.length && (isWordChar(sql[j]!) || "@#$.".includes(sql[j]!))) {
        // A `.` belongs to a money literal only, never to a name.
        if (sql[j] === "." && !(c === "$" && isDigit(sql[j + 1] ?? ""))) break;
        j++;
      }
      push("refused", j);
    } else if (isLetter(c) || c === "_") {
      let j = i + 1;
      while (j < sql.length && isWordChar(sql[j]!)) j++;
      if (sql[j] === "$" || sql[j] === "#" || sql[j] === "@") {
        while (j < sql.length && (isWordChar(sql[j]!) || "@#$".includes(sql[j]!))) j++;
        push("refused", j);
      } else {
        push("ident", j, sql.slice(i, j));
      }
    } else if (isDigit(c)) {
      if (c === "0" && (next === "x" || next === "X")) {
        let j = i + 2;
        while (j < sql.length && isHex(sql[j]!)) j++;
        push("refused", j);
        continue;
      }
      let j = i;
      while (isDigit(sql[j] ?? "")) j++;
      if (sql[j] === "." && isDigit(sql[j + 1] ?? "")) {
        j++;
        while (isDigit(sql[j] ?? "")) j++;
      }
      if ((sql[j] === "e" || sql[j] === "E") && (isDigit(sql[j + 1] ?? "") || ("+-".includes(sql[j + 1] ?? "x") && isDigit(sql[j + 2] ?? "")))) {
        j += sql[j + 1] === "+" || sql[j + 1] === "-" ? 2 : 1;
        while (isDigit(sql[j] ?? "")) j++;
      }
      // SQL Server reads `1e`, `1email`, `1.` and `1..2` some way of its own; this lexer reads none of them.
      if (j < sql.length && (isWordChar(sql[j]!) || sql[j] === ".")) throw new TsqlLexError("number");
      push("number", j);
    } else if (c === ":" && next === ":") {
      push("refused", i + 2);
    } else if (REFUSED_OPERATORS.has(c)) {
      push("refused", i + 1);
    } else if (PUNCTUATION.has(c)) {
      push("punct", i + 1);
    } else {
      const op = OPERATORS.find((o) => sql.startsWith(o, i));
      if (!op) throw new TsqlLexError("character");
      push("op", i + op.length);
    }
  }
  return tokens;
}
