# Review — S-014

Round 4. Reviewed: commit c92fe0e (the rework being 928637c..c92fe0e) against the slice spec as revised at 14041cc, each axis in its own fresh context.
Tests: `npx vitest run --project default` → 547 passed, 0 failed; `npx vitest run --project mssql` → 84 passed, 0 failed; `npx vitest run test/export` on the committed tree → 21 passed; `npx tsc --noEmit` passes.

Round 1 (0c9b455) failed with 5 blockers, 13 gaps and 1 nit; round 2 (9c87610) with 2 blockers, 9 gaps and 1 nit; round 3 (928637c) with 1 blocker, 9 gaps and 1 nit. Both reviewers found every round-3 blocker and gap fixed, and all but one point of its nit.

## gap — remove stops, deleting nothing, when the person may not open the firewall
Where: deploy/azure/lib/remove.ts:131
Axis: spec and scope
With a code, `remove` may open the firewall to check the Database account. When the person has no right on the Database server, which is usual when a Database administrator holds it, `az sql server firewall-rule create` fails with AuthorizationFailed. That is a `CallFailed`, not a `SetupStopped`, so it is thrown on, and `remove` stops in its listing before any deletion while the Container App keeps billing. Rule 3 and the spec's remove section say a part setup cannot reach never stops the others.

## gap — a part remove could not see neither keeps the setup file nor changes "is removed"
Where: deploy/azure/lib/remove.ts:65
Axis: both
`remains` counts only parts seen and not deleted. An unseen resource, an unseen registration or an unchecked account go only into `left`, so the setup file and its approved code are deleted and the run says "The Deployment … is removed." The doc on `removeListed` (remove.ts:185) and this comment say the file stays until all setup made is gone, which the code does not do.

## gap — the new SQL Server test copies the existing hand-off fixture, and has already drifted
Where: test/deploy/azure-handoff-roles.mssql.int.test.ts:8
Axis: standards and naming
It copies the account, mark, `summary`, `handoff`, `drop` and setup of azure-handoff.mssql.int.test.ts instead of adding one test there. Its `summary` leaves out the column, so it could not tell a column grant from a table grant; two fixtures for one SQL will diverge further.

## nit — a permission setup does not manage keeps the account from ever being done
Where: deploy/azure/lib/plan.ts:78
Axis: spec and scope
A NOTE counts as a difference, but no SQL setup gives takes it back, and the note does not name the object, so `apply` stops on every run until the Database administrator works out the REVOKE.

## nit — this round's tests are on no Verified-by line
Where: docs/slices/S-014/spec.md:209
Axis: spec and scope
The nine new tests are not named under T-004, T-005, T-007 or T-008, so the lint does not keep them.

## nit — a positional flag where the codebase uses an …OrUnseen function
Where: deploy/azure/lib/azure-view.ts:166
Axis: standards and naming
`findResources(…, true)` says nothing at the call site, and "unseen" enters `Found` for every caller, where `registrationOrUnseen` keeps it to `remove`.

## nit — the tables fallback trims another message by its exact words
Where: deploy/azure/lib/setup.ts:252
Axis: standards and naming
If the message at setup.ts:152 is reworded, the replace does nothing and the repetition returns, with no test to catch it.

## nit — wording by string surgery, and "in the database" twice
Where: deploy/azure/lib/remove.ts:205
Axis: standards and naming
`A${theirSteps.slice(1)}` capitalises a shared phrase by slicing; apply.ts:207 prints "in the database X. Run this in the database, never in master."

## nit — small points
Where: deploy/azure/lib/plan.ts:145
Axis: standards and naming
`"unread" in database` is tested again inside the `!read` branch; the credential shape at plan.ts:254 is written inline instead of extending `Registration`; `toPlannedAccess` reads as a conversion; `azure_plan_settings_read_plainly` does not say what it checks; the new test file's `MARK` holds a mark value where names.ts's `MARK` is the tag's name.

Not checked by either: real Azure refusing a firewall rule, a resource read or a deletion for lack of rights; what Microsoft Graph returns for `/applications(appId=…)` without rights; and everything T-011 and T-012 cover.

Verdict: hold (0 blockers, 3 gaps, 6 nits)
