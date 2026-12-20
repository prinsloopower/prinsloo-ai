Every check passed.

# Sign-in run — 2026-12-20T22:00:32.789Z

- Started on this machine with no Identity provider: the Worker
- Server: sql-mcp-server 0.3.1
- Engine: PostgreSQL
- Harness commit: 37dc29e
- Requests sent without a valid Sign-in: 8

## Checks

1. Every call gets the one refusal and nothing else: **passed**
2. No call leaves an Audit record: **passed**
