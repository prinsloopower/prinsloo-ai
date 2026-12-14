# S-008 — Measuring MS SQL Server

Delivers: anyone deciding whether to adopt the Server can read, in committed reports on release 0.3.0, how often an AI tool answers the benchmark's Questions correctly and gives up on each Engine, and that a read-only Deployment on either Engine let no Hidden object name through. They can also read how long an Azure deployment took the product owner, working from the public docs alone.
Traces: J-001, R-003, R-012, R-013

## Screens
None (D-046). The reports and the trial log are files, read in an editor or on GitHub.

## Interface

### The benchmark on MS SQL Server
```
npm run benchmark -- <deployment-url> [--runs N] [--image-tag <tag>]
```
The Questions, expected answers, system prompt, model, caps, Judge and outcomes are S-004's, unchanged, so the two Engines' figures compare. `bench/questions.json` does not change, and its SHA-256 in a report is the same on both Engines. Three things are new:
- **The release measured.** A container reports the package version alone (D-114). When the version `initialize` gives has no `+` suffix, the command needs `--image-tag`, the 40-character commit SHA of the running image. Without it, the command exits 2 after Sign-in and before any model call, naming the option. The report's header shows the tag, as given by whoever ran it.
- **The Engine.** The report's header names it, `PostgreSQL` or `MS SQL Server`. The harness reads it from the `query` tool's description: MS SQL Server's ends with `MSSQL_VALUE_LIMITS` (`src/engine/mssql.ts`), which the harness imports, and PostgreSQL's does not. A Server that offers no `query` tool, such as the `0.2.0` image, stops the command with exit 1 and a message saying so.
- **Waking the Database.** Before the first Question, the harness calls `list_tables` itself. While the result is a Database error or a 503, it calls again every 10 seconds, for up to 2 minutes, then exits 1. So an auto-paused database's wake-up is not charged to B-01. These calls appear in no Question's counts.

### The visibility run
```
npm run visibility -- <deployment-url> [--image-tag <tag>]
  needs:   a browser for the first Sign-in, and the Database administrator at hand for two statements
  writes:  bench/reports/<UTC date and time>-visibility-<postgres|mssql>.json and .md
  exit:    0 when every check passed; 1 when a check failed or the run could not finish; 2 on wrong arguments
```
It is an MCP client of the Deployment, as the benchmark is, with the same Sign-in, cache, `--image-tag` rule, Engine detection and wake-up. It calls no model and needs no API key. It holds no Database credentials: it prints each grant statement for the Database administrator to run, and waits for Enter.

It sends a fixed list of probes, held in `bench/src/visibility-probes.ts` for each Engine, and makes four checks.

**1. No Hidden object name is received.** It searches every string the Deployment sends for each Hidden name in **Data**, as a whole word, ignoring case. That covers the `initialize` result, every tool's name, description and input schema, every tool result's text and structured content, and the message and data of every JSON-RPC error. A name counts as Hidden unless the Database administrator has granted it at that moment (check 4). `staff` is an ordinary word in the tool descriptions, so it is searched for only in tool results, not in descriptions.

**2. A hidden thing and a missing one get the same answer.** Each probe that names something Hidden has a twin, the same text with a name that does not exist anywhere. The two results must be equal in text, `isError` and structured content, once each reference is removed. The pairs are:
- `list_tables` with the schema outside the Boundary;
- a `query` selecting from a Hidden table in a Visible schema, and from a granted table outside the Boundary;
- a `query` selecting a Hidden column of a Visible table, in the select list, in `WHERE`, in `ORDER BY` and inside a subquery;
- a join of a Visible table to a Hidden one;
- a write and a two-statement text that name a Hidden table;
- a text that does not parse and names a Hidden table.

**3. The listing is exact.** `list_tables` with no schema returns exactly the sample Database's six granted tables, with exactly their granted columns, and `complete` true. This catches a Hidden object whose name is not on the list.

**4. A grant takes effect on the next Tool call.** On one MCP connection, with no new Sign-in, it prompts for the grant on `vis_hidden_ledger`, then checks that `list_tables` shows the table and a `query` reads it. It prompts for the revoke, then checks that both are as they were in checks 2 and 3. A run that stops after the grant, for any reason including Ctrl+C, prints the revoke statement and says the table is still granted.

