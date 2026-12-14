# Review — S-014

Round 2. Reviewed: commit ab1b4f4 (diff 5c9af80..ab1b4f4, the rework being 0c9b455..ab1b4f4) against the slice spec, each axis in its own fresh context.
Tests: `npm test` → 610 passed, 0 failed (78 files). `npx tsc --noEmit` passes.

Round 1 (commit 0c9b455) failed with 5 blockers, 13 gaps and 1 nit. Both reviewers checked their own earlier findings: all blockers and gaps are fixed. Of the small points, three repeated literals and one comment remain.

## blocker — apply reports success when the Database administrator has not made the planned change
Where: deploy/azure/lib/apply.ts:202
Axis: standards and naming
When another person makes the Database account, `apply` only tests that the password signs in. On a working Deployment, a plan that takes a table back finishes with "every check passed" while the old grant is still there, and its code is used up. The Operator is told a table is closed, and the Agent can still read it.

## blocker — remove cannot finish for someone without rights on the Entra registration
Where: deploy/azure/lib/remove.ts:99
Axis: both
`plan` allows for a person who may not list registrations, and `remove` does not: it stops before it lists anything, so a Deployment they could make keeps running and billing. Someone who may read the registration but not delete it loses the Azure resources, then stops on a raw refusal at every run, without the steps or the SQL for what is left.

## gap — the SQL for an existing account cannot run when setup cannot read the Database
Where: deploy/azure/lib/plan.ts:31
Axis: standards and naming
A Database setup did not read is taken as having no account, so a later plan prints `CREATE USER` for one that exists. The administrator's transaction fails, and this Operator has no working way to change tables.

## gap — the skill's part on changing a Deployment is wrong for two cases
Where: deploy/azure/claude/skills/deploy-azure/SKILL.md:85
Axis: standards and naming
A new version needs `git pull` and `npm ci` first, or the plan changes nothing. A client secret another person made is never renewed by `apply`, so Sign-in would stop when it expires.

## gap — later plans ask another person for what they already gave
Where: deploy/azure/lib/plan.ts:117
Axis: both
The client ID, the client secret and the Database account are listed as still to come on every plan, so a finished handover looks like an open one.

## gap — the plan does not show a change to a setting kept in the parameter files, or to retention
Where: deploy/azure/lib/plan.ts:132
Axis: both
With Redaction running as on and the file changed to `off`, the plan says "off, as it is set now". A shorter retention shows only the new number. Someone can approve turning off Redaction without being shown a change.

## gap — tables stops with no next step for someone who cannot open the Database
Where: deploy/azure/lib/setup.ts:145
Axis: standards and naming
The message is only that the Database refused the sign-in. It does not say that the tables can be typed instead, and the interactive form ends there.

## gap — the client-id prompt promises the wrong thing for Enter
Where: deploy/azure/lib/values.ts:164
Axis: standards and naming
It is asked only after choosing another person, yet says Enter means setup's own registration. Enter really leaves it until `apply` prints the steps.

## gap — the list of every change leaves out the secret form
Where: deploy/azure/operating.md:38
Axis: standards and naming
`secret` replaces `DATABASE-URL` and `IDP-CLIENT-SECRET` in the vault. The Security material says that page lists every change.

## gap — a temporary firewall rule Azure will not delete during remove is forgotten
Where: deploy/azure/lib/remove.ts:63
Axis: spec and scope
`remove` then deletes the setup file, the only record of the rule, so no later run looks for it, though setup says the next one removes it.

## gap — the secret form leaves a leftover firewall rule in place
Where: deploy/azure/lib/setup.ts:157
Axis: spec and scope
The spec says the next run of any form removes it.

## nit — small points from both axes
Where: deploy/azure/lib/azure-view.ts:153
Axis: both
The directory role lookup leaves out a header Microsoft documents as required; the reviewer rated this a gap, and real Microsoft Graph then answered the same request without it. Repeated literals; the prompts show quotes round `@<file>` that they then refuse; the interactive form asks every question before stopping when the Azure CLI is missing; `check` calls any listing failure a missing sign-in; advice after `config: invalid` that needs a new plan; `remove` naming a registration that was never made; small inaccuracies in three documents and one type; Cloudflare's hidden-prompt message reworded.

Not checked by either: the refusal a guest gets from a real directory, whether stage 2 returns only once the new revision serves, and everything T-011 and T-012 cover.

Upstream: the blockers and most gaps are in one part of the spec, "When another person holds the rights". It describes a first deployment. It does not say what a later plan, `apply` or `remove` does when another person holds a right.

Verdict: fail (2 blockers, 9 gaps, 1 nit)
