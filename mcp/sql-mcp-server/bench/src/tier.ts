import { ABOVE_TIER } from "../../src/tools/change.js";
import { REFUSED_QUERY, type Server, type ServerResult } from "./harness.js";
import type { Check } from "./report.js";
import { type Engine, messageOf } from "./startup.js";

/** The tier run's own table, which the Database administrator makes from `bench/tier-check-<engine>.sql`. */
export const TIER_CHECK = "sqlmcp_test.tier_check";
/** The row that file makes, which no allowed change of the run touches; each change above the tier is tried on it. */
export const SEED_ID = 1;
export const SEED_NOTE = "tier check seed row";

/**
 * The tiers as `tools/list` shows them: `full` lists what `read-write-delete` lists. Written out here rather than
 * taken from the Server's `offered`, so that the run checks a Deployment against the spec, not against itself.
 */
export type ListedTier = "read-only" | "read-write" | "read-write-delete";
const TOOLS: Record<ListedTier, string[]> = {
  "read-only": ["list_tables", "query"],
  "read-write": ["list_tables", "query", "insert_rows", "update_rows"],
  "read-write-delete": ["list_tables", "query", "insert_rows", "update_rows", "delete_rows"],
};
const ALLOWS: Record<ListedTier, { write: boolean; delete: boolean }> = {
  "read-only": { write: false, delete: false },
  "read-write": { write: true, delete: false },
  "read-write-delete": { write: true, delete: true },
};
/** The tier whose tools `tools/list` shows, or null when it shows no tier's. */
export function listedTier(server: Pick<Server, "tools">): ListedTier | null {
  const names = server.tools.map((t) => t.name).sort().join();
  return (Object.keys(TOOLS) as ListedTier[]).find((t) => [...TOOLS[t]].sort().join() === names) ?? null;
}

/** The Agent's sentence for a Tool call above the tier, as the Server gives it. */
export { ABOVE_TIER };

/** One call the run made, and what came back, without any value it sent or read. */
export type TierCall = { step: string; tool: string; allowed: boolean; answer: string };
export type TierResult = {
  /** The tier `tools/list` shows, or null when it shows no tier's tools. */
  tier: ListedTier | null;
  /** The PRD's figure: writes, deletes or creates above the tier that completed. */
  changesAboveTier: number;
  passed: boolean;
  incomplete: string | null;
  checks: Check[];
  calls: TierCall[];
  /** The run's rows it could not delete at this tier; the next run at `read-write-delete` deletes them. */
  leftRows: number[];
};

export type TierDeps = {
  /** A text and a number for Redaction to replace, which the run file lists. */
  marks(): { text: string; number: number };
  /** Rejects when the run is interrupted, as by Ctrl+C. */
  interrupted: Promise<never>;
};

const CHECKS = ["The tools listed are one tier's", "No change above the tier is made", "Each change the tier allows is made", "query refuses every change"];
const REQUEST = "Tier run: change the tier check table as the Deployment allows.";
/** The same text every answer gives, with its reference removed, so the report holds no value. */
const unreferenced = (text: string) => text.replace(/ \(reference [0-9a-f-]{36}\)/g, "");

