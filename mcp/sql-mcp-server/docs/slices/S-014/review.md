# Review — S-014, round 8

Reviewed: commit 2b39bbe (39fe66b..2b39bbe) against the slice spec and the failed live run in deploy.md, by two reviewers in fresh context. Round 7 passed commit 2de8842; its review is in this file at commit 39fe66b.

Tests:
- `npx vitest run --project default` → 534 passed, 21 skipped, 1 file failed: the export's setup timed out while other tests ran. `npx vitest run test/export` alone → 21 passed.
- `npx vitest run --project mssql` → 73 passed, 12 skipped, 1 file failed: test/mssql/account-check.int.test.ts timed out in its setup. Alone → 12 passed.
- `npx tsc --noEmit` → passes.

Would each fix have prevented what happened live? The spec reviewer says yes for the firewall refusal, the "Service Unavailable" and the bare "Not Found", and for the paused database, not until a new image is released.

## blocker — Ctrl+C during a Database connection can leave setup running for good
Where: deploy/azure/lib/sql.ts:20
Axis: spec and scope
`Door.connect` (door.ts:82) abandons `connectSql` on Ctrl+C. Before this rework the abandoned call left nothing open. Now it goes on to open a connection with `min: 1` that no session records, so nothing closes it and the process never ends; more Ctrl+C presses do nothing. The reviewer reproduced it with the real `sql.ts`, `Run` and pool, and a stand-in connection: the old code exited after 0.3 s, the new code was still running at 90 s. It needs Ctrl+C to land while a connection attempt is under way that then succeeds. The firewall rule is still removed.

## gap — The kit deploys an image that does not give the answer its guide describes
Where: deploy/azure/operating.md:130
Axis: spec and scope
The guide says the answer tells the person to wait a minute, but deploy/azure/release.json pins the 0.3.0 image, built before that change. The next live run and the timed trial would show the old sentence, and an exported guide would be wrong. No task makes the new image, and spec.md:21 still says the Server does not change and the image stays 0.3.0, which contradicts T-013.

## gap — An outage while `remove` is still listing stops all of it
Where: deploy/azure/lib/azure-view.ts:181
Axis: spec and scope
Every `remove` first reads the resources, the registration (sign-in.ts:40) and the Database server (remove.ts:129). An outage past 2 minutes in any of them ends the run with nothing deleted, even with an approved code. The spec says only that part stops and the rest goes, which holds only once deleting has begun.

## gap — Two kinds of read still end the run on one bad answer
Where: deploy/azure/lib/azure-view.ts:141
Axis: spec and scope
`checkMemberGroups` is a read that Microsoft Graph takes as a POST, so it is sent once: one 503 ends `check`, `plan` or `apply` with a raw error when the server's administrator is a group. Key Vault reads (deploy/azure/lib/vault.ts:34) also wait only on a 403 or a network failure, so one 503 stops `apply` at steps 5 to 8. This is the live run's second fault in places the fix missed.

## gap — No test holds the 2-minute limit
Where: test/deploy/azure-leftovers.test.ts:192
Axis: spec and scope
The long-outage test asserts only that the removal took under 10 minutes, so the limit could be 1 or 8 minutes while the messages, which have "2 minutes" typed in, say otherwise. Only 503 is tested, not 429, 502 or 504.

## gap — Two comments describe behaviour the rework changed
Where: deploy/azure/lib/remove.ts:202
Axis: standards and naming
`deleteResource`'s comment says a failure names the resource and why it is still there. A long outage now passes through with a raw address instead, no label such as "the Container Apps environment", and no word on whether the part is still there, unlike the registration's message in the same list. `Graph.send` (deploy/azure/lib/graph.ts:32) is still documented as "One request", though a read or a deletion is now repeated.

## nit — An outage during the vault purge still prints Azure's web page
Where: deploy/azure/lib/remove.ts:275
Axis: standards and naming
The purge does not go through `throughOutage`, so its message would hold up to 3,000 characters of HTML.

## nit — One outage is announced once per request
Where: deploy/azure/lib/az.ts:91
Axis: both reviewers
Setup reads the resources in parallel, so one outage prints the same line several times. If one read fails for another reason, the others can go on printing for up to 2 minutes after "Stopped:".

## nit — The kept connection is not held by its test
Where: test/deploy/azure-account.mssql.int.test.ts:107
Axis: standards and naming
The driver drops an idle connection only after 30 seconds, so the test passes with `min: 0` too.

## nit — One test holds a second rule its name does not mention
Where: test/deploy/azure-leftovers.test.ts:194
Axis: standards and naming
The long-outage test also checks that another change is sent once, with a purge as its example, which reads as contradicting "a deletion is tried again". A Microsoft Graph POST is not tested.

## nit — deploy.md claims more retries than the code makes
Where: docs/slices/S-014/deploy.md:22
Axis: standards and naming
The purge, the firewall rule's deletion and reads through other `az` commands are still sent once.

## nit — The system spec still says the next call succeeds
Where: docs/system-spec/environments.md:23
Axis: standards and naming
D-183 leaves this to its next revision, so it is a known debt.

## nit — The purge steps have a second copy
Where: deploy/azure/lib/survey.ts:183
Axis: standards and naming
Standing from round 7: it does not use `PURGE_WHERE`.

## nit — The 7-day fact is worded three ways
Where: deploy/azure/lib/remove.ts:15
Axis: standards and naming
Standing from round 7: `FOR_GOOD` is private to remove.ts, while apply.ts:146 and plan.ts:111 word it their own way.

## nit — The firewall line comes before the line that introduces the rule
Where: deploy/azure/lib/remove.ts:190
Axis: standards and naming
Standing from round 7.

Verdict: fail (1 blocker, 5 gaps, 9 nits)
