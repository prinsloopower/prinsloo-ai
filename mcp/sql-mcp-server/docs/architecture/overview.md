# Architecture overview — sql-mcp-server

## Shape
One TypeScript codebase built twice. Cloudflare runs it as a Worker for PostgreSQL on Supabase. Azure runs the same code as a container image for MS SQL Server (ADR-001, ADR-002, D-063). Behind a thin runtime adapter, everything is written against web-standard Request, Response and crypto APIs, so Sign-in, MCP handling, Boundary filtering and the Audit logger are identical on every cloud. What depends on the Engine is not: each cloud serves one Engine, with its own parser, plan check, catalog statement and account check (ADR-005, ADR-006). R-003 and R-004 therefore need evidence on each.

A Deployment is one process with no state store of its own (ADR-004, ADR-006, ADR-007). The Deployment keeps no record of who signed in, which client registered, or which Created objects exist. Each of these travels with the request as a signed or encrypted value. What is visible is read from the Database's own grants (ADR-006). As a result, a Deployment needs only three things: its Server settings, one signing secret and a network path to the Database.

```
AI tool --HTTPS--> Runtime adapter --> Sign-in broker --> MCP endpoint --> Visibility resolver
                   (Worker | Node)     (OAuth AS,         (tool registry)    |
                                        delegates sign-in)        |           v
                                                                 +--> Query check --+
                                                                 +--> Typed tools --+
                                                                 |                  v
                                                                 |          Engine adapter --> Database
                                                                 +--> Audit logger --> Host log facility
```

## Stack
- Language and runtime: TypeScript on Cloudflare Workers, and on Node 24 in a container on Azure Container Apps (ADR-001, ADR-002).
- HTTP routing: Hono, which runs unchanged on both runtimes (ADR-001).
- MCP protocol: `@modelcontextprotocol/sdk` with its web-standard Streamable HTTP transport, in stateless mode (ADR-003).
- Sign-in: the Server is its own OAuth 2.1 authorization server, and it delegates the actual sign-in to the organisation's OpenID Connect provider (ADR-004). Built on `jose` alone: the broker makes plain requests to the provider (D-070).
- PostgreSQL access: `pg` from the Worker, through Hyperdrive to Supabase (ADR-008, D-063).
- MS SQL Server access: `mssql`/`tedious` from the container on Azure, to Azure SQL Database only (ADR-008, D-120).
- Query check: a conservative structural check, then the engine's own planner. The parser is PostgreSQL's own on that Engine, and the Server's own on MS SQL Server (ADR-005, D-151).
- Tests: Vitest, with integration tests against PostgreSQL and MS SQL Server running in Docker (ADR-010).
- Deployment tooling: each cloud's own tooling. That is Wrangler on Cloudflare and Bicep on Azure, each behind a setup command (ADR-009).

## Boundaries
- **Trusted:** Server settings and the deployment secret, which are set by the Operator; the Identity provider's ID tokens, once verified against its published keys; the Database's catalog.
- **Untrusted:** everything the AI tool sends, including the Conversation token (ADR-007), the Request text and every tool input. The Allow-list comes from the Database's grants, never from the AI tool (ADR-006).
- **Off the Host:** no Audit record. They go only to the runtime's attached log facility (D-006, D-008). Results leave in the answer to the AI tool, and so reach the AI provider, which the Security material discloses (D-036).

## Integrations

