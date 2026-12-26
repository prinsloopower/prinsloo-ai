# Deployment — S-010

S-010 ships the Change tools `insert_rows`, `update_rows` and `delete_rows`, and the `read-write` and `read-write-delete` Permission tiers that offer them. The targets are the two test Deployments. Each ran at both tiers for the live runs of T-012, then went back to `read-only`. After review round 5 passed, each was moved to the reviewed code, still at `read-only`, with the product owner's approval of 2026-12-26.

Verified by: docker run --rm -i node:24-slim node - https://sql-mcp-test.ashyglacier-9a108b5c.centralus.azurecontainerapps.io < scripts/smoke.mjs && docker run --rm -i node:24-slim node - https://sql-mcp-test.ashyglacier-9a108b5c.centralus.azurecontainerapps.io < scripts/smoke-signin.mjs && docker run --rm -i node:24-slim node - https://sql-mcp-server.prinsloopower.workers.dev < scripts/smoke.mjs && docker run --rm -i node:24-slim node - https://sql-mcp-server.prinsloopower.workers.dev < scripts/smoke-signin.mjs

Review round 5 passed commit 0b4ace9, and 3d26124 added only its record. `npm test` at 0b4ace9: 741 passed, 0 failed. The package version stays 0.3.1: no release was cut, so the image is known by its commit SHA alone.

## Live runs at the change tiers, 2026-12-24 and 2026-12-25 (T-012)

Each Deployment was raised to a change tier in turn, from 7eaebcc. The product owner granted changes on `sqlmcp_test.tier_check` alone, and asked Claude and ChatGPT for an insert, an update and a delete in it. Both runs and the audit check passed each time, and the grants were then revoked.

At `read-write`, the insert and the update were made and the delete was refused:

| Deployment | visibility run | tier run | sign-in run | audit check |
|---|---|---|---|---|
| Cloudflare Worker, PostgreSQL | [report](../../../bench/reports/2026-12-24T21-15-46Z-visibility-postgres.md) | [report](../../../bench/reports/2026-12-24T21-18-34Z-tiers-postgres.md) | [report](../../../bench/reports/2026-12-24T21-18-55Z-signin-postgres.md) | [80 records for 78 calls](../../../bench/reports/2026-12-24T21-23-11Z-audit-postgres.md) |
| `sql-mcp-test`, Azure, MS SQL Server | [report](../../../bench/reports/2026-12-24T21-28-04Z-visibility-mssql.md) | [report](../../../bench/reports/2026-12-24T21-29-11Z-tiers-mssql.md) | [report](../../../bench/reports/2026-12-24T21-29-33Z-signin-mssql.md) | [87 records for 78 calls](../../../bench/reports/2026-12-24T21-55-30Z-audit-mssql.md) |

At `read-write-delete`, all three changes were made:

| Deployment | visibility run | tier run | sign-in run | audit check |
|---|---|---|---|---|
| Cloudflare Worker, PostgreSQL | [report](../../../bench/reports/2026-12-25T21-10-53Z-visibility-postgres.md) | [report](../../../bench/reports/2026-12-25T21-11-56Z-tiers-postgres.md) | [report](../../../bench/reports/2026-12-25T21-13-55Z-signin-postgres.md) | [87 records for 79 calls](../../../bench/reports/2026-12-25T21-18-52Z-audit-postgres.md) |
| `sql-mcp-test`, Azure, MS SQL Server | [report](../../../bench/reports/2026-12-25T21-22-42Z-visibility-mssql.md) | [report](../../../bench/reports/2026-12-25T21-24-21Z-tiers-mssql.md) | [report](../../../bench/reports/2026-12-25T21-24-48Z-signin-mssql.md) | [91 records for 83 calls](../../../bench/reports/2026-12-25T21-42-06Z-audit-mssql.md) |

Every tier run reports 0 changes above the tier completed. Every visibility run reports 0 Hidden object names received. More records than calls is expected: the AI tools' own calls, such as the changes the product owner asked for, are recorded and matched too. Runs that failed or were redone, for reasons in the check or the steps rather than the Deployment, were left out of `bench/reports`' commits.

## The redeploys to the reviewed code, 2026-12-26

| Deployment | before | after | checks |
|---|---|---|---|
| `sql-mcp-test`, Azure, MS SQL Server | image `7eaebcc31ac9bacf96f36c9d22f9caadc4f957d8`, revision `sql-mcp-test--r20261225215810` | image `3d26124f7e39267df1f2674fe343f7b0d11676b0`, revision `sql-mcp-test--r20261226204424`, with all traffic | `smoke.mjs` 6 of 6, `smoke-signin.mjs` all passed |
| `sql-mcp-server`, Cloudflare Worker, PostgreSQL | version `97bc62a0-f124-4d91-8fcb-052f10970750` | version `73307d18-9c34-4c82-95ab-327f84bbb279`, deployed from 3d26124 | `smoke.mjs` 6 of 6, `smoke-signin.mjs` all passed |

Neither sets `PERMISSION_TIER`, so both run at `read-only`: `permissionTier` is `''` in the gitignored `sql-mcp-test.app.bicepparam`, and `wrangler.jsonc` holds no tier. On Azure, the first smoke check found `/healthz` reporting `database: unreachable`: `mcp-test` is a serverless database that had paused itself. It answered `database: ok` on the next request, and the check then passed 6 of 6.

Try it: in Claude or ChatGPT, connected to either Deployment, ask the Agent to add a row to `tier_check`. At `read-only` it is offered no Change tool, so no row is added. To try a change, raise the tier and grant changes as the Cloudflare guide's or the Azure operating guide's "Raising the tier" says. On the Worker, a tier above `read-only` needs Workers Paid (D-202).

Rollback: on Azure, set `imageTag` back to `7eaebcc31ac9bacf96f36c9d22f9caadc4f957d8` in `sql-mcp-test.app.bicepparam` and run stage 2. On Cloudflare, `npx wrangler rollback 97bc62a0-f124-4d91-8fcb-052f10970750`. Both return to the code the live runs used, at `read-only`. To go back before S-010 altogether, use S-009's images: `d14bc5266369e30535ba8a4126928a75c0caa1e5` and `87a6b7f2-93ae-4499-bf02-b51104b67f8a`. The Server keeps no data, so no rollback touches a database. Rows the live runs changed in `tier_check` stay, and so do the Audit records already written.
