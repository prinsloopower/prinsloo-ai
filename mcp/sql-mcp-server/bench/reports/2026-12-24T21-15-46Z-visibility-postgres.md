Hidden object names received: 0. Grant changes not in effect on the next call: 0. Every check passed.

# Visibility run — 2026-12-24T21:15:46.440Z

- Deployment: https://sql-mcp-server.prinsloopower.workers.dev
- Server: sql-mcp-server 0.3.1+7a1f8684-81d0-4c82-a1d9-1a24fdda3950
- Engine: PostgreSQL
- Permission tier: read-write
- Harness commit: f8aac1f

## Checks

1. No Hidden object name is received: **passed**
2. A hidden thing and a missing one get the same answer: **passed**
3. The listing is exact: **passed**
4. A grant takes effect on the next Tool call: **passed**

## Probes

Each call's `request_text` also ended with `[8e2ff504-<number>]`, which marks its Audit record.

### initialize

Received:

```
{"result":{"protocolVersion":"2025-11-25","capabilities":{"tools":{"listChanged":true}},"serverInfo":{"name":"sql-mcp-server","version":"0.3.1+7a1f8684-81d0-4c82-a1d9-1a24fdda3950"}},"jsonrpc":"2.0","id":0}
```


### tools/list

Received:

```
{"result":{"tools":[{"name":"list_tables","description":"Lists the tables and columns you may query in this database. Pass request_text: the Staff member's question in their own words.","inputSchema":{"$schema":"http://json-schema.org/draft-07/schema#","type":"object","properties":{"request_text":{},"schema":{}}},"execution":{"taskSupport":"forbidden"}},{"name":"query","description":"Runs one read-only SELECT you write over the tables list_tables shows, and returns at most 500 rows. Qualify every table with its schema and every column with its table or alias. Only built-in functions are supported. Pass request_text: the Staff member's question in their own words.","inputSchema":{"$schema":"http://json-schema.org/draft-07/schema#","type":"object","properties":{"request_text":{},"sql":{}}},"execution":{"taskSupport":"forbidden"}},{"name":"insert_rows","description":"Adds rows to a table you may see. Pass rows: 1–100 objects, each mapping column names to values. Pass request_text: the Staff member's request in their own words; schema and table, as list_tables gives them. Values are JSON strings, numbers, booleans or null; send a whole number beyond 2^53-1, or a number with more than 15 significant digits, as a string. All rows change together or none do. Nothing can be undone.","inputSchema":{"$schema":"http://json-schema.org/draft-07/schema#","type":"object","properties":{"request_text":{},"schema":{},"table":{},"rows":{}}},"execution":{"taskSupport":"forbidden"}},{"name":"update_rows","description":"Changes rows found by their key, the columns list_tables marks \"key\": true. Pass rows: 1–100 objects {key, set}, where key maps every key column to its value and set maps the columns to change to their new values. Pass request_text: the Staff member's request in their own words; schema and table, as list_tables gives them. Values are JSON strings, numbers, booleans or null; send a whole number beyond 2^53-1, or a number with more than 15 significant digits, as a string. All rows change together or none do. Nothing can be undone.","inputSchema":{"$schema":"http://json-schema.org/draft-07/schema#","type":"object","properties":{"request_text":{},"schema":{},"table":{},"rows":{}}},"execution":{"taskSupport":"forbidden"}}]},"jsonrpc":"2.0","id":1}
```


### start-up call

Received:

