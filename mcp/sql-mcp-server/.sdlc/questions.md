## Q-001 — Must both engines work on all three clouds?
Raised by: discovery | Blocks: architecture
Running on Cloudflare may limit which databases the server can reach directly, especially MS SQL Server. Concerns R-001 and R-002.
Answered (conditionally) by the product owner, interview answer 29: see D-020. Architecture still establishes feasibility.
Answered by the product owner at the slices gate: see D-063. No; PostgreSQL is served from Cloudflare and MS SQL Server from Azure.

## Q-002 — Is the agent's own account of the question acceptable as the logged natural-language request?
Raised by: discovery | Blocks: architecture
The server sees tool calls, not what the person typed. Concerns R-010.
Answered at architecture: see D-048 (ADR-011).

## Q-003 — What counts as a typical question and a correct answer, and who supplies the representative set?
Raised by: discovery | Blocks: prd
Concerns R-012.
Answered at prd: see D-037.

## Q-004 — Who writes the semantic model, and does the project help keep it in step with the allow-list?
Raised by: discovery | Blocks: prd (re-routed from domain by the router, 2026-10-10: no domain term depends on the answer; it is a scope question alongside Q-005)
Concerns R-003 and R-006.
Answered at prd: see D-034.

## Q-005 — Do semantic models ship with the project, or does each operator write their own?
Raised by: discovery | Blocks: prd
Concerns R-006 and R-013.
Answered at prd: see D-034.

## Q-006 — Which identity providers must sign-in support at first release?
Raised by: discovery | Blocks: architecture
Concerns R-009.
Answered at architecture: see D-048 (ADR-004).

## Q-007 — Is there any figure for the cost of the analyst queue?
Raised by: discovery | Blocks: prd
Concerns R-012.

## Q-008 — Which schema changes are in scope for the DDL tools?
Raised by: discovery | Blocks: prd
Concerns R-005 and R-007.
Answered at prd: see D-030.

## Q-009 — Is one deployment connected to one database, or several?
Raised by: discovery | Blocks: architecture
Concerns R-002 and R-007.
Answered at architecture: see D-048 (ADR-012).

## Q-010 — Must audit records be retained on the host for a set period?
Raised by: discovery | Blocks: system-spec
Shipping is answered: records stay on the host (answer 13). Retention is not. Concerns R-010.
Answered by the product owner at system-spec: see D-052.

## Q-011 — Is there a framework security reviewers will check against?
Raised by: discovery | Blocks: system-spec
Concerns R-014.
Answered by the product owner at system-spec: see D-055.

## Q-012 — Which AI client and model is answer correctness measured with?
Raised by: discovery | Blocks: prd
Answer quality depends on the client's model and the semantic model, not only the server. Concerns R-012.
Answered at prd: see D-037.

## Q-013 — May the agent create an object outside the server's visibility boundary?
Raised by: discovery | Blocks: prd
If so, it is visible for the conversation (R-016) but no allow-list could ever make it visible later. Concerns R-003 and R-016.
Answered at prd: see D-031.

## Q-014 — How does the server tell one conversation from the next?
Raised by: discovery | Blocks: architecture
A connection may span many chats or drop mid-chat. Concerns R-016.
Answered at architecture: see D-048 (ADR-007).

## Q-015 — Do the target AI tools have admin-managed configuration that can carry an allow-list to a remote server?
Raised by: journeys | Blocks: architecture
D-011 places the allow-list in admin-managed client configuration. If Claude, ChatGPT or Copilot (interview answer 2) offer no channel for an admin to pass it to a remote MCP server, J-003 cannot complete for that tool. Concerns R-003, R-017, J-003.
Lapsed under D-074 (2026-10-20): the Allow-list no longer travels with the AI tool, so no managed configuration needs to carry it.

## Q-016 — Does the person asking approve a write, delete or schema change before it runs?
Raised by: journeys | Blocks: prd
Nothing in the discovery document says. Without it, a misunderstood instruction changes data with no chance to stop it (J-005 exits). Concerns R-005, J-005, J-006.
Answered at prd: see D-032.

## Q-017 — Does the project give the organisation admin a way to see the names inside the boundary?
Raised by: journeys | Blocks: prd
The agent cannot show hidden objects, so to write an allow-list (J-003) the admin needs another view of the schema — their own database tools, or something the project provides. Concerns R-003, R-017, J-003.
Answered at prd: see D-033.

## Q-018 — Is query data passing to the AI tool's provider in scope for this product to address?
Raised by: journeys | Blocks: prd
Results the server returns go to whichever AI provider the client uses, outside the organisation. A reviewer may reject on that alone (J-007). Is it a stated non-goal, a disclosure in the reviewer material, or something the product mitigates? Concerns R-014, J-007.
Answered at prd: see D-036.

## Q-019 — Can the target AI tools complete sign-in against the organisation's identity provider?
Raised by: journeys | Blocks: architecture
MCP clients (Claude, ChatGPT, Copilot) commonly expect what some enterprise identity providers do not offer, such as dynamic client registration. If a client cannot complete sign-in, J-002 and J-004 stop for that tool. Concerns R-009, J-002, J-004.
Answered for Entra ID by S-001's live verification (.sdlc/verification/S-001.md): yes. Claude and ChatGPT both complete Sign-in through the Server's broker by Client ID Metadata Document, and renewal works. Google is untested until Q-023.
## Q-020 — Do views (and other schema items such as functions) count as Objects?
Raised by: domain | Blocks: prd
Upstream speaks only of tables and columns. Reporting databases often expose data through views; whether the Boundary and Allow-list can name them, and whether the Query check treats them as Objects, changes what Staff members can ask. Concerns R-003, R-004.
Answered at prd: see D-035.

## Q-021 — Which Database does the project test Deployment use once Tool calls run?
Raised by: system-spec | Blocks: slice (PRD sequencing step 2)
The skeleton borrows another product's Supabase project (D-049). The Sign-in slice is the first to send a Tool call's Statement, and the benchmark needs a sample Database per Engine (D-037). Before then, the project needs a PostgreSQL of its own: a new Supabase project, another host, or Docker on a reachable machine.
Answered by the product owner after the system-spec gate: see D-060.

