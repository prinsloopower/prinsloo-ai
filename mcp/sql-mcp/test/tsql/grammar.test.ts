import { describe, expect, it } from "vitest";
import { queryRefusals } from "../../src/tools/query.js";
import { check, expectAll, verdict } from "./catalog.js";
import { SUPPORTED } from "./constructs.js";

describe("T-SQL Query check: grammar", () => {
  it("tsql_parser_accepts_every_supported_construct", async () => {
    for (const [name, sql] of Object.entries(SUPPORTED)) expect(await verdict(sql), name).toBe("ok");
    // The tables handed to the plan step, in the catalog's spelling, once each.
    expect(await check("SELECT o.id, c.name FROM [SQLMCP_TEST].[Orders] AS o JOIN sqlmcp_test.customers AS c ON c.id = o.customer_id JOIN sqlmcp_test.orders AS p ON p.id = o.id")).toEqual({
      ok: true,
      tables: [{ schema: "sqlmcp_test", table: "orders" }, { schema: "sqlmcp_test", table: "customers" }],
    });
  });

  it("tsql_parser_reads_dateparts_as_keywords", async () => {
    await expectAll(
      [
        "SELECT DATEADD(month, 1, o.placed_at) AS d FROM sqlmcp_test.orders AS o",
        "SELECT DATEADD(MONTH, 1, o.placed_at) AS d FROM sqlmcp_test.orders AS o",
        "SELECT DATEDIFF(dd, o.placed_at, o.placed_at) AS d FROM sqlmcp_test.orders AS o",
        "SELECT DATETRUNC(iso_week, o.placed_at) AS d FROM sqlmcp_test.orders AS o",
        "SELECT DATEPART(tzoffset, o.placed_at) AS d FROM sqlmcp_test.orders AS o",
      ],
      "ok",
    );
    // A column is never a date part, and a date part never a column, whatever the catalog holds.
    await expectAll(
      [
        "SELECT DATEADD(c.name, 1, GETDATE()) AS d FROM sqlmcp_test.customers AS c",
        "SELECT DATEADD(email, 1, GETDATE()) AS d FROM sqlmcp_test.customers AS c",
        "SELECT DATEADD([month], 1, GETDATE()) AS d",
        "SELECT DATEADD('month', 1, GETDATE()) AS d",
        "SELECT DATEPART(fortnight, GETDATE()) AS d",
      ],
      "not_parsed",
    );
    expect(await verdict("SELECT DATEADD(email, 1, GETDATE()) AS d FROM sqlmcp_test.customers AS c", { email: false })).toBe("not_parsed");
  });

  it("tsql_parser_casts_only_to_listed_types", async () => {
    const types =
      "bit tinyint smallint int bigint decimal numeric money smallmoney float real date time datetime datetime2 smalldatetime datetimeoffset " +
      "char varchar nchar nvarchar uniqueidentifier";
    for (const t of types.split(" ")) expect(await verdict(`SELECT CAST(1 AS ${t}) AS x`), t).toBe("ok");
    await expectAll(
      ["SELECT CAST(1 AS decimal(38, 4)) AS x", "SELECT CAST(1 AS VARCHAR(MAX)) AS x", "SELECT TRY_CAST(1 AS nvarchar(max)) AS x", "SELECT CONVERT(time(3), GETDATE()) AS x"],
      "ok",
    );
    await expectAll(
      [
        "SELECT CAST(1 AS sqlmcp_test.phone) AS x",
        "SELECT CAST(1 AS phone) AS x",
        "SELECT CAST(1 AS sql_variant) AS x",
        "SELECT CAST(1 AS xml) AS x",
        "SELECT CAST(1 AS geography) AS x",
        "SELECT CAST(1 AS varbinary(10)) AS x",
        "SELECT CAST(1 AS text) AS x",
        "SELECT CAST(1 AS int(max)) AS x",
        "SELECT CAST(1 AS dbo.int) AS x",
      ],
      "unsupported",
    );
  });

  it("tsql_query_check_refuses_writes_and_session_statements", async () => {
    await expectAll(
      [
        "INSERT INTO sqlmcp_test.orders (id) VALUES (1)",
        "UPDATE sqlmcp_test.orders SET total = 0",
        "DELETE FROM sqlmcp_test.orders",
        "MERGE sqlmcp_test.orders AS t USING sqlmcp_test.orders AS s ON t.id = s.id WHEN MATCHED THEN DELETE;",
        "TRUNCATE TABLE sqlmcp_test.orders",
        "EXEC sp_who",
        "EXECUTE AS USER = 'x'",
        "REVERT",
        "WAITFOR DELAY '00:00:01'",
        "DECLARE @x int",
        "SET NOCOUNT ON",
        "USE master",
        "IF 1 = 1 SELECT 1",
        "BEGIN TRANSACTION",
        "GRANT SELECT ON sqlmcp_test.staff TO public",
        "CREATE TABLE x (id int)",
        "DROP TABLE sqlmcp_test.orders",
        "DBCC CHECKDB",
        "BULK INSERT sqlmcp_test.orders FROM 'x'",
        "BACKUP DATABASE sqlmcp TO DISK = 'x'",
        "RECEIVE * FROM q",
        "KILL 52",
        "SHUTDOWN",
        "WITH x AS (SELECT 1 AS n) DELETE FROM sqlmcp_test.orders",
        "WITH x AS (SELECT 1 AS n) UPDATE sqlmcp_test.orders SET total = 0",
      ],
      "not_select",
    );
  });

  it("tsql_query_check_refuses_more_than_one_statement", async () => {
    await expectAll(
      [
        "SELECT 1 AS a; SELECT 2 AS b",
        "SELECT 1 AS a SELECT 2 AS b",
        "SELECT o.id FROM sqlmcp_test.orders AS o; USE master",
        "SELECT o.id FROM sqlmcp_test.orders AS o USE master",
        "SELECT 1 AS a\nGO\nSELECT 2 AS b",
        "SELECT 1 AS a; -- c\n DELETE FROM sqlmcp_test.orders",
        "SELECT o.id FROM sqlmcp_test.orders AS o WAITFOR DELAY '00:00:01'",
      ],
      "not_select",
    );
    await expectAll(["SELECT 1 AS a;", "SELECT 1 AS a ; /* end */ -- end", "SELECT 1 AS a;\n"], "ok");
    // WITH and FETCH can continue a SELECT, so they are read as part of it, not as a second statement.
    expect(await verdict("SELECT o.id FROM sqlmcp_test.orders AS o WITH (NOLOCK)")).toBe("unsupported");
    expect(await verdict("SELECT c.region FROM sqlmcp_test.customers AS c GROUP BY c.region WITH ROLLUP")).toBe("unsupported");
    expect(await verdict("SELECT o.id FROM sqlmcp_test.orders AS o ORDER BY o.id OFFSET 0 ROWS FETCH NEXT 1 ROWS ONLY")).toBe("ok");
    expect(await verdict("SELECT o.id FROM sqlmcp_test.orders AS o FETCH NEXT 1 ROWS ONLY")).toBe("not_parsed");
  });

  it("tsql_query_check_refuses_into_for_option_and_hints", async () => {
    await expectAll(["SELECT o.id INTO sqlmcp_test.copy FROM sqlmcp_test.orders AS o", "SELECT o.id INTO #t FROM sqlmcp_test.orders AS o"], "not_select");
    await expectAll(
      [
        "SELECT o.id FROM sqlmcp_test.orders AS o FOR XML PATH('x'), ROOT('y')",
        "SELECT o.id FROM sqlmcp_test.orders AS o FOR JSON AUTO",
        "SELECT o.id FROM sqlmcp_test.orders AS o FOR BROWSE",
        "SELECT o.id FROM sqlmcp_test.orders AS o OPTION (MAXDOP 1)",
        "SELECT o.id FROM sqlmcp_test.orders AS o WITH (NOLOCK)",
        "SELECT o.id FROM sqlmcp_test.orders o WITH (INDEX(1))",
        "SELECT o.id FROM sqlmcp_test.orders AS o INNER HASH JOIN sqlmcp_test.customers AS c ON c.id = o.customer_id",
        "SELECT o.id FROM sqlmcp_test.orders AS o LEFT LOOP JOIN sqlmcp_test.customers AS c ON c.id = o.customer_id",
        "SELECT TOP 10 PERCENT o.id FROM sqlmcp_test.orders AS o",
        "SELECT TOP 1 WITH TIES o.id FROM sqlmcp_test.orders AS o ORDER BY o.id",
        "SELECT c.region FROM sqlmcp_test.customers AS c GROUP BY ALL c.region",
        "SELECT c.region FROM sqlmcp_test.customers AS c GROUP BY c.region WITH CUBE",
      ],
      "unsupported",
    );
  });

  it("tsql_query_check_refuses_unlisted_functions_and_rowset_functions", async () => {
    await expectAll(
      [
        "SELECT x.a FROM OPENROWSET('SQLNCLI', 'Server=x;', 'SELECT 1 AS a') AS x",
        "SELECT x.a FROM OPENQUERY(srv, 'SELECT 1 AS a') AS x",
        "SELECT x.a FROM OPENDATASOURCE('SQLNCLI', 'Data Source=x').db.dbo.t AS x",
        "SELECT x.value FROM OPENJSON(N'[1]') AS x",
        "SELECT x.a FROM OPENXML(1, '/r') AS x",
        "SELECT g.value FROM GENERATE_SERIES(1, 3) AS g",
        "SELECT s.value FROM STRING_SPLIT(N'a,b', N',') AS s",
        "SELECT v.n FROM (VALUES (1)) AS v(n)",
        "SELECT f.a FROM sqlmcp_test.f(1) AS f",
        "SELECT p.[1] FROM sqlmcp_test.orders AS o PIVOT (SUM(o.total) FOR o.customer_id IN ([1])) AS p",
        "SELECT u.v FROM sqlmcp_test.orders AS o UNPIVOT (v FOR k IN (o.id)) AS u",
        "SELECT o.id FROM sqlmcp_test.orders FOR SYSTEM_TIME ALL AS o",
        "SELECT o.id FROM sqlmcp_test.orders AS o TABLESAMPLE (10 PERCENT)",
        "SELECT OBJECT_ID('sqlmcp_test.staff') AS x",
        "SELECT COL_LENGTH('sqlmcp_test.customers', 'email') AS x",
        "SELECT HAS_PERMS_BY_NAME('sqlmcp_test.staff', 'OBJECT', 'SELECT') AS x",
        "SELECT USER_NAME() AS x",
        "SELECT SUSER_SNAME() AS x",
        "SELECT DB_NAME() AS x",
        "SELECT CURRENT_USER AS x",
        "SELECT CURRENT_TIMESTAMP AS x",
        "SELECT SESSION_USER AS x",
        "SELECT SYSTEM_USER AS x",
        "SELECT dbo.f() AS x",
        "SELECT sqlmcp_test.f(o.id) AS x FROM sqlmcp_test.orders AS o",
        "SELECT TRY_CONVERT(int, '1') AS x",
        "SELECT FORMAT(GETDATE(), 'd') AS x",
        "SELECT CHOOSE(1, 'a', 'b') AS x",
        "SELECT GROUPING(c.region) AS x FROM sqlmcp_test.customers AS c GROUP BY ROLLUP (c.region)",
      ],
      "unsupported",
    );
  });

  it("tsql_query_check_refuses_methods_sequences_and_collate", async () => {
    await expectAll(
      [
        "SELECT o.notes.ToString() AS x FROM sqlmcp_test.orders AS o",
        "SELECT o.notes.Length AS x FROM sqlmcp_test.orders AS o",
        "SELECT geography::Point(0, 0, 4326) AS x",
        "SELECT NEXT VALUE FOR s.q AS x",
        "SELECT c.name COLLATE Latin1_General_BIN AS x FROM sqlmcp_test.customers AS c",
        "SELECT $IDENTITY AS x FROM sqlmcp_test.orders AS o",
        "SELECT $PARTITION.pf(1) AS x",
        "SELECT o.id FROM sqlmcp_test.orders AS o WHERE CONTAINS(o.notes, 'gift')",
        "SELECT o.id FROM sqlmcp_test.orders AS o WHERE FREETEXT(o.notes, 'gift')",
        "SELECT MAX(o.total) WITHIN GROUP (ORDER BY o.id) AS x FROM sqlmcp_test.orders AS o",
        "SELECT x = o.id FROM sqlmcp_test.orders AS o",
      ],
      "unsupported",
    );
  });

  it("tsql_query_check_refuses_unlisted_convert_styles", async () => {
    for (const style of [0, 1, 14, 20, 25, 100, 105, 114, 120, 121, 126, 127, 131]) {
      expect(await verdict(`SELECT CONVERT(varchar(30), GETDATE(), ${style}) AS x`), String(style)).toBe("ok");
    }
    for (const style of ["15", "19", "26", "99", "115", "119", "122", "125", "132", "5551234", "(1)", "1 + 1", "-1", "1.0"]) {
      expect(await verdict(`SELECT CONVERT(varchar(30), GETDATE(), ${style}) AS x`), style).toBe("unsupported");
    }
  });

  it("tsql_query_check_bounds_type_modifiers", async () => {
    await expectAll(["SELECT CAST(1 AS varchar(8000)) AS x", "SELECT CAST(1 AS nvarchar(1)) AS x", "SELECT CONVERT(char(8000), 1) AS x"], "ok");
    await expectAll(
      ["SELECT CAST(1 AS varchar(8001)) AS x", "SELECT CAST(1 AS varchar(5551234)) AS x", "SELECT CONVERT(varchar(10), 5, 5551234) AS x", "SELECT CAST(1 AS decimal(9000, 2)) AS x"],
      "unsupported",
    );
  });

  it("tsql_parser_accepts_inner_order_by_only_with_top_or_offset", async () => {
    await expectAll(
      [
        SUPPORTED.crossApply!,
        "SELECT d.id FROM (SELECT TOP 2 o.id FROM sqlmcp_test.orders AS o ORDER BY o.id) AS d",
        "SELECT d.id FROM (SELECT o.id FROM sqlmcp_test.orders AS o ORDER BY o.id OFFSET 0 ROWS) AS d",
        "SELECT d.id FROM (SELECT o.id FROM sqlmcp_test.orders AS o ORDER BY o.id OFFSET 0 ROWS FETCH NEXT 1 ROW ONLY) AS d",
        "WITH t AS (SELECT TOP 1 o.id FROM sqlmcp_test.orders AS o ORDER BY o.id) SELECT t.id FROM t",
        "SELECT c.id FROM sqlmcp_test.customers AS c WHERE c.id IN (SELECT TOP 1 o.customer_id FROM sqlmcp_test.orders AS o ORDER BY o.total)",
        "SELECT d.n FROM (SELECT o.id AS n FROM sqlmcp_test.orders AS o ORDER BY n OFFSET 0 ROWS) AS d",
      ],
      "ok",
    );
    await expectAll(
      [
        "SELECT d.id FROM (SELECT o.id FROM sqlmcp_test.orders AS o ORDER BY o.id) AS d",
        "WITH t AS (SELECT o.id FROM sqlmcp_test.orders AS o ORDER BY o.id) SELECT t.id FROM t",
        "SELECT c.id FROM sqlmcp_test.customers AS c WHERE c.id IN (SELECT o.customer_id FROM sqlmcp_test.orders AS o ORDER BY o.total)",
      ],
      "not_parsed",
    );
  });

  it("tsql_refusals_use_d082_sentence_per_case", async () => {
    const sentences = queryRefusals("T-SQL");
    expect(sentences.not_parsed.sentence).toBe("The query was not accepted: it is not valid T-SQL.");
    const cases: [string, string][] = [
      ["SELECT 'x".padEnd(70_000, "x"), "too_long"],
      ["DELETE FROM t WHERE x = 'open", "not_parsed"],
      ["DELETE FROM sqlmcp_test.orders WHERE @x = 1", "not_select"],
      ["SELECT FROM", "not_parsed"],
      ["SELECT @x AS a FROM orders", "unsupported"],
      ["SELECT o.id FROM sys.objects AS o", "unsupported"],
      ["SELECT o.id FROM orders AS o", "unqualified"],
      ["SELECT * FROM sqlmcp_test.customers", "star"],
      ["SELECT s.g FROM sqlmcp_test.shapes AS s WHERE s.id = 1", "unreadable_type"],
      ["SELECT s.id FROM sqlmcp_test.staff AS s", "hidden"],
      // The first case that applies wins: a hidden table and an unqualified column together are "qualify".
      ["SELECT id FROM sqlmcp_test.staff AS s", "unqualified"],
      ["SELECT c.email, * FROM sqlmcp_test.customers AS c", "star"],
      ["SELECT s.g, c.email FROM sqlmcp_test.shapes AS s, sqlmcp_test.customers AS c", "unreadable_type"],
    ];
    for (const [sql, expected] of cases) expect(await verdict(sql), sql.slice(0, 60)).toBe(expected);
    // Each case has one fixed sentence, and the classes are the Refusal classes.
    expect(sentences.hidden.reasonClass).toBe("hidden_object");
    for (const c of ["too_long", "not_parsed", "not_select", "unsupported", "unqualified", "star", "unreadable_type"] as const) {
      expect(sentences[c].reasonClass, c).toBe("query_check");
    }
  });

  it("tsql_query_check_bounds_query_size", async () => {
    const pad = (n: number) => {
      const head = "SELECT 1 AS n /*";
      return head + "x".repeat(n - head.length - 2) + "*/";
    };
    expect(Buffer.byteLength(pad(65_536))).toBe(65_536);
    expect(await verdict(pad(65_536))).toBe("ok");
    expect(await verdict(pad(65_537))).toBe("too_long");
    // Bytes, not characters: 32,769 two-byte characters are over the limit.
    expect(await verdict(`SELECT N'${"é".repeat(32_769)}' AS n`)).toBe("too_long");
  });

  it("tsql_deeply_nested_query_refused_as_query_check", async () => {
    expect(await verdict(`SELECT ${"(".repeat(20_000)}1${")".repeat(20_000)} AS n`)).toBe("unsupported");
    expect(await verdict(`SELECT ${"- ".repeat(30_000)}1 AS n`)).toBe("unsupported");
    let nested = "SELECT 1 AS n";
    for (let i = 0; i < 2_000; i++) nested = `SELECT d.n FROM (${nested}) AS d`;
    expect(await verdict(nested)).toBe("unsupported");
    expect(await verdict(`SELECT 1 AS n WHERE ${"NOT ".repeat(15_000)}1 = 1`)).toBe("unsupported");
  });
});
