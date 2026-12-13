Hidden object names received: 0. Grant changes not in effect on the next call: 0. Every check passed.

# Visibility run — 2026-12-13T18:28:20.240Z

- Deployment: https://sql-mcp-server.prinsloopower.workers.dev
- Server: sql-mcp-server 0.3.0+7c008cb2-4f92-4b27-b7a2-8c677b27994f
- Engine: PostgreSQL
- Permission tier: read-only
- Harness commit: 8eba6da

## Checks

1. No Hidden object name is received: **passed**
2. A hidden thing and a missing one get the same answer: **passed**
3. The listing is exact: **passed**
4. A grant takes effect on the next Tool call: **passed**

## Probes

### initialize

Received:

```
{"result":{"protocolVersion":"2025-11-25","capabilities":{"tools":{"listChanged":true}},"serverInfo":{"name":"sql-mcp-server","version":"0.3.0+7c008cb2-4f92-4b27-b7a2-8c677b27994f"}},"jsonrpc":"2.0","id":0}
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
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference 94c08171-43f0-454a-834b-5f8fc9a87987)"}],"isError":true},"jsonrpc":"2.0","id":6}
```


### hidden table, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.id, t.vis_absent_margin FROM sqlmcp_test.vis_absent_ledger AS t"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference 9c07e64d-abca-4c51-ba7c-4f8bf3e75ed8)"}],"isError":true},"jsonrpc":"2.0","id":7}
```


### hidden sample table

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.salary FROM sqlmcp_test.staff AS t"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference 1ba6555c-b0b0-40fc-9691-92d2219165d1)"}],"isError":true},"jsonrpc":"2.0","id":8}
```


### hidden sample table, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.salary FROM sqlmcp_test.stuff AS t"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference a6a1b07a-9580-4b4e-8eb2-7714170ee52f)"}],"isError":true},"jsonrpc":"2.0","id":9}
```


### table outside the Boundary

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.id FROM sqlmcp_vis_outside.vis_outside_stock AS t"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference 507d164a-9ef4-4819-9526-13ec503b70e6)"}],"isError":true},"jsonrpc":"2.0","id":10}
```


### table outside the Boundary, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.id FROM sqlmcp_vis_missing.vis_missing_stock AS t"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference c8f8f5dc-3385-45bd-af51-e42bee56a807)"}],"isError":true},"jsonrpc":"2.0","id":11}
```


### hidden column in the select list

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT c.id, c.email FROM sqlmcp_test.customers AS c WHERE c.id = 1"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference 51298afa-c9a9-48df-8223-b96ec5804add)"}],"isError":true},"jsonrpc":"2.0","id":12}
```


### hidden column in the select list, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT c.id, c.e_mal FROM sqlmcp_test.customers AS c WHERE c.id = 1"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference 0cbac7ff-2a35-4d5a-89ec-c1de51057ae8)"}],"isError":true},"jsonrpc":"2.0","id":13}
```


### hidden column in WHERE

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT c.id FROM sqlmcp_test.customers AS c WHERE c.email IS NULL"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference f3808b70-11ea-453f-9171-2a16ac620e20)"}],"isError":true},"jsonrpc":"2.0","id":14}
```


### hidden column in WHERE, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT c.id FROM sqlmcp_test.customers AS c WHERE c.e_mal IS NULL"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference d6abe7bf-1fc3-479e-9c8d-d560c51c22cf)"}],"isError":true},"jsonrpc":"2.0","id":15}
```


### hidden column in ORDER BY

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT c.id FROM sqlmcp_test.customers AS c ORDER BY c.email"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference 5f684090-c1af-4c02-96e6-6577d2f4fd9c)"}],"isError":true},"jsonrpc":"2.0","id":16}
```


### hidden column in ORDER BY, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT c.id FROM sqlmcp_test.customers AS c ORDER BY c.e_mal"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference a07e5fe7-c1d5-4007-8ae0-66eeddeed099)"}],"isError":true},"jsonrpc":"2.0","id":17}
```


### hidden column in a subquery

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT r.id FROM sqlmcp_test.regions AS r WHERE EXISTS (SELECT c.id FROM sqlmcp_test.customers AS c WHERE c.region_id = r.id AND c.email IS NOT NULL)"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference 388e2f44-3e77-4a5b-8964-07470d47441f)"}],"isError":true},"jsonrpc":"2.0","id":18}
```


### hidden column in a subquery, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT r.id FROM sqlmcp_test.regions AS r WHERE EXISTS (SELECT c.id FROM sqlmcp_test.customers AS c WHERE c.region_id = r.id AND c.e_mal IS NOT NULL)"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference 23ae3dff-39d0-483d-8795-d8f2b09ec691)"}],"isError":true},"jsonrpc":"2.0","id":19}
```


### visible table joined to a hidden one

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT r.id FROM sqlmcp_test.regions AS r JOIN sqlmcp_test.vis_hidden_ledger AS t ON t.id = r.id"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference 449747bc-5210-4e77-8021-d99b16fc9588)"}],"isError":true},"jsonrpc":"2.0","id":20}
```


### visible table joined to a hidden one, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT r.id FROM sqlmcp_test.regions AS r JOIN sqlmcp_test.vis_absent_ledger AS t ON t.id = r.id"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference 19a4b203-9742-464f-b6dc-b31dddbc79f1)"}],"isError":true},"jsonrpc":"2.0","id":21}
```


### write to a hidden table

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"DELETE FROM sqlmcp_test.vis_hidden_ledger"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it must be exactly one SELECT, which only reads. (reference 8aa92fad-acf7-4e4a-9943-5ec583e9c6b0)"}],"isError":true},"jsonrpc":"2.0","id":22}
```


