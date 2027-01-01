## D-001 — Agent-written reads over visible objects are always available; the server does not hold semantic models
Decided by: human | Date: 2026-10-10 | Phase: discovery
Rationale: product owner, interview answer 11 ("free reads always on"). Semantic models live with the agent as skills and only improve the queries it writes. Supports R-006. Replaces this phase's first-draft assumption that free reads require a semantic model.
Alternatives rejected: server registers the semantic model and gates free reads on it; operator switch for free reads.

## D-002 — Sign-in uses OAuth, as the brief requires
Decided by: human | Date: 2026-10-10 | Phase: discovery
Rationale: the product owner's brief names "Authentication via OAuth". Discovery states the need (R-009); this records the mechanism as a constraint the architecture phase inherits rather than chooses.
Alternatives rejected: none considered; set by the product owner.

## D-003 — Agent-written reads are bounded by a row limit the operator sets on the server; no time or concurrency limits
Decided by: human | Date: 2026-10-10 | Phase: discovery
Rationale: product owner, interview answers 16 ("Row limits, configurable") and 21 (server only). Supports R-015. Replaces this phase's earlier assumption of a row limit plus a time limit.
Alternatives rejected: server maximum that a client may lower; client-set limit; time and concurrency limits (not asked for).

## D-004 — The effective permission is the stricter of the deployment setting and the database account's grants
Decided by: human | Date: 2026-10-10 | Confirmed: proposed by model, confirmed by the product owner at the discovery gate | Phase: discovery
Rationale: the server can refuse an operation the account allows, but cannot perform one the database refuses. "Override" in the brief is read as "restricts", not "elevates". Supports R-008.
Alternatives rejected: the server running with elevated credentials to grant what the configured account lacks (contradicts least privilege, and a reviewer would not sign it off).

## D-005 — Hidden objects stay hidden in error messages too
Decided by: human | Date: 2026-10-10 | Confirmed: proposed by model, confirmed by the product owner at the discovery gate | Phase: discovery
Rationale: a database error naming a hidden table or column exposes the schema just as a result would. Supports R-003.
Alternatives rejected: passing database errors through unchanged (leaks object names).

## D-006 — Audit records stay on the host, in the hosting environment's own logging
Decided by: human | Date: 2026-10-10 | Phase: discovery
Rationale: the brief says requests and queries are logged "on the cloud container where the MCP is hosted", and the owner confirmed "Log exports stay on the host" (answer 13). Discovery states the need (R-010); this records the placement as a constraint the architecture phase inherits.
Alternatives rejected: shipping records to a SIEM or external log store (owner, answer 13).

## D-007 — Literal values in logged SQL are redacted unless the operator turns redaction off
Decided by: human | Date: 2026-10-10 | Confirmed: proposed by model, confirmed by the product owner at the discovery gate | Phase: discovery
Rationale: the owner made redaction an operator setting (answer 9) but named no default. Redacting by default means an unconfigured deployment keeps copied values out of logged SQL (request text is logged as received, per answer 24), which is the posture a security reviewer (R-014) expects. Supports R-011.
Alternatives rejected: exact SQL by default (an operator who never reads the setting logs customer data).

## D-008 — On a runtime with no container, "the container" means that platform's own log facility
Decided by: human | Date: 2026-10-10 | Confirmed: proposed by model, confirmed by the product owner at the discovery gate | Phase: discovery
Rationale: the brief assumes a container; a Cloudflare deployment (R-001) may not run in one. Reading D-006 as "the hosting platform's own logs" keeps Cloudflare viable without sending records off the host. Supports R-001 and R-010.
Alternatives rejected: requiring a container runtime on Cloudflare (narrows R-001 before architecture weighs it); dropping Cloudflare log support.

