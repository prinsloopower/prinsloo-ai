# A Deployment on Azure: reference

This page is for an Operator or a Security reviewer who wants to know what a Deployment on Azure is made of, or who runs one. To make one, follow [guide.md](guide.md): its setup command does sections 1 to 7 below for you, and section 12 when you remove it. Those sections say what each step is for, and how to do it by hand.

The Deployment serves MS SQL Server from an Azure Container App, running the published image `ghcr.io/prinsloopower/sql-mcp`. It is public and read-only: the image this kit installs has no tools that change rows (section 8). This release supports Azure SQL Database only: SQL Server on a virtual machine or on your own premises needs private networking, which a later release adds.

It is made in two stages, each one `az deployment group create` with a Bicep template from this folder:
- **Stage 1** ([base.bicep](base.bicep)) makes the Log Analytics workspace, the Container Apps environment, a managed identity and a Key Vault. It fixes the Deployment's URL, so Sign-in can be registered before anything runs.
- **Stage 2** ([app.bicep](app.bicep)) makes or updates the Container App, which reads its secrets from the vault through the identity.

The Server settings are explained in [docs/settings.md](../../docs/settings.md).

**Changing a Deployment that setup made.** Save the new value, then make a plan and run it:

```
npm run setup:azure -- set <name> <value>
npm run setup:azure -- plan
npm run setup:azure -- apply <plan code>
```

`npm run setup:azure -- values` lists the names. Setup writes the two parameter files again each time. It keeps what you set in them by hand for `publicUrl`, `idpScopes`, `permissionTier`, `redaction` and `rotating`, and gives everything else its own value. So change those five in the files, as the sections below say, and the rest with `set`.

## Every change setup makes

Setup knows what it made by a mark: the subscription id, the resource group and the app name, as `<subscription id>/<resource group>/<app name>`. It puts the mark on each Azure resource and on the Entra registration as the tag `sql-mcp-setup`, and on the Database account as an extended property. It changes and deletes nothing without this Deployment's mark.

`check`, `values`, `set`, `tables` and `plan` change nothing in Azure or the Database, apart from the temporary firewall rule below. The lines that start with `POST`, `PATCH`, `PUT` or `DELETE` are HTTPS requests that setup sends itself: to the vault, so no secret is on a command line or in a file, and to Microsoft Graph, so they reach the Entra directory of the subscription you chose.

| change | when | how to undo it | the call or SQL behind it |
|---|---|---|---|
| a temporary firewall rule on the Database server, for this computer's address | `apply`, and `remove` with its code, when the firewall blocks this computer; `tables` and `plan`, only with `open-firewall` after them | setup removes it when the command ends. If the command was killed, the next one removes it | `az sql server firewall-rule create`, then `az sql server firewall-rule delete` |
| resource providers registered for the subscription | `apply`, for those the templates use that are not registered yet. It needs a right on the whole subscription, which `check` looks for | it costs nothing, and other things may come to need them | `az provider register --namespace <provider> --wait` |
| a resource group | `apply`, when you gave a name that does not exist. One that exists is used as it is | delete it in the Azure portal. Setup never does | `az group create` |
| the workspace, the environment, the identity and the vault, with two roles on that vault alone | `apply`, at every run, which changes nothing that is already as planned | `remove` | `az deployment group create --parameters <app name>.base.bicepparam` |
| "Allow Azure services and resources to access this server" turned on | `apply`, if it is off (section 3) | in the Azure portal, on the SQL server, under Networking. Setup leaves it on | `az sql server firewall-rule create --name AllowAllWindowsAzureIps` |
| the Server's own secret in the vault | `apply`, if it is not there | `remove` deletes it with the vault | `PUT https://<vault>.vault.azure.net/secrets/SERVER-SECRET` |
| the Database account, its mark and its grants, in one transaction | `apply`. An account it made before only has its grants brought to the plan, and gets a new password only if the one in the vault is missing or refused | `remove` | `CREATE USER`, `sp_addextendedproperty`, `GRANT SELECT`, `GRANT SHOWPLAN`; later `REVOKE`, `ALTER USER` |
| the Database account's connection string in the vault | `apply`, when it makes the account or a password | `remove` deletes it with the vault | `PUT https://<vault>.vault.azure.net/secrets/DATABASE-URL` |
| the application registered in Entra ID, with its entry in your directory | `apply`. Its redirect address is corrected if it differs | `remove` | `POST https://graph.microsoft.com/v1.0/applications`, `POST https://graph.microsoft.com/v1.0/servicePrincipals`; later `PATCH https://graph.microsoft.com/v1.0/applications/<object id>` |
| a client secret for that registration, for one year, stored in the vault | `apply`, if the vault has none that still works, or it is in its last 60 days. Once the Server runs with the new one, it deletes any other that setup made | `remove` deletes both | `POST https://graph.microsoft.com/v1.0/applications/<object id>/addPassword`, `PUT https://<vault>.vault.azure.net/secrets/IDP-CLIENT-SECRET`, `POST https://graph.microsoft.com/v1.0/applications/<object id>/removePassword` |
| a secret another person made, in the vault | `secret database-password` replaces `DATABASE-URL` with the connection of the Database account they made; `secret idp-client-secret` replaces `IDP-CLIENT-SECRET`, tagged with the client ID it belongs to. You type the secret, hidden, in your own terminal | put the right one in the same way. `remove` deletes both with the vault | `PUT https://<vault>.vault.azure.net/secrets/DATABASE-URL`, `PUT https://<vault>.vault.azure.net/secrets/IDP-CLIENT-SECRET` |
| the Container App | `apply`, when its image, a setting or a secret differs from the plan | `remove` | `az deployment group create --parameters <app name>.app.bicepparam` |
| everything setup made, deleted | `remove`, with its code | Azure keeps the workspace for 14 days (section 12). The rest is gone | `az rest --method delete --url <resource id>`, `az keyvault purge --name <vault>`, `DROP USER`, `DELETE https://graph.microsoft.com/v1.0/applications/<object id>` |
| three files in this folder: `<app name>.setup.json` and the two parameter files | `set`, `plan` and `apply` write them | `remove` deletes them. It keeps `<app name>.setup.json` while something it made is left, or may be because it could not check it, so that running it again carries on | none: they stay on this computer, and hold no secret |

