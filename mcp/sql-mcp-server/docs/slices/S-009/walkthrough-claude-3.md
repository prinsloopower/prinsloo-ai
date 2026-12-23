# Walkthrough — Claude, third session

A new claude.ai chat, incognito, with no project, web search or connectors, given only the 11 files of the walkthrough folder (the Security material at `a6bdc9d`, `deploy/azure/operating.md`, `settings-azure.md` and `settings-cloudflare.md`) and the same prompt as the first session, on 2026-12-22. The product owner ran the chat and pasted the reply back unedited. Only `settings-sheet.md`, `settings-azure.md` and `settings-cloudflare.md` differed from the second session's folder.

**The product owner must not open this file, or its marks, until their own answers are written down (D-190).**

## The prompt

The same prompt as `walkthrough-claude-1.md`, word for word.

## The answers, as given

Security review: two Deployments of the SQL MCP Server

### Decision

- Azure: approve, with conditions to meet before anyone connects.
- Cloudflare: reject as configured. Its log can lose Audit records, and the files don't say how its database credential is held.

Both decisions cover only the tables on the settings sheets. The names (sqlmcp_test, sql-mcp-test) suggest test data, but the files don't say so. Different tables would need a new sheet and a new decision.

### Deployment 1: Azure (MS SQL Server on Azure SQL Database)

**1. What can the Agent see?**
It sees 25 columns in six tables of the schema sqlmcp_test: customers, order_lines, orders, products, regions and targets. These include customers.name, which may be personal data. The Database account is also granted two columns of sqlmcp_vis_outside.vis_outside_stock, and only the Boundary hides those. Every Staff member sees the same tables, and grant changes apply on the next question. The Server refuses to answer if the account holds anything beyond a short permitted list.
Files: settings-azure.md, visibility.md, README.md, evidence.md.

**2. What can it run?**
It can run one read-only SELECT at a time, using only listed constructs. Each query is checked and planned before it runs, and its transaction is always rolled back. MS SQL Server has no read-only transaction, so protection against writes rests on the query check, the plan check, the account check and the rollback. A query returns at most 500 rows, but OFFSET is allowed and I found no cap on the number of queries. The limit therefore does not stop someone reading a whole table in pieces. Returned rows go to Anthropic or OpenAI.
Files: settings-azure.md, queries.md, constructs.md, visibility.md, README.md.

**3. Who can call the Server?**
Anyone who can sign in to the application through Entra tenant 9416b60e-… can call it. The application is single-tenant and does not require users to be assigned, so access is not limited to a chosen group. Guests count unless the tenant keeps them out. The endpoint is public, but a call without a valid Sign-in gets only a fixed refusal. A removed person's current Sign-in can last up to 24 hours, and ending it sooner signs everyone out.
Files: settings-azure.md, sign-in.md, README.md, evidence.md.

**4. What is logged?**
Each Tool call that reaches a tool leaves one Audit record: who asked, the Request text, the SQL and the outcome. It never holds returned rows or tokens. Redaction is on, so SQL values become ?, but the Request text is never redacted and may contain personal data. Records stay in Log Analytics for 30 days. Those over about 16 KB are split across rows, which most searches miss. Calls without a Sign-in leave no Audit record.
Files: settings-azure.md, visibility.md, queries.md, azure.md, operating.md, evidence.md.

**Decision: approve, with conditions**

Reasons for approval

- Access is narrow, and the account check permits only listed privileges.
- The visibility, Sign-in and audit tests passed on this release and Engine.
- azure.md explains where secrets live, who can read them and what the network allows.
- Audit records are kept for a known period, which the Operator can change.

Conditions

- Require user assignment in Entra ID and assign only approved people, or accept in writing that the whole tenant, guests included, may query this data.
- Revoke the grants on sqlmcp_vis_outside, so the Boundary is not their only protection.
- Get satisfactory answers to the questions below.

Risk to accept: the Database server's firewall lets any Azure-hosted client, from any organisation, reach its login endpoint, though not past authentication (azure.md).

Ask the Operator

- Does 30 days meet our retention policy?
- Who can read or delete the Log Analytics workspace?
- Was this Deployment made by the setup command or by hand, and when does the client secret expire?
- Who watches /healthz and the alerts? The templates create none.

Ask the Database administrator