## Q-022 — Which Azure subscription and Azure SQL Database do the MS SQL Server slices test against?
Raised by: slices | Blocks: slice-spec for S-006
D-065 says the product owner provides them. Until they exist, nothing can deploy to Azure or measure MS SQL Server. The answer is the subscription, the resource group, the Azure SQL Database (server, database and tier), and confirmation that a `sqlmcp_test` schema can be created there.
Answered by the product owner at S-006's slice-spec: see D-113.

## Q-023 — Who creates the Google OAuth client for the Sign-in test run, and when?
Raised by: slice-spec (S-001) | Blocks: S-001 verification (T-011)
ADR-004 tests Entra ID and Google at release. The product owner has an Entra account. No Google OAuth client exists yet. It needs to be a web application client with redirect URI `https://sql-mcp-server.prinsloopower.workers.dev/oauth/callback`.
Answered by the product owner at S-001's verification: see D-073. Nobody does: Google is dropped from the release's sign-in requirements.

## Q-024 — Should the workerd test allow for a cold first boot?
Raised by: build (S-001) | Blocks: nothing; affects first-run results
In a fresh clone, `test/mcp.test.ts`'s workerd test failed once, because workerd's first boot took about 12 s against Vitest's default 5 s per test. It then passed twice. The test belongs to the architecture phase's skeleton, so S-001 left it alone. A per-test timeout of 30 s would remove the flake.

## Q-025 — Does a renewed Refresh token keep the original 30-day limit?
Raised by: code-review (S-001) | Blocks: nothing; affects how long a stolen Refresh token can be renewed
The data model says the Refresh token is not rotated on use, and D-051 says it lasts at most 30 days. The S-001 spec has a renewal carry a rotated provider refresh token in a new Refresh token, but does not say what that token's `exp` is. The build gives it a fresh 30 days. With Entra ID, which rotates on every refresh, that makes the chain unbounded, and earlier Refresh tokens stay valid in parallel. The alternative is for the new token to inherit the presented token's `exp`.
Answered by the product owner: see D-071. It inherits.

## Q-026 — security.md's redirect URI rule needs the loopback-port exception
Raised by: verify (S-001) | Blocks: nothing; to apply at the next system-spec revision
security.md says `/authorize` accepts only "a `redirect_uri` exactly equal to one the Client registration lists". D-072 adds RFC 8252's exception: a plain-http loopback URI may carry any port. The rule should say so, so that S-006's Node adapter and later reviews do not take the exact-match wording as current. The system spec was left unedited for now, because editing it re-gates the slices, and that clears the declared slice from the pipeline state. The same revision should also bring the slice list's S-001 line and ADR-004 in line with D-073, which drops Google from the tested providers.
Resolved in the D-074 amendment (2026-10-20): security.md now carries the loopback-port exception (D-072), and the slice list and ADR-004 name Entra ID only (D-073).

## Q-027 — Should the Allow-list travel in a request header after all?
Raised by: verify (S-001) | Blocks: slice-spec for S-002
ADR-006 put the Allow-list in the connector URL path because "neither Claude's nor ChatGPT's organisation connector settings accept custom headers". Claude's connector settings now offer up to four request headers, sent with every request and stored securely. A header would keep the Allow-list out of URLs and out of the platform's request logs (D-056). It also might not change the OAuth resource identifier when the list changes, which would avoid reconnecting. Before S-002 is specified, check whether ChatGPT offers the same and whether the Organisation admin can lock the header so Staff members cannot edit it (D-011, D-040), then keep or revise ADR-006.
Lapsed under D-074 (2026-10-20): the Allow-list is read from the Database account's grants, not sent by the AI tool in a URL or a header.

## Q-028 — How does the pipeline open a second iteration?
Raised by: router (iteration 2) | Blocks: nothing; affects metrics
`sdlc_lint.py next` reports `iteration-complete`, but no command increments `state.iteration`, which only `init` sets. Iteration 2's amendment and slices are therefore logged as iteration 1 in `metrics.jsonl`, and `improve`'s recurrence count, which counts reflection headings across iterations, cannot tell the two apart from the metrics. This is for the improve step: add `sdlc_lint.py iteration` (or have `size` open one after `iteration-complete`).

## Q-029 — How are Created objects owned and found on MS SQL Server?
Raised by: amendment critique (D-076) | Blocks: slice-spec for S-012 on MS SQL Server. S-012 is retired, so since 2026-12-11 it blocks the deferred create-table work instead (D-169).
D-076 relies on the Database account owning what it creates, as on PostgreSQL. On MS SQL Server a new table's owner is normally its schema's owner (`principal_id` NULL), not its creator. An account with only CREATE TABLE and ALTER on a schema could not SELECT its own Created object, and an account that owns the schema owns every table in it. S-012 needs a design for SQL Server: a schema the Database account owns, inside the Boundary, kept for Created objects; how "owned by the account" is computed there; and how the Database administrator takes one over (`ALTER AUTHORIZATION` and a schema transfer).

## Q-030 — System-spec and domain wording owed by S-002
Raised by: slice-spec (S-002) | Blocks: nothing; apply at the next revision of the domain model and system spec
- Domain model, Typed tool: allow a Typed tool that produces no Statements, only Server statements (`list_tables`, D-078).
- data-model.md, Audit record: add the Refusal class `unsafe_account` (D-078).
- environments.md, `HYPERDRIVE`: the config is created with caching disabled (D-079).
- security.md or data-model.md: the error-class mapping and fixed sentences, and which refusals are Tool calls (D-080).
- ADR-006, security.md and data-model.md: the account check's membership, `CREATEROLE` and `session_user` cases; ownership through any membership; `user-defined` column types; and Boundary exclusions ignoring letter case (D-081).
These are left out of the gated documents for now because editing them re-gates the slice list, and that clears the declared slice (S-002) from the pipeline state (Q-028, reflections).
Partly answered 2026-12-26 by D-205: the data-model.md, environments.md and security.md items are applied. Still owed: the domain model's Typed tool item, and ADR-006's wording.
The domain model's item was applied on 2026-12-29, at its re-gate.
Answered 2026-12-31: ADR-006's wording is applied at the architecture re-gate, so nothing here is still owed.

