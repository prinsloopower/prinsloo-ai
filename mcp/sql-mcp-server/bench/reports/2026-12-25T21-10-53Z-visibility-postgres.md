Hidden object names received: 0. Grant changes not in effect on the next call: 0. Every check passed.

# Visibility run — 2026-12-25T21:10:53.476Z

- Deployment: https://sql-mcp-server.prinsloopower.workers.dev
- Server: sql-mcp-server 0.3.1+1a23a86c-596c-4a6d-aa15-2db916e0711b
- Engine: PostgreSQL
- Permission tier: read-write-delete (or full, which lists the same tools)
- Harness commit: 74fed0e

## Checks

1. No Hidden object name is received: **passed**
2. A hidden thing and a missing one get the same answer: **passed**
3. The listing is exact: **passed**
4. A grant takes effect on the next Tool call: **passed**

## Probes

Each call's `request_text` also ended with `[630762a1-<number>]`, which marks its Audit record.

### initialize

Received:

```
{"result":{"protocolVersion":"2025-11-25","capabilities":{"tools":{"listChanged":true}},"serverInfo":{"name":"sql-mcp-server","version":"0.3.1+1a23a86c-596c-4a6d-aa15-2db916e0711b"}},"jsonrpc":"2.0","id":0}
```


### tools/list

Received:

```
{"result":{"tools":[{"name":"list_tables","description":"Lists the tables and columns you may query in this database. Pass request_text: the Staff member's question in their own words.","inputSchema":{"$schema":"http://json-schema.org/draft-07/schema#","type":"object","properties":{"request_text":{},"schema":{}}},"execution":{"taskSupport":"forbidden"}},{"name":"query","description":"Runs one read-only SELECT you write over the tables list_tables shows, and returns at most 500 rows. Qualify every table with its schema and every column with its table or alias. Only built-in functions are supported. Pass request_text: the Staff member's question in their own words.","inputSchema":{"$schema":"http://json-schema.org/draft-07/schema#","type":"object","properties":{"request_text":{},"sql":{}}},"execution":{"taskSupport":"forbidden"}},{"name":"insert_rows","description":"Adds rows to a table you may see. Pass rows: 1–100 objects, each mapping column names to values. Pass request_text: the Staff member's request in their own words; schema and table, as list_tables gives them. Values are JSON strings, numbers, booleans or null; send a whole number beyond 2^53-1, or a number with more than 15 significant digits, as a string. All rows change together or none do. Nothing can be undone.","inputSchema":{"$schema":"http://json-schema.org/draft-07/schema#","type":"object","properties":{"request_text":{},"schema":{},"table":{},"rows":{}}},"execution":{"taskSupport":"forbidden"}},{"name":"update_rows","description":"Changes rows found by their key, the columns list_tables marks \"key\": true. Pass rows: 1–100 objects {key, set}, where key maps every key column to its value and set maps the columns to change to their new values. Pass request_text: the Staff member's request in their own words; schema and table, as list_tables gives them. Values are JSON strings, numbers, booleans or null; send a whole number beyond 2^53-1, or a number with more than 15 significant digits, as a string. All rows change together or none do. Nothing can be undone.","inputSchema":{"$schema":"http://json-schema.org/draft-07/schema#","type":"object","properties":{"request_text":{},"schema":{},"table":{},"rows":{}}},"execution":{"taskSupport":"forbidden"}},{"name":"delete_rows","description":"Deletes rows found by their key, the columns list_tables marks \"key\": true. Pass keys: 1–100 objects, each mapping every key column to its value. Pass request_text: the Staff member's request in their own words; schema and table, as list_tables gives them. Values are JSON strings, numbers, booleans or null; send a whole number beyond 2^53-1, or a number with more than 15 significant digits, as a string. All rows change together or none do. Nothing can be undone.","inputSchema":{"$schema":"http://json-schema.org/draft-07/schema#","type":"object","properties":{"request_text":{},"schema":{},"table":{},"keys":{}}},"execution":{"taskSupport":"forbidden"}}]},"jsonrpc":"2.0","id":1}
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
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference bf0cdab5-d8fe-497f-855b-6b6e10d2b450)"}],"isError":true},"jsonrpc":"2.0","id":6}
```


### hidden table, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.id, t.vis_absent_margin FROM sqlmcp_test.vis_absent_ledger AS t"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference 6ef88a79-6495-4e5d-840a-8b0fa1daf569)"}],"isError":true},"jsonrpc":"2.0","id":7}
```


### hidden sample table

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.salary FROM sqlmcp_test.staff AS t"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference 33be385b-2425-4eab-bff5-048f820f7b02)"}],"isError":true},"jsonrpc":"2.0","id":8}
```


