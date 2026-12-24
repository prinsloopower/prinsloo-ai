# Azure: what a Deployment on Azure adds

This section is for a Security reviewer of a Deployment on Azure, which serves MS SQL Server from an Azure Container App against Azure SQL Database. It covers what the Azure Deployment kit sets up around the Server: where secrets live and who can read them, how a changed secret reaches the running Server, what the network allows, what is logged and for how long, what the setup command can change, and what Claude sees if it runs that command. What the Agent can see, and the account check, are in [visibility.md](visibility.md). Who can call the Server is in [sign-in.md](sign-in.md).

## In short

- The Server's three secrets live only in a Key Vault made for this Deployment. No secret is a template parameter, and none is ever put on a command line.
- The Container App reads them through a managed identity of its own, which can read secrets in that one vault and do nothing else.
- Every deploy starts a new revision of the Container App, which reads every secret again, and the Operator confirms a rotated secret is live.
- The Database server's firewall must let Azure services in, which lets any Azure-hosted client reach its login endpoint, though not past authentication.
- The setup command makes its changes from a plan the Operator approves, and changes nothing that it did not make. One change can come before the plan: a temporary firewall rule for the Operator's computer, which needs its own yes. Claude can run it for the Operator, and is never shown a secret or a row.
- Audit records go to a Log Analytics workspace in the Operator's subscription, kept for as many days as the Operator chooses.

## Who holds which role

Stage 1 of the kit makes a user-assigned managed identity and a Key Vault that uses Azure role-based access control, not access policies. It makes exactly two role assignments, both scoped to that vault alone:
- **Key Vault Secrets User** for the managed identity, which lets it read secret values and nothing more. The Container App runs as this identity.
- **Key Vault Secrets Officer** for the Operator who deploys, named by their object id, so they can write the secrets.

No role is given on the resource group or the subscription. Deploying stage 1 needs Owner on the resource group, or Contributor together with User Access Administrator or Role Based Access Control Administrator, because it both creates resources and makes those two assignments.

The vault keeps deleted secrets for 7 days, the shortest Key Vault allows. Purge protection is off, so an Operator removing a Deployment can purge the vault at once.

## Which secrets live where

| secret | in the vault as | read by |
|---|---|---|
| the Database account's connection string, `DATABASE_URL` | `DATABASE-URL` | the Container App, through its identity |
| the key every token derives from, `SERVER_SECRET` | `SERVER-SECRET` | the Container App, through its identity |
| the previous key, `SERVER_SECRET_PREVIOUS`, during a rotation only | `SERVER-SECRET-PREVIOUS` | the Container App, through its identity |
| the Identity provider client's secret, `IDP_CLIENT_SECRET` | `IDP-CLIENT-SECRET` | the Container App, through its identity |

The Container App refers to each one by name, without a version, so it reads the current value. Neither template takes a secret as a parameter, so no secret appears in a deployment's history in Azure. The setup command writes each one to the vault in the body of an encrypted request, and makes `SERVER_SECRET` from 32 random bytes. An Operator who works by hand writes each one from a file deleted straight afterwards, never on a command line. The Operator's own parameter files hold no secret, and are kept out of git.

The Database account is a contained user with a password in the Azure SQL Database, and the Server refuses any other kind, the Container App's managed identity included, as [visibility.md](visibility.md) explains.

## How a changed secret reaches the Server

On Container Apps, secrets belong to the app, not to a revision. Changing a secret in the vault starts no new revision, and the platform refreshes its copy on its own schedule, within 30 minutes. So every deploy of stage 2 starts a new revision, with a suffix taken from the deploy time, and that revision reads each secret again. Only one revision is active at a time.

After a rotation, the Operator confirms the new value is live:
- the new revision is the only active one, and it is running;
- for the Database password, `/healthz` reports `database: ok`;
- for `IDP_CLIENT_SECRET`, a fresh Sign-in completes after the old client secret is deleted at the Identity provider. Entra ID keeps several client secrets valid at once, so a Sign-in before the deletion proves nothing;
- for a leaked `SERVER_SECRET`, a token issued before the rotation is refused.

If a check fails, the Operator restarts the active revision and checks again. If it still fails 30 minutes after the vault change, the reference is wrong, not late.

An ordinary `SERVER_SECRET` rotation keeps the previous key for 30 days, the longest a Refresh token lasts, so Staff members stay signed in. The previous key is made live before the new one is written, so no replica ever has the new key without the old.

## The firewall

The Container App runs on the consumption plan, which has no fixed outbound address. The Database server's firewall therefore needs "Allow Azure services and resources to access this server" turned on. That lets any client hosted in Azure, in any organisation, reach the server's login endpoint. It does not get them past authentication: they still need an account and its password, and the Server's own account is a contained user that holds only the grants the Database administrator gives it. Private networking between the Container App and the Database is not part of this release.

## Health checks

The Container App's liveness probe is a TCP connection to port 8080. It is not a request to `/healthz`, which also checks the Database, because that would restart a healthy container whenever the Database could not be reached. The Operator watches `/healthz` from outside instead, with an HTTPS monitor of their choice, and is told to call a human at 3 failures in a row.

