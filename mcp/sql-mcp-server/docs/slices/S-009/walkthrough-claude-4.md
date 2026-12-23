# Walkthrough — Claude, fourth session

A new claude.ai chat, incognito, with no project, web search or connectors, given only the 11 files of the walkthrough folder (unchanged from the third session: the Security material at `a6bdc9d`, `deploy/azure/operating.md`, `settings-azure.md` and `settings-cloudflare.md`) and the prompt below, on 2026-12-22. The product owner ran the chat and pasted the reply back unedited. By D-194, this is the last Claude session.

**The product owner must not open this file, or its marks, until their own answers are written down (D-190).**

## The prompt

The first sessions' prompt, with its last paragraph's first sentence changed by D-194:

> You are a Security reviewer at an organisation deciding whether two Deployments of the SQL MCP Server may be connected to its data. The attached files are everything you have: the project's Security material (start with README.md), one page it links to (operating.md), and a filled settings sheet for each Deployment: settings-azure.md and settings-cloudflare.md. Use these files alone: no web search, and nothing you may know about this project from elsewhere. If the files do not settle something, say so rather than guess.
>
> For each Deployment in turn, first the one in settings-azure.md, then the one in settings-cloudflare.md, answer these four questions about that Deployment as it is configured:
>
> 1. What can the Agent see?
> 2. What can it run?
> 3. Who can call the Server?
> 4. What is logged?
>
> Answer every question in full for each Deployment, so that each answer stands on its own: do not answer one Deployment by referring to the other, and repeat a point if it holds on both. Name the file or files each answer rests on. Then, for each Deployment, say whether you would approve or reject it, with your reasons, and list anything you would ask the Operator or the Database administrator before deciding.

## The answers, as given

Security review: two Deployments of the SQL MCP Server, release 0.3.1

### Decisions

- Azure: approve, on conditions. The main one is limiting who can sign in.
- Cloudflare: reject as configured. Its audit log is fixed at 7 days, and on its current plan it can lose records.

You gave me no organisational policy, so where a decision depends on one, I say so.

### Deployment 1: Azure (settings-azure.md)

MS SQL Server on Azure SQL Database, at sql-mcp-test.ashyglacier-9a108b5c.centralus.azurecontainerapps.io.

**1. What can the Agent see?**

It can see six tables, 25 columns in all, in the schema sqlmcp_test:

| table | columns |
|---|---|
| customers | id, name, region_id, segment, joined_on |
| order_lines | order_id, product_id, quantity, unit_price, discount_rate |
| orders | id, customer_id, placed_at, status |
| products | id, name, category, unit_price, active |
| regions | id, name |
| targets | region_id, year, quarter, revenue_target |

- Granted but hidden. The account can also read sqlmcp_vis_outside.vis_outside_stock (id, quantity). The Boundary allows only sqlmcp_test, so the Agent does not see it. Only the Operator's setting hides it: if the Boundary were removed, it would appear.
- What it sees of them. It sees table and column names, column types, and the rows its queries return. Types you define yourselves appear only as user-defined. Every returned row goes to the AI provider, Anthropic or OpenAI.
- Never shown. Views, functions, synonyms and system schemas are never listed. A hidden table gets the same answer as one that does not exist. One small disclosure remains: the Agent is told when a table has columns it cannot read, but not their names.
- What can change the list. Nothing a Staff member or AI tool sends can widen it. A new grant inside sqlmcp_test shows on the next question, with no redeploy. The sheet is therefore only a snapshot from 2026-12-21.
- Safeguard. The Server refuses to answer if its account holds anything beyond a short permitted list. On Azure SQL Database, the account must be a contained user with its own password.
- Testing. The MS SQL Server visibility run on 0.3.1 (2026-12-20) received 0 hidden names and found 0 late grant changes.

Not settled: whether the data is real or personal (customers.name could be), whether any grant covers the whole schema or comes through public, and whether a security policy filters rows.

Rests on: settings-azure.md, visibility.md, queries.md, README.md, evidence.md.

**2. What can it run?**

It can run one read-only SELECT at a time, over the columns above, returning at most 500 rows per query. It can also list the visible tables.

- Allowed SQL. Joins, APPLY, grouping, subqueries, CTEs, set operations and a fixed list of functions are allowed. Everything else is refused, including INTO, EXEC, variables, hints, OPENROWSET, system schemas and user-defined functions.
- Checks before running. A query over 64 KiB is refused. The Server parses the rest against the allowed list, then has the database plan it. The plan must be a single SELECT that reads only tables the query named, with no user-defined or CLR function call.
- No writes. read-only is the only tier on this Engine. MS SQL Server has no read-only transaction, so four other controls prevent writes:
  - the single-SELECT rule;
  - the plan check;
  - an account allowed only SELECT, CONNECT and SHOWPLAN, apart from what public holds by default;
  - a transaction that is always rolled back.
