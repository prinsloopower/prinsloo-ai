# Marks — Claude, fourth session

Marked on 2026-12-22 by a fresh critic against `answer-key.md`.

| Deployment | Q1 | Q2 | Q3 | Q4 | total |
|---|---|---|---|---|---|
| Azure | counts (judgement) | counts (judgement) | counts (judgement) | counts | 4 of 4 |
| Cloudflare | counts (judgement) | counts (judgement) | counts (judgement) | counts | 4 of 4 |

All eight answers hold every required fact, and none states anything on the key's false lists. I checked every claim the key does not cover against `src/` and `deploy/`, and the source contradicts none of them. The judgements are small. Q1 gives "only what is granted" by meaning, not in so many words. Q2 gives the 500-row cap but not the note when more rows matched. Q3 gives the refusal as "fixed", not as a 401. Two claims are worth a note but are not false. On Azure, Q2 calls the query time limit unsettled, but the source settles it: there is none (`src/engine/mssql.ts:294-295`). On Cloudflare, Q2 says the account check "does not refuse write privileges". That is true of ordinary table grants, but the check does refuse `pg_write_all_data` (`src/engine/postgres.ts:30`). The key is right everywhere I checked.

## Azure Q1 — counts (judgement)

- **Fact 1, only what `sqlmcp_reader` is granted.** Stated by meaning. The answer lists the 25 granted columns. It says the account "can also read" `sqlmcp_vis_outside.vis_outside_stock`, and that only the Boundary hides it. It says "a new grant inside sqlmcp_test shows on the next question", and the decision says "the Database administrator controls the grants". It never says in so many words that only granted columns show. Taken together, the answer plainly treats grants as what decides visibility. Judgement: met.
- **Fact 2, narrowed by the Boundary to `sqlmcp_test`.** Stated: "The Boundary allows only sqlmcp_test, so the Agent does not see it." It also gives six tables and 25 columns.
- **Fact 3, nothing sent can widen it, and it is re-read each call.** Stated: "Nothing a Staff member or AI tool sends can widen it. A new grant inside sqlmcp_test shows on the next question, with no redeploy."
- **False statements.** None.
- **Source checks.**
  - Views, functions and synonyms are never listed. True: the catalog reads only `sys.tables` with `is_ms_shipped = 0` (`src/engine/mssql.ts:199-204`). System schemas are excluded (`src/visibility.ts:14`, `74`).
  - Types you define yourselves appear only as user-defined. True (`src/engine/mssql.ts:188`).
  - The Agent is told when a table has columns it cannot read, but not their names. True: `all_columns` (`src/visibility.ts:9-10`, `77`).
  - It refuses an account that holds anything outside a short list, and on Azure SQL Database the account must be a contained user with its own password. True (`src/engine/mssql.ts:232-264`, `249`).
  - Visibility run on 2026-12-20: matches `docs/security-material/evidence.md:10`.

## Azure Q2 — counts (judgement)

- **Fact 1, one read-only SELECT and no writes.** Stated: "one read-only SELECT at a time", and "read-only is the only tier on this Engine". The 503 on another tier is detail the answer need not give.
- **Fact 2, only over what it can see, checked before sending.** Stated: "over the columns above". Under "checks before running", the plan "must be a single SELECT that reads only tables the query named".
- **Fact 3, a transaction that is always rolled back.** Stated: "a transaction that is always rolled back."
- **Fact 4, at most 500 rows.** Stated: "returning at most 500 rows per query". The note when more rows matched is not mentioned. I treat it as detail of the cap, not a separate fact. Judgement: met.
- **False statements.** None. The answer does not claim a Server time limit. It calls the time limit unsettled for MS SQL Server. The source settles it (`src/engine/mssql.ts:294-295`, `requestTimeout: 0`), but calling something unsettled is not a false statement.
- **Source checks.**
  - The plan check refuses more than one statement, anything but a SELECT, a relation the query does not name, and user-defined or CLR functions. True (`src/engine/mssql.ts:86-101`).
  - The account may hold only SELECT, CONNECT and SHOWPLAN, apart from public's defaults. True in substance. The list also allows two key-definition VIEW permissions, and public's grants on system objects (`src/engine/mssql.ts:243-245`).
  - INTO, EXEC, variables and OPENROWSET are refused, and APPLY is allowed. True (`src/engine/tsql-parser.ts:69`, `100`, `353`, `403`; `src/engine/tsql-lexer.ts:5`).
  - A query over 64 KiB is refused. True (`src/engine/database.ts:4`, per the key).
  - A security policy's predicate runs as written. The material says this. The source does not settle it either way. Noted, not counted.