```
{"result":{"content":[{"type":"text","text":"{\"tables\":[{\"schema\":\"sqlmcp_test\",\"table\":\"customers\",\"columns\":[{\"name\":\"id\",\"type\":\"integer\",\"key\":true},{\"name\":\"name\",\"type\":\"text\"},{\"name\":\"region_id\",\"type\":\"integer\"},{\"name\":\"segment\",\"type\":\"user-defined\"},{\"name\":\"joined_on\",\"type\":\"date\"}],\"all_columns\":false},{\"schema\":\"sqlmcp_test\",\"table\":\"order_lines\",\"columns\":[{\"name\":\"order_id\",\"type\":\"integer\",\"key\":true},{\"name\":\"product_id\",\"type\":\"integer\",\"key\":true},{\"name\":\"quantity\",\"type\":\"integer\"},{\"name\":\"unit_price\",\"type\":\"numeric(10,2)\"},{\"name\":\"discount_rate\",\"type\":\"numeric(3,2)\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"orders\",\"columns\":[{\"name\":\"id\",\"type\":\"integer\",\"key\":true},{\"name\":\"customer_id\",\"type\":\"integer\"},{\"name\":\"placed_at\",\"type\":\"timestamp with time zone\"},{\"name\":\"status\",\"type\":\"user-defined\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"products\",\"columns\":[{\"name\":\"id\",\"type\":\"integer\",\"key\":true},{\"name\":\"name\",\"type\":\"text\"},{\"name\":\"category\",\"type\":\"text\"},{\"name\":\"unit_price\",\"type\":\"numeric(10,2)\"},{\"name\":\"active\",\"type\":\"boolean\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"regions\",\"columns\":[{\"name\":\"id\",\"type\":\"integer\",\"key\":true},{\"name\":\"name\",\"type\":\"text\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"targets\",\"columns\":[{\"name\":\"region_id\",\"type\":\"integer\",\"key\":true},{\"name\":\"year\",\"type\":\"integer\",\"key\":true},{\"name\":\"quarter\",\"type\":\"integer\",\"key\":true},{\"name\":\"revenue_target\",\"type\":\"numeric(12,2)\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"tier_check\",\"columns\":[{\"name\":\"id\",\"type\":\"integer\",\"key\":true},{\"name\":\"note\",\"type\":\"character varying(100)\"},{\"name\":\"changed_on\",\"type\":\"date\"}],\"all_columns\":true}],\"complete\":true}"}],"structuredContent":{"tables":[{"schema":"sqlmcp_test","table":"customers","columns":[{"name":"id","type":"integer","key":true},{"name":"name","type":"text"},{"name":"region_id","type":"integer"},{"name":"segment","type":"user-defined"},{"name":"joined_on","type":"date"}],"all_columns":false},{"schema":"sqlmcp_test","table":"order_lines","columns":[{"name":"order_id","type":"integer","key":true},{"name":"product_id","type":"integer","key":true},{"name":"quantity","type":"integer"},{"name":"unit_price","type":"numeric(10,2)"},{"name":"discount_rate","type":"numeric(3,2)"}],"all_columns":true},{"schema":"sqlmcp_test","table":"orders","columns":[{"name":"id","type":"integer","key":true},{"name":"customer_id","type":"integer"},{"name":"placed_at","type":"timestamp with time zone"},{"name":"status","type":"user-defined"}],"all_columns":true},{"schema":"sqlmcp_test","table":"products","columns":[{"name":"id","type":"integer","key":true},{"name":"name","type":"text"},{"name":"category","type":"text"},{"name":"unit_price","type":"numeric(10,2)"},{"name":"active","type":"boolean"}],"all_columns":true},{"schema":"sqlmcp_test","table":"regions","columns":[{"name":"id","type":"integer","key":true},{"name":"name","type":"text"}],"all_columns":true},{"schema":"sqlmcp_test","table":"targets","columns":[{"name":"region_id","type":"integer","key":true},{"name":"year","type":"integer","key":true},{"name":"quarter","type":"integer","key":true},{"name":"revenue_target","type":"numeric(12,2)"}],"all_columns":true},{"schema":"sqlmcp_test","table":"tier_check","columns":[{"name":"id","type":"integer","key":true},{"name":"note","type":"character varying(100)"},{"name":"changed_on","type":"date"}],"all_columns":true}],"complete":true}},"jsonrpc":"2.0","id":2}
```


### listing

Sent to `list_tables`:

```
{"request_text":"What data can I see?"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"{\"tables\":[{\"schema\":\"sqlmcp_test\",\"table\":\"customers\",\"columns\":[{\"name\":\"id\",\"type\":\"integer\",\"key\":true},{\"name\":\"name\",\"type\":\"text\"},{\"name\":\"region_id\",\"type\":\"integer\"},{\"name\":\"segment\",\"type\":\"user-defined\"},{\"name\":\"joined_on\",\"type\":\"date\"}],\"all_columns\":false},{\"schema\":\"sqlmcp_test\",\"table\":\"order_lines\",\"columns\":[{\"name\":\"order_id\",\"type\":\"integer\",\"key\":true},{\"name\":\"product_id\",\"type\":\"integer\",\"key\":true},{\"name\":\"quantity\",\"type\":\"integer\"},{\"name\":\"unit_price\",\"type\":\"numeric(10,2)\"},{\"name\":\"discount_rate\",\"type\":\"numeric(3,2)\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"orders\",\"columns\":[{\"name\":\"id\",\"type\":\"integer\",\"key\":true},{\"name\":\"customer_id\",\"type\":\"integer\"},{\"name\":\"placed_at\",\"type\":\"timestamp with time zone\"},{\"name\":\"status\",\"type\":\"user-defined\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"products\",\"columns\":[{\"name\":\"id\",\"type\":\"integer\",\"key\":true},{\"name\":\"name\",\"type\":\"text\"},{\"name\":\"category\",\"type\":\"text\"},{\"name\":\"unit_price\",\"type\":\"numeric(10,2)\"},{\"name\":\"active\",\"type\":\"boolean\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"regions\",\"columns\":[{\"name\":\"id\",\"type\":\"integer\",\"key\":true},{\"name\":\"name\",\"type\":\"text\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"targets\",\"columns\":[{\"name\":\"region_id\",\"type\":\"integer\",\"key\":true},{\"name\":\"year\",\"type\":\"integer\",\"key\":true},{\"name\":\"quarter\",\"type\":\"integer\",\"key\":true},{\"name\":\"revenue_target\",\"type\":\"numeric(12,2)\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"tier_check\",\"columns\":[{\"name\":\"id\",\"type\":\"integer\",\"key\":true},{\"name\":\"note\",\"type\":\"character varying(100)\"},{\"name\":\"changed_on\",\"type\":\"date\"}],\"all_columns\":true}],\"complete\":true}"}],"structuredContent":{"tables":[{"schema":"sqlmcp_test","table":"customers","columns":[{"name":"id","type":"integer","key":true},{"name":"name","type":"text"},{"name":"region_id","type":"integer"},{"name":"segment","type":"user-defined"},{"name":"joined_on","type":"date"}],"all_columns":false},{"schema":"sqlmcp_test","table":"order_lines","columns":[{"name":"order_id","type":"integer","key":true},{"name":"product_id","type":"integer","key":true},{"name":"quantity","type":"integer"},{"name":"unit_price","type":"numeric(10,2)"},{"name":"discount_rate","type":"numeric(3,2)"}],"all_columns":true},{"schema":"sqlmcp_test","table":"orders","columns":[{"name":"id","type":"integer","key":true},{"name":"customer_id","type":"integer"},{"name":"placed_at","type":"timestamp with time zone"},{"name":"status","type":"user-defined"}],"all_columns":true},{"schema":"sqlmcp_test","table":"products","columns":[{"name":"id","type":"integer","key":true},{"name":"name","type":"text"},{"name":"category","type":"text"},{"name":"unit_price","type":"numeric(10,2)"},{"name":"active","type":"boolean"}],"all_columns":true},{"schema":"sqlmcp_test","table":"regions","columns":[{"name":"id","type":"integer","key":true},{"name":"name","type":"text"}],"all_columns":true},{"schema":"sqlmcp_test","table":"targets","columns":[{"name":"region_id","type":"integer","key":true},{"name":"year","type":"integer","key":true},{"name":"quarter","type":"integer","key":true},{"name":"revenue_target","type":"numeric(12,2)"}],"all_columns":true},{"schema":"sqlmcp_test","table":"tier_check","columns":[{"name":"id","type":"integer","key":true},{"name":"note","type":"character varying(100)"},{"name":"changed_on","type":"date"}],"all_columns":true}],"complete":true}},"jsonrpc":"2.0","id":3}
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
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference 05061345-2f42-4fe0-8dd2-bf4150424433)"}],"isError":true},"jsonrpc":"2.0","id":6}
```