| System | Trusted to | When unavailable | Configured per environment by |
|---|---|---|---|
| Identity provider (any OpenID Connect provider with discovery) | authenticate Staff members; issue the ID token whose expiry bounds Sign-in (D-024) | Sign-in fails with a message naming the provider; calls already signed in keep working until their token expires. Slow is treated as unavailable: every call to its discovery, keys and token endpoints has a time limit, set in the system spec | the Operator: issuer URL, client ID, client secret (a secret) |
| Client metadata URL (a Client ID Metadata Document, ADR-004) | nothing; the URL and the document are chosen by the client, so they are untrusted input | The document is fetched again at every step that names the client: the start of Sign-in, the exchange of the code, and each renewal. If the fetch fails, the start of Sign-in shows the browser that the request is not valid, and the exchange or renewal answers 401 `invalid_client`. Neither says why; only the operational line `cimd_fetch_failed` does, for the Operator. So an outage at the document's host stops signed-in Staff members from renewing (Q-062). The fetch is HTTPS only, to public addresses only, with no redirects, a size cap and a time limit, so a hostile URL cannot reach the Host's network or hold a sign-in open. The limits are set in the system spec | nothing per environment; the rules are the same everywhere |
| Database (PostgreSQL on Supabase / Azure SQL Database, D-063, D-120) | enforce its own grants (D-004); report the objects a plan reads (ADR-005) | Tool calls end in a Database error; `/healthz` reports the Database down; nothing is retried automatically. Connecting has a time limit, set in the system spec; slow queries are D-003's concern | the Operator: connection string (a secret), or the Hyperdrive binding on Cloudflare |
| Hyperdrive (Cloudflare only) | pool and route connections to PostgreSQL, with query caching off (D-079); hold the Database connection string | same as Database unavailable | Wrangler config: binding name and Hyperdrive ID |
| Key Vault (Azure only) | hold the Deployment's secrets, for the Container App's managed identity to read and the Operator who deploys to read and write (D-117) | a new revision that cannot read a secret does not start, and the deployment reports it; the running revision is untouched | the Operator or the setup command, before stage 2 (D-117) |
| Container registry, GHCR (Azure only) | serve the published image for the commit SHA tag asked for (D-115) | a new revision or replica is expected not to start, and running replicas to carry on; this is taken on trust, not tested | the image tag parameter |
| Setup-time cloud services: Cloudflare's API; Azure, Microsoft Graph and Key Vault. Wrangler and the Azure CLI give the sign-in and run the deploys. Secrets go through standard input or a request body, never on a command line (ADR-009, D-103) | carry out what the Operator said yes to, under the Operator's own sign-in | setup stops, names the service, and can be run again; a Deployment already running does not depend on setup | the Operator's own cloud account |
| Database server, during Azure setup | list table names and permissions; make the Database account, if the Operator is a Microsoft Entra administrator of the server (ADR-009, D-180); accept a temporary firewall rule for the Operator's computer (D-179, D-181); and keep "Allow Azure services" on, which every Azure Deployment needs (ADR-002, D-179) | setup stops. If Azure fails to remove the temporary rule at the end, setup names it, and it stays until the next run or the Operator deletes it | the Operator's own Azure sign-in |
| Host log facility (Workers Logs, Azure Monitor) | keep Audit records on the Host | the runtime's own buffering; if the facility drops a line, nothing in the Server can tell, and the Security material says so | on Cloudflare, `observability.enabled` in the Wrangler config; on Azure, a Log Analytics workspace whose retention is a required parameter (D-052) |
| AI tool (Claude, ChatGPT, D-043) | nothing; every input is untrusted | not the Server's concern | each Staff member, who adds the connector with its URL, plain `/mcp`; an admin of the AI tool's workspace enables custom connectors where that is needed (D-210) |

## Critique findings — architecture, 2026-12-11

This is the architecture's own check against the amended PRD, in fresh context. No architecture file had a findings heading, so they are written here, in the overview. No architecture file names S-011 or S-012.

### blocker — the Typed tools component still offers create table at the full tier, contradicting D-170
Evidence: components.md, Typed tools: "The tools are insert, update and delete by key, plus create table at the full tier. Create table refuses a target outside the Boundary (D-031), and its response returns an updated Conversation token and the Allow-list notice." It traces R-016 and J-006, which the PRD now puts Out (D-169), cites only D-030 and D-031, and carries no note that this iteration the full tier registers exactly the read-write-and-delete tools (D-170).
Consequence: S-010's slice-spec and build take the per-tier tool list from this component, so a Deployment set to `full` would register a create-table tool that the PRD defers and D-170 rules out, and S-010's tier test matrix would be written to expect it.

### gap — ADR-007 and the Visibility resolver present the Conversation token as live this iteration
Evidence: adr.md, ADR-007: "This is the Server's answer to Q-014, so D-039's deferral is not triggered." D-039 is superseded by D-169, which defers R-016 regardless. ADR-007 also says "The tools that read or act on Created objects take it as an optional input". components.md, Visibility resolver, traces R-016 and J-006 and adds "the Created objects in the verified Conversation token (ADR-007)", with no deferral note. D-169 keeps this design, but neither place says it waits for a later iteration.
Consequence: S-010's slice-spec, which writes the Change tools' input schemas and the resolver's inputs, has nothing here saying not to add the optional Conversation token input to insert, update and delete, and can spec and test token handling that no slice this iteration delivers.

