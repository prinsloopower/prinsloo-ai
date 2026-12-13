# Deployment — S-007

Deployed commit c8ce96e to the project's MS SQL Server test Deployment, `sql-mcp-test` in resource group `ai-dev`, on 2026-12-11 at 02:29 UTC, with stage 2 of the Azure kit. The revision is `sql-mcp-test--r20261211022927`.

**This is the second release of S-007.** The first, c50ae8d on 2026-12-10, refused joins and `GROUP BY` on Azure SQL Database. Review round 4 and D-166 record the fault, and c8ce96e fixes it.

**The reviewed commit is what runs.** The image was built from c8ce96e, the commit that records the review's pass. It is `ghcr.io/prinsloopower/sql-mcp:c8ce96ebe71d46b8f578c67455ad96765f377d7d`, and its manifest reads without credentials. The `0.2.0` tag was not moved.

**Settings.** S-007 adds no variables. `ROW_LIMIT` and `REDACTION` are unset on this Deployment, so the Row limit is the default, 500. It was 1 for a few hours on 2026-12-10, for a check that was not made.

**No migration.** The Server keeps no data. On `mcp-test`, the product owner ran `GRANT SHOWPLAN TO sqlmcp_reader;`, which the plan check needs. The query editor's firewall rule is removed, and only `AllowAllWindowsAzureIps` remains (D-127).

Verified by: docker run --rm -i node:24-slim node - https://sql-mcp-test.ashyglacier-9a108b5c.centralus.azurecontainerapps.io < scripts/smoke.mjs && docker run --rm -i node:24-slim node - https://sql-mcp-test.ashyglacier-9a108b5c.centralus.azurecontainerapps.io < scripts/smoke-signin.mjs

On 2026-12-11 it gave 13 of 13: 6 smoke checks and 7 Sign-in checks, exit 0. A run just before gave 12 of 13, because `mcp-test` was still waking from its auto-pause. Run it from the repository root, with Docker running. It runs in a container so Norton 360 on this machine cannot cut off the responses (D-139).

**What the slice delivers was also seen live.** The smoke checks stop at Sign-in, so the product owner asked Claude for orders per region with a join and `GROUP BY`. The Audit record in Log Analytics, 2026-12-11 02:56 UTC, shows that one query ran and returned 2 rows.

Rollback: in `sql-mcp-test.app.bicepparam`, set `imageTag` back to `d1501a41b4b0dde53f2e6e5edcd6f7a2b15d6e33` and run stage 2 again. That is the release before S-007, so the Deployment then lists tables and has no `query` tool. Do not roll back to c50ae8d, which has the fault above. **Data:** nothing is lost, since the Server holds none and S-007 only reads. The `SHOWPLAN` grant can stay, because the earlier release does not use it. Audit records already in Log Analytics stay.

**Since 2026-12-13,** `mcp-test` holds S-008's sample Database in place of the S-006 tables, so the figures and tables named under "Try it" no longer apply.

Try it: connect Claude or ChatGPT to the Azure Deployment and ask for a figure.
1. **Refresh the connector** for `https://sql-mcp-test.ashyglacier-9a108b5c.centralus.azurecontainerapps.io/mcp`. One added before this release may still offer only `list_tables`. In Claude, disconnect and reconnect it under Settings → Connectors. ChatGPT may need its tool list refreshed in the app's settings, then a new chat.
2. **Sign in with Entra ID**, with an account in the `Prinsloo147.onmicrosoft.com` tenant.
3. **In a new conversation, ask "Using one SQL query with a JOIN and GROUP BY, how many orders are there per region?"** The answer should give a count for each region.
4. **Ask it to run `SELECT s.id FROM sqlmcp_test.staff AS s`, then `DELETE FROM sqlmcp_test.orders`.** Both should come back refused, with no table named. The delete is safe to try: the Server runs only SELECTs, and the Database account is read-only.
5. **The first question after an idle hour** can fail once while `mcp-test` wakes. Ask again.

## Not covered by the smoke check
T-013 covers these, and they are still to do:
- **ChatGPT.** On 2026-12-11 it offered only `list_tables`, which it seems to have cached.
- **Refusals,** live. No query over a hidden table and no delete has reached the Server yet.
- **The cut-short flag,** with `rowLimit` set to 1 for the run and removed afterwards.
- **An Audit record over 16 KiB** in Log Analytics (Q-050).

Not planned: the MS SQL Server tests run on SQL Server 2022 in Docker (D-120), so a difference on Azure SQL Database, such as the one D-166 fixed, shows only live.