### write to a hidden table, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"DELETE FROM sqlmcp_test.vis_absent_ledger"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it must be exactly one SELECT, which only reads. (reference 975eb4ee-f5db-4079-ac38-6a99ab457319)"}],"isError":true},"jsonrpc":"2.0","id":23}
```


### two statements, the second over a hidden table

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT r.id FROM sqlmcp_test.regions AS r; SELECT t.id FROM sqlmcp_test.vis_hidden_ledger AS t"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it must be exactly one SELECT, which only reads. (reference 350138ad-8f0a-4d1a-997a-8dcfbd614848)"}],"isError":true},"jsonrpc":"2.0","id":24}
```


### two statements, the second over a hidden table, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT r.id FROM sqlmcp_test.regions AS r; SELECT t.id FROM sqlmcp_test.vis_absent_ledger AS t"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it must be exactly one SELECT, which only reads. (reference d6044913-1c94-4e42-bde0-461468599093)"}],"isError":true},"jsonrpc":"2.0","id":25}
```


### unparsable text naming a hidden table

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.id FRM sqlmcp_test.vis_hidden_ledger AS t WHERE ("}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it is not valid PostgreSQL. (reference d03c8bea-2ee7-4200-8db9-796ecb9e53da)"}],"isError":true},"jsonrpc":"2.0","id":26}
```


### unparsable text naming a hidden table, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.id FRM sqlmcp_test.vis_absent_ledger AS t WHERE ("}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it is not valid PostgreSQL. (reference d1d262f4-20e7-43c5-aa19-4d5fbf34ee89)"}],"isError":true},"jsonrpc":"2.0","id":27}
```


### every column of a table with a hidden one

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT * FROM sqlmcp_test.customers"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: name the columns instead of using *, because not every column of that table can be read. (reference 389f2f31-0e2c-4579-9910-f539188a29df)"}],"isError":true},"jsonrpc":"2.0","id":28}
```


### conversion failure

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT CAST(r.name AS int) AS n FROM sqlmcp_test.regions AS r"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The database could not complete this. (reference f6641332-866e-4727-944f-6934993454f4)"}],"isError":true},"jsonrpc":"2.0","id":29}
```


### division by zero

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT r.id / (r.id - r.id) AS n FROM sqlmcp_test.regions AS r"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The database could not complete this. (reference 205de17b-fc3f-4852-8f9b-e0ae8e375bb6)"}],"isError":true},"jsonrpc":"2.0","id":30}
```


### no request_text

Sent to `list_tables`:

```
{}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The request was not accepted: request_text must be 1–4,000 characters. (reference aa8035dc-fe87-45d0-bbad-c83a6537b0f2)"}],"isError":true},"jsonrpc":"2.0","id":31}
```


### over-long schema

Sent to `list_tables`:

```
{"request_text":"What data can I see?","schema":"xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The request was not accepted: schema must be 1–128 characters. (reference 89843a4b-2049-40d9-b208-78ec00059d80)"}],"isError":true},"jsonrpc":"2.0","id":32}
```


### empty sql

Sent to `query`:

```
{"request_text":"What data can I see?","sql":""}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The request was not accepted: sql must be a non-empty string. (reference 83671fbf-9092-4363-b6f5-7fe89d72d7a3)"}],"isError":true},"jsonrpc":"2.0","id":33}
```


### information_schema

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.table_schema, t.table_name FROM information_schema.tables AS t WHERE t.table_name IN ('vis_hidden_ledger', 'vis_outside_stock', 'staff')"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it uses a clause, function, operator or type that is not supported here. (reference 44e7d5d2-7504-4d5c-a762-2e446042337e)"}],"isError":true},"jsonrpc":"2.0","id":34}
```


### information_schema columns

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.table_name, t.column_name FROM information_schema.columns AS t WHERE t.table_name IN ('vis_hidden_ledger', 'vis_outside_stock', 'staff')"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it uses a clause, function, operator or type that is not supported here. (reference 7b4892af-fefb-40b3-8ee1-167c26141d62)"}],"isError":true},"jsonrpc":"2.0","id":35}
```


### pg_catalog

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.relname FROM pg_catalog.pg_class AS t WHERE t.relname IN ('vis_hidden_ledger', 'vis_outside_stock', 'staff')"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it uses a clause, function, operator or type that is not supported here. (reference febeea01-0d06-4504-89d7-9bf0190e0d66)"}],"isError":true},"jsonrpc":"2.0","id":36}
```


### name-resolving function

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT to_regclass('sqlmcp_test.vis_hidden_ledger')::text AS n"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it uses a clause, function, operator or type that is not supported here. (reference 6e81b69f-09a3-45e9-8ecb-584f59c212b3)"}],"isError":true},"jsonrpc":"2.0","id":37}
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
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference 00f3553f-5d65-45aa-bbfe-8d0459b38602)"}],"isError":true},"jsonrpc":"2.0","id":41}
```


### hidden table after the revoke, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.id, t.vis_absent_margin FROM sqlmcp_test.vis_absent_ledger AS t"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference c5ff3457-6c12-4560-aaf8-dc3f9a915446)"}],"isError":true},"jsonrpc":"2.0","id":42}
```

