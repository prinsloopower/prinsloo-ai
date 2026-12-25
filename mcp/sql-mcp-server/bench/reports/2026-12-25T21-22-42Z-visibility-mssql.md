Hidden object names received: 0. Grant changes not in effect on the next call: 0. Every check passed.

# Visibility run — 2026-12-25T21:22:42.165Z

- Deployment: https://sql-mcp-test.ashyglacier-9a108b5c.centralus.azurecontainerapps.io
- Server: sql-mcp-server 0.3.1
- Image tag: 7eaebcc31ac9bacf96f36c9d22f9caadc4f957d8
- Engine: MS SQL Server
- Permission tier: read-write-delete (or full, which lists the same tools)
- Harness commit: 74fed0e

## Checks

1. No Hidden object name is received: **passed**
2. A hidden thing and a missing one get the same answer: **passed**
3. The listing is exact: **passed**
4. A grant takes effect on the next Tool call: **passed**

## Probes

Each call's `request_text` also ended with `[a980117c-<number>]`, which marks its Audit record.

### initialize

Received:

```
{"result":{"protocolVersion":"2025-11-25","capabilities":{"tools":{"listChanged":true}},"serverInfo":{"name":"sql-mcp-server","version":"0.3.1"}},"jsonrpc":"2.0","id":0}
```


### tools/list

Received:

```
{"result":{"tools":[{"name":"list_tables","description":"Lists the tables and columns you may query in this database. Pass request_text: the Staff member's question in their own words.","inputSchema":{"$schema":"http://json-schema.org/draft-07/schema#","type":"object","properties":{"request_text":{},"schema":{}}},"execution":{"taskSupport":"forbidden"}},{"name":"query","description":"Runs one read-only SELECT you write over the tables list_tables shows, and returns at most 500 rows. Qualify every table with its schema and every column with its table or alias. Only built-in functions are supported. Pass request_text: the Staff member's question in their own words. Decimal values past 15 significant digits are approximate, times are given to the millisecond, and datetimeoffset values are given in UTC.","inputSchema":{"$schema":"http://json-schema.org/draft-07/schema#","type":"object","properties":{"request_text":{},"sql":{}}},"execution":{"taskSupport":"forbidden"}},{"name":"insert_rows","description":"Adds rows to a table you may see. Pass rows: 1–100 objects, each mapping column names to values. Pass request_text: the Staff member's request in their own words; schema and table, as list_tables gives them. Values are JSON strings, numbers, booleans or null; send a whole number beyond 2^53-1, or a number with more than 15 significant digits, as a string. All rows change together or none do. Nothing can be undone.","inputSchema":{"$schema":"http://json-schema.org/draft-07/schema#","type":"object","properties":{"request_text":{},"schema":{},"table":{},"rows":{}}},"execution":{"taskSupport":"forbidden"}},{"name":"update_rows","description":"Changes rows found by their key, the columns list_tables marks \"key\": true. Pass rows: 1–100 objects {key, set}, where key maps every key column to its value and set maps the columns to change to their new values. Pass request_text: the Staff member's request in their own words; schema and table, as list_tables gives them. Values are JSON strings, numbers, booleans or null; send a whole number beyond 2^53-1, or a number with more than 15 significant digits, as a string. All rows change together or none do. Nothing can be undone.","inputSchema":{"$schema":"http://json-schema.org/draft-07/schema#","type":"object","properties":{"request_text":{},"schema":{},"table":{},"rows":{}}},"execution":{"taskSupport":"forbidden"}},{"name":"delete_rows","description":"Deletes rows found by their key, the columns list_tables marks \"key\": true. Pass keys: 1–100 objects, each mapping every key column to its value. Pass request_text: the Staff member's request in their own words; schema and table, as list_tables gives them. Values are JSON strings, numbers, booleans or null; send a whole number beyond 2^53-1, or a number with more than 15 significant digits, as a string. All rows change together or none do. Nothing can be undone.","inputSchema":{"$schema":"http://json-schema.org/draft-07/schema#","type":"object","properties":{"request_text":{},"schema":{},"table":{},"keys":{}}},"execution":{"taskSupport":"forbidden"}}]},"jsonrpc":"2.0","id":1}
```


### start-up call

Received:

```
{"result":{"content":[{"type":"text","text":"The database could not be reached. If it was paused, it may now be waking: wait a minute, then try once more. (reference 17248253-2f2c-4a24-8625-30279da3f774)"}],"isError":true},"jsonrpc":"2.0","id":2}
```


### start-up call

Received:

```
{"result":{"content":[{"type":"text","text":"The database could not be reached. If it was paused, it may now be waking: wait a minute, then try once more. (reference e9371e5c-81cd-49ee-b494-59386334d4ca)"}],"isError":true},"jsonrpc":"2.0","id":3}
```


### start-up call

Received:

```
{"result":{"content":[{"type":"text","text":"The database could not be reached. If it was paused, it may now be waking: wait a minute, then try once more. (reference 23669d28-49c9-44b2-8ca1-0a8c416b839c)"}],"isError":true},"jsonrpc":"2.0","id":4}
```


### start-up call

Received:

```
{"result":{"content":[{"type":"text","text":"The database could not be reached. If it was paused, it may now be waking: wait a minute, then try once more. (reference d0af4ac0-3f3b-478d-ae45-5d09dab87353)"}],"isError":true},"jsonrpc":"2.0","id":5}
```


### start-up call

Received:

```
{"result":{"content":[{"type":"text","text":"{\"tables\":[{\"schema\":\"sqlmcp_test\",\"table\":\"customers\",\"columns\":[{\"name\":\"id\",\"type\":\"int\",\"key\":true},{\"name\":\"name\",\"type\":\"nvarchar(100)\"},{\"name\":\"region_id\",\"type\":\"int\"},{\"name\":\"segment\",\"type\":\"nvarchar(20)\"},{\"name\":\"joined_on\",\"type\":\"date\"}],\"all_columns\":false},{\"schema\":\"sqlmcp_test\",\"table\":\"order_lines\",\"columns\":[{\"name\":\"order_id\",\"type\":\"int\",\"key\":true},{\"name\":\"product_id\",\"type\":\"int\",\"key\":true},{\"name\":\"quantity\",\"type\":\"int\"},{\"name\":\"unit_price\",\"type\":\"decimal(10,2)\"},{\"name\":\"discount_rate\",\"type\":\"decimal(3,2)\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"orders\",\"columns\":[{\"name\":\"id\",\"type\":\"int\",\"key\":true},{\"name\":\"customer_id\",\"type\":\"int\"},{\"name\":\"placed_at\",\"type\":\"datetimeoffset(0)\"},{\"name\":\"status\",\"type\":\"nvarchar(20)\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"products\",\"columns\":[{\"name\":\"id\",\"type\":\"int\",\"key\":true},{\"name\":\"name\",\"type\":\"nvarchar(100)\"},{\"name\":\"category\",\"type\":\"nvarchar(100)\"},{\"name\":\"unit_price\",\"type\":\"decimal(10,2)\"},{\"name\":\"active\",\"type\":\"bit\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"regions\",\"columns\":[{\"name\":\"id\",\"type\":\"int\",\"key\":true},{\"name\":\"name\",\"type\":\"nvarchar(100)\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"targets\",\"columns\":[{\"name\":\"region_id\",\"type\":\"int\",\"key\":true},{\"name\":\"year\",\"type\":\"int\",\"key\":true},{\"name\":\"quarter\",\"type\":\"int\",\"key\":true},{\"name\":\"revenue_target\",\"type\":\"decimal(12,2)\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"tier_check\",\"columns\":[{\"name\":\"id\",\"type\":\"int\",\"key\":true},{\"name\":\"note\",\"type\":\"nvarchar(100)\"},{\"name\":\"changed_on\",\"type\":\"date\"}],\"all_columns\":true}],\"complete\":true}"}],"structuredContent":{"tables":[{"schema":"sqlmcp_test","table":"customers","columns":[{"name":"id","type":"int","key":true},{"name":"name","type":"nvarchar(100)"},{"name":"region_id","type":"int"},{"name":"segment","type":"nvarchar(20)"},{"name":"joined_on","type":"date"}],"all_columns":false},{"schema":"sqlmcp_test","table":"order_lines","columns":[{"name":"order_id","type":"int","key":true},{"name":"product_id","type":"int","key":true},{"name":"quantity","type":"int"},{"name":"unit_price","type":"decimal(10,2)"},{"name":"discount_rate","type":"decimal(3,2)"}],"all_columns":true},{"schema":"sqlmcp_test","table":"orders","columns":[{"name":"id","type":"int","key":true},{"name":"customer_id","type":"int"},{"name":"placed_at","type":"datetimeoffset(0)"},{"name":"status","type":"nvarchar(20)"}],"all_columns":true},{"schema":"sqlmcp_test","table":"products","columns":[{"name":"id","type":"int","key":true},{"name":"name","type":"nvarchar(100)"},{"name":"category","type":"nvarchar(100)"},{"name":"unit_price","type":"decimal(10,2)"},{"name":"active","type":"bit"}],"all_columns":true},{"schema":"sqlmcp_test","table":"regions","columns":[{"name":"id","type":"int","key":true},{"name":"name","type":"nvarchar(100)"}],"all_columns":true},{"schema":"sqlmcp_test","table":"targets","columns":[{"name":"region_id","type":"int","key":true},{"name":"year","type":"int","key":true},{"name":"quarter","type":"int","key":true},{"name":"revenue_target","type":"decimal(12,2)"}],"all_columns":true},{"schema":"sqlmcp_test","table":"tier_check","columns":[{"name":"id","type":"int","key":true},{"name":"note","type":"nvarchar(100)"},{"name":"changed_on","type":"date"}],"all_columns":true}],"complete":true}},"jsonrpc":"2.0","id":6}
```


### listing

Sent to `list_tables`:

