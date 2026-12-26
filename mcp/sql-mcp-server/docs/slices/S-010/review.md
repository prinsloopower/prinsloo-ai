# Review — S-010

Reviewed: commit b1499ed against the slice spec, the diff since dd0495b (bench reports skimmed only against the evidence page). Round 1.
Paths: `src/tools/write.ts` became `src/tools/change.ts` in the fixes (D-200); this round's citations give the new path and line. `test/write/write-audit-cost.test.ts` became `test/write/write-audit-speed.test.ts` in round 3's fixes (D-202), since the export leaves out files whose names hold `audit-c`; round 3's citation gives the new path.
Tests: `npm test` → 97 files, 730 passed, 0 failed (the build gate's run at b1499ed). `npx tsc --noEmit` → exit 0.

Two reviewers in fresh contexts, neither seeing the other's findings: spec and scope, and standards and naming.

## blocker — A write record from a wide 100-row call stays over the 64 KiB cap after cutting
Where: src/audit.ts:115
Axis: spec and scope
Proven by says a record over 64 KiB is cut to at most 64 KiB, values included, with `shortened` set. The cut loop shortens only string values and SQL, and stops once the longest string is down to `…[cut]`. Column names, repeated in every row by `copy` and capped only at INPUT_MAX each, and numeric values with Redaction off are never cut, and neither columns per row nor distinct names are limited. An `insert_rows` of 100 rows × 25 columns with names of about 25 characters, Redaction on, wrote a 97,045-byte line with `shortened: true`. An ordinary bulk change on a wide table therefore writes an Audit record over the line cap the data model, `docs/settings.md` and `writes.md` promise, and the Host may truncate or drop it. `write_audit_cuts_long_values` uses four columns and cannot catch this.

## gap — D-199 narrows a Proven-by line on a decision marked as the model's
Where: .sdlc/decisions.md:1675
Axis: spec and scope
T-012 and Proven by say Claude and ChatGPT ask for each change on both Deployments, and that at `read-write` a delete asked for is not made. On the Worker that round was not made at `read-write`; D-199 rests it on the tier run's refusal and the Azure round. D-199 says the product owner chose this, but it is `Decided by: model` with no quote, so the verification gate could accept the line on the model's word. It needs the product owner's confirmation recorded, or the round made.

## gap — "Sent as strings, written exactly" is checked only against the fake Database
Where: test/write/write-tools.test.ts:97
Axis: spec and scope
The only test of out-of-range values sent as strings checks that `FakeDatabase` received `"9007199254740993"`. No integration test writes such a string into a `bigint` or `decimal` column on either Engine and reads it back, so a lossy conversion on `pg` text or `mssql` `nvarchar` would write a wrong key or amount unnoticed.

## gap — The integer number rule was chosen silently, and writes.md states another
Where: src/tools/change.ts:66
Axis: spec and scope
The spec refuses a number of more than 15 significant digits yet requires 2^53−1, of 16, to pass. The code applies the digit limit to non-integers only, which is exact, but no D-### records it, and `docs/security-material/writes.md:30` tells the Security reviewer an integer of more than 15 significant digits is refused. The shipped material is wrong, and the next slice will decide the rule again.

## gap — A batched call above the tier leaves no Audit record
Where: src/mcp.ts:154
Axis: spec and scope
`aboveTier` returns undefined for a JSON-RPC array, and the SDK transport accepts batches, so a batched `tools/call` naming `delete_rows` at `read-write` is answered by the SDK as an unknown tool and recorded nowhere. Nothing reaches the Database, but the spec requires every call above the tier to leave a `tier` Refusal record, and J-008's audit cannot see the attempt.

## gap — The write tools' permission error is proven on PostgreSQL only
Where: test/write/write.int.test.ts:179
Axis: spec and scope
`write_without_grant_is_a_permission_error` has no MS SQL Server counterpart, yet `deploy/azure/operating.md` tells Operators that in the redeploy-before-grant window the new tools answer that the database refused them for lack of permission. If error 229 or 230 surfaced differently inside the pinned transaction, Operators would see `other`.

## gap — `tierOf` parses the tier a second time and falls back to `read-only`
Where: src/node-deps.ts:22
Axis: standards and naming
`readConfig` refuses a value that is no tier; `tierOf` turns it into `read-only`. `--print-check-sql` (src/server.ts:11) calls `tierOf` without `readConfig`, so an Operator with `Read-Write` is handed the read-only account check with no warning, and on an account holding write grants it reports `unlisted = 1` unexplained. Two parsers must also both change with the next tier change.

## gap — The "write" names cover `delete_rows`, which the tier vocabulary keeps apart
Where: src/tools/change.ts:11
Axis: standards and naming
`WriteTool`, `WRITE_TOOLS`, `WRITE_DESCRIPTION`, `validateWrite` and `writeInputs` include `delete_rows`, while the domain model's tiers and `tierAllows(tier, "write" | "delete")` keep delete apart from write. A reader takes "the write tools" for those offered at `read-write`, and the next slice's schema tool at `full` will have to decide for itself whether it is one.

## gap — Whether a column can be written is decided by its `readable` flag
Where: src/tools/change.ts:135
Axis: standards and naming
`readable` answers whether a result value can be serialised for `query` and `list_tables`; `answerWrite` and `usableKeys` reuse it for whether a value can be bound. A later change to the readable types would change writes unnoticed, with no write test named for it. Write eligibility needs its own name, even if computed from `readable` today.

## nit — One tool's Refusal sentences use two styles
Where: src/tools/change.ts:50
Axis: standards and naming
Some write Refusals begin "The request was not accepted: …"; `NO_KEY_SENTENCE`, the unwritable-column sentence and `ABOVE_TIER` do not.

## nit — The identifier-quoting helpers are named differently in each Engine
Where: src/engine/mssql.ts:6
Axis: standards and naming
`quoteMssql` and PostgreSQL's `quoteIdentifier` do the same job for `changeStatements`.

## nit — Two imports from `../config.js` in one file
Where: src/tools/change.ts:1
Axis: standards and naming
The neighbouring tool modules import each module once, in path order.

## nit — `ChangeOutcome` holds each row count twice
Where: src/engine/database.ts:138
Axis: standards and naming
`counts[i]` always equals `statements[i].rows`; an Engine filling one but not the other would make the Agent's answer and the Audit record disagree.

## nit — The tier run is "tiers" in some places and "tier" in others
Where: bench/src/tier-command.ts:52
Axis: standards and naming
The script, entry file and report stem are plural; the run kind, run file, modules and types singular, as with `signin` and `sign-in`.

## nit — The settings reference still says only SQL is cut
Where: docs/settings.md:46
Axis: spec and scope
The "Audit record line" row says the longest SQL strings are cut; S-010 cuts input values too, as `writes.md:61` says.

## nit — A usable key must also be readable, which no decision records
Where: src/visibility.ts:64
Axis: spec and scope
The spec counts a key when every column is Visible; the code also requires each to be `readable`. Consistent, but recorded only in a commit message.

## nit — evidence.md cites no visibility report for the tier rounds
Where: docs/security-material/evidence.md:20
Axis: spec and scope
The section says the visibility run is repeated at each tier, but the table cites only the tier and audit reports; the four visibility reports are committed.

Verdict: fail (1 blocker, 8 gaps, 8 nits)

# Round 2

Reviewed: commit 143eb1a against dd0495b and the slice spec, by two new reviewers in fresh context.

Tests: `npm test` → 97 files, 736 passed, 0 failed (the build gate's run on this source). `npx tsc --noEmit` → exit 0.

Round 1's blocker and gaps are resolved as written, each checked against the code and its test. The refusal-sentence and tier/tiers nits are closed by D-200. What remains is below.

## gap — Cutting a wide record to 64 KiB takes seconds of CPU after the change has committed
Where: src/audit.ts:115
Axis: spec and scope
The string-cut loop shortens one string per pass, sorting every string and re-serialising the record each time; a 100-row × 25-column call takes about 2,500 passes before the row-drop loop at line 127 starts. `write_audit_wide_call_stays_within_the_line_cap` took 5,405 ms for its two calls, against 160–350 ms for the file's other tests. `writeAudit` runs after `database.change` has committed. On Workers Free, which the Cloudflare guide allows, a request's CPU limit is milliseconds, so a wide change would commit and the Worker be killed: no Audit record, against R-010, and an error that invites a retry and a duplicate insert. No test bounds the cost.

## gap — "Change tool" is not a term of the domain model, though D-200 says it is
Where: src/tools/change.ts:11
Axis: standards and naming
The rename to `ChangeTool`, `CHANGE_TOOLS`, `validateChange` and `src/tools/change.ts` cites "the domain model's Change tool", but `docs/domain-model.md` has no such entry. There "change" means a schema change (Typed tool, and Permission tier's `full`). The name has spread to `docs/system-spec/data-model.md:159` and `operations.md:60`, while the slice spec still says "write tools". The next slice's schema tools at `full` are changes in the model's own words, so it will have to decide again whether they are change tools.

## gap — The audit comment says a change tool's rows are kept whole
Where: src/audit.ts:62
Axis: standards and naming
Lines 62–63 say the rows "are kept whole … their values are cut only when the record is over the line cap", while lines 123–136 now drop a list's last rows. A reader who trusts the comment assumes every row of a wide call is in the record, the defect round 1 found.

## gap — `sqlStrings` also returns input values
Where: src/audit.ts:109
Axis: standards and naming
It returns the Statements' SQL, the submitted SQL and every string value of the inputs. Anyone who later treats "the SQL strings" apart, re-redacting SQL or cutting it first, will pick up user-supplied values with them.

## gap — The tier run retypes the above-tier sentence
Where: bench/src/tier.ts:30
Axis: standards and naming
`ABOVE_TIER` copies the private sentence at `src/mcp.ts:150`, where the neighbouring bench modules import the Server's sentences from `src`. A change of wording in `src` makes every tier run fail a correct Deployment until someone finds the copy. The tier-to-tools table at lines 13–22 restates `offered` with no note saying it is a deliberate outside reference.

## nit — The spec and the tool description still give the old number rule
Where: src/tools/change.ts:24
Axis: spec and scope; standards and naming
`spec.md:34` and `:99` and the description the Agent reads say a number of more than 15 significant digits must be a string; D-200, `writes.md` and the code limit digits for fractions only.

## nit — An allowed change tool in a batch gets -32600 and no Audit record
Where: src/mcp.ts:224
Axis: spec and scope
A call above the tier in a batch is recorded; an offered `insert_rows` in the same batch is not, though nothing reaches the Database. D-200 does not say these go unrecorded.

## nit — Five comments still say "write tool"
Where: src/engine/database.ts:119
Axis: standards and naming
Also `database.ts:111`, `mssql.ts:452`, `postgres.ts:218` and `audit.ts:62`, describing what covers `delete_rows` too.

## nit — `writable`'s comment claims more than it does
Where: src/visibility.ts:55
Axis: standards and naming
It says a change to what `query` reads cannot change writes unseen, but `writable` returns `readable`, and no test names it.

## nit — The renamed imports are out of order
Where: src/mcp.ts:13
Axis: standards and naming
`./tools/change.js` follows `./tools/query.js` with unsorted names; `bench/src/visibility-probes.ts:3` likewise.

## nit — A literal in place of `CUT`
Where: src/audit.ts:66
Axis: standards and naming
`bound` writes `…[cut]` though `CUT` is defined at line 48.

Verdict: hold (0 blockers, 5 gaps, 6 nits)

# Round 3

Reviewed: commit 854794e against dd0495b and the slice spec, by two new reviewers in fresh context.

Tests: `npm test` → 98 files, 737 passed, 0 failed (the build gate's run on this source). `npx tsc --noEmit` → exit 0.

Round 2's gaps and nits are resolved as written, apart from what the findings below add.

## gap — A batched Tool call whose arguments are not an object crashes the batch, and a call above the tier in it goes unrecorded
Where: src/mcp.ts:168
Axis: spec and scope
`toolCallOf` passes `params.arguments` through unchecked, where `aboveTier` checks it is an object. The batch branch then audits the call, and `changeInputs` throws on a string or a number. A batch of `insert_rows` with `arguments: "abc"`, alone or before a `delete_rows` at `read-write`, answered HTTP 500 with no Audit record, so the call above the tier left no `tier` Refusal. A single request never gets this far, since the SDK's input check answers first. The batch test sends only well-formed arguments.

## gap — The cut is held under 100 ms, where Workers Free allows about 10 ms of CPU
Where: test/write/write-audit-speed.test.ts:32
Axis: spec and scope
`writeAudit` now takes about 14 ms for the widest call and 13–15 ms at the 1 MiB body limit, 6.6 ms with Redaction on. The Cloudflare guide says Workers Free runs the Server, and the project's own account is on it. A 100-row change there can still commit and the Worker be stopped before its Audit record is written, against R-010. No decision sets a CPU budget or limits wide changes on Free.

## gap — The Change tool entry neither rejects nor allows "write tool", and the code still uses it
Where: docs/domain-model.md:143
Axis: standards and naming
Every other `Aliases: none (…)` line says plainly that a name "is not rejected — because …"; this one says "is not used". Meanwhile `WRITE_PAIRS` (`bench/src/visibility-probes.ts:81`), built from `CHANGE_TOOLS`, four test `describe` titles and two test comments still say write tools of all three. The next slice will have to settle again whether the word is banned.

## nit — The Change tool entry and the Typed tool entry disagree on who decides the number of Statements
Where: docs/domain-model.md:144
Axis: standards and naming
Typed tool says the count "is fixed by the tool, not by the Agent"; Change tool says one Statement per row given, and the Agent gives 1 to 100 rows.

## nit — "Schema tool" is used as a name with no entry
Where: docs/domain-model.md:141
Axis: standards and naming
The entry calls the tools at `full` schema tools, a concept the model does not yet define.

## nit — The Change tool entry cites D-200 and has no amendment note
Where: docs/domain-model.md:142
Axis: spec and scope
The entry was added under D-201, and the file records later vocabulary changes at its foot; this one has no note there.

## nit — The tier run's re-export is the only one in bench/src
Where: bench/src/tier.ts:34
Axis: standards and naming
`test/bench/fake-deployment.ts` takes `ABOVE_TIER` from the tier run and `HIDDEN_SENTENCE` from `src`, and `test/bench/tier.test.ts:33` still types the sentence out.

## nit — Two test files import from change.js out of order
Where: test/bench/fake-deployment.ts:12
Axis: standards and naming
Also `test/bench/visibility.test.ts:12`.

Verdict: hold (0 blockers, 3 gaps, 5 nits)

# Round 4

Reviewed: commit a5ef8fb against dd0495b and the slice spec, by two new reviewers in fresh context.

Tests: `npm test` → 100 files, 739 passed, 0 failed (the build gate's run on this source). `npx tsc --noEmit` → exit 0. The reviewers' targeted runs: 11 files, 54 passed, `write.int.test.ts` on Docker PostgreSQL; 9 files, 43 passed.

Round 3's gaps and nits are resolved as written, apart from what the findings below add.

## gap — The Security material still says every change leaves an Audit record, which Workers Free cannot promise
Where: docs/security-material/writes.md:11
Axis: spec and scope
D-202 settles the CPU gap in the documents: above `read-only`, a Cloudflare Deployment needs Workers Paid, or a wide change can be made and the Worker stopped before it is recorded. The guide, `operations.md` and `settings.md` say so, all of them read by the Operator. The Security material does not: `writes.md` says without condition that every call leaves one Audit record, and neither the settings sheet nor the README gives the Security reviewer a line to check the plan, though `README.md:50` names it for retention. A reviewer approving a Cloudflare Deployment at `read-write` has nothing telling them to check it, and on Free an approved Deployment can make changes that leave no record, against R-010.

## nit — Inputs that are not an object are recorded in a batch, but not alone
Where: src/mcp.ts:244
Axis: spec and scope
A single `insert_rows` call with `arguments: "abc"` at `read-write` gets the MCP SDK's -32603 error and leaves no Audit record; in a batch the same call gets a recorded `invalid_input` Refusal, and at `read-only` it is recorded as a `tier` Refusal. D-202 says such a call is "a call with no inputs, in a batch as alone", and `src/tools/change.ts:91` says a bad value is still a Tool call with an Audit record. A later slice relying on D-202 would expect every such call in J-008's audit. Nothing reaches the Database either way.

## nit — The above-tier sentence is still typed out in four test sites
Where: test/deploy/tier-docs.test.ts:66
Axis: standards and naming
Also `test/bench/tiers.mssql.int.test.ts:193`, which already imports `ABOVE_TIER`, and `test/tiers/tiers.test.ts:61` and `:104`. The tier-docs copy costs most: if the Server's wording changes, the Staff guide and the test's copy still agree, and the test passes while the guide quotes a sentence the Server no longer gives.

## nit — The slice spec still says "the write tools"
Where: docs/slices/S-010/spec.md:79
Axis: standards and naming
"…where the write tools work and `delete_rows` is refused" uses the name the domain model now rejects, though D-201 says the spec says Change tool. The lint's check, `\bwrite tool\b`, misses the plural, so nothing will flag it for the next slice. `docs/slices.md:67` has the singular, upstream and already gated.

## nit — `CHANGE_PAIRS` is imported out of order
Where: bench/src/visibility.ts:21
Axis: standards and naming
The rename left it after `TIER_TABLE`, at the end of an otherwise sorted list. No tool enforces the order.

## nit — `argsOf` copies `isObject`
Where: src/mcp.ts:171
Axis: standards and naming
It repeats the plain-object test of `isObject` at `src/tools/change.ts:56`; `bench/src/audit-records.ts:20` has a third. A change to what counts as an inputs object could reach one copy and miss the others.

Verdict: hold (0 blockers, 1 gap, 5 nits)

# Round 5

Reviewed: commit 0b4ace9 against dd0495b and the slice spec, by two new reviewers in fresh context.

Tests: `npm test` → 102 files, 741 passed, 0 failed (the build gate's run on this source). `npx tsc --noEmit` → exit 0. The reviewers' targeted runs: 12 files, 51 passed; 6 files, 14 passed.

Round 4's gap and nits are resolved as written. The spec-and-scope axis found nothing.

## nit — The refusal sentence for inputs that are not an object does not start "The request was not accepted"
Where: src/mcp.ts:151
Axis: standards and naming
`INPUTS_NOT_AN_OBJECT` reads "The Tool call's inputs must be an object naming each input." Every other `invalid_input` sentence starts "The request was not accepted: …", and D-200 let only the spec's three sentences differ. An Agent gets a different shape for the same reason, and a later slice copying the nearest example will not know which form to follow.

## nit — `aboveTier` still types `arguments` as an object, and the batch branch tests for an object inline
Where: src/mcp.ts:159
Axis: standards and naming
`toolCallOf` now reads `params.arguments` as `unknown`, but `aboveTier` casts it to `Record<string, unknown>`, so only `argsOf` keeps it safe. Line 238 tests `message && typeof message === "object"` beside the one `isObject` D-203 says the route uses. Nothing fails today; someone who trusts the type and drops `argsOf` would bring back round 3's crash.

Verdict: pass (0 blockers, 0 gaps, 2 nits)
