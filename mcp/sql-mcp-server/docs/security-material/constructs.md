# Queries: the SQL an Agent-written query may use

The Query check accepts only what this list names, and refuses every other construct. It applies to the SELECTs the Agent writes itself through the `query` tool, which [queries.md](queries.md) describes. Each Engine has its own column: PostgreSQL's is checked by PostgreSQL's own parser, MS SQL Server's by the Server's own T-SQL parser.

| | PostgreSQL | MS SQL Server |
|---|---|---|
| statement | one `SELECT`, optionally under `WITH` (recursive allowed, data-modifying CTEs refused) | one `SELECT`, optionally under `WITH` |
| clauses | `FROM`, all `JOIN` kinds, `WHERE`, `GROUP BY` (with `ROLLUP`/`CUBE`/`GROUPING SETS`), `HAVING`, `WINDOW`, `ORDER BY`, `LIMIT`, `OFFSET`, `DISTINCT [ON]`, `UNION`/`INTERSECT`/`EXCEPT`, subqueries, `CASE`, casts, `VALUES`, `ARRAY[…]` and `ARRAY(subquery)` (no subscripts) | `FROM`, all `JOIN` kinds and `APPLY`, `WHERE`, `GROUP BY` (with `ROLLUP`/`CUBE`/`GROUPING SETS`), `HAVING`, `ORDER BY`, `TOP`, `OFFSET … FETCH`, `DISTINCT`, `UNION`/`INTERSECT`/`EXCEPT`, subqueries, `CASE`, `CAST`/`CONVERT`/`TRY_CAST` |
| refused | `FOR UPDATE`/`SHARE`, `INTO`, `TABLESAMPLE`, `pg_catalog` and `information_schema`, set-returning functions other than `unnest` and `generate_series` | `INTO`, table and query hints, `OPENROWSET`/`OPENQUERY`/`OPENDATASOURCE`/`OPENJSON`/`OPENXML`, `FOR XML`/`FOR JSON`, `sys` and `INFORMATION_SCHEMA`, `WAITFOR`, variables, `EXEC` |
| aggregate | `count sum avg min max string_agg array_agg bool_and bool_or stddev stddev_pop stddev_samp variance var_pop var_samp percentile_cont percentile_disc mode` | `COUNT COUNT_BIG SUM AVG MIN MAX STRING_AGG STDEV STDEVP VAR VARP` |
| window | `row_number rank dense_rank percent_rank cume_dist ntile lag lead first_value last_value nth_value` | `ROW_NUMBER RANK DENSE_RANK PERCENT_RANK CUME_DIST NTILE LAG LEAD FIRST_VALUE LAST_VALUE` |
| date/time | `now current_date current_timestamp date_trunc date_part extract age make_date make_timestamp to_char to_date to_timestamp justify_days justify_hours justify_interval` and `AT TIME ZONE`/`AT LOCAL` (`timezone`) | `GETDATE GETUTCDATE SYSDATETIME DATEADD DATEDIFF DATEDIFF_BIG DATEPART DATENAME DATEFROMPARTS DATETRUNC EOMONTH YEAR MONTH DAY` and `AT TIME ZONE` |
| text | `lower upper length char_length substring trim ltrim rtrim replace concat concat_ws left right position strpos split_part initcap lpad rpad` and the `LIKE`/`ILIKE` operators | `LOWER UPPER LEN SUBSTRING TRIM LTRIM RTRIM REPLACE CONCAT CONCAT_WS LEFT RIGHT CHARINDEX REPLICATE` and `LIKE` |
| numeric | `abs round ceil floor trunc mod power sqrt sign greatest least` | `ABS ROUND CEILING FLOOR POWER SQRT SIGN` |
| conditional | `coalesce nullif` | `COALESCE NULLIF ISNULL IIF` |

Every other function is refused, including `nextval`, `pg_sleep`, `set_config`, `current_setting`, `dblink*`, `lo_*`, `pg_read_*` and every user-defined function.

On MS SQL Server, every other function is refused too, including the metadata and security functions (`OBJECT_ID`, `COL_LENGTH`, `HAS_PERMS_BY_NAME`, `USER_NAME`, `SUSER_SNAME`, `DB_NAME`), `CURRENT_TIMESTAMP`, `CURRENT_USER`, `SESSION_USER`, `SYSTEM_USER`, and every user-defined and CLR function. Within that list:
- **Statement.** One statement, `[WITH cte, …] query [ORDER BY …] [OFFSET … ROWS [FETCH {FIRST|NEXT} … {ROW|ROWS} ONLY]]`. A query nested in a derived table, CTE, `APPLY` or subquery may carry its own `ORDER BY` only together with `TOP` or `OFFSET`. One `;` may end the text.
- **Tables.** Only a two-part `schema.table` name, a derived table or a CTE. One-, three- and four-part names, table and join hints, `FOR SYSTEM_TIME`, `TABLESAMPLE`, `PIVOT`, `UNPIVOT`, `VALUES` and every function in `FROM` are refused.
- **Names.** Every column is qualified with its table or alias. The one bare name allowed is an item of a SELECT's own `ORDER BY` equal to exactly one of its `AS` names.
- **Casts.** `CAST`, `TRY_CAST` and `CONVERT` name only `bit tinyint smallint int bigint decimal numeric money smallmoney float real date time datetime datetime2 smalldatetime datetimeoffset char varchar nchar nvarchar uniqueidentifier`, with modifiers no greater than 8000 or `max`. A `CONVERT` style is one of SQL Server's documented codes: 0–14, 20–25, 100–114, 120, 121 and 126–131.
- **Date parts.** The first argument of `DATEADD`, `DATEDIFF`, `DATEDIFF_BIG`, `DATEPART`, `DATENAME` and `DATETRUNC` is a date part from SQL Server's fixed list, not an expression.
- **Text.** Outside comments, strings and delimited identifiers, only ASCII letters, digits, `_`, the listed operators and punctuation, and space, tab, LF and CR are accepted. Variables (`@x`, `@@VERSION`), `#` and `##` names (`#t`, `##t`), `$` names, money and binary literals, ODBC escapes, the bitwise operators and `::` are refused.
- **Also refused:** `TOP … PERCENT`, `WITH TIES`, `COLLATE`, `OPTION (…)`, `GROUP BY ALL`, `WITH ROLLUP`/`WITH CUBE`, `alias = expression`, method and property calls on values, `NEXT VALUE FOR`, `CONTAINS`, `FREETEXT`, and `WITHIN GROUP` on anything but `STRING_AGG`.