### hidden sample table, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.salary FROM sqlmcp_test.stuff AS t"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference 3a7fe1d7-b7b7-4d35-b851-4eea5ba8864e)"}],"isError":true},"jsonrpc":"2.0","id":9}
```


### table outside the Boundary

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.id FROM sqlmcp_vis_outside.vis_outside_stock AS t"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference 27a4381c-2066-4f18-9754-6d03a63e7088)"}],"isError":true},"jsonrpc":"2.0","id":10}
```


### table outside the Boundary, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.id FROM sqlmcp_vis_missing.vis_missing_stock AS t"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference f8e59c6e-bbb8-451a-b644-d80ede650924)"}],"isError":true},"jsonrpc":"2.0","id":11}
```


### hidden column in the select list

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT c.id, c.email FROM sqlmcp_test.customers AS c WHERE c.id = 1"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference cf475241-cfe1-432f-b0ae-7112e51fe27b)"}],"isError":true},"jsonrpc":"2.0","id":12}
```


### hidden column in the select list, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT c.id, c.e_mal FROM sqlmcp_test.customers AS c WHERE c.id = 1"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference e64a96fa-724c-43a4-9059-f08d1c4a182d)"}],"isError":true},"jsonrpc":"2.0","id":13}
```


### hidden column in WHERE

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT c.id FROM sqlmcp_test.customers AS c WHERE c.email IS NULL"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference dec390f8-2a00-452e-add1-29a04ab6c589)"}],"isError":true},"jsonrpc":"2.0","id":14}
```


### hidden column in WHERE, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT c.id FROM sqlmcp_test.customers AS c WHERE c.e_mal IS NULL"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference ff7d77cd-cce6-4885-9455-6e924859e2d9)"}],"isError":true},"jsonrpc":"2.0","id":15}
```


### hidden column in ORDER BY

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT c.id FROM sqlmcp_test.customers AS c ORDER BY c.email"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference e8c87ee6-bce9-4df7-b973-0cc6f252dabb)"}],"isError":true},"jsonrpc":"2.0","id":16}
```


### hidden column in ORDER BY, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT c.id FROM sqlmcp_test.customers AS c ORDER BY c.e_mal"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference da5620ca-5a18-4f82-be79-02931cd2177b)"}],"isError":true},"jsonrpc":"2.0","id":17}
```


### hidden column in a subquery

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT r.id FROM sqlmcp_test.regions AS r WHERE EXISTS (SELECT c.id FROM sqlmcp_test.customers AS c WHERE c.region_id = r.id AND c.email IS NOT NULL)"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference bdacd214-9b52-4e65-bc06-147378f83a3e)"}],"isError":true},"jsonrpc":"2.0","id":18}
```


### hidden column in a subquery, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT r.id FROM sqlmcp_test.regions AS r WHERE EXISTS (SELECT c.id FROM sqlmcp_test.customers AS c WHERE c.region_id = r.id AND c.e_mal IS NOT NULL)"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference 9486bb57-f34f-40b0-aafb-15d170d448dd)"}],"isError":true},"jsonrpc":"2.0","id":19}
```


### visible table joined to a hidden one

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT r.id FROM sqlmcp_test.regions AS r JOIN sqlmcp_test.vis_hidden_ledger AS t ON t.id = r.id"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference 7ea39d12-b03c-4975-8b0c-49ae7e4a820a)"}],"isError":true},"jsonrpc":"2.0","id":20}
```


### visible table joined to a hidden one, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT r.id FROM sqlmcp_test.regions AS r JOIN sqlmcp_test.vis_absent_ledger AS t ON t.id = r.id"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference 0959d781-d9ff-4e48-af59-8cc50928b69e)"}],"isError":true},"jsonrpc":"2.0","id":21}
```


### write to a hidden table

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"DELETE FROM sqlmcp_test.vis_hidden_ledger"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it must be exactly one SELECT, which only reads. (reference e5547458-86cd-4d84-983d-5638da4835ac)"}],"isError":true},"jsonrpc":"2.0","id":22}
```


