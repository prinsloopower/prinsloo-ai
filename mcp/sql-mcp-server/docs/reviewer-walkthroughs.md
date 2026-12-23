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

The product owner confirmed these marks on 2026-12-23.

### The product owner (T-012)

Reader: the product owner, who owns the project. Their result does not meet the PRD's metric, which needs a reviewer outside the project; that stays owed for the release (Q-039).

- **Date:** 2026-12-23.
- **Material at:** `a6bdc9d`, the same as Claude's fourth session, in a folder holding only the Security material, `deploy/azure/operating.md`, the blank settings sheet and `settings-azure.md`.
- **Deployment:** Azure, `sql-mcp-test`.
- **Answers, as given:** `docs/slices/S-009/walkthrough-owner-1.md`. They had not seen the key or any marks. They had pasted Claude's replies into the session, and were asked not to read them closely. Their answers to questions 3 and 4 are worded almost as Claude's fourth session's; asked whether they took the wording from it, they did not say.
- **Marks:** `docs/slices/S-009/marks-owner-1.md`. 0 of 4, confirmed by the product owner on 2026-12-23. These are their first marks and they stand.

| Q1 | Q2 | Q3 | Q4 | total |
|---|---|---|---|---|
| miss | miss | miss | miss | 0 of 4 |

Misses: nothing stated was false. Each answer was one line and left out required facts:
- **Question 1:** that only what the account is granted is shown; the Boundary and the `sqlmcp_vis_outside` grant it hides; that nothing sent widens it and the grants are read on every call.
- **Question 2:** that only what is visible can be queried, checked before sending; the transaction always rolled back; the 500-row limit.
- **Question 3:** that a call without a Sign-in is refused and leaves no Audit record.
- **Question 4:** what the record holds; that it never holds rows or tokens; Redaction on with the Request text unredacted; 30 days in `ContainerAppConsoleLogs_CL`.

What was changed: nothing (D-195). The misses came from the answers' length, not from anything the material leaves unclear, and Claude's fourth session had already scored 4 of 4 on each Deployment from the same material. No further Claude session ran.

Decision: **approve `sql-mcp-test`, with conditions.** The reasons the product owner gave with their answers: no destructive actions are allowed, only signed-in users can call it, and it logs the tool calls for audit. The critic noted that "only authorized users" holds only in the sense of anyone the Entra tenant lets sign in, members and guests alike, because user assignment is not required. Asked on 2026-12-23, the product owner named one condition: require user assignment in Entra ID, the condition every Claude session also set. `sql-mcp-test` does not meet it today.

## Result

The walkthrough is closed (D-194, D-195). Claude scored 4 of 4 on each Deployment in its fourth session. The product owner scored 0 of 4 by omission, with nothing false, and approved the reference Deployment on condition that user assignment is required in Entra ID. A reviewer outside the project is still owed (Q-039).
