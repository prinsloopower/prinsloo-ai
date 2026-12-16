# Review — S-014

Round 7. Reviewed: commit 2de8842 (the rework being 6af0ad4..2de8842) against the slice spec, each axis in its own fresh context.
Tests: `npx vitest run --project default` → 551 passed, 0 failed; `npx vitest run --project mssql` → 83 passed, 1 failed (`mssql_connects_with_test_ca`, a connection error while the other reviewer shared the database; run alone, test/mssql/pool.int.test.ts → 6 passed); `npx vitest run test/export` → 21 passed; `npx tsc --noEmit` passes.

Round 1 (0c9b455) failed with 5 blockers, 13 gaps and 1 nit; round 2 (9c87610) with 2 blockers, 9 gaps and 1 nit; round 3 (928637c) with 1 blocker, 9 gaps and 1 nit; round 4 (1751405) held with 0 blockers, 3 gaps and 6 nits; round 5 (85f7ec0) with 0 blockers, 2 gaps and 6 nits; round 6 (6af0ad4) with 0 blockers, 2 gaps and 6 nits. Both reviewers found every round-6 finding fixed, apart from part of one nit, below. The spec-and-scope reviewer found nothing further: rule 3 and the remove section hold, and every change traces to a round-6 finding.

## nit — the new purge-place constant misses an existing copy
Where: deploy/azure/lib/survey.ts:183
Axis: standards and naming
`PURGE_WHERE` (azure-view.ts) writes where a deleted Key Vault is purged once, but survey.ts:183 keeps its own copy, one comma different, so a rewording of the constant leaves this message on the old path.

## nit — the 7-day wording is shared only inside remove.ts
Where: deploy/azure/lib/remove.ts:15
Axis: standards and naming
`FOR_GOOD` is private to remove.ts; apply.ts:146 and plan.ts:111-112 word the 7-day fact their own way, so they can drift from remove's messages. Nothing shown is wrong: base.bicep sets the retention to 7 days.

## nit — the firewall line comes before the line that introduces the rule
Where: deploy/azure/lib/remove.ts:190
Axis: standards and naming
"If Azure does not let you add the firewall rule, setup cannot check the Database account either" is printed above the NOT CHECKED line that first mentions the temporary rule, so "the firewall rule" and "either" refer forward.

Not checked by either: real Azure refusing a firewall rule, a resource read, a deletion or a read of deleted vaults for lack of rights; and everything T-011 and T-012 cover.

Verdict: pass (0 blockers, 0 gaps, 3 nits)