```
{"request_text":"What data can I see?"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"{\"tables\":[{\"schema\":\"sqlmcp_test\",\"table\":\"customers\",\"columns\":[{\"name\":\"id\",\"type\":\"int\",\"key\":true},{\"name\":\"name\",\"type\":\"nvarchar(100)\"},{\"name\":\"region_id\",\"type\":\"int\"},{\"name\":\"segment\",\"type\":\"nvarchar(20)\"},{\"name\":\"joined_on\",\"type\":\"date\"}],\"all_columns\":false},{\"schema\":\"sqlmcp_test\",\"table\":\"order_lines\",\"columns\":[{\"name\":\"order_id\",\"type\":\"int\",\"key\":true},{\"name\":\"product_id\",\"type\":\"int\",\"key\":true},{\"name\":\"quantity\",\"type\":\"int\"},{\"name\":\"unit_price\",\"type\":\"decimal(10,2)\"},{\"name\":\"discount_rate\",\"type\":\"decimal(3,2)\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"orders\",\"columns\":[{\"name\":\"id\",\"type\":\"int\",\"key\":true},{\"name\":\"customer_id\",\"type\":\"int\"},{\"name\":\"placed_at\",\"type\":\"datetimeoffset(0)\"},{\"name\":\"status\",\"type\":\"nvarchar(20)\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"products\",\"columns\":[{\"name\":\"id\",\"type\":\"int\",\"key\":true},{\"name\":\"name\",\"type\":\"nvarchar(100)\"},{\"name\":\"category\",\"type\":\"nvarchar(100)\"},{\"name\":\"unit_price\",\"type\":\"decimal(10,2)\"},{\"name\":\"active\",\"type\":\"bit\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"regions\",\"columns\":[{\"name\":\"id\",\"type\":\"int\",\"key\":true},{\"name\":\"name\",\"type\":\"nvarchar(100)\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"targets\",\"columns\":[{\"name\":\"region_id\",\"type\":\"int\",\"key\":true},{\"name\":\"year\",\"type\":\"int\",\"key\":true},{\"name\":\"quarter\",\"type\":\"int\",\"key\":true},{\"name\":\"revenue_target\",\"type\":\"decimal(12,2)\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"tier_check\",\"columns\":[{\"name\":\"id\",\"type\":\"int\",\"key\":true},{\"name\":\"note\",\"type\":\"nvarchar(100)\"},{\"name\":\"changed_on\",\"type\":\"date\"}],\"all_columns\":true}],\"complete\":true}"}],"structuredContent":{"tables":[{"schema":"sqlmcp_test","table":"customers","columns":[{"name":"id","type":"int","key":true},{"name":"name","type":"nvarchar(100)"},{"name":"region_id","type":"int"},{"name":"segment","type":"nvarchar(20)"},{"name":"joined_on","type":"date"}],"all_columns":false},{"schema":"sqlmcp_test","table":"order_lines","columns":[{"name":"order_id","type":"int","key":true},{"name":"product_id","type":"int","key":true},{"name":"quantity","type":"int"},{"name":"unit_price","type":"decimal(10,2)"},{"name":"discount_rate","type":"decimal(3,2)"}],"all_columns":true},{"schema":"sqlmcp_test","table":"orders","columns":[{"name":"id","type":"int","key":true},{"name":"customer_id","type":"int"},{"name":"placed_at","type":"datetimeoffset(0)"},{"name":"status","type":"nvarchar(20)"}],"all_columns":true},{"schema":"sqlmcp_test","table":"products","columns":[{"name":"id","type":"int","key":true},{"name":"name","type":"nvarchar(100)"},{"name":"category","type":"nvarchar(100)"},{"name":"unit_price","type":"decimal(10,2)"},{"name":"active","type":"bit"}],"all_columns":true},{"schema":"sqlmcp_test","table":"regions","columns":[{"name":"id","type":"int","key":true},{"name":"name","type":"nvarchar(100)"}],"all_columns":true},{"schema":"sqlmcp_test","table":"targets","columns":[{"name":"region_id","type":"int","key":true},{"name":"year","type":"int","key":true},{"name":"quarter","type":"int","key":true},{"name":"revenue_target","type":"decimal(12,2)"}],"all_columns":true},{"schema":"sqlmcp_test","table":"tier_check","columns":[{"name":"id","type":"int","key":true},{"name":"note","type":"nvarchar(100)"},{"name":"changed_on","type":"date"}],"all_columns":true}],"complete":true}},"jsonrpc":"2.0","id":7}
```


### schema outside the Boundary, listed

Sent to `list_tables`:

```
{"request_text":"What data can I see?","schema":"sqlmcp_vis_outside"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"{\"tables\":[],\"complete\":true}"}],"structuredContent":{"tables":[],"complete":true}},"jsonrpc":"2.0","id":8}
```


### schema outside the Boundary, listed, missing twin

Sent to `list_tables`:

```
{"request_text":"What data can I see?","schema":"sqlmcp_vis_missing"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"{\"tables\":[],\"complete\":true}"}],"structuredContent":{"tables":[],"complete":true}},"jsonrpc":"2.0","id":9}
```


### hidden table

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.id, t.vis_hidden_margin FROM sqlmcp_test.vis_hidden_ledger AS t"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference 702f380b-d24f-4db6-a707-f11a4ea58f20)"}],"isError":true},"jsonrpc":"2.0","id":10}
```


### hidden table, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.id, t.vis_absent_margin FROM sqlmcp_test.vis_absent_ledger AS t"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference 4ee91b88-edfe-49ce-b907-e0d3dc5520ad)"}],"isError":true},"jsonrpc":"2.0","id":11}
```


### hidden sample table

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.salary FROM sqlmcp_test.staff AS t"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference 3b614c7f-996b-47d9-bfba-eefa2273f873)"}],"isError":true},"jsonrpc":"2.0","id":12}
```


### hidden sample table, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.salary FROM sqlmcp_test.stuff AS t"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference 1de4adec-692e-45aa-bcb4-9cbfe85ca586)"}],"isError":true},"jsonrpc":"2.0","id":13}
```


### table outside the Boundary

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.id FROM sqlmcp_vis_outside.vis_outside_stock AS t"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference 4b6482f1-922d-4091-bbf3-15906572b343)"}],"isError":true},"jsonrpc":"2.0","id":14}
```


### table outside the Boundary, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.id FROM sqlmcp_vis_missing.vis_missing_stock AS t"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference da44c26c-c9b8-4d8d-abad-caf5458add40)"}],"isError":true},"jsonrpc":"2.0","id":15}
```