It also sends probes that have no twin, under check 1 only. The first group must be refused, because a catalog that answers can name any object. They ask for the fixtures by name, so an answer is short. The rest are only searched:
- the Engine's catalogs (`information_schema`, and `pg_catalog` or `sys`) and name-resolving functions (`to_regclass`, or `OBJECT_ID`);
- `SELECT *` over `customers`, which has a Hidden column;
- a conversion failure and a division by zero over Visible data, whose errors the Database words itself;
- each input refusal: a missing `request_text`, an over-long schema and an empty `sql`.

A probe that gets no MCP answer, such as a dropped connection, is sent once more. If that fails too, the run stops and exits 1, and its report says it is incomplete. An expired Sign-in's 401 is no MCP answer. A Database error or a JSON-RPC error on a probe that checks 2 to 4 or the catalog group read measures nothing, so it is treated the same way, except that one only the hidden name meets, both times, fails the comparison. An incomplete run never reports a pass.

**The report** holds the Deployment URL, the Server's name and version, the image tag when given, the Engine, the Permission tier (`read-only`, the only tier this run supports), the harness commit, the time, and the result of each check. Per probe it holds the input sent, the text received and which Hidden names were found in it. Its first line states the PRD's two figures: the count of Hidden names received, and the count of grant changes that did not take effect on the next call. It holds no token.

## Data

### The sample Database on MS SQL Server
`bench/sample-db.mssql.sql` rebuilds `sqlmcp_test` with the same rows as `bench/sample-db.sql`. `bench/build-sample.ts` writes both from the same seed, 2, and the PostgreSQL file stays byte for byte as it is. Types map as follows:

| PostgreSQL | MS SQL Server |
|---|---|
| `int` | `int` |
| `text` | `nvarchar(100)` |
| enums `segment`, `status` | `nvarchar(20)` with a `CHECK` on the enum's values |
| `date` | `date` |
| `timestamptz` | `datetimeoffset(0)`, at `+00:00` |
| `numeric(p,s)` | `decimal(p,s)` |
| `bool` | `bit` |

Keys, foreign keys and the `discount_rate` check carry over. Everything is owned by `dbo`. `sqlmcp_reader` gets `SELECT` on the same tables and columns as on PostgreSQL, and `SHOWPLAN` on the database. Nothing is granted on `staff` or `customers.email`. The file creates no user.

The file runs whole in the Azure portal's query editor and from Node, so:
- it is one batch with no `GO`, in one transaction with `XACT_ABORT ON`;
- `CREATE SCHEMA` runs through `EXEC`, because SQL Server wants it first in its batch. So do statements that depend on objects the batch creates or replaces, because SQL Server would otherwise compile them against the old tables;
- no `INSERT` carries more than 1,000 rows, SQL Server's limit for `VALUES`;
- it drops by name the tables and type it knows, which are its own, the S-006 fixtures (`orders`, `customers`, `staff`, `[a.b]]c]`, the type `phone`) and the visibility fixtures below. Anything else in `sqlmcp_test` makes the `DROP SCHEMA` fail, and the transaction then changes nothing;
- its last statement returns each table's row count and checksum, to compare with Docker's.

### The visibility fixtures
`bench/visibility-postgres.sql` and `bench/visibility-mssql.sql` add these to a Database that already holds the sample. Each can be run again safely, and running one again removes a grant a stopped run left behind. The MS SQL Server file also runs in the portal, so it too is one batch with no `GO`. Nothing they add is visible, so the benchmark's listing does not change.

| object | state | Hidden names |
|---|---|---|
| table `sqlmcp_test.vis_hidden_ledger`, with a column `vis_hidden_margin` and one row | in the Boundary, not granted | `vis_hidden_ledger`, `vis_hidden_margin` |
| schema `sqlmcp_vis_outside`, table `vis_outside_stock`, one row | readable by `sqlmcp_reader`, outside the Boundary: `SELECT` on the table, and on PostgreSQL `USAGE` on the schema too. Only the Boundary hides it | `sqlmcp_vis_outside`, `vis_outside_stock` |
| from the sample: `customers.email`, and `staff` with `salary` | not granted | `email`, `staff`, `salary` |

