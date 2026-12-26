# Review — S-010

Reviewed: commit b1499ed against the slice spec, the diff since dd0495b (bench reports skimmed only against the evidence page). Round 1.
Paths: `src/tools/write.ts` became `src/tools/change.ts` in the fixes (D-200); this round's citations give the new path and line.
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