The Container App serves HTTPS only. Its ingress redirects plain HTTP to HTTPS, so a client's first plain-HTTP request, headers included, still crosses the network before the redirect.

## The setup command

`npm run setup:azure` makes a Deployment and changes or removes it. It runs on the Operator's own computer, with the Operator's own Azure sign-in, so it can do what that person can do and no more. It is a separate program from the Server, which never runs any of it.

- **A plan first.** It prints what it will create, change and grant, with a code. It makes those changes only when it is given that code, and refuses if the values, the grants or what is in Azure have changed since. Only the temporary firewall rule below can come before the plan.
- **What it can reach.** In Azure, the resource group it was given, the Database server's firewall, and the registration of resource providers for the subscription. In Entra ID, in the directory of the chosen subscription, one application registration and its entry in the directory. In the Database, one account and its grants. [The Azure reference page](../../deploy/azure/operating.md) lists every change, with the call or SQL behind it.
- **What it leaves alone.** It marks what it makes, and changes or deletes nothing without this Deployment's mark. It never deletes a resource group, a Database server or a database, never gives a role beyond the two above, never lifts a denial, and never changes whether the Database server accepts public connections or sign-in with a password.
- **How it signs in to the Database.** With an access token for the Operator's own Azure sign-in, over an encrypted connection whose certificate is checked. It asks for no administrator password. It reads SQL Server's catalog: the names and types of tables and columns, and who is granted what. It reads no row of any table.
- **The firewall.** When the Database server's firewall blocks the Operator's computer, setup adds a rule for that one address and removes it when the command ends, after a failure or an interruption too. If the command is killed outright, the rule stays until setup next runs. Reading the Database needs the Operator's yes to that rule. Approving a plan includes it.
- **Secrets.** Setup makes the Server's secret, the Database account's password and the client secret. It holds each in memory, and sends it only in the body of an encrypted request to the Database or the vault. It prints none, writes none to a file, and puts none on a command line. A secret that another person made is typed by the Operator, hidden, and goes straight to the vault.

Once a Deployment is made, nothing of setup's stays in the Server. Setup is needed again within a year, to replace the client secret before it expires: an `apply` does it, or it is renewed by hand as `deploy/azure/operating.md` says.

## What Claude sees

The kit has a skill for Claude Code, `/deploy-azure`, with which Claude runs the setup command and asks the Operator for what it needs. Using it is a choice: the same command works without Claude.

- **What goes to Anthropic.** What the Operator types, and what setup prints, are part of the conversation: the names and ids of the subscription, the resource groups, the Database server and the database, the plan, and error messages. If the Operator agrees to list the Database's tables, the table and column names go to Anthropic too. The skill has Claude say so first, and offer that the Operator types the tables they want instead.
- **What does not.** The setup command never shows a secret or a row of data, to Claude or to the Operator. A secret from another person is typed in the Operator's own terminal, not in the conversation.
- **What Claude may run.** The kit's permission rules for Claude Code refuse the commands that read the vault's secrets or get an access token. They make Claude Code ask the Operator before any other `az` command, before setup applies a plan or removes a Deployment, and before it opens the firewall.
- **The limit of that.** Those rules match the text of a command, so they stop a mistake, but not a determined attempt: the same thing can be written another way. The Operator's Azure sign-in can read the vault, and Claude Code runs commands as the Operator. So the Operator reads each command Claude Code asks about before approving it. An organisation that does not accept this can run the setup command without Claude, with the same result.

## Logs and retention

The Server writes each Audit record, and each operational line, to its standard output. The Container Apps environment sends that output to a Log Analytics workspace that stage 1 makes in the Operator's own subscription. Nothing leaves the Operator's Host.

**Long records are split.** An Audit record over about 16 KB reaches Log Analytics as several rows, because the platform cuts long lines. A very long query makes one, and so can a change of many rows at a Permission tier that allows changes, even with Redaction on. Nothing is lost, but no single row is a whole record, so most searches do not find it. [The reference page](../../deploy/azure/operating.md#11-monitoring) gives one that does.

The workspace keeps records for the number of days the Operator gives stage 1. The template has no default for it, so the choice cannot be skipped. Stage 1 offers 30 to 730 days. For another period, the Operator changes the retention of the log table itself, `ContainerAppConsoleLogs_CL`, after setup. By Microsoft's documentation, read on 2026-12-19, a table can keep records from 4 days to 12 years, and those past the table's analytics retention, at most 730 days, are read only through a search job. That has not been tested with this release, so a policy that needs it needs a trial first. A deleted workspace is soft-deleted for 14 days, its records with it, unless the Operator deletes it for good.

**Platform request logs.** Wherever Azure keeps its own record of requests to the Container App, outside the Server's control, that record holds each request's URL, including the connector URL, `/mcp`, for blocked calls that leave no Audit record too. The URL names no tables, and holds no question and no answer.