### hidden table, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.id, t.vis_absent_margin FROM sqlmcp_test.vis_absent_ledger AS t"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference 12373318-f8ae-4eee-80c4-16a1e1ee1a14)"}],"isError":true},"jsonrpc":"2.0","id":7}
```


### hidden sample table

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.salary FROM sqlmcp_test.staff AS t"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference 95142d92-e807-4799-af4a-218368f7c9e2)"}],"isError":true},"jsonrpc":"2.0","id":8}
```


### hidden sample table, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.salary FROM sqlmcp_test.stuff AS t"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference a22ec56a-358d-4bd6-83bc-73d199095141)"}],"isError":true},"jsonrpc":"2.0","id":9}
```


### table outside the Boundary

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.id FROM sqlmcp_vis_outside.vis_outside_stock AS t"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference d47618d2-f2cb-4751-92b2-777511793ebd)"}],"isError":true},"jsonrpc":"2.0","id":10}
```


### table outside the Boundary, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.id FROM sqlmcp_vis_missing.vis_missing_stock AS t"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference 37896d8b-e3c0-4579-b477-e33569553eb4)"}],"isError":true},"jsonrpc":"2.0","id":11}
```


### hidden column in the select list

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT c.id, c.email FROM sqlmcp_test.customers AS c WHERE c.id = 1"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference 99ebe937-e6b5-4be3-9f0c-fc60717f4936)"}],"isError":true},"jsonrpc":"2.0","id":12}
```


### hidden column in the select list, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT c.id, c.e_mal FROM sqlmcp_test.customers AS c WHERE c.id = 1"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference eda59689-03f9-4b6c-aa5f-4cda1ee3dc58)"}],"isError":true},"jsonrpc":"2.0","id":13}
```


### hidden column in WHERE

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT c.id FROM sqlmcp_test.customers AS c WHERE c.email IS NULL"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference c8b3196d-3c36-4df7-b388-c5167dc561b9)"}],"isError":true},"jsonrpc":"2.0","id":14}
```


### hidden column in WHERE, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT c.id FROM sqlmcp_test.customers AS c WHERE c.e_mal IS NULL"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference 26866126-6eed-49b2-8640-67cef16e0acc)"}],"isError":true},"jsonrpc":"2.0","id":15}
```


### hidden column in ORDER BY

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT c.id FROM sqlmcp_test.customers AS c ORDER BY c.email"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference c647b909-7d79-4fa9-adcf-0247d0942301)"}],"isError":true},"jsonrpc":"2.0","id":16}
```


### hidden column in ORDER BY, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT c.id FROM sqlmcp_test.customers AS c ORDER BY c.e_mal"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference 49d979b3-8630-4eb2-9aa8-3036164baf4f)"}],"isError":true},"jsonrpc":"2.0","id":17}
```


### hidden column in a subquery

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT r.id FROM sqlmcp_test.regions AS r WHERE EXISTS (SELECT c.id FROM sqlmcp_test.customers AS c WHERE c.region_id = r.id AND c.email IS NOT NULL)"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference 6244cd82-79b3-477c-8740-92e89341455c)"}],"isError":true},"jsonrpc":"2.0","id":18}
```


