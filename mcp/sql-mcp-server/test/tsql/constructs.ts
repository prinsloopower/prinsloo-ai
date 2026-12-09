/**
 * One query per construct the Query check accepts on MS SQL Server, over `test/mssql/schema.sql`'s
 * tables as `sqlmcp_reader` sees them: `orders` whole, and `customers (id, name, region)`.
 * The T-SQL parser must accept each, and Docker SQL Server must run each.
 */
export const SUPPORTED: Record<string, string> = {
  select: "SELECT o.id, o.total FROM sqlmcp_test.orders AS o",
  selectWithoutFrom: "SELECT GETDATE() AS now",
  castBit: "SELECT CAST(1 AS bit) AS b",
  scalarSubqueryWithoutFrom: "SELECT (SELECT COUNT(o.id) FROM sqlmcp_test.orders AS o) AS n",
  with: "WITH big AS (SELECT o.id, o.total FROM sqlmcp_test.orders AS o WHERE o.total > 50) SELECT b.id FROM big AS b",
  withColumns: "WITH t (n) AS (SELECT o.id FROM sqlmcp_test.orders AS o) SELECT t.n FROM t",
  recursiveCte: "WITH r (n) AS (SELECT 1 UNION ALL SELECT r.n + 1 FROM r WHERE r.n < 3) SELECT r.n FROM r",
  innerJoin: "SELECT o.id, c.name FROM sqlmcp_test.orders AS o INNER JOIN sqlmcp_test.customers AS c ON c.id = o.customer_id",
  join: "SELECT o.id, c.name FROM sqlmcp_test.orders o JOIN sqlmcp_test.customers c ON c.id = o.customer_id",
  outerJoins:
    "SELECT o.id, c.name FROM sqlmcp_test.orders AS o LEFT OUTER JOIN sqlmcp_test.customers AS c ON c.id = o.customer_id " +
    "RIGHT JOIN sqlmcp_test.customers AS d ON d.id = c.id FULL JOIN sqlmcp_test.orders AS e ON e.id = o.id",
  crossJoin: "SELECT o.id, c.id FROM sqlmcp_test.orders AS o CROSS JOIN sqlmcp_test.customers AS c",
  commaJoin: "SELECT o.id, c.id FROM sqlmcp_test.orders AS o, sqlmcp_test.customers AS c WHERE c.id = o.customer_id",
  parenthesisedJoin: "SELECT o.id FROM (sqlmcp_test.orders AS o JOIN sqlmcp_test.customers AS c ON c.id = o.customer_id)",
  crossApply:
    "SELECT c.name, l.id FROM sqlmcp_test.customers AS c " +
    "CROSS APPLY (SELECT TOP 1 o.id FROM sqlmcp_test.orders AS o WHERE o.customer_id = c.id ORDER BY o.placed_at DESC) AS l",
  outerApply: "SELECT c.name, l.n FROM sqlmcp_test.customers AS c OUTER APPLY (SELECT COUNT(o.id) AS n FROM sqlmcp_test.orders AS o WHERE o.customer_id = c.id) AS l",
  where: "SELECT o.id FROM sqlmcp_test.orders AS o WHERE o.total BETWEEN 1 AND 100 AND o.notes IS NOT NULL OR NOT o.id IN (1, 2)",
  groupByHaving: "SELECT o.customer_id, SUM(o.total) AS t FROM sqlmcp_test.orders AS o GROUP BY o.customer_id HAVING SUM(o.total) > 10",
  rollup: "SELECT c.region, COUNT(c.id) AS n FROM sqlmcp_test.customers AS c GROUP BY ROLLUP (c.region)",
  cube: "SELECT c.region, c.name, COUNT(c.id) AS n FROM sqlmcp_test.customers AS c GROUP BY CUBE (c.region, c.name)",
  groupingSets: "SELECT c.region, c.name, COUNT(c.id) AS n FROM sqlmcp_test.customers AS c GROUP BY GROUPING SETS ((c.region), (c.name), ())",
  orderBy: "SELECT o.id, o.total FROM sqlmcp_test.orders AS o ORDER BY o.total DESC, o.id ASC",
  orderByOrdinal: "SELECT o.id, o.total FROM sqlmcp_test.orders AS o ORDER BY 2",
  orderByAlias: "SELECT o.total AS amount FROM sqlmcp_test.orders AS o ORDER BY amount",
  top: "SELECT TOP 5 o.id FROM sqlmcp_test.orders AS o ORDER BY o.id",
  topParenthesised: "SELECT TOP (1 + 1) o.id FROM sqlmcp_test.orders AS o",
  offsetFetch: "SELECT o.id FROM sqlmcp_test.orders AS o ORDER BY o.id OFFSET 1 ROWS FETCH NEXT 1 ROWS ONLY",
  offsetFetchFirst: "SELECT o.id FROM sqlmcp_test.orders AS o ORDER BY o.id OFFSET 0 ROW FETCH FIRST 1 ROW ONLY",
  offsetOnly: "SELECT o.id FROM sqlmcp_test.orders AS o ORDER BY o.id OFFSET 1 ROWS",
  distinct: "SELECT DISTINCT c.region FROM sqlmcp_test.customers AS c",
  all: "SELECT ALL c.region FROM sqlmcp_test.customers AS c",
  union: "SELECT c.id FROM sqlmcp_test.customers AS c UNION SELECT o.id FROM sqlmcp_test.orders AS o",
  unionAllOrderBy: "SELECT c.id AS n FROM sqlmcp_test.customers AS c UNION ALL SELECT o.id FROM sqlmcp_test.orders AS o ORDER BY n",
  intersectExcept:
    "(SELECT c.id FROM sqlmcp_test.customers AS c INTERSECT SELECT o.customer_id FROM sqlmcp_test.orders AS o) EXCEPT SELECT o.id FROM sqlmcp_test.orders AS o",
  derived: "SELECT d.total FROM (SELECT o.total FROM sqlmcp_test.orders AS o) AS d",
  derivedColumns: "SELECT d.t FROM (SELECT o.total FROM sqlmcp_test.orders AS o) d (t)",
  derivedOffset: "SELECT d.id FROM (SELECT o.id FROM sqlmcp_test.orders AS o ORDER BY o.id OFFSET 0 ROWS) AS d",
  inSubquery: "SELECT c.name FROM sqlmcp_test.customers AS c WHERE c.id IN (SELECT o.customer_id FROM sqlmcp_test.orders AS o)",
  notInSubquery: "SELECT c.name FROM sqlmcp_test.customers AS c WHERE c.id NOT IN (SELECT TOP 1 o.customer_id FROM sqlmcp_test.orders AS o ORDER BY o.id)",
  exists: "SELECT c.name FROM sqlmcp_test.customers AS c WHERE EXISTS (SELECT 1 FROM sqlmcp_test.orders AS o WHERE o.customer_id = c.id)",
  anyAll: "SELECT o.id FROM sqlmcp_test.orders AS o WHERE o.total > ALL (SELECT p.total FROM sqlmcp_test.orders AS p WHERE p.id < 0) AND o.id = ANY (SELECT q.id FROM sqlmcp_test.orders AS q) AND o.id <> SOME (SELECT 0)",
  scalarSubquery: "SELECT c.name, (SELECT COUNT(o.id) FROM sqlmcp_test.orders AS o WHERE o.customer_id = c.id) AS n FROM sqlmcp_test.customers AS c",
  simpleCase: "SELECT CASE c.region WHEN N'North' THEN 1 WHEN N'South' THEN 2 ELSE 0 END AS r FROM sqlmcp_test.customers AS c",
  searchedCase: "SELECT CASE WHEN o.total > 100 THEN 'big' ELSE 'small' END AS size FROM sqlmcp_test.orders AS o",
  casts:
    "SELECT CAST(o.total AS int) AS a, TRY_CAST(o.notes AS int) AS b, CONVERT(varchar(10), o.placed_at, 23) AS c, " +
    "CONVERT(nvarchar(max), o.id) AS d, CAST(o.total AS decimal(12, 4)) AS e FROM sqlmcp_test.orders AS o",
  atTimeZone:
    "SELECT CAST(o.placed_at AT TIME ZONE 'UTC' AT TIME ZONE 'South Africa Standard Time' AS date) AS d FROM sqlmcp_test.orders AS o",
  like: "SELECT c.name FROM sqlmcp_test.customers AS c WHERE c.name LIKE N'A%' AND c.name NOT LIKE N'!_%' ESCAPE N'!'",
  arithmetic: "SELECT -o.total + 1 AS a, o.total * 2 / 3 % 4 AS b, N'#' + CAST(o.id AS nvarchar(10)) AS c FROM sqlmcp_test.orders AS o",
  comparisons: "SELECT o.id FROM sqlmcp_test.orders AS o WHERE o.id = 1 OR o.id <> 2 OR o.id != 3 OR o.id < 4 OR o.id > 5 OR o.id <= 6 OR o.id >= 7 OR o.id !< 8 OR o.id !> 9",
  aggregates:
    "SELECT COUNT(*) AS a, COUNT_BIG(*) AS b, COUNT(DISTINCT o.customer_id) AS c, SUM(o.total) AS d, AVG(o.total) AS e, MIN(o.id) AS f, " +
    "MAX(o.id) AS g, STDEV(o.total) AS h, STDEVP(o.total) AS i, VAR(o.total) AS j, VARP(o.total) AS k FROM sqlmcp_test.orders AS o",
  stringAgg: "SELECT STRING_AGG(c.name, N', ') WITHIN GROUP (ORDER BY c.name) AS names FROM sqlmcp_test.customers AS c",
  windows:
    "SELECT ROW_NUMBER() OVER (PARTITION BY o.customer_id ORDER BY o.placed_at) AS a, RANK() OVER (ORDER BY o.total) AS b, " +
    "DENSE_RANK() OVER (ORDER BY o.total) AS c, PERCENT_RANK() OVER (ORDER BY o.total) AS d, CUME_DIST() OVER (ORDER BY o.total) AS e, " +
    "NTILE(2) OVER (ORDER BY o.total) AS f, LAG(o.total) OVER (ORDER BY o.id) AS g, LEAD(o.total, 1, 0) OVER (ORDER BY o.id) AS h, " +
    "FIRST_VALUE(o.total) OVER (ORDER BY o.id) AS i, LAST_VALUE(o.total) OVER (ORDER BY o.id ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING) AS j " +
    "FROM sqlmcp_test.orders AS o",
  windowedSum:
    "SELECT SUM(o.total) OVER (ORDER BY o.placed_at ROWS BETWEEN 1 PRECEDING AND CURRENT ROW) AS running, " +
    "SUM(o.total) OVER (PARTITION BY o.customer_id ORDER BY o.id RANGE UNBOUNDED PRECEDING) AS r FROM sqlmcp_test.orders AS o",
  dates:
    "SELECT GETDATE() AS a, GETUTCDATE() AS b, SYSDATETIME() AS c, DATEADD(month, 1, o.placed_at) AS d, DATEDIFF(day, o.placed_at, GETDATE()) AS e, " +
    "DATEDIFF_BIG(ss, o.placed_at, GETDATE()) AS f, DATEPART(yyyy, o.placed_at) AS g, DATENAME(weekday, o.placed_at) AS h, " +
    "DATEFROMPARTS(2026, 1, 1) AS i, DATETRUNC(day, o.placed_at) AS j, EOMONTH(o.placed_at) AS k, YEAR(o.placed_at) AS l, " +
    "MONTH(o.placed_at) AS m, DAY(o.placed_at) AS n FROM sqlmcp_test.orders AS o",
  text:
    "SELECT LOWER(c.name) AS a, UPPER(c.name) AS b, LEN(c.name) AS c, SUBSTRING(c.name, 1, 2) AS d, TRIM(c.name) AS e, " +
    "TRIM(N'A' FROM c.name) AS f, LTRIM(c.name) AS g, RTRIM(c.name) AS h, REPLACE(c.name, N'a', N'b') AS i, CONCAT(c.name, c.region) AS j, " +
    "CONCAT_WS(N'-', c.name, c.region) AS k, LEFT(c.name, 1) AS l, RIGHT(c.name, 1) AS m, CHARINDEX(N'a', c.name) AS n, " +
    "REPLICATE(N'x', 2) AS p FROM sqlmcp_test.customers AS c",
  numeric:
    "SELECT ABS(o.total) AS a, ROUND(o.total, 1) AS b, CEILING(o.total) AS c, FLOOR(o.total) AS d, POWER(o.total, 2) AS e, " +
    "SQRT(o.total) AS f, SIGN(o.total) AS g FROM sqlmcp_test.orders AS o",
  conditional:
    "SELECT COALESCE(o.notes, N'') AS a, NULLIF(o.total, 0) AS b, ISNULL(o.notes, N'-') AS c, IIF(o.total > 100, 1, 0) AS d FROM sqlmcp_test.orders AS o",
  nulls: "SELECT NULL AS n, o.id FROM sqlmcp_test.orders AS o WHERE o.notes IS NULL",
  delimited: "SELECT [o].[id], \"o\".\"total\" FROM [sqlmcp_test].[orders] AS [o]",
  unaliasedTable: "SELECT orders.id, sqlmcp_test.orders.total FROM sqlmcp_test.orders",
  bracketedName: "SELECT x.id FROM sqlmcp_test.[a.b]]c] AS x",
  semicolon: "SELECT o.id FROM sqlmcp_test.orders AS o; -- done",
  comments: "SELECT /* the id */ o.id -- and nothing else\nFROM sqlmcp_test.orders AS o",
};
