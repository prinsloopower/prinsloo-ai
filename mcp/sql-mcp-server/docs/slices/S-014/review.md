# Review — S-014, round 9

Reviewed: commit 8801aa5 (d1f9415..8801aa5) against the slice spec, the round 8 review and the failed live run in deploy.md, by two reviewers in fresh context. Round 8 failed commit 2b39bbe; its review is in this file at commit d1f9415.

Tests:
- `npx vitest run --project default` → 540 passed, 21 skipped, 1 file failed: the export's setup timed out at 10 s while other tests ran (both reviewers). `npx vitest run test/export` alone → 21 passed.
- `npx vitest run --project mssql` → 86 passed in 13 files, 0 failed, including azure_connection_is_kept_while_idle.
- `npx tsc --noEmit` → passes.

Every round 8 finding is fixed, apart from environments.md:23, which D-183 defers. Both reviewers say each fault of live run 1 would now be prevented, the paused database's once 0.3.1 is published.

## gap — The spec was narrowed for an outage while `remove` lists, with no decision recorded
Where: docs/slices/S-014/spec.md:129
Axis: spec and scope
Round 8 found that an outage past 2 minutes while `remove` is still listing stops all of it. The rework kept that behaviour and added to the gated spec that it stops with nothing deleted. No D-### records the choice, and the product owner has not approved it. The behaviour is defensible, since nothing is deleted and running again carries on.

Resolved: the product owner approved the behaviour, recorded as D-185.

## gap — Whether release 0.3.1 needs a benchmark report of its own is not decided
Where: test/bench/release.test.ts:7
Axis: spec and scope
The PRD (docs/prd.md:29) measures correctness by the benchmark report each release produces. D-184 makes 0.3.1 a release without saying whether it needs a report or carries 0.3.0's, while the pin for the release measured now says 0.3.1 and every report was run on 0.3.0. The next patch release would decide the rule again.

Resolved: the product owner approved carrying 0.3.0's report, with the rule recorded as D-186.

## nit — A long Key Vault outage in `plan` becomes NOT CHECKED rather than a stop
Where: deploy/azure/lib/plan.ts:289
Axis: spec and scope
`readVault` takes every stop as an unreadable vault, so the plan says NOT CHECKED without naming the outage, where spec.md:129 says setup stops. Harmless, because `apply` reads the vault again.

## nit — A second outage within 2 minutes of the first is not announced
Where: deploy/azure/lib/az.ts:107
Axis: spec and scope
The announcement is silenced per service until the first one's deadline, so a separate outage that starts in that window prints nothing, where the spec says once per outage.

## nit — `Graph.ask` reuses a verb that means asking the person
Where: deploy/azure/lib/graph.ts:42
Axis: standards and naming
Elsewhere `ask` is a prompt or advice to a person (`deps.ask`, `askToRegister`, `askThem`), and the name says neither read nor POST.

## nit — The registration's outage line still holds the raw request
Where: deploy/azure/lib/remove.ts:317
Axis: standards and naming
It uses the full message, with the Microsoft Graph address, while the resource lines beside it use the brief wording.

## nit — The 2-minute test also holds "nothing is deleted while listing"
Where: test/deploy/azure-outages.test.ts:87
Axis: standards and naming
Its name does not say so, and the check proves nothing in the Key Vault case, which runs `apply`.

## nit — A second stand-in for an outage during deletion
Where: test/deploy/azure-outages.test.ts:38
Axis: standards and naming
`azureOutWhileDeleting` repeats `outage()` in azure-leftovers.test.ts, and the long-outage rules are now split across two files.

## nit — `release_version_is_0_3_0_everywhere` now checks 0.3.1
Where: test/bench/release.test.ts:11
Axis: standards and naming
D-184 keeps the name because S-008's spec cites it, but the name tells a reader the wrong version.

## nit — The system spec still says the next call succeeds
Where: docs/system-spec/environments.md:23
Axis: spec and scope
D-183 leaves this to its next revision.

Verdict: hold (0 blockers, 2 gaps, 8 nits)
