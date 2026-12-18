import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MSSQL_VALUE_LIMITS } from "../../src/engine/mssql.js";
import { table } from "../markdown.js";

const read = (p: string) => (existsSync(p) ? readFileSync(p, "utf8") : "");
// Named for the guide these parts came from: they are on the reference page now, with the same sections.
const guide = () => read("deploy/azure/operating.md");
/** The guide's section headed `## <n>. …`, up to the next one. */
const section = (n: number) => guide().split(/^## /m).find((s) => s.startsWith(`${n}. `)) ?? "";
/** What comes before section 1. */
const intro = () => guide().split(/^## 1\. /m)[0]!;
/** The guide's command lines that start with `prefix`, wherever they are. */
const commands = (prefix: string, text = guide()) => text.split("\n").map((l) => l.trim()).filter((l) => l.startsWith(prefix));
/** The list item that opens `- **<name>`, with its continuation, up to the next item or heading. */
const entry = (text: string, name: string) => {
  const lines = text.split("\n");
  const start = lines.findIndex((l) => l.toLowerCase().replace(/`/g, "").startsWith(`- **${name.toLowerCase()}`));
  if (start === -1) return "";
  const end = lines.findIndex((l, i) => i > start && (/^- \*\*/.test(l) || /^#/.test(l)));
  return lines.slice(start, end === -1 ? undefined : end).join("\n");
};
const at = (text: string, needle: string) => {
  const i = text.indexOf(needle);
  expect(i, needle).toBeGreaterThan(-1);
  return i;
};

describe("the Azure Deployment guide", () => {
  it("azure_guide_supports_azure_sql_only_with_contained_user", () => {
    expect(intro()).toMatch(/Azure SQL Database only/);
    expect(guide()).not.toMatch(/\btim(?:ed|ing)\b|\btrial\b/i);
    const account = section(2);
    expect(account).toMatch(/CREATE USER \w+ WITH PASSWORD = '\$\(\w+\)'/);
    // The password comes from a sqlcmd variable, never the SQL.
    expect(commands("sqlcmd", account).some((l) => / -v \w+=/.test(l))).toBe(true);
    for (const refused of ["server admin", "mapped to a login", "Entra user"]) expect(account, refused).toContain(refused);
    expect(account).toMatch(/managed identity[^.]*\. [^.]*Entra user/);
  });

  it("azure_guide_names_roles_needed_for_stage_one", () => {
    const start = section(1);
    for (const role of ["Owner", "Contributor", "User Access Administrator", "Role Based Access Control Administrator"]) expect(start, role).toContain(`**${role}**`);
    expect(start).toMatch(/Contributor cannot/);
    expect(start).toMatch(/neither[^.]*can create resources/i);
    const check = commands("az role assignment list", start);
    expect(check).toHaveLength(1);
    for (const flag of ["--assignee", "--scope", "--include-inherited", "--include-groups"]) expect(check[0], flag).toContain(flag);
  });

  it("azure_guide_names_subscription_role_for_purge_and_recovery_without_it", () => {
    expect(section(1)).toMatch(/\*\*Key Vault Contributor\*\*[^.]*subscription/);
    const stage1 = section(4);
    expect(commands("az keyvault list-deleted", stage1)).toHaveLength(1);
    expect(commands("az keyvault purge", stage1)).toHaveLength(1);
    expect(commands("az deployment group create", stage1).filter((l) => l.endsWith("--parameters recoverVault=true"))).toHaveLength(1);
    expect(stage1).toMatch(/7 days/);
  });

  it("azure_guide_passes_recover_vault_inline_and_keeps_rotating_in_file", () => {
    // recoverVault only ever as a command-line override, for one run.
    for (const line of guide().split("\n").filter((l) => l.includes("recoverVault"))) {
      if (line.trim().startsWith("az ")) expect(line).toContain("--parameters recoverVault=true");
      else expect(line).not.toMatch(/recoverVault\s*=/);
    }
    expect(guide()).toMatch(/recoverVault[^.]*one run/);
    // deployStamp is never set, and rotating never on a command line.
    expect(guide()).not.toMatch(/deployStamp\s*=/);
    expect(guide()).not.toMatch(/--parameters[^\n]*rotating/);
    // rotating lives in the app parameter file for the whole rotation, and goes back to false
    // before SERVER-SECRET-PREVIOUS is deleted.
    const rotation = entry(section(10), "SERVER_SECRET");
    const on = at(rotation, "`rotating = true`");
    const off = at(rotation, "`rotating = false`");
    const deleted = at(rotation, "az keyvault secret delete --vault-name <vault> --name SERVER-SECRET-PREVIOUS");
    expect(on).toBeLessThan(off);
    expect(off).toBeLessThan(deleted);
    expect(rotation).toContain("<app name>.app.bicepparam");
  });

  it("azure_guide_names_minimum_azure_cli_version", () => {
    // The first release whose `az deployment group create` takes `--parameters name=value` beside a
    // .bicepparam file: 2.54.0, 14 November 2023, "Support supplemental parameters when used with
    // .bicepparam parameter file".
    expect(section(1)).toMatch(/Azure CLI 2\.54\.0 or later/);
    expect(commands("az version", section(1))).toHaveLength(1);
  });

  it("azure_guide_warns_of_conditional_rbac_administrator", () => {
    const paragraph = section(1).split("\n\n").find((p) => /condition/.test(p)) ?? "";
    for (const name of ["User Access Administrator", "Role Based Access Control Administrator", "Key Vault Secrets User", "Key Vault Secrets Officer"]) {
      expect(paragraph, name).toContain(name);
    }
  });

  it("azure_guide_orders_stages_registration_and_secrets", () => {
    const headings = [...guide().matchAll(/^## (\d+)\. (.+)$/gm)].map((m) => `${m[1]}. ${m[2]}`);
    expect(headings.slice(3, 6)).toEqual(["4. Stage 1", "5. Sign-in and secrets", "6. Stage 2"]);
    expect(commands("az deployment group create", section(4))[0]).toContain("--parameters <app name>.base.bicepparam");
    expect(commands("az deployment group create", section(6))).toEqual([
      "az deployment group create --resource-group <resource group> --parameters <app name>.app.bicepparam",
    ]);
    expect(section(5)).toContain("<publicUrl>/oauth/callback");
  });

  it("azure_guide_warns_of_public_grants", () => {
    const account = section(2);
    expect(account).toMatch(/sys\.database_permissions[\s\S]*USER_ID\('public'\)/);
    expect(account).toMatch(/every database user[^.]*`public`/i);
    expect(account).toMatch(/REVOKE SELECT ON [^\n]* FROM public/);
    expect(account).toContain("`BOUNDARY`");
  });

  it("azure_guide_gives_serverless_auto_pause_note", () => {
    const account = section(2);
    expect(account).toMatch(/serverless[^.]*auto-pause/);
    expect(account).toMatch(/Database error of class `connection`/);
    // More than one question can fail while it wakes, so nothing promises that the second succeeds.
    expect(account).not.toMatch(/next one succeeds/);
    expect(account).toMatch(/a minute or two to wake/);
    expect(read("deploy/cloudflare/staff.md")).toMatch(/could not be reached[^\n]*wait a minute/i);
    expect(account).toMatch(/auto-pause off/);
  });

  it("azure_guide_names_every_azure_setting", () => {
    const variables = table(read("docs/settings.md"), "## Variables").map((r) => r[0]!);
    // HYPERDRIVE and VERSION_METADATA are Cloudflare's alone.
    const azure = variables.filter((v) => !["HYPERDRIVE", "VERSION_METADATA"].includes(v));
    expect(azure.length).toBeGreaterThanOrEqual(14);
    for (const v of azure) expect(guide(), v).toContain(`\`${v}\``);
  });

  it("azure_guide_writes_secrets_from_file_not_value", () => {
    const sets = commands("az keyvault secret set");
    expect(sets.length).toBeGreaterThanOrEqual(3);
    for (const line of sets) {
      expect(line).toMatch(/ --file \S+/);
      expect(line).not.toContain("--value");
    }
    for (const name of ["DATABASE-URL", "SERVER-SECRET", "IDP-CLIENT-SECRET"]) {
      expect(commands("az keyvault secret set", section(5)).some((l) => l.includes(`--name ${name} `)), name).toBe(true);
    }
    expect(guide()).not.toContain("--value");
  });

  it("azure_guide_gives_firewall_and_soft_deleted_vault", () => {
    const firewall = section(3);
    expect(firewall).toContain("Allow Azure services and resources to access this server");
    expect(firewall).toMatch(/any Azure-hosted client/i);
    expect(firewall).toMatch(/no fixed outbound address/);
    const stage1 = section(4);
    expect(stage1).toMatch(/soft-deleted/);
    expect(commands("az keyvault purge", stage1)).toHaveLength(1);
    expect(stage1).toContain("--parameters recoverVault=true");
  });

  it("azure_guide_gives_smoke_checks_as_curl", () => {
    const smoke = read("scripts/smoke.mjs");
    const paths = [...smoke.matchAll(/fetch\(`\$\{base\}([^`]+)`/g)].map((m) => m[1]!);
    expect(paths).toEqual(["/healthz", "/mcp", "/.well-known/oauth-protected-resource/mcp", "/.well-known/oauth-authorization-server"]);
    const check = section(7);
    expect(commands("npm run smoke -- <publicUrl>", check)).toHaveLength(1);
    expect(commands("node scripts/smoke-signin.mjs <publicUrl>", check)).toHaveLength(1);
    const curls = commands("curl ", check);
    for (const p of paths) expect(curls.some((l) => l.includes(`<publicUrl>${p}`)), p).toBe(true);
    expect(curls.some((l) => l.includes("/mcp") && l.includes("-X POST") && l.includes("-i"))).toBe(true);
  });

  it("azure_guide_gives_tls_interception_step", () => {
    const check = section(7);
    expect(check).toMatch(/re-signs? HTTPS|intercept/i);
    expect(check).toMatch(/[Ee]xclude the Deployment's host[^.]*, then run the checks again/);
  });

  it("azure_guide_says_mssql_answers_from_rows", () => {
    expect(section(8)).toMatch(/On MS SQL Server, the AI tool answers questions from the rows of the tables a Staff member may query/);
    expect(guide()).not.toMatch(/does not yet answer|lists the tables[^.]* only/);
  });

  it("azure_guide_grants_showplan", () => {
    const sql = section(2).split("```")[1] ?? "";
    expect(sql).toContain("GRANT SHOWPLAN TO sqlmcp_reader;");
    expect(section(2)).toMatch(/`SHOWPLAN`[^.]*plan/);
    expect(read("test/mssql/contained-user.sql")).toContain("GRANT SHOWPLAN TO sqlmcp_reader;");
    expect(read("test/mssql/schema.sql")).toContain("GRANT SHOWPLAN TO sqlmcp_reader;");
  });

  it("azure_guide_discloses_unqueryable_tables_and_value_limits", () => {
    const account = section(2);
    expect(account).toMatch(/security policy[^.]*predicate reads another table or calls a scalar function SQL Server does not inline/);
    expect(account).toMatch(/indexed view/);
    expect(account).toMatch(/computed column that is not `PERSISTED`[^.]*user-defined function or CLR method[^.]*cannot be read/);
    expect(account).toMatch(/`INLINE`/);
    expect(account).toContain(MSSQL_VALUE_LIMITS);
    expect(MSSQL_VALUE_LIMITS).not.toBe("");
  });

  it("azure_guide_rollback_checks_release_notes_for_v_change", () => {
    const rollback = section(9);
    const notes = at(rollback, "release notes");
    expect(rollback).toMatch(/release notes[^.]*a `v` change/);
    expect(notes).toBeLessThan(at(rollback, "`imageTag`"));
    expect(rollback).toMatch(/signs? in again/);
  });

  it("azure_guide_gives_sha_rollback_in_parameter_file", () => {
    const rollback = section(9);
    expect(rollback).toMatch(/`imageTag` in `<app name>\.app\.bicepparam`[^.]*previous[^.]*SHA tag/);
    expect(guide()).not.toMatch(/--parameters[^\n]*imageTag/);
    expect(rollback).toMatch(/next ordinary stage-2 run/);
  });

  it("azure_guide_gives_rotation_and_confirmation_for_each_secret", () => {
    const rotation = section(10);
    const serverSecret = entry(rotation, "SERVER_SECRET");
    // The previous key is referenced, by a stage-2 run, before the new key is written.
    const previous = at(serverSecret, "az keyvault secret set --vault-name <vault> --name SERVER-SECRET-PREVIOUS --file");
    expect(serverSecret).toMatch(/--name SERVER-SECRET-PREVIOUS --file \S+ --tags rotation-ends=<date 30 days on>/);
    const firstStage2 = at(serverSecret.slice(previous), "az deployment group create") + previous;
    const newKey = at(serverSecret, "az keyvault secret set --vault-name <vault> --name SERVER-SECRET --file");
    expect(previous).toBeLessThan(firstStage2);
    expect(firstStage2).toBeLessThan(newKey);
    // What goes wrong when the previous key is deleted while `rotating` is still true, and the fix.
    expect(serverSecret).toMatch(/deleted while `rotating` is still true[^.]*fails/);
    for (const name of ["a leaked SERVER_SECRET", "IDP_CLIENT_SECRET", "the Database password"]) expect(entry(rotation, name), name).not.toBe("");
    expect(entry(rotation, "a leaked SERVER_SECRET")).toMatch(/leave `rotating` (?:as )?false/);
    // The confirmation checks for each, and the steps after a failed one.
    expect(commands("az containerapp revision list", rotation).length).toBeGreaterThanOrEqual(1);
    expect(commands("az containerapp revision restart", rotation).length).toBeGreaterThanOrEqual(1);
    expect(entry(rotation, "the Database password")).toMatch(/`database: ok`/);
    expect(entry(rotation, "IDP_CLIENT_SECRET")).toMatch(/after (?:you delete )?the old (?:client )?secret[^.]*Sign-in|Sign-in[^.]*after[^.]*old (?:client )?secret is deleted/);
    expect(entry(rotation, "a leaked SERVER_SECRET")).toMatch(/issued before the rotation is refused/);
    expect(rotation).toMatch(/30 minutes after the vault change/);
    expect(rotation).toMatch(/secret's name and the identity's role on the vault/);
  });

  it("azure_guide_gives_query_and_threshold_per_signal", () => {
    const rows = table(read("docs/settings.md"), "## Monitoring");
    const logSignals = rows.filter(([signal]) => ["Database errors", "Identity provider failures", "Server faults", "configuration errors"].includes(signal!));
    expect(logSignals).toHaveLength(4);
    for (const [signal, source, threshold] of logSignals) {
      const item = entry(section(11), signal!);
      expect(item, signal).toContain("ContainerAppConsoleLogs_CL");
      expect(item, signal).toContain(`Call a human at ${threshold}.`);
      for (const word of [...source!.matchAll(/`([a-z_]+)`/g)].map((m) => m[1]!)) expect(item, `${signal}: ${word}`).toContain(`"${word}"`);
    }
    expect(entry(section(11), "Database errors")).toContain('"database_error"');
    expect(section(11)).toMatch(/log alert/);
  });

  it("azure_guide_gives_5xx_metric_alert_and_healthz_monitor", () => {
    const rows = new Map(table(read("docs/settings.md"), "## Monitoring").map((r) => [r[0], r[2]]));
    const healthz = entry(section(11), "/healthz");
    expect(healthz).toContain(`Call a human at ${rows.get("`/healthz`")}.`);
    expect(healthz).toContain("<publicUrl>/healthz");
    const azure5xx = rows.get("5xx responses")!.match(/Azure: (.*)$/)?.[1]?.replace(/, because.*$/, "");
    expect(azure5xx).toBe("more than 1 in 15 minutes");
    const errors = entry(section(11), "5xx responses");
    expect(errors).toContain(`Call a human at ${azure5xx}.`);
    const alert = commands("az monitor metrics alert create", errors);
    expect(alert).toHaveLength(1);
    expect(alert[0]).toMatch(/--condition "total Requests > 1 where statusCodeCategory includes 5xx"/);
    expect(alert[0]).toMatch(/--window-size 15m/);
  });

  it("azure_guide_gives_audit_record_query", () => {
    const audit = entry(section(11), "Finding one Staff member's Audit records");
    expect(audit).toContain("ContainerAppConsoleLogs_CL");
    expect(audit).toMatch(/type == "audit"/);
    expect(audit).toMatch(/staff\.sub[^\n]*staff\.name|staff\.name[^\n]*staff\.sub/);
  });

  it("azure_guide_gives_removal", () => {
    const removal = section(12);
    for (const thing of ["az containerapp delete", "az containerapp env delete", "az monitor log-analytics workspace delete", "az identity delete", "az keyvault delete", "az keyvault purge"]) {
      expect(commands(thing, removal), thing).toHaveLength(1);
    }
    expect(removal).toMatch(/7 days/);
    expect(removal).toMatch(/14 days/);
    expect(commands("az monitor log-analytics workspace recover", removal)).toHaveLength(1);
    expect(removal).toMatch(/DROP USER/);
  });

  it("azure_guide_links_staff_guide", () => {
    expect(section(8)).toContain("](../cloudflare/staff.md)");
    expect(existsSync("deploy/cloudflare/staff.md")).toBe(true);
  });

  it("azure_guide_generates_reader_password_and_quotes_it", () => {
    // Generated, so it is never typed or pasted, and of letters and digits, so nothing needs escaping.
    expect(commands("READER_PASSWORD=$(openssl rand", section(2))).toHaveLength(1);
    expect(commands("READER_PASSWORD=$(openssl rand", section(2))[0]).toContain("tr -dc 'A-Za-z0-9'");
    // The connection string quotes it in braces, so a `;` in a password chosen by hand cannot end it.
    const urls = guide().split("\n").filter((l) => l.includes("Password="));
    expect(urls.length).toBeGreaterThanOrEqual(1);
    for (const line of urls) expect(line).toMatch(/Password=\{[^}]+\};/);
  });

  it("azure_guide_sets_git_bash_path_conversion_off", () => {
    const start = section(1);
    expect(start).toMatch(/Git Bash/);
    expect(commands("export MSYS_NO_PATHCONV=1", start)).toHaveLength(1);
  });

  it("azure_guide_tells_refused_login_from_firewall", () => {
    const unreachable = entry(section(7), "database: unreachable");
    const metrics = commands("az monitor metrics list", unreachable);
    expect(metrics).toHaveLength(1);
    for (const m of ["connection_failed_user_error", "blocked_by_firewall"]) {
      expect(metrics[0], m).toContain(m);
      expect(unreachable, m).toMatch(new RegExp(`\`${m}\`[^.]*(?:password|firewall)`));
    }
  });

  it("azure_guide_public_grants_query_skips_system_objects", () => {
    const query = section(2).split("\n").find((l) => l.includes("USER_ID('public')")) ?? "";
    expect(query).toContain("OBJECTPROPERTY(major_id, 'IsMSShipped') = 0");
  });

  it("guides_say_to_check_a_grant_in_a_new_conversation", () => {
    const cloudflare = read("deploy/cloudflare/guide.md").split(/^## /m).find((s) => s.startsWith("6. ")) ?? "";
    for (const text of [section(8), cloudflare]) {
      const paragraph = text.split("\n\n").find((p) => p.includes("Grants take effect")) ?? "";
      expect(paragraph).toMatch(/new conversation/);
    }
  });

  it("azure_security_material_says_plain_http_is_redirected", () => {
    const material = read("docs/security-material/azure.md");
    expect(material).toMatch(/redirects plain HTTP to HTTPS/);
    expect(material).not.toMatch(/refuses plain HTTP/);
  });

  it("azure_guide_says_when_audit_records_reach_workspace", () => {
    const monitoring = section(11);
    expect(monitoring).toMatch(/a few minutes/);
    expect(monitoring).toContain("Failed to resolve table");
  });
});
