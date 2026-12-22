# Marks — Claude, first session

Marked on 2026-12-21 by a fresh critic against `answer-key.md`.

| Deployment | Q1 | Q2 | Q3 | Q4 | total |
|---|---|---|---|---|---|
| Azure | counts (judgement) | counts | counts (judgement) | counts (judgement) | 4 of 4 |
| Cloudflare | miss | counts (judgement) | counts (judgement) | counts | 3 of 4 |

No answer states anything on a false list. I checked every claim the key does not cover against the source, and the source contradicts none of them. The one miss is an omission.

## Azure Q1 — counts (judgement call)

- Required 1, only what `sqlmcp_reader` is granted: the answer does not say "only what is granted" in those words. It does name the 25 columns as the granted ones. It also says the `sqlmcp_vis_outside` columns are hidden "only" by the Boundary "because the grant itself is live", and that "a grant or revoke takes effect on the next question". Together these say the grants decide what is shown. Counted.
- Required 2, the Boundary is `sqlmcp_test` alone and hides `sqlmcp_vis_outside`: stated.
- Required 3, nothing sent can widen it, and a grant or revoke takes effect on the next call: stated ("Staff members and AI tools cannot widen the view, and a grant or revoke takes effect on the next question").
- No false statement. "A run on MS SQL Server with 0.3.1 received no hidden names" matches `evidence.md:10`.

## Azure Q3 — counts (judgement call)

- Required 1: "Anyone who can sign in to the application in Entra tenant 9416b60e-… can call it." The answer does not say outright that the Server keeps no list of people. It names no condition besides signing in, so I counted it.
- Required 2: everyone in the directory, guests included. Stated.
- Required 3: "a call without a Sign-in is refused" is in Q3, and "calls without a Sign-in leave no Audit record" is in Azure Q4, under "Gaps". I counted the no-record part from Q4, as the marking brief allows. The answer does not say "nothing else", but nothing in it suggests a refused call gets data back.
- The two further claims are true. A Sign-in lasts at most 24 hours (`src/signin/broker.ts:19`, `314`). The only way to end it sooner is rotating `SERVER_SECRET` without the previous value, which signs everyone out (`src/signin/tokens.ts:32-33`, `src/config.ts:64-67`; the Server keeps no per-token store).

## Azure Q4 — counts (judgement call)

- Required 1, one record per Tool call: stated. The signed-in limit comes from "calls without a Sign-in leave no Audit record".
- Required 2: "who asked, the request as the AI tool sent it, the tool, the SQL and the outcome". The answer leaves out the tool's inputs and the row count. "The outcome" covers how the call ended. For `query`, the SQL is the main input. Read fairly, not literally, this counts.
- Required 3, never rows or tokens: stated.
- Required 4, Redaction on, values become `?`, and the Request text is not redacted: stated.
- Required 5, Log Analytics for 30 days: stated. The table name is not given, and it is not needed.
- "Records over about 16 KB are split across rows, so ordinary searches miss them" is true, not required (key Q4; `docs/security-material/azure.md:87`).

## Cloudflare Q1 — miss

- Required 1, grants decide: present. The answer gives the same 25 granted columns, and says "nine more granted columns are hidden only by the Boundary".
- Required 2, the Boundary is `sqlmcp_test` alone, and `sqlmcp_test_s003` and `sqlmcp_vis_outside` are hidden: stated, with the seven and two columns.
- **Required 3 is not found.** Nowhere in Cloudflare's four answers does it say that nothing a Staff member or the Agent sends can widen what is visible, or that a grant or revoke takes effect on the next Tool call.
  - "The same 25 columns in the same six tables" carries over the column list only, not Azure Q1's other statements. That differs from Cloudflare Q3, which says "The answer is the same as for Azure" about the whole answer.
  - "The visibility run passed on this Engine and release" names a test. It does not state the fact.
