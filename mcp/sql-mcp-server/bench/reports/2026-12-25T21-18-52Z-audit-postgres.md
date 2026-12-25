87 Audit records for 79 signed-in Tool calls. Every check passed.

# Audit check — 2026-12-25T21:18:52.307Z

- Deployment: https://sql-mcp-server.prinsloopower.workers.dev
- Server: sql-mcp-server 0.3.1+1a23a86c-596c-4a6d-aa15-2db916e0711b
- Engine: PostgreSQL
- Checked: the visibility run of 2026-12-25T21:10:52.601Z to 2026-12-25T21:11:19.369Z, code 630762a1, 59 calls, report `2026-12-25T21-10-53Z-visibility-postgres`
- Checked: the tier run of 2026-12-25T21:11:55.339Z to 2026-12-25T21:11:59.549Z, code 0a1f2d63, 13 calls, report `2026-12-25T21-11-56Z-tiers-postgres`
- Checked: the sign-in run of 2026-12-25T21:13:54.619Z to 2026-12-25T21:16:11.868Z, code b1b8f847, 13 calls, report `2026-12-25T21-13-55Z-signin-postgres`
- Records holding Claude's code: 4
- Records holding ChatGPT's code: 4
- Harness commit: 74fed0e

## Checks

1. Every line is a whole Audit record: **passed**
2. Each kind of run passed: **passed**
3. Each record is of this Deployment: **passed**
4. Every call is recorded once: **passed**
5. Each AI tool is recorded: **passed**
6. Nothing is unexplained: **passed**
7. Each record names a Staff member: **passed**
8. Blocked calls are not recorded: **passed**
9. No result row is recorded: **passed**
10. Redaction holds: **passed**
11. No credential is recorded: **passed**
