# Domain model — sql-mcp-server

Every term below already appears in the discovery document, the journeys or the
decision register. Two upstream words did two jobs and are split here: *the
natural-language request* (Question vs Request text) and *analyst* (Analyst vs
Staff member). The rest collapses synonyms.

## Operator
The person who deploys and runs a Deployment in their organisation's cloud, and who owns every Server setting. Not the Database administrator, who owns the Allow-list through the Database account's grants; not someone who merely holds admin rights in the Identity provider, though one person may be all three.
Source: discovery.md Problems, R-001, R-007, R-013, R-017; journeys.md J-001, J-002, J-009
Aliases: self-hosting engineer
Relates to: one Operator runs one or more Deployments; each Deployment has exactly one Operator role behind it.

## Database administrator
The person who decides which tables and columns of the Database the Server may read, and which it may change, by granting them to the Database account in the Database itself (D-074). Not the Operator, who owns the Server settings, though one person may be both; not an administrator of the AI tool, who has no say in what is visible. Replaces the Organisation admin, retired by D-074, who owned the Allow-list in AI tool configuration.
Source: discovery.md R-003, R-016, R-017; decisions.md D-074
Aliases: none ("DBA" and "Organisation admin" are not rejected — DBA is the everyday name, and Organisation admin survives in the record of earlier gates — but downstream artifacts write "Database administrator" in full)
Relates to: a Database has one or more Database administrators; they own the Allow-list of every Deployment connected to it.

## Staff member
Anyone who asks Questions through an AI tool connected to a Deployment. Includes guest and external accounts the Identity provider authenticates (D-015), so "staff" names the role, not employment status. Not the Analyst, even when their job title is analyst.
Source: discovery.md Problems, R-012; journeys.md J-002, J-004, J-005, J-006; decisions.md D-015
Aliases: end user, person asking, signed-in person, business user
Relates to: a Staff member has many Conversations and makes many Tool calls through the Agent; each Tool call made after Sign-in is attributed to exactly one Staff member.

## Analyst
The SQL-capable person — analyst or developer — who answers data requests by hand today, and whom the product exists to relieve. Not a role in the product: an Analyst who asks Questions through an AI tool is acting as a Staff member.
Source: discovery.md Problems (first problem); journeys.md J-004
Aliases: none
Relates to: none inside the product.

## Security reviewer
The person at an adopting organisation who approves or rejects a Deployment, judging it against the Security material and the Deployment's actual settings. Not the Operator, who asks for approval and later traces Audit records on the reviewer's behalf.
Source: discovery.md Problems, R-014; journeys.md J-007, J-008
Aliases: compliance reviewer, auditor
Relates to: a Security reviewer reviews one Deployment at a time.

## Server
The software this project publishes. Not a running copy of it — that is a Deployment.
Source: discovery.md R-001, R-004, R-006; journeys.md J-001
Aliases: none ("MCP" and "MCP server" are not rejected — they name the protocol — but downstream artifacts write Server or Deployment and never "the MCP" for either)
Relates to: one Server release is run as many Deployments, by many Operators.

## Deployment
One running copy of the Server, in one Operator's cloud, connected to one Database, with its own Server settings. Public, reachable over an HTTPS endpoint so hosted AI tools can call it (D-018); a private one, reachable only inside the organisation's network, is deferred (D-064). Starts when the Operator deploys it; refuses every Tool call until Sign-in is configured (D-017); changes to Server settings take effect on redeploy.
Source: discovery.md R-007, R-013, R-017; journeys.md J-001, J-002, J-009; decisions.md D-017, D-018, D-048, D-064
Aliases: none ("instance" is not rejected — because cloud services use it for their own resources)
Relates to: a Deployment has exactly one Database (D-048), one Permission tier, one Boundary, one Row limit, one Redaction setting; it serves many Staff members.

