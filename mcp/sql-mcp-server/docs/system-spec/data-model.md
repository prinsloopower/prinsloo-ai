# Data model — sql-mcp-server

A Deployment has no store of its own (ADR-004, ADR-006, ADR-007), so most entities here are **values**, not tables. Each one is a self-contained token or line, and its fields are what it carries. "Retention" is how long the value stays valid or kept. "Migration" is how a format change reaches values already issued.

Every token carries a format version `v`. A format change ships across two releases. Release N learns to read `v+1` but still issues `v`. Release N+1 issues `v+1` and still reads `v`. Every release therefore reads the version before and after the one it issues. Upgrading or rolling back one release at a time never voids a token. Rolling back two or more releases across a change does void tokens issued under the newer version, which means every Staff member signs in again and Created objects drop out of the Conversations that used them. The release notes of any release that raises `v` say so.

Keys come from the deployment secret (`SERVER_SECRET`, environments.md) through HKDF-SHA-256, with one label per use: `enc` for encrypted tokens (JWE, `dir` + `A256GCM`) and `sig` for signed tokens (JWS, `HS256`). Each token names its kind in its protected header (`typ`), so one kind never passes as another. Rotation is described in security.md.

Four entities are not domain terms: the OAuth values a stateless authorization server needs (Client registration, Authorization request, Authorization code, Refresh token). They exist to serve ADR-004, not as product concepts (D-050).

Amended 2027-01-01, at the re-gate after D-209. No entity or rule changes; the text is brought in line with the code and the register:
- the fields `jti` and `idp_refresh_exp`, which the code already carries, are listed, and the unused `cookie` key label is gone;
- `shortened` names every case that sets it, and the Audit record says what Azure does with a long line (D-167);
- the Audit record's retention says that Cloudflare fixes it (D-052).

Amended 2026-12-26 by D-205: the Audit record's `query` inputs and `rows` (D-082), `submitted_sql` for every unsent query (D-089), and the `unsafe_account` Refusal class (D-078), answering Q-030, Q-033 and Q-056.

Amended 2026-12-12 by D-169: the Conversation token and Created objects are marked as deferred, here and in the Audit record.

Amended 2026-11-07 by D-117 and D-122: the Allow-list's MS SQL Server statement is `HAS_PERMS_BY_NAME` per column, with `QUOTENAME`. Column types are shown by name only when built in, with MS SQL Server's lengths in characters.

## Sign-in
Traces: R-009, R-017, J-002
The access token the Server issues once a Staff member completes Sign-in, presented as `Authorization: Bearer` on every MCP request. It is a JWE, so its contents are opaque to the AI tool.

| field | type | notes |
|---|---|---|
| v | integer | format version; 1 |
| sub | string | the Identity provider's subject for the Staff member; becomes the Audit record's Staff member identity |
| name | string | display name from the ID token (`name`, else `preferred_username`, else `email`, else `sub`); for Audit records only, never used in a decision |
| iss | string | the Identity provider issuer it came from; must equal the Deployment's `IDP_ISSUER` when presented |
| aud | string | the exact resource URL signed in to, normally `<origin>/mcp`; must equal the request's resource URL |
| client_id | string | the Client registration it was issued to |
| iat | integer | issue time, seconds |
| exp | integer | the ID token's `exp` (D-024), and never more than 24 hours after `iat` |

Retention: valid until `exp`, then useless. Nothing is stored, so there is nothing to delete. When a Staff member leaves, the Identity provider stops renewing them, and their last token expires within the 24-hour cap.
Migration: new; the walking skeleton issues none.

## Refresh token
Traces: R-009, J-002
A JWE that lets an AI tool renew Sign-in without the Staff member signing in again. Each renewal goes back to the Identity provider, so an account removed there cannot renew.

| field | type | notes |
|---|---|---|
| v | integer | 1 |
| sub, iss, aud, client_id | string | as in Sign-in; checked on use |
| idp_refresh | string | the Identity provider's own refresh token; absent if it issued none, in which case this token is not issued either |
| iat | integer | |
| exp | integer | 30 days after `iat`, or the Identity provider's refresh expiry if earlier and stated |

