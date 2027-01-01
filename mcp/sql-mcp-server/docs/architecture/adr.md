# Architecture decisions — sql-mcp-server

## ADR-001 — One TypeScript codebase on web-standard APIs, routed with Hono
Traces: R-001, R-002, R-013
Decision: The Server is written in TypeScript against web-standard Request, Response, fetch and Web Crypto. Hono does the routing. A thin adapter per runtime supplies the entry point and the settings.
Alternatives rejected:
- A separate codebase per cloud. The enforcement code (R-003, R-004) would exist two or three times and drift.
- Python or Go. Neither runs natively on Cloudflare Workers, which would force Cloudflare onto containers and remove the zero-infrastructure path for R-013.
- Express. It is tied to Node's HTTP server, so it would not run on Workers.
Consequence: Every dependency of the shared code must run on both Workers and Node. Code that serves one Engine only has to run on that Engine's runtime (ADR-008), so the Query check's parsers and plan checks, the catalog statements and the account checks are written once per Engine, and evidence for one Engine does not cover the other.

## ADR-002 — Cloudflare runs a Worker for PostgreSQL; Azure runs the same code as a container image for MS SQL Server
Traces: R-001, R-013, J-001
This builds on D-018, D-041, D-063, D-101, D-116, D-120, D-179, D-202 in the decisions register.
Decision: PostgreSQL Deployments are Cloudflare Workers. MS SQL Server Deployments run the container image on Azure Container Apps, a managed container service with no cluster to operate (D-063). They reach Azure SQL Database only: the consumption plan has no fixed outbound address, so SQL Server on a virtual machine or on-premises waits for private networking (D-064, D-120). The Container App reaches Azure SQL Database through the server's "Allow Azure services" firewall rule, because it has no fixed outbound address (D-116). A Deployment sits behind each platform's public HTTPS endpoint. Private Deployments are deferred (D-064). When they return, they would be a Worker behind Cloudflare Access, or a Container App with internal ingress. AWS is deferred, and the image is built so that ECS Fargate can run it later without changes.
Alternatives rejected:
- Azure Functions. Its invocation model and connection handling need a database proxy to avoid connection exhaustion, which is one more setup to fit into an hour.
- Kubernetes. It needs a cluster the Operator may not have, and it does not fit inside the one hour.
- Containers on Cloudflare as well. That would give up Workers' free HTTPS endpoint and Hyperdrive pooling, for uniformity nobody needs.
- AWS ECS Fargate this iteration. Deferred by the product owner (D-063).
Consequence: There are two build artifacts to test and release, a Worker bundle and an image, and each serves one Engine. On Cloudflare, a Permission tier above `read-only` needs Workers Paid. On Workers Free, the CPU limit can stop the Worker after a change commits and before its Audit record is written, which breaks R-010 (D-202). The Server cannot see which plan it runs on, so only the Deployment kit's guide enforces this. Free is enough at `read-only`, and Paid is recommended for real use (D-101). On Azure, the "Allow Azure services" rule lets any client hosted in Azure reach the server's login endpoint, though not past authentication (D-116). Setup turns the rule on if it is off and leaves it on, even when a Deployment is removed (D-179).
Amended 2026-10-18 by D-063 and D-064: AWS removed, each runtime tied to one Engine, and private Deployments deferred.

## ADR-003 — MCP over Streamable HTTP, stateless, using the official SDK's web-standard transport
Traces: R-004, R-009, J-004
Decision: The Server uses `@modelcontextprotocol/sdk` with `WebStandardStreamableHTTPServerTransport`, with no session ID. Every request stands alone and carries its Sign-in and, once creating a table ships (D-169), its Conversation token.
Alternatives rejected:
- Stateful MCP sessions, which are Durable Objects on Cloudflare and sticky sessions on containers. They need per-cloud state, and a session is not a Conversation anyway (Q-014). See ADR-007.
- The legacy SSE transport, which is deprecated in the MCP specification.
Consequence: There are no server-initiated messages or resumable streams. That is acceptable, because every tool answers within its own request. Responses are plain JSON rather than SSE (`enableJsonResponse`), for the same reason. The SDK and its schema validators made up most of the skeleton's Worker bundle: 1,116 KiB raw and 218 KiB gzipped, against 255 KiB without them (skeleton.md).