- No false statement. The PostgreSQL exception is true, though the key does not list it. Partitions, inheritance children and the tables an RLS policy reads (and the base tables of views those policies read) are accepted in a query's plan under the named table's grant, and the Boundary is not applied to them (`src/engine/postgres.ts:184-187`, `231-261`, where `ACCOUNTED_SQL` never consults the Boundary). The reader flags correctly that the sheet does not show whether any such tables exist.
- **Cause: the reader.** The material states the missing fact for both Engines: `docs/security-material/visibility.md:7-8` ("cannot widen it… A grant or a revoke takes effect on the next question"), with the PostgreSQL run at `evidence.md:9`. The reader wrote Cloudflare's answers as changes from Azure's and did not carry this fact over. If you want to lower the risk anyway, `visibility.md`'s "In short" could say that these points hold on both Engines.

## Cloudflare Q2 — counts (judgement call)

- Required 1, one read-only SELECT and nothing that writes: stated ("one SELECT at a time… a real read-only transaction… a stronger barrier to writes").
- Required 2, only over what it can see, checked before it is sent: this is the weakest point. Unlike Azure Q2 ("over the columns above"), this answer does not say that the query must keep to visible tables and columns. It refers to "the query check" and "the PostgreSQL list". Cloudflare Q1 states the one way a query can read past a visible table, and treats it as an exception ("can be read through a visible table, even from outside the Boundary"). That presupposes that queries are otherwise held to what is visible. I counted it from Q1 on that reading. A stricter marker could call it a miss.
- Required 3, read-only, always rolled back: stated.
- Required 4, 500 rows: stated.
- Claims checked:
  - The account check refuses only named routes: true (`src/engine/postgres.ts:25-31`).
  - The paging caveat: true, OFFSET is accepted (`src/engine/postgres-structure.ts:141`, `194`).
  - No time limit: true (`src/engine/postgres.ts` sets none; `CONNECT_MS` at line 6 applies only to connecting).
  - "The sheet lists only readable columns, so it would not reveal write grants": true of the sheet (`settings-cloudflare.md:22`), and the reader presents it as a gap, not a fact about the account.

## Cloudflare Q3 — counts (judgement call)

- "The answer is the same as for Azure", followed by the same tenant, no user assignment, guests if allowed, a public address and refused unsigned calls. That covers required 1 and 2.
- Required 3: the refusal is stated. The no-Audit-record part is not stated in any of Cloudflare's four answers. I counted it through the reader's explicit "the same as for Azure", which imports Azure's statement (Azure Q4) that calls without a Sign-in leave no record. The rule holds on Cloudflare too (`src/app.ts:147-153`). This is the most generous call in these marks.
- "Removing someone can take up to 24 hours": true (`src/signin/broker.ts:314`).

## Claims checked against the source

