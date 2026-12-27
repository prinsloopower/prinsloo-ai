 # Deploying sql-mcp-server on Cloudflare

This guide takes you from a fresh clone to a Deployment that Staff members use from Claude or ChatGPT. It serves PostgreSQL on Supabase, through a Cloudflare Worker and Hyperdrive. It is public, and read-only unless you raise its Permission tier (section 6).

Sections 1 to 4 are the part that should take under an hour: the Deployment is deployed, connects to your Database and answers on the internet, and refuses every Tool call until Sign-in is set up. Sections 5 to 7 set up Sign-in, make data visible and connect Staff members. Section 8 is for running the Deployment afterwards, and section 9 for when something fails.

The Server settings are explained in [docs/settings.md](../../docs/settings.md). This guide says when and how to set them.

## 1. Before you start

Have these to hand:
- a Cloudflare account. You will sign Wrangler in to it;
- a Supabase project holding the Database Staff members will ask about, and its `postgres` password for the SQL editor;
- Node 24 or later, and git;
- for Sign-in (section 5), rights to register an application in your organisation's Entra ID.

**Which Workers plan.** Workers Free runs the Server at `read-only` and is enough to try it. Use Workers Paid for real use. Free limits CPU time per request and requests per day, and a busy Deployment will meet those limits. To raise the Permission tier to `read-write` or above (section 6), you need Workers Paid: Free allows about 10 ms of CPU per request, and a change of many rows needs more than that to write its Audit record, so Cloudflare could stop the Worker after the change is made and before it is recorded.

**Audit record retention.** Every Tool call writes an Audit record to Workers Logs, which keeps it 7 days. That period cannot be changed, and the records cannot leave Cloudflare while staying on the Host. If your policy needs Audit records kept longer, this Deployment cannot meet it: stop here. The Free plan can lose Audit records on a busy day too, because Cloudflare stops taking in logs once the day's allowance is used. If every record must be kept, use Workers Paid.

Then get the code:

```
git clone https://github.com/prinsloopower/prinsloo-ai.git
cd prinsloo-ai/mcp/sql-mcp
npm ci
npx wrangler login
```

## 2. The Database account

The Server connects as a Database account of its own: a PostgreSQL role used by this Deployment and nothing else.
- **Its grants are the Allow-list.** The Agent sees exactly the tables and columns the Database administrator grants this role, and nothing else (section 6).
- **It must not bypass grants.** Supabase's `postgres` role does, so the Server refuses it, and so does setup. So does any role with `BYPASSRLS` or membership of `pg_read_all_data`. With such an account, every Tool call answers "Deployment misconfigured" and `/healthz` reports `database: unsafe`.

You do not create this role yourself, and you should not give setup a role that already exists. In section 3, `npm run setup` asks for a new role name, makes the role's password, which you never see, and prints SQL that creates the role with only a SCRAM verifier of that password, so the password itself never reaches Supabase. Run that SQL as `postgres` in the Supabase SQL editor when setup asks.

The SQL ends with a listing of every table and column the new role can already read, ignoring the Boundary. Setup shows the SQL after all its questions, so you see this listing after you have answered the Boundary question.
- **Expect no rows.** A new role has no grants.
- **If rows appear,** something in your Database is granted to `PUBLIC`, which every role inherits: Supabase itself, or an extension. If you named your schemas in the Boundary, as section 3 recommends, those rows are already hidden unless they are in your schemas. If you left the Boundary blank, set it now: edit `BOUNDARY` in `wrangler.<worker>.jsonc` once setup has finished, as in section 8, and run `npm run setup -- deploy`.

Setup marks the role it creates with a comment naming this Deployment. Run again, for a rerun or a new password, the same SQL gives that role a new password. It refuses any other role of that name, which another Deployment may be using: choose another name.

## 3. Setup

Run:

```
npm run setup
```

