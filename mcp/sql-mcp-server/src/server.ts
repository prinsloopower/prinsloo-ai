import { serve } from "@hono/node-server";
import { createApp } from "./app.js";
import { readTier } from "./config.js";
import { accountCheckSql, MssqlDatabase } from "./engine/mssql.js";
import { nodeDeps, readPort } from "./node-deps.js";
import { op } from "./oplog.js";

/** Node runtime adapter: the container image's entry point. Settings are read once, at process start. */
const port = readPort(process.env);
const tier = readTier(process.env);
if (process.argv.includes("--print-check-sql") && tier === undefined) {
  // A value that is no tier prints no check: the read-only one would mislead an account holding write grants.
  op("config_invalid", { variable: "PERMISSION_TIER" });
  process.exitCode = 1;
} else if (process.argv.includes("--print-check-sql")) {
  // The Azure SQL Database account check exactly as this build holds it, for running by hand with sqlcmd.
  process.stdout.write(`${accountCheckSql(true, tier)}\n`);
} else if (port === undefined) {
  // With no port there is nothing to answer a 503 on, so the process ends.
  op("config_invalid", { variable: "PORT" });
  process.exitCode = 1;
} else {
  serve({ fetch: createApp(nodeDeps(process.env, (connection, tier) => new MssqlDatabase(connection, MssqlDatabase.defaultPool, tier))).fetch, port });
}
