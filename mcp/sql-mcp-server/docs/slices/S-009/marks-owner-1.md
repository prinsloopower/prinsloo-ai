# Marks — the product owner, first answers

Marked on 2026-12-23 by a fresh critic against `answer-key.md`.

| Deployment | Q1 | Q2 | Q3 | Q4 | total |
|---|---|---|---|---|---|
| Azure | miss | miss | miss | miss | 0 of 4 |

Every statement in the four answers is true against the source and the Azure settings. None of them is false. But each answer is one line, and each leaves out required facts that are not stated anywhere else in the answers. Q1 gives the result, six tables, but not why: the account's grants, the Boundary, and that nothing can widen it. Q2 gives read-only SELECT, but not the visibility check, the rollback or the 500-row limit. Q3 comes closest. It gives the tenant, but not that an unsigned call gets only a 401 and leaves no record. Q4 gives one record per signed-in Tool call, but not what the record holds, what it never holds, Redaction, or where it is kept and for how long. The decision line is not marked. Its phrase "only authorized users" could be misread, as noted under Q3.

## Azure Q1 — miss

Answer: "Six tables".

1. **Only what `sqlmcp_reader` is granted, and only the granted columns.** Missing. The answer does not say the view comes from the Database account's grants, or that only granted columns are shown. Nothing in the other answers says so either.
2. **Narrowed by the Boundary to `sqlmcp_test`, so the `sqlmcp_vis_outside` grant is hidden. The result is 25 columns in six tables.** Partly stated. "Six tables" matches the result: `settings-azure.md:28-52` lists six tables in `sqlmcp_test`. But the Boundary and the schema are not named, and nothing says the granted table outside it is hidden. A reader who sees the 27 rows on the sheet could only arrive at six tables by applying the Boundary. Still, the answer does not state it. Missing as a stated fact.
3. **Nothing the Staff member or the Agent sends can widen it, and grants are read again on every call.** Missing.

False statements: none. Six is the right count of visible tables (`settings-azure.md:13`, `28-52`; `src/visibility.ts:75`).

## Azure Q2 — miss

Answer: "A read-only select statement and list the tables".

1. **One read-only SELECT per query call, and nothing that writes.** Stated. "A read-only select statement" is singular and read-only, which matches `src/tools/query.ts:14` and `29` ("exactly one SELECT, which only reads"). The decision line, "no destructive actions allowed", says the same.
2. **Only over what it can see, checked before the query is sent.** Missing.
3. **Inside a transaction that is always rolled back.** Missing.
4. **At most 500 rows come back.** Missing.

False statements: none. "List the tables" is true and not required. It is the `list_tables` tool (`src/mcp.ts:61-72`), which lists only the visible tables (`src/tools/list-tables.ts:32-34`).

## Azure Q3 — miss

Answer: "Anyone who can sign in to Entra ID tenant".

1. **Anyone the Identity provider lets sign in to the application. The Server keeps no list of people.** Counts (judgement). "Anyone who can sign in" states that the sign-in alone decides. A rule that admits "anyone" who signs in implies there is no list of people. This matches `src/signin/broker.ts:77-87`, which checks only the token's issuer, audience and expiry.
2. **On this Deployment that is everyone in the Entra tenant `9416b60e-…`, guests included.** Counts (judgement). The answer names the Entra ID tenant. The sheet names only one tenant (`settings-azure.md:16`), so "the tenant" is unambiguous. Guests who can sign in to the tenant fall under "anyone who can sign in to" it. The answer does not name guests or the single-tenant, no-assignment settings, but its meaning covers them.
3. **A call without a valid Sign-in gets the same 401 refusal and nothing else, and leaves no Audit record.** Missing. Q4 says a record is written "for each signed-in Tool call". That implies unsigned calls are not recorded, but it does not plainly say so, and nothing anywhere states the 401 or that a refused call returns no data.

False statements: none in the answer. One point in the decision: "only authorized users". If it means users the Entra tenant lets sign in, it is true. If it means a named list or group the Operator has authorised, it is false. User assignment is not required (`settings-azure.md:16`), and the Server keeps no list (`src/signin/broker.ts:77-87`). Every member and guest of the tenant can call. The decision is not marked, but this reading is worth checking before approval.

## Azure Q4 — miss

Answer: "The Server writes one Audit record for each signed-in Tool call".

1. **One Audit record for each Tool call by a signed-in Staff member.** Stated, almost word for word (`src/mcp.ts:212`; `src/audit.ts:51-55`; `src/app.ts:147-154`).
2. **It names the Staff member and holds what was asked and done: `sub`, name, issuer, Request text, tool, inputs, SQL, outcome with row count.** Missing.
3. **It never holds a returned row or a token.** Missing.
4. **Redaction is on: literals in the logged SQL become `?`. The Request text is not redacted.** Missing.
5. **Kept in `ContainerAppConsoleLogs_CL` for 30 days.** Missing.

False statements: none. The decision's "logs the tool calls for auditing purposes" is true.

## Claims checked against the source

Claims the key does not cover, or covers only in part:

- **"Six tables" (Q1).** True. The Boundary is `sqlmcp_test` (`settings-azure.md:13`), and the grants there fall in six tables: `customers`, `order_lines`, `orders`, `products`, `regions`, `targets` (`settings-azure.md:28-52`). The seventh granted table, `sqlmcp_vis_outside.vis_outside_stock` (`settings-azure.md:53-54`), is outside the Boundary and hidden (`src/visibility.ts:75`).
- **"A read-only select statement" (Q2).** True. The query tool runs "one read-only SELECT" (`src/tools/query.ts:14`) and refuses anything else (`src/tools/query.ts:29`).
- **"list the tables" (Q2).** True. `list_tables` is one of the Server's tools (`src/mcp.ts:61-72`). It lists only the tables the Agent can see, within the Boundary (`src/tools/list-tables.ts:32-34`).
- **"Anyone who can sign in to Entra ID tenant" (Q3).** True. The broker accepts any Sign-in from the configured issuer for its address that has not expired (`src/signin/broker.ts:77-87`). The issuer is the single tenant `9416b60e-…`, and the application does not require assignment (`settings-azure.md:16`).
- **"one Audit record for each signed-in Tool call" (Q4).** True. Each Tool call ends in `writeAudit` (`src/mcp.ts:159-163`, `212`). A call with no Sign-in is stopped first and leaves no record (`src/app.ts:147-153`).
- **"no destructive actions allowed" (decision).** True for this Deployment: read-only tier (`settings-azure.md:12`; `src/tools/query.ts:29`).
- **"only authorized users" (decision).** Ambiguous. See Q3.

## Key

I found nothing in the key that the source contradicts for these four questions on Azure. The lines I checked agree with it: `src/signin/broker.ts:77-87`, `src/app.ts:147-153`, `180-195`, `src/audit.ts:51-91`, `src/mcp.ts:171-173`, `194`, `212`, `223`, `src/tools/query.ts:14`, `29`, `38-43`, `src/tools/list-tables.ts:13`, `32-34`, and `settings-azure.md`. No correction is needed.
