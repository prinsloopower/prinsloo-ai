import { describe, expect, it } from "vitest";
import { classifyMssqlError, mssqlPlanFailure } from "../../src/engine/mssql.js";

const serverError = (number: number) => Object.assign(new Error("driver text naming it_plan.secret"), { number, code: "EREQUEST" });

describe("the MS SQL Server plan step's failures", () => {
  it("mssql_plan_connection_failure_is_connection_error", () => {
    // A connection lost while planning, or a socket error, is a Database error, not a Refusal.
    for (const error of [Object.assign(new Error("socket hang up"), { code: "ESOCKET" }), Object.assign(new Error("closed"), { code: "ECONNCLOSED" })]) {
      const outcome = mssqlPlanFailure(error);
      expect(outcome).toEqual({ kind: "error", error, sent: false, ms: 0 });
      expect(classifyMssqlError(error)).toBe("connection");
    }
    // SHOWPLAN denied depends on the Deployment, not the query: a permission error (D-153).
    expect(mssqlPlanFailure(serverError(262))).toMatchObject({ kind: "error", sent: false });
    // Anything else SQL Server raised while planning is a Refusal with one sentence.
    for (const n of [208, 207, 229, 230, 209, 4104, 102]) expect(mssqlPlanFailure(serverError(n)), String(n)).toEqual({ kind: "plan_refused", unaccounted: false });
  });
});