## D-009 — The server treats the client allow-list as untrusted input that can only narrow its own boundary
Decided by: human | Date: 2026-10-10 | Confirmed: proposed by model, confirmed by the product owner at the discovery gate | Phase: discovery
Rationale: the owner put the allow-list in admin-managed client configuration (answers 19, 20), but the server cannot tell an admin-pushed configuration from one a user edited. Enforcing only the server boundary as a security control, and applying the client list as a further restriction, means a tampered client config can expose nothing outside what the operator allowed. Supports R-003 and R-017.
Alternatives rejected: trusting the client list as admin-authored (a user who edits it widens visibility up to the SQL account's grants).

## D-010 — A result cut short by the row limit tells the agent it was cut short
Decided by: human | Date: 2026-10-10 | Confirmed: proposed by model, confirmed by the product owner at the discovery gate | Phase: discovery
Rationale: an agent that cannot tell a truncated result from a complete one will report wrong totals and counts, which R-012 rules out. Supports R-015.
Alternatives rejected: silent truncation; refusing the query outright (conflicts with R-006).

## D-011 — The allow-list is kept in admin-managed client configuration, not on the server
Decided by: human | Date: 2026-10-10 | Phase: discovery
Rationale: product owner, interview answers 18–20 — so that new objects can be made visible without redeploying the server, with an organisation admin pushing the configuration and end users unable to edit it. Discovery states the need (R-003, R-017); this records the placement as a constraint the architecture phase inherits.
Alternatives rejected: allow-list entirely on the server (needs a redeploy to change); allow-list in each user's own client config (users could edit it); server-held allow-list editable live by an admin (offered, not chosen).

## D-012 — With no allow-list or no boundary, the agent sees nothing
Decided by: human | Date: 2026-10-10 | Confirmed: proposed by model, confirmed by the product owner at the discovery gate | Phase: discovery
Rationale: a missing allow-list (a client without admin configuration, or one a user has stripped) or an unset boundary must not widen visibility; deny by default is the posture a security reviewer (R-014) expects. Objects created in the conversation (R-016) remain visible. Supports R-003.
Alternatives rejected: a missing allow-list means the whole boundary (any unconfigured client sees everything inside it); a missing boundary means everything the database account can see.

## D-013 — A SELECT the server cannot fully check is refused; predictability outranks freedom
Decided by: human | Date: 2026-10-10 | Confirmed: proposed by model, confirmed by the product owner at the discovery gate | Phase: discovery
Rationale: the brief's "must not … result in unpredictable database queries" is a hard constraint, while the freedom to write queries is "a certain degree". So where R-004 and R-006 conflict, R-004 wins. The refusal tells the agent its query was not accepted so it can rephrase in a form the checker supports. Which constructs are supported is an architecture decision. Supports R-004 and R-006.
Alternatives rejected: accept any syntactically valid SELECT and rely on the database account's grants (fails R-003 and R-004 whenever the checker cannot see which objects a query touches).

## D-014 — Reviewer material is written alongside each feature, not at the end
Decided by: human | Date: 2026-10-10 | Confirmed: proposed by model, confirmed by the product owner at the PRD gate, 2026-10-11 | Phase: journeys
Rationale: J-007 reads material describing every other journey's features. Writing it as one final documentation piece means it is never checked against R-014 while the features are fresh. Each slice adds its own section; J-007 verifies the whole. Supports R-014.
Alternatives rejected: a single documentation slice after all features ship.
## D-015 — Anyone the organisation's identity provider authenticates may call the server
Decided by: human | Date: 2026-10-10 | Phase: journeys
Rationale: product owner, interview answer 25 ("every account in the provider"), including guest and external accounts. Who can sign in is therefore governed in the identity provider, not in the server. Supports R-009; settles who counts as staff in J-002.
Alternatives rejected: operator-chosen groups; member accounts only, guests refused.

## D-016 — No safeguard against a wrong change beyond the permission tier
Decided by: human | Date: 2026-10-10 | Phase: journeys
Rationale: product owner, interview answer 26. Typed write and delete tools are not limited to one row and do not report previous values; recovery is the organisation's own backups and the audit record (R-010). Supports R-005, R-007; settles J-005's wrong-change exit.
Alternatives rejected: one row per update/delete; reporting the previous value for undo.

## D-017 — The server refuses every call until sign-in is configured
Decided by: human | Date: 2026-10-10 | Confirmed: proposed by model, confirmed by the product owner at the PRD gate, 2026-10-11 | Phase: journeys
Rationale: J-001 ends with a reachable server connected to a real database before J-002 sets up sign-in. R-009 forbids any tool running for a caller who has not signed in, so the gap between the two must be closed by refusal, not by trust. Same deny-by-default posture as D-012. Supports R-009.
Alternatives rejected: serve unauthenticated until configured (fails R-009 and exposes the database during setup).
## D-018 — Deployments are public by default; private-network deployments are also supported
Decided by: human | Date: 2026-10-10 | Phase: journeys
Rationale: product owner, interview answer 27. Hosted AI tools call the server from their vendor's infrastructure, which needs a public HTTPS endpoint protected by sign-in; organisations that will not expose one can deploy privately for clients inside their own network, accepting that hosted tools cannot reach it. Supports R-001, R-009, R-014.
Alternatives rejected: public only (excludes organisations that refuse a public endpoint); private only (excludes every hosted AI tool).

## D-019 — A deployment with no tier set runs read-only
Decided by: human | Date: 2026-10-10 | Phase: journeys
Rationale: product owner, interview answer 28. Matches the deny-by-default posture of D-012 and D-017; the operator raises the tier deliberately (J-009). Supports R-007, R-008.
Alternatives rejected: refusing to start until a tier is set (one more step inside the one-hour deploy, R-013).
## D-020 — If MS SQL Server cannot run on Cloudflare, that combination is dropped
Decided by: human | Date: 2026-10-10 | Phase: domain
Rationale: product owner, interview answer 29, answering Q-001. Architecture establishes whether MS SQL Server works on Cloudflare; if not, Cloudflare is supported for PostgreSQL only and MS SQL Server on AWS and Azure. Narrows R-001 and R-002 for that one combination; every other cloud and engine pairing stands.
Alternatives rejected: dropping Cloudflare entirely; requiring every engine on every cloud regardless of cost.
## D-021 — "The natural-language request" is split into Question and Request text
Decided by: human | Date: 2026-10-10 | Confirmed: proposed by model, confirmed by the product owner at the PRD gate, 2026-10-11 | Phase: domain
Rationale: discovery uses one phrase for what the Staff member typed and for what the Server logs, but the Server only ever sees the Agent's account of the question (Q-002). Building one field for both would let the audit record claim to hold the Staff member's own words. Supports R-010, R-011.
Alternatives rejected: one term "natural-language request" for both (conflates an unverifiable paraphrase with the original).

## D-022 — The person asking is named Staff member, though it includes guest accounts
Decided by: human | Date: 2026-10-10 | Confirmed: proposed by model, confirmed by the product owner at the PRD gate, 2026-10-11 | Phase: domain
Rationale: discovery and journeys say "business staff" and "staff member" throughout; D-015 admits any account the Identity provider authenticates. Keeping the upstream word, with the definition saying it names a role and not employment, avoids renaming every upstream reference. Supports R-009, R-012.
Alternatives rejected: "user" (also used for operators, admins and the Database account); a new coinage such as "asker" (appears nowhere upstream).

## D-023 — "Visible object" wins over "allowed object"
Decided by: human | Date: 2026-10-10 | Confirmed: proposed by model, confirmed by the product owner at the PRD gate, 2026-10-11 | Phase: domain
Rationale: discovery uses both. "Allowed" suggests only the Allow-list decides, but visibility also needs the Boundary and includes Created objects; "visible" names the outcome, not one of its inputs. Supports R-003, R-016.
Alternatives rejected: "allowed object" (conflates the Allow-list with the whole rule).
## D-024 — A Sign-in lasts as long as the Identity provider says
Decided by: human | Date: 2026-10-10 | Phase: domain
Rationale: product owner, interview answer 30. The Server sets no lifetime of its own; a Staff member removed in the Identity provider keeps access until what the provider issued expires. Consistent with D-015 (who may sign in is governed in the provider). Supports R-009.
Alternatives rejected: Server-imposed lifetime of about an hour; minutes-level revocation.

## D-025 — A resumed chat is the same Conversation
Decided by: human | Date: 2026-10-10 | Phase: domain
Rationale: product owner, interview answer 31. Created objects stay visible in a chat for as long as the chat exists, including when it is reopened later. Depends on the AI tool identifying the chat to the Server (Q-014). Supports R-016.
Alternatives rejected: visibility only for the live connection.

## D-026 — Server statements are not logged as a Tool call's Statements
Decided by: human | Date: 2026-10-10 | Confirmed: proposed by model, confirmed by the product owner at the PRD gate, 2026-10-11 | Phase: domain
Rationale: catalog lookups the Server makes to run a Query check or a Typed tool are its own work, not SQL requested on a Staff member's behalf; logging them as the Tool call's SQL would bury what the Staff member's request actually ran. Supports R-004, R-010.
Alternatives rejected: logging every Statement the Server issues during a Tool call in its Audit record.
## D-027 — A call refused for lack of Sign-in is still a Tool call, logged as "not signed in"
Decided by: human | Date: 2026-10-10 | Rejected: proposed by model, rejected by the product owner at the PRD gate, 2026-10-11; superseded by D-044 | Phase: domain
Rationale: R-010 requires every request, run or refused, to leave an audit record, and D-017 refuses every call until Sign-in is configured. Treating unsigned calls as outside "Tool call" would leave those attempts unlogged by omission; recording them with no Staff member and an explicit mark keeps the audit complete. Supports R-009, R-010.
Alternatives rejected: unsigned calls are not Tool calls and go unlogged; attributing them to a placeholder Staff member (would read as a real person in the audit).

## D-028 — Typed tool inputs in an Audit record follow the Redaction setting
Decided by: human | Date: 2026-10-10 | Confirmed: proposed by model, confirmed by the product owner at the PRD gate, 2026-10-11 | Phase: domain
Rationale: the values a Typed tool is given are the same values that would appear as literals in the Statement it builds; logging them plainly while redacting the Statement would defeat Redaction (R-011). The tool name is always kept, so a refused attempt can still be traced (J-008). Supports R-010, R-011.
Alternatives rejected: logging tool inputs unredacted (leaks what Redaction hides); omitting tool inputs (refused attempts become untraceable).

## D-029 — Proposal for the retro: raise the rework stop from two failures to three
Decided by: human | Date: 2026-10-10 | Phase: router
Rationale: the product owner, after the domain model's second failure: "note for the retro to increase the 2-failure rule to 3 in the ai-sdlc framework." In this iteration discovery, journeys and the domain model each hit two failures, and in the last case both blockers were contradictions introduced by the phase's own revision, not upstream faults. The retro should record it, and improve should propose the change to the ai-sdlc router skill, the gates reference and sdlc_lint.py's rework threshold as a reviewable diff. The owner's direction stands in for the usual two-iteration recurrence requirement.
Alternatives rejected: none considered; directed by the product owner.

## D-030 — The full tier's schema changes are limited to creating a table this iteration
Decided by: human | Date: 2026-10-10 | Confirmed: proposed by model, confirmed by the product owner at the PRD gate, 2026-10-11; amended by D-169 and D-170, 2026-12-11 (no create this iteration, and the full tier acts as read-write-and-delete) | Phase: prd
Rationale: answers Q-008. R-016 and J-006 need only a create; altering, dropping and indexing each add a way to destroy or lock data, which no journey asks for and no first-release condition (answer 7) needs. R-007's ordered tiers stay intact, since the full tier still adds schema changes. Supports R-005, R-007, R-016.
Alternatives rejected: create, alter, drop and index at first release (more surface for no journey); no full tier this iteration (drops R-016 and part of the brief's "Configurable support for DDL").

## D-031 — Creating an Object outside the Boundary is a Refusal
Decided by: human | Date: 2026-10-10 | Confirmed: proposed by model, confirmed by the product owner at the PRD gate, 2026-10-11 | Phase: prd
Rationale: answers Q-013. An Object created outside the Boundary could never be added to an Allow-list (D-009), so it would be orphaned when the Conversation ends; refusing keeps every Created object reachable and matches the deny-by-default posture of D-012. Supports R-003, R-016.
Alternatives rejected: allow it and let it be visible for the Conversation only (guaranteed orphan, J-006 exit).

## D-032 — The Server holds no approval step before a write, delete or create
Decided by: human | Date: 2026-10-10 | Confirmed: proposed by model, confirmed by the product owner at the PRD gate, 2026-10-11 | Phase: prd
Rationale: answers Q-016. Whether the Staff member confirms a change is the AI tool's behaviour, and the Server cannot tell a confirmed Tool call from an unconfirmed one. Consistent with D-016. The Security material says so. Supports R-005, R-014.
Alternatives rejected: a two-step propose-then-confirm Typed tool (the Agent can make both calls itself, so it confirms nothing).

## D-033 — The project gives the Organisation admin no view of names inside the Boundary
Decided by: human | Date: 2026-10-10 | Confirmed: proposed by model, confirmed by the product owner at the PRD gate, 2026-10-11 | Phase: prd
Rationale: answers Q-017. Any such view is a second path that lists Objects, which is what R-003 guards; the admin's own database tools, or the Operator, already have one. Accepts J-003's guessed-names exit. Supports R-003, R-017.
Alternatives rejected: a Typed tool or page listing every Object inside the Boundary (an Agent or Staff member reaching it would see Hidden objects).

## D-034 — No Semantic models ship with the project, and the Server does not check them against the Allow-list
Decided by: human | Date: 2026-10-10 | Confirmed: proposed by model, confirmed by the product owner at the PRD gate, 2026-10-11 | Phase: prd
Rationale: answers Q-004 and Q-005. A Semantic model describes one organisation's Database, so a shipped one fits nobody; D-001 already puts it on the Agent's side, where the Server cannot see it. Each organisation writes its own. Supports R-006, R-013.
Alternatives rejected: shipping example Semantic models (fit no real Database); a check that warns when a Semantic model names a Hidden object (the Server never receives the model).

## D-035 — Objects are tables and their columns only; views and functions are out this iteration
Decided by: human | Date: 2026-10-10 | Confirmed: proposed by model, confirmed by the product owner at the PRD gate, 2026-10-11 | Phase: prd
Rationale: answers Q-020. A view can read tables outside the Boundary, so admitting views means the Query check must reason about what each view reads, widening R-004's risk before architecture has weighed it. Reporting databases that rely on views lose out until a later iteration. Supports R-003, R-004.
Alternatives rejected: views as readable Objects when on the Allow-list (exposes Hidden objects through the view's definition unless the Server analyses it).

## D-036 — Results reaching the AI provider are disclosed, not mitigated
Decided by: human | Date: 2026-10-10 | Confirmed: proposed by model, confirmed by the product owner at the PRD gate, 2026-10-11 | Phase: prd
Rationale: answers Q-018. What happens to a result once the AI tool receives it is outside anything the Server controls; the Row limit and the Allow-list already bound what it can return. The Security material states it plainly so a Security reviewer can reject on it knowingly (J-007 exit). Supports R-014.
Alternatives rejected: masking values in results (breaks R-012); refusing to serve hosted AI tools (contradicts D-018).

## D-037 — Correctness is measured on a project-maintained benchmark, 90% target, with one named AI tool and model per release
Decided by: human | Date: 2026-10-10 | Confirmed: proposed by model, confirmed by the product owner at the PRD gate, 2026-10-11 | Phase: prd
Rationale: answers Q-003 and Q-012. The project maintains typical business questions with expected answers over a sample Database for each Engine; each release runs them with one AI tool and model named in the run report, and no Semantic model, so the figure reflects the Server rather than an organisation's skill. 90% is the model's proposed bar; the product owner sets the final figure. Supports R-012.
Alternatives rejected: each adopting organisation supplies its own question set (no release-to-release figure); measuring with every target AI tool (differences measure the tool, not the Server).

## D-038 — No stored procedures or user-defined functions are called; the Engine's built-in functions stay available to Agent-written queries
Decided by: human | Date: 2026-10-10 | Confirmed: proposed by model, confirmed by the product owner at the PRD gate, 2026-10-11 | Phase: prd
Rationale: a procedure or user-defined function runs SQL the Query check cannot see, so it can write or read Hidden objects behind R-003 and R-004. Built-in functions (aggregates, date and string functions) touch no Object and are needed for typical questions (R-012). Supports R-004, R-006, R-012.
Alternatives rejected: allow procedures and functions on the Allow-list (their bodies escape the Query check); ban all functions (fails J-004 and the benchmark).

## D-039 — If the Server cannot tell Conversations apart, R-016 moves to the next iteration
Decided by: human | Date: 2026-10-10 | Confirmed: proposed by model, confirmed by the product owner at the PRD gate, 2026-10-11; superseded by D-169, 2026-12-11 | Phase: prd
Rationale: R-016 has a "visible in no other Conversation" test that cannot be met without a reliable Conversation boundary (Q-014). Shipping it with a guessed boundary would leak Created objects across Conversations or lose them mid-task (J-006 exits). Deferring the slice keeps every other tier intact; the full tier would then offer no create until it ships. Supports R-016, R-007.
Alternatives rejected: ship R-016 with the connection as the Conversation (fails D-025 and R-016's test); drop the full tier entirely (loses D-030's scope for an unrelated reason).

## D-040 — AI tools that cannot carry an Allow-list in Managed client configuration are unsupported
Decided by: human | Date: 2026-10-10 | Confirmed: proposed by model, confirmed by the product owner at the PRD gate, 2026-10-11 | Phase: prd
Rationale: under D-012 such a tool's Agent sees nothing, so it could never answer a Question; claiming support would fail J-003 and J-004 for it. The Security material and docs name which target AI tools are supported once architecture settles Q-015. Supports R-003, R-014, R-017.
Alternatives rejected: a Server-held fallback Allow-list for such tools (reverses D-011).

## D-041 — Private Deployments are supported on every supported cloud and trialled once per cloud
Decided by: human | Date: 2026-10-10 | Confirmed: proposed by model, confirmed by the product owner at the PRD gate, 2026-10-11 | Phase: prd
Rationale: D-018 supports private Deployments without limiting the clouds. A private Deployment differs from a public one in network setup, not in Engine, so one timed trial per cloud tests the docs for R-013 without multiplying trials by Engine. Supports R-001, R-013, D-018.
Alternatives rejected: private Deployments on one cloud only (narrows D-018 with no reason recorded); a trial for every cloud, Engine and network combination (cost with no extra coverage of the docs).

## D-042 — A benchmark question still refused after three Agent-written queries counts as given up
Decided by: human | Date: 2026-10-11 | Phase: prd
Rationale: product owner, at the PRD hold, choosing three. Gives J-004's "a few rephrasings" a fixed count so the give-up metric compares across releases. Supports R-006, R-012.
Alternatives rejected: two (stricter); five (more lenient).

## D-043 — This release supports Claude and ChatGPT; other AI tools are deferred
Decided by: human | Date: 2026-10-11 | Phase: prd
Rationale: product owner, at the PRD hold: "Claude and ChatGPT, adding to the README and deferred functionality that support for other agents is planned for later." Both must complete Sign-in and carry an Allow-list for a release to ship. Copilot and any other AI tool are deferred, and the README says support is planned. Narrows interview answer 2's list for this iteration. Supports R-009, R-012, R-014, R-017.
Alternatives rejected: any one target AI tool, named per release; all three of Claude, ChatGPT and Copilot; Claude only.

## D-044 — A call with no Sign-in is blocked and not logged; supersedes D-027
Decided by: human | Date: 2026-10-11 | Phase: prd
Rationale: product owner, at the PRD gate: "calls with no sign-in should simply be blocked and not logged. That should help with DDS-style attacks. We don't need to bloat the logs with unauthenticated sessions. Simply tell the user the MCP connection has not been authenticated." The Deployment refuses the call before it becomes a Tool call, writes no Audit record, and replies only that the connection is not authenticated. R-010 is read as covering requests made by a signed-in person, since its test matches each record to the person who made it. Supports R-009, R-010, D-017.
Alternatives rejected: D-027's logging of unsigned calls with a "not signed in" mark (an unauthenticated caller can fill the Host's logs at will).
Supersedes: D-027.

## D-045 — The correctness target is 90%
Decided by: human | Date: 2026-10-11 | Phase: prd
Rationale: product owner, at the PRD gate, confirming D-037's proposed bar. Supports R-012.
Alternatives rejected: 95%; 80%.

## D-046 — The design phase is skipped this iteration
Decided by: human | Date: 2026-10-11 | Phase: router
Rationale: product owner: "Skip design." The PRD's non-goals rule out any user interface of the Server's own, so there are no screens to design. The wording of messages the Agent receives (Refusals, Cut-short results, the not-authenticated reply of D-044, the Created object notice) is left to system spec and slice-spec. No design artifact exists; later phases that list designs as an input are told so, and must not assume one. The owner also accepted the PRD's open risks (D-043 resting on Q-015 and Q-019; the benchmark resting on the Query check's supported SQL), to iterate on later.
Alternatives rejected: running design for the docs, the Security material and the Agent-facing messages.

## D-047 — The walking skeleton runs PostgreSQL on Cloudflare
Decided by: human | Date: 2026-10-11 | Phase: architecture
Rationale: product owner: "Postgres on Cloudflare". It is also the first Deployment the PRD's sequencing step 1 builds on. Supports R-001, R-002.
Alternatives rejected: MS SQL Server or AWS/Azure first (not chosen).

## D-048 — Architecture's answers to six open questions, pending confirmation
Decided by: human (confirmed 2026-10-17 at the architecture gate) | Date: 2026-10-11 | Phase: architecture
Rationale: the architecture ADRs answer six questions, and the human gate should see each one.
- Q-002: the Agent's `request_text` is accepted as the Request text, and the Security material discloses that it cannot be verified (ADR-011).
- Q-006: any OpenID Connect provider with discovery is supported, and Entra ID and Google are tested at release (ADR-004).
- Q-009: one Database per Deployment (ADR-012).
- Q-014: a signed Conversation token that the Agent carries (ADR-007), so D-039 is not triggered.
- Q-015: the Allow-list travels in the connector URL path (ADR-006).
- Q-019: the Server brokers sign-in through Client ID Metadata Documents or stateless registration (ADR-004).
Q-015 and Q-019 stay open until a live connection from Claude and ChatGPT proves them (skeleton.md). Supports R-002, R-003, R-009, R-010, R-016, R-017.
Alternatives rejected: as listed in each ADR.

## D-049 — The walking skeleton runs against a borrowed Supabase project
Decided by: human | Date: 2026-10-17 | Phase: architecture
Rationale: the skeleton needs a PostgreSQL that Hyperdrive can reach, and the product has no Database of its own yet. The product owner chose to restore the paused "AI Golf App" Supabase project (`dwsikgvekndbmowzdcnx`, us-east-2) as a throwaway test Database. Hyperdrive config `eb6eadef54d546ae84c12c419a4c2d9f` points at its session pooler (port 5432), because the direct host is IPv6-only.
Alternatives rejected: a new dedicated Supabase project (free-tier project limit and possible cost); the active "Gruvd Golf" project (a live app's Database).
Consequence: the skeleton's Database belongs to another product. Before any slice writes Created objects or runs real Tool calls, the Deployment needs a Database of its own.

## D-050 — Four data-model entities exist only to serve stateless OAuth
Decided by: human (confirmed 2026-10-18 at the system-spec gate) | Date: 2026-10-18 | Phase: system-spec
Rationale: Refresh token, Client registration, Authorization request and Authorization code are not domain terms. They are the values an OAuth authorization server needs, made self-contained because ADR-004 allows no store. No product concept is missing from the domain model.
Alternatives rejected: adding them as domain terms. Staff members, Operators and reviewers never meet them as concepts, and the Security material names them only as OAuth mechanics.

## D-051 — Without a store, some OAuth values cannot be revoked or used just once
Decided by: human (confirmed 2026-10-18 at the system-spec gate) | Date: 2026-10-18 | Phase: system-spec
Rationale: follows from ADR-004. An Authorization code can be replayed within its 60 seconds, but only by whoever also holds the PKCE verifier. Refresh tokens are not rotated on use and last at most 30 days, and each use goes back to the Identity provider, which refuses a removed account. Dynamic Client registrations never expire. All three stop working when `SERVER_SECRET` rotates.
Alternatives rejected: a replay cache or token denylist. Either needs a store per cloud, which ADR-004 rejected.

## D-052 — Audit record retention is the Operator's own policy; answers Q-010
Decided by: human | Date: 2026-10-18 | Phase: system-spec
Rationale: product owner's answer at system-spec. The Server sets no retention period and no default. Each Operator applies their organisation's policy in the Host log facility. The AWS and Azure templates require it as a parameter with no default, and on Cloudflare the Security material states Workers Logs' fixed window.
Alternatives rejected: no minimum but a 90-day template default (it hides the choice); a fixed minimum period everywhere (Cloudflare cannot meet it on the Host without revisiting D-006).

## D-053 — A broken connector URL or invalid tool input ends in a Refusal of its own class
Decided by: human (confirmed 2026-10-18 at the system-spec gate) | Date: 2026-10-18 | Phase: system-spec
Rationale: R-010 says every Tool call, run or refused, leaves an Audit record. So a call whose Allow-list segment cannot be decoded, or whose inputs breach a limit, is a Refusal (`invalid_allow_list`, `invalid_input`) and not a bare protocol error that leaves no trace. Telling the Agent the connector URL is invalid lets an Organisation admin find a broken URL from the first call, rather than having every Staff member see nothing.
Alternatives rejected: treating a broken Allow-list as no Allow-list (D-012). It fails silently, and J-003 cannot tell a typo from an empty list.

## D-054 — SERVER_SECRET, SERVER_SECRET_PREVIOUS, PUBLIC_URL and PORT are deployment configuration, not Server settings
Decided by: human (confirmed 2026-10-18 at the system-spec gate) | Date: 2026-10-18 | Phase: system-spec
Rationale: the Operator owns them, as R-017 requires, but none of them changes what a Staff member can see or run, so the domain's Server setting list stays as it is.
Alternatives rejected: listing them as Server settings. That widens a gated domain term for plumbing.

## D-055 — The Security material follows R-014's four questions and maps to no external framework; answers Q-011
Decided by: human | Date: 2026-10-18 | Phase: system-spec
Rationale: product owner's answer at system-spec. No framework is named by any adopting organisation, and a mapping claimed without an assessment invites the wrong kind of trust.
Alternatives rejected: a cross-reference to SOC 2 / ISO 27001 control areas; a cross-reference to the OWASP LLM and MCP guidance.

## D-056 — The Host platform's own request logs hold connector URLs, Allow-list included
Decided by: human (confirmed 2026-10-18 at the system-spec gate) | Date: 2026-10-18 | Phase: system-spec
Rationale: Workers Logs, and load-balancer logs on AWS and Azure, record request URLs outside the Server's control, including for blocked calls that D-044 says leave no Audit record. The Allow-list names Objects but grants nothing (ADR-006). Accepted and disclosed in the Security material.
Alternatives rejected: moving the Allow-list out of the URL. ADR-006 rejected every other channel.

## D-057 — The Server applies no rate limit this iteration
Decided by: human (confirmed 2026-10-18 at the system-spec gate) | Date: 2026-10-18 | Phase: system-spec
Rationale: unauthenticated calls, `/register` and metadata fetches store nothing and reach no Database, so a flood costs compute but exposes nothing. The platform's own protection (Cloudflare, AWS WAF, Azure Front Door) is the Operator's option, and the Deployment kit names it.
Alternatives rejected: an in-process limiter. It is per isolate or task, so it gives no real bound without a shared store.

## D-058 — The system spec's defaults and limits are model-chosen numbers
Decided by: human (confirmed 2026-10-18 at the system-spec gate) | Date: 2026-10-18 | Phase: system-spec
Rationale: the numbers in data-model.md, operations.md and security.md were picked to be testable and none rests on a measurement yet: Row limit default 500 (max 10,000), the 5 s and 3 s fetch time limits, the Allow-list caps, 50 Created objects per Conversation token, the 24-hour Sign-in cap, the 30-day Refresh token, the 10-minute Authorization request, the 60-second Authorization code, 1–5 `redirect_uris` and 100-character `client_name` per Client registration, the monitoring thresholds, and the volume and latency targets. The release test harness and the first Operator Deployments are expected to revise them.
Alternatives rejected: leaving them to each slice. Every slice would choose differently.

## D-059 — The clean-checkout setup is first run by the Sign-in slice
Decided by: human (confirmed 2026-10-18 at the system-spec gate) | Date: 2026-10-18 | Phase: system-spec
Rationale: environments.md gives the clean-checkout sequence, but nobody has run it, and `.dev.vars.example` does not exist yet. The Sign-in slice (PRD sequencing step 2) is the first to need `SERVER_SECRET` and the `IDP_*` variables. Its done-condition therefore includes adding `.dev.vars.example` with every variable from environments.md, secrets blank, and one run of the local sequence from a fresh clone, with any step that fails fixed in environments.md.
Alternatives rejected: running it now. Half the variables it needs have no code reading them yet, so the run would prove only the skeleton's steps, which the architecture phase already ran.

## D-060 — The AI Golf App Supabase project stays the test Database for the project test Deployment and other tests; answers Q-021
Decided by: human | Date: 2026-10-18 | Phase: system-spec
Rationale: product owner's answer to Q-021. The borrowed project from D-049 serves the deployment and every other test that needs a reachable PostgreSQL, including Tool calls, Created objects and the benchmark's sample Database. This lifts D-049's "a Database of its own before real Tool calls" consequence.
Alternatives rejected: a new dedicated Supabase project; another host; Docker on a reachable machine.
Consequence: tests write tables and rows into a project named for another product, so test objects should live in their own schema (for example `sqlmcp_test`), which the Boundary for the project test Deployment names. Anything else in that project is outside the Boundary and stays hidden (D-012). If the AI Golf App product is revived, the test schema has to move.

## D-061 — Sign-in ships alone; the Audit record arrives with the first Tool call
Decided by: human (confirmed 2026-10-18 at the slices gate) | Date: 2026-10-18 | Phase: slices
Rationale: PRD sequencing step 2 pairs Sign-in with the Audit record so that no Tool call ever runs unrecorded. S-001 offers no tools, so it has no Tool call to record. The Audit logger ships in S-002 with the first Tool call, the visibility listing, and step 2's condition still holds. Splitting them lets Sign-in, the riskiest integration (Q-019), go live and be proven from Claude and ChatGPT on its own. Visibility (step 3) also ships before any row is read, in S-002, ahead of reads in S-003.
Alternatives rejected: one slice for Sign-in, Audit record and visibility, which bundles two live unknowns (Q-019 and Q-015) into one deployment; an Audit logger in S-001 with nothing to log, which can't be shown to work.

## D-062 — The benchmark, each cloud, MS SQL Server and private Deployments are separate slices
Decided by: human (confirmed 2026-10-18 at the slices gate) | Date: 2026-10-18 | Phase: slices
Rationale: PRD step 5 is too large to deploy as one piece. Each cloud, the second Engine, and the private variant has its own deployment definition and its own trial (ADR-009), and can be shown to work on its own. The benchmark (S-004) is split from S-003 so the first usable read ships without waiting for the question set. The order is Cloudflare, then AWS, then Azure, because the container image is built once in S-006 and reused in S-007. MS SQL Server waits for the containers, because ADR-008 runs it there first.
Alternatives rejected: one step-5 slice (nothing deployable until all three clouds work); MS SQL Server before the containers (it has no runtime to run on until S-006).
Superseded in part by D-063: AWS is deferred, so the cloud order in this rationale no longer applies.

## D-063 — This release supports two pairings: PostgreSQL on Supabase served from Cloudflare, and MS SQL Server served from Azure; AWS is deferred; answers Q-001
Decided by: human | Date: 2026-10-18 | Phase: slices
Rationale: product owner's direction at the slices gate. The release supports exactly two pairings:
- PostgreSQL: the Server runs as a Cloudflare Worker, and the Database is hosted on Supabase, reached through Hyperdrive. Other PostgreSQL hosts are not supported or documented this iteration.
- MS SQL Server: the Server runs as a container on Azure Container Apps, and the Database is Azure SQL Database or SQL Server reachable from Azure.

Private Deployments are supported on both: Cloudflare behind Access, and Azure behind an internal ingress. This narrows D-041 to these two clouds. MS SQL Server on Cloudflare and PostgreSQL on Azure are not offered, so ADR-008's open `tedious`-on-Workers question is moot, and D-020 never has to be invoked. This answers Q-001.
Alternatives rejected: all three clouds with both Engines, the PRD's original scope; Azure alone for both Engines; PostgreSQL on Supabase from both Cloudflare and Azure; any PostgreSQL host with Supabase as the tested example.
Consequence: R-001's AWS part is deferred to a later iteration. The README says AWS is planned. The container image serves MS SQL Server only, and the Worker serves PostgreSQL only, so the Engine adapters carry one driver per runtime. An organisation whose PostgreSQL is not on Supabase, or whose MS SQL Server is not reachable from Azure, is unsupported this iteration. The Deployment kit is a Wrangler config and a Bicep template, each with a public and a private variant. Amends the PRD's scope (Scope and the deployment-time metric), ADR-002, ADR-008, ADR-009 and ADR-013, the overview, the components, the skeleton record and the system spec. Each amended artifact notes the change.

## D-064 — Private Deployments are deferred; this release is public Deployments only
Decided by: human | Date: 2026-10-18 | Phase: slices
Rationale: product owner's decision after the D-063 consistency critique. The intended use is a public Deployment that Claude and ChatGPT reach as a connector, the way vendor MCP servers are reached. Claude's and ChatGPT's connectors call from the vendors' own infrastructure, so they cannot reach a Deployment that only the organisation's network can reach. The only clients that could reach one connect from the Staff member's own machine, such as Claude Code or a local Claude Desktop configuration, and ChatGPT offers none. Narrows D-018 and D-041 for this iteration.
Alternatives rejected: private Deployments for local clients only (Claude Code, local Claude Desktop config), which leaves ChatGPT unsupported; an open question for the slice specs to settle.
Consequence: the PRD's private trial metric is dropped, and the Deployment kit has a public variant only. An organisation that will not expose any endpoint to the internet is unsupported this iteration, and the Security material says so.

## D-065 — The product owner provides an Azure subscription and an Azure SQL Database for MS SQL Server testing
Decided by: human | Date: 2026-10-18 | Phase: slices
Rationale: product owner's answer at the D-063 consistency critique. The MS SQL Server slices need an Azure subscription to deploy to and an Azure SQL Database to test against, including the benchmark's sample Database. As with D-060, test objects live in a `sqlmcp_test` schema, which is the only schema in that Deployment's Boundary. Integration tests also run against MS SQL Server 2022 in Docker (ADR-010).
Alternatives rejected: Docker only, deciding the Azure environment when S-006 is specified.
Consequence: S-006 cannot deploy until the subscription and database exist (Q-022).

## D-066 — The MS SQL Server Deployment is split into two slices
Decided by: human | Date: 2026-10-18 | Phase: slices
Rationale: product owner's answer at the D-063 consistency critique. A single slice would carry the first container image, the Node runtime adapter, Bicep and Key Vault, Sign-in on Node, MS SQL Server visibility, the T-SQL Query check and T-SQL Redaction all together. The first of the two slices delivers sign-in and the table listing on Azure. The second adds answering questions. Each can be deployed and shown to work on its own.
Alternatives rejected: one slice accepted as large and irreducible, with verification staged by task.

## D-067 — The Security material lives in docs/security-material/, one file per section
Decided by: human | Date: 2026-10-18 | Phase: slice-spec (S-001)
Rationale: D-014 has each slice write its own part of the Security material, and the components define the material without giving it a home. One Markdown file per section, starting with `sign-in.md`, lets each slice add its own file without editing another's. S-009's reviewer walkthrough reads the folder as a whole.
Alternatives rejected: a single SECURITY.md at the repository root, which every slice would edit and conflict over; a documentation site, which is one more thing to deploy before a reviewer can read anything.

## D-068 — Operational log lines share one envelope
Decided by: human | Date: 2026-10-19 | Phase: slice-spec (S-001)
Rationale: operations.md alerts on operational events, so every slice and both runtimes must write them alike. Each line is one JSON object on standard output, with `"type":"op"`, an `event` in snake_case, `ts` in RFC 3339 UTC, and then only that event's own fields. The fields name things (a variable, an issuer, a host, an endpoint, a reason) and never carry values, tokens or URLs with paths or queries (security.md). A slice that adds an event documents its shape in its own spec. Events so far: `startup`, `config_invalid` (`variable`), `idp_unreachable` (`issuer`, `endpoint`, `ms`), and `cimd_fetch_failed` (`host`, `reason`).
Alternatives rejected: free-text log lines, which the alerts cannot match reliably; deciding the shape per slice, which lets S-002 and S-006 drift from S-001.

## D-069 — With Google as the Identity provider, the Server asks for offline access by request parameter
Decided by: human | Date: 2026-10-19 | Phase: slice-spec (S-001)
Rationale: Google issues refresh tokens only when the authorization request carries `access_type=offline`, with `prompt=consent` to get one on every sign-in. It ignores the `offline_access` scope that environments.md defaults to. Without these parameters a Google Sign-in could never be renewed (D-024). The parameters are sent only when `IDP_ISSUER` is `https://accounts.google.com`.
Alternatives rejected: an Operator setting for extra authorization parameters, which is one more variable for a single provider's quirk; sending the parameters to every provider, which some reject.

## D-070 — Small choices made while building S-001
Decided by: human (confirmed 2026-10-20 at the S-001 verification gate) | Date: 2026-10-19 | Phase: build (S-001)
Rationale: the spec left these open, and each follows from it without changing behaviour a Staff member sees:
- Each token carries its kind in the JOSE protected header (`typ: sqlmcp-<kind>`), so an Authorization code, a Refresh token or an Authorization request can never be presented as a Sign-in. data-model.md's payload fields are unchanged.
- `/authorize` requires `resource`. Without it a Sign-in would have no audience to bind to, so its absence is refused like any other bad request, with `error=invalid_request`.
- `cimd_fetch_failed` has one more `reason` than D-068 listed: `invalid_document`, for a document that is not JSON or has no usable `redirect_uris`.
- `/token` answers `invalid_client` (401) for an unknown client_id, and `temporarily_unavailable` (503) when the Identity provider does not answer a refresh.
- The Worker creates the app once per isolate instead of per request, so the Identity provider's discovery and keys are actually cached as security.md requires.
- Only `jose` is used for OAuth and JOSE. The overview's `oauth4webapi` was not needed: the broker makes three plain requests to the provider.
- A Client registration also carries a random `jti`. Without it, two registrations with the same redirect URIs and name in the same second would get byte-identical client_ids.
- With no Tool registered yet, `tools/list` answers an empty list rather than "method not found", so Claude and ChatGPT show the connector as connected. S-002 replaces this handler with its first Tool.
- Recording failures: `mcp_401_when_idp_unset` and `blocked_call_writes_no_log_line` guard behaviour the walking skeleton already had, so they passed on first run. They were recorded failing against a deliberate break of the skeleton (401 → 403, plus a log line on block), which was then reverted. Four tests were edited after their first record: three only to wait for fake timers to be armed, and one for a type error. Each was re-recorded failing against a deliberate break (the 5 s limit raised to 7 s, `HttpOnly` dropped), then the code was restored.

Added after the S-001 code review (docs/slices/S-001/review.md):
- Status codes: a misconfigured `PUBLIC_URL`, `IDP_ISSUER` or secret makes every sign-in and MCP path answer 503, because no request can be answered correctly without them. The provider-did-not-answer page is 502. `/token` answers 401 `invalid_client`, 400 `unsupported_grant_type`, and 500 `server_error` for a fault in the Server.
- A fault in the Server during sign-in is not a forged token. The callback shows a 500 page ("The sign-in failed on the Server…"), `/token` answers `server_error`, and both write the operational event `signin_error` (`endpoint`) without the error's text.
- More operational events in the D-068 envelope: `idp_invalid_response` (`issuer`, `endpoint`) for a provider that answered with something other than OpenID Connect's documents, and `cimd_fetch_failed` reason `network` for a host that gave no answer at all. Reason `status` means the host answered with an error.
- The Authorization code carries `idp_refresh_exp`, the provider's own stated refresh lifetime when it gives one, so the Refresh token cannot outlive it. data-model.md does not list this field.
- Accepted: one sign-in per browser at a time. Starting a second one replaces the first one's cookie, so the first then ends on the different-browser page.
- Accepted: `/mcp` answers a misconfigured Deployment with a plain-text 503 and a missing Sign-in with a JSON-RPC 401. The 503 is for the Operator, and the 401 is what an AI tool's sign-in discovery reads.
- environments.md says variables are read at the start of each request on Workers. Since this slice, they are read once per isolate (above). environments.md was corrected after the second code review.
- The test helper keeps the property name `h.idp`. Renaming it would rewrite every test body and void the recorded failures. The source no longer uses the "IdP" alias.
- Second code review: a token-endpoint answer that is not a 4xx with an OAuth error code (a 5xx, an HTML page) is an outage, not a refusal. Sign-in shows the provider-did-not-answer page, a refresh answers 503 `temporarily_unavailable`, and `idp_invalid_response` is written, so AI tools keep their Refresh tokens through a provider outage. The error class covering no answer and an unusable answer alike is `IdentityProviderUnavailable`. Any fault the routes do not catch answers 500 and writes `server_fault` (`path`), never the error's message or stack. The test helper class is `FakeIdentityProvider`.
Alternatives rejected: storing the kind as a payload field (it would sit beside the data-model fields as if it were one); defaulting a missing `resource` to `/mcp` (it would sign a Staff member in to the Allow-list-less URL without their AI tool asking for it).

## D-071 — A renewed Refresh token keeps the presented token's expiry; answers Q-025
Decided by: human | Date: 2026-10-19 | Phase: review (S-001)
Rationale: product owner's answer to Q-025. Entra ID rotates its refresh token on every use. If each renewal started a fresh 30 days, a Sign-in could be renewed without end, and earlier Refresh tokens would stay valid alongside the new ones. That breaks D-051's 30-day bound and the Security material's promise. The renewed Refresh token therefore expires when the presented one did, or sooner if the provider states a shorter lifetime. A Staff member signs in again at most 30 days after their first Sign-in.
Alternatives rejected: a fresh 30 days on every renewal. Regular users would never sign in again, and stolen Refresh tokens could be renewed indefinitely while the provider allowed it.

## D-072 — A plain-http loopback redirect URI may carry any port (RFC 8252)
Decided by: human | Date: 2026-10-20 | Phase: verify (S-001)
Rationale: found in S-001's live verification. ChatGPT's desktop client, identifying itself as "Codex" by a Client ID Metadata Document, registers `http://127.0.0.1/callback/<id>` and `http://localhost/callback/<id>` without a port. It then asks to return on whichever port it opened, such as `:54414`. RFC 8252 section 7.3 requires an authorization server to accept any port on a loopback redirect URI. security.md's exact-match rule refused it. A requested URI now matches a registered one if both are `http` on `127.0.0.1`, `[::1]` or `localhost` and agree on everything but the port. Every other redirect URI, `https` included, still matches exactly. A loopback address only ever reaches the Staff member's own machine, and the Authorization code stays bound to the exact URI it was issued for, port included, at `/token`.
Alternatives rejected: keeping exact matching, which leaves every native desktop AI tool unsupported; editing security.md now, which re-gates the system spec and the slices and clears S-001's state again. The wording waits for the next system-spec revision (Q-026).

## D-073 — Google is dropped from the release's sign-in requirements; Entra ID is the tested provider; answers Q-023
Decided by: human | Date: 2026-10-20 | Phase: verify (S-001)
Rationale: product owner's decision at S-001's verification: "pass S-001 for Entra now, drop Google client from requirements". Release testing covers Microsoft Entra ID only. That narrows ADR-004 ("Release testing covers Microsoft Entra ID and Google") and D-048's answer to Q-006. Any OpenID Connect provider that publishes discovery still works in principle, since nothing in the code is Entra-specific. Google's quirk (D-069) stays in the code and its tests, but no live Google run is required. S-001 passes on Claude and ChatGPT signing in through Entra ID.
Alternatives rejected: holding S-001 until a Google client exists; keeping Google as a release requirement for a later slice.
Consequence: the PRD's sign-in metric ("for each supported Identity provider") is measured against Entra ID alone. The slice list's S-001 line and ADR-004 still mention Google. They are corrected at the next revision of those documents (Q-026), because editing them now re-gates the slice list and clears the declared slice from the pipeline state.

## D-074 — The Database account's grants are the Allow-list; the Allow-list leaves the AI tool
Decided by: human | Date: 2026-10-20 | Phase: discovery (amendment, iteration 2)
Rationale: product owner's decision after weighing where the Allow-list should live. The person who knows which tables and columns an AI may read is whoever administers the database, not the AI tool's workspace admin. The list changes rarely. Anything the AI tool sends is only a narrowing hint (D-009), and a Staff member can widen it within the Boundary with a personal connector. Database grants are owned by the database administrator, enforced by the database itself, reviewable, identical for every AI tool, and effective at once without a redeploy or reconnect. PostgreSQL and MS SQL Server both grant SELECT per table and per column, and both let the Server read the grants back (`has_table_privilege`/`has_column_privilege`; `HAS_PERMS_BY_NAME`/`sys.fn_my_permissions`).
Alternatives rejected: the connector URL path (ADR-006), which leaks into URLs and request logs, forces a reconnect on every change, and Staff members can alter it; a request header (Q-027), which Claude stores write-only, ChatGPT may not offer, and Staff members can still alter; a Server-side list setting, which works but splits ownership between the Server's settings and the database's own grants.
Consequence: amends R-003 and R-017, and supersedes D-009, D-011, D-040 and ADR-006. D-012 is restated for grants. It retires or redefines the domain terms Allow-list, Organisation admin and Managed client configuration, and rewrites J-003 and parts of J-006. The Database account must be dedicated and must not bypass grants: no PostgreSQL superuser or table-owner role, no SQL Server `db_owner`, `db_datareader` or `sysadmin`. Created objects the account owns stay visible only in their Conversation. Different lists for different groups would later come from Identity provider groups mapped to database roles. Q-015 and Q-027 lapse.
Superseded in part: D-075 restates what an unset Boundary means; D-076 makes table ownership a reason to hide tables, not to refuse to serve; D-077 gives the full list of what bypasses grants, and when it is checked.

## D-075 — With no Boundary set, the grants alone decide; nothing granted means only Created objects; restates D-012
Decided by: human | Date: 2026-10-21 | Phase: discovery (amendment, iteration 2)
Rationale: product owner's answer to the D-074 consistency critique. Under D-074 the grants are already an explicit, deny-by-default list: nothing is visible that the Database administrator has not granted. A second, mandatory list in the Boundary would make two people act before anything is visible, without adding safety. An unset Boundary therefore excludes nothing. With nothing granted, only Created objects are visible. System catalogs are never visible, granted or not (D-077).
Alternatives rejected: keeping D-012's "no Boundary means nothing visible", which makes the Operator's Boundary a mandatory duplicate of the grants.
Consequence: D-012 now reads, for this product: nothing granted means only Created objects are visible, and no Boundary means no extra exclusion. The Deployment kit's default for `BOUNDARY` is unset.

## D-076 — A Created object is shared by the Database administrator taking it over
Decided by: human | Date: 2026-10-21 | Phase: discovery (amendment, iteration 2)
Rationale: product owner's answer to the D-074 consistency critique. A table the Server creates is owned by the Database account, and an owner's access cannot be granted or revoked. Tables the Database account owns are therefore never on the Allow-list. They are visible only as Created objects in the Conversation whose token names them (R-016). To share one, the Database administrator takes it over by changing its owner to another role (`ALTER TABLE … OWNER TO …` on PostgreSQL, `ALTER AUTHORIZATION ON OBJECT::…` on MS SQL Server), then grants SELECT on it to the Database account. From then on it is on the Allow-list like any other table. The creation response says so.
Alternatives rejected: leaving the mechanism to S-012's spec; treating table ownership as bypassing grants, which would stop the Deployment after its first create.
Consequence: owning tables is not a reason to refuse to serve, only a reason to hide them. A Database account that owns business tables sees none of them, which is a safe failure, and the Security material says so. On MS SQL Server a table's owner is normally its schema's owner, not its creator, so how Created objects are owned and found there is open (Q-029).

## D-077 — The Database account check: what bypasses grants, when it runs, how it is reported
Decided by: human (confirmed 2026-10-21 at the D-074 amendment gates) | Date: 2026-10-21 | Phase: architecture (amendment, iteration 2)
Rationale: the consistency critique found three versions of the start-up check. There is now one, defined in ADR-006 and referenced elsewhere:
- **What bypasses grants:** any grant that reaches every table at once. On PostgreSQL that is `rolsuper`, `rolbypassrls`, or membership (direct or inherited, `pg_has_role`) of `pg_read_all_data` or `pg_write_all_data`. On MS SQL Server it is membership of `sysadmin`, `db_owner` or `db_datareader`, database-level `CONTROL` or `SELECT`, or server-level `CONTROL SERVER` or `SELECT ALL USER SECURABLES`, each held directly or through a role (`fn_my_permissions(NULL, 'DATABASE')` and `(NULL, 'SERVER')`).
- **When it runs:** on every Tool call, in the same catalog Server statement that reads the grants. A Worker has no start-up moment, and a role granted later is caught on the next call.
- **How it is reported:** MCP calls answer 503 "Deployment misconfigured: Database account bypasses grants", and the line `config_invalid` with `variable` `HYPERDRIVE` (Workers) or `DATABASE_URL` (Azure) is written. `/healthz`, Sign-in and the metadata endpoints keep answering. `/healthz` runs the same check as its health-check Server statement and reports `database: unsafe`.
- **System schemas** (`pg_catalog`, `information_schema` and `pg_toast*`; `sys` and `INFORMATION_SCHEMA`) are never on the Allow-list. Every account can read them, and they list every Hidden object.
- **The test Database** connects as a dedicated role, `sqlmcp_reader`, created by the slice that first reads grants (S-002), not as Supabase's `postgres`.
Alternatives rejected: a once-per-isolate check, which misses later role grants; refusing every endpoint, which would also hide the reason from `/healthz`.

## D-078 — Choices made specifying S-002
Decided by: human (confirmed 2026-10-22 at the S-002 verification gate) | Date: 2026-10-21 | Phase: slice-spec (S-002)
Rationale: the slice needs answers the system spec does not give:
- `list_tables` is a Typed tool that produces no Statements, only catalog Server statements (D-026). The domain model's Typed tool "produces … one or more" Statements when not refused; this is the first exception, queued for the domain model's next revision (Q-030).
- An MCP request made while the Database account bypasses grants (D-077) is a Tool call refused with a new Refusal class, `unsafe_account`, so R-010's "run or refused" still leaves an Audit record. data-model.md's class list gains it at its next revision (Q-030).
- The listing stops at 500 tables, sorted by schema then table, and says so with `complete: false`. An optional `schema` input narrows it.
- `request_text` is validated in the tool, not by the SDK's input schema, so that a bad value is still a Tool call with an Audit record.
- Build: without a Database (in tests that pass none) no Tool is registered, and `tools/list` stays empty, so S-001's tests keep their recorded failures. A `tools/call` of `list_tables` with valid inputs reads the catalog once, before the SDK dispatches it, so an unsafe account can answer an HTTP 503. `no_audit_for_initialize_or_tools_list` passed on its first run, because nothing wrote Audit records yet, and was recorded failing against a deliberate break (an Audit line on every request). Two tests were edited after their first record, because the hidden fake table `staff` collided with the `staff` field and the domain word. The table became `payroll`, and both tests were re-recorded failing against deliberate breaks (an Object name in the description, the driver's message logged), then the code was restored.
Alternatives rejected: the listing as an MCP resource rather than a tool (resources carry no `request_text`, so they would leave no Request text in the Audit record); a 503 with no Audit record for an unsafe account (it breaks R-010).

## D-079 — Hyperdrive query caching is off for every Cloudflare Deployment
Decided by: human (confirmed 2026-10-22 at the S-002 verification gate) | Date: 2026-10-21 | Phase: slice-spec (S-002)
Rationale: Hyperdrive caches read queries for up to 60 s by default. The Allow-list and the account check are reads, so a revoke or a bypassing role could go unseen for a minute, and Agent-written queries (S-003) would return stale rows. The project test Deployment's config is updated with caching disabled. The Deployment kit (S-005) creates Operator configs the same way, and environments.md says so at its next revision (Q-030).
Alternatives rejected: keeping the cache and stating "within 60 s" (it contradicts R-017's "takes effect without a redeploy" in spirit, and stale query results are wrong for answering questions); a `max_age` of a few seconds (it still makes revocation non-immediate, for little gain on the volumes in operations.md).

## D-080 — Database error classes, their fixed sentences, and which refusals are Tool calls
Decided by: human (confirmed 2026-10-22 at the S-002 verification gate) | Date: 2026-10-21 | Phase: slice-spec (S-002)
Rationale: every slice that sends SQL needs the same answer, so it is fixed once here. S-006 adds the MS SQL Server mapping.
- **PostgreSQL code to `reason_class`:**
  - SQLSTATE class `08`, or a socket or TLS failure before any reply, is `connection`;
  - `57014` (query cancelled) and `57P01`–`57P05` are `timeout`;
  - `42501` is `permission`;
  - class `23` is `constraint`;
  - anything else is `other`.
- **The Agent's sentence for each class.** These are fixed and name nothing (D-005), and each ends with " (reference <Audit record id>)" so an Operator can find the record:
  - `connection`: "The database could not be reached."
  - `timeout`: "The database stopped the query before it finished."
  - `permission`: "The database refused this for lack of permission."
  - `constraint`: "The database refused the change because it breaks a rule on the data."
  - `other`: "The database could not complete this."
- **Which refusals are Tool calls.** A setting that makes the whole Deployment misconfigured (`SERVER_SECRET`, `BOUNDARY`, `IDP_*`, `PUBLIC_URL`) is caught before any MCP method is dispatched. Like a call with no Sign-in (D-044), it is not a Tool call and leaves no Audit record, only `config_invalid`. An unsafe Database account is found inside the Tool call's own catalog statement, so it is a Tool call, refused with `unsafe_account`, and audited (D-078).
- Refusal sentences also end with the reference.
Alternatives rejected: passing driver messages through after scrubbing (D-005 prefers rebuilding); auditing config-misconfigured requests (no Staff member's call has run, and the Deployment cannot even read its own settings).

## D-081 — The account check refuses every route to a bypassing role; Boundary names fail closed; answers Q-031
Decided by: human | Date: 2026-10-22 | Phase: review (S-002)
Rationale: product owner's answers after the S-002 code review.
- **Account check (extends D-077).** The Database account is refused if:
  - it is a member, with or without inherited rights (`pg_has_role(…, 'MEMBER')`), of any role that is a superuser, has `BYPASSRLS`, or is or reaches `pg_read_all_data` or `pg_write_all_data`;
  - it has `CREATEROLE`;
  - the `session_user` it connected as is a superuser, even if `current_user` is not.

  Every one of these is judged for `session_user`, the login role, which can always `SET ROLE NONE` back to itself. Its memberships include `current_user`'s (added after the S-002 re-review).

  Each of these is a route by which `SET ROLE` or `RESET ROLE` reaches every table. S-003 will run the Agent's SQL as this account.
- **Ownership, conservatively.** A table owned by any role the account is a member of, with or without inherited rights, is never on the Allow-list (`pg_has_role(…, 'MEMBER')`), because the account can `SET ROLE` to the owner.
- **Boundary letter case.** Exclusions match ignoring letter case, so `"Payroll"` excludes `payroll`. Included schemas match exactly, so a case typo shows less, never more. A mistake in the Boundary always hides rather than reveals.
- **Column types.** A column's type is shown by name only when it is a built-in type (`pg_catalog`). Any other type is shown as `user-defined`, because a type's name can carry a hidden schema's or table's name (every table has a row type of the same name).
Alternatives rejected: relying on S-003's Query check to refuse `SET ROLE` (one more place that must never fail); exact Boundary matching everywhere (a case slip in an exclusion would show what it meant to hide).

## D-082 — Choices made specifying S-003
Decided by: human (confirmed 2026-10-25 at the S-003 verification gate) | Date: 2026-10-23 | Phase: slice-spec (S-003)
Rationale: the Query check needs answers that ADR-005 and security.md do not give. Revised after the S-003 gate-1 critique (docs/slices/S-003/spec.md).

**Shared by both Engines.** S-007 repeats these for MS SQL Server, where R-002 asks for the same tools.
- **The `query` tool.**
  - It takes `request_text` and `sql`.
  - It returns `{ columns: [ { name, type } ], rows: [ [ value, … ] ], row_count, cut_short }`. `type` follows `list_tables`' rule (D-081): a built-in type's name with its modifier, or `user-defined`.
  - Values are JSON `null`, booleans, numbers for 16- and 32-bit integers and floats (with `NaN` and infinities as strings), and the Database's own text output for every other type. Bigints, numerics and timestamps are therefore never altered by JavaScript.
- **Cut-short notice.** A cut-short result's text content ends with "The result was cut short at the Row limit of <N> rows; more rows match."
- **Refusals.** Each sentence ends with D-080's reference. No sentence echoes a name from the query, and each depends only on the query's text and what the listing shows.

  | case | `reason_class` | sentence |
  |---|---|---|
  | bad `request_text` | `invalid_input` | "The request was not accepted: request_text must be 1–4,000 characters." |
  | bad `sql` | `invalid_input` | "The request was not accepted: sql must be a non-empty string." |
  | over 64 KiB | `query_check` | "The query was not accepted: it is longer than 64 KiB." |
  | does not parse | `query_check` | "The query was not accepted: it is not valid <Engine name>." |
  | not exactly one read-only SELECT | `query_check` | "The query was not accepted: it must be exactly one SELECT, which only reads." |
  | unsupported node, function, operator or type | `query_check` | "The query was not accepted: it uses a clause, function, operator or type that is not supported here." |
  | unqualified table, or an unqualified, `NATURAL` or `USING` column reference | `query_check` | "The query was not accepted: qualify every table with its schema and every column with its table or alias." |
  | `*` over a table not fully readable | `query_check` | "The query was not accepted: name the columns instead of using *, because not every column of that table can be read." |
  | a column whose type reaches a `reg*` type or a composite, through domains, arrays, ranges or composite fields at any depth | `query_check` | "The query was not accepted: it reads a column of a type that queries cannot read." |
  | a subquery or CTE column with no name the check can read | `query_check` | "The query was not accepted: name every subquery and CTE column you use with AS, and refer to it by that name." |
  | a table or column that is not Visible, or does not exist | `hidden_object` | "The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query." |
  | anything the Engine's plan step refuses | `query_check`; `hidden_object` when the plan reads a relation it cannot account for | "The query was not accepted: the database could not plan it. Check its names and types against list_tables, and its constant values." |

  A plan-step failure is a Refusal, never a Database error, because the query was not sent. That includes the planner folding a constant, as in `1/0`.

**PostgreSQL.**
- **Pinned `search_path`.** The query runs with `search_path` pinned to `pg_catalog`. Every table must be schema-qualified, and every column qualified with its table or alias. An unqualified operator or function could otherwise resolve to a user-schema object, which can be `SECURITY DEFINER` (D-038). An unqualified or `NATURAL`/`USING` column name could otherwise tell an ungranted column from a missing one, because PostgreSQL resolves names before it checks privileges. The one exception is an `ORDER BY` item equal to an explicit output name, which PostgreSQL resolves to the output column first.
- **No catalog lookups, and only built-in cast targets.** Casts and typed literals may name only an allow-list of built-in types, with no array types. A column cannot be read when its type reaches a `reg*` type or a composite, looking through domains, arrays, ranges, multiranges and composite fields at any depth. `reg*` values coerce literals to catalog entries and print catalog names, and a composite reveals its shape, which for a Hidden table's row type is that table's shape. Columns of other user-defined types are readable under D-085, which amended this entry on 2026-10-25. A bare name is accepted only as a whole item of the SELECT's own `ORDER BY`. Aggregate and window `ORDER BY` resolve against input columns. A subquery or CTE column must be one of its readable output names, because PostgreSQL reads `s.f` as `f(s)` otherwise. A table reference may not carry a column-alias list, because PostgreSQL counts hidden columns against it. A join may not carry an alias. A function in `FROM` exposes columns only through its column-alias list. Operator names are checked in `SubLink`s as well as expressions, and `ORDER BY … USING` is refused. `alias.*` is limited to whole select-list items over tables whose columns are all Visible and readable. Casts defined on the user-defined type of a Visible column run as their owner wrote them (D-085). User-defined operators are kept out by the pinned `search_path`, since `CREATE OPERATOR` needs no type ownership. Objects a superuser installs into `pg_catalog` are trusted like built-ins. Row-level security policies and the functions they call are trusted under D-083.
- **Columns checked before the Database.** Every column reference is checked against the Visible columns before anything is sent. The plan check accounts for each relation in the plan as follows:
  - a table the query names;
  - a partition or inheritance descendant of one;
  - a table that one of their row-level security policies reads, followed through nested policies, those tables' descendants and policy-read views to the end of the chain.

  PostgreSQL reads all of those under the named table's grant, so they are accepted even when outside the Boundary. A Visible table whose policy reads an ungranted table is unqueryable, and it gets the plan sentence. This tells the Agent the table cannot be used, never what it depends on.
- **Execution.** Rows are fetched through a cursor, `Row limit + 1` at a time, over the extended query protocol, inside a read-only transaction that is always rolled back.
- **Audit record.** A `query` Audit record has `inputs: {}`. The SQL is recorded once, in `statements` or `submitted_sql`, and `rows` is the count returned to the Agent. Redaction writes `normalize`'s `$n` placeholders as `?`, and uses that output only for a single SELECT whose normalised text holds no literal. Anything else is `<unparsed: N chars>`, because `normalize` keeps literals in `COPY`, `PREPARE`, `CREATE … AS` and other statement types. N counts UTF-16 code units.

Alternatives rejected:
- resolving names through the Database account's default `search_path`: it lets user-schema operators and functions resolve too;
- leaving column resolution to PostgreSQL: ambiguity and `NATURAL` joins reveal ungranted columns;
- a deny-list of `reg*` types: it misses their array types;
- reading user-defined-type columns behind a `pg_cast` check: it is more surface to prove. Q-034 then settled the question the other way (D-085);
- refusing queries whose plan reads a descendant or policy table: each such refusal would confirm a Hidden object exists;
- wrapping the query in `SELECT * FROM (…) LIMIT n`: ADR-005 rejects rewriting;
- returning every value as a JavaScript-parsed type: bigints and numerics lose precision, and timestamps shift zone.

## D-083 — Row-level security policies, and the functions they call, are trusted like grants
Decided by: human | Date: 2026-10-24 | Phase: slice-spec (S-003)
Rationale: product owner, after the S-003 gate-2 critique ("Trust them"). A policy on a Visible table runs whatever functions it calls, `SECURITY DEFINER` ones included, inside the Agent's read-only transaction, and the Query check cannot see them. Policies are the Database administrator's own configuration, as grants are (D-074). They decide which rows come back, not what the Agent wrote. Supabase policies routinely call functions such as `auth.uid()`. This narrows D-038, which keeps every user-defined function away from the Agent's own SQL but not from the Database administrator's policies. The Security material says so, and tells a Security reviewer to review policy functions as part of the grants.
Alternatives rejected: refusing any table whose policies call a function outside `pg_catalog` (on Supabase it would make most tables with row-level security unqueryable).

## D-084 — AT TIME ZONE and array constructors join the supported constructs; answers Q-032
Decided by: human | Date: 2026-10-25 | Phase: slice-spec (S-003)
Rationale: product owner ("Q-032: Add both now"). Without `AT TIME ZONE`, a question about daily figures in local time is answered in UTC days, which gives quietly wrong totals (R-012). Array constructors cost less to leave out, but the owner chose both. security.md's supported constructs gain:
- `AT TIME ZONE` and `AT LOCAL` (`timezone`) on PostgreSQL, and `AT TIME ZONE` on MS SQL Server, where T-SQL has it natively;
- `ARRAY[…]` and `ARRAY(subquery)` on PostgreSQL. T-SQL has no equivalent.

Array subscripts and casts to array types stay refused, so `_regclass` and `regclass[]` stay closed. Editing security.md re-gates the system spec and the slice list.
Alternatives rejected: waiting for S-004's benchmark (time-zone answers would be wrong in the meantime); adding `AT TIME ZONE` only.

## D-085 — Casts on user-defined column types are trusted like grants; answers Q-034
Decided by: human | Date: 2026-10-25 | Phase: slice-spec (S-003)
Rationale: product owner ("Q-034: Trust conversions like policies"). Columns of enums, domains and extension types are common in Supabase schemas, and refusing them would leave many questions unanswerable. They are therefore readable. Whatever casts their types carry run as the type's owner defined them, whether implicit or explicit, and whether functions or `SECURITY DEFINER` ones. The Server treats them, like row-level security policies (D-083), as the Database's own configuration. This narrows D-038 again: the Agent still cannot name a user-defined function, operator or cast target, but casts that already exist on a Visible column's type can run. `reg*` columns, their arrays and domains over them stay unreadable, because they reveal catalog names, not because of what they run. The Security material says so, and tells reviewers to review casts on user-defined column types as part of the grants. Types are created far more casually than policies, so this is a weaker guarantee than D-083, and the owner accepted that.
Amended 2026-10-25 by the product owner, after the amendment critique:
- **Composites are refused.** Columns whose type is, or reaches, a composite type are unreadable, table row types included, because a composite reveals the shape of the table it mirrors ("Refuse composites").
- **Domain constraints are trusted.** Domain `CHECK` constraints, which run when the Agent's literal is converted to a domain, are trusted with casts ("Yes, trust them").
- **`reg*` is checked at any depth.** The type is looked through at any depth, for `reg*` as for composites.
Alternatives rejected: refusing such columns (most enum questions unanswerable); admitting a type only when it has no user-written casts (more surface to prove, and the critiques found holes at each layer).

## D-086 — Choices made building S-003
Decided by: human (confirmed 2026-10-25 at the S-003 verification gate) | Date: 2026-10-25 | Phase: build (S-003)
Rationale: the spec left these open, or building showed one of its statements to be inexact:
- **The parser on Workers.** `@libpg-query/parser` is loaded from a compiled WebAssembly module through Emscripten's `instantiateWasm` hook. The Worker imports the `.wasm` file, and Node compiles it from disk. The package's own entry point is not used, because it instantiates on import through Node's file system. Its glue reads `__filename` and `__dirname`, which Workers lack, so `wrangler.jsonc` defines both at build time. The bundle is 585 KiB gzipped.
- **The query tool needs a parser.** `query` is registered only when the app is given a parser, as no Tool is registered without a Database (D-078). The Worker always gives one, and S-002's tests, which give none, keep their recorded failures.
- **Redaction keeps type modifiers.** "No literal left" ignores the constants in a type's modifiers (`numeric(12,2)`), which are part of the type, not values. `normalize` replaces every other literal, `NULL` and `true` included. `?` replaces each `$n` at the byte offsets the re-parse gives, so a quoted identifier containing `$1` is left alone.
- **The submitted SQL of every refused query is kept.** That covers SQL refused for an invalid `request_text` or an unsafe account, not only SQL the Query check refused, so R-010's attempted SQL is always traceable. A connection failure before the query was sent is a Database error, logged with the submitted SQL and no Statement.
- **Plan-stage failures.** An `EXPLAIN` failure with no SQLSTATE, or class `08`, is a lost connection, and so a Database error, not a Refusal.
- **Domains in results.** PostgreSQL describes a domain column's values by the domain's base type, so `query` types a domain over `integer` as `integer`, returns its values as numbers, and differs from `list_tables`, which names the column `user-defined`. The row description is the only source the spec allows.
- **Domain constraints on the Agent's literals.** PostgreSQL resolves `coalesce`, `ARRAY[…]` and comparisons over a domain column and a literal to the base type. A domain's `CHECK` therefore does not run on the Agent's literals in any accepted construct. The S-003 spec's line ("the constraint runs as defined") is met by PostgreSQL's own rules, and the test proves the query runs without invoking the constraint.
- **Accepted value functions.** `CURRENT_TIMESTAMP(n)` is accepted with `current_date` and `current_timestamp`. `FETCH … WITH TIES` is refused as a construct not listed. `ONLY` is accepted.
- **Subquery and CTE output names** are an explicit `AS`, a column-alias list, a qualified column's name, or an expanded `alias.*`. A function's output, such as `count(*)`, has no readable name until it is given one with `AS`.
- **The probe suite and `*`.** `SELECT *` over a partly granted table is refused because `all_columns` is false, which `list_tables` already shows (S-002). The suite therefore leaves out `*` over such a table: its answer differs between the two Databases by design, not by leak.
- **Tests corrected after their first record**, each recorded failing again:
  - `query_check_refuses_unlisted_node_types`: its `WITH TIES` line lacked the `ORDER BY` that PostgreSQL's grammar requires, so it tested a parse error. It was re-recorded against a break that accepts `WITH TIES`.
  - `user_defined_type_columns_readable`: a domain column's expected type was corrected while the test still failed.
  - `user_defined_casts_run_as_written` and `domain_constraints_run_as_written`: the fixture's cast recursed into itself, and a domain constraint cannot run on a literal (above). They were re-recorded against breaks that make enum or domain columns unreadable.
- **Tests guarding behaviour already present** were recorded against a named break:
  - `column_existence_probes_refused_alike` and `hidden_object_probe_suite_answers_identically`: bare names let through;
  - `query_refusals_never_echo_names`: the query appended to a Refusal;
  - `query_audit_never_holds_result_values`: the answer logged;
  - `probe_suite_never_runs_user_functions`: operators in `SubLink`s left unchecked.
Alternatives rejected: patching the package to load on Workers (a fork to maintain); registering `query` with a parser loaded from Node's file system in tests (S-002's recorded tests would change).

## D-087 — Resolving the S-003 code review; comments are stripped under Redaction
Decided by: human | Date: 2026-10-25 | Phase: review (S-003)
Rationale: the product owner's answers to the review hold (docs/slices/S-003/review.md): "Fix all 11 now", and, for SQL comments under Redaction, "Strip comments". With Redaction on, every comment PostgreSQL's lexer finds becomes one space before normalising, so values an Agent writes into a comment are never logged. A quoted identifier containing `--` is kept. The other gaps were fixed in this slice instead of deferred:
- **Behaviour fixed:**
  - a plan-step failure is classed by `classifyPostgresError`, so a socket error is a `connection` Database error;
  - a failure after the fetch keeps the Statement;
  - D-084's constructs run against PostgreSQL in a test;
  - the domain-constraint test is renamed to what it proves, and its Proven by line is corrected.
- **Restructured, with no behaviour change:**
  - an Engine's half of the Query check and of Redaction sits behind a `QueryEngine` in `src/engine/`, and its name fills D-082's parse sentence, so S-007 adds an MS SQL Server `QueryEngine` and changes nothing in `tools/query.ts`;
  - the structural step is `checkStructure`, not the whole Query check;
  - Refusal classes are the typed union `RefusalClass`;
  - one `SYSTEM_SCHEMA` serves the listing and the Query check;
  - each Tool is one record in the MCP endpoint, with its inputs checked once;
  - the Audit logger takes a list of Statements, declared once.
- **Kept, with the reason:** the Engine adapter's outcome kinds (`plan_refused`, `error`) are its own vocabulary, and the Tool maps them to the Audit record's `refusal` and `database_error`. The structural step's cases (`hidden`, `unqualified` and the rest) select D-082's sentences, and each maps to one class.
Alternatives rejected: logging any SQL containing a comment by its length only (it loses the SQL whenever an Agent comments its query); deferring the structural gaps to S-007 and S-010 as questions (the product owner chose to fix them now).

## D-088 — Choices made in S-003's second rework
Decided by: human (confirmed 2026-10-25 at the S-003 verification gate) | Date: 2026-10-25 | Phase: build (S-003, after review 2)
Rationale: review 2 failed on one blocker. These are the choices made fixing it and the gaps:
- **The lexer's failures are parse failures.** The scanner answers with error text for SQL it cannot finish, so `scan` raises a `ParseError` and Redaction logs `<unparsed: N chars>`. As a second guard, a failure while redacting never stops the Audit record: that call's SQL is kept by its length.
- **A fault in the Server's own work**, such as the parser failing to load, ends the Tool call as a Database error of class `other`, with D-080's sentence and reference. The `server_fault` line names the Tool and the id, never the error's text. That call does not load the engine again, and the next one does. A cached failure would otherwise break every `query` call for the isolate's lifetime.
- **Ordinals under Redaction.** The ordinals of `GROUP BY` and of the SELECT's own `ORDER BY` name output columns, so they may stay in logged SQL, like a type's modifiers. A number in a window's or an aggregate's `ORDER BY` is a constant, and is still replaced.
- **Redaction sits in the MCP endpoint, not the Audit logger.** components.md places it in the logger, but it needs the Engine's parser, which only the query tool's `QueryEngine` holds. The logger receives SQL already redacted. S-010 must redact Typed tool inputs (D-028) the same way, through the Tool's `auditSql`.
- **Inputs are checked twice per call:** once before dispatch, so that a valid call reads the catalog once, and once in the handler, on the SDK's arguments. D-087's "checked once" meant once per check.
- **Accepted as they are:**
  - an `N'…'` literal is logged as `n$1`, because `normalize` writes it that way and the re-parse reads it as an identifier. No value is kept;
  - `typeNames` stays a protected method, so a test subclass can make it fail after the fetch.

## D-089 — Choices made in S-003's third rework
Decided by: human (confirmed 2026-10-25 at the S-003 verification gate) | Date: 2026-10-25 | Phase: build (S-003, after review 3)
Rationale: review 3 failed on one blocker: a string written as a type modifier survived Redaction. The fix and the gaps:
- **Type modifiers are whole numbers.** The structural step refuses any other constant in a type's modifiers, so `'a'::text('ann@example.com')` never reaches the Database or the log. Redaction allows only whole numbers there, as a second guard.
- **Ordinals name output columns.** An ordinal is kept under Redaction only when it is between 1 and the SELECT's number of output columns, where a set operation's are its leftmost SELECT's. Any other number there is a value.
- **Deep nesting is a Refusal.** A query nested deeper than the parser's tree can be read back, or than the walk can follow, is refused as `unsupported` (`query_check`), within the 64 KiB limit. It is not ended as a Server fault. Redaction of such SQL can still fail, and then falls back with a `server_fault` line (below).
- **A Redaction failure is reported.** If Redaction throws, the SQL is kept as `<unparsed: N chars>`, and a `server_fault` line names the Tool, the id and `step: "redaction"`, never the error's text. One builder in the Audit logger, `unparsedSql`, writes that marker for every Engine.
- **A Server fault stays a Database error of class `other`** until Q-036 is answered.
- **`submitted_sql` covers every unsent query**, whether refused or ended before sending. The code, the Security material and Q-033's data-model item say so.
- **Shared answers live in `src/tools/answer.ts`:** the answer shape, the Refusal and Database error answers, and the Request text check.
- **Blame and line endings.** `.git-blame-ignore-revs` lists the line-ending commit, and `.gitattributes` also pins the slice's own documents to LF.
- **Re-recorded:** `query_check_casts_only_to_listed_types` and `redaction_replaces_every_literal`, after their bodies grew, each recorded failing first.
Alternatives rejected: refusing all type modifiers (it would refuse `numeric(12,2)` and `varchar(5)`); a fixed recursion depth limit in the walk (the stack's own limit already bounds it, and the size limit bounds the input).

## D-090 — A fault in the Server's own work is a Database error of class `other`; answers Q-036
Decided by: human | Date: 2026-10-25 | Phase: deploy (S-003)
Rationale: the product owner's answer to Q-036 ("accepted"). When the Server's own work fails during a Tool call, the Tool call ends as a Database error of class `other`, as D-089 built it. The parser failing to load is one example:
- the Agent gets D-080's sentence and reference;
- the Audit record says `database_error`;
- a `server_fault` line tells the Operator, and operations.md alerts on it.

The domain model's definition of Database error widens to cover this case, so a Tool call still has exactly three outcomes. That wording waits for the domain model's next revision (Q-030, Q-033).
Alternatives rejected: a fourth outcome, Server fault, with its own sentence, Audit `kind` and data-model entry (more change across the domain model and data-model for a rare case); classing it as a Refusal (the Server did not decline anything).

## D-091 — The benchmark harness is its own MCP client running Claude Sonnet 5.5, judged by a fixed answer line
Decided by: human | Date: 2026-10-25 | Phase: slice-spec (S-004)
Rationale: the product owner's answers on specifying S-004:
- "Harness is its own MCP client". A script signs in to the Deployment, offers the Server's tools to the model, and forwards each tool call itself, so any model provider could be used later.
- "Claude Sonnet 5.5". The model named in this iteration's run report is `claude-sonnet-5-5`.
- "Fixed answer line, checked by code". The model ends with `ANSWER: <value>`, and code compares it with the expected answer by type.
- "I draft ~40, you approve". The question set and sample Database are drafted by the model and approved at S-004's spec gate.

This reads D-037's "one AI tool and model" as this harness with one model. Claude and ChatGPT are not driven by script, so a run can be repeated identically.
Alternatives rejected: the Claude API's MCP connector (ties the harness to one provider); manual runs in Claude or ChatGPT (cannot be rerun identically); an LLM grader (its grade can itself be wrong, and it costs more); a smaller first set of about 15 Questions.

## D-092 — Choices made specifying S-004
Decided by: model, confirmed by human ("Yes", 2026-12-30) | Date: 2026-10-25 | Phase: slice-spec (S-004)
Rationale: the S-004 spec needs answers D-037, D-042 and D-091 do not give:
- **No refusal fallbacks.** If a safety classifier declines, the Question ends as an error. A fallback would answer with a different model than the one the report names.
- **Effort and caps.** Effort is `high`, Claude Sonnet 5.5's default, stated explicitly so a rerun matches. Thinking is adaptive, with `max_tokens` 16,000 and 20 model turns per Question.
- **A refused query** is a `query` result whose text starts "The query was not accepted" (D-082). The third refused query ends the Question as given up, with no further model call (D-042).
- **The sample Database replaces `sqlmcp_test`'s S-002/S-003 fixture tables** with a deterministic sales Database. Ungranted `staff` and an ungranted `customers.email` keep the hidden-object cases alive. S-002's and S-003's "Try it" counts no longer apply.
- **Judging tolerances:**
  - numbers within 0.5%, or 0.01 when the expected value is under 2;
  - text ignoring case, spaces and a trailing full stop;
  - lists as sets;
  - maps by key.

  Two Questions expect `UNAVAILABLE`, so declining hidden data counts as correct.
- **The run report is committed.** It names everything a rerun needs, and nothing secret. The Sign-in's Refresh token is cached in a gitignored file.
- **Missing a target is not a failure of the slice.** A first run below 90% correct (D-045), or above 5% given up, is raised as a Q-### for the product owner, because the slice delivers the measurement.
Alternatives rejected: a separate benchmark schema outside the project test Deployment's Boundary (it would need a second Boundary or a Deployment of its own); judging by exact strings (rounding differences would count as wrong answers).

## D-093 — Choices made revising S-004's spec after its first critique
Decided by: model, confirmed by human ("Yes", 2026-12-30) | Date: 2026-10-25 | Phase: slice-spec (S-004)
Rationale: the gate-1 critique showed the benchmark would partly measure the model's guesses, and could not tell releases or noise apart:
- **Definitions live in the Questions,** not the system prompt. Each Question that needs a definition states it: shipped orders, after discounts, any status, Johannesburg time. That is what a careful Staff member would type, and it keeps the system prompt free of a Semantic model (D-037).
- **The sample Database removes ambiguity:**
  - a `discount_rate` fraction;
  - every timestamp at 12:00 UTC except one deliberate cancelled batch;
  - no ties within 1% or one unit;
  - an odd count for the median;
  - no `,` or `=` in names;
  - order ids from 10001.
- **Three runs per invocation,** with each run's correctness and give-up, and their mean, minimum and maximum. Sonnet 5.5 fixes its sampling, so one run cannot separate a release's change from the model's own variance. The PRD's targets are judged on the mean.
- **The Server's version names the deployed Worker.** `initialize` reports `<package version>+<Worker version id>` through Cloudflare's `version_metadata` binding, so each report states the release it measured. This changes the Server, and ships with S-004.
- **The give-up count is cumulative per Question.** It counts only results starting "The query was not accepted" (D-082, D-092).
- **400,000 input tokens per Question** is the cap, with a cost estimate in the spec and the real cost in the first report.
- **Expected answers** are stored once from the reference SQL, reviewed at code review, and cross-checked across Questions. This is so a wrong reference SQL is caught by more than its own output.
Alternatives rejected: putting a time-zone and revenue convention in the system prompt (a Semantic model by another name); one run per release (no measure of noise); five runs (more than twice the cost for a modest gain in precision).

## D-094 — Resolving S-004's spec hold; one run by default; the question set approved
Decided by: human | Date: 2026-10-25 | Phase: slice-spec (S-004)
Rationale: the product owner's answers to the gate-2 hold: "Apply all, then pass", "Approve the set" and "1 run by default". The four gaps are resolved as the spec's Revision 3 note records:
- seed rules and rewordings;
- Judge format tolerance;
- Refusals recorded by sentence;
- the `VERSION_METADATA` binding, with Q-037 for containers.

The 40 Questions are the benchmark for this iteration. A benchmark invocation makes one run unless `--runs N` asks for more, which supersedes D-093's three. A single run's figures stand for a release, and several runs add their mean, minimum and maximum.
Alternatives rejected: three runs by default (tens of US dollars an invocation); a third critique before passing.

## D-095 — How S-004's sample Database and expected answers are built
Decided by: human (confirmed 2026-10-31 at the S-004 verification gate) | Date: 2026-10-25 | Phase: implement (S-004)
Rationale: choices made building T-001 to T-003 that the spec leaves open:
- **The sample is generated, then committed literally.** `bench/src/sample.ts` builds the SQL from a seed with a fixed pseudo-random generator. `bench/build-sample.ts` tries seeds in order against Docker PostgreSQL until every tie check holds, then writes `bench/sample-db.sql` and the expected answers. The file's first line names its seed, and the determinism test checks that the generator rebuilds the file byte for byte.
- **Clear answers are built in where chance would make them close:**
  - one customer orders far more than the rest (B-12);
  - one shipped order is six times the usual size (B-30);
  - one product's orders are returned more often (B-37);
  - weekday and month weights favour one day and one month (B-24, B-15);
  - Q4 2025's targets sit 6–12% either side of actual revenue (B-19).

  Seed 2 is the first whose remaining margins all clear 1%, such as B-35's tenth and eleventh customers.
- **The Questions' source is `bench/src/question-set.ts`.** `bench/questions.json` is that set with the expected answers added, and a test checks the two agree.
- **Every reference query is one the Server would accept,** with each table schema-qualified and each column qualified (S-003). The test for B-39 and B-40 then asserts that the Server refuses them because the data is withheld, rather than for how the query is written. When B-39 was first written unqualified, it was refused for qualification, and the test passed for the wrong reason.
- **The sample creates no role.** It grants to `sqlmcp_reader`, which exists in Supabase with a password set out of band (S-002). Locally, the test and the build script create it first.
Alternatives rejected: computing the tie margins in TypeScript beside the generator (a second implementation of every answer); searching seeds with no answers built in (B-30's top order rarely clears 1% by chance).

## D-096 — Resolving S-004's code review; the Judge follows the spec's text rules
Decided by: human | Date: 2026-10-30 | Phase: review (S-004)
Rationale: the product owner's answers to the review hold (docs/slices/S-004/review.md): "Fix nine, defer T-010" and, for the Judge, "Tighten to the spec". Nine gaps are fixed in this slice:
- **Docs and register:**
  - the README names the package folder;
  - the fixture rename is recorded (D-097);
  - `close()` is renamed.
- **Behaviour, each with a test:**
  - the Worker adapter's reading of `VERSION_METADATA`;
  - redaction of every credential in use;
  - token renewal that survives a failed reconnect;
  - a Sign-in that times out and says why;
  - the Server's own tool names and Refusal prefix.
- **The Judge:**
  - text compares ignoring case, surrounding spaces and a trailing full stop, with inner runs of space collapsed rather than removed;
  - Markdown is stripped only around the line and around the value.

T-010 is not a gap to fix here. It is the live run, made after deploy and checked at verification, as the spec's task list already says.
Alternatives rejected: keeping the lenient Judge and amending the spec; accepting the gaps as they stand.

## D-097 — The S-002/S-003 fixtures were kept as `sqlmcp_test_s003`, and the sample was loaded in compact form
Decided by: human (confirmed 2026-10-31 at the S-004 verification gate) | Date: 2026-10-30 | Phase: build (S-004, T-009)
Rationale: the Supabase connector declined `DROP SCHEMA sqlmcp_test CASCADE`, and an UPDATE with no WHERE clause, without asking the product owner. The old schema was therefore renamed to `sqlmcp_test_s003` rather than dropped. Its tables (`customers`, `orders` with 504 rows, `staff`) stay owned by `postgres` with their S-002 grants to `sqlmcp_reader`. They are outside the Deployment's Boundary (`{"schemas":["sqlmcp_test"]}`), so the Server neither lists nor queries them.

`sqlmcp_test` was built from `bench/sample-db.sql`'s statements, with the two large INSERTs sent as compact `unnest` forms in chunks. The result was verified against Docker by per-table md5, every table identical. The md5s order rows with `COLLATE "C"`, because Supabase's collation sorts text differently from Docker's.

The old schema can be dropped by anyone with `postgres` access, `DROP SCHEMA sqlmcp_test_s003 CASCADE;`, once no rollback to S-003's data is wanted.
Alternatives rejected: asking the product owner to paste the 158 KB file into the SQL editor; dropping the old tables one by one, which the connector would also decline.

## D-098 — Resolving S-004's second review; a run stops when its Sign-in cannot be renewed
Decided by: human | Date: 2026-10-31 | Phase: review (S-004)
Rationale: the product owner's answers to Review 2's hold (docs/slices/S-004/review.md): "Fix all four" and, for a refused renewal, "Stop and report". The four fixes:
- **The Judge** removes Markdown and a trailing full stop around the value in either order, and around each list item, map key and map value. `**Olive Oil 5L**.` is then judged as `Olive Oil 5L`.
- **Mid-run renewal** uses the cached Refresh token only and never opens a browser. While the current access token is still valid, a failed renewal leaves the run on the current connection, and the next call tries again. Once that token has expired with no renewal, the invocation stops:
  - the Question in hand ends as an error naming the reason;
  - the rest are marked "not reached";
  - the report is written with what it has;
  - the command exits non-zero, because not every run completed.

  The browser Sign-in, at the start of an invocation only, waits at most ten minutes. D-096 left that value unstated.
- **The Worker's dependencies** are built by a function the tests call, so `VERSION_METADATA` → `serverVersion` is tested as worker.ts wires it.
- **The Sign-in cache's secrets** are listed by signin.ts, which owns the cache, rather than read a second time by the report.

Alternatives rejected: one browser attempt per refused renewal (an unattended run would still stall for ten minutes); accepting the version-test and cache gaps.

## D-099 — S-005's trial holds R-013's hour; the time to a first answer is recorded without a target
Decided by: human | Date: 2026-10-31 | Phase: slice-spec (S-005)
Rationale: the product owner's answer, "R-013's hour, log the rest". The slice backlog's S-005 line puts Sign-in and Staff members answering inside the hour. R-013 and the PRD metric end the hour when the Deployment is deployed, connected and reachable, and leave Identity provider setup and granting outside it. The trial is held to R-013, and also records the clock time at Sign-in working and at the first answered question.
Alternatives rejected: holding the whole run to the hour, which is stricter than R-013 and would need it amended.

## D-100 — The product owner runs S-005's deployment trial, and the log says they are not new to the project
Decided by: human | Date: 2026-10-31 | Phase: slice-spec (S-005)
Rationale: the product owner's answer, "Me, with a caveat". Their time is a lower bound, because they wrote the Server and know its accounts. It still tests whether the docs are complete, since every stall is recorded and fixed. The PRD metric's run by an engineer new to the project stays owed for the release (Q-039).
Alternatives rejected: waiting for a person new to the project before S-005 can pass; a fresh Claude session following the docs, which is not the engineer the metric names.

## D-101 — The Deployment kit runs on Workers Free and recommends Paid for real use
Decided by: human | Date: 2026-10-31 | Phase: slice-spec (S-005)
Rationale: the product owner's answer, "Free works; Paid for production". The project test Deployment has run on Workers Free from S-002 to S-004, the benchmark included, with a 595.70 KiB gzipped bundle. ADR-005 says the parser's WebAssembly does not fit the free plan, and that no longer holds (Q-038). Paid is recommended because Free limits CPU time per request and requests per day, and keeps Workers Logs 3 days, not 7.
Alternatives rejected: requiring Paid, as ADR-005 has it, which charges every Operator before they can try it; documenting Free alone with no recommendation.

## D-102 — The Deployment kit includes a setup command that runs Wrangler for the Operator
Decided by: human | Date: 2026-10-31 | Phase: slice-spec (S-005)
Rationale: the product owner's answer, "Add a setup script". `npm run setup` asks for the values and runs Wrangler's own commands: Hyperdrive with caching disabled, the config, `SERVER_SECRET`, the deploy and the smoke checks. `npm run setup -- signin` adds the Identity provider later. It stays within ADR-009: each step is a Wrangler command the guide also names, so nothing is click-through console work.
Alternatives rejected: docs, a config template and the SQL script alone, which leave the Operator to type each Wrangler command and its secrets by hand.

## D-103 — How S-005's setup command handles its files and the Database account's password
Decided by: model, confirmed by human ("Confirm all", 2026-11-07) | Date: 2026-10-31 | Phase: slice-spec (S-005)
Rationale: choices the spec makes that the answers above leave open:
- **The Operator's config** is written to `wrangler.<worker name>.jsonc` at the package root, which `.gitignore` covers. The project's own `wrangler.jsonc` stays the project test Deployment's.
- **The Database account's password** goes only in the body of a request to Cloudflare's Hyperdrive API, authorised with the token Wrangler's sign-in holds, read through `wrangler auth token`. Wrangler's `hyperdrive create` and `update` take it only as an argument (Wrangler 4.149), where it would show in the process list. Revised after the spec's first critique, which found this route.
- **Wrangler is run** as `process.execPath` with `node_modules/wrangler/bin/wrangler.js` and an argument array, never through a shell, `npx` or `npm`. That keeps command lines out of npm's log, and avoids `cmd.exe` on Windows.
- **The deployment trial log** is `docs/deployment-trials.md`, one entry per trial, newest first.
- **Names:** the Database account script takes the role's name as a placeholder, suggesting `sqlmcp_reader`, and stops if the role exists. The Hyperdrive config is named after the Worker.
This departs from D-102's "each step is a Wrangler command" in one place, the Hyperdrive config, which setup makes through Cloudflare's API. The guide names that call, so it is no more hidden than a Wrangler command.
Alternatives rejected: overwriting `wrangler.jsonc`, which would lose the project's own config; Wrangler's own Hyperdrive commands, which put the password on a command line; asking the Operator for a separate Cloudflare API token, which is one more credential to create inside the hour; a fixed role name, which collides with an existing Deployment's account in the same Database.

## D-104 — Until the first release is tagged, Operators deploy from the default branch
Decided by: model, confirmed by human ("Confirm all", 2026-11-07) | Date: 2026-10-31 | Phase: slice-spec (S-005)
Rationale: operations.md's release model, a `vX.Y.Z` tag that CI builds, does not exist yet: there is no tag and no CI. S-005's kit therefore deploys from a clone of the repository's default branch. An Operator upgrades with `git pull`, then redeploys with their config. Rollback is `wrangler rollback`. The token format's `v` has been 1 since it was written (`src/signin/tokens.ts`), so no rollback yet crosses a format change. Until releases carry notes, a commit that changes `v` says so in its message, and the guide tells Operators to look for it. The tagged release is owed before the release ships (Q-039).
Alternatives rejected: building the tag-and-CI release inside S-005, which is not what the slice delivers and would set S-006's container release for it; leaving the ref unstated.

## D-105 — The Database account script lists what the new role can read, and the guide says to set a Boundary if it is not empty
Decided by: model, confirmed by human ("Confirm all", 2026-11-07) | Date: 2026-10-31 | Phase: slice-spec (S-005)
Rationale: S-002's deploy record asks S-005 to settle Supabase's grants to `PUBLIC`, which an Operator Deployment with no Boundary would show. On the AI Golf App project, on 2026-10-31, a login role with no grants could read no table or view outside the schemas granted to it, so the kit's default of no Boundary (D-075) shows nothing. Other Supabase versions or extensions may differ. So the script's last statement lists every table, view and column the new role can read outside the system schemas. If that is not empty, the guide tells the Operator to name their own schemas in the Boundary when setup asks.
Alternatives rejected: defaulting the Boundary to `public`, which contradicts D-075 and hides the Operator's other schemas; excluding Supabase's own schemas in the Server, a Server change with a list Supabase can change; saying nothing, which S-002's record ruled out.

## D-106 — S-005's setup command generates the Database password, rebuilds the shared config on every deploy, and can adopt its own Worker
Decided by: human | Date: 2026-11-01 | Phase: slice-spec (S-005)
Rationale: the product owner's answer to the spec's gate-2 hold, "Fix all five", the fixes as offered:
- **The Database account's password** is generated by the setup command and never shown. Supabase receives only its SCRAM-SHA-256 verifier, in SQL the command prints for the Operator to run, as S-002 did for the project test Database. The plain password reaches only Hyperdrive, through D-103's API request. It never sits in Supabase's saved SQL snippets or PostgreSQL's statement log.
- **Shared config fields** live in `deploy/cloudflare/wrangler.template.jsonc`, kept equal to the project's own `wrangler.jsonc` by a test. The Operator's file holds only their own part. `npm run setup -- deploy` merges the two at every deploy, so an upgrade by `git pull` (D-104) never deploys stale fields.
- **A lost config file** is recovered by adopting the Worker: setup recognises a Worker it made by its same-named Hyperdrive config, and adopts it once the Operator types the name again.
- **Cloudflare account:** asked when Wrangler's sign-in reaches more than one, and written to the config.
- **Monitoring:** the guide gives each signal in operations.md's monitoring table and where to watch it on Cloudflare.
Alternatives rejected: a password the Operator types into Supabase's SQL editor; a config file copied once at setup; deferring monitoring to a later slice.

## D-107 — S-005's spec passes after gate 3's two fixes, without a fourth critique
Decided by: human | Date: 2026-11-01 | Phase: slice-spec (S-005)
Rationale: the product owner's answer to gate 3's hold, "Fix both, then pass".
- **A rerun after an orphaned role** issues `ALTER ROLE` with a new verifier.
- **A rerun keeps the fields it did not ask about,** and adoption reads the Worker's current settings back from Cloudflare.
- **The monitoring test checks thresholds too.**

The gate is recorded as passed on these fixes. Code review and the trial are the next checks.
Alternatives rejected: a fourth critique, which each earlier round showed would likely find something in the newest fixes; accepting both gaps.

## D-108 — Choices made building S-005's setup command
Decided by: model, confirmed by human ("Confirm all", 2026-11-07) | Date: 2026-11-01 | Phase: build (S-005)
Rationale: details the spec leaves open, settled while building T-001 to T-007:
- **The Operator's file is first written at step 3,** before the Database account's SQL is shown, not at step 5. It records the role's name without a Hyperdrive config id. A rerun can then tell an orphaned role (D-107) from a new one, even after the setup process ended.
- **A new Worker skips `wrangler secret list`.** Setup knows from step 2 that no Worker exists, so it puts `SERVER_SECRET` straight away.
- **A rerun updates an existing Hyperdrive config without a password.** Only the host, port, database, user and caching are sent, so Hyperdrive keeps the password it holds.
- **The tenant question** takes any id without spaces, slashes or colons, or an https issuer URL. A wrong tenant is caught by the Sign-in smoke checks at Entra ID itself.
- **`npm run setup -- remove` runs `wrangler delete <worker> --force`.** Setup has already confirmed by having the name typed again, and without `--force` Wrangler would wait on a prompt no one sees.
- **`PERMISSION_TIER`:** the guide says to leave it unset, because the Server reads only `read-only` this release.
Alternatives rejected: writing the file only at step 5, which loses the orphaned role; strict GUID checking of the tenant, which refuses tenant domain names Entra accepts.

## D-109 — Review 1's rework: one Database account SQL that resets only the role setup marked, and secrets read from the Worker's settings
Decided by: model, confirmed by human ("Confirm all", 2026-11-07) | Date: 2026-11-01 | Phase: review rework (S-005)
Rationale: S-005's first code review failed on three blockers (docs/slices/S-005/review.md). Fixing them needed these choices:
- **One SQL for every run.** `database-account.sql` creates the role and marks it with a comment naming its Deployment. Run again with the same Deployment's mark, it sets the new password. Any other existing role is refused and left untouched. Every run prints it: the first run, a rerun after any stop, a reused Hyperdrive config and the `password` form. A rerun can then never give another Deployment's role a new password, and never prints an `ALTER ROLE` for a role that does not exist.
- **SERVER_SECRET's presence is read from the Worker's settings,** which list secrets by name, and no longer from `wrangler secret list`. A failure to read them stops setup, and is never taken as "no secret". This supersedes D-108's bullet on `secret list`.
- **A reused Hyperdrive config gets the new password** whenever step 3 made one.
- **Unexpected failures:** a Cloudflare API error becomes a stop naming the request and `npx wrangler login`. Wrangler output that does not parse is named without being echoed. The entry point prints any other error as one line.
- **A hidden prompt refuses to run without a TTY,** because the terminal itself would echo the secret.
Alternatives rejected: separate CREATE and ALTER scripts, chosen by setup's guess at whether the role exists, which is what let a rerun take over another Deployment's role; keeping `wrangler secret list` and stopping on its failure, which keeps two answers to one question.

## D-110 — Review 2's rework: adoption asked first and restoring everything, the role mark naming the account, and the spec brought in line
Decided by: model, confirmed by human ("Confirm all", 2026-11-07) | Date: 2026-11-01 | Phase: review rework (S-005)
Rationale: the product owner answered review 2's hold with "Fix all, then one last check". The fixes needed these choices:
- **Adoption is asked before the questions,** when no config file for that Worker name is on disk. Adopting then asks nothing else: the file is rebuilt from the Worker's settings and its Hyperdrive config, and the Database account is read from that config's user. A fresh install's defaults can then never replace an adopted Deployment's Boundary or Row limit. A new Deployment answers the extra question by pressing Enter.
- **The role's mark names the Worker and its Cloudflare account,** because a Worker name is unique only within an account. The removal SQL drops the role only if it carries that mark.
- **Changing the Database account on a rerun** prints that role's SQL and gives Hyperdrive a new password, as for a new Deployment.
- **Only Cloudflare's code 10007 means "no such Worker".** Any other 404 on a Worker's settings is an error, so it can never lead to a new `SERVER_SECRET`.
- **Ctrl-C or closed input at any prompt** stops setup with one line naming the command to rerun. Readline uses terminal mode only on a TTY.
- **Smaller points the spec now states:**
  - the port defaults to `5432`, the session pooler's;
  - the Cloudflare account is asked last, after the login is read;
  - `wrangler delete --force` also deletes a Worker that other Workers bind to, which the guide's removal accepts.
- **The spec** was edited in its setup command section, Proven by, and T-006's title and tests, so it states what D-109 and this decision built. The product owner passed the spec before these changes. They are listed for confirmation at verification, with D-108 to D-110.
Alternatives rejected: asking every question on adoption with the Worker's values as defaults, which asks the Operator to confirm a dozen values setup already has; keeping the mark to the Worker name.

## D-111 — The Server is published as a clean copy, `mcp/sql-mcp`, exported from this folder; partly answers Q-039
Decided by: human | Date: 2026-11-01 | Phase: verify (S-005)
Rationale: the product owner's answers before the T-008 trial: "Operator kit + code + tests", "Remove everywhere" and "An export script". On where the copy lives, the first answer was a new public GitHub repository. The product owner then settled it as: "I want the clean copy to live alongside sql-mcp-server, but with the name sql-mcp". The licence holder is Prinsloo AI, and the first release is v0.1.0. An Operator should find a folder that holds the Server and its Deployment kit, with no trace of this development process.
- **The clean copy** is the folder `mcp/sql-mcp` in the prinsloo-ai repository, beside this one. The folder holds nothing of this process. A clone of prinsloo-ai still brings `mcp/sql-mcp-server` and the repository's history with it. The same export can fill a repository of its own later.
- **It holds** `src/`, `deploy/`, the smoke scripts, `test/` (without the benchmark's tests), the package and TypeScript files, a development Wrangler config, the README, a LICENSE, the security material, and two new Operator documents: a settings reference and a development guide.
- **It leaves out** `.sdlc/`, the pipeline documents (discovery, journeys, PRD, domain model, architecture, system spec, slices), `bench/` and `inputs/`.
- **References to this process are removed at the source,** so both repositories say the same. That covers register and phase IDs (D-, Q-, R-, J-, S-, T-, ADR-) and the pipeline documents' names, in code comments, messages, tests and documents.
- **An export script** builds the public tree from an explicit list of what to include. It rewrites the few files that must differ: the development Wrangler config loses the project test Deployment's identifiers, and the package script for the benchmark goes. It refuses to finish if any excluded file, pipeline reference or project identifier remains. It is rerun for each release, which gives Q-039's tagged release its home.
Alternatives rejected: a branch of this repository, which keeps the pipeline one click away; copying once by hand, which drifts; leaving the IDs, which then point at documents that are not there.

## D-112 — Review 4's rework of the clean copy: what the export keeps, what may differ, and what is accepted
Decided by: model, confirmed by human ("Confirm all", 2026-11-07) | Date: 2026-11-01 | Phase: review rework (S-005, T-009)
Rationale: review 4 failed T-009 on one blocker. Fixing it, and its gaps, needed these choices:
- **The export stages, then swaps.** A copy is built and checked in a temporary folder. Only one that passes replaces the target, so a refused copy never reaches the committed folder.
- **An earlier copy is recognised by its contents:** `src/worker.ts` and the kit's guide present, and no `release/`, `.sdlc/`, `.git` or `bench/`. The LICENSE's holder no longer decides it. A re-export keeps `node_modules/`, `.dev.vars`, `.wrangler/` and any Operator file, `wrangler.<worker>.jsonc`, which are a tried copy's local state.
- **The check reads every text file,** whatever its extension; a NUL byte marks a binary file, which is skipped. It also catches process words without an ID: slice, code review, design review, re-review.
- **The clean copy has no `deploy` script.** It would deploy the development config; Operators deploy with `npm run setup -- deploy`.
- **What the settings reference may word differently from the system spec,** and its test allows:
  - the variables' purpose, example and source, written for this release's one Host;
  - the Statement execution limit, which names Cloudflare's limits only;
  - the monitoring sources, written for Cloudflare.

  Variable names, secret flags, limit values and breaches, and monitoring thresholds must match. The write tiers' limits and the Worker bundle's build limit stay in the spec only.
- **Accepted as they are:**
  - `@anthropic-ai/sdk` stays in the clean copy's devDependencies, because removing it means regenerating the lockfile, which needs the network. Nothing in the copy imports it.
  - The setup tests' `TRIAL` fixture keeps its name: a trial Deployment is an ordinary thing for an Operator to make.
Alternatives rejected: deleting a refused copy after writing it into the target, which leaves a window where it is there; a marker file in the copy, which would itself be a trace of the export.

Added after review 5, on the product owner's "Fix all, then one more check":
- **The swap moves the old copy aside,** into a folder beside the target, and moves it back if writing the new one fails partway. A locked file on Windows can no longer leave the target half-replaced.
- **A re-export also keeps `.dev.vars.<env>` and `.env`.** It recognises Operator files by the kit's own pattern, so the two cannot drift apart.
- **The word check also catches** "Gate 1"-style and "amendment gate" wording, "critique", and the pipeline's own file names (`spec.md`, `review.md`, `pipeline.json` and the like). It lets through code that only looks like a word: a `.slice(` call, or a package named `slice-ansi`. The bare word "gate" stays allowed, because `/mcp gate` names the Sign-in gate.
- **Accepted:** a UTF-16 text file would be read as binary and skipped. The Server's files are UTF-8, and nothing in the copy is UTF-16.

Added after review 6, on the product owner's "Fix all, then a seventh check":
- **The swap restores exactly what it moved.** It records each old entry it moves aside, and whether copying has begun. If the move fails partway, only the moved entries go back. If the copy fails, only then are the copy's files removed before everything moved goes back. If an entry cannot be put back, the error names it and the folder that still holds it, rather than claiming the target was restored. A test forces a failure at each of those points, with staged names equal to the old ones, as a real re-export has.
- **`.dev.vars.example` is the copy's own file,** so it is replaced and checked like any other. Only local secrets, `.dev.vars`, `.dev.vars.<env>`, `.env` and `.env.<env>`, are kept.
- **Every kept secret file is gitignored,** in the copy and in this folder: `.dev.vars*` but `.dev.vars.example`, and `.env*`.
- **The word check takes every form:** "slice" in any form but a `.slice(` call and the `slice-ansi` package, "Gate 2", "Gate-2" and "Gates 1 and 2", and the pipeline's file names in any case.

Added after review 7, on the product owner's "Simplify the swap, then pass", which replaces the swap described above:
- **Moving the old copy aside is the check that it can be replaced.** If any old entry cannot be moved (a file in use), the entries just moved go straight back, and the target is as it was. If one cannot go back either, the error names it, with its cause, and the folder that holds it. Only when every old entry is aside is the new copy written. If that write fails, nothing is undone: the error says the copy is incomplete and where the previous one is, and exporting again mends it.
- **One list defines a local file:** the copy's .gitignore, `GITIGNORE` in the export. The export keeps exactly the names that list ignores, so nothing ignored is lost and nothing kept can be committed. A test checks this against real git, with `git status --ignored`, in both directions. `git check-ignore` is not used, because it reports a name that a negated pattern matches as matched.
- **The slice words** are slice, slices, sliced and slicing. A compound such as "subslice" is not caught, and the comment says so.
Alternatives rejected: undoing a failed write by moving the old copy back over it, the approach reviews 5 to 7 found new faults in each time.

## D-113 — The MS SQL Server slices test on Azure SQL Database `mcp-test`, in resource group `ai-dev`; answers Q-022
Decided by: human | Date: 2026-11-07 | Phase: slice-spec (S-006)
Rationale: the product owner's answer to Q-022. Tenant `Prinsloo147.onmicrosoft.com`, subscription `f3773fcf-7f0c-445f-9184-b50b3e74a99c`, resource group `ai-dev` in Central US, logical server `prinslooai.database.windows.net`, database `mcp-test`. The product owner confirmed that a `sqlmcp_test` schema and a dedicated Database account can be created there. The Container App, its environment, Log Analytics workspace and Key Vault go into the same resource group. The database's tier was not stated: if it is serverless with auto-pause, the first connection after a pause can exceed the 5-second connect limit and end as a Database error of class `connection`.
Alternatives rejected: S-006 creating a new database, which the product owner did not choose.

## D-114 — A container Deployment reports the package version alone; answers Q-037
Decided by: human | Date: 2026-11-07 | Phase: slice-spec (S-006)
Rationale: the product owner's answer to Q-037, "Package version only". `initialize` on the Node adapter reports `SERVER_INFO.version` with no deploy id. A benchmark report on MS SQL Server (S-008) therefore cannot tell two deploys of the same package version apart, so its run record names the image tag instead.
Alternatives rejected: the image tag passed by Bicep as a setting and reported as `<version>+<tag>`.

## D-115 — The container image is published to GHCR, public, as `ghcr.io/prinsloopower/sql-mcp`
Decided by: human | Date: 2026-11-07 | Phase: slice-spec (S-006)
Rationale: the product owner's choice of registry, which operations.md leaves to the first slice that builds the image. It is public, so an Operator's Container App pulls it without credentials, and it costs nothing. The image is named after the clean copy (D-111), and tagged `X.Y.Z` and with the commit SHA (operations.md).
Alternatives rejected: a private Azure Container Registry, which needs pull access per Operator and costs about US$5 a month; both registries.

## D-116 — Choices made specifying S-006
Decided by: human (confirmed 2026-11-08 at the system-spec amendment gate; "Allow Azure services") | Date: 2026-11-07 | Phase: slice-spec (S-006)
Rationale: choices the spec makes that the system spec and D-113 to D-115 leave open:
- **The account check on Azure SQL Database skips the server-level checks,** because a user database cannot read server-scope permissions (`EngineEdition = 5`). The server admin login maps to `dbo`, so it is still caught as `db_owner`.
- **MS SQL Server's results map onto the existing `AccountFlags`:** `superuser` for `sysadmin`, `CONTROL SERVER`, `SELECT ALL USER SECURABLES`, `db_owner` and database `CONTROL`; `readAllData` for `db_datareader` and database `SELECT`. The other three flags are always false. This keeps `bypassesGrants` and its callers unchanged.
- **The liveness probe is TCP, not `/healthz`.** `/healthz` answers 503 when the Database is unreachable or unsafe. A liveness probe on it would restart a healthy container in a loop, and a readiness probe would take Sign-in and metadata offline with it, which D-077 keeps answering.
- **The Database account signs in with a password in Key Vault,** not the Container App's managed identity. The same kit then works for SQL Server reachable from Azure, which has no Entra identity.
- **The Database firewall allows Azure services.** Container Apps on the consumption plan have no fixed outbound address. This lets any Azure-hosted client reach the server's login endpoint, though not past authentication. The guide and the Security material say so. Private networking stays deferred.
- **No Azure setup command yet.** The guide gives `az` commands, and S-008's timed trial shows whether one is needed.
Alternatives rejected: a new engine-neutral account-check interface, which changes S-002's tested code for naming alone; a `/healthz` liveness probe; managed identity authentication; fixed outbound IPs through a NAT gateway, which adds cost and setup inside the hour.
Revised after the spec's first critique: the bullet marking user-defined types unreadable is withdrawn. D-085 already answered Q-034, so every MS SQL Server column is readable, and D-081 governs how its type is shown.

## D-117 — Revising S-006's spec after its first critique
Decided by: human (confirmed 2026-11-08 at the system-spec amendment gate) | Date: 2026-11-07 | Phase: slice-spec (S-006)
Rationale: the gate-1 critique failed the spec (docs/slices/S-006/spec.md). The fixes needed these choices:
- **The Azure kit deploys in two stages.** `base.bicep` makes the Log Analytics workspace, the Container Apps environment, the identity and the Key Vault. It grants the Operator Key Vault Secrets Officer on that vault, and outputs the final `publicUrl`. The Operator then registers in Entra ID and writes the secrets, and `app.bicep` makes the Container App. Key Vault references are resolved when a revision is made, so the secrets must exist first. An RBAC vault gives a resource group Owner no right to write them without that role.
- **Two new `Deps` fields carry the Engine and runtime differences:** `classify`, and `adapterConfigError` for settings only the Node adapter requires. `readConfig` and the Worker are unchanged.
- **The routes D-081 refuses on PostgreSQL have MS SQL Server equivalents,** and they are refused the same way: `db_securityadmin`, `db_accessadmin`, `ALTER ANY ROLE`, `ALTER ANY USER`, `ALTER ANY APPLICATION ROLE`, `IMPERSONATE` on a user, and `IMPERSONATE ANY LOGIN`. They map to `createRole`, PostgreSQL's flag for the same risk.
- **The Allow-list is read with `HAS_PERMS_BY_NAME` per column alone.** It counts table-level and column-level grants and denies, so data-model.md's `fn_my_permissions` per table adds nothing. The system spec is out of step until Q-041 is applied.
- **The 1 MiB body limit is enforced in the shared app,** so the Worker gains it too. operations.md states it for every Deployment, and nothing enforced it before.
- **Deploys and rollbacks name the SHA tag.** Hand pushes overwrite `X.Y.Z` (D-104).
- **`PUBLIC_URL` is a parameter when given,** and computed from the environment's default domain otherwise, so a custom domain still works.
Alternatives rejected: one template with a pre-existing vault parameter, which leaves the Operator to make the vault and its roles by hand; changing `readConfig` to require the Node adapter's settings, which would have to tell the runtimes apart; leaving the D-081 routes to S-007, which would run the Agent's SQL as an account the check had not fully judged.

## D-118 — S-006's gate-2 hold: monitoring by guide queries, and the fixes that go with it
Decided by: human | Date: 2026-11-07 | Phase: slice-spec (S-006)
Rationale: the product owner's answers to gate 2's hold, "Guide queries only" and "Fix all, then re-critique".
- **Monitoring.** The Azure guide gives each operations.md signal other than `/healthz` as a Log Analytics query with its threshold, for the Operator to save as an Azure Monitor alert, as the Cloudflare guide does (D-106). The templates create no alert rule or action group.
- **The image holds one bundle.** esbuild inlines every dependency into `dist/server.js`. The image has no `node_modules`, so `pg` and the PostgreSQL parser stay out without changing `package.json` for the Worker. If a dependency of `mssql` cannot be bundled, the build fails rather than shipping a partial image, and the build record says which one.
- **The fixes as offered:** stage 1 needs Owner or User Access Administrator; the 413 is counted as the body streams; the error number decides the class at connect and request time; a `readConfig` failure is named before the adapter's; `DATABASE_URL` is trimmed; nested-role tests are named per route.
Alternatives rejected: alert rules in `base.bicep`; deferring monitoring to S-008; passing on these fixes without a third critique.

## D-119 — S-006's gate-3 hold: the 5xx signal as a metric alert on a count, and the fixes that go with it
Decided by: human | Date: 2026-11-07 | Phase: slice-spec (S-006)
Rationale: the product owner's answers to gate 3's hold, "Metric alert on a count" and "Fix all, then re-critique".
- **5xx.** Container Apps reports response status only as its `Requests` metric, and a metric alert cannot express a share of requests. The guide's alert fires at more than 1 5xx response in 15 minutes. That is stricter than operations.md's "more than 1% of requests over 15 minutes, with at least 20 requests", so it calls a human sooner and more often. operations.md's figure stands for Cloudflare, and the Azure difference joins Q-041's list.
- **The fixes as offered:**
  - the guide gives a login plus a user for SQL Server outside Azure SQL;
  - the fetch guard checks IP-literal hosts;
  - the guide has rotation steps for all three secrets;
  - `logRetentionDays` is limited to 30 to 730;
  - the new packages are named;
  - stage 1 outputs its resource names and stage 2 takes them;
  - the vault is named `kv-<uniqueString(resource group id, app name)>`;
  - object names are built with `QUOTENAME`;
  - the adapter's 5-second connect limit overrides the connection string's.
Alternatives rejected: deferring 5xx to Q-041; a log-based ratio, which needs a diagnostic setting and more Bicep; passing without a fourth critique.

## D-120 — S-006 supports Azure SQL Database only; the account check covers every route to a self-granted bypass
Decided by: human | Date: 2026-11-07 | Phase: slice-spec (S-006)
Rationale: the product owner's answers to gate 4's hold, "Azure SQL only" and "Fix all, then re-critique".
- **Azure SQL Database only.** Container Apps on the consumption plan have no fixed outbound address. A SQL Server on a VM or on-premises could only be reached by opening its port to every Azure address, and that waits for private networking (D-064). This narrows the slice backlog's "or SQL Server reachable from Azure", and environments.md's Operator Deployment row, for this release. Both join Q-041's list. Gate 3's login-plus-user form of the Database account is withdrawn. The Engine adapter still runs against SQL Server 2022 in Docker for the integration tests.
- **The account check's D-081 routes** gain:
  - the `securityadmin` server role;
  - `ALTER ANY SERVER ROLE`;
  - `IMPERSONATE` or `CONTROL` on any one login;
  - ownership of, or `ALTER` on, a database role whose members would bypass grants.
  Every permission is read as an effective permission, so one implied by another, such as `IMPERSONATE` by `CONTROL`, counts.
- **The fixes as offered:**
  - docs/settings.md covers the Azure Deployment;
  - an unparseable `DATABASE_URL` is a configuration error;
  - Azure SQL's 10928 and 10929 are `connection`;
  - the vault name and the packages have tests;
  - the local smoke check uses a reader login and `PUBLIC_URL=http://localhost:8080`.
Alternatives rejected: supporting SQL Server elsewhere by opening 1433 to the `AzureCloud` service tag, with the exposure stated; passing without a fifth critique.

## D-121 — After S-006's spec failed twice: amend the system spec, then split S-006; every Azure deploy restarts the app
Decided by: human | Date: 2026-11-07 | Phase: slice-spec (S-006)
Rationale: S-006's spec reached two gate failures (gates 1 and 5), so the pipeline stopped to fix upstream. The product owner's answer: "Amend the system spec, then split 6", and on gate 5's blocker, "I like this fix: force a restart on every deploy and say how to confirm the new value is live".
- **The system spec is amended first,** for what S-006's gates had to decide inside the slice:
  - a complete definition of the MS SQL Server Database account check;
  - secrets and rotation on Azure;
  - monitoring on Azure, `/healthz` and 5xx included;
  - `PUBLIC_URL` on Azure;
  - Azure SQL Database as the only MS SQL Server target (D-120);
  - the Allow-list statement.
  The amendment answers Q-041, and goes to the product owner's gate.
- **S-006 is then split in the slice backlog:** first the Node adapter, the container image and MS SQL Server's catalog and account check, proven locally and in Docker; then the Azure kit and the live Deployment. The backlog goes to the product owner's gate.
- **Rotation on Azure:** every stage-2 deploy forces a new revision, so a changed Key Vault secret is read again. The guide says how the Operator confirms the new value is live.
- The current S-006 spec, its critique findings and D-113 to D-120 are kept as the record, and the split slices' specs start from them.
Alternatives rejected: fixing gate 5's findings and passing on the product owner's word; amending the system spec without splitting the slice.

## D-122 — The MS SQL Server Database account check is a closed list; `/healthz` is watched externally on both clouds; answers Q-041
Decided by: human (confirmed 2026-11-08 at the system-spec amendment gate) | Date: 2026-11-07 | Phase: system-spec (amendment, D-121)
Rationale: the system-spec amendment D-121 asked for.
- **The MS SQL Server account check passes only what it lists** (security.md, Database account check):
  - not `dbo`, and not the database owner;
  - no fixed role but `public`;
  - owns nothing;
  - database grants only `CONNECT`, `public`'s two default `VIEW ANY COLUMN … KEY DEFINITION`, and `SELECT` on schemas, tables and columns;
  - server grants only `CONNECT SQL` and `VIEW ANY DATABASE`.
  
  S-006's gates 1, 4 and 5 each found a route past the grants that D-077's and D-081's lists did not name, such as `db_securityadmin`, `IMPERSONATE` on one login, role ownership, schema `ALTER` and `db_ddladmin`. A list of what is refused can always be extended by one more route. A list of what is allowed refuses routes nobody has named. Every route those lists or S-006's critiques named fails the new check. PostgreSQL keeps D-077 and D-081's form, which S-002 built and tested.
- **`/healthz` is watched by an external monitor the Operator chooses, on both clouds.** Container Apps' probe is TCP, because a probe can only restart a replica or take it out of service. `/healthz` answers 503 while the Database is unreachable or unsafe, which a probe would turn into an outage of Sign-in.
- **Q-041's wording items** are applied:
  - the Allow-list statement (data-model.md);
  - `PUBLIC_URL` on Azure, the `VERSION_METADATA` binding and Azure SQL Database only (environments.md);
  - the account check (security.md);
  - 5xx as a count, the two-stage deploy with forced revisions, and the 1 MiB limit's enforcement (operations.md).
Alternatives rejected:
- extending the refused routes for MS SQL Server, which three critiques in a row showed to be incomplete;
- a closed list for PostgreSQL as well, which changes S-002's built and verified check without a finding against it;
- an Application Insights availability test on `/healthz`, whose shortest interval is 5 minutes, against the 90-second rule.

## D-123 — Revising the system-spec amendment after its critique
Decided by: human (confirmed 2026-11-08 at the system-spec amendment gate) | Date: 2026-11-07 | Phase: system-spec (amendment, D-121)
Rationale: the amendment's critique failed it (4 blockers, 4 gaps, 3 nits; security.md, Critique findings). The fixes needed these choices:
- **The account's principals come from the session's tokens** (`sys.user_token`, and `sys.login_token` where readable), so Entra and Windows groups count. On Azure SQL Database, where server-level membership cannot be read, only a contained SQL-authenticated user mapped to no login passes. environments.md already asked for that form.
- **The list gains what a correct read-only account holds:** `SHOWPLAN`, which ADR-005's plan layer needs; `CONNECT` on endpoints, which `public` holds on SQL Server; `public`'s rows on system objects; and `SELECT` on any object, not only tables, because only user tables are Visible.
- **Ownership is checked in every catalog of owned securables** the supported versions have, both in the database and on the server, and is not limited to eight classes.
- **The list is the read-only tier's.** Each write slice widens it for its own tier, and until then MS SQL Server refuses any tier above `read-only` at start-up.
- **Defaults are measured before the check ships,** on SQL Server 2022 and on `mcp-test`.
- **Rotation confirmation** deletes the old client secret before the Sign-in check, and a failed check means restarting the revision, then checking the reference after 30 minutes.
- **Serverless with auto-pause is supported,** at the cost of one `connection` error after each pause.
Alternatives rejected: listing Entra users as supported on Azure SQL Database, whose group roles a database cannot fully see; a per-tier list written now, before any write tier exists on MS SQL Server; refusing serverless tiers.

## D-124 — MS SQL Server's account check is stricter than PostgreSQL's, by choice
Decided by: human | Date: 2026-11-08 | Phase: system-spec (amendment, D-121)
Rationale: the product owner asked that the MS SQL Server specs match PostgreSQL's apart from what MS SQL Server or Azure cannot support. On how the Allow-list is read, they do: on both Engines, what the Database account is granted SELECT on is what a Staff member sees (ADR-006). The Database account check differs in form, and the product owner's answer was "Keep MS SQL allow-list":
- PostgreSQL refuses a named list of routes past the grants (D-077, D-081). It has few such routes, and all are named.
- MS SQL Server passes only a listed set of grants (D-122, D-123). It has many routes, and S-006's critiques found a new one three times running.

So an account PostgreSQL accepts can be refused on MS SQL Server: one with an extra non-SELECT grant, or one that owns a table. The Deployment kit and the Security material state the difference.
Alternatives rejected: a named list of refused routes for MS SQL Server, matching PostgreSQL's behaviour but open to an unnamed route; the closed form on both Engines, which reopens S-002's verified check.

## D-125 — S-006 is checked against MS SQL Server 2022 in Docker; `mcp-test` is first used live in S-013
Decided by: human | Date: 2026-11-08 | Phase: slices (amendment, D-121)
Rationale: the product owner's answer to the backlog amendment's hold, "Docker SQL Server". The image on the product owner's machine runs against SQL Server 2022 in Docker, the Engine the integration tests use. The Azure SQL firewall therefore keeps allowing Azure services only (D-116), and gains no client-IP rule. `mcp-test`'s `public` defaults, which D-123 measures before the account check ships, are read by running the check's query in the Azure portal's query editor. S-006 ships as an image tag on GHCR, with no Deployment. S-013 is the first live use of `mcp-test`.
Alternatives rejected: a firewall rule for the product owner's public IP, kept until S-013.


## D-126 — Choices made re-specifying S-006 after the split
Decided by: human (confirmed 2026-11-08 at S-006's gate-6 hold; "Confirm all") | Date: 2026-11-08 | Phase: slice-spec (S-006)
Rationale: choices the narrowed spec makes that the system spec, D-121 and D-125 leave open:
- **`AccountFlags` gains `unlisted`,** set when MS SQL Server's closed check fails, and `bypassesGrants` includes it. PostgreSQL always sets it false. Mapping a failed closed check onto `superuser`, as D-116 did for named routes, would name a condition the account may not hold.
- **The local run uses the project's existing Entra ID app registration,** with `http://localhost:8080/oauth/callback` added as a redirect URI. Secrets reach the container through `docker run --env-file`, from a file outside the repository.
- **`sqlmcp_test` and `sqlmcp_reader` are made on `mcp-test` in S-006,** because measuring `public`'s defaults needs the account a Database administrator would make there. S-013 deploys against them.
- **Windows and Entra groups have no test of their own.** SQL Server on Linux in Docker cannot make one. The check reads them through `sys.user_token` with everything else.
- **The Worker is not redeployed.** The shared app's 413 change reaches it at its next deploy. S-006 ships an image tag only (D-125).
- **The `config_invalid` line for a refused account names `DATABASE_URL` only,** as on PostgreSQL, not the condition that failed.
Alternatives rejected: a separate Entra registration for local runs; redeploying the Worker in S-006; naming the failed condition in the operational line, which could carry a Hidden object's name.

## D-127 — S-006's gate-6 hold: a temporary firewall rule, the Azure SQL branch run live, and the fixes that go with it
Decided by: human | Date: 2026-11-08 | Phase: slice-spec (S-006)
Rationale: the product owner's answers to gate 6's hold: "Temporary IP rule", "Run on mcp-test", "Fix all, re-critique" and "Confirm all" (D-126).
- **A client-IP firewall rule on `prinslooai.database.windows.net`** is allowed for the defaults measurement's query-editor session only, and removed when it ends. This amends D-125 for that session. Outside it, the server allows Azure services only (D-116).
- **The `EngineEdition = 5` statement is run on `mcp-test` in S-006,** as `sqlmcp_reader` (passes), and as a login-mapped user `sqlmcp_mapped` and the server admin (both refused). `sqlmcp_mapped` and its login are dropped afterwards.
- **The fixes as offered:**
  - server-level ownership is tested;
  - the ownership-catalog test has an exclusion list with reasons, and a view in neither list stops the build for an amendment;
  - the Docker database is `sqlmcp`;
  - the package version goes to `0.2.0`;
  - an invalid `PORT` exits non-zero with one `config_invalid` line;
  - `test/mssql/*.sql` is the seed source for `mcp-test`;
  - the missing Proven-by lines are added.
Alternatives rejected: no rule, with a Q raised if the editor refused; deferring the `mcp-test` measurement to S-013; statement-text checks only for the Azure SQL branch; forcing that branch in Docker.

## D-128 — S-006's gate-7 hold: sqlcmd, two sessions on mcp-test, and the fixes that go with it
Decided by: human | Date: 2026-11-08 | Phase: slice-spec (S-006)
Rationale: the product owner's answers to gate 7's hold: "sqlcmd for everything", "Measure, then confirm" and "Fix all, re-critique".
- **`sqlcmd` is the client for `mcp-test`,** because `sqlmcp_mapped`'s login is made and dropped in `master`, which the portal's query editor may not reach.
- **Two sessions, each with its own temporary client-IP rule** (amending D-127's one session). The first measures `public`'s defaults and lists Azure SQL Database's ownership catalogs, because the service is evergreen. The second runs the `EngineEdition = 5` statement exactly as the bundle ships it, after any amendment the first one causes.
- **The container's connect-time fetch guard also covers the Identity provider,** because the app has one `fetch`. security.md requires the guard only for the Client ID Metadata Document, so a private Identity provider is refused on containers. Private networking (D-064) revisits it.
- **The fixes as offered:**
  - `contained-user.sql` takes the reader's password as a `sqlcmd` variable;
  - the image runs as uid 1000;
  - the container reaches the Compose SQL Server through `host.docker.internal`;
  - the missing Proven-by lines are added.
Alternatives rejected: the portal's query editor, with `sqlcmd` for `master` only; a GUI client; one session after the build; a separate unguarded fetch for the Identity provider.

## D-129 — The MS SQL Server connection is always encrypted, with its certificate checked; Docker uses a test CA
Decided by: human | Date: 2026-11-08 | Phase: slice-spec (S-006)
Rationale: the product owner's answer to S-006's gate-8 hold, "Mount a CA in Docker". SQL Server 2022 in Docker serves a self-signed certificate. Letting `TrustServerCertificate=true` through for local runs would leave a setting that turns the check off on Azure too.
- **On every target,** the Node adapter encrypts the connection and checks the server's certificate against Node's trusted CAs. A `DATABASE_URL` setting `Encrypt` to anything but true, or `TrustServerCertificate` to true, is a configuration error naming `DATABASE_URL`. Azure SQL Database's certificate chains to a public CA, so Operators need nothing more.
- **In Docker,** `npm run db:mssql:certs` makes a test CA and a server certificate for `localhost` and `host.docker.internal`, kept out of git and the clean copy. The tests and the local image trust the CA through `NODE_EXTRA_CA_CERTS`.
- **The confirmed check statement is tied to the image:** at verification, the statement printed from the published SHA tag must match the SHA-256 recorded on `mcp-test`.
- security.md and environments.md say nothing of Database TLS, so Q-043 carries the rule to the system spec's next revision.
Alternatives rejected: honouring `TrustServerCertificate=true` only for `localhost` and `host.docker.internal`; honouring it anywhere, with a warning in the documentation.
﻿
## D-130 — Choices made building S-006's Node adapter settings
Decided by: model | Date: 2026-11-08 | Confirmed: proposed by model, confirmed by the product owner at S-006's verification gate on 2026-11-18 ("Confirmed") | Phase: build (S-006, T-001)
Rationale: choices the spec leaves open:
- **`DATABASE_URL` is read with `mssql`'s own parser,** so the adapter and the driver cannot disagree about the server, the database or the credentials. The TLS rule reads the raw `Encrypt` and `TrustServerCertificate` values through `@tediousjs/connection-string`, the parser `mssql` itself uses. `mssql` reads any value but `false`, `no` or empty as true, so `TrustServerCertificate=banana` would trust. The adapter therefore refuses any `Encrypt` outside `true`, `yes`, `mandatory` and `strict`, and any `TrustServerCertificate` but `false` or `no`. Whatever the string says, the pool is given `encrypt: true` and `trustServerCertificate: false`. `@tediousjs/connection-string` is declared in `dependencies`, beside the three packages the spec names, because the adapter imports it directly.
- **`ENGINE` must be exactly `mssql` after trimming,** so `MSSQL` is refused, as the spec's "exactly" reads.
- **A runtime that passes no classifier gets `other` for every Database error.** Both runtimes pass one, which `app_uses_runtime_classifier` checks.
Alternatives rejected: a hand-written ADO parser, which could disagree with the driver's; `mssql`'s booleans alone, which read a misspelt value as on.


## D-131 — The container's fetch guard also refuses the unspecified and reserved ranges
Decided by: model, confirmed by human ("Yes", 2026-11-17) | Date: 2026-11-08 | Phase: build (S-006, T-003)
Rationale: security.md's Fetches rule lists loopback, RFC 1918, link-local, CGNAT, ULA and multicast. The guard also refuses `0.0.0.0/8`, `240.0.0.0/4` (which holds `255.255.255.255`) and `::`, because a connection to the unspecified address reaches the host itself, and the reserved range reaches nothing. This only narrows what may be fetched. IPv4-mapped IPv6 addresses are matched against the IPv4 rules, in the lookup and as literals. A refused fetch rejects as `fetch failed`, as an unreachable host does, so the Sign-in broker logs it as `network`.
Alternatives rejected: the spec's list alone, which would let `https://0.0.0.0/` reach the container's own ports.

## D-132 — How SQL Server in Docker is started and trusted for S-006's tests
Decided by: model | Date: 2026-11-08 | Confirmed: proposed by model, confirmed by the product owner at S-006's verification gate on 2026-11-18 ("Confirmed") | Phase: build (S-006)
Rationale: choices the spec's Data section leaves open:
- **The `mssql` Compose service is under its own profile.** `npm run db:up` still starts PostgreSQL alone, as environments.md's sequence says. `npm run db:mssql:seed` makes the test CA if it is missing, starts SQL Server, and seeds it. A developer working only on PostgreSQL needs neither `openssl` nor the SQL Server image.
- **The test CA is made with its own minimal OpenSSL config,** so a machine's `OPENSSL_CONF` cannot break or change it. A second CA that signs nothing is made beside it for the untrusted-certificate test.
- **Test processes trust the CA through `tls.setDefaultCACertificates`, set in a vitest setup file.** Node reads `NODE_EXTRA_CA_CERTS` only at start-up, and setting it in the vitest config does not reach the test processes. The tests that prove `NODE_EXTRA_CA_CERTS` itself, trusted and untrusted, run in a fresh Node process with the variable set or unset.
- **The Docker passwords for `sa` and `sqlmcp_reader` are committed in `test/mssql/connection.ts` and the Compose file,** as PostgreSQL's `postgres:postgres` is. They reach only a container on the developer's machine.
- **The alias-type column is `sqlmcp_test.orders.contact`,** in the fully granted table, because the spec's proof is that it is listed as `user-defined` while `phone` appears nowhere. A column named `phone` would put the word in the listing.
Alternatives rejected: one Compose service started by `db:up`, which would need the CA before PostgreSQL could start; a `cross-env` wrapper for `npm test`, which would set `NODE_EXTRA_CA_CERTS` even with no CA on disk, and Node warns at every start when the file is missing.

## D-133 — `prinslooai` allows SQL authentication alongside Entra ID
Decided by: human | Date: 2026-11-08 | Phase: build (S-006, T-005)
Rationale: the first `mcp-test` session found the server set to Microsoft Entra authentication only, which refuses every password login. That includes `sqlmcp_reader`, the contained SQL-authenticated user security.md requires on Azure SQL Database, which the Server signs in as with a password (D-116). The product owner's answer: "1", turning off "Support only Microsoft Entra authentication for this server". Entra sign-in keeps working.
The same session found the server's public network access set to Disable, not the "allow Azure services" D-116 describes. The session opens it to Selected networks with one client-IP rule and sets it back to Disable afterwards. S-013 has to open it for the Container App.
Alternatives rejected: keeping Entra-only and having the Server sign in with an Entra identity, which reopens D-116 and security.md's contained-user rule.
After the session, the product owner set Microsoft Entra authentication only back on, as a lock between sessions. While it is on, `sqlmcp_reader` cannot sign in. The second `mcp-test` session (T-012) and S-013's Deployment each turn it off first. Public network access is back to Disable, and `sqlmcp-session1` is removed (2026-11-08).

## D-134 — S-006's build pauses for a security.md amendment of the ownership list
Decided by: human | Date: 2026-11-08 | Phase: build (S-006)
Rationale: `mssql_ownership_list_covers_catalog_views` found owner-like views on SQL Server 2022 and Azure SQL Database that security.md's "It owns nothing" list does not cover (Q-045). S-006's spec stops the build for an amendment and never lets the build edit the list. The product owner's answer: "Start the amendment". The system-spec phase amends security.md's ownership list from Q-045, a fresh-context critique checks it, and it goes to the product owner's gate. The build then resumes at T-006 with the amended list. The slice backlog and S-006's spec are re-gated only if the amendment changes what they rest on.
Alternatives rejected: building T-006 on the current list and amending afterwards, which ships a check the measurement has already shown incomplete.

## D-135 — MS SQL Server's ownership list covers every owner view measured on SQL Server 2022 and Azure SQL Database
Decided by: human (confirmed 2026-12-12 at the system-spec re-gate) | Date: 2026-11-08 | Phase: system-spec (amendment, D-134)
Rationale: Q-045's measurement found owner-like views security.md's "It owns nothing" list left out. The amendment:
- **adds as owners,** in the database, `sys.fulltext_stoplists`, `sys.registered_search_property_lists`, `sys.event_notifications`, `sys.database_scoped_credentials`, `sys.external_languages`, `sys.external_libraries`, `sys.external_models`, `sys.external_streams` and `sys.external_streaming_jobs`, and on the server `sys.server_audits` and `sys.server_event_notifications`;
- **lists `sys.external_streams` and `sys.external_streaming_jobs` without settling** whether their `principal_id` names an owner, because on a closed list a wrong entry only refuses more;
- **skips only `sys.external_models` and `sys.external_languages`, and only where `OBJECT_ID` finds them absent,** because the two supported editions differ (`sys.external_models` is Azure SQL Database's only, `sys.external_languages` SQL Server 2022's only). Any other missing listed catalog, or any error during the check, refuses the account, so the check fails closed (the product owner's answer to the critique: "Yes");
- **names the views it leaves out, with their reasons:** subsets of a listed catalog, session tokens, mappings, and Purview DevOps policy assignments. A DevOps policy applies only to Entra principals, which the check already refuses on Azure SQL Database, the one supported edition with those views. The views left out are on their own `- not owners` lines, one per reason, in the same backticked form as the list, so the test reads both from security.md and keeps no second copy. The DevOps exclusion is reopened if another supported edition gains those views. Azure SQL Database's views are checked against a stored fixture of the 53 measured on `mcp-test`, since the test suite cannot reach it (the product owner's answer to the critique: "yes").
Alternatives rejected: leaving `sys.external_streams` and `sys.external_streaming_jobs` open until their meaning is confirmed, which blocks the build on views no supported Deployment is likely to use; reading DevOps policies in the check, which adds a route only Entra principals can take.

## D-136 — Server-scope fixtures run in master, and the master guard admits them
Decided by: model | Date: 2026-11-10 | Confirmed: proposed by model, confirmed by the product owner on 2026-11-10 ("Confirmed") | Phase: build (S-006, T-006)
Rationale: Q-046. Server-scope grants, the mirroring endpoint's master key and certificate, and `sp_configure` run in `master`, because SQL Server allows them nowhere else. They go through `inMaster` in `test/mssql/fixtures.ts`, and each call names its statement literally. `mssql_tests_connect_to_sqlmcp` now also admits a `master` statement naming `SERVER`, `SECURABLES`, `ENDPOINT`, `CERTIFICATE`, `MASTER KEY` or `sp_configure`, and still refuses `USE master`. Nothing of the user database (its schema, tables, users or grants on its objects) is made in `master`. The test's failing run was re-recorded with the same mutation as before. `npm run db:mssql:seed` also sets `sqlmcp` to partial containment, for the contained user.
Alternatives rejected: leaving the server-level routes untested on Docker, against the spec's Proven-by list; issuing server-scope grants as dynamic SQL from `sqlmcp`, which still runs them in `master` while hiding that from the guard.

## D-137 — The tests that read security.md's list stay out of the clean copy
Decided by: human | Date: 2026-11-11 | Confirmed: proposed by model, chosen by the product owner ("Keep them here") | Phase: build (S-006, T-009)
Rationale: Q-047. The tests that read the pipeline's documents stay here, as `test/export/` already does. The export leaves out `test/mssql/defaults.int.test.ts`, `test/mssql/read-only-list.ts` and the measurement files they read: `measure-database-defaults.sql`, `measure-server-defaults.sql`, `ownership-views.sql` and `azure-ownership-views.txt`. `test/mssql/account-check.int.test.ts` still ships. Its comparison of the statement's ownership catalogs with security.md's list moves into `defaults.int.test.ts`, and both changed tests are recorded failing again. Comments the clean copy ships no longer cite security.md, a register ID or the product owner.
Alternatives rejected: shipping the tests with the list moved into a document the clean copy ships, which needs a security.md amendment and either two copies of the list or security.md citing the shipped one.

## D-138 — T-010's material names its rules in the commit, not in the shipped text
Decided by: model | Date: 2026-11-12 | Confirmed: proposed by model, confirmed by the product owner at S-006's verification gate on 2026-11-18 ("Confirmed") | Phase: build (S-006, T-010)
Rationale: T-010's check asks that each point in `docs/security-material/visibility.md` name its rule or decision. The clean copy ships that folder, and the export refuses register IDs and the system spec's file names in any shipped file, so the material cannot carry them. Each point is mapped to its rule or decision in T-010's commit message instead, where the manual check is recorded. The material is written for a Security reviewer, who has neither register nor spec.
Alternatives rejected: citing IDs in the text and leaving the folder out of the clean copy, which drops the Security material from what Operators receive; an export exception for this one file.

## D-139 — The host's cut-off /mcp responses are taken as environmental, and a manual check proves it before the image is pushed
Decided by: human | Date: 2026-11-16 | Confirmed: proposed by model, chosen by the product owner ("Go with a, but make sure we find a way to test it, even if that means manually") | Phase: review (S-006)
Rationale: Q-048. A bare Hono app on the Windows host has its /mcp responses cut off the same way, and the Server's smoke run passes 6 of 6 from inside the container's network, so the host is the likely cause. That stays an assumption until the check below shows it. The check runs against `sql-mcp:local` before the push to GHCR, so a Server defect is found before anything is published. Its commands and output go in the deploy record:
1. With the image running as T-008 runs it, `npm run smoke -- http://localhost:8080` from the host reproduces the failure (expected: 4 of 6, /mcp cut off).
2. The same smoke run from a container on the Server's network (`docker run --network container:<name> node:24-slim node /smoke.mjs http://localhost:8080`) passes 6 of 6.
3. Norton 360's and then Kaspersky's web and network protection are paused one at a time, or given an exclusion for localhost:8080, and the host smoke run is repeated after each change. It must reach 6 of 6, and the record names which product's protection, once paused, let it through.
4. If the host run still fails with both paused, the host is not shown to be the cause. The push waits, and the failure is investigated as a possible Server defect (option c).
T-011 then runs with that product's protection paused or excluded, as in step 3, so its outcome reflects the Server and not the host.
Alternatives rejected: running T-011 from another machine (option b), which leaves the host failure unexplained; investigating the Server first (option c), which the bare Hono app's identical failure argues against, and which step 4 falls back to.

## D-140 — An account the account check cannot read for is refused as unlisted
Decided by: human | Date: 2026-11-16 | Confirmed: proposed by model, approved by the product owner ("Yes, go ahead") | Phase: review (S-006)
Rationale: review 1's second gap. `db_denydatareader` denies the catalog views the check reads, so the check statement raised a permission error and the Operator got a `permission` Database error, where the spec's Proven by line promises 503, a `config_invalid` line naming `DATABASE_URL` and `/healthz` `unsafe` for every fixed role but `public`. `accountFlags()` and `catalog()` now answer a permission-class error from that statement as `unlisted`, so every route to the check gives the promised refusal. Any `DENY` that stops the check reading what it needs is therefore refused too, even one that would pass if the check could read past it: the check cannot show the account is safe, and it fails closed. The test helper no longer treats a permission error as a refusal, and the 503 and `/healthz` tests each gain a `db_denydatareader` case. All three were recorded failing again.
Alternatives rejected: a separate refusal message for an account the check cannot read for, which the spec does not name and the next engine would need too; leaving the permission error, which tells the Operator the database is unreachable when the account is the fault.

## D-141 — MS SQL Server's edition is probed once, by its own statement, and cached until close
Decided by: model | Date: 2026-11-16 | Confirmed: proposed by model, confirmed by the product owner at S-006's verification gate on 2026-11-18 ("Confirmed") | Phase: review (S-006)
Rationale: review 1's nit on the edition probe. The first account check runs `SELECT SERVERPROPERTY('EngineEdition')` and keeps the check statement it chose until `close()`. A failed probe is not kept. A Server's edition cannot change while it runs, and a separate probe keeps each edition's statement whole, so the one printed by `npm run print:check-sql` is exactly what runs on Azure SQL Database (T-012's SHA-256). S-007's query path reads the same cached choice rather than making its own.
Alternatives rejected: branching on the edition inside one statement, which cannot be printed and hashed as the Azure statement alone, and whose server-level branch would still have to compile on Azure SQL Database.

## D-142 — The suite's default test timeout is 30 seconds
Decided by: model | Date: 2026-11-16 | Confirmed: proposed by model, confirmed by the product owner at S-006's verification gate on 2026-11-18 ("Confirmed") | Phase: review (S-006)
Rationale: review 1's nit on `testTimeout`. Tests that start Node or tsx child processes, such as `node_adapter_exits_on_invalid_port`, ran past Vitest's 5-second default while `npm run build:image` bundled alongside them in the same run. The integration tests already pass their own longer timeouts. A hang in a later test shows after 30 seconds, not 5.
Alternatives rejected: per-test timeouts on each child-process test, which every later test that starts a child would have to remember; running the image's bundle test alone, which puts the build in a separate step.

## D-143 — security.md's Fetches rule gains D-131's ranges at the next system-spec revision
Decided by: human | Date: 2026-11-17 | Confirmed: proposed by model, chosen by the product owner ("Yes") | Phase: review (S-006)
Rationale: Q-049. The product owner confirms D-131: the container's fetch guard refuses `0.0.0.0/8`, `240.0.0.0/4` and `::` as well as security.md's list. The rule belongs in the system spec, so the shipped Security material and the spec say the same thing. As with Q-043's TLS rule, the amendment is made by the system-spec phase at its next revision, not by this slice, so a gated artifact is not edited outside its own phase. Until then, D-131 and this entry are the record.
Alternatives rejected: recording that the code and the material go further than the spec, which leaves the spec narrower than the Server for every later engine; editing security.md from the review, which changes a gated artifact outside its phase.

## D-144 — Choices made specifying S-013
Decided by: model, confirmed by human ("Yes", 2026-12-30) | Date: 2026-11-18 | Phase: slice-spec (S-013)
Rationale: choices the spec makes that the system spec and D-113 to D-122 leave open:
- **The image deployed is S-006's,** `d1501a4`'s SHA tag, because S-013 changes no Server code. If a task does change `src/`, `package.json` or the `Dockerfile`, the deploy phase publishes a new SHA tag first.
- **Forced revisions** come from single revision mode and a revision suffix taken from the parameter `deployStamp`, which defaults to `utcNow()`. Bicep allows `utcNow()` only as a parameter default. Every stage-2 deploy therefore makes a new revision, which D-121 and security.md require, and a rollback by SHA tag makes one too.
- **`imageTag` accepts only 40 characters,** so the moving `X.Y.Z` tag cannot be deployed or rolled back to (D-117).
- **The vault keeps soft-deleted items for 7 days, with purge protection off.** An Operator who removes and recreates a Deployment can then purge the vault and reuse its fixed name. Purge protection would block that for the full retention period. The secrets are all replaceable: a lost `SERVER_SECRET` signs everyone out, and the others rotate at their source.
- **The Database account is not the managed identity** because Azure SQL Database would see it as an Entra user, which security.md's account check refuses. This replaces D-116's reason, which D-120 voided (gate 5's nit 1 on the pre-split spec).
- **Parameter files:** example files with placeholders are committed, and the Operator's own `<app name>.*.bicepparam` files are gitignored, as S-005's per-Worker config is. The project's values never sit in a committed file, which the export would refuse.
- **The template tests compile with `az bicep build`,** so `npm test` needs the Azure CLI with Bicep, and docs/development.md says so.
- **The project test Deployment** is `sql-mcp-test` in `ai-dev`, with 30 days of log retention, the shortest Log Analytics allows, and 0.5 vCPU and 1 GiB per replica.
- **Staff members' steps** stay in `deploy/cloudflare/staff.md`, which the Azure guide links, because they do not depend on the cloud.
Alternatives rejected: a new image release for S-013; a `revisionSuffix` the Operator must change by hand; purge protection on; managed identity authentication; testing the templates' JSON with no Bicep compiler.

## D-145 — S-013's spec critique gate 1: the nine gaps fixed as recommended
Decided by: human | Date: 2026-11-19 | Phase: slice-spec (S-013)
The product owner's answer: "Fix all as recommended". Each gap from gate 1, and its fix in the spec:
- **The revision suffix** is `toLower('r${deployStamp}')`, with `deployStamp` defaulting to `utcNow('yyyyMMddHHmmss')`, so it is always lowercase and starts with a letter. This amends D-144's forced-revision line, and the test checks the format, not only its source.
- **A soft-deleted vault:** the guide names Key Vault Contributor (or Contributor or Owner) on the subscription as what a purge needs. An Operator with rights on the resource group alone runs stage 1 with `recoverVault=true`, which sets the vault's `createMode` to `recover`, or waits 7 days.
- **The Operator's parameter files** sit at the package root as `<app name>.base.bicepparam` and `<app name>.app.bicepparam`, beside committed `example.*.bicepparam` files, so the export's top-level `keep()` keeps them, as it keeps `/wrangler.*.jsonc`. This amends D-144's parameter-files line.
- **The guide carries environments.md's serverless auto-pause note** (D-123), and T-006 records `mcp-test`'s tier and auto-pause delay.
- **The guide gives the five smoke checks as `curl` commands, and the rollback first checks the release notes for a `v` change,** as operations.md requires.
- **T-006 checks the secret re-read live:** a wrong `DATABASE-URL`, then stage 2, then `/healthz` not `database: ok`; the right value, then stage 2, then `database: ok`.
- **Object `917578307`** on `mcp-test` is identified before T-007 and recorded against Q-045. The guide warns that `public`'s grants reach the Database account, and gives the query that lists them.
- **The Staff guide** says that on MS SQL Server the AI tool lists tables but does not yet answer questions, and the Azure guide repeats it.
- **Without `az bicep`, `npm test` skips the template tests with a printed warning naming how many.** The build and review records must show they ran, with none skipped. This amends D-144's line that `npm test` needs the Azure CLI.

The six nits are fixed too:
- `enablePurgeProtection` is left out;
- the Audit query matches `staff.name` as well as `staff.sub`;
- the role check uses `--include-inherited --include-groups`;
- the identity's role assignment sets `principalType` `ServicePrincipal`;
- the guide does not mention the timed trial;
- the missing tests are named, and removal gives the workspace's 14-day soft delete.

Alternatives rejected: leaving the suffix format to build; resource-group-only Operators always waiting 7 days; teaching the export nested ignored paths; accepting the secret re-read as text-only proof; failing the whole suite without the Azure CLI; a separate test command for the templates.

## D-146 — S-013's per-run parameters stay out of parameter files, and stage 1's role is Owner or Contributor with an assignment role
Decided by: model, confirmed by human ("Yes", 2026-12-30) | Date: 2026-11-19 | Phase: slice-spec (S-013)
Rationale: the fixes for S-013's spec critique gate 2 blockers:
- **`deployStamp`, `rotating` and `recoverVault` are never set in a parameter file.** A `deployStamp` in the Operator's file would override the `utcNow` default, so later stage-2 runs would reuse one suffix and make no new revision, and rotated secrets would never be re-read. `rotating` and `recoverVault` are for one run, so the guide passes them as `--parameters name=value` beside the `.bicepparam` file for that run only. This amends D-144's parameter-files line and D-145's.
- **Stage 1 needs Owner, or Contributor together with User Access Administrator or Role Based Access Control Administrator,** on the resource group. User Access Administrator grants only `Microsoft.Authorization/*` and read, so on its own it cannot create the deployment or its resources.
Alternatives rejected: placeholders for the per-run parameters in the example files; Owner only, which shuts out Operators whose organisation splits resource and access rights.

## D-147 — During a `SERVER_SECRET` rotation, `rotating` stays true in the Operator's app parameter file
Decided by: human | Date: 2026-11-19 | Phase: slice-spec (S-013)
The product owner's answer to S-013's spec critique gate 3, gap 1: "C".
Rationale: a per-run `rotating` switch would let any other stage-2 run in the 30 days drop `SERVER_SECRET_PREVIOUS` silently, and every Staff member would sign in again, against security.md's 30-day rule. In the file, the state lasts the whole rotation without the Operator remembering it on each run. Forgetting the closing step fails loudly: once `SERVER-SECRET-PREVIOUS` is deleted, the next stage 2 fails on the missing reference. Only `deployStamp` and `recoverVault` stay out of parameter files. This amends D-146's first point.
The gate's three nits are fixed with it:
- the guide names the minimum Azure CLI version for a `--parameters name=value` override beside a `.bicepparam` file, as the build confirms it;
- a rollback changes `imageTag` in the app parameter file;
- a Role Based Access Control Administrator assignment with a condition must allow the two Key Vault roles.
Alternatives rejected: a per-run switch the guide reminds the Operator to repeat (option A); detecting the previous secret at deploy time (option B).

## D-148 — Choices made building S-013
Decided by: model, confirmed by human ("Yes", 2026-12-30) | Date: 2026-12-03 | Phase: build (S-013)
Rationale: choices the build makes that the spec leaves open:
- **The minimum Azure CLI is 2.54.0.** Its release notes (14 November 2023, under ARM) say "`az deployment group create`: Support supplemental parameters when used with `.bicepparam` parameter file", read at https://learn.microsoft.com/en-us/cli/azure/release-notes-azure-cli on 2026-12-03. 2.47.0 first took `.bicepparam` files, and 2.53.0 made `--template-file` optional with one. The notes do not say a combination was refused before 2.54.0; it is the first release that names it. The build machine runs 2.93.0.
- **Resource names** come from the app name: `log-<app>`, `cae-<app>` and `id-<app>`, with the vault's from D-119. Neither template takes a location: both use the resource group's.
- **The example `logRetentionDays` is 0,** which the template's 30-day minimum refuses, so an Operator who copies the file without choosing a period cannot deploy it. Every other placeholder is a string in angle brackets, or empty for an optional setting.
- **The guide points to the image's SHA tags** on the package page under `https://github.com/prinsloopower?tab=packages`, which lists each SHA tag beside its version tag. Until releases carry notes, the rollback's `v` check reads the commit messages between the two tags, as the Cloudflare guide's does.
- **Log alerts are saved in the portal** from the workspace's Logs, not with `az monitor scheduled-query`, which is an Azure CLI extension. The 5xx metric alert uses `az monitor metrics alert create` on the `Requests` metric's `statusCodeCategory` dimension.
- **The guide's queries read `ContainerAppConsoleLogs_CL`,** which a `log-analytics` destination writes, parsing each line from `Log_s`.
- **Without `az bicep`, the warning is written straight to standard error.** Vitest leaves out the console output of a test file whose tests all pass, which would make the skip silent.
- **Request logs are described as "wherever Azure keeps its own record of requests"** in the guide and the Security material. This build did not confirm that Container Apps keeps request logs by default, so the text claims no more than D-056 needs: where such a record exists, it holds the URL.
Alternatives rejected: a `location` parameter; a placeholder retention such as 90 that deploys unchanged; `az monitor scheduled-query create`, which installs an extension on first use.

## D-149 — The Azure guide changes after the first live Deployment (S-013 T-006)
Decided by: model, confirmed by human ("Yes", 2026-12-30) | Date: 2026-12-05 | Phase: build (S-013)
Rationale: deploying `sql-mcp-test` by the guide met four faults an Operator would meet too. Each is fixed in the guide, with a test recorded red first:
- **The reader's password is generated,** `openssl rand -base64 30 | tr -dc 'A-Za-z0-9'`, not chosen. A password pasted into PowerShell's `Read-Host -AsSecureString` was stored as its first character, and a later one typed twice did not match; both showed only as a refused login. Letters and digits need no escaping in the SQL or the connection string. (`azure_guide_generates_reader_password_and_quotes_it`)
- **The connection string quotes the password in braces,** `Password={...}`, so a `;` in a password chosen by hand cannot end it. Checked against `mssql`'s parser: `;`, quotes and `=` survive, and `}` is written `}}`. (same test)
- **Git Bash needs `MSYS_NO_PATHCONV=1`,** or it rewrites `/subscriptions/...` ids into file paths and `az role assignment list --scope` fails with MissingSubscription. The guide names Git Bash as the Windows shell rather than adding PowerShell versions of its commands. (`azure_guide_sets_git_bash_path_conversion_off`)
- **A refused login reports `database: unreachable`,** like a network fault, since `/healthz` keeps the driver's message out. The guide gives the database metrics that tell them apart, `connection_failed_user_error` and `blocked_by_firewall`. (`azure_guide_tells_refused_login_from_firewall`)
- **Audit records reach Log Analytics a few minutes after they are written,** and `ContainerAppConsoleLogs_CL` does not exist before the Server's first console line, so the guide's queries fail with "Failed to resolve table" until then. (`azure_guide_says_when_audit_records_reach_workspace`)
The same run confirmed the guide where it had not been run before: the `Requests` metric has the `statusCodeCategory` dimension, the Staff-member Audit query finds each record as written, and a stage-2 run reads a changed vault secret at once.
Alternatives rejected: PowerShell versions of the secret commands, which double what an Operator reads and keep the paste risk; a `/healthz` that names a refused login, which changes the Server and its Security material in a deploy-kit slice.

## D-150 — The S-013 review's fixes
Decided by: model, confirmed by human ("Yes", 2026-12-30) | Date: 2026-12-05 | Phase: review (S-013)
Rationale: the review held on three gaps, and the product owner asked for them and the nits to be fixed. Each gap has a test recorded red first:
- **The guide's `public` grants query leaves out Microsoft-shipped objects** (`OBJECTPROPERTY(major_id, 'IsMSShipped') = 0`). Without it, every Azure SQL Database returns `sys.database_firewall_rules` (Q-045), against the guide's "Expect no rows". (`azure_guide_public_grants_query_skips_system_objects`)
- **Both guides say to check a grant or a revoke in a new conversation.** In T-007 an open Claude chat answered from its own memory, with no Tool call, after the revoke. (`guides_say_to_check_a_grant_in_a_new_conversation`)
- **The Azure Security material says plain HTTP is redirected, not refused.** That is what `allowInsecure: false` does. (`azure_security_material_says_plain_http_is_redirected`)
The nits: the smoke check's six checks; the minimum CLI version worded to its evidence; the example parameter files' place in docs/development.md; "the Cloudflare guide's section 8" in docs/settings.md; the README's Before you start per pairing; `*.bicep` and `*.bicepparam` pinned to LF; the domain terms Created object and Database administrator in the Azure guide; and the stale red record of `bicep_tests_skip_visibly_without_az`, recorded again against the `process.stderr.write` warning.
Alternatives rejected: excluding only the `sys` schema, which still lists other shipped objects.

## D-151 — S-007 checks T-SQL with its own parser; answers Q-035
Decided by: human | Date: 2026-12-07 | Phase: slice-spec (S-007)
Rationale: the product owner's answer to Q-035 ("Own parser"). `node-sql-parser` 5.4.0, the parser ADR-005 names and still its latest release, was measured at S-007's slice-spec. It fails to parse five constructs that security.md lists for MS SQL Server: `AT TIME ZONE`, `IIF`, `TRY_CAST`, `CONVERT` and `STRING_AGG … WITHIN GROUP`. It also reads `DATETRUNC(day, …)`'s `day` as a column. The structural layer must agree with SQL Server on what is a column reference, because on SQL Server 2022 an unqualified name still tells an ungranted column from a missing one: `SELECT t.id, email FROM t, (SELECT 1 AS email) x` fails with error 209 when `t.email` exists and runs when it does not. S-007 therefore writes a lexer and parser for exactly the constructs security.md lists for MS SQL Server. Anything outside that grammar is refused, and SHOWPLAN is the backstop. The same lexer drives Redaction. ADR-005's MS SQL Server structure line and security.md's Redaction rule name `node-sql-parser`; their wording changes at the next system-spec revision, as for D-143.
Alternatives rejected: the community ANTLR T-SQL grammar (large generated code, a grammar that is not Microsoft's, and every construct outside the list still to refuse); Microsoft's ScriptDom (.NET) as a helper process in the image (adds a runtime and a second process); keeping `node-sql-parser` and dropping the five constructs (fewer answerable questions, and local-time daily totals in UTC days, against R-012).

## D-152 — MS SQL Server's values are formatted from the driver's values; amends D-082
Decided by: human | Date: 2026-12-07 | Phase: slice-spec (S-007)
Rationale: the product owner's answer ("Format from driver values"). D-082 returns every type other than small integers and floats as the Database's own text. On MS SQL Server, `tedious` cannot give that text: it returns `decimal`, `numeric`, `money` and `smallmoney` as JavaScript numbers (`12345678901234567.89` came back as `12345678901234568`), `datetime2` and `time` cut to milliseconds, and `datetimeoffset` converted to UTC. ADR-005 rules out rewriting the query to convert values to text. On MS SQL Server, `query` therefore formats those values from the driver's values, as S-007's spec fixes: decimals to their column's scale, exact to 15 significant digits; times to milliseconds; and `datetimeoffset` in UTC. `bigint` arrives as exact text. The Security material and the query tool's documentation state the limits. PostgreSQL is unchanged.
Alternatives rejected: patching `tedious`'s value parser at install so it returns SQL Server's text (a driver patch to carry through every upgrade).

## D-153 — Choices made specifying S-007
Decided by: model, confirmed by human ("Yes", 2026-12-30) | Date: 2026-12-07 | Phase: slice-spec (S-007)
Rationale: SQL Server 2022 behaviour was measured at the slice-spec as `sqlmcp_reader` in Docker, in transactions rolled back. These choices follow from it, where ADR-005, D-082 and security.md leave room:
- **The plan layer is `SET SHOWPLAN_XML ON`.** SQL Server checks permissions while it compiles: a hidden table fails with 229, a missing one with 208, a hidden column with 230 and a missing one with 207. D-082 gives every plan failure one sentence, so the Agent cannot tell them apart. The account needs `SHOWPLAN` on the database, which security.md already allows. The Azure guide's Database account SQL, the Docker fixtures and `mcp-test`'s reader gain `GRANT SHOWPLAN TO sqlmcp_reader`. A plan that fails with error 262, `SHOWPLAN` denied, does not depend on the query. It is therefore a Database error of class `permission`, not a Refusal.
- **Constant errors are Database errors.** SHOWPLAN compiles without evaluating, so `SELECT 1/0` plans and fails when it runs, with error 8134, class `other`. This differs from PostgreSQL, where the planner folds it (D-082).
- **The Row limit is `SET ROWCOUNT <Row limit + 1>`,** a session setting, so the query's text is never rewritten.
- **The session is restored after every query.** That means `SHOWPLAN_XML OFF`, `ROWCOUNT 0` and the transaction closed. A connection that cannot be restored is closed, not returned to the pool, so a later Tool call can never receive a plan in place of rows.
- **No second guard like PostgreSQL's extended protocol.** T-SQL batches accept several statements. The parser's one-statement rule and the plan's one-`StmtSimple` rule are the two guards.
- **Names match ignoring letter case.** Under a case-sensitive collation, a name accepted this way that SQL Server resolves to another object fails at the plan step, with the shared sentence, whether or not that object exists.
- **Unreadable column types.** Columns of CLR types, system ones such as `geography` and `hierarchyid` included, and of `sql_variant` cannot be read. A CLR type carries methods and conversions written in .NET, and `sql_variant` has no single text form. The catalog statement marks them unreadable.
- **A table read for no column.** SQL Server requires SELECT on the whole table when a query reads none of its columns, as in `COUNT(*)` or a bare `CROSS JOIN`, and fails with 230 otherwise. A table that is not fully readable, from which the query reads no column, is therefore refused by the structural layer with D-082's `*` sentence, rather than reaching the plan step. This depends only on the listing.
- **Relations the plan reads that the query does not name are refused.** These are tables a security policy's predicate reads, and indexed views SQL Server matches in place of a named table. They get the plan sentence with class `hidden_object`, as D-082 maps an unaccounted relation. The account cannot read the metadata that would account for them. The Security material says that a table under such a policy, or covered by such a view, may not be queryable.
- **Value types.** `columns[].type` is named from the result's metadata as `list_tables` names built-in types. An alias type arrives as its base type, as a PostgreSQL domain does (D-086).
- **Bare `ORDER BY` names.** SQL Server resolves a bare `ORDER BY` name to an output column before an input column. Measured: `SELECT t.id AS email FROM t ORDER BY email` runs with a hidden `t.email`. The PostgreSQL exception therefore carries over.
Alternatives rejected: cancelling the request after `Row limit + 1` rows (an attention on a pooled connection, for the same result); accounting for policy tables through `sys.security_predicates` (the read-only account cannot see the policies' metadata, so it would fail the same way).

## D-154 — Revising S-007's spec after its first critique
Decided by: model, confirmed by human ("Yes", 2026-12-30) | Date: 2026-12-07 | Phase: slice-spec (S-007)
Rationale: gate 1 failed with 3 blockers and 9 gaps (docs/slices/S-007/spec.md). The choices made fixing them:
- **The plan's statement:** exactly one statement element of any kind, of type `SELECT` or `SELECT WITHOUT QUERY`. SQL Server plans a SELECT with no `FROM` as the latter, and `USE` and `IF` as elements other than `StmtSimple`.
- **Table names:** the structure step matches an exact spelling first, then exactly one spelling differing in case. It hands the catalog's spelling to the plan step, which compares exactly. On a case-sensitive database, a case-folded match could otherwise read a granted table that the Boundary hides.
- **The lexer is narrower than SQL Server, never different.** Whitespace is space, tab, CR and LF. `--` ends at CR or LF. Anything else outside comments, strings and delimited identifiers that is not listed fails to parse, non-ASCII and every other control, format and space character included. Numbers have one strict shape. SQL Server treats more characters as whitespace and as identifier characters. Each difference measured was a probe that tells a hidden column from a missing one.
- **Readability by `system_type_id`:** 98 is `sql_variant` and 240 is CLR. Read from `sys.columns`, it covers alias types and needs no visibility of `sys.types`.
- **Security policies, after D-083:** an inline predicate that reads only its own table runs as written and is trusted like grants. One that reads another table puts that table in the plan, and the plan step refuses it as unaccounted (D-153).
- **The plan step checks tables, not columns,** which narrows ADR-005's "every relation and column". A plan's column list is incomplete (`COUNT(t.id)` over a key lists none). SQL Server checks column permissions itself while it plans (230), and the structure step has already checked every column named. ADR-005's wording changes at the next system-spec revision, with D-151's.
- **Sentences per T-SQL case:** D-082's sentences are mapped to T-SQL's cases in a table, in order. Write and session keywords get "exactly one SELECT", and grammar errors get "not valid T-SQL". Recognised constructs outside the list get "not supported here". D-082's subquery-and-CTE sentence is unused, because SQL Server refuses an unnamed derived column itself.
- **Value limits in the description:** on MS SQL Server, the `QueryEngine` gives one sentence that `query`'s description appends, as D-152 requires. `tools/query.ts` changes only to append it.
- **`CONVERT` styles** are limited to SQL Server's documented codes, so no other number reaches the Database or survives Redaction, as D-089 limits type modifiers.
- **A user function detector** that divides by zero if it runs, because T-SQL functions cannot write a counter.
Alternatives rejected: matching SQL Server's full whitespace and identifier rules (a larger surface to prove, for text no Agent needs); accounting for policy tables (the account cannot read the policies' metadata); checking plan columns (the plan's column list is incomplete).

## D-155 — Resolving S-007's spec hold at gate 2
Decided by: human | Date: 2026-12-07 | Phase: slice-spec (S-007)
Rationale: the product owner's answers to the gate-2 hold (docs/slices/S-007/spec.md):
- **"Refuse and disclose":** a security policy whose predicate calls a scalar function that SQL Server does not inline puts a `UserDefinedFunction` element in the plan. Every query over its table is then refused with the plan sentence. Whether SQL Server inlines the function depends on its body, `INLINE = OFF`, the compatibility level and `TSQL_SCALAR_UDF_INLINING`, all the Database administrator's setup. The guide and the Security material say so. This keeps ADR-005's rule that no user-defined function runs from the plan, and narrows D-154's trust to predicates that run with no such element.
- **"Refuse CLR calls":** the plan step refuses `CLRFunction` elements as it refuses `UserDefinedFunction`. A computed column that calls a CLR method, Microsoft's own included, cannot be read. This matches refusing CLR-type columns (D-153), and holds if SQL Server outside Azure, where user assemblies exist, is supported later.
- **"Apply all"** for the rest:
  - **Plan elements:** only those with `Database`, `Schema` and `Table` are compared, so plain computed columns read.
  - **Reads:** a correlated reference counts as reading its table.
  - **Rows:** read positionally (`arrayRowMode`).
  - **Letter case:** ASCII only.
  - **Readable types:** a column is readable only when its type is one the Values list names.
  - **Formats:** decimals in plain digits; fixed fractions for `datetime` and `smalldatetime`.
  - **Refusal rows:** the keyword row reworded and extended, and a depth row added.
Alternatives rejected: trusting functions that policy predicates call (telling them apart from the Agent's own by plan position is more surface to prove, and the reader may not see the policies' metadata); allowing CLR calls from `Microsoft.SqlServer.Types` only (code runs that the Query check does not see).

## D-156 — Revising S-007's spec after its third critique
Decided by: model, confirmed by human ("Yes", 2026-12-30) | Date: 2026-12-07 | Phase: slice-spec (S-007)
Rationale: gate 3 held with 2 gaps and 8 nits (docs/slices/S-007/spec.md), and the product owner chose "Fix, then critique again". The choices made fixing them:
- **The `ORDER BY` alias exception compares exactly.** On a case-sensitive database SQL Server does not resolve `ORDER BY email` to `AS Email`, so an ASCII-case match would accept a bare input column, and the critic measured that probe leaking. D-155's ASCII-case rule stays for table and column names, where the catalog's spelling is handed on and compared exactly at the plan step.
- **The value-limits sentence is an Engine constant,** passed by the adapter to `src/mcp.ts` beside `rowLimit`, because the `QueryEngine` loads lazily while tools are registered at start. This amends D-154's "the `QueryEngine` supplies it".
- **`PERSISTED` computed columns read.** SQL Server reads them from storage and plans no function element, so no user code runs when they are read.
- **The plan's `Database` is compared with `DB_NAME()`,** read when the connection opens, since SQL Server reports the catalog's spelling whatever the connection string says.
- **An inner `ORDER BY` is accepted with `TOP` or `OFFSET`,** as SQL Server allows, for the common "latest per group" form. The bare-name exception applies within each SELECT's own `ORDER BY` as before.
- **Type modifiers are capped at 8000** (`max` aside), the largest SQL Server accepts for a sized type, so a larger number is refused rather than kept under Redaction. Numbers up to 8000 are still kept, as D-089 accepts on PostgreSQL.
- **`::` is recognised and refused,** so static calls get "not supported here", and a statement following a SELECT without `;` gets "exactly one SELECT".
- **The kit's documents** stop saying MS SQL Server lists tables only, in a new task, T-014, which also carries D-155's disclosure into the Azure guide.
Alternatives rejected: lexing `::` as a parse failure and moving the probe to "not valid T-SQL" (the construct is recognisable, and D-082 gives recognised constructs the unsupported sentence); refusing every inner `ORDER BY` (fewer answerable questions, against R-012).

## D-157 — Revising S-007's spec after its fourth critique
Decided by: human | Date: 2026-12-07 | Phase: slice-spec (S-007)
Rationale: gate 4 held with 1 gap and 6 nits (docs/slices/S-007/spec.md), and the product owner said "Apply all the fixes, then critique again". The choices made fixing them:
- **A persisted computed column is proven with a harmless function, not the detector.** SQL Server computes a persisted column when a row is written, so a table with rows and a persisted column over the detector cannot exist (measured at gate 4: error 8134 on insert and on `ALTER TABLE … ADD`). Its plan holding no `UserDefinedFunction` element shows that reading it runs no function. This amends D-156's proof, not its rule.
- **`sys` and `INFORMATION_SCHEMA` get the unsupported sentence,** as the PostgreSQL structure step gives `SYSTEM_SCHEMA`. These schemas exist on every Database, so neither sentence discloses anything, and matching PostgreSQL keeps one rule for both Engines.
- **The plan's names are unquoted before the exact comparison:** outer brackets removed and `]]` read as `]`.
- **`WITH` and `FETCH` do not end a SELECT for the one-statement rule,** because both can continue one (hints, `WITH ROLLUP`, `OFFSET … FETCH`). Where they cannot continue it, the text is refused as a grammar error.
Alternatives rejected: dropping the persisted-column proof (D-156's rule would then rest on nothing); giving system schemas "not available to you" (it would differ from PostgreSQL for no gain).

## D-158 — S-007's build handles gate 5's two nits
Decided by: human | Date: 2026-12-08 | Phase: build (S-007)
Rationale: gate 5 passed S-007's spec with 2 nits, and the product owner said "Yes, start the build and handle those two issues". So the build does both:
- **The detector raises its own error.** Instead of dividing by zero (8134, which `SELECT 1/0 AS x` also raises), the detector function converts a marker string to `int` (error 245, whose message carries the marker). T-010's suite shows the function never ran by the marker never appearing in any probe's server-side error, not by "no probe ends in a Database error". Probes that end in a Database error by design may then join the suite.
- **The persisted-column claim is tested beyond a plain read.** `mssql_plan_reads_persisted_computed_columns` also filters and groups on the persisted column. If SQL Server expands the column to its function there, so the plan holds a `UserDefinedFunction` element and the query is refused, the build records it and the Azure guide (T-014) and the Security material (T-012) say a persisted computed column "usually" reads, naming the case that is refused.
Alternatives rejected: leaving both as recorded nits (the probe suite would stay narrower than it needs to be, and the documents might overstate what reads).

## D-159 — The T-SQL lexer refuses other line separators inside a `--` comment
Decided by: model, confirmed by human ("Yes", 2026-12-30) | Date: 2026-12-08 | Phase: build (S-007)
Rationale: the spec says `--` runs to the next CR or LF, and that other line separators do not end it. A VT, FF, NEL, U+2028 or U+2029 inside such a comment is read by SQL Server as part of the comment, but by a log viewer or editor as a line break, so a Security reviewer reading the Audit record (with Redaction off) would see the rest of the comment as SQL. The lexer refuses the text as not valid T-SQL instead. This narrows what is accepted and never changes how accepted text is read.
Alternatives rejected: accepting them as the spec's letter allows (the logged SQL could then look different from what ran).

## D-160 — The persisted-column claim held when filtered and grouped
Decided by: model, confirmed by human ("Yes", 2026-12-30) | Date: 2026-12-08 | Phase: build (S-007)
Rationale: D-158 asked the build to test a `PERSISTED` computed column under a filter and a `GROUP BY` too, and to soften the documents to "usually" if SQL Server expanded it. Measured on SQL Server 2022: the plan for `SELECT x.cp, COUNT(x.id) … WHERE x.cp > 3 GROUP BY x.cp` holds no `UserDefinedFunction` element and the query reads, as the plain read does. So the Azure guide and the Security material say a `PERSISTED` computed column reads, without "usually". `mssql_plan_reads_persisted_computed_columns` fails if that ever changes.
Alternatives rejected: writing "usually" anyway (it would describe a refusal nobody has observed).

## D-161 — `node_adapter_offers_list_tables_alone` is removed
Decided by: model, confirmed by human ("Yes", 2026-12-30) | Date: 2026-12-08 | Phase: build (S-007)
Rationale: S-013's test locked the Node adapter's tool list to `list_tables` alone, which this slice changes by design. `mssql_tools_list_has_query_and_list_tables` (T-008) asserts the new list through the same Node adapter, so the old test is removed rather than edited. The spec named the two documentation tests T-014 replaces, and not this one.
Alternatives rejected: keeping it with a new expectation (two tests asserting one list).

## D-162 — S-007 test corrections made after their failures were recorded
Decided by: model, confirmed by human ("Yes", 2026-12-30) | Date: 2026-12-08 | Phase: build (S-007)
Rationale: some of this slice's tests were wrong in ways no implementation could satisfy, and were corrected rather than worked around in the code:
- `mssql_connection_closed_when_session_cannot_be_restored` compared `@@SPID`, which SQL Server reuses for a new connection. It now marks the session with `CONTEXT_INFO` and checks that the next call's session is unmarked. Its failure was recorded again, with the connection left open instead of closed.
- `mssql_plan_requires_exactly_one_select_statement` named `USE master`, which the suite's own rule forbids in test files. It names `USE tempdb`, which shows the same thing. Its failure was recorded again, with the one-statement check disabled.
- `readme_says_mssql_answers_from_rows` and `staff_guide_says_mssql_answers_from_rows` were first recorded while their file did not parse. Both were recorded again, each with the documents' old wording put back.
- Outside any test body: the probe `OUTER APPLY` over `ps.staff` now reads `c.id`. Without it, the two fixtures differed in whether `ps.customers` is fully readable, which `list_tables` shows, as well as in `ps.staff`, so the answers differed for a reason that discloses nothing. The tool test no longer counts "staff" as an Object name, because every description says "Staff member". The plan fixture drops its schema-bound functions in dependency order, and names its `master` statements literally.
Alternatives rejected: changing the implementation to fit the tests (each test, not the code, was wrong).

## D-163 — The MS SQL Server integration tests run one file at a time
Decided by: model, confirmed by human ("Yes", 2026-12-30) | Date: 2026-12-08 | Phase: build (S-007)
Rationale: with this slice's three new integration files, the whole suite failed on SQL Server deadlocks (error 1205) in two runs out of three. The Database account check, which every catalog read runs, reads server-level catalogs while other files create and drop logins on the same Docker server. `vitest.config.ts` now puts `test/mssql/**/*.int.test.ts` in a project of its own that runs one file at a time, beside every other file in parallel. The suite then passed: 503 tests, 68 files. A Deployment does not meet this, because no Tool call makes or drops logins.
Alternatives rejected: retrying a catalog read that SQL Server chose as a deadlock victim (a product change the spec does not ask for, made to suit the test environment); running the whole suite one file at a time (several minutes slower for no gain).

## D-164 — S-007's review fixes: the blocker, five gaps and six nits; five nits left
Decided by: model | Date: 2026-12-09 | Confirmed: proposed by model, confirmed by the product owner at S-007's verification gate on 2026-12-11 ("verified") | Phase: build (S-007)
Rationale: the review failed S-007 on one blocker. Eight test comments cited register IDs and `security.md`, so the clean-copy export refused the package. Those comments now say the same thing without the references. The five gaps are fixed. `checkMssqlPlan`'s set is called `accounted`, as PostgreSQL's is. The error-number lookup is one `numberOf`. The T-SQL system-schema rule is called `TSQL_SYSTEM_SCHEMA`. T-010's corpus now holds every probe the spec names: the three lexer probes, the `WITHIN GROUP`, `OVER` and `PARTITION BY` probes, `DATEADD(c.name, …)`, and `SELECT 1/0 AS x`. The detector is shown not to have run by its marker alone, as D-158 says. Six nits are fixed: `MAX_LENGTH_TYPES`, `QueryEngine.name`'s doc comment, the redact doc comment's line break, the `postgres-structure` re-export and blank line, and a comment at the restore catch. Six tests are recorded red again with a mutation each: four whose only change was a comment line, and the two probe tests. Commit 42c8ff7's message says "Seven"; six is the count `red.jsonl` holds.
Alternatives rejected: fixing the other five nits in this round. Renaming the value-limits sentence across three files, renaming the T-SQL files and functions to one prefix, and an injectable clock are cosmetic or test-only. Changing `typeName`'s `"unknown"` fallback, or folding `table()` into `match()`, changes behaviour no test exercises. Each stays recorded in the review.

## D-165 — S-007's gated spec is edited to drop two terms the domain model reserves
Decided by: human | Date: 2026-12-09 | Phase: review (S-007)
Rationale: the review held S-007 because it calls T-SQL's `#` names "temporary tables". The domain model rejects that term as an alias of Created object. The product owner chose to remove it everywhere ("Option 1, and fix the allow-list lines too"), including in the slice spec, which had already passed its gate. The spec's Text rule now says "`#` and `##` names". T-001's test is renamed `tsql_lexer_refuses_variables_hash_names_and_odbc_escapes`, on its Verified by line too, and recorded red again under that name. Readability is described as "a fixed list" of `system_type_id`s, not "an allow-list", because Allow-list is the domain term for the Database account's grants. No behaviour changes.
Alternatives rejected: keeping the gated spec's wording and recording SQL Server's own term as an allowed exception, as "login" is (the term would stay in a test name and in the spec).

## D-166 — The plan check compares only the plan's `Object` and `ColumnReference` elements
Decided by: model | Date: 2026-12-10 | Confirmed: proposed by model, confirmed by the product owner at S-007's verification gate on 2026-12-11 ("verified") | Phase: build (S-007)
Rationale: live on Azure, every query whose plan uses statistics was refused. Azure SQL Database writes the plan's `StatisticsInfo` elements with the database's internal ID where `DB_NAME()` is expected, as the product owner's query on `mcp-test` showed. The code compared every element that names a database, schema and table; S-007's spec compares only `Object` and `ColumnReference`. The code now does what the spec says. Nothing read goes unchecked: the plan's operators name each table they read in an `Object`. `StatisticsInfo` and `MissingIndex` are notes from the optimizer, not reads.
Alternatives rejected: accepting the internal ID as a second name for the database (it needs a catalog read of `physical_database_name`, to check elements that read nothing); skipping `StatisticsInfo` alone (any other advisory element would break Azure the same way).

## D-167 — An Audit record on Azure is capped at about 16 KB, as a fix of its own
Decided by: human | Date: 2026-12-11 | Phase: verify (S-007)
Rationale: Q-050. Azure Container Apps splits a console line at about 16 KiB, so a longer Audit record reaches Log Analytics as rows that do not parse, and the Operator's queries miss it. A long query could then go unseen. The product owner chose a cap ("verified, and yes to the ca"): on Azure, the Audit logger cuts the longest SQL strings until the record fits one row, and sets `shortened`, as it does at 64 KiB today. The measured first row was 16,346 characters, so the fix must find the exact limit, in bytes. The system spec's 64 KiB figures (data-model.md, operations.md), settings.md and the Security material change with it. It is not part of S-007, which only promised the measurement.
Alternatives rejected: joining the parts in the guide's queries (every query and alert gets more complex, and the parts carry nothing that matches them up reliably).

## D-168 — Writing and deleting ship as one slice
Decided by: human | Date: 2026-12-11 | Phase: slice
Rationale: the product owner, at the slices re-gate: "S-010 and S-011 can be combined since it will need manual testing via Claude and ChatGPT." Each write tier is checked by hand from both AI tools, and one round of checks covers both tiers where two slices would need two. S-010 now delivers the read-and-write and read-write-and-delete tiers under one tier test matrix. S-011 is retired.
Alternatives rejected: keeping delete as its own slice after writes (a thinner slice, but a second round of checks by hand on both AI tools, for one more tool).

## D-169 — Creating a table in a Conversation is deferred to a later iteration
Decided by: human | Date: 2026-12-11 | Phase: slice
Rationale: the product owner, at the slices re-gate: "S-012 can be dropped and added to the PRD as deferred for future iterations." R-016 and J-006 go on the slice backlog's Deferred line and the PRD's Out lines, and the Created-objects metric is not measured this iteration. This replaces D-039's conditional deferral. D-039 depended on Q-014, which architecture has since answered (D-048). ADR-007's Conversation token and the system spec's Created object design stay as they are, ready for that later iteration. Every downstream document that describes them marks them as deferred, so that no slice this iteration builds them (added 2026-12-12 by the product owner: "Yes, go ahead with the fix").
Alternatives rejected: keeping S-012 as the last slice of this iteration (the earlier plan).

## D-170 — Until creating a table ships, the full tier acts as read-write-and-delete
Decided by: human | Date: 2026-12-11 | Phase: slice
Rationale: this iteration, creating a table is the only thing the full tier adds (D-030), and that is deferred (D-169). The slices re-gate found nothing said what `PERMISSION_TIER=full` does. The product owner chose: "Treat as read-write-delete". `full` stays a valid setting, and a Deployment set to it offers exactly the read-write-and-delete tools, as D-039 expected. S-010's tier test matrix includes the full setting. This amends D-030's rationale for this iteration only. The system spec still says the full tier needs `CREATE TABLE`, and Q-051 asks for that to be corrected.
Alternatives rejected: refusing to start on `full` (the model's recommendation, which fails closed but turns away a setting that would be valid later); dropping `full` as an unknown value (no message specific to the full tier).

## D-171 — On MS SQL Server, each tier refuses an account that holds more than the tier needs
Decided by: human | Date: 2026-12-12 | Phase: system-spec (re-gate)
Rationale: the product owner: "Strict, go with your recommendation". The rule was that each write slice widens the account list for its own tier only (D-123). Merging the write slices (D-168) dropped that wording. The list stays per tier, so on MS SQL Server both the tier and the account's grants block an operation above the tier, as they already do at `read-only`. The cost is an order to follow: to raise a tier, redeploy and then grant; to lower one, revoke and then redeploy. PostgreSQL is unchanged: it refuses only an account that bypasses grants (D-077), and there the tier alone holds.
Alternatives rejected: one list shared by every write tier (no order to follow, but only the missing tool would stop a delete at `read-write`).

## D-172 — Choices made specifying S-008
Decided by: human (confirmed 2026-12-12 at the slices re-gate) | Date: 2026-12-12 | Phase: slice-spec (S-008)
Rationale: choices the spec makes that D-037, D-042, D-074 and D-114 leave open:
- **One question set for both Engines.** The MS SQL Server sample holds the same rows, so the expected answers and the Questions' hash are shared and the two figures compare.
- **`--image-tag` is required** when the Server's version names no deploy, so no report leaves out which image it measured (D-114).
- **The visibility run covers both Engines,** because no slice before this one made the run the PRD reads, and the backlog asks for MS SQL Server's result as for PostgreSQL's.
- **The visibility run holds no Database credentials.** It prints each grant statement for the Database administrator to run.
- **A hidden thing must answer exactly as a missing one.** That goes further than the PRD's count of names, and matches R-003's "anything that confirms it exists".
- **The slice releases 0.3.0.** The `0.2.0` image has no `query` tool, and the clean copy has no Azure kit, so nobody new to the project could run the trial without a release.
Alternatives rejected: a T-SQL question set of its own (the figures would not compare); running the trial from the private working copy (not what an Operator gets); giving the harness an administrator's connection string (a credential it does not need).

## D-173 — S-008 measures both Engines on 0.3.0, and the product owner runs the Azure trial
Decided by: human | Date: 2026-12-12 | Phase: slice-spec (S-008)
Rationale: the product owner's answers to the spec's hold. Asked whether to update the Cloudflare test Deployment to 0.3.0 and measure PostgreSQL again: "Yes". Its Worker last ran 0.1.0, so its results would have described an older release. Asked who can do the Azure trial: "I don't have anyone else to do this. It will have to be me." As in D-100, their time is a floor, the log says they are not new to the project, and the PRD's trial by an engineer new to it stays owed (Q-039). Each deploy is still approved when it is made.
Alternatives rejected: reporting PostgreSQL's visibility run on the 0.1.0 Worker; holding S-008 until someone new is found.

## D-174 — S-009 carries the PRD's sign-in and audit test runs
Decided by: human | Date: 2026-12-12 | Phase: slice-spec (S-008)
Rationale: Q-053. The product owner: "Yes". No slice named these two runs, and S-009's Security reviewer relies on both. The load and latency checks in operations.md have no slice yet, and Q-053 stays open for them.
Alternatives rejected: S-010, which comes after the reviewer has judged a read-only Deployment; a slice of their own, which would deliver nothing a person uses.

## D-175 — Choices made building S-008
Decided by: human (confirmed 2026-12-13 at review round 2) | Date: 2026-12-12 | Phase: build (S-008)
Rationale: small behaviours the spec leaves open:
- **The visibility run uses one Sign-in and one connection, and never renews.** The spec wants the grant check on one connection, and a renewal would replace it. An access token lasts an hour, so a run whose prompts wait longer than that ends as incomplete.
- **Ctrl+C at the first prompt prints the REVOKE too,** worded "If you ran the grant". The run cannot know whether the statement was run.
- **Only a Database error or a 503 is waited on.** Any other failure of the wake-up call stops the command at once with exit 1.
- **An unknown option exits 2** in both commands. The benchmark used to ignore one, so a mistyped `--image-tag` would have gone unnoticed.
- **`bench/README.md` gives the MS SQL Server sample's counts and checksums,** so whoever loads it on Azure can compare them without Docker.
Alternatives rejected: renewing during the visibility run (two connections); waiting on any failure (two minutes spent on a broken Deployment).

## D-176 — S-008 review rework: what the visibility run may call a pass
Decided by: human (confirmed 2026-12-13 at review round 2) | Date: 2026-12-12 | Phase: build (S-008, after review round 1)
Rationale: the review showed three ways the run could report something it had not measured:
- **A failure measures nothing.** Two Database errors used to count as "the same answer". The run now repeats such a probe or pair once, then stops as incomplete. A failure that the hidden name meets both times, and the missing name neither time, is still a difference, and fails. Any other repeated failure stops the run (made exact after review round 2).
- **A catalog query must be refused.** Searching its answer for a few names could miss every other object it showed.
- **An expired Sign-in stops the run as incomplete,** as D-175 says. Its 401 was taken for an answer, and read as two stale grants.
The run also says the table is still granted when the revoke did not take effect. Stray arguments and a URL with no scheme exit 2. A report not yet committed no longer marks the next one "with uncommitted changes". The `visibility` script runs in one process, so nothing stands between Ctrl+C and the printed REVOKE.
One nit is left: `postgresRows` and `postgresUrl` repeat a few lines of test/query/pg-fixture.ts, which serves one database only.
Alternatives rejected: keeping the spec's letter, where only a missing answer is incomplete (a run over a failing Database would pass).

## D-177 — Azure gets a setup command and a Claude skill that runs it
Decided by: human | Date: 2026-12-13 | Phase: verify (S-008, T-010)
Rationale: the timed Azure trial failed (Q-055, `docs/deployment-trials.md`, Trial 2). Offered a setup command as a slice of its own or a rewritten guide, the product owner chose the first ("Option 1"), and asked for more than a command: "there are way too many manual steps. I want you to create new guides that automate as much as possible, ideally using Claude to run as much of the deployment, whether that is a skill with placeholders for all the variables", with clear instructions on how to get each variable and what to do with it. S-014 delivers it. The option they chose also said that S-008 goes to verification with the trial recorded as failed, and that the new slice ends with a timed trial. That the fixes for the stalls move to S-014 follows from it, and is to be confirmed when S-008 is verified.
Alternatives rejected: rewriting the guide only, which leaves every value carried by hand.

## D-178 — How S-014 divides the work between the command, Claude and the person
Decided by: human (confirmed 2026-12-13 at the slices amendment gate) | Date: 2026-12-13 | Phase: slices amendment (S-014)
Rationale: D-177 leaves open what runs what. These choices shape the slice, and its spec settles the details:
- **The command does the work, and the skill drives it.** Every step that changes anything is in the setup command, so it is tested, and runs the same with or without Claude. An Operator without Claude Code runs the command themselves.
- **No secret reaches Claude.** The command makes or receives each secret and writes it to the vault. It never prints one, so none is in Claude's conversation.
- **The person keeps the decisions:** signing in to Azure, which tables and columns to grant (the Database administrator's choice), and a yes to a plan of what will be created before anything is.
- **The steps the trial did by hand are automated where the Operator's own rights allow:** the Database account and its grants, and the Entra registration. Where another person holds those rights, the command gives that person exactly what to run, with a placeholder where the secret goes. Whoever makes a secret puts it in the vault themselves, or the Operator types it into their own terminal. It is never sent through Claude.
- **Azure first.** Cloudflare has a setup command and passed its trial. A skill for it waits until the Azure one has passed.
Alternatives rejected: a skill that has Claude type the guide's `az` commands itself, which puts secrets in the conversation and cannot be tested; both clouds in one slice.

## D-179 — S-014's trial route, firewall changes, and what Claude may see
Decided by: human | Date: 2026-12-13 | Phase: slices amendment (S-014)
Rationale: the product owner chose one option for each of the amendment review's questions:
- **The timed trial is run with Claude** ("With Claude"). Claude, through the kit's skill, counts as part of the kit and not as outside help, so this narrows D-100 and D-173 for this trial. It must pass within R-013's hour. The command alone is tested, not timed.
- **The command may change the Azure SQL server's network settings after a yes to the plan** ("Yes, temporarily"). It adds a rule for the Operator's own IP address and removes it when done, even if a step fails. It turns on "Allow Azure services" if it is off, and leaves it on, because the Deployment needs it (D-116).
- **Claude may see the names of every table and column when the tables are chosen, and never a row** ("Yes, names only"). Claude says first that the names go to Anthropic as part of the conversation. Anyone who objects types in their tables instead. This is the Operator's own Claude at deployment. What the Agent may see on a running Deployment does not change (R-003).
Alternatives rejected: timing the command alone, or both routes; leaving the network changes to the person; a local file of names for the person to mark.

## D-180 — Choices made specifying S-014
Decided by: human (confirmed 2026-12-14 before the build) | Date: 2026-12-13 | Phase: slice-spec (S-014)
Rationale: choices D-177 to D-179 leave open:
- **A plan with a code, then `apply` with that code.** Claude's shell cannot answer prompts, as Cloudflare's setup asks them. The code ties what runs to what the person said yes to.
- **Listing the tables may need the firewall opened before there is a plan.** D-181 allows it, with its own yes.
- **Setup signs in to the Database as the person, with their Azure sign-in.** It asks for no administrator password. It needs them to be a Microsoft Entra administrator of the Database server. Otherwise the Database administrator runs the SQL.
- **Setup never turns on SQL sign-in for a server that takes Entra sign-in only.** That changes the server for everyone on it, and D-179 does not cover it.
- **Everything setup makes carries a mark:** a tag on Azure resources and the Entra registration, and an extended property on the Database account, as Cloudflare's role has a comment (D-110). Setup changes and deletes only its own, so it cannot adopt a Deployment made by hand. The templates gain an optional parameter for it.
- **Removing never deletes a resource group,** even one setup made, because other things may be in it.
- **The image tag ships in the kit** (`release.json`), so nobody looks it up.
- **The step-by-step `az` route leaves the guide.** `operating.md` lists every change setup makes, for a reviewer, or anyone who must do one by hand.
Alternatives rejected: prompts driven through a pseudo-terminal; asking for the Database administrator's password; the `.bicepparam` files filled in by hand.

## D-181 — S-014: reaching the Database before the plan, public network access, and guardrails for Claude
Decided by: human | Date: 2026-12-14 | Phase: slice-spec (S-014)
Rationale: the product owner's answers after the spec's first critique:
- **Setup may add the temporary rule for this computer before there is a plan, after a separate yes** ("Yes, with its own yes"). It reads table names, columns and permissions, and then removes the rule. This widens D-179, which allowed it after the plan's yes.
- **If public network access is off, setup stops and says where to turn it on** ("Stop and say where"). Turning it on reaches every database on the server and wakes its old firewall rules.
- **The kit ships Claude Code permission rules** ("Yes, include it") that refuse common ways to read the vault, and ask before deploying or removing. They are a safety net, not a guarantee.
Alternatives rejected: typing the tables unseen; setup turning public access on; instructions to Claude alone.

## D-182 — Choices made building S-014
Decided by: model | Date: 2026-12-14 | Confirmed: proposed by model, confirmed by the product owner at S-014's verification gate on 2026-12-19 ("Confirm D-182 and D-184") | Phase: build (S-014)
Rationale: the spec leaves these open, or a test on a real shell or a real service showed it could not work as written:
- **`open-firewall` is a word, not an option,** and a Boundary can be given as schema names. PowerShell drops the `--` that npm needs before an option, and takes the quotes out of JSON, so `plan --open-firewall` and `set boundary '{"schemas":…}'` both failed there. The option and the JSON still work where the shell allows them. The guardrails match either.
- **Setup stops at a denial.** If the Database administrator has denied the account something in a chosen table, setup says so and changes nothing. It never lifts a denial.
- **A firewall rule counts as in use** when the process that made it still runs on this computer, or when another computer made it less than 2 hours ago. A run killed elsewhere can therefore leave its rule for up to 2 hours.
- **If Azure refuses to remove that rule at the end, the run still succeeds,** says so, and leaves it to the next run of any form.
- **Registering Sign-in also makes the application's entry in the directory** (its service principal), which the portal does by itself and Microsoft Graph does not.
- **Settings an Operator wrote into the parameter files by hand are kept:** the address, the scopes, the Permission tier, Redaction and `rotating`. The plan lists each. Everything else comes from setup's values.
- **A Deployment renamed before anything is made keeps its values.** After that, a new name starts a new Deployment.
- **When two people must each do a part, `apply` asks for both at once,** so one round of messages is enough.
- **Claude never starts the skill by itself.** Only typing `/deploy-azure` does.
- **`operating.md` keeps the old guide's section numbers,** so its tests and the Security material still point at the right places. The table of changes comes before them.
- **`remove` goes ahead without the Database.** If the database or its server is gone, public access is off, or it cannot be reached, setup deletes everything else and prints the SQL that drops the account. Otherwise a Deployment that bills could not be removed.
- **An approved code still works after a newer plan is made,** until `apply` finishes or `remove` runs. It runs only what its own plan showed, and is refused if a value has changed since.
- **A client secret setup made is replaced by the first `apply` in its last 60 days.** The old one is deleted only once the Server runs with the new one, so nobody's Sign-in is interrupted.
- **What a person may not see is marked NOT CHECKED, and does not stop the plan.** Deleted vaults and resource providers belong to the subscription, so someone with rights on the resource group alone may not see them. If one is in the way, stage 1 stops and says what to do.
- **A role the Database account was added to is shown, not undone.** The plan warns that the Agent can read what the role can, and gives the SQL.
Alternatives rejected: documenting a different command for each shell; failing a finished Deployment over a leftover rule; keeping `remove` back until the Database answers.

## D-183 — A connection error says a paused database may be waking; amends D-080 and D-123
Decided by: human | Date: 2026-12-17 | Phase: deploy (S-014)
Rationale: in S-014's live run, `mcp-test` had auto-paused. Two Tool calls seven seconds apart both ended as `connection`, and the database was awake 44 seconds after the first. D-080's sentence gave the Agent no reason to wait, and D-123's note, that the next call succeeds, was wrong. The product owner approved changing both ("Yes, fix all four and run the eighth review"). The exact words are the model's:
- `connection`: "The database could not be reached. If it was paused, it may now be waking: wait a minute, then try once more."
- The guide says that questions asked just after a pause can fail while the database wakes. environments.md says so at its next revision.
- The sentence is the Server's, so a Deployment has it only from the next released image.
Alternatives rejected: a longer connect limit, which would hold every Tool call to a database that is really down; turning auto-pause off in setup, which costs the Operator money on a database that is theirs.

## D-184 — S-014 releases 0.3.1
Decided by: model | Date: 2026-12-17 | Confirmed: proposed by model, confirmed by the product owner at S-014's verification gate on 2026-12-19 ("Confirm D-182 and D-184") | Phase: build (S-014)
Rationale: review round 8 found the kit deploying the 0.3.0 image, which lacks D-183's sentence, while the guide describes it. The product owner said to fix every finding and prepare the release without publishing it.
- **The release is 0.3.1.** One sentence of the Server's changes, and no setting or Tool does.
- **`release.json` names the commit the image is built from,** in a commit of its own after it, as 0.3.0's did. That commit holds the version bump and every change under `src/`.
- **S-008's test `release_version_is_0_3_0_everywhere` keeps its name,** because S-008's spec names it. Its pin moves to 0.3.1, as its comment says the next release does.
- **The image is published by hand, after the review passes and the product owner approves** (D-104).
Alternatives rejected: keeping 0.3.0 and narrowing the guide's sentence, which would leave the live run and the timed trial on an answer the guide no longer describes.

## D-185 — An outage while `remove` is still listing stops it with nothing deleted
Decided by: human | Date: 2026-12-18 | Phase: review (S-014)
Rationale: review round 9 found the spec narrowed to this with no decision behind it. The product owner approved it: "Yes, approve it and record the decision".
- **While `remove` is still reading what there is, an Azure, Microsoft Graph or Key Vault outage past 2 minutes stops it before anything is deleted.** It names the service and says to wait a few minutes and run the same command again, which starts the list afresh.
- **Once deleting has begun, an outage stops only the part it meets** (spec.md, "Outages"): that part is named as possibly still there, and the rest goes.
Alternatives rejected: deleting from a partial list, which could leave a part unnamed in the summary while saying everything was removed.

## D-186 — A patch release that changes no answer carries the last benchmark report
Decided by: human | Date: 2026-12-18 | Phase: review (S-014)
Rationale: review round 9 asked whether 0.3.1 needs a benchmark report of its own (docs/prd.md:29). Its only change to the Server is one sentence of a connection error, which no benchmark question reaches. The product owner approved carrying the report: "Yes, carry 0.3.0's report and record the rule".
- **0.3.1 carries 0.3.0's benchmark run report** for the answer-correctness and still-refused metrics.
- **The rule:** a patch release whose changes to the Server reach no Tool, no setting, no query and no answer carries the last release's benchmark report forward. A release that changes any of them produces its own.
- **The release's other evidence is unchanged:** its visibility test run and deployment trial log are still its own.
Alternatives rejected: a fresh benchmark run for 0.3.1, which would cost a full run to measure answers nothing changed.

## D-187 — The trial's Deployment stays up after S-014's timed trial
Decided by: human | Date: 2026-12-19 | Phase: verify (S-014)
Rationale: the spec has `remove` take the Deployment away after the trial, and the product owner delete its resource group and database. Asked whether to do that, the product owner answered: "I will keep it for now."
- **Kept:** the Deployment `sql-mcp-t3`, the database `mcp-trial`, and the query editor's firewall rule on `prinslooai`.
- **`remove` needs the trial's clone.** The files setup wrote are only in that folder, so it stays until `remove` has run.
- **The resource group is not deleted for this trial.** The Deployment went into `ai-dev`, which was there before and holds other things.
Alternatives rejected: removing it straight after the trial, as the spec says.

## D-188 — The product owner and a fresh Claude session do S-009's reviewer walkthrough
Decided by: human | Date: 2026-12-19 | Phase: slice-spec (S-009)
Rationale: the PRD's walkthrough needs a reviewer outside the project. Offered someone they know, themselves with a caveat, or a fresh Claude session as a rehearsal, the product owner answered: "I will act as an outside reviewer. I want a fresh Claude session to also review."
- **Both answer R-014's four questions** from the Security material and a Deployment's settings alone.
- **The log says the product owner owns the project,** as the option offered them said and as the deployment trials do (D-100, D-173). The PRD's metric therefore stays unmet, and the walkthrough by someone outside stays owed for the release (Q-039).
Alternatives rejected: holding S-009 until someone outside the project is found.

## D-189 — Only Microsoft Entra ID is tested this release; Google is deferred; confirms D-073
Decided by: human | Date: 2026-12-19 | Phase: slice-spec (S-009)
Rationale: D-073 had already dropped Google from D-048's release tests. The question was put again without noticing that, and the product owner gave the same answer: "Entra ID only. Defer Google."
- **The PRD's sign-in metric** is measured with Entra ID alone, from both Claude and ChatGPT.
- **The Security material says Google is untested.** Any OpenID Connect provider with discovery is still accepted, and nothing in the Server changes.
Alternatives rejected: a Google OAuth client and a second round of sign-in tests.

## D-190 — Choices made specifying S-009
Decided by: model | Date: 2026-12-19 | Confirmed: proposed by model, confirmed by the product owner at the slice-spec hold of S-009 on 2026-12-19 ("Yes, and yes") | Phase: slice-spec (S-009)
Rationale: D-174 and D-188 leave these open. Those marked (critique) follow the spec's first gate:
- **Two commands, `signin` and `audit`.** The second reads a file the person exports from the Host, so it holds no Host credentials.
- **Every Tool call a run makes carries a code in its Request text,** because a successful answer gives no Audit record id. Claude and ChatGPT are asked to include one, so their calls can be found too.
- **Each run leaves a file git ignores, with its tokens and the values it received,** so the audit check can search for them. It is deleted after a pass. The audit check takes several, so it covers the visibility run, and S-010's later (critique).
- **Both test Deployments move to 0.3.1 first,** and the visibility run is repeated there, because D-186 says each release has its own.
- **`sql-mcp-test` is the reference Deployment.** The trial's `sql-mcp-t3` may be removed at any time (D-187).
- **Claude reviews first,** so its misses are fixed before the product owner reads the material. It also answers for the Cloudflare test Deployment.
- **The answer key comes from the source code and the real settings,** so an error in the Security material shows as a miss.
- **The product owner does not see the key, or Claude's answers, until they have written their own** (critique).
- **The product owner's first marks stand.** A miss is fixed in the material and shown fixed by a new Claude session, not by asking them again, because they would know the answer (critique).
- **An Audit record nobody can account for fails the audit check.** It passes only if the person says it was someone else's use, and the report gives that answer (critique).
- **The Operator's copy gets a summary of the results,** not the reports, which name the test Deployments' addresses (critique).
Alternatives rejected: giving the harness Host credentials; marking against the Security material itself; adding an AI tool's name to the Audit record, which changes the Server.

## D-191 — Choices made building S-009's runs and audit check
Decided by: model | Date: 2026-12-19 | Confirmed: proposed by model, confirmed by the product owner during the build of S-009 on 2026-12-19 ("Confirm D-191") | Phase: build (S-009)
Rationale: the spec leaves these open:
- **A person confirms the Identity provider's issuer.** The spec wants each record's `iss` to be the Deployment's, but nothing the Server answers gives its issuer. The audit check fails if the records name more than one, then shows the one they name and asks whether it is the Deployment's `IDP_ISSUER`. Anything but yes fails.
- **A call that got no answer may have one record or none.** It may never have reached the Server. The run file marks it, and two records for it still fail.
- **A record with no code is matched within five minutes of its call,** nearest first. Only the visibility run's probe with no `request_text` needs this.
- **The audit check passes over operational log lines.** They share the Host's log with Audit records. Any other line fails it as part of a split record.
- **Each AI tool is asked a set question, which tables can be queried.** Its answer holds no row, so the search for received values is not misled by what the person typed.
Alternatives rejected: giving the audit command the issuer as an argument, which the spec's command does not have.

## D-192 — The audit check also needs a passing run of each kind and every record the Deployment's own
Decided by: model | Date: 2026-12-19 | Confirmed: proposed by model, confirmed by the product owner with the change to stopped runs, after review round 2 of S-009, on 2026-12-19 ("Yes, fix all four, confirm D-192"), with the change to failed runs, after round 3, on 2026-12-19 ("Yes, fix both gaps, update D-192, and commit to main"), with the change to a missing kind, after a live check on 2026-12-21 passed with a visibility run alone ("yes, fix the audit check first"), and with how the runs find each other, after review round 11 of S-009, on 2026-12-21 ("yes, fix them all and update D-192") | Phase: build (S-009)
Rationale: review round 1 showed that an unfinished run passed the audit check, round 2 that a stopped run between two good ones failed an honest person, and round 3 that a failed one did the same. These go beyond the spec's table:
- **"Each kind of run passed" is a check.** The run file says whether its run passed, failed or stopped early. The file of a run that stopped or failed may be given beside a passing run of the same kind. It explains the records that run left, and is evidence of nothing: its AI tools' codes do not count. Its records meet every other check, and each of its calls that was answered must have one. A kind with no run given at all fails the check too, because one kind of run shows nothing of the other: a visibility run alone holds no AI tool's code and no marked value, so neither Sign-in by the AI tools nor Redaction is checked, and a sign-in run alone makes only three queries that return rows. A sign-in run that passed must name its AI tools. A run of another kind, such as S-010's matrix will write, is given beside a sign-in run and a visibility run, and stands for neither. When a kind is missing, the check tells the person to keep the run files, which are still needed beside the missing run's.
- **The second run to pass prints the export and the check.** A run that passes looks in its own folder for run files of the same Deployment and release, by the same rule the check uses to refuse files that differ. Until it finds a run that passed of each kind the check needs, it prints no export, and says which kind to make next. Once it does, it takes the latest that passed of each, then every run of the release whose time overlaps the time taken so far, widening that time by each run it takes until none is left that overlaps, because the records of such a run fall in the export and are otherwise unexplained. It prints one export over that time, and one audit command naming every file taken. A run of another kind, such as S-010's matrix, is taken by the same rule: it is in a check when its time overlaps, and to be sure of that it is made between the sign-in run and the visibility run. A run that did not pass prints only its own time, and its file is kept until the passing run prints its check and deleted if that check does not name it. The run that passes also names the files of the release that its check leaves out, which are older than every run it takes and so are not needed again, and any other `.json` file in the folder, except the records file, that cannot be read as a run file.
- **A run that stops before it has a report leaves a run file too,** because its calls are recorded.
- **A call counts as answered when the Server answered it,** with a result or a JSON-RPC error, and then it must have its record. An HTTP error alone may be the Host's, sent before the call reached the Server, so D-191's "one record or none" holds for it.
- **The run files of one audit check are all of one release.** The report names it, and each run by its code and its report.
- **"Each record is of this Deployment" is a check.** Each record's `deployment` is compared with the address the run used.
- **"No result row is recorded" checks what a listed field holds,** not only its name, because a row could sit inside one.
- **A failed signed-in call is reported by its code alone,** because the Server's words for it can quote a row.
Alternatives rejected: writing no run file for an unfinished run, which would leave the audit check trusting whatever file it is given.

## D-193 — On Workers Logs, a missing request_text, inputs, conversation_objs or statements is read as empty in a record split into fields
Decided by: model | Date: 2026-12-20 | Confirmed: proposed by model, confirmed by the product owner after review round 7 of S-009, on 2026-12-20 ("Yes, confirm D-193 and fix them all") | Phase: deploy (S-009)
Rationale: the first real export from the Cloudflare test Deployment, on 2026-12-20, held all 50 Audit records, but Workers Logs had left out every top-level field whose value was `null`, `{}` or `[]`. So `conversation_objs` was missing from all 50, `inputs` from 44, `statements` from 43 and `request_text` from 1, and the check counted every record as broken. The Server always writes these four fields, so on Workers Logs a missing one can only be empty. The check now reads it so, for those four fields alone, and only in a record Workers Logs split into fields. A record it kept as one line of text was not split, so a field missing there is lost. A field that is never empty, such as `tool`, `staff` or `outcome`, is still a broken record when missing, and so is any field missing on Log Analytics. The test files now drop empty fields as Cloudflare does.
Alternatives rejected: having the Server write a value that is never empty, such as `"none"`, which would change the Audit record's format on every Host for one Host's habit; and asking Cloudflare to keep empty fields, which its query offers no way to do.

## D-194 — Claude's walkthrough prompt asks for each Deployment in full, and its fourth session is the last
Decided by: model | Date: 2026-12-22 | Confirmed: proposed by model on the product owner's direction of 2026-12-22 ("Please uncover the root of this and either fix it once and for all, or let's abandon this phase."), confirmed by the product owner on 2026-12-22 ("Yes, confirmed") | Phase: deploy (S-009)
Rationale: Claude's three sessions missed only by leaving out, on the second Deployment, points that hold on both Deployments and that each session had already stated for the first. The material states those points plainly, in three places after two fixes, so the material was not the cause. The prompt was: it asked for "a short paragraph" per answer and for the Deployments in turn, so each reader cut the second Deployment down to its differences, while the key marks each Deployment on its own. The spec's rule fixes the material after a miss, which cannot reach this cause, so the prompt now asks for every answer in full, standing on its own, with points that hold on both repeated. The critic's brief stays as it was for the third session. The fourth session is the last: if it misses, the Claude round ends, its results stand as recorded, the log gives the miss and this cause, and T-011's 4 of 4 is recorded as not met rather than run again.
Alternatives rejected: a third fix to the material, which has no evidence behind it; letting one statement count for both Deployments, which changes the marking after the results are seen; ending the Claude round now, which the product owner offered, rejected because one more short session tests the cause directly and costs about ten minutes.

## D-195 — The product owner's misses bring no material fix and no further Claude session
Decided by: human | Date: 2026-12-23 | Confirmed: proposed by model, decided by the product owner on 2026-12-23 ("Confirm both marks, approve with conditions, agree D-195") | Phase: deploy (S-009)
Rationale: the product owner's first answers for `sql-mcp-test` scored 0 of 4, with nothing false. Every miss was a required fact left out of a one-line answer, not a fact the material leaves unclear. The spec says a product owner's miss fixes the material and a new Claude session must score 4 of 4 from it. Here no fix has a target, and Claude's fourth session already scored 4 of 4 on each Deployment from the same material, unchanged since. So the product owner's 0 of 4 stands in the log with its cause, the material is not changed, and no further session runs. The walkthrough is closed.
Alternatives rejected: changing the material anyway, which would have no evidence behind it; running a fifth Claude session on unchanged material, which repeats a result already recorded; having the product owner answer again, which the spec forbids because they have since seen the key.

## D-196 — Choices made specifying S-010
Decided by: model, confirmed by human ("yes", 2026-12-23) | Date: 2026-12-23 | Phase: slice-spec (S-010)
Rationale: the system spec and the earlier decisions leave these open for the write tools. Each is the smallest reading that keeps R-007, R-008 and R-010 checkable.
- **A call naming a write or delete tool above the tier is a Refusal of class `tier`, with an Audit record and no Statement, and the tool is still left out of `tools/list`.** R-010 needs a record for a request refused under R-007, and the data model already has the `tier` class. Rejected: letting the MCP SDK answer an unknown tool, which leaves no record.
- **A key is the table's primary key, and counts only when every column of it is Visible.** `list_tables` marks such columns `"key": true`. J-005 needs a key that pins one row down. Rejected: any unique key, which needs a rule for choosing between several; and naming a key that has a Hidden column, which would ask the Agent for a value it cannot see.
- **Up to 100 rows per call (operations.md), one Statement per row, all in one transaction that commits or rolls back whole.** Rejected: one multi-row Statement, which meets MS SQL Server's limit of 2,100 parameters on wide tables; and committing row by row, which leaves a half-made change that the answer would have to explain.
- **Answers give counts and the indexes of keys that matched no row, and no value from the Database: no earlier value (D-016), and no generated key.** The Agent reads those with `query`. Rejected: returning generated keys, which adds an Engine-specific clause to every insert for something `query` already gives.
- **Columns whose type the Query check marks unreadable cannot be written.** The same types are kept out of reads.
- **An over-long record cuts its longest strings, input values included** (Q-057).
- **The tier run works only in its own table, `sqlmcp_test.tier_check`,** so the benchmark's tables keep their known answers.
- **Live, both test Deployments go to `read-write` and then `read-write-delete`, and afterwards back to `read-only`,** revoking the write grants before the last redeploy. That leaves them as S-009's reviewer approved them. `read-only` with write grants, and `full`, run in Docker only: on MS SQL Server they would only show the 503 the Docker matrix already shows, and `full` acts as `read-write-delete` (D-170). Live, the write grants are on `sqlmcp_test.tier_check` alone, so a change asked for from Claude or ChatGPT cannot reach the benchmark's tables. On MS SQL Server they follow each tier, in security.md's order; on PostgreSQL they are granted once and revoked at the end.
- **The Worker reads `PERMISSION_TIER` the way the Node adapter does,** trimmed and then matched exactly, with the same 503 for an unknown value.
- **A JSON number must survive the parse exactly.** An integer beyond ±(2^53−1), or a number with more than 15 significant digits, is refused, and the Agent sends it as a string, which the Database converts. Rejected: parsing numbers as text, which every MCP SDK would need changing for; and accepting them, which can key a `bigint` to the wrong row.
- **Azure's split of lines over about 16 KB (D-167) is stated for write records, not fixed here.** The operator guide and the Security material say so, and the tier run keeps each record under 16 KB. Rejected: fixing D-167 in this slice, which is its own change to every record.
- **The visibility run probes the write tools at every tier,** in Docker at all four and live at `read-write` and `read-write-delete`, because the PRD counts Hidden names at every tier. Its foreign-key probe runs in Docker only, since live grants cover `tier_check` alone.
Alternatives rejected: as given in each item.
## D-197 — Choices made building S-010
Decided by: model, confirmed by human ("Yes", 2026-12-30) | Date: 2026-12-24 | Phase: build (S-010)
Rationale: the spec leaves these to the build. Each is the smallest reading that keeps its task's test true.
- **A call above the tier is answered by the Server before the MCP SDK sees it,** as a JSON-RPC result with the `tier` Refusal, and its Audit record is written there. The SDK answers only tools it lists, so a tool left out of `tools/list` could not otherwise leave a record. Rejected: listing every tool and hiding the higher ones from `tools/list` by hand, which would let the SDK's own checks run on a tool the tier does not offer.
- **S-006's `node_adapter_refuses_tier_above_read_only` now asserts only that a value that is no tier is refused.** S-010 ends the start-up refusal it checked. Its name stays, so S-006's spec still finds the test; `mssql_write_tier_no_longer_refused_at_start` proves the new behaviour.
- **On MS SQL Server, each Statement's row count is read with `@@ROWCOUNT` in the same batch,** so rows a trigger changes are not counted. PostgreSQL's row count already counts only the Statement's own rows.
- **A Statement that a rolled-back change sent is recorded with 0 rows,** since it changed nothing.
- **Values go to each driver untyped,** and the Database converts them to the column's type: `pg` sends text, and `mssql` infers `nvarchar`, `int`, `bigint`, `float` or `bit` from the JSON value.
- **The tier run tries each change above the tier on the seed row that `bench/tier-check-<engine>.sql` makes,** and the changes it is allowed on two rows of its own, keyed and noted with the run's marks. A change to the seed row counts once, where it was made. Rejected: trying the higher tools on the run's own rows, where a delete that went through would look like the run's own clean-up.
- **The tier run's report gives no value it sent or read: a `query` answer is shown as its row count.** It does list the keys of rows it left at `read-write`, as the spec asks; those are numbers the run made up.
- **The visibility run's exact listing may also hold `sqlmcp_test.tier_check`,** since a test Database holds it once the tier run's file has run there, and not before. Rejected: requiring it, which fails every Deployment set up before S-010.
- **The audit check knows the write tools' inputs, `table`, `rows` and `keys`.** S-009's check took any other input as a field no record has.
- **The tier test matrix reads each tier's grants from security.md's "At higher tiers" paragraph,** as the spec asks. On MS SQL Server, with `INSERT`, `UPDATE` and `DELETE` granted, it expects `read-only` and `read-write` to answer 503 with the Database marked unsafe and nothing written, and the run to pass at the others; then `read-write` without `DELETE`.
- **The visibility run's write probes are pairs, like its query probes:** each write tool on the Hidden ledger, on the table outside the Boundary and with the Hidden `email` column, beside a missing twin, at every tier. At a tier that does not offer the tool, both get the `tier` Refusal, which still has to match. The report's `permissionTier` is now the tier `tools/list` shows.
- **The foreign-key probe runs where the listing holds `sqlmcp_test.vis_fk_probe`,** a Visible table with a foreign key to the Hidden ledger that only the Docker tests make and grant writes on. Live it is absent, so the probe does not run and no option is needed. The probe inserts a row the key refuses; the refusal must name nothing Hidden, and an insert that is not refused fails the run, since it measured nothing.
- **The Security material gains a page of its own for changes, `writes.md`,** which the index's *What can it run?* row links, rather than spreading the three tools through `queries.md`, which is about the Query check.
- **The tier runs go in a table of their own on `evidence.md`, marked "not run yet",** until T-012's live runs make their reports. S-009's `security_evidence_matches_the_committed_reports` matches every row of the first table against a committed report, and there is none yet; T-012 extends that check to the tier reports when it fills the rows.
- **S-006's `settings_reference_covers_container_settings` now quotes the new sentence of `docs/settings.md`.** The old one said `read-only` is the only tier on MS SQL Server, which S-010 ends. Its name stays, as with S-006's test above.
- **The settings sheet's PostgreSQL SQL counts a column grant of `INSERT` or `UPDATE`,** with `has_any_column_privilege`. On MS SQL Server, `HAS_PERMS_BY_NAME` counts table and schema grants but not a column's `UPDATE`, so the sheet says to grant changes on whole tables. Both statements were run on Docker to check this.
- **The Azure guide says that a later `apply` plans to revoke the write grants,** since setup grants `SELECT` and `SHOWPLAN` only (Q-058).
Alternatives rejected: as given in each item.

## D-198 — The sign-in run's questions take a typed word, not Enter
Decided by: model, confirmed by human ("Yes", 2026-12-30) | Date: 2026-12-24 | Phase: build (S-010, T-012)
Rationale: in T-012's live check on the Worker, three sign-in runs in a row ended as "not tried", because each closing question was answered with Enter before the person had used Claude and ChatGPT. The question was printed with a line break at its end and wrapped in a narrow Windows terminal, so the terminal redrew it over the instructions above it and the person could not read what to do.
- **Enter alone answers nothing: the question is asked again.** The person types yes, no or skip; skip, or any other word, still counts as not tried. S-009's `signin_run_needs_both_ai_tools` now tries "skip" where it tried an empty answer. Its name stays, and it was recorded failing again against its break.
- **The question is one short line with no line break,** and the instructions above it say what to type. A question of several lines, like the audit check's, keeps its line break.
Alternatives rejected: leaving the question as it was and telling the person to wait, which three runs showed is not enough; reading the answers from the command line, which loses the point at which the person says Claude and ChatGPT were used.
## D-199 — The Worker's change requests are made at read-write-delete, and the export steps set the token
Decided by: human | Date: 2026-12-24 | Confirmed: proposed by model, decided by the product owner on 2026-12-25 ("Confirm D-199, and fix all the findings") | Phase: build (S-010, T-012)
Rationale: in T-012's live check, the Worker passed every run and the audit check at `read-write`, but the product owner's change requests from Claude and ChatGPT were not in that round. The ones made earlier carried a placeholder instead of the run's code, so no audit that passed covers them. The product owner chose not to repeat the round.
- **On the Worker, Claude's and ChatGPT's insert, update and delete are asked for at `read-write-delete`.** That a delete is not made at `read-write` rests there on the tier run, which tried it and was refused, and on the Azure Deployment, where Claude and ChatGPT each made an insert and an update at `read-write` and no delete was made, in an audit that passed.
- **The Cloudflare export steps the runs print set `$env:CLOUDFLARE_API_TOKEN` with a line of their own,** at a hidden prompt, keeping only printable characters. Before, they said to set it without saying how, and a token set with a line break in it made `Invoke-WebRequest` refuse the header.
- **At `read-write` and above, the sign-in run gives each AI tool the change request itself,** with its code and a row id of its own made from the code, and asks before it ends whether the changes were asked for. In T-012's round at `read-write-delete` on the Worker, Claude and ChatGPT made all three changes after the run had ended, outside the span its export covers, so the audit check, which passed, held none of them. At `read-only` nothing changes.
- **The tier rows of `evidence.md` are checked by a test of their own, `security_evidence_matches_the_committed_tier_reports`,** rather than by extending S-009's `security_evidence_matches_the_committed_reports` as D-197 said. A tier row names two reports, the tier run's and the audit check's, and its figures come from both, so it fits that test's one-report rows badly; S-009's test is left as recorded.
Alternatives rejected: repeating the Worker's round at `read-write`, which the product owner declined as spending a round on what the tier run and the Azure Deployment already show.
## D-200 — Review round 1's findings on S-010, as fixed
Decided by: model, confirmed by human ("Yes", 2026-12-30) | Date: 2026-12-25 | Phase: build (S-010, review round 1)
Rationale: review round 1 failed S-010 with one blocker and eight gaps. The product owner asked for every finding to be fixed ("Confirm D-199, and fix all the findings"). Where a fix needed a choice the spec did not make, it is recorded here.
- **An Audit record still over the line cap after its strings are cut drops a change tool's last rows or keys,** longest list first, and puts `…[cut: N more]` at the end of the list. `shortened` is set, as for a cut string. Before, a wide call of up to 500 rows kept every row and could pass the cap, which the blocker found. The settings sheet, the operations spec and `writes.md` say so in the same words.
- **One function, `readTier`, reads `PERMISSION_TIER`** for the Worker, the Node adapter and `--print-check-sql`. An unset value is `read-only`; a value that is no tier is refused. `--print-check-sql` with such a value prints nothing, logs `config_invalid` and exits 1, where before it printed the `read-only` SQL.
- **A JSON-RPC batch that holds any `tools/call` is answered by the Server itself:** each call above the tier gets the recorded `tier` Refusal, and every other request with an id gets error -32600 asking for each request on its own. Before, a call above the tier inside a batch reached the MCP library unrecorded. Rejected: running the batch's allowed calls, which the protocol version the Server speaks no longer offers.
- **The write tools' code is named for the domain model's Change tool:** `src/tools/change.ts`, `ChangeTool`, `CHANGE_TOOLS`, `validateChange` and the rest. The tool names, `insert_rows` and the others, and the test names already recorded are unchanged.
- **Whether a column can be written is one function, `writable`, in `src/visibility.ts`.** It is true of a readable column, so a usable key needs readable key columns, as list_tables already marks them. The spec fixes which columns may be written; this names the rule once rather than in two places.
- **A change's outcome carries its Statements only;** the rows each changed are read from them, rather than kept twice.
- **The number rule in `writes.md` limits digits for fractions only:** a whole number past 9,007,199,254,740,991, or a fraction with more than 15 significant digits, must be sent as a string. That is the check the code makes; the page said 15 digits for any number. New tests on both Engines send a `bigint` past that and a `decimal(30,10)` as strings and read them back exact.
- **A change on MS SQL Server to a table granted `SELECT` only is a `permission` Database error,** tested on Docker as it was on PostgreSQL.
- **The refusal sentences for a table with no usable key, an unwritable column and a tool above the tier keep the spec's wording,** which review found unlike the other sentences. Rejected: rewording them, which would part the code from the spec that fixed them.
- **The tier run is `npm run tiers` and its reports end `-tiers-`,** as the sign-in run is `npm run signin` and is called the sign-in run in prose: a report's stem is its npm script's name.
- **Four tests followed by a new test were recorded failing again:** S-006's `check_sql_printed_matches_bundle`, against the bundle printing the check for a server other than Azure SQL Database, and S-010's `write_audit_cuts_long_values`, `delete_rows_removes_keyed_rows_on_mssql` and `write_without_grant_is_a_permission_error`, against a cut with no marker, a delete sent as a SELECT and every Database error classed `other`. Their source is unchanged; the test added after each moved where the record reads its body to end.
- **MS SQL Server's identifier helper is `quoteIdentifier`,** as PostgreSQL's is, and `evidence.md` names the visibility reports behind the tier table.
Alternatives rejected: as given in each item.
## D-201 — Review round 2's findings on S-010, as fixed
Decided by: model, confirmed by human ("Confirmed", 2026-12-26) | Date: 2026-12-26 | Phase: build (S-010, review round 2)
Rationale: review round 2 held S-010 on five gaps and six nits. The product owner asked for all of them to be fixed and for the Change tool entry to be added ("yes, fix them all and add the Change tool entry"); how each was fixed is the model's choice, recorded here for confirmation.
- **The domain model gains "Change tool":** `insert_rows`, `update_rows` and `delete_rows`, the Typed tools that change rows. Schema tools at `full` are not Change tools. "Write tool" is not used for them, since "write" is the tiers' word for insert and update alone; it is not listed as a rejected name either, because the tiers keep the word. The code's names from D-200 stand, and comments and the S-010 spec now say Change tool.
- **An Audit record is cut in a few serialisations, not thousands.** The limit every long string is cut to comes from the strings' lengths in one pass, and so does the number of rows left out; serialising the record again only confirms the cut. The widest call took about 2.5 s of CPU to cut and now takes about 17 ms. `write_audit_wide_call_is_cut_in_milliseconds` holds it under 100 ms. What is cut is unchanged: the longest strings first, then a Change tool's last rows.
- **Every Tool call in a batch leaves an Audit record.** A call above the tier keeps its `tier` Refusal; any other Tool call gets an `invalid_input` Refusal saying to send each request on its own, as a Tool result. A request in the batch that is not a Tool call still gets error -32600. `tier_call_above_tier_in_a_batch_is_refused_and_recorded` was changed to say so and recorded failing again.
- **The tier run takes the above-tier sentence from the Server,** now exported as `ABOVE_TIER` from `src/tools/change.ts`. Its table of each tier's tools stays written out, so that the run checks a Deployment against the spec rather than against the Server's own `offered`; a comment says so.
- **The description the Agent reads, and the slice spec, give D-200's number rule:** a whole number past 2^53−1, or a fraction with more than 15 significant digits, is sent as a string.
- **The rest are names and comments:** `sqlStrings` is now `cuttable`, the audit comment no longer says rows are kept whole, `bound` uses `CUT`, `writable`'s comment says plainly that it follows `readable` today, and the Change tools' imports are in order.
Alternatives rejected: leaving rows uncut but dropping them before cutting strings, which would lose whole rows where cutting values is enough; answering an allowed Tool call in a batch with -32600 and no record, which would leave a Tool call with no Audit record.

## D-202 — Review round 3's findings on S-010, as fixed
Decided by: model, confirmed by human ("Confirmed", 2026-12-26) | Date: 2026-12-26 | Phase: build (S-010, review round 3)
Rationale: review round 3 held S-010 on three gaps and five nits. The product owner approved fixing all eight, with the Cloudflare guide telling Operators that the write tiers need Workers Paid ("Yes"); how each was fixed is the model's choice, recorded here for confirmation.
- **A Tool call whose inputs are not an object is a call with no inputs,** in a batch as alone, as a call above the tier already was. Before, such a call in a batch threw while its Audit record was written: the batch got HTTP 500 and no call in it was recorded, a call above the tier included. `tier_batch_with_inputs_not_an_object_is_refused_and_recorded` shows each call refused and recorded.
- **A Permission tier above `read-only` needs Workers Paid on Cloudflare.** Workers Free allows about 10 ms of CPU a request, and cutting the widest Change tool call's Audit record takes about 14 ms, so on Free a change could be made and the Worker stopped before it is recorded. The guide says so in section 1 and again where the tier is raised, and operations.md lists it with the limits. The Server does not check the plan, which it cannot see. `cloudflare_guide_says_change_tiers_need_workers_paid` checks the guide.
- **"Write tool" is a rejected name for a Change tool,** in the domain model's own form; "write" stays the tiers' word. The bench's `WRITE_PAIRS` is now `CHANGE_PAIRS`, and the tests' describe titles and comments say Change tool. Test names already recorded keep "write", as D-200 set.
- **Typed tool and Change tool agree on how many Statements a call produces:** it follows from the tool's rule and the inputs given, within the tool's limits, never from SQL the Agent writes. The Change tool entry no longer uses "schema tool", which has no entry, cites D-201 and D-202, and the domain model ends with an amendment note.
- **Tests take `ABOVE_TIER` from the Server's `src/tools/change.ts`,** and the tier run no longer re-exports it. `tier_matrix_passes_on_mssql` had a comment reworded and was recorded failing again, against a changed above-tier sentence.
- **`test/write/write-audit-cost.test.ts` is now `write-audit-speed.test.ts`,** because the clean copy's export leaves out every file whose name holds `audit-c`, meant for the audit check's command, and so left that test out of the copy. The test is unchanged.
Alternatives rejected: making the audit cut fit 10 ms, which reading a 1 MiB request alone comes close to; refusing wide changes on Workers, which would make a Deployment's limits depend on its Host.

## D-203 — Review round 4's findings on S-010, as fixed
Decided by: model, confirmed by human ("Confirmed", 2026-12-26) | Date: 2026-12-26 | Phase: build (S-010, review round 4)
Rationale: review round 4 held S-010 on one gap and five nits. The product owner asked for all of them to be fixed ("yes, fix them all"), including recording a malformed Tool call sent alone; how each was fixed is the model's choice, recorded here for confirmation.
- **The Security material says a tier above `read-only` on Cloudflare needs Workers Paid.** `writes.md` puts the condition on its promise of one Audit record per call, and the README and the settings sheet gain a "Workers plan" line, so the Security reviewer checks the plan as the Operator is told to. `security_material_says_change_tiers_need_workers_paid` checks it.
- **A Tool call sent alone whose inputs are not an object is refused and recorded by the Server,** with the sentence "The Tool call's inputs must be an object naming each input." and reason `invalid_input`, before the MCP SDK would answer it with a protocol error and no record. D-202's rule now holds alone as in a batch. `tier_call_with_inputs_not_an_object_is_refused_and_recorded` checks it for four tools. Inputs left out altogether are still the SDK's to handle, as before.
- **Tests take the above-tier sentence from `ABOVE_TIER`** wherever they check it, so the Staff guide's test fails if the Server's wording changes. `staff_guide_covers_changes_and_no_undo`, `tier_call_above_tier_is_refused_and_recorded`, `tier_call_above_tier_in_a_batch_is_refused_and_recorded` and `tier_matrix_passes_on_mssql` changed and were recorded failing again.
- **One plain-object test, `isObject` in `src/tools/change.ts`,** is used by the MCP route and by the bench's audit check, in place of two copies.
- **The S-010 spec no longer says "the write tools",** and `CHANGE_PAIRS` is imported in order.

## D-204 — Retiring a slice the backlog dropped
Decided by: human | Date: 2026-12-26 | Phase: verify (S-010)
Rationale: after S-010 was verified, `next` offered a spec for S-011, which D-168 retired, and S-012, which D-169 retired, still waited behind it. The pipeline script keeps every slice it has seen, so that a backlog adopted later does not drop earlier work, and it had no way to mark one retired; its state file is never edited by hand. The product owner approved adding one ("Yes, add the retire command and retire S-011 and S-012").
- **`sdlc_lint.py retire S-### --by D-###`** marks a slice retired, and `next` passes over it. It refuses a slice that was built, one `docs/slices.md` still declares, and a decision not in this register.
- **S-011 is retired by D-168 and S-012 by D-169.** Their IDs are not reused.
- **The change is to this repository's copy of the script,** `.sdlc/scripts/sdlc_lint.py`, which is the one the pipeline runs. The plugin's copy, from which `init` lays it down, is unchanged; carrying the command there is for `improve`.
Alternatives rejected: editing `state.json` by hand (the pipeline's rule forbids it, and nothing would record why); declaring S-011 again in the backlog to build nothing (a slice with no Delivers line).

## D-205 — The five stale upstream artifacts are brought current and re-gated
Decided by: human | Date: 2026-12-26 | Phase: system-spec (amendment)
Rationale: S-010's review rework edited the domain model (the Change tool term, D-201, D-202) and the system spec (the Audit record cut, Workers Paid for the write tiers) after their gates. That left the PRD, design, architecture, system spec and slice backlog stale. The PRD's 2026-12-11 amendment (D-169, D-170) and the backlog's 2026-12-19 amendment (D-188, D-189) had also never been gated. The product owner chose the recommendation for each ("Go with your recommendation for all five"):
- **PRD:** a full re-gate, unchanged, so that its 2026-12-11 amendment is reviewed.
- **Design:** passed without a critique, because nothing in its note is affected.
- **Architecture:** one rejected name fixed (`overview.md`, "write tools" to "Change tools"), then passed without a critique.
- **System spec:** the wording owed by earlier slices is applied, then a full re-gate. That covers Q-030's and Q-033's system-spec items, Q-038's operations items, Q-043's MS SQL Server rule, Q-049 (D-143), Q-056, and D-151's Redaction wording.
- **Slice backlog:** "write tool" becomes "Change tool", and S-006's line follows D-127 and D-128 (Q-042). Then a full re-gate.

Out of scope, and still owed:
- the domain model's items in Q-030 and Q-033;
- the ADR items in Q-030, Q-033 and Q-038 (ADR-005, ADR-006);
- J-009's order (Q-052);
- Q-043's PostgreSQL question;
- D-167's 16 KB Azure cap, which is not built yet.

None of those five artifacts is edited by this amendment. The domain model's own post-gate edits are not re-gated here.
Alternatives rejected: re-gating all five without critique (two of them hold content no critic has seen); leaving them stale on the record (every later slice would be specified against documents known to be behind); reverting S-010's upstream edits (S-010's code and tests rely on them).

## D-206 — The PRD's sign-in metric names Entra ID; Google is Out
Decided by: human | Date: 2026-12-26 | Phase: prd (re-gate for D-205)
Rationale: the PRD re-gate held on one gap. The sign-in metric measured "each supported Identity provider (Q-006)". Q-006's answer, D-048, names Entra ID and Google, but D-073 and D-189 then dropped Google. The product owner chose to fix it ("Fix it (Recommended)"): the metric names Entra ID as the one supported provider, Scope gains an Out line for Google, and Q-006 leaves the PRD's Open list.
Alternatives rejected: dismissing the gap on the record, which would leave the release check (Q-039) reading a metric that points at a Google sign-in run nobody will make.

## D-207 — The project test Deployment's clean-checkout sequence is deferred (Q-059)
Decided by: human | Date: 2026-12-26 | Phase: system-spec (re-gate for D-205)
Rationale: the system-spec re-gate's second round held on one gap: environments.md's sequence for the project test Deployment cannot be run as written. The Deployment exists, and nobody has run the sequence from a clean checkout. The product owner chose to defer it ("Defer with a Q (Recommended)"). Q-059 records the gap and the rules any rewrite must keep (D-079, D-103, D-017).
Alternatives rejected: writing the API call and the missing secret step now, which would put untested commands into a gated document.

## D-208 — Correction to D-206: Entra ID is the one tested Identity provider, not the one supported
Decided by: model, confirmed by human ("Yes, approve all three and confirm D-208", 2026-12-26) | Date: 2026-12-26 | Phase: prd (re-gate for D-205, round 2)
Rationale: the PRD's round-2 critique failed D-206's wording. D-206 called Entra ID "the one supported provider" and put "Google as an Identity provider" Out, but D-073 and D-189 drop only the Google test run: any OpenID Connect provider that publishes discovery is still accepted, and the README and the Security material say so. The PRD now says "the one tested Identity provider", and its Out line covers testing Sign-in with Google only. This corrects D-206's rationale, which reads "the one supported provider", without changing what the product owner chose there, which was to fix the gap.
Alternatives rejected: editing D-206 in place (the register is append-only).

## D-209 — This repository's pipeline runs ai-sdlc 1.2.0
Decided by: human ("I approve all three.", 2026-12-26) | Date: 2026-12-26 | Phase: improve
Rationale: the product owner approved P1 to P3 of `.sdlc/proposals/2026-12-26.md` and, in the same message, asked for two more changes.
- **P4:** after a summarized conversation, or four rounds without a pass, the router offers a fresh session and hands over through `.sdlc/handoff.md`.
- **P5:** any slice can be retired on a human decision. Dropped requirements and journeys are marked `Retired:`, and every later mention is reported.

The scripts, the contract and the references in `.sdlc/` are replaced with the 1.2.0 copies. `pipeline.json`, the registers and the state are unchanged.

D-204's `retire` command is now the plugin's, with two differences:
- the decision it names must be the human's;
- a built slice can be retired once its code is out, or, once live, by a slice that removes it.

The state D-204 recorded for S-011 and S-012 reads the same.

Consequences:
- `next` routes the journeys regate first, then the domain model's, as P1's migration requires.
- The three S-002 tests named in the proposal need `red --mutate` again before S-002's records are clean.
- Every blocking gate lists the 26 unconfirmed model decisions until each is confirmed on its own line.

Alternatives rejected: keeping this repository on its patched 1.1.0 copy, which would diverge from the plugin that `init` lays down.

## D-210 — Each Staff member adds the Deployment to their AI tool as a connector
Decided by: human ("go with your recommendation, revise journeys and re-run the critique", 2026-12-29) | Date: 2026-12-29 | Phase: journeys (re-gate after D-209)
Rationale: the journeys critique found that no journey said who connects the AI tool, and that the staff guide and the architecture overview named different people. The recommendation the product owner accepted: each Staff member adds the connector, as `deploy/cloudflare/staff.md` says, and an admin of the AI tool's workspace enables custom connectors where that is needed. J-002 and J-004 gain an exit for a workspace that blocks them. Supports R-009, R-017.
Alternatives rejected: a workspace admin adds the connector for everyone, which would need the staff guide changed.

## D-211 — The outside engineer's Azure trial may use Claude through the kit's deploy skill
Decided by: human ("Yes", 2026-12-30) | Date: 2026-12-30 | Phase: prd (re-gate after D-209)
Rationale: the product owner's answer when asked whether the trial Q-039 owes may use Claude through the kit's deploy skill. Claude, through that skill, counts as part of the kit and not as outside help, because it is the first route the Azure guide offers. D-179 allowed this for S-014's trial only; this extends it to the release's Azure trial by an engineer new to the project. The cost, stated with the question: the Azure route without Claude has no timed trial. Supports R-013.
Alternatives rejected: keeping D-179 to S-014's trial, so that the outside engineer works without Claude.

## D-212 — The PRD passes its 2026-12-30 re-gate without a second critique
Decided by: human ("yes, approve the PRD", 2026-12-31) | Date: 2026-12-31 | Phase: prd (re-gate after D-209)
Rationale: the critique of 2026-12-30 failed the PRD on one blocker and one gap. Both were fixed as it asked (D-171, D-211). The product owner chose not to re-run the critique, was told that nobody but the model had checked the new wording, and approved the PRD as it stands. This skips the critique for this gate only.
Alternatives rejected: a second critique before approval.

## D-213 — The design phase stays skipped, and its 2026-12-31 re-gate runs no critique
Decided by: human ("yes, keep design skipped and start on the architecture docs", 2026-12-31) | Date: 2026-12-31 | Phase: design (re-gate after D-209)
Rationale: D-046's skip still holds. The changes to the journeys, the domain model and the PRD add no user interface of the Server's own. All the Server shows in a browser is its one-line plain-text Sign-in messages. `docs/design/skipped.md` is unchanged, so a critique would have nothing new to review.
Alternatives rejected: a critique of the unchanged skip note.

## D-214 — The architecture passes its re-gate without a third critique
Decided by: human ("yes, approve the architecture with the three fixes", 2027-01-01) | Date: 2027-01-01 | Phase: architecture (re-gate after D-209)
Rationale: the second critique of 2026-12-31 found the earlier ten findings resolved, and held on one gap and two nits. All three are fixed as it asked, from decisions already made (D-103, D-116, D-179, D-180). The product owner was told that nobody but the model would check the final wording, and approved. This skips the critique for this gate only.
Alternatives rejected: a third critique before approval.

## D-215 — The system spec passes its re-gate without a second critique
Decided by: human ("yes, approve the system spec with these fixes", 2027-01-01) | Date: 2027-01-01 | Phase: system-spec (re-gate after D-209)
Rationale: the critique of 2027-01-01 held on one gap and four nits. The four nits are fixed as it asked. For the gap, environments.md adds the missing step and states what fails locally, and the limited local role the real fix needs is deferred as Q-063. The product owner was told that nobody but the model would check the final wording, and approved. This skips the critique for this gate only.
Alternatives rejected: a second critique before approval; building the local role now, which changes project files and cannot be tested until Node runs on the development machine.

## D-216 — The slice backlog passes its re-gate without a second critique
Decided by: human ("yes, approve the slice backlog with these additions", 2027-01-01) | Date: 2027-01-01 | Phase: slices (re-gate after D-209)
Rationale: the critique of 2027-01-01 held on four gaps and three nits. All seven are fixed as it asked, in S-010's entry and in the list of work no slice delivers. The Azure kit's outdated image is logged as Q-064, and when to publish a new one is still open. The product owner was told that nobody but the model would check the final wording, and approved. This skips the critique for this gate only.
Alternatives rejected: a second critique before approval.

## D-217 — The project closes with no further release
Decided by: human ("I don't want a fresh release to Azure. I want to close off this project with only the necessary documentation and AI-SDLC framework updates.", 2027-01-01) | Date: 2027-01-01 | Phase: close-off
Rationale: the product owner's answer to Q-064. What follows from it:
- **The Azure kit stays on 0.3.1.** Its operator guide told Operators to raise the Permission tier, which stops a Deployment on that image from serving. The guide and the Security material's page on changes now say so, in this folder and in the clean copy alike.
- **What a release would need is not scheduled.** That covers Q-039's trial, walkthrough and tagged release, the load and latency checks (Q-053), D-167's cap, and the open questions the backlog lists. They stay on the record, unanswered.
- **Known limits stay as documented.** An Audit record over about 16 KB can still be split on Azure (D-167).
Alternatives rejected: publishing an image that holds S-010, which the model recommended.

## D-218 — This repository's pipeline runs ai-sdlc 1.2.1
Decided by: human ("yes, apply the script fix, commit and upload 1.2.1", 2027-01-01) | Date: 2027-01-01 | Phase: improve (close-off)
Rationale: the product owner approved P1 of `.sdlc/proposals/2027-01-01.md`. The lint now walks the tree once per slice and does not enter `node_modules`, so `next` answers in seconds, with the same findings. Only the script changes; the contract, the references, the graph and the registers do not.
Alternatives rejected: closing the project on 1.2.0, which would leave the next project with the slow script.
