# Operations — sql-mcp-server

## Deployment

A release is a git tag `vX.Y.Z`. CI builds two artifacts from it: the Worker bundle, and the container image tagged `X.Y.Z` and with the commit SHA (ADR-002). The image goes to GHCR as the public `ghcr.io/prinsloopower/sql-mcp` (D-115). A release ships only if `npm test`, `npm run typecheck` and the smoke test against the project test Deployment all pass.

Neither the tag nor CI exists yet. Until the first release is tagged, Operators deploy from a clone of the default branch, and upgrade with `git pull` and a redeploy. The image is built and pushed by hand, and the Azure kit's `release.json` names the SHA tag to deploy (D-104, D-184). A commit that changes a token's `v` says so in its message (D-104). The tagged release is owed before the release ships (Q-039).

| cloud | deploy | rollback |
|---|---|---|
| Cloudflare | `npm run setup` the first time, then `npm run setup -- deploy`. Settings are `vars` in the Operator's `wrangler.<worker>.jsonc`, and the secrets are Wrangler secrets (D-102, D-103). The project test Deployment alone uses `npm run deploy` with `wrangler.jsonc` | `npx wrangler rollback <version-id> --name <worker>`. Wrangler prints the version ID on every deploy, and `npx wrangler deployments list --name <worker>` shows past ones |
| Azure | `npm run setup:azure` plans and then applies every step here, and a Claude skill can run it (D-177). By hand, turn on the firewall rule in security.md, "Reaching Azure SQL Database", then run `az deployment group create` in two stages (D-117): stage 1 makes the Log Analytics workspace, the Container Apps environment, the managed identity and the Key Vault. The Operator then writes the secrets, and stage 2 makes or updates the Container App with the image's commit SHA tag and the parameters. Every stage-2 deploy forces a new revision, so secrets are read again (security.md, D-121) | stage 2 again with the previous SHA tag, set in the app's parameter file. On a Deployment setup made, a later `apply` returns to the image that the kit's `release.json` names, and its plan shows that first. The `X.Y.Z` tag moves while images are pushed by hand (D-104) |

Every Server setting change is a redeploy (Deployment, in the domain model). Rolling back the code never needs a data step, because the Server keeps no data. Rolling back one release is always safe for tokens, because of the two-release format rule (data-model.md). Rolling back further, across a release that raised `v`, voids the newer tokens: every Staff member signs in again, and Created objects drop out of the Conversations that used them. The rollback procedure checks the release notes for a `v` change first.

After every deploy, the Operator runs `npm run smoke -- <url>`. Each setup command also runs these checks itself. The Deployment kit's docs give the same checks as `curl` commands for Operators without Node.

**TLS-intercepting software.** Antivirus web shields and corporate proxies that re-sign HTTPS can corrupt the chunked 401 response. The smoke test then reports an empty error body even though the Deployment is correct. This was seen on 2026-10-17 with Norton Safe Web. The fix is to exclude the Deployment's host from HTTPS scanning, and the Deployment kit's troubleshooting section says so. Staff members on managed machines can hit the same thing, and see it as a failed connection in their AI tool.

## Configuration per environment

| setting | local | project test Deployment | Operator Deployment default |
|---|---|---|---|
| PERMISSION_TIER | as the test needs | `read-only`, raised only for a tier test run and then lowered again (D-196) | `read-only` (D-019) |
| ROW_LIMIT | 500 | 500 | 500 |
| REDACTION | `on` | `on` | `on` (D-007) |
| BOUNDARY | the sample Database's schemas | `{"schemas":["sqlmcp_test"]}` on both test Deployments (D-060, D-065) | unset: no exclusion, the grants alone decide (D-075) |
| Database account | the tests make limited roles of their own; `wrangler dev` still signs in as `postgres`, which the Server refuses (Q-063) | `sqlmcp_reader`, granted only on `sqlmcp_test` (D-077) | a dedicated account the Database administrator grants; never a role that bypasses grants |
| IDP_ISSUER | a test provider, or unset to exercise D-017 | the product owner's Entra ID tenant (D-073) | the organisation's provider |
| Host log retention | n/a | Workers Logs: 7 days. The account is on Workers Free, and S-003's T-012 measured 6 to 9 days | Operator's own policy (D-052). On Azure, the Bicep template takes it as a required parameter with no default, so the choice cannot be skipped. The template sets the workspace's retention, which accepts 30 to 730 days, so an Azure Operator whose policy needs less than 30 days cannot meet it with the template. Log Analytics also lets a single table keep records from 4 days to 12 years, which the template does not set (Microsoft docs, read 2026-12-19). On Cloudflare, Workers Logs keeps 7 days on every plan, and the period cannot be changed |

