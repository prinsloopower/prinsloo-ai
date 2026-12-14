import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";

// The Azure Deployment kit's two Bicep templates, read as `az bicep build` compiles them. Without
// `az bicep`, these tests are skipped, and a warning says how many, so `npm test` still runs.

/** az with Bicep's online version check off, which a TLS-intercepting proxy can break. */
const az = (args: string[]) =>
  spawnSync(`az ${args.join(" ")}`, { shell: true, encoding: "utf8", windowsHide: true, env: { ...process.env, AZURE_BICEP_CHECK_VERSION: "false" } });
const bicep = /Bicep CLI version/.test(az(["bicep", "version"]).stdout ?? "");

type Param = { type: string; defaultValue?: unknown; minValue?: number; maxValue?: number; minLength?: number; maxLength?: number };
type Resource = { type: string; name: string; scope?: string; properties: Record<string, any>; identity?: Record<string, any> };
type Arm = { parameters: Record<string, Param>; variables?: Record<string, any>; resources: Resource[] | Record<string, Resource>; outputs?: Record<string, { type: string; value: string }> };

/** The template as `az bicep build` compiles it; the build must succeed. */
function compile(file: string): Arm {
  const built = az(["bicep", "build", "--file", file, "--stdout"]);
  if (built.status !== 0) throw new Error(`az bicep build --file ${file} exited ${built.status}: ${built.stderr}`);
  return JSON.parse(built.stdout) as Arm;
}
const resources = (t: Arm) => (Array.isArray(t.resources) ? t.resources : Object.values(t.resources));
const only = (t: Arm, type: string) => {
  const found = resources(t).filter((r) => r.type === type);
  expect(found, type).toHaveLength(1);
  return found[0]!;
};

let base: Arm;
let app: Arm;
beforeAll(() => {
  if (!bicep) return;
  base = compile("deploy/azure/base.bicep");
  app = compile("deploy/azure/app.bicep");
}, 180_000);

const templateTests: string[] = [];
/** A test that needs `az bicep`, and is skipped, and counted, without it. */
const templateTest = (name: string, fn: () => void) => {
  templateTests.push(name);
  it.skipIf(!bicep)(name, fn);
};

const SECRETS_USER = "4633458b-17de-408a-b874-0445c86b69e6";
const SECRETS_OFFICER = "b86a8fe4-44ce-4948-aee5-eccb2c155cd7";
/** The role an assignment grants, its compiled `variables('x')` resolved. */
const roleOf = (r: { properties: Record<string, unknown> }) => {
  const id = r.properties.roleDefinitionId as string;
  const named = /variables\('(\w+)'\)/.exec(id)?.[1];
  return named ? (base.variables as Record<string, string>)[named] : /([0-9a-f-]{36})/.exec(id)?.[1];
};

