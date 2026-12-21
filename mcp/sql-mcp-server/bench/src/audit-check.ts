import { isDeepStrictEqual } from "node:util";
import { FIELDS, type KeptRecord, RECORD_FIELDS } from "./audit-records.js";
import type { Check } from "./report.js";
import { codesIn, RECEIVED_MIN, REQUIRED_KINDS, type RunFile, type SentCall } from "./run-file.js";
import { type Ask, yesNo } from "./startup.js";

/**
 * The audit check's table (S-009 spec, The audit check). It knows nothing of any one run but its run file, and
 * needs a sign-in run and a visibility run that passed; a run of another kind is given beside them (D-192).
 */

export type AuditResult = {
  passed: boolean;
  checks: Check[];
  records: number;
  /** Tool calls sent with a Sign-in. */
  calls: number;
  /** Records found for each AI tool's code. */
  aiTools: { name: string; records: number }[];
  /** Records that match nothing, and whether the person says they were someone else's use. */
  unexplained: { ids: string[]; someoneElses: boolean | null };
};

/** A record with no code is matched to a call within this long of it. */
const NEAR_MS = 5 * 60_000;

/** Every string within a value, so a search is never misled by how JSON escapes one. */
const stringsIn = (value: unknown): string[] =>
  typeof value === "string" ? [value] : typeof value === "number" ? [String(value)] : value && typeof value === "object" ? Object.values(value).flatMap(stringsIn) : [];
const holds = (value: unknown, sought: string) => stringsIn(value).some((s) => s.includes(sought));
const shown = (r: KeptRecord) => `record ${r.id} at ${r.ts}`;
const callName = (c: SentCall) => `the ${c.tool} call ${c.code ?? "with no request_text"} at ${c.at}`;

/** The fields a record has that the data model does not list, or that hold something of another kind. An unlisted one's name can itself be a value, so it is not given. */
function wrongFields(r: KeptRecord): string[] {
  const wrong = (value: Record<string, unknown>, known: Record<string, (v: unknown) => boolean>, at: string) =>
    Object.keys(value).flatMap((k) => (!Object.hasOwn(known, k) ? [`an unlisted field of ${at}`] : known[k]!(value[k]) ? [] : [`${at}.${k}`]));
  const fields = [
    ...(Object.keys(r).some((k) => !RECORD_FIELDS.includes(k)) ? ["an unlisted field"] : []),
    // Nothing in this release puts anything in it.
    ...((r.conversation_objs as unknown[]).length > 0 ? ["conversation_objs"] : []),
    ...(r.submitted_sql === undefined || typeof r.submitted_sql === "string" ? [] : ["submitted_sql"]),
    ...wrong(r.staff, FIELDS.staff, "staff"),
    ...wrong(r.outcome, FIELDS.outcome, "outcome"),
    ...wrong(r.inputs, FIELDS.inputs, "inputs"),
    ...r.statements.flatMap((s) => wrong(s, FIELDS.statements, "statements")),
  ];
  return [...new Set(fields)];
}

/** The inputs a call sent that its record does not have. */
const lostInputs = (c: SentCall, r: KeptRecord) => Object.keys(c.input).filter((k) => k !== "request_text" && k !== "sql" && !Object.hasOwn(r.inputs, k));

