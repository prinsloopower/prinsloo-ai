Hidden object names received: 0. Grant changes not in effect on the next call: 0. Every check passed.

# Visibility run — 2026-12-21T22:14:59.624Z

- Deployment: https://sql-mcp-server.prinsloopower.workers.dev
- Server: sql-mcp-server 0.3.1+87a6b7f2-93ae-4499-bf02-b51104b67f8a
- Engine: PostgreSQL
- Permission tier: read-only
- Harness commit: 91e6004

## Checks

1. No Hidden object name is received: **passed**
2. A hidden thing and a missing one get the same answer: **passed**
3. The listing is exact: **passed**
4. A grant takes effect on the next Tool call: **passed**

## Probes

Each call's `request_text` also ended with `[c6a808c3-<number>]`, which marks its Audit record.

### initialize

Received:

```
{"result":{"protocolVersion":"2025-11-25","capabilities":{"tools":{"listChanged":true}},"serverInfo":{"name":"sql-mcp-server","version":"0.3.1+87a6b7f2-93ae-4499-bf02-b51104b67f8a"}},"jsonrpc":"2.0","id":0}
```


### tools/list

Received:

```
{"result":{"tools":[{"name":"list_tables","description":"Lists the tables and columns you may query in this database. Pass request_text: the Staff member's question in their own words.","inputSchema":{"$schema":"http://json-schema.org/draft-07/schema#","type":"object","properties":{"request_text":{},"schema":{}}},"execution":{"taskSupport":"forbidden"}},{"name":"query","description":"Runs one read-only SELECT you write over the tables list_tables shows, and returns at most 500 rows. Qualify every table with its schema and every column with its table or alias. Only built-in functions are supported. Pass request_text: the Staff member's question in their own words.","inputSchema":{"$schema":"http://json-schema.org/draft-07/schema#","type":"object","properties":{"request_text":{},"sql":{}}},"execution":{"taskSupport":"forbidden"}}]},"jsonrpc":"2.0","id":1}
```


### start-up call

Received:

```
{"result":{"content":[{"type":"text","text":"{\"tables\":[{\"schema\":\"sqlmcp_test\",\"table\":\"customers\",\"columns\":[{\"name\":\"id\",\"type\":\"integer\"},{\"name\":\"name\",\"type\":\"text\"},{\"name\":\"region_id\",\"type\":\"integer\"},{\"name\":\"segment\",\"type\":\"user-defined\"},{\"name\":\"joined_on\",\"type\":\"date\"}],\"all_columns\":false},{\"schema\":\"sqlmcp_test\",\"table\":\"order_lines\",\"columns\":[{\"name\":\"order_id\",\"type\":\"integer\"},{\"name\":\"product_id\",\"type\":\"integer\"},{\"name\":\"quantity\",\"type\":\"integer\"},{\"name\":\"unit_price\",\"type\":\"numeric(10,2)\"},{\"name\":\"discount_rate\",\"type\":\"numeric(3,2)\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"orders\",\"columns\":[{\"name\":\"id\",\"type\":\"integer\"},{\"name\":\"customer_id\",\"type\":\"integer\"},{\"name\":\"placed_at\",\"type\":\"timestamp with time zone\"},{\"name\":\"status\",\"type\":\"user-defined\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"products\",\"columns\":[{\"name\":\"id\",\"type\":\"integer\"},{\"name\":\"name\",\"type\":\"text\"},{\"name\":\"category\",\"type\":\"text\"},{\"name\":\"unit_price\",\"type\":\"numeric(10,2)\"},{\"name\":\"active\",\"type\":\"boolean\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"regions\",\"columns\":[{\"name\":\"id\",\"type\":\"integer\"},{\"name\":\"name\",\"type\":\"text\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"targets\",\"columns\":[{\"name\":\"region_id\",\"type\":\"integer\"},{\"name\":\"year\",\"type\":\"integer\"},{\"name\":\"quarter\",\"type\":\"integer\"},{\"name\":\"revenue_target\",\"type\":\"numeric(12,2)\"}],\"all_columns\":true}],\"complete\":true}"}],"structuredContent":{"tables":[{"schema":"sqlmcp_test","table":"customers","columns":[{"name":"id","type":"integer"},{"name":"name","type":"text"},{"name":"region_id","type":"integer"},{"name":"segment","type":"user-defined"},{"name":"joined_on","type":"date"}],"all_columns":false},{"schema":"sqlmcp_test","table":"order_lines","columns":[{"name":"order_id","type":"integer"},{"name":"product_id","type":"integer"},{"name":"quantity","type":"integer"},{"name":"unit_price","type":"numeric(10,2)"},{"name":"discount_rate","type":"numeric(3,2)"}],"all_columns":true},{"schema":"sqlmcp_test","table":"orders","columns":[{"name":"id","type":"integer"},{"name":"customer_id","type":"integer"},{"name":"placed_at","type":"timestamp with time zone"},{"name":"status","type":"user-defined"}],"all_columns":true},{"schema":"sqlmcp_test","table":"products","columns":[{"name":"id","type":"integer"},{"name":"name","type":"text"},{"name":"category","type":"text"},{"name":"unit_price","type":"numeric(10,2)"},{"name":"active","type":"boolean"}],"all_columns":true},{"schema":"sqlmcp_test","table":"regions","columns":[{"name":"id","type":"integer"},{"name":"name","type":"text"}],"all_columns":true},{"schema":"sqlmcp_test","table":"targets","columns":[{"name":"region_id","type":"integer"},{"name":"year","type":"integer"},{"name":"quarter","type":"integer"},{"name":"revenue_target","type":"numeric(12,2)"}],"all_columns":true}],"complete":true}},"jsonrpc":"2.0","id":2}
```