## Host
The Operator's own runtime environment for a Deployment — the container, service or worker running it in Azure or Cloudflare (AWS is deferred, D-063), together with the log facility attached to it — which holds the Audit records. Not the cloud provider at large: a central logging account, another region or another service in the same provider is off the Host. Not the Database's server. On a runtime with no container, the platform's own log facility for that runtime (D-008).
Source: discovery.md R-001, R-010; journeys.md J-008; decisions.md D-006, D-008, D-063
Aliases: cloud container
Relates to: a Host runs one or more Deployments; Audit records never leave it.

## Database
The MS SQL Server or PostgreSQL database a Deployment answers Questions about, hosted this release on Azure SQL Database or Supabase respectively (D-063, D-120). Not the Engine, which is the product family it runs on.
Source: discovery.md R-002; journeys.md J-001; decisions.md D-063, D-120
Aliases: none
Relates to: a Database runs on exactly one Engine; it holds many Objects.

## Engine
The database product a Database runs on: MS SQL Server or PostgreSQL. Each is served from one cloud this release: MS SQL Server from Azure, PostgreSQL from Cloudflare (D-063).
Source: discovery.md R-002; journeys.md J-001; decisions.md D-063
Aliases: database engine
Relates to: each Engine has many Databases.

## Database account
The credentials a Deployment uses to connect to its Database. Its SELECT grants are the Allow-list (D-074); all its grants cap what any Permission tier can do, and the Permission tier can only restrict them (D-004). It must not hold a role that bypasses grants (D-077) and, on MS SQL Server, must hold nothing beyond what the Permission tier needs (D-171). Tables it owns, including every Created object, are never on the Allow-list (D-076).
Source: discovery.md R-003, R-008; journeys.md J-001, J-005, J-006, J-009; decisions.md D-004, D-074, D-076, D-077, D-171
Aliases: SQL user account, SQL account
Relates to: a Deployment uses exactly one Database account; its grants are set by a Database administrator.

## Identity provider
The organisation's existing service that authenticates Staff members, reached through OAuth (D-002). Who may sign in is governed here, not in the Server (D-015). Any that offers OpenID Connect discovery is accepted (D-048); only Entra ID is tested (D-073).
Source: discovery.md R-009; journeys.md J-002; decisions.md D-002, D-015, D-048, D-073
Aliases: IdP, OAuth provider
Relates to: a Deployment trusts exactly one Identity provider — the organisation's own (D-015); it authenticates many Staff members.

## Sign-in
The act by which a Staff member proves who they are to a Deployment through the Identity provider, and the access it grants. Lasts as long as the Identity provider's issued lifetime, and never more than 24 hours (D-024, D-058). Each renewal goes back to the provider and needs nothing from the Staff member, until at most 30 days after they signed in, when they sign in again (D-071). An account removed in the provider is refused its next renewal, so it keeps working only until the current lifetime ends (D-051). Not the Conversation that follows.
Source: discovery.md R-009; journeys.md J-002, J-004; decisions.md D-024, D-051, D-058, D-071
Aliases: log in ("login" is not rejected — because MS SQL Server uses it for its own server principals)
Relates to: a Staff member signs in through one AI tool; every later Tool call from it is attributed to them.

## AI tool
The application a Staff member uses to ask Questions, which connects to a Deployment: Claude or ChatGPT this release, with others such as Copilot deferred (D-043). Each Staff member connects their own (D-210). Not the Agent inside it, and not the AI provider that runs it.
Source: discovery.md Problems, R-012; journeys.md J-001, J-002, J-003, J-004; decisions.md D-043, D-210
Aliases: AI client
Relates to: an AI tool hosts one Agent per Conversation.

## Agent
The AI model inside an AI tool that interprets a Question, writes Agent-written queries and makes Tool calls. Not the AI tool, and not the Staff member on whose behalf it acts.
Source: discovery.md R-003, R-004, R-006; journeys.md J-004, J-005, J-006
Aliases: none
Relates to: an Agent acts for exactly one Staff member in one Conversation; it may hold a Semantic model.