## Q-031 — Does the D-077 account check cover roles the account can switch to?
Raised by: code-review (S-002) | Blocks: slice-spec for S-003 (Agent-written SQL runs as this account)
D-077 checks `rolsuper` and `rolbypassrls` of the account itself. Those attributes are not inherited, so an account that is a member of a superuser or BYPASSRLS role (for example `GRANT postgres TO sqlmcp_reader`) passes, and it can `SET ROLE` to that role. An account with `CREATEROLE` can grant itself `pg_read_all_data` before PostgreSQL 16. The check also reads `current_user`, so a superuser that connects with a `role` startup option passes while `session_user` can `RESET ROLE`. Options: refuse membership (`pg_has_role(…, 'MEMBER')`) of any role with `rolsuper` or `rolbypassrls`, refuse `rolcreaterole`, check `session_user` as well, or rely on S-003's query check refusing `SET`/`RESET ROLE` and say so in the Security material.
Answered by the product owner: see D-081. Refuse every route.

## Q-032 — Should the supported constructs include AT TIME ZONE and array constructors?
Raised by: slice-spec (S-003) | Blocks: nothing; affects R-012 and the benchmark (S-004)
security.md lists no `timezone` function, which `AT TIME ZONE` compiles to, and no `ARRAY[…]` or `ARRAY(subquery)`. Typical questions over `timestamptz` data ("orders per day in Johannesburg time") need the first. The S-003 Query check refuses both, as security.md says to do for anything not listed. Adding them is a security.md edit plus Query check tests, and editing security.md mid-slice re-gates the slice list (Q-030). S-004's benchmark will show whether their absence costs correct answers.
Answered by the product owner, 2026-10-25: add both now. See D-084.

## Q-033 — System-spec and data-model wording owed by S-003
Raised by: slice-spec (S-003) | Blocks: nothing; apply at the next revision of the system spec
- security.md, Query check: the Agent's query runs with `search_path` pinned to `pg_catalog`, and tables must be schema-qualified. `reg*` casts and schema-qualified functions, operators and types outside `pg_catalog` are refused. Plan-stage failures are Refusals with one shared sentence (D-082).
- data-model.md, Audit record: `submitted_sql` is kept for every Agent-written query that was not sent, refused or ended before sending, not for refusals only (D-089). Logged SQL kept by its length reads `<unparsed: N chars>`.
- data-model.md, Audit record: `inputs` is `{}` for `query`, because the SQL is in `statements` or `submitted_sql`. A Statement's `rows` is the count returned to the Agent (D-082).
- domain-model.md, Database error: it also covers a fault in the Server's own work during a Tool call, when nothing was sent (D-090).
- security.md, Redaction rule: the normaliser's `$n` placeholders are written as `?` (D-082).
- security.md, Query check: columns must be qualified, `NATURAL`/`USING` joins are refused, casts name only an allow-list of built-in types, and a column whose type reaches a `reg*` type or a composite, at any depth, cannot be read (D-085). Partitions, inheritance children and row-level security policy tables are read under the named table's grant (D-082).
- security.md, "every user-defined function is refused (D-038)": add that row-level security policy functions (D-083) and casts on user-defined column types (D-085) run as their owners wrote them.
- ADR-005 and security.md: the PostgreSQL parser package is `@libpg-query/parser` 17.x, because the plain `libpg-query` package has no `normalize`. Its WebAssembly is about 2.0 MB, not 1 MB.
These are left out of the gated documents for the reason Q-030 gives.
Product owner, 2026-10-25: batch with Q-030 at the next system-spec revision. D-084's security.md edit is made now; the rest of this list waits.
Partly answered 2026-12-26 by D-205: the security.md and data-model.md items, and the parser package in security.md, are applied. Still owed: the domain model's Database error item (D-090), and ADR-005's parser package.
The domain model's item was applied on 2026-12-29, at its re-gate.
Answered 2026-12-31: ADR-005's parser package is applied at the architecture re-gate, so nothing here is still owed.

## Q-034 — Should Agent-written queries read enum, domain and other user-defined-type columns?
Raised by: slice-spec (S-003) | Blocks: nothing; affects R-006 and R-012
D-082 refuses any column whose type is not built in, because a cast or implicit cast defined on such a type can run a user function (`SECURITY DEFINER` included) that the Query check cannot see. Supabase schemas often use enums for status columns, and extension types such as `citext` sit outside `pg_catalog`, so those columns can be listed but not queried. The alternative is a Server statement that admits a type only when `pg_cast` holds no cast to or from it, its base type or its element type through a function outside `pg_catalog`. Opclass support functions of composite fields would also need care. S-004's benchmark will show how often the refusal costs an answer.
Answered by the product owner, 2026-10-25: trust conversions like policies. See D-085.

## Q-035 — How does S-007 parse T-SQL's AT TIME ZONE?
Raised by: amendment critique (D-084) | Blocks: slice-spec for S-007
security.md now lists `AT TIME ZONE` for MS SQL Server (D-084). ADR-005 and the Redaction rule use `node-sql-parser`'s T-SQL AST, and version 5.4.0 cannot parse it: it reads `AT` as an alias and stops at `TIME`. Unless that changes, S-007's structural layer refuses a construct security.md supports, and its Redaction logs such SQL as `<unparsed>`. Options: a newer or patched parser; a narrow pre-parse rewrite whose correctness the plan check (SHOWPLAN) backs; or dropping `AT TIME ZONE` from the MS SQL Server column. T-SQL also takes Windows time-zone names (`'South Africa Standard Time'`), not IANA names, which S-004's and S-008's benchmark questions must allow for.

Answered by the product owner, 2026-12-07: "Own parser". See D-151.