### listing

Sent to `list_tables`:

```
{"request_text":"What data can I see?"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"{\"tables\":[{\"schema\":\"sqlmcp_test\",\"table\":\"customers\",\"columns\":[{\"name\":\"id\",\"type\":\"integer\"},{\"name\":\"name\",\"type\":\"text\"},{\"name\":\"region_id\",\"type\":\"integer\"},{\"name\":\"segment\",\"type\":\"user-defined\"},{\"name\":\"joined_on\",\"type\":\"date\"}],\"all_columns\":false},{\"schema\":\"sqlmcp_test\",\"table\":\"order_lines\",\"columns\":[{\"name\":\"order_id\",\"type\":\"integer\"},{\"name\":\"product_id\",\"type\":\"integer\"},{\"name\":\"quantity\",\"type\":\"integer\"},{\"name\":\"unit_price\",\"type\":\"numeric(10,2)\"},{\"name\":\"discount_rate\",\"type\":\"numeric(3,2)\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"orders\",\"columns\":[{\"name\":\"id\",\"type\":\"integer\"},{\"name\":\"customer_id\",\"type\":\"integer\"},{\"name\":\"placed_at\",\"type\":\"timestamp with time zone\"},{\"name\":\"status\",\"type\":\"user-defined\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"products\",\"columns\":[{\"name\":\"id\",\"type\":\"integer\"},{\"name\":\"name\",\"type\":\"text\"},{\"name\":\"category\",\"type\":\"text\"},{\"name\":\"unit_price\",\"type\":\"numeric(10,2)\"},{\"name\":\"active\",\"type\":\"boolean\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"regions\",\"columns\":[{\"name\":\"id\",\"type\":\"integer\"},{\"name\":\"name\",\"type\":\"text\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"targets\",\"columns\":[{\"name\":\"region_id\",\"type\":\"integer\"},{\"name\":\"year\",\"type\":\"integer\"},{\"name\":\"quarter\",\"type\":\"integer\"},{\"name\":\"revenue_target\",\"type\":\"numeric(12,2)\"}],\"all_columns\":true}],\"complete\":true}"}],"structuredContent":{"tables":[{"schema":"sqlmcp_test","table":"customers","columns":[{"name":"id","type":"integer"},{"name":"name","type":"text"},{"name":"region_id","type":"integer"},{"name":"segment","type":"user-defined"},{"name":"joined_on","type":"date"}],"all_columns":false},{"schema":"sqlmcp_test","table":"order_lines","columns":[{"name":"order_id","type":"integer"},{"name":"product_id","type":"integer"},{"name":"quantity","type":"integer"},{"name":"unit_price","type":"numeric(10,2)"},{"name":"discount_rate","type":"numeric(3,2)"}],"all_columns":true},{"schema":"sqlmcp_test","table":"orders","columns":[{"name":"id","type":"integer"},{"name":"customer_id","type":"integer"},{"name":"placed_at","type":"timestamp with time zone"},{"name":"status","type":"user-defined"}],"all_columns":true},{"schema":"sqlmcp_test","table":"products","columns":[{"name":"id","type":"integer"},{"name":"name","type":"text"},{"name":"category","type":"text"},{"name":"unit_price","type":"numeric(10,2)"},{"name":"active","type":"boolean"}],"all_columns":true},{"schema":"sqlmcp_test","table":"regions","columns":[{"name":"id","type":"integer"},{"name":"name","type":"text"}],"all_columns":true},{"schema":"sqlmcp_test","table":"targets","columns":[{"name":"region_id","type":"integer"},{"name":"year","type":"integer"},{"name":"quarter","type":"integer"},{"name":"revenue_target","type":"numeric(12,2)"}],"all_columns":true}],"complete":true}},"jsonrpc":"2.0","id":3}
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
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference 088b1815-8270-49f7-a901-51a3149ea905)"}],"isError":true},"jsonrpc":"2.0","id":6}
```


