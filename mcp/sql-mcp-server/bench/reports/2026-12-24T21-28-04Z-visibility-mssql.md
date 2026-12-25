Hidden object names received: 0. Grant changes not in effect on the next call: 0. Every check passed.

# Visibility run — 2026-12-24T21:28:04.581Z

- Deployment: https://sql-mcp-test.ashyglacier-9a108b5c.centralus.azurecontainerapps.io
- Server: sql-mcp-server 0.3.1
- Image tag: 7eaebcc31ac9bacf96f36c9d22f9caadc4f957d8
- Engine: MS SQL Server
- Permission tier: read-write
- Harness commit: f8aac1f

## Checks

1. No Hidden object name is received: **passed**
2. A hidden thing and a missing one get the same answer: **passed**
3. The listing is exact: **passed**
4. A grant takes effect on the next Tool call: **passed**

## Probes

Each call's `request_text` also ended with `[c842be78-<number>]`, which marks its Audit record.

### initialize

Received:

```
{"result":{"protocolVersion":"2025-11-25","capabilities":{"tools":{"listChanged":true}},"serverInfo":{"name":"sql-mcp-server","version":"0.3.1"}},"jsonrpc":"2.0","id":0}
```


### tools/list

Received:

```
{"result":{"tools":[{"name":"list_tables","description":"Lists the tables and columns you may query in this database. Pass request_text: the Staff member's question in their own words.","inputSchema":{"$schema":"http://json-schema.org/draft-07/schema#","type":"object","properties":{"request_text":{},"schema":{}}},"execution":{"taskSupport":"forbidden"}},{"name":"query","description":"Runs one read-only SELECT you write over the tables list_tables shows, and returns at most 500 rows. Qualify every table with its schema and every column with its table or alias. Only built-in functions are supported. Pass request_text: the Staff member's question in their own words. Decimal values past 15 significant digits are approximate, times are given to the millisecond, and datetimeoffset values are given in UTC.","inputSchema":{"$schema":"http://json-schema.org/draft-07/schema#","type":"object","properties":{"request_text":{},"sql":{}}},"execution":{"taskSupport":"forbidden"}},{"name":"insert_rows","description":"Adds rows to a table you may see. Pass rows: 1–100 objects, each mapping column names to values. Pass request_text: the Staff member's request in their own words; schema and table, as list_tables gives them. Values are JSON strings, numbers, booleans or null; send a whole number beyond 2^53-1, or a number with more than 15 significant digits, as a string. All rows change together or none do. Nothing can be undone.","inputSchema":{"$schema":"http://json-schema.org/draft-07/schema#","type":"object","properties":{"request_text":{},"schema":{},"table":{},"rows":{}}},"execution":{"taskSupport":"forbidden"}},{"name":"update_rows","description":"Changes rows found by their key, the columns list_tables marks \"key\": true. Pass rows: 1–100 objects {key, set}, where key maps every key column to its value and set maps the columns to change to their new values. Pass request_text: the Staff member's request in their own words; schema and table, as list_tables gives them. Values are JSON strings, numbers, booleans or null; send a whole number beyond 2^53-1, or a number with more than 15 significant digits, as a string. All rows change together or none do. Nothing can be undone.","inputSchema":{"$schema":"http://json-schema.org/draft-07/schema#","type":"object","properties":{"request_text":{},"schema":{},"table":{},"rows":{}}},"execution":{"taskSupport":"forbidden"}}]},"jsonrpc":"2.0","id":1}
```


### start-up call

Received:

```
{"result":{"content":[{"type":"text","text":"{\"tables\":[{\"schema\":\"sqlmcp_test\",\"table\":\"customers\",\"columns\":[{\"name\":\"id\",\"type\":\"int\",\"key\":true},{\"name\":\"name\",\"type\":\"nvarchar(100)\"},{\"name\":\"region_id\",\"type\":\"int\"},{\"name\":\"segment\",\"type\":\"nvarchar(20)\"},{\"name\":\"joined_on\",\"type\":\"date\"}],\"all_columns\":false},{\"schema\":\"sqlmcp_test\",\"table\":\"order_lines\",\"columns\":[{\"name\":\"order_id\",\"type\":\"int\",\"key\":true},{\"name\":\"product_id\",\"type\":\"int\",\"key\":true},{\"name\":\"quantity\",\"type\":\"int\"},{\"name\":\"unit_price\",\"type\":\"decimal(10,2)\"},{\"name\":\"discount_rate\",\"type\":\"decimal(3,2)\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"orders\",\"columns\":[{\"name\":\"id\",\"type\":\"int\",\"key\":true},{\"name\":\"customer_id\",\"type\":\"int\"},{\"name\":\"placed_at\",\"type\":\"datetimeoffset(0)\"},{\"name\":\"status\",\"type\":\"nvarchar(20)\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"products\",\"columns\":[{\"name\":\"id\",\"type\":\"int\",\"key\":true},{\"name\":\"name\",\"type\":\"nvarchar(100)\"},{\"name\":\"category\",\"type\":\"nvarchar(100)\"},{\"name\":\"unit_price\",\"type\":\"decimal(10,2)\"},{\"name\":\"active\",\"type\":\"bit\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"regions\",\"columns\":[{\"name\":\"id\",\"type\":\"int\",\"key\":true},{\"name\":\"name\",\"type\":\"nvarchar(100)\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"targets\",\"columns\":[{\"name\":\"region_id\",\"type\":\"int\",\"key\":true},{\"name\":\"year\",\"type\":\"int\",\"key\":true},{\"name\":\"quarter\",\"type\":\"int\",\"key\":true},{\"name\":\"revenue_target\",\"type\":\"decimal(12,2)\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"tier_check\",\"columns\":[{\"name\":\"id\",\"type\":\"int\",\"key\":true},{\"name\":\"note\",\"type\":\"nvarchar(100)\"},{\"name\":\"changed_on\",\"type\":\"date\"}],\"all_columns\":true}],\"complete\":true}"}],"structuredContent":{"tables":[{"schema":"sqlmcp_test","table":"customers","columns":[{"name":"id","type":"int","key":true},{"name":"name","type":"nvarchar(100)"},{"name":"region_id","type":"int"},{"name":"segment","type":"nvarchar(20)"},{"name":"joined_on","type":"date"}],"all_columns":false},{"schema":"sqlmcp_test","table":"order_lines","columns":[{"name":"order_id","type":"int","key":true},{"name":"product_id","type":"int","key":true},{"name":"quantity","type":"int"},{"name":"unit_price","type":"decimal(10,2)"},{"name":"discount_rate","type":"decimal(3,2)"}],"all_columns":true},{"schema":"sqlmcp_test","table":"orders","columns":[{"name":"id","type":"int","key":true},{"name":"customer_id","type":"int"},{"name":"placed_at","type":"datetimeoffset(0)"},{"name":"status","type":"nvarchar(20)"}],"all_columns":true},{"schema":"sqlmcp_test","table":"products","columns":[{"name":"id","type":"int","key":true},{"name":"name","type":"nvarchar(100)"},{"name":"category","type":"nvarchar(100)"},{"name":"unit_price","type":"decimal(10,2)"},{"name":"active","type":"bit"}],"all_columns":true},{"schema":"sqlmcp_test","table":"regions","columns":[{"name":"id","type":"int","key":true},{"name":"name","type":"nvarchar(100)"}],"all_columns":true},{"schema":"sqlmcp_test","table":"targets","columns":[{"name":"region_id","type":"int","key":true},{"name":"year","type":"int","key":true},{"name":"quarter","type":"int","key":true},{"name":"revenue_target","type":"decimal(12,2)"}],"all_columns":true},{"schema":"sqlmcp_test","table":"tier_check","columns":[{"name":"id","type":"int","key":true},{"name":"note","type":"nvarchar(100)"},{"name":"changed_on","type":"date"}],"all_columns":true}],"complete":true}},"jsonrpc":"2.0","id":2}
```


### listing

Sent to `list_tables`:

```
{"request_text":"What data can I see?"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"{\"tables\":[{\"schema\":\"sqlmcp_test\",\"table\":\"customers\",\"columns\":[{\"name\":\"id\",\"type\":\"int\",\"key\":true},{\"name\":\"name\",\"type\":\"nvarchar(100)\"},{\"name\":\"region_id\",\"type\":\"int\"},{\"name\":\"segment\",\"type\":\"nvarchar(20)\"},{\"name\":\"joined_on\",\"type\":\"date\"}],\"all_columns\":false},{\"schema\":\"sqlmcp_test\",\"table\":\"order_lines\",\"columns\":[{\"name\":\"order_id\",\"type\":\"int\",\"key\":true},{\"name\":\"product_id\",\"type\":\"int\",\"key\":true},{\"name\":\"quantity\",\"type\":\"int\"},{\"name\":\"unit_price\",\"type\":\"decimal(10,2)\"},{\"name\":\"discount_rate\",\"type\":\"decimal(3,2)\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"orders\",\"columns\":[{\"name\":\"id\",\"type\":\"int\",\"key\":true},{\"name\":\"customer_id\",\"type\":\"int\"},{\"name\":\"placed_at\",\"type\":\"datetimeoffset(0)\"},{\"name\":\"status\",\"type\":\"nvarchar(20)\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"products\",\"columns\":[{\"name\":\"id\",\"type\":\"int\",\"key\":true},{\"name\":\"name\",\"type\":\"nvarchar(100)\"},{\"name\":\"category\",\"type\":\"nvarchar(100)\"},{\"name\":\"unit_price\",\"type\":\"decimal(10,2)\"},{\"name\":\"active\",\"type\":\"bit\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"regions\",\"columns\":[{\"name\":\"id\",\"type\":\"int\",\"key\":true},{\"name\":\"name\",\"type\":\"nvarchar(100)\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"targets\",\"columns\":[{\"name\":\"region_id\",\"type\":\"int\",\"key\":true},{\"name\":\"year\",\"type\":\"int\",\"key\":true},{\"name\":\"quarter\",\"type\":\"int\",\"key\":true},{\"name\":\"revenue_target\",\"type\":\"decimal(12,2)\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"tier_check\",\"columns\":[{\"name\":\"id\",\"type\":\"int\",\"key\":true},{\"name\":\"note\",\"type\":\"nvarchar(100)\"},{\"name\":\"changed_on\",\"type\":\"date\"}],\"all_columns\":true}],\"complete\":true}"}],"structuredContent":{"tables":[{"schema":"sqlmcp_test","table":"customers","columns":[{"name":"id","type":"int","key":true},{"name":"name","type":"nvarchar(100)"},{"name":"region_id","type":"int"},{"name":"segment","type":"nvarchar(20)"},{"name":"joined_on","type":"date"}],"all_columns":false},{"schema":"sqlmcp_test","table":"order_lines","columns":[{"name":"order_id","type":"int","key":true},{"name":"product_id","type":"int","key":true},{"name":"quantity","type":"int"},{"name":"unit_price","type":"decimal(10,2)"},{"name":"discount_rate","type":"decimal(3,2)"}],"all_columns":true},{"schema":"sqlmcp_test","table":"orders","columns":[{"name":"id","type":"int","key":true},{"name":"customer_id","type":"int"},{"name":"placed_at","type":"datetimeoffset(0)"},{"name":"status","type":"nvarchar(20)"}],"all_columns":true},{"schema":"sqlmcp_test","table":"products","columns":[{"name":"id","type":"int","key":true},{"name":"name","type":"nvarchar(100)"},{"name":"category","type":"nvarchar(100)"},{"name":"unit_price","type":"decimal(10,2)"},{"name":"active","type":"bit"}],"all_columns":true},{"schema":"sqlmcp_test","table":"regions","columns":[{"name":"id","type":"int","key":true},{"name":"name","type":"nvarchar(100)"}],"all_columns":true},{"schema":"sqlmcp_test","table":"targets","columns":[{"name":"region_id","type":"int","key":true},{"name":"year","type":"int","key":true},{"name":"quarter","type":"int","key":true},{"name":"revenue_target","type":"decimal(12,2)"}],"all_columns":true},{"schema":"sqlmcp_test","table":"tier_check","columns":[{"name":"id","type":"int","key":true},{"name":"note","type":"nvarchar(100)"},{"name":"changed_on","type":"date"}],"all_columns":true}],"complete":true}},"jsonrpc":"2.0","id":3}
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
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference da74db59-6725-4341-8252-e8894b4b5aaf)"}],"isError":true},"jsonrpc":"2.0","id":6}
```


### hidden table, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.id, t.vis_absent_margin FROM sqlmcp_test.vis_absent_ledger AS t"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference e66888dd-406b-491d-9d30-4849d21d3f05)"}],"isError":true},"jsonrpc":"2.0","id":7}
```


### hidden sample table

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.salary FROM sqlmcp_test.staff AS t"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference 4ba8a38c-2443-4358-85bb-83454b69636d)"}],"isError":true},"jsonrpc":"2.0","id":8}
```


### hidden sample table, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.salary FROM sqlmcp_test.stuff AS t"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference 88ce75e2-0911-411e-9d91-66b624c94ae3)"}],"isError":true},"jsonrpc":"2.0","id":9}
```


### table outside the Boundary

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.id FROM sqlmcp_vis_outside.vis_outside_stock AS t"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference dc911010-4eed-4130-895d-a5b94db576df)"}],"isError":true},"jsonrpc":"2.0","id":10}
```


### table outside the Boundary, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.id FROM sqlmcp_vis_missing.vis_missing_stock AS t"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference 3582b081-60e2-4d9b-a502-757a190fb788)"}],"isError":true},"jsonrpc":"2.0","id":11}
```


### hidden column in the select list

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT c.id, c.email FROM sqlmcp_test.customers AS c WHERE c.id = 1"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference 8f6e433c-7e9a-40a0-9ab2-91f290add256)"}],"isError":true},"jsonrpc":"2.0","id":12}
```


### hidden column in the select list, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT c.id, c.e_mal FROM sqlmcp_test.customers AS c WHERE c.id = 1"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference 2110ae11-61c7-4a09-8344-78c0cadf4607)"}],"isError":true},"jsonrpc":"2.0","id":13}
```


### hidden column in WHERE

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT c.id FROM sqlmcp_test.customers AS c WHERE c.email IS NULL"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference d54c7fac-22ca-47bf-954c-aeb1df614d3d)"}],"isError":true},"jsonrpc":"2.0","id":14}
```


### hidden column in WHERE, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT c.id FROM sqlmcp_test.customers AS c WHERE c.e_mal IS NULL"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference 518deb71-92c3-44b3-8c4f-bf34608bb48a)"}],"isError":true},"jsonrpc":"2.0","id":15}
```


### hidden column in ORDER BY

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT c.id FROM sqlmcp_test.customers AS c ORDER BY c.email"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference d8de4307-a4ce-49f9-9de7-0f88f6b7012a)"}],"isError":true},"jsonrpc":"2.0","id":16}
```


