# PRD — sql-mcp-server

## This iteration
Both problems in the discovery document are addressed together. Answer 7 makes a
Security reviewer's sign-off and correct answers for Staff members joint conditions
of a first release, so neither ships without the other. The response is one Server
release that an Operator can deploy on either supported pairing (D-063). It carries
every Permission tier. Creating tables waits for a later iteration, so the full
tier acts as read-write-and-delete until then (D-169, D-170). Every slice
adds to the Security material.

## Scope
In: R-001, R-002, R-003, R-004, R-005, R-006, R-007, R-008, R-009, R-010, R-011, R-012, R-013, R-014, R-015, R-017
In: two cloud and Engine pairings: PostgreSQL hosted on Supabase, served from Cloudflare; MS SQL Server hosted on Azure SQL Database, served from Azure (D-063, D-120).
In: public Deployments on both pairings. Out: private Deployments, deferred (D-064, narrowing D-018 and D-041).
Out: AWS, PostgreSQL hosts other than Supabase, PostgreSQL on Azure, and MS SQL Server on Cloudflare (D-063). MS SQL Server hosted anywhere but Azure SQL Database (D-120). R-001's AWS part waits for a later iteration.
Out: R-016 and J-006, creating a table and its Conversation visibility, deferred to a later iteration by the product owner (D-169). Until they ship, the full tier offers the read-write-and-delete tools and nothing more (D-170).
In: every Permission tier on both pairings, on condition that a tier above read-only on Cloudflare runs on a paid Workers plan (D-202).
In: Claude and ChatGPT as the supported AI tools (D-043).
Out: Copilot and every other AI tool, deferred to a later iteration. The README says support is planned (D-043).
Out: testing Sign-in with Google, deferred by the product owner (D-073, D-189). Any OpenID Connect provider that publishes discovery is still accepted; only Entra ID is tested.
Out: every schema change this iteration. Creating a table is deferred (D-169), and altering, dropping, indexing and renaming were already out (D-030, answers Q-008).
Out: creating an Object outside the Boundary. A create aimed outside it is a Refusal (D-031, answers Q-013).
Out: a step in the Server where the Staff member approves a write, delete or create before it runs (D-032, answers Q-016).
Out: any way for the Database administrator to browse the names inside the Boundary. They use their own database tools or ask the Operator (D-033, answers Q-017).
Out: Semantic models shipped with the project, and any check that one matches the Allow-list (D-034, answers Q-004 and Q-005).
Out: views and functions as Objects. Tables and their columns only, this iteration (D-035, answers Q-020).
Out: any control over results reaching the AI provider. The Security material discloses it instead (D-036, answers Q-018).

