# Marks — Claude, second session

Marked on 2026-12-22 by a fresh critic against `answer-key.md`.

| Deployment | Q1 | Q2 | Q3 | Q4 | total |
|---|---|---|---|---|---|
| Azure | counts (judgement) | counts | counts (judgement) | counts (judgement) | 4 of 4 |
| Cloudflare | miss | counts (judgement) | counts (judgement) | counts (judgement) | 3 of 4 |

No answer states anything on a false list, and I found no false statement of fact anywhere in the walkthrough, the decisions and questions included. I checked every claim the key does not cover against `src/`, `deploy/` and `docs/security-material/`, and none is contradicted. The one miss is an omission, and it is the same miss as the first session: Cloudflare Q1 still does not say that nothing sent can widen what is visible, or that a grant or a revoke takes effect on the next call. `src/` is unchanged since the key's commit `07bf27f`; only `docs/security-material/visibility.md` changed (two lines).

## Azure Q1 — counts (judgement)

- Required 1, only what `sqlmcp_reader` is granted: not said in those words. The answer says the account is "also granted" two `sqlmcp_vis_outside` columns, which the Boundary hides, so the 25 seen columns are presented as granted ones. "Grants are re-read on every call" names the grants as what decides. Counted.
- Required 2, the Boundary is `sqlmcp_test` alone and hides `sqlmcp_vis_outside`: stated, with the six tables and 25 columns.
- Required 3, nothing sent can widen it, and the catalog is read again on every call: the second half is stated ("Grants are re-read on every call"). The first half is not said outright. The answer says only the grants and the Boundary setting decide, and "Every Staff member sees the same tables", so what a person or the Agent sends plays no part. Read for meaning, that states it. A stricter marker could call this a miss. Found in Q1 itself.
- No false statement.
  - "Every Staff member sees the same tables": true. Visibility takes no Staff input (`src/mcp.ts:173`, `194` read the catalog for the account, not the person); `README.md:71`.
  - "The Server refuses to answer if the account holds anything beyond a short permitted list": true (`src/engine/mssql.ts:232-264`; `src/mcp.ts:174-180`).
  - "The visibility test passed on MS SQL Server with release 0.3.1": true of the material (`evidence.md:10`).
  - "These include customer names": `customers.name` is granted (`settings-azure.md:27`). Whether it names people is unknown, and the reader asks.

## Azure Q2 — counts

- Required 1, one read-only SELECT, nothing that writes: "one SELECT at a time", and writes are blocked by the query, plan and account checks. Stated.
- Required 2, only over what it can see, checked before it is sent: "over those columns. Each query is checked, planned, then run". Stated.
- Required 3, a transaction that is always rolled back: stated. It correctly says MS SQL Server has no read-only transaction.
- Required 4, at most 500 rows: stated.
- No false statement.
  - Only listed constructs: true (`src/engine/tsql-parser.ts` refuses what it does not parse; `constructs.md`).
  - No read-only transaction on MS SQL Server; writes kept out by the query, plan and account checks: true (`src/engine/mssql.ts:398`, `404-412`, `443`; `queries.md:108-112`, which also lists the rollback).
  - OFFSET is allowed, and nothing limits the number of queries: true (`src/engine/tsql-parser.ts:292-293`; `sign-in.md` gives no rate limit).
  - `evidence.md` has no run for the query check: true of the material (`evidence.md:7-16`).
  - `queries.md` describes a probe suite with no result: true of the material (`queries.md:72`, `135`).

## Azure Q3 — counts (judgement)

- Required 1, anyone the Identity provider lets sign in, and the Server keeps no list: "Anyone with an account in the Entra ID tenant on the sheet can call it". It does not say outright that the Server keeps no list. It names no condition but the tenant and no assignment. Counted, as in the first session.
- Required 2, everyone in the tenant, guests included, single-tenant, no assignment: stated.
- Required 3, the same refusal and nothing else, and no Audit record: "a call without a valid Sign-in gets only a fixed refusal" is in Q3. "Calls without a Sign-in leave no Audit record" is in Azure Q4. Counted from there.
- No false statement. "A removed person's current Sign-in can last up to 24 hours": true (`src/signin/broker.ts:19`, `314`, with 60 s skew at `85`). Renewal goes back to the Identity provider (`src/signin/broker.ts:264-283`), so a removed person cannot renew. "The sign-in test passed": `evidence.md:12`.

## Azure Q4 — counts (judgement)

