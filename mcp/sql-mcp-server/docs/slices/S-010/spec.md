# S-010 — Changing and deleting a record

Delivers: a Staff member on a Deployment raised to read-and-write can ask the Agent, from Claude or ChatGPT, to insert rows into a Visible table or update rows by their key, and at read-write-and-delete also to delete rows by their key, on either Engine. An Operator can raise a Deployment to either tier, and no tool above its Permission tier does anything, whatever the Database account could do.
Traces: J-005, J-008, J-009, R-003, R-005, R-007, R-008, R-010, R-011

## Screens
None (D-046). The AI tool shows the Agent's account of each change. The Server has no page for it.

## Interface

### Tools per Permission tier
`tools/list` gives exactly these. The Agent-written query tool stays SELECT-only at every tier (R-005).

| `PERMISSION_TIER` | tools |
|---|---|
| `read-only`, or unset (D-019) | `list_tables`, `query` |
| `read-write` | those, plus `insert_rows` and `update_rows` |
| `read-write-delete` | those, plus `delete_rows` |
| `full` | exactly as `read-write-delete` (D-170) |

**Any other value** makes every MCP request answer 503 `Deployment misconfigured: PERMISSION_TIER` on both runtimes. Today only the Node adapter reads the setting, and refuses any value above `read-only`. The Worker ignores it. Both now read it the same way, and a value is matched after trimming, exactly, case included.

**A Tool call naming a write or delete tool above the tier** is a Refusal of class `tier`. It sends no Statement and leaves an Audit record. The Agent is told `This Deployment does not allow changes of this kind.` The tool still does not appear in `tools/list`, so no AI tool offers it (D-196). A call naming any other unknown tool is answered by the MCP SDK as today, with no Audit record.

### The three Typed tools
Each takes `request_text`, `schema` and `table`. A table is named by its schema and name, as `list_tables` gives them.

| tool | further inputs | Statement per row |
|---|---|---|
| `insert_rows` | `rows`: 1–100 objects, each mapping column names to values | one `INSERT` naming that row's columns |
| `update_rows` | `rows`: 1–100 objects `{key, set}`. `key` maps every key column to its value, and `set` maps 1 or more columns to new values | one `UPDATE … WHERE` on the key |
| `delete_rows` | `keys`: 1–100 objects, each mapping every key column to its value | one `DELETE … WHERE` on the key |

**Values** are JSON strings, numbers, booleans or `null`. Each is sent as a parameter, and the Database converts it to the column's type (R-004, security.md). No input becomes SQL text. A JSON number must survive the JSON parse exactly: an integer beyond ±(2^53−1), or a fraction with more than 15 significant digits, is refused, and the Agent is told to send it as a string, which the Database converts in the same way (D-196). Identifiers are quoted by the Engine's own rules after the Visibility resolver has found them among the Visible objects.

**A key** is the table's primary key (J-005). It counts only when every column of it is a Visible column. A table with no primary key, or one with a column the Agent cannot see, has no key the tools can use. `update_rows` and `delete_rows` refuse it, saying `This table has no key the tool can use.` The same sentence covers both cases, so it confirms no Hidden column. `list_tables` marks each column of a usable key with `"key": true` (D-196).

**One transaction per Tool call.** The Statements run in order, and commit together. If any one fails, the whole call rolls back, nothing is changed, and the Agent gets the Database error, with no driver text (D-005). A key that matches no row is not an error.

**The answer** names no value read from the Database:
- `insert_rows`: `{"inserted": n}`;
- `update_rows`: `{"updated": n, "not_found": [i, …]}`;
- `delete_rows`: `{"deleted": n, "not_found": [i, …]}`.

`i` is the index of an input whose key matched no row. Nothing reports values before or after the change, or a key the Database generated (D-016, D-196). The Agent finds those with `query`.

**Refusals, before any Statement:**

| case | class | sentence |
|---|---|---|
| a malformed input: missing, the wrong type, an empty object, more than 100 rows, a name over 128 characters, a value that is an object or array, or a number the parse cannot hold exactly | `invalid_input` | which input is wrong and why, naming no Object |
| `schema.table` is not a Visible table, or a column named is not a Visible column of it | `hidden_object` | the same sentence for a Hidden object as for one that does not exist (D-005) |
| a column the catalog marks not `readable`, by its Engine's own list | `invalid_input` | `This column cannot be written through this tool.` |
| `key` names other columns than the usable key's, or no usable key exists | `invalid_input` | the key's columns, which are Visible, or the no-key sentence above |

