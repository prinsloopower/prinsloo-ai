import { ROW_LIMIT_MAX, parseBoundary } from "../../../src/config.js";

/** A table the Database administrator chose, and its columns when it is not all of them. */
export type Chosen = { schema: string; table: string; columns?: string[] };

export type ValueName =
  | "app-name"
  | "subscription"
  | "database-server"
  | "database"
  | "resource-group"
  | "region"
  | "audit-retention-days"
  | "tables"
  | "database-account"
  | "boundary"
  | "row-limit"
  | "account-by"
  | "sign-in-by"
  | "client-id";

/** One value setup needs. The prompts, the `values` form and the guide's table all come from these. */
export type Value = {
  name: ValueName;
  /** What it is for. */
  purpose: string;
  /** Where to find it, or how to choose it. */
  source: string;
  /** What setup uses when it is not set, in words; absent when it must be given. */
  default?: string;
  /** The value as it is saved. Throws `InvalidValue`, saying what to give instead. */
  read(text: string): string;
};

export class InvalidValue extends Error {}
const invalid = (problem: string): never => {
  throw new InvalidValue(problem);
};

const matching = (re: RegExp, problem: string, tidy: (v: string) => string = (v) => v) => (text: string) => {
  const v = tidy(text.trim());
  return re.test(v) ? v : invalid(problem);
};
const wholeNumber = (min: number, max: number) => (text: string) => {
  const v = text.trim();
  return /^\d{1,6}$/.test(v) && Number(v) >= min && Number(v) <= max ? String(Number(v)) : invalid(`Give a whole number from ${min} to ${max.toLocaleString("en")}.`);
};
const GUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const lower = (v: string) => v.toLowerCase();
const who = matching(/^(?:setup|administrator)$/, "Give setup, or administrator if another person will do it.", lower);

/** A name as a person types it: plain, or in SQL Server's brackets. */
const NAME = String.raw`\[(?:[^\]]|\]\])+\]|[\p{L}_][\p{L}\p{N}_]*`;
const plainName = (typed: string) => (typed.startsWith("[") ? typed.slice(1, -1).replace(/]]/g, "]") : typed);
/** A list of schemas. PowerShell takes the quotes out of JSON before a command sees it, so JSON cannot be the only way. */
const SCHEMAS = new RegExp(`^(?:${NAME})(?:\\s*,\\s*(?:${NAME}))*$`, "u");

/** The Database account's name when none is set. */
export const DEFAULT_ACCOUNT = "sqlmcp_reader";
/** The Server's own Row limit when none is set. */
export const DEFAULT_ROW_LIMIT = "500";
/** Names SQL Server keeps for itself, which no Database account may take. */
const RESERVED = new Set(["dbo", "guest", "public", "sys", "sa", "information_schema"]);

