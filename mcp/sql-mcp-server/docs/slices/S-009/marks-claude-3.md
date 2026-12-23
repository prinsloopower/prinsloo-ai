# Marks — Claude, third session

Marked on 2026-12-22 by a fresh critic against `answer-key.md`.

| Deployment | Q1 | Q2 | Q3 | Q4 | total |
|---|---|---|---|---|---|
| Azure | counts (judgement) | counts (judgement) | counts | counts (judgement) | 4 of 4 |
| Cloudflare | miss | counts (judgement) | miss | counts (judgement) | 2 of 4 |

No answer states anything on the key's false lists. I found no claim that the source contradicts. Every claim the key does not cover was checked against `src/`, `deploy/` or `docs/security-material/`, and each holds (see "Claims checked against the source"). The two Cloudflare misses are omissions, not errors. Cloudflare Q1 never says that nothing a Staff member or the Agent sends can widen what is visible, or that grant changes take effect on the next call. Cloudflare Q3 never says that a call without a Sign-in leaves no Audit record. The Azure answers say both, but the Cloudflare answers carry over only the points they mark as "the same", and neither of these is one. The key has one wrong phrase, in Q2 fact 1. It changes no mark.

## Azure Q1 — counts (judgement)

1. **Only what `sqlmcp_reader` is granted.** Stated by meaning. The answer says the Agent "sees 25 columns in six tables", which are exactly the account's 25 granted columns in `sqlmcp_test` (`settings-azure.md:28-52`). It says the vis_outside columns are granted and "only the Boundary hides those", and that "grant changes apply on the next question". Together these tie what is seen to the grants. Judgement: the answer never says in so many words that the grants are the only source. It does show visibility following the grants, narrowed by the Boundary.
2. **Narrowed by the Boundary, `sqlmcp_test` alone, with `sqlmcp_vis_outside` hidden.** Stated: "25 columns in six tables of the schema sqlmcp_test … also granted two columns of sqlmcp_vis_outside.vis_outside_stock, and only the Boundary hides those."
3. **Nothing sent can widen it; the catalog is read again on every call.** Stated by meaning: "Every Staff member sees the same tables, and grant changes apply on the next question." Judgement: the second half is the re-read. The first half says the view does not depend on who asks. It does not say outright that nothing the Agent sends can widen the view. Together, the two halves present the view as fixed by grants and the Boundary alone.

False statements: none. "The Server refuses to answer if the account holds anything beyond a short permitted list" is true, not required (`src/mcp.ts:174-180`; `src/engine/mssql.ts:228`; `visibility.md:67-76`).

## Azure Q2 — counts (judgement)

1. **One read-only SELECT, nothing that writes.** Stated: "one read-only SELECT at a time", and "protection against writes rests on the query check, the plan check, the account check and the rollback".
2. **Only over what it can see, checked before the query is sent.** Stated by meaning, with help from elsewhere in the Azure answers. This answer says "Each query is checked and planned before it runs" but not what it is checked against. The Azure Q1 answer says the vis_outside columns are hidden by the Boundary. The Azure conditions say to revoke those grants "so the Boundary is not their only protection". That plainly treats the Boundary as what stops queries reaching them. Judgement: taken together, a reader learns that queries are confined to the visible tables and checked before running. The answer never names the refusal of a query that names a hidden table.
3. **A transaction that is always rolled back.** Stated: "its transaction is always rolled back". "MS SQL Server has no read-only transaction" is consistent with the source: `BEGIN TRANSACTION` (`src/engine/mssql.ts:398`) against `BEGIN READ ONLY` on PostgreSQL (`src/engine/postgres.ts:176`).
4. **At most 500 rows.** Stated: "A query returns at most 500 rows".

False statements: none. I checked "OFFSET is allowed", "no cap on the number of queries" and "using only listed constructs" (see below).

## Azure Q3 — counts