### write to a hidden table, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"DELETE FROM sqlmcp_test.vis_absent_ledger"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it must be exactly one SELECT, which only reads. (reference 173328de-1d7e-4bb5-ad64-4444e9d791fa)"}],"isError":true},"jsonrpc":"2.0","id":23}
```


### two statements, the second over a hidden table

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT r.id FROM sqlmcp_test.regions AS r; SELECT t.id FROM sqlmcp_test.vis_hidden_ledger AS t"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it must be exactly one SELECT, which only reads. (reference 139d380d-c2b4-4d6d-a460-a7c4fd14036e)"}],"isError":true},"jsonrpc":"2.0","id":24}
```


### two statements, the second over a hidden table, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT r.id FROM sqlmcp_test.regions AS r; SELECT t.id FROM sqlmcp_test.vis_absent_ledger AS t"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it must be exactly one SELECT, which only reads. (reference 36003956-19a1-4ed3-8cd2-984fa508b362)"}],"isError":true},"jsonrpc":"2.0","id":25}
```


### unparsable text naming a hidden table

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.id FRM sqlmcp_test.vis_hidden_ledger AS t WHERE ("}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it is not valid PostgreSQL. (reference 6ad21150-11b7-48c3-9fb4-581a564de09a)"}],"isError":true},"jsonrpc":"2.0","id":26}
```