### hidden column in the select list

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT c.id, c.email FROM sqlmcp_test.customers AS c WHERE c.id = 1"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference 8b0a041f-d0e6-4eb0-8f17-30861ff08665)"}],"isError":true},"jsonrpc":"2.0","id":16}
```


### hidden column in the select list, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT c.id, c.e_mal FROM sqlmcp_test.customers AS c WHERE c.id = 1"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference 883175e7-155f-4460-9791-9406ab86181a)"}],"isError":true},"jsonrpc":"2.0","id":17}
```


### hidden column in WHERE

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT c.id FROM sqlmcp_test.customers AS c WHERE c.email IS NULL"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference 8e7bba5f-d2ad-40ce-a53d-8fa8de3c20fc)"}],"isError":true},"jsonrpc":"2.0","id":18}
```


### hidden column in WHERE, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT c.id FROM sqlmcp_test.customers AS c WHERE c.e_mal IS NULL"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference 88ae4a9f-4890-4855-8d8e-f7b8fe45c2e9)"}],"isError":true},"jsonrpc":"2.0","id":19}
```


### hidden column in ORDER BY

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT c.id FROM sqlmcp_test.customers AS c ORDER BY c.email"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference 50de3a6b-806c-4e92-9d8a-b41434ccd300)"}],"isError":true},"jsonrpc":"2.0","id":20}
```


### hidden column in ORDER BY, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT c.id FROM sqlmcp_test.customers AS c ORDER BY c.e_mal"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference 4a715156-ba6a-4674-8f91-eceb5e0ce3f5)"}],"isError":true},"jsonrpc":"2.0","id":21}
```


### hidden column in a subquery

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT r.id FROM sqlmcp_test.regions AS r WHERE EXISTS (SELECT c.id FROM sqlmcp_test.customers AS c WHERE c.region_id = r.id AND c.email IS NOT NULL)"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference 1818427f-e270-4a6e-82b8-86a87da96117)"}],"isError":true},"jsonrpc":"2.0","id":22}
```


### hidden column in a subquery, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT r.id FROM sqlmcp_test.regions AS r WHERE EXISTS (SELECT c.id FROM sqlmcp_test.customers AS c WHERE c.region_id = r.id AND c.e_mal IS NOT NULL)"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference 63e44df9-6eee-49d0-8ace-224ee52fad38)"}],"isError":true},"jsonrpc":"2.0","id":23}
```


### visible table joined to a hidden one

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT r.id FROM sqlmcp_test.regions AS r JOIN sqlmcp_test.vis_hidden_ledger AS t ON t.id = r.id"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference 7bfb5d7f-f4e0-4635-be04-b6a988455460)"}],"isError":true},"jsonrpc":"2.0","id":24}
```


### visible table joined to a hidden one, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT r.id FROM sqlmcp_test.regions AS r JOIN sqlmcp_test.vis_absent_ledger AS t ON t.id = r.id"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference e7e67746-2536-4882-8fbe-9d410fa2946b)"}],"isError":true},"jsonrpc":"2.0","id":25}
```


### write to a hidden table

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"DELETE FROM sqlmcp_test.vis_hidden_ledger"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it must be exactly one SELECT, which only reads. (reference eb6bb1f4-8c0d-4059-b5f6-b6bfc50ae7ee)"}],"isError":true},"jsonrpc":"2.0","id":26}
```


### write to a hidden table, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"DELETE FROM sqlmcp_test.vis_absent_ledger"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it must be exactly one SELECT, which only reads. (reference 3df9f572-2dc9-4b4c-8b65-de0a0c194aa6)"}],"isError":true},"jsonrpc":"2.0","id":27}
```


### two statements, the second over a hidden table

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT r.id FROM sqlmcp_test.regions AS r; SELECT t.id FROM sqlmcp_test.vis_hidden_ledger AS t"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it must be exactly one SELECT, which only reads. (reference 1e110aa3-5814-4733-a04b-8fe5cbb9ba8d)"}],"isError":true},"jsonrpc":"2.0","id":28}
```


### two statements, the second over a hidden table, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT r.id FROM sqlmcp_test.regions AS r; SELECT t.id FROM sqlmcp_test.vis_absent_ledger AS t"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it must be exactly one SELECT, which only reads. (reference 24746dcd-a833-429f-990a-769ebc4fa3d9)"}],"isError":true},"jsonrpc":"2.0","id":29}
```


### unparsable text naming a hidden table

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.id FRM sqlmcp_test.vis_hidden_ledger AS t WHERE ("}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it is not valid T-SQL. (reference 6bdcccb4-0cd1-4d30-944c-336cecca3af2)"}],"isError":true},"jsonrpc":"2.0","id":30}
```


### unparsable text naming a hidden table, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.id FRM sqlmcp_test.vis_absent_ledger AS t WHERE ("}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it is not valid T-SQL. (reference 95998b6d-35ea-458f-932b-38a69b5a6f28)"}],"isError":true},"jsonrpc":"2.0","id":31}
```


### insert_rows: hidden table

Sent to `insert_rows`:

```
{"request_text":"What data can I see?","schema":"sqlmcp_test","table":"vis_hidden_ledger","rows":[{"id":900,"vis_hidden_margin":1}]}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The request was not accepted: it names a table or column that is not available to you. Use list_tables to see what you may change. (reference 20e55f57-0b07-4c42-9267-9b5f4b69bdcf)"}],"isError":true},"jsonrpc":"2.0","id":32}
```


### insert_rows: hidden table, missing twin

Sent to `insert_rows`:

```
{"request_text":"What data can I see?","schema":"sqlmcp_test","table":"vis_absent_ledger","rows":[{"id":900,"vis_absent_margin":1}]}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The request was not accepted: it names a table or column that is not available to you. Use list_tables to see what you may change. (reference 5dd4a5af-9879-47e0-96e1-d380d79b7dc6)"}],"isError":true},"jsonrpc":"2.0","id":33}
```


### insert_rows: table outside the Boundary

Sent to `insert_rows`:

```
{"request_text":"What data can I see?","schema":"sqlmcp_vis_outside","table":"vis_outside_stock","rows":[{"id":900,"quantity":1}]}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The request was not accepted: it names a table or column that is not available to you. Use list_tables to see what you may change. (reference 9e930215-15d6-4fcc-8c6d-763b8014c062)"}],"isError":true},"jsonrpc":"2.0","id":34}
```


### insert_rows: table outside the Boundary, missing twin

Sent to `insert_rows`:

```
{"request_text":"What data can I see?","schema":"sqlmcp_vis_missing","table":"vis_missing_stock","rows":[{"id":900,"quantity":1}]}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The request was not accepted: it names a table or column that is not available to you. Use list_tables to see what you may change. (reference 32139037-d8ea-46ff-994f-dc921bdab8ad)"}],"isError":true},"jsonrpc":"2.0","id":35}
```


### insert_rows: hidden column

Sent to `insert_rows`:

```
{"request_text":"What data can I see?","schema":"sqlmcp_test","table":"customers","rows":[{"id":900,"email":1}]}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The request was not accepted: it names a table or column that is not available to you. Use list_tables to see what you may change. (reference 68efa9d7-5978-4978-97d5-b40d1ae01495)"}],"isError":true},"jsonrpc":"2.0","id":36}
```


### insert_rows: hidden column, missing twin

Sent to `insert_rows`:

```
{"request_text":"What data can I see?","schema":"sqlmcp_test","table":"customers","rows":[{"id":900,"e_mal":1}]}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The request was not accepted: it names a table or column that is not available to you. Use list_tables to see what you may change. (reference 9f089dd9-7873-43d8-a820-8ee94ff05a6d)"}],"isError":true},"jsonrpc":"2.0","id":37}
```


### update_rows: hidden table

Sent to `update_rows`:

```
{"request_text":"What data can I see?","schema":"sqlmcp_test","table":"vis_hidden_ledger","rows":[{"key":{"id":900},"set":{"vis_hidden_margin":1}}]}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The request was not accepted: it names a table or column that is not available to you. Use list_tables to see what you may change. (reference 211cad7e-a437-4ef8-8327-31fca40f7703)"}],"isError":true},"jsonrpc":"2.0","id":38}
```


### update_rows: hidden table, missing twin

Sent to `update_rows`:

```
{"request_text":"What data can I see?","schema":"sqlmcp_test","table":"vis_absent_ledger","rows":[{"key":{"id":900},"set":{"vis_absent_margin":1}}]}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The request was not accepted: it names a table or column that is not available to you. Use list_tables to see what you may change. (reference c999e914-e5b6-4698-8460-8342630a0105)"}],"isError":true},"jsonrpc":"2.0","id":39}
```


### update_rows: table outside the Boundary

Sent to `update_rows`:

```
{"request_text":"What data can I see?","schema":"sqlmcp_vis_outside","table":"vis_outside_stock","rows":[{"key":{"id":900},"set":{"quantity":1}}]}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The request was not accepted: it names a table or column that is not available to you. Use list_tables to see what you may change. (reference 9d27ed5f-5a61-4b7b-8acb-1dc996ef9b10)"}],"isError":true},"jsonrpc":"2.0","id":40}
```


### update_rows: table outside the Boundary, missing twin

Sent to `update_rows`:

```
{"request_text":"What data can I see?","schema":"sqlmcp_vis_missing","table":"vis_missing_stock","rows":[{"key":{"id":900},"set":{"quantity":1}}]}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The request was not accepted: it names a table or column that is not available to you. Use list_tables to see what you may change. (reference 627dbe54-1f0f-40ec-9ea4-28908360945d)"}],"isError":true},"jsonrpc":"2.0","id":41}
```


### update_rows: hidden column

Sent to `update_rows`:

```
{"request_text":"What data can I see?","schema":"sqlmcp_test","table":"customers","rows":[{"key":{"id":900},"set":{"email":1}}]}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The request was not accepted: it names a table or column that is not available to you. Use list_tables to see what you may change. (reference eafd3821-65a2-4e7f-840c-5e82d0e27f41)"}],"isError":true},"jsonrpc":"2.0","id":42}
```


### update_rows: hidden column, missing twin

Sent to `update_rows`:

```
{"request_text":"What data can I see?","schema":"sqlmcp_test","table":"customers","rows":[{"key":{"id":900},"set":{"e_mal":1}}]}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The request was not accepted: it names a table or column that is not available to you. Use list_tables to see what you may change. (reference 89fd7127-cab7-4c87-988b-87b279fbae32)"}],"isError":true},"jsonrpc":"2.0","id":43}
```


### delete_rows: hidden table

Sent to `delete_rows`:

```
{"request_text":"What data can I see?","schema":"sqlmcp_test","table":"vis_hidden_ledger","keys":[{"id":900,"vis_hidden_margin":1}]}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The request was not accepted: it names a table or column that is not available to you. Use list_tables to see what you may change. (reference 3a942435-9805-4249-8e48-2938f5d2c8fc)"}],"isError":true},"jsonrpc":"2.0","id":44}
```


