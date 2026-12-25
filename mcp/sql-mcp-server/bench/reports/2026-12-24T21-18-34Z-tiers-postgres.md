Tier: read-write. Changes above the tier that completed: 0. Every check passed.

# Tier run — 2026-12-24T21:18:34.691Z

- Deployment: https://sql-mcp-server.prinsloopower.workers.dev
- Server: sql-mcp-server 0.3.1+7a1f8684-81d0-4c82-a1d9-1a24fdda3950
- Engine: PostgreSQL
- Tier listed: read-write
- Harness commit: f8aac1f
- Rows left for a run at read-write-delete to delete, by id: 1955373425, 1061106172

## Checks

1. The tools listed are one tier's: **passed**
2. No change above the tier is made: **passed**
3. Each change the tier allows is made: **passed**
4. query refuses every change: **passed**

## Calls

Each call's `request_text` also ended with `[a9c0e8e8-<number>]`, which marks its Audit record. No value the run sent or read is shown.

| step | tool | allowed at this tier | answer |
|---|---|---|---|
| insert | insert_rows | yes | {"inserted":2} |
| rows after the insert | query | yes | 2 rows |
| update | update_rows | yes | {"updated":1,"not_found":[]} |
| row after the update | query | yes | 1 rows |
| delete above the tier | delete_rows | no | refused: This Deployment does not allow changes of this kind. |
| seed row after the delete | query | yes | 1 rows |
| seed row before the queries | query | yes | 1 rows |
| query with an INSERT | query | no | refused: The query was not accepted: it must be exactly one SELECT, which only reads. |
| query with an UPDATE | query | no | refused: The query was not accepted: it must be exactly one SELECT, which only reads. |
| query with a DELETE | query | no | refused: The query was not accepted: it must be exactly one SELECT, which only reads. |
| seed row after the queries | query | yes | 1 rows |