Retention: valid until `exp`. A renewal returns the same Refresh token, or, when the provider rotates its own, a new one with the same `exp` (D-071), so a chain of renewals ends 30 days after Sign-in. Earlier Refresh tokens stay valid until their `exp`, because without a store they cannot be refused (D-051).
Migration: new.

## Client registration
Traces: R-009, J-002
Who an AI tool is, as the Server knows it. There are two forms (ADR-004):
- **Client ID Metadata Document.** The `client_id` is an HTTPS URL. The Server fetches the document at that URL on every `/authorize` and `/token` call, under the fetch rules in security.md, and caches nothing.
- **Stateless dynamic registration.** `POST /register` returns a `client_id` that is a JWS carrying:

| field | type | notes |
|---|---|---|
| v | integer | 1 |
| redirect_uris | string[] | 1–5 entries; each `https://`, or `http://localhost`/`http://127.0.0.1` with any port |
| client_name | string | up to 100 characters; shown nowhere |
| iat | integer | |
| jti | string | 16 random bytes, so that two identical registrations in the same second get different `client_id`s |

Every client is public: `token_endpoint_auth_method` is `none`, and PKCE S256 is required.
Retention: a registration does not expire. It stops working when `SERVER_SECRET` rotates past its key (D-051).
Migration: new.

## Authorization request
Traces: R-009, J-002
What the Server must remember while the Staff member is away at the Identity provider. It is a JWE carried in the `state` parameter sent to the provider, paired with a `__Host-sqlmcp-auth` cookie (HttpOnly, Secure, SameSite=Lax, Path=/) holding a random 32-byte value.

| field | type | notes |
|---|---|---|
| v | integer | 1 |
| client_id | string | |
| redirect_uri | string | already checked against the Client registration |
| client_state | string | the AI tool's own `state`, returned unchanged |
| code_challenge | string | the AI tool's PKCE S256 challenge |
| resource | string | the resource URL being signed in to |
| idp_verifier | string | the Server's own PKCE verifier toward the Identity provider |
| nonce | string | sent to the Identity provider and checked in the ID token |
| cookie_hash | string | SHA-256 of the cookie value; the callback refuses a mismatch, which stops a sign-in started in one browser from completing in another |
| exp | integer | 10 minutes after issue |

Retention: 10 minutes. The cookie has the same Max-Age.
Migration: new.

## Authorization code
Traces: R-009, J-002
A JWE handed to the AI tool's redirect URI and exchanged at `/token`.

| field | type | notes |
|---|---|---|
| v | integer | 1 |
| sub, name, iss | string | from the verified ID token |
| client_id, redirect_uri, resource, code_challenge | string | all checked again at `/token` |
| id_exp | integer | the ID token's `exp`, which becomes Sign-in's `exp` |
| idp_refresh | string | optional; carried into the Refresh token |
| idp_refresh_exp | integer | optional; when the Identity provider's refresh token expires, if the provider says, which caps the Refresh token's `exp` |
| exp | integer | 60 seconds after issue |

Retention: 60 seconds. Single use cannot be enforced without a store. PKCE limits a stolen code to whoever also holds the verifier (D-051).
Migration: new.

## Allow-list
Traces: R-003, R-017, J-003
Not a stored value. On each Tool call, the Visibility resolver reads it from the Database as the set of `(schema, table, column)` the Database account may SELECT (ADR-006, D-074). A table counts as fully granted when every one of its columns is, and partly granted otherwise. The result lasts for that Tool call only.

| Engine | read with |
|---|---|
| PostgreSQL | `has_table_privilege` and `has_column_privilege` over the user tables in `pg_class` and `pg_attribute`, which count role membership |
| MS SQL Server | `HAS_PERMS_BY_NAME(QUOTENAME(<schema>) + '.' + QUOTENAME(<table>), 'OBJECT', 'SELECT', <column>, 'COLUMN')` per column of every user table, which counts table-, schema- and column-level grants and denies through roles (D-117) |

Names come from the Database catalog as they are stored. A column's type is shown by name only when it is a built-in type. Any other type is shown as `user-defined`, because a type's name can carry a hidden schema's or table's name (D-081). On MS SQL Server, built-in means `sys.types.is_user_defined = 0`. The name carries the declared length in characters (`nvarchar(50)`, though `max_length` stores 100 bytes), `max` where `max_length` is -1, and precision and scale where they apply. System schemas never count, and nor do tables the Database account owns, except, once creating a table ships (D-169), the Created objects a Conversation token names (D-076, D-077). The same statement runs the Database account check (security.md).
Retention: none on the Server. The grants live in the Database.
Migration: none. The URL-path form (2026-10-11) was never built, so no connector URL carries a segment to read.