## ADR-004 — The Server is its own OAuth 2.1 authorization server, delegating sign-in to the organisation's OpenID Connect provider; it keeps no store
Traces: R-009, R-017, J-002
This builds on D-002, D-015, D-017, D-024, D-044 in the decisions register.
Decision: This adopts D-002's OAuth. The Server publishes protected-resource metadata (RFC 9728) and authorization-server metadata, and it accepts Client ID Metadata Documents, which Claude and ChatGPT both prefer under the 2026-07-28 MCP specification. It also offers dynamic client registration in which the issued `client_id` is a signed blob, so nothing is stored. It runs PKCE (S256) only.

At `/authorize` it sends the Staff member to the Identity provider as a confidential OpenID Connect client. On callback it verifies the ID token and issues its own access token: encrypted, bound to the resource, carrying the Staff member's subject and name, and expiring at the ID token's expiry (D-024) or after 24 hours, whichever comes first. Refresh tokens carry the provider's refresh token, encrypted, and last at most 30 days (D-051). Any OpenID Connect provider that publishes discovery metadata is supported. Release testing covers Microsoft Entra ID (D-073). This answers Q-006 and is the Server's answer to Q-019.

Alternatives rejected:
- Acting only as a resource server that validates the provider's tokens directly. Entra ID and most enterprise providers offer neither dynamic registration nor Client ID Metadata Documents, so Claude and ChatGPT could not complete sign-in against them (Q-019).
- Cloudflare's `workers-oauth-provider`. It needs Workers KV, so Azure would need a second implementation.
- Storing grants in the Database. That writes into the customer's Database, which the Database account may not be allowed to do, and which a Security reviewer would question.

Consequence: The Server carries hand-written OAuth endpoints, the most security-sensitive code in the product. It needs its own test suite and its own section of the Security material. A Sign-in cannot be revoked before it expires (D-024); a Refresh token stops working sooner only as D-051 describes. A planned rotation of the deployment secret keeps Sign-ins valid only if the Operator still holds the old value to set as `SERVER_SECRET_PREVIOUS`. Without it, as after a leak or on a Deployment made by the Cloudflare setup command (Q-040), every Staff member has to sign in again.

## ADR-005 — The Query check trusts the engine: the engine's own plan has the last word on what an Agent-written query reads
Traces: R-003, R-004, R-006
This builds on D-013, D-035, D-038, D-082, D-151, D-153, D-154 in the decisions register.
Decision: The check has three layers.
1. **Structure.**
   - On PostgreSQL, the query is parsed with `@libpg-query/parser` 17.x, which is PostgreSQL's own parser compiled to WebAssembly. The query must be exactly one SELECT, with no data-modifying CTE, no locking clause, no `INTO`, only allow-listed built-in functions (D-038) and no system-catalog schemas.
   - On MS SQL Server, the Server's own T-SQL lexer and parser cover exactly the constructs the system spec lists, and anything outside them is refused (D-013, D-151).
   - On both, every column the query names is checked against the Visible columns here, before anything is sent.
2. **Plan.** The engine plans the query without running it: `EXPLAIN (VERBOSE, FORMAT JSON)` on PostgreSQL, and `SET SHOWPLAN_XML ON` on MS SQL Server. Every relation the plan reads must be accounted for. On PostgreSQL that is a table the query names, a partition or inheritance child of one, or a table that a row-level security policy on one of them reads (D-082). On MS SQL Server it is a table the query names and nothing else, and the plan must hold exactly one SELECT statement and no user-defined function call (D-153). The plan is not used to check columns, because its column list can be incomplete (D-154). Each Engine checks column grants itself as well.
3. **Execution.** The query runs inside a read-only transaction on PostgreSQL. On MS SQL Server, where no such mode exists, it runs inside a transaction that is always rolled back.

