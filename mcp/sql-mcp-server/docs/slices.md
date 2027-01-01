# Slices

Ordered by the PRD's sequencing, under D-063. The walking skeleton (step 1) is already deployed on Cloudflare against Supabase (skeleton.md), so S-001 extends that path. Every PostgreSQL slice ships to the project test Deployment, and its tests run against the AI Golf App Supabase project, schema `sqlmcp_test` (D-060). Every slice adds its own section to the Security material (D-014), and the audit fields that go with its Tool calls (PRD, Sequencing).

## S-001 — Signing in from Claude and ChatGPT
Delivers: a Staff member can add the Deployment as a connector in Claude or ChatGPT and complete Sign-in through the organisation's Identity provider, tested with Entra ID (D-073), and the connector then shows as connected. They can ask it nothing yet, because it offers no tools. Anyone not signed in is still turned away with the not-authenticated reply, and an Operator who kept the old `SERVER_SECRET` can rotate it without signing anyone out.
Traces: J-002, R-009, R-017
Settles Q-019 by a live connection from both AI tools. Done also includes `.dev.vars.example` and one run of the local setup from a fresh clone (D-059).

## S-002 — Seeing which tables are available
Delivers: a signed-in Staff member can ask the Agent what data it can reach, and gets exactly the tables and columns the Database account is granted, inside the Boundary, and nothing else. Errors from that listing never name a Hidden object. A Database administrator can change what is visible by granting or revoking in the database, which takes effect on the next Tool call with no redeploy and no reconnect. A Deployment whose Database account bypasses grants refuses to serve. An Operator finds one Audit record per such Tool call in Workers Logs, naming the Staff member. Staff members still cannot read any rows.
Traces: J-003, R-003, R-010, R-017
After: S-001
Ships the Visibility resolver reading grants on PostgreSQL and the Database account check (ADR-006, D-077), the Audit logger and the first Tool call (D-061). Creates the dedicated `sqlmcp_reader` role on the test Database, whose tests grant and revoke on the `sqlmcp_test` schema (D-060, D-077).

## S-003 — Answering a question from the data
Delivers: a Staff member can ask a question in their own words and get an answer from rows the Agent reads with its own SELECT over Visible objects, on PostgreSQL hosted on Supabase. A result cut short by the Row limit says so. A query that reads a Hidden object or does anything but read is refused without naming what it touched. The Operator can trace any answer back to the Staff member, their Request text and the redacted SQL that ran.
Traces: J-004, J-008, R-002, R-004, R-006, R-011, R-015
After: S-002
Measures the real Workers Logs retention for the Security material (D-052). Adds PostgreSQL's own parser, `@libpg-query/parser`, to the Worker bundle (ADR-005).

## S-004 — Measuring answer correctness on PostgreSQL
Delivers: the project can state, for each release, what share of the benchmark questions a named AI tool and model answers correctly on PostgreSQL, and how many it gives up on after three refused queries, from a run report anyone can rerun.
Traces: R-012
After: S-003
The benchmark's sample Database lives in `sqlmcp_test` (D-060).

## S-005 — Deploying on Cloudflare from the docs alone
Delivers: an Operator new to the project can deploy a public, read-only Deployment on Cloudflare against their own Supabase PostgreSQL, and have it deployed, connected to the Database and reachable in under an hour, using only the Deployment kit's docs (R-013). Setting its Boundary, Database account, Row limit and Sign-in, and Staff members answering questions, are timed too, outside the hour (Q-038). One timed run by the product owner is recorded in the deployment trial log (D-100); the run by an engineer new to the project is still owed for the release (Q-039). MS SQL Server organisations have no Deployment yet.
Traces: J-001, R-001, R-013
After: S-003

## S-006 — Listing MS SQL Server tables from the container image
Delivers: the product owner, acting as a Staff member, runs the published container image on their own machine against MS SQL Server 2022 in Docker, and adds it to Claude Code, which can reach a local server. They sign in through Entra ID and ask which tables they may query. They get exactly what the Database account is granted, inside the Boundary, as S-002 gives on Cloudflare. Each question leaves one Audit record on the container's standard output, naming them. An account that holds anything past the read-only list is refused. This is how the image is checked, not a supported way for Staff members to use it (D-064). Claude and ChatGPT cannot reach it yet, because nothing runs on Azure, and it reads no rows.
Traces: J-002, J-003, R-002, R-003, R-009, R-010
After: S-002
First build of the Node runtime adapter and the container image, published to GHCR (D-115). Adds MS SQL Server's Allow-list and its closed Database account check (security.md, D-122 to D-124), and MS SQL Server 2022 in Docker Compose. The account check's `public` defaults are measured before it ships (D-123), on SQL Server 2022 in Docker and on `mcp-test`. `mcp-test` is reached in two `sqlcmd` sessions, each through a client-IP firewall rule that is removed when the session ends: the first measures the defaults, and the second runs the check's statement as shipped (D-125, amended by D-127 and D-128). It ships as an image tag on GHCR, with no Deployment, and S-013 makes the first Deployment to use `mcp-test`. Split from the first S-006 (D-121), whose spec and critique record carry over.

