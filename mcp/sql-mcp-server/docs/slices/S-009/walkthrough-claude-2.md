# Walkthrough — Claude, second session

A new claude.ai chat, incognito, with no project, web search or connectors, given only the 11 files of the walkthrough folder (the Security material at `dd4fe62`, `deploy/azure/operating.md`, `settings-azure.md` and `settings-cloudflare.md`) and the same prompt as the first session, on 2026-12-22. The product owner ran the chat and pasted the reply back unedited. Only `visibility.md` differed from the first session's folder.

**The product owner must not open this file, or its marks, until their own answers are written down (D-190).**

## The prompt

The same prompt as `walkthrough-claude-1.md`, word for word.

## The answers, as given

Security review of two SQL MCP Server Deployments

### Decisions

- Azure: approve with conditions, for the data on its settings sheet only.
- Cloudflare: reject as configured, mainly because it can lose Audit records and the files don't cover how it is hosted.

The files don't state our own requirements. If we need a private endpoint, no data sent to an AI provider, or immediate removal of one person's access, README.md says to reject this release, and that applies to both Deployments.

### Deployment 1: Azure (MS SQL Server)

**1. What can the Agent see?**
It sees six tables in the schema sqlmcp_test, 25 columns in all: customers, order_lines, orders, products, regions and targets. These include customer names. The account is also granted two columns of sqlmcp_vis_outside.vis_outside_stock, but the Boundary hides them, so only that setting keeps them out. Every Staff member sees the same tables. Grants are re-read on every call, and the Server refuses to answer if the account holds anything beyond a short permitted list. The visibility test passed on MS SQL Server with release 0.3.1.
Files: settings-azure.md, visibility.md, README.md, evidence.md.

**2. What can it run?**
It can run one SELECT at a time, using only listed constructs, over those columns. Each query is checked, planned, then run in a transaction that is always rolled back. MS SQL Server has no read-only transaction, so blocking writes relies on the query check, the plan check and the account check. Each query returns at most 500 rows. That does not cap the total taken, because OFFSET is allowed and the files describe no limit on the number of queries. evidence.md has no run that tests the query check. queries.md describes a probe suite but gives no result for it.
Files: settings-azure.md, queries.md, constructs.md, visibility.md, evidence.md.

**3. Who can call the Server?**
Anyone with an account in the Entra ID tenant on the sheet can call it, including any guests. The application is single-tenant but does not require users to be assigned to it. The address is public, but a call without a valid Sign-in gets only a fixed refusal. A removed person's current Sign-in can last up to 24 hours. The sign-in test passed on MS SQL Server with release 0.3.1.
Files: settings-azure.md, sign-in.md, README.md, evidence.md.

**4. What is logged?**
Each Tool call leaves one Audit record: who asked, the request as the AI tool worded it, the SQL and the outcome. It never holds returned rows or tokens. Redaction is on, so values in the SQL become ?, but the Request text is not redacted and may contain personal data. Records are kept for 30 days in Log Analytics. Those over about 16 KB are split across several rows, which most searches miss. Calls without a Sign-in leave no Audit record. The audit test passed on MS SQL Server with release 0.3.1.
Files: settings-azure.md, visibility.md, queries.md, azure.md, operating.md, evidence.md.

**Decision: approve with conditions**

Reasons

- The visible data is narrow and explicitly listed.
- The account check is strict: anything not on its list is refused.
- azure.md explains where secrets live and who is given access to them.
- Log retention can be lengthened.

Conditions before connection

- Require user assignment in Entra ID and assign only approved people, or have the data owner accept in writing that the whole tenant has access.
- Revoke the sqlmcp_vis_outside grant, or have its purpose explained.
- Confirm that 30 days of logs meets our policy, or lengthen it.
- Confirm that our agreements with Anthropic and OpenAI cover this data.
- Require a new settings sheet and review for any change to the grants, Boundary, Redaction or release. The names suggest a test Deployment, so this approval does not extend to production data.

Accepted risk: the database firewall must admit all Azure-hosted clients, from any organisation, as far as the login endpoint (azure.md).

Questions for the Operator