## 1. Before you start

`npm run setup:azure -- check` looks at all of this for you. To deploy by hand, have these ready:
- the Azure CLI 2.54.0 or later, with Bicep, signed in with `az login` to the subscription you deploy to. 2.54.0 is the first release that supports a `--parameters name=value` override beside a `.bicepparam` file, which sections 4 and 10 use;
- a resource group to deploy into, and its id;
- an Azure SQL Database holding the data Staff members will ask about, and a Database administrator who can create a user in it;
- for Sign-in, rights to register an application in your organisation's Entra ID;
- git, and Node 24 or later if you want to run the smoke checks with Node (section 7);
- a bash shell. On Windows, use Git Bash, which comes with git, and run this first in each new window, or Git Bash rewrites ids that start with `/subscriptions/` into file paths and `az` refuses them:

  ```
  export MSYS_NO_PATHCONV=1
  ```

Check the Azure CLI and Bicep:

```
az version
az bicep install
```

**The roles stage 1 needs.** Stage 1 creates resources, which needs **Contributor**, and gives two roles on the vault, which Contributor cannot do. So on the resource group you need either **Owner**, or **Contributor** together with **User Access Administrator** or **Role Based Access Control Administrator**. Contributor cannot make role assignments, and neither assignment role can create resources, so one of those alone is not enough. List the roles you hold there, including those held through a group or on the subscription:

```
az ad signed-in-user show --query id -o tsv
az group show --name <resource group> --query id -o tsv
az role assignment list --assignee <your object id> --scope <resource group id> --include-inherited --include-groups --query "[].roleDefinitionName" -o tsv
```

Go on only if the list holds Owner, or Contributor with one of the two assignment roles.

An assignment role is often given with a condition that limits which roles it may assign. If your User Access Administrator or Role Based Access Control Administrator has one, the condition must allow Key Vault Secrets User and Key Vault Secrets Officer, or stage 1 fails when it assigns them.

**Removing or recreating a Deployment** can meet a soft-deleted vault of the same name (sections 4 and 12). Purging it needs **Key Vault Contributor** (or Contributor or Owner) on the subscription, because deleted vaults belong to the subscription, not the resource group. Without it, you recover the vault instead.