## Success metrics
- Answer correctness ≥ 90% on the benchmark question set, for each Engine, measured by the benchmark run report each release produces, or carries forward where D-186 allows it (D-037, answers Q-003 and Q-012). Covers J-004.
- Benchmark questions still refused after three Agent-written queries ≤ 5%, from the same benchmark run report (D-042). Covers J-004.
- Hidden object names in anything the Agent receives = 0, across the release's visibility test run. This covers tool descriptions, results, Refusals and Database errors, at every Permission tier and both Engines, and the source is that test run's report. Covers J-003, J-004, J-005.
- Deployment time ≤ 60 minutes with no outside help. This applies to both supported pairings as a public Deployment (D-063, D-064). Measured from timed run-throughs by an engineer new to the project, working from the docs alone, and recorded in the release's deployment trial log. On Azure, that engineer may use Claude through the kit's deploy skill, which counts as part of the kit and not as outside help (D-211). Covers J-001.
- Calls run without Sign-in = 0. Every call made with no Sign-in, both before sign-in is configured and after, is blocked with a reply that the connection is not authenticated, and leaves no Audit record (D-044). Source: the release's sign-in test run. Covers J-001, J-002.
- Sign-in completes through Entra ID, the one tested Identity provider (D-073, D-189), from both Claude and ChatGPT (D-043). Source: the sign-in test run report. Covers J-002.
- Allow-list changes that need a redeploy or a reconnect before they take effect = 0. Source: the visibility test run, which grants and revokes SELECT on the Database account between Tool calls on one running Deployment (D-074). Covers J-003.
- Writes, deletes or creates completed above the Deployment's Permission tier = 0, across the tier test matrix. The matrix runs each tier against a Database account granted `SELECT`, `INSERT`, `UPDATE` and `DELETE` on the test tables directly, never through a role that bypasses grants (D-077), and re-runs it after the tier is raised and redeployed. On PostgreSQL the tier alone must hold at every tier. On MS SQL Server the Deployment must refuse that account at every tier below read-write-and-delete, with nothing written (D-171). Source: the tier test matrix report. Covers J-005, J-009.
- Deferred with R-016 (D-169), and not measured this iteration. Created objects: queryable later in the same Conversation, including after it is reopened, in 100% of cases. Visible in any other Conversation before the Database administrator takes them over and grants them (D-076) in 0% of cases. The creation response says so in 100% of cases. Source: the full-tier test run report. Covers J-006.
- Tool calls with a matching Audit record that names the Staff member = 100%. Audit records holding a result row = 0. With Redaction on, literal values in logged SQL and Typed tool inputs = 0. Source: an audit check over every Audit record the release test runs leave on the Host. Covers J-008.
- A Security reviewer outside the project answers all four of R-014's questions correctly for a reference Deployment, from the Security material and that Deployment's settings alone. Target 4 of 4, recorded in a reviewer walkthrough each release. Covers J-007.

No metric is set against the cost of the Analyst queue, because no figure exists (Q-007). The correctness metric stands in for it until one does.

## Sequencing
1. **A Deployment that blocks every call until Sign-in.** The first reachable Server already obeys D-017 and D-044, so there is never a window where the Database is exposed. This is the walking skeleton, on whichever cloud and Engine architecture picks first. Its Security material starts here (D-014).
2. **Sign-in (J-002), with the Audit record, before any Tool call runs a Statement.** R-009 rules out the reverse order, and R-010 means no signed-in Tool call goes unrecorded.
3. **Visibility (Boundary, Allow-list, D-075) before the first read reaches a Staff member.** Reads shipped before visibility would expose the schema that the second problem in discovery is about. Hidden-object handling in Refusals and Database errors (D-005) ships with it, not after.
4. **Agent-written queries with the Query check, Row limit and Cut-short result (J-004).** This is the first slice a Staff member can use, and the benchmark measures it.
5. **The MS SQL Server pairing on Azure, read-only (D-063). Private Deployments are deferred (D-064).** These come before any write, so the deployment trial (R-013) and a reviewer walkthrough can run on a product that can only read. That is the configuration a reviewer is most likely to approve first (J-007 exits).
6. **Write, then delete, Typed tools and their Permission tiers (J-005, J-009).** Each tier ships only with its tier test matrix, because R-008 cannot be shown without it.
7. **Deferred to a later iteration by the product owner (D-169), replacing D-039's condition. Full tier: creating a table and its Conversation visibility (J-006).** Until it ships, the full tier acts as read-write-and-delete (D-170).

Redaction (R-011) and the audit fields grow with each slice that adds a kind of Tool call. They are not a slice of their own.

## Non-goals
- No hosted or managed service run by the project. Every Deployment is self-hosted by an Operator (answer 1).
- No Engines beyond MS SQL Server and PostgreSQL, including MySQL, Oracle and SQLite.
- No user interface of the Server's own. Staff members work only through their AI tool, Operators through configuration and docs, and Database administrators through their own database tools.
- No undo, previous-value reporting or one-row limit on Typed tools (D-016).
- No sending Audit records off the Host, so no SIEM or log-shipping integration (D-006). How long records are kept is the Operator's policy, not a setting of the Server, and on Cloudflare the Host fixes it (D-052).
- No time or concurrency limits on Agent-written queries (D-003).
- No calling stored procedures or user-defined functions, through Typed tools or Agent-written queries (D-038). The Engine's built-in functions, such as aggregates and date functions, are not affected.
- No per-person or per-group Permission tier, even on request. Tiers are per Deployment by design (answer 6).