## S-013 — Deploying an MS SQL Server Deployment on Azure
Delivers: an Operator can deploy a public, read-only Deployment to Azure Container Apps with the two-stage Bicep kit and its guide, against Azure SQL Database. A Staff member can then sign in from Claude and from ChatGPT and see which tables are available, as S-006 gives locally. A grant or revoke shows on the next question, and each question's Audit record is in Log Analytics. They cannot yet read any rows, and nobody has timed the deployment. SQL Server outside Azure SQL Database waits for private networking (D-120).
Traces: J-001, J-002, J-003, R-001, R-002, R-003, R-009, R-010
After: S-006
Adds the Bicep kit, the Key Vault arrangement, forced revisions for rotation and the Azure guide with its monitoring queries (operations.md, D-117 to D-119, D-121). Creates the project's MS SQL Server test Deployment in `ai-dev` (D-113).

## S-007 — Answering questions from MS SQL Server
Delivers: a Staff member on an MS SQL Server Deployment can do everything S-003 allows: answers from the Agent's own SELECT, cut-short results, Refusals that name nothing hidden, and an Operator trail with redacted T-SQL in Azure Monitor. Nobody has yet measured how well it answers.
Traces: J-004, J-008, R-002, R-004, R-006, R-011, R-015
After: S-003, S-013

## S-008 — Measuring MS SQL Server
Delivers: the project can state, for MS SQL Server as for PostgreSQL, the benchmark's correctness and give-up figures, and that the visibility test run shows no Hidden object names at the read-only tier. One timed Azure deployment by the product owner, from the public docs alone, is recorded in the deployment trial log. It failed, and S-014 runs it again (D-177). The trial by someone new to the project stays owed for the release (D-173, Q-039).
Traces: J-001, R-003, R-012, R-013
After: S-004, S-007

## S-014 — Deploying on Azure with Claude doing the steps
Delivers: an Operator opens the Deployment kit in Claude Code and asks it to deploy to Azure. Claude asks for each value it cannot find itself, says what the value is for and where to get it, shows what will be created, and after a yes runs the deployment to its last check: the Database account and its grants, both stages, the Entra registration, the secrets and the smoke checks. The Operator signs in and approves. The Database administrator chooses the tables and columns to grant, who may be the same person. No secret appears in the conversation. An Operator without Claude Code runs the same setup command themselves, with a short guide in numbered steps, and can remove the Deployment the same way. One timed deployment by the product owner, with Claude running the kit's skill and no other help, is deployed, connected and reachable within R-013's hour, and is recorded in the deployment trial log. Cloudflare's kit is unchanged.
Traces: J-001, R-001, R-003, R-009, R-013
After: S-008, S-013
The command opens the Azure SQL server's firewall to the Operator's own address after a yes, and closes it again when done. Claude may see the names of all tables and columns, and never a row (D-179). Answers Q-055 (D-177, D-178). It fixes the stalls of the failed Azure trial, and exports the clean copy again. The trial by someone new to the project stays owed for the release (Q-039).

## S-009 — A Security reviewer approves a read-only Deployment
Delivers: a Security reviewer can approve or reject a read-only Deployment on either pairing, knowing what it exposes, who can call it and what it records. The product owner and a fresh Claude session each answer R-014's four questions on a reference Deployment; the PRD's walkthrough by someone outside the project stays owed for the release (D-188, Q-039). They can rely on two reports from both test Deployments: the sign-in test run, and the audit check over every record left by test runs made for this slice, within the Host's log retention (D-174). Write tiers are not yet theirs to judge.
Traces: J-002, J-007, J-008, R-009, R-010, R-011, R-014
After: S-005, S-008, S-014