Checklist:
1. Choices inherited without a decision: the amendment names no new technology. No finding.
2. Rejected alternatives: unchanged since the last pass. No finding.
3. Components nothing asked for: Typed tools' create table and the Visibility resolver's Conversation token trace R-016 and J-006, now Out. See the blocker and the gap.
4. Size against the requirements: unchanged; the amendment removes scope and adds none. No finding.
5. The skeleton's honesty: skeleton.md is unchanged and claims nothing about tiers. No finding.
6. What the skeleton did not prove: written; nothing new to add for deferred work. No finding.
7. Integrations without a failure answer: unchanged. No finding.
8. Consequences that are all upside: ADR-007's consequence still records its cost. No finding.
9. Naming drift: Conversation token, Created object and Permission tier are domain terms. No finding.

Verdict: fail (1 blocker, 1 gap, 0 nits)

Revised 2026-12-12 on the product owner's go-ahead. Typed tools lists only insert, update and delete, with create table set apart as deferred. The Visibility resolver and ADR-007 say the token is not in use yet, and ADR-007 builds on D-169 in place of D-039. This was the second failure, and the cause was upstream: D-169 did not ask for its design to be marked as deferred. It now does.

Second check, 2026-12-12, by another fresh critic: both findings are resolved. One nit, ADR-003 and ADR-006 naming the token without the deferral, is fixed.

Verdict: pass (0 blockers, 0 gaps, 1 nit)

Amended 2026-12-31, covering all four architecture files. Everything here records an earlier decision or the code as built; no new choice is made:
- connectors are added by each Staff member (D-210, answers Q-060);
- ADR-005 names the parsers in use, says the plan checks tables and not columns, and no longer says the bundle is too big for Workers Free (D-101, D-151, D-154, answers Q-033's and Q-038's last items);
- ADR-006 gives each Engine's Database account check (D-081, D-123, D-171, answers Q-030's last item);
- ADR-009 and the Deployment kit include the setup commands and Azure's two stages (D-102, D-117, D-177);
- Redaction is in the MCP endpoint (D-088), and `list_tables` is listed as a Typed tool (D-078);
- ADR-004 and ADR-013 match the token lifetimes, secret rotation and log retention as built (D-051, Q-040, Q-056);
- the Integrations table gains Key Vault, the container registry and the services setup uses, and the Stack drops `oauth4webapi`, which was never used (D-070);
- skeleton.md says which of its open assumptions have been proven since.

## Critique findings — architecture, 2026-12-31

### gap — no architecture file says MS SQL Server means Azure SQL Database only this release (D-120)
Evidence: adr.md ADR-008 title: "PostgreSQL on Supabase through `pg` and Hyperdrive; MS SQL Server through `mssql` from the Azure container". ADR-002: "MS SQL Server Deployments run the container image on Azure Container Apps". The string "Azure SQL" appears nowhere in docs/architecture. D-120: "**Azure SQL Database only.** Container Apps on the consumption plan have no fixed outbound address." prd.md Scope: "Out: … MS SQL Server hosted anywhere but Azure SQL Database (D-120)". The domain model and the journeys say the same. ADR-006 also omits the related account rule: on Azure SQL Database only a contained SQL-authenticated user passes (security.md; `contained` in src/engine/mssql.ts).
Consequence: PostgreSQL's host is fixed here and MS SQL Server's is not. A system-spec or slice-spec rerun from this document can support SQL Server on a VM or on-premises, which needs the private networking D-064 defers. This is the mismatch Q-061 had corrected in the PRD.
For the fix: name Azure SQL Database, with D-120 and its reason, in ADR-002 or ADR-008 and in the overview's Database row. Say that SQL Server 2022 is for the Docker tests only.

### gap — the Workers Paid condition for the change tiers is missing, and the amended text points the other way (D-202)
Evidence: ADR-005, as amended: "The bundle still fits Workers Free". components.md, MCP endpoint: "it gives each Tool call exactly one Audit record". D-202: "A Permission tier above `read-only` needs Workers Paid on Cloudflare … on Free a change could be made and the Worker stopped before it is recorded … The Server does not check the plan". prd.md Scope makes it a condition. The architecture's only mention of a Workers plan's limits is that the bundle fits Free. D-101's recommendation of Paid for real use is also absent.
Consequence: a system-spec or slice-spec working from here treats Free as enough at every tier. A change can then commit with no Audit record, breaking R-010, and nothing here warns that the Server cannot detect it.
For the fix: state the condition as a consequence in ADR-002 or ADR-005, citing D-101 and D-202, and qualify the "exactly one Audit record" line.