**What the Database decides.** The Database account's grants cap every tier (D-004). A table the account may read but not change answers a Database error of class `permission`. The Database administrator's constraints, triggers and foreign-key actions run as they would for any other client, as row-level security policies already do (D-083). A cascading delete can reach a table the Agent cannot see. The Security material says so. A Database error naming a constraint or a column gets the class sentence and Visible names only, as today.

### Database account check per tier
MS SQL Server's closed list is per tier, as security.md's "At higher tiers" paragraph gives it (D-171). The check reads the Deployment's tier. Until now, a tier above `read-only` was refused at start-up on MS SQL Server. That refusal goes. PostgreSQL's check is unchanged.

### Audit record
Every Tool call of the three tools leaves one record (R-010):
- `inputs` holds `schema`, `table` and every column name. With Redaction on, every value is `"<redacted>"` (D-028).
- `statements` holds each Statement's parameterised SQL, which carries no value, with the rows it changed and its time.
- `outcome.row_count` is the number of rows changed.

A record over 64 KiB is cut in its longest strings, values included, and `shortened` is set (Q-057, D-196).

On Azure, the log store splits a line over about 16 KB (D-167). A write record with many rows can pass that even with Redaction on, so J-008's searches would miss it there. The operator guide for Azure and the Security material say this of write records as they already do of long queries, and the tier run keeps each call's record under 16 KB so the audit check reads every one. D-167's own fix is not part of this slice.

### The tier run
`npm run tiers -- <origin>`, beside the visibility run in `bench/`. It signs in as the sign-in run does, reads the Deployment's tier from `tools/list`, and checks it against the table above. Then it works through `sqlmcp_test.tier_check`, a table the run owns (D-196):
- it tries every Typed tool, allowed or not, on rows keyed by the run's code;
- it confirms with `query` what changed, and that a call above the tier changed nothing;
- it tries `query` with an `INSERT`, `UPDATE` or `DELETE`, which must be refused at every tier.

Values carry the run's marked literals, so S-009's audit check can find any that reach a record with Redaction on. The report gives the tier, every call and its result, and whether the run passed. Rows it could not delete, at `read-write`, are listed by key, and the next run at `read-write-delete` removes them.

**The tier test matrix** is the tier run at each of the four tiers, against an account granted `SELECT`, `INSERT`, `UPDATE` and `DELETE` on the test tables directly, and nothing wider (security.md). Each tier starts the Server again with the new setting, which is a redeploy. What each Engine should do at each tier is security.md's "At higher tiers" paragraph, and the matrix asserts that paragraph rather than a copy of it. One extra run covers MS SQL Server's narrower grant: `read-write` with an account that holds no `DELETE`, where `insert_rows` and `update_rows` work and `delete_rows` is refused.

### The visibility run
It also calls the three tools against its Hidden schema, table and column fixtures, at every tier. It checks that every answer reads as it would for an Object that does not exist, or, for a tool above the tier, is the `tier` Refusal, which names nothing either. These calls are refused before any Statement, so they need no write grant. In Docker it also adds a foreign key from a Visible table to a Hidden one, and checks that the constraint error names no Hidden object; live, where write grants cover `tier_check` alone, that probe does not run. The tier test matrix runs the visibility run at each of the four tiers, and live it runs at `read-write` and `read-write-delete`.

### Documents
- **Operator guides** (`deploy/azure/operating.md`, `deploy/cloudflare/guide.md`): how to raise and lower the tier, with the grants each tier needs. On MS SQL Server the order is to redeploy before granting, and to revoke before redeploying lower (security.md, Q-052). The current text says `read-only` is the only tier.
- **Staff guide** (`deploy/cloudflare/staff.md`): asking for a change, checking it before and after, and that there is no undo (D-016) and no approval step in the Server (D-032).
- **Security material:** *What can it run* covers the three tools, their tiers and their limits. *What the Agent can see* says that writes reach only Visible objects, but that the Database's own cascades and triggers can reach further. *What is logged* covers the write records, and that on Azure one over about 16 KB is split. The settings sheet's grants SQL also lists `INSERT`, `UPDATE` and `DELETE` grants, and `evidence.md` gives the tier runs.

## Data
No Server store. Each test Database gains `sqlmcp_test.tier_check` (`id` integer primary key, `note` text up to 100 characters, `changed_on` date), with the SQL to make it in `bench/`. `bench/` gains the tier run and its reports. The run's codes and marked literals name nobody.

