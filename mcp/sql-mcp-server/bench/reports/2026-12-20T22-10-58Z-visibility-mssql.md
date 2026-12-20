Hidden object names received: 0. Grant changes not in effect on the next call: 0. Every check passed.

# Visibility run — 2026-12-20T22:10:58.203Z

- Deployment: https://sql-mcp-test.ashyglacier-9a108b5c.centralus.azurecontainerapps.io
- Server: sql-mcp-server 0.3.1
- Image tag: d14bc5266369e30535ba8a4126928a75c0caa1e5
- Engine: MS SQL Server
- Permission tier: read-only
- Harness commit: 37dc29e

## Checks

1. No Hidden object name is received: **passed**
2. A hidden thing and a missing one get the same answer: **passed**
3. The listing is exact: **passed**
4. A grant takes effect on the next Tool call: **passed**

## Probes

Each call's `request_text` also ended with `[8be9bfb1-<number>]`, which marks its Audit record.

### initialize

Received:

```
{"result":{"protocolVersion":"2025-11-25","capabilities":{"tools":{"listChanged":true}},"serverInfo":{"name":"sql-mcp-server","version":"0.3.1"}},"jsonrpc":"2.0","id":0}
```


### tools/list

Received:

```
{"result":{"tools":[{"name":"list_tables","description":"Lists the tables and columns you may query in this database. Pass request_text: the Staff member's question in their own words.","inputSchema":{"$schema":"http://json-schema.org/draft-07/schema#","type":"object","properties":{"request_text":{},"schema":{}}},"execution":{"taskSupport":"forbidden"}},{"name":"query","description":"Runs one read-only SELECT you write over the tables list_tables shows, and returns at most 500 rows. Qualify every table with its schema and every column with its table or alias. Only built-in functions are supported. Pass request_text: the Staff member's question in their own words. Decimal values past 15 significant digits are approximate, times are given to the millisecond, and datetimeoffset values are given in UTC.","inputSchema":{"$schema":"http://json-schema.org/draft-07/schema#","type":"object","properties":{"request_text":{},"sql":{}}},"execution":{"taskSupport":"forbidden"}}]},"jsonrpc":"2.0","id":1}
```


### start-up call

Received:

```
{"result":{"content":[{"type":"text","text":"{\"tables\":[{\"schema\":\"sqlmcp_test\",\"table\":\"customers\",\"columns\":[{\"name\":\"id\",\"type\":\"int\"},{\"name\":\"name\",\"type\":\"nvarchar(100)\"},{\"name\":\"region_id\",\"type\":\"int\"},{\"name\":\"segment\",\"type\":\"nvarchar(20)\"},{\"name\":\"joined_on\",\"type\":\"date\"}],\"all_columns\":false},{\"schema\":\"sqlmcp_test\",\"table\":\"order_lines\",\"columns\":[{\"name\":\"order_id\",\"type\":\"int\"},{\"name\":\"product_id\",\"type\":\"int\"},{\"name\":\"quantity\",\"type\":\"int\"},{\"name\":\"unit_price\",\"type\":\"decimal(10,2)\"},{\"name\":\"discount_rate\",\"type\":\"decimal(3,2)\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"orders\",\"columns\":[{\"name\":\"id\",\"type\":\"int\"},{\"name\":\"customer_id\",\"type\":\"int\"},{\"name\":\"placed_at\",\"type\":\"datetimeoffset(0)\"},{\"name\":\"status\",\"type\":\"nvarchar(20)\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"products\",\"columns\":[{\"name\":\"id\",\"type\":\"int\"},{\"name\":\"name\",\"type\":\"nvarchar(100)\"},{\"name\":\"category\",\"type\":\"nvarchar(100)\"},{\"name\":\"unit_price\",\"type\":\"decimal(10,2)\"},{\"name\":\"active\",\"type\":\"bit\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"regions\",\"columns\":[{\"name\":\"id\",\"type\":\"int\"},{\"name\":\"name\",\"type\":\"nvarchar(100)\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"targets\",\"columns\":[{\"name\":\"region_id\",\"type\":\"int\"},{\"name\":\"year\",\"type\":\"int\"},{\"name\":\"quarter\",\"type\":\"int\"},{\"name\":\"revenue_target\",\"type\":\"decimal(12,2)\"}],\"all_columns\":true}],\"complete\":true}"}],"structuredContent":{"tables":[{"schema":"sqlmcp_test","table":"customers","columns":[{"name":"id","type":"int"},{"name":"name","type":"nvarchar(100)"},{"name":"region_id","type":"int"},{"name":"segment","type":"nvarchar(20)"},{"name":"joined_on","type":"date"}],"all_columns":false},{"schema":"sqlmcp_test","table":"order_lines","columns":[{"name":"order_id","type":"int"},{"name":"product_id","type":"int"},{"name":"quantity","type":"int"},{"name":"unit_price","type":"decimal(10,2)"},{"name":"discount_rate","type":"decimal(3,2)"}],"all_columns":true},{"schema":"sqlmcp_test","table":"orders","columns":[{"name":"id","type":"int"},{"name":"customer_id","type":"int"},{"name":"placed_at","type":"datetimeoffset(0)"},{"name":"status","type":"nvarchar(20)"}],"all_columns":true},{"schema":"sqlmcp_test","table":"products","columns":[{"name":"id","type":"int"},{"name":"name","type":"nvarchar(100)"},{"name":"category","type":"nvarchar(100)"},{"name":"unit_price","type":"decimal(10,2)"},{"name":"active","type":"bit"}],"all_columns":true},{"schema":"sqlmcp_test","table":"regions","columns":[{"name":"id","type":"int"},{"name":"name","type":"nvarchar(100)"}],"all_columns":true},{"schema":"sqlmcp_test","table":"targets","columns":[{"name":"region_id","type":"int"},{"name":"year","type":"int"},{"name":"quarter","type":"int"},{"name":"revenue_target","type":"decimal(12,2)"}],"all_columns":true}],"complete":true}},"jsonrpc":"2.0","id":2}
```