## Q-036 — What is a fault in the Server's own work called, and how is it recorded?
Raised by: code-review (S-003, review 3) | Blocks: nothing; affects the domain model, data-model.md and S-010
The domain model gives a Tool call three outcomes: it runs, it ends in a Refusal, or it ends in a Database error, defined as the Database rejecting a Statement the Server sent. Since S-003's second rework, a fault inside the Server's own work during a Tool call has a fourth kind of ending, though nothing was sent. The example is the PostgreSQL parser failing to load. It is recorded as a Database error of class `other` (D-089):
- the Agent is told "The database could not complete this.";
- the Audit record says `database_error`;
- a `server_fault` line is written, and operations.md alerts on it.

An Operator tracing the record (J-008) may look at the Database first. The options are:
- accept this, and add the case to the Database error definition;
- add a fourth outcome, such as Server fault, with its own sentence, Audit `kind` and data-model entry;
- class it as a Refusal.
Answered by the product owner, 2026-10-25: "accepted", the first option. See D-090. The domain model's wording waits for its next revision, with Q-030 and Q-033.

## Q-037 — How does a container Deployment name the release it runs?
Raised by: slice-spec (S-004) | Blocks: slice-spec for S-006 and S-008 (benchmark run on MS SQL Server)
On Workers, S-004 has `initialize` report `<package version>+<Worker version id>` from the `VERSION_METADATA` binding, so a benchmark report names the deployed release. Containers have no such binding, so S-006's Azure image would report the package version alone, which does not change between deploys. One option is that the Bicep template passes the image tag (`X.Y.Z`) or the commit SHA (operations.md) as a setting, and the Node adapter reports it the same way. environments.md also needs the `VERSION_METADATA` binding in its table. That waits for the next system-spec revision, with Q-030 and Q-033.
Answered by the product owner at S-006's slice-spec: see D-114. The package version alone.

## Q-038 — Corrections S-005 owes the slice backlog, ADR-005 and operations.md
Raised by: slice-spec (S-005) | Blocks: nothing; apply at the next revision of each document
- **The slice backlog's S-005 line** puts Sign-in and Staff members answering inside the hour. R-013 does not, and D-099 holds the trial to R-013.
- **ADR-005's consequence and operations.md's Worker bundle row** say the parser does not fit Workers Free. The project test Deployment runs on Free with a 595.70 KiB gzipped bundle, not the 218 KiB operations.md states (D-101). The release build's check should hold Free's 3 MiB limit, not Paid's 10 MiB, since the kit now supports Free.
- **operations.md's configuration table** gives the project test Deployment's log retention as 7 days on a paid plan. Its account is on Free, and S-003's T-012 measured 6 to 9 days.
- **operations.md's release model** describes tags and CI that do not exist yet. D-104 says what Operators deploy until they do.
These are left out of the gated documents for now, because editing them re-gates the slice backlog (Q-028).
Partly answered 2026-12-26 by D-205: operations.md's bundle row, log retention and release model are applied, and the slice backlog's S-005 line already reads "outside the hour". Still owed: ADR-005's consequence.
Answered 2026-12-31: ADR-005's consequence is corrected at the architecture re-gate, so nothing here is still owed.

## Q-039 — What the release still owes before it ships: the PRD's trial by an engineer new to the project, its walkthrough by an outside reviewer, and a tagged release
Raised by: slice-spec (S-005) | Blocks: the release
- **The deployment-time metric** is measured by an engineer new to the project, working from the docs alone (PRD). S-005's trial is the product owner's, a lower bound (D-100). Who runs the real one, and when? On Azure they may use Claude through the kit's deploy skill (D-211).
- **The reviewer walkthrough** is done by a Security reviewer outside the project (PRD). S-009's are the product owner's and a fresh Claude session's (D-188). Who does the real one, and when?
- **A tagged release** with CI-built artifacts (operations.md). Until it exists, Operators deploy from the default branch (D-104).

## Q-040 — A planned rotation of SERVER_SECRET signs everyone out on a kit-made Deployment
Raised by: build (S-005) | Blocks: nothing; the guide states the cost
security.md's planned rotation sets the old value as `SERVER_SECRET_PREVIOUS`, so Sign-ins and Conversation tokens survive it. The setup command generates `SERVER_SECRET` and never shows it, as D-106 asks of every secret it makes, and Wrangler cannot read a secret back. An Operator therefore has no old value to keep, and every rotation acts like the leaked-secret case: every Staff member signs in again, and Created objects drop out of open Conversations. The guide says so. Options:
- a `npm run setup -- rotate` form that holds the old and new values in memory only, setting `SERVER_SECRET_PREVIOUS` and `SERVER_SECRET` in one run;
- showing `SERVER_SECRET` once at setup, for the Operator to store;
- accepting the sign-out.

## Q-041 — How Azure meets operations.md's `/healthz` rule, and the system-spec wording S-006 departs from
Raised by: slice-spec (S-006) | Blocks: nothing for S-006; S-008's guide and S-009's review read the answer
- **`/healthz` monitoring.** operations.md says the Container Apps probe checks `/healthz` every 30 s and calls a human at 3 failures. A probe can only restart a replica or take it out of service. `/healthz` answers 503 while the Database is unreachable or unsafe, so as a liveness probe it restarts a healthy container in a loop, and as a readiness probe it takes Sign-in and metadata offline with it. S-006's probe is TCP (D-116), so nothing calls a human. Options:
  - an Azure Monitor alert on the Audit records' and operational lines' counts, with no `/healthz` signal;
  - an Application Insights availability test on `/healthz`, whose shortest interval is 5 minutes, not 30 s;
  - amending operations.md to name the TCP probe and an Operator-chosen external monitor, as on Cloudflare.
- **Wording S-006 departs from**, to apply at the next system-spec revision with Q-030, Q-033 and Q-038:
  - data-model.md's MS SQL Server Allow-list names `fn_my_permissions` per table, which S-006 does not use (D-117);
  - environments.md gives `PUBLIC_URL` as a template parameter. On Azure it is optional, computed from the environment when unset (D-117);
  - D-077's MS SQL Server account check gains D-081's routes (D-117);
  - operations.md's 5xx row is met on Azure by a metric alert on a count, at more than 1 in 15 minutes, not a 1% share (D-119);
  - the slice backlog's S-006 line and environments.md's Operator Deployment row say "SQL Server reachable from Azure", but this release supports Azure SQL Database only (D-120).