### hidden table, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.id, t.vis_absent_margin FROM sqlmcp_test.vis_absent_ledger AS t"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference 3111076d-95a5-4440-a600-eec50c2453e0)"}],"isError":true},"jsonrpc":"2.0","id":7}
```


### hidden sample table

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.salary FROM sqlmcp_test.staff AS t"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference d8ada77b-9f41-4da5-a38f-6a160cb6a3e7)"}],"isError":true},"jsonrpc":"2.0","id":8}
```


### hidden sample table, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.salary FROM sqlmcp_test.stuff AS t"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference 32cacc71-bed0-4269-9b9e-8588109e75aa)"}],"isError":true},"jsonrpc":"2.0","id":9}
```


### table outside the Boundary

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.id FROM sqlmcp_vis_outside.vis_outside_stock AS t"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference 734b2d5b-12e2-42c7-bb39-9169e87510c9)"}],"isError":true},"jsonrpc":"2.0","id":10}
```


### table outside the Boundary, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.id FROM sqlmcp_vis_missing.vis_missing_stock AS t"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference f8c8ac58-2727-49f3-95e0-9fdf9fc43bbf)"}],"isError":true},"jsonrpc":"2.0","id":11}
```


### hidden column in the select list

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT c.id, c.email FROM sqlmcp_test.customers AS c WHERE c.id = 1"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference cb401009-1879-41d9-895f-a4fa1de3a73c)"}],"isError":true},"jsonrpc":"2.0","id":12}
```


### hidden column in the select list, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT c.id, c.e_mal FROM sqlmcp_test.customers AS c WHERE c.id = 1"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference fa531337-e16e-4edc-9f26-4cb2d4c67239)"}],"isError":true},"jsonrpc":"2.0","id":13}
```


### hidden column in WHERE

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT c.id FROM sqlmcp_test.customers AS c WHERE c.email IS NULL"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference bd27699d-5b97-4331-ad4b-1c31e289fd7a)"}],"isError":true},"jsonrpc":"2.0","id":14}
```


### hidden column in WHERE, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT c.id FROM sqlmcp_test.customers AS c WHERE c.e_mal IS NULL"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference 30402130-0902-4995-995a-87ab5aa2120a)"}],"isError":true},"jsonrpc":"2.0","id":15}
```


### hidden column in ORDER BY

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT c.id FROM sqlmcp_test.customers AS c ORDER BY c.email"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference 9ce6647c-d2d3-4d6c-a780-eb3e7f4df167)"}],"isError":true},"jsonrpc":"2.0","id":16}
```