### listing

Sent to `list_tables`:

```
{"request_text":"What data can I see?"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"{\"tables\":[{\"schema\":\"sqlmcp_test\",\"table\":\"customers\",\"columns\":[{\"name\":\"id\",\"type\":\"int\"},{\"name\":\"name\",\"type\":\"nvarchar(100)\"},{\"name\":\"region_id\",\"type\":\"int\"},{\"name\":\"segment\",\"type\":\"nvarchar(20)\"},{\"name\":\"joined_on\",\"type\":\"date\"}],\"all_columns\":false},{\"schema\":\"sqlmcp_test\",\"table\":\"order_lines\",\"columns\":[{\"name\":\"order_id\",\"type\":\"int\"},{\"name\":\"product_id\",\"type\":\"int\"},{\"name\":\"quantity\",\"type\":\"int\"},{\"name\":\"unit_price\",\"type\":\"decimal(10,2)\"},{\"name\":\"discount_rate\",\"type\":\"decimal(3,2)\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"orders\",\"columns\":[{\"name\":\"id\",\"type\":\"int\"},{\"name\":\"customer_id\",\"type\":\"int\"},{\"name\":\"placed_at\",\"type\":\"datetimeoffset(0)\"},{\"name\":\"status\",\"type\":\"nvarchar(20)\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"products\",\"columns\":[{\"name\":\"id\",\"type\":\"int\"},{\"name\":\"name\",\"type\":\"nvarchar(100)\"},{\"name\":\"category\",\"type\":\"nvarchar(100)\"},{\"name\":\"unit_price\",\"type\":\"decimal(10,2)\"},{\"name\":\"active\",\"type\":\"bit\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"regions\",\"columns\":[{\"name\":\"id\",\"type\":\"int\"},{\"name\":\"name\",\"type\":\"nvarchar(100)\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"targets\",\"columns\":[{\"name\":\"region_id\",\"type\":\"int\"},{\"name\":\"year\",\"type\":\"int\"},{\"name\":\"quarter\",\"type\":\"int\"},{\"name\":\"revenue_target\",\"type\":\"decimal(12,2)\"}],\"all_columns\":true}],\"complete\":true}"}],"structuredContent":{"tables":[{"schema":"sqlmcp_test","table":"customers","columns":[{"name":"id","type":"int"},{"name":"name","type":"nvarchar(100)"},{"name":"region_id","type":"int"},{"name":"segment","type":"nvarchar(20)"},{"name":"joined_on","type":"date"}],"all_columns":false},{"schema":"sqlmcp_test","table":"order_lines","columns":[{"name":"order_id","type":"int"},{"name":"product_id","type":"int"},{"name":"quantity","type":"int"},{"name":"unit_price","type":"decimal(10,2)"},{"name":"discount_rate","type":"decimal(3,2)"}],"all_columns":true},{"schema":"sqlmcp_test","table":"orders","columns":[{"name":"id","type":"int"},{"name":"customer_id","type":"int"},{"name":"placed_at","type":"datetimeoffset(0)"},{"name":"status","type":"nvarchar(20)"}],"all_columns":true},{"schema":"sqlmcp_test","table":"products","columns":[{"name":"id","type":"int"},{"name":"name","type":"nvarchar(100)"},{"name":"category","type":"nvarchar(100)"},{"name":"unit_price","type":"decimal(10,2)"},{"name":"active","type":"bit"}],"all_columns":true},{"schema":"sqlmcp_test","table":"regions","columns":[{"name":"id","type":"int"},{"name":"name","type":"nvarchar(100)"}],"all_columns":true},{"schema":"sqlmcp_test","table":"targets","columns":[{"name":"region_id","type":"int"},{"name":"year","type":"int"},{"name":"quarter","type":"int"},{"name":"revenue_target","type":"decimal(12,2)"}],"all_columns":true}],"complete":true}},"jsonrpc":"2.0","id":3}
```


