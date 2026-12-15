# Review — S-014

Round 5. Reviewed: commits 7fb40fa and 406104b (the rework being 1751405..406104b) against the slice spec as revised at 7fb40fa, each axis in its own fresh context.
Tests: `npx vitest run --project default` → 549 passed, 0 failed; `npx vitest run --project mssql` → 84 passed, 0 failed; `npx vitest run test/export` → 21 passed; `npx tsc --noEmit` passes.

Round 1 (0c9b455) failed with 5 blockers, 13 gaps and 1 nit; round 2 (9c87610) with 2 blockers, 9 gaps and 1 nit; round 3 (928637c) with 1 blocker, 9 gaps and 1 nit; round 4 (1751405) held with 0 blockers, 3 gaps and 6 nits. Both reviewers found every round-4 gap and nit fixed, apart from one case of the second gap, below.

## gap — a soft-deleted vault remove cannot see is left out, and the setup file is deleted
Where: deploy/azure/lib/remove.ts:228
Axis: spec and scope
When `deletedVault` is "unseen", `removeListed` skips the purge and adds nothing to `left`, `remains` or `unchecked`. With rights on the resource group only, the first `remove` deletes the vault, cannot purge it and keeps the setup file; the second run, with the same code, cannot see the deleted vault, prints "The Deployment … is removed." and deletes the setup file, while the vault holds its name for up to 7 days and nothing tells the Operator. Rule 3 and the remove clause added this round say a part setup could not check is listed, with steps, and keeps the file.

## gap — the removal list promises to delete the setup file where it is now kept
Where: deploy/azure/lib/remove.ts:158
Axis: standards and naming
`describe` always lists the setup file under "Removing the Deployment … deletes:", though `remove` now keeps it whenever a part is NOT CHECKED, and those NOT CHECKED lines are printed just below. The Operator approves a list that says the file goes, and is then told it was kept.

## nit — a Database server the person can no longer see is reported as gone
Where: deploy/azure/lib/remove.ts:114
Axis: spec and scope
`findServer` lists only servers the person may read, so one they lost the right to read is "no longer in this subscription", and its account is taken as gone with it, so the setup file is deleted. The output still gives the SQL that drops the account; only the reason and the kept record are wrong, and only when rights change after deploying.

## nit — the note's query is repeated per permission and untested
Where: deploy/azure/lib/account.ts:166
Axis: both
The same `class NOT IN (0, 1, 3)` query is attached to each unmanaged permission, so three print it three times, and azure_plan_keeps_warnings_for_a_handed_over_account checks only "also holds IMPERSONATE", so the query could break unnoticed.

## nit — "ask whoever administers the subscription to delete it" written out twice
Where: deploy/azure/lib/remove.ts:217
Axis: standards and naming
The phrase is copied into the refused and the unseen messages (:217 and :225); rewording one leaves the other behind, where the Entra steps at :263 are shared.

## nit — the two "For the Database administrator" texts disagree
Where: deploy/azure/lib/plan.ts:181
Axis: standards and naming
`forTheAdministrator` names the database; the hand-off text two lines below is hand-written and does not, so one plan can say it both ways.

## nit — a test's expected value comes from its case labels
Where: test/deploy/azure-setup.test.ts:1212
Axis: standards and naming
`toBe(!what.endsWith("is gone"))` derives whether the file is kept from each case's description, so rewording a label silently flips the expectation.

## nit — an unchecked cast, and arrow exports among functions
Where: deploy/azure/lib/azure-view.ts:165
Axis: standards and naming
`look(…, false) as Promise<Found[]>` asserts what the compiler cannot check, and the two new exports are `const` arrows where the file's others are `async function`.

Not checked by either: real Azure refusing a firewall rule, a resource read, a deletion or a read of deleted vaults for lack of rights; and everything T-011 and T-012 cover.

Verdict: hold (0 blockers, 2 gaps, 6 nits)
