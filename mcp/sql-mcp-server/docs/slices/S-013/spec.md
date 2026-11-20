# S-013 — Deploying an MS SQL Server Deployment on Azure

Delivers: an Operator follows `deploy/azure/guide.md`, runs its two `az deployment group create` stages with the published image `ghcr.io/prinsloopower/sql-mcp`, and gets a public Container App. A Staff member adds its `/mcp` to Claude or to ChatGPT, signs in through Entra ID, and asks which tables they may query. The answer is exactly what the Database account is granted on Azure SQL Database inside the Boundary. Revoking a table removes it from the very next answer, and the guide's query finds that answer's Audit record in Log Analytics under their name.
Traces: J-001, J-002, J-003, R-001, R-002, R-003, R-009, R-010

This starts from the Azure half of the pre-split S-006 spec, its critique findings, and D-113 to D-122, as D-121 directs. S-006 built and published the image, the Node adapter and MS SQL Server's listing and account check. S-013 adds no Server code. R-002 is still only partly delivered: S-007 adds answers.

## Screens
None: the Server has no interface of its own (D-046). What the Staff member sees is Claude's or ChatGPT's rendering of Sign-in and of the `list_tables` result, unchanged from S-001 and S-002.

## Interface
No new endpoint, tool or setting. The Container App serves the image S-006 published, with the settings environments.md lists for Azure.

**Which image.** The deploy uses the SHA tag of the reviewed commit's image. `src/`, `package.json` and the `Dockerfile` are unchanged since `d1501a4`, so S-013 deploys `ghcr.io/prinsloopower/sql-mcp:d1501a41b4b0dde53f2e6e5edcd6f7a2b15d6e33` unless a later task changes one of them, in which case the deploy phase publishes a new SHA tag first (D-144).

## Deployment kit (Azure)
Two Bicep templates in `deploy/azure/`, each deployed with `az deployment group create` into an existing resource group (ADR-009). Stage 1 makes the vault and fixes the URL, and stage 2 makes the Container App once the secrets exist (D-117, operations.md).

**Stage 1: `base.bicep`** creates:
- a Log Analytics workspace. Its retention is the required parameter `logRetentionDays`, with no default and limited to 30 to 730 (operations.md, D-052);
- a Container Apps environment on the consumption plan, whose console logs go to that workspace, so Audit records reach Log Analytics (ADR-013);
- a user-assigned managed identity;
- a Key Vault with RBAC authorisation, named `kv-<uniqueString(resource group id, app name)>` (D-119). Its soft-delete retention is 7 days, the shortest Key Vault allows. The template leaves `enablePurgeProtection` out, so purge protection stays off and an Operator who removes a Deployment can purge the vault and reuse the name (D-144). The boolean parameter `recoverVault`, false by default, sets the vault's `createMode` to `recover`, which brings back a soft-deleted vault of the same name with rights on the resource group alone (D-145). It is for one run only, passed on the command line, never in a parameter file (D-146);
- two role assignments, both scoped to that vault: **Key Vault Secrets User** for the identity, with `principalType` `ServicePrincipal` so a just-made identity is not looked up before it has replicated, and **Key Vault Secrets Officer** for the required parameter `operatorPrincipalId`.

Its outputs are `publicUrl`, `environmentName`, `identityName` and `vaultName`. `publicUrl` is the optional `publicUrl` parameter when given, for a custom domain, and otherwise `https://<app name>.<environment default domain>` (D-117). The app name is a parameter of both stages.

