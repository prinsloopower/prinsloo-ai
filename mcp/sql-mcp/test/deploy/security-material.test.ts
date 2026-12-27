import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { table } from "../markdown.js";

// What the Security material promises a Security reviewer, held to the settings reference and to the rest of the material.

const FOLDER = "docs/security-material";
const read = (name: string) => (existsSync(`${FOLDER}/${name}`) ? readFileSync(`${FOLDER}/${name}`, "utf8") : "");

describe("the Security material", () => {
  it("security_index_answers_four_questions_with_links", () => {
    const index = read("README.md");
    const answers = table(index, "## The four questions");
    expect(answers.map((r) => r[0])).toEqual(["What can the Agent see?", "What can it run?", "Who can call the Server?", "What is logged?"]);
    // Each has an answer of its own, and at least one section that proves it.
    for (const [question, answer, proof] of answers) {
      expect(answer!.length, question).toBeGreaterThan(40);
      expect(proof, question).toMatch(/\]\((?:visibility|queries|constructs|sign-in|azure)\.md/);
    }
    for (const question of ["Who can call the Server?", "What is logged?"]) expect(answers.find((r) => r[0] === question)![2], question).toContain("](evidence.md)");
    for (const heading of ["## What to ask the Operator for", "## What the Server enforces, and what depends on you", "## Reasons to reject this release"]) expect(index).toContain(heading);
    expect(index).toContain("](settings-sheet.md)");
    // A reviewer has no other place to learn what the product's words mean.
    const words = table(index, "## The words used here").map((r) => r[0]);
    for (const word of ["Agent", "Audit record", "Boundary", "Database account", "Deployment", "Host", "Operator", "Redaction", "Request text", "Row limit", "Staff member", "Tool call"]) expect(words, word).toContain(word);
    expect(index).not.toContain("question's own text");
    // The Request text is the Agent's account of what was asked.
    expect(read("visibility.md")).not.toContain("what they asked");
    // On Azure the Database account must have no login.
    expect(table(index, "## The words used here").find((r) => r[0] === "Database account")![1]).not.toContain("login");
    // Only this command says which version is running.
    expect(index).toContain("npx wrangler deployments status --name <worker name>");
    // A reviewer who wants a whole report is told whom to ask.
    expect(read("evidence.md")).toMatch(/not in this copy.*ask the Operator/s);
    // The promise of a record for every Tool call has one limit.
    for (const page of [index, readFileSync("README.md", "utf8"), readFileSync("deploy/cloudflare/guide.md", "utf8")]) expect(page).toMatch(/Free plan[^.]*(can lose|loses) Audit records/);
    // The README's section for reviewers starts them here.
    expect(readFileSync("README.md", "utf8")).toContain("](docs/security-material/README.md)");
  });

  it("security_sheet_matches_the_settings_both_ways", () => {
    const sheet = read("settings-sheet.md");
    const rows = table(sheet, "## The Deployment").map((r) => r[0]!);
    const named = rows.flatMap((r) => [...r.matchAll(/`([A-Z_]+)`/g)].map((m) => m[1]!));
    const variables = table(readFileSync("docs/settings.md", "utf8"), "## Variables");
    // Nothing that does not exist, and nothing secret.
    for (const name of named) expect(variables.find((v) => v[0] === name)?.[3], name).toBe("no");
    // And nothing a reviewer decides by is left out.
    expect([...named].sort()).toEqual(["BOUNDARY", "ENGINE", "IDP_ISSUER", "PERMISSION_TIER", "REDACTION", "ROW_LIMIT"]);
    for (const line of ["Address", "Release", "Log retention", "Public endpoint"]) expect(rows.some((r) => r.startsWith(line)), line).toBe(true);
    // Where the Operator reads each one, on each cloud.
    const sources = table(read("README.md"), "## What to ask the Operator for");
    expect(sources.map((r) => r[0])).toEqual(rows);
    for (const [line, cloudflare, azure] of sources) for (const cell of [cloudflare, azure]) expect(cell, line).not.toBe("");
    // The log table can have a period of its own, which then no longer follows the workspace's.
    expect(sources.find((r) => r[0] === "Log retention")![2]).toMatch(/log table's own/);
    expect(read("README.md")).toContain("az monitor log-analytics workspace table show --name ContainerAppConsoleLogs_CL --workspace-name log-<app name>");
  });

  it("security_material_states_no_default_retention_on_azure", () => {
    const azure = read("queries.md");
    expect(azure).not.toMatch(/30 days by default/);
    expect(azure).toMatch(/kept for as many days as the Operator chose\./);
    // The limits given are the Host's own, told apart from what setup offers.
    for (const page of [read("README.md"), read("azure.md"), readFileSync("deploy/azure/operating.md", "utf8")]) {
      expect(page).toMatch(/30 to 730 days/);
      expect(page).toMatch(/from 4 days to 12 years[^]{0,300}not been tested/);
      expect(page).not.toMatch(/cannot (be met|meet it)/);
    }
    for (const page of [azure, read("azure.md")]) expect(page).not.toMatch(/at least 30/);
    // A search job is needed past the table's own analytics retention, wherever that is set.
    for (const page of [read("azure.md"), readFileSync("deploy/azure/operating.md", "utf8")]) expect(page).toMatch(/past the table's analytics retention[^.]*search job/);
  });

  it("security_material_says_only_entra_is_tested", () => {
    for (const page of ["sign-in.md", "README.md"]) expect(read(page), page).toMatch(/[Oo]nly Microsoft Entra ID is tested/);
    expect(read("sign-in.md")).toMatch(/Google[^.]*not been tested/);
  });

  it("security_material_discloses_split_records_on_azure", () => {
    for (const page of ["azure.md", "queries.md"]) expect(read(page), page).toMatch(/over about 16 KB[^.]*several rows/);
    expect(read("azure.md")).toMatch(/searches do not find/);
    expect(readFileSync("deploy/azure/operating.md", "utf8")).toMatch(/over about 16 KB[^.]*several rows/);
  });
});