Setup creates everything on Cloudflare itself: the Worker, its Hyperdrive config and its secret. Nothing needs to exist there beforehand except your account and its `workers.dev` subdomain. In Supabase, it needs only your existing project and the schema and tables you want Staff members to ask about; it gives you the SQL for the role.

It asks these questions, in this order. A value in brackets is the default, which Enter accepts.

| question | what to answer | becomes |
|---|---|---|
| Worker name | **A new name you choose**, such as `sql-mcp`. Setup creates the Worker; do not create one first. Lowercase letters, digits and dashes. If a Worker of that name already exists in your account and setup did not make it, setup stops and asks for another name. To carry on after a stop, give the name the earlier run used | the Worker's name, its hostname `https://<worker>.<your subdomain>.workers.dev`, its Hyperdrive config's name, and the file `wrangler.<worker>.jsonc` |
| whether this is a lost Deployment | **Press Enter.** Asked only when no `wrangler.<worker>.jsonc` for that name is in this folder, which is always the case the first time. Typing the name is only for recovering a lost file (section 9) | nothing, for a new Deployment |
| Supabase session pooler host | In Supabase, open your project, choose **Connect** at the top, then the **Session pooler** connection. Copy the host alone, such as `aws-0-us-east-2.pooler.supabase.com`, with no `postgresql://`, user, port or path | where Hyperdrive connects |
| its port | Press Enter for `5432`, the session pooler's port. Not `6543`, which is the transaction pooler | the port Hyperdrive connects to |
| database name | Press Enter for `postgres`, which is Supabase's database. Your own schema is not a database: name it in the Boundary question below | the database Hyperdrive connects to |
| Supabase project ref | In Supabase, **Project Settings**, then **General**, then **Project ID**: about 20 lowercase letters, such as `abcdefghijklmnopqrst`. It is also the id in your dashboard URL, `supabase.com/dashboard/project/<project ref>` | with the role, the pooler's user name `<role>.<project ref>` |
| Database account | **A new role name**, such as the default `sqlmcp_reader`. Not `postgres`, which setup refuses, and not a role you already use: the SQL setup prints creates it. Lowercase letters, digits and underscores | the PostgreSQL role the Server connects as (section 2) |
| schemas in the Boundary | **The schema or schemas holding the tables Staff members should see**, comma-separated, such as `sales` or `sales, reporting`. Recommended: it keeps out anything Supabase or an extension grants to `PUBLIC`. Blank means no Boundary, so the grants alone decide. Naming a schema exposes nothing by itself: the Agent still sees only what you grant in section 6 | the Boundary (`BOUNDARY`) |
| Row limit | Press Enter for `500`, or give a whole number from 1 to 10,000 | the Row limit (`ROW_LIMIT`): the most rows one query returns |
| Cloudflare account | Choose the account to deploy to. Asked only if Wrangler's Cloudflare login reaches more than one | the account the Worker is created in |

Every answer except the Worker name can be changed later: rerun `npm run setup` with the same Worker name and give the new answer, or, for the Boundary and Row limit, edit your file (section 8).