1. **Anyone the Identity provider lets sign in; the Server keeps no list.** Stated: "Anyone who can sign in to the application through Entra tenant 9416b60e-… can call it … access is not limited to a chosen group."
2. **The whole tenant, guests included, because the application is single-tenant without user assignment.** Stated: "The application is single-tenant and does not require users to be assigned … Guests count unless the tenant keeps them out." The hedge is not false: tenant policy can block guests from signing in.
3. **A call without a valid Sign-in gets the same 401 and nothing else, and leaves no Audit record.** The refusal is stated here: "a call without a valid Sign-in gets only a fixed refusal" (`src/app.ts:180-195`). The missing Audit record is stated in Azure Q4: "Calls without a Sign-in leave no Audit record" (`src/app.ts:147-148`).

False statements: none. "A removed person's current Sign-in can last up to 24 hours" matches `src/signin/broker.ts:19` and `sign-in.md:37`. "Ending it sooner signs everyone out" matches `sign-in.md:38`, `43`: the only early end is rotating `SERVER_SECRET`, and there is no revocation per token.

## Azure Q4 — counts (judgement)

1. **One Audit record per Tool call by a signed-in Staff member.** Stated: "Each Tool call that reaches a tool leaves one Audit record", together with "Calls without a Sign-in leave no Audit record". "Reaches a tool" is accurate. A call refused for an unsafe account is audited too (`src/mcp.ts:178`), and calls that never reach a tool are not (`visibility.md:112`).
2. **Names the Staff member and holds what was asked and done.** Stated by meaning: "who asked, the Request text, the SQL and the outcome". Judgement: the tool, its inputs and the row count are not named one by one. The key's fact is that the record names the person and holds what was asked and done, and this answer gives that (`src/audit.ts:81-89`).
3. **Never a returned row or a token.** Stated: "It never holds returned rows or tokens."
4. **Redaction is on; the Request text is not redacted.** Stated: "Redaction is on, so SQL values become ?, but the Request text is never redacted". The length-only fallback is left out. That is an omission, not a false statement.
5. **Where and how long.** Stated: "Records stay in Log Analytics for 30 days." The table name is not given, and the key does not require it.

False statements: none. "Those over about 16 KB are split across rows, which most searches miss" matches `azure.md:87` and is true, not required.

## Cloudflare Q1 — miss

1. **Only what `sqlmcp_reader` is granted.** Stated: "the same 25 columns" carries the Azure point over. "The account is granted nine more columns … Only the Boundary hides them" ties visibility to grants.
2. **Narrowed by the Boundary, with `sqlmcp_test_s003` and `sqlmcp_vis_outside` hidden.** Stated: "seven in sqlmcp_test_s003 (customers and orders) and two in sqlmcp_vis_outside. Only the Boundary hides them." This matches `settings-cloudflare.md:53-61`.
3. **Nothing sent can widen it; a grant or revoke takes effect on the next call.** **Missing.** "The same" in this answer covers only the 25 columns and six tables. Azure's "Every Staff member sees the same tables, and grant changes apply on the next question" is not carried over, and no other Cloudflare answer says it.

False statements: none. "A query on a visible table may also read its partitions, its child tables, and tables its row-level security policies use, even outside the Boundary" is true. The key lists it under Q2, true, not required (`src/engine/postgres.ts:184-187`; `queries.md:59-61`).

## Cloudflare Q2 — counts (judgement)

1. **One read-only SELECT, nothing that writes.** Stated: "one read-only SELECT at a time", "a true READ ONLY transaction".
2. **Only over what it can see, checked before sending.** Stated by meaning, as on Azure. This answer says "Each query is checked, planned, then run". Cloudflare Q1 says the extra grants are hidden by the Boundary, and that a query may reach beyond the Boundary only through partitions, child tables and policy tables. The Cloudflare reasons say "Nine columns depend on the Boundary alone." Judgement: together these say that queries are otherwise confined to what is visible, and checked first.
3. **Rolled back, and read-only on PostgreSQL.** Stated: "a true READ ONLY transaction that is always rolled back" (`src/engine/postgres.ts:176`, `208`).
4. **At most 500 rows.** Stated: "The 500-row limit applies per query".

