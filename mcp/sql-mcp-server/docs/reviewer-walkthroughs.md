# Reviewer walkthroughs

Each walkthrough is a reader answering the four questions a Security reviewer asks (what can the Agent see, what can it run, who can call the Server, what is logged) from the Security material and a Deployment's settings sheet alone. Answers are marked against an answer key written from the source and the real settings, and committed before any reader started (`docs/slices/S-009/answer-key.md`, at `66582f6`). A question counts when the answer holds every required fact and states nothing false. A fresh critic marks every reader.

**The product owner must not open this file until their own answers are written down (D-190).**

## Release 0.3.1, December 2026

Deployments:
- **Azure, `sql-mcp-test`**, the reference Deployment: MS SQL Server on Azure SQL Database, image `d14bc5266369e30535ba8a4126928a75c0caa1e5`. Settings sheet: `docs/slices/S-009/settings-azure.md`.
- **Cloudflare, the test Worker**: PostgreSQL on Supabase through Hyperdrive, Worker version `87a6b7f2-93ae-4499-bf02-b51104b67f8a`. Settings sheet: `docs/slices/S-009/settings-cloudflare.md`.

### Claude (T-011)

Reader: a new claude.ai chat each time, incognito, with no project, web search, connectors or memory. It knew nothing of the project but the 11 files it was given: the Security material, `deploy/azure/operating.md` and the two settings sheets. The product owner ran each chat and pasted the reply back unedited.

| Session | Date | Material at | Answers | Marks | Azure | Cloudflare |
|---|---|---|---|---|---|---|
| 1 | 2026-12-21 | `07bf27f` | `docs/slices/S-009/walkthrough-claude-1.md` | `docs/slices/S-009/marks-claude-1.md` | 4 of 4 | 3 of 4 |
| 2 | 2026-12-22 | `dd4fe62` | `docs/slices/S-009/walkthrough-claude-2.md` | `docs/slices/S-009/marks-claude-2.md` | 4 of 4 | 3 of 4 |
| 3 | 2026-12-22 | `a6bdc9d` | `docs/slices/S-009/walkthrough-claude-3.md` | `docs/slices/S-009/marks-claude-3.md` | 4 of 4 | 2 of 4 |
| 4 | 2026-12-22 | `a6bdc9d` | `docs/slices/S-009/walkthrough-claude-4.md` | `docs/slices/S-009/marks-claude-4.md` | 4 of 4 | 4 of 4 |

The answers and the marks, in full, are in the files named, which are part of this log.

Misses and their fixes:
- **Session 1, Cloudflare question 1.** It left out that nothing a Staff member or AI tool sends can widen what is visible, and that a grant or revoke takes effect on the next question. Fix: `visibility.md`'s summary now says its points hold on every Deployment, on both Engines.
- **Session 2, Cloudflare question 1.** The same omission. Fix: the settings sheet's note on the grants now states the point, beside the grants, in the blank sheet and in both filled sheets.
- **Session 3, Cloudflare questions 1 and 3.** The same omission in question 1. Question 3 left out that a call without a Sign-in leaves no Audit record, which it had said for Azure. Cause: every miss was a point the session had stated for the first Deployment and left out of the second. The prompt asked for "a short paragraph" per answer, so each reader cut the second Deployment down to its differences. The material was not the cause. Fix (D-194): the prompt asks for every answer in full, standing on its own, and the fourth session was set as the last.
- **Session 4.** No miss.

The critic's brief was stricter from session 3 on: "the same as Azure" carries over only the point it names. Session 2's critic had read it more widely.

Key corrections, each found by a critic against the source and changing no mark:
- 2026-12-21, after session 1: question 2's required fact 2 now allows for PostgreSQL plans reading partitions, inheritance children and tables read by row-level security policies.
- 2026-12-22, after session 3: question 2's required fact 1 now says a `PERMISSION_TIER` other than `read-only` on Azure makes every request answer 503, rather than stopping the Server starting.

Decisions Claude gave (not marked): Azure approve with conditions in every session; Cloudflare reject as configured in every session, chiefly because Audit records can be lost on the Free plan and are kept 7 days.

Result: 4 of 4 on each Deployment, in session 4. T-011 is met.

### The product owner (T-012)

To come.
