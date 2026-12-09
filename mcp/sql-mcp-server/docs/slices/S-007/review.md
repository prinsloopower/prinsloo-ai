# Review — S-007

Reviewed: commits eb09c1a..6ca45c9 (diff 836cef1..6ca45c9) against the slice spec.
Tests: `npm test` → 24 failed, 379 passed, 100 skipped (503); 19 of 68 files failed.
13 failures are `test/export/export.test.ts`, caused by this diff (blocker below;
reproduced alone with `npx vitest run test/export` → 13 failed, 6 passed). The
other 11 failures and all 100 skips are integration files that could not reach
the Docker databases (PostgreSQL on 55432, MS SQL Server on 51433), so this run
did not confirm the slice's own integration tests (`plan.int`, `query.int`,
`probe.int`, `showplan.int`; T-004 to T-007, T-010, T-011).
Typecheck: `npm run typecheck` → passes.

## blocker — test comments cite register IDs and security.md, so the clean-copy export is refused
Where: test/mssql/plan.int.test.ts:56
Axis: spec and scope
`release/export.ts:79` (`PROCESS`) refuses any file that refers to the
development process. Eight new comment lines do so: test/mssql/plan.int.test.ts:56,
:180, :182; test/mssql/plan.test.ts:14; test/mssql/probe.int.test.ts:15;
test/tsql/constructs.ts:2; test/tsql/grammar.test.ts:257;
test/tsql/lexer.test.ts:80 (D-153, D-157, D-158, D-159, D-082, `security.md`).
`npm run export` therefore fails and no D-111 clean copy can be released. 13
`export.test.ts` tests that were green before this diff now fail. The "tests
gate passed" commit is not true of the tree as committed.

## gap — T-010's probe corpus omits probes the spec names
Where: test/mssql/probe.int.test.ts:61
Axis: spec and scope
`PROBES` leaves out the three lexer probes Revision 2 places in T-010's corpus
(U+2028 in a comment, U+FEFF in an identifier, `ORDER BY x --<CR>, email`), the
window and ordered-set probes (`STRING_AGG … WITHIN GROUP (ORDER BY email)`,
`ROW_NUMBER() OVER (ORDER BY email)`, `PARTITION BY email`) and
`DATEADD(c.name, …)`. Only the unit tests over the fake catalog check them, so
Proven by's "every probe in this spec … in two Databases" is not shown for them,
and the corpus later reviews grow starts without the probes that leaked at gate 1.

## gap — probe suite still detects with "no Database error", which D-158 replaced
Where: test/mssql/probe.int.test.ts:180
Axis: spec and scope
D-158 says the suite shows the detector never ran by the marker never appearing
in any probe's server-side error, so that probes ending in a Database error by
design may join. Line 180 still asserts no `database_error` outcome and empty
`db.errors`, which is stricter, so the marker check at :179 adds nothing. A
probe such as `SELECT 1/0` would fail `mssql_probe_suite_never_runs_user_functions`,
so it cannot join the corpus.

## gap — the plan check's table set is named with a rejected domain term
Where: src/engine/mssql.ts:91
Axis: standards and naming
`allowed` uses "allowed object", which the domain model rejects as an alias of
Visible object. The set holds only the tables the query named, which is narrower
than Visible. PostgreSQL calls it `accounted` (src/engine/postgres.ts:184). A
reader who trusts the name would think the plan may read any Visible table,
which is the distinction the `hidden_object` refusal rests on.

## gap — the error-number lookup is written twice
Where: src/engine/mssql.ts:38
Axis: standards and naming
`numberOf` repeats `classifyMssqlError`'s three-place search (src/engine/mssql.ts:24).
`mssqlPlanFailure` relies on both to treat error 262 as a `permission` Database
error. If only one is updated, for example after a tedious upgrade, a SHOWPLAN
denial becomes a plan Refusal. The Operator then sees refused queries instead of
a Deployment setup error.

## gap — a second `SYSTEM_SCHEMA` with the same name and a different rule
Where: src/engine/tsql-structure.ts:26
Axis: standards and naming
`src/visibility.ts:14` already exports `SYSTEM_SCHEMA`, which matches
case-sensitively. The local one matches case-insensitively. A change to the
system-schema list has to be made in both places, and T-SQL code that imports
the shared name gets the wrong rule with no error.

## nit — one sentence has three names
Where: src/engine/mssql.ts:56
Axis: standards and naming
It is `MSSQL_VALUE_LIMITS` here, `querySentence` in src/app.ts:27 and
src/mcp.ts:34, and `engineSentence` in src/tools/query.ts:12. A search for one
name misses the other two.

## nit — `QueryEngine.name` holds a dialect but is documented as the Engine's name
Where: src/engine/mssql-query-engine.ts:7
Axis: standards and naming
The value is "T-SQL", which the spec requires, but the doc comment at
src/engine/database.ts:60 says "The Engine's name". A later slice that reuses
`.name` to name the Engine would print "T-SQL".

## nit — the Engine's files use two prefixes, and its function names differ from PostgreSQL's
Where: src/engine/tsql-structure.ts:1
Axis: standards and naming
The files are split between `mssql-` and `tsql-`. The functions are
`checkTsqlStructure`/`redactTsql`, against PostgreSQL's
`checkStructure`/`redactSql`, and there are four error classes against
pg-parser's one. A search for `src/engine/mssql*` misses the structure step.

## nit — `MAX_TYPES` reads as a maximum
Where: src/engine/tsql-parser.ts:133
Axis: standards and naming
It is the set of types that take `max`, and it sits beside `MAX_DEPTH`, which
really is a maximum. `MAX_LENGTH_TYPES` would avoid that.

## nit — the type-name fallback is `"unknown"`, where PostgreSQL uses `"user-defined"`
Where: src/engine/mssql.ts:114
Axis: standards and naming
If the fallback ever triggers, the Agent sees a type name that neither
`list_tables` nor the other Engine uses.

## nit — an export shim and a double blank line are left in postgres-structure.ts
Where: src/engine/postgres-structure.ts:13
Axis: both
`QUERY_MAX_BYTES` and `utf8Length` moved to `database.ts` but are re-exported
here, so one constant has two import paths. There is also a double blank line
near :501.

## nit — the table lookup re-implements `match()` inline
Where: src/engine/tsql-structure.ts:177
Axis: standards and naming
`table()` repeats the exact-then-case-fold matching instead of calling `match()`
(src/engine/tsql-structure.ts:32). A change to D-155's case rule could reach
columns but not tables.

## nit — timing uses `performance.now()` directly
Where: src/engine/mssql.ts:418
Axis: standards and naming
`PostgresDatabase` takes an injectable `now`. `MssqlDatabase` does not, so a
unit test cannot pin the Audit record's `ms` on MS SQL Server.

## nit — a failed session restore is dropped with no comment at the catch
Where: src/engine/mssql.ts:387
Axis: standards and naming
The intent is documented on `query`, but there is no comment at the catch site.
If restores keep failing, the Operator sees only slower queries.

## nit — misplaced line break in a doc comment
Where: src/engine/tsql-redact.ts:11
Axis: standards and naming
The line starts `*. Anything else…`.

## nit — the cut-short notice and the staff-guide wording are proven only indirectly
Where: test/mssql/query.int.test.ts:128
Axis: spec and scope
The test asserts `cutShort` only at the Database layer. The notice comes from
shared tool code that is tested on PostgreSQL. `test/deploy/docs.test.ts:147`
asserts a sentence that already applied to every Engine. If tool wiring that
only MS SQL Server uses dropped the notice, nothing would catch it.

Verdict: fail (1 blocker, 5 gaps, 11 nits)
