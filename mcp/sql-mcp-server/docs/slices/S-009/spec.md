# S-009 — A Security reviewer approves a read-only Deployment

Delivers: a Security reviewer given the Security material and one Deployment's settings can answer R-014's four questions and approve or reject that Deployment, on either pairing. The material gives them the results of the release's sign-in, audit and visibility runs on both project test Deployments.
Traces: J-002, J-007, J-008, R-009, R-010, R-011, R-014

## Screens
None (D-046). The Security material, the settings sheets, the reports and the walkthrough log are files.

## Interface

### The Security material
The folder keeps its five files and gains three. `docs/security-material/README.md`, the first page, holds:
- **the four questions,** each with a short answer for this release and a link to the section that proves it;
- **what to ask the Operator for:** the settings sheet below, with how the Operator reads each value on Cloudflare and on Azure;
- **what the Server enforces, and what depends on the organisation:** who the Identity provider lets in, guests included; what the Database administrator grants; how long the Host keeps records; and the agreement with the AI provider that receives every row returned;
- **reasons to reject this release:** a private endpoint is required, results may not reach an AI provider, or records must be kept longer than the Host allows.

`docs/security-material/evidence.md` gives each run's result on each Engine: the release, the date, what was checked, the counts, and the report's file name. It names no test Deployment's address, because the Operator's copy refuses one. The full reports stay in this repository. The first page links to it from the questions on Sign-in and on what is logged.

The main README's reviewer section links to the first page.

**Known errors, fixed here:**
- `queries.md` says Azure keeps records "30 days by default". There is no default (D-052), as `azure.md` says.
- `sign-in.md` names Google beside Entra ID without saying that only Entra ID is tested (D-073, D-189).
- Nothing says that an Audit record over about 16 KB reaches Log Analytics as several rows, which the guide's queries miss (Q-050). The material says so until D-167's fix ships.
- `visibility.md` gives Cloudflare's pricing change of 1 December 2026 as still to come. Its retention figures are checked against Cloudflare's documentation again.

### The settings sheet
`docs/security-material/settings-sheet.md` is the blank form, one page with no secret in it: the address; the release, with its image tag or Worker version; the Engine; `PERMISSION_TIER`, `BOUNDARY`, `ROW_LIMIT` and `REDACTION`, each marked as set or left at its default; `IDP_ISSUER`; the Host's log retention; whether the endpoint is public; and what the Database account is granted. It gives the SQL that lists the grants on each Engine, including those held through a role or `PUBLIC`.

This slice fills one in for each test Deployment, as `docs/slices/S-009/settings-azure.md` and `settings-cloudflare.md`. The builder reads the settings from the running Deployments. The product owner, as Database administrator, runs the grants SQL and hands over its result.

### Run files
Each run that calls a Deployment writes a run file for the audit check, in `bench/.runs/`, which git ignores. It is separate from the report, because it holds what a report must not: the tokens the run was issued, and the values it received. It also lists every call sent: the time, the tool, the inputs, the code if it has one, and whether an Audit record is expected. `npm run audit` deletes it after a pass, and says to delete it after a failure is understood.

Each run makes a random run code and puts it, with a number, in the `request_text` of every Tool call that has one. The visibility run gains this too. Both halves of a twin pair get codes of the same length, and codes are removed, like references, before answers are compared.

### The sign-in run
```
npm run signin -- <deployment-url> [--image-tag <tag>]
npm run signin -- --unconfigured <image tag | worker>
  writes:  bench/reports/<UTC date and time>-signin-<postgres|mssql>.json and .md, and a run file
  exit:    0 when every check passed; 1 when one failed or the run could not finish; 2 on wrong arguments
```
It shares the visibility run's Sign-in, `--image-tag` rule, Engine detection and wake-up.

1. **Calls without a valid Sign-in.** It sends `initialize`, `tools/list` and a call of each tool with no token, with a made-up token, and with a real one altered by one character in the middle of its ciphertext. The last character is never the one altered, because its spare bits can change without changing the token. Each call must get 401, the not-authenticated message and the `WWW-Authenticate` challenge, and nothing else.
2. **Calls with a Sign-in.** It signs in, then makes a fixed list of Tool calls: a listing, queries that return customer and product names, a refused query, and a query with marked literals in its SQL.
3. **Claude and ChatGPT.** For each, it prints a code and asks the person to remove the connector, add it again, sign in, and ask a question holding the code. The person answers whether Sign-in completed and the question was answered. The report gives this as the person's word until the audit check finds the code.

