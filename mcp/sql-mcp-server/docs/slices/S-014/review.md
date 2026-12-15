# Review — S-014

Round 3. Reviewed: commit 021e717 (the rework being 9c87610..021e717) against the slice spec as revised at 14041cc, each axis in its own fresh context.
Tests: `npx vitest run` → 15 failed, 607 passed (622), all 15 in test/export/export.test.ts. `npx tsc --noEmit` passes.

Round 1 (0c9b455) failed with 5 blockers, 13 gaps and 1 nit; round 2 (9c87610) with 2 blockers, 9 gaps and 1 nit, which it traced to the spec's part on other people's rights. The spec was revised, and both reviewers found every round-2 blocker and gap fixed: `apply` no longer reports ready without the planned access, `remove` finishes without rights on the registration, and the rest.

## blocker — the clean-copy export is refused
Where: test/deploy/azure-handover.test.ts:6
Axis: both
The new test file's header comment names the slice, which the export refuses as a reference to the development process. All 15 export tests fail, `export_ships_azure_setup_and_skill` among them, so no clean copy for Operators can be made. The full run before the commit passed only because the file was not yet committed, and the export reads committed files.

## gap — remove stops when a resource cannot be seen
Where: deploy/azure/lib/azure-view.ts:168
Axis: spec and scope
`findResources` turns only a 404 into "absent"; a 403 on any resource stops `remove` before it lists or deletes anything. Rule 3 wants an unseen part listed as NOT CHECKED and the rest deleted.

## gap — a resource left for lack of rights does not say who deals with it
Where: deploy/azure/lib/remove.ts:194
Axis: spec and scope
A refusal from Azure, a 403 included, is reported with Azure's first line and "run the same command again", which does not help someone without the right. Rule 3 asks for who deals with each part, and how.

## gap — the setup file goes while things setup made are left
Where: deploy/azure/lib/remove.ts:66
Axis: spec and scope
It is kept only for a resource stuck in deletion or an open firewall rule, not for a registration Entra refused to delete, an account the Database refused to drop, or a vault that was not purged. The spec keeps it while anything setup made is left.

## gap — the SQL for an account without the mark can never succeed
Where: deploy/azure/lib/plan.ts:72
Axis: standards and naming
For an account that signs in without the mark, `accessChange` gives `anyAccountSql`, which throws on exactly that account, under the words "The password stays as it is" though it holds `<password>`. `apply` then waits with no step that works.

## gap — a handed-over account hides the plan's warnings
Where: deploy/azure/lib/plan.ts:121
Axis: standards and naming
The new "done" and "change" branches come before the one for a Database setup read, so a later plan drops "every user of the database can already read …" and the "left out of" lines.

## gap — a registration that is gone is reported as one the person may not read
Where: deploy/azure/lib/plan.ts:247
Axis: both
`graph.get` gives undefined on a 404, so a deleted registration gets "because you may not read that registration", under a "done:" line. The expiry shown is also the latest of all its secrets, not the one in the vault.

## gap — a comment says the plan marks the account NOT CHECKED when it does not
Where: deploy/azure/lib/plan.ts:217
Axis: standards and naming
That is true only when the Database was not read.

## gap — the Door class lost its doc comment
Where: deploy/azure/lib/door.ts:41
Axis: standards and naming
`DATABASE_RESOURCE` was put between Door's comment and the class.

## gap — the registration's tag is spelt out by hand
Where: deploy/azure/lib/remove.ts:231
Axis: standards and naming
`registrationTag(mark)` builds the same string; if the tag changes, the message names one that does not exist.

## nit — small points from both axes
Where: deploy/azure/lib/plan.ts:206
Axis: both
The rotation line prints "from true to false"; a first plan drops "so the grants alone decide"; notes lose their "NOTE:" prefix, and one setup cannot fix keeps the account from ever counting as done; a setting setup cannot read prints no NOT CHECKED; the interactive tables fallback repeats itself after a colon; "is still there" repeats the resource's name; "the password stays as it is" is written in two places; the comment on the hand-off SQL's revokes is unclear; that SQL leaves role memberships and denials, which `apply`'s check then catches.

Not checked by either: real Azure SQL Database for a contained user reading its own extended property and roles, what Microsoft Graph returns for `/applications(appId=…)` without rights, a 403 on a resource from real Azure, and everything T-011 and T-012 cover.

The build gate recorded a pass on 021e717 while the export tests fail on it.

Verdict: fail (1 blocker, 9 gaps, 1 nit)
