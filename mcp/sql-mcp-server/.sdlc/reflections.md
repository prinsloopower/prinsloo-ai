# Iteration 1 — 2026-10-20

Size product. Phases discovery through slices, then one slice (S-001, Sign-in) built, reviewed, deployed and verified. Figures come from `metrics_report.py` and `metrics.jsonl` unless stated otherwise. Finding counts come from the `Critique findings` sections in `docs/`, `docs/slices/S-001/review.md` and `.sdlc/verification/S-001.md`.

## The defect count measures nothing
Evidence: metrics `defects_found` is 0 on all 42 gate lines. The documents hold 15 blockers and 59 gaps written there by their gates: discovery 7/13, domain 4/6, journeys 2/11, prd 1/8, system-spec 1/2, slices 0/5, S-001 spec 0/14. The code review added 18 more gaps in two rounds. `count_findings` in `sdlc_lint.py` matches only headings (`### blocker`), while every gate wrote bullets (`- **gap — …**`). The domain model's section is `# Critique findings`, which the `^##+` split never finds anyway.
Cost: the one figure meant to show where defects were caught is blank for the whole iteration, so `improve` has no measured basis for any gate. Every "which gate works" judgement below is a hand count.
Candidate change: make `count_findings` and the critique skill's output format agree (count `**blocker`/`**gap` bullets, or have the critique write headings), and accept `#`-level section headings. This is proposed on one occurrence because it silently removed a whole metric, and the damage is real.

## Holds are counted as rework
Evidence: gates.md says "Holds do not count; a well-made artifact holds on its first gate". Yet `rework_count` rises on every hold: discovery reached 5 after 4 fails and 1 hold, slice-spec S-001 reached 3 after 3 holds and no fails, and review S-001 reached 2 after 2 holds. The report's TOTAL rework of 65 also sums the cumulative counters line by line, so discovery shows 20.
Cost: the "two failures means the fault is upstream" rule reads a hold-heavy phase as failing. Here it would have fired on slice-spec S-001, which never failed. The headline rework figure overstates by roughly three times.
Candidate change: none yet. Write the observation and let a second iteration confirm.

## Duration measures the calendar, not the work
Evidence: `duration_s` for architecture's hold is 530,733 (6.1 days), system-spec's fail is 44,937 (12.5 hours) and deploy is 6,998. Each spans sessions with nobody working. Sixteen of 42 lines have no duration, because a re-gate has no `next` to time from.
Cost: the report's 9,843-minute total is mostly idle time, and phase costs cannot be compared.
Candidate change: none yet.

## Re-approving the backlog discards declared slices
Evidence: the slices gate passed at 2026-10-19 (D-063/D-064 amendment) and again at 2026-10-20 (after the S-001 second review). The second time, `state.json` lost S-001, which was then at build-passed and review-hold. The gate refusals on record read "no slice 'S-001' in state". S-001 was re-declared and its slice-spec, build and review gates were recorded again (commit 318ca63).
Cost: one round of four gate re-recordings and a re-run of the full suite. Worse, it forced a choice to *avoid* fixing the system spec when it was found stale: three wording corrections are parked in Q-026 (D-072 loopback rule, D-073 Google, the refresh wording that was fixed) rather than re-gating.
Candidate change: re-gating an unchanged slice list should keep declared slices, or a slice should be dropped only when its line in the backlog changed. Proposed now, because it happened within this iteration and has already shaped decisions.

