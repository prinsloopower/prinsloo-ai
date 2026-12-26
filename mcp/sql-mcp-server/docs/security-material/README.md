# For a Security reviewer: start here

This folder is for the person who decides whether a Deployment of the SQL MCP Server may be connected to your organisation's data. It describes what this release does. To decide about one Deployment, read it beside that Deployment's [settings sheet](settings-sheet.md), which the Operator fills in.

## The four questions

| question | answer for this release | where it is shown |
|---|---|---|
| What can the Agent see? | Only the tables and columns your Database administrator has granted to the Server's Database account, narrowed by the Operator's Boundary if one is set. Nothing a Staff member or an AI tool sends can widen it. A grant or a revoke takes effect on the next question | [visibility.md](visibility.md); the runs that tested it are in [evidence.md](evidence.md) |
| What can it run? | One read-only `SELECT` at a time, over what it can see, checked before it is sent and always rolled back. At most the Row limit of rows comes back. Only if the Operator raises the Permission tier, and the Database administrator grants the changes too, can it also add, change or delete rows of Visible tables with `insert_rows`, `update_rows` and `delete_rows`, at most 100 rows a call, with no undo | [queries.md](queries.md), and the exact list in [constructs.md](constructs.md); changes in [writes.md](writes.md) |
| Who can call the Server? | Anyone your Identity provider lets sign in to the Server's application, guests included if you allow them. The Server keeps no list of its own. Without a Sign-in, a call gets one fixed refusal and nothing else. Only Microsoft Entra ID is tested | [sign-in.md](sign-in.md); the runs that tested it are in [evidence.md](evidence.md) |
| What is logged? | One Audit record for every Tool call: who asked, what the AI tool said they asked, the SQL, and how it ended. It never holds a row the database returned, or a token. With Redaction on, the values in the SQL are replaced by `?`, and a change's values by `<redacted>`. The Request text is kept as it came | [visibility.md](visibility.md), [queries.md](queries.md) and [writes.md](writes.md); on Azure, [azure.md](azure.md) too; the runs that tested it are in [evidence.md](evidence.md) |

## The words used here

| word | what it means |
|---|---|
| Agent | The AI model inside Claude or ChatGPT, which writes the queries and calls the Server |
| Audit record | What the Server logs for one Tool call |
| Boundary | The Operator's setting that names the schemas and tables the Server may ever show, whatever is granted |
| Database account | The database user the Server reads the database as. Its grants decide what the Agent sees |
| Deployment | One running copy of the Server, in one Operator's cloud, connected to one database |
| Host | The Cloudflare or Azure service that runs the Deployment, with the log that keeps its Audit records |
| Operator | The person in your organisation who deploys and runs the Deployment |
| Permission tier | The Operator's setting that decides which tools the Agent is offered: `read-only`, the default, offers no tool that changes data |
| Redaction | The setting that replaces the values in logged SQL with `?` |
| Request text | What the Agent says the Staff member asked. It may differ from the words they typed |
| Row limit | The most rows one query can return |
| Staff member | Anyone who signs in and asks questions, guests included |
| Tool call | One request from the Agent to the Server, by a Staff member who has signed in |

## What to ask the Operator for

Ask for a filled [settings sheet](settings-sheet.md). It holds no secret. This is where the Operator reads each line. On Cloudflare, the settings are the `vars` in the Deployment's own Wrangler file, `wrangler.<worker name>.jsonc`. On Azure, they are in its two parameter files, and this command shows what is running:

```
az containerapp show --name <app name> --resource-group <resource group> --query "properties.template.containers[0].{image:image, env:env}"
```