## AI provider
The vendor whose infrastructure runs the AI tool's model, outside the adopting organisation. Results the Server returns pass through it, which the Security material discloses and the Server does not prevent (D-036).
Source: journeys.md J-007; decisions.md D-036
Aliases: AI vendor
Relates to: an AI tool has exactly one AI provider.

## Semantic model
Business-level guidance the Agent holds, as a skill, about what the data means, so it writes better Agent-written queries. Each organisation writes its own; none ships with the Server (D-034). Lives with the Agent; the Server neither holds nor checks for one (D-001). Not this domain model.
Source: discovery.md R-006; journeys.md J-004; decisions.md D-001, D-034
Aliases: semantic layer, data dictionary
Relates to: an Agent holds zero or one Semantic model per Database.

## Conversation
One continuous exchange between a Staff member and the Agent, as the Staff member experiences it. Begins when they start a new chat; reopening the same chat later continues it (D-025); ends only when the chat can no longer be reopened. Not a network connection between AI tool and Deployment; the Server is to tell one Conversation from the next by a signed token the Agent carries (D-048), which arrives with Created objects.
Source: discovery.md R-016; journeys.md J-006; decisions.md D-025, D-048
Aliases: chat
Relates to: a Conversation belongs to one Staff member; it contains many Tool calls and zero or more Created objects.

## Question
What the Staff member asks, in their own words, in the AI tool. The Server never sees it. Not the Request text, which is the Agent's account of it.
Source: discovery.md R-010, R-012; journeys.md J-004
Aliases: none ("prompt" is not rejected — because prompt injection is a distinct concern the later phases must name)
Relates to: one Question leads to one or more Tool calls.

## Request text
The Agent's account of the Question, passed to the Server with a Tool call and logged as received — never redacted (R-011). It cannot be verified against the Question, which the Security material discloses (D-048).
Source: discovery.md R-010, R-011; journeys.md J-007, J-008; decisions.md D-048
Aliases: natural-language request, NL request
Relates to: each Tool call carries exactly one Request text.

## Tool call
One call from the Agent to a Deployment, after Sign-in: a Typed tool, or the submission of an Agent-written query. Ends in one of three ways — it runs, it ends in a Refusal, or it ends in a Database error — and in every case leaves one Audit record. Discovery's "request" in R-010 means a Tool call. A call with no Sign-in is not a Tool call: the Deployment blocks it, replies only that the connection is not authenticated, and logs nothing (D-044).
Source: discovery.md R-004, R-009, R-010; journeys.md J-004, J-008; decisions.md D-044
Aliases: none ("request" is not rejected — because "Request text" uses it)
Relates to: a Tool call is made by one Agent for exactly one Staff member; it produces zero or more Statements and exactly one Audit record.

## Typed tool
A fixed tool the Server offers, whose Statements, if it has any, the Server builds from typed inputs. The only way to write, delete or change the schema (R-005), and limited to Visible objects (R-004). Which typed tools a Deployment offers follows from its Permission tier.
Source: discovery.md R-004, R-005, R-007; journeys.md J-005, J-006; inputs interview answer 5; decisions.md D-078, D-090
Aliases: fixed tool, deterministic tool ("template" is not rejected — because cloud deployment templates use it)
Relates to: a Typed tool produces zero Statements when refused, when it ends in a Database error before anything is sent (D-090), or when it only reads the catalog through Server statements, as `list_tables` does (D-078); otherwise one or more; how many follows from the tool's own rule and the inputs it is given, within the tool's limits, and never from SQL the Agent writes.