## Upstream corrections cascade into re-gates
Evidence: D-063 (scope narrowed to two pairings) amended the PRD, four ADRs, the overview, the components and the system spec, and all were re-gated in one approval. Two later corrections were deferred instead of applied: Q-026 (security.md's redirect rule; the slice list's and ADR-004's Google wording), and D-070's note on environments.md, applied only at the second review.
Cost: three known wording defects in gated documents now outlive the iteration. They were left in place because the honest fix costs a re-gate cascade.
Candidate change: none yet. It overlaps the previous observation, and the next iteration will show whether it stands alone.

## Each critique round found a deeper layer
Evidence: the S-001 slice-spec held three times, with 6 gaps, then 5, then 3. None repeated, and each was one level further into OAuth: refresh bindings, then ID token on refresh, then the authorize error page. The code review held twice, with 13 gaps then 5. Gate 3 was passed on the product owner's word to stop the regress. The defect that mattered most, loopback redirect ports (RFC 8252, D-072), passed all five of those reviews and was caught only in live verification.
Cost: five critique and review rounds on one slice, about 18 subagent runs across the iteration. The live-only defect cost a fix, a re-review and a redeploy after verification had started.
Candidate change: none yet. One slice is one occurrence. Watch whether S-002 shows the same deepening. If it does, the checklists may need a "known protocol pitfalls" item rather than more rounds.

## The live check caught what the gates could not
Evidence: verification found the loopback-port refusal (D-072) and the Google requirement being dropped (D-073). It also confirmed two things every gate had to assume: Entra's refresh response carries an ID token, and Claude prefers Client ID Metadata Documents. The live sign-in smoke check also caught nothing wrong because it reached Entra's own page. That check was written at deploy, not specified earlier.
Cost: one redeploy. Without the live run, ChatGPT desktop would have shipped broken.
Candidate change: none yet.

## Tests guarding existing behaviour cannot be recorded red
Evidence: seven tests passed on their first run because the behaviour was already right: two from the walking skeleton at build, four guards the review asked for, one at the second review. Each was recorded failing only against a deliberate, reverted break (D-070 records it). Separately, four tests edited after their first record had to be re-recorded the same way.
Cost: about 11 extra red recordings by mutation, each a code edit and a revert that the process does not track except in prose.
Candidate change: none yet. If it recurs, `red` could accept a named mutation and record it, rather than leaving it to D-### prose.

## The lint fails on Windows
Evidence: `sdlc_lint.py red` crashed with UnicodeDecodeError. `test_body` walks every `test` folder under `node_modules`, and `read()` cannot decode a binary file found there, under either cp1252 or UTF-8. Running in UTF-8 mode instead made seven gated documents read as stale, because their stored hashes were taken under cp1252. All recording since S-001's build has gone through a scratchpad wrapper that only tolerates undecodable bytes.
Cost: the build stopped until the wrapper existed. Every later lint call depends on a file outside the repository.
Candidate change: `read()` should tolerate undecodable bytes, and `test_body` should skip `node_modules`. Proposed now, because the pipeline cannot run on Windows without it.

## A rejected alias collides with a SQL keyword
Evidence: "ceiling", rejected as a name for Boundary, matches T-SQL's `CEILING` function in security.md. It has been reported on every lint run since the system spec (gates 1 and 2 of system-spec judged it a false positive), and it is still present.
Cost: a standing finding that every gate has to explain away, which trains readers to ignore lint output.
Candidate change: none yet beyond the obvious one, which is to skip code spans when checking rejected names. The improve step can take it if it recurs.

## What nobody decided
Evidence: no `D-###` is left `Decided by: model`. But several were confirmed as a batch in a single word: "Confirmed" for D-050 to D-059 at the system-spec gate, and D-070 at verification, which covers 20 build choices.
Cost: none measured. A batch confirmation records consent, not scrutiny.
Candidate change: none.

## What stayed open
Evidence:
- Q-007 (the cost of the analyst queue) has been open since discovery and blocks nothing.
- Q-015 (an Allow-list carried in managed configuration) has been open since journeys. It is now overtaken by Q-027 (request headers), which blocks S-002's spec.
- Q-022 (the Azure SQL test environment) blocks S-006.
- Q-024 (workerd cold start) and Q-026 (deferred wording) are open.

Cost: Q-007 has lived the whole iteration without blocking anything.
Candidate change: none.

## Shell quoting on Windows breaks commands
Evidence: the Bash tool's wrapper failed on four heredocs, and one of them lost the critique findings, so the system-spec gate-1 fail was recorded before its findings were written. PowerShell 5.1 split arguments containing quotes three times: two commit messages and a gate `--quote`. These are environment problems, not process ones.
Cost: one gate recorded out of order, and about eight retried commands.
Candidate change: none for the process. Running Python and git through files (`-F`, message files) avoided it.

# Iteration 2 — 2026-10-22

The D-074–D-081 amendment (the Allow-list became the Database account's grants) re-gated discovery through slices. Then one slice, S-002 (listing tables from grants), was specified, built, reviewed, deployed and verified. Figures come from the 17 `metrics.jsonl` lines after iteration 1's retro, which the script still labels iteration 1 (Q-028). Finding counts come from the documents, `docs/slices/S-002/review.md` and `.sdlc/verification/S-002.md`.

## The defect count measures nothing
Evidence: `defects_found` is 0 on all 17 iteration-2 lines. The S-002 spec alone holds 3 blockers and 6 gaps written by its gates. The code review found 1 blocker and 3 gaps across two rounds, but `review.md` writes findings as `### ` headings without a severity word at the start, so the counter misses those too. This is the same cause as iteration 1: the counter and the critique's output format disagree.
Cost: for two iterations, no gate's catch rate has been measured, so `improve` can argue only from hand counts.
Candidate change: make `count_findings` read the critique's bullet format (`- **blocker —`, `- **gap —`) and the review's, and accept `#`-level sections. It recurs, and the damage is real.

## Holds are counted as rework
Evidence: slice-spec S-002 shows rework 2 after one fail and one hold. Review S-002 shows rework 2 after one fail and one hold. Re-gated upstream phases also carry iteration 1's counters into iteration 2, so discovery reads rework 5 on a pass in which nothing failed.
Cost: the "two failures means the fault is upstream" rule would have fired on both S-002 phases, which each failed once. Rework figures cannot be compared between iterations.
Candidate change: count only fails in `rework_count`, and reset counters when an iteration opens (see Q-028). It recurs.

## Duration measures the calendar, not the work
Evidence: slice-spec S-002's fail shows 29,051 s (8.1 h, overnight) and its hold 4,118 s. Nine of the 17 lines have no duration at all: re-gates, and passes recorded right after a hold.
Cost: nothing in iteration 2's cost can be read from duration.
Candidate change: time from the phase's first `next` to the gate within one session, or record active time from the orchestrator. It recurs.

## Re-approving the backlog discards declared slices
Evidence: the slices gate passed on 2026-10-21 after D-074. `next` then answered "a product-sized iteration builds one slice and none is declared", and S-001's verified record was gone from `state.json`. This is the third time across two iterations.
Cost: smaller than in iteration 1, because S-001 was finished. It again shaped decisions, though: six wording corrections were parked in Q-030 so that the slice list would not be re-gated while S-002 was declared.
Candidate change: keep declared slices whose backlog line is unchanged when the backlog is re-gated. It recurs.

## Upstream corrections cascade into re-gates
Evidence: D-074 amended 16 files and re-gated 8 phases in one approval. Afterwards, Q-030 collected six wording corrections owed by S-002 and the review: the domain's Typed tool, `unsafe_account` in data-model.md, Hyperdrive caching in environments.md, D-080's mapping, and D-081's four rules. None was applied, to avoid another cascade.
Cost: the system spec and domain model now trail eight decisions (D-078–D-081). S-003, which builds on them, will be specified against documents that are knowingly behind.
Candidate change: allow a recorded "erratum" amendment that edits a gated document without staling its dependants when only wording traceable to an approved D-### changes. It recurs.

## Each critique round found a deeper layer
Evidence:
- The amendment's consistency critique: fail (3 blockers), fail (2 major), then a focused pass.
- S-002 spec: fail (3 blockers), then hold (2 gaps).
- S-002 code review: fail, then hold.

The review's blocker, column types naming hidden schemas and tables through `format_type`, came in with the spec's own Visibility text and passed both spec critiques. Its second-round gap, the account check judged for `current_user` rather than the login role, passed three reviewers before the fourth reproduced it.
Cost: 7 critique and review rounds for one slice plus one amendment, about 10 subagent runs. Two security defects reached code.
Candidate change: give the slice-spec checklist a "protocol and engine semantics" item. For a security boundary, the spec names the engine behaviour it relies on (privilege inheritance, type printing, `SET ROLE`), and the critique checks each against the engine. It recurs: the S-001 OAuth layers in iteration 1, the PostgreSQL privilege layers here.

## Tests guarding existing behaviour cannot be recorded red
Evidence: in S-002, `no_audit_for_initialize_or_tools_list` and `sort_is_code_point_not_collation` passed on their first run, and were recorded failing only against deliberate, reverted breaks. Three tests edited after their first record were re-recorded the same way: two because the fake hidden table `staff` collided with the `staff` field. That makes 5 mutation records, after 11 in iteration 1.
Cost: 16 extra recordings over two iterations, tracked only in D-070 and D-078 prose.
Candidate change: let `sdlc_lint.py red` take a named mutation (a file and a replacement), apply it, run the test, record the failure with the mutation, and revert, so the record shows what was broken. It recurs.

## The lint fails on Windows
Evidence: all 37 S-002 red records, and every `next` call since S-001's build, ran through the scratchpad wrapper. Without it, `test_body` still crashes on binary files under `node_modules`.
Cost: the pipeline depends on a file outside the repository, which another machine or session would not have.
Candidate change: `read()` tolerates undecodable bytes, and `test_body` skips `node_modules`. It recurs.

## A rejected alias collides with a SQL keyword
Evidence: "system-spec: uses 'ceiling'" was reported on every lint run in iteration 2, and every gate and reviewer prompt had to say it was a false positive.
Cost: a standing finding that teaches everyone to skim lint output.
Candidate change: skip code spans (backticks and fenced blocks) when checking rejected names. It recurs.

## Shell quoting on Windows breaks commands
Evidence:
- PowerShell 5.1 split quoted arguments in two commit messages and one gate `--quote`.
- `${s}` was interpolated inside a search string, and a backtick one-liner was mangled.
- Each was redone through a file (`git commit -F`, a `.cjs` script, the Edit tool).

Cost: about six retried commands. These are environment problems, not process ones.
Candidate change: none for the process.

## Secrets passed as arguments land in logs
Evidence: during S-002's T-007, the generated `sqlmcp_reader` password was passed to `wrangler hyperdrive update` as an argument through `npx`. npm's debug log for that run (`npm-cache/_logs/…-debug-0.log`) recorded it in plain text, and it was found and deleted (deploy.md).
Cost: a database password on disk for about two minutes. It was found only because it was looked for.
Candidate change: the deploy skill's guidance should pass secrets on standard input or through environment variables, never as arguments, and check npm's logs after any command that handled one. Proposed now on one occurrence, because the damage was real.

## Bulk edits to documents by script are fragile
Evidence: a scripted section replacement in `domain-model.md` deleted its whole `# Critique findings` history (72 lines), because the single-`#` heading was not a section boundary. It was restored from git. The same pass left `adr.md` with mixed line endings (127 CRLF, 10 LF) until it was normalised. The architecture documents are CRLF and every other document is LF.
Cost: two repairs, and a deletion of gated history that a diff check happened to catch.
Candidate change: none yet. If it recurs, normalise every document's line endings once and have edits go through a tool that edits by anchor rather than by section split.

## Cross-cutting critiques leave no gate record
Evidence: the D-074 amendment's three consistency critiques (fail, fail, focused pass) appear nowhere in `metrics.jsonl`. They covered no single phase, so the only record is the 8 passes logged afterwards with one quote.
Cost: the costliest review of iteration 2 is invisible to the metrics, and to any `improve` argument about it.
Candidate change: none yet. If amendments recur, the pipeline needs an `amendment` gate kind that records against the decision.

## What nobody decided
Evidence: no `D-###` remains `Decided by: model`. D-077 was confirmed in the amendment approval, and D-078 to D-080 in one sentence at S-002's verification.
Cost: none measured. Batch confirmation recurs, which records consent rather than review.
Candidate change: none.

## What stayed open
Evidence:
- Q-007 (the cost of the analyst queue) has been open since discovery, through both iterations, and blocks nothing.
- Q-022 (the Azure test environment) blocks S-006.
- Q-029 (Created-object ownership on SQL Server) blocks S-012.
- Q-024, Q-028 and Q-030 are open process or wording items.

Cost: Q-007 has blocked nothing for two iterations.
Candidate change: close Q-007 as "no metric this release" by a D-###, at the next PRD revision.

# Iteration 3 — 2026-12-26

The work since iteration 2's retro and the improve gate of 2026-10-23:
- S-003 to S-010, S-013 and S-014 were specified, built, reviewed, deployed and verified.
- S-011 and S-012 were retired (D-168, D-169, D-204).
- The system spec was amended twice (D-121 to D-124, D-135), and the backlog once (D-168 to D-170).

Figures come from `metrics.jsonl` lines 62 to 231: 170 gate lines, which the script still labels iteration 1 (Q-028). Finding counts come from:
- the `defects_found` field, which P3 made read the Verdict line;
- the `Critique findings` sections in the slice specs;
- every `docs/slices/*/review.md`;
- git history, where a review file was rewritten for each round (S-007, S-008, S-014).

## Each critique round found a deeper layer
Evidence:
- Slice-spec: 41 gate lines for 11 slices (12 fail, 17 hold, 12 pass) recorded 157 blockers and gaps. S-006 took 9 rounds (f14 h6 h5 h3 f2 h5 h3 h1 p0).
- Code review: 54 gate lines (13 fail, 26 hold, 15 pass) recorded 202 blockers and gaps. S-009 took 12 rounds, S-014 10 and S-005 9.
- S-006's spec critique found MS SQL Server's privilege routes a few at a time:
  - Gate 1 found four of D-077's routes untested, and D-081's bypassing-role routes unchecked.
  - Gate 4 found the self-granted bypass routes (`securityadmin`, `ALTER ANY SERVER ROLE`, `IMPERSONATE`).
  - Gate 5 found schema `ALTER`, `ALTER ANY SCHEMA`, `db_ddladmin` and `TAKE OWNERSHIP`.
  - Gate 6 found server-level ownership untested.
- This is the same engine-semantics layering that iteration 2 recorded for PostgreSQL and iteration 1 for OAuth. P7 proposed a checklist item for it, and it was declined.

Cost: 95 of the 170 gate lines are spec critiques or code reviews, each a fresh-context run, and later review rounds used two reviewers. Spec size grew with the rounds: S-003's spec is 71 KB and S-007's 74 KB, against 17 KB for S-002.
Candidate change: this is the third occurrence. Before proposing another checklist item, `improve` should find out why P7 was declined. In all three iterations, the late-round findings were the engine's own rules (privilege routes, type printing, ownership). They were enumerated one gate at a time, not once from the engine's documentation.

## A hold is resolved by fixing every finding
Evidence:
- `decisions.md` quotes the product owner resolving a hold with "Fix all, then re-critique" or a close variant at least 20 times. Examples: "Fix all, then a seventh check", "Yes, fix all four and run the eighth review", "yes, fix them all".
- One finding was left on purpose (D-176). In the other resolutions, every finding was fixed, nits included, and a new round followed.
- Since P4, holds do not count as rework, so S-009's 12 review rounds show `rework_count` 1.

Cost: 43 of the 95 critique and review lines are holds. A hold is meant to stop for a human decision on each finding, but here it worked as a fail with a confirmation step. The rework figure no longer shows it.
Candidate change: none yet. This is the first iteration in which holds outnumber fails. If it recurs, consider two changes: record a hold as a fail when the human dismisses none of its findings, or leave nits out of the re-review.

## The live check caught what the gates could not
Evidence: four reviews were reopened after a pass, each by a live run.
- S-007: Azure SQL Database names the statistics' database by an internal ID, so live joins and GROUP BY were refused (D-166). Review rounds 4 and 5 followed the pass.
- S-009: the first real Cloudflare export showed that Workers Logs leaves out empty fields (D-193). It led to round 6 after round 5's pass, and to rounds 9 and 10 after round 8's.
- S-014: a live run failed the deploy gate. Review round 8 then failed with a blocker, after round 7 had passed.
- S-008: the timed Azure trial failed (Q-055), and a whole new slice, S-014, came out of it.

Cost: 9 review rounds and one slice. Also, S-010's live tier runs used the code from before review, and the change tiers were not run again on the reviewed code (verification/S-010.md).
Candidate change: none yet. In both occurrences, what the live run found was a property of the platform, not of the code, and no code review could have seen it. If it recurs, consider running the live check before the code review rather than after it.

## Upstream corrections cascade into re-gates
Evidence:
- Two system-spec amendments and one backlog amendment produced 18 gate lines for upstream phases: system-spec 8, slices 7, architecture 2, design 1. The backlog amendment re-gated design, architecture and system spec in one approval ("Yes, approve all three").
- Q-030 and Q-033, wording owed since 2026-10-21 and 2026-10-25, are still open after three system-spec revisions. So are Q-038, Q-042, Q-043, Q-052 and Q-056, which are the same kind.
- S-010's review rework edited `docs/domain-model.md` directly, adding a Change tool entry at the product owner's request (854794e, a5ef8fb). No domain gate line was recorded, and the domain artifact's gate is still the one from 2026-10-21.
- `next` on 2026-12-26 reports prd, design, architecture, system-spec and slices STALE because their upstream changed, and still answers `iteration-complete`. It also reports that the slice backlog now uses "write tool", a name the domain edit rejected.

Cost: the gated documents are behind on at least seven open wording questions. The one upstream edit made inside a slice left five gated phases stale, and nothing routed them back to a gate. P1 removed the risk of losing declared slices, but the cascade is still being avoided.
Candidate change: this is the third occurrence, and iteration 2's candidate still stands: an erratum amendment that edits a gated document without staling its dependants, when the edit traces to an approved D-###. The domain-model edit shows that the workaround is already in use, with no record of it.

## Duration measures the calendar, not the work
Evidence: 117 of the 170 lines have no duration. Two lines hold 93.3 h of the 121.4 h measured: S-006's build at 71.9 h, and S-003's first spec fail at 21.4 h. The median is 611 s. No metrics line records time paused by `wait`.
Cost: a single phase's figure can still swamp an iteration's total.
Candidate change: none new, because P5 was declined in favour of `wait`. If `wait` is being called, its paused time should show on the line. If it is not, `wait` is not in use.

## What nobody decided
Evidence:
- 45 `D-###` read `Decided by: model`.
  - 15 carry a `Confirmed:` field with the product owner's words.
  - 4 read `Decided by: model, confirmed by human`.
  - The other 26 (D-092 to D-163, and D-197, among them) have confirmation in neither form, and some only in prose.
- All ten verifications passed, and none lists outstanding model decisions. S-010's lists only open questions.

Cost: the register says "confirmed" in three different ways, and the contract defines none of them. No script can count what is outstanding, so the blocking gate's rule of listing unconfirmed decisions is not applied.
Candidate change: this is the third occurrence. Give confirmation one form that the lint can read, and have it list the unconfirmed decisions at each blocking gate.

## What stayed open
Evidence:
- Q-007 (the cost of the analyst queue) has been open since discovery, through three iterations, and blocks nothing.
- Q-028 (opening a second iteration) has been open since iteration 2. Every metrics line is still labelled iteration 1, and `retro` has stayed approved since 2026-10-21.
- Q-039 (the trial by someone new, the outside walkthrough and the tagged release) blocks the release.
- Q-053 is answered only in part: no slice checks the load and latency targets.
- Q-015, Q-024, Q-027, Q-029, Q-040, Q-044, Q-050, Q-057 and Q-058 block nothing.

Cost: Q-007 and Q-028 have each been raised by two retros and are still open. Because of Q-028, every reader of the metrics has to work out where iterations start and end from git.
Candidate change: close Q-007 by a D-### at the next PRD revision, as iteration 2 said. Q-028 needs a process change, which is for `improve`.

## A slice the backlog dropped stays in state
Evidence: after S-010 was verified, `next` offered a spec for S-011, which D-168 had retired, with S-012 waiting behind it. D-204 added `sdlc_lint.py retire`, but only to this repository's copy of the script. That copy is now 1,334 lines, and the installed plugin's is 1,293.
Cost: the iteration could not complete without a process change. The script the pipeline runs and the plugin's copy, which `init` lays down, now differ.
Candidate change: none yet; this is the first occurrence. D-204 leaves the question of moving the command into the plugin to `improve`, and that is the human's decision to make, not a recurrence.

## The lint slows as the record grows
Evidence: on 2026-12-26, one `sdlc_lint.py next` call took 18 min 27 s of wall clock to answer (an earlier call was stopped after 3 minutes). The cause is `test_body`:
- For each of about 620 test names in the slice specs' `Verified by:` lines, it walks the whole tree with `rglob("*")`.
- The walk includes `node_modules` (18,137 files), which is skipped only after it has been listed.

Cost: the command the pipeline runs at every step now takes minutes, and it gets slower with every test a slice adds.
Candidate change: none yet; this is the first occurrence. The fix is mechanical: build the list of test files once per run, and prune `node_modules` during the walk instead of after it.

## The October changes held
Evidence:
- P3: `defects_found` records 359 blockers and gaps this iteration, against 0 on every earlier line.
- P4: holds leave `rework_count` alone.
- P6: 213 of the 832 red records name the mutation they used.
- P8: S-006 passed its secrets in an env file and S-013 in temp files that were then deleted, never as command arguments.
- All three amendments left gate lines. Iteration 2's amendment left none.

Cost: none. This is recorded so that `improve` reads the headings these changes answered as closed, not as quiet.
Candidate change: none.

# Iteration 4 — 2027-01-01

The closing round. After D-209, every upstream document went back through its gate. No slice was built, and the product owner then closed the project (D-217). Figures come from the 16 gate lines recorded since D-209.

## Upstream corrections cascade into re-gates
Evidence:
- Seven phases were gated again: 16 lines, with 3 fails, 6 holds and 7 passes. They recorded 22 blockers and gaps.
- Most of them were documents that had fallen behind the code or a later decision, left from iterations 2 and 3. The rest were mistakes in the corrections themselves.
- The critics also found one fault a user would meet: the Azure guide told Operators to raise a tier that the kit's image rejects (Q-064).

Cost: a round of critiques and approvals that changed no code.
Candidate change: none new. P3 of 2026-12-26 made this cost certain instead of avoidable, and this round paid what earlier ones had parked.

## A hold is resolved by fixing every finding
Evidence: all six holds ended with every finding fixed. At the PRD, architecture, system spec and slices, the product owner approved the fixes without another critique (D-212, D-214 to D-216).
Cost: each of those four needed a `D-###` to say so.
Candidate change: none proposed, because the project is closing. For the next project: a hold could offer "approve with these fixes" as one of its answers.

## The lint slows as the record grows
Evidence:
- In iteration 3, one `next` took 18 min 27 s.
- In this round, the slices critic gave up on the lint after two minutes, so its review went without it. The router used a fast read-only wrapper around the script instead.

Cost: the pipeline's most-used command was avoided instead of run.
Candidate change: walk the tree once per slice, without entering `node_modules`. Proposed in `proposals/2027-01-01.md`.

## Duration measures the calendar, not the work
Evidence: 9 of the 16 lines have no duration.
Cost: the round's working time is not known.
Candidate change: none proposed.

## What stayed open
Evidence: Q-039 and Q-053 would block a release, and no release is planned (D-217). Q-007, Q-028, Q-040, Q-043, Q-058, Q-059, Q-062 and Q-063 are among those still open, and none blocks anything.
Cost: none while the project is closed. `docs/slices.md`, "Owed, with no slice yet", is the list to start from if it reopens.
Candidate change: none.