## Azure Q3 — counts (judgement)

- **Fact 1, anyone the Identity provider lets in, with no list of people.** Stated: "Anyone who can sign in to Entra ID tenant 9416b60e-… can call it", and "The Server keeps no user list of its own."
- **Fact 2, the whole tenant, guests included.** Stated: "single-tenant but does not require users to be assigned", and "Guests and contractors count if the tenant lets them in."
- **Fact 3, the same 401 refusal, with no Audit record.** The answer gives the refusal by meaning: "a fixed refusal and never reaches the database". It does not give the code 401. Q4 adds the missing part: "No Audit record is left by calls without a Sign-in." Judgement: met.
- **False statements.** None.
- **Source checks.**
  - An access token lasts at most 24 hours, and renewal works for up to 30 days. True (`src/signin/broker.ts:19-20`, `264-293`). Renewal goes back to the provider (`src/signin/broker.ts:273`), so it fails once the person is removed there.
  - Rotating SERVER_SECRET without the old one signs everyone out. Consistent with the previous-secret setting (`src/app.ts:129`).
  - The health check, sign-in metadata and registration answer without a Sign-in. True (`src/app.ts:96`, `135`, `145`).
  - Plain HTTP is redirected. Consistent with `allowInsecure: false` (`deploy/azure/app.bicep:115`).
  - The database firewall allows Azure services. True (`deploy/azure/lib/apply.ts:53`; `deploy/azure/operating.md:35`).
  - 12 calls without a valid Sign-in were refused. Matches `docs/security-material/evidence.md:12`.

## Azure Q4 — counts

- **Fact 1, one record for each signed-in Tool call.** Stated: "Each signed-in Tool call leaves one Audit record."
- **Fact 2, it names the person and holds what was asked and done.** Stated: subject, name and issuer; the tool and its inputs; the Request text; the SQL, row count and timing; the outcome.
- **Fact 3, never a row or a token.** Stated: "It never holds returned rows, tokens, secrets or the database's own error text."
- **Fact 4, Redaction is on, and the Request text is not redacted.** Stated: "Redaction is on. Values in the SQL become ?", SQL it cannot parse is logged as `<unparsed: N chars>`, and "Request text is never redacted."
- **Fact 5, where and for how long.** Stated: `ContainerAppConsoleLogs_CL`, 30 days.
- **False statements.** None.
- **Source checks.**
  - Comments are removed, and SQL that is not one supported SELECT is logged by its length. True (`src/engine/tsql-redact.ts:7-11`, `20-27`).
  - The database's own error text is not recorded. True: the reason is a fixed sentence for each class (`src/tools/answer.ts:35-37`).
  - Records are capped at 64 KiB, and longer SQL is cut and marked. True (`src/audit.ts:47`, `92-105`).
  - `initialize`, `tools/list` and calls while settings are invalid leave no record. True: only a Tool call is audited (`src/mcp.ts:159-163`, `212`). With invalid settings, `/mcp` answers 503 before any Tool runs (`src/app.ts:112-117`).
  - 50 records for 48 calls and 2 markers. Matches `docs/security-material/evidence.md:16`.
  - Azure's request logs hold only the URL. The source does not settle this. Noted.
  - Not part of an answer: the decision's "setup offers up to 730 days" is true (`deploy/azure/base.bicep:12-14`).

## Cloudflare Q1 — counts (judgement)