## Open
Which phase settles each question is recorded in the questions register. Listed here is what in this PRD waits on it.
- Q-007: a metric for the cost of the Analyst queue, once a figure exists.
- Q-014 was answered at architecture (D-048). Step 7 is deferred by choice (D-169), not for want of an answer.
- Q-019 is answered for Entra ID (S-001 verification). Q-015 lapsed with D-074, because the Allow-list no longer travels with the AI tool.
- Q-039: the deployment trial by an engineer new to the project, and the walkthrough by a Security reviewer outside it. Both metrics stay unmet until these are run; the product owner's own runs do not count towards them (D-100, D-173, D-188).
- Q-002, Q-009, Q-010 and Q-011 are answered (D-048, D-052, D-055), and nothing in this PRD waits on them.

## Critique findings

Gate 1, 2026-10-10, critique in fresh context. Verdict: fail (1 blocker, 6 gaps).

- **blocker — the "functions" non-goal reads as banning built-in functions in Agent-written queries.** D-035 removes functions only as Objects. Architecture could make the Query check refuse aggregates and date functions, collapsing J-004 and both benchmark metrics.
- **gap — R-016 is In without condition, yet Sequencing step 7 says it may move to the next iteration.** Slicing cannot tell whether J-006 is committed.
- **gap — three decisions have no D-###:** AI tools that cannot carry an Allow-list are unsupported (Q-015 line); no stored procedures; the step-7 deferral rule.
- **gap — the Redaction metric is wider than R-011.** "Literal values in Audit records" includes Request text, which Redaction never covers.
- **gap — private Deployments (D-018) are neither scoped nor sequenced,** and the deployment-time metric names only cloud and Engine pairings.
- **gap — "repeated Refusals" in the give-up metric has no count.**
- **gap — a non-goal restates D-016** ("Recovery is the organisation's backups plus the Audit record").

Revision 2, 2026-10-10:

- Functions → the non-goal now covers stored procedures and user-defined functions only, and built-in functions are named as unaffected (D-038).
- R-016 → moved out of the unconditional In line to Out (conditional) under Q-014 (D-039).
- Unrecorded decisions → D-038 (procedures), D-039 (step-7 deferral) and D-040 (AI tools without a managed Allow-list are unsupported, now a Scope line).
- Redaction metric → narrowed to logged SQL and Typed tool inputs.
- Private Deployments → In under D-018 and D-041, sequenced with step 5, with one deployment trial per cloud.
- Give-up count → three Agent-written queries refused for the same question.
- D-016 restatement → removed.

Gate 2, 2026-10-10, critique in fresh context. Verdict: hold (0 blockers, 2 gaps, 1 nit). All gate-1 findings confirmed resolved.

- **gap — "three tries stands for the Staff member giving up" is an unmarked claim.** J-004 says only "a few rephrasings". The benchmark harness would treat three as settled, and no D-### puts it to the product owner.
- **gap — the sign-in metric needs only "at least one target AI tool".** That silently allows a release with one working AI tool, and nothing says which AI tools this release must support. Slicing would test one tool while the Security material claims more.
- **nit — the Open section repeats routing that questions.md holds,** and has already drifted for Q-007.

Hold resolved by the product owner, 2026-10-11:

- Give-up count → three, now D-042, which the metric cites.
- AI tools → Claude and ChatGPT both required, with Copilot and others deferred and named as planned in the README (D-043). Scope and the sign-in metric now reflect this, and the Open section notes that Q-015 and Q-019 can reopen it.
- Nit → the Open section now says only what in this PRD waits on each question.

Amendment, 2026-10-18, directed by the product owner at the slices gate (D-063). Two pairings replace "every supported cloud": PostgreSQL on Supabase from Cloudflare, and MS SQL Server from Azure. AWS is out, and Q-001 is answered. The Scope lines, the deployment-time metric and the Open list were revised to match. Later the same day, private Deployments were deferred (D-064), and sequencing step 5 was revised to match.

