# Security — sql-mcp-server

Organised by R-014's four questions, the shape the Security material also takes; no external framework is mapped (D-055). Every rule names the component that enforces it (components.md). Every component listed is server-side, and the AI tool enforces nothing the Server relies on.

## Who can call it

| rule | enforced in |
|---|---|
| Anyone without a valid Sign-in gets 401, the not-authenticated message and a `WWW-Authenticate` challenge, and nothing else: no tool list, no Database contact, no Audit record (D-044) | Sign-in broker, before the MCP endpoint is reached |
| While `IDP_ISSUER`, `IDP_CLIENT_ID` or `IDP_CLIENT_SECRET` is unset, every MCP request gets the same 401, and `/authorize` answers 503 (D-017) | Sign-in broker |
| A Sign-in is valid only if it decrypts under a current key and has the right `v`, `iss` equal to `IDP_ISSUER`, `aud` equal to the request's resource URL, and `exp` in the future, with 60 seconds of clock skew allowed | Sign-in broker |
| Anyone the Identity provider authenticates may sign in (D-015). The Server keeps no list of permitted people | Identity provider |
| An ID token is accepted only with an RS256, PS256 or ES256 signature verified against the provider's published keys, `iss` and `aud` matching, an unexpired `exp`, and the `nonce` from the Authorization request | Sign-in broker |
| `/authorize` accepts only `response_type=code`, PKCE `S256`, a `redirect_uri` exactly equal to one the Client registration lists (a plain-http loopback one may differ in port only, RFC 8252, D-072), and a `resource` under this Deployment's `/mcp` | Sign-in broker |
| `/token` accepts a code or Refresh token only for the `client_id`, `redirect_uri` and `resource` it was issued for, plus a matching `code_verifier` | Sign-in broker |

### Fetches the Server makes on a caller's behalf

These carry forward the architecture's Integrations rows.

- **Client ID Metadata Document.** The `client_id` must be an `https://` URL on port 443, with a path and no fragment, userinfo or query. The fetch follows no redirects, sends no cookies or credentials, gives up after 3 seconds, and reads at most 16 KiB. The response must be `application/json`, and its `client_id` must equal the URL. On containers, the connection is refused unless every resolved address is public, checked at connect time so a DNS answer cannot change between check and use. A metadata URL whose host is an IP literal or `localhost` is refused before any fetch, on both clouds. The list the container checks against is: no loopback, RFC 1918, link-local (including 169.254.169.254), CGNAT, ULA, multicast, unspecified (`0.0.0.0/8`, `::`) or reserved (`240.0.0.0/4`) addresses. An IPv4-mapped IPv6 address is judged by the IPv4 rules (D-131, D-143). On Workers the platform's own egress applies, and private ranges are not reachable. The document is fetched again at each step that names the client, and a failure is answered without a reason: `/authorize` shows the browser that the AI tool's sign-in request is not valid, and `/token` answers 401 `invalid_client`, for a code and for a renewal alike. When a fetch was tried and failed, the operational line `cimd_fetch_failed` gives the host and the reason. Whether a renewal should survive an outage at the document's host is open (Q-062).
- **Identity provider.** Discovery, keys and token calls each give up after 5 seconds. Discovery and keys are cached per isolate or process for 10 minutes. A key ID not in the cache causes one refetch, at most once a minute. If one fails during Sign-in, the Staff member is told that the Identity provider named by `IDP_ISSUER` did not answer. If one fails during a renewal, `/token` answers 503 `temporarily_unavailable`, so the AI tool can keep its Refresh token (D-070). On containers these calls pass the same address guard, an IP-literal host included, so a provider on a private network is refused (D-128).
- **Database.** Connecting gives up after 5 seconds. Statements get no Server-side time limit (D-003). On MS SQL Server the connection is always encrypted, and the server's certificate is checked against the runtime's trusted CAs. A `DATABASE_URL` that sets `Encrypt` to anything other than `true`, `yes`, `mandatory` or `strict` (in any letter case), or `TrustServerCertificate` to anything other than `false` or `no`, is a configuration error naming `DATABASE_URL`, so no setting turns the check off (D-129). Whether PostgreSQL through Hyperdrive needs a matching rule is still open (Q-043).
- **Reaching Azure SQL Database.** The Database server's "Allow Azure services" firewall rule must be on for as long as any Deployment uses that server, because nothing narrower can name the Container App (ADR-002, D-116). It is not a leftover of setup, so setup's `remove` leaves it on (D-179). The temporary rule for the Operator's own computer is a separate one, which setup removes when it finishes (ADR-009). What the lasting rule exposes is under Accepted threats.

## What the Agent can see

| rule | enforced in |
|---|---|
| The Visible objects for a Tool call are the Allow-list, read from the Database account's grants at that moment, intersected with the Boundary (none when unset, D-075), less system schemas and tables the account owns (on PostgreSQL, tables owned by any role it is a member of, with or without inherited rights, D-081), plus, once creating a table ships (D-169), the Created objects in a Conversation token signed for this Staff member and this Deployment (ADR-006) | Visibility resolver, and the Database itself, which refuses what is not granted |
| A Tool call made while the Database account fails ADR-006's check answers 503. Sign-in, `/healthz` and metadata keep answering, and `/healthz` reports `database: unsafe` (D-077). The check per Engine is below | Visibility resolver, on every Tool call |
| Boundary exclusions match ignoring letter case, and included schemas match exactly, so a mistake in the Boundary hides rather than reveals (D-081) | Visibility resolver |
| A Deployment whose settings are invalid answers before any MCP method is dispatched. That is not a Tool call, and it leaves no Audit record, only a `config_invalid` line. An unsafe Database account is found inside the Tool call's own catalog Server statement, so that call is refused with `unsafe_account` and audited (D-078, D-080) | Runtime adapter; Visibility resolver |
| Nothing the AI tool sends affects what is visible: there is no Allow-list in the URL, a header or a tool input | MCP endpoint |
| Every name the Agent receives — tool descriptions, results, Refusals, Database errors — comes from the Visibility resolver's list for that Tool call | Visibility resolver, MCP endpoint |
| A Database error's message is rebuilt from its `reason_class` and the Visible objects it names. The driver's text is never passed through, because rebuilding is easier to prove free of Hidden object names than scrubbing is (D-005) | Engine adapter |
| A Refusal for a Hidden object reads the same as one for an Object that does not exist (D-005) | Visibility resolver |
| `/healthz` reports only `ok`, `unreachable`, `invalid` or `unsafe`, never a driver message. Its health-check Server statement includes the D-077 check | Runtime adapter |

### Database account check

The check runs in the catalog Server statement on every Tool call, and in `/healthz` (D-077).

**PostgreSQL** refuses the account if (D-077, D-081):
- it is a member, with or without inherited rights, of any role that is a superuser, has `BYPASSRLS`, or is or reaches `pg_read_all_data` or `pg_write_all_data`;
- it has `CREATEROLE`;
- the `session_user` it connected as is a superuser, even when `current_user` is not.

Each case is judged for `session_user`, the login role, whose memberships include `current_user`'s, because the login role can always `SET ROLE` back to itself. Each is a route by which `SET ROLE` or `RESET ROLE` reaches every table.

**MS SQL Server** passes the account only if everything it holds is on the list below (D-122, D-123). Anything not listed refuses it, so a route nobody thought of is refused too.

