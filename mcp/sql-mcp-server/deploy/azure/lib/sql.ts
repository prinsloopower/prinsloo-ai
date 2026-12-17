import mssql from "mssql";
import type { SqlAuth, SqlSession, SqlTarget } from "./deps.js";

const CONNECT_MS = 15_000;
const STATEMENT_MS = 60_000;

/**
 * One connection to the Database, always encrypted, with the server's certificate checked. `server`
 * may name a port after a comma, as a connection string does.
 */
export async function connectSql(target: SqlTarget, auth: SqlAuth): Promise<SqlSession> {
  const [server, port] = target.server.split(",") as [string, string | undefined];
  const pool = new mssql.ConnectionPool({
    server,
    port: port ? Number(port) : 1433,
    database: target.database,
    connectionTimeout: CONNECT_MS,
    requestTimeout: STATEMENT_MS,
    // The one connection is kept, so the firewall cannot refuse a later one part-way.
    pool: { max: 1, min: 1 },
    options: { encrypt: true, trustServerCertificate: false },
    ...("token" in auth
      ? { authentication: { type: "azure-active-directory-access-token", options: { token: auth.token } } }
      : { user: auth.user, password: auth.password }),
  });
  // Without a listener, an error on an idle connection would end the process.
  pool.on("error", () => undefined);
  await pool.connect();
  try {
    // `connect` signs in, closes that connection, and opens another for the first statement. Azure can let
    // the first through and refuse the second while it applies a firewall change, so this opens the second here.
    await pool.request().batch("SELECT 1");
  } catch (e) {
    await pool.close().catch(() => undefined);
    throw e;
  }
  return {
    query: async <T>(sql: string) => ((await pool.request().batch(sql)).recordset ?? []) as unknown as T[],
    close: () => pool.close(),
  };
}

/** Why a connection failed, as far as setup acts on it. */
export type ConnectProblem = { kind: "firewall"; address: string } | { kind: "public_access_off" | "paused" | "no_answer" | "refused" | "unreachable" };

/** SQL Server's own words decide, because at connect time the driver keeps no error number. */
export function connectProblem(error: unknown): ConnectProblem {
  const { message = "", code } = (error ?? {}) as { message?: string; code?: string };
  const address = /Client with IP address '([\d.]+)' is not allowed/.exec(message)?.[1];
  if (address) return { kind: "firewall", address };
  if (/Deny Public Network Access/i.test(message)) return { kind: "public_access_off" };
  if (/is not currently available/i.test(message)) return { kind: "paused" };
  // A paused database can also do this while it wakes, and so does a network that blocks the port.
  if (code === "ETIMEOUT") return { kind: "no_answer" };
  if (/Login failed|Cannot open database|The login failed/i.test(message)) return { kind: "refused" };
  return { kind: "unreachable" };
}
