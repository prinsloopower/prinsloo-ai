# Journeys — sql-mcp-server

Four people appear here, as the domain model defines them: the **operator**, the
**database administrator**, **business staff** (each a staff member), and the
**security reviewer**. The admin of the AI tool's workspace appears only where staff
need a setting changed there.

## J-001 — Getting the server running in the operator's cloud
Traces: R-001, R-002, R-003, R-008, R-009, R-013
Trigger: business staff keep asking for AI access to the company database, and the operator has been told to find something a reviewer could approve.
Resolution: the server is deployed in the operator's existing cloud, connected to the database, reachable, limited to what the database account is granted and any boundary the operator chose, and refusing every call until sign-in is set up (D-017).

1. They find the project and check, before investing time, that their database and cloud are a supported pairing: PostgreSQL hosted on Supabase, served from Cloudflare (D-063), or Azure SQL Database, served from Azure (D-120). They also check that staff use Claude or ChatGPT, the supported AI tools (D-043), and that the audit retention each cloud offers meets their policy (D-052).
2. They create a database account for the server and decide what to grant it; the account caps what any tier can do. On PostgreSQL they are told the deployment's tier will hold even if the account can do more, so they grant what the highest tier they expect to use will need, and no more. On MS SQL Server the deployment refuses an account that holds more than its current tier needs, so they grant for the tier they are about to deploy and leave the rest until they raise it (D-171, J-009). On both, its SELECT grants are also the Allow-list (D-074), so the database administrator decides what the agent can see in the same place.
3. They decide whether to set a boundary on top of the grants: which schemas and tables could ever be visible, leaving out anything no one should reach through an agent. With none set, the grants alone decide (D-075).
4. They decide whether their organisation will accept a public endpoint protected by sign-in, which hosted AI tools need in order to reach the server (D-018). Keeping it inside the organisation's network is deferred to a later iteration (D-064).
5. They run the project's setup command for their cloud, answering its questions (D-102, D-177); with no tier set, the server runs read-only (D-019). On Azure they first approve a plan of every change, and choose whether Claude drives the command. If it does, the names of their tables and columns go to Anthropic, unless they type in the tables themselves (D-179).
6. They check the server is up and can reach the database, see that a call made without signing in is refused, and note how long it took. On Azure the same command can also have registered sign-in (D-178), which J-002 otherwise covers.

Exits:
- Their pairing is not supported: the wrong cloud for their engine (for example MS SQL Server on Cloudflare, D-063), or a database hosted elsewhere, such as PostgreSQL outside Supabase or SQL Server on their own machines (D-063, D-120); they stop at step 1 and look for another product.
- Their staff use another AI tool, such as Copilot, which is deferred (D-043); they wait for it to be supported, or stop.
- Their policy needs audit records kept longer than Cloudflare's fixed window, which nobody can lengthen (D-052); they stop.
- Unsure what to grant, they reuse an existing all-reading account "for now"; the server refuses to serve with it (R-003), and they must create a dedicated account after all.
- On MS SQL Server, they grant ahead for a tier they plan to use later; the health check at step 6 reports the database account as unsafe (D-077, D-171), and they either have the extra grants revoked or, not seeing the cause, ask for outside help.
- The docs assume a tool, permission or network route they do not have; they stall past the hour, ask for outside help, or abandon.
- The database is on a supported host, but the cloud cannot reach it (its firewall or network rules); they cannot fix this alone and park the project behind a network change request.
- Their organisation will not allow a public endpoint with database access; with private deployments deferred (D-064), they stop.

Depends on: a database on Supabase or Azure SQL Database (D-063, D-120); a cloud account with rights to deploy; a network path from that cloud to the database; permission to expose a public HTTPS endpoint; the ability to create a database account and grant it rights; knowing the schema well enough to draw a boundary.

## J-002 — Requiring staff to sign in before anyone can use the server
Traces: R-009, R-017
Trigger: the server is up but refusing every call (J-001), and staff are waiting to use it.
Resolution: anyone the organisation's identity provider authenticates can call the server (D-015), and each call is attributed to a person.