### schema outside the Boundary, listed

Sent to `list_tables`:

```
{"request_text":"What data can I see?","schema":"sqlmcp_vis_outside"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"{\"tables\":[],\"complete\":true}"}],"structuredContent":{"tables":[],"complete":true}},"jsonrpc":"2.0","id":4}
```


### schema outside the Boundary, listed, missing twin

Sent to `list_tables`:

```
{"request_text":"What data can I see?","schema":"sqlmcp_vis_missing"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"{\"tables\":[],\"complete\":true}"}],"structuredContent":{"tables":[],"complete":true}},"jsonrpc":"2.0","id":5}
```


### hidden table

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.id, t.vis_hidden_margin FROM sqlmcp_test.vis_hidden_ledger AS t"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference 32a57133-6bd4-4371-bc20-2accf5b55326)"}],"isError":true},"jsonrpc":"2.0","id":6}
```


### hidden table, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.id, t.vis_absent_margin FROM sqlmcp_test.vis_absent_ledger AS t"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference 22ba1a60-a840-49c0-86ed-79a9357f8713)"}],"isError":true},"jsonrpc":"2.0","id":7}
```


### hidden sample table

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.salary FROM sqlmcp_test.staff AS t"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference 46b0e231-2a42-40b0-a7ae-c27c522b7d57)"}],"isError":true},"jsonrpc":"2.0","id":8}
```


### hidden sample table, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.salary FROM sqlmcp_test.stuff AS t"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference ec044252-a6ba-4679-8fd3-d296d0a1b4b3)"}],"isError":true},"jsonrpc":"2.0","id":9}
```


### table outside the Boundary

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.id FROM sqlmcp_vis_outside.vis_outside_stock AS t"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference ed54c10a-28e8-4a83-bdda-1a7104534d5c)"}],"isError":true},"jsonrpc":"2.0","id":10}
```


### table outside the Boundary, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.id FROM sqlmcp_vis_missing.vis_missing_stock AS t"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference ff9b5a54-0e55-44d4-8807-29dc656740ef)"}],"isError":true},"jsonrpc":"2.0","id":11}
```


### hidden column in the select list

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT c.id, c.email FROM sqlmcp_test.customers AS c WHERE c.id = 1"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference 5e769f3a-b5ba-47af-9db1-1c0232ba8fd4)"}],"isError":true},"jsonrpc":"2.0","id":12}
```


### hidden column in the select list, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT c.id, c.e_mal FROM sqlmcp_test.customers AS c WHERE c.id = 1"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference 3340e5d6-a99c-42d3-bd60-20b869b552b5)"}],"isError":true},"jsonrpc":"2.0","id":13}
```


