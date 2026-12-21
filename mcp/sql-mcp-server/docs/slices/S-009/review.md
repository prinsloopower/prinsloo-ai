# Review — S-009, round 1

Reviewed: the uncommitted build of T-001 to T-009 against commit 6d864fa and the slice spec, by two reviewers in fresh context.

Tests:
- `npm test` → 685 passed in 88 files, 0 failed (spec reviewer).
- `npx tsc --noEmit` → passes (standards reviewer).

## blocker — A value received in a row can reach the sign-in report and the console
Where: bench/src/signin-run.ts:172
Axis: spec and scope
When a signed-in call throws, the error's message goes into the report and the printed verdict. The MCP SDK puts the Server's own text there. Reproduced: a JSON-RPC error reading "failed at row Acacia Traders" put that name in the report, which is meant to be committed. The spec says the report holds no received value.

## blocker — The audit check passes over an unfinished sign-in run
Where: bench/src/audit-check.ts:96
Axis: spec and scope
The run file does not say that its run stopped early, and the AI tools check is skipped when none was reached. Reproduced: a run stopped at its first query passes every check, with no marked value sent and neither AI tool tried. The run files are then deleted and the report could stand as evidence.

## gap — The printed steps save the Audit records where git does not ignore them
Where: bench/src/run-file.ts:139
Axis: spec and scope
`records.json` lands in the repository root. It names Staff members, and the next step commits the reports. After a failure the command does not mention this file.

## gap — A row inside a listed field passes "No result row is recorded"
Where: bench/src/audit-records.ts:30
Axis: spec and scope
The check reads field names, not what they hold. Reproduced: rows put in `statements[].rows`, `outcome.row_count` or `conversation_objs` pass. Nor is `deployment` compared with the run's.

## gap — The Cloudflare export steps cannot be followed as printed
Where: bench/src/run-file.ts:131
Axis: spec and scope
They give an address and a phrase, with no token, request body or filter, so the person reaches T-009's audit with no command to run.

## gap — The settings sheet's Release cannot be matched to the evidence page
Where: docs/security-material/README.md:25
Axis: standards and naming
On Azure it is a commit SHA, where the evidence page gives a version. On Cloudflare the Operator is not told where to read it. The reviewer cannot tell whether the evidence covers their Deployment.

## gap — The PostgreSQL grants SQL lists tables the Agent never sees
Where: docs/security-material/settings-sheet.md:26
Axis: standards and naming
The Server leaves out partitions and tables the account owns. The sheet's SQL lists both, and contradicts visibility.md. Both reviewers found this.

## gap — The Azure reference page still says one record is one row
Where: deploy/azure/operating.md:359
Axis: standards and naming
An Operator tracing a very long query from that page would report that it has no record.

## gap — The Free plan's log allowance appears on one page only
Where: deploy/cloudflare/guide.md:19
Axis: standards and naming
An Operator can choose the Free plan without being told that a busy day can lose Audit records, and the Security material's first page promises one for every Tool call.

## gap — The first page says "the question's own text" for the Request text
Where: docs/security-material/README.md:12
Axis: standards and naming
It reads as if the Staff member's own words are logged, which the same page denies further down.

## gap — The first page uses the product's terms without defining them
Where: docs/security-material/README.md:9
Axis: standards and naming
A reviewer has to guess whether Agent means Claude or the Server, and what the Host is. The domain model does not ship.

## nit — A failed `docker run` puts the generated secret in the report
Where: bench/src/unconfigured.ts:45
Axis: spec and scope
It belongs to a Server that never started, but a committed report would hold a secret-shaped value, and the real cause is hidden.

## nit — A run that fails during start-up leaves records the next audit cannot explain
Where: bench/src/signin-command.ts:58
Axis: spec and scope

## nit — The harness's own README does not cover the two commands
Where: bench/README.md:1
Axis: spec and scope

## nit — The audit check loads the sign-in run's module, and the Server's app with it
Where: bench/src/audit-check.ts:4
Axis: standards and naming

## nit — Unused members and exports
Where: bench/src/run-file.ts:64
Axis: standards and naming

## nit — A Server that could not be stopped is passed over in silence
Where: bench/src/signin-run.ts:229
Axis: standards and naming

## nit — A header comment names two commands where four now share the module
Where: bench/src/startup.ts:8
Axis: standards and naming

## nit — Small repeated pieces, the interrupt handling among them
Where: bench/src/signin-command.ts:49
Axis: standards and naming

## nit — Cross-references that go the long way round
Where: docs/security-material/visibility.md:3
Axis: standards and naming

To check at T-004's real export: whether Workers Logs drops a record's null or empty fields. The audit check would then fail a right Deployment.

Verdict: fail (2 blockers, 9 gaps, 9 nits)

## Resolution of round 1

Each changed test was recorded failing against the code as reviewed, before the fix.

