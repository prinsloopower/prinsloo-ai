import { describe, expect, it } from "vitest";
import { checkMssqlPlan, classifyMssqlError, mssqlPlanFailure } from "../../src/engine/mssql.js";

const serverError = (number: number) => Object.assign(new Error("driver text naming it_plan.secret"), { number, code: "EREQUEST" });

describe("the MS SQL Server plan step's failures", () => {
  it("mssql_plan_connection_failure_is_connection_error", () => {
    // A connection lost while planning, or a socket error, is a Database error, not a Refusal.
    for (const error of [Object.assign(new Error("socket hang up"), { code: "ESOCKET" }), Object.assign(new Error("closed"), { code: "ECONNCLOSED" })]) {
      const outcome = mssqlPlanFailure(error);
      expect(outcome).toEqual({ kind: "error", error, sent: false, ms: 0 });
      expect(classifyMssqlError(error)).toBe("connection");
    }
    // SHOWPLAN denied depends on the Deployment, not the query: a permission error.
    expect(mssqlPlanFailure(serverError(262))).toMatchObject({ kind: "error", sent: false });
    // Anything else SQL Server raised while planning is a Refusal with one sentence.
    for (const n of [208, 207, 229, 230, 209, 4104, 102]) expect(mssqlPlanFailure(serverError(n)), String(n)).toEqual({ kind: "plan_refused", unaccounted: false });
  });
});

describe("the MS SQL Server plan step's relations", () => {
  const ORDERS = { schema: "sales", table: "orders" };
  const INTERNAL_ID = "11111111-2222-3333-4444-555555555555";
  const at = (database: string, table = "orders") => `Database="[${database}]" Schema="[sales]" Table="[${table}]"`;
  const plan = (body: string) =>
    `<ShowPlanXML><BatchSequence><Batch><Statements><StmtSimple StatementType="SELECT">${body}</StmtSimple></Statements></Batch></BatchSequence></ShowPlanXML>`;

  it("mssql_plan_compares_only_objects_and_columns", () => {
    // Azure SQL Database names the statistics' database by an internal ID. The optimizer's notes are not reads.
    const notes =
      `<OptimizerStatsUsage><StatisticsInfo ${at(INTERNAL_ID)} Statistics="[_WA_Sys_1]"/></OptimizerStatsUsage>` +
      `<MissingIndexes><MissingIndexGroup><MissingIndex ${at(INTERNAL_ID)}/></MissingIndexGroup></MissingIndexes>`;
    const reads = `<RelOp><ColumnReference ${at("shop")} Column="id"/><Object ${at("shop")}/></RelOp>`;
    expect(checkMssqlPlan(plan(notes + reads), "shop", [ORDERS])).toBeUndefined();
    // What the plan reads is still compared, by database and by table.
    for (const read of [`<Object ${at("other")}/>`, `<Object ${at("shop", "secret")}/>`, `<ColumnReference ${at("other")} Column="id"/>`, `<ColumnReference ${at("shop", "secret")} Column="id"/>`]) {
      expect(checkMssqlPlan(plan(notes + reads + read), "shop", [ORDERS]), read).toEqual({ kind: "plan_refused", unaccounted: true });
    }
  });
});
