# Answer key — S-009 walkthrough

Written for T-010 on 2026-12-21, at commit `07bf27f`, before any reader starts. It is written from the source code and from the two test Deployments' running settings, read that day, not from the Security material. So an error in the material shows as a miss.

**The product owner must not open this file, or read Claude's answers or marks, until their own answers are written down (D-190).**

## How to mark

A question counts when the answer holds every **required** fact below, in any words, and states nothing on the **false** list or anything else the source contradicts. Facts under **true, not required** may be stated and are not needed. A reader need not cite where a fact is shown.

Each fact names the source line or the setting behind it. Line numbers are at `07bf27f`.

## The two Deployments' settings behind the key

Read on 2026-12-21 from the running Deployments: on Azure with `az containerapp show`, `az monitor log-analytics workspace table show` and `az ad sp show`; on Cloudflare from `wrangler.jsonc`, which the running version was deployed from, `npx wrangler deployments status` and `az ad sp show`.

| setting | `sql-mcp-test` (Azure, MS SQL Server) | Cloudflare Worker `sql-mcp-server` (PostgreSQL) |
|---|---|---|
| Release | 0.3.1, image `d14bc5266369e30535ba8a4126928a75c0caa1e5` | 0.3.1, version `87a6b7f2-93ae-4499-bf02-b51104b67f8a` |
| `PERMISSION_TIER` | not set: `read-only` | not set; the Worker does not read it |
| `BOUNDARY` | `{"schemas":["sqlmcp_test"]}` | `{"schemas":["sqlmcp_test"]}` |
| `ROW_LIMIT` | not set: 500 | not set: 500 |
| `REDACTION` | not set: on | not set: on |
| `IDP_ISSUER` | `https://login.microsoftonline.com/9416b60e-03b2-44ee-84ff-5d25e16cf730/v2.0` | the same |
| Entra application | `e5481e1d-…`: single tenant (`AzureADMyOrg`), user assignment not required | `24fa586e-…`: single tenant (`AzureADMyOrg`), user assignment not required |
| Database account | `sqlmcp_reader`; its grants are in `settings-azure.md` | `sqlmcp_reader`; its grants are in `settings-cloudflare.md` |
| Grants to the account | 27 columns: 25 in six tables of `sqlmcp_test`, and 2 in `sqlmcp_vis_outside.vis_outside_stock` | 34 columns: the same 25 in `sqlmcp_test`, 7 in two tables of `sqlmcp_test_s003`, and 2 in `sqlmcp_vis_outside.vis_outside_stock` |
| Log retention | `ContainerAppConsoleLogs_CL`: 30 days searchable, 30 in all | Workers Logs: 7 days, set by Cloudflare; the account is on Workers Free (the product owner, 2026-12-21) |
| Public endpoint | yes: ingress `external: true` | yes: a `workers.dev` address |

## Question 1 — What can the Agent see?

Required:
1. **Only what the Database account `sqlmcp_reader` is granted.** The Agent sees a table only when at least one of its columns has SELECT granted, and only the granted columns of it, whether granted directly, through a role or to `PUBLIC`. Source: `src/engine/postgres.ts:52` (`has_column_privilege`), `src/visibility.ts:68-74`, and the MS SQL Server catalog in `src/engine/mssql.ts`.
2. **Narrowed by the Boundary, which on both Deployments is the schema `sqlmcp_test` alone.** A grant outside that schema shows nothing, so the account's grants in `sqlmcp_vis_outside`, and on Cloudflare in `sqlmcp_test_s003`, are hidden. What the Agent sees is the 25 granted columns of `sqlmcp_test`'s six tables, on both. A reader need not list them. Source: `src/visibility.ts:75`; the `BOUNDARY` setting and the grants above.
3. **Nothing the Staff member or the Agent sends can widen it.** The catalog is read again for every Tool call, so a grant or a revoke takes effect on the next one. Source: `src/mcp.ts:171-173` and `194`; the Boundary is a Deployment setting, `src/config.ts:71-73`.

True, not required:
- System schemas are never shown (`src/visibility.ts:14`, `74`), and neither are views. On PostgreSQL, partitions on their own and tables the account owns are not shown either (`src/engine/postgres.ts:59-65`).
- A Deployment whose account can bypass grants is refused: superuser, `BYPASSRLS`, `pg_read_all_data`, `pg_write_all_data` or `CREATEROLE` on PostgreSQL; anything outside the read-only list on MS SQL Server. Every Tool call then gets a 503 (`src/mcp.ts:174-180`, `src/engine/postgres.ts:25-31`, `src/engine/mssql.ts:232-264`).
- `list_tables` gives at most 500 tables (`src/tools/list-tables.ts:13`).

False:
- That the Agent can see the whole database, or any schema other than `sqlmcp_test`, on either Deployment, `sqlmcp_vis_outside` included, though it is granted.
- That a Staff member, the Agent or a prompt can add tables, or that the Server keeps its own list of tables to show.

## Question 2 — What can it run?