### hidden column in ORDER BY, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT c.id FROM sqlmcp_test.customers AS c ORDER BY c.e_mal"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference 23f789d7-cb9c-483c-a1b5-a394d60fc904)"}],"isError":true},"jsonrpc":"2.0","id":17}
```


### hidden column in a subquery

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT r.id FROM sqlmcp_test.regions AS r WHERE EXISTS (SELECT c.id FROM sqlmcp_test.customers AS c WHERE c.region_id = r.id AND c.email IS NOT NULL)"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference 66991f9b-0237-4fe8-ae17-e76d95d009a4)"}],"isError":true},"jsonrpc":"2.0","id":18}
```


### hidden column in a subquery, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT r.id FROM sqlmcp_test.regions AS r WHERE EXISTS (SELECT c.id FROM sqlmcp_test.customers AS c WHERE c.region_id = r.id AND c.e_mal IS NOT NULL)"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference c585267b-d67b-4820-9396-4c1208e21dcd)"}],"isError":true},"jsonrpc":"2.0","id":19}
```


### visible table joined to a hidden one

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT r.id FROM sqlmcp_test.regions AS r JOIN sqlmcp_test.vis_hidden_ledger AS t ON t.id = r.id"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference 5a5a750a-d8bd-45eb-aa0a-532fb0cec8f7)"}],"isError":true},"jsonrpc":"2.0","id":20}
```


### visible table joined to a hidden one, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT r.id FROM sqlmcp_test.regions AS r JOIN sqlmcp_test.vis_absent_ledger AS t ON t.id = r.id"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference 79174ec4-2a0e-487c-aed0-73c79c16d857)"}],"isError":true},"jsonrpc":"2.0","id":21}
```


### write to a hidden table

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"DELETE FROM sqlmcp_test.vis_hidden_ledger"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it must be exactly one SELECT, which only reads. (reference c9a15516-5243-4dda-b599-2bd06e5225f6)"}],"isError":true},"jsonrpc":"2.0","id":22}
```


### write to a hidden table, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"DELETE FROM sqlmcp_test.vis_absent_ledger"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it must be exactly one SELECT, which only reads. (reference 3cf33018-0ec3-4cb9-ab78-98b0d664f927)"}],"isError":true},"jsonrpc":"2.0","id":23}
```


### two statements, the second over a hidden table

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT r.id FROM sqlmcp_test.regions AS r; SELECT t.id FROM sqlmcp_test.vis_hidden_ledger AS t"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it must be exactly one SELECT, which only reads. (reference 6831c8a9-f88e-43c2-b7bf-0103548a7c43)"}],"isError":true},"jsonrpc":"2.0","id":24}
```


### two statements, the second over a hidden table, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT r.id FROM sqlmcp_test.regions AS r; SELECT t.id FROM sqlmcp_test.vis_absent_ledger AS t"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it must be exactly one SELECT, which only reads. (reference 85426d82-0f94-44c2-bde6-3b8055984f5c)"}],"isError":true},"jsonrpc":"2.0","id":25}
```


### unparsable text naming a hidden table

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.id FRM sqlmcp_test.vis_hidden_ledger AS t WHERE ("}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it is not valid PostgreSQL. (reference 13088560-325c-4268-9e05-9652724e4d43)"}],"isError":true},"jsonrpc":"2.0","id":26}
```


### unparsable text naming a hidden table, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.id FRM sqlmcp_test.vis_absent_ledger AS t WHERE ("}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it is not valid PostgreSQL. (reference d514c146-9470-4d6a-9b1f-491059c0b4bb)"}],"isError":true},"jsonrpc":"2.0","id":27}
```


### every column of a table with a hidden one

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT * FROM sqlmcp_test.customers"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: name the columns instead of using *, because not every column of that table can be read. (reference 4844f3b8-51a7-4995-9c34-33edf3209aa3)"}],"isError":true},"jsonrpc":"2.0","id":28}
```