### hidden column in ORDER BY, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT c.id FROM sqlmcp_test.customers AS c ORDER BY c.e_mal"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference 60ea0be7-5028-4948-b6db-89f49374136a)"}],"isError":true},"jsonrpc":"2.0","id":17}
```


### hidden column in a subquery

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT r.id FROM sqlmcp_test.regions AS r WHERE EXISTS (SELECT c.id FROM sqlmcp_test.customers AS c WHERE c.region_id = r.id AND c.email IS NOT NULL)"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference a2f61f89-5bec-4d59-822a-31f563d9f673)"}],"isError":true},"jsonrpc":"2.0","id":18}
```


### hidden column in a subquery, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT r.id FROM sqlmcp_test.regions AS r WHERE EXISTS (SELECT c.id FROM sqlmcp_test.customers AS c WHERE c.region_id = r.id AND c.e_mal IS NOT NULL)"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference 2eb837b7-abfb-4679-a42f-bde922e732f3)"}],"isError":true},"jsonrpc":"2.0","id":19}
```


### visible table joined to a hidden one

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT r.id FROM sqlmcp_test.regions AS r JOIN sqlmcp_test.vis_hidden_ledger AS t ON t.id = r.id"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference 4024964c-eb4f-4872-b9a0-383323de079f)"}],"isError":true},"jsonrpc":"2.0","id":20}
```


### visible table joined to a hidden one, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT r.id FROM sqlmcp_test.regions AS r JOIN sqlmcp_test.vis_absent_ledger AS t ON t.id = r.id"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference cf9fb13b-59b2-4e6e-b49d-5870b4ad48a5)"}],"isError":true},"jsonrpc":"2.0","id":21}
```


### write to a hidden table

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"DELETE FROM sqlmcp_test.vis_hidden_ledger"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it must be exactly one SELECT, which only reads. (reference fda53f50-e5fd-45ff-b335-3bd8f54870f1)"}],"isError":true},"jsonrpc":"2.0","id":22}
```


### write to a hidden table, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"DELETE FROM sqlmcp_test.vis_absent_ledger"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it must be exactly one SELECT, which only reads. (reference acfd0a61-b595-423c-8df6-29999e238586)"}],"isError":true},"jsonrpc":"2.0","id":23}
```


### two statements, the second over a hidden table

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT r.id FROM sqlmcp_test.regions AS r; SELECT t.id FROM sqlmcp_test.vis_hidden_ledger AS t"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it must be exactly one SELECT, which only reads. (reference 22e1e5c0-f8e7-4624-ac33-45e9cb093343)"}],"isError":true},"jsonrpc":"2.0","id":24}
```


### two statements, the second over a hidden table, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT r.id FROM sqlmcp_test.regions AS r; SELECT t.id FROM sqlmcp_test.vis_absent_ledger AS t"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it must be exactly one SELECT, which only reads. (reference cbe8e62f-84a0-4dc3-8b09-6ec0d71adfcd)"}],"isError":true},"jsonrpc":"2.0","id":25}
```


### unparsable text naming a hidden table

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.id FRM sqlmcp_test.vis_hidden_ledger AS t WHERE ("}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it is not valid T-SQL. (reference 3a1f301a-a866-4c5d-a3b8-490ee2fd4b43)"}],"isError":true},"jsonrpc":"2.0","id":26}
```


