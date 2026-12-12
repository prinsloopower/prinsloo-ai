/**
 * The benchmark command (S-004): `npm run benchmark -- <deployment-url> [--runs N] [--image-tag <tag>]`.
 * Needs ANTHROPIC_API_KEY in the environment, and a browser for the first Sign-in.
 */
import { readFileSync } from "node:fs";
import Anthropic from "@anthropic-ai/sdk";
import { benchmarkCommand } from "./src/command.js";
import { machine } from "./src/machine.js";
import { credentialsInUse } from "./src/report.js";
import { signedInServer } from "./src/server.js";

const { signIn, ...here } = machine();
// One browser Sign-in at most, at the start; renewals mid-run use the cached Refresh token only (D-098).
const issued: string[] = [];
process.exitCode = await benchmarkCommand(process.argv.slice(2), {
  ...here,
  connect: (deploymentUrl) => signedInServer(deploymentUrl, signIn, Date.now, issued),
  secrets: () => [...credentialsInUse(process.env, signIn.cachePath), ...issued].filter(Boolean),
  questionFile: readFileSync("bench/questions.json"),
  model: () => {
    const anthropic = new Anthropic();
    return (params) => anthropic.messages.stream(params).finalMessage();
  },
});
