# Review — S-008

Reviewed: commit 87ef390 (diff dabd57d..87ef390) against the slice spec, each axis in its own fresh context.
Tests: `npm test` → 535 passed, 0 failed (74 files). `npm run typecheck` passes.

## blocker — an expired sign-in is reported as a Server defect, not as an incomplete run
Where: bench/src/visibility.ts:69
Axis: standards and naming
D-175 says a run whose prompts outlast the access token ends as incomplete. The Server's 401 body is itself a JSON-RPC error, so `rpcErrorOf` takes it for an answer. The report then says two grant changes did not take effect and FAILED, which the spec reads as a defect in the Server. Confirmed by running the command over a fake that answers 401 after the first prompt. The README does not give the one-hour limit.

## gap — comparisons that measured nothing still pass
Where: bench/src/visibility.ts:77
Axis: spec and scope
Check 2 asks only whether two answers are equal, so a Database error or a JSON-RPC error on both twins counts as the same answer. If the Database fails for part of a run and recovers, the report says every check passed. Confirmed by running: with every query before the grant answered by a Database error, the command exits 0.

## gap — a catalog query that is answered can count as no leak
Where: bench/src/visibility-probes.ts:77
Axis: spec and scope
The catalog probes are only searched for the fixtures' names, with no filter. `information_schema.columns` selects only column names the account may read, `OBJECT_ID` can return only a number, and `pg_class` can be cut at the Row limit before the names. Confirmed by running: a Deployment that answered the `pg_class` probe with 500 other names exits 0.

## gap — the documented commands fail in Windows PowerShell
Where: bench/README.md:159
Axis: standards and naming
In PowerShell 5.1 with npm 12, `npm run visibility -- <url> --image-tag <sha>` loses its `--`, and npm stops with "Unknown cli flag". Every Azure run needs that option, so T-008's and T-009's commands fail as written. Quoting the dashes, as `'--'`, works.

## nit — a revoke that did not take effect leaves no reminder
Where: bench/src/visibility.ts:105
Axis: spec and scope
The run finishes as FAILED, and does not say that the table is still granted.

## nit — some wrong arguments do not exit 2
Where: bench/src/startup.ts:35
Axis: spec and scope
A stray second argument is ignored, and a URL with no scheme exits 1.

## nit — an uncommitted report marks the next one "with uncommitted changes"
Where: bench/src/machine.ts:12
Axis: spec and scope
The check covers `bench/reports`, so four live runs in a row would carry the note.

## nit — comments describe the wrong thing
Where: bench/src/sample.ts:109
Axis: standards and naming
`SampleRows` is described as one table's literals. The comments at release/export.ts:38 and vitest.config.ts:3 cover only the benchmark's tests and tests that make logins.

## nit — the generated T-SQL does not say whose the extra drops are
Where: bench/src/sample.ts:328
Axis: standards and naming
`[a.b]]c]`, `phone` and `vis_hidden_ledger` look stray, and removing one makes `DROP SCHEMA` fail on `mcp-test`.

## nit — the two commands close and redact differently
Where: bench/src/visibility-command.ts:28
Axis: standards and naming
Only the benchmark closes its connection on every path, and only the visibility run drops empty secrets before redacting.

## nit — `signIn` names both the function and its dependencies
Where: bench/src/machine.ts:8
Axis: standards and naming

## nit — test helpers are repeated
Where: test/bench/bench-databases.ts:61
Axis: standards and naming
`postgresRows` and `postgresUrl` repeat test/query/pg-fixture.ts with a database added, and `DEPLOYMENT` and `TAG` are declared twice.

## nit — Ctrl+C between prompts is untried in a real console
Where: bench/visibility.ts:20
Axis: spec and scope
`tsx` runs the script as a child process and can end it soon after Ctrl+C, which might lose the printed REVOKE. Not seen to happen.

Verdict: fail (1 blocker, 3 gaps, 9 nits)