- **Received value in the report:** a failed signed-in call gives its numeric code alone, and the run's tokens are taken out of everything the command prints. `signin_run_report_holds_no_token_or_value`.
- **Unfinished run passes:** the run file says whether the run finished, the audit check fails one that did not, and such a run prints no export steps (D-192). `signin_run_needs_both_ai_tools`, `audit_check_takes_several_run_files`, `visibility_run_codes_leave_twins_comparable`.
- **Records file not ignored:** it is saved beside the run file, and named in the advice after a pass and a failure. `signin_run_marks_every_call_with_its_code`, `run_file_is_ignored_by_git_and_deleted_after_a_pass`.
- **Row inside a listed field, and `deployment`:** values are checked as well as names, and each record's Deployment is compared. `audit_check_fails_unknown_fields`, `audit_check_needs_a_named_staff_member`.
- **Cloudflare export steps:** a whole PowerShell command, from Cloudflare's documentation. Not yet tried on the real service; T-004's manual check does that. `signin_run_marks_every_call_with_its_code`.
- **Release line:** the version, then the image tag or the Worker's version id, with where to read each.
- **PostgreSQL grants SQL:** leaves out partitions and tables the account owns. `security_sheet_grants_sql_counts_roles_and_public`.
- **Azure reference page:** says a long record is several rows, and gives a search that finds them. Run read-only on `sql-mcp-test`'s workspace on 2026-12-19, the search found the four rows of the two records known to be split, each pair with one time. `security_material_discloses_split_records_on_azure`.
- **Free plan's allowance, Request text, and the words used:** on the first page, and the allowance in the README and the Cloudflare guide too. `security_index_answers_four_questions_with_links`.
- **Nits:** six are fixed. Three are partly fixed, as round 2 found: unused exports, repeated pieces, and a Server that could not be stopped. `startup.ts` still loads the Engine's module, so the audit check does too, but no longer the app or the sign-in run.

# Round 2

Reviewed: the uncommitted build after rework, against commit 6d864fa and the slice spec, by two new reviewers in fresh context.

Tests:
- `npm test` → 684 passed, 1 failed, of 685 (spec reviewer). The failure, `oversized_chunked_body_gets_413_while_streaming`, "socket hang up", is in code this slice does not change. Its file passed 4 of 4 when run again alone. The cause is not known. The build gate's own full run, just before, passed.
- `npx tsc --noEmit` → passes (standards reviewer).
- `npm run signin -- --unconfigured worker` → passes on this machine (spec reviewer).

Both round 1 blockers are resolved, and so are its gaps, apart from what the first gap below adds.

## gap — A record that lost a field inside a field passes as whole
Where: bench/src/audit-records.ts:32
Axis: spec and scope
Reproduced: `outcome: {}`, a statement with no `sql`, and a successful query's record with no SQL at all each pass every check. A Host or Server that drops the SQL or the outcome gets a clean audit, and "Redaction holds" passes because there is nothing to search.

## gap — A call answered with an error can lack its record
Where: bench/src/run-file.ts:72
Axis: spec and scope
Only a call that returns is marked as needing a record. One answered with a JSON-RPC error stays "maybe", which D-191 allows only for a call that got no answer. Reproduced in a visibility run: it finished and passed, and so did the audit, with no record for that call.

## gap — A stopped run between two good ones makes their audit fail
Where: bench/src/run-file.ts:124
Axis: spec and scope
The person is told to delete the stopped run's file, and to export from the first run's start to the last one's end. The stopped run's records are then unexplained. An honest "no" fails the audit, and including the file fails "Every run finished". The way out is to repeat the sign-in run with both AI tools. The visibility run waits on two manual grants, so this can easily happen in T-009.

## gap — The audit report cannot be tied to a release, or to the runs it covered
Where: bench/src/audit-command.ts:11
Axis: spec and scope
It gives no Server version or image tag, and names each run by a time that is not the one in that run's report. The unconfigured report gives no version either. The evidence test therefore accepts any release on four of the eight lines, and an audit of one run where T-009 needs two.

## nit — A number no call used is caught only as three digits in brackets
Where: bench/src/run-file.ts:40
Axis: spec and scope

## nit — The audit report repeats an unknown field's name as it came
Where: bench/src/audit-check.ts:44
Axis: spec and scope

## nit — D-192 is not yet confirmed
Where: .sdlc/decisions.md:1603
Axis: spec and scope

## nit — The MS SQL Server grants SQL does not leave out Microsoft's own tables
Where: docs/security-material/settings-sheet.md:50
Axis: spec and scope

## nit — A comment says the audit check empties the run folder
Where: bench/src/run-file.ts:32
Axis: standards and naming

## nit — A Server that could not be stopped is still passed over on two paths
Where: bench/src/unconfigured.ts:105
Axis: standards and naming
One is a Server that never answers. The other is Ctrl+C while a Server is starting. Found by reading.

## nit — The Worker version command lists several, and does not say which is running
Where: docs/security-material/README.md:42
Axis: standards and naming
`npx wrangler deployments status` gives only the running one.

## nit — "Database account" is defined as a login, which Azure's account must not have
Where: docs/security-material/README.md:21
Axis: standards and naming

## nit — The evidence page does not say where the full reports are
Where: docs/security-material/evidence.md:3
Axis: standards and naming

## nit — Small repeated pieces and unneeded exports remain
Where: bench/src/audit-records.ts:45
Axis: standards and naming

Verdict: hold (0 blockers, 4 gaps, 10 nits)

## Resolution of round 2

The product owner directed on 2026-12-19 that all four gaps be fixed, and confirmed D-192 with the change to stopped runs. Each changed test was recorded failing against the code as reviewed, before the fix.