**`--unconfigured`** starts the release itself on this machine, as the image in Docker or as the Worker under `wrangler dev`, with the Identity provider settings unset, and reads its output. It sends the first group with no token and with a made-up token. Every reply must be the same 401, and the output must hold no Audit record. An unset provider logs nothing, so silence alone proves nothing. The run therefore starts the Server once more with an `IDP_ISSUER` that is not a URL, and must see the `config_invalid` line that causes. The Worker writes that line at its first request, not at start-up, so the run sends one. If it does not see the line, the run is incomplete.

### The audit check
```
npm run audit -- <records file> <run file> [<run file> …]
  writes:  bench/reports/<UTC date and time>-audit-<postgres|mssql>.json and .md
  exit:    as above
```
The records file holds every Audit record the Host kept for the Deployment over the span of the runs, exported by the person. The second of a sign-in run and a visibility run to pass finds the other runs' files beside its own, and prints that span, how to export it and the command that checks it (D-192). The check holds no Host credentials. It accepts Log Analytics rows and Workers Logs events, which arrive split into fields. It knows nothing of any one run but its run file, so S-010's matrix can use it by writing a run file. Every check needs a sign-in run and a visibility run that passed, and the matrix's run files are given beside them (D-192).

| Check | Passes when |
|---|---|
| Every call is recorded | each Tool call a run sent with a Sign-in has exactly one record. It is matched by its code or, for a call with no `request_text`, by tool, inputs and time |
| Each AI tool is recorded | Claude's code and ChatGPT's are each in at least one record. One question can make several Tool calls, so more than one is right |
| Nothing is unexplained | every record matches a call or holds an AI tool's code, or the person says it was someone else's use. The check lists each other record by id and time, and asks. "No", "don't know" or no answer fails the check, and the report gives the answer. A record holding a run's code with a number no call used always fails |
| Each record names a Staff member | `staff.sub`, `staff.name` and `staff.iss` are present in every record, and `iss` is the Deployment's |
| Blocked calls are not recorded | no record holds the code of a call sent without a valid Sign-in |
| No result row is recorded | every record holds only the fields data-model.md lists, none of which carries a row; and no text value of 6 characters or more that a run received in a row is in any record, unless the run sent it |
| Redaction holds | none of the marked literals is in `statements`, `submitted_sql` or `inputs` |
| No credential is recorded | none of the tokens in the run files is in any record |

A line that is not a whole Audit record fails the check, and so does a file with no record. A missing record is reported as missing, with advice to export again after ten minutes, because Log Analytics is late by a few. The report gives counts and record ids. It holds no token, no received value and no Staff member's name.

## The walkthrough
Two readers answer the four questions for one reference Deployment, `sql-mcp-test`, from the Security material and its settings sheet alone (D-188):
- **A fresh Claude session** goes first. It opens a folder holding only the Security material, the pages it links to, and the settings sheet. It has no web access, no other repository and no memory of the project. It also answers for the Cloudflare test Deployment, so the material is tried on both pairings.
- **The product owner** goes second, after Claude's misses are fixed. The log says they own the project. Their result does not meet the PRD's metric, which needs a reviewer outside the project and stays owed for the release (Q-039).

**The answer key** is written first, from the source code and the Deployments' real settings, not from the Security material. It splits each question into the facts a right answer must hold, and is committed in this slice's folder.

**Marking.** A question counts when the answer holds every fact in the key and states nothing false. A fresh critic marks both readers against the key.
- **The product owner sees neither the key, nor Claude's answers or marks, until their own answers are written down.** Until then they are told only that Claude's round is finished. Afterwards they confirm both sets of marks.
- **When Claude misses,** the material is fixed, not the key, and a new Claude session answers all four again.
- **When the product owner misses,** their first marks stand in the log, because they know the answer by then. The material is fixed, and a new Claude session must answer all four from it.
- **A key found wrong against the source** is corrected, and the log says so.

**The log,** `docs/reviewer-walkthroughs.md`, gives for each walkthrough: the reader and how close they are to the project, the date, the commit, the Deployment, the answers as given, the marks, each miss and what was changed, and the decision to approve or reject with its reasons.

## Data
No change to the Server, its settings or its Audit record. `bench/` gains the two commands and the ignored `.runs/` folder. The run codes and marked literals are test data and name nobody.