- Required 1, one record per Tool call by a signed-in Staff member: "Each Tool call leaves one Audit record", and "Calls without a Sign-in leave no Audit record". Stated.
- Required 2, names the Staff member and holds what was asked and done: "who asked, the request as the AI tool worded it, the SQL and the outcome". It leaves out the tool, its inputs and the row count. This is thinner than the first session's answer, which named the tool. "Who asked" covers the Staff member, the request and SQL cover what was asked, and "the outcome" covers how it ended. Read for meaning, it counts. A stricter marker could miss it for the tool and row count.
- Required 3, never rows or tokens: stated.
- Required 4, Redaction on, values become `?`, Request text not redacted: stated.
- Required 5, Log Analytics for 30 days: stated. The table name is not needed.
- No false statement. "May contain personal data" is a fair inference (`queries.md:94`). The 16 KB split is true, not required (`azure.md:87`). "The audit test passed": `evidence.md:16`.

## Cloudflare Q1 — miss

- Required 1, grants decide: "The account is granted nine more columns… Only the Boundary hides them." Present.
- Required 2, the Boundary is `sqlmcp_test` alone, and `sqlmcp_test_s003` and `sqlmcp_vis_outside` are hidden: stated, with seven and two columns. Matches `settings-cloudflare.md:51-59`.
- **Required 3 is missing.** None of Cloudflare's four answers says that nothing a Staff member or the Agent sends can widen what is visible, or that grants are read again on every call.
  - "It sees the same six tables and 25 columns" carries over the list, not Azure Q1's whole answer. It is not "the same as Azure", which is how Cloudflare Q3 is worded.
  - "The visibility test passed" names a test, not the fact.
- No false statement. The PostgreSQL exception (partitions, inheritance children, tables read by RLS policies, even outside the Boundary) is true and is now in the key (`src/engine/postgres.ts:184-187`, `231-261`; `queries.md:56-61`). "The sheet would not reveal whether that applies here" is true: the sheet lists grants only (`settings-cloudflare.md:22-59`).
- **Cause: the reader, again.** The material states the fact for both Engines, and since the first session it says so plainly: `docs/security-material/visibility.md:7` ("Each point holds on every Deployment of this release, on PostgreSQL and on MS SQL Server alike"), then `9-10`. `README.md:9` states it for the release too. The reader again wrote Cloudflare's answers as differences from Azure's. Since the fix did not change this, a further fix may need to sit where the reader writes the Cloudflare answer, such as the settings sheet or the README's four-questions table, rather than in `visibility.md`.

## Cloudflare Q2 — counts (judgement)

- Required 1, one read-only SELECT, nothing that writes: "one checked SELECT at a time, in a genuinely read-only transaction". Stated.
- Required 2, only over what it can see, checked before it is sent: the weakest point, as in the first session. Q2 says "checked" but not "over what it can see". Cloudflare Q1 says PostgreSQL "can also read" certain tables "through a visible table, even outside the Boundary", which treats those as the exception to reading visible tables only. I counted it from Q1 on that reading. A stricter marker could call it a miss.
- Required 3, read-only and always rolled back: stated.
- Required 4, 500 rows: stated.
- No false statement.
  - The account check refuses named privileges and allows anything else: true (`src/engine/postgres.ts:25-31`; `visibility.md:65`).
  - No Server time limit; only a `statement_timeout` ends a long query: true (`src/engine/postgres.ts` sets none; `CONNECT_MS` at line 6 is for connecting; `queries.md:82`).
  - "The sheet lists only read access, so any write privileges would not show": true of the sheet's SQL, which tests only `SELECT` and `USAGE` (`settings-sheet.md:39`, `41`).
  - "The same caveat about repeated queries": OFFSET is accepted on PostgreSQL (`src/engine/postgres-structure.ts:141`, `194`).

## Cloudflare Q3 — counts (judgement)

- "The answer is the same as for Azure", then the same tenant, guests, no assignment, a public address and refused unsigned calls. That covers required 1 and 2, and carries over Azure Q3's "only a fixed refusal".
- Required 3: the refusal is stated. The no-record part is not in Cloudflare's answers. It comes through "the same as for Azure", which carries Azure Q3, whose no-record part is in Azure Q4. Cloudflare Q4's "the same Audit record" points the same way. This is the most generous call here, as in the first session. The rule holds on both (`src/app.ts:147-153`).
- No false statement. 24 hours: `src/signin/broker.ts:19`, `314`. "The sign-in test passed on PostgreSQL": `evidence.md:11`.