**Who the account is.**
- **Its principals** are every principal in the session's own security tokens: `sys.user_token` in the database, and `sys.login_token` where the server level can be read. These include the database user, every role it reaches at any depth, `public`, and any Windows or Entra group the token carries. Role membership tables alone would miss groups.
- **The server level can be read** on any edition other than Azure SQL Database (`SERVERPROPERTY('EngineEdition') = 5`).
- **On Azure SQL Database,** where the server level cannot be read, the account must be a contained SQL-authenticated user: `authentication_type` `DATABASE` (2) in `sys.database_principals`, mapped to no login. A user mapped to a login, or an Entra user, is refused there, because its server-level roles and group memberships cannot all be seen from the database.

**What it may hold.** The account passes when all of these hold:
- **It is not `dbo`.** Its database user is not `dbo`, and none of its principals owns the database.
- **No fixed role but `public`.** Its database principals include no fixed database role other than `public`. Where the server level can be read, its server principals include no fixed or user-defined server role other than `public`.
- **It owns nothing.** None of its principals is the owner (`principal_id`, or `owning_principal_id` for principals) in any catalog of owned securables:
  - in the database: `sys.schemas`, `sys.objects`, `sys.types`, `sys.xml_schema_collections`, `sys.assemblies`, `sys.certificates`, `sys.asymmetric_keys`, `sys.symmetric_keys`, `sys.fulltext_catalogs`, `sys.fulltext_stoplists`, `sys.registered_search_property_lists`, `sys.service_contracts`, `sys.service_message_types`, `sys.services`, `sys.routes`, `sys.remote_service_bindings`, `sys.event_notifications`, `sys.database_scoped_credentials`, `sys.external_languages`, `sys.external_libraries`, `sys.external_models`, `sys.external_streams`, `sys.external_streaming_jobs` and `sys.database_principals`;
  - where the server level can be read: `sys.server_principals`, `sys.endpoints`, `sys.server_audits` and `sys.server_event_notifications`.
  Two catalogs differ by edition and are skipped where the instance lacks them, that is where `OBJECT_ID(N'sys.<view>')` is NULL: `sys.external_models`, which Azure SQL Database has and SQL Server 2022 does not, and `sys.external_languages`, the reverse. No other catalog is skipped. Any other listed catalog the instance lacks refuses the account, and so does any error while the check runs, as an unreachable Database already does, so the check fails closed. Where it is unclear whether a view's `principal_id` names an owner, as for `sys.external_streams` and `sys.external_streaming_jobs`, the view is listed, because listing one only refuses more.
  Every other view with a `principal_id` or `owning_principal_id` column names no owner of a securable the account could hold, and is not listed. Each line below gives the reason, then after its colon the views it covers:
  - not owners, as views over the objects catalog whose rows are its rows or system objects only `sys` owns, and no account is `sys`: `sys.all_objects`, `sys.system_objects`, `sys.all_views`, `sys.system_views`, `sys.views`, `sys.tables`, `sys.internal_tables`, `sys.procedures`, `sys.extended_procedures`, `sys.sequences`, `sys.synonyms`, `sys.check_constraints`, `sys.default_constraints`, `sys.edge_constraints`, `sys.foreign_keys`, `sys.key_constraints`, `sys.security_policies`, `sys.service_queues` and `sys.external_tables`;
  - not owners, as views over another listed catalog (types, endpoints, server principals, server audits, external libraries) whose rows are that catalog's entries, or rows about one whose owner that catalog already gives: `sys.table_types`, `sys.assembly_types`, `sys.database_mirroring_endpoints`, `sys.http_endpoints`, `sys.service_broker_endpoints`, `sys.soap_endpoints`, `sys.tcp_endpoints`, `sys.via_endpoints`, `sys.sql_logins`, `sys.server_file_audits`, `sys.external_libraries_installed` and `sys.external_library_setup_errors`;
  - not owners, as the deprecated name of the database-scoped credentials catalog: `sys.database_credentials`;
  - not owners, as the session's own tokens: `sys.user_token` and `sys.login_token`;
  - not owners, as mappings rather than ownership: `sys.conversation_endpoints` and `sys.server_principal_credentials`;
  - not owners, as Microsoft Purview DevOps policy assignments, which apply only to Microsoft Entra principals: `sys.devops_database_access`, `sys.devops_database_principals` and `sys.devops_principals`.
  The DevOps exclusion holds because Azure SQL Database is the one supported edition with these views (D-120) and the check refuses Entra principals there. Supporting another edition that has them reopens it.
  A securable class added in a later version is out of this list until it is added here, which is the one way ownership is not closed. The test suite reads both the listed catalogs and the not-owner lines from this document, and checks that every catalog view with a `principal_id` or `owning_principal_id` column is on exactly one of them: on SQL Server 2022, live in the test instance; on Azure SQL Database, against the 53 views measured on `mcp-test` (Q-045), stored in the repository as a fixture.
- **Its database grants are only these.** Every `GRANT` or `GRANT WITH GRANT OPTION` row held by its principals in `sys.database_permissions` is one of:
  - `CONNECT` on the database;
  - `SHOWPLAN` on the database, which the Query check's plan layer needs (ADR-005);
  - `VIEW ANY COLUMN ENCRYPTION KEY DEFINITION` or `VIEW ANY COLUMN MASTER KEY DEFINITION` on the database, which `public` holds by default;
  - `SELECT` on a schema or on any object or column (`OBJECT_OR_COLUMN`). Only user tables are Visible (data-model.md), so `SELECT` on a view, function or synonym reaches nothing more;
  - any row held by `public` on a system object (`OBJECT_OR_COLUMN` with a negative `major_id`), which every user database carries.
- **Its server grants are only these,** where the server level can be read. Every grant held by its server principals in `sys.server_permissions` is `CONNECT SQL`, `VIEW ANY DATABASE`, or `CONNECT` on an endpoint, which `public` holds by default on the TSQL endpoints.

**At higher tiers.** This list is the read-only tier's. Each higher tier has its own list, and an account holding a grant its tier's list lacks is refused, as at `read-only` (D-171):
- `read-write` adds `INSERT` and `UPDATE`, on the same securables as `SELECT`;
- `read-write-delete` adds `DELETE` to those;
- `full` has the same list as `read-write-delete`, because this iteration it acts as that tier (D-170).

An account that holds less than its list still passes. So to raise a tier, the Operator redeploys before the Database administrator grants; to lower one, the Database administrator revokes before the Operator redeploys. J-009 gives the same order. The tier test matrix's account holds `SELECT`, `INSERT`, `UPDATE` and `DELETE` on the test tables, and nothing wider such as `ALTER` or `CONTROL`, which no tier's list admits. It is therefore refused on MS SQL Server at `read-only` and `read-write`, and passes at `read-write-delete` and `full`. On PostgreSQL it passes at every tier, and the tier alone holds.

Once creating a table ships, `full` will also need `CREATE TABLE` and a schema the account owns for its Created objects (D-076, Q-029, D-169). S-010 built these lists, with their tests.

**Defaults are measured.** Before it is built, the first slice that builds this check runs it against the account a Database administrator would make, on SQL Server 2022 and on the project's Azure SQL Database (D-113). It records every row `public` holds by default. A default it finds that is not covered here is added by amendment, with its test, before the check ships. The list is widened only here. `DENY` rows never refuse the account, because they only narrow it. The data-model.md Allow-list then reads what the `SELECT` grants reach. This check supersedes the MS SQL Server routes in D-077, D-117 and D-120, every one of which also fails it.

