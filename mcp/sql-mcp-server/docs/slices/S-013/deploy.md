# Deployment — S-013

S-013 delivers a Deployment kit, not Server code. Its target is the project's MS SQL Server test Deployment, `sql-mcp-test`, in resource group `ai-dev` (Central US, subscription `f3773fcf-7f0c-445f-9184-b50b3e74a99c`). T-006 deployed it on 2026-12-05 with the kit's two stages, and commit 7393ddf records every command and its outcome.

**The reviewed commit is what runs.** Two parts make up what runs, and neither changed after T-006 deployed:
- **The templates.** `deploy/azure/base.bicep` and `app.bicep` are byte-identical from 76777ce to the reviewed commit, 59f47e7: `git diff 76777ce 59f47e7 -- deploy/azure/*.bicep` is empty. The review's fixes (f8e1b94) changed only the guide, docs and tests.
- **The Server.** The slice changed nothing under `src/`, `Dockerfile` or `package.json`. The image is S-006's, `ghcr.io/prinsloopower/sql-mcp:d1501a41b4b0dde53f2e6e5edcd6f7a2b15d6e33` (0.2.0).

No stage was run again for this record. Running one would only make a new revision of the same templates and image.

**Settings.** Every setting the system spec lists for an Azure Deployment is set:
- **In the vault** (`kv-y4w5nx7ppb3ui`): `SERVER_SECRET`, `IDP_CLIENT_SECRET` and `DATABASE_URL`.
- **In the gitignored `sql-mcp-test.app.bicepparam`:**
  - `ENGINE=mssql`;
  - `PUBLIC_URL` = the URL below;
  - `IDP_ISSUER` = the tenant `9416b60e-…` v2.0 issuer;
  - `IDP_CLIENT_ID` = the Entra app registration `sql-mcp-test`;
  - `BOUNDARY` = `{"schemas":["sqlmcp_test"]}`.

The secrets went to the vault from temp files that were deleted afterwards, never as command arguments.

**No migration.** The Server keeps no data. T-006 changed two things on `mcp-test`, both on the Database account and neither in a schema:
- **`sqlmcp_reader` has a new password,** set with `ALTER USER`, which lives only in the vault. S-006's password no longer works, and nothing else in the project used it.
- **`orders`' grant was revoked and restored** during T-007. `HAS_PERMS_BY_NAME` as `sqlmcp_reader` confirmed it was back.

The query editor's client-IP firewall rule was removed afterwards. Only `AllowAllWindowsAzureIps` remains (D-127).

`mcp-test` is serverless (GP_S_Gen5_2) with a 60-minute auto-pause. The first `/healthz` of this run reported `database: unreachable` while the database resumed, and every check after that reported `database: ok`, as the guide's section 2 says.

Verified by: docker run --rm -i node:24-slim node - https://sql-mcp-test.ashyglacier-9a108b5c.centralus.azurecontainerapps.io < scripts/smoke.mjs && docker run --rm -i node:24-slim node - https://sql-mcp-test.ashyglacier-9a108b5c.centralus.azurecontainerapps.io < scripts/smoke-signin.mjs

That is `npm run smoke` and `node scripts/smoke-signin.mjs` against the Deployment, run in a container so this machine's Norton 360 web protection cannot cut off the responses (D-139). On 2026-12-06 it gave 13 of 13: 6 smoke checks and 7 Sign-in checks, exit 0. The same scripts from the host gave 3 empty bodies, Norton's signature, and the database still waking. Run it from the repository root, with Docker running.

Rollback: S-013 has no earlier version of this Deployment to go back to, so rolling back means removing it. The Azure guide's section 12 does that:
- delete the resource group's `sql-mcp-test` resources;
- leave the vault to soft-delete for 7 days;
- delete the Entra app registration `sql-mcp-test`.

**Data:** the Server holds none. `mcp-test` and its `sqlmcp_test` tables are outside the kit's resources and stay. The Audit records in the Log Analytics workspace are deleted with the workspace, so export any that are needed first. For a later release of the Server, the guide's section 9 sets `imageTag` back to the previous SHA tag and runs stage 2.

**Since 2026-12-13,** `mcp-test` holds S-008's sample Database in place of the S-006 tables, so the figures and tables named under "Try it" no longer apply.

Try it: connect Claude to the Azure Deployment and ask which tables you can query.
1. **Add the connector.** In Claude, open Settings → Connectors → Add custom connector, and give it `https://sql-mcp-test.ashyglacier-9a108b5c.centralus.azurecontainerapps.io/mcp`.
2. **Sign in with Entra ID** when it asks, with an account in the `Prinsloo147.onmicrosoft.com` tenant.
3. **In a new conversation, ask "Which SQL tables can I query?"** The answer should list `sqlmcp_test.orders` with all six columns, and `sqlmcp_test.customers` with `id`, `name` and `region` only. Nothing else should appear.
4. **The first question after an idle hour** can fail once while `mcp-test` wakes. Ask again.
5. **See the Audit record.** In the Azure portal, open the Log Analytics workspace in `ai-dev` → Logs. A few minutes after the question, run this query, with your own name:

   ```
   ContainerAppConsoleLogs_CL
   | where ContainerAppName_s == "sql-mcp-test"
   | extend line = parse_json(Log_s)
   | where line.type == "audit"
   | where tostring(line.staff.name) has "<your name>"
   | project TimeGenerated, Log_s
   ```

   It should return one `list_tables` record, with `row_count` 2.

## Not covered by the smoke check
- **Sign-in completed and a real `list_tables` call:** the smoke checks stop at Entra's sign-in page. T-007 did both, from Claude and ChatGPT, on 2026-12-05.
- **A revoke taking effect on the next Tool call, and the Audit record reaching Log Analytics:** both were seen once, in T-007, and are not re-checked here.
- **Stage 2 re-reading a changed vault secret,** and **an unchanged run leaving one active revision:** both were seen in T-006 and are not re-checked here.
- **The kit run by someone other than its author:** every live run so far was the product owner's subscription, driven from this session. A first Operator following the guide alone is still untested.
- **Running cost:** the Container App keeps one replica at all times, and Log Analytics keeps data for 30 days. Both are billed to `ai-dev` until section 12 removes them.