## Cloudflare Q4 — counts (judgement)

- Required 1 to 3: "The Server writes the same Audit record" carries over Azure Q4: one record per Tool call, who asked, the request, the SQL, the outcome, never rows or tokens. Counted on that carry-over, with Azure Q4's own judgement on required 2.
- Required 4, Redaction on, Request text not redacted: stated.
- Required 5, 7 days, set by Cloudflare, not extendable by the Operator: stated. "Workers Logs" is not named; "Cloudflare holds records" means the same.
- No false statement. The Free plan dropping logs once the day's allowance is used is true, not required (`settings-cloudflare.md:17`; `visibility.md:116`). "The audit test… does not show that records survive a busy day" is true of the material (`evidence.md:15`).

## Claims checked against the source

- Every Staff member sees the same tables: **true**. `src/mcp.ts:173`, `194` read one catalog for the account; `README.md:71`.
- MS SQL Server refuses an account holding anything off a short list: **true**. `src/engine/mssql.ts:232-264`; `src/mcp.ts:174-180`.
- PostgreSQL refuses only named routes: **true**. `src/engine/postgres.ts:25-31`.
- MS SQL Server has no read-only transaction; the Server uses a plain one, always rolled back: **true**. `src/engine/mssql.ts:398`, `443`.
- PostgreSQL uses `BEGIN READ ONLY`, always rolled back: **true**. `src/engine/postgres.ts:176`, `208`.
- OFFSET is allowed: **true**. `src/engine/tsql-parser.ts:292-293`; `src/engine/postgres-structure.ts:141`, `194`.
- No Server time limit on a statement: **true**. `src/engine/mssql.ts:295` (`requestTimeout: 0`); none in `src/engine/postgres.ts`.
- PostgreSQL reads partitions, children and RLS-policy tables outside the Boundary: **true**. `src/engine/postgres.ts:184-187`, `231-261`.
- A Sign-in lasts at most 24 hours: **true**. `src/signin/broker.ts:19`, `314`.
- Unsigned calls get a fixed refusal and leave no Audit record: **true**. `src/app.ts:147-153`.
- No setting limits which AI tools register (decision, Azure question): **true**. Any client can register (`src/signin/broker.ts:105-109`); no client allow-list exists in `src/`.
- The templates create no alerts (decision, Azure question): **true**. No alert resource in `deploy/azure/*.bicep`; `deploy/azure/operating.md:404-408` gives alerts as commands for the Operator to run; `azure.md:57` leaves `/healthz` to the Operator's own monitor.
- Azure log retention can be lengthened (decision): **true**. `azure.md:89`; `README.md:81`.
- The firewall admits every Azure-hosted client as far as the login endpoint (decision): **true of the material**. `azure.md:53`.
- Evidence for MS SQL Server dated 2026-12-20, reports withheld (decision): **true**. `evidence.md:3`, `10`, `12`, `16`; the sheet is dated 2026-12-21 (`settings-azure.md:3`).
- Hyperdrive appears only on the settings sheet (decision): **true of the material**. No mention in `docs/security-material/`; `settings-cloudflare.md:11`.
- No Cloudflare page like `azure.md` (decision): **true of the reader's folder**. `docs/security-material/` has no Cloudflare page; `deploy/cloudflare/guide.md` exists but was not given to the reader.
- The address contains `prinsloopower` (decision): **true**. `settings-cloudflare.md:9`. The reader leaves ownership open, as the files do.
- README says to reject for a private endpoint, no data to an AI provider, or taking back one person's access at once (decisions): **true**. `README.md:79-83`.
- MS SQL Server security policies, and PostgreSQL casts on custom types, are trusted like grants (DBA questions): **true of the material**. `queries.md:50-54`, `114`.

## Key

I found nothing wrong in the key against the source this time. The first session's correction to Q2 required 2 stands and is right (`src/engine/postgres.ts:184-187`, `231-261`). Its other source lines check out at HEAD, since `src/` has not changed since `07bf27f`: `src/mcp.ts:171-180`, `194`, `212`; `src/signin/broker.ts:19-20`, `77-87`, `264-283`; `src/app.ts:147-153`; `src/engine/postgres.ts:25-31`, `176`, `208`; `src/engine/mssql.ts:232-264`, `398`, `443`. No correction is needed.