- **Lost nested fields:** a record must hold what its kind of outcome calls for, every field of each Statement, and a query's SQL. A record that lost an input its call sent fails too. `audit_check_fails_split_or_cut_records`, `audit_check_needs_one_record_per_run_call`.
- **Calls answered with an error:** a JSON-RPC error that answers the call now needs its record. An HTTP error alone does not, because the Host can send one before the call reaches the Server (D-192). `visibility_run_codes_leave_twins_comparable`.
- **Stopped run between two good ones:** its file explains the records it left, once a run of its kind has finished, and is evidence of nothing. A run that stops during start-up leaves a file too. `audit_check_takes_several_run_files`, `signin_run_needs_both_ai_tools`, `signin_run_report_holds_no_token_or_value`, `visibility_run_codes_leave_twins_comparable`.
- **Audit report tied to a release and its runs:** it gives the Server's version, the image tag, and each run's code and report. Runs of two releases are refused. The unconfigured report gives the version, read from the image's own code. The evidence test needs the release on every line, and for an audit a finished run of each kind whose report is here. `audit_check_takes_several_run_files`, `signin_run_marks_every_call_with_its_code`, `signin_unconfigured_fails_any_audit_record`, `security_evidence_matches_the_committed_reports`.
- **Nits:** all ten are addressed. A Server is now known to the run as soon as it is launched, so one that never answers, or is starting at Ctrl+C, is stopped, and the person is told if it could not be. `signin_unconfigured_is_incomplete_without_readable_output`.
- **The test that failed once,** `oversized_chunked_body_gets_413_while_streaming`: not reproduced. 1,050 such requests to the same app over HTTP on this machine, up to 20 at a time, all got 413. The cause is still not known.
- **Tried for real, from uncommitted code, so not kept as evidence:** `--unconfigured` passes on the 0.3.1 image and on the Worker, and an image that does not exist leaves the run incomplete with no container behind.

# Round 3

Reviewed: commit 35025fc against 6d864fa and the slice spec, by two new reviewers in fresh context.

Tests:
- `npm test` → 685 passed in 88 files, 0 failed (spec reviewer).
- `npx tsc --noEmit` → passes (standards reviewer).
- `--unconfigured` against the 0.3.1 image and the local Worker → passes (spec reviewer).

Round 2's four gaps are resolved as written. Its nits are too, apart from what the nits below add.

## gap — A finished run that failed, between two good ones, makes their audit fail
Where: bench/src/audit-check.ts:79
Axis: spec and scope
Reproduced: the person answers "no" for ChatGPT, then a second sign-in run passes. With the failed run's file, its code for ChatGPT has no record, so the audit fails. Without the file, its records are unexplained. Pressing Enter in place of "no" passes, so the honest answer is the one punished. A failed visibility run given beside a good one could pass the audit and still be refused as evidence. D-192 covers only stopped runs.

## gap — The first page gives a false Azure limit as a reason to reject
Where: docs/security-material/README.md:75
Axis: standards and naming
It says records cannot be kept beyond 730 days on Azure, or under 30. Those are the limits of the kit's own setting. Microsoft's retention page, updated 2026-12-11 and read again on 2026-12-19, lets a table's analytics retention be 4 to 730 days and its total retention up to 12 years, with the later part read by a search job. A reviewer who needs seven years would reject a Deployment the Host could satisfy. `docs/security-material/azure.md` and `deploy/azure/operating.md` say the same.

## nit — A retried call with no Request text can fail a right Deployment
Where: bench/src/audit-check.ts:95
Axis: spec and scope
Reproduced: after one 502 for that probe, the only record goes to the unanswered attempt.

## nit — Ctrl+C just before a local Server is launched can leave it running
Where: bench/src/signin-run.ts:230
Axis: spec and scope

## nit — Ctrl+C while the Worker is being stopped says falsely that it could not be
Where: bench/src/unconfigured.ts:90
Axis: spec and scope

## nit — A stopped run gives its span only as dates, where Cloudflare's command takes milliseconds
Where: bench/src/run-file.ts:152
Axis: spec and scope

## nit — "What they asked" survives on the visibility page
Where: docs/security-material/visibility.md:10
Axis: standards and naming

## nit — The evidence page says a run not made for this release says so, but its 0.3.0 lines do not
Where: docs/security-material/evidence.md:3
Axis: standards and naming

## nit — A redeployed Worker of the same version is called a different release
Where: bench/src/audit-command.ts:31
Axis: standards and naming

## nit — Leaving the run file is written twice, and a record's nested fields are listed twice
Where: bench/src/visibility-command.ts:37
Axis: standards and naming

## nit — Four exported types are used only in their own files
Where: bench/src/signin-run.ts:13
Axis: standards and naming

Verdict: hold (0 blockers, 2 gaps, 9 nits)

## Resolution of round 3

The product owner directed on 2026-12-19 that both gaps be fixed, and D-192 updated. Each changed test was recorded failing before the fix. For `security_evidence_matches_the_committed_reports`, whose rule is in the test itself, the failure was recorded with that rule broken.

- **Failed run between two good ones:** a run file now says whether its run passed, failed or stopped early. A failed run's file is treated like a stopped one's: it explains the records the run left and is evidence of nothing, and a passing run of the same kind is required. `audit_check_takes_several_run_files`, `signin_run_needs_both_ai_tools`, `security_evidence_matches_the_committed_reports`.
- **Azure's limits:** all three pages now give what setup offers, 30 to 730 days, apart from what Azure allows, 4 days to 12 years on the log table's own setting, and say that has not been tested. operations.md has the same claim, which Q-056 now covers. `security_material_states_no_default_retention_on_azure`.
- **Retried call with no Request text:** answered calls are matched before unanswered ones. `audit_check_needs_one_record_per_run_call`.
- **The two Ctrl+C cases:** nothing is launched once the run is over, and a Server is stopped once however many ask. `signin_unconfigured_is_incomplete_without_readable_output`.
- **Other nits:** the span is given in milliseconds too for a Cloudflare Deployment, a redeployed Worker's two versions are named, the wording of `visibility.md` and `evidence.md` is corrected, the run file is left in one place, a record's nested fields are listed once, and the types are no longer exported.

