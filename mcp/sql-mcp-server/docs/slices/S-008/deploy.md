# Deployment — S-008

**Not finished.** The image, the Azure Deployment and the clean copy are released at 0.3.0. The Cloudflare test Deployment is not: its Database refuses every connection, so it was rolled back (below).

Released commit 0c2f321, which records the review's pass, on 2026-12-13. The product owner approved all four steps.

| step | result |
|---|---|
| Image | `ghcr.io/prinsloopower/sql-mcp`, tags `0.3.0` and `0c2f321fe4848dacc2348aa4d1fbd9e4dcf8a49b`. Both name `sha256:1e85357c70e272b56097bc14c652d0095f7758352970a8996b8982bd11cf720c` and read without credentials. `0.2.0` was not moved |
| Azure, `sql-mcp-test` | stage 2 at 17:49 UTC, revision `sql-mcp-test--r20261213174842`, running the new image |
| Cloudflare, `sql-mcp-server` | deployed at 17:50 UTC as version `c0308c72-cfea-47f4-a5be-7ceba75a33ff`, then rolled back to `ba6c9191-9d96-4493-b363-2befe5939147` (0.1.0) |
| Clean copy, `mcp/sql-mcp` | exported and pushed as 4a30c60. It now holds the Azure kit |

The image's Server code differs from c8ce96e's only in the version it reports. No setting or secret changed, and no migration ran.

## The Cloudflare Deployment cannot reach its Database
After the deploy, `/healthz` answered 503 "database unreachable" on every try, each after about 10 seconds. The other 12 smoke and Sign-in checks passed. The earlier version, `ba6c9191`, answers the same after the rollback, so 0.3.0 is not the cause.

The Supabase project AI Golf App reports `ACTIVE_HEALTHY`, but:
- its pooler logs "authentication query failed: connection to database not available";
- Supabase's own SQL tool is refused with "password authentication failed for user postgres".

When this began is not known. The last 24 hours of logs hold nothing before this deploy's own attempts.

Verified by: docker run --rm -i node:24-slim node - https://sql-mcp-test.ashyglacier-9a108b5c.centralus.azurecontainerapps.io < scripts/smoke.mjs && docker run --rm -i node:24-slim node - https://sql-mcp-test.ashyglacier-9a108b5c.centralus.azurecontainerapps.io < scripts/smoke-signin.mjs

On Azure the first run gave 12 of 13, because `mcp-test` was waking from its auto-pause. The next full run gave 13 of 13, exit 0.

Rollback:
- **Azure:** set `imageTag` back to `c8ce96ebe71d46b8f578c67455ad96765f377d7d` in `sql-mcp-test.app.bicepparam`, and run stage 2 again.
- **Cloudflare:** already on `ba6c9191-9d96-4493-b363-2befe5939147`.
- **Image and clean copy:** the published tags stay, since someone may already use them. Revert 4a30c60 to undo the copy.
- **Data:** none is lost. The Server holds none, and nothing here touched either Database.

Try it: to be written when both Deployments are up.