## Change tool
A Typed tool that changes rows in a Visible table: `insert_rows`, `update_rows` or `delete_rows`. Each is offered only at a Permission tier that allows its change — `read-write` for insert and update, `read-write-delete` for delete as well. Not a tool that changes the schema, which `full` is meant to offer in a later release: such a tool is not a Change tool. Not an Agent-written query, which never changes anything.
Source: discovery.md R-005, R-007; journeys.md J-005, J-006; decisions.md D-200, D-201, D-202
Aliases: write tool ("write" is not rejected — because the Permission tiers use it for insert and update alone, and a Change tool may delete)
Relates to: a Change tool is one kind of Typed tool; one Tool call of it produces at most one Statement per row it is given, for at most 100 rows, all committed together or none.

## Agent-written query
A read-only SELECT the Agent writes and submits. Runs only after it passes the Query check, and returns at most the Row limit. Never writes, deletes or changes the schema.
Source: discovery.md R-004, R-006, R-015; journeys.md J-004; decisions.md D-001, D-013, D-089
Aliases: free read, free SELECT, free query, generated query, NL2SQL query
Relates to: an Agent-written query becomes exactly one Statement when it is sent; one that is not sent, whether refused or ended before sending (D-089), becomes none, though its text is still recorded in the Audit record.

## Query check
The Server's analysis of an Agent-written query before it runs: read-only, a single statement, and touching only Visible objects. A query it cannot fully analyse fails (D-013). Not a check on Typed tools, whose Statements the Server builds itself.
Source: discovery.md R-004, R-006; decisions.md D-013
Aliases: SQL validation
Relates to: each Agent-written query gets exactly one Query check.

## Server statement
A metadata or health-check Statement the Server issues for its own work: at start-up, for health checks, or while serving a Tool call (catalog lookups for a Query check or a Typed tool). Not SQL run on the Staff member's behalf, and not recorded as the Tool call's Statement (D-026). Never puts a Hidden object in front of the Agent.
Source: discovery.md R-004; discovery.md Critique findings gate 2; inputs interview answer 17; decisions.md D-026
Aliases: introspection query
Relates to: a Deployment issues many Server statements; some are issued during a Tool call, none is attributed to a Staff member.

## Statement
Any SQL sent to the Database: built by a Typed tool, an Agent-written query that passed the Query check, or a Server statement. SQL that is refused is never sent and is not a Statement. Not a Question, and not a Tool call, which may produce several Statements or none.
Source: discovery.md R-004, R-010, R-011
Aliases: none
Relates to: a Typed-tool or Agent-written Statement belongs to exactly one Tool call; a Server statement is recorded against none.

## Refusal
A Deployment declining a Tool call: a Hidden object, a failed Query check, inputs that break a rule (D-053), a Permission tier that does not allow it, or a Database account that must not be served (D-078). A call with no Sign-in is blocked before it becomes a Tool call, so it is not a Refusal (D-044). A Refusal caused by a Hidden object never confirms the object exists (D-005). Logged like any other Tool call (R-010).
Source: discovery.md R-003, R-004, R-010; journeys.md J-004, J-005; decisions.md D-005, D-013, D-044, D-053, D-078
Aliases: none
Relates to: a Tool call ends in at most one Refusal.

## Database error
The outcome of a Tool call that was not refused but could not be completed: the Database could not be reached, or rejected a Statement (a missing grant, a constraint violation, a timeout), or the Server's own work failed, even with nothing sent (D-090). Not a Refusal, which is the Server's decision to decline. Cleaned of any Hidden object's name before the Agent receives it (D-005); logged with its reason (R-010).
Source: discovery.md R-003, R-010; journeys.md J-005, J-006; decisions.md D-004, D-005, D-080, D-090
Aliases: none
Relates to: a Tool call ends in at most one Database error; it never also ends in a Refusal.

## Object
A table or a column of a table in the Database. Not a view, a function or any other schema item, none of which can be made visible this release (D-035).
Source: discovery.md R-003, R-016; journeys.md J-003; decisions.md D-035
Aliases: database object
Relates to: a Database holds many Objects; a table has many columns.