Then it works through these steps, stopping at the first failure with what failed and what to do. Rerunning `npm run setup` with the same Worker name resumes where it stopped.
1. **Uses Wrangler's Cloudflare login.** It runs `wrangler whoami --json` to check the login and list your accounts, then `wrangler auth token --json` to read the token that login holds. It also calls `GET /accounts/<account>/workers/subdomain` to check that your account has a `workers.dev` subdomain.
2. **Checks the Worker name.** It calls `GET /accounts/<account>/workers/scripts/<worker>/settings` to see whether a Worker of that name exists, and `GET /accounts/<account>/hyperdrive/configs` to list your Hyperdrive configs. It never deploys over a Worker it did not make.
3. **Prints the Database account's SQL** (section 2) and waits while you run it. Copy everything from the first `--` comment line to the final `ORDER BY 1, 2, 3;`. In Supabase, open **SQL Editor**, paste it into a new query and choose **Run**: the editor runs as `postgres`. It should report success and show no rows (section 2 says what rows mean). Then return to the terminal and press Enter. If the SQL fails, do not press Enter: press Ctrl-C, fix what the error names, and rerun `npm run setup` with the same Worker name. It prints the SQL again with a new password.
4. **Creates the Hyperdrive config** with `POST /accounts/<account>/hyperdrive/configs`, with query caching disabled. A rerun updates it with `PATCH /accounts/<account>/hyperdrive/configs/<id>`. The password goes only in that request's body. Wrangler's own Hyperdrive commands would put it on a command line, so setup does not use them.
5. **Writes `wrangler.<worker>.jsonc`** in this folder. A first version is written at step 3, before the SQL is shown, so a rerun after a stop there finds it. That file holds this Deployment's own settings: its name, account, Hyperdrive config id, Database account and `vars`. It holds no secret. **Keep a backup of it.** It is gitignored, so it stays on this machine. Section 9 says what to do if it is lost.
6. **Sets `SERVER_SECRET`,** the secret every key derives from: 32 random bytes, through `wrangler secret put` on standard input. A rerun keeps the one already set: the Worker's settings from step 2 list its secrets by name.
7. **Deploys.** It merges [wrangler.template.jsonc](wrangler.template.jsonc), the settings every Deployment shares, with your file, then runs `wrangler deploy -c` on the result and deletes it. The shared settings include the `VERSION_METADATA` binding, through which `initialize` reports the deployed version, so you never set it.
8. **Runs the smoke checks** (section 4), retrying for up to two minutes while a new hostname starts resolving.
9. **Prints** the Deployment's URL and the redirect URI for section 5.

Every Wrangler command runs as Node with Wrangler's own script, never through a shell, `npx` or `npm`. That keeps command lines out of npm's log and works the same on Windows. No secret is ever passed as an argument.

The Deployment now refuses every Tool call, because no one can sign in yet. That is expected until section 5.

Other forms of the command:
- `npm run setup -- deploy` deploys your file's current settings, and the current shared settings, then runs the smoke checks.
- `npm run setup -- signin` sets up Sign-in (section 5).
- `npm run setup -- password` rotates the Database account's password (section 8).
- `npm run setup -- remove` removes the Deployment (section 8). It uses `wrangler delete` and `wrangler hyperdrive delete`.

## 4. Checking it

Setup runs these already. Run them yourself at any time with `npm run smoke -- https://<worker>.<subdomain>.workers.dev`. Without Node, the same checks with curl:

```
curl https://<worker>.<subdomain>.workers.dev/healthz
curl -i -X POST https://<worker>.<subdomain>.workers.dev/mcp -H "content-type: application/json" -H "accept: application/json, text/event-stream" -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
curl https://<worker>.<subdomain>.workers.dev/.well-known/oauth-protected-resource/mcp
curl https://<worker>.<subdomain>.workers.dev/.well-known/oauth-authorization-server
```

Expect:
- `{"status":"ok","database":"ok"}` from `/healthz`;
- `401` from `/mcp`, saying the connection has not been authenticated, with a `WWW-Authenticate` header naming `resource_metadata="https://<worker>.<subdomain>.workers.dev/.well-known/oauth-protected-resource/mcp"`;
- `"resource": "https://<worker>.<subdomain>.workers.dev/mcp"` from the protected-resource metadata;
- `S256` among the code challenge methods in the authorization-server metadata.

If `/healthz` reports anything else, section 9 says what it means.

## 5. Sign-in

Staff members sign in with their Entra ID accounts.
1. In the Entra admin center, open **App registrations** and choose **New registration**.
   - **Name:** anything, such as `sql-mcp-server`.
   - **Supported account types:** this organisational directory only.
   - **Redirect URI:** platform **Web**, and the URI setup printed: `https://<worker>.<subdomain>.workers.dev/oauth/callback`.