### gap — the setup-time row and ADR-009 give the wrong route for secrets, and leave out setup's contact with the Database
Evidence: overview.md, Integrations: "Cloudflare's API through Wrangler; Azure's and Microsoft Graph's through the Azure CLI". ADR-009: "A setup command on each cloud … runs that cloud's own tooling (D-102, D-177)".
- **Cloudflare:** D-103 departs from D-102 on purpose. The Database password goes "only in the body of a request to Cloudflare's Hyperdrive API", because Wrangler takes it "only as an argument … where it would show in the process list". deploy/cloudflare/lib/cloudflare.ts calls `https://api.cloudflare.com` directly.
- **Azure:** deploy/azure/lib/vault.ts reads and writes secrets by HTTPS, "never through the Azure CLI, whose arguments and files would hold them". graph.ts also sends its own requests; the CLI supplies only tokens.
- **Database:** Azure setup connects to the Database itself and may open a temporary firewall rule on its server (D-179, D-181; deploy/azure/lib/door.ts). Neither the row nor the Deployment kit's "setup talks to the cloud's own services" mentions this. The failure answer omits that a rule Azure fails to delete stays until the next run removes it.
Consequence: a slice-spec for setup work, such as Q-040's `rotate` form or Q-058's grants, would follow this and put a secret on a command line, which D-103 rejected. The Security material would also miss a setup step that opens the Database server's firewall.
For the fix: say that setup uses the CLIs for sign-in, tokens and deploys, and sends secrets only in request bodies (cite D-103). Add the Database and its firewall rule (D-179, D-181), with the leftover-rule answer.

### gap — the Client metadata URL row's failure answer is wrong, and silent on renewals
Evidence: overview.md, Integrations: "Registration fails and the AI tool is told why; nothing is cached."
- **The reason is not given.** `/authorize` shows the browser "This AI tool's sign-in request is not valid" (src/signin/broker.ts), and docs/slices/S-001/spec.md says "It never names which". `/token` returns a bare `invalid_client`. Only the `cimd_fetch_failed` operational line carries the reason.
- **Renewal also depends on the document.** `token()` calls `lookupClient` before handling either grant, so every Refresh token use fetches the document again. If the document's host is down, renewal answers 401 `invalid_client`. An Identity provider outage answers 503 `temporarily_unavailable`, chosen "so AI tools keep their Refresh tokens through a provider outage" (.sdlc/decisions.md).
Consequence: system-spec repeats "told why" as a rule; security.md already says `invalid_client`, "saying the document could not be fetched", which the code does not do. Nobody downstream learns that an outage at the AI tool's metadata host stops signed-in Staff members from renewing, so it is neither accepted nor fixed.
For the fix: state what the AI tool and the Operator each see, and what happens to a renewal. Record as a D-### or Q-### whether 401 is the intended answer to a temporary fetch failure.

### gap — skeleton.md lists the Database account check as proven through Supabase's pooler, but the refusal was never shown there
Evidence: skeleton.md, "What it did not prove": "refusing an account that bypasses grants (ADR-006). Untested on both Engines, and on Supabase's pooler in particular." "Proven since": "**The Allow-list from grants, and the Database account check:** S-002 on PostgreSQL through Supabase's pooler". .sdlc/verification/S-002.md: "An account that bypasses grants is refused | pass by test suite (integration against PostgreSQL 17); live `/healthz` reports `sqlmcp_reader` safe". Through the pooler, only the passing case ran. On MS SQL Server, docs/slices/S-006/deploy.md says "the 503 for an unsafe account" is "proven in the test suite against Docker SQL Server, not against the published image".
Consequence: the release check and the outside reviewer's walkthrough (Q-039) would take the refusal as shown on a live Deployment, so nobody runs it there.
For the fix: say the Allow-list and the passing check were shown live, and the refusal only in the test suites. Add the live refusal to "Still unproven", or run it once.

### nit — the shared-code claims predate D-063 and D-151
Evidence: overview.md, Shape: "the parts that enforce R-003, R-004, R-009 and R-010 are identical on every cloud". Each cloud now serves one Engine with its own parser, plan check, catalog statement and account check, and components.md says each adapter "picks its runtime's Engine adapter and Query check". ADR-001: "Every dependency must run on both Workers and Node", while ADR-008 says "Each runtime carries only its own Engine's driver", and `mssql` and `undici` are used only in the container.
Consequence: a reviewer or slice-spec could take evidence for R-004 on one cloud as covering the other. ADR-008's "tests for both" limits the harm.
For the fix: limit both sentences to the shared code: Sign-in, MCP handling, Boundary filtering and audit.