Answered by the system-spec amendment of 2026-11-07 (D-121, D-122). An external monitor watches `/healthz` on both clouds, and every wording item is applied to the system spec. The slice backlog's S-006 line changes with the split D-121 asks for.

## Q-042 — The slice backlog's S-006 entry says no firewall rule is added
Raised by: slice-spec (S-006) | Blocks: nothing
The slice backlog's S-006 entry says the `mcp-test` defaults are measured "so no firewall rule is added (D-125)", and that they are read in the portal's query editor. D-127 and D-128 amend this: two `sqlcmd` sessions, each through a client-IP rule removed when it ends. The wording should change at the backlog's next revision.
Answered 2026-12-26 by D-205: the slice backlog's S-006 entry now describes the two `sqlcmd` sessions (D-127, D-128).

## Q-043 — The system spec does not state the Database connection's TLS rule
Raised by: slice-spec (S-006) | Blocks: nothing; D-129 decides it for S-006 and S-013
security.md and environments.md give `Encrypt=true` only in an example. D-129 makes encryption and certificate checking mandatory on MS SQL Server, with no setting to turn the check off. The rule should be added to security.md's Secrets or connection rules and environments.md's `DATABASE_URL` row at the next system-spec revision. It should also say whether PostgreSQL through Hyperdrive needs a matching rule.
Partly answered 2026-12-26 by D-205: security.md and environments.md now state MS SQL Server's rule (D-129). Still open: whether PostgreSQL through Hyperdrive needs a matching rule.

## Q-044 — At connect time, tedious keeps no error number, so the code decides the class
Raised by: build (S-006, T-007) | Blocks: nothing; every connect-time number the spec lists is `connection`, as `ELOGIN` is
S-006's spec says the error number decides first "at connect time and on a pooled connection's request alike". `tedious` 20 builds a failed login's error as `ConnectionError(message, 'ELOGIN')` and drops the server's number (18456, 4060, 40613 and the rest), and `mssql` passes that on unchanged. At connect time the classifier therefore sees only the code. Every number the spec lists for connect time is `connection`, and so is `ELOGIN`, so no class changes. A future connect-time number in another class, such as a permission error at login, would still read `connection` until the driver keeps it. `classifyMssqlError` reads a number wherever `mssql` or `tedious` puts one, so it uses one as soon as the driver supplies it. The spec's wording should say this at its next revision.

## Q-045 — Fourteen sys views on SQL Server 2022 name an owner that security.md's ownership list leaves out
Raised by: build (S-006, T-005) | Blocks: S-006's build, which stops for a security.md amendment as the spec requires; T-006 builds the check on the amended list
`mssql_ownership_list_covers_catalog_views` lists the 63 `sys` views on SQL Server 2022 with a `principal_id` or `owning_principal_id` column. 17 are on security.md's "It owns nothing" list. 32 are excluded in the test, each with its reason: subsets of `sys.objects`, `sys.types`, `sys.endpoints` or `sys.server_principals`, session tokens, and two columns that name a mapping rather than an owner. These 14 are in neither:
- **in the database:** `database_scoped_credentials`, `database_credentials` (its deprecated alias), `event_notifications`, `fulltext_stoplists`, `registered_search_property_lists`, `external_languages`, `external_libraries`, `external_libraries_installed`, `external_library_setup_errors`, `external_streams`, `external_streaming_jobs`;
- **on the server:** `server_audits`, `server_file_audits`, `server_event_notifications`.

The build's reading, for the amendment to confirm or correct:
- **Owners, to add to the list:** `database_scoped_credentials`, `event_notifications`, `fulltext_stoplists`, `registered_search_property_lists`, `external_languages`, `external_libraries`, and on the server `server_audits` and `server_event_notifications`.
- **Covered by a view above, to exclude with that reason:** `database_credentials` (deprecated alias of `database_scoped_credentials`), `server_file_audits` (a subset of `server_audits`), and `external_libraries_installed` and `external_library_setup_errors` (rows about an `external_libraries` entry).
- **Unknown:** `external_streams` and `external_streaming_jobs`, Azure SQL Edge's streaming objects, whose `principal_id` may be `sys.objects`' "owner if not the schema's". Listing them as owners is the closed list's safe side.

`public`'s defaults on SQL Server 2022 are all covered (the build record is in the T-005 commit). Azure SQL Database's views and defaults are not measured yet. The first `sqlcmd` session on `mcp-test` runs `test/mssql/contained-user.sql` and `test/mssql/schema.sql` as `dbo`, then `test/mssql/measure-database-defaults.sql` as `sqlmcp_reader`, and `test/mssql/ownership-views.sql`. Its rows may add to this list, so the amendment is best made after that session.