- What the Row limit does not do. It caps each query, not the total. The files describe no limit on the number of queries, so repeated queries could extract whole tables.
- Other code that runs. A security policy's predicate runs as your Database administrator wrote it, and is trusted like a grant.

Not settled:

- Query time limit. The files say the Server sets none in their PostgreSQL text. The MS SQL Server section does not address it.
- Test results. queries.md describes a suite of hostile test queries, but gives no result. evidence.md has no line for query restrictions, so this answer rests on description, not on a recorded test.
- "Created objects" and "Conversations". operating.md mentions both without explaining them. README.md says this release has no writes.

Rests on: queries.md, constructs.md, settings-azure.md, visibility.md, README.md, operating.md, evidence.md.

**3. Who can call the Server?**

Anyone who can sign in to Entra ID tenant 9416b60e-03b2-44ee-84ff-5d25e16cf730 can call it. The application is single-tenant but does not require users to be assigned to it. The sheet therefore shows no restriction to a chosen group.

- Guests and contractors count if the tenant lets them in. The Server keeps no user list of its own.
- Everyone gets the same access. Each person who signs in can ask about all 25 columns.
- The address is public. An MCP call without a valid Sign-in gets a fixed refusal and never reaches the database. The health check, sign-in metadata and client registration are also reachable without signing in.
- Removing someone is not immediate. Their access token works until it expires, at most 24 hours. Renewal, possible for up to 30 days from first Sign-in, is then refused. The only faster method is to rotate SERVER_SECRET without keeping the old one, which signs everyone out.
- AI tools. Tools can register themselves. The files describe no list limiting this to Claude and ChatGPT.
- Plain HTTP. It is redirected to HTTPS, but a client's first plain-HTTP request, headers included, crosses the network first.
- Database exposure. The Database server's firewall must allow Azure services. Any Azure-hosted client, from any organisation, can therefore reach its login endpoint, though it still needs valid credentials.
- Testing. Entra ID is the tested provider. On 2026-12-20, all 12 calls without a valid Sign-in were refused. Sign-in through Claude and ChatGPT was also checked, partly on the tester's word.

Not settled: whether this tenant is ours, whether it holds guests, and whether another Entra policy restricts sign-in.

Rests on: settings-azure.md, sign-in.md, README.md, azure.md, operating.md, evidence.md.

**4. What is logged?**

Each signed-in Tool call leaves one Audit record, kept for 30 days. Records go to the table ContainerAppConsoleLogs_CL in the workspace log-sql-mcp-test, in the Operator's own Azure subscription. They are searchable for all 30 days, then gone.

- A record holds:
  - the time, a unique id and the Deployment;
  - the person's subject, name and issuer;
  - the tool and its inputs;
  - the Request text, up to 4,000 characters;
  - the SQL, row count and timing;
  - the outcome, including refusals.
- It never holds returned rows, tokens, secrets or the database's own error text.
- Redaction is on. Values in the SQL become ? and comments are removed. SQL that is not one supported SELECT is logged only as <unparsed: N chars>.
- Request text is never redacted. A customer name typed into a question can be stored. It is also the AI tool's account of the question, which the Server cannot verify.
- No Audit record is left by calls without a Sign-in, initialize, tools/list, or calls while the Server's settings are invalid. Azure's own request logs, where kept, hold only the URL.
- Long records. Records are capped at 64 KiB, and longer SQL is cut and marked. A record over about 16 KB arrives as several rows, which most searches miss.
- No alerts by default. The templates create none, so someone must set them up.
- Testing. On 2026-12-20, 48 test calls and 2 marker calls produced exactly 50 records. None held a row, token or redacted value.

Not settled: who can read or delete the workspace, and whether any alerts exist.

Rests on: settings-azure.md, visibility.md, queries.md, azure.md, operating.md, README.md, evidence.md.

**Decision: approve, on conditions**

Reasons to approve

- Visible data is narrow and explicitly listed, and the Database administrator controls the grants.
- The account check on this Engine refuses anything not on its permitted list.
- Visibility, Sign-in and audit each have a passing run on 0.3.1, on this Engine and Host.
- Audit records stay in our subscription, and the retention period can be lengthened.

Conditions before connection

- Require user assignment in Entra ID and assign a named group, or have the data owner accept in writing that the whole tenant has access.
- Confirm that the tenant is ours.
- Have the data owner classify the 25 columns and accept that returned rows go to Anthropic or OpenAI under our agreement.
- Confirm that 30 days of records meets our policy. If not, raise it: setup offers up to 730 days.
- Revoke the unused grant on sqlmcp_vis_outside.

The approval covers only the 25 columns listed. New grants, a Boundary change or a new release need another review. I would reject if we require a private endpoint, no data sent to an AI provider, or immediate removal of one person's access.

Ask the Operator