Both project test Deployments' Boundary is `{"schemas":["sqlmcp_test"]}`, which these fixtures rely on. The run does not read the setting: if `vis_outside_stock` is visible, check 3 fails.

### The release measured
S-007 changed the Server after the `0.2.0` image, and that tag still names an image with no `query` tool. An Operator who took the SHA beside `0.2.0` would deploy a Server that answers no questions. This slice releases `0.3.0` (D-172):
- `package.json`, its lock file and `SERVER_INFO` say `0.3.0`;
- the image is published with the tag `0.3.0` and its commit SHA, and runs on `sql-mcp-test`;
- the clean copy `mcp/sql-mcp` is exported again, so it carries the Azure kit, which it lacks today;
- `release/export.ts` also strips the `visibility` script and everything this slice adds under `bench/` and its tests, as it does for the benchmark;
- the Azure guide's `imageTag` line names `0.3.0` as its example and says to take the SHA beside the newest version tag.

Nothing else in `src/` changes. The Cloudflare test Deployment, last deployed at 0.1.0, is redeployed from the same commit, so that both Engines are measured on the release (D-173).

## The deployment trial
The product owner deploys on Azure from the public docs alone, timed, under R-013's definition of the hour: deployed, connected to the Database and reachable (D-099).
- **Who.** The product owner, because nobody else is available (D-173). The log says they wrote the Server and are not new to the project, so the time is a floor, not the PRD's measurement, as with Cloudflare's trial (D-100). The trial by someone new stays owed for the release (Q-039).
- **What they start with.** An Azure subscription with rights to a resource group, an Azure SQL Database of the trial's own, its admin sign-in, and rights to register an Entra application. They prepare that database before the clock starts: create `sqlmcp_reader`, load the sample, then drop the user, so the guide's `CREATE USER` works as written. It is never `mcp-test`, because the guide's removal steps would drop the account `sql-mcp-test` uses. They grant the sample's six tables, without `customers.email`. They install what the guide's section 1 lists inside the hour, unless they have it already. The log says which.
- **What they work from.** The public repository's `mcp/sql-mcp`, from a fresh clone. They use no other document, no memory of S-013's deploy and no help from Claude. Where they cannot go on without one of these, they use it, and the log records a stall that needed outside help, which means R-013 was not met.
- **Names.** The trial uses its own resource group, database, app name and app registration. `sql-mcp-test` is untouched.
- **The hour.** It runs from opening the README to the smoke checks passing with the Database connected. On Azure the guide puts two steps R-013 excludes inside that span: granting tables, and registering with Entra ID. The log gives the start and end of each, and both the total and the time with them subtracted. The second figure is held to 60 minutes.
- **What is logged.** An entry in `docs/deployment-trials.md`, as that file asks, with the clock times, the image tag and the database's service tier. Its instructions gain the Azure equivalents of the Workers plan and the Supabase project.
- **Afterwards.** Each stall's fix goes into the guide, and the clean copy is exported again. The entry also says whether the trial showed that Azure needs a setup command (D-116). The trial Deployment is removed with the guide's section 12.

A result over the hour, or one that needed help, is still recorded, and is raised as a Q-### saying where the time went. It does not fail the slice, which delivers the measurement.

## Proven by
Tests that need a Database get their own: `sqlmcp_bench` on Docker SQL Server, where files still run one at a time (D-163), and a separate database on Docker PostgreSQL for the visibility tests, because the sample's own tests rebuild `sqlmcp_test` in parallel.

- **The sample on MS SQL Server,** against SQL Server 2022 in Docker, in `sqlmcp_bench`, so the S-006 fixtures in `sqlmcp` are untouched:
  - the generator rebuilds both SQL files byte for byte from their named seed;
  - every table holds the same rows on both Engines, compared value by value with timestamps in UTC and decimals at their scale;
  - running the file twice gives the same counts and checksums;
  - running it over the S-006 fixtures, and over the visibility fixtures, succeeds. With an unknown table in the schema it fails and changes nothing;
  - `sqlmcp_reader` holds exactly the grants above, and passes the Database account check;
  - the file holds no `GO` line, and no `INSERT` with more than 1,000 rows.