The first `mcp-test` session (2026-11-08) listed 53 views on Azure SQL Database. Four are not on SQL Server 2022, and none is on security.md's list or in the test's exclusions:
- `external_models`: an owned securable, made by `CREATE EXTERNAL MODEL`. The build reads it as an owner, to add to the database list;
- `devops_database_access`, `devops_database_principals` and `devops_principals`: Microsoft Purview DevOps policy assignments. The build reads their `principal_id` as the principal a policy covers, not an owner, to exclude with that reason. A DevOps policy grants access outside the database's own permissions, so the amendment should say whether the check needs to read them at all.
Of SQL Server 2022's fourteen views, Azure SQL Database also has `database_credentials`, `database_scoped_credentials`, `event_notifications`, `external_libraries`, `external_library_setup_errors`, `external_streams`, `external_streaming_jobs`, `fulltext_stoplists` and `registered_search_property_lists`. It has none of the server-level ones, which the check does not read there.
The same session measured `sqlmcp_reader`'s defaults on `mcp-test` with `test/mssql/measure-database-defaults.sql`: 258 rows, every one covered by security.md's list. `public` holds `SELECT` on 252 system objects (negative `major_id`), and `SELECT` on one user object, `917578307`. `sqlmcp_reader` holds `CONNECT` on the database and its seeded `SELECT` grants on `orders` and on `customers`' three columns. Unlike SQL Server 2022, `public` holds neither `VIEW ANY COLUMN … KEY DEFINITION` grant. `public`'s `SELECT` on a user object is allowed by the list, but every account inherits it. If the object is a table, every Deployment on `mcp-test` lists it, which S-013's live check has to expect.
The 53 catalog views with a `principal_id` or `owning_principal_id` column on `mcp-test`, as the product owner's session listed them, which the test's Azure SQL Database fixture holds: `all_objects`, `all_views`, `assemblies`, `assembly_types`, `asymmetric_keys`, `certificates`, `check_constraints`, `conversation_endpoints`, `database_credentials`, `database_principals`, `database_scoped_credentials`, `default_constraints`, `devops_database_access`, `devops_database_principals`, `devops_principals`, `edge_constraints`, `event_notifications`, `extended_procedures`, `external_libraries`, `external_library_setup_errors`, `external_models`, `external_streaming_jobs`, `external_streams`, `external_tables`, `foreign_keys`, `fulltext_catalogs`, `fulltext_stoplists`, `internal_tables`, `key_constraints`, `login_token`, `objects`, `procedures`, `registered_search_property_lists`, `remote_service_bindings`, `routes`, `schemas`, `security_policies`, `sequences`, `server_principals`, `service_contracts`, `service_message_types`, `service_queues`, `services`, `symmetric_keys`, `synonyms`, `system_objects`, `system_views`, `table_types`, `tables`, `types`, `user_token`, `views`, `xml_schema_collections`.

Answered by the system-spec amendment of 2026-11-08 (D-135), pending its gate: every view above is either on security.md's ownership list or named there as not an owner, with its reason. Object `917578307`, which `public` may SELECT on `mcp-test`, is still unidentified, for S-013 to settle before its live check.

S-013 settled the remaining object on 2026-12-05: `917578307` on `mcp-test` is `sys.database_firewall_rules` (`OBJECT_SCHEMA_NAME` and `OBJECT_NAME`, read as `sqlmcp_reader`). It is in `sys`, outside `sqlmcp_test`, so `BOUNDARY` keeps it out of the listing, and T-007's listings named only `sqlmcp_test`'s tables.

## Q-046 — Server-scope test fixtures cannot be made outside master
Raised by: build (S-006, T-006) | Blocks: nothing; answered by D-136
S-006's spec says only creating `sqlmcp` and the logins runs in `master`, and `mssql_tests_connect_to_sqlmcp` held every `master` statement to naming `LOGIN` or `DATABASE`. T-006's tests must give a login `CONTROL SERVER`, `SELECT ALL USER SECURABLES`, `IMPERSONATE` or `CONTROL` on a login and `ALTER` on a server role, and make it own a `DATABASE_MIRRORING` endpoint. SQL Server 2022 refuses a server-scope `GRANT` outside `master` ("Permissions at the server scope can only be granted when the current database is master"), and an endpoint's certificate needs `master`'s database master key. The contained user the `EngineEdition = 5` statement's test signs in as also needs `contained database authentication`, set with `sp_configure`.

Answered by D-136.

## Q-047 — The export refuses test/mssql files that cite the system spec, and the ownership test reads it
Raised by: build (S-006, T-006) | Blocks: T-009 (the export), and `npm test` passing
Since T-005, the export refuses `test/mssql/contained-user.sql`, `test/mssql/defaults.int.test.ts` and `test/mssql/read-only-list.ts` for citing `security.md` or `Q-045`, so seven export tests fail at `dbc0379`. Rewording the comments is not enough: `read-only-list.ts` reads `docs/system-spec/security.md` itself, so the test keeps no second copy of the list, and the clean copy ships no system spec. T-009 has to decide whether the clean copy ships the measurement and ownership tests, which need the list in a file it does ship, or leaves them out as development-process tests.

Answered by D-137.

## Q-048 — The container's smoke run failed from the Windows host, and T-011 runs from that host
Raised by: review (S-006) | Blocks: T-011 (the live check), if the cause is not the host
T-008 asks for `npm run smoke -- http://localhost:8080` against the running image. Commit 8079db5 records 4 of 6 checks passing from the Windows host, with every response on a path ending in `/mcp` cut off (curl exit 56). All 6 passed from a container on the Server's network. The build put it down to the host's antivirus, which nobody has confirmed. T-011 has Claude Code on that host call `http://localhost:8080/mcp`. Is the host-side failure accepted as environmental, and how will T-011 tell it apart from a Server defect?
Answered by D-139: the deploy runs D-139's four-step check against `sql-mcp:local` before the push to GHCR, and T-011 runs with the antivirus protection that step 3 names paused or excluded.

## Q-049 — security.md's Fetches rule does not list the ranges D-131 added to the fetch guard
Raised by: review (S-006) | Blocks: nothing
D-131 has the container's fetch guard also refuse `0.0.0.0/8`, `240.0.0.0/4` and `::`, and the shipped Security material now states the wider list. security.md's Fetches rule still lists only loopback, RFC 1918, link-local, CGNAT, ULA and multicast. Should the system spec be amended to match, as Q-043 asks for TLS?
Answered by D-143: yes, at the system spec's next revision.
Applied 2026-12-26 by D-205: security.md's Fetches rule lists D-131's ranges.

## Q-050 — Does an Audit record over 16 KiB reach Log Analytics as one row?
Raised by: slice-spec (S-007) | Blocks: nothing; affects J-008 on Azure
The Audit logger writes a record of up to 64 KiB as one line, with the SQL cut to fit (data-model.md). Container runtimes commonly split a console line longer than 16 KiB into parts. If Container Apps does, a long query's Audit record arrives in `ContainerAppConsoleLogs_CL` as several rows, and the guide's queries, which parse `Log_s` as JSON, miss it. S-007's live task measures it with a long query. If records are split, the options are a 16 KiB cap on Azure, or a guide query that joins the parts.
Measured 2026-12-11 on `sql-mcp-test` (S-007 T-013): no. Two queries of 300 columns each left an Audit record of about 20 KB. Each arrived as two rows with the same `TimeGenerated`: one of 16,346 characters, then the rest (3,324 and 4,991). Neither row parses as JSON, so the guide's queries miss both records. Answered by the product owner, 2026-12-11: the cap, as a separate fix. See D-167.

