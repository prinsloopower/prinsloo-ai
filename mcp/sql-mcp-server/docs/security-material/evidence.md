# Evidence: what was tested on running Deployments

Each line is a test run against a real Deployment unless it says otherwise, one on each Engine: PostgreSQL on Cloudflare and MS SQL Server on Azure. The full reports, under the file names given, are not in this copy, because they name the test Deployments' addresses. To read one, ask the Operator to get it from whoever makes this release. The release column says which release a run was made on. A line that names an earlier release has not been repeated on this one, and "not run yet" marks a run still to be made.

| what was checked | Engine | release | date | result | report |
|---|---|---|---|---|---|
| No name of a hidden table, column or schema is received, and a grant or a revoke takes effect on the next question | PostgreSQL | 0.3.1 | 2026-12-20 | passed: 0 hidden names received, 0 grant changes late | `2026-12-20T22-44-59Z-visibility-postgres` |
| The same | MS SQL Server | 0.3.1 | 2026-12-20 | passed: 0 hidden names received, 0 grant changes late | `2026-12-20T22-10-58Z-visibility-mssql` |
| Every call without a valid Sign-in is refused, and Claude and ChatGPT complete Sign-in | PostgreSQL | 0.3.1 | 2026-12-20 | passed: 12 calls without a valid Sign-in, all refused. That Claude and ChatGPT signed in rests on the tester's word until the audit check on this Engine finds their codes | `2026-12-20T22-47-02Z-signin-postgres` |
| The same | MS SQL Server | 0.3.1 | 2026-12-20 | passed: 12 calls without a valid Sign-in, all refused | `2026-12-20T22-13-05Z-signin-mssql` |
| With no Identity provider set, every call is refused and nothing is recorded, on the release started for the test rather than a Deployment | PostgreSQL | 0.3.1 | 2026-12-20 | passed: 8 calls, all refused | `2026-12-20T22-00-32Z-signin-postgres` |
| The same | MS SQL Server | 0.3.1 | 2026-12-20 | passed: 8 calls, all refused | `2026-12-20T21-59-59Z-signin-mssql` |
| Every Tool call leaves one Audit record that names the Staff member, and no record holds a row, a token or a redacted value | PostgreSQL | 0.3.1 | not run yet | | |
| The same | MS SQL Server | 0.3.1 | 2026-12-20 | passed: 50 Audit records for 48 signed-in Tool calls made by the test, the other two being Claude's and ChatGPT's own calls, each found by its code | `2026-12-20T22-40-48Z-audit-mssql` |