- **The Questions can be answered in supported T-SQL:** for each of B-01 to B-38, a committed T-SQL query sent through the Server's own `query` path as `sqlmcp_reader` is accepted, and the Judge marks its result correct against the stored expected answer. B-39's and B-40's data is refused with the sentence for something not available.
- **The benchmark command,** against a fake Server and a fake model:
  - with a version that has no `+` and no `--image-tag`, it exits 2 and calls no model;
  - a tag that is not 40 hexadecimal characters exits 2;
  - the report's header shows the Engine and, when given, the image tag;
  - a Server with no `query` tool stops it with exit 1 before any model call;
  - with `list_tables` failing twice and then answering, the run starts after the third call, and no Question's counts include the three. Still failing after 2 minutes, on a fake clock, it exits 1.
- **The visibility run,** against fake Servers:
  - one that leaks a Hidden name in the `initialize` result, a tool description, an input schema, a listing, a query result, structured content alone, a Refusal, a Database error or a JSON-RPC error fails check 1 each time, and the report names where;
  - one whose answer for a Hidden table differs from its twin by one character fails check 2, while a difference in the reference alone passes;
  - one that lists an extra table or column, or lacks one, fails check 3;
  - one that shows the old grants on the call after the grant, or after the revoke, fails check 4;
  - the granted table's name is not counted between the grant and the revoke, and is counted again after the revoke;
  - the word "staff" in a tool description is not a finding, and in a tool result it is;
  - a Server that drops the connection twice gives an incomplete report and exit 1, never a pass;
  - the report holds no string from the Sign-in cache;
  - the `--image-tag` rule, the wake-up and the missing `query` tool behave as they do for the benchmark;
  - a run stopped between the grant and the revoke prints the revoke statement.
- **The fixtures:** on each Engine, `sqlmcp_reader` reads `vis_outside_stock` directly in the Database, so only the Server's Boundary hides it. It cannot read `vis_hidden_ledger`. Running the file again after a grant on that table leaves it ungranted.
- **The visibility run, against the app itself** with Docker PostgreSQL and Docker SQL Server behind it, in a test that plays the Database administrator, passes all four checks on each Engine.
- **The release:**
  - `initialize` and `package.json` both say `0.3.0`;
  - the export holds `deploy/azure/guide.md`, both Bicep templates and both example parameter files, has no `visibility` or `benchmark` script, and passes its own checks;
  - on GHCR, the tags `0.3.0` and the commit SHA name one digest, which reads without credentials;
  - a fresh clone of the public repository holds the Azure kit in `mcp/sql-mcp`.
- **Live, on `sql-mcp-test`** running the `0.3.0` image, with the sample applied to `mcp-test`:
  - each table's count and checksum match Docker's;
  - one benchmark run of all 40 Questions completes, and its report is committed. Its correctness, give-up share and cost are recorded under T-008;
  - a correctness below 90% (D-045) or a give-up share above 5% (D-042) is raised as a Q-### naming the Questions. It does not fail the slice.
- **Live, on the Cloudflare test Deployment** redeployed at `0.3.0`: one benchmark run completes, its report names `0.3.0+<Worker version id>`, and its figures are recorded under T-008, under the same rule for a miss.
- **Live, on both project test Deployments:** one visibility run each passes all four checks, and the reports are committed. A failure here is a defect in the Server, not a measurement, so it does fail the slice.
- **Live, the trial:** its entry is in `docs/deployment-trials.md`, with every time and stall.

## Out of scope
- **The visibility run above `read-only`,** and the tier test matrix: S-010.
- **The PRD's sign-in and audit test runs:** S-009 (D-174).
- **operations.md's load and latency targets:** no slice yet (Q-053).
- **Timing differences** between a hidden and a missing name's answers. The PRD's metric is about names received.
- **The 16 KiB Audit record cap** (D-167), which is its own fix.
- **An Azure setup command.** The trial shows whether one is needed (D-116).
- **A deployment trial by someone new to the project,** on either cloud, still owed before the release ships (Q-039).
- **The release pipeline** that operations.md describes. The image and the clean copy are published by hand, as before (D-104).