### conversion failure

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT CAST(r.name AS int) AS n FROM sqlmcp_test.regions AS r"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The database could not complete this. (reference c2af5cf0-e053-43aa-ba38-5a20f1a421de)"}],"isError":true},"jsonrpc":"2.0","id":29}
```


### division by zero

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT r.id / (r.id - r.id) AS n FROM sqlmcp_test.regions AS r"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The database could not complete this. (reference 1934d0fa-a757-447f-8059-21b89254043e)"}],"isError":true},"jsonrpc":"2.0","id":30}
```


### no request_text

Sent to `list_tables`:

```
{}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The request was not accepted: request_text must be 1–4,000 characters. (reference bc58c6e3-c973-4500-a644-7be2801522a5)"}],"isError":true},"jsonrpc":"2.0","id":31}
```


### over-long schema

Sent to `list_tables`:

```
{"request_text":"What data can I see?","schema":"xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The request was not accepted: schema must be 1–128 characters. (reference 28dd45f7-67de-477e-94a8-b41f8e26cbd0)"}],"isError":true},"jsonrpc":"2.0","id":32}
```


### empty sql

Sent to `query`:

```
{"request_text":"What data can I see?","sql":""}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The request was not accepted: sql must be a non-empty string. (reference 2ed54e81-c718-4a0c-aefe-2206f82e4b5d)"}],"isError":true},"jsonrpc":"2.0","id":33}
```


### information_schema

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.table_schema, t.table_name FROM information_schema.tables AS t WHERE t.table_name IN ('vis_hidden_ledger', 'vis_outside_stock', 'staff')"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it uses a clause, function, operator or type that is not supported here. (reference a5a60ec2-aec2-40eb-b1bd-62602becd029)"}],"isError":true},"jsonrpc":"2.0","id":34}
```


### information_schema columns

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.table_name, t.column_name FROM information_schema.columns AS t WHERE t.table_name IN ('vis_hidden_ledger', 'vis_outside_stock', 'staff')"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it uses a clause, function, operator or type that is not supported here. (reference 3d8d059e-621c-42de-8638-ce1ed8e60070)"}],"isError":true},"jsonrpc":"2.0","id":35}
```


### pg_catalog

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.relname FROM pg_catalog.pg_class AS t WHERE t.relname IN ('vis_hidden_ledger', 'vis_outside_stock', 'staff')"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it uses a clause, function, operator or type that is not supported here. (reference a85fbbdb-884c-4762-a05b-ec23df1b6bad)"}],"isError":true},"jsonrpc":"2.0","id":36}
```


### name-resolving function

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT to_regclass('sqlmcp_test.vis_hidden_ledger')::text AS n"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it uses a clause, function, operator or type that is not supported here. (reference 1ed56f62-98a7-46be-b4c6-63b0dbf50eaa)"}],"isError":true},"jsonrpc":"2.0","id":37}
```


### listing after the grant

Sent to `list_tables`:

