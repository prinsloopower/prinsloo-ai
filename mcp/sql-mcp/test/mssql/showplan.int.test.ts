import { afterAll, describe, expect, it } from "vitest";
import { bypassesGrants } from "../../src/visibility.js";
import { READER, READER_PASSWORD } from "./connection.js";
import { databaseAs } from "./fixtures.js";

// SQL Server 2022 from `npm run db:mssql:seed`, read as the seeded sqlmcp_reader.
const reader = databaseAs(READER, READER_PASSWORD);
afterAll(() => reader.close());

describe("the seeded reader", () => {
  it("mssql_fixture_reader_holds_showplan", async () => {
    // The plan step needs SHOWPLAN; the account check still passes the reader that holds it.
    const outcome = await reader.query("SELECT 1 AS one", [], 10);
    expect(outcome).toMatchObject({ kind: "ok", run: { rows: [[1]] } });
    const flags = await reader.accountFlags();
    expect(flags.unlisted).toBe(false);
    expect(bypassesGrants(flags)).toBe(false);
  });
});