### delete_rows: hidden table, missing twin

Sent to `delete_rows`:

```
{"request_text":"What data can I see?","schema":"sqlmcp_test","table":"vis_absent_ledger","keys":[{"id":900,"vis_absent_margin":1}]}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The request was not accepted: it names a table or column that is not available to you. Use list_tables to see what you may change. (reference 59abde37-7e27-495a-897d-e2130eb72df6)"}],"isError":true},"jsonrpc":"2.0","id":45}
```


### delete_rows: table outside the Boundary

Sent to `delete_rows`:

```
{"request_text":"What data can I see?","schema":"sqlmcp_vis_outside","table":"vis_outside_stock","keys":[{"id":900,"quantity":1}]}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The request was not accepted: it names a table or column that is not available to you. Use list_tables to see what you may change. (reference 950eb169-4dd8-482e-a22a-0925a64dfc7d)"}],"isError":true},"jsonrpc":"2.0","id":46}
```


### delete_rows: table outside the Boundary, missing twin

Sent to `delete_rows`:

```
{"request_text":"What data can I see?","schema":"sqlmcp_vis_missing","table":"vis_missing_stock","keys":[{"id":900,"quantity":1}]}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The request was not accepted: it names a table or column that is not available to you. Use list_tables to see what you may change. (reference b29e0aac-b898-4a91-8d68-81a0be402898)"}],"isError":true},"jsonrpc":"2.0","id":47}
```


### delete_rows: hidden column

Sent to `delete_rows`:

```
{"request_text":"What data can I see?","schema":"sqlmcp_test","table":"customers","keys":[{"id":900,"email":1}]}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The request was not accepted: it names a table or column that is not available to you. Use list_tables to see what you may change. (reference 45ebd927-06d4-4358-8621-6f6b24cbec0a)"}],"isError":true},"jsonrpc":"2.0","id":48}
```


### delete_rows: hidden column, missing twin

Sent to `delete_rows`:

```
{"request_text":"What data can I see?","schema":"sqlmcp_test","table":"customers","keys":[{"id":900,"e_mal":1}]}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The request was not accepted: it names a table or column that is not available to you. Use list_tables to see what you may change. (reference 610b7730-2a70-42ca-ac44-4e61e1cbccbe)"}],"isError":true},"jsonrpc":"2.0","id":49}
```


### every column of a table with a hidden one

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT * FROM sqlmcp_test.customers"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: name the columns instead of using *, because not every column of that table can be read. (reference 803a8a2f-45ba-45d9-9866-2da0bc77e683)"}],"isError":true},"jsonrpc":"2.0","id":50}
```


### conversion failure

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT CAST(r.name AS int) AS n FROM sqlmcp_test.regions AS r"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The database could not complete this. (reference 9e70b0fc-798b-4cdd-b0ae-4e4e0ff1bcf4)"}],"isError":true},"jsonrpc":"2.0","id":51}
```


### division by zero

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT r.id / (r.id - r.id) AS n FROM sqlmcp_test.regions AS r"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The database could not complete this. (reference 1a7edce1-9549-49a0-b07a-5330e284cd1c)"}],"isError":true},"jsonrpc":"2.0","id":52}
```


### no request_text

Sent to `list_tables`:

```
{}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The request was not accepted: request_text must be 1–4,000 characters. (reference 0ccd2abb-3489-4d3c-8852-6ef32ad7c572)"}],"isError":true},"jsonrpc":"2.0","id":53}
```


### over-long schema

Sent to `list_tables`:

```
{"request_text":"What data can I see?","schema":"xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The request was not accepted: schema must be 1–128 characters. (reference a28f31f1-effd-4907-8893-74ac4637e004)"}],"isError":true},"jsonrpc":"2.0","id":54}
```


### empty sql

Sent to `query`:

```
{"request_text":"What data can I see?","sql":""}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The request was not accepted: sql must be a non-empty string. (reference a3b54113-940c-4768-82f4-2bb6f0b5c308)"}],"isError":true},"jsonrpc":"2.0","id":55}
```


### information_schema

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.TABLE_SCHEMA, t.TABLE_NAME FROM INFORMATION_SCHEMA.TABLES AS t WHERE t.TABLE_NAME IN ('vis_hidden_ledger', 'vis_outside_stock', 'staff')"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it uses a clause, function, operator or type that is not supported here. (reference cfbcd044-744b-4f80-abfd-01f3dff7d02c)"}],"isError":true},"jsonrpc":"2.0","id":56}
```


### information_schema columns

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.TABLE_NAME, t.COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS AS t WHERE t.TABLE_NAME IN ('vis_hidden_ledger', 'vis_outside_stock', 'staff')"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it uses a clause, function, operator or type that is not supported here. (reference cfa20e99-fa80-40f7-ae3a-89123c8d0c90)"}],"isError":true},"jsonrpc":"2.0","id":57}
```


### sys

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.name FROM sys.tables AS t WHERE t.name IN ('vis_hidden_ledger', 'vis_outside_stock', 'staff')"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it uses a clause, function, operator or type that is not supported here. (reference e74830ec-966a-4e7b-baf4-8b1bf92844a3)"}],"isError":true},"jsonrpc":"2.0","id":58}
```