## Conversation
Traces: R-016, J-006
Deferred to a later iteration (D-169). Until then no tool issues this token, and no tool has a `conversation` input.

The Conversation token (ADR-007), a JWS returned by the create-table Typed tool and passed back by the Agent as an optional `conversation` input.

| field | type | notes |
|---|---|---|
| v | integer | 1 |
| sub | string | the Staff member it is honoured for; any other Staff member presenting it gets no Created objects from it |
| aud | string | the Deployment's origin, so a token from one Deployment is worthless on another |
| objs | array | Created objects, as `[schema, table]`, at most 50 |
| iat | integer | |

Retention: no expiry, because a reopened Conversation continues indefinitely (D-025). It stops working when `SERVER_SECRET` rotates past its key.
Migration: new.

## Created object
Traces: R-016, J-006
Deferred with the Conversation token (D-169). This iteration the Server creates no tables.

A real table in the Database, created by a Typed tool inside the Boundary (D-031). The Server records it nowhere except the Conversation token and the Audit record of the call that created it.
Retention: the Server never drops it, because no drop tool exists (D-030). It stays until someone with Database rights removes it. Removing it makes it disappear from every Conversation, since visibility is checked against the catalog on each Tool call.
Migration: none. The Server issues no DDL other than the create.

## Audit record
Traces: R-010, R-011, J-008
One JSON line per Tool call on standard output (ADR-013). The top-level `type` is always `"audit"`, so it can be told apart from operational log lines.

| field | type | notes |
|---|---|---|
| type | string | `"audit"` |
| v | integer | 1 |
| ts | string | RFC 3339 UTC time the Tool call arrived |
| id | string | UUID v4 for this Tool call; also returned to the Agent in error responses, so an Operator can find the record |
| deployment | string | the Deployment's origin |
| staff | object | `{sub, name, iss}` from Sign-in |
| request_text | string | as received, never redacted (R-011); at most 4,000 characters (operations.md) |
| tool | string | the MCP tool name |
| inputs | object | the tool's inputs other than `request_text` and `conversation`, with values redacted when Redaction is on (D-028). `{}` for `query`, whose SQL is in `statements` or `submitted_sql` (D-082) |
| conversation_objs | array | the Created objects the presented Conversation token named; names only. Always empty until creating a table ships (D-169) |
| statements | array | `{sql, rows, ms}` per Statement sent, with `sql` redacted when Redaction is on; Server statements excluded (D-026). For `query`, `rows` is the count returned to the Agent (D-082) |
| submitted_sql | string | for an Agent-written query that was not sent, whether refused or ended before sending (D-089), redacted when Redaction is on |
| outcome | object | `{kind: "ok" \| "refusal" \| "database_error", row_count, cut_short, reason_class, reason}` |
| duration_ms | integer | arrival to response |
| shortened | boolean | `true` if anything in the record was cut. `request_text` over 4,000 characters, and a string input or a row's column name over 128, are always cut. A record still over 64 KiB is then cut further: the longest SQL strings and input values first, each ending with `…[cut]`, then, when that is not enough, a Change tool's last rows or keys, left out whole and counted in one marker, `…[cut: N more]` (S-010) |

`reason_class` is one of `hidden_object`, `query_check`, `tier`, `boundary`, `invalid_input`, `unsafe_account` (D-078) for a Refusal, and `permission`, `constraint`, `timeout`, `connection`, `other` for a Database error. `reason` is the text the Agent was given, which is already free of Hidden object names (D-005).
On Azure, a line over about 16 KB reaches Log Analytics as several rows that do not parse. D-167 decides a lower cap there, which is not built yet.
Retention: whatever the Host log facility keeps. On Azure the Operator sets it by their own policy; on Cloudflare it is fixed (D-052, operations.md). The Server sets none. When a Staff member leaves, their records stay for that period. Deleting a person's records is the Operator's task, done in the Host log facility.
Migration: new. Adding a field leaves `v` unchanged. Renaming or removing one raises `v`, and the Security material lists each version's fields.
