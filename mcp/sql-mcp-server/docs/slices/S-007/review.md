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

## gap — the rejected term "temporary table" names T-SQL `#` tables
Where: docs/security-material/constructs.md:25
Axis: standards and naming
The domain model rejects "temporary table" as an alias of Created object. The
same phrase is at src/engine/tsql-lexer.ts:104. A Security reviewer reading the
Security material in the domain's terms would conclude that Created objects are
refused on MS SQL Server, but they are Visible in their Conversation. Both lines
are new in this slice. Fix: write "`#` and `##` names" in both places.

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

## nit — the fix commit says seven tests were recorded red, but there are six records
Where: .sdlc/red.jsonl:591
Axis: spec and scope
Commit 42c8ff7's message says seven, and `red.jsonl` gained six. A reader
auditing the records against the commit message looks for a seventh that does
not exist.

## nit — the cut-short notice is not shown at the tool level on MS SQL Server
Where: test/mssql/query.int.test.ts:128
Axis: spec and scope
`cutShort` is asserted only at the Database layer. If tool wiring that only
MS SQL Server uses dropped the notice, no test would catch it.

Verdict: hold (0 blockers, 1 gap, 8 nits)