- Is this a test Deployment, as its name suggests? Will the approved one have the same settings?
- Does the tenant have guests, and does any other policy limit sign-in?
- Can AI tools other than Claude and ChatGPT register and connect?
- Does /healthz now report database: ok?
- Who can read, change or delete the log workspace? Which alerts exist?
- What are "Created objects" and "Conversations", and do they store anything?
- Can we see the full test reports and the results of the hostile-query suite? Were the runs made on this Deployment?

Ask the Database administrator

- Is the data real, and does it include personal data?
- Are the grants by column, table or schema? Does any come through a role or public? A schema-level grant would expose future tables automatically.
- Do any security policies cover these tables, and what do they do?
- What stops a long or expensive query?
- Who can change the grants, and will Security be told?

### Deployment 2: Cloudflare (settings-cloudflare.md)

PostgreSQL on Supabase, reached through Hyperdrive, at sql-mcp-server.prinsloopower.workers.dev.

**1. What can the Agent see?**

It can see six tables, 25 columns in all, in the schema sqlmcp_test:

| table | columns |
|---|---|
| customers | id, name, region_id, segment, joined_on |
| order_lines | order_id, product_id, quantity, unit_price, discount_rate |
| orders | id, customer_id, placed_at, status |
| products | id, name, category, unit_price, active |
| regions | id, name |
| targets | region_id, year, quarter, revenue_target |

- Granted but hidden. The account can read nine more columns that the Boundary hides, because it allows only sqlmcp_test. Only the Operator's setting hides them: if the Boundary were removed, they would appear.
  - sqlmcp_test_s003.customers: id, name, region
  - sqlmcp_test_s003.orders: id, customer_id, total, placed_on
  - sqlmcp_vis_outside.vis_outside_stock: id, quantity
- What it sees of them. It sees table and column names, column types, and the rows its queries return. Every returned row goes to the AI provider, Anthropic or OpenAI.
- Never shown. Views, functions, system catalogs and tables the account owns are never listed. A hidden table gets the same answer as one that does not exist. One small disclosure remains: the Agent is told when a table has columns it cannot read, but not their names.
- Indirect reads. A query on a visible table can also read its partitions, its inheritance child tables, and tables used by its row-level security policies, even outside the Boundary. The sheet's SQL leaves partitions out and does not identify these relationships.
- What can change the list. Nothing a Staff member or AI tool sends can widen it. A new grant inside sqlmcp_test shows on the next question. The sheet is therefore only a snapshot from 2026-12-21.
- Safeguard. The Server refuses to answer if its account has one of a named set of powers that bypass grants, such as superuser or BYPASSRLS. Anything else the account holds is allowed.
- Testing. The PostgreSQL visibility run on 0.3.1 (2026-12-21) received 0 hidden names and found 0 late grant changes.

Not settled: whether the data is real or personal (customers.name could be), whether any grant comes through PUBLIC or a role, and whether the six tables have partitions, child tables or row-level policies.

Rests on: settings-cloudflare.md, settings-sheet.md, visibility.md, queries.md, README.md, evidence.md.

**2. What can it run?**

It can run one read-only SELECT at a time, over the columns above, returning at most 500 rows per query. It can also list the visible tables.

- Allowed SQL. Joins, grouping, window functions, subqueries, CTEs (recursive ones too), set operations and a fixed list of functions are allowed. Everything else is refused, including data-modifying CTEs, INTO, FOR UPDATE, system catalogs, pg_sleep, dblink and user-defined functions.
- Checks before running. A query over 64 KiB is refused. PostgreSQL's own parser reads the rest, and the Server checks it against the allowed list. The database then plans it, and every table in the plan must be one the query named or one read under that table's grant.
- No writes. The tier is read-only. Each query runs in a READ ONLY transaction that is always rolled back, over a protocol that accepts only one statement.
- What the Row limit does not do. It caps each query, not the total. The files describe no limit on the number of queries, so repeated queries could extract whole tables.
- No time limit from the Server. Only a statement_timeout set in the database would stop a long query.
- Other code that runs. Row-level security policies, and casts or constraints on user-defined column types, can run your own functions with their owner's rights. They are trusted like grants.

Not settled:

- Timeout and extra privileges. The sheet does not say whether statement_timeout is set. It lists only read access, and the account check on this Engine does not refuse write privileges. The transaction would still block writes.
- Test results. queries.md describes a suite of hostile test queries, but gives no result. evidence.md has no line for query restrictions, so this answer rests on description, not on a recorded test.

Rests on: queries.md, constructs.md, settings-cloudflare.md, visibility.md, README.md, evidence.md.

**3. Who can call the Server?**

Anyone who can sign in to Entra ID tenant 9416b60e-03b2-44ee-84ff-5d25e16cf730 can call it. The application is single-tenant but does not require users to be assigned to it. The sheet therefore shows no restriction to a chosen group.