# Round 4

Reviewed: commit 1fc2cfa against 6d864fa and the slice spec, by two new reviewers in fresh context.

Tests:
- `npm test` → 684 passed, 1 failed (spec reviewer). The builder confirmed the failure by running its file alone.
- `npx tsc --noEmit` → passes (standards reviewer).
- `--unconfigured` against the 0.3.1 image and the local Worker → passes (spec reviewer).

**The build gate's pass before this round was wrong.** The builder recorded it after running only `test/bench`, the Security material's tests and the typecheck, not `npm test`. The gate command records the result it is given and runs nothing. The first gap below is what the full suite would have shown.

Round 3's two gaps are resolved as written. Its nits are too, apart from the Ctrl+C one below.

## gap — The round 3 rework breaks a test, so `npm test` fails
Where: deploy/azure/operating.md:81
Axis: spec and scope
`azure_operating_keeps_the_guides_disclosures`, in `test/deploy/azure-kit.test.ts`, needs the page to speak of a policy of "less than 30" days. The rework replaced that sentence with one about "another period". The suite is red on main, so the next slice would start from a failing baseline and a real break in that test would be hidden.

## gap — The settings sheet can report the wrong log retention on Azure
Where: docs/security-material/README.md:50
Axis: standards and naming
The Operator is told to read the workspace's retention. Since round 3, three pages also tell them they can change the log table's own setting, which then no longer follows the workspace's. On such a Deployment a reviewer could approve 90 days where the table keeps 4, or reject 730 days where it keeps seven years.

## nit — Ctrl+C during a local Worker run still says falsely that it could not be stopped
Where: bench/src/unconfigured.ts:92
Axis: spec and scope
Reproduced on Windows: Ctrl+C reaches wrangler too, so it has ended by the time `taskkill` runs, which then fails. A temp folder with a made-up `SERVER_SECRET` is left behind. No process is.

## nit — "Older than 730 days" is the wrong point for needing a search job
Where: docs/security-material/azure.md:89
Axis: standards and naming
A search job is needed once a record passes the table's analytics retention, which is the workspace's figure unless changed. 730 days is only its maximum. `deploy/azure/operating.md` says the same.

## nit — Three lines still give 30 days as Azure's least
Where: docs/security-material/queries.md:131
Axis: standards and naming
Line 12 of `docs/security-material/azure.md` says so too, and the comment at the top of `deploy/azure/base.bicep` gives 30 to 730 days as Log Analytics' own limit. Both reviewers raised the last.

## nit — `RunOutcome` is exported but used only in its own file
Where: bench/src/run-file.ts:15
Axis: standards and naming

Verdict: hold (0 blockers, 2 gaps, 4 nits)

## Resolution of round 4

- **The broken test.** `deploy/azure/operating.md` speaks again of a policy that needs less than 30 days, with the limits round 3 corrected. The test is as it was.
- **The settings sheet's log retention.** The Operator now reads the log table's own setting, with a command that gives both its analytics and its total retention. The command was run against the test Deployment on 2026-12-20 and answered 30 and 30. `security_sheet_matches_the_settings_both_ways` requires it.
- **Ctrl+C.** A stop that finds wrangler already ended is no longer a failure, and the temp folder is removed either way. The reviewer's two reproductions on Windows were run again: no false message, and no folder left. No automated test covers this.
- **The other nits.** The search job is needed past the table's analytics retention, 30 days is no longer given as Azure's least, and `RunOutcome` is private. `security_material_states_no_default_retention_on_azure` holds the first two, apart from the comment in `base.bicep`.

Both changed tests were recorded failing first. After the fixes, `npm test` → 685 passed, 0 failed, and `npx tsc --noEmit` passes.

# Round 5

Reviewed: commit 609ce1b against 6d864fa and the slice spec, by two new reviewers in fresh context.

Tests:
- `npm test` → 685 passed, 0 failed (spec reviewer).
- `npx tsc --noEmit` → passes (standards reviewer).
- `--unconfigured` against the 0.3.1 image and the local Worker → passes (spec reviewer).

Round 4's two gaps and four nits are resolved. The spec reviewer checked the Ctrl+C one by ending wrangler's processes, not by pressing the keys.

## nit — The Cloudflare guide gives a sampling limit Cloudflare no longer publishes
Where: deploy/cloudflare/guide.md:170
Axis: standards and naming
The guide says Workers Logs samples above 5 billion lines a day. The reviewer read Cloudflare's pages on 2026-12-20, which give 5 TB a day for each account on the Paid plan. An Operator on a busy shared account would watch the wrong figure. The line predates the slice, and `docs/system-spec/operations.md` has the same figure.

## nit — The settings sheet does not say what to write before the log table exists
Where: docs/security-material/README.md:52
Axis: standards and naming
The table exists only after the first Tool call. If approval is sought before anyone has used the Deployment, the command fails and the line is left blank or guessed.

## nit — "The second command below" points at the only command below
Where: docs/security-material/README.md:49
Axis: standards and naming
The page's first command is above the settings table, so the reader looks for a command that is not there.

