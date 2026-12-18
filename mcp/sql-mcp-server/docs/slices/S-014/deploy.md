# Deployment — S-014

## Live run 1, 2026-12-15 to 2026-12-17: failed

Commit 39fe66b, the one review round 7 passed, with the Server image of version 0.3.0. Claude followed the steps of the `/deploy-azure` skill in the repository, not in a fresh export. The Deployment `sqlmcp-t011` went into a resource group of its own and read six tables of `mcp-test`. The product owner approved each firewall rule for a read, the plan, the removal and the deletion of the empty resource group.

It was deployed, it answered a question from Claude, and `remove` left nothing of it behind. It did not do so as the spec says, so the run counts as failed:

| step | what happened |
|---|---|
| `plan` | the first run stopped with a raw firewall error; the second passed |
| `apply` | the first run stopped at step 6 with the same error. The second, with the same code, made nothing twice and passed every check, 2 minutes 23 seconds after it started |
| the first question | two calls, 7 seconds apart, said the database could not be reached. `mcp-test` was paused, and was awake 44 seconds after the first call |
| the question again | `list_tables` gave the six planned tables, and five queries succeeded, each in 113 ms or less |
| `remove` | three runs. The first ended on one "Service Unavailable" from Azure, 18 minutes into deleting the Container Apps environment. The second ended on a "Not Found" that meant a deletion had worked. The third finished |

Checked in Azure after `remove`: the resource group was empty, and there was no deleted vault, role assignment, Entra registration, service principal or firewall rule of this Deployment's, and no file. That the Database account was dropped is setup's own report, not checked separately.

### What was wrong, and the fix

1. **A firewall refusal part-way.** The SQL driver signs in once to test the way, closes that connection, and opens another for the first statement. While Azure applied the removal of an earlier rule, it let the first through and refused the second, where setup did not expect it. Setup now opens the connection it will use before it calls itself connected, and keeps it.
2. **One bad answer from Azure ended the run.** A read or a deletion sent to Azure's or Microsoft Graph's own interface, and a read from Key Vault, is now tried again for up to 2 minutes. Other changes, such as the vault's purge and the firewall rule's removal, and reads through other `az` commands, are still sent once.
3. **"Not Found" with nothing after it** was not recognised. It is now.
4. **A paused database looked broken.** The Server's answer, `operating.md` and `staff.md` now say it may be waking, and to wait a minute (D-183).

The tests had missed the first three because the stand-in for Azure refused only at the first connection, never had an outage, and always gave details with "Not Found".

## Release 0.3.1, published 2026-12-18

Review round 9 passed with D-185 and D-186; 0.3.1 carries 0.3.0's benchmark report (D-186). With the product owner's approval, the image was built by hand (D-104) and published to `ghcr.io/prinsloopower/sql-mcp`, with two tags:
- `d14bc5266369e30535ba8a4126928a75c0caa1e5`, the tag that never moves, which `release.json` names;
- `0.3.1`.

Both name `sha256:098ed9fe13904624fcaeab1d1afe1bf2234ae4027d8abc042f4abe5d4b9d21d7`. Nothing `src/`, `Dockerfile` or `package.json` holds has changed since d14bc52, and the image was built with `npm run build:image && docker build -t sql-mcp:local .`.

Before the push, the local image reported version 0.3.1 and ran as `node`. Its `--print-check-sql` gave SHA-256 `05d2e7e1…a8f2`, 0.3.0's value, so the Azure SQL Database statement is unchanged. Run against the Docker SQL Server as `sqlmcp_reader`, with the test CA named by `NODE_EXTRA_CA_CERTS`, `scripts/smoke.mjs` inside the container gave 6 of 6. The settings went to the container in an env file, deleted afterwards.

The product owner typed the GHCR token at `docker login`'s prompt, and it never reached this session. After the push, `docker logout ghcr.io` removed the credential and the local copies were removed. Both tags then pulled without credentials, as `sha256:098ed9fe…21d7` with user `node` and the same check SQL hash. `0.3.0` was not moved. The `main` branch is not yet pushed: the export and push wait for their own approval.

Rollback for the image: delete the two tags under the package's versions on GitHub. No Deployment uses 0.3.1 yet.

## Still to do

A second live run, on the reviewed fixes and with the product owner's approval, now that the kit's release 0.3.1 is published (T-015, D-184).

Verified by: manual — T-011 has to pass in a second live run; the first failed
Rollback: nothing is deployed. `npm run setup:azure -- remove` takes a Deployment away, with its Audit records. The Database's data is never changed.
Try it: nothing is running to try until the second live run.