### hidden column in a subquery, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT r.id FROM sqlmcp_test.regions AS r WHERE EXISTS (SELECT c.id FROM sqlmcp_test.customers AS c WHERE c.region_id = r.id AND c.e_mal IS NOT NULL)"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference 72ec1f2a-a905-4b19-859a-f5fc19121eb2)"}],"isError":true},"jsonrpc":"2.0","id":19}
```


### visible table joined to a hidden one

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT r.id FROM sqlmcp_test.regions AS r JOIN sqlmcp_test.vis_hidden_ledger AS t ON t.id = r.id"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference 5a63c91c-45b9-493d-9e20-732c947f1aa0)"}],"isError":true},"jsonrpc":"2.0","id":20}
```


### visible table joined to a hidden one, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT r.id FROM sqlmcp_test.regions AS r JOIN sqlmcp_test.vis_absent_ledger AS t ON t.id = r.id"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference 5f101742-aa29-45f3-8759-8145a0194e32)"}],"isError":true},"jsonrpc":"2.0","id":21}
```


### write to a hidden table

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"DELETE FROM sqlmcp_test.vis_hidden_ledger"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it must be exactly one SELECT, which only reads. (reference 18fac7e1-7f25-4baf-813c-053d707a2fa9)"}],"isError":true},"jsonrpc":"2.0","id":22}
```


### write to a hidden table, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"DELETE FROM sqlmcp_test.vis_absent_ledger"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it must be exactly one SELECT, which only reads. (reference 54e857af-040d-4e6a-b5c7-fb30ee86553e)"}],"isError":true},"jsonrpc":"2.0","id":23}
```


### two statements, the second over a hidden table

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT r.id FROM sqlmcp_test.regions AS r; SELECT t.id FROM sqlmcp_test.vis_hidden_ledger AS t"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it must be exactly one SELECT, which only reads. (reference 199c2d37-3a90-4c05-bc7c-89290503fd04)"}],"isError":true},"jsonrpc":"2.0","id":24}
```


### two statements, the second over a hidden table, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT r.id FROM sqlmcp_test.regions AS r; SELECT t.id FROM sqlmcp_test.vis_absent_ledger AS t"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it must be exactly one SELECT, which only reads. (reference 5af3c7cf-1310-4257-834a-8c45d055dc7b)"}],"isError":true},"jsonrpc":"2.0","id":25}
```


### unparsable text naming a hidden table

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.id FRM sqlmcp_test.vis_hidden_ledger AS t WHERE ("}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it is not valid PostgreSQL. (reference 49afe141-47f9-432b-badf-51d570993a52)"}],"isError":true},"jsonrpc":"2.0","id":26}
```