## nit — A stranger's record can fail the audit if it holds a common sample value
Where: bench/src/audit-check.ts:136
Axis: spec and scope
Reproduced. If someone else asks about "retail" customers during the runs and "retail" is a value the run received, "No result row is recorded" fails on a right Deployment, and the runs must be repeated. The code follows the spec's rule as written.

## nit — An AI tool's extra call without the code fails the audit, and nothing says what to do
Where: bench/src/audit-check.ts:113
Axis: spec and scope
Reproduced. The honest answer to the question is no, the audit fails, and the person is not told to repeat the sign-in run. The rule is the spec's and D-190's. Whether Claude or ChatGPT ever does this is untested until T-009's live run.

Verdict: pass (0 blockers, 0 gaps, 5 nits)

# Round 6

Reviewed: the change after round 5, `git diff 609ce1b 08216d5`, by two new reviewers in fresh context. The first real Cloudflare export showed that Workers Logs leaves out empty fields (D-193), and the printed export command left the Worker's name as a placeholder and saved to a relative path.

Tests:
- `npm test` → 684 passed, 1 failed (spec reviewer). The failure was `export_keeps_exactly_what_it_ignores`, where git was refused `.git/config` in a temp folder. Run alone afterwards, its file gave 24 of 24. The diff does not touch the export.
- `npx tsc --noEmit` → passes (standards reviewer).

Both reviewers found that the code does what D-193 says, and only that. A record that really lost a field it should have is still caught on Workers Logs, apart from the corners in the nits.

## gap — No test holds that a missing field still breaks a record on Log Analytics
Where: test/bench/audit.test.ts:98
Axis: spec and scope
D-193 says a field missing on Log Analytics is still a broken record. No test removes `request_text`, `inputs`, `conversation_objs` or `statements` from a Log Analytics row. If the empty values were filled in for every Host, the suite would still pass, and an Azure Deployment whose records lost those fields would pass the audit.

## gap — The deploy record says a question was answered that the audit never asked
Where: docs/slices/S-009/deploy.md:30
Axis: spec and scope
Both reviewers raised this. The Azure audit report has no unmatched record, so the check never asked whether any was someone else's use. The record contradicts the evidence it cites.

## gap — The Cloudflare sign-in row says "passed" for Claude and ChatGPT on the person's word alone
Where: docs/security-material/evidence.md:9
Axis: standards and naming
The sign-in report says each AI tool signed in by the person's word until the audit check finds its code. On PostgreSQL that check has not passed yet, so a Security reviewer would read a self-report as verified.

## gap — "50 Audit records for 48 signed-in Tool calls" reads as a contradiction of "one Audit record"
Where: docs/security-material/evidence.md:14
Axis: standards and naming
The two extra records are Claude's and ChatGPT's calls, which hold their codes. The run's own calls leave them out. A Security reviewer cannot open the report, so they would read the difference as duplicates or unexplained records.

## nit — Records kept as one line of text also get the empty values
Where: bench/src/audit-records.ts:96
Axis: spec and scope
Both reviewers raised this. Cloudflare drops fields only from a record it splits, so a field missing from a record kept as text is a real loss. D-193's evidence covers only the split form, and what this lets through is caught later.

## nit — The workers.dev form of the printed command is not tested
Where: test/bench/signin-run.test.ts:137
Axis: spec and scope
`workerName` is tested alone. A return to the placeholder would pass the suite, though its empty export fails the audit loudly.

## nit — The deploy record's "Still to do" lists Cloudflare runs it records as done
Where: docs/slices/S-009/deploy.md:44
Axis: spec and scope
Both reviewers raised this. It also does not yet name 08216d5 and D-193 as the fix.

## nit — A test writes into the real `bench/.runs/`
Where: test/bench/signin-run.test.ts:95
Axis: standards and naming
Every other test uses a temp folder. An interrupted run leaves a test folder beside run files that hold tokens.

## nit — An unclear test comment
Where: test/bench/signin-run.test.ts:94
Axis: standards and naming
It does not say that the folder is relative so the test can show the printed paths come out whole.

Verdict: hold (0 blockers, 4 gaps, 5 nits)

## Resolution of round 6

- **A missing field on Log Analytics.** `audit_check_fails_split_or_cut_records` now removes each of the four fields from a Log Analytics row, and from a Workers Logs record kept as text, and expects a broken record each time.
- **Records kept as text.** The empty values are filled in only for a record Workers Logs split into fields, and D-193 says so. The test above fails without this, and was recorded failing first.
- **The printed workers.dev command.** `signin_run_marks_every_call_with_its_code` now checks the export steps given for a workers.dev address. It was recorded failing with the name rule removed from the command.
- **The deploy record.** The sentence about a question never asked is gone, "Still to do" is current, and the fix is named.
- **The evidence page.** The Cloudflare sign-in row says the AI tools rest on the tester's word until the audit check there finds their codes, and the Azure audit row says what the two extra records are.
- **The test's folder.** It is under `node_modules/.cache`, which git ignores, away from real run files, and its comment says why it is relative.

`audit_check_reads_workers_logs_events` changed too, so that its record kept as text is whole. It was recorded failing with the fill-in for split records removed. Read with the fix, the real Cloudflare export of 2026-12-20 still gives 50 whole records. After the fixes, `npm test` → 685 passed, 0 failed.

# Round 7

