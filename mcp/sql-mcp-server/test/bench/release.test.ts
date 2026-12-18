import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SERVER_INFO } from "../../src/mcp.js";

// The current release. These stay with the measuring tests: the next release moves both pins.
// 0.3.1 changes no answer, so it carries 0.3.0's benchmark report (D-186).
const RELEASE = "0.3.1";
const json = (path: string) => JSON.parse(readFileSync(path, "utf8")) as { version: string; packages?: Record<string, { version: string }> };

describe("S-008 the release measured", () => {
  it("release_version_is_0_3_0_everywhere", () => {
    const lock = json("package-lock.json");
    expect([json("package.json").version, lock.version, lock.packages![""]!.version, SERVER_INFO.version]).toEqual([RELEASE, RELEASE, RELEASE, RELEASE]);
  });

  it("azure_guide_names_the_current_image", () => {
    const guide = readFileSync("deploy/azure/operating.md", "utf8");
    const line = guide.split(/\r?\n/).find((l) => l.startsWith("- `imageTag`:"))!;
    expect(line).toContain(`\`${RELEASE}\``);
    // An older version's SHA can name an image that answers no questions.
    expect(line).toMatch(/SHA tag beside the newest version tag/);
    expect(guide).not.toContain("0.2.0");
  });
});