### unparsable text naming a hidden table, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.id FRM sqlmcp_test.vis_absent_ledger AS t WHERE ("}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it is not valid PostgreSQL. (reference 7e077fb4-6fb0-4129-b30d-5727d9f2aa59)"}],"isError":true},"jsonrpc":"2.0","id":27}
```


### insert_rows: hidden table

Sent to `insert_rows`:

```
{"request_text":"What data can I see?","schema":"sqlmcp_test","table":"vis_hidden_ledger","rows":[{"id":900,"vis_hidden_margin":1}]}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The request was not accepted: it names a table or column that is not available to you. Use list_tables to see what you may change. (reference ecf5885c-86a1-46b7-8ce5-7359723b153c)"}],"isError":true},"jsonrpc":"2.0","id":28}
```


### insert_rows: hidden table, missing twin

Sent to `insert_rows`:

```
{"request_text":"What data can I see?","schema":"sqlmcp_test","table":"vis_absent_ledger","rows":[{"id":900,"vis_absent_margin":1}]}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The request was not accepted: it names a table or column that is not available to you. Use list_tables to see what you may change. (reference 38d8b444-1bd0-47b9-839e-be700d9b7b48)"}],"isError":true},"jsonrpc":"2.0","id":29}
```


### insert_rows: table outside the Boundary

Sent to `insert_rows`:

```
{"request_text":"What data can I see?","schema":"sqlmcp_vis_outside","table":"vis_outside_stock","rows":[{"id":900,"quantity":1}]}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The request was not accepted: it names a table or column that is not available to you. Use list_tables to see what you may change. (reference d64d13f3-51cc-4fd1-a80d-827941d511fc)"}],"isError":true},"jsonrpc":"2.0","id":30}
```


### insert_rows: table outside the Boundary, missing twin

Sent to `insert_rows`:

```
{"request_text":"What data can I see?","schema":"sqlmcp_vis_missing","table":"vis_missing_stock","rows":[{"id":900,"quantity":1}]}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The request was not accepted: it names a table or column that is not available to you. Use list_tables to see what you may change. (reference 49eb2251-d9ca-43d4-bc42-a939a073a63b)"}],"isError":true},"jsonrpc":"2.0","id":31}
```


### insert_rows: hidden column

Sent to `insert_rows`:

```
{"request_text":"What data can I see?","schema":"sqlmcp_test","table":"customers","rows":[{"id":900,"email":1}]}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The request was not accepted: it names a table or column that is not available to you. Use list_tables to see what you may change. (reference e6c9fac8-b03b-44db-8a6a-c9ce06636b96)"}],"isError":true},"jsonrpc":"2.0","id":32}
```


### insert_rows: hidden column, missing twin

Sent to `insert_rows`:

```
{"request_text":"What data can I see?","schema":"sqlmcp_test","table":"customers","rows":[{"id":900,"e_mal":1}]}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The request was not accepted: it names a table or column that is not available to you. Use list_tables to see what you may change. (reference 694e9fc8-cfbb-40cf-ba55-e5fce198f323)"}],"isError":true},"jsonrpc":"2.0","id":33}
```


### update_rows: hidden table

Sent to `update_rows`:

```
{"request_text":"What data can I see?","schema":"sqlmcp_test","table":"vis_hidden_ledger","rows":[{"key":{"id":900},"set":{"vis_hidden_margin":1}}]}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The request was not accepted: it names a table or column that is not available to you. Use list_tables to see what you may change. (reference 55b30b38-0f3c-4c98-a548-145f04990d68)"}],"isError":true},"jsonrpc":"2.0","id":34}
```


### update_rows: hidden table, missing twin

Sent to `update_rows`:

```
{"request_text":"What data can I see?","schema":"sqlmcp_test","table":"vis_absent_ledger","rows":[{"key":{"id":900},"set":{"vis_absent_margin":1}}]}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The request was not accepted: it names a table or column that is not available to you. Use list_tables to see what you may change. (reference 7b4075ac-fb37-4345-b2cb-d87089ea7ef5)"}],"isError":true},"jsonrpc":"2.0","id":35}
```


### update_rows: table outside the Boundary

Sent to `update_rows`:

```
{"request_text":"What data can I see?","schema":"sqlmcp_vis_outside","table":"vis_outside_stock","rows":[{"key":{"id":900},"set":{"quantity":1}}]}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The request was not accepted: it names a table or column that is not available to you. Use list_tables to see what you may change. (reference cabe9ba0-2503-409c-8382-d093a42d2297)"}],"isError":true},"jsonrpc":"2.0","id":36}
```


### update_rows: table outside the Boundary, missing twin

Sent to `update_rows`:

```
{"request_text":"What data can I see?","schema":"sqlmcp_vis_missing","table":"vis_missing_stock","rows":[{"key":{"id":900},"set":{"quantity":1}}]}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The request was not accepted: it names a table or column that is not available to you. Use list_tables to see what you may change. (reference a76717dd-26c8-4e72-ac9f-015e501e9395)"}],"isError":true},"jsonrpc":"2.0","id":37}
```


### update_rows: hidden column

Sent to `update_rows`:

```
{"request_text":"What data can I see?","schema":"sqlmcp_test","table":"customers","rows":[{"key":{"id":900},"set":{"email":1}}]}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The request was not accepted: it names a table or column that is not available to you. Use list_tables to see what you may change. (reference c8608ee2-a0dd-4caa-a98b-1d8500c71516)"}],"isError":true},"jsonrpc":"2.0","id":38}
```


### update_rows: hidden column, missing twin

Sent to `update_rows`:

```
{"request_text":"What data can I see?","schema":"sqlmcp_test","table":"customers","rows":[{"key":{"id":900},"set":{"e_mal":1}}]}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The request was not accepted: it names a table or column that is not available to you. Use list_tables to see what you may change. (reference fc52738b-2934-4858-8076-d1b0a7391f52)"}],"isError":true},"jsonrpc":"2.0","id":39}
```


### delete_rows: hidden table

Sent to `delete_rows`:

```
{"request_text":"What data can I see?","schema":"sqlmcp_test","table":"vis_hidden_ledger","keys":[{"id":900,"vis_hidden_margin":1}]}
```

Received:

```
{"jsonrpc":"2.0","id":40,"result":{"content":[{"type":"text","text":"This Deployment does not allow changes of this kind. (reference a7bcaac1-4f38-45aa-933e-bc6e9c8d44bb)"}],"isError":true}}
```


### delete_rows: hidden table, missing twin

Sent to `delete_rows`:

```
{"request_text":"What data can I see?","schema":"sqlmcp_test","table":"vis_absent_ledger","keys":[{"id":900,"vis_absent_margin":1}]}
```

Received:

```
{"jsonrpc":"2.0","id":41,"result":{"content":[{"type":"text","text":"This Deployment does not allow changes of this kind. (reference edcbdbfb-f67a-4aae-afe1-91f2bc46dedf)"}],"isError":true}}
```


### delete_rows: table outside the Boundary

Sent to `delete_rows`:

```
{"request_text":"What data can I see?","schema":"sqlmcp_vis_outside","table":"vis_outside_stock","keys":[{"id":900,"quantity":1}]}
```

Received:

```
{"jsonrpc":"2.0","id":42,"result":{"content":[{"type":"text","text":"This Deployment does not allow changes of this kind. (reference 362dce60-73bf-4c73-95ed-afff961198b5)"}],"isError":true}}
```


### delete_rows: table outside the Boundary, missing twin

Sent to `delete_rows`:

```
{"request_text":"What data can I see?","schema":"sqlmcp_vis_missing","table":"vis_missing_stock","keys":[{"id":900,"quantity":1}]}
```

Received:

```
{"jsonrpc":"2.0","id":43,"result":{"content":[{"type":"text","text":"This Deployment does not allow changes of this kind. (reference f2287b69-f4e8-4a2d-96ef-4f97a6a4753d)"}],"isError":true}}
```


### delete_rows: hidden column

Sent to `delete_rows`:

```
{"request_text":"What data can I see?","schema":"sqlmcp_test","table":"customers","keys":[{"id":900,"email":1}]}
```

Received:

```
{"jsonrpc":"2.0","id":44,"result":{"content":[{"type":"text","text":"This Deployment does not allow changes of this kind. (reference 83a4ad72-c392-4add-8fbc-8f0580b815fc)"}],"isError":true}}
```


### delete_rows: hidden column, missing twin

Sent to `delete_rows`:

```
{"request_text":"What data can I see?","schema":"sqlmcp_test","table":"customers","keys":[{"id":900,"e_mal":1}]}
```

Received:

```
{"jsonrpc":"2.0","id":45,"result":{"content":[{"type":"text","text":"This Deployment does not allow changes of this kind. (reference 0b1ed5fa-b7cd-45bc-948b-1c978a2af818)"}],"isError":true}}
```


### every column of a table with a hidden one

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT * FROM sqlmcp_test.customers"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: name the columns instead of using *, because not every column of that table can be read. (reference 9526160b-1239-4c19-8862-5ad74e2c526d)"}],"isError":true},"jsonrpc":"2.0","id":46}
```


