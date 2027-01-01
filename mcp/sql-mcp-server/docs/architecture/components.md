# Components — sql-mcp-server

## Runtime adapter
Traces: R-001, R-013, J-001
Turns the platform's entry point into a web-standard Request and reads Server settings from the platform's environment. There are two of them: a Worker `fetch` handler, and a Node HTTP server for the container image (ADR-001). Each one also picks its runtime's Engine adapter and Query check. In the container, it guards the Server's own outbound fetches, so that none reaches a private address (D-131). On Workers the platform does that. Nothing else in the Server differs by cloud.
Talks to: the Sign-in broker and the MCP endpoint; `/healthz` goes straight to the Engine adapter.

## Sign-in broker
Traces: R-009, R-017, J-002
This builds on D-017, D-024, D-044 in the decisions register.
Acts as the OAuth 2.1 authorization server that Claude and ChatGPT discover. It publishes protected-resource and authorization-server metadata, accepts Client ID Metadata Documents and stateless dynamic registration, and runs PKCE. For the sign-in itself it sends the Staff member to the organisation's Identity provider (ADR-004).

The access tokens it issues are self-contained and encrypted, and they expire no later than the Identity provider's ID token or 24 hours after issue. Until the Identity provider settings exist, it answers every call with 401 and the not-authenticated message (D-017). It also blocks every call that has no valid token, and writes no Audit record for it (D-044).
Talks to: the Identity provider, and the MCP endpoint, to which it passes the verified Staff member.

## MCP endpoint
Traces: R-004, R-006, R-007, R-011, R-015, J-004, J-005
This builds on D-088, D-196 in the decisions register.
Runs the MCP protocol in stateless mode (ADR-003). It registers only the Typed tools the Permission tier allows, so a lower tier has no higher-tier tool at all (R-007). A call that names one anyway is a Refusal with an Audit record, made before the Database is read (D-196). It also registers the Agent-written query tool. It requires a Request text input on every tool (ADR-011), and it gives each Tool call exactly one Audit record, which on Cloudflare holds above `read-only` only on Workers Paid (D-202, ADR-002). It applies Redaction before a record reaches the Audit logger, because redacting SQL needs the Engine's parser (D-088).
Talks to: the Visibility resolver, the Query check, the Typed tools and the Audit logger.

## Visibility resolver
Traces: R-003, R-016, R-017, J-003, J-006
This builds on D-074, D-075, D-076, D-077 in the decisions register.
For each Tool call, it computes the Visible objects. That is the Allow-list read from the Database account's grants (ADR-006), intersected with the Boundary, less tables the account owns, plus the Created objects in the verified Conversation token (ADR-007). The Conversation token part is deferred (D-169): this iteration the resolver takes no token and adds no Created objects. It reads the Database catalog through Server statements, and the catalog view lasts for one Tool call only. Every list of names the Agent sees comes from this resolver, and from nowhere else. Tool descriptions name no Object. On every Tool call it also checks the Database account, and answers 503 if the account fails (ADR-006).
Talks to: the Engine adapter, for catalog Server statements.

## Query check
Traces: R-004, R-006
This builds on D-013, D-035, D-038 in the decisions register.
Accepts an Agent-written query only if it passes all three of these layers in turn (ADR-005):
1. A structural pass over the parsed query: PostgreSQL's own parser on that Engine, the Server's own T-SQL parser on MS SQL Server. The query must be one SELECT, built only from supported constructs, naming only Visible objects and calling only allow-listed built-in functions.
2. The engine's plan check. The plan is produced without execution, and every relation it reads must be accounted for, as ADR-005 sets out for each Engine.
3. Execution inside a transaction that is always rolled back, and that on PostgreSQL is read-only.

Anything it cannot analyse ends in a Refusal that tells the Agent the query was not accepted (D-013).
Talks to: the Engine adapter.

## Typed tools
Traces: R-003, R-005, R-007, R-008, R-016, J-004, J-005, J-006, J-009
This builds on D-030, D-031, D-078, D-169, D-170, D-196 in the decisions register.
There are two kinds. `list_tables` tells the Agent what is Visible. It is offered at every Permission tier and sends no Statement, only the catalog's Server statements (D-078). The Change tools `insert_rows`, `update_rows` and `delete_rows` build parameterised Statements from typed inputs that name only Visible objects, and find rows by primary key (D-196). This iteration the full tier registers exactly the read-write-and-delete tools (D-170), and no tool takes a Conversation token.
Deferred to a later iteration (D-169): create table at the full tier. It refuses a target outside the Boundary (D-031), and its response returns an updated Conversation token and the Allow-list notice.
Talks to: the Visibility resolver and the Engine adapter.

## Engine adapter
Traces: R-002, R-003, R-008, R-015
This builds on D-004, D-005 in the decisions register.
Runs one interface over two drivers, one for PostgreSQL and one for MS SQL Server. It executes Statements and fetches at most Row limit + 1 rows, so it can mark a result as a Cut-short result without rewriting the SQL. It runs plan and catalog Server statements. It also gives every Database error a reason class. The Agent gets that class's fixed sentence, never the driver's text (D-005, D-080).
Talks to: the Database.

## Audit logger
Traces: R-010, R-011, J-008
This builds on D-007, D-026, D-028 in the decisions register.
Writes one structured JSON line per Tool call to the runtime's standard output, which the Host log facility collects (D-006, D-008). It receives SQL and Typed tool inputs already redacted by the MCP endpoint (D-088), and shortens a record that is too long for one line. Request text is never redacted (R-011), and no result row is ever written.
Talks to: the Host log facility only.

## Deployment kit
Traces: R-001, R-013, J-001
This builds on D-018, D-041, D-102, D-177 in the decisions register.
For Cloudflare, it contains a Wrangler config template. For Azure, it contains two Bicep templates. Both make a public Deployment (D-063, D-064). Each cloud also has a setup command that runs the cloud's own tooling (ADR-009), the Database account's SQL, and the docs that the one-hour deployment trial follows. The Azure kit adds a Claude skill that runs its setup command, and permission rules for it (D-177, D-181). A setting that is not set falls back to the defaults in D-007, D-019 and D-075.
Talks to: nothing at run time. While it runs, setup talks to the services in the overview's setup rows, and on Azure to the Database (ADR-009).

## Security material
Traces: R-014, R-017, J-007
This builds on D-014, D-036, D-043, D-074 in the decisions register.
The reviewer-facing documents in the repository. Each slice adds the section for what it delivers. The material states plainly what the Server does not enforce: that the Allow-list is only as narrow as the Database administrator's grants (D-074), Request text being logged as received, results reaching the AI provider, and the Host log facility's own retention.
Talks to: nothing at run time.

## Release test harness
Traces: R-012, J-004, J-007
This builds on D-037, D-042, D-045 in the decisions register.
Contains the benchmark question set with expected answers over a sample Database for each Engine, plus the visibility, tier-matrix, sign-in and audit test runs that the PRD's metrics read from. It runs against a deployed Deployment, not against the source tree.
Talks to: a Deployment, as an MCP client.