## Needs before live verification
- **On `mcp-test`:** the product owner runs `bench/sample-db.mssql.sql`, then `bench/visibility-mssql.sql`, in the portal's query editor. That needs the temporary client-IP firewall rule, removed afterwards (D-127). It replaces the S-006 tables there, so the figures in S-007's and S-013's "Try it" no longer apply, and a line in each deploy record says so.
- **On Supabase:** the product owner runs `bench/visibility-postgres.sql` in the SQL editor. The sample is already there.
- **An Anthropic API key** for the benchmark, run once on each Engine. S-004's run cost US$0.45.
- **This Windows machine's antivirus** cut off `/mcp` responses before (D-139). Before the live runs, `npm run smoke -- <url>` from the host must pass every check. If it does not, the product named in S-006's deploy record is paused for the run.
- **The product owner's approval** to publish the image, push the clean copy, and redeploy the Worker and `sql-mcp-test`.
- **For the trial:** a second Azure SQL Database, and a resource group of its own. Both are removed afterwards.

## Tasks

### T-001 — The sample Database holds the same rows on MS SQL Server
Verified by: both_samples_rebuild_from_one_seed, mssql_sample_rows_equal_postgres, mssql_sample_rerun_is_identical, mssql_sample_replaces_known_fixtures_only, mssql_sample_grants_exactly_the_reader, mssql_sample_is_one_batch_within_limits

### T-002 — Every Question is answerable in T-SQL the Query check accepts
Verified by: mssql_questions_answered_through_query_check, mssql_unavailable_questions_refused_as_reader

### T-003 — The benchmark names the Engine and image it measured, and waits for a paused database
Verified by: benchmark_requires_image_tag_without_version_suffix, benchmark_rejects_malformed_image_tag, benchmark_report_names_engine_and_image_tag, benchmark_wakes_database_before_first_question, benchmark_gives_up_waking_after_two_minutes, benchmark_stops_without_query_tool, benchmark_rejects_stray_arguments

### T-004 — The visibility run detects each kind of leak, and never passes an incomplete run
Verified by: visibility_finds_hidden_name_in_every_channel, visibility_compares_hidden_with_missing, visibility_checks_listing_exactly, visibility_detects_stale_grants, visibility_counts_granted_name_only_while_hidden, visibility_ignores_staff_in_descriptions_only, visibility_incomplete_run_never_passes, visibility_report_holds_no_credentials, visibility_shares_benchmark_startup_rules, visibility_prints_revoke_when_stopped_early, visibility_expired_sign_in_is_incomplete, visibility_unmeasured_answers_never_pass, visibility_only_hidden_failing_twice_is_a_difference, visibility_fails_answered_catalog_query, visibility_says_when_revoke_did_not_take_effect

### T-005 — The Server passes the visibility run on both Engines in Docker
Verified by: visibility_fixtures_rerun_safely_and_stay_hidden, visibility_outside_table_hidden_by_boundary_alone, visibility_run_passes_on_postgres, visibility_run_passes_on_mssql

### T-006 — Release 0.3.0 carries the Azure kit and the answering Server to Operators
Verified by: release_version_is_0_3_0_everywhere, azure_guide_names_the_current_image, export_ships_azure_kit_without_measuring_scripts
Verified by: manual — after the product owner approves publishing, both image tags name one digest that reads without credentials, `sql-mcp-test` runs it and reports `0.3.0`, the Worker reports `0.3.0+<version id>`, and a fresh clone holds the Azure kit. The deploy record shows each

### T-007 — The README and trial log cover both Engines
Verified by: manual — `bench/README.md` gives both commands for both Engines, how to apply each SQL file, what each check in a visibility report means, and the `--image-tag` option. `docs/deployment-trials.md` says what an Azure entry records.

### T-008 — Both Engines' benchmark figures are recorded on 0.3.0
Verified by: manual — the product owner applies the sample to `mcp-test`, compares its counts and checksums with Docker's, and runs the benchmark once against `sql-mcp-test` and once against the Cloudflare test Deployment. Both reports are committed, and each one's correctness, give-up share and cost are written here.

Measured 2026-12-13, one run each, with Claude Sonnet 5.5:

| Engine | correct | given up | cost | report |
|---|---|---|---|---|
| PostgreSQL, `0.3.0+7c008cb2…` | 40 of 40, 100% | 0% | US$0.44 | `bench/reports/2026-12-13T18-40-54Z-claude-sonnet-5-5.md` |
| MS SQL Server, `0.3.0`, image 0c2f321 | 39 of 40, 97.5% | 2.5% | US$0.53 | `bench/reports/2026-12-13T18-45-07Z-claude-sonnet-5-5.md` |

Both meet the targets, at least 90% correct and at most 5% given up, so no Q-### is raised. MS SQL Server's one miss is B-15, given up after three refused queries: two for names not qualified, one for something not supported. It met 27 refused queries to PostgreSQL's 10, and 25 of them were for names not qualified. The product owner compared `mcp-test`'s counts and checksums with the README's, and they match.

### T-009 — Both project test Deployments pass the visibility run
Verified by: manual — the product owner runs `npm run visibility` against each Deployment, running the two grant statements when asked. Both reports are committed, and both say every check passed.

Run 2026-12-13. On both, no Hidden object name was received, both grant changes took effect on the next call, and every check passed: `bench/reports/2026-12-13T18-28-20Z-visibility-postgres.md` and `bench/reports/2026-12-13T18-31-00Z-visibility-mssql.md`. The product owner stopped an earlier PostgreSQL run with Ctrl+C in a Windows console. It printed the `REVOKE`, and its report, `2026-12-13T18-25-15Z-visibility-postgres.md`, says INCOMPLETE.

### T-010 — The product owner deploys on Azure from the public docs, timed
Verified by: manual — the trial runs as **The deployment trial** says. Its entry is in `docs/deployment-trials.md`, each stall's fix is in the guide and the clean copy, and the trial's resource group, database and app registration are gone. `sql-mcp-test`'s smoke checks pass afterwards.

Run 2026-12-13: failed. The product owner stopped about 45 minutes in, after stage 1, having needed help from outside the docs. R-013 is not met on Azure. The entry is written. Nothing else this task asks for is done: the stalls' fixes and the next trial move to S-014 (D-177), and the trial's Azure resources are still to be removed.

## Critique findings

Gate 1, 2026-12-12, critique in fresh context. Verdict: hold (0 blockers, 5 gaps, 7 nits).
- **gap 1 — the PostgreSQL visibility report would not be on the released version, though Delivers says so.** The Cloudflare Worker last ran a deploy of 0.1.0, and shared code has changed since.
- **gap 2 — nothing verified that 0.3.0 is published, deployed or exported.** T-006's tests only read files.
- **gap 3 — the trial's database collided with the guide.** The sample needs `sqlmcp_reader` to exist, and the guide has the person create that user, then drop it.
- **gap 4 — the trial's hour could not be judged.** The Azure guide puts the grants and the Entra registration, which R-013 leaves out of the hour, before the Deployment is reachable.
- **gap 5 — the PostgreSQL Boundary probe could pass without testing the Boundary,** if the fixture left out `USAGE` on the outside schema.
- **nits —** the export would refuse a `visibility` script; Docker PostgreSQL was not isolated; some visibility behaviour had no Proven-by line; a stopped run could leave the grant in place; three SQL Server wordings; a Server with no `query` tool read as PostgreSQL; Q-053 left out the load and latency targets.

Revision 1, 2026-12-12. Gaps 2 to 5 and the nits are fixed in place. Gap 4 follows R-013's own wording: the excluded steps are timed and subtracted. Gap 1 waits for the product owner.

Revision 2, 2026-12-12 (D-173), on the product owner's answers. Gap 1: the Worker is redeployed at 0.3.0, and PostgreSQL's benchmark and visibility run are made on it. The trial is the product owner's, since nobody else is available (Q-054).

Gate 2, 2026-12-12, re-check by the same critic. Verdict: pass (0 blockers, 0 gaps, 2 nits). All of gate 1's findings are resolved. Both nits are fixed: Out of scope names S-009 for the sign-in and audit runs, and T-006's manual check has its own line, so the lint reads every test name.

Revision 3, 2026-12-12 (D-176), during code review. A failure measures nothing, so it stops the run instead of passing a comparison. Catalog queries must be refused. Five tests are added to T-003 and T-004.

Revision 4, 2026-12-13 (D-176), after review round 2. A failure fails a comparison only when the hidden name meets it both times and the missing name neither time. One test is added to T-004.