### Database error classes

A Database error gets one `reason_class`, and the Agent gets that class's fixed sentence from D-080, ending with the Audit record's reference. The `connection` sentence is D-183's, which says a paused database may be waking. On MS SQL Server the error number decides, and the driver code only when there is no number (D-080; the numbers as S-006 built them).

| class | PostgreSQL | MS SQL Server |
|---|---|---|
| `connection` | SQLSTATE class `08`, or a socket or TLS failure before any reply | 18456, 4060, 40613, 40615, 40532, 40197, 40501, 40549, 10928, 10929; with no number, `ESOCKET`, `ECONNCLOSED`, `ELOGIN`, `ETIMEOUT` |
| `timeout` | `57014`, `57P01`–`57P05` | 1222 |
| `permission` | `42501` | 229, 230, 262 |
| `constraint` | class `23` | 547, 2601, 2627, 515 |
| `other` | anything else, and a fault in the Server's own work during a Tool call (D-090) | the same |

## What it can run

| rule | enforced in |
|---|---|
| The Typed tools registered for a Deployment are exactly those its Permission tier allows. A higher tier's tool is never listed (R-007). Naming it in a call is still a Tool call, refused with class `tier` and audited (D-196; components.md, MCP endpoint) | MCP endpoint |
| A Typed tool's Statement is parameterised. Inputs never become SQL text, and identifiers are quoted by the Engine's own rules after being checked against the Visible objects | Typed tools |
| An Agent-written query passes all three layers of the Query check, or is never sent (ADR-005, D-013) | Query check |
| The Database account's grants cap everything above (D-004). The Deployment kit tells the Operator to grant no more than the tier needs | Database |

### Query check: supported constructs

ADR-005 places this list here. A construct not listed is refused.

| | PostgreSQL | MS SQL Server |
|---|---|---|
| statement | one `SELECT`, optionally under `WITH` (recursive allowed, data-modifying CTEs refused) | one `SELECT`, optionally under `WITH` |
| clauses | `FROM`, all `JOIN` kinds, `WHERE`, `GROUP BY` (with `ROLLUP`/`CUBE`/`GROUPING SETS`), `HAVING`, `WINDOW`, `ORDER BY`, `LIMIT`, `OFFSET`, `DISTINCT [ON]`, `UNION`/`INTERSECT`/`EXCEPT`, subqueries, `CASE`, casts, `VALUES`, `ARRAY[…]` and `ARRAY(subquery)` (no subscripts) | `FROM`, all `JOIN` kinds and `APPLY`, `WHERE`, `GROUP BY` (with `ROLLUP`/`CUBE`/`GROUPING SETS`), `HAVING`, `ORDER BY`, `TOP`, `OFFSET … FETCH`, `DISTINCT`, `UNION`/`INTERSECT`/`EXCEPT`, subqueries, `CASE`, `CAST`/`CONVERT`/`TRY_CAST` |
| refused | `FOR UPDATE`/`SHARE`, `INTO`, `TABLESAMPLE`, `pg_catalog` and `information_schema`, set-returning functions other than `unnest` and `generate_series` | `INTO`, table and query hints, `OPENROWSET`/`OPENQUERY`/`OPENDATASOURCE`/`OPENJSON`/`OPENXML`, `FOR XML`/`FOR JSON`, `sys` and `INFORMATION_SCHEMA`, `WAITFOR`, variables, `EXEC` |
| aggregate | `count sum avg min max string_agg array_agg bool_and bool_or stddev stddev_pop stddev_samp variance var_pop var_samp percentile_cont percentile_disc mode` | `COUNT COUNT_BIG SUM AVG MIN MAX STRING_AGG STDEV STDEVP VAR VARP` |
| window | `row_number rank dense_rank percent_rank cume_dist ntile lag lead first_value last_value nth_value` | `ROW_NUMBER RANK DENSE_RANK PERCENT_RANK CUME_DIST NTILE LAG LEAD FIRST_VALUE LAST_VALUE` |
| date/time | `now current_date current_timestamp date_trunc date_part extract age make_date make_timestamp to_char to_date to_timestamp justify_days justify_hours justify_interval` and `AT TIME ZONE`/`AT LOCAL` (`timezone`) | `GETDATE GETUTCDATE SYSDATETIME DATEADD DATEDIFF DATEDIFF_BIG DATEPART DATENAME DATEFROMPARTS DATETRUNC EOMONTH YEAR MONTH DAY` and `AT TIME ZONE` |
| text | `lower upper length char_length substring trim ltrim rtrim replace concat concat_ws left right position strpos split_part initcap lpad rpad` and the `LIKE`/`ILIKE` operators | `LOWER UPPER LEN SUBSTRING TRIM LTRIM RTRIM REPLACE CONCAT CONCAT_WS LEFT RIGHT CHARINDEX REPLICATE` and `LIKE` |
| numeric | `abs round ceil floor trunc mod power sqrt sign greatest least` | `ABS ROUND CEILING FLOOR POWER SQRT SIGN` |
| conditional | `coalesce nullif` | `COALESCE NULLIF ISNULL IIF` |

Every other function is refused, including `nextval`, `pg_sleep`, `set_config`, `current_setting`, `dblink*`, `lo_*`, `pg_read_*` and every user-defined function (D-038). A slice that needs a function not listed adds it to this table and to the Query check's tests together.

The Agent's SQL can never name a user-defined function, operator or cast target. Two things the Database administrator configured still run inside its read-only transaction, as their owners wrote them: row-level security policies on a Visible table and the functions they call (D-083), and casts already defined on a Visible column's user-defined type, with domain `CHECK` constraints (D-085). They are treated like grants, and the Security material tells reviewers to review them with the grants.

### Query check: names and types on PostgreSQL

- **Pinned `search_path`.** The query runs with `search_path` pinned to `pg_catalog`. Every table is schema-qualified, and every column is qualified with its table or alias. `NATURAL` and `USING` joins are refused (D-082).
- **Types.** Casts and typed literals may name only an allow-list of built-in types, with no array types. `reg*` casts, and schema-qualified functions, operators and types outside `pg_catalog`, are refused (D-082).
- **Unreadable columns.** A column cannot be read when its type reaches a `reg*` type or a composite, through domains, arrays, ranges, multiranges or composite fields, at any depth. Columns of other user-defined types, enums and domains included, can be read (D-085).
- **Tables read under a grant.** Partitions, inheritance children, and the tables a row-level security policy reads are read under the named table's grant, so the plan check accepts them even outside the Boundary (D-082).
- **Plan-step failures.** Anything the plan step refuses is a Refusal, never a Database error, because nothing was sent: `query_check`, or `hidden_object` when the plan reads a relation it cannot account for, with one shared sentence (D-082).

## What is logged

**Logged:** one Audit record per Tool call (data-model.md). Separately, operational lines with `"type":"op"`: configuration errors, Identity provider and metadata-fetch failures, and faults in the Server's own work. These name the event, the variable or host involved, and the Tool call `id` if there is one.

**Never logged, in Audit records or operational lines:**
- result rows or any value read from the Database (R-011);
- Sign-in, Refresh tokens, Authorization codes, Conversation tokens, ID tokens, the Identity provider's refresh tokens, and `Authorization` headers;
- `SERVER_SECRET`, `SERVER_SECRET_PREVIOUS`, `IDP_CLIENT_SECRET`, and the Database connection string or password;
- the driver's own error text, which can name Hidden objects (D-005);
- with Redaction on, literals in SQL and in Typed tool inputs (D-007, D-028).