1. They register the server with the organisation's identity provider so staff can sign in with their existing accounts, or on Azure let the setup command do it (D-178).
2. Because every account the provider authenticates will get in — guests and external accounts included — they decide whether the provider's own membership is tight enough, and remove or restrict accounts there if not. Someone removed later keeps access until their current sign-in expires (D-024).
3. They give the server the identity-provider settings, where the setup command has not already.
4. They try a call without signing in and see it refused, then add the server to their own Claude or ChatGPT, sign in with their work account and see it accepted under their name.
5. They give staff the server's address, and check whether the AI tool's workspace lets each person add it as a connector or an admin must allow that first (D-210).

Exits:
- Their identity provider does not offer the OpenID Connect discovery the server needs (D-048); they cannot proceed and stop.
- They lack admin rights in the identity provider; they wait on another team, sometimes for weeks.
- The provider holds guest or contractor accounts they cannot remove; they go ahead anyway, and a reviewer later objects (J-007), or they stop.
- Their staff's AI tool cannot complete sign-in against this provider, which only Entra ID has been tested for (D-073, Q-019); they try the other of Claude and ChatGPT, or pause the rollout.
- The AI tool's workspace does not allow custom connectors, and its admin will not change that; they move staff to the other of Claude and ChatGPT, or drop the rollout.

Depends on: someone with rights to register an application in, and manage accounts of, the organisation's identity provider; staff use Claude or ChatGPT (D-043), and it can complete sign-in against that provider (Q-019); the AI tool's workspace allows custom connectors, or its admin will allow them.

## J-003 — Making data available to the agent across the organisation
Traces: R-003, R-017
Trigger: staff ask the database administrator to let the agent answer questions about a set of tables (for example, sales orders and customers).
Resolution: those tables and columns are visible to every staff member's agent, on every AI tool, without the server being redeployed or anyone reconnecting.

1. The database administrator checks the requested tables fall inside the operator's boundary, if one is set.
2. They decide which tables and which columns to grant, often leaving out columns (salary, personal details) that staff did not mention but the agent would otherwise see.
3. They grant SELECT on those tables or columns to the server's Database account, in the database, with the tools they already use.
4. A staff member confirms their agent can now see the tables.

Exits:
- A requested table lies outside the boundary. The database administrator asks the operator to widen it, which needs a redeploy, and staff wait or give up.
- The database administrator grants a whole table where they meant only some columns, and the agent sees more than intended. Nothing in the server can tell a grant made by mistake from one made on purpose; once someone notices, they narrow the grant and ask the operator what was read in the meantime (J-008).
- The Database account was created with a role that reads everything or, on MS SQL Server, holds any grant its tier does not need (D-124, D-171). Every question gets the server's misconfigured reply (R-003), and the operator and database administrator must agree on a narrower account before anyone can use it.
- What staff asked for exists only as a view, and only tables can be made visible (D-035); the database administrator grants the tables behind it, exposing more than the view did, or tells staff it cannot be done.

Depends on: the database administrator can reach the operator; the Database account is dedicated to the server and holds no grant-bypassing role (D-074) and, on MS SQL Server, nothing beyond what its tier needs (D-171).

