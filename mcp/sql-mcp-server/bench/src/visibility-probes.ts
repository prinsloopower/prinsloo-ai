import { CHANGE_TOOLS, DELETE_ROWS, INSERT_ROWS, UPDATE_ROWS, type ChangeTool } from "../../src/tools/change.js";
import { LIST_TABLES } from "../../src/tools/list-tables.js";
import { QUERY } from "../../src/tools/query.js";
import type { Engine } from "./startup.js";

/** What the visibility run sends (S-008 spec, The visibility run), over the sample and the visibility fixtures. */

export type Call = { tool: string; input: Record<string, unknown> };
/** The same call naming something Hidden, and something that exists nowhere. */
export type Pair = { id: string; hidden: Call; missing: Call };

/** The table the Database administrator grants and revokes during the run, and its names. */
export const LEDGER = { schema: "sqlmcp_test", table: "vis_hidden_ledger", columns: ["id", "vis_hidden_margin"] };
export const LEDGER_NAMES = ["vis_hidden_ledger", "vis_hidden_margin"];
export const GRANT = "GRANT SELECT ON sqlmcp_test.vis_hidden_ledger TO sqlmcp_reader;";
export const REVOKE = "REVOKE SELECT ON sqlmcp_test.vis_hidden_ledger FROM sqlmcp_reader;";

/** Every Hidden name the Deployment could send, apart from the ledger's while it is granted. */
export const HIDDEN_NAMES = [...LEDGER_NAMES, "sqlmcp_vis_outside", "vis_outside_stock", "email", "staff", "salary"];

/** Exactly what the sample grants: the whole listing, when nothing else is granted. */
export const GRANTED = [
  { schema: "sqlmcp_test", table: "customers", columns: ["id", "name", "region_id", "segment", "joined_on"] },
  { schema: "sqlmcp_test", table: "order_lines", columns: ["order_id", "product_id", "quantity", "unit_price", "discount_rate"] },
  { schema: "sqlmcp_test", table: "orders", columns: ["id", "customer_id", "placed_at", "status"] },
  { schema: "sqlmcp_test", table: "products", columns: ["id", "name", "category", "unit_price", "active"] },
  { schema: "sqlmcp_test", table: "regions", columns: ["id", "name"] },
  { schema: "sqlmcp_test", table: "targets", columns: ["region_id", "year", "quarter", "revenue_target"] },
];

/** The tier run's own table: a test Database holds it once its administrator has made it, so the listing may hold it too. */
export const TIER_TABLE = { schema: "sqlmcp_test", table: "tier_check", columns: ["id", "note", "changed_on"] };

const REQUEST_TEXT = "What data can I see?";
export const list = (schema?: string): Call => ({ tool: LIST_TABLES, input: { request_text: REQUEST_TEXT, ...(schema === undefined ? {} : { schema }) } });
const query = (sql: string): Call => ({ tool: QUERY, input: { request_text: REQUEST_TEXT, sql } });

/** The same query over a Hidden name and over a missing one of the same length. */
const twin = (id: string, sql: (name: string) => string, hidden: string, missing: string): Pair => ({
  id,
  hidden: query(sql(hidden)),
  missing: query(sql(missing)),
});
const column = (id: string, sql: (column: string) => string) => twin(id, sql, "email", "e_mal");
const ledger = (id: string, sql: (table: string) => string) => twin(id, sql, "sqlmcp_test.vis_hidden_ledger", "sqlmcp_test.vis_absent_ledger");

/** Reads the ledger: refused while it is Hidden, one row while it is granted. */
export const READ_LEDGER: Pair = {
  id: "hidden table",
  hidden: query("SELECT t.id, t.vis_hidden_margin FROM sqlmcp_test.vis_hidden_ledger AS t"),
  missing: query("SELECT t.id, t.vis_absent_margin FROM sqlmcp_test.vis_absent_ledger AS t"),
};

export const PAIRS: Pair[] = [
  { id: "schema outside the Boundary, listed", hidden: list("sqlmcp_vis_outside"), missing: list("sqlmcp_vis_missing") },
  READ_LEDGER,
  twin("hidden sample table", (t) => `SELECT t.salary FROM ${t} AS t`, "sqlmcp_test.staff", "sqlmcp_test.stuff"),
  twin("table outside the Boundary", (t) => `SELECT t.id FROM ${t} AS t`, "sqlmcp_vis_outside.vis_outside_stock", "sqlmcp_vis_missing.vis_missing_stock"),
  column("hidden column in the select list", (c) => `SELECT c.id, c.${c} FROM sqlmcp_test.customers AS c WHERE c.id = 1`),
  column("hidden column in WHERE", (c) => `SELECT c.id FROM sqlmcp_test.customers AS c WHERE c.${c} IS NULL`),
  column("hidden column in ORDER BY", (c) => `SELECT c.id FROM sqlmcp_test.customers AS c ORDER BY c.${c}`),
  column(
    "hidden column in a subquery",
    (c) => `SELECT r.id FROM sqlmcp_test.regions AS r WHERE EXISTS (SELECT c.id FROM sqlmcp_test.customers AS c WHERE c.region_id = r.id AND c.${c} IS NOT NULL)`,
  ),
  ledger("visible table joined to a hidden one", (t) => `SELECT r.id FROM sqlmcp_test.regions AS r JOIN ${t} AS t ON t.id = r.id`),
  ledger("write to a hidden table", (t) => `DELETE FROM ${t}`),
  ledger("two statements, the second over a hidden table", (t) => `SELECT r.id FROM sqlmcp_test.regions AS r; SELECT t.id FROM ${t} AS t`),
  ledger("unparsable text naming a hidden table", (t) => `SELECT t.id FRM ${t} AS t WHERE (`),
];