## S-010 — Changing and deleting a record
Delivers: at the read-and-write tier, a Staff member on either Engine can ask the Agent to insert a row or update one by its key in a Visible table. At the read-write-and-delete tier they can also delete one by its key. An Operator can raise a Deployment to either tier. On Cloudflare the change tiers need the paid Workers plan, which the Server cannot check (D-202). On Azure, the kit's image does not hold this slice, so an Operator using the kit cannot raise the tier (D-217). At read-only there is no Change tool, and at read-and-write there is no delete tool. Each tier holds even when the Database account could do more, as the tier test matrix shows on both Engines, along with no Hidden object names at these tiers. Nobody can create a table (D-169). A Deployment set to the full tier gets exactly the read-write-and-delete tools, and the tier test matrix covers that setting too (D-170). S-009's audit check also passes over the records the matrix leaves, with no literal value from a Change tool's inputs in any of them while Redaction is on.
Traces: J-005, J-008, J-009, R-003, R-005, R-007, R-008, R-010, R-011
After: S-009
Combines the earlier S-010 and S-011 (D-168). Both tiers are checked by hand from Claude and from ChatGPT, and one round of that covers both.

Deferred: R-016, J-006 — the earlier S-012, by the product owner (D-169). R-007's full tier adding anything over read-write-and-delete waits with them (D-170). Testing Sign-in with Google (D-073, D-189). What earlier gates deferred is listed under Critique findings below.

## Owed, with no slice yet

Every slice above is built and verified. The product owner closed the project on 2027-01-01 with no further release (D-217), so nothing below is scheduled. It is kept for whoever takes the project up again.

A further release would need:
- the three items of Q-039. Its trial and walkthrough need people, not code; its tagged release needs building;
- S-009's approval condition, before that walkthrough: Entra ID must require user assignment for `sql-mcp-test`. It is a setting, and it was not met when S-010 was verified (.sdlc/verification/S-009.md, S-010.md);
- an image that holds S-010, published and named in the Azure kit's `release.json`, with the clean copy exported again (Q-064);
- its own benchmark run on each Engine, because S-010 added Tools and so D-186 does not let it carry 0.3.0's report forward;
- its own visibility, sign-in, tier and audit runs, on the release's code. The PRD's metrics read them, and the harness for all of them exists;
- the load and latency targets in operations.md, which no run has measured (Q-053).

Decided, and not built: the lower cap on Audit records on Azure (D-167). Until it is, the record of a long query or a wide change can be missed there (J-008, D-196).

Put off: a Claude skill for deploying on Cloudflare. D-178 had it wait until the Azure one passed its trial, which it did on 2026-12-19.

Open questions whose answer may need code:
- rotating `SERVER_SECRET` on a Deployment setup made on Cloudflare (Q-040);
- whether PostgreSQL through Hyperdrive needs a TLS rule (Q-043);
- whether Azure setup should take the tier and plan its grants, and what it should do with grants changed since its last run (Q-058);
- re-creating the project test Deployment from a clean checkout (Q-059);
- renewals during an outage at the AI tool's metadata host (Q-062);
- the local Database role (Q-063).

## Critique findings

Gate 1, 2026-10-18, critique in fresh context. Verdict: hold (0 blockers, 2 gaps, 2 nits).

- **gap — MS SQL Server has no benchmark run, visibility run or timed trial.** The PRD sets correctness, Hidden-object and deployment-time metrics per Engine, but S-008 traces neither R-012 nor R-013, and S-004 measures PostgreSQL only.
- **gap — S-009 is too large to deploy as one slice.** Three network setups and three timed trials bring back the bundling D-062 rejected for step 5.
- **nit — S-006 and S-007 say "the same" as S-005** and leave unsaid that MS SQL Server Operators wait for S-008.
- **nit — S-002 does not name Hidden-object handling in Database errors,** which PRD step 3 ships with visibility.

Hold resolved by the product owner, 2026-10-18:

- MS SQL Server measurement → a slice of its own, S-007, after the MS SQL Server Deployment (S-006).
- Private Deployments → split by cloud (S-008 Cloudflare, S-009 Azure). The product owner also narrowed the release to two pairings, PostgreSQL on Supabase from Cloudflare and MS SQL Server from Azure, with AWS deferred (D-063). The PRD, the ADRs and the system spec were amended to match. The AWS slice is gone, and S-006 now covers the MS SQL Server Deployment.
- Nits → every deployment slice now says what is still missing, and S-002 names Hidden-object handling in its errors.

Gate 2, 2026-10-18, a consistency critique of the D-063 amendment across the PRD, architecture, system spec and slices. Verdict: hold (0 blockers, 3 gaps, 4 nits). Both gate-1 findings were confirmed resolved.