**Workers Logs limits that bear on Audit records** (Cloudflare docs, read 2026-12-19, 2026-12-20 and 2026-12-26):
- Retention is fixed at 7 days on every plan. Workers Free ingests at most 0.5 GB of logs per account per day, shared with the account's other Workers. Once that is used, it stops taking in logs until 00:00 UTC, so a busy day can lose Audit records. This is one reason the Deployment kit recommends Workers Paid (D-101). An Operator whose policy needs longer cannot meet it on Cloudflare while keeping records on the Host. Logpush and tail Workers both move records off it, which D-006 forbids. With PostgreSQL served only from Cloudflare (D-063), such an Operator has no supported PostgreSQL Deployment this iteration. The Security material and the Deployment kit both say so.
- A log line over 256 KB is cut. The Audit record's own 64 KiB cap stays below that.
- On Workers Paid, an account may send 5 TB of logs a day, shared with its other logs and traces. Past that, Workers Logs samples for the rest of the UTC day. Expected volume is far below this, but on an account shared with busy Workers, Audit records could be dropped without trace. The Deployment kit tells Cloudflare Operators to watch the account's daily volume.

## Monitoring, and what calls a human

The Deployment kit documents each signal as a query or an alert for the Operator to save, and creates none itself (D-106, D-118).

| signal | source | a human is called when |
|---|---|---|
| `/healthz` | an external HTTPS monitor the Operator chooses, on both clouds. Container Apps' own liveness probe is TCP on the port. A probe on `/healthz` would restart a healthy container whenever the Database is unreachable, or, as a readiness probe, take Sign-in offline with it (D-116, D-122) | 3 failures in a row (90 s) |
| Database errors | Audit records with `outcome.kind = "database_error"` and `reason_class` `connection` or `timeout` | more than 10 within 5 minutes |
| Identity provider failures | operational lines with event `idp_unreachable` or `idp_invalid_response` (D-070) | more than 5 within 5 minutes |
| Server faults | operational lines with event `signin_error` or `server_fault` (D-070) | any |
| configuration errors | operational lines with event `config_invalid` | any |
| 5xx responses | the platform's request metrics: the Worker's Metrics tab; on Azure, the Container App's `Requests` metric filtered to status code category 5xx | Cloudflare: more than 1% of requests over 15 minutes, with at least 20 requests. Azure: more than 1 in 15 minutes, because a metric alert cannot express a share (D-119) |

Nothing in the Server pages anyone. Alerting is the Host platform's job, configured by the Operator. Audit records are never the alert channel's payload; alerts carry counts only.

## Limits

| limit | value | on breach |
|---|---|---|
| MCP request body | 1 MiB, enforced in the shared app on both runtimes, counted as the body streams whatever `Content-Length` says (D-117) | 413, before parsing |
| `request_text` | 1–4,000 characters | Refusal, `invalid_input` |
| Agent-written query text | 64 KiB | Refusal, `query_check` |
| Typed tool row inputs (insert, update, delete) | 100 rows per Tool call | Refusal, `invalid_input` |
| Conversation token (deferred, D-169: not enforced this iteration) | 50 Created objects | create-table Refusal, `invalid_input`, asking the Database administrator to grant the objects |
| Row limit | 1–10,000; default 500 | configuration error |
| Audit record line | 64 KiB | the longest SQL strings and input values are cut, then a Change tool's last rows are left out and counted, and `shortened` is set (data-model.md) |
| Identity provider call | 5 s | Sign-in fails, naming the provider |
| Client ID Metadata Document fetch | 3 s; 16 KiB | registration fails, `invalid_client` |
| Database connect | 5 s | Database error, `connection` |
| Statement execution | none from the Server (D-003). The Database's own settings and the platform's limits apply: Workers Paid allows 30 s of CPU per request by default and Free about 10 ms, though waiting on the Database is not CPU time; Azure Container Apps ingress ends a request after 240 s, which cannot be configured | Database error, `timeout`, or a dropped connection the AI tool reports |
| Rate | none (D-057) | — |
| Workers plan for a Permission tier above `read-only` | Workers Paid (D-202). Free allows about 10 ms of CPU per request, and cutting the widest Change tool call's Audit record takes about 14 ms | the Cloudflare guide says so; the Server does not check the plan |
| Worker bundle | under 3 MiB gzipped, Workers Free's limit, because the Deployment kit supports Free (D-101). 595.70 KiB gzipped at S-004's deploy, with the PostgreSQL parser's WebAssembly | the release build fails, once one exists (D-104, Q-039) |

Two rows need more than the table says:
- **Client ID Metadata Document fetch.** The same limits hold at every step that names the client, not only the first. security.md gives the answer at each step. This row and its copy in the shipped settings reference change together, with Q-062's answer.
- **Audit record line.** On Azure, a line over about 16 KB arrives in pieces. D-167 decides a lower cap there, which is not built yet.

### Expected volume and targets