## Visible object
An Object the Agent may see and act on: on the Allow-list and inside the Boundary, or a Created object in the current Conversation. With nothing granted, only Created objects are visible; with no Boundary, the Allow-list alone decides; system schemas are never visible (D-075).
Source: discovery.md R-003, R-004, R-016; decisions.md D-012, D-074, D-075
Aliases: allowed object
Relates to: the set of Visible objects is decided per Tool call, from the Allow-list read from the Database at that moment, the Deployment's Boundary, and the Conversation's Created objects; every Staff member on one Deployment sees the same set, apart from their own Created objects.

## Hidden object
Any Object that is not a Visible object. Never appears in anything the Agent receives.
Source: discovery.md R-003, R-004; decisions.md D-005
Aliases: none
Relates to: the complement of Visible objects within the Database.

## Boundary
The Server setting that bounds which Objects could ever be visible — for example, included schemas and excluded tables — whatever the Allow-list grants. Set by the Operator; changing it needs a redeploy. Optional: unset, it excludes nothing. Not the Allow-list, which it narrows.
Source: discovery.md R-003, R-017; journeys.md J-001, J-003; inputs interview answer 19; decisions.md D-074
Aliases: ceiling, server ceiling, visibility boundary
Relates to: a Deployment has exactly one Boundary (possibly unset); the Allow-list is narrowed to it.

## Allow-list
The tables and columns of the Database that the Database account is granted SELECT on, set by the Database administrator in the Database and read by the Server on each Tool call (D-074). Changes without a redeploy or a reconnect. Never includes the Engine's system schemas, granted or not (D-077). Narrowed by the Boundary. The Server stores no copy; nothing the AI tool sends affects it.
Source: discovery.md R-003, R-017; journeys.md J-003, J-006; decisions.md D-074, D-077
Aliases: allowlist, whitelist, client allow-list, table allowlist
Relates to: one Allow-list per Deployment, the same for every Staff member and every AI tool; a Database administrator owns it.

## Created object
An Object a Typed tool creates during a Conversation. Deferred: no tool creates one this release (D-169). Visible in that Conversation — including when the chat is reopened later (D-025) — and nowhere else, until the Database administrator takes it over — changes its owner — and grants it, after which it is on the Allow-list (D-076); its creation response says so.
Source: discovery.md R-016; journeys.md J-006; decisions.md D-074, D-076, D-169
Aliases: temporary table, session object
Relates to: a Created object belongs to exactly one Conversation until taken over and granted.

## Server setting
A setting the Operator owns, set in the Deployment: Database account and connection, Identity provider, Permission tier, Redaction, Row limit and Boundary. Nothing a Staff member sends can change one, and no Allow-list can widen one.
Source: discovery.md R-017; inputs interview answer 22
Aliases: operator setting, operator-owned setting
Relates to: a Deployment has one value for each Server setting.

## Permission tier
The Server setting that decides which Typed tools a Deployment offers, from an ordered set: read-only; read and write; read, write and delete; full, which is to add creating a table and until then acts as read, write and delete (D-030, D-170). Each includes those below it. Read-only when unset (D-019). Not the Database account's grants, which cap it.
Source: discovery.md R-007, R-008; journeys.md J-001, J-009; decisions.md D-004, D-019, D-030, D-170
Aliases: permission level, access level, authorization level
Relates to: a Deployment has exactly one Permission tier.

## Row limit
The Server setting capping how many rows an Agent-written query returns.
Source: discovery.md R-015; journeys.md J-004; decisions.md D-003
Aliases: max rows, result limit
Relates to: a Deployment has exactly one Row limit; each Agent-written query is subject to it.

## Cut-short result
The result of an Agent-written query that matched more rows than the Row limit, flagged as such to the Agent (D-010). Whether the Staff member is told depends on the AI tool.
Source: discovery.md R-015; journeys.md J-004; decisions.md D-010
Aliases: truncated result, partial result
Relates to: an Agent-written query yields at most one Cut-short result.

