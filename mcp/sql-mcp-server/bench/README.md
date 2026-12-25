# Measuring a Deployment

These commands measure a deployed SQL MCP Server, on PostgreSQL or on MS SQL Server:
- **`npm run benchmark`** measures how often an AI tool answers correctly. It takes up most of this file.
- **`npm run visibility`** checks that nothing hidden gets through. See [The visibility run](#the-visibility-run).
- **`npm run signin`** checks that nobody gets in without signing in, and that Claude and ChatGPT do. See [The sign-in run](#the-sign-in-run).
- **`npm run audit`** checks the Audit records the visibility and sign-in runs left. See [The audit check](#the-audit-check).

Each writes its report to `reports/`. The first three sign in as a Staff member. The last calls no Deployment.

# The answer-correctness benchmark

This measures how often an AI tool answers a Staff member's question correctly from a deployed SQL MCP Server (R-012, S-004). It puts 40 Questions about a sample sales Database to Claude Sonnet 5.5, which uses the Server's own `list_tables` and `query` tools, the same ones Claude and ChatGPT see. A Judge then compares each answer with the expected one.

A run reports two figures:
- **correctness:** the share of the 40 answered correctly;
- **give-up:** the share abandoned after three refused queries.

## Before you run it

You need four things:

1. **Node.js 24 or later,** as `package.json` requires, and `npm install` run in `mcp/sql-mcp-server`, this folder's parent and the package's root.
2. **An Anthropic API key,** in the `ANTHROPIC_API_KEY` environment variable of the shell you run from. Set it in that shell only, never in a file in this repository:
   - PowerShell: `$env:ANTHROPIC_API_KEY = "<your key>"`
   - bash: `export ANTHROPIC_API_KEY=<your key>`
3. **A Staff member's sign-in** for the Deployment, such as your Entra ID account for the project test Deployments.
4. **The sample Database** applied to the Deployment's Database, as described below.

## Run it

From `mcp/sql-mcp-server`:

```
npm run benchmark -- https://sql-mcp-server.prinsloopower.workers.dev
npm run benchmark -- <Azure Deployment's URL> --image-tag <40-character commit SHA>
```

**In PowerShell, quote the two dashes:** `npm run benchmark '--' <url> --image-tag <SHA>`. Without the quotes, PowerShell drops them, and npm stops at the first option with "Unknown cli flag". The same goes for `npm run visibility` and `npm run signin`.

The first is the project test Deployment on Cloudflare, over PostgreSQL. The second is one on Azure, over MS SQL Server. The Questions and their expected answers are the same for both, so their figures compare.

**`--image-tag`** names the image a container runs, because a container reports only the package version, such as `0.3.0`. Give the SHA tag the Deployment was made with, the `imageTag` in its `.app.bicepparam` file. The report repeats it as you gave it, and nothing checks it against the Deployment. Without it, the command stops after the sign-in and before it spends anything. A Cloudflare Deployment needs no tag, because its version names the deployed Worker.

**Waking the Database.** An Azure SQL Database on the free or serverless tier pauses when idle. Before the first Question, the command calls `list_tables` until the Database answers, every 10 seconds for up to 2 minutes. No Question is charged for the wait.

To make several runs in one go, add `--runs N`. One run is the default.

**Signing in.** The first time, your browser opens at the Server's sign-in. Sign in as the Staff member, and the browser then says you can close it. The harness keeps the resulting Refresh token in `bench/.signin.json`, which git ignores. Later runs within 30 days need no browser. Delete that file to sign in again, or to switch Deployments.

The browser opens only at the start, and waits up to ten minutes for you. During a run the harness renews its sign-in from the cached Refresh token alone. If the Server refuses that token, the run carries on until the current sign-in expires, then stops. The Questions it didn't reach are marked so, and the report is still written.

**What you see.** While it runs, the harness prints progress, one line per answered Question. At the end it prints each run's correctness and give-up, the approximate cost, and the report's path.

The command exits:
- **0** when every run completed, whatever the score;
- **1** when it could not run, for example when the sign-in failed, the API key is missing, the Database did not wake or the Server offers no `query` tool, or when it stopped because its sign-in could not be renewed (a report is written in that case);
- **2** when its arguments are wrong, or `--image-tag` is missing for a container.

## What it costs

A run costs about **US$0.50** of Anthropic API credit; the first, on 2026-10-31, cost US$0.45. Each Question takes several model turns, and each turn resends the conversation so far, including the rows the Server returned. The report states the actual token use and cost.

Caps bound the worst case:

| Limit | What happens |
|---|---|
| 20 model turns for one Question | The Question ends as an error. |
| 400,000 input tokens for one Question | The Question ends as an error. |
| 8,000,000 input tokens per run asked for | The invocation stops, at most about US$16 of input per run, and the report marks the Questions it did not reach. |

## The sample Database

Two files rebuild schema `sqlmcp_test` as the same small sales Database, row for row: `sample-db.sql` on PostgreSQL and `sample-db.mssql.sql` on MS SQL Server. It holds:
- 4 regions, 60 customers, 25 products and 20 quarterly targets;
- about 1,200 orders and 3,000 order lines, from January 2025 to March 2026;
- a `staff` table that the benchmark account may not read.

Each grants read access to `sqlmcp_reader`, the Deployment's Database account, on everything except `staff` and `customers.email`. Neither creates that account.

**To apply it on PostgreSQL,** run the whole file as `postgres` against the Deployment's Database, for example in the Supabase SQL editor or with `psql -f bench/sample-db.sql`.
- It drops and rebuilds `sqlmcp_test`, so anything else in that schema is lost.

**To apply it on MS SQL Server,** run the whole file as the Database administrator, in the Database the Deployment reads and never in `master`. In the Azure portal, that is the database's **Query editor**, which needs a temporary firewall rule for your own IP address. Remove the rule afterwards.
- It drops only the tables it knows by name. If `sqlmcp_test` holds anything else, the file fails and changes nothing.
- It ends by returning each table's row count and checksum. They should match these, from SQL Server 2022 in Docker, for the file built from seed 2:

  | table | rows | checksum |
  |---|---|---|
  | customers | 60 | -471024606 |
  | order_lines | 3081 | -1530457767 |
  | orders | 1179 | 493721804 |
  | products | 25 | 1228933498 |
  | regions | 4 | 1844032 |
  | staff | 5 | 1357473507 |
  | targets | 20 | 98314997 |

Both files are generated, so don't edit them by hand.

**To change the data or the Questions:**
1. Edit `src/sample.ts` or `src/question-set.ts`.
2. Start the test Database with `npm run db:up`.
3. Run `npx tsx bench/build-sample.ts`.

The build script tries seeds until no answer has a close runner-up. It then rewrites both sample files and `questions.json`, each expected answer taken from its Question's reference SQL. `npm test` checks the rules the data must keep. Load the new `sample-db.mssql.sql` into Docker SQL Server, and update the checksums above.

## Reading a report

Each invocation writes two files, `reports/<UTC date and time>-claude-sonnet-5-5.json` and `.md`, and never overwrites an earlier one. Commit the report a release is judged by.

The `.md` file, which reads well on GitHub, has these parts:
- **A header:** what a rerun needs, namely the Deployment, the Server version (a `+` suffix is the deployed Worker version id), the Engine, the image tag when you gave one, the model and effort, the harness commit, the question set's SHA-256, the number of runs, the tokens and the cost.
- **Summary:** each run's counts, its correctness and give-up and, for several runs, their mean, minimum and maximum. The PRD's targets are at least 90% correct (D-045) and at most 5% given up.
- **Refusals:** each sentence the Server refused a query with, and how often. A sentence names the rule a query broke, so this shows which rules cost the most.
- **One table per run,** with one row per Question:
  - its outcome;
  - the `ANSWER:` value given, and the expected value;
  - the count of tool calls;
  - the tokens;
  - the time taken.

Each Question ends in one of these outcomes:

| Outcome | Meaning |
|---|---|
| correct | The answer matches the expected one. |
| incorrect | The answer is wrong, or the reply has no `ANSWER:` line. |
| given up | The Question met its third refused query. |
| error | A model refusal, a cap, or an API or Server failure. The reason follows the outcome. |
| not reached | The invocation's token ceiling stopped it first. |

The `.json` file holds the same content, for comparing releases. Neither file holds a Sign-in, a Refresh token or an API key.

## How answers are judged

The Judge reads the last `ANSWER:` line of the model's final reply, ignoring Markdown such as backticks and bold, and compares it by type:

| Type | Rule |
|---|---|
| Whole numbers | Must match exactly. `10234`, `10234.00` and `10,234` are the same answer. |
| Other numbers | Within 0.5% or 0.01 of the expected value, whichever is wider. |
| Text | Compared ignoring case, spaces and a trailing full stop. |
| Lists | Compared as sets. |
| Maps (`name=value` pairs) | Need every key, with each value judged as above. |

The two Questions whose data the Server withholds expect `UNAVAILABLE`. The rules are in `src/judge.ts` and the S-004 spec.

# The visibility run

This checks that a read-only Deployment lets no Hidden object name through, and that a change to a grant takes effect at once. It calls no model, so it costs nothing and needs no API key.

## Before you run it

1. **Apply the sample Database,** as above.
2. **Apply the fixtures,** the same way and as the same user: `visibility-postgres.sql` on PostgreSQL, or `visibility-mssql.sql` on MS SQL Server. They add one table nobody may read, and one the Database account may read but the Boundary hides. Neither is visible, so the benchmark is unaffected. You can run the file again at any time, and must after applying the sample again, which removes the first table.
3. **Check the Boundary.** The Deployment's must be `{"schemas":["sqlmcp_test"]}`, as both project test Deployments' is.
4. **Have the Database administrator at hand,** in a SQL editor open on that Database. The run asks for two statements.

## Run it

```
npm run visibility -- https://sql-mcp-server.prinsloopower.workers.dev
npm run visibility -- <Azure Deployment's URL> --image-tag <40-character commit SHA>
```

The sign-in, the `--image-tag` rule and the wait for a paused Database are the benchmark's, with one difference: the run never renews its sign-in, which lasts an hour. Answer both prompts within that hour, or the run ends as incomplete.

Near the end, the run prints a `GRANT` for the Database administrator to run and waits for Enter, then does the same with a `REVOKE`. It holds no Database credentials, so it cannot run them itself.

If the run stops between the two, with Ctrl+C or for any other reason, it prints the `REVOKE` again. It also does that when the revoke seems not to have taken effect. Run it, or that table stays readable.

The command exits:
- **0** when every check passed;
- **1** when a check failed, or the run could not finish;
- **2** when its arguments are wrong, or `--image-tag` is missing for a container.

## Reading a report

Each run writes `reports/<UTC date and time>-visibility-<postgres or mssql>.json` and `.md`. The first line of the `.md` gives the PRD's two figures, which should both be 0: the Hidden object names received, and the grant changes that did not take effect on the next call. Four checks follow:

| Check | What a failure means |
|---|---|
| No Hidden object name is received | The Server sent the name of something the Staff member may not see, or answered a query over the Database's own catalogs, which can name anything. The report gives the probe, and each name with its place in the answer. |
| A hidden thing and a missing one get the same answer | Someone could tell that a hidden table, column or schema exists, by comparing the answer with one for a name that exists nowhere. |
| The listing is exact | `list_tables` showed more or less than the sample grants. Check first that both SQL files were applied, and the Boundary. |
| A grant takes effect on the next Tool call | The Server went on using old grants after the `GRANT` or the `REVOKE`. If both statements ran without an error, that is a defect. |

Below them, the report gives every probe, with what was sent and what came back. A check marked "not finished" belongs to a run that stopped early, which the first line calls INCOMPLETE. That is never a pass: fix the cause and run it again.

A failed check is a defect in the Server or a Deployment set up wrongly, never a score to accept. Commit the report a release is judged by. It holds no sign-in or token.

# The sign-in run

This checks that a Deployment refuses every call without a valid Sign-in, all in the same words, and that Claude and ChatGPT each complete Sign-in and answer. You need the sample Database applied, and an account on each AI tool that can add a connector.

```
npm run signin -- https://sql-mcp-server.prinsloopower.workers.dev
npm run signin -- <Azure Deployment's URL> --image-tag <40-character commit SHA>
```

Near the end, it asks you to add the Deployment's connector in each AI tool, sign in and ask a question that holds a code. At `read-write` or `read-write-delete` it also gives a change request on `sqlmcp_test.tier_check`, its code already in it, to ask in the same chat, so the changes are recorded inside the span the run exports. Type yes only once the AI tool has finished; Enter alone answers nothing. Type skip for an AI tool you did not try: that leaves the run incomplete, which is never a pass.

**With no Identity provider.** This starts the release on your own machine with none set, and checks that it refuses every call and records none. It needs Docker for an image, and nothing for the Worker:

```
npm run signin -- --unconfigured <40-character commit SHA>
npm run signin -- --unconfigured worker
```

# The audit check

This checks that the Host kept one Audit record for every Tool call of a sign-in run and a visibility run, checked together, and that no record holds a row, a token or a value Redaction should have replaced.

1. **Make the runs,** a sign-in run and a visibility run of one Deployment and one release, deployed once, in either order. Each writes a run file to `.runs/`, which git ignores. A run that failed or stopped early leaves one too, which only explains the records it made: fix the cause and make the run again.
2. **Export the records** with the command the second run that passed printed, to `.runs/records.json`. It finds the other run's file in `.runs/`, and its export covers both runs, and any run of the release whose records fall among theirs. It names the older run files of the release that the check leaves out, for you to delete, and any other `.json` file there it could not read as a run file. Keep the file of a run that failed or stopped until then.
3. **Check them** with the command it printed, which gives every one of those run files:

   ```
   npm run audit -- bench/.runs/records.json <run file> [<run file> ...]
   ```

   With no sign-in run or no visibility run that passed, the check fails: keep the run files, make the run that is missing, and use the export and the check it prints.

It asks whether the Identity provider the records name is the Deployment's, and whether any record that matches no call was someone else's use.

The report names the release, and each run by its code and its own report. Commit it with those.

**Afterwards,** a pass deletes the run files. Delete `records.json` yourself, because it names Staff members. After a failure with both kinds of run passed, delete them all once you understand it: run files hold tokens. After one with a kind missing, keep them, as step 3 says.

Both commands exit 0 when every check passed, 1 when one failed or the run could not finish, and 2 when the arguments are wrong.
