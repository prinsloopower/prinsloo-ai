# Review — S-013

Reviewed: commit 754f544 (diff 31e738e..754f544, commits 76777ce, 0cd3f6c, 7393ddf, 754f544) against the slice spec. Each axis ran in a fresh subagent, and neither saw the other's findings.
Tests: `npm test` → first run 417 passed, 1 failed, with an error raised from the mssql driver (tedious) in an integration test, the parallel-file flake noted in 7393ddf; the rerun gave 58 files, 418 passed, 0 failed. No S-013 test failed in either run.

## gap — the guide's `public` grants query returns a row on every Azure SQL Database, but the guide says to expect none
Where: deploy/azure/guide.md:86
Axis: standards and naming
The spec asks for "a query listing `public`'s `SELECT` grants on user objects". The query at lines 81-83 keeps every class-1 grant with `major_id > 0` and has no user-object filter. Q-045's answer, added in this diff, shows that `public` can SELECT `sys.database_firewall_rules` (object 917578307), which is Azure SQL Database's default grant. So the query returns that row on every database.

Line 86 says "Expect no rows" and tells the Operator to revoke each row or keep its schema outside `BOUNDARY`. The Server already leaves `sys` out of the listing (src/visibility.ts, src/engine/mssql.ts `is_ms_shipped = 0`).

Consequence: every Operator who follows the step finds an unexpected row. They are then told to revoke a grant on a system view, or to set a `BOUNDARY` they do not need. The query should exclude Microsoft-shipped objects (`AND OBJECTPROPERTY(major_id, 'IsMSShipped') = 0`), or the guide should say which row to expect.

## gap — the guide says a revoke shows on the next question, but in an open chat it did not
Where: deploy/azure/guide.md:249
Axis: spec and scope
The guide says "Grants take effect on the next question, with no redeploy." T-007's record (commit 7393ddf) says the next answer in the existing Claude chat came from the chat's own memory, with no Audit record. The revoke showed only in a new chat. No guide text, Q-### or D-### records this, and neither the Azure guide nor deploy/cloudflare/staff.md says to check in a new conversation.

Consequence: an Operator or Database administrator who checks a revoke in the open chat still sees the table and concludes the revoke failed. S-007 adds answers and will meet the same AI-tool behaviour.

## gap — the Security material says ingress refuses plain HTTP, but `allowInsecure: false` redirects it
Where: docs/security-material/azure.md:58
Axis: spec and scope
"The Container App takes HTTPS only. Its ingress refuses plain HTTP." This sentence is not among the spec's Security material points, and it overstates what the template does. In Container Apps, `allowInsecure: false` (deploy/azure/app.bicep) redirects HTTP to HTTPS. It does not refuse it, so a client's first plain-HTTP request, headers included, still crosses the network.

Consequence: a Security reviewer signs off on a claim the platform does not make. It should say "redirects plain HTTP to HTTPS".

## nit — the guide says the smoke check runs five checks; it runs six
Where: deploy/azure/guide.md:215
Axis: spec and scope
scripts/smoke.mjs makes six `check()` calls, and T-006 recorded "6 of 6 pass". An Operator told to expect five may think the script has changed.

## nit — the minimum Azure CLI version is stated more firmly than D-148's evidence
Where: deploy/azure/guide.md:14
Axis: spec and scope
The guide says earlier versions "refuse" a `--parameters name=value` override beside a `.bicepparam` file. D-148 says only that 2.54.0 is the first release that names the combination. "Supported from 2.54.0" would match the evidence.

## nit — a stale `--mutate` record for bicep_tests_skip_visibly_without_az
Where: test/deploy/azure-templates.test.ts:305
Axis: spec and scope
The red record mutates `if (!bicep) console.warn(`, a text that is not in the current source, because D-148 switched the warning to `process.stderr.write`. The break it stands for, silencing the warning, is still the right one, but the recorded mutation can no longer be replayed against the current source.

## nit — docs/development.md places the example parameter files in deploy/azure/
Where: docs/development.md:46
Axis: spec and scope
The `deploy/azure/` bullet says the example files "sit at the top of this folder". They are at the package root, where the guide's `cp example.base.bicepparam …` expects them, so a reader who looks in deploy/azure/ will not find them.

## nit — "guide section 8" in the settings reference is now ambiguous
Where: docs/settings.md:68
Axis: standards and naming
There are now two guides. In the Azure guide, section 8 is about connecting Staff members, not rotation. Line 55 already says "the Cloudflare guide's section 8", and this line should too.

## nit — the README's "Before you start" is still Cloudflare-only
Where: README.md:19
Axis: standards and naming
Line 9 now offers the Azure Deployment kit, but "A Deployment needs:" still lists only a Cloudflare account and a Supabase project, and line 26 names a single guide. An Azure Operator reading it is told they need Cloudflare and Supabase.

## nit — `.gitattributes` does not pin `*.bicep` and `*.bicepparam` to LF, though the export does
Where: .gitattributes:6
Axis: standards and naming
The clean copy's `.gitattributes` (release/export.ts:205) pins both to LF, and the package's own does not. On a checkout with `core.autocrlf=true`, the exported templates show as modified in the copy.

## nit — "objects they made" instead of the domain's "Created object"
Where: deploy/azure/guide.md:253
Axis: standards and naming
Lines 253 and 289 describe Created objects dropping out of older Conversations in different words from docs/settings.md:68, which uses the domain term.

## nit — "an administrator" and "the Database administrator" for one person
Where: deploy/azure/guide.md:16
Axis: standards and naming
Lines 16 and 69 say "an administrator" and "the administrator". Lines 57 and 407 use the domain term, Database administrator. The `<admin>` login in the `sqlcmd` command is a separate thing, an MS SQL server principal, and should be kept distinct from the person.

Verdict: hold (0 blockers, 3 gaps, 9 nits)