- **gap — no supported AI tool can reach a private Deployment.** Claude's and ChatGPT's connectors call from the vendors' infrastructure.
- **gap — the MS SQL Server test Database and the Azure subscription are not stated.**
- **gap — the MS SQL Server Deployment slice is very large, and nothing says so.**
- **nits —** a stale AWS route in operations.md's revision record; the PRD's "any supported cloud and Engine"; an unneeded `After:` on the MS SQL Server slice; MS SQL Server Hidden-object coverage above read-only only implied.

Hold resolved by the product owner, 2026-10-18:

- Private Deployments → deferred (D-064). The two private slices are removed, and the PRD, ADR-002, ADR-009, the components, the skeleton record and the environments doc are amended.
- Azure test environment → provided by the product owner (D-065). Q-022 stays open until it exists.
- MS SQL Server Deployment → split into S-006, signing in and seeing tables, and S-007, answering questions (D-066). Slices renumbered.
- Nits → all four fixed. S-006 now comes after S-002, and the write slices state their tier matrix and Hidden-object coverage on both Engines.

Deferred: everything D-063 puts out of scope, R-001's AWS part included. Private Deployments (D-064). Schema changes other than creating a table (D-030). Copilot and other AI tools (D-043). Q-007's metric, which has no figure to rest on.

Amendment, 2026-11-08 (D-121): S-006 is split. It now covers the container image, the Node adapter and MS SQL Server listing, run locally against Azure SQL Database. The new S-013 deploys it on Azure with the Bicep kit and connects Claude and ChatGPT. S-007 now comes after S-013. The MS SQL Server Operator target is Azure SQL Database only (D-120), which applies Q-041's backlog item.

Amendment review, 2026-11-08, by a fresh critic. Verdict: hold (0 blockers, 1 gap, 5 nits).
- **gap:** S-006 ran in an environment nothing defined. The image on the product owner's machine could not reach `mcp-test` through a firewall that allows Azure services only.
- **nits:**
  - Q-038's S-005 correction was not applied;
  - S-006 read as a supported local setup, against D-064;
  - S-013 said "Claude or ChatGPT";
  - S-006 did not mention its Audit record;
  - S-013 did not trace R-003.

Hold resolved by the product owner, 2026-11-08: "Docker SQL Server". S-006 is checked live against SQL Server 2022 in Docker, and `mcp-test`'s defaults are measured in the portal's query editor (D-125). The nits are fixed, and S-013 also traces R-010. The product owner then passed the amendment: "Pass".

Amendment, 2026-10-20 (D-074, iteration 2): S-002 now reads the Allow-list from the Database account's grants instead of a connector-URL segment. Its helper command and the Q-015 live test are gone. S-012's Created objects become visible elsewhere by grant. S-001's line names Entra ID only (D-073).

Amendment, 2026-12-11, directed by the product owner (D-168, D-169): "S-010 and S-011 can be combined since it will need manual testing via Claude and ChatGPT." and "S-012 can be dropped and added to the PRD as deferred for future iterations." S-010 now covers both write tiers. S-011 and S-012 are retired, and their IDs are not reused. The PRD carries the same amendment. The system-spec changes since the last pass, D-135's ownership list and the MS SQL Server test Deployment's address, change no slice.

Amendment re-gate, 2026-12-11, by a fresh critic, against the slices checklist with emphasis on the D-168 to D-170 amendment.