**Redaction rule.** SQL is redacted by the Engine's parser: every literal becomes `?`, and identifiers and keywords stay. On PostgreSQL this uses `normalize` from `@libpg-query/parser` 17.x, because the plain `libpg-query` package has none. Its `$n` placeholders are written as `?`, and its output is used only for a single SELECT whose normalised text holds no literal (D-082). On MS SQL Server it uses the Server's own T-SQL lexer, the one the Query check parses with (D-151). SQL that does not parse, or cannot be redacted, is logged as `<unparsed: N chars>` and nothing more, where N counts UTF-16 code units (D-082, D-089). Typed tool input values become `"<redacted>"`, keys stay, and Object names stay because they are identifiers. `request_text` is never redacted (R-011).

**Outside the Server's control.** The Host platform keeps its own request logs. Workers Logs and Azure Container Apps' ingress and console logs record each request's URL, so the connector URL appears there even for blocked calls that leave no Audit record (D-056).

## Secrets

- They live only in the platform's secret store. On Cloudflare that is Wrangler secrets, and the Hyperdrive config for the Database password. On Azure it is a Key Vault made for the Deployment. They never go in `wrangler.jsonc`, the templates' defaults or the repository. `.dev.vars` is gitignored.
- **No secret goes on a command line.** The setup commands send each one through standard input or in a request body (ADR-009, D-103).
- **Who can read the vault on Azure.** Stage 1 gives two roles on that vault alone: the Container App's managed identity may read secrets, and the Operator who deploys may read and write them (D-117).
- **Rotating `SERVER_SECRET`.** The Operator sets the new value as `SERVER_SECRET` and the old one as `SERVER_SECRET_PREVIOUS`, then redeploys. Tokens of every kind still verify, and new ones are issued under the new key. After 30 days, the Refresh token lifetime, the Operator removes `SERVER_SECRET_PREVIOUS`. At that point, dynamic Client registrations and Conversation tokens issued before the rotation stop working: AI tools re-register by themselves, and Created objects drop out of older Conversations. The Security material says so. This needs the old value. A Deployment made by the Cloudflare setup command has no copy of it, so there every rotation works like a leaked secret's (Q-040).
- **Conversation tokens in both rotation rules** matter only once creating a table ships (D-169). Until then none exist, and the Security material leaves them out.
- **A leaked `SERVER_SECRET`.** The Operator rotates without setting `SERVER_SECRET_PREVIOUS`. Every Staff member signs in again, and every Conversation token is void.
- `IDP_CLIENT_SECRET` and the Database password rotate at their source, followed by a redeploy. No token depends on them.
- **What a redeploy means on Azure.** Container Apps secrets belong to the app, not to a revision. Changing a Key Vault secret creates no revision, and the platform refreshes its reference on its own schedule, within 30 minutes. Every deploy of the Container App therefore forces a new revision, which reads each referenced secret again. After a rotation, the Operator confirms the new value is live by checking that:
  - the new revision is the only active one and is running;
  - `/healthz` reports `database: ok`, for a Database password;
  - a fresh Sign-in completes after the old client secret is deleted at the Identity provider, for `IDP_CLIENT_SECRET`. Entra ID keeps several client secrets valid at once, so a Sign-in before the deletion proves nothing;
  - a token issued before the rotation is refused, for a leaked `SERVER_SECRET`.
  If a check fails, the Operator restarts the active revision and checks again. If it still fails 30 minutes after the vault change, the reference is wrong, not late, and the Operator checks the secret's name and the identity's role on the vault. The Deployment kit gives these checks and steps as commands (D-121, D-123).

## Accepted threats

- D-051: an Authorization code can be replayed within its 60 seconds, and Refresh tokens and dynamic Client registrations cannot be revoked one at a time. These follow from having no store (ADR-004).
- D-056: the platform's own request logs hold connector URLs.
- D-116: the login endpoint of an Azure Database server is open to other organisations' Azure-hosted clients, as ADR-002's consequence says. Their only obstacle there is authentication. Private networking would close it, and is deferred (D-064).
- D-057: the Server applies no rate limit. A flood of unauthenticated calls, or of `/register` and metadata fetches, costs the Operator compute but stores nothing and reaches no Database.
- Already on record: results reach the AI provider (D-036), and Request text cannot be verified (ADR-011).

Amended 2027-01-01, at the re-gate after D-209. No rule changes. The text now covers what the code and earlier decisions already do:
- Azure's lasting firewall rule, as a rule and as an accepted threat (D-116, D-179);
- what a failed metadata fetch answers at each step (Q-062), and that a private Identity provider is refused on containers (D-128);
- `TrustServerCertificate`'s accepted values;
- where the Database password is kept on Cloudflare, who can read the vault on Azure, how setup sends secrets (D-103, D-117), and what a planned rotation needs (Q-040);
- J-009's order, which now agrees with this file (Q-052).

Amended 2026-12-26 by D-205: the wording owed to S-002, S-003, S-006 and S-007 (Q-030, Q-033, Q-043, Q-049, D-151):
- the PostgreSQL account check's cases, ownership through membership, and the Boundary's letter case;
- which refusals are Tool calls, and the Database error classes;
- the trusted policies and casts, and the Query check's PostgreSQL name and type rules;
- the Redaction rule's parsers;
- the fetch guard's extra ranges;
- MS SQL Server's TLS rule.

Amended 2026-12-12 by D-171: on MS SQL Server the Database account check's list is per tier.

Amended 2026-12-11 by D-169 and D-170, answering Q-051: creating a table is deferred, and the `full` tier needs exactly `read-write-delete`'s grants this iteration. S-010 now covers both write tiers.

Amended 2026-11-08 by D-135, answering Q-045: the MS SQL Server ownership list gains the owner views measured on SQL Server 2022 and on Azure SQL Database `mcp-test`, skips only its two edition-specific catalogs where the instance lacks them and otherwise fails closed, and names the views it leaves out with their reasons.

Amended 2026-11-07 by D-121, D-122 and D-123, answering Q-041: MS SQL Server's Database account check is a closed list, for the read-only tier. Its principals come from the session's tokens, and on Azure SQL Database it requires a contained SQL-authenticated user. On Azure, a deploy forces a new revision, and the Operator confirms a rotated secret is live. The container fetch guard covers IP-literal hosts.

Amended 2026-10-25 by D-084: `AT TIME ZONE` on both Engines, plus `AT LOCAL` and the array constructors on PostgreSQL, join the supported constructs. Other wording owed to S-002 and S-003 waits for the next revision (Q-030, Q-033).

## Critique findings

System-spec part of the 2026-10-25 amendment review for D-084 and D-085, by a fresh critic. Verdict: hold (0 blockers, 1 gap, 0 nits) for the system-spec amendment. For the slice backlog's re-approval: pass (0 blockers, 0 gaps, 0 nits), because no slice line becomes wrong or incomplete. The `reg*`-inside-composite blocker found in the same gate is recorded in the S-003 spec. The line saying every user-defined function is refused (D-038) is out of date under D-083 and D-085, but that wording is deferred on the record (Q-033, fifth bullet), so it is not a finding here.

