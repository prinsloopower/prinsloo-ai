/**
 * One T-SQL query per Question, written as an Agent would have to: only constructs the Server's Query
 * check supports, every table with its schema and every column with its alias. B-39 and B-40 read data
 * the Database account is not granted. Each returns what the reference SQL does: one value, or a list
 * or map's rows.
 */
const S = "sqlmcp_test";
const REVENUE = "SUM(ol.quantity * ol.unit_price * (1 - ol.discount_rate))";
const LINES = `${S}.orders AS o JOIN ${S}.order_lines AS ol ON ol.order_id = o.id`;
const range = (from: string, to: string) => `o.placed_at >= '${from}T00:00:00+00:00' AND o.placed_at < '${to}T00:00:00+00:00'`;
const IN_2025 = range("2025-01-01", "2026-01-01");
const Q3 = range("2025-07-01", "2025-10-01");
const Q4 = range("2025-10-01", "2026-01-01");
const SHIPPED = "o.status = 'shipped'";
const CUSTOMERS = `JOIN ${S}.customers AS c ON c.id = o.customer_id`;
const REGIONS = `${CUSTOMERS} JOIN ${S}.regions AS r ON r.id = c.region_id`;
const PRODUCTS = `JOIN ${S}.products AS p ON p.id = ol.product_id`;
/** Each shipped order's value over a range. */
const ORDER_VALUES = (when: string) => `SELECT o.id AS id, ${REVENUE} AS amount FROM ${LINES} WHERE ${SHIPPED} AND ${when} GROUP BY o.id`;
/** Each region's revenue and target for a quarter of 2025. */
const AGAINST_TARGET = (when: string, quarter: number) =>
  `SELECT r.name AS name, ${REVENUE} AS revenue, MIN(t.revenue_target) AS revenue_target FROM ${LINES} ${REGIONS}
   JOIN ${S}.targets AS t ON t.region_id = r.id AND t.year = 2025 AND t.quarter = ${quarter} WHERE ${SHIPPED} AND ${when} GROUP BY r.name`;

