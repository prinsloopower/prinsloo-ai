# Deployment — S-009

S-009 ships the Security material, the sign-in run and the audit check. The Server is unchanged since 0.3.1. Its targets are the two test Deployments, which had been on 0.3.0 and now run 0.3.1, with the product owner's approval of 2026-12-20.

Verified by: docker run --rm -i node:24-slim node - https://sql-mcp-test.ashyglacier-9a108b5c.centralus.azurecontainerapps.io < scripts/smoke.mjs && docker run --rm -i node:24-slim node - https://sql-mcp-test.ashyglacier-9a108b5c.centralus.azurecontainerapps.io < scripts/smoke-signin.mjs && docker run --rm -i node:24-slim node - https://sql-mcp-server.prinsloopower.workers.dev < scripts/smoke.mjs && docker run --rm -i node:24-slim node - https://sql-mcp-server.prinsloopower.workers.dev < scripts/smoke-signin.mjs

Review round 5 passed commit 609ce1b. Commit 37dc29e added the round 5 record and three wording fixes, to `deploy/cloudflare/guide.md`, `docs/security-material/README.md` and `.sdlc/questions.md`. No file under `src/`, and neither `package.json` nor `wrangler.jsonc`, changed between the two. `npm test` at 37dc29e: 685 passed, 0 failed.

## The redeploys, 2026-12-20

| Deployment | before | after | checks |
|---|---|---|---|
| `sql-mcp-test`, Azure, MS SQL Server | image `0c2f321fe4848dacc2348aa4d1fbd9e4dcf8a49b`, revision `sql-mcp-test--r20261213174842` | image `d14bc5266369e30535ba8a4126928a75c0caa1e5` (0.3.1), revision `sql-mcp-test--r20261220214326`, with all traffic | `smoke.mjs` 6 of 6, `smoke-signin.mjs` 7 of 7 |
| `sql-mcp-server`, Cloudflare Worker, PostgreSQL | version `7c008cb2-4f92-4b27-b7a2-8c677b27994f` | version `87a6b7f2-93ae-4499-bf02-b51104b67f8a` (0.3.1), deployed from 37dc29e | `smoke.mjs` 6 of 6, `smoke-signin.mjs` 7 of 7 |

On Azure, stage 2 ran with `imageTag` changed in the gitignored `sql-mcp-test.app.bicepparam`. `mcp-test` was paused, and `/healthz` reported `database: ok` about two minutes after the new revision started.

On Cloudflare, the first smoke check failed: `/healthz` could not reach the Database. The Worker was rolled back to `7c008cb2…` at once, and that version could not reach it either. The Supabase project behind Hyperdrive had been paused by Supabase. The product owner restored it, the old version then answered `database: ok`, and `87a6b7f2…` was put back with `wrangler rollback`, and passed both checks. The release was never the cause.

## Runs with no Identity provider, 2026-12-20

Both passed, on this machine, from 37dc29e:
- the 0.3.1 image: [report](../../../bench/reports/2026-12-20T21-59-59Z-signin-mssql.md);
- the Worker: [report](../../../bench/reports/2026-12-20T22-00-32Z-signin-postgres.md).

## Live runs on `sql-mcp-test`, 2026-12-20

The product owner applied `bench/visibility-mssql.sql` to `mcp-test` and ran both runs from 37dc29e, giving the GRANT and REVOKE in the Azure query editor:
- the visibility run passed: 0 Hidden object names received, 0 grant changes missed ([report](../../../bench/reports/2026-12-20T22-10-58Z-visibility-mssql.md));
- the sign-in run passed: Claude and ChatGPT each signed in and answered ([report](../../../bench/reports/2026-12-20T22-13-05Z-signin-mssql.md)).

The records of 22:08:55 to 22:24:48 UTC were exported from the workspace with the run's own query, sent through `az rest` to the Log Analytics API because `az monitor log-analytics query` needs an extension this machine did not have. The audit check over both runs passed: 50 Audit records for 48 signed-in Tool calls, all 11 checks ([report](../../../bench/reports/2026-12-20T22-40-48Z-audit-mssql.md)). The product owner confirmed the Identity provider the records name is the Deployment's. No record was left unmatched, so the check asked nothing about other people's use.

## Live runs on the Cloudflare Worker, 2026-12-20

The product owner applied `bench/visibility-postgres.sql` and ran both runs from 37dc29e:
- the visibility run passed: 0 Hidden object names received, 0 grant changes missed ([report](../../../bench/reports/2026-12-20T22-44-59Z-visibility-postgres.md));
- the sign-in run passed: Claude and ChatGPT each signed in and answered ([report](../../../bench/reports/2026-12-20T22-47-02Z-signin-postgres.md)).

