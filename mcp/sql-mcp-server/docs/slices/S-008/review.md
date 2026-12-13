# Review — S-008

Round 2. Reviewed: commit f92fb2b (diff dabd57d..f92fb2b) against the slice spec, each axis in its own fresh context.
Tests: `npm test` → 540 passed, 0 failed (74 files). `npm run typecheck` passes.

## gap — a Database failure on the missing twin is reported as a leak, not as an incomplete run
Where: bench/src/visibility.ts:91
Axis: spec and scope
The spec stops the run as incomplete when a probe gets a Database error or a JSON-RPC error, except one that only the hidden name meets. `compare` does not look at which twin failed, or whether the same one failed both times, so any difference on the second attempt fails check 2. Two badly timed Database faults then read as a defect in the Server, and after the revoke they read as a revoke that did not take effect. Confirmed by running three cases over the fake Deployment: the missing twin failing twice, and the twins failing in turn before and after the revoke. It cannot turn a failure into a pass. The standards axis found the same fault, as a nit: the comment at line 84 and the "failed twice" message at line 92 describe something the code does not do.

## nit — the generated SQL is not covered by the line-ending rule
Where: .gitattributes:7
Axis: standards and naming
The `*.sql` rule covers only `deploy/`. A Windows clone with `core.autocrlf=true` would check out `bench/sample-db.mssql.sql` with CRLF, and `both_samples_rebuild_from_one_seed` would fail with nothing changed. `bench/sample-db.sql` already had this problem.

## nit — unused `env` fields in a test table
Where: test/bench/visibility.mssql.int.test.ts:38
Axis: standards and naming
Both are `{}` and never read, so a setting added there would be ignored.

## Round 1 findings
Round 1 reviewed 87ef390 and failed with 1 blocker, 3 gaps and 9 nits; its text is in commit f1fdd4c. Both axes checked their own findings again:
- The blocker, the 3 gaps and 8 of the nits are fixed.
- The repeated test helpers are partly fixed. `postgresRows` and `postgresUrl` still repeat `test/query/pg-fixture.ts`, on purpose (D-176).
- Ctrl+C no longer passes through `tsx` as a separate process, but nobody has tried it in a real Windows console. It is to be tried once by hand before T-009.

Verdict: hold (0 blockers, 1 gap, 2 nits)