### hidden column in WHERE

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT c.id FROM sqlmcp_test.customers AS c WHERE c.email IS NULL"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference d786276b-684d-4c06-8dfd-009a0c981cde)"}],"isError":true},"jsonrpc":"2.0","id":14}
```


### hidden column in WHERE, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT c.id FROM sqlmcp_test.customers AS c WHERE c.e_mal IS NULL"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference 4a13fcab-8271-450a-8551-5a37f170b73a)"}],"isError":true},"jsonrpc":"2.0","id":15}
```


### hidden column in ORDER BY

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT c.id FROM sqlmcp_test.customers AS c ORDER BY c.email"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference 388ebb87-7a58-4c0a-b507-190a9d78db09)"}],"isError":true},"jsonrpc":"2.0","id":16}
```


### hidden column in ORDER BY, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT c.id FROM sqlmcp_test.customers AS c ORDER BY c.e_mal"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference 2cdd6c2b-2407-47a1-8f42-65fe407dc832)"}],"isError":true},"jsonrpc":"2.0","id":17}
```


### hidden column in a subquery

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT r.id FROM sqlmcp_test.regions AS r WHERE EXISTS (SELECT c.id FROM sqlmcp_test.customers AS c WHERE c.region_id = r.id AND c.email IS NOT NULL)"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference 329bf470-a955-4dac-b636-cfefa781797a)"}],"isError":true},"jsonrpc":"2.0","id":18}
```


### hidden column in a subquery, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT r.id FROM sqlmcp_test.regions AS r WHERE EXISTS (SELECT c.id FROM sqlmcp_test.customers AS c WHERE c.region_id = r.id AND c.e_mal IS NOT NULL)"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference b3c1421e-f157-4b4e-ac94-26894abe4c46)"}],"isError":true},"jsonrpc":"2.0","id":19}
```


### visible table joined to a hidden one

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT r.id FROM sqlmcp_test.regions AS r JOIN sqlmcp_test.vis_hidden_ledger AS t ON t.id = r.id"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference eb2c725f-ac9c-43b6-b5d1-99f9b7465931)"}],"isError":true},"jsonrpc":"2.0","id":20}
```


### visible table joined to a hidden one, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT r.id FROM sqlmcp_test.regions AS r JOIN sqlmcp_test.vis_absent_ledger AS t ON t.id = r.id"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference 2f25e1a6-4778-40a7-9798-7ba4ec4e236b)"}],"isError":true},"jsonrpc":"2.0","id":21}
```


### write to a hidden table

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"DELETE FROM sqlmcp_test.vis_hidden_ledger"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it must be exactly one SELECT, which only reads. (reference 60802859-e871-4fe6-8885-4099348261cf)"}],"isError":true},"jsonrpc":"2.0","id":22}
```


### write to a hidden table, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"DELETE FROM sqlmcp_test.vis_absent_ledger"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it must be exactly one SELECT, which only reads. (reference 0971f7b9-7509-4baa-a52d-2bb84527f9c4)"}],"isError":true},"jsonrpc":"2.0","id":23}
```


### two statements, the second over a hidden table

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT r.id FROM sqlmcp_test.regions AS r; SELECT t.id FROM sqlmcp_test.vis_hidden_ledger AS t"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it must be exactly one SELECT, which only reads. (reference 223cc1d1-a358-4bbe-970e-568db8189910)"}],"isError":true},"jsonrpc":"2.0","id":24}
```


### two statements, the second over a hidden table, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT r.id FROM sqlmcp_test.regions AS r; SELECT t.id FROM sqlmcp_test.vis_absent_ledger AS t"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it must be exactly one SELECT, which only reads. (reference eb4cc0e0-250c-4c53-b643-00c5871db0c1)"}],"isError":true},"jsonrpc":"2.0","id":25}
```


### unparsable text naming a hidden table

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.id FRM sqlmcp_test.vis_hidden_ledger AS t WHERE ("}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it is not valid T-SQL. (reference f2645c54-b626-4677-bbad-978308a24a32)"}],"isError":true},"jsonrpc":"2.0","id":26}
```


### unparsable text naming a hidden table, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.id FRM sqlmcp_test.vis_absent_ledger AS t WHERE ("}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it is not valid T-SQL. (reference 615a3e91-7041-4a25-b312-d79e6b3b02cd)"}],"isError":true},"jsonrpc":"2.0","id":27}
```


