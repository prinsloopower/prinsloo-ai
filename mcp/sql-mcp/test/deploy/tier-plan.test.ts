import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Workers Free allows about 10 ms of CPU a request, and a wide change and its Audit record need more.

const GUIDE = "deploy/cloudflare/guide.md";

describe("the Cloudflare guide's plan", () => {
  it("cloudflare_guide_says_change_tiers_need_workers_paid", () => {
    const guide = readFileSync(GUIDE, "utf8");
    const plan = guide.slice(guide.indexOf("**Which Workers plan.**"), guide.indexOf("**Audit record retention.**"));
    expect(plan).toMatch(/Workers Free .*`read-only`/s);
    expect(plan).toMatch(/`read-write`.*Workers Paid/s);
    // Where the tier is raised, the guide says so again.
    const changes = guide.slice(guide.indexOf("**Allowing changes.**"));
    expect(changes.slice(0, changes.indexOf("\n## "))).toMatch(/Workers Paid/);
  });
});