- **gap — the MS SQL Server parser named here cannot parse `AT TIME ZONE`.** The Redaction rule and ADR-005 name `node-sql-parser`'s AST for MS SQL Server. Verified with `node-sql-parser` 5.4.0 (`database: 'transactsql'`): `SELECT o.created_at AT TIME ZONE 'South Africa Standard Time' FROM s.o AS o` fails to parse, because `AT` is read as an alias and the parser then stops at `TIME`. The same happens with a `CAST(… AS datetimeoffset)` operand. S-007's Query check would refuse a construct this table says is supported, and redaction would log it as `<unparsed>`. S-007's slice-spec will find this out mid-build. It should be raised as a Q-### now: a different parser, a pre-parse rewrite, or removing the MS SQL Server entry. T-SQL also takes Windows time-zone names, not IANA names, which S-004's and S-008's benchmark questions should allow for.

Resolution, 2026-10-25: raised as Q-035, which blocks S-007's slice-spec. The MS SQL Server entry stays until S-007 settles it.

Amendment review of 2026-11-07 (D-121, D-122), by a fresh critic. Verdict: fail (4 blockers, 4 gaps, 3 nits).
- **blocker:** the closed list left out `SHOWPLAN`, which ADR-005's plan layer needs on MS SQL Server.
- **blocker:** the list refused every write tier and Created objects (D-076, S-010 to S-012, Q-029), with no deferral.
- **blocker:** the principal set missed Entra groups, which appear only in the session's token, and login-mapped users' server roles on Azure SQL Database.
- **blocker:** the server list refused `public`'s default `CONNECT` on endpoints, so every account on SQL Server 2022 would fail.
- **gap:** `public`'s defaults were unmeasured, and "a table" did not say whether views and synonyms count.
- **gap:** the ownership bullet named eight classes, so it was a deny-list inside the allow-list.
- **gap:** the rotation check could pass while the old client secret stayed valid, and gave no step after a failed check.
- **gap:** serverless auto-pause against the 5-second connect limit was neither stated nor deferred.
- **nits:** data-model.md had no amendment note; "D-081's MS SQL Server lists" pointed at the wrong decision; lengths are in characters, not bytes.

Revision, 2026-11-07 (D-123):
- principals come from the session's tokens, and only a contained SQL-authenticated user passes on Azure SQL Database;
- `SHOWPLAN`, endpoint `CONNECT`, `public`'s system-object rows and `SELECT` on any object are on the list;
- ownership is checked in every owned-securable catalog;
- the list is the read-only tier's, and each write slice widens it for its own tier;
- defaults are measured before the check ships;
- the rotation check deletes the old secret first, and gives the steps after a failed check;
- serverless is supported, and its cost is stated;
- the nits are fixed.

## Critique findings — system-spec, 2026-12-11

A fresh critic checked this spec against D-168 to D-170 and Q-051. The findings sit here, with security.md's earlier findings; operations.md also holds a findings heading. security.md's "At higher tiers" paragraph and environments.md's `PERMISSION_TIER` row now follow D-170: `full` stays valid, acts as `read-write-delete`, and needs only its grants. No system-spec file names S-011 or S-012 as planned work; "S-010 to S-012" survives only in the 2026-11-07 findings history above. D-167's 16 KB Azure cap is not yet in data-model.md or operations.md, but D-167 records it as a separate fix naming both files, so it is not a finding here.

### gap — data-model.md and operations.md present the create-table tool and the Conversation token as shipping, with no deferral note
Evidence: data-model.md, Conversation: "a JWS returned by the create-table Typed tool and passed back by the Agent as an optional `conversation` input"; Created object: "created by a Typed tool inside the Boundary"; both trace R-016 and J-006, now Out. operations.md, Limits: "Conversation token | 50 Created objects | create-table Refusal, `invalid_input`". Neither file has a 2026-12-11 amendment line or cites D-169; only security.md does. D-169 keeps this design for later, but nothing at these points says so.
Consequence: S-010's slice-spec reads the data model for its tools' inputs and the Limits table for its Refusals, and can add an optional `conversation` input to insert, update and delete, or a create-table Refusal test to the tier test matrix, for work deferred to a later iteration.

### nit — the "At higher tiers" paragraph has a broken sentence and a loose "Until then"
Evidence: security.md line 74: "A write tier needs `INSERT`, `UPDATE` or `DELETE` grants, This iteration the `full` tier needs …"; and "Until then, a Deployment above `read-only` on MS SQL Server is refused at start-up", which follows both "Once creating a table ships" and "S-010 widens the list".
Consequence: S-010's slice-spec must work out whether write tiers on MS SQL Server stay refused until S-010 ships or until creating a table ships; the first reading is the intended one.

Checklist:
1. Entities nobody named: Conversation and Created object are domain terms; no new entity. No finding.
2. Fields that decide policy: `PERMISSION_TIER`'s `full` value now has its behaviour stated (D-170). No finding.
3. Deletion and retention: unchanged. No finding.
4. Migrations against existing data: none added. No finding.
5. Variables with no source: unchanged; `PERMISSION_TIER` keeps its source. No finding.
6. Setup never run: unchanged, status stated. No finding.
7. Rules enforced only at the edge: tier tools are registered by the MCP endpoint and capped by grants. No finding.
8. Adjectives where numbers belong: none added. No finding.
9. Logging: the never-logged list is unchanged and still names Conversation tokens. No finding.
10. Slice-level detail: "S-010 widens the list here for both write tiers" names one slice, as the earlier wording did; it is the hand-off the 2026-11-07 revision asked for. No finding.
Deferred-scope check: see the gap and the nit.

Verdict: hold (0 blockers, 1 gap, 1 nit)

Resolved 2026-12-12, approved by the product owner: "Yes, go ahead with the fix". The data model's two entities and the operations limit now carry a deferral note, as does the visibility rule above. The higher-tier paragraph's sentence is repaired, and names S-010 as the end of the MS SQL Server refusal.

Second check, 2026-12-12, by another fresh critic. The earlier findings are resolved.
- **gap — the "At higher tiers" paragraph no longer says the account list widens per tier.** The old wording was "for that tier only". Merging the write slices dropped it, so S-010's spec would have to invent whether an account holding `DELETE` is accepted at `read-write` on MS SQL Server, and what the tier test matrix expects there.
- **nits —** the Allow-list's Created-object exception and the rotation rules named Conversation tokens without the deferral. Both are fixed.

Verdict: hold (0 blockers, 1 gap, 2 nits)

Hold resolved by the product owner, 2026-12-12: "Strict, go with your recommendation". The higher-tier paragraph now gives each tier its own list, and says what the tier test matrix expects on each Engine (D-171).

Third check, 2026-12-12, by the same critic: the gap is resolved. Two nits, the matrix account's exact grants and J-009's opposite order, are fixed in that paragraph and raised as Q-052.

Verdict: pass (0 blockers, 0 gaps, 2 nits)

## Critique findings — system-spec, 2026-12-26

A fresh critic reviewed the whole spec, with most attention on three things: S-010's ungated edits (D-200 to D-202), D-205's amendment, and the domain model's new "Change tool" term. Each statement D-205 changed was checked against the decision it cites and against `src/`. Every one of them holds: the Audit record's `inputs`, `rows`, `submitted_sql` and `unsafe_account` (`src/audit.ts`, `src/tools/query.ts`), the Database error classes (`src/engine/postgres.ts`, `src/engine/mssql.ts`), the PostgreSQL account check, the Boundary's letter case, the fetch guard's ranges (`src/node-fetch.ts`), MS SQL Server's TLS rule, and the Redaction parsers. The `shortened` cut and the Workers Paid row match D-200 to D-202 and the code. The spec uses "Change tool" as the domain model defines it, and nowhere uses its rejected name. The lint's restatement finding on the Conversation entry is known and is not repeated here.