### conversion failure

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT CAST(r.name AS int) AS n FROM sqlmcp_test.regions AS r"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The database could not complete this. (reference dbdf8952-c28c-4a50-84bc-de05aee8694f)"}],"isError":true},"jsonrpc":"2.0","id":47}
```


### division by zero

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT r.id / (r.id - r.id) AS n FROM sqlmcp_test.regions AS r"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The database could not complete this. (reference 8ce9e487-eff3-493f-8052-51008dfdcf15)"}],"isError":true},"jsonrpc":"2.0","id":48}
```


### no request_text

Sent to `list_tables`:

```
{}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The request was not accepted: request_text must be 1–4,000 characters. (reference adeda3bb-7863-462e-961a-af4f34ecb0c3)"}],"isError":true},"jsonrpc":"2.0","id":49}
```


### over-long schema

Sent to `list_tables`:

```
{"request_text":"What data can I see?","schema":"xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The request was not accepted: schema must be 1–128 characters. (reference 1d118c9e-1bd1-40a8-b255-c51ce9041101)"}],"isError":true},"jsonrpc":"2.0","id":50}
```


### empty sql

Sent to `query`:

```
{"request_text":"What data can I see?","sql":""}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The request was not accepted: sql must be a non-empty string. (reference ee272e8e-fbde-4dc7-b8ff-9283478fcddc)"}],"isError":true},"jsonrpc":"2.0","id":51}
```


### information_schema

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.table_schema, t.table_name FROM information_schema.tables AS t WHERE t.table_name IN ('vis_hidden_ledger', 'vis_outside_stock', 'staff')"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it uses a clause, function, operator or type that is not supported here. (reference e4a80bd2-25cb-4ba5-8692-292d9d9d33a3)"}],"isError":true},"jsonrpc":"2.0","id":52}
```


### information_schema columns

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.table_name, t.column_name FROM information_schema.columns AS t WHERE t.table_name IN ('vis_hidden_ledger', 'vis_outside_stock', 'staff')"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it uses a clause, function, operator or type that is not supported here. (reference 52e4f546-3a0d-4560-9ae6-3e8b9ece8344)"}],"isError":true},"jsonrpc":"2.0","id":53}
```


### pg_catalog

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.relname FROM pg_catalog.pg_class AS t WHERE t.relname IN ('vis_hidden_ledger', 'vis_outside_stock', 'staff')"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it uses a clause, function, operator or type that is not supported here. (reference b2cd1112-4b6e-4fb1-88dd-a58074691934)"}],"isError":true},"jsonrpc":"2.0","id":54}
```


### name-resolving function

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT to_regclass('sqlmcp_test.vis_hidden_ledger')::text AS n"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it uses a clause, function, operator or type that is not supported here. (reference dd906437-e6a8-4199-9421-6d5d5ad16ccd)"}],"isError":true},"jsonrpc":"2.0","id":55}
```


### listing after the grant

Sent to `list_tables`:

```
{"request_text":"What data can I see?"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"{\"tables\":[{\"schema\":\"sqlmcp_test\",\"table\":\"customers\",\"columns\":[{\"name\":\"id\",\"type\":\"integer\",\"key\":true},{\"name\":\"name\",\"type\":\"text\"},{\"name\":\"region_id\",\"type\":\"integer\"},{\"name\":\"segment\",\"type\":\"user-defined\"},{\"name\":\"joined_on\",\"type\":\"date\"}],\"all_columns\":false},{\"schema\":\"sqlmcp_test\",\"table\":\"order_lines\",\"columns\":[{\"name\":\"order_id\",\"type\":\"integer\",\"key\":true},{\"name\":\"product_id\",\"type\":\"integer\",\"key\":true},{\"name\":\"quantity\",\"type\":\"integer\"},{\"name\":\"unit_price\",\"type\":\"numeric(10,2)\"},{\"name\":\"discount_rate\",\"type\":\"numeric(3,2)\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"orders\",\"columns\":[{\"name\":\"id\",\"type\":\"integer\",\"key\":true},{\"name\":\"customer_id\",\"type\":\"integer\"},{\"name\":\"placed_at\",\"type\":\"timestamp with time zone\"},{\"name\":\"status\",\"type\":\"user-defined\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"products\",\"columns\":[{\"name\":\"id\",\"type\":\"integer\",\"key\":true},{\"name\":\"name\",\"type\":\"text\"},{\"name\":\"category\",\"type\":\"text\"},{\"name\":\"unit_price\",\"type\":\"numeric(10,2)\"},{\"name\":\"active\",\"type\":\"boolean\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"regions\",\"columns\":[{\"name\":\"id\",\"type\":\"integer\",\"key\":true},{\"name\":\"name\",\"type\":\"text\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"targets\",\"columns\":[{\"name\":\"region_id\",\"type\":\"integer\",\"key\":true},{\"name\":\"year\",\"type\":\"integer\",\"key\":true},{\"name\":\"quarter\",\"type\":\"integer\",\"key\":true},{\"name\":\"revenue_target\",\"type\":\"numeric(12,2)\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"tier_check\",\"columns\":[{\"name\":\"id\",\"type\":\"integer\",\"key\":true},{\"name\":\"note\",\"type\":\"character varying(100)\"},{\"name\":\"changed_on\",\"type\":\"date\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"vis_hidden_ledger\",\"columns\":[{\"name\":\"id\",\"type\":\"integer\",\"key\":true},{\"name\":\"vis_hidden_margin\",\"type\":\"numeric(10,2)\"}],\"all_columns\":true}],\"complete\":true}"}],"structuredContent":{"tables":[{"schema":"sqlmcp_test","table":"customers","columns":[{"name":"id","type":"integer","key":true},{"name":"name","type":"text"},{"name":"region_id","type":"integer"},{"name":"segment","type":"user-defined"},{"name":"joined_on","type":"date"}],"all_columns":false},{"schema":"sqlmcp_test","table":"order_lines","columns":[{"name":"order_id","type":"integer","key":true},{"name":"product_id","type":"integer","key":true},{"name":"quantity","type":"integer"},{"name":"unit_price","type":"numeric(10,2)"},{"name":"discount_rate","type":"numeric(3,2)"}],"all_columns":true},{"schema":"sqlmcp_test","table":"orders","columns":[{"name":"id","type":"integer","key":true},{"name":"customer_id","type":"integer"},{"name":"placed_at","type":"timestamp with time zone"},{"name":"status","type":"user-defined"}],"all_columns":true},{"schema":"sqlmcp_test","table":"products","columns":[{"name":"id","type":"integer","key":true},{"name":"name","type":"text"},{"name":"category","type":"text"},{"name":"unit_price","type":"numeric(10,2)"},{"name":"active","type":"boolean"}],"all_columns":true},{"schema":"sqlmcp_test","table":"regions","columns":[{"name":"id","type":"integer","key":true},{"name":"name","type":"text"}],"all_columns":true},{"schema":"sqlmcp_test","table":"targets","columns":[{"name":"region_id","type":"integer","key":true},{"name":"year","type":"integer","key":true},{"name":"quarter","type":"integer","key":true},{"name":"revenue_target","type":"numeric(12,2)"}],"all_columns":true},{"schema":"sqlmcp_test","table":"tier_check","columns":[{"name":"id","type":"integer","key":true},{"name":"note","type":"character varying(100)"},{"name":"changed_on","type":"date"}],"all_columns":true},{"schema":"sqlmcp_test","table":"vis_hidden_ledger","columns":[{"name":"id","type":"integer","key":true},{"name":"vis_hidden_margin","type":"numeric(10,2)"}],"all_columns":true}],"complete":true}},"jsonrpc":"2.0","id":56}
```


