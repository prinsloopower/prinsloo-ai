# Architecture overview — sql-mcp-server

## Shape
One TypeScript codebase built twice. Cloudflare runs it as a Worker for PostgreSQL on Supabase. Azure runs the same code as a container image for MS SQL Server (ADR-001, ADR-002, D-063). Behind a thin runtime adapter, everything is written against web-standard Request, Response and crypto APIs, so the parts that enforce R-003, R-004, R-009 and R-010 are identical on every cloud.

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
- Sign-in: the Server is its own OAuth 2.1 authorization server, and it delegates the actual sign-in to the organisation's OpenID Connect provider (ADR-004). Built on `jose` and `oauth4webapi`.
- PostgreSQL access: `pg` from the Worker, through Hyperdrive to Supabase (ADR-008, D-063).
- MS SQL Server access: `mssql`/`tedious` from the container on Azure (ADR-008, D-063).
- Query check: the engine's own parser and planner, behind a conservative structural check (ADR-005).
- Tests: Vitest, with integration tests against PostgreSQL and MS SQL Server running in Docker (ADR-010).
- Deployment tooling: each cloud's own tooling. That is Wrangler on Cloudflare and Bicep on Azure (ADR-009).

## Boundaries
- **Trusted:** Server settings and the deployment secret, which are set by the Operator; the Identity provider's ID tokens, once verified against its published keys; the Database's catalog.
- **Untrusted:** everything the AI tool sends, including the Conversation token (ADR-007), the Request text and every tool input. The Allow-list comes from the Database's grants, never from the AI tool (ADR-006).
- **Off the Host:** nothing. Audit records go only to the runtime's attached log facility (D-006, D-008).

## Integrations

| System | Trusted to | When unavailable | Configured per environment by |
|---|---|---|---|
| Identity provider (any OpenID Connect provider with discovery) | authenticate Staff members; issue the ID token whose expiry bounds Sign-in (D-024) | Sign-in fails with a message naming the provider; calls already signed in keep working until their token expires. Slow is treated as unavailable: every call to its discovery, keys and token endpoints has a time limit, set in the system spec | the Operator: issuer URL, client ID, client secret (a secret) |
| Client metadata URL (a Client ID Metadata Document, ADR-004) | nothing; the URL and the document are chosen by the client, so they are untrusted input | Registration fails and the AI tool is told why; nothing is cached. The fetch is HTTPS only, to public addresses only, with no redirects, a size cap and a time limit, so a hostile URL cannot reach the Host's network or hold a sign-in open. The limits are set in the system spec | nothing per environment; the rules are the same everywhere |
| Database (PostgreSQL / MS SQL Server) | enforce its own grants (D-004); report the objects a plan reads (ADR-005) | Tool calls end in a Database error; `/healthz` reports the Database down; nothing is retried automatically. Connecting has a time limit, set in the system spec; slow queries are D-003's concern | the Operator: connection string (a secret), or the Hyperdrive binding on Cloudflare |
| Hyperdrive (Cloudflare only) | pool and route connections to PostgreSQL | same as Database unavailable | Wrangler config: binding name and Hyperdrive ID |
| Host log facility (Workers Logs, Azure Monitor) | keep Audit records on the Host | the runtime's own buffering; if the facility drops a line, nothing in the Server can tell, and the Security material says so | runtime defaults; on Cloudflare, `observability.enabled` in the Wrangler config |
| AI tool (Claude, ChatGPT, D-043) | nothing; every input is untrusted | not the Server's concern | each AI tool's workspace admin: the connector URL, plain `/mcp` |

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