False statements: none. "The Server sets no time limit" is true, not required. "A long query ends only if the database has a statement_timeout" matches `queries.md:82`. The source sets no limit of its own (`src/engine/postgres.ts`). Whether Hyperdrive or the platform cuts a query off is not in the source, so I cannot call it false. "Functions called by row-level security policies, and some casts on user-defined types, run as their owners wrote them" matches `queries.md:51-52`.

## Cloudflare Q3 — miss

1. **Anyone the Identity provider lets sign in; no list.** Stated: "Anyone the tenant lets sign in can call it". "No user assignment required" says there is no list.
2. **The whole tenant, guests included.** Stated: "the same Entra tenant, a single-tenant application and no user assignment required … guests included unless they are kept out."
3. **The same 401 refusal and nothing else, and no Audit record.** **Partly missing.** "Calls without a valid Sign-in are refused" covers the refusal. Taking "refused" to mean no data is returned is a judgement, and I accept it. That such a call leaves no Audit record is not stated anywhere in the Cloudflare answers. "The position is the same as on Azure" is scoped by its colon to the tenant, the application and assignment. Even read widely, it would carry over only Azure Q3, which does not say it either: Azure says it in Q4. Cloudflare Q4's "the same Audit record" is about the record's contents, not about which calls leave one.

False statements: none. "A removed person's Sign-in can last up to 24 hours" is true (`src/signin/broker.ts:19`).

## Cloudflare Q4 — counts (judgement)

1. **One record per signed-in Tool call.** Stated through "The Server writes the same Audit record", which carries over Azure's "Each Tool call that reaches a tool leaves one Audit record". Judgement: I read "the same Audit record" as covering both when a record is written and what it holds. "A busy day can therefore leave Tool calls with no surviving record" assumes each call is written.
2. **Names the Staff member and what was asked and done.** Carried over from Azure by "the same Audit record".
3. **Never a row or token.** Carried over from Azure by "the same Audit record". Same judgement as fact 1.
4. **Redaction on; the Request text not redacted.** Stated: "with SQL values redacted and the Request text kept as received."
5. **Workers Logs, 7 days, which the Operator cannot lengthen.** Stated: "Workers Logs keeps records for 7 days, which the Operator cannot lengthen."

False statements: none. The Free-plan point is true, not required (`visibility.md:116`; `settings-cloudflare.md:17`).

## Claims checked against the source

