# Walking skeleton — sql-mcp-server

## Deployed
Cloudflare Worker (ADR-002) `sql-mcp-server`, at https://sql-mcp-server.prinsloopower.workers.dev, version `809beefe-d126-4af3-919c-1205c7d1dc68`. Deployed on 2026-10-17 from the commit that adds this file. It reaches PostgreSQL 17 on Supabase through Hyperdrive (ADR-008) and the Supabase session pooler (D-049).

What runs:
- `GET /healthz` runs a health-check Server statement against the Database, and reports `database: ok`.
- Every `/mcp` call is blocked with 401, the not-authenticated message, and a `WWW-Authenticate` challenge pointing at protected-resource metadata (D-017, D-044). Behind that block sits the MCP handler: the SDK's web-standard transport, stateless, with no Tools registered (ADR-003). No request reaches it until Sign-in exists.
- `GET /.well-known/oauth-protected-resource/<path>` describes the resource.

Verified by: npm run smoke -- https://sql-mcp-server.prinsloopower.workers.dev

On a machine whose antivirus re-signs HTTPS (see below), run the same check in a container instead: `docker run --rm -i node:24-slim node - https://sql-mcp-server.prinsloopower.workers.dev < scripts/smoke.mjs`.

## What this proved
- The deploy path: Wrangler built the bundle (1,116.22 KiB, 218.24 KiB gzipped, 40 ms startup, with the MCP SDK included), uploaded it, and bound Hyperdrive and the `ENGINE` var.
- The MCP SDK on the Workers runtime (ADR-003). It bundles and starts on the deployed Worker. In workerd, through the test-only probe Worker, it answers `initialize` with no session ID. In Node, it answers `tools/list` with no prior `initialize`. See `test/mcp.test.ts`.
- The Database round trip on the deployed Deployment: Worker to Hyperdrive to Supabase pooler to PostgreSQL, and back.
- The unauthenticated block and the protected-resource metadata, served from the real origin.
- The app runs on web-standard APIs (ADR-001), and its unit tests pass under Node.
- The PostgreSQL engine adapter against PostgreSQL 17 in Docker (ADR-010): `test/postgres.int.test.ts` passes, and the whole suite passes (11 of 11).

A TLS-intercepting proxy on the client machine can corrupt the chunked 401 response, so the smoke test reports an empty error body. This happened with Norton Safe Web, before `*.workers.dev` was excluded. The Operator material should say so, since Staff members connecting from managed machines will hit the same thing.

## What it did not prove
This list is as it stood on 2026-10-17. The next section says what has been proven since.

- **Audit records reaching Workers Logs (ADR-013).** No Tool call runs before Sign-in, so the skeleton writes no Audit record. The first slice that runs a Tool call has to show one in Workers Logs, and has to measure the real retention for Q-010.
- **Sign-in against a real Identity provider (ADR-004).** Neither Claude nor ChatGPT has connected. Whether both can complete sign-in through the broker (Q-019) is still assumed from their published documentation.
- **Reading the Allow-list from the Database account's grants, and refusing an account that bypasses grants (ADR-006).** Untested on both Engines, and on Supabase's pooler in particular.
- **The Query check (ADR-005).** In particular, `libpg-query`'s WebAssembly running inside the Worker size limit is assumed, not measured.
- **The container image on Azure with MS SQL Server (ADR-002, ADR-009, D-063).**
- **A Database the product owns (D-049).**

## Proven since
- **Audit records reaching Workers Logs:** S-002 wrote the first ones, and the audit runs match records to Tool calls on both clouds. Workers Logs keeps them 7 days (Q-056).
- **Sign-in against a real Identity provider:** S-001, through Entra ID, from Claude and ChatGPT. No other provider has been tested (D-073).
- **The Allow-list from grants:** S-002 on PostgreSQL through Supabase's pooler, and S-013 on Azure SQL Database. On both, a safe account passes the account check live.
- **The Query check:** S-003 on PostgreSQL, with the parser's WebAssembly inside the deployed Worker, and S-007 on MS SQL Server.
- **The container image on Azure with MS SQL Server:** S-013 made the first live Deployment, and S-014 made one with the setup command.

Still unproven:
- **Refusing an unsafe Database account on a live Deployment (ADR-006).** The refusal is shown only by the test suites, against PostgreSQL and SQL Server in Docker.
- **The load and latency targets (Q-053).**
- **What a container registry outage does to a Deployment on Azure.**
- **A Deployment by an engineer new to the project, and a review by someone outside it (Q-039).**
- **A Database the product owns.** The project test Deployment on Cloudflare still borrows a Supabase project (D-060).