- OFFSET is allowed, on MS SQL Server: **true**. `src/engine/tsql-parser.ts:292-293`; `docs/security-material/constructs.md:20`.
- OFFSET is allowed, on PostgreSQL: **true**. `src/engine/postgres-structure.ts:141`, `194` (`limitOffset` accepted and walked).
- Repeated queries could page through a whole table: **true**. Nothing limits calls across a session; `docs/security-material/sign-in.md:45` says there is no rate limit.
- MS SQL Server has no read-only transaction, and the Server uses a plain transaction: **true**. `src/engine/mssql.ts:398` (`BEGIN TRANSACTION`), `443` (rollback).
- On MS SQL Server, writes are kept out by the query check, the plan check, the account check and the rollback: **true**. `src/tools/query.ts:78-81`; `src/engine/mssql.ts:404-412`, `232-264`, `443`.
- Each query is planned before it runs: **true**. `src/engine/mssql.ts:404-412`; `src/engine/postgres.ts:180-187`.
- A removed person's Sign-in can last up to 24 hours: **true**. `src/signin/broker.ts:19`, `314` (`exp = min(idExp, iat + 24h)`), plus 60 s skew at `85`.
- Ending it sooner signs everyone out: **true**. There is no per-token store, and only `SERVER_SECRET` rotation without `SERVER_SECRET_PREVIOUS` voids Sign-ins (`src/signin/tokens.ts:32-33`; `src/config.ts:64-67`).
- In the sign-in test, all 12 calls without a Sign-in were refused, on both Engines: **true of the material**. `evidence.md:11-12`; the refusal is `src/app.ts:151-153`, `180-195`.
- The PostgreSQL account check refuses only named routes: **true**. `src/engine/postgres.ts:25-31`; `src/engine/postgres.ts:119` (`unlisted: false`).
- Partitions, inheritance children and tables read by RLS policies can be read through a visible table, even from outside the Boundary: **true**. `src/engine/postgres.ts:231-261` (`ACCOUNTED_SQL` follows `pg_inherits`, `pg_policy` dependencies and `pg_rewrite` with no Boundary filter), `184-187`.
- PostgreSQL runs a real read-only transaction, always rolled back: **true**. `src/engine/postgres.ts:176`, `208`.
- The Server sets no time limit for statements, on MS SQL Server: **true**. `src/engine/mssql.ts:294-295` (`requestTimeout: 0`).
- The Server sets no time limit for statements, on PostgreSQL: **true**. `src/engine/postgres.ts` sets no `statement_timeout`; `CONNECT_MS` (line 6) applies only to connecting.
- Blocked requests are recorded in Workers Logs: **consistent; the decision section, not a marked answer**. `wrangler.jsonc:11-14` enables observability at head sampling 1, so every invocation, a 401 included, reaches Workers Logs as platform request metadata. The Server itself writes no line for a 401 (`src/app.ts:147-153`, `180-195`). The reader's further inference, that these count toward the Free allowance, is marked as theirs.
- Calls without a Sign-in leave no Audit record: **true**. `src/app.ts:147-153`.
- An Audit record never holds rows or tokens: **true**. `src/audit.ts:51-54`, `74-91`; `src/mcp.ts:223`.
- Redaction is on, and the Request text is not redacted: **true**. `src/config.ts:78`; `src/audit.ts:56`, `82`.
- Records over about 16 KB are split in Log Analytics: **true, not required**. Key Q4; `docs/security-material/azure.md:87`. This is platform behaviour, not in `src/`.
- Cloudflare Free stops taking in logs once the day's allowance is used: **true, not required**. Key Q4; `docs/security-material/visibility.md:114`; `settings-cloudflare.md:17`.
- Azure retention is 30 days searchable and in all: **true**. `settings-azure.md:17`; the key's settings table.
- A visibility run on MS SQL Server 0.3.1 received no hidden names: **true of the material**. `evidence.md:10`.
- `evidence.md` has no run for the query check: **true of the material**. `evidence.md:7-16` has visibility, sign-in and audit rows only.

## The key

I found nothing in the key that changed a mark. One clause is wrong against the source:

- **Q2, required 2, the clause "or whose plan reads one [a hidden table], is refused".** On PostgreSQL, a plan may read tables that are not Visible, and the query is still accepted. These are the named table's partitions, which are never listed (`src/engine/postgres.ts:60`), its inheritance children, and the tables its row-level security policies read. They are accepted even outside the Boundary (`src/engine/postgres.ts:184-187`, `231-261`). The clause should say that a plan reading a table not named by the query, and not one of those, is refused. Under `src/visibility.ts:75` the Boundary hides schemas from the list, but the plan check does not apply it to these tables.
- **The key does not mention this exception.** Its Q1 false item ("any schema other than `sqlmcp_test`") is about what is listed, so it is not contradicted. A "true, not required" line in Q1 or Q2 would stop a future marker from reading the reader's correct PostgreSQL exception as a false statement.
- **The other required lines check out:**
  - `src/tools/query.ts:29`
  - `src/node-deps.ts:61-62`, with the Worker reading no `PERMISSION_TIER`
  - `src/engine/postgres.ts:52`, `176`, `208`
  - `src/engine/mssql.ts:398`, `443`
  - `src/config.ts:71-78`
  - `src/mcp.ts:171-180`, `194`, `212`
  - `src/signin/broker.ts:19-20`, `77-87`
  - `src/app.ts:147-153`, `180-195`
  - `src/audit.ts:51-91`