- Is the tenant 9416b60e-… ours, and how many accounts and guests does it hold?
- Were the evidence.md tests run on this Deployment with these settings? They are dated 2026-12-20, the day before the sheet, and the reports are withheld. May we see them?
- What were the results of the query probe suite for 0.3.1?
- Who can read the Log Analytics workspace, and who else can administer the vault or resource group?
- Can we restrict which AI tools connect? The files describe tools registering themselves and show no setting that limits them to Claude and ChatGPT.
- Who watches /healthz and the alerts? The templates create none.

Questions for the Database administrator

- Is this real or test data, and does customers.name identify individuals?
- Do any security policies apply to these tables? They are trusted like grants.
- What stops a long-running query? The files don't clearly settle this for MS SQL Server.

### Deployment 2: Cloudflare (PostgreSQL on Supabase)

**1. What can the Agent see?**
It sees the same six tables and 25 columns in sqlmcp_test, including customer names. The account is granted nine more columns: seven in sqlmcp_test_s003 and two in sqlmcp_vis_outside. Only the Boundary hides them. PostgreSQL can also read partitions, inheritance child tables and tables used by row-level security policies through a visible table, even outside the Boundary. The sheet would not reveal whether that applies here. The visibility test passed on PostgreSQL with release 0.3.1.
Files: settings-cloudflare.md, visibility.md, queries.md, evidence.md.

**2. What can it run?**
It can run one checked SELECT at a time, in a genuinely read-only transaction that is always rolled back. Each query returns at most 500 rows, with the same caveat about repeated queries. The Server sets no time limit, so a long query ends only if the database has a statement_timeout. The account check is looser than on Azure: it refuses named dangerous privileges and allows anything else. The sheet lists only read access, so any write privileges would not show. As on Azure, there is no evidence run for the query check.
Files: settings-cloudflare.md, queries.md, constructs.md, visibility.md, evidence.md.

**3. Who can call the Server?**
The answer is the same as for Azure: anyone in the same Entra ID tenant, including any guests, because assignment is not required. The address is public, unauthenticated calls are refused, and a removed person's Sign-in can last up to 24 hours. The sign-in test passed on PostgreSQL with release 0.3.1.
Files: settings-cloudflare.md, sign-in.md, README.md, evidence.md.

**4. What is logged?**
The Server writes the same Audit record, with Redaction on and the Request text unredacted. Keeping it is the problem. Cloudflare holds records for 7 days, which the Operator cannot extend. This account is on the Free plan, where Cloudflare stops taking in logs once the daily allowance is used, so a busy day can lose records. The audit test passed on PostgreSQL with release 0.3.1, but it does not show that records survive a busy day.
Files: settings-cloudflare.md, visibility.md, queries.md, README.md, evidence.md.

**Decision: reject as configured**

Reasons

- The audit trail is unreliable. Records can be lost on the Free plan, and we could not investigate anything older than 7 days.
- The hosting is not documented. Nothing here matches azure.md for Cloudflare. The files don't say where its secrets live, who can read them or the logs, or how Supabase is protected. Hyperdrive, which carries the database traffic, appears only on the settings sheet.
- Ownership is unclear. The address contains prinsloopower, the same name as the project's publisher. It may run in the publisher's account rather than ours, but the files don't settle this.
- Access is too broad. The whole tenant can sign in, and nine granted columns are hidden only by the Boundary.

What would change my mind: a plan that does not drop records, written acceptance of 7-day retention, hosting documentation, confirmed ownership, required user assignment, and removal of the surplus grants. If policy needs more than 7 days of logs, this Deployment cannot meet it in this release.

Questions for the Operator

- Who owns the Cloudflare and Supabase accounts, and who can administer them?
- Where are the secrets kept, and who can read them and the logs?
- Does Hyperdrive store or cache query results?
- Has the daily log allowance ever been reached, and would a paid plan remove that limit?
- The Azure questions about the tenant, test reports, probe results, AI tools and monitoring apply here too.

Questions for the Database administrator

- What does the account hold beyond SELECT, including through roles and PUBLIC? Does it own any tables?
- Why are sqlmcp_test_s003 and sqlmcp_vis_outside granted?
- Do the visible tables have partitions, child tables or row-level security policies? What do those policies read, and which functions do they call?
- Do any visible columns use custom types with their own casts?
- Is a statement_timeout set for the account?
- Is this real or test data, and does customers.name identify individuals?
