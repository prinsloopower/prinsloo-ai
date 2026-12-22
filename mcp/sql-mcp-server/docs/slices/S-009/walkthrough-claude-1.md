# Walkthrough — Claude, first session

A new claude.ai chat, incognito, with no project, web search or connectors, given only the 11 files of the walkthrough folder (the Security material at `07bf27f`, `deploy/azure/operating.md`, `settings-azure.md` and `settings-cloudflare.md`) and the prompt below, on 2026-12-21. The product owner ran the chat and pasted the reply back unedited.

**The product owner must not open this file, or its marks, until their own answers are written down (D-190).**

## The prompt

> You are a Security reviewer at an organisation deciding whether two Deployments of the SQL MCP Server may be connected to its data. The attached files are everything you have: the project's Security material (start with README.md), one page it links to (operating.md), and a filled settings sheet for each Deployment: settings-azure.md and settings-cloudflare.md. Use these files alone: no web search, and nothing you may know about this project from elsewhere. If the files do not settle something, say so rather than guess.
>
> For each Deployment in turn, first the one in settings-azure.md, then the one in settings-cloudflare.md, answer these four questions about that Deployment as it is configured:
>
> 1. What can the Agent see?
> 2. What can it run?
> 3. Who can call the Server?
> 4. What is logged?
>
> Give each answer in a short paragraph, and name the file or files it rests on. Then, for each Deployment, say whether you would approve or reject it, with your reasons, and list anything you would ask the Operator or the Database administrator before deciding.

## The answers, as given

Security review: two SQL MCP Server Deployments, release 0.3.1

| Deployment | Decision |
|---|---|
| Azure (MS SQL Server) | Approve with conditions, for the six tables on its sheet only |
| Cloudflare (PostgreSQL) | Reject as configured, mainly because Audit records can be lost |

I don't have your organisation's policies, so where a decision depends on one, I say so.

### Deployment 1: Azure (settings-azure.md)

**1. What can the Agent see?**
It can see 25 columns in six tables of the schema sqlmcp_test: customers, order_lines, orders, products, regions and targets. These include customers.name, which may be personal data. The account is also granted two columns of sqlmcp_vis_outside.vis_outside_stock, but the Boundary hides them. Only that setting does so, because the grant itself is live. Staff members and AI tools cannot widen the view, and a grant or revoke takes effect on the next question. A run on MS SQL Server with 0.3.1 received no hidden names.
Files: settings-azure.md, visibility.md, README.md, evidence.md

**2. What can it run?**
It can run one SELECT at a time, from a fixed list of constructs, over the columns above. Each query is planned before it runs and is always rolled back.

- Writes: MS SQL Server has no read-only transaction. Writes are kept out by the query check, the plan check, the account check and the rollback.
- Row limit: 500 rows per query. This is not a cap on extraction, because OFFSET is allowed and repeated queries could page through a whole table.
- Testing: evidence.md has no run for the query check. queries.md describes a probe suite but gives no dated result.

Files: settings-azure.md, queries.md, constructs.md, visibility.md, evidence.md

**3. Who can call the Server?**
Anyone who can sign in to the application in Entra tenant 9416b60e-… can call it. The application is single-tenant but does not require user assignment, so in practice that means everyone in the directory, including any guests your Entra settings allow. The address is public, but a call without a Sign-in is refused. In the test, all 12 such calls were refused. A removed person's current Sign-in can last up to 24 hours. Ending it sooner signs everyone out.
Files: settings-azure.md, sign-in.md, README.md, evidence.md

**4. What is logged?**
Each Tool call leaves one Audit record in Log Analytics.

- It holds: who asked, the request as the AI tool sent it, the tool, the SQL and the outcome. It never holds returned rows or tokens.
- Redaction: this is on, so values in the SQL become ?. The Request text is never redacted and may contain personal data.
- Retention: 30 days, both searchable and in total.
- Gaps: calls without a Sign-in leave no Audit record. Records over about 16 KB are split across rows, so ordinary searches miss them.

Files: settings-azure.md, visibility.md, queries.md, azure.md, operating.md, evidence.md

**Decision: approve with conditions**

Reasons:
- Visibility is narrow and set by database grants.
- The account check refuses any permission not on its list.
- Secrets handling is documented, using a Key Vault and a narrowly scoped identity.
- Visibility, sign-in and audit runs passed on this Engine and release.

Conditions before connection:
- Require user assignment in Entra ID and assign only approved people, or have the data owner accept access for the whole directory in writing.
- Revoke the grant on sqlmcp_vis_outside.vis_outside_stock.
- Get satisfactory answers to questions 1 to 5 below.
- Treat any new grant, or any change to the Boundary, Redaction or release, as needing a new review.

Risks you would be accepting:
- There is a public endpoint.
- Rows go to an AI provider.
- Removing one person can take up to 24 hours.
- The Database server's firewall lets any Azure-hosted client reach its login endpoint, though not past authentication (azure.md).