## Redaction
The Server setting deciding whether literal values are kept or replaced in the SQL an Audit record holds — Statements run and the submitted SQL of an Agent-written query that was not sent (D-089) alike — and in the Typed tool inputs it records (D-028). On by default (D-007). Never applies to the Request text.
Source: discovery.md R-011; journeys.md J-007, J-008; decisions.md D-007, D-028, D-089
Aliases: masking
Relates to: a Deployment has one Redaction setting; it applies to every Audit record.

## Audit record
The record a Tool call leaves on the Host: Staff member identity; Request text; for a Typed tool, which tool was called and the inputs it was given; every Statement the call ran — or, for an Agent-written query that was not sent, whether refused or ended before sending, the SQL it submitted (D-089) — (all subject to Redaction), the outcome (row count, Refusal reason or Database error reason), and timing. Server statements issued during the call are not included (D-026). A record over its length limit is cut, longest strings first and then a Change tool's last rows, and marked as shortened (D-196, D-200). Never contains result rows.
Source: discovery.md R-010, R-011; journeys.md J-008; decisions.md D-006, D-026, D-028, D-052, D-089, D-196, D-200
Aliases: log entry, audit log entry
Relates to: each Tool call has exactly one Audit record; Audit records stay on the Host. How long they are kept is the Operator's policy where the Host lets them set it, and fixed by the Host on Cloudflare (D-052).

## Security material
The project's own description of what the Agent can see, what it can run, who can call it, and what is logged, written for the Security reviewer and grown with each slice (D-014). Must disclose what the Server does not enforce: that the Allow-list is only as narrow as the grants the Database administrator gives, and that Request text is logged as received.
Source: discovery.md R-011, R-014, R-017; journeys.md J-007; decisions.md D-014, D-074
Aliases: reviewer material, security documentation
Relates to: one body of Security material per Server release.

# Critique findings

Gate 1, 2026-10-10, critique in fresh context. Verdict: fail (2 blockers, 5 gaps, 2 nits).

- **blocker — Statement, Tool call and Audit record contradict each other on cardinality.** The Audit record holds one Statement while a Typed tool may issue several; a refused Agent-written query is never sent to the Database, so it is not a Statement, yet the Audit record must hold it.
- **blocker — "one Allow-list per Deployment" is a cardinality the Server cannot have.** Under D-009/D-011 the Server applies whatever list arrives with each call; different AI tools or groups can present different lists to one Deployment.
- **gap — Server statement excludes metadata lookups made while serving a Tool call** (for a Query check or Typed tool), leaving them outside R-004's permitted kinds.
- **gap — no term for a Tool call the Database itself rejects** (missing grant, constraint violation); D-005's error cleaning attaches only to Refusals.
- **gap — Sign-in has a start but no end** (expiry, sign-out, account removed in the Identity provider).
- **gap — Conversation's end is ambiguous for a resumed chat.**
- **gap — Host mixes the cloud provider with the operator's own runtime environment.**
- **nit — Server's Aliases says nothing about "MCP"/"MCP server".** **nit — Analyst's definition omits "developers".**
Revision 2, 2026-10-10. Product-owner answers 30–31 recorded as D-024 and D-025; Q-004 re-routed to the PRD by the router.

- Statement/Audit cardinality → Statement is SQL actually sent; a refused Agent-written query becomes no Statement but its submitted SQL is recorded; a Typed tool produces zero (refused) or one-or-more Statements; the Audit record holds every Statement the call ran.
- Allow-list cardinality → the Server stores none; each Tool call carries the Allow-list from its Managed client configuration; one Deployment may receive several; Visible objects are decided per Tool call. Security material must disclose that Staff members may see different Objects.
- Server statement → now includes catalog lookups made while serving a Tool call, not recorded as the call's Statements (D-026).
- Database rejections → new term Database error, distinct from Refusal, carrying D-005's cleaning; Tool call has three outcomes.
- Sign-in end → lasts the Identity provider's issued lifetime (D-024).
- Resumed chat → same Conversation (D-025); Created object follows.
- Host → the Operator's own runtime environment and its attached log facility, not the cloud provider at large.
- Nits → Server's Aliases note covers "MCP"; Analyst names developers.
Gate 2, 2026-10-10, critique in fresh context. Verdict: fail (2 blockers, 1 gap, 4 nits). All gate-1 findings confirmed resolved.