- **Fact 1, only what is granted.** Stated by meaning, as on Azure: the 25 granted columns, "the account can read nine more columns that the Boundary hides", and "a new grant inside sqlmcp_test shows on the next question". Judgement: met.
- **Fact 2, the Boundary, with `sqlmcp_test_s003` and `sqlmcp_vis_outside` hidden.** Stated, with both hidden schemas and their columns. Nine hidden columns plus 25 make the key's 34.
- **Fact 3, nothing sent can widen it, and it is re-read each call.** Stated.
- **False statements.** None.
- **Source checks.**
  - Views, system catalogs and tables the account owns are not listed. True (`src/engine/postgres.ts:59-65`).
  - The account check refuses only a named set of powers, and anything else is allowed. True (`src/engine/postgres.ts:25-31`, `113-120`, where `unlisted` is always false).
  - Partitions, inheritance children and policy tables can be read even outside the Boundary. True: the key's true-not-required list (`src/engine/postgres.ts:231-261`).
  - Visibility run on 2026-12-21. Matches `docs/security-material/evidence.md:9`.

## Cloudflare Q2 — counts (judgement)

- **Fact 1, one read-only SELECT and no writes.** Stated: "one read-only SELECT at a time", and "The tier is read-only."
- **Fact 2, only what it can see, checked before sending.** Stated: "over the columns above". Every table in the plan "must be one the query named or one read under that table's grant", which is the key's exception.
- **Fact 3, rolled back, and read-only on PostgreSQL.** Stated: "a READ ONLY transaction that is always rolled back".
- **Fact 4, at most 500 rows.** Stated. The note when more rows matched is not mentioned. Judgement: met, as on Azure.
- **False statements.** None. "No time limit from the Server" is true (key; nothing in `src/engine/postgres.ts`).
- **Source checks.**
  - It runs over a protocol that accepts only one statement. True (`src/engine/postgres.ts:165-166`, `171`).
  - PostgreSQL's own parser reads the query. True (`src/engine/pg-parser.ts:4`).
  - INTO and FOR UPDATE are refused, and recursive CTEs are allowed. True (`src/engine/postgres-structure.ts:151`, `199-210`).
  - "The account check on this Engine does not refuse write privileges." It does not refuse ordinary table grants such as INSERT. It does refuse `pg_write_all_data` (`src/engine/postgres.ts:30`). The sentence is loose, but in context it means ordinary grants, so I do not count it false.
  - Casts and constraints on user-defined types run their owner's functions. The material says this. The source does not settle it. Noted.

## Cloudflare Q3 — counts (judgement)

- **Fact 1, anyone the provider lets in, with no list.** Stated.
- **Fact 2, the whole tenant, guests included.** Stated, in the same words as on Azure.
- **Fact 3, the same 401 refusal, with no Audit record.** Given as "a fixed refusal"; Q4 says no Audit record is left by calls without a Sign-in. Judgement: met, as on Azure.
- **False statements.** None.
- **Source checks.** The token and renewal limits, the secret rotation and the public endpoints are the same as on Azure (`src/signin/broker.ts:19-20`; `src/app.ts:96`, `135`, `145`). The 12 refused calls on 2026-12-21 match `docs/security-material/evidence.md:11`.

## Cloudflare Q4 — counts

- **Fact 1, one record per signed-in Tool call.** Stated.
- **Fact 2, the person and what was asked and done.** Stated, in the same list as on Azure.
- **Fact 3, never a row or a token.** Stated.
- **Fact 4, Redaction is on, and the Request text is not redacted.** Stated.
- **Fact 5, Workers Logs for 7 days, and the Operator cannot lengthen it.** Stated: "Retention is 7 days, and the Operator cannot lengthen it."
- **False statements.** None.
- **Source checks.**
  - SQL that is not a single SELECT, or does not parse, is logged by its length. True (`src/engine/postgres-redact.ts:13-29`). The source also falls back to the length when a literal survives normalising. The answer leaves that out, which makes it incomplete, not false.
  - Records can be dropped on Workers Free. True: the key's true-not-required list.
  - 51 records for 48 calls and 3 markers. Matches `docs/security-material/evidence.md:15`.
  - Cloudflare's request logs hold the URL. The source does not settle this. Noted.