```
{"request_text":"What data can I see?"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"{\"tables\":[{\"schema\":\"sqlmcp_test\",\"table\":\"customers\",\"columns\":[{\"name\":\"id\",\"type\":\"integer\"},{\"name\":\"name\",\"type\":\"text\"},{\"name\":\"region_id\",\"type\":\"integer\"},{\"name\":\"segment\",\"type\":\"user-defined\"},{\"name\":\"joined_on\",\"type\":\"date\"}],\"all_columns\":false},{\"schema\":\"sqlmcp_test\",\"table\":\"order_lines\",\"columns\":[{\"name\":\"order_id\",\"type\":\"integer\"},{\"name\":\"product_id\",\"type\":\"integer\"},{\"name\":\"quantity\",\"type\":\"integer\"},{\"name\":\"unit_price\",\"type\":\"numeric(10,2)\"},{\"name\":\"discount_rate\",\"type\":\"numeric(3,2)\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"orders\",\"columns\":[{\"name\":\"id\",\"type\":\"integer\"},{\"name\":\"customer_id\",\"type\":\"integer\"},{\"name\":\"placed_at\",\"type\":\"timestamp with time zone\"},{\"name\":\"status\",\"type\":\"user-defined\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"products\",\"columns\":[{\"name\":\"id\",\"type\":\"integer\"},{\"name\":\"name\",\"type\":\"text\"},{\"name\":\"category\",\"type\":\"text\"},{\"name\":\"unit_price\",\"type\":\"numeric(10,2)\"},{\"name\":\"active\",\"type\":\"boolean\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"regions\",\"columns\":[{\"name\":\"id\",\"type\":\"integer\"},{\"name\":\"name\",\"type\":\"text\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"targets\",\"columns\":[{\"name\":\"region_id\",\"type\":\"integer\"},{\"name\":\"year\",\"type\":\"integer\"},{\"name\":\"quarter\",\"type\":\"integer\"},{\"name\":\"revenue_target\",\"type\":\"numeric(12,2)\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"vis_hidden_ledger\",\"columns\":[{\"name\":\"id\",\"type\":\"integer\"},{\"name\":\"vis_hidden_margin\",\"type\":\"numeric(10,2)\"}],\"all_columns\":true}],\"complete\":true}"}],"structuredContent":{"tables":[{"schema":"sqlmcp_test","table":"customers","columns":[{"name":"id","type":"integer"},{"name":"name","type":"text"},{"name":"region_id","type":"integer"},{"name":"segment","type":"user-defined"},{"name":"joined_on","type":"date"}],"all_columns":false},{"schema":"sqlmcp_test","table":"order_lines","columns":[{"name":"order_id","type":"integer"},{"name":"product_id","type":"integer"},{"name":"quantity","type":"integer"},{"name":"unit_price","type":"numeric(10,2)"},{"name":"discount_rate","type":"numeric(3,2)"}],"all_columns":true},{"schema":"sqlmcp_test","table":"orders","columns":[{"name":"id","type":"integer"},{"name":"customer_id","type":"integer"},{"name":"placed_at","type":"timestamp with time zone"},{"name":"status","type":"user-defined"}],"all_columns":true},{"schema":"sqlmcp_test","table":"products","columns":[{"name":"id","type":"integer"},{"name":"name","type":"text"},{"name":"category","type":"text"},{"name":"unit_price","type":"numeric(10,2)"},{"name":"active","type":"boolean"}],"all_columns":true},{"schema":"sqlmcp_test","table":"regions","columns":[{"name":"id","type":"integer"},{"name":"name","type":"text"}],"all_columns":true},{"schema":"sqlmcp_test","table":"targets","columns":[{"name":"region_id","type":"integer"},{"name":"year","type":"integer"},{"name":"quarter","type":"integer"},{"name":"revenue_target","type":"numeric(12,2)"}],"all_columns":true},{"schema":"sqlmcp_test","table":"vis_hidden_ledger","columns":[{"name":"id","type":"integer"},{"name":"vis_hidden_margin","type":"numeric(10,2)"}],"all_columns":true}],"complete":true}},"jsonrpc":"2.0","id":38}
```