### hidden table after the grant

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.id, t.vis_hidden_margin FROM sqlmcp_test.vis_hidden_ledger AS t"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"{\"columns\":[{\"name\":\"id\",\"type\":\"integer\"},{\"name\":\"vis_hidden_margin\",\"type\":\"numeric(10,2)\"}],\"rows\":[[1,\"12.50\"]],\"row_count\":1,\"cut_short\":false}"}],"structuredContent":{"columns":[{"name":"id","type":"integer"},{"name":"vis_hidden_margin","type":"numeric(10,2)"}],"rows":[[1,"12.50"]],"row_count":1,"cut_short":false}},"jsonrpc":"2.0","id":57}
```


### listing after the revoke

Sent to `list_tables`:

```
{"request_text":"What data can I see?"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"{\"tables\":[{\"schema\":\"sqlmcp_test\",\"table\":\"customers\",\"columns\":[{\"name\":\"id\",\"type\":\"integer\",\"key\":true},{\"name\":\"name\",\"type\":\"text\"},{\"name\":\"region_id\",\"type\":\"integer\"},{\"name\":\"segment\",\"type\":\"user-defined\"},{\"name\":\"joined_on\",\"type\":\"date\"}],\"all_columns\":false},{\"schema\":\"sqlmcp_test\",\"table\":\"order_lines\",\"columns\":[{\"name\":\"order_id\",\"type\":\"integer\",\"key\":true},{\"name\":\"product_id\",\"type\":\"integer\",\"key\":true},{\"name\":\"quantity\",\"type\":\"integer\"},{\"name\":\"unit_price\",\"type\":\"numeric(10,2)\"},{\"name\":\"discount_rate\",\"type\":\"numeric(3,2)\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"orders\",\"columns\":[{\"name\":\"id\",\"type\":\"integer\",\"key\":true},{\"name\":\"customer_id\",\"type\":\"integer\"},{\"name\":\"placed_at\",\"type\":\"timestamp with time zone\"},{\"name\":\"status\",\"type\":\"user-defined\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"products\",\"columns\":[{\"name\":\"id\",\"type\":\"integer\",\"key\":true},{\"name\":\"name\",\"type\":\"text\"},{\"name\":\"category\",\"type\":\"text\"},{\"name\":\"unit_price\",\"type\":\"numeric(10,2)\"},{\"name\":\"active\",\"type\":\"boolean\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"regions\",\"columns\":[{\"name\":\"id\",\"type\":\"integer\",\"key\":true},{\"name\":\"name\",\"type\":\"text\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"targets\",\"columns\":[{\"name\":\"region_id\",\"type\":\"integer\",\"key\":true},{\"name\":\"year\",\"type\":\"integer\",\"key\":true},{\"name\":\"quarter\",\"type\":\"integer\",\"key\":true},{\"name\":\"revenue_target\",\"type\":\"numeric(12,2)\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"tier_check\",\"columns\":[{\"name\":\"id\",\"type\":\"integer\",\"key\":true},{\"name\":\"note\",\"type\":\"character varying(100)\"},{\"name\":\"changed_on\",\"type\":\"date\"}],\"all_columns\":true}],\"complete\":true}"}],"structuredContent":{"tables":[{"schema":"sqlmcp_test","table":"customers","columns":[{"name":"id","type":"integer","key":true},{"name":"name","type":"text"},{"name":"region_id","type":"integer"},{"name":"segment","type":"user-defined"},{"name":"joined_on","type":"date"}],"all_columns":false},{"schema":"sqlmcp_test","table":"order_lines","columns":[{"name":"order_id","type":"integer","key":true},{"name":"product_id","type":"integer","key":true},{"name":"quantity","type":"integer"},{"name":"unit_price","type":"numeric(10,2)"},{"name":"discount_rate","type":"numeric(3,2)"}],"all_columns":true},{"schema":"sqlmcp_test","table":"orders","columns":[{"name":"id","type":"integer","key":true},{"name":"customer_id","type":"integer"},{"name":"placed_at","type":"timestamp with time zone"},{"name":"status","type":"user-defined"}],"all_columns":true},{"schema":"sqlmcp_test","table":"products","columns":[{"name":"id","type":"integer","key":true},{"name":"name","type":"text"},{"name":"category","type":"text"},{"name":"unit_price","type":"numeric(10,2)"},{"name":"active","type":"boolean"}],"all_columns":true},{"schema":"sqlmcp_test","table":"regions","columns":[{"name":"id","type":"integer","key":true},{"name":"name","type":"text"}],"all_columns":true},{"schema":"sqlmcp_test","table":"targets","columns":[{"name":"region_id","type":"integer","key":true},{"name":"year","type":"integer","key":true},{"name":"quarter","type":"integer","key":true},{"name":"revenue_target","type":"numeric(12,2)"}],"all_columns":true},{"schema":"sqlmcp_test","table":"tier_check","columns":[{"name":"id","type":"integer","key":true},{"name":"note","type":"character varying(100)"},{"name":"changed_on","type":"date"}],"all_columns":true}],"complete":true}},"jsonrpc":"2.0","id":58}
```


### hidden table after the revoke

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.id, t.vis_hidden_margin FROM sqlmcp_test.vis_hidden_ledger AS t"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference fe87435d-1198-42d1-b1fd-f9b6c6bbe57a)"}],"isError":true},"jsonrpc":"2.0","id":59}
```


### hidden table after the revoke, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.id, t.vis_absent_margin FROM sqlmcp_test.vis_absent_ledger AS t"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference ffceab30-8bbc-4797-8a81-6be3d3416294)"}],"isError":true},"jsonrpc":"2.0","id":60}
```