### unparsable text naming a hidden table, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.id FRM sqlmcp_test.vis_absent_ledger AS t WHERE ("}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it is not valid PostgreSQL. (reference bccaa6ea-a453-4db0-b635-b2355c1d9c60)"}],"isError":true},"jsonrpc":"2.0","id":27}
```


### insert_rows: hidden table

Sent to `insert_rows`:

```
{"request_text":"What data can I see?","schema":"sqlmcp_test","table":"vis_hidden_ledger","rows":[{"id":900,"vis_hidden_margin":1}]}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The request was not accepted: it names a table or column that is not available to you. Use list_tables to see what you may change. (reference 4b8a2589-c39d-462d-a442-7324d85a9c02)"}],"isError":true},"jsonrpc":"2.0","id":28}
```


### insert_rows: hidden table, missing twin

Sent to `insert_rows`:

```
{"request_text":"What data can I see?","schema":"sqlmcp_test","table":"vis_absent_ledger","rows":[{"id":900,"vis_absent_margin":1}]}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The request was not accepted: it names a table or column that is not available to you. Use list_tables to see what you may change. (reference 8fd8fcda-2906-409d-9e5f-873c42b50f0d)"}],"isError":true},"jsonrpc":"2.0","id":29}
```


### insert_rows: table outside the Boundary

Sent to `insert_rows`:

```
{"request_text":"What data can I see?","schema":"sqlmcp_vis_outside","table":"vis_outside_stock","rows":[{"id":900,"quantity":1}]}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The request was not accepted: it names a table or column that is not available to you. Use list_tables to see what you may change. (reference 41094671-bc66-4e5c-903c-62c9b03e2f01)"}],"isError":true},"jsonrpc":"2.0","id":30}
```


### insert_rows: table outside the Boundary, missing twin

Sent to `insert_rows`:

```
{"request_text":"What data can I see?","schema":"sqlmcp_vis_missing","table":"vis_missing_stock","rows":[{"id":900,"quantity":1}]}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The request was not accepted: it names a table or column that is not available to you. Use list_tables to see what you may change. (reference 21f1bf91-5484-413d-bf5c-d539c1d49fe2)"}],"isError":true},"jsonrpc":"2.0","id":31}
```


### insert_rows: hidden column

Sent to `insert_rows`:

```
{"request_text":"What data can I see?","schema":"sqlmcp_test","table":"customers","rows":[{"id":900,"email":1}]}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The request was not accepted: it names a table or column that is not available to you. Use list_tables to see what you may change. (reference 7f3aeebe-b183-4286-8570-bed12d5cb585)"}],"isError":true},"jsonrpc":"2.0","id":32}
```


### insert_rows: hidden column, missing twin

Sent to `insert_rows`:

```
{"request_text":"What data can I see?","schema":"sqlmcp_test","table":"customers","rows":[{"id":900,"e_mal":1}]}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The request was not accepted: it names a table or column that is not available to you. Use list_tables to see what you may change. (reference 1944381a-fe04-4aa6-979b-4a86b630f918)"}],"isError":true},"jsonrpc":"2.0","id":33}
```


### update_rows: hidden table

Sent to `update_rows`:

```
{"request_text":"What data can I see?","schema":"sqlmcp_test","table":"vis_hidden_ledger","rows":[{"key":{"id":900},"set":{"vis_hidden_margin":1}}]}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The request was not accepted: it names a table or column that is not available to you. Use list_tables to see what you may change. (reference 389b4909-faa1-4880-97e2-d7ff8f6c5892)"}],"isError":true},"jsonrpc":"2.0","id":34}
```


### update_rows: hidden table, missing twin

Sent to `update_rows`:

```
{"request_text":"What data can I see?","schema":"sqlmcp_test","table":"vis_absent_ledger","rows":[{"key":{"id":900},"set":{"vis_absent_margin":1}}]}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The request was not accepted: it names a table or column that is not available to you. Use list_tables to see what you may change. (reference fd4e6672-004d-4f7a-b951-43d4bc1ee930)"}],"isError":true},"jsonrpc":"2.0","id":35}
```


### update_rows: table outside the Boundary

Sent to `update_rows`:

```
{"request_text":"What data can I see?","schema":"sqlmcp_vis_outside","table":"vis_outside_stock","rows":[{"key":{"id":900},"set":{"quantity":1}}]}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The request was not accepted: it names a table or column that is not available to you. Use list_tables to see what you may change. (reference 3d2bc15a-90ab-4433-95b2-7408fc5922c2)"}],"isError":true},"jsonrpc":"2.0","id":36}
```


### update_rows: table outside the Boundary, missing twin

Sent to `update_rows`:

```
{"request_text":"What data can I see?","schema":"sqlmcp_vis_missing","table":"vis_missing_stock","rows":[{"key":{"id":900},"set":{"quantity":1}}]}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The request was not accepted: it names a table or column that is not available to you. Use list_tables to see what you may change. (reference 40f5486d-8d6f-4c9d-952b-41e922754a0c)"}],"isError":true},"jsonrpc":"2.0","id":37}
```


### update_rows: hidden column

Sent to `update_rows`:

```
{"request_text":"What data can I see?","schema":"sqlmcp_test","table":"customers","rows":[{"key":{"id":900},"set":{"email":1}}]}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The request was not accepted: it names a table or column that is not available to you. Use list_tables to see what you may change. (reference c3cf17fc-9325-47fc-a66f-a3f737005c97)"}],"isError":true},"jsonrpc":"2.0","id":38}
```


### update_rows: hidden column, missing twin

Sent to `update_rows`:

```
{"request_text":"What data can I see?","schema":"sqlmcp_test","table":"customers","rows":[{"key":{"id":900},"set":{"e_mal":1}}]}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The request was not accepted: it names a table or column that is not available to you. Use list_tables to see what you may change. (reference ea5f6d2e-c7b0-431e-861c-af74dda4b1d7)"}],"isError":true},"jsonrpc":"2.0","id":39}
```


### delete_rows: hidden table

Sent to `delete_rows`:

```
{"request_text":"What data can I see?","schema":"sqlmcp_test","table":"vis_hidden_ledger","keys":[{"id":900,"vis_hidden_margin":1}]}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The request was not accepted: it names a table or column that is not available to you. Use list_tables to see what you may change. (reference dabce0fe-184c-4a50-8a62-67267b696995)"}],"isError":true},"jsonrpc":"2.0","id":40}
```


### delete_rows: hidden table, missing twin

Sent to `delete_rows`:

```
{"request_text":"What data can I see?","schema":"sqlmcp_test","table":"vis_absent_ledger","keys":[{"id":900,"vis_absent_margin":1}]}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The request was not accepted: it names a table or column that is not available to you. Use list_tables to see what you may change. (reference 167226f8-a952-4c1d-806d-aa6755b4607f)"}],"isError":true},"jsonrpc":"2.0","id":41}
```


### delete_rows: table outside the Boundary

Sent to `delete_rows`:

```
{"request_text":"What data can I see?","schema":"sqlmcp_vis_outside","table":"vis_outside_stock","keys":[{"id":900,"quantity":1}]}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The request was not accepted: it names a table or column that is not available to you. Use list_tables to see what you may change. (reference 0d69788c-fdc0-48ec-94c0-9186595c8bed)"}],"isError":true},"jsonrpc":"2.0","id":42}
```


### delete_rows: table outside the Boundary, missing twin

Sent to `delete_rows`:

```
{"request_text":"What data can I see?","schema":"sqlmcp_vis_missing","table":"vis_missing_stock","keys":[{"id":900,"quantity":1}]}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The request was not accepted: it names a table or column that is not available to you. Use list_tables to see what you may change. (reference 00dd1670-ee52-4e28-9596-4690987e79c9)"}],"isError":true},"jsonrpc":"2.0","id":43}
```


### delete_rows: hidden column

Sent to `delete_rows`:

```
{"request_text":"What data can I see?","schema":"sqlmcp_test","table":"customers","keys":[{"id":900,"email":1}]}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The request was not accepted: it names a table or column that is not available to you. Use list_tables to see what you may change. (reference 595b58a6-6fd3-4f2e-aa2b-0ae2badb8259)"}],"isError":true},"jsonrpc":"2.0","id":44}
```


### delete_rows: hidden column, missing twin

Sent to `delete_rows`:

```
{"request_text":"What data can I see?","schema":"sqlmcp_test","table":"customers","keys":[{"id":900,"e_mal":1}]}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The request was not accepted: it names a table or column that is not available to you. Use list_tables to see what you may change. (reference c9c31df4-1503-4a02-ac40-905edeadee9e)"}],"isError":true},"jsonrpc":"2.0","id":45}
```


### every column of a table with a hidden one

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT * FROM sqlmcp_test.customers"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: name the columns instead of using *, because not every column of that table can be read. (reference b49e7f13-071a-4adf-9f32-fed37a798256)"}],"isError":true},"jsonrpc":"2.0","id":46}
```