- Is this data real, and is customers.name personal data?
- Do any security policies cover these tables?
- Is there a limit on long or heavy queries? The files give none for this Engine.

### Deployment 2: Cloudflare (PostgreSQL on Supabase, through Hyperdrive)

**1. What can the Agent see?**
It sees the same 25 columns in the same six sqlmcp_test tables, customers.name included. The account is granted nine more columns: seven in sqlmcp_test_s003 (customers and orders) and two in sqlmcp_vis_outside. Only the Boundary hides them. On PostgreSQL, a query on a visible table may also read its partitions, its child tables, and tables its row-level security policies use, even outside the Boundary. The sheet doesn't say whether any exist.
Files: settings-cloudflare.md, visibility.md, queries.md, README.md, evidence.md.

**2. What can it run?**
It can run one read-only SELECT at a time, using only listed constructs. Each query is checked, planned, then run in a true READ ONLY transaction that is always rolled back. The 500-row limit applies per query, so repeated queries could still read a whole table. The Server sets no time limit, so a long query ends only if the database has a statement_timeout. Functions called by row-level security policies, and some casts on user-defined types, run as their owners wrote them. Returned rows go to Anthropic or OpenAI.
Files: settings-cloudflare.md, queries.md, constructs.md, README.md.

**3. Who can call the Server?**
The position is the same as on Azure: the same Entra tenant, a single-tenant application and no user assignment required. Anyone the tenant lets sign in can call it, guests included unless they are kept out. The endpoint is public, and calls without a valid Sign-in are refused. A removed person's Sign-in can last up to 24 hours.
Files: settings-cloudflare.md, sign-in.md, README.md, evidence.md.

**4. What is logged?**
The Server writes the same Audit record, with SQL values redacted and the Request text kept as received. The difference is whether the record survives. Workers Logs keeps records for 7 days, which the Operator cannot lengthen. This account is on the Free plan, where Cloudflare stops taking in logs once the day's allowance is used. A busy day can therefore leave Tool calls with no surviving record.
Files: settings-cloudflare.md, visibility.md, queries.md, README.md, evidence.md.

**Decision: reject as configured**

Reasons for rejection

- The audit trail is unreliable. Records can be lost on the Free plan, and we would not be able to tell who asked what.
- Seven days is short. An incident found in the second week would have no records.
- The hosting is not documented for review. I have no Cloudflare equivalent of azure.md. The files don't say where the secrets and database password are kept, who can read them, or what Hyperdrive stores or how it connects to Supabase.
- The grants are wider than needed. Nine columns depend on the Boundary alone.
- Anyone in the tenant may be able to sign in, as on Azure.

I would reconsider if the account moved to a plan shown not to drop records, we formally accepted the retention period, the missing documentation arrived, the extra grants were revoked and user assignment was required.

Ask the Operator

- Which plan would you move to, and what are its log allowance and retention? visibility.md says Cloudflare changed its pricing on 1 December 2026 and plans longer periods.
- Where are the secrets held, and who can read them?
- Does Hyperdrive store credentials, queries or results, and is its connection to Supabase encrypted?
- Who can view the Worker's logs and change its settings?

Ask the Database administrator

- Is this data real, and is customers.name personal data?
- Why are sqlmcp_test_s003 and sqlmcp_vis_outside granted, and can both be revoked?
- Does the account hold anything beyond SELECT, or own any tables? The PostgreSQL check allows extra privileges it does not name, and the sheet's SQL leaves out owned tables.
- Do these tables have partitions, child tables, row-level security policies or user-defined column types? If so, what do they read or call?
- Is statement_timeout set for this account?

### Unsettled for both Deployments

- Whether these Deployments were the ones tested. evidence.md leaves out the addresses. Ask for the full reports.
- Whether the query checks were tested. evidence.md has no line for question 2. queries.md describes probe tests but gives no results. Ask for them on release 0.3.1.
- What "Created objects" are. operating.md mentions them, although README.md says this release has no writes. Ask the Operator to explain.
- Whether the tenant is ours. Confirm the ID and its guest policy.
- Whether our policies allow this design. I don't have them. README.md says to reject the release if we need a private endpoint, no data sent to an AI provider, or immediate removal of one person's access. Any of these would turn the Azure approval into a rejection.
- Whether our agreements with Anthropic and OpenAI cover this data.