## Proven by
- **The Security material:** the blank sheet holds every setting a reviewer needs and none that does not exist, every link in the folder resolves in this repository and in the Operator's copy, and the four known errors are gone.
- **The grants SQL,** on each Engine in Docker, lists a column granted directly, one granted through a role and one granted to `PUBLIC`.
- **The sign-in run,** against fake Servers:
  - one that answers an unsigned call with a tool list, a 200, or a 401 with extra content fails;
  - the altered and made-up tokens are each sent, each acceptance fails, and the altered one never decrypts under the real key;
  - a person's "no" for either AI tool fails, and an AI tool not tried leaves the run incomplete, never passed;
  - unconfigured, an Audit record in the output fails, and output the run cannot read leaves it incomplete;
  - the report holds no token and no received value.
- **The audit check,** against records files in each Host's format:
  - a complete file passes, with two records for one AI tool's code, and with two run files;
  - one record missing, one duplicated for a run's own call, one without a name, one for a blocked call, one with an unknown field, one holding a received value, one holding a marked literal and one holding a token each fail, and the report names the check;
  - an unexplained record fails unless the person says it was someone else's use, and an unknown number under a run's code always fails;
  - a split or cut record fails, and a file with no record fails.
- **The visibility run** still passes and fails as S-008 says, with codes in its calls.
- **Against the app itself,** with Docker PostgreSQL and SQL Server behind it, a sign-in run and a visibility run, then one audit check over both, pass on each Engine, reading the records the app wrote. A scripted MCP client stands in for Claude and ChatGPT, and asks two calls under one code.
- **Live, on both test Deployments,** running 0.3.1: the sign-in run and the visibility run pass, and one audit check passes over the records of both. The reports are committed.
- **Live, unconfigured:** the sign-in run passes against the 0.3.1 image and the Worker.
- **The walkthrough:** Claude answers 4 of 4 on both test Deployments. The product owner's first marks on `sql-mcp-test` are logged, and after any miss of theirs a new Claude session answers 4 of 4.

## Out of scope
- **Google** and any other Identity provider (D-073, D-189).
- **A reviewer from outside the project:** owed for the release (Q-039).
- **Write tiers,** and the Audit records of write tools: S-010, which reuses the audit check.
- **The 16 KB Audit record fix** for Azure (D-167). Here the limit is only disclosed.
- **Load and latency targets:** no slice yet (Q-053).
- **Private Deployments** (D-064). The material says this release has none.
- **The two commands in the Operator's copy.** They stay in this repository, as the benchmark does.

## Needs before live verification
- The product owner's approval to put 0.3.1 on `sql-mcp-test` and on the Cloudflare Worker. Both were last deployed at 0.3.0.
- The visibility fixtures still in place on both Databases, and the product owner at hand for its two grant statements.
- Claude and ChatGPT accounts that can add a connector.
- A way to export Workers Logs whole. T-004 settles it before the check's format is fixed, and if it needs a Cloudflare API token, the product owner makes and keeps it.

## Tasks

### T-001 — The Security material opens with the four questions and has no known error
Verified by: security_index_answers_four_questions_with_links, security_sheet_matches_the_settings_both_ways, security_material_links_resolve_here_and_in_the_copy, security_material_states_no_default_retention_on_azure, security_material_says_only_entra_is_tested, security_material_discloses_split_records_on_azure, export_ships_security_index_sheet_and_evidence, security_sheet_grants_sql_counts_roles_and_public
Verified by: manual — Cloudflare's retention and pricing lines in `visibility.md` are compared with Cloudflare's documentation, and the deploy record gives the date

### T-002 — The sign-in run fails any Server that answers a call without a valid Sign-in
Verified by: signin_run_fails_any_answer_to_unsigned_calls, signin_run_tries_made_up_and_altered_tokens, signin_altered_token_never_decrypts

### T-003 — The sign-in run records each AI tool, and never passes an incomplete run
Verified by: signin_run_marks_every_call_with_its_code, run_steps_export_over_every_run_of_the_release, signin_run_needs_both_ai_tools, signin_run_report_holds_no_token_or_value, run_file_is_ignored_by_git_and_deleted_after_a_pass

### T-004 — The audit check reads each Host's records as they are exported
Verified by: audit_check_reads_log_analytics_rows, audit_check_reads_workers_logs_events, audit_check_fails_split_or_cut_records
Verified by: manual — one real export from each test Deployment is compared with the test files' format, and the deploy record gives the steps used