export const VALUES: Value[] = [
  {
    name: "app-name",
    purpose: "names the Deployment, and becomes part of its address",
    source: "choose one, such as `sql-mcp`: 2 to 32 lowercase letters, digits and dashes, starting with a letter",
    read: matching(/^(?!.*--)[a-z][a-z0-9-]{0,30}[a-z0-9]$/, "Use 2 to 32 lowercase letters, digits and single dashes, starting with a letter and not ending with a dash."),
  },
  {
    name: "subscription",
    purpose: "the Azure subscription that holds the Database server, and will hold the Deployment",
    source: "`check` lists those your Azure sign-in reaches, with their ids",
    default: "the only one your sign-in reaches",
    read: matching(GUID, "Give the subscription's id, which check lists.", lower),
  },
  {
    name: "database-server",
    purpose: "the Azure SQL server that holds the Database",
    source: "`check` lists those in the subscription; in the Azure portal, under SQL servers",
    default: "the only one in the subscription",
    read: matching(/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/, "Give the server's name, such as contoso-sql.", (v) => lower(v).replace(/\.database\.windows\.net$/, "")),
  },
  {
    name: "database",
    purpose: "the Database Staff members will ask about",
    source: "`check` lists those on the server",
    default: "the only one on the server",
    read: matching(/^(?!master$)[^\p{C}<>*%&:\\/?]{1,128}$/iu, "Give the database's name. It cannot be master."),
  },
  {
    name: "resource-group",
    purpose: "the Azure resource group the Deployment goes into",
    source: "one `check` lists, or a new name, which setup then creates",
    read: matching(/^[\p{L}\p{N}_().-]{0,89}[\p{L}\p{N}_()-]$/u, "Use up to 90 letters, digits, underscores, brackets, dashes and dots, not ending with a dot."),
  },
  {
    name: "region",
    purpose: "the Azure region for a new resource group; an existing one keeps its own",
    source: "a region's short name, such as `westeurope`",
    default: "the Database server's",
    read: matching(/^[a-z][a-z0-9]{2,40}$/, "Give the region's short name, such as westeurope.", (v) => lower(v).replace(/\s+/g, "")),
  },
  {
    name: "audit-retention-days",
    purpose: "how many days Azure keeps Audit records",
    source: "your organisation's retention policy: 30 to 730",
    read: wholeNumber(30, 730),
  },
  {
    name: "tables",
    purpose: "the tables, and the columns where not all of them, that the Agent may read",
    source: "the Database administrator's choice, from `tables` or typed in, such as `sales.orders, sales.customers(id, name)`, or `\"@<file>\"`, a file in this folder with the same list",
    read: (text) => formatTables(parseTables(text)),
  },
  {
    name: "database-account",
    purpose: "the Database account the Server connects as, used by this Deployment alone",
    source: "a new name; setup makes the account",
    default: `\`${DEFAULT_ACCOUNT}\``,
    read: (text) => {
      const v = matching(/^[A-Za-z_][A-Za-z0-9_]{0,62}$/, "Use letters, digits and underscores, starting with a letter.")(text);
      return RESERVED.has(v.toLowerCase()) ? invalid(`${v} is SQL Server's own. Choose a new name, such as ${DEFAULT_ACCOUNT}.`) : v;
    },
  },
  {
    name: "boundary",
    purpose: "the Boundary, which narrows what the account can read to some schemas",
    source: "the schemas to keep to, such as `sales, finance`, or `\"@<file>\"`, a file in this folder with JSON that can leave tables out too; `plan` suggests one when it is needed",
    default: "none: the grants alone decide",
    read: (text) => {
      const v = text.trim();
      if (v === "" || v.toLowerCase() === "none") return "";
      if (SCHEMAS.test(v)) return JSON.stringify({ schemas: v.match(new RegExp(NAME, "gu"))!.map(plainName) });
      // Written again as one line, because a file's line breaks would end the parameter that carries it.
      return parseBoundary(v) ? JSON.stringify(JSON.parse(v)) : invalid('Give none, or the schemas to keep to, such as sales, finance. To leave tables out too, save JSON such as {"schemas":["sales"],"exclude":[["sales","payroll"]]} in a file here, and give "@<file>".');
    },
  },
  {
    name: "row-limit",
    purpose: "the Row limit: the most rows one query can return",
    source: `a whole number from 1 to ${ROW_LIMIT_MAX.toLocaleString("en")}`,
    default: DEFAULT_ROW_LIMIT,
    read: wholeNumber(1, ROW_LIMIT_MAX),
  },
  {
    name: "account-by",
    purpose: "who makes the Database account",
    source: "`setup`, or `administrator` if a Database administrator will run the SQL that `plan` prints",
    default: "`setup`, unless `check` finds you cannot",
    read: who,
  },
  {
    name: "sign-in-by",
    purpose: "who registers Sign-in in Entra ID",
    source: "`setup`, or `administrator` if another person will follow the steps that `apply` prints",
    default: "`setup`, unless `check` finds you cannot",
    read: who,
  },
  {
    name: "client-id",
    purpose: "the Application (client) ID, when another person registers Sign-in",
    source: "from the person who registered it",
    default: "none yet: `apply` stops and prints the steps for the person who registers it",
    read: matching(GUID, "Give the Application (client) ID, not the Object ID or the secret. It looks like 00000000-0000-0000-0000-000000000000.", lower),
  },
];

export const valueNamed = (name: string) => VALUES.find((v) => v.name === name);

/** A name as a person can type it back: plain, or in SQL Server's brackets when it needs them. */
export const shownName = (name: string) => (/^[\p{L}_][\p{L}\p{N}_]*$/u.test(name) ? name : `[${name.replace(/]/g, "]]")}]`);
export const shownTable = (t: { schema: string; table: string }) => `${shownName(t.schema)}.${shownName(t.table)}`;
const shownChoice = (t: Chosen) => `${shownTable(t)}${t.columns ? `(${t.columns.map(shownName).join(", ")})` : ""}`;
export const formatTables = (tables: Chosen[]) => tables.map(shownChoice).join(", ");

/** Reads a list of tables: `schema.table` or `schema.table(column, column)`, separated by commas or new lines. */
export function parseTables(text: string): Chosen[] {
  let at = 0;
  const skip = (re: RegExp) => {
    re.lastIndex = at;
    const m = re.exec(text);
    if (m) at += m[0].length;
    return m;
  };
  const where = () => (at >= text.length ? "at the end" : `at "${text.slice(at, at + 20)}"`);
  const name = (what: string): string => {
    skip(/\s*/y);
    const m = skip(new RegExp(NAME, "uy"));
    if (!m) return invalid(`Expected a ${what} ${where()}. Write tables as schema.table, or schema.table(column, column), and put a name with other characters in [brackets].`);
    return plainName(m[0]);
  };
  const tables: Chosen[] = [];
  for (;;) {
    skip(/[\s,]*/y);
    if (at >= text.length) break;
    const schema = name("schema");
    if (!skip(/\s*\./y)) invalid(`Expected a dot and a table after ${schema} ${where()}. Write every table with its schema, as schema.table.`);
    const chosen: Chosen = { schema, table: name("table") };
    if (skip(/[^\S\n]*\(/y)) {
      const columns = [name("column")];
      while (skip(/\s*,/y)) columns.push(name("column"));
      if (!skip(/\s*\)/y)) invalid(`Expected a comma or a closing bracket after ${columns.at(-1)} ${where()}.`);
      chosen.columns = [...new Set(columns)];
    }
    if (tables.some((t) => t.schema === chosen.schema && t.table === chosen.table)) invalid(`${shownTable(chosen)} is listed twice.`);
    tables.push(chosen);
    if (at < text.length && !skip(/[^\S\n]*(?:,|\r?\n|$)/y)) invalid(`Expected a comma or a new line after ${shownTable(chosen)} ${where()}.`);
  }
  return tables.length > 0 ? tables : invalid("Give at least one table, as schema.table.");
}