## Q-051 — System spec wording for the full tier and the retired slices
Raised by: slices re-gate (D-169, D-170) | Blocks: nothing; apply before S-010's spec is written
security.md says the `full` tier needs `CREATE TABLE` and a schema the account owns, and names "S-010 to S-012" as the slices that widen the account list. Under D-170, this iteration's full tier needs exactly read-write-and-delete's grants, and S-011 and S-012 are retired (D-168, D-169). environments.md's `PERMISSION_TIER` entry should say that `full` acts as read-write-and-delete until creating a table ships. Should the system spec be amended at its re-gate, which the PRD amendment already requires?
Answered 2026-12-11: yes. security.md's higher-tier paragraph and environments.md's `PERMISSION_TIER` row now follow D-169 and D-170.

## Q-052 — J-009 grants before it changes the tier, which MS SQL Server refuses
Raised by: system-spec re-gate (D-171) | Blocks: nothing; affects S-010's guide and its checks by hand
J-009 step 2 widens the Database account's grants, and step 3 changes the tier. On MS SQL Server that order makes every Tool call answer 503 between the two steps, because the account then holds more than its tier's list (D-171). security.md gives the order that works there: redeploy, then grant. Should J-009 say so at its next revision? Until then, S-010 follows security.md.
Answered at journeys, 2026-12-29: yes. J-009 step 3 and J-001 step 2 now give the order per Engine. security.md no longer says it departs from J-009 (2027-01-01).

## Q-053 — Which slice delivers the PRD's sign-in and audit test runs, and the load and latency checks?
Raised by: slice-spec (S-008) | Blocks: the release
The PRD reads two metrics from release test runs: sign-in from Claude and ChatGPT for each Identity provider, and an audit check over every Audit record the runs leave. components.md gives both to the Release test harness. The backlog names a slice for the benchmark (S-004, S-008), the visibility run (S-008) and the tier test matrix (S-010), but none for these two. operations.md also has the harness check load and latency: 5 Tool calls per second at peak, the Server's overhead p95 and `/healthz` p95. No slice names those either. S-009 is the last read-only slice, and its reviewer would rely on the sign-in and audit runs. Should S-009 carry them, or S-010, or a slice of their own?
Answered in part by the product owner, 2026-12-12: S-009 carries the sign-in and audit test runs (D-174). Still open: which slice checks the load and latency targets.

## Q-054 — Who runs S-008's timed Azure deployment?
Raised by: slice-spec (S-008) | Blocks: verification of S-008 (T-010)
The backlog asks for someone new to the project, and the PRD for an engineer new to it. The product owner ran the Cloudflare trial instead, with that said in the log (D-100), and the trial by someone new is still owed (Q-039). S-008 cannot be verified as written until a person is found, or the product owner chooses otherwise.
Answered by the product owner, 2026-12-12: they run it themselves (D-173). The trial by someone new stays owed under Q-039.

## Q-055 — The timed Azure trial failed: is the fix a clearer guide, or a setup command?
Raised by: build (S-008, T-010) | Blocks: verification of S-008, and R-013 on Azure
The product owner stopped the trial about 45 minutes in, after stage 1, with sections 5 to 8 still to do. They had needed help from outside the docs several times (`docs/deployment-trials.md`, Trial 2). Cloudflare has a setup command. Azure has a guide only, and whether it needs a command was left to this trial. The options are to rewrite the guide and run the trial again in S-008, or to build an Azure setup command as a slice of its own, with a short guide around it, and run the trial again there.
Answered by the product owner, 2026-12-13: the setup command, with a Claude skill that runs it (D-177). S-014 delivers it.

## Q-056 — Cloudflare now keeps Workers Logs 7 days on every plan; should the system spec say so?
Raised by: build (S-009, T-001) | Blocks: nothing
operations.md says Workers Logs keeps 3 days on the Free plan and 7 on Paid, checked 2026-10-18. Cloudflare's documentation, read 2026-12-19, gives 7 days and no shorter period for Free, and says Free stops taking in logs at a daily allowance, so a busy day could lose Audit records. Longer periods are planned but not available. S-009 corrects the README, the Cloudflare guide and the Security material. operations.md needs the same change in its Host log retention row and in its list of Workers Logs limits. In the same amendment, data-model.md's Audit record should add `unsafe_account` to `reason_class`, and say that `submitted_sql` is also kept when a query fails before it is sent, as the code does. The same row says Log Analytics accepts 30 to 730 days, so that a policy needing less cannot be met on Azure. Those are the limits of the workspace's setting, which the template uses. Microsoft's documentation, read 2026-12-19, lets a table keep records from 4 days to 12 years. The list of Workers Logs limits also says sampling starts above 5 billion log lines a day: Cloudflare's documentation, read 2026-12-20, gives 5 TB a day for each account on Workers Paid, shared with its other logs and traces, then sampling for the rest of the UTC day. Should the system spec be amended at its next re-gate?
Answered 2026-12-26 by D-205: operations.md and data-model.md are amended as this question lists.

