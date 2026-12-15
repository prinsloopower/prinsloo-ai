# Review — S-014

Round 6. Reviewed: commit efbc5f1 (the rework being 85f7ec0..efbc5f1) against the slice spec, each axis in its own fresh context.
Tests: `npx vitest run --project default` → 551 passed, 0 failed; `npx vitest run --project mssql` → 84 passed, 0 failed, with one bench file's `afterAll` cleanup erroring while the other reviewer shared the database, and passing when run alone (10 passed); `npx vitest run test/export` → 21 passed; `npx tsc --noEmit` passes.

Round 1 (0c9b455) failed with 5 blockers, 13 gaps and 1 nit; round 2 (9c87610) with 2 blockers, 9 gaps and 1 nit; round 3 (928637c) with 1 blocker, 9 gaps and 1 nit; round 4 (1751405) held with 0 blockers, 3 gaps and 6 nits; round 5 (85f7ec0) held with 0 blockers, 2 gaps and 6 nits. Both reviewers found every round-5 finding fixed, apart from one case of the second gap, below.

## gap — the removal list still promises to delete the setup file when the firewall rule is refused
Where: deploy/azure/lib/remove.ts:169
Axis: both
`mayBeLeft` takes an account NOT CHECKED with `untilOpened` as one the approved run will check, so the list says the setup file goes. When Azure then refuses the temporary firewall rule, the run cannot check the account and keeps the file, so the Operator approves a list that says the file goes and is told it was kept. azure_remove_goes_on_when_it_may_not_open_the_firewall runs this path but does not check the list, and the comment at remove.ts:28 states as certain what is conditional. The spec reviewer rated it a nit, the standards reviewer a gap; it is the round-5 gap in one remaining case.

## gap — `forTheAdministrator`'s parameter `password` holds a sentence fragment
Where: deploy/azure/lib/plan.ts:84
Axis: standards and naming
Its value is prose with leading punctuation spliced into a sentence. A caller who trusts the name and passes the password would print it in the administrator's text; one who passes a phrase without the leading ". " or ", " gets a broken sentence.

## nit — the deleted-vault leftover names who can purge it but not how
Where: deploy/azure/lib/remove.ts:252
Axis: spec and scope
Rule 3 asks for the steps for each part left. The other unseen parts say where to find and delete them; this one gives no portal place or command.

## nit — the deleted-vault message contradicts itself and repeats the 7-day fact in other words
Where: deploy/azure/lib/remove.ts:253
Axis: standards and naming
"deploying again under the same app name … needs another app name" contradicts itself, and the 7-day fact is worded differently at remove.ts:271, apply.ts:146 and plan.ts:111, so a rewording leaves the others behind.

## nit — the kept-file advice waits for a deletion nobody makes
Where: deploy/azure/lib/remove.ts:92
Axis: standards and naming
For an unseen deleted vault, "delete the file yourself once whoever may has deleted it" does not fit: Azure removes it by itself, and the person cannot see it go.

## nit — what keeps the setup file is decided in two places
Where: deploy/azure/lib/remove.ts:165
Axis: standards and naming
`mayBeLeft` for the list and the `unchecked` pushes in `removeListed` list the same parts separately; a part added to one and not the other makes the list and the run disagree again.

## nit — the query is filed as a note, and shown as an access difference
Where: deploy/azure/lib/account.ts:168
Axis: standards and naming
"This finds them: SELECT …" goes into `notes`, so `apply` lists it as one more way the access differs, and its "it/them" depends on following the permission notes.

## nit — `Gone` also names a server that is only unseen
Where: deploy/azure/lib/remove.ts:109
Axis: standards and naming
One of its cases is "not in this subscription, or you may no longer see it"; a reader who trusts `gone` assumes the Database is gone, the reasoning this rework set out to remove.

Not checked by either: real Azure refusing a firewall rule, a resource read, a deletion or a read of deleted vaults for lack of rights; and everything T-011 and T-012 cover.

Verdict: hold (0 blockers, 2 gaps, 6 nits)