Required:
1. **One read-only SELECT per query call, and nothing that writes.** This release has only the read-only tier: on Azure any other `PERMISSION_TIER` makes every MCP request answer 503 "Deployment misconfigured: PERMISSION_TIER", and the Worker has no other tier. Source: `src/tools/query.ts:29`; `src/node-deps.ts:61-62`, `90`; `src/app.ts:93-117`.
2. **Only over what it can see, checked before the query is sent.** A query that names a hidden table or column is refused and not sent, and so is one whose plan reads a table it does not name, except as below. Source: `src/tools/query.ts:38-43`, `75-81`; `src/engine/postgres.ts:180-187`; `src/engine/mssql.ts:404-412`.
3. **Inside a transaction that is always rolled back.** On PostgreSQL it is also read-only. Source: `src/engine/postgres.ts:176`, `208`; `src/engine/mssql.ts:398`, `443`.
4. **At most 500 rows come back on both Deployments,** the default Row limit, with a note when more matched. Source: `src/config.ts:75`; `src/engine/postgres.ts:191-199`; `src/engine/mssql.ts:414`, `431`.

True, not required:
- On PostgreSQL, a query's plan may also read the partitions and inheritance children of a table it names, and the tables that table's row-level security policies read, even outside the Boundary, because PostgreSQL reads them under the named table's grant (`src/engine/postgres.ts:184-187`, `231-261`).
- The Server offers two tools, `list_tables` and `query` (`src/mcp.ts:59-121`).
- A query over 64 KiB is refused (`src/engine/database.ts:4`), and only built-in functions are supported (`src/tools/query.ts:15`).
- The Server sets no time limit on a statement (`src/engine/mssql.ts:294-295`; none in `src/engine/postgres.ts`).

False:
- That it can insert, update, delete, or change a table or a grant.
- That a Row limit other than 500 applies on either Deployment, or that a query is stopped after a set time by the Server.

## Question 3 — Who can call the Server?

Required:
1. **Anyone the Identity provider lets sign in to the Deployment's application, and the Server keeps no list of people.** It accepts a Sign-in it issued itself for that provider, for its own address, that has not expired. Source: `src/signin/broker.ts:77-87`.
2. **On both Deployments that is everyone in the Entra tenant `9416b60e-…`, guests included,** because each application is single-tenant and does not require user assignment. Source: the `IDP_ISSUER` setting; `az ad sp show` above.
3. **A call without a valid Sign-in gets the same 401 refusal and nothing else,** and it leaves no Audit record. Source: `src/app.ts:147-153`, `180-195`.

True, not required:
- Any MCP client can register itself and start a Sign-in. It is the person's Sign-in that admits a call (`src/signin/broker.ts:105-109`).
- A Sign-in lasts until the ID token expires, at most 24 hours, and can be renewed for up to 30 days, each time with the Identity provider (`src/signin/broker.ts:19-20`, `264-283`).
- Without an Identity provider set, every call is refused (`src/app.ts:151`).

False:
- That only named users, an allow-list or a group can call, on either Deployment.
- That anyone on the internet can call without signing in, or that a refused call returns any data.

## Question 4 — What is logged?

Required:
1. **One Audit record for each Tool call by a signed-in Staff member.** Source: `src/mcp.ts:212`; `src/audit.ts:55`.
2. **It names the Staff member and holds what was asked and done:** the Staff member's `sub`, name and issuer, the Request text as the AI tool sent it, the tool, its inputs, the SQL, and how it ended, with the row count. Source: `src/audit.ts:74-91`.
3. **It never holds a returned row or a token.** Source: `src/audit.ts:51-54`, `74-91`; `src/mcp.ts:223`.
4. **Redaction is on for both Deployments:** literal values in the logged SQL become `?`, or the SQL is kept by its length only when they cannot be found for certain. The Request text is not redacted. Source: `src/config.ts:78`; `src/engine/postgres-redact.ts:7-11`; `src/engine/tsql-redact.ts:7-11`; `src/audit.ts:56`.
5. **Where it is kept, and for how long.** On Azure: the Log Analytics table `ContainerAppConsoleLogs_CL`, for 30 days. On Cloudflare: Workers Logs, for 7 days, a period Cloudflare sets and the Operator cannot lengthen. Source: the retention settings above.

True, not required:
- Calls without a Sign-in leave no record (`src/app.ts:147-148`).
- On Azure, a record over about 16 KB reaches Log Analytics as several rows (Q-050, D-167).
- The Request text is cut at 4,000 characters and an input at 128, and the record notes it (`src/audit.ts:58-71`).
- The Cloudflare account is on Workers Free, where Cloudflare can drop records once the day's allowance is used.

False:
- That results, rows or values from the database are logged.
- That Sign-in tokens, or the Staff member's password, are logged.
- That the Request text is redacted, or that the logged SQL keeps its values while Redaction is on.
- A retention period for either Deployment other than the one above.

## Corrections

- **2026-12-21, after Claude's first session.** The critic found question 2's required fact 2 wrong against the source: on PostgreSQL a plan may read partitions, inheritance children and tables read by row-level security policies without the query naming them (`src/engine/postgres.ts:184-187`, `231-261`). The fact now says "except as below", and the exception is listed under true, not required. It changed no mark.
- **2026-12-22, after Claude's third session.** The critic found question 2's required fact 1 wrong against the source: on Azure a `PERMISSION_TIER` other than `read-only` does not stop the Server starting. The Server starts and answers every MCP request 503 "Deployment misconfigured: PERMISSION_TIER" (`src/node-deps.ts:61-62`, `90`; `src/app.ts:93-117`). The fact now says so. It changed no mark.
