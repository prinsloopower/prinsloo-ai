import { readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { judge } from "../../bench/src/judge.js";
import { answerText, type Question } from "../../bench/src/reference.js";
import { classifyMssqlError, type MssqlDatabase } from "../../src/engine/mssql.js";
import { mssqlQueryEngine } from "../../src/engine/mssql-query-engine.js";
import { answerQuery, queryRefusals } from "../../src/tools/query.js";
import { visibleObjects, type VisibleObjects } from "../../src/visibility.js";
import { freshMssqlBench, mssqlAdmin, mssqlReader, SAMPLE_MSSQL } from "./bench-databases.js";
import { MSSQL_ANSWERS } from "./mssql-answers.js";

// SQL Server 2022 from `npm run db:mssql:seed`, in the measuring tests' own database.
const questions = JSON.parse(readFileSync("bench/questions.json", "utf8")) as Question[];
const REF = "00000000-0000-4000-8000-000000000000";
let reader: MssqlDatabase;
let visible: VisibleObjects;

/** A query sent the way the `query` Tool sends one, as the Deployment's Database account. */
const ask = (id: string) =>
  answerQuery(MSSQL_ANSWERS[id]!, { queryEngine: mssqlQueryEngine, database: reader, visible, rowLimit: 100, classify: classifyMssqlError, id: REF });

beforeAll(async () => {
  await freshMssqlBench();
  await mssqlAdmin(SAMPLE_MSSQL);
  reader = mssqlReader();
  visible = visibleObjects(await reader.catalog());
}, 120_000);

afterAll(async () => {
  await reader?.close();
});

describe("S-008 the Questions on MS SQL Server", () => {
  it("mssql_questions_answered_through_query_check", async () => {
    const answerable = questions.filter((q) => q.type !== "unavailable");
    expect(answerable).toHaveLength(38);
    const wrong: Record<string, unknown> = {};
    for (const q of answerable) {
      const { result } = await ask(q.id);
      if (result.isError) {
        wrong[q.id] = result.content[0]!.text;
        continue;
      }
      // As the Agent would report it: the rows as the Tool returned them, judged like any reply.
      const judged = judge(`ANSWER: ${answerText(q.type, result.structuredContent!.rows as unknown[][])}`, q.expected);
      if (!judged.correct) wrong[q.id] = { given: judged.given, expected: q.expected };
    }
    expect(wrong).toEqual({});
  }, 120_000);

  it("mssql_unavailable_questions_refused_as_reader", async () => {
    const unavailable = questions.filter((q) => q.type === "unavailable").map((q) => q.id);
    expect(unavailable).toEqual(["B-39", "B-40"]);
    for (const id of unavailable) {
      const { result } = await ask(id);
      expect(result, id).toMatchObject({ isError: true, content: [{ text: `${queryRefusals("T-SQL").hidden.sentence} (reference ${REF})` }] });
    }
  });
});