### blocker — environments.md still says the next Tool call after a serverless pause succeeds, which D-183 found false
Evidence: environments.md, `DATABASE_URL` row: "the first connection after a pause can take longer than 5 seconds, so that Tool call ends as a Database error of class `connection` and the next one succeeds." D-183 (human, 2026-12-17) measured two calls 7 seconds apart that both failed, with the database awake 44 seconds later. It says "D-123's note, that the next call succeeds, was wrong", and that "environments.md says so at its next revision". D-205 is that revision. It does not apply D-183, and D-183 is not in D-205's "still owed" list. Since D-183, the Server's `connection` sentence tells the Agent to "wait a minute, then try once more" (`src/tools/answer.ts`), and the spec does not say so.
Consequence: any later slice-spec or Security material written from environments.md will treat one failed call as the whole cost of a pause. It will then encode a retry-at-once expectation and the "one such error" alert reasoning, both of which the code and D-183 have already replaced.

### gap — the project test Deployment's setup sequence creates Hyperdrive with caching on, against the row D-205 amended
Evidence: environments.md, "From a clean checkout": `npx wrangler hyperdrive create <name> --connection-string="<session-pooler URI>"`, with no flag that disables caching. The `HYPERDRIVE` row, as amended by D-205, says the config is created "with query caching disabled … (D-079)". The same command also puts the Database password on a command line, which D-103 rejected for the Operator's setup.
Consequence: anyone who recreates the project test Deployment from this sequence gets a config that caches reads for 60 s. The deploy phase's visibility and account-check runs would then miss a revoke or an unsafe role for up to a minute, which D-079 exists to prevent.

### gap — security.md still says MS SQL Server refuses write tiers until S-010 ships, and S-010 has shipped
Evidence: security.md, "At higher tiers": "S-010 builds these lists, with their tests. Until S-010 ships, a Deployment above `read-only` on MS SQL Server is refused at start-up, as an invalid `PERMISSION_TIER`." S-010 was verified (commit db2c91b). `readTier` accepts all four tiers (`src/config.ts`), and `accountCheckSql` builds each tier's list (`src/engine/mssql.ts`). This is slice-level detail that is now out of date (checklist item 10).
Consequence: a later slice-spec that reads this paragraph without checking the pipeline state will treat MS SQL Server write tiers as unsupported. It could then re-specify a start-up refusal, or leave out MS SQL Server write cases.

### gap — Workers Free's daily log allowance has no number
Evidence: operations.md, Workers Logs limits: "Workers Free also stops taking in logs once the account's daily allowance is used, so a busy day can lose Audit records." No figure is given. The project test Deployment runs on Workers Free (Host log retention row), and the expected volume is "1 per second sustained", about 86,400 Audit records a day before operational lines. S-009's fourth walkthrough also lists "the size of the daily allowance" as not settled.
Consequence: the release test harness's volume runs, and the audit check that counts every record, may run on Free at a volume that uses up the allowance. A missing record would then read as a Server fault. Separately, the Deployment kit cannot tell a Free Operator at what volume Audit records start to drop (checklist item 8).

### nit — `shortened` is set in two cases its definition leaves out
Evidence: data-model.md: "`true` if the record exceeded 64 KiB and was cut". `src/audit.ts` also sets it when `request_text` is over 4,000 characters and when an input string or row key over 128 characters is bounded, whatever the record's size.
Consequence: an audit consumer built from data-model.md would read `shortened` as "this record was over 64 KiB".

### nit — `Encrypt` other than true is not exactly what the code refuses
Evidence: security.md and environments.md say "`Encrypt` to anything but true" is a configuration error. `src/node-deps.ts` accepts `true`, `yes`, `mandatory` and `strict`, ignoring case.
Consequence: a test written from the spec that expects `Encrypt=yes` to be refused would fail against correct code.

### nit — the Statement execution row gives only Workers Paid's CPU limit
Evidence: operations.md, Limits: "Workers allow 30 s of CPU per request by default". The row added by D-202 says "Free allows about 10 ms", and the bundle row now supports Free (D-101).
Consequence: a reader of the Statement execution row alone would assume 30 s on every plan.

### nit — the clean-checkout status says the local sequence was never run
Evidence: environments.md: "nobody has run either sequence from a clean checkout … `.dev.vars.example` does not exist either". S-001's T-010 ran the local sequence from a fresh clone on 2026-10-19, and `.dev.vars.example` exists.
Consequence: a new contributor or slice-spec repeats D-059's work, or distrusts a sequence that has been run.

### nit — the Cloudflare deploy row describes the project's own path, not the Operator's
Evidence: operations.md, Deployment: "`npm run deploy` (Wrangler). Settings are `vars` in `wrangler.jsonc`". The new paragraph beside it says what Operators do until the first tag. Operators' copy has no `deploy` script (D-112), and they use `npm run setup -- deploy` with `wrangler.<worker>.jsonc` (D-103).
Consequence: the release work that Q-039 owes could build its CI and release notes around a command that Operators do not have.

Checklist:
1. Entities nobody named: no entity was added. "Change tool" is a domain term, not an entity, and the spec uses it as the domain model defines it. No finding.
2. Fields that decide policy: `shortened`'s cut follows D-200 to D-202, and `unsafe_account` follows D-078. No field encodes a rule that no requirement or decision states. The `shortened` definition is narrower than the code (nit).
3. Deletion and retention: unchanged. The Audit record's retention is the Host's (D-052), with Workers Logs' and Log Analytics' limits now current. No finding.
4. Migrations against existing data: none. The new `reason_class` value and the wider `submitted_sql` leave `v` at 1, as the Migration rule allows. No finding.
5. Variables with no source: every variable has a source, and every secret is marked. The password on the Hyperdrive command line is part of the gap on the setup sequence.
6. Setup never run: the sequences exist as commands. Their status is out of date (nit), and the remote sequence contradicts D-079 (gap).
7. Rules enforced only at the edge: the new rows name the Runtime adapter and the Visibility resolver, both server-side. Workers Paid for the write tiers is enforced only by the guide, which D-202 accepts with its alternatives rejected. No finding.
8. Adjectives where numbers belong: Workers Free's daily allowance (gap). The rest carry numbers.
9. Logging: the never-logged list stands. The Change tools' inputs follow Redaction (`changeInputs`). No finding.
10. Slice-level detail: security.md's "Until S-010 ships" (gap). The tier test matrix and the citations of S-003, S-004 and S-006 were accepted at earlier gates and are still true.

Verdict: fail (1 blocker, 3 gaps, 5 nits)