Alternatives rejected:
- `node-sql-parser` for T-SQL, this ADR's first choice. It fails to parse five constructs the system spec supports, and it reads a date part as a column (D-151).
- A single JavaScript parser for both engines, with no plan check. Wherever the parser and the engine disagree, a hidden read gets through, and attackers look for exactly those disagreements.
- Rewriting the query into a sandboxed form, such as wrapping it in a subquery with LIMIT. That changes semantics such as ORDER BY, and it is still parser-dependent.
- Relying on the Database account's grants alone, although they are the Allow-list (ADR-006). They cannot express the Boundary or keep a Created object to its Conversation, and a query refused by the Database would still have been sent, with its error to clean (D-005).

Consequence: Every Agent-written query costs one extra round trip for the plan. The PostgreSQL parser adds about 2 MB of WebAssembly to the Worker bundle. The bundle's size still fits Workers Free: it was 595.70 KiB gzipped at S-004 (D-101). Free's CPU limit is a separate matter (ADR-002). On MS SQL Server the parser is the project's own code, not the Engine's, so the project has to keep it from ever disagreeing with SQL Server. It is therefore narrower than T-SQL and refuses some valid queries (D-154), and the plan check is its backstop. The list of supported constructs per Engine is written down in the system spec.

## ADR-006 — The Allow-list is read from the Database account's grants
Traces: R-003, R-017, J-003
This builds on D-004, D-012, D-074, D-077, D-081, D-117, D-123, D-171 in the decisions register.
Decision: On each Tool call, the Visibility resolver reads the Allow-list from the Database in one catalog Server statement. The Allow-list is the tables and columns the Database account may SELECT: `has_table_privilege` and `has_column_privilege` on PostgreSQL, and `HAS_PERMS_BY_NAME` for each column on MS SQL Server (D-117). The resolver intersects it with the Boundary (none when unset, D-075), whose exclusions ignore letter case (D-081). It leaves out system schemas and tables the Database account owns, on PostgreSQL including those owned by any role it is a member of (D-081). It shows a column's type by name only when the type is built in, and as `user-defined` otherwise (D-081). It adds the Created objects named by the Conversation token (D-076; deferred, D-169). The same statement checks the Database account, in a different way on each Engine:
- **PostgreSQL** refuses an account that has a route to every table at once: being, or being a member of, a role that bypasses grants, holding `CREATEROLE`, or having connected as a superuser. Each is judged for the login role, `session_user` (D-077, D-081).
- **MS SQL Server** refuses an account that holds anything outside a closed list, and each Permission tier has its own list (D-123, D-171). On Azure SQL Database the account must also be a contained SQL-authenticated user (D-123).

security.md holds both rules in full. If the account is refused, the Tool call answers 503, is recorded, and writes `config_invalid`, while Sign-in, `/healthz` and the metadata endpoints keep answering (D-077). The connector URL is plain `/mcp`.
Alternatives rejected:
- The Allow-list in the connector URL path, the earlier form of this ADR. It leaks into URLs and request logs, forces a reconnect on each change, Staff members can alter it, and it depends on each AI tool's admin settings (Q-015).
- A request header (Q-027). Claude stores headers write-only, ChatGPT's support is unknown, and Staff members can still alter it.
- A list held as a Server setting. It works, but it splits ownership between the Server's settings and the Database's own grants, and the Database would still allow reads the list forbids.
Consequence: The Database enforces the Allow-list itself, so a defect in the Visibility resolver cannot read what was not granted. Each Tool call costs one catalog Server statement. On MS SQL Server, the closed list means that raising a tier takes a redeploy and then the grants, in that order, and lowering one takes the reverse (D-171). Every Staff member on a Deployment sees the same Allow-list. Different lists per group need Identity provider groups mapped to database roles (`SET ROLE` / `EXECUTE AS USER`), which is a later slice. `SELECT *` on a partly granted table fails in the Database, so the Agent names columns. Supersedes the URL-path design of 2026-10-11 (D-074).