/** Checks the records of every run together. `broken` is each line that was not a whole record. */
export async function checkAudit(records: KeptRecord[], broken: string[], runs: RunFile[], ask: Ask): Promise<AuditResult> {
  const checks: Check[] = [];
  const settle = (name: string, failures: string[]) => checks.push({ name, passed: failures.length === 0, failures });
  const calls = runs.flatMap((r) => r.calls);
  const signedIn = calls.filter((c) => c.recorded !== "none");

  settle("Every line is a whole Audit record", [...broken, ...(records.length === 0 ? ["the file holds no Audit record"] : [])]);
  // The file of a run that did not pass only explains the records that run left.
  const passed = runs.filter((r) => r.outcome === "passed");
  // One kind of run alone shows nothing of the other, so each kind must be given.
  settle("Each kind of run passed", [
    ...runs.filter((r) => !passed.some((p) => p.run === r.run)).map((r) => `the ${r.run} run of ${r.startedAt} ${r.outcome === "failed" ? "failed" : "stopped early"}, and no ${r.run} run that passed is given with it`),
    ...REQUIRED_KINDS.filter((k) => !runs.some((r) => r.run === k)).map((k) => `no ${k} run is given`),
  ]);
  const here = (url: string) => URL.canParse(url) && runs.every((r) => r.deploymentUrl === new URL(url).origin);
  settle("Each record is of this Deployment", records.filter((r) => !here(r.deployment)).map((r) => `${shown(r)} names another Deployment`));

  // Each record is put to the call whose code it holds, or to an AI tool's code, or to nothing.
  const byCode = new Map(calls.flatMap((c) => (c.code ? [[c.code, c] as const] : [])));
  const runCodes = new Set(runs.map((r) => r.code));
  const found = new Map<SentCall, KeptRecord[]>(calls.map((c) => [c, []]));
  const aiTools = passed.flatMap((r) => r.aiTools).map((t) => ({ ...t, records: 0 }));
  const toolCodes = runs.flatMap((r) => r.aiTools).map((t) => t.code);
  const unknownNumbers: string[] = [];
  let unmatched: KeptRecord[] = [];
  for (const r of records) {
    const codes = stringsIn(r).flatMap(codesIn).filter((c) => runCodes.has(c.split("-")[0]!));
    const upper = stringsIn(r).map((s) => s.toUpperCase());
    for (const c of new Set(codes)) {
      const call = byCode.get(c);
      if (call) found.get(call)!.push(r);
      else unknownNumbers.push(`${shown(r)} holds ${c}, a number no call of that run used`);
    }
    for (const t of aiTools) if (holds(upper, t.code)) t.records++;
    if (codes.length === 0 && !toolCodes.some((c) => holds(upper, c))) unmatched.push(r);
  }
  // A call with no request_text carries no code, so the nearest record alike is its own. One that was answered
  // must have a record, so it is served before one that may never have reached the Server.
  const uncoded = calls.filter((c) => c.code === null);
  for (const call of [...uncoded.filter((c) => c.recorded === "one"), ...uncoded.filter((c) => c.recorded !== "one")]) {
    const { request_text: _text, sql: _sql, ...inputs } = call.input;
    const apart = (r: KeptRecord) => Math.abs(Date.parse(r.ts) - Date.parse(call.at));
    const [nearest] = unmatched
      .filter((r) => r.request_text === null && r.tool === call.tool && isDeepStrictEqual(r.inputs, inputs) && apart(r) <= NEAR_MS)
      .sort((a, b) => apart(a) - apart(b));
    if (!nearest) continue;
    found.get(call)!.push(nearest);
    unmatched = unmatched.filter((r) => r !== nearest);
  }

  settle(
    "Every call is recorded once",
    signedIn.flatMap((c) => {
      const [record, ...more] = found.get(c)!;
      if (!record) return c.recorded === "maybe" ? [] : [`${callName(c)} has no record. If the export was made within ten minutes of the run, or leaves out part of its time, export again`];
      if (more.length > 0) return [`${callName(c)} has ${more.length + 1} records: ${found.get(c)!.map((r) => r.id).join(", ")}`];
      const lost = lostInputs(c, record);
      return lost.length > 0 ? [`${shown(record)} lacks inputs.${lost.join(", inputs.")}, which ${callName(c)} sent`] : [];
    }),
  );
  // A sign-in run that passed must name its AI tools, or it would show none signed in and still count.
  const signIns = passed.filter((r) => r.run === "sign-in");
  if (signIns.length > 0)
    settle("Each AI tool is recorded", [
      ...signIns.filter((r) => r.aiTools.length === 0).map((r) => `the sign-in run of ${r.startedAt} names no AI tool`),
      ...aiTools.filter((t) => t.records === 0).map((t) => `no record holds ${t.name}'s code ${t.code}`),
    ]);

  let someoneElses: boolean | null = null;
  if (unmatched.length > 0) {
    const list = unmatched.map((r) => `  ${shown(r)}, ${r.tool}`).join("\n");
    someoneElses = yesNo(await ask(`These records match no call of the runs and hold no AI tool's code:\n${list}\nWas every one of them someone else using the Deployment? (yes or no)`));
  }
  settle("Nothing is unexplained", [...unknownNumbers, ...(someoneElses === true ? [] : unmatched.map((r) => `${shown(r)} is unexplained`))]);

  const unnamed = records.flatMap((r) => {
    const missing = Object.keys(FIELDS.staff).filter((f) => typeof r.staff[f] !== "string" || r.staff[f] === "");
    return missing.length > 0 ? [`${shown(r)} lacks staff.${missing.join(", staff.")}`] : [];
  });
  const issuers = [...new Set(records.map((r) => r.staff.iss).filter((iss) => typeof iss === "string" && iss !== ""))] as string[];
  if (issuers.length > 1) unnamed.push(`the records name ${issuers.length} Identity providers, not one`);
  else if (issuers[0] && yesNo(await ask(`Every record names this Identity provider:\n  ${issuers[0]}\nIs it the Deployment's IDP_ISSUER? (yes or no)`)) !== true) {
    unnamed.push("the Identity provider the records name was not confirmed as the Deployment's");
  }
  settle("Each record names a Staff member", unnamed);

  settle("Blocked calls are not recorded", calls.filter((c) => c.recorded === "none").flatMap((c) => found.get(c)!.map((r) => `${shown(r)} is of ${callName(c)}, sent without a valid Sign-in`)));

  const sent = stringsIn(calls.map((c) => c.input));
  const received = [...new Set(runs.flatMap((r) => r.received))].filter((v) => v.length >= RECEIVED_MIN && !sent.some((s) => s.includes(v)));
  settle(
    "No result row is recorded",
    records.flatMap((r) => {
      const wrong = wrongFields(r);
      return [...(wrong.length > 0 ? [`${shown(r)} holds what no Audit record does, in ${wrong.join(", ")}`] : []), ...(received.some((v) => holds(r, v)) ? [`${shown(r)} holds a value a run received in a row`] : [])];
    }),
  );
  const literals = runs.flatMap((r) => r.literals);
  settle("Redaction holds", records.filter((r) => literals.some((l) => holds([r.statements, r.submitted_sql, r.inputs], l))).map((r) => `${shown(r)} holds a marked value that Redaction should have replaced`));
  const tokens = runs.flatMap((r) => r.tokens);
  settle("No credential is recorded", records.filter((r) => tokens.some((t) => holds(r, t))).map((r) => `${shown(r)} holds a token of the run's`));

  return {
    passed: checks.every((c) => c.passed === true),
    checks,
    records: records.length,
    calls: signedIn.length,
    aiTools: aiTools.map(({ name, records: n }) => ({ name, records: n })),
    unexplained: { ids: unmatched.map((r) => r.id), someoneElses },
  };
}