**Stage 2: `app.bicep`** takes stage 1's four outputs as parameters and creates the Container App:
- the image as `ghcr.io/prinsloopower/sql-mcp:<imageTag>`, where `imageTag` must be exactly 40 characters, so a moving tag such as `0.2.0` cannot be deployed (D-117, D-144);
- 0.5 vCPU and 1 GiB per replica, at least 1 and at most 3 replicas, scaling at 70% CPU (operations.md);
- external HTTPS ingress on target port 8080, with `allowInsecure` false, and a TCP liveness probe on port 8080 (D-116, D-122);
- single revision mode, with the revision suffix `toLower('r${deployStamp}')`. The parameter `deployStamp` defaults to the deploy time as `utcNow('yyyyMMddHHmmss')`, so the suffix is a lowercase letter followed by 14 digits, which the Container Apps naming rule accepts. `deployStamp` is never set in a parameter file or by the guide, so the default always applies. Every stage-2 deploy therefore makes a new revision, which reads every Key Vault reference again (security.md, D-121, D-144, D-145, D-146);
- `DATABASE_URL`, `SERVER_SECRET` and `IDP_CLIENT_SECRET` as versionless Key Vault references, read through the identity, from the vault secrets `DATABASE-URL`, `SERVER-SECRET` and `IDP-CLIENT-SECRET`;
- `SERVER_SECRET_PREVIOUS`, from `SERVER-SECRET-PREVIOUS`, only while the boolean parameter `rotating` is true. It defaults to false, so a deploy outside a rotation references no secret that does not exist. It is set in the Operator's `<app name>.app.bicepparam`, false outside a rotation and true for the whole of one, so every stage-2 run during a rotation keeps the previous key, whatever else it changes (D-147);
- `ENGINE=mssql`, and `PUBLIC_URL` from `publicUrl`;
- `IDP_ISSUER` and `IDP_CLIENT_ID` as required parameters. `IDP_SCOPES`, `PERMISSION_TIER`, `ROW_LIMIT`, `REDACTION` and `BOUNDARY` are optional parameters, and when one is empty the variable is left unset, so the Server's own default applies (environments.md).

No secret is a parameter of either template, and no secret is ever on an `az` command line (security.md, Secrets).

**Parameter files.** At the package root, `example.base.bicepparam` and `example.app.bicepparam` hold every parameter with a placeholder, each `using` its template in `deploy/azure/`. `example.app.bicepparam` sets `rotating` to false. The exceptions are the per-run parameters `deployStamp` and `recoverVault`, which no parameter file sets. Each stage runs as `az deployment group create … --parameters <app name>.<stage>.bicepparam`, with `--parameters recoverVault=true` added only for the stage-1 run that needs it (D-146, D-147). The Operator copies each, beside it, to `<app name>.base.bicepparam` and `<app name>.app.bicepparam`, so the `using` line needs no change. `.gitignore` and the export's ignore list cover `/*.base.bicepparam` and `/*.app.bicepparam` except the two examples, as `/wrangler.*.jsonc` covers S-005's per-Worker config. Because they sit at the top level, the export's `keep()` keeps them through a re-export (D-145).

### The guide
`deploy/azure/guide.md` takes an Operator through these steps, in order. It says at its start that this release supports Azure SQL Database only (D-120). It does not mention the timed trial, which is S-008's and carries no guide text.
1. **Before you start:** the Azure CLI with Bicep, signed in, at or above the minimum version that accepts a `--parameters name=value` override beside a `.bicepparam` file. The guide names that version, and the build record cites the Azure CLI release note it comes from (D-147). On the resource group, either Owner, or Contributor together with User Access Administrator or Role Based Access Control Administrator. Stage 1 creates resources, which needs Contributor, and makes role assignments, which Contributor cannot, and neither assignment role can create resources (D-146). The guide's first command lists the Operator's roles with `az role assignment list --assignee <you> --scope <resource group id> --include-inherited --include-groups`, so a role held through a group or the subscription counts, and says to go on only with one of those two combinations. An assignment role given with a condition must be allowed to assign Key Vault Secrets User and Key Vault Secrets Officer. It also says that purging a soft-deleted vault needs **Key Vault Contributor** (or Contributor or Owner) on the subscription, because deleted vaults belong to the subscription, not the resource group. An Operator without it recovers the vault instead (steps 4 and 12, D-145).
2. **The Database account:** a contained user made with `CREATE USER … WITH PASSWORD` in the Azure SQL Database, granted only what makes the Allow-list. It gives the SQL, with the password from a `sqlcmd` variable, and says which accounts the check refuses: the server admin, a user mapped to a login, and an Entra user (security.md). It says why the account is not the Container App's managed identity: Azure SQL Database would see it as an Entra user, which the account check refuses (D-144, answering gate 5's nit 1). It also gives:
   - **what `public` can read:** every database user holds `public`'s grants, so a table granted to `public` is on the Allow-list. The guide gives a query listing `public`'s `SELECT` grants on user objects, and says to revoke them or keep them outside `BOUNDARY` (D-145);
   - **serverless auto-pause:** on a serverless database with auto-pause, the first question after a pause can end as a Database error of class `connection` and the next one succeeds, as environments.md says. It suggests turning auto-pause off where that matters (D-123).