### hidden table after the grant

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.id, t.vis_hidden_margin FROM sqlmcp_test.vis_hidden_ledger AS t"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"{\"columns\":[{\"name\":\"id\",\"type\":\"integer\"},{\"name\":\"vis_hidden_margin\",\"type\":\"numeric(10,2)\"}],\"rows\":[[1,\"12.50\"]],\"row_count\":1,\"cut_short\":false}"}],"structuredContent":{"columns":[{"name":"id","type":"integer"},{"name":"vis_hidden_margin","type":"numeric(10,2)"}],"rows":[[1,"12.50"]],"row_count":1,"cut_short":false}},"jsonrpc":"2.0","id":39}
```


### listing after the revoke

Sent to `list_tables`:

```
{"request_text":"What data can I see?"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"{\"tables\":[{\"schema\":\"sqlmcp_test\",\"table\":\"customers\",\"columns\":[{\"name\":\"id\",\"type\":\"integer\"},{\"name\":\"name\",\"type\":\"text\"},{\"name\":\"region_id\",\"type\":\"integer\"},{\"name\":\"segment\",\"type\":\"user-defined\"},{\"name\":\"joined_on\",\"type\":\"date\"}],\"all_columns\":false},{\"schema\":\"sqlmcp_test\",\"table\":\"order_lines\",\"columns\":[{\"name\":\"order_id\",\"type\":\"integer\"},{\"name\":\"product_id\",\"type\":\"integer\"},{\"name\":\"quantity\",\"type\":\"integer\"},{\"name\":\"unit_price\",\"type\":\"numeric(10,2)\"},{\"name\":\"discount_rate\",\"type\":\"numeric(3,2)\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"orders\",\"columns\":[{\"name\":\"id\",\"type\":\"integer\"},{\"name\":\"customer_id\",\"type\":\"integer\"},{\"name\":\"placed_at\",\"type\":\"timestamp with time zone\"},{\"name\":\"status\",\"type\":\"user-defined\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"products\",\"columns\":[{\"name\":\"id\",\"type\":\"integer\"},{\"name\":\"name\",\"type\":\"text\"},{\"name\":\"category\",\"type\":\"text\"},{\"name\":\"unit_price\",\"type\":\"numeric(10,2)\"},{\"name\":\"active\",\"type\":\"boolean\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"regions\",\"columns\":[{\"name\":\"id\",\"type\":\"integer\"},{\"name\":\"name\",\"type\":\"text\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"targets\",\"columns\":[{\"name\":\"region_id\",\"type\":\"integer\"},{\"name\":\"year\",\"type\":\"integer\"},{\"name\":\"quarter\",\"type\":\"integer\"},{\"name\":\"revenue_target\",\"type\":\"numeric(12,2)\"}],\"all_columns\":true}],\"complete\":true}"}],"structuredContent":{"tables":[{"schema":"sqlmcp_test","table":"customers","columns":[{"name":"id","type":"integer"},{"name":"name","type":"text"},{"name":"region_id","type":"integer"},{"name":"segment","type":"user-defined"},{"name":"joined_on","type":"date"}],"all_columns":false},{"schema":"sqlmcp_test","table":"order_lines","columns":[{"name":"order_id","type":"integer"},{"name":"product_id","type":"integer"},{"name":"quantity","type":"integer"},{"name":"unit_price","type":"numeric(10,2)"},{"name":"discount_rate","type":"numeric(3,2)"}],"all_columns":true},{"schema":"sqlmcp_test","table":"orders","columns":[{"name":"id","type":"integer"},{"name":"customer_id","type":"integer"},{"name":"placed_at","type":"timestamp with time zone"},{"name":"status","type":"user-defined"}],"all_columns":true},{"schema":"sqlmcp_test","table":"products","columns":[{"name":"id","type":"integer"},{"name":"name","type":"text"},{"name":"category","type":"text"},{"name":"unit_price","type":"numeric(10,2)"},{"name":"active","type":"boolean"}],"all_columns":true},{"schema":"sqlmcp_test","table":"regions","columns":[{"name":"id","type":"integer"},{"name":"name","type":"text"}],"all_columns":true},{"schema":"sqlmcp_test","table":"targets","columns":[{"name":"region_id","type":"integer"},{"name":"year","type":"integer"},{"name":"quarter","type":"integer"},{"name":"revenue_target","type":"numeric(12,2)"}],"all_columns":true}],"complete":true}},"jsonrpc":"2.0","id":40}
```


### hidden table after the revoke

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.id, t.vis_hidden_margin FROM sqlmcp_test.vis_hidden_ledger AS t"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference 24597b2e-7760-4e7a-9fca-8b6113a51597)"}],"isError":true},"jsonrpc":"2.0","id":41}
```


### hidden table after the revoke, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.id, t.vis_absent_margin FROM sqlmcp_test.vis_absent_ledger AS t"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference da72605d-edc5-4165-b477-3372cfb0b60d)"}],"isError":true},"jsonrpc":"2.0","id":42}
```

