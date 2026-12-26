import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ABOVE_TIER } from "../../src/tools/change.js";
import { table } from "../markdown.js";

// What the guides and the Security material say about the Permission tiers, the Change tools and their grants.

const read = (path: string) => readFileSync(path, "utf8");
const AZURE = "deploy/azure/operating.md";
const CLOUDFLARE = "deploy/cloudflare/guide.md";
const MATERIAL = "docs/security-material";

/** The paragraph that starts with a bold lead, up to the next blank line that is followed by another bold lead or heading. */
function passage(text: string, lead: string): string {
  const start = text.indexOf(lead);
  if (start < 0) return "";
  const rest = text.slice(start + lead.length);
  const end = rest.search(/\n\n(\*\*|#)/);
  return lead + (end < 0 ? rest : rest.slice(0, end));
}

describe("the documents on Permission tiers", () => {
  it("operator_guides_give_tier_steps_and_mssql_order", () => {
    for (const path of [AZURE, CLOUDFLARE]) {
      const guide = read(path);
      expect(guide, path).not.toMatch(/only (tier|has only)|has only `read-only`|`read-only` is the only/);
      // Each tier, with the grants it needs.
      for (const tier of ["`read-write`", "`read-write-delete`", "`full`"]) expect(guide, `${path} ${tier}`).toContain(tier);
      expect(guide, path).toMatch(/GRANT INSERT, UPDATE ON sales\.orders TO sqlmcp_reader;/);
      expect(guide, path).toMatch(/GRANT DELETE ON sales\.orders TO sqlmcp_reader;/);
      expect(guide, path).toMatch(/REVOKE INSERT, UPDATE, DELETE ON sales\.orders FROM sqlmcp_reader;/);
      // Update and delete need a key the Server can use.
      expect(guide, path).toMatch(/primary key/);
      expect(guide, path).toMatch(/no undo/);
    }
    // On MS SQL Server, the Deployment goes up before the grants, and the grants go before it comes down.
    const azure = read(AZURE);
    const raise = passage(azure, "**Raising the tier.**");
    expect(raise.indexOf("stage 2")).toBeGreaterThan(-1);
    expect(raise.indexOf("stage 2")).toBeLessThan(raise.indexOf("GRANT INSERT"));
    const lower = passage(azure, "**Lowering the tier.**");
    expect(lower.indexOf("REVOKE INSERT")).toBeGreaterThan(-1);
    expect(lower.indexOf("REVOKE INSERT")).toBeLessThan(lower.lastIndexOf("stage 2"));
    expect(azure).toMatch(/503[^.]*`database: unsafe`/);
    // Setup grants SELECT only, so a later apply plans to revoke the write grants.
    expect(azure).toMatch(/`apply`[^.]*revoke[^.]*`INSERT`, `UPDATE` (and|or) `DELETE`/);
    expect(table(azure, "**The settings,**").find((r) => r[0] === "`PERMISSION_TIER`")?.[1]).toMatch(/`read-write`/);
    // On PostgreSQL the order does not matter, and a sequence's USAGE is needed for an id it fills.
    const cloudflare = read(CLOUDFLARE);
    expect(cloudflare).toMatch(/either order/);
    expect(cloudflare).toMatch(/GRANT USAGE ON SEQUENCE/);
    expect(read("docs/settings.md")).not.toMatch(/only (Permission )?tier/);
  });

  it("staff_guide_covers_changes_and_no_undo", () => {
    const staff = read("deploy/cloudflare/staff.md");
    expect(staff).not.toMatch(/only reads\./);
    expect(staff).toMatch(/## Asking for a change/);
    const changes = staff.slice(staff.indexOf("## Asking for a change"));
    // Before and after, no undo, and nobody approves it.
    expect(changes).toMatch(/[Bb]efore[^.]*(check|look)/);
    expect(changes).toMatch(/[Aa]fterwards|after it/);
    expect(changes).toMatch(/no undo/);
    expect(changes).toMatch(/no one (approves|checks)|nobody approves/);
    expect(changes).toMatch(/recorded with your name/);
    // What a refusal for the tier looks like.
    expect(changes).toContain(ABOVE_TIER);
  });

  it("security_material_covers_write_tools", () => {
    const index = read(`${MATERIAL}/README.md`);
    const run = table(index, "## The four questions").find((r) => r[0] === "What can it run?")!;
    expect(run[1]).not.toMatch(/no writes/);
    for (const tool of ["insert_rows", "update_rows", "delete_rows"]) expect(run[1], tool).toContain(tool);
    expect(run[2]).toContain("](writes.md)");
    const writes = read(`${MATERIAL}/writes.md`);
    // What can it run: the three tools, their tiers and their limits.
    for (const tool of ["insert_rows", "update_rows", "delete_rows"]) expect(writes, tool).toContain(`\`${tool}\``);
    for (const tier of ["`read-only`", "`read-write`", "`read-write-delete`", "`full`"]) expect(writes, tier).toContain(tier);
    expect(writes).toMatch(/100 rows/);
    expect(writes).toMatch(/one transaction/);
    expect(writes).toMatch(/no undo/);
    // What the Agent can see: Visible objects only, but cascades and triggers reach further.
    expect(writes).toMatch(/Visible/);
    expect(writes).toMatch(/cascade/);
    expect(writes).toMatch(/trigger/);
    // What is logged, and the 16 KB split on Azure.
    expect(writes).toMatch(/<redacted>/);
    expect(writes).toMatch(/over about 16 KB[^.]*several rows/);
    expect(read(`${MATERIAL}/azure.md`)).not.toMatch(/Only a very long query makes one/);
    expect(read(`${MATERIAL}/azure.md`)).toMatch(/many rows/);
    // The MS SQL Server account check per tier.
    const visibility = read(`${MATERIAL}/visibility.md`);
    expect(visibility).not.toMatch(/Only `read-only` on MS SQL Server/);
    expect(visibility).toMatch(/`INSERT` and `UPDATE`[^.]*`read-write`/);
    // The evidence lists the tier runs, made or still to be made, in a table of their own.
    const evidence = table(read(`${MATERIAL}/evidence.md`), "## Changes at each Permission tier");
    for (const engine of ["PostgreSQL", "MS SQL Server"]) {
      for (const tier of ["`read-write`", "`read-write-delete`"]) expect(evidence.some((r) => r[0]!.includes(tier) && r[1] === engine), `${engine} ${tier}`).toBe(true);
    }
  });

  it("security_sheet_grants_sql_lists_write_grants", () => {
    const sheet = read(`${MATERIAL}/settings-sheet.md`);
    expect(sheet).toMatch(/## What the Database account may change/);
    const changes = sheet.slice(sheet.indexOf("## What the Database account may change"));
    // Both Engines' SQL, each naming the three privileges.
    // A column grant counts for INSERT and UPDATE, which has_table_privilege alone would miss.
    expect(changes).toMatch(/### PostgreSQL\n\n```sql\n[^`]*has_any_column_privilege\('sqlmcp_reader', c\.oid, 'INSERT'\)[^`]*has_any_column_privilege\('sqlmcp_reader', c\.oid, 'UPDATE'\)[^`]*has_table_privilege\('sqlmcp_reader', c\.oid, 'DELETE'\)/);
    expect(changes).toMatch(/### MS SQL Server\n\n```sql\n[^`]*HAS_PERMS_BY_NAME[^`]*'INSERT'[^`]*'UPDATE'[^`]*'DELETE'/);
  });
});
