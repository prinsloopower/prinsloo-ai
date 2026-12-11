# Review — S-007

Reviewed: commit 8fed0d6 (diff 836cef1..8fed0d6) against the slice spec. This is
the second round. The first round failed with 1 blocker, 5 gaps and 11 nits
(commit 6aaf475). The fixes are commit 42c8ff7, and D-164 records them.
Tests: `npm test` → 503 passed, 0 failed, 0 skipped (68 files). Both Docker
databases were up, so the slice's own integration files ran: `plan.int`,
`query.int`, `probe.int` and `showplan.int`. `test/export/export.test.ts` passes.
Typecheck: `npm run typecheck` → passes.
Export: `release/export.ts`'s `checkTree` over the files the export copies finds
no reference to the development process from this slice.

What happened to the first round's findings:
- The blocker is resolved: test comments no longer cite register IDs or `security.md`.
- All five gaps are resolved: `accounted`, one `numberOf`, `TSQL_SYSTEM_SCHEMA`,
  T-010's corpus with the probes the spec names, and the detector shown by its
  marker alone.
- Six nits are resolved. Five are left on purpose under D-164 and appear below.
  The cut-short nit also remains.

## Round 3
Reviewed: commit 752e997, with a fresh-context check of the whole slice for
every rejected domain alias, and of the fix commits cdbc4ee and 752e997.
Tests: `npm test` → 503 passed, 0 failed (68 files).