Human gate, 2026-10-11: the product owner approved the PRD and confirmed the model decisions, except D-027. Unsigned calls are now blocked and not logged (D-044). The sign-in and audit metrics and sequencing steps 1–2 were revised to match. The correctness target of 90% is confirmed (D-045).

Amendment, 2026-10-20 (D-074): the Allow-list is the Database account's grants. The out-of-scope line for AI tools that cannot carry an Allow-list (D-040) is gone. The Allow-list and Created-object metrics measure grants. The Database administrator replaces the Organisation admin. The Open entry for Q-015 and Q-019 is updated.

Amendment, 2026-12-11, directed by the product owner at the slices re-gate (D-169): "S-012 can be dropped and added to the PRD as deferred for future iterations." R-016 and J-006 are Out. The product owner chose that the full tier stays a setting and acts as read-write-and-delete until creating tables ships (D-170). The opening paragraph, the Scope lines, the Created-objects metric, sequencing step 7 and the Q-014 Open entry were revised to match.

## Critique findings — prd, 2026-12-26

Re-gate by a fresh critic, against the prd checklist, covering the whole PRD with emphasis on the 2026-12-11 amendment (D-169, D-170), and on consistency with the discovery document, the journeys and the domain model as they stand now, including the Change tool term (D-201, D-202). The lint's staleness finding is the reason for this gate and is not repeated.

Checklist:
1. Mechanism: none settled by this PRD alone. The two pairings name hosts (Supabase, Cloudflare, Azure), but R-001 itself names clouds and the choice is the product owner's on the record (D-063). The amendment adds no mechanism: it names no setting value, storage or protocol.
2. Most expensive decision left downstream: how the Server tells Conversations apart (Q-014). Answered at architecture (D-048) and its use deferred with R-016 (D-169). What `full` does this iteration is decided (D-170), not left to architecture. Nothing is decided by omission.
3. Scope edges: Google as an Identity provider is stated neither way. See the gap below. Everything else the amendment touches is stated: creating a table is Out (D-169), every other schema change is Out (D-030), and `full` offers the read-write-and-delete tools and nothing more (D-170).
4. Success metrics: each has a number and a named report or log. The Created-objects metric is marked not measured this iteration (D-169). The sign-in metric's set of providers points at Q-006, whose recorded answer (D-048) no longer holds. See the gap below.
5. Journey coverage: J-001 to J-005 and J-007 to J-009 each have a metric. J-006 is Out with R-016 (D-169), and its metric is kept but deferred.
6. Claims about behaviour: nothing new. The amendment states product choices, not what users will do.
7. Non-goals: present and specific. Each settles an argument.
8. Contradiction with upstream: none that changes meaning. The domain model's Change tool entry says `full` "is meant to offer [schema changes] in a later release", which agrees with D-170. R-007's ordering still holds, because `full` includes every tier below it. Two wording nits are below.
9. Restatement by paraphrase: none new. The amendment refers to R-016, J-006, D-169 and D-170 by ID. The Created-objects metric keeps R-016's terms, but it sets targets for the later iteration rather than retelling the requirement.

### gap — the sign-in metric's Identity providers point at an answer two later decisions narrowed
Evidence: Success metrics, "Sign-in completes for each supported Identity provider (Q-006)"; Open, "Q-006: the Identity providers the sign-in metric is measured against", listed as open. Q-006 is answered by D-048 ("any OpenID Connect provider with discovery is supported, and Entra ID and Google are tested at release"). D-073 and D-189 then dropped Google ("Entra ID only. Defer Google.") and say the PRD's sign-in metric is measured with Entra ID alone. The PRD cites neither. Its Scope has Out lines for the deferred AWS (D-063) and Copilot (D-043), but none for Google.
Consequence: at the release check (Q-039) and in the next iteration's slicing, a reader who follows the PRD's own pointer gets D-048. Either they hold the release for a Google sign-in run that the product owner deferred, or they treat "each supported Identity provider" as every OpenID Connect provider, which no test run can show. The fix is to cite D-073 and D-189 in the metric, add a Scope Out line for Google, and drop Q-006 from Open.