### T-005 — The audit check finds each way a record can be wrong
Verified by: audit_check_needs_one_record_per_run_call, audit_check_accepts_several_records_per_ai_tool_code, audit_check_fails_unexplained_records_unless_claimed, audit_check_fails_unknown_numbers_under_a_run_code, audit_check_needs_a_named_staff_member, audit_check_fails_recorded_blocked_calls, audit_check_fails_unknown_fields, audit_check_fails_received_values, audit_check_fails_marked_literals, audit_check_fails_credentials, audit_check_fails_a_file_with_no_record, audit_check_needs_a_run_of_each_kind, audit_check_takes_several_run_files, audit_report_holds_no_name_token_or_value

### T-006 — An unconfigured Server refuses every call and records none
Verified by: signin_unconfigured_fails_any_audit_record, signin_unconfigured_is_incomplete_without_readable_output

### T-007 — The app passes the runs and the audit check on each Engine in Docker
Verified by: visibility_run_codes_leave_twins_comparable, runs_and_audit_pass_on_postgres, runs_and_audit_pass_on_mssql

### T-008 — The commands stay out of the Operator's copy
Verified by: export_leaves_out_signin_and_audit_commands

### T-009 — Both test Deployments pass on 0.3.1, and the material says so
Verified by: security_evidence_matches_the_committed_reports
Verified by: manual — after the product owner approves the redeploys, the sign-in and visibility runs and the audit check over both pass on each, and the unconfigured run passes on the image and the Worker. The reports are committed, and the deploy record links each

### T-010 — Each test Deployment has a filled settings sheet, and the answer key exists
Verified by: manual — both sheets have every line filled from the running Deployment, with the grants as the product owner's SQL returned them, and hold no secret. The key is committed before the first reader starts, with the source line or setting behind each fact

### T-011 — Claude, as a fresh reviewer, answers all four questions
Verified by: manual — the session sees only the files named above, and the log holds its answers and marks for both test Deployments, 4 of 4 on each

### T-012 — The product owner, as reviewer, answers and decides without having seen the key
Verified by: manual — the log holds their first answers and marks for `sql-mcp-test`, their decision to approve or reject, and the line saying they own the project. Any miss has its fix, and a new Claude session's 4 of 4 after it

## Critique findings

Gate 1, 2026-12-19, critique in fresh context. Verdict: fail (4 blockers, 6 gaps, 5 nits).

### blocker 1 — the product owner would see the answer key before taking the walkthrough it marks
### blocker 2 — the audit check had no source for the tokens and result values it must search for
### blocker 3 — "exactly one record with its code" fails a correct Deployment, because one question to Claude or ChatGPT can make several Tool calls
### blocker 4 — the audit check covered only the sign-in run, not every run made for this slice
### gap 1 — nothing checked that the unconfigured run leaves no Audit record
### gap 2 — "no result row is recorded" was not defined well enough to decide
### gap 3 — nothing led the Security reviewer to the reports
### gap 4 — no task produced the filled settings sheets
### gap 5 — no rule for when the product owner misses a question
### gap 6 — a token altered in its last character can still be valid

Nits: links that leave the folder Claude gets; a one-way settings-sheet test; no clear test for links; no stand-in for the AI tools in Docker; `visibility.md` gives a past date for Cloudflare's pricing change as still to come.

Verdict: fail (4 blockers, 6 gaps, 5 nits)

Revision 1, 2026-12-19. Every finding is fixed in place. D-190 gives the choices this took, for the product owner to confirm.

Gate 2, 2026-12-19, re-check by the same critic. Verdict: hold (0 blockers, 1 gap, 3 nits). Every gate 1 finding is resolved.

### gap 1 — "nothing is unexplained" had no pass rule, so a record nobody can account for could pass

Nits: the Worker writes `config_invalid` at its first request, not at start-up; the settings sheet's grants SQL had no test; the export test left out `evidence.md`.

Verdict: hold (0 blockers, 1 gap, 3 nits)

Revision 2, 2026-12-19. The gap and the nits are fixed in place. The gap's rule is in D-190, which the product owner confirmed on 2026-12-19.

Gate 3, 2026-12-19, final check by the same critic. The gap and the nits are resolved.

Verdict: pass (0 blockers, 0 gaps, 0 nits)
