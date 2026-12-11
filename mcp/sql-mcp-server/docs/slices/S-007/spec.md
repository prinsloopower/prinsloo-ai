# S-007 — Answering questions from MS SQL Server

Delivers: a Staff member on an Azure Deployment now gets figures drawn from the rows of Azure SQL Database, not only the table list. Their AI tool runs its own T-SQL SELECT through the same `query` tool as on Cloudflare and flags any result the Row limit cut short. Reading anything hidden, or trying to change data, comes back refused with nothing named. Each answer's Audit record, in Log Analytics, gives the Operator the asker, their Request text and the T-SQL with its literals blanked.
Traces: J-004, J-008, R-002, R-004, R-006, R-011, R-015

## Screens
None (D-046). What the Staff member sees is their AI tool's rendering of the `query` result.

## Interface
`query` is registered beside `list_tables` on MS SQL Server Deployments. Its inputs, Refusal sentences, cut-short notice and result shape are the same as on PostgreSQL (D-082). S-007 adds an MS SQL Server `QueryEngine` and implements `Database.query` in `src/engine/mssql.ts`. The Node adapter gives the app that `QueryEngine`, so the tool is registered (D-086).

The description is PostgreSQL's, with one sentence added on MS SQL Server, as D-152 requires: "Decimal values past 15 significant digits are approximate, times are given to the millisecond, and datetimeoffset values are given in UTC." The sentence is a constant of the MS SQL Server Engine, not read from the `QueryEngine`. The Node adapter loads the `QueryEngine` only on first use (`src/app.ts`), while `src/mcp.ts` builds the description when it registers tools. So the adapter passes the sentence to `src/mcp.ts` with the tool settings, beside `rowLimit`, and `queryDescription` appends it when there is one. `src/app.ts`'s deps, `src/mcp.ts` and `tools/query.ts` change; the Workers adapter passes none (D-154, D-156).