### nit — the Open section and one non-goal call answered questions open
Evidence: Open, "Q-002, Q-009, Q-010, Q-011 … They are listed so that slicing knows they are still open". Those are answered by D-048, D-048, D-052 and D-055. The non-goal "How long records are kept is Q-010" also cites Q-010, which D-052 answers.
Consequence: the next iteration's slicing would carry four settled questions as open.

### nit — the tier wording sits apart from the domain model's
Evidence: "read-write-and-delete" (This iteration, Scope, Sequencing step 7). The domain model writes the tier as "read, write and delete" (Permission tier) and as `read-write-delete` (Change tool). Sequencing step 6 says "Write, then delete, Typed tools", which reads as two steps. D-168 ships them as one slice, and the domain model now calls these tools Change tools.
Consequence: Operator docs or the Security material that quote the PRD could print `read-write-and-delete` as the tier's value, and the Server refuses any value that is not a tier (D-200).

### nit — a Scope line describes a create path that does not exist this iteration
Evidence: "A create aimed outside it is a Refusal (D-031, answers Q-013)", in present tense under Scope. Creating anything is deferred (D-169).
Consequence: the Security material for this iteration could list a create Refusal that no Tool call can produce. The line belongs with R-016's deferral.

Verdict: hold (0 blockers, 1 gap, 3 nits)

Hold resolved by the product owner, 2026-12-26: "Fix it (Recommended)" (D-206). The sign-in metric now names Entra ID as the one supported Identity provider (D-073, D-189), Scope gains an Out line for Google, and Q-006 leaves the Open list. The three nits are left as they are.

## Critique findings — prd, 2026-12-26, round 2

Second round of the re-gate, by a fresh critic. It checks the fix for round 1's gap (D-206) against D-048, D-073, D-189, the discovery document, the journeys and the domain model, then the whole PRD against the prd checklist. Round 1's three nits stand by choice and are not repeated. The lint's staleness finding is the reason for this gate and is not repeated.

Round 1's gap: resolved in form. The metric now cites D-073 and D-189 in place of Q-006, Scope has an Out line for Google, and Q-006 is gone from Open, so nobody following the PRD lands on D-048's Google test. But the new wording goes further than those decisions. See the blocker below.

Checklist:
1. Mechanism: none settled by this PRD alone. The fix names a provider (Entra ID), and that is the product owner's on the record (D-073, D-189). It adds no protocol, storage or setting value.
2. Most expensive decision left downstream: how the Server tells Conversations apart (Q-014), answered at architecture (D-048), with its use deferred with R-016 (D-169). Which Identity providers the Server accepts is decided too (D-048, kept by D-073 and D-189). Nothing is decided by omission.
3. Scope edges: Google is now stated (Out). Identity providers other than Entra ID and Google, such as Okta or Auth0, are stated neither way. The metric's "the one supported Identity provider" reads as excluding them, while D-189 accepts them. That edge is part of the blocker below and is not counted again.
4. Success metrics: each has a number or a pass condition and a named report or log. The sign-in metric is measured against Entra ID from Claude and ChatGPT, in the sign-in test run report.
5. Journey coverage: J-001 to J-005 and J-007 to J-009 each have a metric. J-006 is Out with R-016 (D-169), and its metric is kept but deferred.
6. Claims about behaviour: nothing new. The fix states product choices, not what users will do.
7. Non-goals: present and specific. Each settles an argument.
8. Contradiction with upstream: one, introduced by the fix. See the blocker below.
9. Restatement by paraphrase: none new. The fix refers to D-073 and D-189 by ID.

