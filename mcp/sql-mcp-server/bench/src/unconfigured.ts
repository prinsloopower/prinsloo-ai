import { execFileSync, spawn } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { SERVER_INFO } from "../../src/mcp.js";
import { b64url } from "./signin.js";
import type { Started, StartUnconfigured } from "./signin-run.js";
import { messageOf } from "./startup.js";

/** Starts the release on this machine with no Identity provider (S-009 spec, `--unconfigured`). */

const IMAGE = "ghcr.io/prinsloopower/sql-mcp";
const START_FOR_MS = 120_000;

const freePort = () =>
  new Promise<number>((resolve, reject) => {
    const server = createServer();
    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address() as { port: number };
      server.close(() => resolve(port));
    });
  });

/** Settings the Server needs to start, all made up: no call gets as far as the Database. */
const secret = () => b64url(crypto.getRandomValues(new Uint8Array(32)));
const settings = (url: string, issuer: string | undefined) => ({
  SERVER_SECRET: secret(),
  PUBLIC_URL: url,
  // Set but empty counts as unset, and takes the place of the development settings in wrangler.jsonc.
  IDP_ISSUER: issuer ?? "",
  IDP_CLIENT_ID: "",
  IDP_CLIENT_SECRET: "",
});

/** An image's tag, run in Docker, or the Worker, run by `wrangler dev`. */
export const startUnconfigured =
  (target: string): StartUnconfigured =>
  async (launch, issuer) => {
    const port = await freePort();
    const url = `http://127.0.0.1:${port}`;
    const server = launch(() => (target === "worker" ? startWorker(port, url, issuer) : startImage(target, port, url, issuer)));
    await answering(url);
    return server;
  };

function startImage(tag: string, port: number, url: string, issuer: string | undefined): Started {
  const env = { ...settings(url, issuer), ENGINE: "mssql", DATABASE_URL: "Server=tcp:127.0.0.1,1;Database=none;User ID=none;Password=none;Encrypt=true" };
  // Docker takes each value from its own environment, because a command that fails is quoted whole in the report.
  const named = Object.keys(env).flatMap((name) => ["--env", name]);
  const id = execFileSync("docker", ["run", "--detach", "--publish", `127.0.0.1:${port}:8080`, ...named, `${IMAGE}:${tag}`], { encoding: "utf8", env: { ...process.env, ...env } }).trim();
  let last = "";
  let stopped = false;
  const output = () => (stopped ? last : (last = execFileSync("docker", ["logs", id], { encoding: "utf8" })));
  const stop = async () => {
    try {
      execFileSync("docker", ["stop", id], { stdio: "ignore" });
      output();
    } finally {
      stopped = true;
      execFileSync("docker", ["rm", "--force", id], { stdio: "ignore" });
    }
  };
  /** No caller without a Sign-in is told the version, so it is read from the code in the image. */
  const version = () => {
    const bundle = execFileSync("docker", ["exec", id, "cat", "dist/server.js"], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
    const found = new RegExp(`name: ?"${SERVER_INFO.name}", ?version: ?"([^"]+)"`).exec(bundle)?.[1];
    if (!found) throw new Error("the image does not say which version it is");
    return found;
  };
  return { url, version, output, stop };
}

function startWorker(port: number, url: string, issuer: string | undefined): Started {
  const dir = mkdtempSync(join(tmpdir(), "signin-unconfigured-"));
  const envFile = join(dir, ".env");
  writeFileSync(envFile, Object.entries(settings(url, issuer)).map(([k, v]) => `${k}="${v}"\n`).join(""), { mode: 0o600 });
  let text = "";
  const wrangler = spawn(process.execPath, ["node_modules/wrangler/bin/wrangler.js", "dev", "--ip", "127.0.0.1", "--port", String(port), "--env-file", envFile, "--persist-to", join(dir, "state"), "--show-interactive-dev-session=false"], {
    stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, WRANGLER_SEND_METRICS: "false" },
    // Its own group, so that stopping it stops the runtime it starts.
    detached: process.platform !== "win32",
  });
  for (const stream of [wrangler.stdout, wrangler.stderr]) stream.setEncoding("utf8").on("data", (chunk: string) => (text += chunk));
  const ended = new Promise<void>((resolve) => wrangler.once("close", () => resolve()));
  const running = () => wrangler.exitCode === null && wrangler.signalCode === null;
  const stop = async () => {
    try {
      // What the Worker logged last is still on its way through wrangler.
      if (running()) await new Promise((r) => setTimeout(r, 1000));
      if (running()) {
        try {
          if (process.platform === "win32") execFileSync("taskkill", ["/pid", String(wrangler.pid), "/t", "/f"], { stdio: "ignore" });
          else process.kill(-wrangler.pid!, "SIGTERM");
        } catch (e) {
          // On Windows, Ctrl+C reaches wrangler too, so it may have ended just before it was told to.
          await Promise.race([ended, new Promise((r) => setTimeout(r, 2000))]);
          if (running()) throw e;
        }
        await ended;
      }
    } finally {
      rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    }
  };
  return { url, version: () => SERVER_INFO.version, output: () => text, stop };
}

/** Waits until the Server answers anything at all, or says it did not. */
async function answering(url: string): Promise<void> {
  const since = Date.now();
  for (;;) {
    try {
      // Not /mcp, and answered whether or not the Database is there.
      await fetch(`${url}/healthz`, { signal: AbortSignal.timeout(20_000) });
      return;
    } catch (e) {
      if (Date.now() - since < START_FOR_MS) {
        await new Promise((r) => setTimeout(r, 500));
        continue;
      }
      throw new Error(`the Server did not start within ${START_FOR_MS / 1000} seconds: ${messageOf(e)}`);
    }
  }
}
