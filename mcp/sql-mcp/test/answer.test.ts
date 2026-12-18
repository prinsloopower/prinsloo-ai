import { describe, expect, it } from "vitest";
import { answerDatabaseError } from "../src/tools/answer.js";

describe("a Database error's answer", () => {
  it("database_error_says_a_paused_database_may_be_waking", () => {
    const text = answerDatabaseError("connection", "an-id").result.content[0]!.text;
    expect(text).toContain("The database could not be reached.");
    // The Agent is told to wait, because trying again at once fails the same way.
    expect(text).toMatch(/waking.*wait a minute.*try once more/);
    // Only a connection failure can be a database that is waking.
    for (const other of ["timeout", "permission", "constraint", "other"] as const) {
      expect(answerDatabaseError(other, "an-id").result.content[0]!.text).not.toMatch(/waking/);
    }
  });
});
