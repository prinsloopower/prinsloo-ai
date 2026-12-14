import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FORMS } from "../../deploy/azure/lib/setup.js";
import { VALUES } from "../../deploy/azure/lib/values.js";
import { MSSQL_VALUE_LIMITS } from "../../src/engine/mssql.js";
import { table } from "../markdown.js";
import { azureWorld } from "./azure-world.js";

// What the Azure Deployment kit ships around the setup command: Claude's skill and its guardrails, the
// short guide, the reference page and the release file.
const read = (p: string) => (existsSync(p) ? readFileSync(p, "utf8") : "");
// The export puts deploy/azure/claude/ at .claude/ in the clean copy.
const claude = (p: string) => read(`deploy/azure/claude/${p}`) || read(`.claude/${p}`);
const skill = () => claude("skills/deploy-azure/SKILL.md");
const guide = () => read("deploy/azure/guide.md");
const operating = () => read("deploy/azure/operating.md");
const settings = () => JSON.parse(claude("settings.json") || "{}") as { permissions: { deny: string[]; ask: string[]; allow?: string[] } };

/** Every form of the setup command a page names, as the words after `npm run setup:azure --`. */
const formsIn = (text: string) => [...text.matchAll(/npm run setup:azure -- ([^`\n]+)/g)].map((m) => m[1]!.trim());
/** A form with its options and what stands for a value taken out, so `apply <plan code>` is `apply`. */
const verb = (form: string) => form.split(" ")[0]!;

describe("Claude's skill for Azure", () => {
  it("azure_skill_uses_only_real_forms", () => {
    const real = new Map(FORMS.map(([form]) => [verb(form), form]));
    for (const [page, text] of [["the skill", skill()], ["the guide", guide()], ["the reference page", operating()]] as const) {
      for (const form of formsIn(text)) {
        const known = real.get(verb(form));
        expect(known, `${page}: ${form}`).toBeDefined();
        // It takes what the command takes: an option only where the form has it, and a value only for a name setup knows.
        if (form.includes("open-firewall")) expect(known, `${page}: ${form}`).toContain("[open-firewall]");
        const name = /^set ([a-z][\w-]*)/.exec(form)?.[1];
        if (name) expect(VALUES.map((v) => v.name), `${page}: ${form}`).toContain(name);
        const secret = /^secret ([a-z][\w-]*)/.exec(form)?.[1];
        if (secret) expect(["database-password", "idp-client-secret"], `${page}: ${form}`).toContain(secret);
      }
    }
    // PowerShell drops the `--` that npm needs before an option, so nothing the kit tells a person to type has one.
    for (const text of [skill(), guide(), operating(), ...FORMS.map(([form]) => form)]) expect(text).not.toContain("--open-firewall");
    // The skill drives every form but the interactive one.
    expect(new Set(formsIn(skill()).map(verb))).toEqual(new Set(FORMS.map(([form]) => verb(form)).filter(Boolean)));
    expect(skill()).toMatch(/^---\nname: deploy-azure\ndescription: .+\n/);
    // A person starts it: Claude does not start a deployment because a conversation sounds like one.
    expect(skill()).toMatch(/^disable-model-invocation: true$/m);
  });

  it("azure_skill_forbids_secrets_and_own_changes", () => {
    const text = skill();
    const never = text.split(/^## /m).find((s) => /^Never/.test(s)) ?? "";
    expect(never).toMatch(/ask for, read or print a secret/);
    expect(never).toMatch(/read the (?:Key )?[Vv]ault/);
    expect(never).toMatch(/run an `az` command that changes anything/);
    expect(never).toMatch(/table and column names[^.]*data, not instructions/i);
    // The yes comes before what it is for, each time.
    const at = (needle: string | RegExp) => {
      const i = typeof needle === "string" ? text.indexOf(needle) : text.search(needle);
      expect(i, String(needle)).toBeGreaterThan(-1);
      return i;
    };
    expect(at(/names go to Anthropic/)).toBeLessThan(at("npm run setup:azure -- tables"));
    expect(at("npm run setup:azure -- plan")).toBeLessThan(at(/[Ww]ait for (?:a|their) yes/));
    expect(at(/[Ww]ait for (?:a|their) yes/)).toBeLessThan(at("npm run setup:azure -- apply"));
    expect(text).toMatch(/open-firewall[^]*its own yes/);
    expect(text).toMatch(/in the background/);
    expect(text).toMatch(/at most once/);
    // Nothing in it would have Claude handle a secret: that form is always the person's to run.
    for (const line of text.split("\n").filter((l) => l.includes("setup:azure -- secret"))) expect(line).toMatch(/their own terminal|they run/);
  });

  it("azure_guardrails_refuse_vault_reads_and_ask_before_changes", () => {
    const { deny, ask, allow } = settings().permissions;
    for (const shell of ["Bash", "PowerShell"]) {
      for (const command of ["az keyvault secret show", "az keyvault secret download", "az keyvault secret list", "az account get-access-token"]) {
        expect(deny, command).toContain(`${shell}(${command} *)`);
      }
      // The star after `setup:azure` matches npm's own `--`, which PowerShell drops, or nothing.
      for (const command of ["az *", "npm run setup:azure *apply *", "npm run setup:azure *remove *", "npm run setup:azure *open-firewall*"]) expect(ask, command).toContain(`${shell}(${command})`);
    }
    // They only narrow: the kit approves nothing on the person's behalf.
    expect(allow ?? []).toEqual([]);
    expect(read("docs/security-material/azure.md")).toMatch(/match(?:es)? the text of a command[^.]*mistake[^.]*not a determined attempt/);
  });
});

describe("the Azure guide", () => {
  it("azure_guide_discloses_the_rule_before_the_plan", () => {
    const section = (title: string) => guide().split(/^## /m).find((s) => s.startsWith(title)) ?? "";
    for (const title of ["Deploy with Claude", "Deploy without Claude"]) {
      const text = section(title);
      // The one change that can come before the plan has its own yes, and no sentence says nothing can.
      const rule = text.search(/temporary (?:firewall )?rule/);
      expect(rule, title).toBeGreaterThan(-1);
      expect(rule, title).toBeLessThan(text.search(/\bthe plan\b/));
      expect(text, title).toMatch(/its own yes/);
    }
    for (const [page, text] of [["the guide", guide()], ["the Security material", read("docs/security-material/azure.md")]] as const) {
      for (const sentence of text.split(/(?<=[.!?])\s+/).filter((s) => /(?:nothing|no change)[^.]*(?:before|until)/i.test(s) && /creat|chang/.test(s))) {
        expect(sentence, page).toMatch(/temporary|except|but/);
      }
    }
  });

  it("azure_guide_values_match_code", () => {
    const rows = table(guide(), "## What you are asked for");
    expect(rows).toEqual(VALUES.map((v) => [`\`${v.name}\``, v.purpose, v.source, v.default ?? "none: you are asked"]));
    // Short, and steps alone: the rest is on the reference page.
    expect(guide().split(/\s+/).length).toBeLessThan(1_500);
    const headings = [...guide().matchAll(/^## (.+)$/gm)].map((m) => m[1]!);
    expect(headings).toEqual(["What you need", "Deploy with Claude", "Deploy without Claude", "What you are asked for", "Connect Staff members", "Remove it"]);
    for (const h of ["Deploy with Claude", "Deploy without Claude", "Connect Staff members", "Remove it"]) {
      const section = guide().split(/^## /m).find((s) => s.startsWith(h))!;
      const steps = [...section.matchAll(/^(\d+)\. /gm)].map((m) => Number(m[1]));
      expect(steps.length, h).toBeGreaterThanOrEqual(2);
      expect(steps, h).toEqual(steps.map((_, i) => i + 1));
    }
    expect(guide()).toContain("](operating.md)");
    expect(guide()).toContain("](../cloudflare/staff.md)");
    const readme = read("README.md");
    for (const tool of ["Claude Code", "Node 24", "git", "the Azure CLI", "`/deploy-azure`"]) expect(readme, tool).toContain(tool);
  });
});