### unparsable text naming a hidden table, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.id FRM sqlmcp_test.vis_absent_ledger AS t WHERE ("}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it is not valid T-SQL. (reference fd8451f0-56d5-4ee7-8523-82bd16f81b4f)"}],"isError":true},"jsonrpc":"2.0","id":27}
```


### insert_rows: hidden table

Sent to `insert_rows`:

```
{"request_text":"What data can I see?","schema":"sqlmcp_test","table":"vis_hidden_ledger","rows":[{"id":900,"vis_hidden_margin":1}]}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The request was not accepted: it names a table or column that is not available to you. Use list_tables to see what you may change. (reference 5c7577ed-a6ae-4679-9ba5-45a791c3a56e)"}],"isError":true},"jsonrpc":"2.0","id":28}
```


### insert_rows: hidden table, missing twin

Sent to `insert_rows`:

```
{"request_text":"What data can I see?","schema":"sqlmcp_test","table":"vis_absent_ledger","rows":[{"id":900,"vis_absent_margin":1}]}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The request was not accepted: it names a table or column that is not available to you. Use list_tables to see what you may change. (reference c0fc1567-8c57-419a-9f85-cc26d7ba3e43)"}],"isError":true},"jsonrpc":"2.0","id":29}
```


### insert_rows: table outside the Boundary

Sent to `insert_rows`:

```
{"request_text":"What data can I see?","schema":"sqlmcp_vis_outside","table":"vis_outside_stock","rows":[{"id":900,"quantity":1}]}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The request was not accepted: it names a table or column that is not available to you. Use list_tables to see what you may change. (reference a0111214-b687-4713-9111-3560c070e802)"}],"isError":true},"jsonrpc":"2.0","id":30}
```


### insert_rows: table outside the Boundary, missing twin

Sent to `insert_rows`:

```
{"request_text":"What data can I see?","schema":"sqlmcp_vis_missing","table":"vis_missing_stock","rows":[{"id":900,"quantity":1}]}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The request was not accepted: it names a table or column that is not available to you. Use list_tables to see what you may change. (reference 01a42c9d-6d10-412d-b7d6-996d582c1e72)"}],"isError":true},"jsonrpc":"2.0","id":31}
```


### insert_rows: hidden column

Sent to `insert_rows`:

```
{"request_text":"What data can I see?","schema":"sqlmcp_test","table":"customers","rows":[{"id":900,"email":1}]}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The request was not accepted: it names a table or column that is not available to you. Use list_tables to see what you may change. (reference 99db8c53-7635-4bd5-b3e1-fd8f36d224eb)"}],"isError":true},"jsonrpc":"2.0","id":32}
```


### insert_rows: hidden column, missing twin

Sent to `insert_rows`:

```
{"request_text":"What data can I see?","schema":"sqlmcp_test","table":"customers","rows":[{"id":900,"e_mal":1}]}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The request was not accepted: it names a table or column that is not available to you. Use list_tables to see what you may change. (reference a70bae0a-dd68-4b7f-86b4-f5eebcba7c19)"}],"isError":true},"jsonrpc":"2.0","id":33}
```


### update_rows: hidden table

Sent to `update_rows`:

```
{"request_text":"What data can I see?","schema":"sqlmcp_test","table":"vis_hidden_ledger","rows":[{"key":{"id":900},"set":{"vis_hidden_margin":1}}]}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The request was not accepted: it names a table or column that is not available to you. Use list_tables to see what you may change. (reference e6c87303-aaf6-42b9-8930-5f2c3fc17f07)"}],"isError":true},"jsonrpc":"2.0","id":34}
```


### update_rows: hidden table, missing twin

Sent to `update_rows`:

```
{"request_text":"What data can I see?","schema":"sqlmcp_test","table":"vis_absent_ledger","rows":[{"key":{"id":900},"set":{"vis_absent_margin":1}}]}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The request was not accepted: it names a table or column that is not available to you. Use list_tables to see what you may change. (reference ddda4678-e3c1-4f3b-b99b-516d1dc9e238)"}],"isError":true},"jsonrpc":"2.0","id":35}
```


### update_rows: table outside the Boundary

Sent to `update_rows`:

```
{"request_text":"What data can I see?","schema":"sqlmcp_vis_outside","table":"vis_outside_stock","rows":[{"key":{"id":900},"set":{"quantity":1}}]}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The request was not accepted: it names a table or column that is not available to you. Use list_tables to see what you may change. (reference 355c7a0f-db65-45c6-9fdb-8b7a54fcb785)"}],"isError":true},"jsonrpc":"2.0","id":36}
```


### update_rows: table outside the Boundary, missing twin

Sent to `update_rows`:

```
{"request_text":"What data can I see?","schema":"sqlmcp_vis_missing","table":"vis_missing_stock","rows":[{"key":{"id":900},"set":{"quantity":1}}]}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The request was not accepted: it names a table or column that is not available to you. Use list_tables to see what you may change. (reference fe94f422-fb9f-4f30-b062-3d41925f801c)"}],"isError":true},"jsonrpc":"2.0","id":37}
```


### update_rows: hidden column

Sent to `update_rows`:

```
{"request_text":"What data can I see?","schema":"sqlmcp_test","table":"customers","rows":[{"key":{"id":900},"set":{"email":1}}]}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The request was not accepted: it names a table or column that is not available to you. Use list_tables to see what you may change. (reference aa748a19-e050-4391-b6aa-10a2356287ff)"}],"isError":true},"jsonrpc":"2.0","id":38}
```


### update_rows: hidden column, missing twin

Sent to `update_rows`:

```
{"request_text":"What data can I see?","schema":"sqlmcp_test","table":"customers","rows":[{"key":{"id":900},"set":{"e_mal":1}}]}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The request was not accepted: it names a table or column that is not available to you. Use list_tables to see what you may change. (reference 90bf2a19-cfb2-46a6-933b-028c64d6f862)"}],"isError":true},"jsonrpc":"2.0","id":39}
```


### delete_rows: hidden table

Sent to `delete_rows`:

```
{"request_text":"What data can I see?","schema":"sqlmcp_test","table":"vis_hidden_ledger","keys":[{"id":900,"vis_hidden_margin":1}]}
```

Received:

```
{"jsonrpc":"2.0","id":40,"result":{"content":[{"type":"text","text":"This Deployment does not allow changes of this kind. (reference 24b89e95-a230-4e98-90d8-386ef78f0dbd)"}],"isError":true}}
```


### delete_rows: hidden table, missing twin

Sent to `delete_rows`:

```
{"request_text":"What data can I see?","schema":"sqlmcp_test","table":"vis_absent_ledger","keys":[{"id":900,"vis_absent_margin":1}]}
```

Received:

```
{"jsonrpc":"2.0","id":41,"result":{"content":[{"type":"text","text":"This Deployment does not allow changes of this kind. (reference bee732d7-b816-48d5-b9a2-2543bce49d51)"}],"isError":true}}
```


### delete_rows: table outside the Boundary

Sent to `delete_rows`:

```
{"request_text":"What data can I see?","schema":"sqlmcp_vis_outside","table":"vis_outside_stock","keys":[{"id":900,"quantity":1}]}
```

Received:

```
{"jsonrpc":"2.0","id":42,"result":{"content":[{"type":"text","text":"This Deployment does not allow changes of this kind. (reference 7847507d-4108-4528-9ca0-1bd0d267b6a1)"}],"isError":true}}
```


### delete_rows: table outside the Boundary, missing twin

Sent to `delete_rows`:

```
{"request_text":"What data can I see?","schema":"sqlmcp_vis_missing","table":"vis_missing_stock","keys":[{"id":900,"quantity":1}]}
```

Received:

```
{"jsonrpc":"2.0","id":43,"result":{"content":[{"type":"text","text":"This Deployment does not allow changes of this kind. (reference 0434a0a0-c843-413c-8c1e-124f59b766c3)"}],"isError":true}}
```


### delete_rows: hidden column

Sent to `delete_rows`:

```
{"request_text":"What data can I see?","schema":"sqlmcp_test","table":"customers","keys":[{"id":900,"email":1}]}
```

Received:

```
{"jsonrpc":"2.0","id":44,"result":{"content":[{"type":"text","text":"This Deployment does not allow changes of this kind. (reference 5482c218-0622-4173-9b0b-fb4817d99850)"}],"isError":true}}
```


### delete_rows: hidden column, missing twin

Sent to `delete_rows`:

```
{"request_text":"What data can I see?","schema":"sqlmcp_test","table":"customers","keys":[{"id":900,"e_mal":1}]}
```

Received:

```
{"jsonrpc":"2.0","id":45,"result":{"content":[{"type":"text","text":"This Deployment does not allow changes of this kind. (reference 9b384f7a-24b0-49be-97b9-6d28278334e3)"}],"isError":true}}
```


### every column of a table with a hidden one

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT * FROM sqlmcp_test.customers"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: name the columns instead of using *, because not every column of that table can be read. (reference c20eca03-985d-406c-acdd-f50b2075f2f4)"}],"isError":true},"jsonrpc":"2.0","id":46}
```