2. From the registration's overview, copy the **Application (client) ID** and the **Directory (tenant) ID**.
3. Under **Certificates & secrets**, add a client secret and copy its **Value**. Entra shows it once.
4. Run `npm run setup -- signin`. It asks for the tenant id (for `IDP_ISSUER`), the client id (`IDP_CLIENT_ID`) and the secret (`IDP_CLIENT_SECRET`, hidden as you type). Run it in PowerShell or Windows Terminal: Git Bash's own terminal cannot hide input, so setup stops there before asking for the secret. It puts the secret on standard input, redeploys, and runs the Sign-in smoke checks, which go as far as Entra's own sign-in page.

`IDP_SCOPES` is optional. It defaults to `openid profile email offline_access`, which Entra needs.

**Who gets in.** Anyone your Identity provider authenticates can call the Server, guest and external accounts included. If that is too wide, restrict the accounts in Entra ID itself, for example by requiring assignment to the app registration.

## 6. Making data visible

What the Agent sees is the Allow-list: the Database account's SELECT grants, within the Boundary. The Database administrator grants them in the Supabase SQL editor, or with any tool they already use. Grants take effect on the next Tool call, with no redeploy. An AI tool can answer from what it already said in a conversation without calling the Server, so check a grant or a revoke in a new conversation.

```
GRANT USAGE ON SCHEMA sales TO sqlmcp_reader;
GRANT SELECT ON sales.orders TO sqlmcp_reader;
GRANT SELECT (id, name, region) ON sales.customers TO sqlmcp_reader;   -- some columns only
REVOKE SELECT ON sales.orders FROM sqlmcp_reader;                      -- and back
```

Grant only what Staff members should reach through an Agent. Leave out columns such as salaries or personal details unless they are needed. The Server cannot tell a grant made by mistake from one made on purpose.

**Allowing changes.** By default the Deployment is `read-only`: the Agent can list tables and query them, and nothing else. A higher Permission tier, `PERMISSION_TIER`, offers it tools that change rows:

| tier | adds | grants it needs, besides `SELECT` |
|---|---|---|
| `read-write` | `insert_rows` and `update_rows` | `INSERT` and `UPDATE` |
| `read-write-delete` | `delete_rows` as well | `INSERT`, `UPDATE` and `DELETE` |
| `full` | the same as `read-write-delete` in this release | the same |

The tier decides which tools are offered, and the grants decide what they can change. Grant changes on the tables Staff members should change, and on no others:

```
GRANT INSERT, UPDATE ON sales.orders TO sqlmcp_reader;       -- read-write
GRANT DELETE ON sales.orders TO sqlmcp_reader;               -- read-write-delete, too
GRANT USAGE ON SEQUENCE sales.orders_id_seq TO sqlmcp_reader; -- for an id a sequence fills
REVOKE INSERT, UPDATE, DELETE ON sales.orders FROM sqlmcp_reader;
```

To raise or lower the tier, set `PERMISSION_TIER` in `vars` and run `npm run setup -- deploy` (section 8). On PostgreSQL, the grants and the redeploy can come in either order: a grant beyond the tier changes nothing, because the tool that would use it is not offered. To lower the tier and take the changes back, revoke the grants too.

Raise it only on Workers Paid (section 1): on Workers Free, a change of many rows can be made and go unrecorded.

Before you raise it, know what a change can do:
- `update_rows` and `delete_rows` work only on a table with a primary key whose columns are all granted, because each row is named by its key;
- a call changes at most 100 rows, all in one transaction;
- there is no undo, and no approval step in the Server: what the Agent sends, within the tier and the grants, is made, and recorded with the Staff member's name;
- the database's own triggers and cascades run as usual, and can change tables the account is not granted.

Tell Staff members which kinds of change they can ask for. [staff.md](staff.md) tells them how to check a change before and after.

## 7. Connecting Staff members

Send Staff members [staff.md](staff.md), with the address `https://<worker>.<subdomain>.workers.dev/mcp`.

