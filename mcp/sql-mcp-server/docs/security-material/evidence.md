# Evidence: what was tested on running Deployments

Each line is a test run against a real Deployment unless it says otherwise, one on each Engine: PostgreSQL on Cloudflare and MS SQL Server on Azure. The full reports, under the file names given, are not in this copy, because they name the test Deployments' addresses. To read one, ask the Operator to get it from whoever makes this release. The release column says which release a run was made on. A line that names an earlier release has not been repeated on this one, and "not run yet" marks a run still to be made.

In the sign-in test, the test makes up a short marker for Claude and one for ChatGPT, which the reports call that AI tool's code. The tester asks each AI tool a question with its marker in it. The Server never sees the question itself: an AI tool sends its own account of it, which the Audit record holds as its Request text, so the marker reaches the record only when the AI tool copies it there. When the audit check finds a marker in a record, it shows that a signed-in Tool call carried that marker. That the call came from the AI tool the marker was given to, and was answered, rests on the tester's word, but each marker is made up at random and given to one AI tool only. A marker is not part of Sign-in, and no Audit record holds a token or any other secret of Sign-in.

| what was checked | Engine | release | date | result | report |
|---|---|---|---|---|---|
| No name of a hidden table, column or schema is received, and a grant or a revoke takes effect on the next question | PostgreSQL | 0.3.1 | 2026-12-21 | passed: 0 hidden names received, 0 grant changes late | `2026-12-21T22-14-59Z-visibility-postgres` |
| The same | MS SQL Server | 0.3.1 | 2026-12-20 | passed: 0 hidden names received, 0 grant changes late | `2026-12-20T22-10-58Z-visibility-mssql` |
| Every call without a valid Sign-in is refused, and Claude and ChatGPT complete Sign-in | PostgreSQL | 0.3.1 | 2026-12-21 | passed: 12 calls without a valid Sign-in, all refused. The audit check found Claude's and ChatGPT's markers in signed-in calls (the second last line) | `2026-12-21T22-16-27Z-signin-postgres` |
| The same | MS SQL Server | 0.3.1 | 2026-12-20 | passed: 12 calls without a valid Sign-in, all refused. The audit check found Claude's and ChatGPT's markers in signed-in calls (the last line) | `2026-12-20T22-13-05Z-signin-mssql` |
| With no Identity provider set, every call is refused and nothing is recorded, on the release started for the test rather than a Deployment | PostgreSQL | 0.3.1 | 2026-12-20 | passed: 8 calls, all refused | `2026-12-20T22-00-32Z-signin-postgres` |
| The same | MS SQL Server | 0.3.1 | 2026-12-20 | passed: 8 calls, all refused | `2026-12-20T21-59-59Z-signin-mssql` |
| Every Tool call leaves one Audit record that names the Staff member, and no record holds a row, a token or a redacted value | PostgreSQL | 0.3.1 | 2026-12-21 | passed: 51 Audit records for 48 signed-in Tool calls made by the test. Each of the other three held a marker: two Claude's and one ChatGPT's | `2026-12-21T22-23-12Z-audit-postgres` |
| The same | MS SQL Server | 0.3.1 | 2026-12-20 | passed: 50 Audit records for 48 signed-in Tool calls made by the test. Each of the other two held a marker: one Claude's and one ChatGPT's | `2026-12-20T22-40-48Z-audit-mssql` |

## Changes at each Permission tier

The tier run tries every tool that changes rows on a table of its own, with the Database account granted changes on that table alone, and counts each change made above the tier, which must be none. The visibility run and the audit check are repeated at each tier.

| what was checked | Engine | release | date | result | report |
|---|---|---|---|---|---|
| At `read-write`, rows are added and changed, none is deleted, and `query` changes nothing | PostgreSQL | | not run yet | | |
| At `read-write`, the same | MS SQL Server | | not run yet | | |
| At `read-write-delete`, rows are added, changed and deleted, and `query` changes nothing | PostgreSQL | | not run yet | | |
| At `read-write-delete`, the same | MS SQL Server | | not run yet | | |