Reviewed: the change after round 5, `git diff 609ce1b 4c08b3b`, including round 6's fixes, by two new reviewers in fresh context.

Tests:
- `npm test` → 685 passed, 0 failed (spec reviewer).
- `npx tsc --noEmit` → passes (standards reviewer).

The spec reviewer found nothing on its axis. It probed the reader directly and found no new route by which a wrong Deployment passes. Round 6's findings are resolved on both axes.

## gap — "Finds their codes" can be read as the sign-in's authorization code
Where: docs/security-material/evidence.md:9
Axis: standards and naming
The Security material uses "code" elsewhere only for the OAuth authorization code, which it says is never logged. Rows 9 and 14 do not say what these codes are. A Security reviewer would most likely read them as saying an Audit record holds an AI tool's authorization code, which contradicts row 13, and cannot open the report to check.

## nit — The MS SQL Server sign-in row does not say its AI tools were confirmed
Where: docs/security-material/evidence.md:10
Axis: standards and naming
Row 9 qualifies the AI tools' Sign-in on PostgreSQL. Row 10 says nothing, though the audit check on that Engine found both codes (row 14), so a reader cannot tell whether it is verified or just unqualified.

## nit — D-193's heading states a broader rule than the one decided
Where: .sdlc/decisions.md:1614
Axis: standards and naming
The heading covers any field, and the body only four, in split records. D-193 is the model's decision, so it needs the product owner's confirmation at the next blocking gate.

## nit — The deploy record says Workers Logs drops every empty field
Where: docs/slices/S-009/deploy.md:40
Axis: standards and naming
D-193, the fake and the code concern top-level fields only. Read as written, empty nested fields would go missing too, and nothing handles that.

## nit — The Operator pages do not say Workers Logs leaves empty fields out
Where: deploy/cloudflare/guide.md:170
Axis: standards and naming
`docs/security-material/visibility.md` says only the same. An Operator or Security reviewer who filters in Observability on an empty field, or reads a list-tables record with no `statements`, finds nothing or thinks the record incomplete.

## nit — Round 6's text is garbled in this file
Where: docs/slices/S-009/review.md:378
Axis: standards and naming
The command that appended it read the text in the wrong encoding, so each dash and arrow came out as several wrong characters.

## nit — The committed Cloudflare reports carry the account's workers.dev subdomain, which holds a surname
Where: bench/reports/2026-12-20T22-47-02Z-signin-postgres.md:5
Axis: standards and naming
It is an address, not a Staff member's name, and earlier committed reports carry it already. The reports do not ship, so it matters only if they are handed outside the project.

Verdict: hold (0 blockers, 1 gap, 6 nits)

## Resolution of round 7

Fixed in `6e01caa`, with `npm test` → 685 passed, 0 failed:
- **gap, "finds their codes":** a paragraph at the head of `evidence.md` says what the AI tools' markers are, and that a marker is no part of Sign-in. Rows 9 and 14 say "marker".
- **nit, MS SQL Server sign-in row:** it now says the audit check found both markers.
- **nit, D-193's heading:** it names the four fields. The product owner confirmed D-193 on 2026-12-20 ("Yes, confirm D-193 and fix them all").
- **nit, "every field":** `deploy.md` says "every top-level field".
- **nit, Operator pages:** `deploy/cloudflare/guide.md` and `docs/security-material/visibility.md` say a split record leaves its empty top-level fields out.
- **nit, round 6's garbled text:** repaired.
- **nit, the workers.dev subdomain in the reports:** accepted and left as it is. It is an address, earlier committed reports carry it, and the reports do not ship.

# Round 8

Reviewed: the change after round 7, `git diff 4c08b3b 6e01caa`, by two new reviewers in fresh context.

Tests:
- `npm test` → 685 passed, 0 failed (spec reviewer).
- `npx tsc --noEmit` → passes (standards reviewer).

Both reviewers found round 7's findings resolved, the last one by acceptance above. No shipped file holds a process word.

## nit — The evidence page claims more than the audit check proves
Where: docs/security-material/evidence.md:5
Axis: spec and scope
The check counts any record that holds a marker, in any field, whatever its outcome, and an Audit record does not name the AI tool. So it proves that a signed-in Tool call carried the marker. That the call came from that AI tool and was answered still rests on the tester. The marker is random and shown only for one AI tool, so the risk is low.

## nit — The page says "marker", and the reports it points to say "code"
Where: docs/security-material/evidence.md:5
Axis: spec and scope
The reports print "Records holding Claude's code". A Security reviewer who asks for a report meets the bare word "code" next to Sign-in results, one step away from the page.

## nit — The markers paragraph runs the Question and the Request text together
Where: docs/security-material/evidence.md:5
Axis: standards and naming
The domain model keeps them apart: the Server never sees the Question, and the Request text is the Agent's own account of it. The marker reaches the record only because the Agent copies it into the Request text.

## nit — D-193's heading leaves out that it covers split records only
Where: .sdlc/decisions.md:1614
Axis: standards and naming
A record Workers Logs kept as one line of text is on Workers Logs too, and there a missing field still breaks the record.

## nit — Round 7 had no resolution, and the state's block named no reason
Where: docs/slices/S-009/review.md:481
Axis: spec and scope
Resolved by the section above and by this round's gate.

Verdict: pass (0 blockers, 0 gaps, 5 nits)

# Round 9