Revision, 2026-12-26, after this fail. The blocker and all three gaps are fixed:
- **blocker:** environments.md's `DATABASE_URL` row now follows D-183. A paused serverless database answers `connection` until it wakes, 44 seconds on `mcp-test`, and the sentence tells the Agent to wait a minute and try once more. security.md's error classes name D-183's sentence.
- **gap, Hyperdrive:** the `HYPERDRIVE` row and the project test Deployment's sequence create the config through Cloudflare's API with caching disabled, with the password only in the request body, as `npm run setup` does (D-079, D-103).
- **gap, higher tiers:** the "Until S-010 ships" sentence is removed, and the paragraph says S-010 built the lists.
- **gap, Workers Free:** operations.md gives the allowance, 0.5 GB of logs per account per day, after which ingestion stops until 00:00 UTC (Cloudflare docs, read 2026-12-26).
- **nit, `Encrypt`:** security.md and environments.md list the accepted values (`true`, `yes`, `mandatory`, `strict`, in any letter case), as `src/node-deps.ts` has them.

The other four nits are left as they are.

## Critique findings — system-spec, 2026-12-26, round 2

A fresh critic checked each round-1 finding against the decision it cites and against the code. Then it reviewed the whole spec against the checklist, with most attention on the text D-205 added.

Round-1 findings:
- **blocker, D-183: resolved.** environments.md's `DATABASE_URL` row now says Tool calls end as `connection` while the database wakes (44 seconds on `mcp-test`), and that the sentence tells the Agent to wait a minute and try once more. This matches D-183 and `src/tools/answer.ts` line 23. security.md's error classes name D-183's sentence. `deploy/azure/operating.md` says the same, so "The Deployment kit says so" holds.
- **gap, Hyperdrive caching: resolved as far as D-079 goes.** The `HYPERDRIVE` row now says the config is created through the API with caching disabled and the password only in the request body (D-079, D-103). That matches `deploy/cloudflare/lib/cloudflare.ts`, where `createHyperdrive` and `updateHyperdrive` both send `caching: { disabled: true }`. The clean-checkout sequence no longer creates the config with caching on. Its replacement step is not a command (gap below).
- **gap, "Until S-010 ships": resolved.** The paragraph now reads "S-010 built these lists, with their tests". `readTier` (`src/config.ts`) accepts all four tiers.
- **gap, Workers Free allowance: resolved.** operations.md gives 0.5 GB per account per day, with ingestion stopping until 00:00 UTC. The figure matches Cloudflare's Workers Logs page, read again today, which also gives 5 TB on Paid, 7 days' retention and the 256 KB line cap.
- **nit, `Encrypt`: resolved** against `src/node-deps.ts`.

The D-205 text re-checked against `src/`: the MS SQL Server error numbers and driver codes match `BY_NUMBER` and `CONNECTION_CODES` in `src/engine/mssql.ts`. The PostgreSQL classes match `classifyPostgresError` in `src/engine/postgres.ts`.

### gap — the project test Deployment's clean-checkout sequence is no longer runnable as commands
Evidence: environments.md, "From a clean checkout", the project test Deployment block. The Hyperdrive step is now a comment: "# Hyperdrive: create the config through Cloudflare's API with caching disabled, as npm run setup does (D-079, D-103); put the ID in wrangler.jsonc". It gives no endpoint, request body or credential source. `npm run setup` cannot stand in for it, because setup writes `wrangler.<worker>.jsonc`, never the project's `wrangler.jsonc` (D-103). The same block sets `SERVER_SECRET` but never `IDP_CLIENT_SECRET`. That secret is also a Wrangler secret (`wrangler.jsonc` line 29), and without it every MCP request gets 401 and `/authorize` answers 503 (D-017). Nothing on record defers either point: D-059 covers only the local sequence.
Consequence: anyone who recreates the project test Deployment from this sequence, for example in a deploy phase or after losing the Cloudflare account, writes the API call themselves. The easy way to write it is `curl --data '{…"password":…}'`, which puts the password on a command line, the exact thing D-103 rejected. Leaving out `caching.disabled` brings back D-079's 60-second staleness. Without `IDP_CLIENT_SECRET`, the Deployment comes up with no working Sign-in. Checklist item 6 asks for the sequence as commands, and this step is not one.

### nit — "A few such errors" where the alert threshold is a number
Evidence: environments.md, `DATABASE_URL`: "A few such errors stay under the Database-errors alert's threshold". operations.md sets that threshold at more than 10 `connection` or `timeout` errors within 5 minutes.
Consequence: the Deployment kit's wording for Operators cannot say when a pause will start to trigger the alert, for example with several Staff members asking during the 44 seconds the database takes to wake.

### nit — `TrustServerCertificate` is refused for more than `true`
Evidence: security.md and environments.md say a `DATABASE_URL` setting "`TrustServerCertificate` to true" is a configuration error. `src/node-deps.ts` accepts only `false` and `no`, ignoring case, and refuses every other value, `yes` included.
Consequence: a test written from the spec that expects `TrustServerCertificate=yes`, or an unrecognised value, to be accepted would fail against correct code. This is the same pattern as round 1's `Encrypt` nit.

Checklist:
1. Entities nobody named: no entity added or renamed. The four OAuth values are covered by D-050. "Change tool" is used as the domain model defines it. No finding.
2. Fields that decide policy: no new field. `unsafe_account`, `submitted_sql`, `inputs` and `rows` follow D-078, D-089 and D-082. `shortened`'s narrow definition is round 1's nit. No finding.
3. Deletion and retention: unchanged. Each entity has a retention answer. The Audit record's retention is the Host's (D-052), with Workers Logs' 7 days and Free's daily allowance now given as numbers. No finding.
4. Migrations against existing data: none added. The new `reason_class` value leaves `v` at 1, as the Migration rule allows. No finding.
5. Variables with no source: every variable has a source, and every secret is marked. The `HYPERDRIVE` row now keeps the password off command lines. No finding.
6. Setup never run: the status is stated, and its out-of-date wording is round 1's nit. The project test Deployment's sequence has a step that is not a command and omits `IDP_CLIENT_SECRET` (gap).
7. Rules enforced only at the edge: every rule names a server-side component. The `DATABASE_URL` TLS rule is enforced in the Node adapter's settings parser. No finding.
8. Adjectives where numbers belong: the Workers Free allowance now has a number. "A few such errors" (nit). No other finding.
9. Logging: the never-logged list stands and names every token and secret. The Redaction parsers match D-082 and D-151. No finding.
10. Slice-level detail: the "Until S-010 ships" sentence is gone. "S-010 built these lists" records history rather than planned work. No finding.

Verdict: hold (0 blockers, 1 gap, 2 nits)

Hold resolved by the product owner, 2026-12-26: "Defer with a Q (Recommended)" (D-207). The clean-checkout sequence for the project test Deployment is deferred on the record as Q-059. The sequence names Q-059 at the Hyperdrive step, and Q-059 states the rules for re-creating the Deployment. The two nits are left as they are.

## Critique findings — system-spec, 2027-01-01

A fresh critic read all four files and `git diff docs/system-spec`. Each line changed on 2027-01-01 was checked against the decision or question it cites and against `src/`, `deploy/`, `scripts/` and `test/`. The whole spec was then compared with the amended domain model, PRD and architecture, and with the checklist. Nothing was run: the finding about setup comes from reading the code. Apart from the clean-checkout status and the pointers below, the changed lines hold. That covers:
- **Tokens:** `typ`, `jti`, `idp_refresh_exp` and the dropped `cookie` label.
- **Audit record:** every case that sets `shortened`, and Azure's split lines.
- **Configuration errors:** the 503 on Sign-in paths, and `PORT`.
- **`TrustServerCertificate`** and Google's scopes.
- **Metadata fetch:** the answer at each step.
- **Identity provider:** the 503 on renewal, and the address guard.
- **Azure:** the lasting and temporary firewall rules, and the two vault roles.
- **Secrets and rotation:** how setup sends secrets, and what a rotation needs.
- **Release:** the registry and `release.json`.

