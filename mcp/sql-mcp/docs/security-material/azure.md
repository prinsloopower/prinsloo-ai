# Azure: what a Deployment on Azure adds

This section is for a Security reviewer of a Deployment on Azure, which serves MS SQL Server from an Azure Container App against Azure SQL Database. It covers what the Azure Deployment kit sets up around the Server: where secrets live and who can read them, how a changed secret reaches the running Server, what the network allows, and what is logged and for how long. What the Agent can see, and the account check, are in [visibility.md](visibility.md). Who can call the Server is in [sign-in.md](sign-in.md).

## In short

- The Server's three secrets live only in a Key Vault made for this Deployment. No secret is a template parameter, and none is ever put on a command line.
- The Container App reads them through a managed identity of its own, which can read secrets in that one vault and do nothing else.
- Every deploy starts a new revision of the Container App, which reads every secret again, and the Operator confirms a rotated secret is live.
- The Database server's firewall must let Azure services in, which lets any Azure-hosted client reach its login endpoint, though not past authentication.
- Audit records go to a Log Analytics workspace in the Operator's subscription, kept for as many days as the Operator chooses, at least 30.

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

The Container App refers to each one by name, without a version, so it reads the current value. Neither template takes a secret as a parameter, so no secret appears in a deployment's history in Azure. The guide has the Operator write each one from a file deleted straight afterwards, never on a command line, and generate `SERVER_SECRET` from 32 random bytes. The Operator's own parameter files hold no secret, and are kept out of git.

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

## Logs and retention

The Server writes each Audit record, and each operational line, to its standard output. The Container Apps environment sends that output to a Log Analytics workspace that stage 1 makes in the Operator's own subscription. Nothing leaves the Operator's Host.

The workspace keeps records for the number of days the Operator gives stage 1. The template has no default for it, so the choice cannot be skipped. Log Analytics accepts 30 to 730 days, so a policy that needs records deleted sooner than 30 days cannot be met on Azure. A deleted workspace is soft-deleted for 14 days, its records with it, unless the Operator deletes it for good.

**Platform request logs.** Wherever Azure keeps its own record of requests to the Container App, outside the Server's control, that record holds each request's URL, including the connector URL, `/mcp`, for blocked calls that leave no Audit record too. The URL names no tables, and holds no question and no answer.