- **blocker — a Tool call requires a Staff member, but a no-Sign-in Refusal has none,** yet it is "logged like any other Tool call". The audit schema would either drop unsigned attempts or leave the gap undecided.
- **blocker — Redaction covers "Statements only", but a refused Agent-written query's SQL is not a Statement,** so with Redaction on its literals would be logged, breaking R-011. Introduced by revision 2's narrowing of Statement.
- **gap — the Audit record does not name the Typed tool called or its inputs;** a refused write aimed at a Hidden object leaves no trace of what or where (J-008 step 1).
- **nits —** Database error is defined as a Tool call rather than an outcome; Created object still reads as if there were one Allow-list; Identity provider cites Q-006 for "exactly one", which Q-006 does not ask; Server setting does not reject "operator setting".
Revision 3, 2026-10-10. No owner input needed; rework count had reached two, and the owner directed the fixes (and, for the retro, D-029).

- Unsigned calls → a Tool call has zero or one Staff member, zero only when refused for lack of Sign-in; its Audit record carries a "not signed in" mark (D-027).
- Redaction → now covers all SQL an Audit record holds, including a refused query's submitted SQL, and Typed tool inputs (D-028).
- Audit record → now names the Typed tool called and its inputs.
- Nits → Database error is an outcome; Created object reads against any Allow-list; Identity provider cites D-015 for "exactly one"; Server setting rejects "operator setting" and "operator-owned setting".
Gate 3, 2026-10-10, critique in fresh context. Verdict: pass (0 blockers, 0 gaps, 4 nits). All gate-2 findings confirmed resolved; no new contradictions.

- **nit —** Staff member and Agent read as if every Tool call has a Staff member; D-027 and the Audit record settle the unsigned case.
- **nit —** the Audit record says Statements the call "ran", while a Statement is SQL "sent"; a Database error was sent but did not succeed. R-010's "executed or attempted" settles the intent.
- **nit —** the Source lines of Audit record and Redaction omit D-026, D-027 and D-028, which their definitions use.
- **nit —** bare "query" has no note on Statement's Aliases line; later phases should write Statement for any SQL and Agent-written query only for the agent's SELECTs.
Amendment, 2026-10-11, at the PRD gate, directed by the product owner (D-044, superseding D-027). Not re-gated, at the owner's choice.

- Unsigned calls → a call with no Sign-in is blocked, is not a Tool call, and leaves no Audit record. Tool call now always has exactly one Staff member. Refusal no longer lists no Sign-in as a reason. Audit record drops the "not signed in" mark.

Vocabulary changes for D-074 (2026-10-20): a new term, Database administrator, takes over from the retired Organisation admin; Allow-list keeps its name but now means the Database account's SELECT grants; Managed client configuration is gone; six neighbouring terms are reworded to match.

Amendment for D-201 and D-202 (2026-12-26), at S-010's build, directed by the product owner: a new term, Change tool, names the Typed tools that change rows and rejects "write tool" for them; Typed tool now says how many Statements a call produces follows from the tool's rule and its inputs, never from SQL the Agent writes.

Amendment, 2026-12-29, at the re-gate after D-209. The entries were checked against the decision register; every change follows a decision already recorded.