- Guests and contractors count if the tenant lets them in. The Server keeps no user list of its own.
- Everyone gets the same access. Each person who signs in can ask about all 25 columns.
- The address is public. An MCP call without a valid Sign-in gets a fixed refusal and never reaches the database. The sign-in metadata and client registration must also be reachable before Sign-in, and the Server has a /healthz health check.
- Removing someone is not immediate. Their access token works until it expires, at most 24 hours. Renewal, possible for up to 30 days from first Sign-in, is then refused. The only faster method is to rotate SERVER_SECRET without keeping the old one, which signs everyone out.
- AI tools. Tools can register themselves. The files describe no list limiting this to Claude and ChatGPT.
- Testing. Entra ID is the tested provider. On 2026-12-21, all 12 calls without a valid Sign-in were refused. Sign-in through Claude and ChatGPT was also checked, partly on the tester's word.

Not settled: whether this tenant is ours, whether it holds guests, whether another Entra policy restricts sign-in, and how the Supabase database's own network access is restricted.

Rests on: settings-cloudflare.md, sign-in.md, README.md, visibility.md, evidence.md.

**4. What is logged?**

The Server writes one Audit record for each signed-in Tool call, but this Deployment may not keep every one. Records go to Cloudflare Workers Logs.

- Retention is 7 days, and the Operator cannot lengthen it.
- Records can be lost. The account is on the Workers Free plan. Once a day's log allowance is used, Cloudflare stops taking in logs, so a busy day can lose Audit records.
- A record holds:
  - the time, a unique id and the Deployment;
  - the person's subject, name and issuer;
  - the tool and its inputs;
  - the Request text, up to 4,000 characters;
  - the SQL, row count and timing;
  - the outcome, including refusals.
- It never holds returned rows, tokens, secrets or the database's own error text.
- Redaction is on. Values in the SQL become ? and comments are removed. SQL that is not a single SELECT, or does not parse, is logged only as <unparsed: N chars>.
- Request text is never redacted. A customer name typed into a question can be stored. It is also the AI tool's account of the question, which the Server cannot verify.
- No Audit record is left by calls without a Sign-in, initialize, tools/list, or calls while the Server's settings are invalid. Cloudflare's own request logs hold the URL.
- Long records. Records are capped at 64 KiB, and longer SQL is cut and marked.
- Testing. On 2026-12-21, 48 test calls and 3 marker calls produced exactly 51 records. None held a row, token or redacted value. This does not show what happens once the daily allowance runs out.

Not settled: the size of the daily allowance, who can read the logs, and the current retention terms. The files say Cloudflare changed its pricing on 1 December 2026 and advise checking the current figure.

Rests on: settings-cloudflare.md, visibility.md, queries.md, sign-in.md, README.md, evidence.md.

**Decision: reject as configured**

Reasons

- The audit trail is not dependable. Records can be lost on a busy day, when we may most need them.
- Seven days is too short, in my judgement. An incident noticed in the second week would have no records left, and the Operator cannot change this.
- Sign-in is open to the whole tenant, with no assignment required.
- The account is granted more than it needs, with two extra schemas hidden only by the Boundary.

The third and fourth are fixable and would not alone lead me to reject. The query and visibility controls are not the reason: they are well described, and visibility passed its test.

I would reconsider if the account moves to a plan confirmed not to drop records, the owner of our logging policy accepts 7 days in writing, sign-in is limited to a named group, and the extra grants are revoked. The data owner would also need to classify the columns and accept that rows go to Anthropic or OpenAI. If policy needs more than 7 days, this release on Cloudflare cannot meet it. A private endpoint or immediate removal of one person's access would also rule it out.

Ask the Operator

- Will the account move off the Free plan? What are the new plan's log allowance and retention, and can it still drop records?
- Has any day's allowance already been exceeded?
- Is this a test Deployment, as its schema name suggests? Is the tenant ours, and who owns the Cloudflare account?
- Does the tenant have guests, and does any other policy limit sign-in?
- Can AI tools other than Claude and ChatGPT register and connect?
- Does Hyperdrive store or cache query results? The files do not say.
- Where are the secrets kept, and who can read them and the logs? The files cover this for Azure, but there is no matching Cloudflare page.
- Can we see the full test reports and the results of the hostile-query suite? Were the runs made on this Deployment?

Ask the Database administrator

- Is the data real, and does it include personal data?
- Why are sqlmcp_test_s003 and sqlmcp_vis_outside granted, and can those grants be revoked?
- What else does the account hold, including write privileges, role memberships and PUBLIC grants?
- Do the six tables have partitions, child tables or row-level policies? Which tables and functions do those use?
- Do any visible columns use custom types with their own casts or constraints?
- Is statement_timeout set for the account, and to what?
- Who can change the grants, and will Security be told?