3. **The firewall:** "Allow Azure services and resources to access this server", and what it opens. Any Azure-hosted client can reach the server's login endpoint, though not past authentication, because Container Apps on the consumption plan have no fixed outbound address (D-116). Private networking is deferred (D-064).
4. **Stage 1.** If a vault with the same name is still soft-deleted from an earlier Deployment, stage 1 fails. The guide gives two ways on (gate 5's nit 5, D-145):
   - with the subscription role from step 1, `az keyvault list-deleted`, then `az keyvault purge`, then stage 1 again;
   - with rights on the resource group alone, stage 1 again with `--parameters recoverVault=true` added for that run only. Later stage-1 runs leave it out. The old secrets come back, and step 5 overwrites each one. Otherwise the name frees itself 7 days after the deletion.
5. **Sign-in and secrets:**
   - registering the Server in Entra ID with the redirect URI `<publicUrl>/oauth/callback`, and copying the secret's Value, not its Secret ID;
   - writing the three secrets with `az keyvault secret set --file`, never `--value`, from a file it then deletes, or in the portal;
   - generating `SERVER_SECRET` as environments.md gives it.

   If a write is refused just after stage 1, the new role assignment can take a few minutes to apply, so the guide says to retry.
6. **Stage 2.**
7. **Checking it:** `npm run smoke -- <publicUrl>` and `node scripts/smoke-signin.mjs <publicUrl>`, and the same five smoke checks as `curl` commands for Operators without Node (operations.md). Software that intercepts TLS, such as an antivirus web shield, can cut off the responses, as operations.md says. The guide says to exclude the host and run the checks again.
8. **Connecting Staff members:** a link to `deploy/cloudflare/staff.md`, whose steps for Claude and ChatGPT do not depend on the cloud. The guide says that on MS SQL Server this release lists tables but does not yet answer questions from their rows.
9. **Rollback:** first check the release notes between the two releases for a `v` change, and what crossing it does, as operations.md gives it. Then set `imageTag` in `<app name>.app.bicepparam` to the previous SHA tag and run stage 2. The tag is changed in the file, not on the command line, so the next ordinary stage-2 run does not undo the rollback.
10. **Rotation,** as security.md's Secrets rules give it:
    - **`SERVER_SECRET`:** first write the current value as `SERVER-SECRET-PREVIOUS`, tagged with the date the rotation ends, 30 days on. Set `rotating` to true in `<app name>.app.bicepparam` and run stage 2. Only then write the new value as `SERVER-SECRET` and run stage 2 again at once. Every replica, including one started by the platform's own refresh of a versionless reference, then has the previous key whenever it has the new one. `rotating` stays true for 30 days, through any other stage-2 run. On the tagged date, set it back to false and run stage 2, then delete `SERVER-SECRET-PREVIOUS`. The guide says this order matters: if the secret is deleted while `rotating` is still true, the next stage 2 fails because the revision references a secret that no longer exists. It describes that failure in words, since the project never runs a rotation, and gives the fix.
    - **A leaked `SERVER_SECRET`:** write the new value only, leave `rotating` false, and run stage 2. Every Staff member signs in again.
    - **`IDP_CLIENT_SECRET` and the Database password:** rotate at the source, update the vault, and run stage 2.

    Each case then gives security.md's confirmation checks for that secret, and its steps after a failed check, as commands. The revision check uses `az containerapp revision list`, and the restart uses `az containerapp revision restart`.
11. **Monitoring.** The kit creates no alert (D-118). For each signal:
    - **`/healthz`:** an external HTTPS monitor of the Operator's choice, alerting at 3 failures in a row (D-122);
    - **Database errors, Identity provider failures, Server faults and configuration errors:** a Log Analytics query over `ContainerAppConsoleLogs_CL`, with operations.md's threshold, and how to save it as an Azure Monitor log alert;
    - **5xx responses:** a metric alert on the Container App's `Requests` metric, filtered to status code category 5xx, at more than 1 in 15 minutes (D-119);
    - **finding one Staff member's Audit records:** a query matching `staff.sub` or `staff.name`, so a person can be found by the name the directory shows. It is also how a question's record is found.
12. **Removing a Deployment:** delete the resource group's Container App, environment, workspace, identity and vault. Then purge the vault with the subscription role from step 1, or leave it to free its name after 7 days. The workspace is soft-deleted for 14 days too, and the guide says how to recover it or delete it for good. The Database account is dropped by the Database administrator.

## Settings reference and the clean copy
- **docs/settings.md** gains Azure as a source: the template parameter or Key Vault secret behind each setting, the `rotating` and `deployStamp` parameters, and that a stage-2 deploy is the redeploy every setting change needs. It links the Azure guide alongside the Cloudflare one.
- **The README's** MS SQL Server line says the Azure Deployment kit exists, and links the guide.
- **docs/development.md** lists the Azure CLI with Bicep, which the template tests need (D-144). Without `az bicep`, `npm test` skips the template tests and prints `az bicep not found: <n> Azure template tests skipped`, so the suite still runs for anyone without the Azure CLI, Operators with the clean copy included. The build and review records show the template tests ran, with none skipped (D-145).
- **`deploy/cloudflare/staff.md`** gains a line that on a Deployment using MS SQL Server, the AI tool can list the tables for now but cannot yet answer questions from their rows (D-145).
- **The clean-copy export** keeps `deploy/azure/` and the two example parameter files, and its ignore list covers the Operator's parameter files. The export already refuses the project's tenant, subscription and Database server name (S-006), so the project's own parameter values live in ignored files, never in a committed one.

## Security material
`docs/security-material/azure.md`, for a Security reviewer of an Azure Deployment:
- the Key Vault, managed identity and Operator role arrangement;
- which secrets live where, and that none is a template parameter;
- the forced revision on every deploy, and how a rotated secret is confirmed live;
- the firewall setting and what it opens;
- log retention, set by the Operator, with Log Analytics' 30-day floor;
- the TCP probe, and the external `/healthz` monitor;
- the platform request logs that hold the connector URL (D-056).

It links visibility.md for the account check, and sign-in.md for Sign-in. As D-138 requires of shipped material, it carries no register IDs.

## Data
No new tables, and nothing stored by the Server.

**The project test Deployment** (environments.md, D-113):
- **Where:** app name `sql-mcp-test`, in resource group `ai-dev`, with `logRetentionDays` 30 (D-144);
- **Database:** `mcp-test` on `prinslooai.database.windows.net`, read as the contained user `sqlmcp_reader`. Its service tier and auto-pause delay are read with `az sql db show` at T-006 and recorded in the deploy record. Object `917578307`, which `public` may SELECT, is identified with `OBJECT_SCHEMA_NAME` and `OBJECT_NAME` before T-007, and recorded as Q-045's remaining answer. `BOUNDARY` keeps it out of the listing unless it is in `sqlmcp_test`. In that case the product owner revokes `public`'s grant on it before T-007, since `test/mssql/schema.sql` grants `public` nothing. That user and `sqlmcp_test`'s tables and grants were made in S-006's sessions from `test/mssql/contained-user.sql` and `schema.sql`. If the reader's password is no longer known, the product owner sets a new one with `ALTER USER`, through `sqlcmd` and a client-IP firewall rule removed afterwards, as in S-006 (D-127);
- **Settings:** `BOUNDARY` `{"schemas":["sqlmcp_test"]}` (operations.md). The other settings keep their defaults;
- **Sign-in:** an Entra ID app registration with the redirect `<publicUrl>/oauth/callback`.

## Proven by
- `base.bicep` and `app.bicep` build with `az bicep build`. In the compiled templates:
  - `logRetentionDays` and `operatorPrincipalId` have no default, and `logRetentionDays` is limited to 30 to 730;
  - neither template has a secret parameter;
  - `base.bicep` makes exactly two role assignments, both scoped to its Key Vault: Key Vault Secrets User for the identity, with `principalType` `ServicePrincipal`, and Key Vault Secrets Officer for `operatorPrincipalId`. The vault uses RBAC, keeps soft-deleted secrets for 7 days, and its purge protection is not true;
  - the vault's `createMode` is `recover` when `recoverVault` is true, and `default` otherwise;
  - the vault is named `kv-` followed by `uniqueString(resource group id, app name)`;
  - `base.bicep` outputs `publicUrl`, `environmentName`, `identityName` and `vaultName`, and `app.bicep` takes each as a parameter. `publicUrl` is the parameter when given, and `https://<app name>.<environment default domain>` otherwise;
  - the environment sends console logs to the workspace;
  - `app.bicep`'s Container App has 1 to 3 replicas with a CPU rule at 70%, external ingress on target port 8080 with `allowInsecure` false, and a TCP liveness probe on 8080;
  - it is in single revision mode, with the revision suffix `toLower('r${deployStamp}')` and `deployStamp` defaulting to `utcNow('yyyyMMddHHmmss')`. That format, applied to a fixed time, gives a suffix matching `^[a-z][a-z0-9-]*$`;
  - `imageTag` accepts only 40 characters, and `IDP_ISSUER` and `IDP_CLIENT_ID` come from required parameters with no default;
  - the three secrets are Key Vault references through the identity, and `SERVER_SECRET_PREVIOUS` is referenced only when `rotating` is true;
  - the optional settings are unset when their parameter is empty.
- The example parameter files sit at the package root, name every parameter of their stage except `deployStamp` and `recoverVault`, set neither of those, set `rotating` to false, and hold no value from the project test Deployment. `.gitignore` ignores `/<app name>.base.bicepparam` and `/<app name>.app.bicepparam`, and not the examples.
- Without `az bicep` on the path, the template tests are skipped and the warning naming how many is printed.
- The Azure guide:
  - says first that it supports Azure SQL Database only, and does not mention the timed trial;
  - names the roles stage 1 needs (Owner, or Contributor with User Access Administrator or Role Based Access Control Administrator), and checks them first with `--include-inherited --include-groups`;
  - names the subscription role a purge needs, and gives `--parameters recoverVault=true` for one run for an Operator without it;
  - passes `recoverVault` only as a command-line override, never sets `deployStamp`, and keeps `rotating` in the app parameter file for the whole 30-day rotation, set back to false before `SERVER-SECRET-PREVIOUS` is deleted;
  - names the minimum Azure CLI version that accepts a `--parameters name=value` override beside a `.bicepparam` file, and that the build confirms;
  - says an assignment role given with a condition must be allowed to assign Key Vault Secrets User and Key Vault Secrets Officer;
  - orders a `SERVER_SECRET` rotation so `SERVER-SECRET-PREVIOUS` is referenced before the new `SERVER-SECRET` is written, and tags it with the rotation's end date;
  - rolls back by changing `imageTag` in the app parameter file;
  - orders stage 1, then registration and secrets, then stage 2;
  - gives the contained-user SQL with no password in it, and says why the managed identity is not the account;
  - gives the query for `public`'s grants, and the serverless auto-pause note;
  - gives the firewall setting and what it opens, and both ways past a soft-deleted vault;
  - names every Azure setting in environments.md;
  - writes secrets with `--file`, never `--value`;
  - gives the five smoke checks as `curl` commands, and says to exclude the host from TLS-intercepting software and run them again if a response is cut off;
  - says MS SQL Server lists tables but does not yet answer questions;
  - gives rollback by SHA tag after checking the release notes for a `v` change, rotation for all three secrets with the confirmation checks and the steps after a failure, and the `/healthz` monitor;
  - gives a query with operations.md's threshold for each of the four log signals, the 5xx metric alert at more than 1 in 15 minutes, and the Audit record query by `staff.sub` or `staff.name`;
  - says how to remove a Deployment, including the vault's 7-day and the workspace's 14-day soft delete;
  - links the Staff guide.
- docs/settings.md names the Azure source of each setting, and `rotating` and `deployStamp`. The README links the Azure guide. docs/development.md lists the Azure CLI with Bicep. The Staff guide says MS SQL Server lists tables only, for now.
- The export keeps `deploy/azure/`, the example parameter files and the Security material, leaves out the Operator's parameter files and keeps them through a re-export, and refuses the project's tenant, subscription and Database server name in any file under `deploy/azure/` or in a root `example.*.bicepparam`.
- On the project test Deployment:
  - both stages deploy into `ai-dev`, and `npm run smoke` and `node scripts/smoke-signin.mjs` pass against its URL;
  - its revision runs the SHA-tagged image, and a second stage-2 run with no change makes a new revision that becomes the only active one;
  - a new revision reads a changed secret: with a wrong `DATABASE-URL` in the vault, stage 2 gives a revision whose `/healthz` does not report `database: ok`. With the right value restored, stage 2 gives one that does.
- From Claude and from ChatGPT, a signed-in Staff member who asks which tables they may query gets `orders` and the three `customers` columns, and nothing else. After `REVOKE SELECT ON sqlmcp_test.orders FROM sqlmcp_reader`, the next question omits `orders`, and the grant is restored afterwards. Each question's Audit record is found in Log Analytics with the guide's query, naming the Staff member.

## Out of scope
- **Answering questions:** the query tool, the T-SQL Query check and T-SQL Redaction (S-007).
- **Timing the deployment:** the timed Azure trial (S-008), and with it whether Azure needs a setup command like S-005's (D-116).
- **Alert rules in the templates.** The guide gives each signal's query and threshold, and the Operator saves the alerts (D-118).
- **Managed identity sign-in to the Database.** Azure SQL Database would see it as an Entra user, which the account check refuses (security.md).
- **A VNet or private endpoint** between the Container App and the Database (D-064). The kit's only target is Azure SQL Database (D-120).
- **CI building the image, and a tagged release** (Q-039, D-104).
- **A custom domain on the project test Deployment.** The kit supports one through `publicUrl`, but the project uses the default domain.
- **Rotating a secret on the project test Deployment.** The rotation steps are checked as text, and run for real when a secret is next rotated. That a new revision reads a changed secret is checked live, at T-006.

## Needs before live verification
- **The Azure CLI with Bicep** on the product owner's machine, signed in to tenant `Prinsloo147.onmicrosoft.com` and subscription `f3773fcf-7f0c-445f-9184-b50b3e74a99c` (D-113), as Owner on `ai-dev`, or Contributor with User Access Administrator or Role Based Access Control Administrator. The template tests need `az bicep` too.
- **The firewall:** on `prinslooai.database.windows.net`, "Allow Azure services and resources to access this server" turned on.
- **The reader's password** for `sqlmcp_reader` on `mcp-test`, or a new one set as under Data.
- **An Entra ID app registration** with the redirect `<publicUrl>/oauth/callback`, added once stage 1 gives `publicUrl`. The product owner chooses which of their registrations to use.
- **Claude and ChatGPT accounts** that can add a custom connector.
- **TLS interception:** Norton's web protection paused, or `*.azurecontainerapps.io` excluded from it, for the smoke runs (D-139).

## Tasks

### T-001 — Stage 1 makes the workspace, environment, identity and vault, with roles on the vault only
Verified by: bicep_base_requires_log_retention_and_operator_without_default, bicep_base_limits_log_retention_to_30_through_730, bicep_base_grants_operator_and_identity_on_vault_only, bicep_base_identity_assignment_is_service_principal, bicep_base_vault_uses_rbac_short_soft_delete_no_purge_protection, bicep_base_recovers_soft_deleted_vault_when_asked, bicep_base_names_vault_from_unique_string, bicep_base_outputs_given_or_computed_public_url, bicep_base_sends_console_logs_to_workspace, bicep_templates_take_no_secret_parameter, bicep_tests_skip_visibly_without_az. Each reads the template as `az bicep build` compiles it, and that build must exit 0. The build record shows these ran, with none skipped.

### T-002 — Stage 2 runs the SHA-tagged image with secrets from the vault, and every deploy makes a new revision
Verified by: bicep_app_takes_stage_one_outputs, bicep_app_requires_full_sha_image_tag, bicep_app_scales_one_to_three_at_70_percent_cpu, bicep_app_ingress_https_only_on_8080_with_tcp_probe, bicep_app_forces_new_revision_each_deploy, bicep_app_revision_suffix_is_lowercase_and_valid, bicep_app_reads_secrets_from_vault_through_identity, bicep_app_references_previous_secret_only_when_rotating, bicep_app_sets_engine_and_public_url, bicep_app_requires_idp_issuer_and_client_id, bicep_app_leaves_empty_optional_settings_unset, bicep_example_params_name_every_parameter_but_per_run_ones, bicep_example_params_hold_no_project_value

### T-003 — The Azure guide takes an Operator from an empty resource group to a checked, monitored Deployment, and back out
Verified by: azure_guide_supports_azure_sql_only_with_contained_user, azure_guide_names_roles_needed_for_stage_one, azure_guide_names_subscription_role_for_purge_and_recovery_without_it, azure_guide_passes_recover_vault_inline_and_keeps_rotating_in_file, azure_guide_names_minimum_azure_cli_version, azure_guide_warns_of_conditional_rbac_administrator, azure_guide_orders_stages_registration_and_secrets, azure_guide_warns_of_public_grants, azure_guide_gives_serverless_auto_pause_note, azure_guide_names_every_azure_setting, azure_guide_writes_secrets_from_file_not_value, azure_guide_gives_firewall_and_soft_deleted_vault, azure_guide_gives_smoke_checks_as_curl, azure_guide_gives_tls_interception_step, azure_guide_says_mssql_lists_tables_only, azure_guide_rollback_checks_release_notes_for_v_change, azure_guide_gives_sha_rollback_in_parameter_file, azure_guide_gives_rotation_and_confirmation_for_each_secret, azure_guide_gives_query_and_threshold_per_signal, azure_guide_gives_5xx_metric_alert_and_healthz_monitor, azure_guide_gives_audit_record_query, azure_guide_gives_removal, azure_guide_links_staff_guide

### T-004 — The settings reference, README, Staff guide and clean copy carry the Azure kit, and no project value
Verified by: settings_reference_covers_azure_sources, readme_links_azure_guide, development_md_lists_azure_cli, staff_guide_says_mssql_lists_tables_only, gitignore_covers_operator_parameter_files, export_keeps_azure_kit, export_ignores_operator_parameter_files, export_keeps_operator_parameter_files_through_reexport, export_refuses_azure_project_identifiers

### T-005 — A Security reviewer can read what an Azure Deployment adds
Verified by: manual — `docs/security-material/azure.md` is read against this spec's Security material section. Each point is mapped to its rule or decision in the commit message, as D-138 does, and the file carries no register ID.

### T-006 — The project's MS SQL Server test Deployment runs on Azure
Verified by: manual — both stages deploy `sql-mcp-test` into `ai-dev` with the SHA-tagged image, and `npm run smoke` and `node scripts/smoke-signin.mjs` pass against its URL. `/healthz` reports `database: ok`. A second stage-2 run with no change leaves one new active revision, shown by `az containerapp revision list`. Then the secret re-read: write a wrong `DATABASE-URL` to the vault, run stage 2, and see the new revision's `/healthz` fail to report `database: ok`; restore the right value, run stage 2, and see it report `database: ok` again. `mcp-test`'s service tier and auto-pause delay come from `az sql db show`. The commands and output, and the URL for environments.md's project test Deployment row, go in the deploy record.

### T-007 — Live: Sign-in and listing from Claude and ChatGPT follow the grants on Azure SQL Database
Verified by: manual — first, object `917578307` on `mcp-test` is identified by name and schema, and recorded against Q-045. Then the product owner adds the Container App's `/mcp` to Claude and to ChatGPT, signs in with Entra ID, and asks which tables they can query. Each answer lists `orders` and the three `customers` columns, and nothing else. After `REVOKE SELECT ON sqlmcp_test.orders FROM sqlmcp_reader`, the next question omits `orders`, and the grant is restored. Each question's Audit record is found in Log Analytics with the guide's query. Outcomes and dates go in the verification record.

## Critique findings

Gate 1, 2026-11-18, critique in fresh context. Verdict: hold (0 blockers, 9 gaps, 6 nits).

- **gap 1 — `deployStamp`'s `utcNow()` default makes an invalid revision suffix:** `utcNow()` returns `yyyyMMddTHHmmssZ`, with uppercase letters, and a revision suffix takes only lowercase letters, digits and `-`. The test checks only the default's source, so it passes and stage 2 fails at deploy.
- **gap 2 — clearing a soft-deleted vault needs rights at subscription scope:** `az keyvault list-deleted` and `purge` act on subscription-scope deleted vaults, so an Operator who is Owner of the resource group alone gets stuck when removing or recreating a Deployment within 7 days.
- **gap 3 — where the Operator's parameter files go is unspecified, and the export handles only top-level names:** `GITIGNORE` and `keep()` in `release/export.ts` match top-level names. Files in `deploy/azure/` are neither ignored in the copy nor kept, and a re-export deletes them.
- **gap 4 — the guide leaves out environments.md's serverless auto-pause note (D-123),** and `mcp-test`'s tier is not recorded, so a first-connection `connection` error at T-006 or T-007 could not be explained.
- **gap 5 — the guide drops two of operations.md's deploy rules:** the smoke checks as `curl` commands for Operators without Node, and the rollback's check of the release notes for a `v` change.
- **gap 6 — the fix for gate 5's blocker is never seen working:** T-006 shows a new revision, not that the revision reads a changed secret. That is the behaviour in doubt.
- **gap 7 — object `917578307`, which `public` may SELECT on `mcp-test`, is unsettled,** though Q-045 gives it to S-013 before the live check. T-007 expects "nothing else", and the guide does not warn Operators about objects `public` can read.
- **gap 8 — the linked Staff guide promises answers this release cannot give:** `staff.md` says the AI tool writes queries and shows figures, and MS SQL Server only lists tables until S-007.
- **gap 9 — what `npm test` does without the Azure CLI is unspecified:** a test that skips silently proves nothing, and the clean copy ships `test/` to Operators who may lack `az`.
- **nit 1:** `enablePurgeProtection: false` can be refused. Omit it, and test for "not true".
- **nit 2:** the Audit record query by `staff.sub` cannot be matched to a person in the directory. It should also match `staff.name`.
- **nit 3:** step 1's `az role assignment list` needs `--include-inherited --include-groups`, or it wrongly says no.
- **nit 4:** the identity's role assignment needs `principalType: 'ServicePrincipal'`, or stage 1's first run can fail with `PrincipalNotFound`.
- **nit 5:** "timing it is S-008's job" must not become guide text, which D-138 and the export forbid.
- **nit 6:** the docs/development.md change, the example parameter files' lack of project values, the required `IDP_*` parameters and the `.gitignore` pattern have no named test. Removal should mention the workspace's 14-day soft delete.

Revision 1, 2026-11-19: the product owner answered "Fix all as recommended" (D-145). Every gap and nit above is fixed in the sections it names.

Gate 2, 2026-11-19, critique in fresh context. Verdict: fail (2 blockers, 0 gaps, 4 nits). Gate 1's gaps and nits are all resolved.

- **blocker 1 — the example parameter files must name every parameter, which pins `deployStamp` and the per-run switches:** a `deployStamp` in the Operator's copied file overrides the `utcNow` default. A placeholder makes an invalid suffix, and a fixed stamp reuses one suffix, so no new revision is made and rotated secrets are never re-read. `rotating` and `recoverVault` are switches for one run, but they would persist in a file, and a `recoverVault=true` left in the base file asks later runs to recover a vault that is not deleted.
- **blocker 2 — User Access Administrator alone cannot run stage 1:** it grants only `Microsoft.Authorization/*` and read, so it cannot create the deployment or its resources. The first-step check would wrongly say yes, and stage 1 would then fail.
- **nit 1:** `export_refuses_azure_project_identifiers` should also plant an identifier in a root `example.*.bicepparam`, now that the examples sit outside `deploy/azure/`.
- **nit 2:** `recoverVault=true` should be marked as for one run only (the stage-1 half of blocker 1).
- **nit 3:** the guide's TLS-interception troubleshooting has no Proven-by line or named test.
- **nit 4:** say what happens if object `917578307` turns out to be in `sqlmcp_test`.

Revision 2, 2026-11-19: both blockers and all four nits are fixed in the sections they name (D-146).

Gate 3, 2026-11-19, critique in fresh context. Verdict: hold (0 blockers, 1 gap, 3 nits). Gate 2's blockers and nits are all resolved.

- **gap 1 — any stage-2 run during a `SERVER_SECRET` rotation drops `SERVER_SECRET_PREVIOUS` unless it passes `rotating=true` again:** with `rotating` a per-run switch, a rollback, another secret's rotation or a setting change in the 30 days removes the previous key early. Old Refresh tokens then stop verifying and every Staff member signs in again, against security.md's 30-day rule, without the Operator choosing it.
- **nit 1:** "Before you start" should name a minimum Azure CLI version, since a `--parameters name=value` override beside a `.bicepparam` file is refused by older versions.
- **nit 2:** the rollback should change `imageTag` in `<app name>.app.bicepparam`, not override it inline, or the next ordinary stage-2 run undoes the rollback.
- **nit 3:** Role Based Access Control Administrator is often given with a condition limiting which roles it may assign. The guide should say that condition must allow Key Vault Secrets User and Key Vault Secrets Officer.

Revision 3, 2026-11-19: the product owner chose option C for gap 1, keeping `rotating` in the app parameter file for the whole rotation ("C", D-147). The three nits are fixed in the sections they name.

Gate 4, 2026-11-19, critique in fresh context. Verdict: pass (0 blockers, 0 gaps, 4 nits). Gate 3's gap and nits are all resolved.

- **nit 1:** writing the new `SERVER-SECRET` before stage 2 references `SERVER-SECRET-PREVIOUS` leaves a window in which a replica started by the platform's own refresh has the new key without the old one.
- **nit 2:** an Operator who never sets `rotating` back keeps the old key past 30 days unnoticed; record the end date. The missing-reference error is one the build will not see, so describe it rather than quote it.
- **nit 3:** say how the build confirms the minimum Azure CLI version.
- **nit 4:** in step 1, the sentence about a conditional assignment should follow the role combinations and cover either assignment role.

Revision 4, 2026-11-19: all four nits are fixed in step 1 and step 10 of the guide.