- Wording owed: Typed tool allows a tool with no Statements (D-078, Q-030); Database error covers an unreachable Database and a fault in the Server's own work (D-080, D-090, Q-033).
- Questions since answered: Q-002, Q-006, Q-009, Q-010, Q-014, Q-018 and Q-020 give way to the decisions that answer them.
- Scope since narrowed: private Deployments, AWS, other AI tools, creating a table and the full tier are marked deferred (D-064, D-063, D-043, D-169, D-170); Database and Engine name the supported pairings (D-063, D-120).
- Added from later decisions: Sign-in's 30 days (D-071), the Database account's stricter rule on MS SQL Server (D-171), Refusal's other reasons (D-053, D-078), who connects an AI tool (D-210), who writes a Semantic model (D-034).

## Critique findings — domain, 2026-12-29

Critique in fresh context. The D-074 and Change tool edits, which no critic had read, are accurate. The blocker and the gap come from the 2026-12-29 amendment.

### blocker — Sign-in now says a removed account keeps working for up to 30 days
Evidence: Sign-in, "until at most 30 days after they signed in, when they sign in again (D-071); an account removed in the provider keeps working until then". The amendment moved what "then" refers to. Each renewal goes back to the Identity provider, which refuses a removed account (D-024, D-051); the Security material says at most 24 hours.
Consequence: the system-spec re-gate would find its 24-hour rule in conflict with the vocabulary, and material written from this entry would give a Security reviewer a false statement about access.
For the fix: tie a removed account to the current issued lifetime, say its next renewal is refused, and keep the 30 days for people still in the provider.

### gap — SQL that passed the Query check but was never sent has no place in the Audit record or Redaction
Evidence: Database error now covers a call that failed with nothing sent (D-090), but Audit record and Redaction name only Statements and a refused query's submitted SQL, Agent-written query says one that passes "becomes exactly one Statement", and Typed tool says "otherwise one or more". D-089 keeps the submitted SQL of every unsent query, refused or ended before sending.
Consequence: the slice-spec for D-167's record cap would leave this case out or decide it again, and the system-spec re-gate would read its own field as wider than the term.
For the fix: name every unsent query in Audit record and Redaction, and allow zero Statements when a call ends in a Database error before anything is sent.

### nit — Allow-list and Visible object do not say that system schemas are excluded
Evidence: D-075 and D-077 keep them off the Allow-list, granted or not.

### nit — Cut-short result says "reached the Row limit"; the Server means more rows matched
Evidence: a result of exactly the limit is complete and is not flagged.

### nit — Audit record does not say an over-long record is cut
Evidence: the longest strings are cut, then a Change tool's last rows, and the record is marked (D-200, D-202).

### nit — Redaction's Source line omits D-028
Evidence: the definition cites it; gate 3 recorded the same.

Verdict: fail (1 blocker, 1 gap, 4 nits)

Amendment, 2026-12-30, directed by the product owner ("yes, fix all six, widen Q-058, and re-run the critique").

- Sign-in → a removed account lasts only to the end of the current lifetime, at most 24 hours; the 30 days are for people still in the provider (D-024, D-051, D-058, D-071).
- Unsent SQL → Audit record, Redaction and Agent-written query name every query that was not sent (D-089); Typed tool and Change tool allow for a call that fails before anything is sent (D-090).
- Nits → system schemas are excluded from Allow-list and Visible object; Cut-short result means more rows matched than the limit; Audit record says a long record is cut; Redaction's Source line is complete.

## Critique findings — domain, 2026-12-30

Critique in fresh context. All six findings of the previous round are resolved. The nits are recorded, not fixed; the decisions named already settle each one.

### nit — Change tool's Source line omits D-196
Evidence: the rule of one Statement per row, at most 100 rows, all committed together or none, is D-196's.

### nit — Server statement does not mention planning an Agent-written query
Evidence: the Query check's plan step sends the query's text to be planned, not run (ADR-005), and may then refuse it; D-082 treats such a query as not sent.

### nit — Deployment "refuses every Tool call until Sign-in is configured"
Evidence: a call with no Sign-in is not a Tool call (D-044). "Refuses every call", as D-017 puts it, would agree.

Verdict: pass (0 blockers, 0 gaps, 3 nits)