### blocker — the fix makes Entra ID the only supported Identity provider and puts Google out as a provider, where D-073 and D-189 only stop testing Google
Evidence: Success metrics, "Sign-in completes through Entra ID, the one supported Identity provider (D-073, D-189)"; Scope, "Out: Google as an Identity provider, and testing Sign-in with it". The decisions it cites say less. D-073: "Release testing covers Microsoft Entra ID only … Any OpenID Connect provider that publishes discovery still works in principle". D-189: "Only Microsoft Entra ID is tested this release … Any OpenID Connect provider with discovery is still accepted, and nothing in the Server changes", and "The Security material says Google is untested". D-048 still answers Q-006 with "any OpenID Connect provider with discovery is supported", and the domain model's Identity provider entry points at Q-006. The README and S-005's guide say the same: any provider with discovery should work, and only Entra ID is tested.
Consequence: J-002's exit "Their identity provider is not supported (Q-006); they cannot proceed and stop" now applies, by the PRD, to every organisation without Entra ID. The release check (Q-039) and the outside reviewer's walkthrough (J-007) will read the Security material and the README, which say other providers are accepted, against a PRD that says they are not. Either the release is held over a mismatch nobody decided, or someone rewrites those documents to say Entra-only. The next iteration's slicing will also count "Google as an Identity provider" as unbuilt work, when the Server already accepts Google and only the live run is missing. The fix stays within what the product owner chose ("Fix it", D-206), using D-189's own words: make the metric read "through Entra ID, the one tested Identity provider", and make the Scope line read "Out: testing Sign-in with Google, deferred (D-073, D-189). Any OpenID Connect provider with discovery is still accepted; only Entra ID is tested." D-206's rationale says "the one supported provider" too, and its correction goes in a new D-### appended to the decisions register.

Verdict: fail (1 blocker, 0 gaps, 0 nits)

Revision, 2026-12-26, after this fail (D-208): the metric names Entra ID as the one *tested* Identity provider, and the Scope line puts only testing with Google Out. It says any OpenID Connect provider with discovery is still accepted, as D-073 and D-189 do.

## Critique findings — prd, 2026-12-26, round 3

Third round of the re-gate, by a fresh critic. It checks the D-208 revision against D-048, D-073, D-189, D-206 and D-208, the discovery document, the journeys and the domain model, then the whole PRD against the prd checklist. Round 1's three nits stand by choice and are not repeated. The lint's staleness finding is the reason for this gate and is not repeated.

Round 2's blocker: resolved. The metric now reads "Sign-in completes through Entra ID, the one tested Identity provider (D-073, D-189)", and the Scope line reads "Out: testing Sign-in with Google … Any OpenID Connect provider that publishes discovery is still accepted; only Entra ID is tested." That matches D-073 ("Release testing covers Microsoft Entra ID only … Any OpenID Connect provider that publishes discovery still works in principle") and D-189 ("Any OpenID Connect provider with discovery is still accepted"). It also agrees with D-048's answer to Q-006 ("any OpenID Connect provider with discovery is supported"), with only the Google test narrowed away. Nothing in the PRD now makes J-002's exit "Their identity provider is not supported (Q-006)" apply to organisations without Entra ID. The domain model's Identity provider entry ("Which providers are supported is Q-006") resolves through D-048 to the same answer. D-208 records the correction to D-206's rationale. It is `Decided by: model`, so the next blocking gate lists it for confirmation, and it does not change what the product owner chose ("Fix it").

Round 1's gap: still resolved. The metric cites D-073 and D-189, not Q-006. Scope states Google either way (testing is Out). Q-006 is gone from Open, correctly, since D-048 answers it and D-073 and D-189 only narrow that answer's test set. The discovery document asks only which providers sign-in must support (Q-006), and the journeys depend on Q-019 for the AI tools' side, which the Open list records as answered for Entra ID. Neither contradicts the revision.