Reviewed: the change after round 8, `git diff 3afb5a6 726819a`, by two new reviewers in fresh context. A live audit check on the Cloudflare test Deployment had passed over a visibility run alone, so the check now fails when no sign-in run or no visibility run is given.

Tests:
- `npm test` → 656 passed, 6 failed, 24 skipped (spec reviewer). The 6 were start-up timeouts in `test/export/export.test.ts`, `test/deploy/database-account.int.test.ts` and `test/listing/clean-role.int.test.ts`, which this change does not touch. Those three files passed alone, 30 of 30. The full suite passed 686 of 686 before the commit.
- `npx tsc --noEmit` → passes (standards reviewer).

The spec reviewer found that the test helper's empty run of a missing kind hides no defect, and that the new test proves the change.

## gap — D-192 says a sign-in run alone barely tests Redaction, the reverse of the truth
Where: .sdlc/decisions.md:1605
Axis: standards and naming
Only the sign-in run puts marked values in its queries (`bench/src/signin-run.ts:91`). A visibility run alone gives "Redaction holds" nothing to check. Anyone who trusts the decision record would think the sign-in run proves nothing about Redaction, when it is the only proof.

## gap — The check's required kinds contradict the spec's promise to S-010
Where: bench/src/audit-check.ts:28
Axis: spec and scope
The spec says the check "knows nothing of any one run, so S-010's matrix can use it by writing a run file", and the comment at line 7 says the same. Neither the spec nor D-192 says whether a matrix check also needs a sign-in and a visibility run, so S-010 would decide it again.

## gap — The command each run prints to run the audit check now always fails
Where: bench/src/run-file.ts:191
Axis: spec and scope
It names only the run's own file, so it fails "no <other kind> run is given" every time. This printed command is how the live check came to be run over a visibility run alone.

## nit — A passing sign-in run that names no AI tool turns the AI-tool check off
Where: bench/src/audit-check.ts:113
Axis: spec and scope
Only a hand-edited run file could be like that.

## nit — The failure advice says to delete run files still needed
Where: bench/src/audit-command.ts:53
Axis: spec and scope
When a kind is missing, the fix is to make that run and check again with the same file. Deleting it, as happened after the live failure, means making that run again too.

## nit — The bench README reads as though either kind of run will do
Where: bench/README.md:212
Axis: standards and naming
Lines 212 and 216 can each be read as "a visibility or sign-in run" and "each kind you give".

## nit — The test helper repeats the list of run kinds
Where: test/bench/fake-audit.ts:104
Axis: standards and naming
It repeats `RUN_KINDS`, which repeats the union in `RunFile["run"]`.

## nit — `RUN_KINDS` has no comment and sits among the record helpers
Where: bench/src/audit-check.ts:28
Axis: standards and naming
The module's other constant, `NEAR_MS`, has one.

Verdict: hold (0 blockers, 3 gaps, 5 nits)

## Resolution of round 9

Fixed in `d703ad4`, with `npm test` → 686 passed, 0 failed. The two changed tests, `audit_check_needs_a_run_of_each_kind` and `signin_run_marks_every_call_with_its_code`, were each recorded failing before the code changed. Every finding was fixed as the product owner directed ("fix them all once round 9 is in").

# Round 10

Reviewed: the change after round 9, `git diff 726819a d703ad4`, by two new reviewers in fresh context.

Tests:
- `npm test` → 686 passed, 0 failed (spec reviewer), who also recomputed both red digests and found them matching.
- `npx tsc --noEmit` → passes (standards reviewer).

Both reviewers found every round 9 finding resolved, one nit only in part (below).

## gap — The printed export command covers only its own run, though every check needs two
Where: bench/src/run-file.ts:195
Axis: spec and scope
The steps say to export once, after both runs, but the literal command uses only this run's span. Run unchanged after the second run, it leaves out the first run's records, and the check then says to export again rather than to widen the span. The person has to edit timestamps by hand, on the path that caused the live failure.

## gap — `RUN_KINDS` is both every kind a run file may be and the kinds every check requires
Where: bench/src/run-file.ts:20
Axis: standards and naming
S-010 can only write a matrix run file by adding to it, and that would make every check demand a matrix run, which D-192 says it never stands for.

## nit — The `RUN_KINDS` comment says only the visibility run probes the rows
Where: bench/src/run-file.ts:18
Axis: standards and naming
The sign-in run's three row queries feed "No result row is recorded" too, as D-192 says.

## nit — The keep advice says to delete the records file once the new one is made, at the same path
Where: bench/src/audit-command.ts:57
Axis: standards and naming
The new export overwrites it, so followed literally the person deletes the new export.

## nit — The keep advice misses a kind given only as a failed or stopped run
Where: bench/src/audit-command.ts:53
Axis: spec and scope
A passing sign-in run beside a failed visibility run is told "delete them", including the sign-in file still needed. With a kind missing and other failures, it names only the missing run.

## nit — The README's last paragraph says to delete the files after any failure
Where: bench/README.md:226
Axis: spec and scope
It contradicts step 3, and is the advice that led to the live deletion.

## nit — "still to make" in the printed steps
Where: bench/src/run-file.ts:195
Axis: standards and naming
It should read "not made yet".

## nit — The idle-run assertion no longer tests what its comment says
Where: test/bench/audit.test.ts:312
Axis: spec and scope
A sign-in run that names no AI tool now fails for that alone. The empty-file rule is still pinned by the first half of the test.

Verdict: hold (0 blockers, 2 gaps, 6 nits)