Checklist:
1. Layers: none. Every open slice (S-008, S-009, S-010) names something a person can do or state.
2. Whole path: S-010 runs from the AI tool through Typed tools to both Databases, with the tier test matrix. Nothing waits on a later slice.
3. Deferral reasons: R-016, J-006 and the full tier each carry a reason and a D-### (D-169 human, D-170 model). The earlier deferrals keep theirs.
4. Deferrals that break what ships: none. Nothing in S-010 needs a create, and R-007's "unmet if" cases (a capability without the tiers below it) are not triggered by leaving the top tier out.
5. Size: S-010 is now the largest open slice (two tiers, three Typed tools, two Engines, MS SQL Server's closed account check widened per tier). The product owner chose that on the record (D-168), so it is not a finding.
6. First slice: S-001 extends the skeleton's path. Unchanged.
7. Sequencing against the PRD: S-010 follows PRD step 6 (write, then delete, inside one slice). Step 7 is deferred in both documents. Coverage holds: every R-001 to R-017 and J-001 to J-009 is in a slice or on the Deferred line, and `After:` order is acyclic.
8. Coupling: none.
9. Partial journeys: J-009 step 1 offers "write, delete, or full"; S-010 says the full tier is not offered. J-001, J-002 and J-003 splits are stated on each earlier slice.

- **gap — the system spec still offers the full tier, and no slice or decision says what happens when an Operator asks for it.** Evidence: environments.md lists `PERMISSION_TIER` values "`read-write-delete` \| `full`"; security.md line 74 says the `full` tier needs `CREATE TABLE` and that "S-010 to S-012" widen the account list; S-010 says only "the full tier is not offered (D-169, D-170)", and the 2026-12-11 amendment says the system-spec changes "change no slice" without noting that D-170 itself needs one. Consequence: S-010's slice-spec reads a system spec that accepts `full`, and must invent whether `PERMISSION_TIER=full` is refused at start-up as invalid, silently treated as read-write-and-delete (the alternative D-170 rejected), or left as an untested value; the tier test matrix will be built to whichever it picks.
- **nit — PRD sequencing step 7 keeps D-039's conditional.** Evidence: "This goes last because it depends on how the Server tells Conversations apart … If architecture finds no reliable way, this slice moves to the next iteration (D-039)", while D-169 "replaces D-039's conditional deferral"; neither D-039 nor D-030 ("R-007's ordered tiers stay intact, since the full tier still adds schema changes") is marked superseded or amended in decisions.md, as D-027 is. Consequence: the next iteration's PRD reads step 7 and those registers as still governing R-016's deferral.
- **nit — Q-029 still blocks a retired slice.** Evidence: questions.md, Q-029 "Blocks: slice-spec for S-012 on MS SQL Server". Consequence: the router reports an open question blocking a slice that no longer exists; it now belongs with R-016's later iteration.

Verdict: hold (0 blockers, 1 gap, 2 nits)

Hold resolved by the product owner, 2026-12-11: "Treat as read-write-delete". `PERMISSION_TIER=full` stays valid and offers exactly the read-write-and-delete tools until creating a table ships. S-010 says so, and its tier test matrix covers the setting. D-170 is rewritten as the product owner's decision. The system spec's wording is Q-051, for its re-gate. Nits: PRD step 7 now rests on D-169. D-039 is marked superseded, and D-030 amended. Q-029 now blocks the deferred create-table work.

Amendment, 2026-12-12, directed by the product owner. On S-008's trial (D-173): "I don't have anyone else to do this. It will have to be me." On S-009 carrying the PRD's sign-in and audit test runs (D-174): "Yes". S-008's and S-009's `Delivers:` lines and S-009's `Traces:` line changed. No slice was added, removed or reordered.

Amendment review, 2026-12-12, by a fresh critic. Verdict: hold (0 blockers, 1 gap, 1 nit).
- **gap — no slice audited the write and delete tools' Audit records.** S-009 comes before those tools exist, and the PRD's audit metric covers Typed tool inputs. S-010's `Delivers:` and `Traces:` lines now carry the check.
- **nit — Cloudflare's logs from S-008's runs may have expired by S-009.** S-009 now checks the records of runs made for it.

Amendment, 2026-12-13, directed by the product owner (D-177): S-014 is added after S-008 and before S-009, because the timed Azure trial failed. S-008's `Delivers:` line says so, and S-009 now comes after S-014. No other slice changed.

Amendment review, 2026-12-13, by a fresh critic. Verdict: hold (0 blockers, 5 gaps, 3 nits).
- **gap 1 — the trial has no stated route or pass bar.** S-014 offers two routes, with Claude or the command alone, and R-013 counts outside help as a miss. A failed trial would also satisfy "recorded".
- **gap 2 — the Database server's network settings are not mentioned.** Granting from the Operator's machine is normally blocked (D-116, D-127, D-133).
- **gap 3 — the hand-off to another person conflicts with "no secret is printed".** The account's SQL holds its password.
- **gap 4 — nobody has decided whether Claude may see the names of tables that will not be granted.** D-036 covers results only.
- **gap 5 — the Operator chose the tables,** which is the Database administrator's decision (R-003, D-074). Reworded.
- **nits —** S-009 did not wait for S-014 (fixed); D-177 mixed the product owner's words with what followed from them (fixed); "Azure first" is the model's choice, for the product owner to confirm (D-178).

Hold resolved by the product owner, 2026-12-13 (D-179): gap 1 "With Claude", gap 2 "Yes, temporarily", gap 4 "Yes, names only". Gap 3 is resolved in D-178: the command hands over SQL with a placeholder, and a secret goes to the vault or into the Operator's own terminal, never through Claude. S-014 says the rest.

Approved by the product owner, 2026-12-13: "Yes, approve all four", with D-178's choices, Azure first among them.

Amendment, 2026-12-19, directed by the product owner. On S-009's reviewer (D-188): "I will act as an outside reviewer. I want a fresh Claude session to also review." On its Identity providers (D-189): "Entra ID only. Defer Google." S-009's `Delivers:` line no longer says the PRD's walkthrough metric is met, and the `Deferred:` line names Google. No slice was added, removed or reordered.

Amendment, 2026-12-26 (D-205), directed by the product owner: "Go with your recommendation for all five". S-010's entry names Change tools, the name the domain model now uses in place of "write tool" (D-202). S-006's entry describes the `mcp-test` measurement as it was made (D-127, D-128), answering Q-042. This re-gate also covers the 2026-12-19 amendment above, which had not been gated. No slice was added, removed or reordered.

## Critique findings — slices, 2026-12-26

Re-gate by a fresh critic, against the slices checklist, with emphasis on the 2026-12-19 amendment (D-188, D-189) and the 2026-12-26 amendment (D-205). Checked against the PRD, the journeys, the domain model and the system spec as they stand on 2026-12-26. Size `product`, gap policy `hold`. The lint's STALE and "write tool" findings are not repeated.

Checklist:
1. Layers: none. S-009's amended `Delivers:` line still names what a Security reviewer can do, and who answered R-014's questions. S-010's names what a Staff member and an Operator can do. The rest are unchanged since the 2026-12-13 pass.
2. Whole path: unchanged. S-009's walkthrough runs on reference Deployments that S-005, S-013 and S-014 put in place, and its two reports come from both test Deployments. S-010 still runs from the AI tool through the Change tools to both Databases.
3. Deferral reasons: testing Sign-in with Google carries D-073 and D-189, both the product owner's, with the reason in each. The PRD's outside-reviewer walkthrough, which S-009 no longer claims, is owed on the record (D-188, Q-039). R-016, J-006 and the full tier keep D-169 and D-170.
4. Deferrals that break what ships: none. S-001 and S-009's sign-in run use Entra ID, which D-073 made the tested provider, and any OpenID Connect provider with discovery is still accepted (D-189). S-009 remains usable without the outside reviewer, whose walkthrough is a release condition (Q-039), not a step in the slice.
5. Size: no slice changed in scope. S-006's change is wording about how a built slice was checked.
6. First slice: S-001 extends the skeleton's path. Unchanged.
7. Sequencing against the PRD: S-009, a reviewer walkthrough on a read-only product, still comes before S-010, writes then deletes, as PRD steps 5 and 6 require. Step 7 is deferred in both documents.
8. Coupling: none. The `After:` order is unchanged by either amendment.
9. Partial journeys: S-009 now says J-007's PRD metric is not met, and that the walkthrough by someone outside the project is still owed (D-188, Q-039). The other splits are stated as before.

Consistency: S-010's "Change tool" matches the domain model's term (D-202), and "write" survives only as the tiers' word, which that term's entry allows. "Delete tool" refers to `delete_rows`, a Change tool, and is not a rejected alias. S-006's note now follows D-127 and D-128, which answers Q-042. S-009 and the `Deferred:` line match D-188 and D-189. The system spec's D-205 changes (Audit record fields, Database error classes, the account checks, Workers Logs retention, the bundle limit) move no slice boundary and contradict no `Delivers:` line.

### nit — S-006's note puts both `mcp-test` sessions under the defaults measurement, then calls S-013 the first live use
Evidence: "The account check's `public` defaults are measured before it ships (D-123): on SQL Server 2022 in Docker, and on `mcp-test` in two `sqlcmd` sessions … and S-013 is the first live use of `mcp-test`." Under D-128 the first session measures the defaults and lists the ownership catalogs, and the second runs the shipped `EngineEdition = 5` statement; both are live sessions on `mcp-test`.
Consequence: the next iteration's slice phase, or the retro, reads the backlog as saying the defaults were measured twice and the shipped statement was never confirmed on Azure SQL Database. S-006 is built and verified, so no phase this iteration acts on it.

### nit — S-010 says an Operator can raise a Deployment to either tier, without the Workers Paid condition
Evidence: "An Operator can raise a Deployment to either tier." operations.md and the Security material now say a tier above `read-only` on Cloudflare needs Workers Paid (D-202, D-203).
Consequence: the next iteration's slice for R-016, the full tier's create, reads raising the tier on Cloudflare as independent of the plan. S-010 is built and verified, and the system spec carries the rule, so nothing built this iteration is affected.

Verdict: pass (0 blockers, 0 gaps, 2 nits)

Amendment, 2027-01-01, at the re-gate after D-209. The journeys, the PRD and the system spec changed wording to follow decisions already made, and none of it adds, removes or reorders a slice.
- S-005 names who ran its trial (D-100). S-010 gains the paid-plan condition (D-202), and S-006's note tells its two `mcp-test` sessions apart; both were nits of 2026-12-26.
- S-001's rotation says that it needs the old secret (Q-040), and S-003 names the parser package in use.
- "Owed, with no slice yet" is new. It gathers what the register already holds, so that the next iteration can slice it.

## Critique findings — slices, 2027-01-01

Re-gate by a fresh critic, against the slices checklist, covering the whole backlog with most attention on the 2027-01-01 amendment. Every changed line was checked against the decision or question it cites, `docs/deployment-trials.md`, the slice records and the code. The backlog was then compared with the revised journeys, PRD and system spec, and "Owed, with no slice yet" with the registers. The changed lines for S-001, S-003, S-005 and S-006 are true. S-010's new condition is right in substance (nit 1). The new section is accurate in what it lists, apart from nit 2, but it is incomplete. The lint did not finish within two minutes, so its output was not used. Nothing was checked over the network, so the GHCR tags are as the repository records them.

### gap — the Azure Deployment kit still installs an image from before S-010, and the backlog does not say so
Evidence:
- S-010: "An Operator can raise a Deployment to either tier, on Cloudflare only with the paid Workers plan (D-202)."
- `deploy/azure/release.json` names image `d14bc5266369e30535ba8a4126928a75c0caa1e5`, and so does the clean copy, `mcp/sql-mcp/deploy/azure/release.json`, after its S-010 re-export (7c41ebb). That is S-014's image. S-010's deploy record gives it as the one to use "to go back before S-010 altogether".
- At that commit, `readNodeSettings` in `src/node-deps.ts` rejects any `PERMISSION_TIER` but `read-only`, and there are no Change tools.
- `deploy/azure/operating.md`, "Raising the tier", tells the Operator to set `permissionTier` and run stage 2. On the kit's image, that makes the Deployment answer 503 as misconfigured. Section 9 says a later `apply` returns to the `release.json` image.
- S-010's live runs used images set by hand on `sql-mcp-test`. Its deploy record says "no release was cut".
- D-184 fixed the same kind of mismatch for 0.3.1. No decision or question covers this one.

Consequence: J-009 cannot be completed on Azure with the kit as shipped. The next slicing reads the write tiers as available to Azure Operators. Q-039's Azure trial would time the older Server. "Its tagged release needs building" does not tell the release work that the kit's image is behind its own guide.
For the fix: under "The release waits for", add an image holding S-010, published and named in `release.json`, with the clean copy exported again. Say in S-010 that an Azure Operator gets the tiers only from that release. If it should not wait for the tagged release, the product owner decides that.

### gap — the new benchmark run the release needs is not listed as owed
Evidence:
- The PRD's correctness and give-up metrics use the report "each release produces, or carries forward where D-186 allows it".
- D-186 allows that only for a patch "whose changes to the Server reach no Tool, no setting, no query and no answer". Any other release "produces its own".
- S-010 added three Tools and made `PERMISSION_TIER` work above `read-only` on Azure. The newest benchmark reports, both of 2026-12-13, are for 0.3.0.
- D-186 also says a release's visibility run is its own. S-010's verification says the change tiers "were not run again" on the reviewed code.
- "The release waits for" lists only Q-039's three items and the load targets.

Consequence: whoever plans the release from this section carries 0.3.0's figures onto a Server with different Tools. The correctness, give-up and visibility metrics would then rest on evidence D-186 does not accept.
For the fix: add a line saying the release needs its own benchmark run on each Engine (D-186), and its own visibility run. Say whether the tier, sign-in and audit runs are repeated on the release's code too. The harness exists, so this is running, not building.

### gap — the open-questions line leaves out Q-059, the open half of Q-043, and half of Q-058
Evidence: the line names Q-040, Q-058, Q-062 and Q-063. Against the register:
- **Q-059** is open and was deferred by the product owner (D-207). The project test Deployment cannot be re-created from a clean checkout as written. Q-059 notes that `npm run setup` writes `wrangler.<worker>.jsonc`, not the project's `wrangler.jsonc`, so the answer may need code.
- **Q-043** is partly answered. "Still open: whether PostgreSQL through Hyperdrive needs a matching rule" for TLS. The setup command makes the Hyperdrive config, so a yes could change it.
- **Q-058** is described only as "what Azure setup does to grants changed since its last run". That is the part added on 2026-12-30. The original question is missing: "Should setup take the tier and plan the grants each tier needs … in a later slice?" J-009's Azure exit cites it.

Consequence: the amendment says the section "gathers what the register already holds, so that the next iteration can slice it". A slice cut from it for Q-058 would detect changed grants but still not manage a write tier's. The other two would be left out.
For the fix: add Q-059 and Q-043's Hyperdrive question, and word Q-058 to cover both halves.

### gap — a Claude skill for Cloudflare was put off until the Azure one passed, and it has passed
Evidence:
- D-178, confirmed by the product owner: "**Azure first.** Cloudflare has a setup command and passed its trial. A skill for it waits until the Azure one has passed."
- Trial 3 passed on 2026-12-19.
- S-014's spec puts "A skill for Cloudflare (D-178)" out of scope. The backlog says only "Cloudflare's kit is unchanged". Neither the `Deferred:` line nor the Owed section names the skill, and no question holds it.

Consequence: the condition for taking it up is met, but the next slicing has nothing to pick it up from. It is dropped by omission, or the next slice-spec reads "Cloudflare's kit is unchanged" as a settled choice.
For the fix: add it to the Owed section as put off by D-178 with its condition now met, or to `Deferred:` if the product owner does not want it next.

### nit — S-010's paid-plan condition reads as something the Server enforces
Evidence: "An Operator can raise a Deployment to either tier, on Cloudflare only with the paid Workers plan (D-202)." D-202 says "The Server does not check the plan, which it cannot see". J-009 has an exit for an Operator who raises the tier without the plan. The project's own Worker ran both change tiers on Workers Free.
Consequence: small. The next slice for R-016 could assume a check exists.
For the fix: say that the change tiers need the paid plan on Cloudflare, and that the Server cannot check it.

### nit — the Azure cap is described for queries only
Evidence: "Until it is, a long query's record can be missed there (J-008)." J-008 says "a very long record". Since S-010, a wide Change tool call can also leave a record over 16 KB, and D-196 says the split "is stated for write records, not fixed here".
Consequence: a slice-spec for the cap could follow this line and D-167's "cuts the longest SQL strings", and miss Change tool inputs, whose lost record hides a change.
For the fix: write "a long query's or a wide change's record".

### nit — S-009's approval condition is owed and not listed
Evidence: the product owner approved `sql-mcp-test` on condition that Entra ID requires user assignment. S-009's verification says "The Deployment does not meet it today", and S-010's lists it under "Still owed". No question holds it, and the Owed section does not mention it.
Consequence: small, because it is a setting and not a slice. The outside reviewer's walkthrough (Q-039) could be given a reference Deployment that still fails its last approval's condition.
For the fix: add it beside Q-039's walkthrough, or record that it no longer applies.

Checklist:
1. Layers: none. Every `Delivers:` line names something a person can do, run or state.
2. Whole path: S-010's path is complete on both test Deployments. For an Azure Operator using the kit, it stops at the image the kit names (gap 1). The other slices are whole.
3. Deferral reasons: every ID on the `Deferred:` line has a reason and a decision. The Cloudflare skill has a decision but is on no line (gap 4).
4. Deferrals that break what ships: none. Nothing built needs R-016, J-006 or a Google test run.
5. Size: no slice changed in scope, and all twelve are built and verified. The owed items are not cut yet, so there is no size to judge.
6. First slice: S-001 extends the skeleton's path. Unchanged.
7. Sequencing against the PRD: the order still matches steps 1 to 6, and step 7 is deferred in both documents. The PRD's rule on carrying a benchmark report forward is not reflected in what the release waits for (gap 2).
8. Coupling: none. The `After:` lines are unchanged and have no cycle.
9. Partial journeys: the earlier splits are still stated. S-005, S-008, S-009 and S-014 say which outside run is owed. J-009 on Azure is presented as whole when the kit's image cannot do it (gap 1).

Verdict: hold (0 blockers, 4 gaps, 3 nits)

Revised 2027-01-01, after this critique. All four gaps and three nits are addressed: S-010's entry for the first gap and the first nit, and "Owed, with no slice yet" for the rest. The Azure kit's image is logged as Q-064. No second critique was run (D-216).

Amended 2027-01-01, after the gate, when the product owner closed the project (D-217): S-010's entry says the Azure kit cannot raise the tier, and the owed work is no longer scheduled.