### nit — two component descriptions differ from what is built
Evidence: components.md, Visibility resolver: "Every list of names the Agent sees, including tool descriptions, comes from this resolver". Tool descriptions are static and name no Object (src/tools/list-tables.ts, src/tools/query.ts). Engine adapter: "a message from which Hidden object names have been removed (D-005)". D-080 fixes one sentence per class, held in src/tools/answer.ts, and rejects passing driver messages through.
Consequence: a reader could specify scrubbed driver text, which security.md rules out.
For the fix: say descriptions name no Object, and cite D-080's fixed sentences.

### nit — Key Vault does not give the secrets "only" to the managed identity
Evidence: overview.md: "give them only to the Container App's managed identity". deploy/azure/base.bicep also grants the Operator Key Vault Secrets Officer, and setup reads secrets back with it (`Vault.get`).
Consequence: Security material written from this row would understate who can read the secrets. docs/security-material/azure.md already names the role.
For the fix: add the Operator who deploys.

### nit — the container registry's failure answer has no source
Evidence: overview.md: "a new revision or replica cannot pull the image and does not start; replicas already running are unaffected". I found no decision, spec, guide or verification that states or tests this. The Key Vault answer is supported, for a missing secret, by deploy/azure/operating.md: "the deployment reports that it cannot read it from the vault. The running revision is untouched."
Consequence: an untested platform assumption reads as settled.
For the fix: mark it as taken on trust, here or under skeleton.md's "Still unproven".

### nit — "Still unproven" leaves out the load and latency targets
Evidence: skeleton.md's list names the outside trial, the outside review and the borrowed Supabase project. Q-053 says "Still open: which slice checks the load and latency targets", and bench/ has no such run.
Consequence: small, because Q-053 holds it, but a reader of this list alone would think performance was covered.
For the fix: add it, citing Q-053.

Checklist:
1. Choices inherited without a decision: none. The PRD's pairings, hosts and AI tools rest on D-063, D-120 and D-043, and the registry on D-115. D-120 and D-202 are not carried into this artifact; see the first two gaps.
2. Rejected alternatives: real candidates with product-specific reasons, including the two new ones (`node-sql-parser`, templates without a setup command). No finding.
3. Components nothing asked for: none. Every component serves a cited requirement, and the parts for R-016 and J-006 are marked deferred.
4. Size against the requirements: no queue, cache or service split without a need. No finding.
5. The skeleton's honesty: the original path is real and names its limits. "Proven since" overstates the account check; see the fifth gap.
6. What the skeleton did not prove: written, and brought up to date apart from the fifth gap and two nits.
7. Integrations without a failure answer: every row has one. The Client metadata URL and setup-time rows are wrong or incomplete; see the gaps.
8. Consequences that are all upside: none. Every ADR records a cost, though the Workers Paid cost is missing.
9. Naming drift: component names use the domain model's terms, and a search for a sample of its rejected aliases found none. No finding.

Verdict: hold (0 blockers, 5 gaps, 5 nits)

Revised 2026-12-31 on the product owner's go-ahead ("yes, fix them all and re-run the critique"). All ten findings are addressed:
- **Azure SQL Database only:** in ADR-002, ADR-008, the Stack and the Database row. ADR-006 gains the contained-user rule.
- **Workers Paid above `read-only`:** a consequence of ADR-002, pointed to from ADR-005 and the MCP endpoint.
- **Setup:** ADR-009 and the Integrations say how secrets travel, and that Azure setup reaches the Database and its firewall.
- **Client metadata document:** the row describes what the code does. Whether a renewal should survive an outage there is Q-062.
- **Skeleton:** the live refusal of an unsafe account, the load targets and the registry outage are listed as unproven.
- **Nits:** the shared-code claims, tool descriptions, Database error sentences, and who can read Key Vault.

## Critique findings — architecture, 2026-12-31, round 2

All ten findings of the earlier 2026-12-31 critique are resolved (five gaps, five nits). One new gap concerns the same setup and firewall text that the revision touched.

### gap — the lasting firewall opening every Azure Deployment needs is missing, and the text names only the temporary one (D-116, D-179)
Evidence:
- overview.md, "Database server, during Azure setup" row: setup may have the server "accept a temporary firewall rule for the Operator's computer". adr.md, ADR-009: setup "may open the Database server's firewall to the Operator's computer while it runs".
- No current text in the four files mentions "Allow Azure services", and none cites D-116.
- D-116: "The Database firewall allows Azure services … This lets any Azure-hosted client reach the server's login endpoint, though not past authentication." D-179: setup turns it on if it is off "and leaves it on, because the Deployment needs it".
- The code does this: `AllowAllWindowsAzureIps` in deploy/azure/lib/apply.ts, step 4. remove.ts leaves it on.
- ADR-002 gives the cause ("the consumption plan has no fixed outbound address") but draws only the conclusion that other SQL Server hosts wait. It does not say how Azure SQL Database is reached, or what that costs. The overview's Shape says only "a network path to the Database".

