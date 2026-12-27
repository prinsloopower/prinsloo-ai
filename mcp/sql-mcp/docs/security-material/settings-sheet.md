# Settings sheet for one Deployment

The Operator fills this in for the Security reviewer. [The first page](README.md#what-to-ask-the-operator-for) says where to read each line. Put no password, client secret or connection string on it.

Filled in by: … Date: …

## The Deployment

| line | value | set, or left at its default |
|---|---|---|
| Address | | |
| Release | | |
| Engine, `ENGINE` | | |
| Permission tier, `PERMISSION_TIER` | | |
| Boundary, `BOUNDARY` | | |
| Row limit, `ROW_LIMIT` | | |
| Redaction, `REDACTION` | | |
| Identity provider, `IDP_ISSUER` | | |
| Log retention | | |
| Public endpoint | | |
| Workers plan | | |

## What the Database account is granted

The Database administrator runs the SQL for the Deployment's Engine, in the Database the Deployment reads, and copies every row here. It lists each column the account can read, whether it was granted to the account, through a role, or to everyone with `PUBLIC`. If the account is not called `sqlmcp_reader`, change the name in the SQL first.

The Agent sees these columns, less any the Boundary leaves out. It never sees a view. On PostgreSQL, it never sees a partition on its own or a table the account owns either, so the SQL leaves those out. Nothing a Staff member or an AI tool sends can widen this list, and the Server reads the grants again on every question, so a grant or a revoke takes effect on the next one.

### PostgreSQL

```sql
SELECT n.nspname AS schema_name, c.relname AS table_name, a.attname AS column_name
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
JOIN pg_attribute a ON a.attrelid = c.oid AND a.attnum > 0 AND NOT a.attisdropped
WHERE c.relkind IN ('r', 'p')
  AND NOT c.relispartition
  AND n.nspname NOT IN ('pg_catalog', 'information_schema')
  AND n.nspname NOT LIKE 'pg\_%'
  AND has_schema_privilege('sqlmcp_reader', n.oid, 'USAGE')
  AND NOT pg_has_role('sqlmcp_reader', c.relowner, 'MEMBER')
  AND has_column_privilege('sqlmcp_reader', c.oid, a.attnum, 'SELECT')
ORDER BY 1, 2, a.attnum;
```

### MS SQL Server

```sql
EXECUTE AS USER = 'sqlmcp_reader';
SELECT s.name AS schema_name, t.name AS table_name, c.name AS column_name
FROM sys.tables t
JOIN sys.schemas s ON s.schema_id = t.schema_id
JOIN sys.columns c ON c.object_id = t.object_id
WHERE t.is_ms_shipped = 0
  AND HAS_PERMS_BY_NAME(QUOTENAME(s.name) + '.' + QUOTENAME(t.name), 'OBJECT', 'SELECT', c.name, 'COLUMN') = 1
ORDER BY s.name, t.name, c.column_id;
REVERT;
```

## What the Database account may change

The Database administrator runs this SQL too, and copies every row here. It lists each table the account may add rows to, change or delete from. At the `read-only` Permission tier nothing is changed whatever it lists, and on MS SQL Server the Server refuses an account that holds any of them at `read-only`. At a higher tier, these are the tables a Staff member's AI tool can change, and the triggers and cascades on them can reach further ([writes.md](writes.md)). If the account is not called `sqlmcp_reader`, change the name in the SQL first.

### PostgreSQL

```sql
SELECT n.nspname AS schema_name, c.relname AS table_name,
  has_any_column_privilege('sqlmcp_reader', c.oid, 'INSERT') AS can_insert,
  has_any_column_privilege('sqlmcp_reader', c.oid, 'UPDATE') AS can_update,
  has_table_privilege('sqlmcp_reader', c.oid, 'DELETE') AS can_delete
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE c.relkind IN ('r', 'p')
  AND NOT c.relispartition
  AND n.nspname NOT IN ('pg_catalog', 'information_schema')
  AND n.nspname NOT LIKE 'pg\_%'
  AND has_schema_privilege('sqlmcp_reader', n.oid, 'USAGE')
  AND NOT pg_has_role('sqlmcp_reader', c.relowner, 'MEMBER')
  AND (has_any_column_privilege('sqlmcp_reader', c.oid, 'INSERT')
    OR has_any_column_privilege('sqlmcp_reader', c.oid, 'UPDATE')
    OR has_table_privilege('sqlmcp_reader', c.oid, 'DELETE'))
ORDER BY 1, 2;
```

A column that is filled from a sequence also needs `USAGE` on that sequence for an insert to work. This lists none of them.

### MS SQL Server

```sql
EXECUTE AS USER = 'sqlmcp_reader';
SELECT s.name AS schema_name, t.name AS table_name,
  HAS_PERMS_BY_NAME(QUOTENAME(s.name) + '.' + QUOTENAME(t.name), 'OBJECT', 'INSERT') AS can_insert,
  HAS_PERMS_BY_NAME(QUOTENAME(s.name) + '.' + QUOTENAME(t.name), 'OBJECT', 'UPDATE') AS can_update,
  HAS_PERMS_BY_NAME(QUOTENAME(s.name) + '.' + QUOTENAME(t.name), 'OBJECT', 'DELETE') AS can_delete
FROM sys.tables t
JOIN sys.schemas s ON s.schema_id = t.schema_id
WHERE t.is_ms_shipped = 0
  AND (HAS_PERMS_BY_NAME(QUOTENAME(s.name) + '.' + QUOTENAME(t.name), 'OBJECT', 'INSERT') = 1
    OR HAS_PERMS_BY_NAME(QUOTENAME(s.name) + '.' + QUOTENAME(t.name), 'OBJECT', 'UPDATE') = 1
    OR HAS_PERMS_BY_NAME(QUOTENAME(s.name) + '.' + QUOTENAME(t.name), 'OBJECT', 'DELETE') = 1)
ORDER BY s.name, t.name;
REVERT;
```

This counts a grant on the whole table or its schema. An `UPDATE` granted on some columns only is not listed, so grant changes on whole tables.