describe("stage 1: base.bicep", () => {
  templateTest("bicep_base_requires_log_retention_and_operator_without_default", () => {
    expect(base.parameters.logRetentionDays).toMatchObject({ type: "int" });
    expect(base.parameters.operatorPrincipalId).toMatchObject({ type: "string" });
    expect(base.parameters.logRetentionDays).not.toHaveProperty("defaultValue");
    expect(base.parameters.operatorPrincipalId).not.toHaveProperty("defaultValue");
  });

  templateTest("bicep_base_limits_log_retention_to_30_through_730", () => {
    expect(base.parameters.logRetentionDays).toMatchObject({ minValue: 30, maxValue: 730 });
    // The workspace keeps logs for exactly what the Operator chose.
    expect(only(base, "Microsoft.OperationalInsights/workspaces").properties.retentionInDays).toBe("[parameters('logRetentionDays')]");
  });

  templateTest("bicep_base_grants_operator_and_identity_on_vault_only", () => {
    const assignments = resources(base).filter((r) => r.type === "Microsoft.Authorization/roleAssignments");
    expect(assignments).toHaveLength(2);
    for (const a of assignments) expect(a.scope, a.name).toMatch(/^\[resourceId\('Microsoft\.KeyVault\/vaults', /);
    const role = (id: string) => assignments.find((a) => roleOf(a) === id);
    expect(role(SECRETS_USER)?.properties.principalId).toMatch(/Microsoft\.ManagedIdentity\/userAssignedIdentities.*\.principalId\]$/);
    expect(role(SECRETS_OFFICER)?.properties.principalId).toBe("[parameters('operatorPrincipalId')]");
  });

  templateTest("bicep_base_identity_assignment_is_service_principal", () => {
    const identity = resources(base).find((r) => r.type === "Microsoft.Authorization/roleAssignments" && roleOf(r) === SECRETS_USER);
    expect(identity?.properties.principalType).toBe("ServicePrincipal");
  });

  templateTest("bicep_base_vault_uses_rbac_short_soft_delete_no_purge_protection", () => {
    const vault = only(base, "Microsoft.KeyVault/vaults").properties;
    expect(vault.enableRbacAuthorization).toBe(true);
    expect(vault.softDeleteRetentionInDays).toBe(7);
    // Left out rather than false, which Key Vault can refuse; either way it is not on.
    expect(vault).not.toHaveProperty("enablePurgeProtection");
  });

  templateTest("bicep_base_recovers_soft_deleted_vault_when_asked", () => {
    expect(base.parameters.recoverVault).toEqual({ type: "bool", defaultValue: false });
    expect(only(base, "Microsoft.KeyVault/vaults").properties.createMode).toBe("[if(parameters('recoverVault'), 'recover', 'default')]");
  });

  templateTest("bicep_base_names_vault_from_unique_string", () => {
    expect(only(base, "Microsoft.KeyVault/vaults").name).toBe("[format('kv-{0}', uniqueString(resourceGroup().id, parameters('appName')))]");
  });

  templateTest("bicep_base_outputs_given_or_computed_public_url", () => {
    expect(Object.keys(base.outputs ?? {}).sort()).toEqual(["environmentName", "identityName", "publicUrl", "vaultName"]);
    expect(base.parameters.publicUrl).toEqual({ type: "string", defaultValue: "" });
    expect(base.outputs!.publicUrl!.value).toMatch(
      /^\[if\(empty\(parameters\('publicUrl'\)\), format\('https:\/\/\{0\}\.\{1\}', parameters\('appName'\), reference\(resourceId\('Microsoft\.App\/managedEnvironments', .+\), '[\d-]+(?:-preview)?'\)\.defaultDomain\), parameters\('publicUrl'\)\)\]$/,
    );
  });

  templateTest("bicep_base_sends_console_logs_to_workspace", () => {
    const logs = only(base, "Microsoft.App/managedEnvironments").properties.appLogsConfiguration;
    expect(logs.destination).toBe("log-analytics");
    expect(logs.logAnalyticsConfiguration.customerId).toMatch(/Microsoft\.OperationalInsights\/workspaces.*\.customerId\]$/);
    expect(logs.logAnalyticsConfiguration.sharedKey).toMatch(/listKeys\(resourceId\('Microsoft\.OperationalInsights\/workspaces'.*\.primarySharedKey\]$/);
  });

  templateTest("bicep_templates_take_no_secret_parameter", () => {
    for (const [file, t] of [["base", base], ["app", app]] as const) {
      for (const [name, p] of Object.entries(t.parameters)) {
        expect(p.type.toLowerCase(), `${file}: ${name}`).not.toMatch(/^secure/);
        expect(name, file).not.toMatch(/secret|password|databaseurl|connection/i);
      }
    }
  });

  templateTest("azure_templates_tag_resources_only_when_marked", () => {
    for (const [file, t] of [["base", base], ["app", app]] as const) {
      expect(t.parameters.setupMark, file).toEqual({ type: "string", defaultValue: "" });
      // Every resource that can hold a tag: a role assignment cannot, and an `existing` resource is not this template's.
      const tagged = resources(t).filter((r) => r.type !== "Microsoft.Authorization/roleAssignments" && !(r as { existing?: boolean }).existing);
      expect(tagged.map((r) => r.type).sort(), file).toEqual(
        file === "base"
          ? ["Microsoft.App/managedEnvironments", "Microsoft.KeyVault/vaults", "Microsoft.ManagedIdentity/userAssignedIdentities", "Microsoft.OperationalInsights/workspaces"]
          : ["Microsoft.App/containerApps"],
      );
      for (const r of tagged) expect((r as { tags?: unknown }).tags, `${file}: ${r.type}`).toBe("[variables('tags')]");
      // Empty, it adds no tag.
      expect(t.variables?.tags, file).toBe("[if(empty(parameters('setupMark')), createObject(), createObject('sql-mcp-setup', parameters('setupMark')))]");
    }
  });

  it.skipIf(process.env.AZURE_TEMPLATE_SKIP_CHECK === "1")("bicep_tests_skip_visibly_without_az", () => {
    // This file again, in a child whose PATH holds only Node, so az cannot be found.
    const env: Record<string, string | undefined> = Object.fromEntries(Object.entries(process.env).filter(([k]) => k.toLowerCase() !== "path"));
    const run = spawnSync(process.execPath, ["node_modules/vitest/vitest.mjs", "run", "test/deploy/azure-templates.test.ts"], {
      encoding: "utf8",
      windowsHide: true,
      timeout: 120_000,
      env: { ...env, PATH: dirname(process.execPath), AZURE_TEMPLATE_SKIP_CHECK: "1", NO_COLOR: "1", FORCE_COLOR: "0" },
    });
    const out = `${run.stdout}${run.stderr}`;
    expect(run.status, out).toBe(0);
    expect(templateTests.length).toBeGreaterThanOrEqual(20);
    expect(out).toContain(`az bicep not found: ${templateTests.length} Azure template tests skipped`);
    // Every template test, and this one, which the child skips so it does not start itself again.
    expect(out.match(/Tests\s+.*?(\d+) skipped/)?.[1]).toBe(String(templateTests.length + 1));
    expect(out).not.toMatch(/\d+ failed/);
  }, 150_000);
});

/** The format `utcNow` is given, applied to a time, for the tokens it uses. */
function formatTime(format: string, t: Date): string {
  const pad = (n: number, w = 2) => String(n).padStart(w, "0");
  const tokens: Record<string, string> = {
    yyyy: pad(t.getUTCFullYear(), 4), MM: pad(t.getUTCMonth() + 1), dd: pad(t.getUTCDate()), HH: pad(t.getUTCHours()), mm: pad(t.getUTCMinutes()), ss: pad(t.getUTCSeconds()),
  };
  return format.replace(/yyyy|MM|dd|HH|mm|ss|[A-Za-z]/g, (m) => tokens[m] ?? fail(`utcNow format token ${m} is not one this test knows`));
}
const fail = (message: string): never => {
  throw new Error(message);
};

describe("stage 2: app.bicep", () => {
  const containerApp = () => only(app, "Microsoft.App/containerApps");
  const container = () => {
    const containers = containerApp().properties.template.containers as Record<string, any>[];
    expect(containers).toHaveLength(1);
    return containers[0]!;
  };
  const vars = () => app.variables ?? {};

  templateTest("bicep_app_takes_stage_one_outputs", () => {
    for (const name of Object.keys(base.outputs ?? {})) {
      expect(app.parameters[name], name).toEqual({ type: "string" });
    }
    expect(containerApp().properties.managedEnvironmentId).toMatch(/resourceId\('Microsoft\.App\/managedEnvironments', parameters\('environmentName'\)\)/);
    expect(containerApp().identity?.type).toBe("UserAssigned");
    const identities = Object.keys(containerApp().identity?.userAssignedIdentities ?? {});
    expect(identities).toHaveLength(1);
    expect(identities[0]).toMatch(/resourceId\('Microsoft\.ManagedIdentity\/userAssignedIdentities', parameters\('identityName'\)\)/);
  });

  templateTest("bicep_app_requires_full_sha_image_tag", () => {
    expect(app.parameters.imageTag).toEqual({ type: "string", minLength: 40, maxLength: 40 });
    expect(container().image).toBe("[format('ghcr.io/prinsloopower/sql-mcp:{0}', parameters('imageTag'))]");
  });

  templateTest("bicep_app_scales_one_to_three_at_70_percent_cpu", () => {
    const scale = containerApp().properties.template.scale;
    expect(scale.minReplicas).toBe(1);
    expect(scale.maxReplicas).toBe(3);
    expect(scale.rules).toEqual([{ name: "cpu", custom: { type: "cpu", metadata: { type: "Utilization", value: "70" } } }]);
    expect(container().resources).toEqual({ cpu: "[json('0.5')]", memory: "1Gi" });
  });

  templateTest("bicep_app_ingress_https_only_on_8080_with_tcp_probe", () => {
    expect(containerApp().properties.configuration.ingress).toMatchObject({ external: true, targetPort: 8080, allowInsecure: false });
    const probes = container().probes as Record<string, any>[];
    expect(probes).toEqual([expect.objectContaining({ type: "Liveness", tcpSocket: { port: 8080 } })]);
    expect(JSON.stringify(probes)).not.toContain("httpGet");
  });

  templateTest("bicep_app_forces_new_revision_each_deploy", () => {
    expect(containerApp().properties.configuration.activeRevisionsMode).toBe("Single");
    expect(containerApp().properties.template.revisionSuffix).toBe("[toLower(format('r{0}', parameters('deployStamp')))]");
    expect(app.parameters.deployStamp).toEqual({ type: "string", defaultValue: "[utcNow('yyyyMMddHHmmss')]" });
  });

  templateTest("bicep_app_revision_suffix_is_lowercase_and_valid", () => {
    // The suffix the compiled default gives at a fixed time, built as the template builds it.
    const format = (app.parameters.deployStamp!.defaultValue as string).match(/^\[utcNow\('([^']+)'\)\]$/)?.[1] ?? fail("deployStamp has no utcNow default");
    const prefix = (containerApp().properties.template.revisionSuffix as string).match(/^\[toLower\(format\('([^{']*)\{0\}', parameters\('deployStamp'\)\)\)\]$/)?.[1] ?? fail("unexpected revisionSuffix");
    for (const t of ["2026-12-03T23:59:58Z", "2027-01-01T00:00:00Z"]) {
      const suffix = `${prefix}${formatTime(format, new Date(t))}`.toLowerCase();
      expect(suffix, t).toMatch(/^[a-z][a-z0-9-]*[a-z0-9]$/);
      // Two deploys a second apart get different suffixes.
      expect(formatTime(format, new Date(Date.parse(t) + 1000))).not.toBe(formatTime(format, new Date(t)));
    }
  });

  templateTest("bicep_app_reads_secrets_from_vault_through_identity", () => {
    const identity = "[resourceId('Microsoft.ManagedIdentity/userAssignedIdentities', parameters('identityName'))]";
    const url = (secret: string) => `[format('https://{0}{1}/secrets/${secret}', parameters('vaultName'), environment().suffixes.keyvaultDns)]`;
    expect(vars().vaultSecrets).toEqual([
      { name: "database-url", keyVaultUrl: url("DATABASE-URL"), identity },
      { name: "server-secret", keyVaultUrl: url("SERVER-SECRET"), identity },
      { name: "idp-client-secret", keyVaultUrl: url("IDP-CLIENT-SECRET"), identity },
    ]);
    expect(containerApp().properties.configuration.secrets).toMatch(/^\[concat\(variables\('vaultSecrets'\), /);
    expect(vars().settings).toEqual(
      expect.arrayContaining([
        { name: "DATABASE_URL", secretRef: "database-url" },
        { name: "SERVER_SECRET", secretRef: "server-secret" },
        { name: "IDP_CLIENT_SECRET", secretRef: "idp-client-secret" },
      ]),
    );
    expect(container().env).toMatch(/^\[concat\(variables\('settings'\), /);
  });

  templateTest("bicep_app_references_previous_secret_only_when_rotating", () => {
    expect(app.parameters.rotating).toEqual({ type: "bool", defaultValue: false });
    expect(vars().previousSecret).toEqual([
      {
        name: "server-secret-previous",
        keyVaultUrl: "[format('https://{0}{1}/secrets/SERVER-SECRET-PREVIOUS', parameters('vaultName'), environment().suffixes.keyvaultDns)]",
        identity: "[resourceId('Microsoft.ManagedIdentity/userAssignedIdentities', parameters('identityName'))]",
      },
    ]);
    expect(vars().previousSetting).toEqual([{ name: "SERVER_SECRET_PREVIOUS", secretRef: "server-secret-previous" }]);
    expect(containerApp().properties.configuration.secrets).toBe("[concat(variables('vaultSecrets'), if(parameters('rotating'), variables('previousSecret'), createArray()))]");
    expect(container().env).toMatch(/^\[concat\(variables\('settings'\), if\(parameters\('rotating'\), variables\('previousSetting'\), createArray\(\)\), /);
    // Outside a rotation, nothing names the previous secret.
    expect(JSON.stringify([vars().vaultSecrets, vars().settings, vars().optionalSettings])).not.toMatch(/previous/i);
  });

  templateTest("bicep_app_sets_engine_and_public_url", () => {
    expect(vars().settings).toEqual(
      expect.arrayContaining([
        { name: "ENGINE", value: "mssql" },
        { name: "PUBLIC_URL", value: "[parameters('publicUrl')]" },
      ]),
    );
  });

  templateTest("bicep_app_requires_idp_issuer_and_client_id", () => {
    expect(app.parameters.idpIssuer).toEqual({ type: "string" });
    expect(app.parameters.idpClientId).toEqual({ type: "string" });
    expect(vars().settings).toEqual(
      expect.arrayContaining([
        { name: "IDP_ISSUER", value: "[parameters('idpIssuer')]" },
        { name: "IDP_CLIENT_ID", value: "[parameters('idpClientId')]" },
      ]),
    );
  });

  templateTest("bicep_app_leaves_empty_optional_settings_unset", () => {
    const optional: [string, string][] = [["IDP_SCOPES", "idpScopes"], ["PERMISSION_TIER", "permissionTier"], ["ROW_LIMIT", "rowLimit"], ["REDACTION", "redaction"], ["BOUNDARY", "boundary"]];
    expect(vars().optionalSettings).toEqual(optional.map(([name, param]) => ({ name, value: `[parameters('${param}')]` })));
    for (const [, param] of optional) expect(app.parameters[param], param).toEqual({ type: "string", defaultValue: "" });
    // The optional settings join the list only when their value is not empty.
    expect(container().env).toMatch(/, filter\(variables\('optionalSettings'\), lambda\('(\w+)', not\(empty\(lambdaVariables\('\1'\)\.value\)\)\)\)\)\]$/);
    // None of them is also set unconditionally.
    for (const [name] of optional) expect(JSON.stringify(vars().settings), name).not.toContain(`"${name}"`);
  });

  templateTest("bicep_example_params_name_every_parameter_but_per_run_ones", () => {
    for (const [stage, t] of [["base", base], ["app", app]] as const) {
      const text = readFileSync(`example.${stage}.bicepparam`, "utf8");
      expect(text, stage).toMatch(new RegExp(`^using 'deploy/azure/${stage}\\.bicep'$`, "m"));
      const named = [...text.matchAll(/^param (\w+) =/gm)].map((m) => m[1]!).sort();
      // setupMark is the setup command's own, and a Deployment made by hand has none.
      const perRun = ["deployStamp", "recoverVault", "setupMark"];
      expect(named, stage).toEqual(Object.keys(t.parameters).filter((p) => !perRun.includes(p)).sort());
      for (const p of perRun) expect(text, `${stage}: ${p}`).not.toMatch(new RegExp(`\\b${p}\\b`));
    }
    expect(readFileSync("example.app.bicepparam", "utf8")).toMatch(/^param rotating = false$/m);
  });
});

describe("the example parameter files", () => {
  it("bicep_example_params_hold_no_project_value", () => {
    for (const stage of ["base", "app"]) {
      const file = `example.${stage}.bicepparam`;
      expect(existsSync(file), file).toBe(true);
      const values = [...readFileSync(file, "utf8").matchAll(/^param (\w+) = (.*)$/gm)].map((m) => [m[1]!, m[2]!.replace(/\s*\/\/.*$/, "").trim()] as const);
      expect(values.length, file).toBeGreaterThan(0);
      // A placeholder in angle brackets, an empty optional value, `false`, or a 0 the template refuses until it is changed.
      for (const [name, value] of values) expect(value, `${file}: ${name}`).toMatch(/^(?:'<[^'>]+>'|''|false|0)$/);
    }
  });

  // Here, in the last describe, every template test above has been registered. Straight to stderr,
  // because Vitest leaves out the console output of a file whose tests all pass.
  if (!bicep) process.stderr.write(`az bicep not found: ${templateTests.length} Azure template tests skipped
`);
});
