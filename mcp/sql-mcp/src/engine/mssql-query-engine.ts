import type { QueryEngine } from "./database.js";
import { redactTsql } from "./tsql-redact.js";
import { checkTsqlStructure } from "./tsql-structure.js";

/** MS SQL Server's half of the Query check and of Redaction: the Server's own T-SQL parser. */
export const mssqlQueryEngine: QueryEngine = {
  name: "T-SQL",
  checkStructure: checkTsqlStructure,
  redact: redactTsql,
};