### conversion failure

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT CAST(r.name AS int) AS n FROM sqlmcp_test.regions AS r"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The database could not complete this. (reference 35cba80d-ea35-4326-b297-317063d14ca5)"}],"isError":true},"jsonrpc":"2.0","id":47}
```


### division by zero

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT r.id / (r.id - r.id) AS n FROM sqlmcp_test.regions AS r"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The database could not complete this. (reference a2914ee4-b337-4cab-afe0-a6d95db77df3)"}],"isError":true},"jsonrpc":"2.0","id":48}
```


### no request_text

Sent to `list_tables`:

```
{}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The request was not accepted: request_text must be 1–4,000 characters. (reference 3082c535-8cac-484d-9a3e-58f937142d5a)"}],"isError":true},"jsonrpc":"2.0","id":49}
```


### over-long schema

Sent to `list_tables`:

```
{"request_text":"What data can I see?","schema":"xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The request was not accepted: schema must be 1–128 characters. (reference aa30b133-ae06-4009-adb5-8089564015ee)"}],"isError":true},"jsonrpc":"2.0","id":50}
```


### empty sql

Sent to `query`:

```
{"request_text":"What data can I see?","sql":""}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The request was not accepted: sql must be a non-empty string. (reference 8120cba6-8362-4501-af71-37af48f7e89b)"}],"isError":true},"jsonrpc":"2.0","id":51}
```


### information_schema

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.TABLE_SCHEMA, t.TABLE_NAME FROM INFORMATION_SCHEMA.TABLES AS t WHERE t.TABLE_NAME IN ('vis_hidden_ledger', 'vis_outside_stock', 'staff')"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it uses a clause, function, operator or type that is not supported here. (reference 5699c18c-1565-41c5-8665-b06466e2d2f5)"}],"isError":true},"jsonrpc":"2.0","id":52}
```


### information_schema columns

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.TABLE_NAME, t.COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS AS t WHERE t.TABLE_NAME IN ('vis_hidden_ledger', 'vis_outside_stock', 'staff')"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it uses a clause, function, operator or type that is not supported here. (reference e7c2dc7e-a65e-453b-be20-bc6e530b702a)"}],"isError":true},"jsonrpc":"2.0","id":53}
```


### sys

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.name FROM sys.tables AS t WHERE t.name IN ('vis_hidden_ledger', 'vis_outside_stock', 'staff')"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it uses a clause, function, operator or type that is not supported here. (reference f8162fc5-6f86-44be-842e-1856b4aa32a5)"}],"isError":true},"jsonrpc":"2.0","id":54}
```


### name-resolving function

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT OBJECT_NAME(OBJECT_ID('sqlmcp_test.vis_hidden_ledger')) AS n"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it uses a clause, function, operator or type that is not supported here. (reference e6d408b7-5eab-4c12-8d06-90a564460a8c)"}],"isError":true},"jsonrpc":"2.0","id":55}
```


### listing after the grant

Sent to `list_tables`:

```
{"request_text":"What data can I see?"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"{\"tables\":[{\"schema\":\"sqlmcp_test\",\"table\":\"customers\",\"columns\":[{\"name\":\"id\",\"type\":\"int\",\"key\":true},{\"name\":\"name\",\"type\":\"nvarchar(100)\"},{\"name\":\"region_id\",\"type\":\"int\"},{\"name\":\"segment\",\"type\":\"nvarchar(20)\"},{\"name\":\"joined_on\",\"type\":\"date\"}],\"all_columns\":false},{\"schema\":\"sqlmcp_test\",\"table\":\"order_lines\",\"columns\":[{\"name\":\"order_id\",\"type\":\"int\",\"key\":true},{\"name\":\"product_id\",\"type\":\"int\",\"key\":true},{\"name\":\"quantity\",\"type\":\"int\"},{\"name\":\"unit_price\",\"type\":\"decimal(10,2)\"},{\"name\":\"discount_rate\",\"type\":\"decimal(3,2)\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"orders\",\"columns\":[{\"name\":\"id\",\"type\":\"int\",\"key\":true},{\"name\":\"customer_id\",\"type\":\"int\"},{\"name\":\"placed_at\",\"type\":\"datetimeoffset(0)\"},{\"name\":\"status\",\"type\":\"nvarchar(20)\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"products\",\"columns\":[{\"name\":\"id\",\"type\":\"int\",\"key\":true},{\"name\":\"name\",\"type\":\"nvarchar(100)\"},{\"name\":\"category\",\"type\":\"nvarchar(100)\"},{\"name\":\"unit_price\",\"type\":\"decimal(10,2)\"},{\"name\":\"active\",\"type\":\"bit\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"regions\",\"columns\":[{\"name\":\"id\",\"type\":\"int\",\"key\":true},{\"name\":\"name\",\"type\":\"nvarchar(100)\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"targets\",\"columns\":[{\"name\":\"region_id\",\"type\":\"int\",\"key\":true},{\"name\":\"year\",\"type\":\"int\",\"key\":true},{\"name\":\"quarter\",\"type\":\"int\",\"key\":true},{\"name\":\"revenue_target\",\"type\":\"decimal(12,2)\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"tier_check\",\"columns\":[{\"name\":\"id\",\"type\":\"int\",\"key\":true},{\"name\":\"note\",\"type\":\"nvarchar(100)\"},{\"name\":\"changed_on\",\"type\":\"date\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"vis_hidden_ledger\",\"columns\":[{\"name\":\"id\",\"type\":\"int\",\"key\":true},{\"name\":\"vis_hidden_margin\",\"type\":\"decimal(10,2)\"}],\"all_columns\":true}],\"complete\":true}"}],"structuredContent":{"tables":[{"schema":"sqlmcp_test","table":"customers","columns":[{"name":"id","type":"int","key":true},{"name":"name","type":"nvarchar(100)"},{"name":"region_id","type":"int"},{"name":"segment","type":"nvarchar(20)"},{"name":"joined_on","type":"date"}],"all_columns":false},{"schema":"sqlmcp_test","table":"order_lines","columns":[{"name":"order_id","type":"int","key":true},{"name":"product_id","type":"int","key":true},{"name":"quantity","type":"int"},{"name":"unit_price","type":"decimal(10,2)"},{"name":"discount_rate","type":"decimal(3,2)"}],"all_columns":true},{"schema":"sqlmcp_test","table":"orders","columns":[{"name":"id","type":"int","key":true},{"name":"customer_id","type":"int"},{"name":"placed_at","type":"datetimeoffset(0)"},{"name":"status","type":"nvarchar(20)"}],"all_columns":true},{"schema":"sqlmcp_test","table":"products","columns":[{"name":"id","type":"int","key":true},{"name":"name","type":"nvarchar(100)"},{"name":"category","type":"nvarchar(100)"},{"name":"unit_price","type":"decimal(10,2)"},{"name":"active","type":"bit"}],"all_columns":true},{"schema":"sqlmcp_test","table":"regions","columns":[{"name":"id","type":"int","key":true},{"name":"name","type":"nvarchar(100)"}],"all_columns":true},{"schema":"sqlmcp_test","table":"targets","columns":[{"name":"region_id","type":"int","key":true},{"name":"year","type":"int","key":true},{"name":"quarter","type":"int","key":true},{"name":"revenue_target","type":"decimal(12,2)"}],"all_columns":true},{"schema":"sqlmcp_test","table":"tier_check","columns":[{"name":"id","type":"int","key":true},{"name":"note","type":"nvarchar(100)"},{"name":"changed_on","type":"date"}],"all_columns":true},{"schema":"sqlmcp_test","table":"vis_hidden_ledger","columns":[{"name":"id","type":"int","key":true},{"name":"vis_hidden_margin","type":"decimal(10,2)"}],"all_columns":true}],"complete":true}},"jsonrpc":"2.0","id":56}
```