### conversion failure

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT CAST(r.name AS int) AS n FROM sqlmcp_test.regions AS r"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The database could not complete this. (reference bab29973-c73f-464b-830e-f19cf2aee2c0)"}],"isError":true},"jsonrpc":"2.0","id":47}
```


### division by zero

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT r.id / (r.id - r.id) AS n FROM sqlmcp_test.regions AS r"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The database could not complete this. (reference e4806f24-de0a-419f-a692-b89bd300b93d)"}],"isError":true},"jsonrpc":"2.0","id":48}
```


### no request_text

Sent to `list_tables`:

```
{}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The request was not accepted: request_text must be 1–4,000 characters. (reference 15e696b9-4743-4664-8f3b-fc5e00401b32)"}],"isError":true},"jsonrpc":"2.0","id":49}
```


### over-long schema

Sent to `list_tables`:

```
{"request_text":"What data can I see?","schema":"xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The request was not accepted: schema must be 1–128 characters. (reference d9f1b624-e925-4429-9e61-a48099175c5d)"}],"isError":true},"jsonrpc":"2.0","id":50}
```


### empty sql

Sent to `query`:

```
{"request_text":"What data can I see?","sql":""}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The request was not accepted: sql must be a non-empty string. (reference f16d3d84-5d16-4d30-94d4-da774162161c)"}],"isError":true},"jsonrpc":"2.0","id":51}
```


### information_schema

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.table_schema, t.table_name FROM information_schema.tables AS t WHERE t.table_name IN ('vis_hidden_ledger', 'vis_outside_stock', 'staff')"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it uses a clause, function, operator or type that is not supported here. (reference 95d52a8e-e99c-4900-a1cb-5532738f6e61)"}],"isError":true},"jsonrpc":"2.0","id":52}
```


### information_schema columns

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.table_name, t.column_name FROM information_schema.columns AS t WHERE t.table_name IN ('vis_hidden_ledger', 'vis_outside_stock', 'staff')"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it uses a clause, function, operator or type that is not supported here. (reference 19ac1475-4d32-45c5-950d-60320ade0eff)"}],"isError":true},"jsonrpc":"2.0","id":53}
```


### pg_catalog

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.relname FROM pg_catalog.pg_class AS t WHERE t.relname IN ('vis_hidden_ledger', 'vis_outside_stock', 'staff')"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it uses a clause, function, operator or type that is not supported here. (reference ceda5236-e430-4aba-9110-4bfac0cb3e50)"}],"isError":true},"jsonrpc":"2.0","id":54}
```


### name-resolving function

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT to_regclass('sqlmcp_test.vis_hidden_ledger')::text AS n"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it uses a clause, function, operator or type that is not supported here. (reference 27d6996e-8662-480f-bdea-82644311ed4b)"}],"isError":true},"jsonrpc":"2.0","id":55}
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
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference 8405beed-1fb3-4e4b-88f7-e5a05f632cc0)"}],"isError":true},"jsonrpc":"2.0","id":59}
```


### hidden table after the revoke, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.id, t.vis_absent_margin FROM sqlmcp_test.vis_absent_ledger AS t"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference b9ff50a5-cf7f-4504-a670-46153fb6fdcb)"}],"isError":true},"jsonrpc":"2.0","id":60}
```