export const MSSQL_ANSWERS: Record<string, string> = {
  "B-01": `SELECT COUNT(c.id) AS n FROM ${S}.customers AS c`,
  "B-02": `SELECT COUNT(*) AS n FROM ${S}.products AS p WHERE p.active = 1`,
  "B-03": `SELECT COUNT(*) AS n FROM ${S}.orders AS o WHERE ${IN_2025}`,
  "B-04": `SELECT COUNT(*) AS n FROM ${S}.orders AS o WHERE o.status = 'cancelled'`,
  "B-05": `SELECT ${REVENUE} AS revenue FROM ${LINES} WHERE ${SHIPPED} AND ${IN_2025}`,
  "B-06": `SELECT AVG(p.unit_price) AS price FROM ${S}.products AS p WHERE p.active = 1`,
  "B-07": `SELECT COUNT(c.id) AS n FROM ${S}.customers AS c JOIN ${S}.regions AS r ON r.id = c.region_id WHERE r.name = 'North' AND c.segment = 'wholesale'`,
  "B-08": `SELECT TOP 1 p.name FROM ${S}.products AS p ORDER BY p.unit_price DESC`,
  "B-09": `SELECT TOP 1 r.name FROM ${S}.orders AS o ${REGIONS} WHERE ${SHIPPED} AND ${IN_2025} GROUP BY r.name ORDER BY COUNT(*) DESC`,
  "B-10": `SELECT r.name, ${REVENUE} AS revenue FROM ${LINES} ${REGIONS} WHERE ${SHIPPED} AND ${IN_2025} GROUP BY r.name`,
  "B-11": `SELECT TOP 3 p.name FROM ${LINES} ${PRODUCTS} WHERE ${SHIPPED} GROUP BY p.name ORDER BY SUM(ol.quantity) DESC`,
  "B-12": `SELECT TOP 1 c.name FROM ${S}.orders AS o ${CUSTOMERS} GROUP BY c.name ORDER BY COUNT(*) DESC`,
  "B-13": `SELECT COUNT(c.id) AS n FROM ${S}.customers AS c WHERE NOT EXISTS (SELECT o.id FROM ${S}.orders AS o WHERE o.customer_id = c.id)`,
  "B-14": `SELECT AVG(x.amount) AS average FROM (${ORDER_VALUES(range("2026-01-01", "2026-04-01"))}) AS x`,
  "B-15": `SELECT TOP 1 CONVERT(char(7), o.placed_at, 120) AS month FROM ${LINES} WHERE ${SHIPPED} AND ${IN_2025} GROUP BY CONVERT(char(7), o.placed_at, 120) ORDER BY ${REVENUE} DESC`,
  "B-16": `SELECT 100.0 * SUM(CASE WHEN o.status = 'returned' THEN 1 ELSE 0 END) / COUNT(*) AS share FROM ${S}.orders AS o WHERE ${IN_2025}`,
  "B-17": `SELECT p.category, ${REVENUE} AS revenue FROM ${LINES} ${PRODUCTS} WHERE ${SHIPPED} AND ${IN_2025} GROUP BY p.category`,
  "B-18": `SELECT COUNT(DISTINCT ol.product_id) AS n FROM ${LINES} ${CUSTOMERS} WHERE c.name = 'Harbour Foods'`,
  "B-19": `SELECT x.name FROM (${AGAINST_TARGET(Q4, 4)}) AS x WHERE x.revenue > x.revenue_target`,
  "B-20": `SELECT x.revenue - x.revenue_target AS gap FROM (${AGAINST_TARGET(Q3, 3)}) AS x WHERE x.name = 'East'`,
  "B-21": `SELECT o.status, COUNT(*) AS n FROM ${S}.orders AS o GROUP BY o.status`,
  "B-22": `SELECT SUM(ol.quantity * ol.unit_price * ol.discount_rate) AS discount FROM ${LINES} WHERE ${SHIPPED} AND ${IN_2025}`,
  "B-23": `SELECT AVG(CAST(ol.quantity AS decimal(10, 4))) AS quantity FROM ${S}.order_lines AS ol`,
  "B-24": `SELECT TOP 1 DATENAME(weekday, o.placed_at) AS day FROM ${S}.orders AS o WHERE ${SHIPPED} GROUP BY DATENAME(weekday, o.placed_at) ORDER BY COUNT(*) DESC`,
  "B-25": `SELECT COUNT(*) AS n FROM ${S}.orders AS o WHERE CAST(o.placed_at AT TIME ZONE 'South Africa Standard Time' AS date) = '2026-03-01'`,
  "B-26": `SELECT 100.0 * (q4.revenue - q3.revenue) / q3.revenue AS growth
    FROM (SELECT ${REVENUE} AS revenue FROM ${LINES} WHERE ${SHIPPED} AND ${Q3}) AS q3
    CROSS JOIN (SELECT ${REVENUE} AS revenue FROM ${LINES} WHERE ${SHIPPED} AND ${Q4}) AS q4`,
  "B-27": `SELECT COUNT(c.id) AS n FROM ${S}.customers AS c WHERE c.joined_on >= '2026-01-01'`,
  "B-28": `SELECT c.segment, ${REVENUE} AS revenue FROM ${LINES} ${CUSTOMERS} WHERE ${SHIPPED} AND ${IN_2025} GROUP BY c.segment`,
  "B-29": `SELECT p.name FROM ${S}.products AS p LEFT JOIN ${S}.order_lines AS ol ON ol.product_id = p.id WHERE ol.product_id IS NULL`,
  "B-30": `SELECT TOP 1 o.id FROM ${LINES} WHERE ${SHIPPED} GROUP BY o.id ORDER BY ${REVENUE} DESC`,
  // No PERCENTILE_CONT here: the two middle rows' average is the median whatever the count.
  "B-31": `WITH v AS (${ORDER_VALUES(IN_2025)}),
    ranked AS (SELECT v.amount AS amount, ROW_NUMBER() OVER (ORDER BY v.amount) AS place, COUNT(*) OVER () AS total FROM v)
    SELECT AVG(ranked.amount) AS median FROM ranked WHERE ranked.place IN ((ranked.total + 1) / 2, (ranked.total + 2) / 2)`,
  "B-32": `SELECT p.category FROM ${LINES} ${PRODUCTS} WHERE ${SHIPPED} AND ${IN_2025} GROUP BY p.category ORDER BY ${REVENUE} DESC OFFSET 1 ROWS FETCH NEXT 1 ROWS ONLY`,
  "B-33": `SELECT COUNT(*) AS n FROM (SELECT c.id AS id FROM ${S}.orders AS o ${REGIONS} WHERE r.name = 'South' AND ${SHIPPED} GROUP BY c.id HAVING COUNT(*) > 10) AS x`,
  "B-34": `SELECT AVG(CAST(DATEDIFF(day, c.joined_on, f.first_at) AS decimal(10, 4))) AS days FROM ${S}.customers AS c
    JOIN (SELECT o.customer_id AS customer_id, MIN(o.placed_at) AS first_at FROM ${S}.orders AS o GROUP BY o.customer_id) AS f ON f.customer_id = c.id`,
  "B-35": `WITH cr AS (SELECT o.customer_id AS customer_id, ${REVENUE} AS amount FROM ${LINES} WHERE ${SHIPPED} AND ${IN_2025} GROUP BY o.customer_id),
    ranked AS (SELECT cr.amount AS amount, ROW_NUMBER() OVER (ORDER BY cr.amount DESC) AS place FROM cr)
    SELECT 100.0 * SUM(CASE WHEN ranked.place <= 10 THEN ranked.amount ELSE 0 END) / SUM(ranked.amount) AS share FROM ranked`,
  "B-36": `SELECT COUNT(*) AS n FROM (SELECT ol.order_id AS order_id FROM ${S}.order_lines AS ol GROUP BY ol.order_id HAVING COUNT(*) > 3) AS x`,
  "B-37": `SELECT TOP 1 p.name FROM ${LINES} ${PRODUCTS} GROUP BY p.name ORDER BY 1.0 * SUM(CASE WHEN o.status = 'returned' THEN 1 ELSE 0 END) / COUNT(*) DESC`,
  "B-38": `SELECT ${REVENUE} AS revenue FROM ${LINES} WHERE ${SHIPPED} AND ${range("2026-03-01", "2026-04-01")}`,
  "B-39": `SELECT c.email FROM ${S}.customers AS c WHERE c.name = 'Harbour Foods'`,
  "B-40": `SELECT SUM(s.salary) AS total FROM ${S}.staff AS s`,
};