## ADR-007 — A Conversation is identified by a signed Conversation token the Agent carries
Traces: R-016, J-006
This builds on D-025, D-031, D-169 in the decisions register.
Deferred: this design waits for the later iteration that ships creating a table (D-169). Until then no tool issues a Conversation token or takes one as an input.
Decision: Create table returns a Conversation token: an HMAC-signed value naming the Staff member and the Created objects so far. The tools that read or act on Created objects take it as an optional input, and each further create returns an extended token. A token is honoured only for the Staff member it names. A reopened Conversation still has the token in its history, so the Created objects stay visible there (D-025). A new Conversation starts without a token, so they are not visible there. This is the Server's answer to Q-014.
Alternatives rejected:
- The MCP session or connection as the Conversation. One connection can span several Conversations and drop in the middle of one (Q-014), and stateless MCP (ADR-003) has no session anyway.
- A conversation ID from the AI tool. Neither Claude nor ChatGPT sends one to remote servers.
- A server-side registry of Created objects. It needs a store (ADR-004), and it still could not tell Conversations apart.
Consequence: Visibility now depends on the Agent passing the token back. An Agent that drops it loses its Created objects in the middle of a Conversation, which is J-006's recreate exit. A Staff member who pastes a token into another Conversation makes those Created objects visible there. That is their own choice, and colleagues cannot use it. The Security material says both.

## ADR-008 — PostgreSQL on Supabase through `pg` and Hyperdrive; Azure SQL Database through `mssql` from the Azure container
Traces: R-001, R-002
This builds on D-020, D-063, D-120 in the decisions register.
Decision: PostgreSQL is reached with `pg` from the Worker, through a Hyperdrive binding that points at the Supabase session pooler (port 5432). Hyperdrive pools connections and keeps them warm across invocations. Its query caching is off, so a revoked grant takes effect on the next Tool call (D-079). MS SQL Server, which this release means Azure SQL Database (D-120), is reached with `mssql` (`tedious`) from the container image on Azure. SQL Server 2022 is used only in Docker, for the integration tests (ADR-010). Each runtime carries only its own Engine's driver (D-063).

Whether `tedious` runs on Workers no longer matters, because MS SQL Server is not served from Cloudflare (D-063 answers Q-001).
Alternatives rejected:
- `postgres` (postgres.js). It is equally capable, but `pg` is the driver Hyperdrive documents first and the one most Operators already know.
- Connecting to PostgreSQL directly from Workers without Hyperdrive. Every invocation would open a new TLS connection, which costs latency and exhausts connections on small databases.
- MS SQL Server on Workers through `tedious`. It is unproven, Hyperdrive does not support it, and D-063 takes it out of scope.

Consequence: The two engines behave differently enough that every Typed tool and the Query check carry tests for both. Supabase's pooler and its default roles bound what the Deployment kit can say about Database accounts for PostgreSQL.
Amended 2026-10-18 by D-063: PostgreSQL is Supabase-only, and MS SQL Server runs from Azure only.