### gap — the local clean-checkout sequence no longer works as written, and the new status line says it did without saying what changed
Evidence: environments.md, "From a clean checkout", Status: "the local sequence was run from a fresh clone on 2026-10-19, and every step worked as written … It has not been repeated since." That run used commit 05ed77a (docs/slices/S-001/spec.md, T-010). Two later changes break two of its steps:
- **`npm test`.** The sequence starts only PostgreSQL (`npm run db:up`). Since S-006, `vitest run` includes the `mssql` project (`vitest.config.ts`), and those tests have no skip. Without `npm run db:mssql:seed` they fail: `adminPool` throws "test/mssql/certs/ca.crt is missing" (`test/mssql/connection.ts`). docs/development.md has the seed step. The sequence here does not, although the `local` row above it now names that command.
- **`npm run smoke`.** `wrangler dev` uses `localConnectionString`, which signs in as `postgres:postgres` (`wrangler.jsonc`), a superuser. At 05ed77a, `/healthz` only pinged the Database. Since S-002 (d005923), it runs the Database account check, and `bypassesGrants` refuses a superuser (`src/app.ts`, `src/visibility.ts`). So `/healthz` answers 503 `database: unsafe`, and the smoke test's first check needs 200 and `database: ok` (`scripts/smoke.mjs`). operations.md's configuration table says the local account is "a local role with test grants", which the sequence never makes.

Consequence: a new contributor, or the CI that Q-039 owes, follows the sequence and gets a failing suite and a failing smoke check on a correct Server. Every local Tool call also answers 503, so a later slice's local check by hand cannot work from this sequence. The easy wrong fix is to loosen the account check.

For the fix:
- Add `npm run db:mssql:seed` before `npm test`, with its need for `openssl`, as docs/development.md has it.
- Either give the local sequence a role that passes the account check, or say that the smoke check's `/healthz` line is expected to fail locally, and why. A new local role also needs `wrangler.jsonc` and a seed step changed, so record that as a Q-### if it is not done now.
- Change the status to say that the 2026-10-19 run came before both changes.
- docs/development.md has the same smoke problem. The fix touches neither the variables table nor the limits, so docs/settings.md does not change.

### nit — security.md does not say what happens when the Agent names a tool above the tier
Evidence: security.md, "What it can run": "A higher tier's tool does not exist for the Agent at all (R-007)". The amended components.md, MCP endpoint, adds: "A call that names one anyway is a Refusal with an Audit record, made before the Database is read (D-196)." The code does this (`aboveTier`, `src/mcp.ts`). The system spec has only the `tier` value in data-model.md's `reason_class`, with no explanation.
Consequence: a slice-spec for the next tiered tool, such as create table, could read this row as leaving such a call to the MCP SDK's unknown-tool error. That leaves no Audit record, which D-196 rejected because of R-010.
For the fix: add components.md's sentence to the row, citing D-196.

### nit — three new pointers lead to text that does not say what they are cited for
Evidence:
- environments.md, `DATABASE_URL`: "The Database server's firewall must let the Container App in (security.md, Database)". operations.md, Azure row: "the firewall rule that security.md's Database rule names". security.md's **Database** bullet says nothing about a firewall. The rule is in the next bullet, **Reaching Azure SQL Database**.
- environments.md, `SERVER_SECRET`: "made by the setup command, which never shows it (D-106)". D-106 says this of the Database account's password only. D-102 has setup make `SERVER_SECRET`, and Q-040 records that it is never shown.

Consequence: small. An Operator deploying by hand, or a slice-spec for Q-040's `rotate` form, follows the pointer and does not find the rule.
For the fix: point both to "Reaching Azure SQL Database", and cite D-102 and Q-040 for `SERVER_SECRET`.

### nit — the rollback cells were not fully brought in line with the setup commands
Evidence: operations.md, Deployment table.
- **Cloudflare:** the rollback command gained `--name <worker>`, but "`npx wrangler deployments list` shows past ones" did not. Without it, Wrangler takes the name from `wrangler.jsonc`, not from the Operator's `wrangler.<worker>.jsonc`. The Cloudflare guide gives `--name` on both.
- **Azure:** the deploy cell now starts with `npm run setup:azure`, but the rollback cell says only "stage 2 again with the previous SHA tag". On a Deployment setup made, a later `apply` returns to the image in `release.json` (deploy/azure/operating.md, section 9).

Consequence: a deploy phase working from this table could list another Worker's versions, or have a rollback undone by the next `apply`.
For the fix: add `--name <worker>` to the list command, and one clause on `apply` to the Azure cell.

### nit — the list of operational lines does not match the events the Server writes
Evidence: security.md, "What is logged": "operational lines … configuration errors, Identity provider and metadata-fetch failures, and start-up." No start-up line exists, apart from `config_invalid` when a setting is wrong. The list leaves out `signin_error` and `server_fault`, which operations.md's monitoring table calls a human for. This text predates the amendment.
Consequence: the outside reviewer's walkthrough (Q-039), or a slice that adds an event, would expect a start-up line that never comes, and would not find Server faults declared as logged.
For the fix: replace "and start-up" with "and faults in the Server's own work".

Checklist:
1. Entities nobody named: none added. The four OAuth values rest on D-050, and the rest are domain terms. No finding.
2. Fields that decide policy: none new. `jti` and `idp_refresh_exp` follow D-070, and `shortened` follows D-196, D-200 and the code. No finding.
3. Deletion and retention: every entity has an answer. The Audit record's now differs by cloud, as D-052 and the domain model say. No finding.
4. Migrations against existing data: none. Listing fields the code already carries leaves `v` at 1. No finding.
5. Variables with no source: every variable has a source, and every secret is marked. One citation is off (nit on pointers).
6. Setup never run: the local sequence has a recorded run, but two of its steps no longer pass (gap). The project test Deployment's sequence is deferred as Q-059.
7. Rules enforced only at the edge: every rule names a server-side component, and no rule relies on the AI tool. Workers Paid above `read-only` is enforced only by the guide, which D-202 accepts. No finding.
8. Adjectives where numbers belong: none. "A few such errors" is now 10 within 5 minutes, which matches the alert's threshold. The load targets have numbers and are marked as not measured (Q-053).
9. Logging: the never-logged list stands and covers tokens, secrets, rows and driver text. The list of what is logged is slightly wrong (nit).
10. Slice-level detail: none new that would go stale. The tier test matrix text was accepted at earlier gates and agrees with the PRD's metric. No finding.

Verdict: hold (0 blockers, 1 gap, 4 nits)

Revision, 2027-01-01 (D-215), finding by finding:
- **Gap, local sequence:** environments.md adds the SQL Server step, and its status says what fails locally and why. A limited local role is Q-063.
- **Nit, tools above the tier:** "What it can run" gives the Refusal and its record (D-196).
- **Nit, pointers:** both name "Reaching Azure SQL Database", and `SERVER_SECRET` cites D-102 and Q-040.
- **Nit, rollback:** operations.md names the Worker in both commands, and says what a later `apply` does on Azure.
- **Nit, logged events:** faults in the Server's own work replace start-up.

No second critique was run (D-215).