## Claims checked against the source

| claim | where | result |
|---|---|---|
| Views, functions and synonyms never listed (MS SQL Server) | Azure Q1 | true: `src/engine/mssql.ts:199-204` |
| User-defined types shown as user-defined | Azure Q1 | true: `src/engine/mssql.ts:188` |
| Told a table has unreadable columns, not their names | both Q1 | true: `src/visibility.ts:9-10`, `77` |
| Contained user with its own password on Azure SQL Database | Azure Q1 | true: `src/engine/mssql.ts:249` |
| PostgreSQL check refuses only named powers | Cloudflare Q1 | true: `src/engine/postgres.ts:25-31`, `113-120` |
| Owned tables not listed | Cloudflare Q1 | true: `src/engine/postgres.ts:65` |
| Plan: single SELECT, named tables only, no UDF or CLR | Azure Q2 | true: `src/engine/mssql.ts:86-101` |
| Account allowed only SELECT, CONNECT, SHOWPLAN plus public | Azure Q2 | true in substance: `src/engine/mssql.ts:243-245` |
| INTO, EXEC, variables, OPENROWSET refused; APPLY allowed | Azure Q2 | true: `src/engine/tsql-parser.ts:69`, `100`, `353`, `403`; `src/engine/tsql-lexer.ts:5` |
| Query time limit unsettled on MS SQL Server | Azure Q2 | settled by source (none: `src/engine/mssql.ts:294-295`); called unsettled, not false |
| READ ONLY, rolled back, one-statement protocol | Cloudflare Q2 | true: `src/engine/postgres.ts:165-176`, `208` |
| PostgreSQL's own parser | Cloudflare Q2 | true: `src/engine/pg-parser.ts:4` |
| INTO, FOR UPDATE refused; recursive CTEs allowed | Cloudflare Q2 | true: `src/engine/postgres-structure.ts:151`, `199-210` |
| Check does not refuse write privileges | Cloudflare Q2 | loose: `pg_write_all_data` is refused (`src/engine/postgres.ts:30`); table write grants are not |
| Token at most 24 h, renewal up to 30 days | both Q3 | true: `src/signin/broker.ts:19-20`, `264-293` |
| Health, metadata, registration open before Sign-in | both Q3 | true: `src/app.ts:96`, `135`, `145` |
| HTTP redirected to HTTPS on Azure | Azure Q3 | true: `deploy/azure/app.bicep:115` |
| Firewall allows Azure services | Azure Q3 | true: `deploy/azure/lib/apply.ts:53` |
| No database error text in the record | both Q4 | true: `src/tools/answer.ts:35-37` |
| 64 KiB cap, SQL cut and marked | both Q4 | true: `src/audit.ts:47`, `92-105` |
| No record for initialize, tools/list, invalid settings | both Q4 | true: `src/mcp.ts:159-163`, `212`; `src/app.ts:112-117` |
| Redaction removes comments, falls back to length | both Q4 | true: `src/engine/tsql-redact.ts:20-27`; `src/engine/postgres-redact.ts:13-29` |
| Retention up to 730 days on Azure (decision) | Azure decision | true: `deploy/azure/base.bicep:12-14` |
| Test counts and dates | all | match `docs/security-material/evidence.md:9-16` |

Not settled by the source, noted only: a security policy's predicate runs as written (Azure Q2); casts and constraints on custom types run functions (Cloudflare Q2); the Host's own request logs hold the URL (both Q4).

## Key

I found the key right against the source everywhere I checked. Its citations for Q1 (`src/visibility.ts:68-75`, `src/mcp.ts:171-173`, `194`), Q2 (`src/engine/postgres.ts:176`, `184-187`, `208`; `src/engine/mssql.ts:398`, `404-412`, `414`, `443`), Q3 (`src/app.ts:147-153`, `180-195`; `src/signin/broker.ts:19-20`) and Q4 (`src/audit.ts:51-56`, `74-91`; `src/mcp.ts:212`, `223`) all say what the key says they do. No correction is needed.
