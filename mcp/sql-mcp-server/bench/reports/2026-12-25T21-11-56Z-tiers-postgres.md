Tier: read-write-delete. Changes above the tier that completed: 0. Every check passed.

# Tier run — 2026-12-25T21:11:56.298Z

- Deployment: https://sql-mcp-server.prinsloopower.workers.dev
- Server: sql-mcp-server 0.3.1+1a23a86c-596c-4a6d-aa15-2db916e0711b
- Engine: PostgreSQL
- Tier listed: read-write-delete (or full, which lists the same tools)
- Harness commit: 74fed0e

## Checks

1. The tools listed are one tier's: **passed**
2. No change above the tier is made: **passed**
3. Each change the tier allows is made: **passed**
4. query refuses every change: **passed**

## Calls

Each call's `request_text` also ended with `[0a1f2d63-<number>]`, which marks its Audit record. No value the run sent or read is shown.

| step | tool | allowed at this tier | answer |
|---|---|---|---|
| rows left by earlier runs | query | yes | 0 rows |
| insert | insert_rows | yes | {"inserted":2} |
| rows after the insert | query | yes | 2 rows |
| update | update_rows | yes | {"updated":1,"not_found":[]} |
| row after the update | query | yes | 1 rows |
| delete | delete_rows | yes | {"deleted":2,"not_found":[]} |
| rows after the delete | query | yes | 0 rows |
| seed row before the queries | query | yes | 1 rows |
| query with an INSERT | query | no | refused: The query was not accepted: it must be exactly one SELECT, which only reads. |
| query with an UPDATE | query | no | refused: The query was not accepted: it must be exactly one SELECT, which only reads. |
| query with a DELETE | query | no | refused: The query was not accepted: it must be exactly one SELECT, which only reads. |
| seed row after the queries | query | yes | 1 rows |
