# Review — S-014

Round 1. Reviewed: commit 6dc5532 (diff 5c9af80..6dc5532) against the slice spec, each axis in its own fresh context.
Tests: `npm test` → 594 passed, 0 failed (78 files). `npm run typecheck` passes.

## blocker — Microsoft Graph calls can go to the wrong Entra directory
Where: deploy/azure/lib/az.ts:79
Axis: spec and scope
`az rest` ignores `--subscription` for Graph and uses the CLI's default subscription and its directory. With a default in one directory and the chosen subscription in another, setup reads the wrong person's id, judges rights in the wrong directory, and registers or deletes Sign-in there. `azure_calls_always_name_the_subscription` only asserts that the flag is present.

## blocker — plan fails for someone with rights on the resource group only
Where: deploy/azure/lib/azure-view.ts:149
Axis: spec and scope
Listing deleted vaults needs a right on the subscription, and a refusal is not handled. `check` says everything is ready, then `plan` ends in a raw `Forbidden` with no way past it.

## blocker — a Boundary file with line breaks breaks stage 2
Where: deploy/azure/lib/values.ts:133
Axis: spec and scope
The file's text is saved as it is, and its line breaks land inside a Bicep string. `apply` makes everything else first, then fails on a file setup rewrites each time.

## blocker — on Windows, a resource group with an accented name is not recognised, and its tags are overwritten
Where: deploy/azure/lib/az.ts:42
Axis: spec and scope
The CLI writes cp1252 to a pipe and setup reads it as UTF-8. The plan says "create", and `az group create --tags` then replaces the tags of a group setup did not make.

## blocker — handing Sign-in to another person deploys the wrong client secret, and every check passes
Where: deploy/azure/lib/apply.ts:241
Axis: spec and scope
Any secret already in the vault is accepted for the new client ID. The real Sign-in check never uses the secret, so each Staff member's sign-in would fail after setup reports success. The stand-in's check is stronger than the real one, which hid this.

## gap — check does not test the right to register resource providers
Where: deploy/azure/lib/check.ts:70
Axis: spec and scope
It reports them as ready, and `apply` then stops on a raw `AuthorizationFailed`.

## gap — remove deletes nothing when the Database cannot be reached
Where: deploy/azure/lib/remove.ts:76
Axis: spec and scope
A dropped database, or public access turned off, stops `remove` before it lists anything, so the billed Container App stays up.

## gap — a blocked port 1433 is reported as a sleeping database
Where: deploy/azure/lib/sql.ts:44
Axis: spec and scope
Every timeout counts as a pause, so someone on an office network is sent to the Azure portal.

## gap — a refused deletion does not give the reason
Where: deploy/azure/lib/remove.ts:128
Axis: spec and scope
`az resource delete` replaces Azure's error with a general sentence, so a lock or a missing right is never named.

## gap — the plan does not show roles the Database account was added to
Where: deploy/azure/lib/account.ts:44
Axis: spec and scope
A custom role can let the account, and so the Agent, read more than the plan lists.

## gap — two tests prove less than their names say
Where: test/deploy/azure-setup.test.ts:211
Axis: spec and scope
The subscription test and the stand-in's Sign-in check are described above. The stand-in also gives the same rights on every scope, so the resource-group-only route was never exercised.

## gap — build choices missing from the decision record
Where: .sdlc/decisions.md:1502
Axis: spec and scope
D-182 does not say what `remove` does when the Database cannot be read, or that an approved code still runs after a newer plan was made.

## gap — a later plan gives the wrong expiry day for the client secret
Where: deploy/azure/lib/plan.ts:108
Axis: standards and naming
It prints today plus one year for a secret that is kept, so Sign-in could stop months before the day shown.

## gap — the documented client-secret rotation is undone by the next apply
Where: deploy/azure/operating.md:338
Axis: standards and naming
A secret written by hand has no key tag, so `apply` replaces it while the plan says it is kept.

## gap — the prompts do not show what Enter chooses
Where: deploy/azure/lib/setup.ts:181
Axis: standards and naming
The guide says the command suggests an answer. Six values suggest nothing on a first run.

## gap — the guide says nothing changes before the plan, but the firewall rule can
Where: deploy/azure/guide.md:60
Axis: standards and naming
The temporary rule is added before the plan, after its own yes (D-181). The Security material's summary says the same wrong thing.

## gap — the settings page sends an Operator to the wrong page
Where: docs/settings.md:3
Axis: standards and naming
The settings moved to `operating.md`, and this link still names the guide.

## gap — the terminal prompt is a second copy of Cloudflare's
Where: deploy/azure/setup.ts:32
Axis: standards and naming
This code hides a typed secret and relies on a Node internal, so a fix to one copy would miss the other.

## nit — small points from both axes
Where: deploy/azure/lib/survey.ts:226
Axis: both
Unused exports; a redundant parameter; repeated literals; advice after declining the firewall that the interactive form cannot follow; `check` naming a command that needs the app name first; no part of the skill on changing a Deployment; misleading comments; three meanings of `check`; a purge failure with no next step; the skill not saying that `check` can remove a leftover rule.

Not checked by either: a subscription where a provider was never registered, the new identity's role timing at stage 2, and Ctrl+C in a real Windows console.

Verdict: fail (5 blockers, 13 gaps, 1 nit)
