80 Audit records for 78 signed-in Tool calls. Every check passed.

# Audit check — 2026-12-24T21:23:11.822Z

- Deployment: https://sql-mcp-server.prinsloopower.workers.dev
- Server: sql-mcp-server 0.3.1+7a1f8684-81d0-4c82-a1d9-1a24fdda3950
- Engine: PostgreSQL
- Checked: the visibility run of 2026-12-24T21:15:45.276Z to 2026-12-24T21:18:17.184Z, code 8e2ff504, 59 calls, report `2026-12-24T21-15-46Z-visibility-postgres`
- Checked: the tier run of 2026-12-24T21:18:34.064Z to 2026-12-24T21:18:37.378Z, code a9c0e8e8, 12 calls, report `2026-12-24T21-18-34Z-tiers-postgres`
- Checked: the sign-in run of 2026-12-24T21:18:55.371Z to 2026-12-24T21:20:01.563Z, code 708e6270, 13 calls, report `2026-12-24T21-18-55Z-signin-postgres`
- Records holding Claude's code: 1
- Records holding ChatGPT's code: 1
- Harness commit: f8aac1f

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