Checklist:
1. Mechanism: none settled by this PRD alone. The Scope line names OpenID Connect discovery, but it does so as the answer architecture already recorded (D-048, ADR-004), cited through D-073 and D-189, not as a new choice. The revision adds no storage, token format, library or setting value.
2. Most expensive decision left downstream: how the Server tells Conversations apart (Q-014), answered at architecture (D-048), with its use deferred with R-016 (D-169). Which Identity providers are accepted and which are tested is decided (D-048, D-073, D-189). Nothing is decided by omission.
3. Scope edges: Google is stated (testing Out, acceptance unchanged). Other OpenID Connect providers, such as Okta or Auth0, are now stated too: accepted, untested. No obvious edge the revision touches is silent.
4. Success metrics: each has a number or a pass condition and a named report or log. The sign-in metric passes when Claude and ChatGPT both complete Sign-in through Entra ID, measured in the sign-in test run report.
5. Journey coverage: J-001 to J-005 and J-007 to J-009 each have a metric. J-006 is Out with R-016 (D-169), and its metric is kept but deferred.
6. Claims about behaviour: nothing new. The revision states which provider is tested, a product choice, not what users will do.
7. Non-goals: present and specific. Each settles an argument. The revision did not touch them.
8. Contradiction with upstream: none. The round-2 contradiction ("the one supported Identity provider") is gone, and "accepted … only Entra ID is tested" matches D-048 as narrowed by D-073 and D-189, J-002's exits and the domain model's Identity provider entry.
9. Restatement by paraphrase: none new. The Scope line's second sentence echoes D-189, but it states this iteration's scope edge with the decision cited by ID. It does not retell a requirement, journey or term.

Verdict: pass (0 blockers, 0 gaps, 0 nits)

Amendment, 2026-12-30, at the re-gate after the journeys and the domain model changed. Each change follows a decision already recorded.

- Scope: MS SQL Server means Azure SQL Database (D-120, answers Q-061); tiers above read-only on Cloudflare need a paid Workers plan (D-202).
- Metrics: a patch release may carry the last benchmark report (D-186); Claude driving setup on Azure is not outside help (D-179).
- Open: the two outside runs the release still owes are listed (Q-039); Q-002, Q-009, Q-010 and Q-011 are shown as answered.
- Sequencing step 3 cites D-075, which restates D-012.

## Critique findings — prd, 2026-12-30

Critique in fresh context. The three nits left standing on 2026-12-26 are not repeated. The rest of the 2026-12-30 amendment is accurate.

### blocker — the tier metric's test account is one MS SQL Server refuses to serve
Evidence: Success metrics, "The matrix runs each tier against a Database account granted every privilege on the test tables directly". On MS SQL Server each tier refuses an account holding more than the tier needs (D-171); the domain model's Database account, J-001 step 2 and J-009 step 3 agree. The system spec's matrix account holds only SELECT, INSERT, UPDATE and DELETE, and is refused there at read-only and read-write. This predates the amendment.
Consequence: a slice-spec that takes the matrix from this metric would build an account that gets a 503 on every MS SQL Server call, so the metric would read 0 without testing the tier. The system-spec re-gate would find its correct paragraph in conflict with its input.
For the fix: name the four grants; on PostgreSQL the tier alone must hold at every tier; on MS SQL Server the Deployment must refuse that account below read-write-and-delete, with nothing written.

### gap — D-179 is stretched from one trial to the release's deployment-time metric
Evidence: "On Azure, Claude driving the setup command counts as part of the docs, not as outside help (D-179)". D-179 says Claude, through the kit's skill, counts as part of the kit, and narrows D-100 and D-173 for S-014's trial only.
Consequence: whoever judges the outside engineer's trial (Q-039) would accept a run with Claude as meeting the metric, which nobody has decided.
For the fix: the product owner decides whether that trial may use Claude through the kit's skill.

Verdict: fail (1 blocker, 1 gap, 0 nits)

Amendment, 2026-12-30, directed by the product owner after this critique. Both findings are fixed; no critique has been run on the result.

- The tier test metric names the four privileges the test account holds, and what each Engine must do with it (D-171).
- The deployment-time metric lets the outside engineer use Claude through the kit's deploy skill on Azure (D-211). It replaces the wording that stretched D-179.