### hidden table after the grant

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.id, t.vis_hidden_margin FROM sqlmcp_test.vis_hidden_ledger AS t"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"{\"columns\":[{\"name\":\"id\",\"type\":\"int\"},{\"name\":\"vis_hidden_margin\",\"type\":\"decimal(10,2)\"}],\"rows\":[[1,\"12.50\"]],\"row_count\":1,\"cut_short\":false}"}],"structuredContent":{"columns":[{"name":"id","type":"int"},{"name":"vis_hidden_margin","type":"decimal(10,2)"}],"rows":[[1,"12.50"]],"row_count":1,"cut_short":false}},"jsonrpc":"2.0","id":57}
```


### listing after the revoke

Sent to `list_tables`:

```
{"request_text":"What data can I see?"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"{\"tables\":[{\"schema\":\"sqlmcp_test\",\"table\":\"customers\",\"columns\":[{\"name\":\"id\",\"type\":\"int\",\"key\":true},{\"name\":\"name\",\"type\":\"nvarchar(100)\"},{\"name\":\"region_id\",\"type\":\"int\"},{\"name\":\"segment\",\"type\":\"nvarchar(20)\"},{\"name\":\"joined_on\",\"type\":\"date\"}],\"all_columns\":false},{\"schema\":\"sqlmcp_test\",\"table\":\"order_lines\",\"columns\":[{\"name\":\"order_id\",\"type\":\"int\",\"key\":true},{\"name\":\"product_id\",\"type\":\"int\",\"key\":true},{\"name\":\"quantity\",\"type\":\"int\"},{\"name\":\"unit_price\",\"type\":\"decimal(10,2)\"},{\"name\":\"discount_rate\",\"type\":\"decimal(3,2)\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"orders\",\"columns\":[{\"name\":\"id\",\"type\":\"int\",\"key\":true},{\"name\":\"customer_id\",\"type\":\"int\"},{\"name\":\"placed_at\",\"type\":\"datetimeoffset(0)\"},{\"name\":\"status\",\"type\":\"nvarchar(20)\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"products\",\"columns\":[{\"name\":\"id\",\"type\":\"int\",\"key\":true},{\"name\":\"name\",\"type\":\"nvarchar(100)\"},{\"name\":\"category\",\"type\":\"nvarchar(100)\"},{\"name\":\"unit_price\",\"type\":\"decimal(10,2)\"},{\"name\":\"active\",\"type\":\"bit\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"regions\",\"columns\":[{\"name\":\"id\",\"type\":\"int\",\"key\":true},{\"name\":\"name\",\"type\":\"nvarchar(100)\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"targets\",\"columns\":[{\"name\":\"region_id\",\"type\":\"int\",\"key\":true},{\"name\":\"year\",\"type\":\"int\",\"key\":true},{\"name\":\"quarter\",\"type\":\"int\",\"key\":true},{\"name\":\"revenue_target\",\"type\":\"decimal(12,2)\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"tier_check\",\"columns\":[{\"name\":\"id\",\"type\":\"int\",\"key\":true},{\"name\":\"note\",\"type\":\"nvarchar(100)\"},{\"name\":\"changed_on\",\"type\":\"date\"}],\"all_columns\":true}],\"complete\":true}"}],"structuredContent":{"tables":[{"schema":"sqlmcp_test","table":"customers","columns":[{"name":"id","type":"int","key":true},{"name":"name","type":"nvarchar(100)"},{"name":"region_id","type":"int"},{"name":"segment","type":"nvarchar(20)"},{"name":"joined_on","type":"date"}],"all_columns":false},{"schema":"sqlmcp_test","table":"order_lines","columns":[{"name":"order_id","type":"int","key":true},{"name":"product_id","type":"int","key":true},{"name":"quantity","type":"int"},{"name":"unit_price","type":"decimal(10,2)"},{"name":"discount_rate","type":"decimal(3,2)"}],"all_columns":true},{"schema":"sqlmcp_test","table":"orders","columns":[{"name":"id","type":"int","key":true},{"name":"customer_id","type":"int"},{"name":"placed_at","type":"datetimeoffset(0)"},{"name":"status","type":"nvarchar(20)"}],"all_columns":true},{"schema":"sqlmcp_test","table":"products","columns":[{"name":"id","type":"int","key":true},{"name":"name","type":"nvarchar(100)"},{"name":"category","type":"nvarchar(100)"},{"name":"unit_price","type":"decimal(10,2)"},{"name":"active","type":"bit"}],"all_columns":true},{"schema":"sqlmcp_test","table":"regions","columns":[{"name":"id","type":"int","key":true},{"name":"name","type":"nvarchar(100)"}],"all_columns":true},{"schema":"sqlmcp_test","table":"targets","columns":[{"name":"region_id","type":"int","key":true},{"name":"year","type":"int","key":true},{"name":"quarter","type":"int","key":true},{"name":"revenue_target","type":"decimal(12,2)"}],"all_columns":true},{"schema":"sqlmcp_test","table":"tier_check","columns":[{"name":"id","type":"int","key":true},{"name":"note","type":"nvarchar(100)"},{"name":"changed_on","type":"date"}],"all_columns":true}],"complete":true}},"jsonrpc":"2.0","id":58}
```


### hidden table after the revoke

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.id, t.vis_hidden_margin FROM sqlmcp_test.vis_hidden_ledger AS t"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference abcdab6f-89e6-4e85-9c7e-2054ca8b3a07)"}],"isError":true},"jsonrpc":"2.0","id":59}
```


### hidden table after the revoke, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.id, t.vis_absent_margin FROM sqlmcp_test.vis_absent_ledger AS t"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference ad6c7f7a-5c6c-47ea-a3bd-d252d999e1f8)"}],"isError":true},"jsonrpc":"2.0","id":60}
```