## 8. Running it

**Changing a Server setting.** Edit `vars` in `wrangler.<worker>.jsonc`, then run `npm run setup -- deploy`. The settings:
- `ROW_LIMIT`, the Row limit;
- `BOUNDARY`, the Boundary. To exclude a table within a schema, use the `exclude` form, as in `{"schemas":["sales"],"exclude":[["sales","payroll"]]}`;
- `REDACTION`, Redaction, `on` unless set to `off`;
- `PERMISSION_TIER`, the Permission tier: `read-only` unless set to `read-write`, `read-write-delete` or `full`, with the grants section 6 gives;
- `PUBLIC_URL`. Leave it unset on Cloudflare, which uses the request's own origin.

`ENGINE` (`postgres`) and the `HYPERDRIVE` binding come from the shared settings. Do not set them in your file.

**Rollback.** `npx wrangler deployments list --name <worker>` shows earlier versions, and `npx wrangler rollback <version-id> --name <worker>` returns to one. The Server keeps no data, so a rollback needs no data step. No commit so far has changed the token format's version, so a rollback keeps everyone's Sign-in. Until releases carry notes, a commit that changes it says so in its message: look for that before rolling back across it.

**Changing the Database account.** Rerun `npm run setup` and give the new role's name. Setup prints that role's SQL, as in section 2, and moves Hyperdrive to it with a new password. The old role keeps its grants and can still log in to the Database, though no Deployment knows its password. Drop it once the checks pass: `DROP OWNED BY "<old role>"; DROP ROLE "<old role>";`.

**Moving to a newer Server.** Until releases are tagged, `git pull`, then `npm ci` and `npm run setup -- deploy`. Your file keeps your settings, and the shared ones come from the new code.

**Rotating secrets:**
- `IDP_CLIENT_SECRET`: add a new client secret in Entra ID, run `npm run setup -- signin` with it, then delete the old secret in Entra ID.
- The Database account's password: run `npm run setup -- password`. It makes a new password, prints section 2's SQL with the new verifier for the SQL editor, and gives the password to Hyperdrive. A redeploy alone does not change the password Hyperdrive holds.
- `SERVER_SECRET`: setup never shows it, so you cannot set it as `SERVER_SECRET_PREVIOUS` to keep Sign-ins working through a rotation. Rotating it therefore signs every Staff member out, as for a leaked secret. To set a new value without it ever showing, pipe a generated one straight in, then redeploy:

  ```
  node -e "process.stdout.write(require('crypto').randomBytes(32).toString('base64url'))" | npx wrangler secret put SERVER_SECRET --name <worker>
  npm run setup -- deploy
  ```

**Audit records.** In the Cloudflare dashboard, open **Workers & Pages**, then your Worker, then **Observability**. Filter on `$metadata.type` equals `cf-worker` and `type` equals `audit`. Workers Logs splits each record into fields, so a text search for `"type":"audit"` finds nothing. It also leaves out a record's top-level fields that are empty, so a record with no `statements`, `inputs`, `conversation_objs` or `request_text` had none: it is not cut short. Records are kept 7 days (section 1). On Workers Free, no more are taken in once the day's allowance is used. On Workers Paid, once the account's logs and traces pass 5 TB in a day, Cloudflare keeps only a sample of them for the rest of that day (UTC), and could drop Audit records without trace. On an account shared with busy Workers, watch its daily volume in the dashboard.