| line | on Cloudflare | on Azure |
|---|---|---|
| Address | the Worker's address, in the dashboard under Workers & Pages | `publicUrl` in the `.app.bicepparam` file |
| Release | the `version` in `package.json`, in the copy of the code it was deployed from, such as `0.3.1`; then the id of the version that is running, which `npx wrangler deployments status --name <worker name>` shows | the version, such as `0.3.1`, that the image's package page lists beside the running image's tag; then that tag, from the command above |
| Engine, `ENGINE` | always `postgres` | always `mssql` |
| Permission tier, `PERMISSION_TIER` | `vars`; `read-only` when it is not there | `permissionTier`; `read-only` when it is empty |
| Boundary, `BOUNDARY` | `vars`; none when it is not there | `boundary`; none when it is empty |
| Row limit, `ROW_LIMIT` | `vars`; 500 when it is not there | `rowLimit`; 500 when it is empty |
| Redaction, `REDACTION` | `vars`; `on` when it is not there | `redaction`; `on` when it is empty |
| Identity provider, `IDP_ISSUER` | `vars` | `idpIssuer` |
| Log retention | 7 days, which Cloudflare sets and the Operator cannot lengthen; then the account's Workers plan, because the Free plan can lose Audit records on a busy day | the log table's own retention, from the command below: the days records can be searched (`analytics`), then the days they are kept in all (`total`) |
| Public endpoint | always yes in this release | always yes in this release |
| Workers plan | the account's plan, in the dashboard under Workers & Pages: above `read-only`, it must be Workers Paid ([writes.md](writes.md)) | does not apply: there are no Workers on Azure |

On Azure, this command shows the log retention. The table can have a period of its own, so `logRetentionDays` in the `.base.bicepparam` file may not be the one in force. The table exists only once the first Tool call has been logged, so make one Tool call before running it.

```
az monitor log-analytics workspace table show --name ContainerAppConsoleLogs_CL --workspace-name log-<app name> --resource-group <resource group> --query "{analytics:retentionInDays, total:totalRetentionInDays}"
```

The grants come from your Database administrator, not from the Operator. The sheet gives the SQL that lists them.

## What the Server enforces, and what depends on you

**The Server enforces,** whatever the AI tool or the Staff member does:
- a Sign-in on every call;
- visibility by the Database account's grants and the Boundary, read again on every Tool call;
- a refusal to answer while its Database account could read past its grants;
- read-only queries, within the Row limit;
- changes only through the tools the Permission tier offers, to Visible tables, at most 100 rows a call, each call whole or not at all;
- one Audit record for every Tool call, written to the Host's log.

**These depend on your organisation:**
- **Who can sign in.** Everyone your Identity provider lets into the application can ask about everything the account is granted. Guests and contractors count, unless you keep them out there.
- **What is granted.** The Agent sees exactly what the account is granted, so a grant that is too wide is seen in full. Every Staff member sees the same tables. At a tier that allows changes, every Staff member can change whatever the account may change, and the database's own triggers and cascades can reach further, as [writes.md](writes.md) says.
- **Where answers go.** Every row returned goes to the AI provider that runs the Agent, Anthropic or OpenAI, under your own agreement with them.
- **What the request says.** The text of a request is what the AI tool sent. The Server cannot check it against what the Staff member typed.
- **Whether records are kept, and how long.** The Host keeps them, under the limits [visibility.md](visibility.md) and [azure.md](azure.md) give. On Cloudflare, the Free plan can lose Audit records on a busy day, because Cloudflare stops taking in logs once the day's allowance is used.

## Reasons to reject this release

Reject it, or ask for another design, if any of these is a requirement for you:
- **A private endpoint.** Every Deployment in this release has a public HTTPS address, because the hosted AI tools must reach it.
- **No data to an AI provider.** The rows that answer a question always reach one.
- **Audit records kept for a time the Host does not allow.** Cloudflare keeps them 7 days, and that cannot be changed. On Azure, setup offers 30 to 730 days. Azure itself allows from 4 days to 12 years, if the Operator changes the log table's own setting after setup, as [azure.md](azure.md#logs-and-retention) says. That has not been tested with this release.
- **An Identity provider tested with this release,** when yours is not Entra ID.
- **An approval or an undo for changes.** At a tier that allows changes, the Server makes what the Agent sends, within the grants, with no one approving it first, and keeps no copy to undo it from.
- **Taking back one person's access at once.** A Sign-in already given lasts until it expires, at most 24 hours. Ending it sooner signs everyone out.