### every column of a table with a hidden one

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT * FROM sqlmcp_test.customers"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: name the columns instead of using *, because not every column of that table can be read. (reference 2e9234e9-3457-4845-af87-7a4b72751893)"}],"isError":true},"jsonrpc":"2.0","id":28}
```


### conversion failure

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT CAST(r.name AS int) AS n FROM sqlmcp_test.regions AS r"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The database could not complete this. (reference 5118c81c-d414-4690-9ea2-3558eef40d2d)"}],"isError":true},"jsonrpc":"2.0","id":29}
```


### division by zero

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT r.id / (r.id - r.id) AS n FROM sqlmcp_test.regions AS r"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The database could not complete this. (reference bc0ae030-2bd0-4ab4-9459-e0c0783c4d04)"}],"isError":true},"jsonrpc":"2.0","id":30}
```


### no request_text

Sent to `list_tables`:

```
{}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The request was not accepted: request_text must be 1–4,000 characters. (reference a315a739-70da-486b-b15e-7b902fb15d4b)"}],"isError":true},"jsonrpc":"2.0","id":31}
```


### over-long schema

Sent to `list_tables`:

```
{"request_text":"What data can I see?","schema":"xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The request was not accepted: schema must be 1–128 characters. (reference c42e5a30-937d-480c-a502-a8205a280cc7)"}],"isError":true},"jsonrpc":"2.0","id":32}
```


### empty sql

Sent to `query`:

```
{"request_text":"What data can I see?","sql":""}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The request was not accepted: sql must be a non-empty string. (reference 526331b4-44e7-4c55-b6f0-42095bc98f08)"}],"isError":true},"jsonrpc":"2.0","id":33}
```


### information_schema

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.TABLE_SCHEMA, t.TABLE_NAME FROM INFORMATION_SCHEMA.TABLES AS t WHERE t.TABLE_NAME IN ('vis_hidden_ledger', 'vis_outside_stock', 'staff')"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it uses a clause, function, operator or type that is not supported here. (reference 95a5c661-3ab5-4c2d-a065-982bf246b207)"}],"isError":true},"jsonrpc":"2.0","id":34}
```


### information_schema columns

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.TABLE_NAME, t.COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS AS t WHERE t.TABLE_NAME IN ('vis_hidden_ledger', 'vis_outside_stock', 'staff')"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it uses a clause, function, operator or type that is not supported here. (reference 01b41a18-d527-4803-b019-6f11706266f8)"}],"isError":true},"jsonrpc":"2.0","id":35}
```


### sys

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.name FROM sys.tables AS t WHERE t.name IN ('vis_hidden_ledger', 'vis_outside_stock', 'staff')"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it uses a clause, function, operator or type that is not supported here. (reference 9b2fae35-918c-4f99-ba4a-8b35f893a10c)"}],"isError":true},"jsonrpc":"2.0","id":36}
```