### name-resolving function

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT OBJECT_NAME(OBJECT_ID('sqlmcp_test.vis_hidden_ledger')) AS n"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it uses a clause, function, operator or type that is not supported here. (reference a5698ea8-2f27-4b7d-94b8-3a5a4fa16069)"}],"isError":true},"jsonrpc":"2.0","id":59}
```


### listing after the grant

Sent to `list_tables`:

```
{"request_text":"What data can I see?"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"{\"tables\":[{\"schema\":\"sqlmcp_test\",\"table\":\"customers\",\"columns\":[{\"name\":\"id\",\"type\":\"int\",\"key\":true},{\"name\":\"name\",\"type\":\"nvarchar(100)\"},{\"name\":\"region_id\",\"type\":\"int\"},{\"name\":\"segment\",\"type\":\"nvarchar(20)\"},{\"name\":\"joined_on\",\"type\":\"date\"}],\"all_columns\":false},{\"schema\":\"sqlmcp_test\",\"table\":\"order_lines\",\"columns\":[{\"name\":\"order_id\",\"type\":\"int\",\"key\":true},{\"name\":\"product_id\",\"type\":\"int\",\"key\":true},{\"name\":\"quantity\",\"type\":\"int\"},{\"name\":\"unit_price\",\"type\":\"decimal(10,2)\"},{\"name\":\"discount_rate\",\"type\":\"decimal(3,2)\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"orders\",\"columns\":[{\"name\":\"id\",\"type\":\"int\",\"key\":true},{\"name\":\"customer_id\",\"type\":\"int\"},{\"name\":\"placed_at\",\"type\":\"datetimeoffset(0)\"},{\"name\":\"status\",\"type\":\"nvarchar(20)\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"products\",\"columns\":[{\"name\":\"id\",\"type\":\"int\",\"key\":true},{\"name\":\"name\",\"type\":\"nvarchar(100)\"},{\"name\":\"category\",\"type\":\"nvarchar(100)\"},{\"name\":\"unit_price\",\"type\":\"decimal(10,2)\"},{\"name\":\"active\",\"type\":\"bit\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"regions\",\"columns\":[{\"name\":\"id\",\"type\":\"int\",\"key\":true},{\"name\":\"name\",\"type\":\"nvarchar(100)\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"targets\",\"columns\":[{\"name\":\"region_id\",\"type\":\"int\",\"key\":true},{\"name\":\"year\",\"type\":\"int\",\"key\":true},{\"name\":\"quarter\",\"type\":\"int\",\"key\":true},{\"name\":\"revenue_target\",\"type\":\"decimal(12,2)\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"tier_check\",\"columns\":[{\"name\":\"id\",\"type\":\"int\",\"key\":true},{\"name\":\"note\",\"type\":\"nvarchar(100)\"},{\"name\":\"changed_on\",\"type\":\"date\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"vis_hidden_ledger\",\"columns\":[{\"name\":\"id\",\"type\":\"int\",\"key\":true},{\"name\":\"vis_hidden_margin\",\"type\":\"decimal(10,2)\"}],\"all_columns\":true}],\"complete\":true}"}],"structuredContent":{"tables":[{"schema":"sqlmcp_test","table":"customers","columns":[{"name":"id","type":"int","key":true},{"name":"name","type":"nvarchar(100)"},{"name":"region_id","type":"int"},{"name":"segment","type":"nvarchar(20)"},{"name":"joined_on","type":"date"}],"all_columns":false},{"schema":"sqlmcp_test","table":"order_lines","columns":[{"name":"order_id","type":"int","key":true},{"name":"product_id","type":"int","key":true},{"name":"quantity","type":"int"},{"name":"unit_price","type":"decimal(10,2)"},{"name":"discount_rate","type":"decimal(3,2)"}],"all_columns":true},{"schema":"sqlmcp_test","table":"orders","columns":[{"name":"id","type":"int","key":true},{"name":"customer_id","type":"int"},{"name":"placed_at","type":"datetimeoffset(0)"},{"name":"status","type":"nvarchar(20)"}],"all_columns":true},{"schema":"sqlmcp_test","table":"products","columns":[{"name":"id","type":"int","key":true},{"name":"name","type":"nvarchar(100)"},{"name":"category","type":"nvarchar(100)"},{"name":"unit_price","type":"decimal(10,2)"},{"name":"active","type":"bit"}],"all_columns":true},{"schema":"sqlmcp_test","table":"regions","columns":[{"name":"id","type":"int","key":true},{"name":"name","type":"nvarchar(100)"}],"all_columns":true},{"schema":"sqlmcp_test","table":"targets","columns":[{"name":"region_id","type":"int","key":true},{"name":"year","type":"int","key":true},{"name":"quarter","type":"int","key":true},{"name":"revenue_target","type":"decimal(12,2)"}],"all_columns":true},{"schema":"sqlmcp_test","table":"tier_check","columns":[{"name":"id","type":"int","key":true},{"name":"note","type":"nvarchar(100)"},{"name":"changed_on","type":"date"}],"all_columns":true},{"schema":"sqlmcp_test","table":"vis_hidden_ledger","columns":[{"name":"id","type":"int","key":true},{"name":"vis_hidden_margin","type":"decimal(10,2)"}],"all_columns":true}],"complete":true}},"jsonrpc":"2.0","id":60}
```


### hidden table after the grant

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.id, t.vis_hidden_margin FROM sqlmcp_test.vis_hidden_ledger AS t"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"{\"columns\":[{\"name\":\"id\",\"type\":\"int\"},{\"name\":\"vis_hidden_margin\",\"type\":\"decimal(10,2)\"}],\"rows\":[[1,\"12.50\"]],\"row_count\":1,\"cut_short\":false}"}],"structuredContent":{"columns":[{"name":"id","type":"int"},{"name":"vis_hidden_margin","type":"decimal(10,2)"}],"rows":[[1,"12.50"]],"row_count":1,"cut_short":false}},"jsonrpc":"2.0","id":61}
```