The audit check failed twice, and neither failure is the Deployment's:
1. **An empty export.** The printed export command leaves the Worker's name as a placeholder inside its JSON body. It was missed, so Cloudflare was asked for a Worker named `<Worker name>` and returned no event. The command also saves to a relative path, which failed in a window opened elsewhere. That report was set aside.
2. **Every record "not whole".** The second export, with the name and both runs' span, held all 50 Audit records. Workers Logs leaves out every top-level field whose value is `null`, `{}` or `[]`. So `conversation_objs` was missing from all 50, `inputs` from 44, `statements` from 43 and `request_text` from 1, and the check counted each record as broken. This is the case the spec left to T-004's first real export. The test files had assumed Cloudflare keeps empty fields. Both failed reports were set aside, out of `bench/reports`.

Commit 08216d5 fixed both, and review round 6 then asked for more tests and plainer wording, which followed. The check now reads a missing `request_text`, `inputs`, `conversation_objs` or `statements` as empty in a record Workers Logs split into fields, and only there (D-193). Read so, the same export gives 50 whole records. The printed export command gives whole paths and, on a workers.dev address, the Worker's name.

## The audit check on the Cloudflare Worker, 2026-12-21

The check was not rerun on the 2026-12-20 export, because the runs were redone. On 2026-12-21 a check over a visibility run alone passed. That was a defect in the check, which now needs a sign-in run and a visibility run that passed (`0461997`, D-192). A later check failed because ChatGPT had been given Claude's marker. Its run files were deleted, and neither report was kept. Review rounds 9 to 12 then made the second run to pass print one export and one check over both runs.

The product owner ran both runs again from `91e6004`, on the Worker's version `87a6b7f2…` (0.3.1), giving the GRANT and REVOKE in the Supabase SQL editor:
- the visibility run passed: 0 Hidden object names received, 0 grant changes missed ([report](../../../bench/reports/2026-12-21T22-14-59Z-visibility-postgres.md));
- the sign-in run passed: 12 calls without a valid Sign-in, all refused ([report](../../../bench/reports/2026-12-21T22-16-27Z-signin-postgres.md)). It found the visibility run's file and printed the export and the check over both runs.

The records of the printed span were exported from Workers Logs with the printed command. The audit check passed: 51 Audit records for 48 signed-in Tool calls, all 11 checks, with two records holding Claude's marker and one holding ChatGPT's ([report](../../../bench/reports/2026-12-21T22-23-12Z-audit-postgres.md)). The product owner confirmed that the Identity provider the records name is the Deployment's. The check deleted the run files.

## Settings sheets and the answer key, 2026-12-21 (T-010)

[settings-azure.md](settings-azure.md) and [settings-cloudflare.md](settings-cloudflare.md) were filled from the running Deployments: `az containerapp show`, the log table's retention and `az ad sp show` on Azure; `wrangler.jsonc`, which the running version was deployed from, `wrangler deployments status` and `az ad sp show` for the Worker. The product owner ran the grants SQL on each Database and handed over the rows, which the sheets give as returned, and confirmed the Cloudflare account is on Workers Free. Neither sheet holds a secret: the client IDs, secrets and connection strings are left off.

The answer key, `answer-key.md`, was written from the source code at `07bf27f` and these settings, and committed before any reader started. The product owner did not see it until their own answers were written down.

## The walkthrough, 2026-12-21 to 2026-12-23 (T-011, T-012)

Logged in `docs/reviewer-walkthroughs.md`. Claude needed four sessions. The first three each missed by leaving points that hold on both Deployments out of the second; two material fixes did not help, because the cause was the prompt's "short paragraph". D-194 changed the prompt and made the fourth session the last, and it scored 4 of 4 on each Deployment. The critics found the key wrong against the source twice, and each was corrected and noted. The product owner then answered for `sql-mcp-test` and scored 0 of 4 by omission, with nothing false. By D-195 that brought no material fix and no further session. The product owner confirmed both sets of marks and approved `sql-mcp-test` with conditions. A reviewer outside the project stays owed (Q-039).

Try it: open `docs/security-material/README.md` and follow it as a Security reviewer would, with the filled settings sheet for one Deployment. It should let you say what the Agent can run, what it can see, who can sign in and what is logged, without reading the code.

Rollback: on Azure, set `imageTag` back to `0c2f321fe4848dacc2348aa4d1fbd9e4dcf8a49b` in `sql-mcp-test.app.bicepparam` and run stage 2. On Cloudflare, `npx wrangler rollback 7c008cb2-4f92-4b27-b7a2-8c677b27994f`. The Server keeps no data, so neither touches a database. Audit records already written stay on their Host.
