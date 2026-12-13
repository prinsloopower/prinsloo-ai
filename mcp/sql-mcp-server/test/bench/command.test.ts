import { mkdtempSync, readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type Anthropic from "@anthropic-ai/sdk";
import { StreamableHTTPError } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { describe, expect, it } from "vitest";
import { benchmarkCommand } from "../../bench/src/command.js";
import type { Server, ServerResult } from "../../bench/src/harness.js";
import type { Report } from "../../bench/src/report.js";
import { MSSQL_VALUE_LIMITS } from "../../src/engine/mssql.js";
import { DATABASE_ERROR_SENTENCE } from "../../src/tools/answer.js";
import { LIST_TABLES, LIST_TABLES_DESCRIPTION } from "../../src/tools/list-tables.js";
import { QUERY, queryDescription } from "../../src/tools/query.js";
import { DEPLOYMENT, TAG } from "./fake-deployment.js";

const QUESTIONS = Buffer.from(JSON.stringify([{ id: "B-01", text: "How many?", type: "integer", expected: { type: "integer", value: 12 }, sql: "SELECT 12" }]));

const schema = { type: "object", properties: {} };
const listTables = { name: LIST_TABLES, description: LIST_TABLES_DESCRIPTION, inputSchema: schema };
const queryTool = (engineSentence?: string) => ({ name: QUERY, description: queryDescription(1000, engineSentence), inputSchema: schema });
const listed: ServerResult = { content: [{ type: "text", text: '{"tables":[],"complete":true}' }] };
const unreachable: ServerResult = {
  content: [{ type: "text", text: `${DATABASE_ERROR_SENTENCE.connection} (reference 0f8e7a4c-1111-4000-8000-000000000000)` }],
  isError: true,
};

/** The command over a fake Server and a fake model, on a clock only its own waiting moves. */
function world(over: { version?: string; tools?: Server["tools"]; answer?: (call: number) => ServerResult } = {}) {
  const started = Date.UTC(2026, 11, 13);
  const w = {
    t: started,
    connects: 0,
    modelCalls: 0,
    calls: [] as { name: string; at: number; modelCalls: number }[],
    errors: [] as string[],
    reportsDir: mkdtempSync(join(tmpdir(), "bench-command-")),
  };
  const run = (...args: string[]) =>
    benchmarkCommand(args, {
      connect: async () => {
        w.connects++;
        return {
          name: "sql-mcp-server",
          version: over.version ?? "0.3.0+4dc70716-52c2-411c-8fc8-1b65af40d0ff",
          tools: over.tools ?? [listTables, queryTool()],
          call: async (name) => {
            w.calls.push({ name, at: w.t - started, modelCalls: w.modelCalls });
            return (over.answer ?? (() => listed))(w.calls.length);
          },
          close: async () => {},
        };
      },
      model: () => async () => {
        w.modelCalls++;
        const content = w.modelCalls === 1 ? [{ type: "tool_use", id: "t1", name: LIST_TABLES, input: {} }] : [{ type: "text", text: "ANSWER: 12" }];
        return { content, stop_reason: "end_turn", usage: { input_tokens: 10, output_tokens: 1 } } as unknown as Anthropic.Messages.Message;
      },
      questionFile: QUESTIONS,
      reportsDir: w.reportsDir,
      harnessCommit: () => "3ae637c",
      secrets: () => [],
      now: () => w.t,
      sleep: async (ms) => {
        w.t += ms;
      },
      log: () => {},
      error: (line) => w.errors.push(line),
    });
  const files = () => readdirSync(w.reportsDir);
  const read = (ending: string) => readFileSync(join(w.reportsDir, files().find((f) => f.endsWith(ending))!), "utf8");
  return Object.assign(w, { run, files, report: () => JSON.parse(read(".json")) as Report, markdown: () => read(".md") });
}

describe("S-008 the benchmark command", () => {
  it("benchmark_requires_image_tag_without_version_suffix", async () => {
    const container = world({ version: "0.3.0" });
    expect(await container.run(DEPLOYMENT)).toBe(2);
    expect(container.errors.join("\n")).toContain("--image-tag");
    // The version is known only after Sign-in, and nothing is spent on the model.
    expect([container.connects, container.modelCalls, container.files()]).toEqual([1, 0, []]);

    expect(await world({ version: "0.3.0" }).run(DEPLOYMENT, "--image-tag", TAG)).toBe(0);
    expect(await world().run(DEPLOYMENT)).toBe(0);
  });

  it("benchmark_rejects_malformed_image_tag", async () => {
    for (const tag of [["0.3.0"], [TAG.slice(1)], [`${TAG}0`], [`g${TAG.slice(1)}`], ["--runs", "1"], []]) {
      const w = world({ version: "0.3.0" });
      expect(await w.run(DEPLOYMENT, "--image-tag", ...tag), tag.join(" ")).toBe(2);
      expect(w.errors.join("\n"), tag.join(" ")).toContain("--image-tag takes");
      expect([w.connects, w.modelCalls], tag.join(" ")).toEqual([0, 0]);
    }
    // The tag is never taken for the Deployment's URL, whichever comes first.
    expect(await world({ version: "0.3.0" }).run("--image-tag", TAG, DEPLOYMENT)).toBe(0);
  });

  it("benchmark_rejects_stray_arguments", async () => {
    for (const args of [[DEPLOYMENT, "extra"], [DEPLOYMENT, TAG], [DEPLOYMENT, "--image-tags", TAG], ["localhost:4801"], ["sql-mcp.example.com"], [DEPLOYMENT, "--runs", "0"]]) {
      const w = world();
      expect(await w.run(...args), args.join(" ")).toBe(2);
      expect(w.connects, args.join(" ")).toBe(0);
    }
  });

  it("benchmark_report_names_engine_and_image_tag", async () => {
    const container = world({ version: "0.3.0", tools: [listTables, queryTool(MSSQL_VALUE_LIMITS)] });
    expect(await container.run(DEPLOYMENT, "--image-tag", TAG)).toBe(0);
    expect(container.report()).toMatchObject({ engine: "MS SQL Server", imageTag: TAG });
    expect(container.markdown()).toContain("- Engine: MS SQL Server\n");
    expect(container.markdown()).toContain(`- Image tag: ${TAG}\n`);

    const worker = world();
    expect(await worker.run(DEPLOYMENT)).toBe(0);
    expect(worker.report()).toMatchObject({ engine: "PostgreSQL" });
    expect(worker.report()).not.toHaveProperty("imageTag");
    expect(worker.markdown()).toContain("- Engine: PostgreSQL\n");
    expect(worker.markdown()).not.toContain("Image tag");
  });

  it("benchmark_wakes_database_before_first_question", async () => {
    // The first call meets a Database error and the second a 503, as the MCP client reports one.
    const w = world({
      answer: (call) => {
        if (call === 1) return unreachable;
        if (call === 2) throw new StreamableHTTPError(503, "Error POSTing to endpoint: Service Unavailable");
        return listed;
      },
    });
    expect(await w.run(DEPLOYMENT)).toBe(0);
    // Three calls ten seconds apart before any model call, then the model's own.
    expect(w.calls).toEqual([
      { name: LIST_TABLES, at: 0, modelCalls: 0 },
      { name: LIST_TABLES, at: 10_000, modelCalls: 0 },
      { name: LIST_TABLES, at: 20_000, modelCalls: 0 },
      { name: LIST_TABLES, at: 20_000, modelCalls: 1 },
    ]);
    expect(w.report().results[0]!.rows[0]).toMatchObject({ outcome: "correct", listTables: 1, queries: 0 });
  });

  it("benchmark_gives_up_waking_after_two_minutes", async () => {
    const w = world({ answer: () => unreachable });
    expect(await w.run(DEPLOYMENT)).toBe(1);
    expect(w.calls.map((c) => c.at)).toEqual(Array.from({ length: 13 }, (_, i) => i * 10_000));
    expect(w.errors.join("\n")).toContain(DATABASE_ERROR_SENTENCE.connection);
    expect([w.modelCalls, w.files()]).toEqual([0, []]);

    // Any other failure is not a sleeping Database, so it is not waited on.
    const broken = world({
      answer: () => {
        throw new StreamableHTTPError(500, "Error POSTing to endpoint: broken");
      },
    });
    expect(await broken.run(DEPLOYMENT)).toBe(1);
    expect([broken.calls.length, broken.modelCalls]).toEqual([1, 0]);
  });

  it("benchmark_stops_without_query_tool", async () => {
    const w = world({ version: "0.2.0", tools: [listTables] });
    expect(await w.run(DEPLOYMENT, "--image-tag", TAG)).toBe(1);
    expect(w.errors.join("\n")).toContain("offers no query tool");
    expect([w.calls.length, w.modelCalls, w.files()]).toEqual([0, 0, []]);
  });
});