## Resolution of round 10

Fixed in `3d00b50`, with `npm test` → 687 passed, 0 failed. The new test `run_steps_export_over_every_run_of_the_release` and the changed tests `signin_run_marks_every_call_with_its_code` and `audit_check_needs_a_run_of_each_kind` were each recorded failing before the code changed. `audit_check_fails_a_file_with_no_record` guards behaviour already present, so it was recorded against a mutation that lets an empty file through when no call was sent. Every finding was fixed as the product owner directed ("yes, fix them all").

# Round 11

Reviewed: the change after round 10, `git diff 60023ee 3d00b50`, by two new reviewers in fresh context.

Tests:
- `npm test` → 687 passed, 0 failed (spec reviewer). That reviewer also recomputed all four red digests and found them matching, and judged the mutation the right break.
- `npx tsc --noEmit` → passes (standards reviewer).

Both reviewers found every round 10 finding resolved.

## gap — How a run finds the runs beside it and picks the span to export is in code alone
Where: docs/slices/S-009/spec.md:59
Axis: spec and scope; standards and naming
The spec still says each run ends by printing its span. Now a passing run with the other kind missing prints no export, and a failed run prints only its own span. The second passing run takes the latest passing run of each required kind, plus every overlapping run of the release, widening the span as it goes. D-192 records none of this, so S-010's matrix run will have to decide again whether it prints an export and whether it is included. As the code stands, it is included only when its records happen to overlap.

## gap — The rule for one Deployment and one release is written twice
Where: bench/src/run-file.ts:153
Axis: standards and naming
`sameRelease` repeats the check at bench/src/audit-command.ts:30-32. If one changes and the other does not, a run prints an audit command that the check refuses with exit 2.

## gap — A run file that cannot be read is skipped without a word
Where: bench/src/run-file.ts:167
Axis: standards and naming
Skipping `records.json` is meant. A damaged run file is dropped the same way, with no comment and no line naming it. The person is then told to make a run they already made, or the check leaves a failed run out and its records come up unexplained.

## nit — The failed run's advice asks the person to judge something they cannot know yet
Where: bench/src/run-file.ts:212
Axis: standards and naming
Only the later passing run decides the span, so "when they do not, delete it" can lead to deleting the file too early. It should say to keep the file until the passing run prints its check, and to delete it only if that check does not name it.

## nit — A run's advice promises more than a failed next run gives
Where: bench/src/run-file.ts:224
Axis: standards and naming
"Make the visibility run next: it finds this file…" holds only if that run passes. The check says "make a visibility run that passes", and the run's advice should say the same.

## nit — The keep advice says the export covers every run beside it
Where: bench/src/audit-command.ts:57
Axis: standards and naming
It covers the latest run of each kind and the runs whose records overlap them. Older run files that are not named stay in `.runs`, holding tokens, and nothing says to delete them.

## nit — A comment names a parameter that does not exist
Where: bench/src/run-file.ts:156
Axis: standards and naming
It says `path`, but the parameter is `placed`.

## nit — No test exercises the repeated widening or the "latest passing" filter
Where: bench/src/run-file.ts:229
Axis: spec and scope
Every included run is found on the first pass, and no failed run of the other kind comes after its passing one. A single-pass loop, or a `latest` that ignores the outcome, would still pass the tests. The audit check would still catch a wrongly built command.

Verdict: hold (0 blockers, 3 gaps, 5 nits)

## Resolution of round 11

Fixed in `f03a98c`, with `npm test` → 687 passed, 0 failed. The two changed tests, `run_steps_export_over_every_run_of_the_release` and `signin_run_marks_every_call_with_its_code`, were each recorded failing before the code changed. D-192 was updated as the product owner directed ("yes, fix them all and update D-192").

# Round 12

Reviewed: the change after round 11, `git diff 5dd2243 f03a98c`, by two new reviewers in fresh context.

Tests:
- `npm test` → 687 passed, 0 failed (spec reviewer). That reviewer also recomputed both red digests and found them matching. It worked through the test's times and showed that a single-pass widening, or a `latest` that ignores the outcome, would each fail the test.
- `npx tsc --noEmit` → passes (standards reviewer).

Both reviewers found every round 11 finding resolved. They checked D-192's new bullet sentence by sentence against `exportSteps`.

## nit — The unreadable-file line is tested only in the export branch
Where: bench/src/run-file.ts:240
Axis: spec and scope
The "Next, make a … run that passes" branch, which round 11's gap was about, prints the line too, but no test writes an unreadable file before a run that takes that branch.

## nit — D-192 and the README say "any other file"; the code reads only `.json` files
Where: .sdlc/decisions.md:1606
Axis: spec and scope
A run file saved under another extension is never named. The wording should say "any other `.json` file", or the search should be wider.

## nit — The "Not read as a run file" line gives no next step and no token warning
Where: bench/src/run-file.ts:231
Axis: standards and naming
Every other line about a run file says it holds tokens and what to do with it.

## nit — The assertion that `records.json` is never named cannot fail
Where: test/bench/signin-run.test.ts:189
Axis: standards and naming
`broken.json` sorts first, so a line naming both would still not contain "left out: …records.json". Asserting the whole line would test it.

## nit — The left-out line has two colons in one sentence
Where: bench/src/run-file.ts:272
Axis: standards and naming
"…are not needed: delete them: <paths>" reads harder than the lines around it.

Verdict: pass (0 blockers, 0 gaps, 5 nits)