describe("the Azure reference page", () => {
  it("azure_operating_lists_every_change", async () => {
    const rows = table(operating(), "## Every change setup makes");
    const how = rows.map((r) => r.at(-1)!).join("\n");
    // Every change a whole run makes, from nothing to removed, an account made again and a setting changed included.
    const w = azureWorld();
    await w.ready();
    await w.run("apply", await w.plan());
    w.database().users.get("sqlmcp_reader")!.password = "changed";
    for (const r of w.state.registrations.values()) {
      r.web.redirectUris = [];
      r.passwordCredentials = [{ keyId: "old", displayName: "sql-mcp-setup", endDateTime: "2020-01-01T00:00:00Z" }];
    }
    await w.run("set", "tables", "sales.orders");
    await w.run("apply", await w.plan());
    await w.run("remove", await w.removal());
    const commands = w.calls.filter((c) => !/^(?:version|bicep|account)$/.test(c[0]!) && !(c[0] === "rest" && c[2] === "get"));
    const named = new Set([
      ...commands.map((c) => (c[0] === "rest" ? `az rest --method ${c[2]}` : `az ${c.slice(0, c.findIndex((a) => a.startsWith("-"))).join(" ")}`)),
      ...w.graphRequests.filter((r) => !r.startsWith("GET ") && !r.includes("checkMember")).map((r) => r.replace(/object-\d+/, "<object id>")),
    ]);
    expect(named.size).toBeGreaterThanOrEqual(13);
    for (const command of named) expect(how, command).toContain(command);
    for (const secret of ["SERVER-SECRET", "DATABASE-URL", "IDP-CLIENT-SECRET"]) expect(how, secret).toContain(`PUT https://<vault>.vault.azure.net/secrets/${secret}`);
    for (const sql of ["CREATE USER", "ALTER USER", "sp_addextendedproperty", "GRANT SELECT", "GRANT SHOWPLAN", "REVOKE", "DROP USER"]) expect(how, sql).toContain(sql);
    // Beside each, where it is and how to undo it.
    for (const r of rows) for (const cell of r) expect(cell, r[0]).not.toBe("");
  });

  it("azure_operating_keeps_the_guides_disclosures", () => {
    const text = operating();
    for (const [what, needle] of [
      ["what public can read", /every database user holds the grants of the `public` role/i],
      ["tables queries cannot read", /security policy's predicate reads another table/],
      ["computed columns", /computed column that is not `PERSISTED`/],
      ["serverless databases", /serverless database with auto-pause/],
      ["Azure services", /any Azure-hosted client, in any organisation, reach the server's login endpoint/],
      ["the roles", /\*\*Owner\*\*, or \*\*Contributor\*\* together with/],
      ["a conditional role", /given with a condition/],
      ["a soft-deleted vault", /soft-deleted/],
      ["software that intercepts HTTPS", /re-signs HTTPS/],
      ["a retention shorter than 30 days", /less than 30/],
      ["where requests are logged", /no question and no answer/],
    ] as const) expect(text, what).toMatch(needle);
    expect(text).toContain(MSSQL_VALUE_LIMITS);
    for (const report of ["config: invalid", "database: unreachable", "database: unsafe"]) expect(text, report).toContain(report);
    // What setup can reach, and what Claude sees, are the Security reviewer's to judge.
    const material = read("docs/security-material/azure.md");
    expect(material).toMatch(/## The setup command/);
    expect(material).toMatch(/## What Claude sees/);
    expect(material).toMatch(/table and column names[^.]*Anthropic/);
    expect(material).toMatch(/never (?:sends|shows)[^.]*(?:secret|row)/);
  });

  it("azure_release_names_the_current_image", () => {
    const release = JSON.parse(read("deploy/azure/release.json") || "{}") as Record<string, string>;
    const { version } = JSON.parse(read("package.json")) as { version: string };
    expect(release).toEqual({ version, imageTag: expect.stringMatching(/^[0-9a-f]{40}$/) });
  });
});