If policy forbids any of these, or needs more than 30 days of records, reject it as configured. Setup allows up to 730 days.

Questions for the Operator:
1. Are the Entra tenant and hosting account ours? Who is in the tenant, guests included, and is MFA enforced? The files do not say.
2. Can we restrict which AI tools connect? AI tools register themselves, and sign-in.md describes neither an allow-list nor a consent screen.
3. Do our agreements with Anthropic and OpenAI cover this data?
4. Can we see the full test reports, and a dated result for the query probe suite on 0.3.1? Were the runs made on this Deployment? evidence.md does not say.
5. Who can read the logs, and does 30 days meet our policy?
6. Was this built with the kit as azure.md describes, and are /healthz and the alerts monitored? The kit creates no alerts.

Questions for the Database administrator:
7. What data is in these tables? The schema name suggests test data, but the files do not confirm it. Is customers.name a person or a company?
8. Do any of these tables have security policies? Their predicates are trusted like grants.
9. What stops a long or expensive query? The files give no time limit for this Engine.

### Deployment 2: Cloudflare (settings-cloudflare.md)

**1. What can the Agent see?**
It can see the same 25 columns in the same six sqlmcp_test tables, this time in PostgreSQL on Supabase. Nine more granted columns are hidden only by the Boundary: seven in sqlmcp_test_s003 (customers and orders) and two in sqlmcp_vis_outside. PostgreSQL has one exception. Partitions, inheritance child tables and tables read by row-level security policies can be read through a visible table, even from outside the Boundary. The sheet does not show whether any exist here. The visibility run passed on this Engine and release.
Files: settings-cloudflare.md, visibility.md, queries.md, evidence.md

**2. What can it run?**
It can run one SELECT at a time from the PostgreSQL list, up to 500 rows per query, with the same paging caveat. Queries run in a real read-only transaction that is always rolled back, which is a stronger barrier to writes than on Azure. The account check is weaker: it refuses only named routes, such as superuser, and allows anything else the account holds. The sheet lists only readable columns, so it would not reveal write grants. The Server sets no time limit. Again, evidence.md has no run for the query check.
Files: settings-cloudflare.md, queries.md, constructs.md, visibility.md, evidence.md

**3. Who can call the Server?**
The answer is the same as for Azure: anyone who can sign in to the application in the same Entra tenant, with no assignment required and guests included if allowed. The address is public, and all 12 calls without a valid Sign-in were refused in the test. Removing someone can take up to 24 hours.
Files: settings-cloudflare.md, sign-in.md, README.md, evidence.md

**4. What is logged?**
The Audit record has the same content, with Redaction on and the Request text unredacted. Records go to Workers Logs, which keeps them for 7 days, and the Operator cannot extend that. The account is on the Free plan, where Cloudflare stops taking in logs once the daily allowance is used. The Server is designed to write a record for every Tool call, but this Deployment cannot promise to keep each one. The audit run passed, but it does not test a day when the allowance runs out.
Files: settings-cloudflare.md, visibility.md, queries.md, README.md, evidence.md

**Decision: reject as configured**

Reasons:
- Audit records can be lost. Nothing in the files says calls stop when logging does, so data could be read with no lasting record.
- Outsiders might be able to trigger that loss. The endpoint is public, the Server has no rate limit, and sign-in.md says blocked requests are also recorded in Workers Logs. If those count towards the allowance, anyone could use it up. This is my inference, and the files do not settle it.
- Seven days is short for investigating an incident, and it is fixed.
- Hosting is not documented in these files. No Cloudflare page matches azure.md, so I cannot tell where secrets live, who can read them, or how the connection through Hyperdrive to Supabase is protected.
- Access and grants are too broad. The whole directory may be able to sign in, and nine granted columns rely on the Boundary alone.

What would change my decision:
- A plan confirmed not to drop records.
- Written acceptance of 7-day retention.
- Documentation of secrets and the database connection.
- User assignment required in Entra ID.
- The extra grants revoked.

If policy needs more than 7 days of records, this release cannot meet it on Cloudflare.

Questions for the Operator (questions 1 to 4 above apply here too). In addition:
- Is prinsloopower.workers.dev in an account our organisation controls?
- Which paid plan would you use, and can it still drop records? Do blocked requests count towards the allowance?
- Where are the database credentials, SERVER_SECRET and the client secret kept, and who can read them?
- What does Hyperdrive hold or cache, and is the connection encrypted all the way to Supabase?
- Who can read Workers Logs?

Questions for the Database administrator (question 7 above applies here too). In addition:
- Does sqlmcp_reader hold anything beyond SELECT, belong to any role, or own any tables?
- Why are sqlmcp_test_s003 and sqlmcp_vis_outside granted, and can both be revoked?
- Are any visible tables partitioned or inherited, or do any have row-level security policies? If so, what do the policies read, and which functions do they call?
- Do any visible columns use custom types with their own casts? queries.md says these are trusted like grants.
- Is a statement_timeout set for the account?
