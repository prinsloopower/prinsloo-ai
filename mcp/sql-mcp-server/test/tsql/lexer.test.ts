import { describe, expect, it } from "vitest";
import { lexTsql, TsqlLexError } from "../../src/engine/tsql-lexer.js";
import { expectAll, verdict } from "./catalog.js";

/** The tokens other than whitespace, as kind and text (or name, for identifiers). */
const tokens = (sql: string) => lexTsql(sql).filter((t) => t.kind !== "ws").map((t) => [t.kind, t.value ?? t.text]);

describe("T-SQL lexer", () => {
  it("tsql_lexer_reads_identifiers_literals_and_comments", () => {
    expect(tokens(`SELECT [a]]b].x_1, "q""r", N'it''s', 'x', 1.5e3, 7 -- note\nFROM /* c */ t`)).toEqual([
      ["ident", "SELECT"],
      ["qident", "a]b"],
      ["punct", "."],
      ["ident", "x_1"],
      ["punct", ","],
      ["qident", 'q"r'],
      ["punct", ","],
      ["string", "N'it''s'"],
      ["punct", ","],
      ["string", "'x'"],
      ["punct", ","],
      ["number", "1.5e3"],
      ["punct", ","],
      ["number", "7"],
      ["comment", "-- note"],
      ["ident", "FROM"],
      ["comment", "/* c */"],
      ["ident", "t"],
    ]);
    // Offsets cover the whole text, so Redaction can rebuild it.
    const sql = "SELECT  o.id\r\n\tFROM x";
    expect(lexTsql(sql).map((t) => t.text).join("")).toBe(sql);
    expect(tokens("a<>b!=c<=d>=e!<f!>g")).toEqual([
      ["ident", "a"], ["op", "<>"], ["ident", "b"], ["op", "!="], ["ident", "c"], ["op", "<="], ["ident", "d"],
      ["op", ">="], ["ident", "e"], ["op", "!<"], ["ident", "f"], ["op", "!>"], ["ident", "g"],
    ]);
    for (const bad of ["'open", "[open", '"open', "a ! b", "a : b", "a ? b", "a `b`"]) expect(() => lexTsql(bad), bad).toThrow(TsqlLexError);
  });

  it("tsql_lexer_nests_block_comments", () => {
    expect(tokens("/* a /* b */ c */ SELECT 1")).toEqual([["comment", "/* a /* b */ c */"], ["ident", "SELECT"], ["number", "1"]]);
    // Quotes, `--` and `[` inside a comment have no effect.
    expect(tokens("/* ' -- [ \" */ x")).toEqual([["comment", "/* ' -- [ \" */"], ["ident", "x"]]);
    for (const bad of ["/* /* */ SELECT 1", "SELECT 1 /*"]) expect(() => lexTsql(bad), bad).toThrow(TsqlLexError);
  });

  it("tsql_lexer_refuses_variables_temp_tables_and_odbc_escapes", async () => {
    for (const sql of ["@x", "@@VERSION", "#t", "##t", "$1.50", "$IDENTITY", "0x01", "a$b", "{", "&", "|", "^", "~", "::"]) {
      expect(lexTsql(sql).some((t) => t.kind === "refused"), sql).toBe(true);
    }
    await expectAll(
      [
        "SELECT @x AS a",
        "SELECT @@VERSION AS v",
        "SELECT t.id FROM #t AS t",
        "SELECT $1.50 AS m",
        "SELECT 0x01 AS b",
        "SELECT {fn NOW()} AS n",
        "SELECT o.id & 1 AS x FROM sqlmcp_test.orders AS o",
        "SELECT ~o.id AS x FROM sqlmcp_test.orders AS o",
      ],
      "unsupported",
    );
    // A statement keyword first still decides first: a variable after DECLARE is not reached.
    expect(await verdict("DECLARE @x int")).toBe("not_select");
  });

  it("tsql_lexer_accepts_only_listed_whitespace_and_line_ends", async () => {
    const select = (gap: string) => `SELECT${gap}o.id${gap}FROM sqlmcp_test.orders AS o`;
    for (const ws of [" ", "\t", "\n", "\r", "\r\n"]) expect(await verdict(select(ws)), JSON.stringify(ws)).toBe("ok");
    for (const ws of ["\u0000", "\u000b", "\u000c", " ", "\u0085", " ", "​", "﻿", "　", " ", " "]) {
      expect(await verdict(select(ws)), JSON.stringify(ws)).toBe("not_parsed");
    }
    // Non-ASCII outside comments, strings and delimited identifiers does not lex; inside them it does.
    expect(await verdict("SELECT o.id AS é FROM sqlmcp_test.orders AS o")).toBe("not_parsed");
    expect(await verdict("SELECT o.id AS [é] FROM sqlmcp_test.orders AS o WHERE o.notes = N'é' /* é */")).toBe("ok");
    // `--` ends at CR or LF, whichever comes first.
    expect(await verdict("SELECT c.id AS x FROM sqlmcp_test.customers AS c ORDER BY x --\r, email")).toBe("unqualified");
    expect(await verdict("SELECT c.id AS x FROM sqlmcp_test.customers AS c ORDER BY x --\n, email")).toBe("unqualified");
    // Other line separators inside a `--` comment do not lex at all (D-159).
    expect(await verdict("SELECT c.id AS q -- , c.id AS email\nFROM sqlmcp_test.customers AS c ORDER BY email")).toBe("not_parsed");
    expect(await verdict("SELECT c.id AS email﻿ FROM sqlmcp_test.customers AS c")).toBe("not_parsed");
  });

  it("tsql_lexer_refuses_numbers_sql_server_reads_otherwise", async () => {
    await expectAll(["SELECT 1e", "SELECT 1email", "SELECT .5", "SELECT 1.", "SELECT 1..2", "SELECT n'x'", "SELECT 1.5.2"], "not_parsed");
    expect(await verdict("SELECT 1.5 AS a, 2e10 AS b, 3E-2 AS c, 4e+1 AS d, N'x' AS e")).toBe("ok");
  });
});