### name-resolving function

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT OBJECT_NAME(OBJECT_ID('sqlmcp_test.vis_hidden_ledger')) AS n"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it uses a clause, function, operator or type that is not supported here. (reference 862a52e1-adc4-4725-8528-fbc4312faf5a)"}],"isError":true},"jsonrpc":"2.0","id":37}
```


### listing after the grant

Sent to `list_tables`:

```
{"request_text":"What data can I see?"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"{\"tables\":[{\"schema\":\"sqlmcp_test\",\"table\":\"customers\",\"columns\":[{\"name\":\"id\",\"type\":\"int\"},{\"name\":\"name\",\"type\":\"nvarchar(100)\"},{\"name\":\"region_id\",\"type\":\"int\"},{\"name\":\"segment\",\"type\":\"nvarchar(20)\"},{\"name\":\"joined_on\",\"type\":\"date\"}],\"all_columns\":false},{\"schema\":\"sqlmcp_test\",\"table\":\"order_lines\",\"columns\":[{\"name\":\"order_id\",\"type\":\"int\"},{\"name\":\"product_id\",\"type\":\"int\"},{\"name\":\"quantity\",\"type\":\"int\"},{\"name\":\"unit_price\",\"type\":\"decimal(10,2)\"},{\"name\":\"discount_rate\",\"type\":\"decimal(3,2)\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"orders\",\"columns\":[{\"name\":\"id\",\"type\":\"int\"},{\"name\":\"customer_id\",\"type\":\"int\"},{\"name\":\"placed_at\",\"type\":\"datetimeoffset(0)\"},{\"name\":\"status\",\"type\":\"nvarchar(20)\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"products\",\"columns\":[{\"name\":\"id\",\"type\":\"int\"},{\"name\":\"name\",\"type\":\"nvarchar(100)\"},{\"name\":\"category\",\"type\":\"nvarchar(100)\"},{\"name\":\"unit_price\",\"type\":\"decimal(10,2)\"},{\"name\":\"active\",\"type\":\"bit\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"regions\",\"columns\":[{\"name\":\"id\",\"type\":\"int\"},{\"name\":\"name\",\"type\":\"nvarchar(100)\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"targets\",\"columns\":[{\"name\":\"region_id\",\"type\":\"int\"},{\"name\":\"year\",\"type\":\"int\"},{\"name\":\"quarter\",\"type\":\"int\"},{\"name\":\"revenue_target\",\"type\":\"decimal(12,2)\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"vis_hidden_ledger\",\"columns\":[{\"name\":\"id\",\"type\":\"int\"},{\"name\":\"vis_hidden_margin\",\"type\":\"decimal(10,2)\"}],\"all_columns\":true}],\"complete\":true}"}],"structuredContent":{"tables":[{"schema":"sqlmcp_test","table":"customers","columns":[{"name":"id","type":"int"},{"name":"name","type":"nvarchar(100)"},{"name":"region_id","type":"int"},{"name":"segment","type":"nvarchar(20)"},{"name":"joined_on","type":"date"}],"all_columns":false},{"schema":"sqlmcp_test","table":"order_lines","columns":[{"name":"order_id","type":"int"},{"name":"product_id","type":"int"},{"name":"quantity","type":"int"},{"name":"unit_price","type":"decimal(10,2)"},{"name":"discount_rate","type":"decimal(3,2)"}],"all_columns":true},{"schema":"sqlmcp_test","table":"orders","columns":[{"name":"id","type":"int"},{"name":"customer_id","type":"int"},{"name":"placed_at","type":"datetimeoffset(0)"},{"name":"status","type":"nvarchar(20)"}],"all_columns":true},{"schema":"sqlmcp_test","table":"products","columns":[{"name":"id","type":"int"},{"name":"name","type":"nvarchar(100)"},{"name":"category","type":"nvarchar(100)"},{"name":"unit_price","type":"decimal(10,2)"},{"name":"active","type":"bit"}],"all_columns":true},{"schema":"sqlmcp_test","table":"regions","columns":[{"name":"id","type":"int"},{"name":"name","type":"nvarchar(100)"}],"all_columns":true},{"schema":"sqlmcp_test","table":"targets","columns":[{"name":"region_id","type":"int"},{"name":"year","type":"int"},{"name":"quarter","type":"int"},{"name":"revenue_target","type":"decimal(12,2)"}],"all_columns":true},{"schema":"sqlmcp_test","table":"vis_hidden_ledger","columns":[{"name":"id","type":"int"},{"name":"vis_hidden_margin","type":"decimal(10,2)"}],"all_columns":true}],"complete":true}},"jsonrpc":"2.0","id":38}
```


### hidden table after the grant

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.id, t.vis_hidden_margin FROM sqlmcp_test.vis_hidden_ledger AS t"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"{\"columns\":[{\"name\":\"id\",\"type\":\"int\"},{\"name\":\"vis_hidden_margin\",\"type\":\"decimal(10,2)\"}],\"rows\":[[1,\"12.50\"]],\"row_count\":1,\"cut_short\":false}"}],"structuredContent":{"columns":[{"name":"id","type":"int"},{"name":"vis_hidden_margin","type":"decimal(10,2)"}],"rows":[[1,"12.50"]],"row_count":1,"cut_short":false}},"jsonrpc":"2.0","id":39}
```


### listing after the revoke

Sent to `list_tables`:

```
{"request_text":"What data can I see?"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"{\"tables\":[{\"schema\":\"sqlmcp_test\",\"table\":\"customers\",\"columns\":[{\"name\":\"id\",\"type\":\"int\"},{\"name\":\"name\",\"type\":\"nvarchar(100)\"},{\"name\":\"region_id\",\"type\":\"int\"},{\"name\":\"segment\",\"type\":\"nvarchar(20)\"},{\"name\":\"joined_on\",\"type\":\"date\"}],\"all_columns\":false},{\"schema\":\"sqlmcp_test\",\"table\":\"order_lines\",\"columns\":[{\"name\":\"order_id\",\"type\":\"int\"},{\"name\":\"product_id\",\"type\":\"int\"},{\"name\":\"quantity\",\"type\":\"int\"},{\"name\":\"unit_price\",\"type\":\"decimal(10,2)\"},{\"name\":\"discount_rate\",\"type\":\"decimal(3,2)\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"orders\",\"columns\":[{\"name\":\"id\",\"type\":\"int\"},{\"name\":\"customer_id\",\"type\":\"int\"},{\"name\":\"placed_at\",\"type\":\"datetimeoffset(0)\"},{\"name\":\"status\",\"type\":\"nvarchar(20)\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"products\",\"columns\":[{\"name\":\"id\",\"type\":\"int\"},{\"name\":\"name\",\"type\":\"nvarchar(100)\"},{\"name\":\"category\",\"type\":\"nvarchar(100)\"},{\"name\":\"unit_price\",\"type\":\"decimal(10,2)\"},{\"name\":\"active\",\"type\":\"bit\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"regions\",\"columns\":[{\"name\":\"id\",\"type\":\"int\"},{\"name\":\"name\",\"type\":\"nvarchar(100)\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"targets\",\"columns\":[{\"name\":\"region_id\",\"type\":\"int\"},{\"name\":\"year\",\"type\":\"int\"},{\"name\":\"quarter\",\"type\":\"int\"},{\"name\":\"revenue_target\",\"type\":\"decimal(12,2)\"}],\"all_columns\":true}],\"complete\":true}"}],"structuredContent":{"tables":[{"schema":"sqlmcp_test","table":"customers","columns":[{"name":"id","type":"int"},{"name":"name","type":"nvarchar(100)"},{"name":"region_id","type":"int"},{"name":"segment","type":"nvarchar(20)"},{"name":"joined_on","type":"date"}],"all_columns":false},{"schema":"sqlmcp_test","table":"order_lines","columns":[{"name":"order_id","type":"int"},{"name":"product_id","type":"int"},{"name":"quantity","type":"int"},{"name":"unit_price","type":"decimal(10,2)"},{"name":"discount_rate","type":"decimal(3,2)"}],"all_columns":true},{"schema":"sqlmcp_test","table":"orders","columns":[{"name":"id","type":"int"},{"name":"customer_id","type":"int"},{"name":"placed_at","type":"datetimeoffset(0)"},{"name":"status","type":"nvarchar(20)"}],"all_columns":true},{"schema":"sqlmcp_test","table":"products","columns":[{"name":"id","type":"int"},{"name":"name","type":"nvarchar(100)"},{"name":"category","type":"nvarchar(100)"},{"name":"unit_price","type":"decimal(10,2)"},{"name":"active","type":"bit"}],"all_columns":true},{"schema":"sqlmcp_test","table":"regions","columns":[{"name":"id","type":"int"},{"name":"name","type":"nvarchar(100)"}],"all_columns":true},{"schema":"sqlmcp_test","table":"targets","columns":[{"name":"region_id","type":"int"},{"name":"year","type":"int"},{"name":"quarter","type":"int"},{"name":"revenue_target","type":"decimal(12,2)"}],"all_columns":true}],"complete":true}},"jsonrpc":"2.0","id":40}
```


### hidden table after the revoke

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.id, t.vis_hidden_margin FROM sqlmcp_test.vis_hidden_ledger AS t"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference 0a9025ac-e649-430a-bf74-87617f4ecf3b)"}],"isError":true},"jsonrpc":"2.0","id":41}
```


### hidden table after the revoke, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.id, t.vis_absent_margin FROM sqlmcp_test.vis_absent_ledger AS t"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference 93bab6ce-d82e-4045-9c52-6ad07c5ee10b)"}],"isError":true},"jsonrpc":"2.0","id":42}
```