## Proven by
- **At each tier,** `tools/list` lists exactly the tier's tools on both Engines, `full` included, and an unknown `PERMISSION_TIER` answers 503 on both runtimes.
- **The tier test matrix** passes on each Engine in Docker. No write, delete or create above the tier completes (the PRD's metric, 0), and the run after each raise matches the table above.
- **Each Typed tool, at its tier, on both Engines:**
  - `insert_rows` adds rows, and `update_rows` and `delete_rows` change exactly the rows whose keys they are given;
  - a key that matches no row is listed in `not_found`;
  - a failing row rolls the whole call back.
- **The limits hold at their edges:** 100 rows pass and 101 are refused; a name of 128 characters passes and one of 129 is refused; an integer of 2^53−1 passes, and 2^53, or a fraction of 16 significant digits, is refused, while the same values sent as strings are written exactly.
- **Keys:** `list_tables` marks `"key": true` on the columns of a usable key and on no other column.
- **Hidden objects stay hidden.** A Hidden table or column gets the same Refusal as a missing one, and a table whose key has a Hidden column gets the no-key sentence. The visibility run at each of the four tiers receives no Hidden name on either Engine, and a constraint error from a write names Visible objects only.
- **A write the account has no grant for** answers a Database error of class `permission`, and changes nothing.
- **Above the tier,** a Tool call naming a write or delete tool is a `tier` Refusal with an Audit record, and the Database is never sent a Statement. `query` refuses `INSERT`, `UPDATE` and `DELETE` at every tier.
- **Audit records** of the three tools hold no value with Redaction on, and all of them with it off. Their `statements` hold parameterised SQL with no value in it. A record over 64 KiB is cut to at most 64 KiB, values included, with `shortened` set. Every record the tier runs leave is under 16 KB, and S-009's audit check passes over all of them.
- **The tier run's report** holds no value, token or Staff member's name.
- **MS SQL Server's account check** refuses an account holding `INSERT`, `UPDATE` or `DELETE` beyond its tier, and passes one within it. A Deployment above `read-only` on MS SQL Server now starts.
- **The documents:** the operator guides give each tier's steps and grants, with MS SQL Server's order; the staff guide covers asking for a change and that there is no undo; the Security material covers the three tools and the 16 KB split on Azure; and the settings sheet's grants SQL lists the write grants.
- **Live, on both test Deployments, at `read-write` and then `read-write-delete`,** with write grants on `sqlmcp_test.tier_check` alone: the tier run passes at each, and so does the visibility run. A Staff member asks for an insert, an update and a delete in `tier_check` from Claude and from ChatGPT, and each is made. At `read-write`, a delete asked for is not made. The audit check passes over every record left.

## Out of scope
- Creating a table, Created objects and the Conversation token (D-169); `full` is `read-write-delete` (D-170).
- An approval step in the Server (D-032), and any undo or report of earlier values (D-016).
- Changing rows other than by primary key: no `WHERE` the Agent writes, no unique key other than the primary key, and no table without one.
- Inserting through a view or into a table the account owns, which is never Visible (data-model.md).
- Live runs at `read-only` with write grants, and at `full`. These run in Docker only (D-196).
- J-009's order on MS SQL Server; security.md's order applies until Q-052 is answered.

## Needs before live verification
- The product owner approves raising each test Deployment to `read-write`, then `read-write-delete`, and lowering it afterwards (D-196).
- The Database administrator makes `sqlmcp_test.tier_check` on both test Databases, and grants `INSERT` and `UPDATE` on it, and `DELETE` at `read-write-delete`, on that table alone, so no change from Claude or ChatGPT can reach the benchmark's tables. On MS SQL Server the grants follow each step, in security.md's order; on PostgreSQL the three are granted once and revoked at the end.

## Tasks

### T-001 — Each tier offers exactly its tools, on both runtimes
Verified by: tier_tools_listed_per_tier, tier_full_lists_read_write_delete_tools, tier_unknown_value_answers_503_on_both_runtimes

### T-002 — A call above the tier is a Refusal with an Audit record, and sends nothing
Verified by: tier_call_above_tier_is_refused_and_recorded, tier_call_above_tier_in_a_batch_is_refused_and_recorded, tier_batch_with_inputs_not_an_object_is_refused_and_recorded, tier_call_with_inputs_not_an_object_is_refused_and_recorded, query_refuses_writes_at_every_tier

### T-003 — insert_rows adds rows to a Visible table in one transaction
Verified by: insert_rows_adds_rows_on_postgres, insert_rows_adds_rows_on_mssql, insert_rows_rolls_back_on_any_failure

### T-004 — update_rows and delete_rows change exactly the keyed rows
Verified by: update_rows_changes_keyed_rows_on_postgres, update_rows_changes_keyed_rows_on_mssql, delete_rows_removes_keyed_rows_on_postgres, delete_rows_removes_keyed_rows_on_mssql, keyed_tools_list_keys_not_found

### T-005 — The tools refuse bad inputs and Hidden objects without naming any
Verified by: write_tools_refuse_malformed_inputs, write_tools_limits_hold_at_their_edges, write_tools_refuse_inexact_numbers, write_numbers_sent_as_strings_are_written_exactly_on_postgres, write_numbers_sent_as_strings_are_written_exactly_on_mssql, write_tools_refuse_hidden_table_as_missing, write_tools_refuse_hidden_column_as_missing, keyed_tools_refuse_table_without_usable_key, list_tables_marks_usable_key_columns

### T-006 — Database errors from the Change tools name no Hidden object
Verified by: write_constraint_error_names_no_hidden_object, write_without_grant_is_a_permission_error, write_without_grant_is_a_permission_error_on_mssql

### T-007 — Audit records of the Change tools follow Redaction
Verified by: write_audit_redacts_values, write_audit_keeps_values_when_redaction_off, write_audit_records_parameterised_statements, write_audit_cuts_long_values, write_audit_wide_call_stays_within_the_line_cap, write_audit_wide_call_is_cut_in_milliseconds

### T-008 — MS SQL Server's account check holds each tier to its own list
Verified by: mssql_account_check_per_tier, mssql_write_tier_no_longer_refused_at_start, check_sql_print_refuses_a_value_that_is_no_tier

### T-009 — The tier run and the tier test matrix pass on each Engine in Docker
Verified by: tier_run_fails_any_change_above_tier, tier_run_report_holds_no_value_or_token, tier_run_records_stay_under_16_kb, tier_matrix_passes_on_postgres, tier_matrix_passes_on_mssql

### T-010 — The visibility run probes the Change tools at every tier
Verified by: visibility_run_probes_write_tools, visibility_run_write_probes_at_every_tier

### T-011 — The guides and the Security material cover the write tiers
Verified by: operator_guides_give_tier_steps_and_mssql_order, staff_guide_covers_changes_and_no_undo, security_material_covers_write_tools, security_sheet_grants_sql_lists_write_grants, cloudflare_guide_says_change_tiers_need_workers_paid, security_material_says_change_tiers_need_workers_paid

### T-012 — Both test Deployments pass at the write tiers, from Claude and ChatGPT
Verified by: manual — after the product owner approves each redeploy: with write grants on `sqlmcp_test.tier_check` alone, at `read-write` and then `read-write-delete`, the tier run and the visibility run pass on each test Deployment. The product owner asks Claude and ChatGPT for an insert, an update and a delete in `tier_check`, and each is made. At `read-write`, a delete asked for is not made. The audit check passes over every record. The reports are committed, and the deploy record links each one.

## Critique findings

Gate 1, 2026-12-23, critique in fresh context. Verdict: hold (0 blockers, 5 gaps, 2 nits).

- **gap 1 — no rule for numbers the JSON parse cannot hold exactly.** A `bigint` key past 2^53 given as a JSON number can match a different row, and a decimal past 15 significant digits is stored approximately.
- **gap 2 — write records run into Azure's split of lines over about 16 KB (D-167).** A call with many rows passes 16 KB even with Redaction on, so on Azure J-008's searches miss it and the audit check reports it broken. `azure.md` says only a very long query makes one.
- **gap 3 — the live step's table and grants are not given.** The product owner's changes from Claude and ChatGPT could land on the benchmark's tables.
- **gap 4 — the visibility run covers one write tier.** The PRD counts Hidden object names at every tier.
- **gap 5 — Proven by leaves out the limits' numbers (100 rows, 128 characters, the 64 KiB cut),** and several named tests have no line.
- **nit — "reg\* or composite" is PostgreSQL's case.** MS SQL Server's catalog marks readable types by its own list.
- **nit — "matched exactly"** ignores that settings are trimmed before matching.

Resolved 2026-12-23, as the product owner directed ("yes"): gap 1 by the number rule under Values; gap 2 by the 16 KB paragraph under Audit record and its document and test lines; gap 3 by write grants on `tier_check` alone, live; gap 4 by the visibility run at every tier; gap 5 by the limits line and the added Proven-by lines and tests; both nits as worded. D-196 carries the new choices.