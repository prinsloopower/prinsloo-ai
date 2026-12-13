import { defineConfig } from "vitest/config";

/** The MS SQL Server integration tests, which make and drop logins and databases on the one Docker server. */
const MSSQL_INTEGRATION = ["test/mssql/**/*.int.test.ts", "test/**/*.mssql.int.test.ts"];

const shared = {
  // The MS SQL Server tests trust Docker's test CA in each test process.
  setupFiles: ["test/mssql/trust-ca.ts"],
  // Tests that start Node or tsx children run slowly while the image's bundle builds alongside them.
  testTimeout: 30_000,
};

export default defineConfig({
  test: {
    projects: [
      { test: { ...shared, name: "default", exclude: ["**/node_modules/**", "**/.git/**", ...MSSQL_INTEGRATION] } },
      // One file at a time: a login made or dropped in one file deadlocks the catalog reads of another.
      { test: { ...shared, name: "mssql", include: MSSQL_INTEGRATION, fileParallelism: false } },
    ],
  },
});