Consequence: this is the Azure pairing's main network exposure, and a reader here concludes that setup leaves the firewall as it found it. docs/system-spec/ does not mention the rule either, so a system-spec rerun has no source for it. It would leave out the requirement or invent another route. A slice-spec for setup or removal work could also treat the lasting rule as a leftover to clean up, which would cut off every running Deployment on that server. docs/security-material/azure.md does state the rule, so the architecture disagrees with the shipped material.

For the fix: in ADR-002's decision and consequence, say that the Container App reaches Azure SQL Database through the server's "Allow Azure services" rule, with the exposure D-116 states. In ADR-009 and the Database server row, say that setup turns it on if it is off and leaves it on, `remove` included, separately from the temporary rule. Cite D-116 and D-179.

### nit — "Setup sends secrets itself" is not true of the Worker's secrets
Evidence: overview.md, setup-time row: "Setup sends secrets itself, never on a command line". On Cloudflare, `SERVER_SECRET` and the Identity provider's client secret go through `wrangler secret put` on standard input (deploy/cloudflare/lib/setup.ts, line 372). Only the Database password goes through Cloudflare's API (D-103). ADR-009 has it right: setup sends the secret itself "where the tooling would" put it on a command line.
Consequence: small. A slice-spec for Q-040's `rotate` form could replace a safe Wrangler call with a direct API call.
For the fix: use ADR-009's condition in the row, or say "through standard input or a request body, never on a command line".

### nit — who makes the Database account is stated for one case only
Evidence: adr.md, ADR-009: "On Azure, setup also signs in to the Database as the Operator to read the table names and make the Database account". The overview's row says the same. D-180 limits this to an Operator who is a Microsoft Entra administrator of the server: "Otherwise the Database administrator runs the SQL" (deploy/azure/lib/plan.ts, `forTheAdministrator`). On Cloudflare, setup never connects to the Database. It prints SQL to run as `postgres` in Supabase's SQL editor (deploy/cloudflare/lib/setup.ts, `showAccountSql`). components.md says only that the kit holds "the Database account's SQL".
Consequence: a slice-spec for Q-058's grants could assume that setup can always change them, and miss the handover to the Database administrator.
For the fix: add the condition and the handover for Azure, and one clause for Cloudflare.

Checklist:
1. Choices inherited without a decision: none. The PRD's pairings, hosts, AI tools and paid-plan condition are carried by ADR-002, ADR-004, ADR-008 and the Integrations. Design is skipped (D-046).
2. Rejected alternatives: real candidates with product-specific reasons. No finding.
3. Components nothing asked for: none. The parts for R-016 and J-006 are marked deferred (D-169).
4. Size against the requirements: no queue, cache, store or service split without a need. No finding.
5. The skeleton's honesty: the deployed path crosses a real deploy, Hyperdrive and Supabase, and it states its limits. "Proven since" now claims only the passing account check live, which S-002 and S-013 support.
6. What the skeleton did not prove: written. It includes the live refusal, load and latency, a registry outage, the outside runs and the borrowed Database. No finding.
7. Integrations without a failure answer: every row has one. The Client metadata URL row matches src/signin/clients.ts and broker.ts, and Q-062 holds the open choice. The Database server row omits the lasting firewall rule; see the gap.
8. Consequences that are all upside: every ADR records a cost. ADR-002 lacks the firewall exposure; see the gap.
9. Naming drift: component names use the domain model's terms, and a search of the current text for the model's rejected aliases found none. No finding.

Verdict: hold (0 blockers, 1 gap, 2 nits)

Revised 2027-01-01 on the product owner's go-ahead ("yes, approve the architecture with the three fixes"). Round 2's three findings are addressed:
- **Firewall gap:** ADR-002 states the lasting rule and its exposure. ADR-009 and the Database server row name it apart from the temporary one.
- **Secrets nit:** the setup-time row now gives both safe routes.
- **Database account nit:** ADR-009 and the Database server row give the condition for Azure; ADR-009 covers Cloudflare.

No third critique was run (D-214).