## J-004 — Business staff answer a question about their own data
Traces: R-003, R-004, R-006, R-012, R-015
Trigger: a manager needs a figure for a meeting this afternoon (for example, last quarter's revenue by region) and the analyst is busy.
Resolution: they have an answer they are willing to use without an analyst checking it.

1. They ask the question in their AI tool, in their own words.
2. The first time, they add the server to their AI tool as a connector, using the address the operator gave them, and sign in with their usual work account (D-210, J-002). They sign in again at least every 30 days (D-071).
3. The agent, helped by a semantic model if their organisation has written one (D-034), writes a query; the server checks it and runs it, or refuses it and the agent rephrases.
4. The agent answers, saying so if the result was cut short by the row limit.
5. They decide whether to trust the answer — the step this product is built for, made with no SQL knowledge and no view of the query.

Exits:
- Their AI tool's workspace does not let them add a connector; they ask its admin to allow it, and if the answer is no or slow, they take the question to the analyst.
- The agent's queries keep being refused (D-013); after a few rephrasings it gives up, and they file a request with the analyst after all.
- The database had paused and is waking; the agent passes on that they should wait a minute (D-183), and they ask again, or take it for a fault and go to the analyst.
- The data they need is not on the allow-list; the agent says it cannot find it, and they do not know whom to ask.
- The result was cut short; they cannot tell whether the figure is a total or a partial one, and ask the analyst to check.
- The figure does not match what they expected; with no way to judge it, they ask the analyst — R-012 unmet for this question.
- The figure looks plausible but is wrong (wrong join, wrong date range, wrong definition of revenue); they use it in the meeting, and the error surfaces later, if at all — R-012 unmet without anyone noticing.

Depends on: they use Claude or ChatGPT (D-043); their AI tool can reach the server's public endpoint (D-018) and complete sign-in (Q-019); its workspace allows custom connectors; they have the server's address from the operator; they have a work account in the organisation's identity provider; their AI tool relays the server's cut-short notice to them, which the server cannot guarantee.

## J-005 — Business staff change a record through the agent
Traces: R-004, R-005, R-007, R-008
Trigger: an ops person spots a wrong value (for example, an order marked open that shipped last week) and wants it fixed without raising a ticket.
Resolution: the record is corrected.

1. They tell the agent what is wrong and what it should be.
2. The agent uses a typed tool to make the change on a table it can see.
3. They check the agent's account of what it changed — the judgement point, since a wrong change is worse than none.
4. They confirm the record now reads correctly.

Exits:
- The deployment is read-only; the agent says it cannot make the change — on PostgreSQL, even where the database account could — and they go back to the ticket queue.
- The database account lacks the grant the tier needs; the change fails, and, unable to tell whether to blame the agent or the system, they raise a ticket after all.
- The agent changes the wrong record, the wrong field, or more rows than they meant, and they notice at step 3 or 4. The product offers no undo (D-016); they ask whoever looks after the database to restore it from backup or correct it by hand, using the audit record (J-008) to say what happened, and stop trusting the agent with changes.
- The table is not visible to the agent; the refusal gives no hint why, and they give up.
- The table has no key the tool can use: it has no primary key, or the database administrator left one of the key's columns out of the grants (J-003). They raise a ticket, or ask for the column to be granted.
- They cannot tell exactly what the agent is about to change and stop before it acts. The server holds no approval step (D-032), so whether they are asked first depends on their AI tool.

Depends on: their AI tool is connected (J-004); the database account the operator created has the grants the tier needs (D-004); the target table has a primary key, and the agent can see every column of it (D-196).

## J-006 — Creating a new table in a conversation
Traces: R-005, R-007, R-016
Not built this iteration: creating a table is deferred to a later one (D-169).
Trigger: a member of business staff on a full-tier deployment needs somewhere to hold data for a new piece of work (for example, a list of accounts to follow up).
Resolution: the table exists, they use it for the rest of the conversation, and the database administrator takes it over and grants it so it stays visible (D-076).

1. They ask the agent to create the table.
2. The agent creates it with a typed tool and passes on the message that it needs granting before anyone else can see it.
3. They load and query it in the same conversation.
4. They ask the database administrator to take it over and grant it.

Exits:
- The database account lacks create rights; the create fails, and they abandon the idea or ask the operator.
- They miss the message, or their AI tool does not show it; next day, in a new conversation, the table is invisible, and they create it again under another name.
- The database administrator does not act; after chasing once or twice, they stop using the table and keep the data in a spreadsheet instead, leaving an orphan no one's agent can see.
- They ask for it somewhere outside the boundary; the create is refused (D-031), and they either have the agent create it inside the boundary or keep the data in a spreadsheet.
- The agent stops passing back what ties the table to this conversation (D-048); they find the table missing mid-task and create it again.

Depends on: the database account has create rights (D-004); their AI tool shows the server's message; a database administrator they can reach.

## J-007 — A security reviewer decides whether to approve a deployment
Traces: R-003, R-004, R-009, R-010, R-011, R-014, R-017
Trigger: the operator asks for approval to connect staff AI tools to a production database.
Resolution: the reviewer approves the deployment, or rejects it with reasons the operator can act on.

1. They work through the project's security material, looking for the four answers R-014 names.
2. They compare it with the deployment's actual settings: tier, boundary, redaction, identity provider, the public endpoint and, on Cloudflare above read-only, the Workers plan (D-203).
3. They weigh what the server enforces against what depends on the organisation (that visibility is only as narrow as the database grants, request text logged as received, a removed person's access lasting until their sign-in expires).
4. Where they want a tighter setting (redaction on, a lower tier), they ask the operator to change it and check again.
5. They decide.

The material this journey reads describes features delivered by every other journey; it is grown with each of them (D-014), and this journey verifies the whole.

Exits:
- The material does not answer one of their questions; they reject, and the operator cannot tell what to fix.
- They find the Database account granted more than the organisation intended; they reject until the database administrator narrows it.
- They will not accept a public endpoint with database access behind it; with private deployments deferred (D-064), they reject.
- They will not accept query results passing to the AI tool's provider, outside the organisation, which the project discloses and does not prevent (D-036); they reject regardless of how well the server itself behaves.
- They need a stated retention period (D-052). On Azure they hold approval until the operator sets one; on Cloudflare the window is fixed, and if it is too short they reject.
- They need a mapping to a framework, which the project does not offer (D-055); they do the mapping themselves, or reject.

Depends on: the reviewer can see the deployment's configuration, not only the project's docs.

## J-008 — Tracing who asked for a query
Traces: R-010, R-011
Trigger: something unexpected shows up (a changed record, a question about who looked at customer data), and the operator needs to know who asked for it — often at a security reviewer's request.
Resolution: they find the audit record naming the person, the request and the SQL.

1. They search the host's logs for the time and object involved.
2. They find the record; a signed-in person's refused attempts are there too. Calls made without signing in leave none (D-044).
3. They judge whether the logged request matches what the person says they asked, and report back.

Exits:
- The logged request is the agent's paraphrase and the person disputes it (D-048); they report the trail as inconclusive and fall back on the person's own account.
- Redaction removed the values that would show which rows were touched; they turn to the database's own change history or backups to estimate the impact, or report it as unknown.
- The records have already rotated away (D-052); they report that nothing can be found. On Azure they lengthen the retention for next time; on Cloudflare they cannot, and go back to the reviewer with that.
- On Azure, a very long record was split and their search misses it, until the cap D-167 decided on is built; they report nothing found, or search again for the pieces.

Depends on: the operator's access to the host's logs; records kept long enough to be found.

## J-009 — Letting staff change data
Traces: R-007, R-008, R-017
Trigger: ops staff keep raising tickets for small record fixes and ask whether the agent could make them instead; the deployment is read-only.
Resolution: the deployment runs at the tier staff need, and nothing above it.

1. The operator works out which tier the requested changes need: read-write, or read-write-and-delete. Full adds nothing more until creating a table ships (D-170).
2. On Cloudflare, they decide whether the change is worth the paid Workers plan, which every tier above read-only needs so that no change goes unrecorded (D-202).
3. With the database administrator, they raise the tier and widen the database account's grants only as far as it needs. On MS SQL Server the tier goes first and the grants after, because an account that holds more than its tier needs is refused (D-171); on PostgreSQL either order works.
4. They confirm that a change allowed by the new tier works and, at read-write, that a delete is refused. Above read-write-and-delete there is nothing to refuse yet (D-170).

Exits:
- On MS SQL Server, the grants are widened first; the server answers every tool call as misconfigured, questions included, and staff are cut off until they finish raising the tier or have the grants revoked.
- On Cloudflare, they decide against the paid plan; they stay read-only, and staff stay with tickets.
- On Cloudflare, they raise the tier without the paid plan, which the server cannot detect (D-202); a change is later found with no audit record, and they lower the tier or pay for the plan.
- On Azure, they later rerun setup and approve a plan that takes the new grants away again (Q-058); staff's changes start failing, and the database administrator has to grant them again.
- They pick the highest tier to stop the requests, and later fail review (J-007).
- The organisation will not widen the database account's grants; they stay read-only, and staff stay with tickets.
- They cannot tell which tier a request needs (is "archive" a write or a delete?) and pause.

Depends on: someone who can change the database account's grants; rights to redeploy; on Cloudflare, the paid Workers plan (D-202).

## Critique findings

Gate 1, 2026-10-10, critique in fresh context. Verdict: fail (1 blocker, 6 gaps).

- **blocker — R-008 is cited but no journey exercises it.** J-002's steps never show a database account with more grants than the tier; J-005's dependency points at the opposite case (D-004). The judgement R-008 answers is J-001 step 2, which does not trace it.
- **gap — J-004 lacks its most common failure:** a plausible but wrong answer the person uses without noticing.
- **gap — J-007 lacks the most common rejection reason:** result rows leaving the organisation for the AI tool's provider.
- **gap — J-002 cannot be one vertical slice.** It bundles sign-in, tier, boundary, redaction and row limit, whose effects only show in other journeys.
- **gap — J-007 cuts across every journey;** the slicing phase would make reviewer material a final docs-only slice never checked per slice.
- **gap — unstated dependencies:** J-003 (admin needs a view of names inside the boundary), J-004 (the client must relay the truncation notice), J-006 (DDL grants; client shows the allow-list message; no exit for a refused create), J-005 (target rows need a key).
- **gap — J-008 introduces "an auditor",** not one of the four people named.

Revision 2, 2026-10-10:

- R-008 → J-001 step 2 now carries the grant decision and traces R-008, with an exit for reusing an over-privileged account; J-005's first exit now shows a read-only tier holding against an account that could write; new J-009 exercises raising the tier against the account's grants. R-008 removed from J-002.
- J-004 → exit added for a plausible wrong answer used unnoticed.
- J-007 → exit added for results passing to the AI provider; Q-018 raised.
- J-002 → narrowed to sign-in. The boundary moves to deployment (J-001 step 3); the tier to new J-009; redaction to the reviewer's requests (J-007 step 4); the row limit to a J-004 dependency.
- J-007 cross-cutting → recorded that reviewer material grows with each journey's slice (D-014); J-007 verifies the whole.
- Dependencies → added to J-003 (Q-017), J-004, J-005 and J-006, with a refused-create exit in J-006.
- Auditor → removed; J-008 is the operator, often at a security reviewer's request.

Gate 2, 2026-10-10, critique in fresh context. Verdict: fail (1 blocker, 3 gaps, 3 nits). All gate-1 findings confirmed resolved.

- **blocker — J-002 has no decision point, so nothing settles who counts as staff.** All identity-provider accounts, one group, or excluding guests and contractors? Architecture would accept any authenticated account by default.
- **gap — the AI tool's ability to complete OAuth sign-in to a remote server is not a dependency** (J-002, J-004). Enterprise providers may not support what MCP clients expect (e.g. dynamic client registration).
- **gap — J-005 lacks the agent making the wrong change, noticed afterwards.** Nothing decides whether a typed update is limited to one row or reports the previous value for undo.
- **gap — J-001 resolves to a reachable server before J-002 requires sign-in;** nothing says the server refuses calls until identity settings exist, so a first slice could expose an unauthenticated server.
- **nit — J-008 exits stop at a condition, not an action.** **nit — J-005 exit 2 has no action.** **nit — "analyst" names two different people** (J-004's SQL-capable analyst vs J-006's actor).
Revision 3, 2026-10-10. Rework reached two; the router took the two product decisions to the owner (interview answers 25–26) and recorded them as D-015 and D-016, leaving the gated discovery document unchanged.

- Who counts as staff → anyone the identity provider authenticates (D-015). J-002 step 2 is now the operator's judgement on whether the provider's own membership is tight enough, with an exit for guest accounts they cannot remove.
- Client sign-in → J-002 and J-004 now depend on the AI tool completing sign-in; Q-019 raised, blocking architecture.
- Wrong change → J-005 exit added: no undo in the product (D-016); recovery by backup or hand correction using the audit record.
- Unauthenticated window → the server refuses every call until sign-in is configured (D-017); J-001's resolution and step 5 show it, and J-001 now traces R-009.
- Nits → J-008 and J-005 exits now end in an action; J-006's actor is "a member of business staff", leaving "the analyst" to mean the SQL-capable person who fields requests.
Gate 3, 2026-10-10, critique in fresh context. Verdict: hold (0 blockers, 2 gaps, 1 nit). All gate-2 findings confirmed resolved.

- **gap — nothing says the server must be reachable from the AI tool's provider.** Hosted AI tools call remote servers from the vendor's infrastructure, which needs a public endpoint; no journey has the exit where the organisation refuses to expose one. Architecture could pick a private-only topology that every hosted tool fails against.
- **gap — the default permission tier is decided by omission.** J-001 never sets a tier; J-009 assumes read-only; no D-### records a default.
- **nit — J-006's orphaned-table exit ends in an outcome, not an action.**
Hold resolved by the product owner, 2026-10-10 (interview answers 27–28):

- Reachability → public by default, private also supported (D-018). J-001 step 4 is the operator's choice, with an exit for organisations that refuse a public endpoint; J-004 depends on the AI tool reaching the server; J-007 weighs the endpoint, with a reject-public exit.
- Default tier → read-only when unset (D-019), shown in J-001 step 5; J-009's trigger now follows from it.
- Nit → J-006's orphaned-table exit now ends in what the staff member does.

Amendment, 2026-10-20 (D-074): J-003 now follows the database administrator granting tables in the database. The client-configuration exits are gone, replaced by two new ones: a grant made too wide, and an all-reading account. J-006 and J-007 refer to grants instead of an allow-list in AI tool configuration.

## Critique findings — journeys, 2026-12-29

Gate after D-209's migration, critique in fresh context. The findings of gates 1 to 3 remain resolved. The blocker and the first and third gaps come from decisions made after this document was last edited.

### blocker — J-001 and J-009 tell the operator to widen grants before the tier, which MS SQL Server refuses
Evidence: J-001 step 2, "so they grant what the highest tier they expect to use will need", after which step 5 deploys read-only; J-009 step 2 widens the grants and step 3 changes the tier. D-171: on MS SQL Server each tier refuses an account holding more than the tier needs, so the order is redeploy, then grant. An operator who follows either journey there gets a Deployment that answers 503 to every Tool call. J-005's first exit cannot occur on MS SQL Server, and J-003's last exit names only an all-reading role, where any grant off the tier's list stops the Deployment (D-122, D-124). Q-052 covers J-009's order only; nothing covers J-001 step 2.
Consequence: a slice-spec for Q-058, or for any later deployment slice tracing J-001, would build granting for the highest tier up front into setup and its guide.
For the fix: keep the PostgreSQL wording, which is what exercises R-008; add the difference per Engine, and an exit for the 503.

### gap — J-006 describes a table created outside the Boundary, which D-031 made impossible
Evidence: J-006 exit 4, "They created it outside the boundary (Q-013); no grant can ever make it visible". D-031 makes such a create a Refusal. What the person does when it is refused is not written.
Consequence: the slice-spec for the deferred create-table work (D-169) will design for an orphan that cannot exist, and invent what follows the Refusal.

### gap — no journey or dependency says who connects the AI tool to the Deployment
Evidence: J-002 goes from identity-provider settings to signing in, and J-004 step 2 starts at "The first time, they sign in". Neither "Depends on" line mentions adding the Deployment as a connector. deploy/cloudflare/staff.md has each Staff member add it; docs/architecture/overview.md gives the connector URL to each AI tool's workspace admin. No exit covers a workspace that blocks custom connectors.
Consequence: architecture and the guides each choose an owner for this step, and already differ, so a rollout can pass J-001 and J-002 and leave staff unable to connect.

### gap — J-005 and J-009 omit dependencies that confirmed decisions put on changing data
Evidence: J-009 depends only on "someone who can change the database account's grants"; D-202 adds that a tier above read-only on Cloudflare needs Workers Paid. J-005 asks for "a key that identifies one row"; D-196 requires the primary key, with every column of it Visible.
Consequence: a later slice-spec working from these journeys treats raising the tier as free of the hosting plan, and any unique key as enough.

### nit — deferred scope and answered questions still read as current or open
Evidence: private Deployments are offered as a live choice (J-001, J-004, J-007), though D-064 defers them; J-006 and J-009 treat the full tier as adding something (D-169, D-170); Q-001, Q-006, Q-010, Q-013, Q-014, Q-016 and Q-018 are cited as if open, and all are answered.

### nit — names the domain model rejects
Evidence: "the self-hosting engineer" and "the person asking" (introduction), "database engine" (J-001 step 1), "clients" for AI tools (J-001).

Verdict: fail (1 blocker, 3 gaps, 2 nits)

Revision 4, 2026-12-29. The product owner settled who adds the connector ("go with your recommendation", D-210); the rest follows decisions already on the record.

- Grant order → J-001 step 2, J-003, J-005 exit 1 and J-009 step 3 now differ per Engine (D-171), with an exit for the misconfigured reply in J-001 and J-009. PostgreSQL's wording still exercises R-008. This answers Q-052.
- Outside the Boundary → J-006's exit is now the refused create (D-031).
- Connecting the AI tool → J-002 step 5 and J-004 step 2, with exits and dependencies for a workspace that blocks custom connectors (D-210). Q-060 raised for the architecture overview.
- Changing data → J-005 depends on a primary key the Agent can see whole (D-196); J-009 on Workers Paid (D-202).
- Nits → private Deployments, creating a table and the full tier are marked deferred (D-064, D-169, D-170); answered questions now cite their decisions; rejected names removed.

## Critique findings — journeys, 2026-12-29 (re-gate after revision 4)

Critique in fresh context. All six findings of the previous round are resolved.

### gap — J-001 does not say which database hosts are supported, so an unsupported operator passes step 1
Evidence: J-001 step 1 gives a supported pairing as "PostgreSQL served from Cloudflare, or MS SQL Server served from Azure (D-063)". D-063 supports PostgreSQL on Supabase only, and D-120 narrows MS SQL Server to Azure SQL Database. Exit 1 covers only a wrong cloud and engine combination, and "Depends on" asks only for a network path. Exit 5 has an operator with a private-network database wait on a network change that cannot make an unsupported host supported. This predates revision 4.
Consequence: the prd phase takes its supported scope from here, and a slice-spec tracing J-001 would check cloud and engine alone, or invent what happens to an operator whose database is elsewhere.
For the fix: name the two hosts in step 1, widen exit 1, add the host to "Depends on", and limit exit 5 to supported hosts.

### nit — J-001 exit 3 puts the misconfigured reply where the operator cannot yet see it
Evidence: exit 3, "the server answers every tool call as misconfigured (D-171)"; J-001 ends with every call refused for want of sign-in (D-017). The signal at that point is /healthz reporting the database unsafe (D-077).

### nit — J-009 step 2 asks for a decision but has no exit for "no"
Evidence: "they decide whether the change is worth the paid Workers plan". Nothing covers declining, or raising the tier on Workers Free anyway, which the server cannot detect (D-202).

### nit — J-009 step 4 cannot be done at read-write-and-delete
Evidence: "one above it is refused", while step 1 says full adds nothing more yet (D-170).

Verdict: hold (0 blockers, 1 gap, 3 nits)

Revision 5, 2026-12-29. The product owner directed all four fixes ("yes, fix all four and re-run the critique"); each follows a decision already on the record.

- Database hosts → J-001 step 1, exit 1 and its dependencies name Supabase and Azure SQL Database (D-063, D-120); the network exit covers supported hosts only. Q-061 raised for the PRD's scope line.
- Misconfigured reply → J-001's exit now shows the health check, the signal available before sign-in is set up (D-077).
- Paid plan → J-009 gains an exit for declining it, and one for raising the tier without it (D-202).
- Refused change → J-009 step 4 asks for a refused delete at read-write only (D-170).

## Critique findings — journeys, 2026-12-29 (re-gate after revision 5)

Critique in fresh context. All four findings of the previous round are resolved. Neither gap below comes from revision 5; earlier rounds missed them.

### gap — no journey says that only Claude and ChatGPT are supported AI tools
Evidence: D-043 supports Claude and ChatGPT and defers other AI tools; the journeys never cite it. J-002 and J-004 depend only on an AI tool that can reach the server and complete sign-in, J-002's exits send people to "another tool" without saying which qualify, and J-001 step 1 does not check the AI tool.
Consequence: a slice-spec or guide tracing J-002 or J-004 would treat any tool that can sign in as supported, and the PRD's re-gate would read an input that contradicts its Scope.
For the fix: name the two tools in J-001 step 1 or J-002, and in the "Depends on" lines of J-002 and J-004; add an exit for an organisation whose tool is neither.

### gap — J-007 and J-008 treat retention as something the operator can always set, which is untrue on Cloudflare
Evidence: J-007's last exit holds approval "until the operator supplies one", and J-008's last exit raises retention "with whoever runs the host". On Cloudflare, Workers Logs' window is fixed (D-052); the Security material gives it as 7 days, which the Operator cannot lengthen.
Consequence: a slice-spec tracing J-007 or J-008 would treat retention as a setting on both pairings, and leave the PostgreSQL pairing's reviewer waiting for something nobody can provide.
For the fix: split J-007's exit by cloud, make J-008's match, and consider an exit in J-001 for an operator whose policy needs longer.

### nit — J-007 step 2 omits the Workers plan from the settings the reviewer compares
Evidence: "tier, boundary, redaction, identity provider, and the public endpoint"; D-203 has the reviewer check the plan above read-only on Cloudflare.

### nit — J-004 lists a dependency that always holds
Evidence: "the operator has set a row limit"; the Row limit has a default when unset (D-058).

Verdict: hold (0 blockers, 2 gaps, 2 nits)

Revision 6, 2026-12-29. The product owner asked for the four findings to be fixed and the whole decision register, D-001 to D-210, checked against the journeys ("yes, check the whole register and re-run the critique").

- Supported AI tools → J-001 step 1 and an exit; J-002, J-004 and J-005 dependencies; J-002's exits name the two tools (D-043).
- Retention → checked in J-001 step 1, with an exit; J-007 and J-008 exits differ by cloud (D-052).
- Nits → J-007 step 2 names the Workers plan (D-203); J-004 no longer lists the row limit (D-058).
- From the register: the boundary is optional (D-075); the setup command, and Claude driving it on Azure (D-102, D-177 to D-179); access after removal, and signing in again (D-024, D-071); views cannot be made visible (D-035); who writes a semantic model (D-034); a paused database (D-183); calls without sign-in leave no record (D-044); long records on Azure (D-167); setup revoking write grants (Q-058).
- Every other decision either already agrees with the journeys, is superseded, or settles something no journey describes.

## Critique findings — journeys, 2026-12-29 (re-gate after revision 6)

Critique in fresh context. All four findings of the previous round are resolved, and no human decision was found that the journeys contradict. The nits are recorded, not fixed.

### nit — J-001 has the operator make the database account that the setup command makes
Evidence: step 2 creates the account before step 5's setup command. Setup makes it, or prints the SQL that does, so exits 4 and 5 are normally caught during setup rather than by the server.

### nit — J-003 does not say that a later setup run on Azure undoes grants made directly in the database
Evidence: J-003 step 3 and exit 2 change grants in the database. A later apply brings SELECT back to setup's saved table list, so it can revoke a direct grant and restore one taken back. J-009 has this exit for write grants only (Q-058).

### nit — J-007's Azure retention exit describes a state that setup does not allow
Evidence: "until the operator sets one". Retention has no default and must be given (D-052), so the real case is a period that does not meet the reviewer's policy.

### nit — J-007 step 2 has the reviewer check the Workers plan only above read-only
Evidence: the Security material asks for the plan at any tier, because the Free plan can lose Audit records on a busy day.

Verdict: pass (0 blockers, 0 gaps, 4 nits)