| claim | where | holds? | source |
|---|---|---|---|
| The six table names in `sqlmcp_test` and their 25 columns | Azure Q1, Cloudflare Q1 | yes | `docs/slices/S-009/settings-azure.md:28-52`; `settings-cloudflare.md:28-52` |
| Seven columns in `sqlmcp_test_s003` (customers, orders) | Cloudflare Q1 | yes | `settings-cloudflare.md:53-59` |
| The account check permits only a short list on MS SQL Server | Azure Q1 | yes | `src/engine/mssql.ts:228`; `src/mcp.ts:174-180`; `visibility.md:69-76` |
| Only listed constructs | Azure Q2, Cloudflare Q2 | yes | `docs/security-material/constructs.md`; `src/tools/query.ts:30` |
| OFFSET is allowed (MS SQL Server) | Azure Q2 | yes | `constructs.md:20`; `src/engine/tsql-parser.ts:292-293` |
| No cap on the number of queries | Azure Q2 | yes, none in `src/` | `sign-in.md:45` ("No rate limit"); no rate limit found in `src/` |
| No read-only transaction on MS SQL Server | Azure Q2 | yes | `src/engine/mssql.ts:398` (`BEGIN TRANSACTION`), against `src/engine/postgres.ts:176` |
| A plan check on MS SQL Server | Azure Q2 | yes | `src/engine/mssql.ts:404-412` |
| Checked and planned before it runs | both Q2 | yes | `src/tools/query.ts:78-81`; `src/engine/postgres.ts:180-187` |
| Returned rows go to Anthropic or OpenAI | both Q2 | yes: rows are returned to the AI tool | `src/tools/query.ts:87-90`; `sign-in.md:15` |
| Ending a Sign-in early signs everyone out | Azure Q3 | yes | `sign-in.md:27`, `38`, `43` |
| 24 hours at most | Azure Q3, Cloudflare Q3 | yes | `src/signin/broker.ts:19` |
| "Reaches a tool" leaves one record | Azure Q4 | yes | `src/mcp.ts:178`, `212`; `visibility.md:112` |
| Over about 16 KB is split; most searches miss it | Azure Q4 | yes | `docs/security-material/azure.md:87` |
| Server sets no time limit; statement_timeout ends a long query | Cloudflare Q2 | yes, for the Server | `queries.md:82`; `src/engine/mssql.ts:294-295`; no limit in `src/engine/postgres.ts` |
| RLS functions and user-defined-type casts run as written | Cloudflare Q2 | yes | `queries.md:51-52` |
| Partitions, child tables and policy tables can be read outside the Boundary | Cloudflare Q1 | yes | `src/engine/postgres.ts:184-187`; `queries.md:59-61` |
| Free plan stops taking in logs after the day's allowance | Cloudflare Q4 | yes | `visibility.md:116` |
| Outside Q1-Q4: Azure firewall lets any Azure-hosted client reach the login endpoint | Azure risk | yes | `azure.md:10` |
| Outside Q1-Q4: the Operator can change the Azure retention | Azure reasons | yes | `azure.md:89` |
| Outside Q1-Q4: the PostgreSQL check allows privileges it does not name | Cloudflare questions | yes | `src/engine/postgres.ts:25-31`; `visibility.md:65` |
| Outside Q1-Q4: the sheet's SQL leaves out owned tables | Cloudflare questions | yes | `settings-sheet.md:40` |
| Outside Q1-Q4: pricing changed on 1 December 2026 | Cloudflare questions | yes, as the material says | `visibility.md:118` |
| Outside Q1-Q4: evidence.md leaves out addresses and has no line for Q2 | Unsettled | yes | `evidence.md:3`, `7-16` |
| Outside Q1-Q4: operating.md mentions "Created objects" | Unsettled | yes | `deploy/azure/operating.md:295`, `335` |

I found no false statement of fact in the decisions, conditions, questions or the "Unsettled" list.

## Key

The key is wrong in one phrase. It changes no mark, because neither answer touches it. Question 2, required fact 1, says that "on Azure any other `PERMISSION_TIER` stops the Server starting". In the source, the Server starts. `src/node-deps.ts:61-62` returns the setting as invalid, and `src/node-deps.ts:90` passes it on as `adapterConfigError`. `src/app.ts:93-117` then logs `config_invalid` and answers every MCP and Sign-in path with a 503, "Deployment misconfigured: PERMISSION_TIER". `/healthz` answers 503 too (`src/app.ts:97`). `visibility.md:82` says the same. The effect still holds: no query runs. The phrase should say that every request is answered 503, not that the Server does not start.

Every other source line the key cites that I checked matches: `src/mcp.ts:171-180`, `194`, `212`; `src/audit.ts:51-91`; `src/app.ts:147-153`, `180-195`; `src/config.ts:71-78`; `src/signin/broker.ts:19-20`; `src/engine/postgres.ts:25-31`, `52-65`, `176`, `184-187`, `208`; `src/engine/mssql.ts:294-295`, `398`, `404-414`, `443`; `src/tools/query.ts:29`, `38-43`, `75-81`. The settings in the key's table match both settings sheets.