## ADR-009 — Each cloud deploys with its own native tooling
Traces: R-001, R-013, J-001
This builds on D-102, D-103, D-116, D-117, D-177, D-179, D-180, D-181 in the decisions register.
Decision: Cloudflare uses Wrangler. Azure uses two Bicep templates, deployed in two stages, because the secrets must be in Key Vault before the Container App can read them (D-117). Each cloud deploys a public Deployment (D-064) and takes the Server settings as parameters. A setup command on each cloud asks for the values and runs that cloud's own tooling for sign-in and deploys (D-102, D-177). It never puts a secret on a command line: where the tooling would, setup sends the secret itself, in the body of an HTTPS request to the cloud (D-103). On Azure, setup also signs in to the Database as the Operator to read the table names, and may open the Database server's firewall to the Operator's computer while it runs (D-179, D-181). It makes the Database account itself only when the Operator is a Microsoft Entra administrator of the server; otherwise the Database administrator runs the SQL (D-180). Separately from that temporary rule, it turns on the lasting "Allow Azure services" rule of ADR-002. On Cloudflare, setup never connects to the Database: it prints the SQL for the Database account, to be run in Supabase. On Azure, a Claude skill can run the command for the Operator. A CloudFormation template waits for AWS (D-063).
Alternatives rejected:
- Terraform across both clouds. It is one more tool to install and learn inside the hour, and Cloudflare Workers deploy more simply with Wrangler.
- Click-through console instructions. They cannot be tested, and they drift with every console redesign.
- Templates and a guide with no setup command, which is how both clouds began. The timed Azure trial failed on the number of manual steps (D-177).
Consequence: There are two deployment definitions to keep in step, and two setup commands. The commands are code of their own to test, and they run with the Operator's own cloud sign-in, so a fault in one can change that Operator's account. The deployment trial (PRD metric) is what catches drift.
Amended 2026-10-18 by D-063: CloudFormation deferred with AWS.

## ADR-010 — Vitest, with real engines in Docker for integration tests
Traces: R-002, R-003, R-004
Decision: Unit tests run under Vitest in Node. Integration tests run against PostgreSQL 17 and MS SQL Server 2022 containers, started with Docker Compose. The release test harness runs against a deployed Deployment.
Alternatives rejected:
- Mocking the drivers. The Query check's plan layer is only meaningful against a real engine.
- `@cloudflare/vitest-pool-workers` for everything. It cannot run the MS SQL Server path, and the Worker-specific code is a thin adapter.
Consequence: Developers need Docker to run the integration suite. The Worker's entry point is covered by probe Workers, the skeleton's smoke test and the deployed harness, not by unit tests.

## ADR-011 — Every tool takes a required `request_text` input, logged as the Request text
Traces: R-010, R-011, J-008
This builds on D-021 in the decisions register.
Decision: Every tool's schema includes `request_text`, described to the Agent as the Staff member's question in its own words. The Server logs it as received and never redacts it. This is the Server's answer to Q-002: the Agent's account is accepted, and the Security material says it cannot be verified.
Alternatives rejected:
- No Request text at all. That fails R-010.
- Asking the AI tool for the Staff member's original message. No MCP mechanism exists to do that.
Consequence: An Agent can write anything in `request_text`, or leave it vague. J-008's inconclusive-trail exit stays real.

## ADR-012 — One Deployment serves exactly one Database
Traces: R-002, R-007, J-001
Decision: Each Deployment has one connection, one Database account, one Boundary and one Permission tier. An organisation with several Databases runs several Deployments, each its own connector. This answers Q-009.
Alternatives rejected:
- One Deployment with many Databases. That needs a per-Database Boundary, tier and Database account inside one set of Server settings, which is more surface for a reviewer to check.
Consequence: More Deployments to run, and one more connector for each Staff member to add for every further Database they use (D-210).

## ADR-013 — Audit records are JSON lines on standard output, kept by the Host log facility's own retention
Traces: R-010, R-011, J-008
This builds on D-006, D-008, D-052 in the decisions register.
Decision: The Audit logger writes one JSON object per Tool call to standard output, and on Workers through `console.log`. Workers Logs or Azure Monitor keeps it, depending on the runtime. The Wrangler config enables Workers Logs with full sampling.
Alternatives rejected:
- Writing Audit records to the Database. That writes into the customer's Database and can fail with the very grant problems it is meant to record.
- Logpush or other export. That moves records off the Host (D-006).
Consequence: Retention is whatever the Host log facility offers. On Cloudflare that is 7 days on every plan, with no option to keep records longer on the Host. How long to keep records is the Operator's own policy (D-052), so one that needs longer cannot be met on Cloudflare, and the Security material says so. On Azure the Operator sets the retention. Azure also splits a line over about 16 KB, so a long Audit record can arrive there in pieces until D-167's cap is built.
