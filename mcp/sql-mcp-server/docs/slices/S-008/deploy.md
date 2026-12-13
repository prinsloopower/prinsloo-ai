# Deployment — S-008

Released commit 0c2f321, which records the review's pass, as 0.3.0 on 2026-12-13. The product owner approved all four steps.

| step | result |
|---|---|
| Image | `ghcr.io/prinsloopower/sql-mcp`, tags `0.3.0` and `0c2f321fe4848dacc2348aa4d1fbd9e4dcf8a49b`. Both name `sha256:1e85357c70e272b56097bc14c652d0095f7758352970a8996b8982bd11cf720c` and read without credentials. `0.2.0` was not moved |
| Azure, `sql-mcp-test` | stage 2 at 17:49 UTC, revision `sql-mcp-test--r20261213174842`, running the new image |
| Cloudflare, `sql-mcp-server` | 18:00 UTC, version `7c008cb2-4f92-4b27-b7a2-8c677b27994f` |
| Clean copy, `mcp/sql-mcp` | exported and pushed as 4a30c60. A fresh clone without credentials holds the Azure kit at 0.3.0 |

The image's Server code differs from c8ce96e's only in the version it reports. No setting or secret changed, and no migration ran.

Verified by: docker run --rm -i node:24-slim node - https://sql-mcp-test.ashyglacier-9a108b5c.centralus.azurecontainerapps.io < scripts/smoke.mjs && docker run --rm -i node:24-slim node - https://sql-mcp-test.ashyglacier-9a108b5c.centralus.azurecontainerapps.io < scripts/smoke-signin.mjs && docker run --rm -i node:24-slim node - https://sql-mcp-server.prinsloopower.workers.dev < scripts/smoke.mjs && docker run --rm -i node:24-slim node - https://sql-mcp-server.prinsloopower.workers.dev < scripts/smoke-signin.mjs

Both Deployments gave 13 of 13. On Azure the first run gave 12, because `mcp-test` was waking from its auto-pause. `scripts/smoke.mjs` also passed 6 of 6 on each from this machine itself, so its antivirus does not cut off the responses today (D-139).

**The first Cloudflare deploy was rolled back.** At 17:50 UTC, version `c0308c72-cfea-47f4-a5be-7ceba75a33ff` could not reach its Database, and neither could the earlier version after the rollback. The fault was in the Supabase project: its pooler had no connection, and Supabase's own SQL tool was refused as `postgres`. The database restarted at 17:59 UTC, after which the old version answered, and the same commit was deployed again. Why it failed, and since when, is not known.

Rollback:
- **Azure:** set `imageTag` back to `c8ce96ebe71d46b8f578c67455ad96765f377d7d` in `sql-mcp-test.app.bicepparam`, and run stage 2 again.
- **Cloudflare:** `npx wrangler rollback ba6c9191-9d96-4493-b363-2befe5939147`, which is 0.1.0.
- **Image and clean copy:** the published tags stay, since someone may already use them. Revert 4a30c60 to undo the copy.
- **Data:** none is lost, since the Server holds none. Loading the sample on `mcp-test` (below) is one-way: it replaces the S-006 tables there, and `npm run db:mssql:seed` holds their definitions for Docker only.

Try it: measure both Deployments. All of it runs in PowerShell, in `mcp/sql-mcp-server`.
1. **Load the sample on Azure.** In the Azure portal, open the `mcp-test` database's Query editor, allowing your own IP address when asked. Run the whole of `bench/sample-db.mssql.sql`, and compare the row counts and checksums it returns with the table in `bench/README.md`. Then run the whole of `bench/visibility-mssql.sql`.
2. **Load the fixtures on Supabase.** In the AI Golf App project's SQL Editor, run the whole of `bench/visibility-postgres.sql`. The sample is already there.
3. **Run the visibility check on each,** signing in when the browser opens. Run the `GRANT` and the `REVOKE` it prints in that Database's editor, pressing Enter after each. Both reports should say every check passed.

   ```
   npm run visibility '--' https://sql-mcp-server.prinsloopower.workers.dev
   npm run visibility '--' https://sql-mcp-test.ashyglacier-9a108b5c.centralus.azurecontainerapps.io --image-tag 0c2f321fe4848dacc2348aa4d1fbd9e4dcf8a49b
   ```

4. **Run the benchmark on each,** about US$0.50 a run, with `ANTHROPIC_API_KEY` set in that window only.

   ```
   npm run benchmark '--' https://sql-mcp-server.prinsloopower.workers.dev
   npm run benchmark '--' https://sql-mcp-test.ashyglacier-9a108b5c.centralus.azurecontainerapps.io --image-tag 0c2f321fe4848dacc2348aa4d1fbd9e4dcf8a49b
   ```

5. **Remove the firewall rule** from step 1.

The reports are written to `bench/reports/`.

## Not covered by the smoke check
- **What the slice delivers.** The smoke checks stop at Sign-in. The figures come from T-008 and T-009, above, and the Azure trial is T-010.
- **The version each Server reports,** which `initialize` gives only after Sign-in. The reports will show it.
- **Ctrl+C in a real Windows console,** to be tried once at the first visibility run's `GRANT` prompt. It should print the `REVOKE`.