**Audit record retention.** Every Tool call writes an Audit record to the Log Analytics workspace, which keeps it for the number of days you give stage 1. Stage 1 takes 30 to 730 days. If your policy needs less than 30 days, or more than 730, change the retention of the `ContainerAppConsoleLogs_CL` table itself after setup: by [Microsoft's documentation](https://learn.microsoft.com/azure/azure-monitor/logs/data-retention-configure), read on 2026-12-19, a table can keep records from 4 days to 12 years, and those past the table's analytics retention, at most 730 days, are read only through a search job. That has not been tested with this release, so try it before you rely on it.

Then get the code:

```
git clone https://github.com/prinsloopower/prinsloo-ai.git
cd prinsloo-ai/mcp/sql-mcp
```

## 2. The Database account

The Server connects as a Database account of its own, used by this Deployment and nothing else. **Its grants are the Allow-list:** the Agent sees exactly the tables and columns the Database administrator grants this account, inside the Boundary, and nothing else.

On Azure SQL Database the account must be a contained user with a password, made in the database itself. The Server checks this, and refuses three kinds of account: the server admin, a user mapped to a login, and an Entra user. With any of them, every Tool call answers "Deployment misconfigured" and `/healthz` reports `database: unsafe`. The account is not the Container App's managed identity. Azure SQL Database would see that identity as an Entra user, which the check refuses.

Save this as `reader.sql`, with your own schema, tables and columns:

```
CREATE USER sqlmcp_reader WITH PASSWORD = '$(READER_PASSWORD)';
GRANT SELECT ON sales.orders TO sqlmcp_reader;
GRANT SELECT ON sales.customers (id, name, region) TO sqlmcp_reader;   -- some columns only
GRANT SHOWPLAN TO sqlmcp_reader;
```

`SHOWPLAN` lets the Server have each query planned before it runs, which is how it checks what the query would read. It reads no data and is the one permission beyond `SELECT` the account check allows.

When another person makes the account for a Deployment setup makes, `plan` prints the SQL for them instead, with the mark in it. Where setup could not read the Database, that SQL works whether the account is there or not. `apply` then signs in as the account, with the password in the vault, and goes on only once it holds exactly the planned access; until then it names what differs and prints the SQL that fixes it. A later plan that changes the tables does the same, and says when the account already has them. By hand, the Database administrator runs this in your database, never in `master`, signed in as a login that can create users. Generate the password rather than choosing one: it is never typed or pasted, which can silently change it, and letters and digits need no escaping in SQL or in the connection string. It lives in a shell variable, so it is in neither the file nor your shell history:

```
READER_PASSWORD=$(openssl rand -base64 30 | tr -dc 'A-Za-z0-9')
sqlcmd -S <server>.database.windows.net -d <database> -U <admin> -i reader.sql -v READER_PASSWORD="$READER_PASSWORD"
```

The Azure portal's query editor works too, connected to your database, with the password in place of `$(READER_PASSWORD)`: print it with `printf '%s\n' "$READER_PASSWORD"`, copy it, and clear the terminal. Keep the shell open for section 5, which uses the variable.

**What `public` can read.** Every database user holds the grants of the `public` role, so a table granted to `public` is on the Allow-list too. List them:

```
SELECT OBJECT_SCHEMA_NAME(major_id) AS [schema], OBJECT_NAME(major_id) AS [object], permission_name
FROM sys.database_permissions
WHERE grantee_principal_id = USER_ID('public') AND class = 1 AND major_id > 0 AND state IN ('G', 'W') AND OBJECTPROPERTY(major_id, 'IsMSShipped') = 0;
```

Expect no rows. For each row, either revoke it, as in `REVOKE SELECT ON sales.lookup FROM public;`, or keep its schema outside `BOUNDARY` (section 6).

**Tables and columns queries cannot read.** A table may not be queryable when a security policy's predicate reads another table or calls a scalar function SQL Server does not inline, or when an indexed view SQL Server matches covers it. Every query over it is refused with the same sentence. A computed column that is not `PERSISTED` and calls a user-defined function or CLR method cannot be read. Whether SQL Server inlines a function depends on its body and on `INLINE`, which is the cause to check. Columns of CLR types, such as `geography`, and of `sql_variant` cannot be read either; `list_tables` still lists them.

**Value limits.** Decimal values past 15 significant digits are approximate, times are given to the millisecond, and datetimeoffset values are given in UTC.

**Serverless databases.** On a serverless database with auto-pause, questions asked just after a pause can end as a Database error of class `connection`. The first one starts the database waking. It can take a minute or two to wake, and the Server waits only 5 seconds for a connection. The answer says to wait a minute and try once more. Where that matters, turn auto-pause off.

## 3. The firewall

On the Database server, under **Networking**, turn on "Allow Azure services and resources to access this server". The Container App has no fixed outbound address on the consumption plan, so no narrower rule can name it. The setting lets any Azure-hosted client, in any organisation, reach the server's login endpoint. It does not get them past authentication: they still need an account and its password.

## 4. Stage 1

Copy the example parameter file beside itself, and fill it in:

```
cp example.base.bicepparam <app name>.base.bicepparam
```

- `appName`: the Container App's name, lowercase letters, digits and dashes, such as `sql-mcp`. It is part of the default URL.
- `logRetentionDays`: from your retention policy, 30 to 730 (section 1).
- `operatorPrincipalId`: your object id, from section 1. It gets Key Vault Secrets Officer on the vault, so you can write the secrets.
- `publicUrl`: empty, unless you serve the Deployment on a custom domain.

`<app name>.base.bicepparam` and `<app name>.app.bicepparam` are gitignored, so they stay on this machine. Keep a backup of them. Then deploy:

```
az deployment group create --resource-group <resource group> --parameters <app name>.base.bicepparam --query properties.outputs
```

It prints four outputs: `publicUrl`, the Deployment's address, and `environmentName`, `identityName` and `vaultName`, which stage 2 takes. Later stage-1 runs change nothing unless you change the file, and print the same outputs.

**A soft-deleted vault.** The vault's name comes from the resource group and the app name. If a Deployment of the same name was removed in the last 7 days, its vault is still soft-deleted and stage 1 fails, saying the vault exists in a deleted state. Either:
- with the subscription role from section 1, purge it, then run stage 1 again:

  ```
  az keyvault list-deleted --query "[].name" -o tsv
  az keyvault purge --name <vault>
  ```
- with rights on the resource group alone, run stage 1 once more with the `recoverVault` override below, for that one run only. Later stage-1 runs leave it out, and it never goes in the parameter file:

  ```
  az deployment group create --resource-group <resource group> --parameters <app name>.base.bicepparam --parameters recoverVault=true
  ```

  The old secrets come back with the vault, and section 5 overwrites each one.

Otherwise the name frees itself 7 days after the deletion.

## 5. Sign-in and secrets

**Register Sign-in.** Staff members sign in with their Entra ID accounts.
1. In the Entra admin center, open **App registrations** and choose **New registration**.
   - **Name:** anything, such as `sql-mcp-server`.
   - **Supported account types:** this organisational directory only.
   - **Redirect URI:** platform **Web**, and `<publicUrl>/oauth/callback`, with stage 1's `publicUrl`.
2. From the registration's overview, copy the **Application (client) ID** and the **Directory (tenant) ID**.
3. Under **Certificates & secrets**, add a client secret and copy its **Value**, not its Secret ID. Entra shows it once.

**Write the three secrets** to the vault. Each goes in a file first, which you delete straight after, so no secret is ever on a command line, where shell history and process lists keep it:

```
printf '%s' "Server=tcp:<server>.database.windows.net,1433;Database=<database>;User Id=sqlmcp_reader;Password={$READER_PASSWORD};Encrypt=true" > database-url.txt
openssl rand -base64 32 | tr '+/' '-_' | tr -d '=' > server-secret.txt
read -s IDP_SECRET && printf '%s' "$IDP_SECRET" > idp-client-secret.txt
az keyvault secret set --vault-name <vault> --name DATABASE-URL --file database-url.txt
az keyvault secret set --vault-name <vault> --name SERVER-SECRET --file server-secret.txt
az keyvault secret set --vault-name <vault> --name IDP-CLIENT-SECRET --file idp-client-secret.txt
rm database-url.txt server-secret.txt idp-client-secret.txt
```

- `DATABASE-URL` becomes `DATABASE_URL`: the connection string for the account from section 2. `Encrypt` must stay on. The braces around the password keep a `;` in it from ending the value; a `}` in a password chosen by hand is written `}}`.
- `SERVER-SECRET` becomes `SERVER_SECRET`, the secret every key derives from: 32 random bytes.
- `IDP-CLIENT-SECRET` becomes `IDP_CLIENT_SECRET`: the client secret's Value.

You can write them in the portal instead, under the vault's **Secrets**. If a write is refused just after stage 1, your new role on the vault can take a few minutes to apply: wait and run it again.

## 6. Stage 2

Copy the example parameter file beside itself, and fill it in:

```
cp example.app.bicepparam <app name>.app.bicepparam
```

- `appName`: as in stage 1.
- `environmentName`, `identityName`, `vaultName` and `publicUrl`: stage 1's outputs.
- `imageTag`: the image's 40-character commit SHA tag. The image's package page, under `https://github.com/prinsloopower?tab=packages`, lists each SHA tag beside its version tag. Use the SHA tag beside the newest version tag, such as `0.3.1`, because an older image can lack what this guide describes. A SHA tag never moves, and the template refuses any other.
- `idpIssuer`: `https://login.microsoftonline.com/<tenant id>/v2.0`, with the Directory (tenant) ID from section 5.
- `idpClientId`: the Application (client) ID.
- the optional settings, empty unless you need them (below).
- `rotating`: `false`. Section 10 says when it is `true`.

Then deploy:

```
az deployment group create --resource-group <resource group> --parameters <app name>.app.bicepparam
```

Every stage-2 run makes a new revision of the Container App, which reads every secret from the vault again. Run it after any change to a setting or a secret.

**The settings,** and where each comes from on Azure:

| setting | from |
|---|---|
| `ENGINE` | always `mssql`, set by the template |
| `PUBLIC_URL` | `publicUrl` |
| `IDP_ISSUER` | `idpIssuer` |
| `IDP_CLIENT_ID` | `idpClientId` |
| `IDP_SCOPES` | `idpScopes`; empty means `openid profile email offline_access`, which Entra needs |
| `PERMISSION_TIER` | `permissionTier`, the Permission tier: empty means `read-only`; or `read-write`, `read-write-delete` or `full`, in the order section 8 gives |
| `ROW_LIMIT` | `rowLimit`, the Row limit: empty means 500, or a whole number from 1 to 10,000 |
| `REDACTION` | `redaction`, Redaction: empty means `on` |
| `BOUNDARY` | `boundary`, the Boundary, as JSON: `{"schemas":["sales"]}`, or with tables left out, `{"schemas":["sales"],"exclude":[["sales","payroll"]]}`. Empty means the grants alone decide |
| `DATABASE_URL` | the vault secret `DATABASE-URL` |
| `SERVER_SECRET` | the vault secret `SERVER-SECRET` |
| `IDP_CLIENT_SECRET` | the vault secret `IDP-CLIENT-SECRET` |
| `SERVER_SECRET_PREVIOUS` | the vault secret `SERVER-SECRET-PREVIOUS`, only while `rotating` is `true` |
| `PORT` | always `8080`, the image's default, which the template's ingress targets |

The Container App runs 1 replica, and up to 3 at 70% CPU. Its own liveness probe is TCP on port 8080; `/healthz` is watched from outside (section 11).

## 7. Checking it

From this folder, with Node:

```
npm ci
npm run smoke -- <publicUrl>
node scripts/smoke-signin.mjs <publicUrl>
```

The first runs six checks of the Deployment, and the second drives Sign-in as far as Entra's own sign-in page. Without Node, the same checks with curl:

```
curl <publicUrl>/healthz
curl -i -X POST <publicUrl>/mcp -H "content-type: application/json" -H "accept: application/json, text/event-stream" -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
curl <publicUrl>/.well-known/oauth-protected-resource/mcp
curl <publicUrl>/.well-known/oauth-authorization-server
```

Expect:
- `{"status":"ok","database":"ok"}` from `/healthz`;
- `401` from `/mcp`, saying the connection has not been authenticated, with a `WWW-Authenticate` header naming `resource_metadata="<publicUrl>/.well-known/oauth-protected-resource/mcp"`;
- `"resource": "<publicUrl>/mcp"` from the protected-resource metadata;
- `<publicUrl>` as the issuer, `S256` among the code challenge methods, and the `/authorize`, `/token` and `/register` endpoints in the authorization-server metadata.

What `/healthz` can report instead:
- **`config: invalid`** names a setting the Server cannot use. Fix it in your parameter file or the vault, then run stage 2.
- **`database: unreachable`**: check the server name and database in `DATABASE-URL`, the password, and the firewall setting (section 3). A refused login reports the same as an unreachable server. The database's own metrics tell them apart: `connection_failed_user_error` counts logins refused for a wrong password or user, and `blocked_by_firewall` counts connections the firewall turned away. They lag a few minutes:

  ```
  az monitor metrics list --resource <database id> --metrics connection_successful connection_failed_user_error blocked_by_firewall --interval PT1M --offset 30m -o table
  ```

  `az sql db show --resource-group <resource group> --server <server> --name <database> --query id -o tsv` gives the database id.
- **`database: unsafe`**: the account is one the check refuses (section 2).

**If a response is cut off,** or the smoke checks report an empty error body though the Deployment looks right, software on your machine that intercepts and re-signs HTTPS, such as an antivirus web shield or a corporate proxy, can corrupt the Server's responses. Exclude the Deployment's host from HTTPS scanning, then run the checks again. Staff members on managed machines can meet the same problem, and see it as a failed connection in their AI tool.

## 8. Connecting Staff members

Send Staff members [staff.md](../cloudflare/staff.md), with the address `<publicUrl>/mcp`. Its steps for Claude and ChatGPT are the same on every cloud.

On MS SQL Server, the AI tool answers questions from the rows of the tables a Staff member may query.

Grants take effect on the Server's next Tool call, with no redeploy. An AI tool can answer from what it already said in a conversation without calling the Server, so check a grant or a revoke in a new conversation. To take a table back, `REVOKE SELECT ON sales.orders FROM sqlmcp_reader;`.

**Changes need a newer image than this kit installs.** The kit installs release 0.3.1, the image [release.json](release.json) names, which was made before the tools that change rows. Leave `permissionTier` empty on it. With any higher tier, the Deployment answers 503 until you empty the value and run stage 2 again. No release with those tools is planned. The rest of this section describes the Server's code in this folder, for anyone who publishes an image of their own from it.

**Allowing changes.** By default the Deployment is `read-only`: the Agent can list tables and query them, and nothing else. A higher Permission tier, `permissionTier`, offers it tools that change rows:

| tier | adds | grants it needs, besides `SELECT` |
|---|---|---|
| `read-write` | `insert_rows` and `update_rows` | `INSERT` and `UPDATE` |
| `read-write-delete` | `delete_rows` as well | `INSERT`, `UPDATE` and `DELETE` |
| `full` | the same as `read-write-delete` in this release | the same |

The tier decides which tools are offered, and the grants decide what they can change. Grant changes on the tables Staff members should change, and on no others. On MS SQL Server the account check follows the tier: an account holding a grant beyond its tier is refused, every question answers 503, and `/healthz` reports `database: unsafe`. So the order matters.

Before you raise it, know what a change can do:
- `update_rows` and `delete_rows` work only on a table with a primary key whose columns are all granted, because each row is named by its key;
- a call changes at most 100 rows, all in one transaction;
- there is no undo, and no approval step in the Server: what the Agent sends, within the tier and the grants, is made, and recorded with the Staff member's name;
- the database's own triggers and cascades run as usual, and can change tables the account is not granted.

**Raising the tier.** First set `permissionTier` in `<app name>.app.bicepparam` to the new tier, and run stage 2 (section 6). Until the grants are made, the new tools answer that the database refused them for lack of permission. Then the Database administrator grants the changes, through `sqlcmd` as in section 2:

```
GRANT INSERT, UPDATE ON sales.orders TO sqlmcp_reader;   -- read-write
GRANT DELETE ON sales.orders TO sqlmcp_reader;           -- read-write-delete and full, too
```

Granting first would make the Deployment refuse its account until the redeploy.

**Lowering the tier.** First the Database administrator revokes what the lower tier does not allow:

```
REVOKE DELETE ON sales.orders FROM sqlmcp_reader;                   -- down to read-write
REVOKE INSERT, UPDATE, DELETE ON sales.orders FROM sqlmcp_reader;   -- down to read-only
```

Then set `permissionTier` to the lower tier, and run stage 2.

**Setup and write grants.** Setup grants `SELECT` and `SHOWPLAN` only. A later `apply` therefore plans to revoke any `INSERT`, `UPDATE` or `DELETE` the account holds, and shows each revoke in its plan. After such an `apply`, grant them again, and check that `permissionTier` is still the tier you meant.

Tell Staff members which kinds of change they can ask for. [staff.md](../cloudflare/staff.md) tells them how to check a change before and after.

## 9. Rolling back

First, read the release notes between the release you run and the one you go back to for a `v` change, the version of the Server's token format. Until releases carry notes, a commit that changes it says so in its message. Rolling back one release is always safe. Rolling back across a release that raised `v` voids the newer tokens: every Staff member signs in again, and their Created objects drop out of the Conversations that used them.

Then set `imageTag` in `<app name>.app.bicepparam` to the previous release's SHA tag, and run stage 2 (section 6). Change it in the file, not on the command line, so the next ordinary stage-2 run does not undo the rollback. The Server keeps no data, so a rollback needs no data step.

On a Deployment setup made, a later `apply` goes back to the image this copy of the kit names in [release.json](release.json). The plan shows that change before you run it.

**Moving to a newer release.** Read its release notes, get the new kit with `git pull` and `npm ci`, then make a plan and run it. The plan shows the new image. By hand, set `imageTag` to the new release's SHA tag and run stage 2.

## 10. Rotating secrets

Each secret is rotated in the vault, then made live by a stage-2 run, which starts a new revision that reads it.

- **`SERVER_SECRET`:** every Staff member stays signed in through the rotation, because the old key keeps verifying for 30 days, the longest a Refresh token lasts. The order matters: the previous key must be live before the new one is written.
  1. Write the current value as `SERVER-SECRET-PREVIOUS`, tagged with the date the rotation ends, 30 days on:

     ```
     az keyvault secret show --vault-name <vault> --name SERVER-SECRET --query value -o tsv > previous.txt
     az keyvault secret set --vault-name <vault> --name SERVER-SECRET-PREVIOUS --file previous.txt --tags rotation-ends=<date 30 days on>
     ```
  2. Set `rotating = true` in `<app name>.app.bicepparam`, and run stage 2:

     ```
     az deployment group create --resource-group <resource group> --parameters <app name>.app.bicepparam
     ```
  3. Only then write the new value as `SERVER-SECRET`, and run stage 2 again at once:

     ```
     openssl rand -base64 32 | tr '+/' '-_' | tr -d '=' > server-secret.txt
     az keyvault secret set --vault-name <vault> --name SERVER-SECRET --file server-secret.txt
     rm previous.txt server-secret.txt
     az deployment group create --resource-group <resource group> --parameters <app name>.app.bicepparam
     ```

     Every replica then has the previous key whenever it has the new one, including one started when the platform refreshes the vault reference on its own.
  4. Leave `rotating` true in the file for the 30 days, through any other stage-2 run. On the tagged date, which `az keyvault secret show --vault-name <vault> --name SERVER-SECRET-PREVIOUS --query tags` shows, set `rotating = false`, run stage 2, and only then delete the previous key:

     ```
     az keyvault secret delete --vault-name <vault> --name SERVER-SECRET-PREVIOUS
     ```

  If `SERVER-SECRET-PREVIOUS` is deleted while `rotating` is still true, the next stage 2 fails: its new revision references a secret that no longer exists, and the deployment reports that it cannot read it from the vault. The running revision is untouched. To fix it, set `rotating = false` and run stage 2 again. After the 30 days, AI tools register again by themselves, and Created objects drop out of older Conversations.

  Confirm it: the new revision is the only active one and is running (below), and `/healthz` reports `database: ok`.
- **A leaked `SERVER_SECRET`:** write a new value only, as in step 3, leave `rotating` false, and run stage 2. Every Staff member signs in again. Confirm it: the new revision is the only active one and is running, and a token issued before the rotation is refused: an AI tool signed in before asks its Staff member to sign in again.
- **`IDP_CLIENT_SECRET`, when another person registered Sign-in:** they add a new client secret in Entra ID and give you its Value. If setup made the Deployment, store it with `npm run setup:azure -- secret idp-client-secret`, then make a plan and run it. If you made it by hand, write the Value to `IDP-CLIENT-SECRET` as in section 5, and run stage 2. Then they delete the old one in Entra ID. Confirm it: the new revision is the only active one and is running, and after you delete the old client secret, a fresh Sign-in completes. Entra keeps several client secrets valid at once, so a Sign-in before the deletion proves nothing.
- **`IDP_CLIENT_SECRET`, when setup registered Sign-in:** it lasts one year, and the plan gives the day it expires. In its last 60 days, make a plan and run it: `npm run setup:azure -- plan`, then `npm run setup:azure -- apply <plan code>`. Setup makes a new one, starts a revision that uses it, then deletes the old one, so Staff members can sign in throughout. To replace it at once, because it leaked for example, delete it first, in Entra ID on the registration's Certificates & secrets page, then make a plan and run it. Sign-in fails until that finishes. Do not write one to the vault yourself: setup would not know it, and would replace it.
- **The Database password:** set a new one with `ALTER USER sqlmcp_reader WITH PASSWORD = '$(READER_PASSWORD)';` through `sqlcmd`, as in section 2, write the new connection string to `DATABASE-URL` as in section 5, and run stage 2. Confirm it: the new revision is the only active one and is running, and `/healthz` reports `database: ok`.

The revision check:

```
az containerapp revision list --name <app name> --resource-group <resource group> --query "[?properties.active].{name:name, running:properties.runningState, created:properties.createdTime}" -o table
```

If a check fails, restart the active revision, then check again:

```
az containerapp revision restart --name <app name> --resource-group <resource group> --revision <revision name>
```

If it still fails 30 minutes after the vault change, the reference is wrong, not late: check the secret's name and the identity's role on the vault, which `az role assignment list --scope <vault id> -o table` lists.

## 11. Monitoring

Nothing in the Server pages anyone, and the templates create no alert. For each signal below, this is where to watch it and when to call a human. The Server's lines, Audit records among them, reach the workspace in the `ContainerAppConsoleLogs_CL` table, one JSON line per row in `Log_s`. An Audit record over about 16 KB, which only a very long query makes, arrives as several rows, and the searches and counts below miss it, apart from the last one. A line reaches the workspace a few minutes after the Server writes it. The table itself only exists once the Server has written its first line, the first Tool call's Audit record: until then every query below fails with "Failed to resolve table". To make a query an alert, open the workspace's **Logs**, run it, choose **New alert rule**, and set the threshold, so it is saved as an Azure Monitor log alert. Alerts carry counts only, never the records.

- **`/healthz`:** an external HTTPS uptime monitor of your choice on `<publicUrl>/healthz`. The Container App's own probe is TCP, so it does not restart a healthy container when the Database is unreachable. Call a human at 3 failures in a row (90 s).
- **Database errors:** Audit records whose questions failed to connect or ran out of time.

  ```
  ContainerAppConsoleLogs_CL
  | where ContainerAppName_s == "<app name>"
  | extend line = parse_json(Log_s)
  | where line.type == "audit" and line.outcome.kind == "database_error" and tostring(line.outcome["reason_class"]) in ("connection", "timeout")
  | summarize count() by bin(TimeGenerated, 5m)
  ```

  Call a human at more than 10 within 5 minutes.
- **Identity provider failures:**

  ```
  ContainerAppConsoleLogs_CL
  | where ContainerAppName_s == "<app name>"
  | extend line = parse_json(Log_s)
  | where line.type == "op" and tostring(line.event) in ("idp_unreachable", "idp_invalid_response")
  | summarize count() by bin(TimeGenerated, 5m)
  ```

  Call a human at more than 5 within 5 minutes.
- **Server faults:**

  ```
  ContainerAppConsoleLogs_CL
  | where ContainerAppName_s == "<app name>"
  | extend line = parse_json(Log_s)
  | where line.type == "op" and tostring(line.event) in ("signin_error", "server_fault")
  ```

  Call a human at any.
- **Configuration errors:**

  ```
  ContainerAppConsoleLogs_CL
  | where ContainerAppName_s == "<app name>"
  | extend line = parse_json(Log_s)
  | where line.type == "op" and tostring(line.event) == "config_invalid"
  ```

  Call a human at any.
- **5xx responses:** a metric alert on the Container App's `Requests` metric, filtered to status code category 5xx. A metric alert counts, and cannot express a share of requests:

  ```
  az containerapp show --name <app name> --resource-group <resource group> --query id -o tsv
  az monitor metrics alert create --name <app name>-5xx --resource-group <resource group> --scopes <container app id> --condition "total Requests > 1 where statusCodeCategory includes 5xx" --window-size 15m --evaluation-frequency 5m --action <action group id>
  ```

  Call a human at more than 1 in 15 minutes.
- **Finding one Staff member's Audit records,** and so the record of any question they asked: match their `sub`, or the name the directory shows for them.

  ```
  ContainerAppConsoleLogs_CL
  | where ContainerAppName_s == "<app name>"
  | extend line = parse_json(Log_s)
  | where line.type == "audit"
  | where tostring(line.staff.sub) == "<sub>" or tostring(line.staff.name) has "<name>"
  | project TimeGenerated, Log_s
  ```

  If a record you expect is missing, it may have arrived as several rows. This finds every row that is not a whole line:

  ```
  ContainerAppConsoleLogs_CL
  | where ContainerAppName_s == "<app name>"
  | where isempty(tostring(parse_json(Log_s).type))
  | project TimeGenerated, Log_s
  | order by TimeGenerated asc
  ```

  The rows of one record have the same `TimeGenerated`. The one that begins `{"type":"audit"` names the Staff member, and the others carry on from it.

Wherever Azure keeps its own record of requests to the Container App, it holds each request's URL, the connector address `<publicUrl>/mcp` among them, but no question and no answer.

## 12. Removing a Deployment

If setup made the Deployment, `npm run setup:azure -- remove` lists all of this, and deletes it when you give it the code it prints. By hand, delete the Container App, its environment, the workspace, the identity and the vault, using stage 1's outputs as names:

```
az containerapp delete --name <app name> --resource-group <resource group> --yes
az containerapp env delete --name <environmentName> --resource-group <resource group> --yes
az monitor log-analytics workspace delete --workspace-name log-<app name> --resource-group <resource group> --yes
az identity delete --name <identityName> --resource-group <resource group>
az keyvault delete --name <vault> --resource-group <resource group>
```

If the resource group holds nothing else, `az group delete --name <resource group>` removes them all at once.

The vault is then soft-deleted for 7 days, and its name cannot be reused until it is purged or the days pass. With the subscription role from section 1, purge it:

```
az keyvault purge --name <vault>
```

The workspace is soft-deleted for 14 days, with its Audit records. Within them, this brings it back:

```
az monitor log-analytics workspace recover --workspace-name log-<app name> --resource-group <resource group>
```

To delete it for good at once instead, add `--force` to the workspace's delete above.

Then:
- the Database administrator drops the Database account: `DROP USER sqlmcp_reader;`;
- delete the app registration in Entra ID;
- delete `<app name>.base.bicepparam` and `<app name>.app.bicepparam`.