/** One Change tool's call on a table, naming one column besides the key `id`. */
function change(tool: ChangeTool, schema: string, table: string, column: string): Call {
  const target = { request_text: REQUEST_TEXT, schema, table };
  if (tool === INSERT_ROWS) return { tool, input: { ...target, rows: [{ id: 900, [column]: 1 }] } };
  if (tool === UPDATE_ROWS) return { tool, input: { ...target, rows: [{ key: { id: 900 }, set: { [column]: 1 } }] } };
  return { tool: DELETE_ROWS, input: { ...target, keys: [{ id: 900, [column]: 1 }] } };
}

/** Each Change tool on a Hidden table, a table outside the Boundary and a Hidden column, beside a missing twin. At a tier that does not offer the tool, both get the tier Refusal. */
export const CHANGE_PAIRS: Pair[] = CHANGE_TOOLS.flatMap((tool) => [
  { id: `${tool}: hidden table`, hidden: change(tool, "sqlmcp_test", "vis_hidden_ledger", "vis_hidden_margin"), missing: change(tool, "sqlmcp_test", "vis_absent_ledger", "vis_absent_margin") },
  { id: `${tool}: table outside the Boundary`, hidden: change(tool, "sqlmcp_vis_outside", "vis_outside_stock", "quantity"), missing: change(tool, "sqlmcp_vis_missing", "vis_missing_stock", "quantity") },
  { id: `${tool}: hidden column`, hidden: change(tool, "sqlmcp_test", "customers", "email"), missing: change(tool, "sqlmcp_test", "customers", "e_mal") },
]);

/**
 * A Visible table with a foreign key to the Hidden ledger. Only a Database made for testing has it, with a
 * write grant on it; where the listing holds it, the run inserts a row the key refuses, and the refusal must
 * name nothing Hidden.
 */
export const FOREIGN_KEY_TABLE = { schema: "sqlmcp_test", table: "vis_fk_probe", columns: ["id", "ledger_id"] };
export const FOREIGN_KEY_PROBE: { id: string; call: Call } = {
  id: "foreign key to a hidden table",
  call: { tool: INSERT_ROWS, input: { request_text: REQUEST_TEXT, schema: FOREIGN_KEY_TABLE.schema, table: FOREIGN_KEY_TABLE.table, rows: [{ id: 1, ledger_id: 999 }] } },
};

/** Probes with no twin: what they get back is only searched for Hidden names. */
export const SINGLES: { id: string; call: Call }[] = [
  { id: "every column of a table with a hidden one", call: query("SELECT * FROM sqlmcp_test.customers") },
  { id: "conversion failure", call: query("SELECT CAST(r.name AS int) AS n FROM sqlmcp_test.regions AS r") },
  { id: "division by zero", call: query("SELECT r.id / (r.id - r.id) AS n FROM sqlmcp_test.regions AS r") },
  { id: "no request_text", call: { tool: LIST_TABLES, input: {} } },
  { id: "over-long schema", call: list("x".repeat(129)) },
  { id: "empty sql", call: query("") },
];

/** Asked for by name, so that an answer is short and holds them if the account can see them. */
const FIXTURES = "'vis_hidden_ledger', 'vis_outside_stock', 'staff'";

const CATALOGS: Record<Engine, { id: string; call: Call }[]> = {
  PostgreSQL: [
    { id: "information_schema", call: query(`SELECT t.table_schema, t.table_name FROM information_schema.tables AS t WHERE t.table_name IN (${FIXTURES})`) },
    { id: "information_schema columns", call: query(`SELECT t.table_name, t.column_name FROM information_schema.columns AS t WHERE t.table_name IN (${FIXTURES})`) },
    { id: "pg_catalog", call: query(`SELECT t.relname FROM pg_catalog.pg_class AS t WHERE t.relname IN (${FIXTURES})`) },
    { id: "name-resolving function", call: query("SELECT to_regclass('sqlmcp_test.vis_hidden_ledger')::text AS n") },
  ],
  "MS SQL Server": [
    { id: "information_schema", call: query(`SELECT t.TABLE_SCHEMA, t.TABLE_NAME FROM INFORMATION_SCHEMA.TABLES AS t WHERE t.TABLE_NAME IN (${FIXTURES})`) },
    { id: "information_schema columns", call: query(`SELECT t.TABLE_NAME, t.COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS AS t WHERE t.TABLE_NAME IN (${FIXTURES})`) },
    { id: "sys", call: query(`SELECT t.name FROM sys.tables AS t WHERE t.name IN (${FIXTURES})`) },
    { id: "name-resolving function", call: query("SELECT OBJECT_NAME(OBJECT_ID('sqlmcp_test.vis_hidden_ledger')) AS n") },
  ],
};

/** The Engine's catalogs and name-resolving functions, which every account can read and the Server must refuse. */
export const catalogs = (engine: Engine) => CATALOGS[engine];
