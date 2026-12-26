import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { table } from "../markdown.js";

// A Security reviewer is told what the Operator is: a tier above read-only on Cloudflare needs Workers Paid.

const read = (page: string) => readFileSync(`docs/security-material/${page}`, "utf8");

describe("the Security material's Workers plan", () => {
  it("security_material_says_change_tiers_need_workers_paid", () => {
    // The promise of one Audit record per call carries its condition.
    const short = read("writes.md").split("## The tiers")[0]!;
    const record = short.split("\n").find((l) => l.includes("one Audit record"))!;
    expect(record).toMatch(/Workers Paid/);
    // The Operator gives the plan, and the reviewer has a line for it.
    const sources = table(read("README.md"), "## What to ask the Operator for");
    const plan = sources.find((r) => r[0] === "Workers plan");
    expect(plan?.[1]).toMatch(/Workers Paid/);
    expect(table(read("settings-sheet.md"), "## The Deployment").map((r) => r[0])).toContain("Workers plan");
  });
});
