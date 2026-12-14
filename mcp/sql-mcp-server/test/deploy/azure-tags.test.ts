import { spawnSync } from "node:child_process";
import { beforeAll, describe, expect, it } from "vitest";

// The tag by which the setup command knows its own, as `az bicep build` compiles it. Skipped without
// `az bicep`, as the other template tests are.

const az = (args: string) => spawnSync(`az ${args}`, { shell: true, encoding: "utf8", windowsHide: true, env: { ...process.env, AZURE_BICEP_CHECK_VERSION: "false" } });
const bicep = /Bicep CLI version/.test(az("bicep version").stdout ?? "");

type Resource = { type: string; existing?: boolean; tags?: unknown };
type Arm = { parameters: Record<string, unknown>; variables?: Record<string, unknown>; resources: Resource[] | Record<string, Resource> };
const TAGGED = {
  base: ["Microsoft.App/managedEnvironments", "Microsoft.KeyVault/vaults", "Microsoft.ManagedIdentity/userAssignedIdentities", "Microsoft.OperationalInsights/workspaces"],
  app: ["Microsoft.App/containerApps"],
};

describe("the setup command's mark on Azure resources", () => {
  const compiled = new Map<string, Arm>();
  beforeAll(() => {
    if (!bicep) return;
    for (const file of Object.keys(TAGGED)) {
      const built = az(`bicep build --file deploy/azure/${file}.bicep --stdout`);
      if (built.status !== 0) throw new Error(`az bicep build of ${file}.bicep failed: ${built.stderr}`);
      compiled.set(file, JSON.parse(built.stdout) as Arm);
    }
  }, 180_000);

  it.skipIf(!bicep)("azure_templates_tag_resources_only_when_marked", () => {
    for (const [file, types] of Object.entries(TAGGED)) {
      const t = compiled.get(file)!;
      expect(t.parameters.setupMark, file).toEqual({ type: "string", defaultValue: "" });
      // Every resource that can hold a tag: a role assignment cannot, and an `existing` resource is not this template's.
      const tagged = Object.values(t.resources).filter((r) => r.type !== "Microsoft.Authorization/roleAssignments" && !r.existing);
      expect(tagged.map((r) => r.type).sort(), file).toEqual(types);
      for (const r of tagged) expect(r.tags, `${file}: ${r.type}`).toBe("[variables('tags')]");
      // Empty, it adds no tag.
      expect(t.variables?.tags, file).toBe("[if(empty(parameters('setupMark')), createObject(), createObject('sql-mcp-setup', parameters('setupMark')))]");
    }
  });
});
