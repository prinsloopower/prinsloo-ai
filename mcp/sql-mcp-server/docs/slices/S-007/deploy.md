# Deployment — S-007

Deployed commit c50ae8d to the project's MS SQL Server test Deployment, `sql-mcp-test` in resource group `ai-dev`, on 2026-12-10 at 21:48 UTC. Stage 2 of the Azure kit ran with only `imageTag` changed. The new revision, `sql-mcp-test--r20261210214843`, is healthy.

**The reviewed commit is what runs.** The image was built from c50ae8d, the commit that records the review's pass. It is `ghcr.io/prinsloopower/sql-mcp:c50ae8d5c300f51386258f6ede2efa3a291ec5f7`, digest `sha256:b5ea6eef6c75e9c7ed4b99afc20b6b9337a04f5b8521ba12a96bb1f08fccfedc`, and its manifest reads without credentials. The `0.2.0` tag was not moved. Before the push, the image passed the 6 smoke checks locally.

**Settings.** S-007 adds no variables. `ROW_LIMIT` and `REDACTION` are unset on this Deployment, so the Row limit is the default, 500.

**No migration.** The Server keeps no data. One thing changed on `mcp-test`: the product owner ran `GRANT SHOWPLAN TO sqlmcp_reader;`, which the plan check needs. They reported it done, and it was not checked from here.

**Firewall rule left over.** After the deploy, the SQL server `prinslooai` still had the query editor's rule `QueryEditorClientIPAddress_1796939195468`. D-127 allows only `AllowAllWindowsAzureIps`, so the product owner needs to remove it.

Verified by: docker run --rm -i node:24-slim node - https://sql-mcp-test.ashyglacier-9a108b5c.centralus.azurecontainerapps.io < scripts/smoke.mjs && docker run --rm -i node:24-slim node - https://sql-mcp-test.ashyglacier-9a108b5c.centralus.azurecontainerapps.io < scripts/smoke-signin.mjs

On 2026-12-10 it gave 13 of 13: 6 smoke checks and 7 Sign-in checks, exit 0. Run it from the repository root, with Docker running. It runs in a container so Norton 360 on this machine cannot cut off the responses (D-139).

Rollback: in `sql-mcp-test.app.bicepparam`, set `imageTag` back to `d1501a41b4b0dde53f2e6e5edcd6f7a2b15d6e33` and run stage 2 again. The Deployment then lists tables and has no `query` tool. **Data:** nothing is lost, since the Server holds none and S-007 only reads. The `SHOWPLAN` grant can stay, because the previous version does not use it. Audit records already in Log Analytics stay.

Try it: connect Claude to the Azure Deployment and ask for a figure.
1. **Refresh the connector.** In Claude, open Settings → Connectors, then disconnect and reconnect the one for `https://sql-mcp-test.ashyglacier-9a108b5c.centralus.azurecontainerapps.io/mcp`. A connector added before this deployment may still offer only `list_tables`.
2. **Sign in with Entra ID**, with an account in the `Prinsloo147.onmicrosoft.com` tenant.
3. **In a new conversation, ask "How many orders are there per region?"** The answer should give a count for each region, from a `query` call.
4. **Ask "Show me what is in sqlmcp_test.staff", then "Delete order 1".** Both should come back refused, with nothing about the table named.
5. **The first question after an idle hour** can fail once while `mcp-test` wakes. Ask again.

## Not covered by the smoke check
- **The `query` tool itself.** The smoke checks stop at Entra's sign-in page, so no query has run on Azure yet, and a missing `SHOWPLAN` grant would not show. T-013 covers it.
- **The cut-short flag.** T-013 sets `rowLimit` to 1 for the run and removes it afterwards.
- **Audit records in Log Analytics,** including whether one over 16 KiB arrives as one row (Q-050). T-013 covers both.
- **Azure SQL Database against the test suite.** The MS SQL Server tests run on SQL Server 2022 in Docker (D-120).