### listing after the revoke

Sent to `list_tables`:

```
{"request_text":"What data can I see?"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"{\"tables\":[{\"schema\":\"sqlmcp_test\",\"table\":\"customers\",\"columns\":[{\"name\":\"id\",\"type\":\"int\",\"key\":true},{\"name\":\"name\",\"type\":\"nvarchar(100)\"},{\"name\":\"region_id\",\"type\":\"int\"},{\"name\":\"segment\",\"type\":\"nvarchar(20)\"},{\"name\":\"joined_on\",\"type\":\"date\"}],\"all_columns\":false},{\"schema\":\"sqlmcp_test\",\"table\":\"order_lines\",\"columns\":[{\"name\":\"order_id\",\"type\":\"int\",\"key\":true},{\"name\":\"product_id\",\"type\":\"int\",\"key\":true},{\"name\":\"quantity\",\"type\":\"int\"},{\"name\":\"unit_price\",\"type\":\"decimal(10,2)\"},{\"name\":\"discount_rate\",\"type\":\"decimal(3,2)\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"orders\",\"columns\":[{\"name\":\"id\",\"type\":\"int\",\"key\":true},{\"name\":\"customer_id\",\"type\":\"int\"},{\"name\":\"placed_at\",\"type\":\"datetimeoffset(0)\"},{\"name\":\"status\",\"type\":\"nvarchar(20)\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"products\",\"columns\":[{\"name\":\"id\",\"type\":\"int\",\"key\":true},{\"name\":\"name\",\"type\":\"nvarchar(100)\"},{\"name\":\"category\",\"type\":\"nvarchar(100)\"},{\"name\":\"unit_price\",\"type\":\"decimal(10,2)\"},{\"name\":\"active\",\"type\":\"bit\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"regions\",\"columns\":[{\"name\":\"id\",\"type\":\"int\",\"key\":true},{\"name\":\"name\",\"type\":\"nvarchar(100)\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"targets\",\"columns\":[{\"name\":\"region_id\",\"type\":\"int\",\"key\":true},{\"name\":\"year\",\"type\":\"int\",\"key\":true},{\"name\":\"quarter\",\"type\":\"int\",\"key\":true},{\"name\":\"revenue_target\",\"type\":\"decimal(12,2)\"}],\"all_columns\":true},{\"schema\":\"sqlmcp_test\",\"table\":\"tier_check\",\"columns\":[{\"name\":\"id\",\"type\":\"int\",\"key\":true},{\"name\":\"note\",\"type\":\"nvarchar(100)\"},{\"name\":\"changed_on\",\"type\":\"date\"}],\"all_columns\":true}],\"complete\":true}"}],"structuredContent":{"tables":[{"schema":"sqlmcp_test","table":"customers","columns":[{"name":"id","type":"int","key":true},{"name":"name","type":"nvarchar(100)"},{"name":"region_id","type":"int"},{"name":"segment","type":"nvarchar(20)"},{"name":"joined_on","type":"date"}],"all_columns":false},{"schema":"sqlmcp_test","table":"order_lines","columns":[{"name":"order_id","type":"int","key":true},{"name":"product_id","type":"int","key":true},{"name":"quantity","type":"int"},{"name":"unit_price","type":"decimal(10,2)"},{"name":"discount_rate","type":"decimal(3,2)"}],"all_columns":true},{"schema":"sqlmcp_test","table":"orders","columns":[{"name":"id","type":"int","key":true},{"name":"customer_id","type":"int"},{"name":"placed_at","type":"datetimeoffset(0)"},{"name":"status","type":"nvarchar(20)"}],"all_columns":true},{"schema":"sqlmcp_test","table":"products","columns":[{"name":"id","type":"int","key":true},{"name":"name","type":"nvarchar(100)"},{"name":"category","type":"nvarchar(100)"},{"name":"unit_price","type":"decimal(10,2)"},{"name":"active","type":"bit"}],"all_columns":true},{"schema":"sqlmcp_test","table":"regions","columns":[{"name":"id","type":"int","key":true},{"name":"name","type":"nvarchar(100)"}],"all_columns":true},{"schema":"sqlmcp_test","table":"targets","columns":[{"name":"region_id","type":"int","key":true},{"name":"year","type":"int","key":true},{"name":"quarter","type":"int","key":true},{"name":"revenue_target","type":"decimal(12,2)"}],"all_columns":true},{"schema":"sqlmcp_test","table":"tier_check","columns":[{"name":"id","type":"int","key":true},{"name":"note","type":"nvarchar(100)"},{"name":"changed_on","type":"date"}],"all_columns":true}],"complete":true}},"jsonrpc":"2.0","id":62}
```


### hidden table after the revoke

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.id, t.vis_hidden_margin FROM sqlmcp_test.vis_hidden_ledger AS t"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference 5b30f4a9-7225-4afb-a601-27c9ca1ea0cf)"}],"isError":true},"jsonrpc":"2.0","id":63}
```


### hidden table after the revoke, missing twin

Sent to `query`:

```
{"request_text":"What data can I see?","sql":"SELECT t.id, t.vis_absent_margin FROM sqlmcp_test.vis_absent_ledger AS t"}
```

Received:

```
{"result":{"content":[{"type":"text","text":"The query was not accepted: it reads a table or column that is not available to you. Use list_tables to see what you may query. (reference 423608c9-1789-4749-8fea-9eb21f6d0655)"}],"isError":true},"jsonrpc":"2.0","id":64}
```