These are the sizes the release test harness is to check one Deployment against. No run has measured them yet, and which slice does is open (Q-053):
- up to 200 Staff members on one Deployment;
- up to 5 Tool calls per second at peak, and 1 per second sustained;
- the Server's own overhead per Tool call (arrival to response, minus time inside the Database): p95 at most 150 ms on Workers and at most 100 ms on Azure Container Apps;
- `/healthz` p95 at most 500 ms, including one Database round trip.

Beyond this, an organisation runs more Deployments (ADR-012). On Azure, the Container App runs 1 replica by default, and the Bicep template allows up to 3, scaling at 70% CPU.

Amended 2027-01-01, at the re-gate after D-209. No limit or threshold changes:
- each cloud's deploy row starts with its setup command (D-102, D-177), and Azure's names the firewall rule (D-116);
- the image's registry and how it is published are stated (D-115, D-184);
- Workers Free's CPU limit is given beside Paid's (D-202);
- the load targets are marked as not yet measured (Q-053), and Azure's split of long log lines as not yet handled (D-167).

Amended 2026-12-26 by D-205, answering Q-038's operations items and Q-056:
- the release model until the first tag (D-104);
- the Worker bundle limit is Workers Free's (D-101);
- Workers Logs keeps 7 days on every plan, Free has a daily allowance, and Paid samples past 5 TB a day;
- Log Analytics' table-level retention.

The Workers Paid row for the write tiers was added by S-010's review rework (D-202), and is gated with this amendment.

Amended 2026-12-12 by D-169: the Conversation token limit is marked as deferred.

Amended 2026-11-07 by D-117, D-119, D-121 and D-122, answering Q-041:
- Azure deploys in two stages, by the commit SHA tag, and every deploy forces a new revision;
- `/healthz` is watched by an external monitor on both clouds, and the Container Apps probe is TCP;
- Azure's 5xx alert is a count;
- the kit documents alerts and creates none;
- Log Analytics' 30-day floor;
- the 1 MiB body limit's enforcement.

## Critique findings

Gate 1, 2026-10-18, critique in fresh context. Verdict: fail (1 blocker, 2 gaps, 2 nits). The fail was recorded before these lines were written, because of a tooling error, so that gate's `defects_found` reads low.

- **blocker — rolling back across a token format change is not safe.** Accepting the current and previous `v` protects upgrades only. Rolling back from a release that issues v2 to one that reads only v1 and v0 voids every Sign-in. Conversation tokens never expire, so Conversations started under v2 lose their Created objects for good.
- **gap — Workers Logs retention has no number.** The Cloudflare route under D-052 is undefined, and a Cloudflare Operator who needs longer retention is told neither the route nor the limit.
- **gap — the clean-checkout deferral is in prose only.** The Sign-in slice's done-condition (a fresh-clone run, and adding `.dev.vars.example`) is in no register entry, so slice-spec will not see it.
- **nit — some data-model numbers are not covered by D-058:** `redirect_uris` 1–5 entries, `client_name` 100 characters, the 10-minute Authorization request and the 60-second Authorization code.
- **nit — the lint's 'ceiling' finding is a false positive** on the T-SQL built-in `CEILING`. It needs an allowance in the lint, not a change to the artifact.

Revision 2, 2026-10-18:

- Rollback → format changes now ship across two releases: read `v+1` first, issue it one release later. A one-release rollback never voids a token. The cost of rolling back further is stated in data-model.md and in the rollback procedure above.
- Workers Logs → 3 days (Free) or 7 days (Paid), fixed, from Cloudflare's docs. An Operator needing longer deploys on AWS or Azure, because the off-Host routes break D-006 (superseded by the D-063 amendment below). The 256 KB line cap and the 1% daily-limit sampling are stated too.
- Clean checkout → registered as D-059.
- Data-model numbers → added to D-058.
- 'ceiling' → left as it is. `CEILING` is the T-SQL function's name, and the lint finding stays until the lint learns to skip code spans.

Gate 2, 2026-10-18, critique in fresh context. Verdict: pass (0 blockers, 0 gaps, 2 nits). All gate-1 findings confirmed resolved; 'ceiling' again judged a false positive.

- **nit — the local Hyperdrive binding was undocumented** → environments.md now names `localConnectionString`.
- **nit — the `offline_access` scope may not get a refresh token from Google** → environments.md flags it for the Sign-in slice to check.

Amended for D-063 on 2026-10-18. AWS removed throughout (CloudFormation, Secrets Manager, ALB). `DATABASE_URL` is now an Azure-only MS SQL Server connection string, and `ENGINE` must match the runtime. An Operator needing Audit record retention beyond Workers Logs' fixed window has no supported PostgreSQL Deployment this iteration. Private Deployments are deferred (D-064), and the MS SQL Server test Deployment is added (D-065). Re-gated with the slices.