## Q-057 — Should an over-long Audit record also cut its Typed tool input values?
Raised by: slice-spec (S-010) | Blocks: nothing
data-model.md says a record over 64 KiB has "the longest SQL strings" cut. A write tool's inputs can carry up to 100 rows of values, and with Redaction off those values, not the SQL, make a record long; the Statements are parameterised and short. Cutting only SQL could leave the record over the limit. S-010 cuts the longest strings, input values included, ending each with `…[cut]`, and sets `shortened` (D-196). Should data-model.md say so at its next re-gate?
Answered: data-model.md's `shortened` row and operations.md's Audit record line say so, gated 2026-12-26.
## Q-058 — Should the Azure setup command manage a write tier's grants?
Raised by: build (S-010, T-011) | Blocks: nothing in S-010
On Azure, setup's `apply` brings the Database account's grants to its plan: `SELECT` on the chosen tables, `SHOWPLAN`, and nothing else. Any `INSERT`, `UPDATE` or `DELETE` the Database administrator granted for a write tier is planned as a revoke. The plan shows each revoke before it runs, and a Deployment left with `SELECT` alone fails safe: its write tools answer a permission error. S-010's spec does not cover setup, so S-010 only documents it: the operator guide says a later `apply` plans to revoke the write grants, and to grant them again after it, in the order the guide gives. Should setup take the tier and plan the grants each tier needs, in MS SQL Server's order, in a later slice?
Widened 2026-12-30 by the product owner ("widen Q-058"), from the journeys re-gate: the same happens to read access. `apply` brings `SELECT` back to setup's saved table list (`accountChange`, deploy/azure/lib/account.ts). It plans to revoke a table the Database administrator granted directly, and to grant again a table or column they took back, which can expose data again. The plan shows each change before it runs, and a `DENY` stops setup. J-003 has the Database administrator change grants directly, and does not mention this. Should setup detect grants changed since its last run and ask, rather than plan to undo them?

## Q-059 — How is the project test Deployment re-created from a clean checkout?
Raised by: system-spec re-gate (D-207) | Blocks: nothing; the Deployment exists, and nobody has run this sequence from a clean checkout
environments.md's sequence for the project test Deployment cannot be run as written. Its Hyperdrive step is a pointer, not a command, and it never sets `IDP_CLIENT_SECRET`, without which every MCP request answers 401 and `/authorize` 503 (D-017). Whoever writes the runnable sequence must:
- create the Hyperdrive config through Cloudflare's API with caching disabled (D-079), with the Database password only in the request body, never on a command line (D-103). `npm run setup` does this, but writes `wrangler.<worker>.jsonc`, not the project's `wrangler.jsonc`;
- set `IDP_CLIENT_SECRET` and the other `IDP_*` values, as well as `SERVER_SECRET`.

## Q-060 — The architecture overview gives the connector URL to each AI tool's workspace admin
Raised by: journeys re-gate (D-210) | Blocks: nothing; affects the architecture re-gate
The AI tool row of docs/architecture/overview.md says the connector URL is configured by "each AI tool's workspace admin". D-210 has each Staff member add the connector, with the workspace admin only enabling custom connectors. The row should say so at its next revision.
Answered 2026-12-31: the row now says what D-210 says.

## Q-061 — The PRD's scope line does not limit MS SQL Server to Azure SQL Database
Raised by: journeys re-gate | Blocks: nothing; affects the PRD re-gate
The PRD's Scope reads "MS SQL Server served from Azure (D-063)". D-120 narrows this release to Azure SQL Database only. The line should say so at the PRD's next revision.
Answered at prd, 2026-12-30: the Scope lines now name Azure SQL Database, citing D-120.

## Q-062 — Should a renewal survive an outage at the AI tool's client metadata host?
Raised by: architecture re-gate | Blocks: nothing; affects R-009 and J-002
A client identified by a Client ID Metadata Document has it fetched again at each use of `/token`, renewals included (`lookupClient`, src/signin/clients.ts and broker.ts). If the fetch fails, `/token` answers 401 `invalid_client`, the same as for an unknown client, so a brief outage at that host can end a Staff member's Sign-in. How Claude and ChatGPT react to that answer has not been tested. An Identity provider outage answers 503 `temporarily_unavailable` instead, so that AI tools keep their Refresh tokens (D-070). Options:
- answer 503 `temporarily_unavailable` when the fetch times out, gets no answer or gets a 5xx, and keep 401 for a document that is wrong. This is a small code change with tests, as work of its own. Recommended;
- leave it as it is.
security.md says a failed fetch ends "with `invalid_client`, saying the document could not be fetched". The code gives no reason, so that wording needs correcting at the next system-spec revision whichever option is chosen.
Corrected in security.md, 2027-01-01. The work that settles this question also corrects the "Client ID Metadata Document fetch" row in operations.md and docs/settings.md, which a test holds equal. Both say "registration fails", though the fetch is made at every step.

## Q-063 — Which Database role should the local Server sign in as?
Raised by: system-spec re-gate (D-215) | Blocks: nothing; affects local checks by hand, and the CI that Q-039 owes
`wrangler dev` signs in to the Docker PostgreSQL as `postgres`, through `localConnectionString` in `wrangler.jsonc`. Since S-002 the account check refuses a superuser, so `/healthz` and every Tool call answer 503 locally, and `npm run smoke` fails its first check. docs/development.md gives the same sequence, and ships in the clean copy. Options:
- a seed step that makes a limited role with grants on sample tables in the Docker PostgreSQL, as `npm run db:mssql:seed` does for SQL Server, with `localConnectionString` changed to use it and both documents updated. Recommended. Run the whole sequence from a fresh clone to prove it;
- leave it, with the failure documented in both places.
Loosening the account check is not an option (D-077).

## Q-064 — When does the Azure kit get an image that holds S-010?
Raised by: slices re-gate (D-216) | Blocks: the release; J-009 on Azure
`deploy/azure/release.json` names 0.3.1, image `d14bc5266369e30535ba8a4126928a75c0caa1e5`, and so does the clean copy. That image is S-014's. It rejects any `PERMISSION_TIER` but `read-only` and has no Change tools. The same kit's operator guide, under "Raising the tier", tells the Operator to set `permissionTier` and run stage 2, which makes the Deployment answer 503 as misconfigured. A Deployment left at `read-only` is not affected. S-010's live runs used images set by hand. Options:
- publish an image that holds S-010 as a release of its own, name it in `release.json` and export the clean copy again, without waiting for the rest of Q-039. Recommended;
- wait for Q-039's tagged release. Until then, have the guide say that raising the tier does not work yet.
Either way, the version that holds S-010 needs its own benchmark run (D-186).
Answered by the product owner, 2027-01-01 (D-217): no new Azure release. The guide and the Security material now say that the kit's image has no Change tools.