- The `sql` input is one T-SQL SELECT. The parse sentence names the Engine as `T-SQL`: "The query was not accepted: it is not valid T-SQL."
- Values follow D-082 as amended for MS SQL Server by D-152, under **Values** below.
- `columns[].type` names a built-in type as `list_tables` does (`src/engine/mssql.ts`'s catalog statement): `nvarchar(n)` in characters, `varchar(n)`, `decimal(p,s)`, `datetime2(s)`, `time(s)`, `datetimeoffset(s)`, `max` for unlimited lengths, and the bare name otherwise. It is read from the result's column metadata. An alias type arrives as its base type (D-153).
- An unsafe account answers 503 for `query` exactly as for `list_tables`, because a valid `tools/call` reads the catalog before dispatch (D-078).

## Query check
ADR-005's three layers on MS SQL Server, run as the four steps below, in order. The parser is S-007's own (D-151), in `src/engine/`. A query is never sent as a Statement until all four steps pass.

1. **Size.** A query over 64 KiB (operations.md) is refused before parsing.
2. **Structure.** The lexer and parser accept exactly the grammar below, which is security.md's MS SQL Server column written out. Anything else is refused, with D-082's sentence for its case, as **Refusals** maps them.
   - **Lexing,** as SQL Server reads text with `QUOTED_IDENTIFIER ON`, which `tedious` sets. The lexer accepts a narrower text than SQL Server, never a different reading of it. Outside comments, string literals and delimited identifiers, every character must be one of those below. Anything else fails to parse. That includes every other control, format or space character, such as NUL, VT, FF, NBSP, NEL, U+2028, U+200B and U+FEFF, and any non-ASCII character.
     - **Whitespace:** space, tab (U+0009), LF (U+000A) and CR (U+000D) only.
     - **Comments:**
       - `--` runs to the next CR or LF, whichever comes first, as SQL Server ends it. Other line separators, U+2028 and NEL included, do not end it.
       - `/* … */` nests, as in T-SQL. Quotes, `--` and `[` inside a comment have no effect.
       - An unterminated comment fails to parse.
     - **Identifiers:**
       - **Regular:** an ASCII letter or `_`, then ASCII letters, ASCII digits and `_`. A non-ASCII name must be delimited.
       - **Delimited:** `[…]` with `]]` for `]`, or `"…"` with `""` for `"`. The content may hold any character but NUL.
       - **Refused:** identifiers starting `@`, `@@` or `#` (variables, system functions, `#` and `##` names), and a `$` anywhere.
     - **Literals:**
       - **Strings:** `'…'` with `''` for `'`, optionally prefixed by an uppercase `N`. A lowercase `n` before a quote is an identifier followed by a string, and so fails to parse.
       - **Numbers:** `digits [. digits] [e|E [+|-] digits]`. A number must not be followed directly by a letter, digit, `_` or `.`. So `1e`, `1email`, `.5`, `1.` and `1..2` fail to parse, though SQL Server reads each of them some way.
       - **Refused** as unsupported: money literals (`$1.50`), binary literals (`0x…`) and ODBC escapes (`{fn …}`, `{d '…'}`).
     - **Punctuation:** the operators `+ - * / % = <> != < > <= >= !< !>`, and `( ) , .`. One `;` may end the text, followed only by whitespace or comments. The bitwise operators `& | ^ ~`, and `::`, are recognised and refused as unsupported.
   - **Statement.** Exactly one statement, `[WITH cte, …] query [ORDER BY …] [OFFSET … ROWS [FETCH {FIRST|NEXT} … {ROW|ROWS} ONLY]]`:
     - each CTE is `name [(column, …)] AS (query)`, and recursion is allowed;
     - a query is `SELECT`s joined by `UNION [ALL]`, `EXCEPT` and `INTERSECT`, optionally in parentheses;
     - a query inside a derived table, CTE, `APPLY` or subquery may carry its own `ORDER BY`, only together with `TOP` or `OFFSET … ROWS`, with or without `FETCH`, as SQL Server requires. An example is the "latest per group" form `CROSS APPLY (SELECT TOP 1 … ORDER BY …)`. Without `TOP` or `OFFSET`, such an `ORDER BY` fails to parse (D-156).
   - **SELECT.** `SELECT [ALL|DISTINCT] [TOP (n) | TOP n] list [FROM …] [WHERE …] [GROUP BY …] [HAVING …]`:
     - `n` is an integer literal or a parenthesised expression;
     - `TOP … PERCENT`, `WITH TIES`, `INTO`, `FOR XML`/`JSON`/`BROWSE`, `OPTION (…)` and `COLLATE` are refused.
     - A list item is an expression with an optional `[AS] alias`, `alias.*`, or `*` alone. The `alias = expression` form is refused.
   - **FROM.** A table source is one of these, and sources combine with `[INNER] JOIN`, `LEFT|RIGHT|FULL [OUTER] JOIN … ON`, `CROSS JOIN`, `CROSS APPLY` and `OUTER APPLY`, optionally in parentheses:
     - a two-part `schema.table`, optionally aliased;
     - a derived table `(query) [AS] alias [(column, …)]`;
     - a CTE name in scope.
     These are refused:
     - one-, three- and four-part table names (unqualified, other databases, linked servers);
     - table and join hints (`WITH (NOLOCK)`, `INNER HASH JOIN`);
     - `FOR SYSTEM_TIME`, `TABLESAMPLE`, `PIVOT`, `UNPIVOT`, `VALUES` row constructors;
     - every function in `FROM`: `OPENROWSET`, `OPENQUERY`, `OPENDATASOURCE`, `OPENJSON`, `OPENXML`, `GENERATE_SERIES`, `STRING_SPLIT` and every user-defined table-valued function.
   - **GROUP BY.** Expressions, `ROLLUP (…)`, `CUBE (…)` and `GROUPING SETS (…)`. `GROUP BY ALL` and `WITH ROLLUP`/`WITH CUBE` are refused.
   - **Expressions.**
     - literals and `NULL`; qualified column references; parentheses;
     - unary `+`/`-`; arithmetic and `+` concatenation; comparisons;
     - `AND`, `OR` and `NOT`;
     - `IS [NOT] NULL`; `[NOT] IN (list)` and `[NOT] IN (subquery)`; `[NOT] BETWEEN`; `[NOT] LIKE … [ESCAPE …]`;
     - `EXISTS (subquery)`; a comparison with `ANY`, `SOME` or `ALL (subquery)`; scalar subqueries;
     - simple and searched `CASE`;
     - `CAST(x AS type)`, `TRY_CAST(x AS type)`, and `CONVERT(type, x [, style])`, where `style` is an integer literal among SQL Server's documented style codes: 0–14, 20–25, 100–114, 120, 121 and 126–131. Any other style is refused as unsupported, so a value written as a style never reaches the Database or the log;
     - `x AT TIME ZONE zone`;
     - calls to security.md's MS SQL Server functions;
     - aggregates with `DISTINCT`, and `COUNT(*)` and `COUNT_BIG(*)`;
     - `STRING_AGG(x, separator) [WITHIN GROUP (ORDER BY …)]`;
     - window calls `OVER ([PARTITION BY …] [ORDER BY …] [ROWS|RANGE frame])`.

     These are refused:
     - method and property calls on values (`t.c.Method()`, `t.c.Property`) and static calls on types (`type::Method()`);
     - `NEXT VALUE FOR`, `$IDENTITY`, `$ROWGUID`, `$PARTITION`, `CONTAINS`, `FREETEXT`;
     - `WITHIN GROUP` on anything but `STRING_AGG`.
   - **Functions.** A call names a function in security.md's MS SQL Server column, unqualified. `TRIM(x)` and `TRIM(chars FROM x)` are accepted. The first argument of `DATEADD`, `DATEDIFF`, `DATEDIFF_BIG`, `DATEPART`, `DATENAME` and `DATETRUNC` is a date part from SQL Server's fixed list, not an expression, as SQL Server reads it: `year yy yyyy quarter qq q month mm m dayofyear dy y day dd d week wk ww weekday dw w hour hh minute mi n second ss s millisecond ms microsecond mcs nanosecond ns iso_week isowk isoww tzoffset tz`. Every other function is refused, including:
     - metadata and security functions (`OBJECT_ID`, `COL_LENGTH`, `HAS_PERMS_BY_NAME`, `USER_NAME`, `SUSER_SNAME`, `DB_NAME`);
     - `CURRENT_TIMESTAMP`, `CURRENT_USER`, `SESSION_USER`, `SYSTEM_USER`;
     - every user-defined and CLR function.
   - **Cast targets.** `CAST`, `TRY_CAST` and `CONVERT` may name only these built-in types, unqualified:
     - `bit`, `tinyint`, `smallint`, `int`, `bigint`, `decimal`, `numeric`, `money`, `smallmoney`, `float`, `real`;
     - `date`, `time`, `datetime`, `datetime2`, `smalldatetime`, `datetimeoffset`;
     - `char`, `varchar`, `nchar`, `nvarchar`, `uniqueidentifier`.

     Their modifiers are whole numbers no greater than 8000, or `max` where the type takes it. A larger modifier is refused as unsupported, so no number past 8000 survives Redaction as a modifier (D-156). SQL Server checks the rest, such as a `decimal` precision over 38. An alias type, a CLR type, `sql_variant` and `xml` are refused as cast targets.
   - **Tables.** A two-part name must be a Visible object for this Tool call:
     - **Matching:** a name matches the Visible table with exactly its spelling. Failing that, it matches the one Visible table whose spelling differs only in the case of ASCII letters, `A`–`Z` against `a`–`z`. Columns match the same way. Non-ASCII characters, which only delimited identifiers can hold, must match exactly (D-155). A name matching two or more such tables, or none, is not Visible (D-153).
     - **What is handed on:** the structure step hands the plan step the catalog's own spelling of each table it matched. The plan step compares to that spelling, not to the query's (D-154).
     - **System schemas:** a table in `sys` or `INFORMATION_SCHEMA` is refused as unsupported (`SYSTEM_SCHEMA`), as on PostgreSQL (`src/engine/postgres-structure.ts`), before its Visibility is looked up. These schemas exist on every Database, so the answer discloses nothing.
   - **Columns.** Every column reference is `qualifier.column`. The qualifier is resolved from the innermost query outward, as SQL Server resolves a correlated reference, against the table aliases, unaliased table names, derived tables, APPLY aliases and CTE names in scope.
     - **Qualifier names a table:** the column must be one of that table's Visible columns, and readable. Column names match as table names do. A column is readable only when its `sys.columns.system_type_id` names a type that **Values** lists. That makes 98 (`sql_variant`), 240 (CLR types, system ones such as `geography` and `hierarchyid` included), and any type Values does not list unreadable, such as Azure SQL Database's `json` and `vector`. It covers alias types over them, and needs no visibility of the type itself. The catalog statement sets `readable` from it (D-153 to D-155).
     - **Qualifier names a derived table, APPLY or CTE:** the reference is left to SQL Server. Their output columns come only from text that passed these rules, so none can name a hidden column. SQL Server itself refuses an unnamed derived column (error 8155).
     - **Bare names:** a bare column name is refused, with one exception. An item of a SELECT's own `ORDER BY` that is, as a whole, equal to exactly one explicit `AS` name of that SELECT is accepted, because SQL Server resolves it to the output column first (D-153). The two are compared exactly, code point for code point, with no case folding: on a case-sensitive database, `ORDER BY email` does not resolve to `AS Email`, and SQL Server would read `email` as an input column (D-156). The same name in `GROUP BY`, `PARTITION BY`, a window's `ORDER BY`, or `STRING_AGG`'s `WITHIN GROUP (ORDER BY …)` is refused.
     - **Ordinals:** `ORDER BY` ordinals are accepted.
   - **`*`.** `alias.*`, and `*` alone, may stand only as a whole select-list item. Over a table they need every column Visible and readable (`all_columns`). Over a derived table or CTE they are left to SQL Server. `COUNT(*)` and `COUNT_BIG(*)` are calls, not this rule.
   - **A table read for no column.** A table reference that is not fully readable is refused with D-082's `*` sentence when no column reference anywhere in the query resolves to it. Correlated references from subqueries count (D-155). Examples are `COUNT(*)` alone and a bare `CROSS JOIN`: SQL Server would ask for SELECT on the whole table (D-153).
   - **Depth.** A query nested deeper than the parser or the walk can follow, within 64 KiB, is refused as `query_check` (D-089).
3. **Plan.** The query is planned on the connection that will run it, inside the transaction below. `SET SHOWPLAN_XML ON` is its own batch. The query's text then follows unchanged as the next batch, which SQL Server compiles and does not run. `SET SHOWPLAN_XML OFF` comes last. The plan must meet all of these:
   - **One statement.** The batch's `Statements` holds exactly one statement element of any kind (`StmtSimple`, `StmtCond`, `StmtUseDb`, `StmtCursor` or any other). Its `StatementType` is `SELECT`, or `SELECT WITHOUT QUERY`, which is how SQL Server plans a SELECT with no `FROM`, such as `SELECT GETDATE() AS now` (D-154).
   - **No user or CLR functions.** There is no `UserDefinedFunction` element and no `CLRFunction` element anywhere in the plan (D-155). The check matches elements, not text, because a plan's attributes can contain the words, as in `TSQLUserDefinedFunctionsNotParallelizable`.
   - **Only named tables.** The check compares every `Object` and `ColumnReference` element that carries `Database`, `Schema` and `Table` attributes. Each must name the connection's database exactly as `DB_NAME()` gives it, read once when the connection opens, not as the database URL spells it. Each must also name a schema and table equal, compared exactly, to the catalog's spelling of a table the structure step matched. The plan writes these attributes bracket-quoted, with a `]` inside a name doubled, as in `Database="[sqlmcp]"`. Each is unquoted before it is compared: the outer brackets are removed and `]]` becomes `]`. So a table named `a.b]c` is compared as `a.b]c`, not as `[a.b]]c]`. Other elements are not reads, and are not compared, whatever they carry. One is `StatisticsInfo`, the statistics the optimizer used, which Azure SQL Database writes with an internal database ID in place of `DB_NAME()` (D-166). Elements without all three are not tables, and are not compared. Examples are a computed column's reference (`Table="[x]" Column="c3" ComputedColumn="1"`), an expression (`Column="Expr1001"`) and a parameter (`Column="@1"`) (D-155).

   A table the plan reads that the query does not name is unaccounted. Examples are a table that a security policy's predicate reads, and an indexed view SQL Server matched in place of a named table. These are refused with the plan sentence and class `hidden_object` (D-082, D-153).

   The plan step checks tables, not columns. ADR-005 checks "every relation and column the plan reads", but a plan's `ColumnReference` list is incomplete: `COUNT(t.id)` over a primary key lists none. SQL Server's own permission check while it plans (230) covers columns, and the structure step has already checked every column the query names (D-154).

   **Errors from the plan step:**
   - **A connection error** (D-080's `connection` class) ends in a Database error of that class.
   - **Error 262,** `SHOWPLAN` denied, ends in a Database error of class `permission`. It depends on the Deployment's setup, not on the query (D-153).
   - **Any other error** is a Refusal with the plan sentence. That includes 208, 207, 229, 230 and 209, so a hidden table or column and a missing one get the same answer.
4. **Execution.**
   - The query runs on the same connection, inside `BEGIN TRANSACTION`, with `SET ROWCOUNT` at the Row limit plus one, as its own batch with its text unchanged (D-153). The transaction is always rolled back.
   - MS SQL Server has no read-only transaction (ADR-005). Writes are kept out by the structure step's one SELECT, the plan step's one `SELECT` statement with no `UserDefinedFunction` or `CLRFunction` element, and the Database account check's read-only list (security.md).
   - After every query, ended any way, the connection's session is restored: `SHOWPLAN_XML OFF`, `ROWCOUNT 0`, no open transaction. A connection that cannot be restored is closed, not returned to the pool.

### Refusals
Each Refusal carries D-082's `reason_class` and sentence, ending with the D-080 reference. Every structural Refusal depends only on the query's text and on what the listing shows: Visible tables, Visible columns, `all_columns` and readability. Every plan-step Refusal has one sentence. A hidden table or column and a missing one therefore read the same.

D-082's cases, for T-SQL (D-154). The structure step takes the first case that applies, in this order:

| case | D-082 sentence |
|---|---|
| over 64 KiB | longer than 64 KiB |
| text that does not lex | not valid T-SQL |
| the first statement begins with a statement keyword other than `SELECT` or `WITH`: `INSERT`, `UPDATE`, `DELETE`, `MERGE`, `TRUNCATE`, `EXEC`, `EXECUTE`, `DECLARE`, `SET`, `USE`, `WAITFOR`, `REVERT`, `GRANT`, `REVOKE`, `DENY`, `CREATE`, `ALTER`, `DROP`, `BEGIN`, `COMMIT`, `ROLLBACK`, `SAVE`, `IF`, `WHILE`, `PRINT`, `RAISERROR`, `THROW`, `GO`, `DBCC`, `BULK`, `BACKUP`, `RESTORE`, `RECEIVE`, `SEND`, `KILL`, `CHECKPOINT`, `OPEN`, `FETCH`, `CLOSE`, `DEALLOCATE`, `RECONFIGURE`, `SHUTDOWN`, `READTEXT`, `WRITETEXT` or `UPDATETEXT`; or a `WITH`'s CTEs are followed by anything but a SELECT; or anything but whitespace and comments follows a `;`; or a complete SELECT is followed, without `;`, by a keyword that cannot continue it, as in `SELECT 1 SELECT 2`. Those keywords are `SELECT` and the statement keywords listed here except `WITH` and `FETCH`. `WITH` and `FETCH` can continue a SELECT, as in `WITH (NOLOCK)`, `WITH ROLLUP` and `OFFSET … FETCH NEXT`, so the grammar reads them as part of it. Where they do not fit, the error falls to a later row; or the SELECT has `INTO` | exactly one SELECT, which only reads |
| any other grammar error | not valid T-SQL |
| a construct the lexer or grammar recognises and refuses: money and binary literals, ODBC escapes, bitwise operators, `@` and `@@` names, `#` tables, three- and four-part table names, hints, `OPTION`, `FOR XML`/`JSON`/`BROWSE`, `TOP … PERCENT`, `WITH TIES`, `COLLATE`, rowset and table-valued functions, `PIVOT`, `UNPIVOT`, `VALUES`, `TABLESAMPLE`, `FOR SYSTEM_TIME`, method and static calls, `NEXT VALUE FOR`, `$` names, `CONTAINS`, `FREETEXT`, a function not in security.md's list (`CURRENT_TIMESTAMP`, `OBJECT_ID` and every user-defined function included), a cast target not in the list, a type modifier over 8000, a `CONVERT` style not in the list, `::`, `WITHIN GROUP` other than `STRING_AGG`'s, `alias = expression` | uses a clause, function, operator or type that is not supported here |
| a table in `sys` or `INFORMATION_SCHEMA` (`SYSTEM_SCHEMA`) | uses a clause, function, operator or type that is not supported here |
| a one-part table name, or a bare column name outside the `ORDER BY` exception | qualify every table … |
| `*` over a table not fully readable, or a table not fully readable from which no column is read | name the columns instead of using * |
| a table column that is not readable | reads a column of a type that queries cannot read |
| a table or column that is not Visible, or does not exist | not available to you (`hidden_object`) |
| a query nested deeper than the parser or the walk can follow (D-089) | uses a clause, function, operator or type that is not supported here |

D-082's subquery-and-CTE sentence is not used on MS SQL Server. SQL Server itself refuses an unnamed derived or CTE column, at the plan step.

Five outcomes depend on the Database administrator's setup, as on PostgreSQL (D-082, D-083):
- **A security policy whose predicate reads another table:** every query over the Visible table it covers gets the plan sentence (D-153).
- **A security policy whose predicate reads no other table:** it runs as the Database administrator wrote it, user code inside an inline function included. It decides which rows come back. It is trusted like grants, as D-083 trusts PostgreSQL policies and their functions (D-154).
- **An indexed view SQL Server matches:** a query over the view's tables can get the plan sentence (D-153).
- **A security policy whose predicate calls a scalar function that SQL Server does not inline:** the plan holds a `UserDefinedFunction` element, so every query over the table it covers gets the plan sentence (D-155). Whether SQL Server inlines it depends on the function's body, `INLINE = OFF`, the database's compatibility level and its `TSQL_SCALAR_UDF_INLINING` setting.
- **A computed column that is not `PERSISTED` and calls a function:** reading it gets the plan sentence, whether the function is user-defined or a CLR method such as `geography`'s `STAsText()` (D-155). A `PERSISTED` computed column is read from storage, plans with no function element, and reads. So does a non-persisted column whose expression SQL Server matches to a persisted one (D-156).

## Settings
`ROW_LIMIT` and `REDACTION` are read and validated by the Node adapter exactly as on Workers (S-003; `src/config.ts`). The Azure templates already pass both when set (S-013). An invalid value answers 503 "Deployment misconfigured: <variable>" with no Audit record (D-080). The project test Deployment leaves both unset.

## Values
Rows are read positionally, with `mssql`'s `arrayRowMode`. `columns` comes from the result's column metadata, in order. A duplicate name, such as `id` from two tables, and an unnamed column, given as `""`, each keep their own position (D-155).

D-082's value forms, as D-152 amends them for MS SQL Server:
- **`bit`:** a boolean.
- **`tinyint`, `smallint`, `int`, `real`, `float`:** JSON numbers. SQL Server has no `NaN` or infinities.
- **`bigint`:** the exact text the driver gives.
- **`decimal`, `numeric`, `money`, `smallmoney`:** text formatted to the column's scale from the driver's number, in plain digits, never in exponent form, even at 10^21 and above. Scale 4 for the money types. Exact to 15 significant digits.
- **`date`:** `YYYY-MM-DD`.
- **`datetime`, `datetime2`, `smalldatetime`:** `YYYY-MM-DD hh:mm:ss`, with fractional seconds as follows:
  - `datetime` has three fractional digits;
  - `smalldatetime` has none;
  - `datetime2` has as many as its scale, up to three.
- **`time`:** `hh:mm:ss` with up to three fractional digits, to the column's scale.
- **`datetimeoffset`:** the UTC instant as `YYYY-MM-DD hh:mm:ss.fff +00:00`.
- **`char`, `varchar`, `nchar`, `nvarchar`, `text`, `ntext`, `xml`, `uniqueidentifier`:** the driver's text.
- **Any other type** (`sql_variant`, CLR types, `json`, `vector` and any later type): not readable (**Columns** above).
- **`binary`, `varbinary`, `image`, `rowversion`:** `0x` followed by uppercase hexadecimal, as SQL Server displays them.
- **`NULL`:** `null`.

## Database errors
A failure after the query was sent is a Database error, classed by `classifyMssqlError` and worded by D-080. An example is a division by zero, error 8134, class `other`, which SHOWPLAN does not catch (D-153). A failure after rows were fetched still records the Statement. The Server sets no time limit (D-003).

## Audit record
One record per `query` Tool call, as on PostgreSQL (D-082, D-086 to D-089):
- `tool` is `query`, and `inputs` is `{}`.
- A query that ran has `statements: [{ sql, rows, ms }]`. `ms` runs from sending the query batch to its last row.
- A refused or unsent query has `submitted_sql` and `statements: []`.
- **With Redaction on,** comments become one space each, as the lexer finds them, nested ones included. Then every string and number literal becomes `?`. The exceptions are:
  - whole numbers in a cast target's modifiers (`varchar(50)`);
  - `CONVERT`'s style;
  - ordinals between 1 and the output column count, in a SELECT's own `ORDER BY`.

  The `CONVERT` styles kept are only those the structure step accepts. The ordinals kept are only those in a SELECT's own `ORDER BY`. A number in a window's `ORDER BY` is a constant and becomes `?` (D-088).

  This applies only to SQL the parser accepts as one supported SELECT. Anything else, including SQL over 64 KiB or that does not lex, is `<unparsed: N chars>`, with N in UTF-16 code units. Identifiers stay, delimited ones included. A delimited identifier containing `--`, `'` or `/*` is kept whole.
- **With Redaction off,** the SQL is kept as submitted.
- **Failures and size.**
  - If Redaction fails, the SQL is kept by its length and a `server_fault` line names the Tool call (D-089).
  - The 64 KiB line cap applies, as on PostgreSQL.
- **Never written:** values from result rows and result column names.
- **Where it lands:** the record reaches Log Analytics through the Container App's console stream (S-013). Q-050 records whether a record over 16 KiB arrives as one row.

## Security material
`docs/security-material/constructs.md` gains MS SQL Server's list of supported constructs, from security.md's column as this spec writes it out. Its sentence saying that list will follow is replaced.

`docs/security-material/queries.md` gains an MS SQL Server section. It covers:
- **The four steps** above, and that the parser is the project's own, accepting only security.md's MS SQL Server constructs (D-151).
- **The plan step.** SQL Server checks permissions while planning, so the plan step answers a hidden table or column and a missing one alike.
- **No read-only mode.** MS SQL Server has none. What keeps writes out instead is the one-SELECT structure, the plan's single statement with no `UserDefinedFunction` or `CLRFunction` element, the read-only account check, and a transaction that is always rolled back.
- **What runs that is not the Agent's own SQL.** A security policy's inline predicate runs as the Database administrator wrote it, and is trusted like grants (D-154, as D-083 for PostgreSQL). A Security reviewer should review security policies as part of the grants.
- **Readable types.** Columns of CLR types and `sql_variant`, and alias types over them, cannot be read. Other alias types read as their base types.
- **A table read for no column.** SQL Server requires SELECT on the whole table, so on a partly granted table the Agent names a column.
- **Policies, indexed views and computed columns.** A table may not be queryable, and a computed column cannot be read, in these cases:
  - a security policy covers the table, and its predicate reads another table or calls a scalar function SQL Server does not inline;
  - an indexed view SQL Server matches covers the table;
  - a computed column that is not `PERSISTED` calls a user-defined function or a CLR method.

  The guide names `INLINE` as the cause to check.
- **What the Database account needs.** It holds `SHOWPLAN`, and its grants still cap every read.
- **Value limits** (D-152): decimals exact to 15 significant digits, times to milliseconds, and `datetimeoffset` given in UTC.
- **The Audit record:** T-SQL redacted by default, and the Request text never redacted (R-011). Records reach Log Analytics a few minutes after they are written, and are kept for the workspace's retention, 30 days by default (S-013).
- **Results** reach the AI provider (D-036).

## Proven by
- `tools/list` on an MS SQL Server Deployment returns exactly `list_tables` and `query`. `query`'s description is PostgreSQL's plus the value-limits sentence. It names the Row limit and no Object. On PostgreSQL it is unchanged.
- With the Database account made unsafe (a member of `db_datareader`), a valid `query` call answers 503 with the misconfigured text and the reference, and writes one `config_invalid` line and one Audit record with outcome `refusal`/`unsafe_account`.
- The Azure guide's Database account SQL and the Docker fixtures grant `SHOWPLAN` to `sqlmcp_reader`. The account check still passes the reader.
- SELECTs with no `FROM` run: `SELECT GETDATE() AS now`, `SELECT CAST(1 AS bit) AS b`, and `SELECT (SELECT COUNT(o.id) FROM sqlmcp_test.orders AS o) AS n`.
- Over `sqlmcp_reader`'s Docker fixture (`test/mssql/schema.sql`), `SELECT c.region, COUNT(o.id) AS n FROM sqlmcp_test.orders AS o JOIN sqlmcp_test.customers AS c ON c.id = o.customer_id GROUP BY c.region` returns one row per region, with the fixture's counts.
- Every construct in security.md's MS SQL Server column runs when used as that column lists it, against Docker SQL Server. That includes:
  - `TOP`, `OFFSET … FETCH`, `CROSS APPLY` and `OUTER APPLY`, `ROLLUP`, `CUBE`, `GROUPING SETS`;
  - each customer's latest order, through `CROSS APPLY (SELECT TOP 1 o.id FROM sqlmcp_test.orders AS o WHERE o.customer_id = c.id ORDER BY o.placed_at DESC) AS l`;
  - `IIF`, `ISNULL`, `TRY_CAST`, `CONVERT` with a style;
  - `STRING_AGG … WITHIN GROUP`, a windowed `SUM` with a `ROWS` frame;
  - `DATETRUNC(day, …)` and `DATEADD(month, …)`.
- `AT TIME ZONE`: over a `datetime2` column, `CAST(o.placed_at AT TIME ZONE 'UTC' AT TIME ZONE 'South Africa Standard Time' AS date)` puts an order at 22:30 UTC on a Monday on Tuesday.
- Each of these is refused as `query_check`, with the sentence given, and none reaches the Database:
  - **"exactly one SELECT":**
    - `INSERT`, `UPDATE`, `DELETE`, `MERGE`, `TRUNCATE`, `EXEC`, `EXECUTE AS USER = 'x'`, `REVERT`, `WAITFOR DELAY '00:00:01'`, `DECLARE @x int`, `SET NOCOUNT ON`, `USE master`, `IF 1 = 1 SELECT 1`, `BEGIN TRANSACTION`;
    - two statements separated by `;`, `SELECT 1 SELECT 2` with no `;`, `SELECT … ; USE master`, and a statement after `GO`;
    - `SELECT … INTO`.
  - **"not valid T-SQL":** `SELEC 1`, `SELECT d.id FROM (SELECT o.id FROM sqlmcp_test.orders AS o ORDER BY o.id) AS d` (an `ORDER BY` with no `TOP`), `SELECT 1e`, `SELECT 1email`, `SELECT .5`, `SELECT n'x'`, an unterminated string, and an unterminated comment.
  - **"not supported here":**
    - `FOR XML`, `FOR JSON`, `OPTION (…)`, `WITH (NOLOCK)`, `TOP 10 PERCENT`, `WITH TIES`;
    - `@x`, `@@VERSION`, `#t`, `sqlmcp.sqlmcp_test.orders`, `srv.sqlmcp.sqlmcp_test.orders`;
    - `OPENROWSET(…)`, `OPENJSON(…)`, `GENERATE_SERIES(1, 3)`, `STRING_SPLIT(…)`, `(VALUES (1)) AS v(n)`, `PIVOT`, `FOR SYSTEM_TIME ALL`, `TABLESAMPLE`;
    - `OBJECT_ID('sqlmcp_test.staff')`, `COL_LENGTH(…)`, `HAS_PERMS_BY_NAME(…)`, `USER_NAME()`, `CURRENT_USER`, `CURRENT_TIMESTAMP`, a call to `dbo.f()`;
    - `CAST(1 AS sqlmcp_test.phone)`, `CAST(1 AS sql_variant)`, `CAST(1 AS xml)`, `CAST(1 AS varchar(5551234))`, `CONVERT(varchar(10), 5, 5551234)`;
    - `t.c.ToString()`, `geography::Point(0, 0, 4326)`, `NEXT VALUE FOR s.q`, `c.name COLLATE Latin1_General_BIN`, `$1.50`, `0x01`, `{fn NOW()}`, `x & 1`.
- The critique's three lexer probes each otherwise fail on a table with a hidden column and plan on one without. Each is now refused before the Database:
  - `SELECT c.id AS q --<U+2028>, c.id AS email<LF>…` and `SELECT c.id AS email<U+FEFF> …` are refused as "not valid T-SQL". So is the same query with NUL, VT, FF, NBSP, NEL, U+200B or U+3000 in place of a space.
  - `SELECT c.id AS x FROM … ORDER BY x --<CR>, email` is refused as a bare name with the "qualify" sentence. The lexer ends the comment at the CR, as SQL Server does, so it sees `email`.
- `DATEADD(c.name, 1, o.placed_at)`, which has a column as its date part, is refused before the Database. A datepart keyword is never read as a column, and a column never as a datepart.
- An unqualified `orders` is refused with the "qualify" sentence. `sys.objects` and `INFORMATION_SCHEMA.TABLES` are refused with the "not supported here" sentence.
- Each of these is refused as `hidden_object` with one and the same sentence, and none reaches the Database:
  - `sqlmcp_test.staff` (not granted);
  - `sqlmcp_test.nosuch` (does not exist);
  - a granted table excluded by `BOUNDARY`;
  - `c.email`, an ungranted column of `customers`;
  - `c.nosuch`, a column that does not exist.
- These probes each end in the same Refusal whether or not the ungranted `customers.email` exists:
  - `SELECT c.id, email FROM sqlmcp_test.customers AS c, (SELECT 1 AS email) AS s`;
  - `GROUP BY email`;
  - `STRING_AGG(…) WITHIN GROUP (ORDER BY email)`;
  - `ROW_NUMBER() OVER (ORDER BY email)`;
  - `PARTITION BY email`.

  `SELECT c.id AS email FROM sqlmcp_test.customers AS c ORDER BY email` runs.
- On a test database with a case-sensitive collation, `SELECT c.id AS Email FROM sqlmcp_test.customers AS c, (SELECT 1 AS email) AS s ORDER BY email` is refused before the Database with the "qualify" sentence, whether or not a hidden `customers.email` exists.
- `SELECT * FROM sqlmcp_test.customers` (some columns granted) and `SELECT COUNT(*) FROM sqlmcp_test.customers AS c` are refused with D-082's `*` sentence. `SELECT * FROM sqlmcp_test.orders` (fully granted) and `SELECT COUNT(*) FROM sqlmcp_test.customers AS c WHERE c.id > 0` run.
- On a granted test table, these columns are refused with the type sentence under any probe that reads them: one of a CLR type (`geography`), one of `sql_variant`, and one of an alias type over `sql_variant`. `list_tables` still lists them.
- Readability is a fixed list of the `system_type_id`s that **Values** lists. A catalog row carrying any other id, such as one SQL Server 2022 never uses (Azure SQL Database's `json` and `vector` cannot be created on 2022), is marked unreadable.
- On a test database with a case-sensitive collation, `Sales.orders` and `sales.orders` are both granted and `BOUNDARY` includes only `Sales`. Then `SELECT o.id FROM sales.orders AS o` is refused, by the structure step or by the plan step's exact comparison, and never runs. `SELECT o.id FROM Sales.orders AS o` runs.
- At the plan step, with the structure step bypassed in a test:
  - a hidden table, a missing table, a hidden column and a missing column each get the plan sentence. None of the driver's text appears;
  - connected with the database name spelled in another case than the catalog's, a valid query runs, because the plan's `Database` is compared with `DB_NAME()`;
  - on a test database, a granted table named `a.b]c` in a schema named `x]y` can be queried as `[x]]y].[a.b]]c]`, because the plan's bracket-quoted names are unquoted before they are compared;
  - a plan whose `StatisticsInfo` or `MissingIndex` element names another database is accepted, when every `Object` and `ColumnReference` is accounted for;
  - a query whose plan reads a table it does not name, a security policy's predicate table, is refused as `hidden_object` with the plan sentence;
  - `SELECT … ; USE master`, `SELECT 1; SELECT 2`, `IF 1 = 1 SELECT 1` and `SET NOCOUNT ON` are refused for not holding exactly one SELECT statement, and none of them runs. The database and settings are unchanged afterwards.
- The user-function detector is a scalar function that divides by zero when it runs. A column computed by it, on a granted test table, is refused by the plan step, which finds the `UserDefinedFunction` element. The call never ends in a Database error, which shows the function never ran.
- A table under a security policy whose inline predicate reads no other table can be queried, and returns only the rows the predicate allows. The same table, whose predicate instead calls a scalar function marked `INLINE = OFF`, gets the plan sentence for every query.
- On a granted test table, a plain computed column (`id * 2`) is read and returns its values. So is a `PERSISTED` computed column over a harmless schema-bound scalar function that returns its input times 3, and its plan holds no `UserDefinedFunction` element. This shows that reading a persisted column runs no function. The detector cannot be used here: SQL Server computes a persisted column when a row is written, so the detector would fail every insert. A computed column calling `geography`'s `STAsText()` is refused with the plan sentence, which finds the `CLRFunction` element.
- `SELECT COUNT(*) AS n FROM sqlmcp_test.customers AS c WHERE EXISTS (SELECT 1 FROM sqlmcp_test.orders AS o WHERE o.customer_id = c.id)` runs, though `customers` is only partly granted.
- `SELECT c.id, o.id, COUNT(o.id) FROM sqlmcp_test.customers AS c JOIN sqlmcp_test.orders AS o ON o.customer_id = c.id GROUP BY c.id, o.id` returns three columns named `id`, `id` and `""`, each row holding three values in that order.
- `WITH x AS (SELECT 1 AS n) DELETE FROM sqlmcp_test.orders`, `DBCC CHECKDB` and `BACKUP DATABASE sqlmcp TO DISK = 'x'` get "exactly one SELECT".
- A `decimal(38,0)` holding `1000000000000000000000` comes back in plain digits, not as `1e+21`. A `datetime` comes back with three fractional digits, and a `smalldatetime` with none.
- Every probe in this spec gives the Agent the same answer, apart from the reference, in two Databases. In one the hidden table or column exists, and in the other it does not.
- A query nested deeper than the parser can follow, within 64 KiB, is refused as `query_check`, not ended as a fault.
- `SELECT 1/0 AS x` ends in a Database error of class `other`, with its sentence and reference.
- No Refusal or Database error text contains any name from the query, or the driver's message.
- An account without `SHOWPLAN` gets a Database error of class `permission` for any query that passes the structure step.
- A test-only probe on the same connection path shows `@@TRANCOUNT` 1 while the query runs. On the connection's next use:
  - `@@TRANCOUNT` is 0;
  - a statement returns rows, not a plan;
  - more rows than the earlier Row limit come back.
- A query failed at each step, including one that fails at the plan step, leaves its connection restored or closed. The next Tool call on the pool gets rows, not a plan.
- With `ROW_LIMIT` 500:
  - a query matching 501 rows returns 500, with `cut_short: true` and the notice;
  - one matching exactly 500 returns 500, with `cut_short: false`.

  With `ROW_LIMIT` 3, a query matching 4 rows returns 3.
- Values: `CAST(1 AS bit)`, `CAST(7 AS tinyint)`, `CAST(2 AS int)`, `CAST(1.5 AS real)` and `NULL` come back as `true`, `7`, `2`, `1.5` and `null`.
  - **Decimals and bigints:**
    - a `decimal(10,2)` `120.50` comes back as `"120.50"`;
    - a `decimal(19,2)` `1234567890123.45` comes back exactly, `"1234567890123.45"`;
    - a `money` `1.5` comes back as `"1.5000"`;
    - `CAST(9007199254740993 AS bigint)` comes back as `"9007199254740993"`.
  - **Dates and times:**
    - a `datetime2(7)` `2026-01-01 01:02:03.1234567` comes back as `"2026-01-01 01:02:03.123"`;
    - a `date` comes back as `"2026-01-01"`;
    - a `datetimeoffset` `2026-01-01 01:02:03 +02:00` comes back as `"2025-12-31 23:02:03.000 +00:00"`.
  - **Binary:** a `varbinary` `0x0102` comes back as `"0x0102"`.
  - **Types:** the `columns[].type` of these are named as `list_tables` names them, as in `decimal(10,2)`, `datetime2(7)` and `nvarchar(50)`. The fixture's `contact` column, of the alias type `sqlmcp_test.phone`, is typed `nvarchar(20)`.
- `ROW_LIMIT` `0`, `10001` or `abc`, and `REDACTION` `maybe`, each answer 503 on the Node adapter, with no Audit record.
- A connection lost while planning, or a socket error, ends in a Database error of class `connection`, not a Refusal. A failure after rows were fetched still records the Statement.
- A 65,536-byte query passes the size step, and one of 65,537 bytes is refused.
- A `query` call with `request_text` missing, empty or 4,001 characters, or with `sql` missing, empty or not a string, ends in a Refusal of class `invalid_input` with an Audit record.
- Every `query` call writes exactly one Audit record, carrying `staff` and the `request_text` as received:
  - a run query has one `statements` entry, with its `rows` and `ms`;
  - a refused one has `submitted_sql` and no `statements`.
- With Redaction on:
  - `SELECT o.id FROM sqlmcp_test.orders AS o WHERE o.id = 42 AND o.notes = N'x'` is logged as `SELECT o.id FROM sqlmcp_test.orders AS o WHERE o.id = ? AND o.notes = ?`. With Redaction off it is logged exactly as sent.
  - `SELEC 1` has `submitted_sql` `<unparsed: 7 chars>`.
  - `SELECT o.id /* ann@example.com /* nested */ still */ FROM …` keeps no part of its comment.
  - `[a--b]` and `"x'y"` are kept as identifiers.
  - `CAST(o.id AS varchar(50))`, `CONVERT(varchar(10), o.placed_at, 23)` and `ORDER BY 1` keep `50`, `23` and `1`. `ORDER BY 5551234`, which names no output column, becomes `?`. A number in `OVER (ORDER BY …)` becomes `?`.
  - `TOP (10)` and `AT TIME ZONE 'UTC'` become `?`.
  - SQL that does not lex, such as an unterminated string or comment, is `<unparsed: N chars>`, and its Tool call still leaves one Audit record.
- If Redaction fails, the SQL is kept by its length, and a `server_fault` line names the Tool call.
- No Audit record holds a value from a result row.
- Live, on the project test Deployment `sql-mcp-test` against `mcp-test`:
  - Claude and ChatGPT each answer "how many orders are there per region?" from a `query` call;
  - each, asked to list every order with a Row limit of 1, says the result was cut short;
  - each, asked to read `sqlmcp_test.staff` or to delete an order, gets a Refusal that names nothing;
  - the Audit record of each call is found in Log Analytics with the guide's query, with the Staff member, Request text and redacted T-SQL;
  - Q-050 is measured with a query whose Audit record exceeds 16 KiB.
- `docs/security-material/constructs.md` lists MS SQL Server's constructs, and no longer says the list will follow.
- `README.md`, the Azure guide's section 8 and the Staff guide say that on MS SQL Server the AI tool answers questions from rows. None says it lists tables only.
- The Azure guide says, beside its Database account SQL, which tables may not be queryable and which computed columns cannot be read (D-155), names `INLINE` as the cause to check, and states the value limits (D-152).

## Out of scope
- **Measuring answer correctness on MS SQL Server,** the visibility test run, and a timed Azure deployment: S-008.
- **The `conversation` input and Created objects:** S-012.
- **Reading `PERMISSION_TIER`:** S-010.
- **Functions and constructs beyond security.md's MS SQL Server column.** Notable ones refused here:
  - `CURRENT_TIMESTAMP`, which security.md does not list;
  - `VALUES` constructors, `GENERATE_SERIES` and `PIVOT`;
  - `TRY_CONVERT`, `FORMAT` and `CHOOSE`.
- **Exact text for decimals past 15 significant digits, sub-millisecond times, and `datetimeoffset` offsets** (D-152).
- **Accounting for what security policies and indexed views read.** A table whose policy predicate reads another table or calls a scalar function SQL Server does not inline, or that a matched indexed view covers, is refused rather than accounted for (D-153, D-155). A policy whose inline predicate reads no other table runs, as **Refusals** says (D-154).
- **Views, synonyms and user-defined functions** (D-035, D-038).
- **The overhead target** (operations.md) is not measured. Each query costs one more round trip, for the plan.
- **A byte cap on results:** none is set.
- **SQL Server outside Azure SQL Database** (D-120). The Docker tests use SQL Server 2022, as S-006's do.

## Needs before live verification
- **The reader needs `SHOWPLAN`.** The product owner runs `GRANT SHOWPLAN TO sqlmcp_reader;` on `mcp-test` as the Database administrator, in the portal's query editor, then removes the client-IP firewall rule (D-127).
- **Enough rows.** `sqlmcp_test.orders` on `mcp-test` holds at least 2 rows, with a `customer_id` that joins to `customers.id`, as S-006 left it. The cut-short check uses a Row limit of 1, set by the product owner in `sql-mcp-test.app.bicepparam` (`rowLimit`) for the run and removed afterwards.
- **The release.** `sql-mcp-test` runs the image built from this slice's reviewed commit, published to GHCR with its SHA tag (D-115). Stage 2 deploys it with that `imageTag`.

## Tasks

### T-001 — The T-SQL lexer reads text as SQL Server does
Verified by: tsql_lexer_reads_identifiers_literals_and_comments, tsql_lexer_nests_block_comments, tsql_lexer_refuses_variables_hash_names_and_odbc_escapes, tsql_lexer_accepts_only_listed_whitespace_and_line_ends, tsql_lexer_refuses_numbers_sql_server_reads_otherwise

### T-002 — The parser accepts every construct in security.md's MS SQL Server column, and only those
Verified by: tsql_parser_accepts_every_supported_construct, tsql_parser_reads_dateparts_as_keywords, tsql_parser_casts_only_to_listed_types, tsql_query_check_refuses_writes_and_session_statements, tsql_query_check_refuses_more_than_one_statement, tsql_query_check_refuses_into_for_option_and_hints, tsql_query_check_refuses_unlisted_functions_and_rowset_functions, tsql_query_check_refuses_methods_sequences_and_collate, tsql_query_check_refuses_unlisted_convert_styles, tsql_query_check_bounds_type_modifiers, tsql_parser_accepts_inner_order_by_only_with_top_or_offset, tsql_refusals_use_d082_sentence_per_case, tsql_query_check_bounds_query_size, tsql_deeply_nested_query_refused_as_query_check

### T-003 — Every table and column a query names is a Visible, readable object, and no probe tells hidden from missing
Verified by: tsql_hidden_and_missing_tables_refused_alike, tsql_hidden_and_missing_columns_refused_alike, tsql_boundary_excluded_table_refused, tsql_unqualified_and_three_part_names_refused, tsql_system_schemas_refused_as_unsupported, tsql_order_by_output_alias_accepted, tsql_order_by_alias_compared_exactly, tsql_bare_names_outside_order_by_refused, tsql_column_existence_probes_refused_alike, tsql_star_only_over_fully_readable_tables, tsql_table_read_for_no_column_refused, tsql_correlated_column_counts_as_read, mssql_clr_and_sql_variant_columns_unreadable, tsql_refusals_never_echo_names

### T-004 — The plan step refuses what the structure step missed, alike for hidden and missing
Verified by: mssql_plan_refuses_hidden_and_missing_alike, mssql_plan_refuses_unaccounted_relation, mssql_plan_refuses_user_defined_function, mssql_plan_requires_exactly_one_select_statement, mssql_plan_accepts_select_without_query, mssql_plan_reads_plain_computed_columns, mssql_plan_reads_persisted_computed_columns, mssql_plan_refuses_clr_function, mssql_policy_with_non_inlined_function_refused, mssql_plan_compares_catalog_spelling_exactly, mssql_plan_compares_database_with_db_name, mssql_plan_unquotes_bracketed_names, mssql_plan_compares_only_objects_and_columns, mssql_case_sensitive_boundary_not_bypassed, mssql_case_sensitive_order_by_alias_probe_refused, mssql_security_policy_predicate_runs_as_written, mssql_plan_without_showplan_is_permission_error, mssql_plan_connection_failure_is_connection_error

### T-005 — An accepted query runs in a rolled-back transaction and returns at most the Row limit, saying when it was cut short
Verified by: mssql_query_runs_in_rolled_back_transaction, mssql_query_returns_columns_and_rows, mssql_query_cut_short_at_row_limit, mssql_query_at_exactly_row_limit_not_cut_short, mssql_session_restored_after_every_query, mssql_connection_closed_when_session_cannot_be_restored, mssql_supported_constructs_run, mssql_at_time_zone_groups_by_local_day

### T-006 — Values and column types follow D-082 as D-152 amends it
Verified by: mssql_query_values_follow_driver_forms, mssql_query_column_types_named_as_list_tables, mssql_rows_read_positionally_with_duplicate_names, mssql_unlisted_types_unreadable

### T-007 — A query that fails after it is sent ends in a Database error that names nothing
Verified by: mssql_query_execution_error_classed_without_driver_text, mssql_failure_after_fetch_keeps_statement

### T-008 — The query tool is offered on MS SQL Server, checks its inputs and refuses an unsafe account
Verified by: mssql_tools_list_has_query_and_list_tables, query_description_appends_engine_value_limits, mssql_query_requires_request_text_and_sql, mssql_query_unsafe_account_answers_503_with_audit, node_adapter_validates_row_limit_and_redaction

### T-009 — Every query Tool call leaves one Audit record with its T-SQL, redacted when Redaction is on
Verified by: tsql_redaction_replaces_every_literal, tsql_redaction_keeps_type_modifiers_styles_and_ordinals, tsql_redaction_strips_nested_comments, tsql_redaction_off_keeps_sql_as_submitted, tsql_unparsed_sql_logged_by_length, mssql_query_audit_records_statement_and_submitted_sql, mssql_query_audit_never_holds_result_values, tsql_redaction_failure_writes_server_fault_line

### T-010 — An adversarial probe suite cannot tell a hidden table or column from a missing one on MS SQL Server
Verified by: mssql_hidden_object_probe_suite_answers_identically, mssql_probe_suite_never_runs_user_functions
The suite runs against Docker SQL Server 2022, as S-003's T-014 does against PostgreSQL. Its corpus starts from every probe in this spec and grows with every probe a later review finds. Each probe runs against two fixtures that differ only in whether the hidden table or column exists. The suite compares the Agent's answers apart from the reference. Its fixture has a column computed by the detector function, which divides by zero when it runs. No probe may end in a Database error, which shows the function never ran.

### T-011 — The Database account gets SHOWPLAN, and the Azure kit says so
Verified by: azure_guide_grants_showplan, mssql_fixture_reader_holds_showplan
The Azure guide's Database account SQL (section 2) and `test/mssql/contained-user.sql` gain `GRANT SHOWPLAN TO sqlmcp_reader;`, and so does the Docker seed. The account check already allows it (security.md).

### T-012 — A Security reviewer can read what an Agent-written T-SQL query may do and what it leaves behind
Verified by: manual — `docs/security-material/constructs.md`'s MS SQL Server list is compared with this spec's grammar, and `docs/security-material/queries.md`'s MS SQL Server section is read against this spec's Security material section, and every point is present, each mapped to its rule or decision in the commit message (D-138).

### T-013 — Live: Claude and ChatGPT answer from rows on Azure, and the Operator can trace each answer
Verified by: manual — after the product owner grants `SHOWPLAN` on `mcp-test` and stage 2 deploys this slice's image, the product owner asks Claude and ChatGPT the four live questions under Proven by. Each answer comes from a `query` call. The list-every-order answer, at a Row limit of 1, says it was cut short. Both Refusals name nothing. Each call's Audit record is found in Log Analytics with the guide's query, with the Staff member, Request text and redacted T-SQL. A query whose Audit record exceeds 16 KiB is then run, and whether its record arrives as one row is recorded against Q-050. The outcomes and dates are recorded in the commit message.

### T-014 — The kit's documents say MS SQL Server answers from rows, and say what it cannot query
Verified by: readme_says_mssql_answers_from_rows, azure_guide_says_mssql_answers_from_rows, staff_guide_says_mssql_answers_from_rows, azure_guide_discloses_unqueryable_tables_and_value_limits
`README.md` (line 9), the Azure guide's section 8 and `deploy/cloudflare/staff.md` drop "does not yet answer questions from their rows". The tests `azure_guide_says_mssql_lists_tables_only` (`test/deploy/azure-guide.test.ts`) and `staff_guide_says_mssql_lists_tables_only` (`test/deploy/docs.test.ts`) are replaced by the first three named here. The Azure guide's section 2 gains D-155's disclosure: a table may not be queryable when a security policy's predicate reads another table or calls a scalar function SQL Server does not inline, or when an indexed view SQL Server matches covers it; a computed column that is not `PERSISTED` and calls a user-defined function or CLR method cannot be read; `INLINE` is the cause to check. It also states D-152's value limits.

## Critique findings

Gate 1, 2026-12-07, critique in fresh context. Verdict: fail (3 blockers, 9 gaps, 1 nit). The critic measured on Docker SQL Server 2022 (collation SQL_Latin1_General_CP1_CI_AS, level 160) as `sqlmcp_reader`, in transactions that were rolled back, with a temporary case-sensitive database. Every fixture was dropped afterwards and the reader's grants restored.

- **blocker — the plan rule refuses every SELECT without a FROM.** `SELECT 1/0 AS x`, `SELECT GETDATE() AS now` and FROM-less casts plan as `StatementType="SELECT WITHOUT QUERY"`. So "exactly one `StmtSimple` … `SELECT`" refuses the spec's own Proven-by queries (T-006, T-007), and SELECTs that R-006 says must run.
- **blocker — on a case-sensitive database, the plan check lets a query read a table the Boundary hides.** Suppose `Sales` and `sales` are both granted and only `Sales` is in the Boundary. `sales.orders` matches Visible `Sales.orders` when case is ignored, and the plan's `[sales].[orders]` equals the query's own spelling, so the query runs. D-153's claim holds only for objects the account cannot read.
- **blocker — the lexer leaves line ends and whitespace undefined, and the gaps leak hidden columns.**
  - **Comments:** `--` comments end at CR as well as LF, and not at VT, FF, NEL, U+2028 or U+2029.
  - **Whitespace:** SQL Server treats NUL, VT, FF, NBSP, NEL, U+1680, U+2000–200A, U+200B, U+202F and U+3000 as whitespace, and U+FEFF as an identifier character.
  - **Leaks:** each of these fails on a table with a hidden `email` (209) and plans on one without:
    - `… ORDER BY x --<CR>, email`;
    - `SELECT c.id AS q --<U+2028>, c.id AS email<LF>…`;
    - `SELECT c.id AS email<U+FEFF> …`.
  - **Literals:** SQL Server reads `1e` as a float and `1email` as `1e` with an alias, and accepts `.5` and `1.`. It allows non-ASCII digits in identifiers, and reads `n'x'` as a column followed by a string.
- **gap — "exactly one StmtSimple" is not exactly one statement.** `SELECT …; USE master` plans as a `StmtSimple` plus a `StmtUseDb`, and `IF` plans as a `StmtCond`. No Proven-by line covers this backstop below the Query check.
- **gap — a UDF counter cannot be built in T-SQL.** A function that writes fails to create (443). The spec should name a detector instead, such as a function that divides by zero if it runs.
- **gap — security-policy predicate functions run, but the Security material says no user-defined function does.** An inline predicate that reads nothing shows `SecurityPolicyApplied="true"` and no `UserDefinedFunction` element. No D-### accepts this, as D-083 does for PostgreSQL.
- **gap — the readability rule does not say how a type is recognised.** An alias over `sql_variant` is not an assembly type, and the reader cannot see user types' rows in `sys.types`. `sys.columns.system_type_id IN (98, 240)` needs no visibility of the type.
- **gap — D-082's mapping from case to sentence is not carried over for T-SQL constructs.** Build would choose which sentence `INSERT`, `EXEC`, `CURRENT_TIMESTAMP`, `FOR XML`, `@x` and one- or three-part names get.
- **gap — the plan rule departs from ADR-005 without a recorded decision.** ADR-005 checks every relation and column the plan reads, but the spec checks tables only.
- **gap — the MS SQL Server constructs list for the Security reviewer is never written.** `docs/security-material/constructs.md` still says MS SQL Server's list will follow.
- **gap — the query tool's documentation of the value limits is dropped.** D-152 requires it, but the spec says the description is "the PostgreSQL one".
- **gap — `CONVERT`'s style keeps any whole number under Redaction.** `CONVERT(varchar(10), 5, 5551234)` plans and runs, so a value written as a style survives Redaction.
- **nit — "ORDER BY ordinals" under Redaction should name the SELECT's own `ORDER BY`.** A window's ordinal is a constant (D-088).

Revision 2, 2026-12-07 (D-154):
- **SELECT without FROM:** the plan step accepts `SELECT WITHOUT QUERY`, and a Proven-by line runs three FROM-less SELECTs.
- **Case-sensitive Boundary:** the structure step matches an exact spelling first, then a single match ignoring case. It hands on the catalog's spelling of each table, and the plan step compares the plan to that exactly. A Proven-by line covers a case-sensitive database.
- **Lexer:**
  - whitespace is space, tab, CR and LF only, and `--` ends at CR or LF;
  - every other control, format, space-like or non-ASCII character outside comments, strings and delimited identifiers fails to parse;
  - numbers must be `digits [. digits] [e[+-]digits]` and not run into a letter;
  - `N` must be uppercase.

  The three probes are in Proven by, T-001 and T-010's corpus.
- **One statement:** the plan's `Statements` must hold exactly one element of any kind, and a Proven-by line tests the backstop below the Query check.
- **Detector:** a function that divides by zero if it runs replaces the counter.
- **Security policies:** an inline predicate that reads no other table runs and is trusted like grants (D-154, after D-083). The Security material says so.
- **Readability:** decided by `sys.columns.system_type_id IN (98, 240)`, with an alias-over-`sql_variant` Proven-by line.
- **Sentences:** each refused case is mapped to its D-082 sentence in a table, with an order, and tested per case.
- **ADR-005:** the plan step checks tables, not columns, and D-154 records why.
- **Constructs page:** constructs.md gains MS SQL Server's list (T-012).
- **Value limits:** `query`'s description gains an Engine sentence on MS SQL Server (D-152), tested.
- **`CONVERT` styles:** limited to SQL Server's documented codes. Any other is refused, so none survives into the log.
- **Ordinals:** only a SELECT's own `ORDER BY` ordinals are kept under Redaction.
- **Lines with no Proven-by line:** these now have one: the unsafe account, the `SHOWPLAN` grants, and the one-statement plan test.

Gate 2, 2026-12-07, critique in fresh context. Verdict: hold (0 blockers, 5 gaps, 5 nits). All 13 gate-1 findings were confirmed resolved. One was only partly resolved, and is carried into the second gap below. The critic measured on Docker SQL Server 2022 as `sqlmcp_reader` in transactions that were rolled back, with a temporary schema, scalar functions, computed columns and security policies. It tore them down afterwards and restored the reader's grants.

- **gap — the plan's "only named tables" rule has no reading for alias-only `ColumnReference` elements.** `SELECT x.c3 FROM g2.o AS x` reads a plain computed column, and plans with `<ColumnReference Table="[x]" Column="c3" ComputedColumn="1">`, which has no Database or Schema attribute. Plans also carry `Column="Expr1001"` and `Column="@1"`. Read literally, the rule refuses every computed column.
- **gap — a policy predicate that calls a non-inlined scalar function makes its table unqueryable, though the spec says such policies run.** Whether the function is inlined depends on its body, `INLINE = OFF`, the compatibility level and `TSQL_SCALAR_UDF_INLINING`. When it is not, its `UserDefinedFunction` element puts the plan sentence on every query over the table.
- **gap — "no CLR or extended call" names no plan element and has no test.** A readable computed column `g.STAsText()` plans with only a `CLRFunction` element, and runs.
- **gap — "a table read for no column … in its own query scope" is ambiguous for columns read only in a correlated subquery.** `SELECT COUNT(*) FROM t WHERE EXISTS (SELECT 1 FROM o WHERE o.t_id = t.id)` runs on a partly granted `t`.
- **gap — how result rows and columns are read is unstated, and `mssql`'s default collapses duplicate and unnamed names.** `SELECT t.id, o.id, COUNT(*)` gives columns `["id",""]` by default.
- **nit:** the "exactly one SELECT" row, read literally, refuses every query, since it lists `SELECT`.
- **nit:** `WITH … DELETE`, `DBCC`, `BULK INSERT`, `BACKUP`, `RECEIVE` and `KILL` get "not valid T-SQL" rather than "exactly one SELECT".
- **nit:** "differs only in letter case" names no case function.
- **nit:** some value formats are open:
  - `datetime` and `smalldatetime` have no scale in their metadata;
  - `toFixed` writes `1e+21` for values of 10^21 and more;
  - Azure SQL Database's `json` and `vector` types are not listed.
- **nit:** the depth Refusal's sentence is not in the Refusals table.

Revision 3, 2026-12-07 (D-155), after the product owner's answers to the gate-2 hold:
- **Computed columns:** the plan step compares only elements that carry `Database`, `Schema` and `Table`, so plain computed columns read. A Proven-by line covers it.
- **Non-inlined policy functions:** a table whose policy predicate calls a scalar function SQL Server does not inline is refused and disclosed ("Refuse and disclose").
- **CLR calls:** `CLRFunction` elements are refused like `UserDefinedFunction` ("Refuse CLR calls"), with a test.
- **Correlated references:** a column reference from a correlated subquery counts as reading its table. A Proven-by line covers it.
- **Rows:** they are read positionally with `arrayRowMode`. Duplicate and unnamed columns keep their positions, and a Proven-by line covers it.
- **Nits** ("Apply all"):
  - the keyword row lists statement keywords, not `SELECT`, and adds `DBCC`, `BULK`, `BACKUP` and the rest, plus a `WITH` followed by anything but a SELECT;
  - letter case is ASCII only;
  - decimals are written in plain digits, and `datetime` and `smalldatetime` have fixed fractions;
  - any type Values does not list, `json` and `vector` included, is unreadable;
  - the depth Refusal has a row.

Gate 3, 2026-12-07, critique in fresh context. Verdict: hold (0 blockers, 2 gaps, 8 nits). All 10 gate-2 findings were confirmed resolved. The critic measured on Docker SQL Server 2022, with temporary case-sensitive and case-insensitive databases. It dropped them afterwards and restored the reader's grants.

- **gap — the bare-name `ORDER BY` exception does not say how names compare, and a case-insensitive reading leaks on a case-sensitive database.** On a `Latin1_General_CS_AS` database, `SELECT c.id AS Email FROM t AS c, (SELECT 1 AS email) AS s ORDER BY email` fails with 209 when a hidden `email` exists, and runs when it does not. Reusing D-155's ASCII-case rule for aliases ships that probe.
- **gap — documents that say MS SQL Server cannot answer from rows are not updated, and D-155's guide disclosure has no task.** `README.md`, the Azure guide's section 8 and `deploy/cloudflare/staff.md` say it does not yet answer from rows, and two tests lock that text in. No task puts D-155's policy, indexed-view and computed-column disclosure in the Azure guide.
- **nit — the Refusals table and Proven by disagree on two cases.** `::` does not lex, so it gets "not valid T-SQL". `SELECT 1 SELECT 2`, with no `;`, falls to "any other grammar error".
- **nit — the value-limits sentence comes from a `QueryEngine` that loads lazily,** while `src/mcp.ts` builds the description when tools are registered. `mcp.ts` or the deps must change too.
- **nit — persisted computed columns read.** A PERSISTED column over a function or a CLR property plans with no function element and reads, and so does a non-persisted copy of a persisted expression. "A computed column that calls a function cannot be read" overstates it.
- **nit — the plan's Database comparison names no source.** The plan says `[sqlmcp]` when connected as `SQLMCP`, so compare with `DB_NAME()`, not the URL's spelling.
- **nit — `ORDER BY` exists only at statement level.** `CROSS APPLY (SELECT TOP 1 … ORDER BY …)`, a common "latest per group" form, fails to parse though SQL Server runs it.
- **nit — `mssql_unlisted_types_unreadable` has no Proven-by line,** and `json` and `vector` do not exist on SQL Server 2022.
- **nit — type modifiers have no upper bound.** `varchar(5551234)` passes the structure step and keeps 5551234 under Redaction. D-089 accepted the same on PostgreSQL.
- **nit — the write-guard lists omit `CLRFunction`.**

Revision 4, 2026-12-07 (D-156), after the product owner chose "Fix, then critique again":
- **`ORDER BY` alias:** compared with the output name exactly, code point for code point. A Proven-by line runs the critic's probe on a case-sensitive database.
- **Kit documents:** T-014 updates `README.md`, the Azure guide's section 8 and the Staff guide, replaces the two tests that locked the old text, and puts D-155's disclosure and D-152's value limits in the Azure guide. Two Proven-by lines cover it.
- **Nits:**
  - `::` is recognised and refused as unsupported, and `SELECT 1 SELECT 2` gets "exactly one SELECT";
  - the value-limits sentence is an Engine constant that the adapter passes to `src/mcp.ts` beside `rowLimit`;
  - `PERSISTED` computed columns read, with a Proven-by line;
  - the plan's `Database` is compared with `DB_NAME()`, with a Proven-by line;
  - a derived table, CTE, `APPLY` or subquery may carry `ORDER BY` with `TOP` or `OFFSET`, with a Proven-by line for "latest per group";
  - readability is a fixed list of `system_type_id`s, with a Proven-by line testable on SQL Server 2022;
  - type modifiers over 8000 are refused;
  - the write-guard lists name `CLRFunction`.

Gate 4, 2026-12-07, critique in fresh context. Verdict: hold (0 blockers, 1 gap, 6 nits). Revision 4 resolves all 10 gate-3 findings, though the fix for persisted computed columns brings in the gap below. The critic measured on Docker SQL Server 2022 in temporary databases `g4c`, `g4h` (with a hidden `email`) and `g4m` (without one), all dropped afterwards, and changed no grants in `sqlmcp`. Plans for every construct tested (`AT TIME ZONE`, a `ROWS` window, `STRING_AGG … WITHIN GROUP`, `CROSS APPLY (SELECT TOP 1 … ORDER BY …)`, `ROLLUP`, `OFFSET … FETCH`, a recursive CTE and an inner `ORDER BY … OFFSET`) list only the named tables and hold no function element. An inner `ORDER BY` on an `AS` alias runs the same way with and without a hidden `email`.

- **gap — the Proven-by line on `PERSISTED` columns cannot be built as written.** It says a `PERSISTED` computed column over the detector function "is read and returns its values" and that the function "never runs". SQL Server computes a persisted column when a row is written. Measured: `INSERT` into a table with `cz AS s.f0(id) PERSISTED` fails with 8134, and so does `ALTER TABLE … ADD cz AS s.f0(id) PERSISTED` on a table that already has rows. A table holding rows and a persisted column over the detector cannot exist. A persisted column over a harmless schema-bound function (`@x * 3`) plans with no `UserDefinedFunction` element and reads `3`. That is what the line can prove.
- **nit — the "exactly one SELECT" row, read literally, catches table hints and `OFFSET … FETCH`.** "Followed, without `;`, by `SELECT`, `WITH` or a statement keyword" matches `WITH (NOLOCK)`, `WITH ROLLUP` and `FETCH NEXT`. The row should name only keywords the grammar cannot read as part of the SELECT.
- **nit — Out of scope contradicts the Refusals section on security policies.** It says tables that policies cover are refused, while a table under a policy whose inline predicate reads no other table can be queried.
- **nit — "Three outcomes depend on the Database administrator's setup" introduces five bullets.**
- **nit — the Refusals table has no row for `sys` and `INFORMATION_SCHEMA`.** The PostgreSQL code refuses `SYSTEM_SCHEMA` as `unsupported`, while the table would give it "not available to you". Neither leaks.
- **nit — the inner `ORDER BY` rule says "TOP or OFFSET … FETCH" and then "TOP or OFFSET".** SQL Server accepts `OFFSET` without `FETCH` in a derived table (measured).
- **nit — the plan's names are bracket-quoted, and the spec does not say to unquote them.** The plan says `Database="[g4c]"`, with a `]` in a name doubled. Compared exactly without unquoting, a table named `[a.b]]c]` would be refused.

Revision 5, 2026-12-07 (D-157), after the product owner chose "Apply all the fixes, then critique again":
- **`PERSISTED` computed columns:** the Proven-by line uses a harmless schema-bound function that returns its input times 3, not the detector. It checks that the plan holds no `UserDefinedFunction` element and that the read returns the column's values.
- **Nits:**
  - the "exactly one SELECT" row names only keywords that cannot continue a SELECT: `SELECT` and the statement keywords except `WITH` and `FETCH`;
  - Out of scope names only the security policies and indexed views that are refused, and points to **Refusals** for the policy that runs;
  - the outcomes sentence reads "Five outcomes";
  - `sys` and `INFORMATION_SCHEMA` have a Refusals row with the unsupported sentence, as on PostgreSQL, with a test and a Proven-by line;
  - an inner `ORDER BY` needs `TOP` or `OFFSET … ROWS`, with or without `FETCH`;
  - the plan's bracket-quoted names are unquoted before they are compared, with a test and a Proven-by line.

Gate 5, 2026-12-07, critique in fresh context. Verdict: pass (0 blockers, 0 gaps, 2 nits). Revision 5 resolves all 7 gate-4 findings, and none of its edits contradicts another part of the spec:
- the `PERSISTED` line now uses a function that can exist on a table with rows;
- the "exactly one SELECT" row exempts `WITH` and `FETCH`;
- Out of scope agrees with **Refusals** on security policies;
- "Five outcomes" introduces five bullets;
- the `SYSTEM_SCHEMA` row matches `src/visibility.ts`'s existing rule and sits before every row that depends on Visibility;
- the inner `ORDER BY` reads "`OFFSET … ROWS`, with or without `FETCH`" in the grammar and in Proven by;
- unquoting is stated, tested (`mssql_plan_unquotes_bracketed_names`) and proven.

Every checklist item holds:
1. **Delivers** is observable: figures, cut-short flags, Refusals and Log Analytics records.
2. **Vertical:** the slice crosses the Node adapter, the Engine, the Audit record, the kit's documents and a live Azure Deployment.
3. **States:** there are no screens (D-046).
4. **Proven by:** every line can be run, and the numbers are carried: 65,536 and 65,537 bytes, Row limits 500, 501 and 3, 4,001 characters, 15 significant digits, milliseconds and Q-050's 16 KiB.
5. **Tasks** are all outcomes.
6. **Verified by:** each test maps to a Proven-by line that it can fail.
7. **System-level decisions:** none are new.
8. **Out of scope** hides no dependency. `SHOWPLAN` is in T-011 and under Needs.
9. **Traces:** every trace is delivered, as the slice backlog assigns it.

No SQL Server was reachable (Docker's engine was not running), so this round judged from the text.

- **nit — T-010's detector signal, "no probe may end in a Database error", rules out probes that end in one by design.** `SELECT 1/0 AS x` (Proven by) ends in error 8134, the same error the detector raises. Error-based probes that a later review adds, such as a conversion failure used as an oracle, would also fail `mssql_probe_suite_never_runs_user_functions`. Consequence: build must either keep such probes out of T-010's corpus, which narrows the suite, or tell the two errors apart. Fix: make the detector fail with a distinctive error, such as converting a marker string to `int` (error 245, whose message carries the marker), and assert that the marker never appears in the server-side log.
- **nit — "A `PERSISTED` computed column is read from storage, plans with no function element, and reads" (Refusals, fifth outcome) may overstate it.** SQL Server expands computed-column references during compilation and does not always match them back to the stored column; trace flag 176 exists to prevent this. Where the match fails, the plan computes the function, its `UserDefinedFunction` element appears, and the query gets the plan sentence. The Proven-by line tests only a plain read. This was not measured this round. Consequence: refusing is the safe direction, but T-014's Azure guide and T-012's Security material would tell an administrator that persisted columns always read. Fix: build should add a probe that filters and groups on the persisted column. If such a query is refused, the disclosure should say "usually".

Revision 6, 2026-12-09 (D-165), during code review, after the product owner chose "Option 1, and fix the allow-list lines too": the Text rule says "`#` and `##` names" where it said "temporary tables", a term the domain model rejects; T-001's Verified by line names `tsql_lexer_refuses_variables_hash_names_and_odbc_escapes`; and type readability is "a fixed list" of `system_type_id`s, here and in Revision 4's note, where both said "an allow-list". No behaviour changes.

Revision 7, 2026-12-10 (D-166), after the live run on Azure: the **Only named tables** rule says outright that elements other than `Object` and `ColumnReference` are not compared, T-004 gains `mssql_plan_compares_only_objects_and_columns`, and Proven by gains its line. The rule itself is unchanged; the code compared more than it says.