**Monitoring.** Nothing in the Server pages anyone, and setup sets no alert up. For each signal below, this is where to watch it and when to call a human. This project has not found a Cloudflare notification for any of them, so save each Workers Logs query in **Observability** and check it, or point your own tooling at it.
- **`/healthz`:** an external HTTPS uptime monitor on `https://<worker>.<subdomain>.workers.dev/healthz`, because Cloudflare cannot run a health probe for a Worker. Call a human at 3 failures in a row (90 s).
- **Database errors:** in Workers Logs, `$metadata.type` equals `cf-worker`, and Audit records with `outcome.kind` equals `database_error`, and `outcome.reason_class` `connection` or `timeout`. Call a human at more than 10 within 5 minutes.
- **Identity provider failures:** in Workers Logs, `$metadata.type` equals `cf-worker`, `type` equals `op` and `event` `idp_unreachable` or `idp_invalid_response`. Call a human at more than 5 within 5 minutes.
- **Server faults:** in Workers Logs, `$metadata.type` equals `cf-worker`, `type` equals `op` and `event` `signin_error` or `server_fault`. Call a human at any.
- **Configuration errors:** in Workers Logs, `$metadata.type` equals `cf-worker`, `type` equals `op` and `event` `config_invalid`. Call a human at any.
- **5xx responses:** the Worker's **Metrics** tab, requests and errors. Call a human at more than 1% of requests over 15 minutes, with at least 20 requests.

**Removing a Deployment.** Run `npm run setup -- remove` and type the Worker's name to confirm. It deletes the Worker, its Hyperdrive config and `wrangler.<worker>.jsonc`, and nothing else. Then:
- run the SQL it prints, as `postgres` in the Supabase SQL editor. It drops the role only if setup made it for this Deployment, so it cannot remove another Deployment's account;
- delete the app registration in Entra ID.

## 9. Troubleshooting

**`/healthz` and the smoke checks:**
- `config: invalid` names one variable whose value the Server cannot use: a malformed `BOUNDARY`, a `ROW_LIMIT` outside 1 to 10,000, or a missing `SERVER_SECRET`. Fix it in your file, or with `wrangler secret put`, then run `npm run setup -- deploy`.
- `database: unreachable` means Hyperdrive could not connect to Supabase: usually a wrong pooler host, port or project ref, a role whose SQL was never run, or a password that no longer matches. Rerun `npm run setup` with the right details, or rotate the password with `npm run setup -- password`.
- `database: unsafe` means the Database account bypasses grants: it is `postgres`, has `BYPASSRLS`, or belongs to `pg_read_all_data` or `pg_write_all_data`. Remove that attribute or membership in Supabase; the next check sees the change, with no redeploy.

**Setup stopped partway.** Rerun the same command with the same Worker name. It finds what the earlier run made and carries on, creating nothing twice. If it stopped before Hyperdrive was made, it prints the Database account's SQL again with a new password, because the first one is gone. Run it whether or not you ran the first: it creates the role, or gives a new password to the one setup made for this Deployment.

**A lost `wrangler.<worker>.jsonc`.** Restore it from your backup. Without one, run `npm run setup`, give the same Worker name, and type that name again when setup asks whether it is a lost Deployment. Setup recognises a Worker it made by the Hyperdrive config of the same name it uses. It rebuilds the file from the Worker's current settings and its Hyperdrive config, asking nothing else, so every setting is kept: the Boundary, the Row limit, Sign-in and the Database account.

**"This terminal cannot hide what you type."** Setup stopped before a secret, because the terminal would echo it. Rerun in PowerShell or Windows Terminal, or in Git Bash as `winpty npm.cmd run setup -- signin`. Git Bash's `npm` is a shell script that winpty cannot start, so name `npm.cmd`.

**No `workers.dev` subdomain.** A new Cloudflare account has none until you choose one. In the dashboard, open **Workers & Pages** and choose a subdomain, then rerun.

**Sign-in fails with AADSTS50011.** The redirect URI in Entra ID does not match exactly. It must be `https://<worker>.<subdomain>.workers.dev/oauth/callback`, on the Web platform.

**The smoke checks report an empty error body, but the Deployment looks right.** Antivirus web shields and corporate proxies that re-sign HTTPS can corrupt the Server's chunked 401 response. Exclude the Deployment's host from HTTPS scanning. Staff members on managed machines can meet the same problem, and see it as a failed connection in their AI tool.