The round-2 gap is resolved. The rejected term "temporary table" named T-SQL
`#` tables in docs/security-material/constructs.md:25 and
src/engine/tsql-lexer.ts:104. It also appeared in T-001's test name and in the
slice spec. All of these now say "`#` and `##` names". The test is renamed
`tsql_lexer_refuses_variables_hash_names_and_odbc_escapes` and recorded red
again. The spec also stops calling type readability "an allow-list" (D-165,
the spec's Revision 6). The red-count nit is resolved by D-164's correction.

## Round 5
Reviewed: commit c89d39e (diff c50ae8d..c89d39e), both axes in fresh context.
Tests: `npm test` → 504 passed, 0 failed (68 files). `npm run typecheck` passes.
Targeted: `npx vitest run test/mssql/plan.test.ts test/mssql/plan.int.test.ts`
→ 18 passed. `test/export/export.test.ts` → 19 passed.

The round-4 blocker is resolved: `checkMssqlPlan` compares only `Object` and
`ColumnReference` elements, as the spec says.

Narrowing it lets no read through. In plans generated on SQL Server 2022, the
only other elements naming a table were `StatisticsInfo` and `MissingIndex`, and
every table read had an `Object`. Policy predicates, matched indexed views and
temporal history were all refused. One behaviour changes: when the optimizer
removes a hidden table from the plan and reads nothing from it, the query now
runs. That matches the spec.

Not confirmed: that this is enough on Azure. The optimizer's warnings hold
`ColumnReference` elements, which are still compared. If Azure wrote its
internal ID there, valid queries would be refused, not hidden rows shown. T-013
tests it live.

## Round 4
Reopened on 2026-12-10, after the live run on Azure found the blocker below.

The blocker, now resolved: the plan check refused most real queries on Azure SQL Database.
Where: src/engine/mssql.ts:93
Axis: spec and scope
The spec's plan step compares each `Object` and `ColumnReference` element's
database, schema and table. `checkMssqlPlan` compares every element that
carries those three attributes, so it also compares `StatisticsInfo`, the
statistics the optimizer used. On Azure SQL Database that element names the
database by an internal ID, not by `DB_NAME()`. Any query whose plan uses
statistics, such as a join or a `GROUP BY`, is refused as `hidden_object`. On
`sql-mcp-test`, "How many orders are there per region?" was refused, and the
Agent worked around it by reading both tables. Past the Row limit, that
gives wrong figures. SQL Server 2022 in Docker names the database the same in
every element, so no test failed.

## nit — `idp` names the Identity provider in the slice's tool test
Where: test/mssql/tool.test.ts:24
Axis: standards and naming
The domain model rejects "IdP" as an alias of Identity provider. The slice
copies a convention the codebase already uses (`IDP_ISSUER` in src/config.ts,
and `const idp` in test/node/adapter.test.ts), so renaming it here alone would
make this slice differ from the rest. It needs either a codebase-wide rename or
a recorded exception, as "login" has.

## nit — the spec's Text rule now repeats `#` in its own gloss
Where: docs/slices/S-007/spec.md:33
Axis: standards and naming
"identifiers starting `@`, `@@` or `#` (… `#` and `##` names)" no longer says
what a `#` name is. The obvious gloss, "session", is itself a rejected alias of
Created object.

## nit — one sentence has three names
Where: src/engine/mssql.ts:57
Axis: standards and naming
It is `MSSQL_VALUE_LIMITS` here, `querySentence` in src/app.ts:27 and
src/mcp.ts:34, and `engineSentence` in src/tools/query.ts:12. A search for one
name misses the other two. Left under D-164.

## nit — the Engine's files use two prefixes, and its function names differ from PostgreSQL's
Where: src/engine/tsql-structure.ts:1
Axis: standards and naming
The files start with either `mssql-` or `tsql-`. The functions are
`checkTsqlStructure`/`redactTsql`, against PostgreSQL's `checkStructure`/`redactSql`.
A search for `src/engine/mssql*` misses the structure step. Left under D-164.

## nit — the type-name fallback is `"unknown"`, where PostgreSQL uses `"user-defined"`
Where: src/engine/mssql.ts:115
Axis: standards and naming
If the fallback ever triggers, the Agent sees a type name that neither
`list_tables` nor the other Engine uses. Left under D-164.

## nit — the table lookup re-implements `match()` inline
Where: src/engine/tsql-structure.ts:177
Axis: standards and naming
A change to the case rule could reach columns but not tables. Left under D-164.

## nit — timing uses `performance.now()` directly
Where: src/engine/mssql.ts:420
Axis: standards and naming
A unit test cannot pin the Audit record's `ms` on MS SQL Server the way it can
on PostgreSQL. Left under D-164.

## nit — the space-variant lexer probes are not in T-010's two-database corpus
Where: test/mssql/probe.int.test.ts:89
Axis: spec and scope
NUL, VT, FF, NBSP, NEL, U+200B and U+3000 in place of a space are tested only in
test/tsql/lexer.test.ts:71. They are refused at the lexer before any Database is
reached, so comparing two Databases would add little. Still, the corpus is not
literally "every probe in this spec".

## nit — the cut-short notice is not shown at the tool level on MS SQL Server
Where: test/mssql/query.int.test.ts:128
Axis: spec and scope
`cutShort` is asserted only at the Database layer. If tool wiring that only
MS SQL Server uses dropped the notice, no test would catch it.

## nit — the code does not say why only two plan elements are compared
Where: src/engine/mssql.ts:93
Axis: standards and naming
The reason is in the test, the spec and D-166 only. A later reader could take
the filter for a narrowed safety check and widen it; the new test would fail.

## nit — the loop and its filter both name their variable `e`
Where: src/engine/mssql.ts:93
Axis: standards and naming
Readability only.

## nit — "objects" in `mssql_plan_compares_only_objects_and_columns` can be misread
Where: test/mssql/plan.test.ts:27
Axis: standards and naming
It means the plan's `Object` elements. In the domain model an Object is a table
or a column.

## nit — the deployment record predates the live run
Where: docs/slices/S-007/deploy.md:27
Axis: standards and naming
It says no query has run on Azure. The next deployment rewrites it.

## nit — "Other elements are not reads" is too broad
Where: docs/slices/S-007/spec.md:100
Axis: spec and scope
`RemoteQuery` and `RemoteScan`, for linked servers and Azure external tables,
are reads with no `Object`. The check never covered them, so nothing is lost,
but a later slice on external tables could trust the sentence.

Verdict: pass (0 blockers, 0 gaps, 14 nits)