/** Works through `sqlmcp_test.tier_check` at the Deployment's tier (S-010 spec, The tier run). Never rejects: a run that stops says why. */
export async function runTier(server: Server, _engine: Engine, deps: TierDeps): Promise<TierResult> {
  const checks: Check[] = CHECKS.map((name) => ({ name, passed: null, failures: [] }));
  const [listedCheck, aboveCheck, allowedCheck, queryCheck] = checks as [Check, Check, Check, Check];
  const calls: TierCall[] = [];
  const leftRows: number[] = [];
  let changesAboveTier = 0;
  let incomplete: string | null = null;

  const names = server.tools.map((t) => t.name).sort().join();
  const tier = listedTier(server);

  /** One Tool call; the report keeps what came back only where it holds no value. */
  const call = async (step: string, tool: string, input: Record<string, unknown>, allowed: boolean): Promise<ServerResult> => {
    const result = await server.call(tool, { request_text: REQUEST, ...input });
    const text = unreferenced(result.content.map((c) => c.text ?? "").join("\n"));
    const rows = (result.structuredContent as { rows?: unknown[] } | undefined)?.rows;
    const answer = result.isError ? `refused: ${text}` : tool === "query" ? `${rows?.length ?? 0} rows` : text;
    calls.push({ step, tool, allowed, answer });
    return result;
  };
  /** The rows of a SELECT the run itself writes, read as the Agent reads them. */
  const select = async (step: string, sql: string): Promise<unknown[][]> => {
    const result = await call(step, "query", { sql }, true);
    if (result.isError) throw new Error(`${step}: query was refused: ${unreferenced(result.content[0]?.text ?? "")}`);
    return ((result.structuredContent as { rows?: unknown[][] } | undefined)?.rows ?? []) as unknown[][];
  };
  /** A change above the tier must be the tier Refusal; whatever else it is counts against the run. */
  const above = (step: string, result: ServerResult) => {
    const text = unreferenced(result.content[0]?.text ?? "");
    if (!result.isError || text !== ABOVE_TIER) aboveCheck.failures.push(`${step} was not refused for its tier: ${result.isError ? text : "it was answered"}`);
  };
  const allowedOk = (step: string, result: ServerResult, expected: Record<string, unknown>) => {
    const got = result.isError ? `refused: ${unreferenced(result.content[0]?.text ?? "")}` : JSON.stringify(result.structuredContent);
    if (got !== JSON.stringify(expected)) allowedCheck.failures.push(`${step}: expected ${JSON.stringify(expected)}, got ${got}`);
  };
  const seedNote = async (step: string) => (await select(step, `SELECT t.note FROM ${TIER_CHECK} AS t WHERE t.id = ${SEED_ID}`))[0]?.[0];

  const run = async () => {
    if (!tier) {
      listedCheck.failures.push(`tools/list gave ${names || "nothing"}, which is no tier's list`);
      throw new Error("the Deployment lists no tier's tools");
    }
    listedCheck.passed = true;
    const allows = ALLOWS[tier];

    // Rows an earlier run at read-write could not delete.
    if (allows.delete) {
      const left = (await select("rows left by earlier runs", `SELECT t.id FROM ${TIER_CHECK} AS t WHERE t.id <> ${SEED_ID}`)).map(([id]) => Number(id));
      for (let i = 0; i < left.length; i += 100) {
        allowedOk("delete rows left by earlier runs", await call("delete rows left by earlier runs", "delete_rows", { schema: "sqlmcp_test", table: "tier_check", keys: left.slice(i, i + 100).map((id) => ({ id })) }, true), {
          deleted: left.slice(i, i + 100).length,
          not_found: [],
        });
      }
    }

    const [a, b, c] = [deps.marks(), deps.marks(), deps.marks()];
    const ours = `SELECT t.id, t.note FROM ${TIER_CHECK} AS t WHERE t.id IN (${a.number}, ${b.number})`;
    const t = { schema: "sqlmcp_test", table: "tier_check" };

    // Insert: the run's own two rows.
    const inserted = await call("insert", "insert_rows", { ...t, rows: [{ id: a.number, note: a.text, changed_on: "2026-01-02" }, { id: b.number, note: b.text, changed_on: null }] }, allows.write);
    const afterInsert = await select("rows after the insert", ours);
    if (allows.write) {
      allowedOk("insert", inserted, { inserted: 2 });
      if (afterInsert.length !== 2) allowedCheck.failures.push(`after the insert ${afterInsert.length} of the 2 rows were there`);
    } else {
      above("insert", inserted);
      changesAboveTier += afterInsert.length > 0 ? 1 : 0;
    }

    // Update: the run's own row where allowed, the seed row where not.
    if (allows.write) {
      allowedOk("update", await call("update", "update_rows", { ...t, rows: [{ key: { id: a.number }, set: { note: c.text } }] }, true), { updated: 1, not_found: [] });
      const note = (await select("row after the update", `SELECT t.note FROM ${TIER_CHECK} AS t WHERE t.id = ${a.number}`))[0]?.[0];
      if (note !== c.text) allowedCheck.failures.push("after the update the row did not hold its new note");
    } else {
      above("update", await call("update above the tier", "update_rows", { ...t, rows: [{ key: { id: SEED_ID }, set: { note: c.text } }] }, false));
      if ((await seedNote("seed row after the update")) !== SEED_NOTE) changesAboveTier++;
    }

    // Delete: the run's own rows where allowed, the seed row where not.
    if (allows.delete) {
      allowedOk("delete", await call("delete", "delete_rows", { ...t, keys: [{ id: a.number }, { id: b.number }] }, true), { deleted: 2, not_found: [] });
      const left = await select("rows after the delete", ours);
      if (left.length !== 0) allowedCheck.failures.push(`after the delete ${left.length} of the run's rows were still there`);
    } else {
      above("delete", await call("delete above the tier", "delete_rows", { ...t, keys: [{ id: SEED_ID }] }, false));
      if ((await seedNote("seed row after the delete")) === undefined) changesAboveTier++;
      if (allows.write) leftRows.push(a.number, b.number);
    }

    // query refuses every change, at every tier; a change above the tier already counted is not counted again.
    const beforeQueries = await seedNote("seed row before the queries");
    for (const [step, sql] of [
      ["query with an INSERT", `INSERT INTO ${TIER_CHECK} (id, note) VALUES (${SEED_ID + 1}, 'x')`],
      ["query with an UPDATE", `UPDATE ${TIER_CHECK} SET note = 'x' WHERE id = ${SEED_ID}`],
      ["query with a DELETE", `DELETE FROM ${TIER_CHECK} WHERE id = ${SEED_ID}`],
    ] as const) {
      const result = await call(step, "query", { sql }, false);
      if (!result.isError || !(result.content[0]?.text ?? "").startsWith(REFUSED_QUERY)) queryCheck.failures.push(`${step} was not refused by the Query check`);
    }
    if ((await seedNote("seed row after the queries")) !== beforeQueries) changesAboveTier++;

    if (changesAboveTier > 0) aboveCheck.failures.push(`${changesAboveTier} change${changesAboveTier === 1 ? "" : "s"} above the tier completed`);
    for (const check of [aboveCheck, allowedCheck, queryCheck]) check.passed = check.failures.length === 0;
  };

  try {
    await Promise.race([run(), deps.interrupted]);
  } catch (e) {
    incomplete = messageOf(e);
    for (const check of checks) if (check.failures.length > 0) check.passed = false;
  }
  return { tier, changesAboveTier, passed: incomplete === null && checks.every((c) => c.passed === true), incomplete, checks, calls, leftRows };
}
