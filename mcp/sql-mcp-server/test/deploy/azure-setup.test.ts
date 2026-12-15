import { spawn, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { azRunner, findAz } from "../../deploy/azure/lib/az.js";
import { accountChange, accountSql, quoteName, quoteText } from "../../deploy/azure/lib/account.js";
import { UsageError } from "../../deploy/azure/lib/deps.js";
import { uniqueString } from "../../deploy/azure/lib/names.js";
import { VALUES, formatTables, parseTables } from "../../deploy/azure/lib/values.js";
import { connectionString, readConnection } from "../../deploy/azure/lib/vault.js";
import { ADDRESS, APP, GROUP, ME, OTHER_SUB, OTHER_TENANT, SERVER_ID, SUB, TOKENS, VALUES_SET, type World, azureWorld, mark, stopped } from "./azure-world.js";

const CLIENT_ID = "dddddddd-0000-4000-8000-000000000001";
const tempRules = (w: World) => [...w.state.rules.keys()].filter((n) => n.startsWith("sql-mcp-setup-"));
const vaultOf = (w: World) => w.state.vaults.get(w.vaultName)!;
/** The grants a person would read on the account, without CONNECT. */
const grants = (w: World, account = "sqlmcp_reader") =>
  w.database().users.get(account)!.held.filter((h) => h.permission_name !== "CONNECT").map((h) => [h.permission_name, h.schema_name && `${h.schema_name}.${h.object_name}`, h.column_name].filter(Boolean).join(" ")).sort();
const PLANNED = ["SELECT sales.customers id", "SELECT sales.customers name", "SELECT sales.orders", "SHOWPLAN"];
/** One plain setting of the running Server. */
const setting = (w: World, name: string) => (w.resource("Microsoft.App/containerApps", APP)!.properties.template.containers[0].env as { name: string; value: string }[]).find((e) => e.name === name)?.value;
/** A world whose Deployment is set up and passing. */
async function deployed(): Promise<World> {
  const w = azureWorld();
  await w.ready();
  await w.run("apply", await w.plan());
  return w;
}

describe("the values setup needs", () => {
  it("azure_values_each_say_purpose_and_source", async () => {
    const w = azureWorld();
    await w.run("values");
    for (const v of VALUES) {
      expect(v.purpose.length, v.name).toBeGreaterThan(10);
      expect(v.source.length, v.name).toBeGreaterThan(5);
      const shown = w.said.find((t) => t.startsWith(`\n${v.name}\n`)) ?? "";
      expect(shown, v.name).toContain(v.purpose);
      expect(shown, v.name).toContain(v.source);
      expect(shown, v.name).toContain(v.default ?? "NOT SET, and needed");
    }
    // Retention has no default, so the choice cannot be skipped, and the Boundary's is none.
    expect(VALUES.find((v) => v.name === "audit-retention-days")!.default).toBeUndefined();
    expect(VALUES.find((v) => v.name === "boundary")!.default).toContain("none");
    await w.ready();
    w.said.length = 0;
    await w.run("values");
    expect(w.output()).toContain("now:   sales.orders, sales.customers(id, name)");
    expect(w.output()).toContain("now:   90");
  });

  it("azure_set_rejects_invalid_values", async () => {
    const w = azureWorld();
    // Every other value belongs to a Deployment, so its name comes first.
    expect(await stopped(w.run("set", "row-limit", "100"))).toContain("set app-name");
    await w.ready();
    const before = w.files.get(`${APP}.setup.json`);
    const refused: [string, string][] = [
      ["app-name", "Sql_MCP"], ["app-name", "a"], ["app-name", "1st"], ["app-name", "sql--mcp"], ["app-name", "sql-mcp-"], ["app-name", "a".repeat(33)],
      ["subscription", "Contoso"], ["database-server", "contoso sql"], ["database", "master"], ["database", ""], ["resource-group", "ends."], ["resource-group", "a/b"],
      ["region", "west-europe!"], ["audit-retention-days", "29"], ["audit-retention-days", "731"], ["audit-retention-days", "90 days"],
      ["tables", "orders"], ["tables", "sales.orders("], ["tables", "sales.orders, sales.orders"], ["tables", "sales.orders sales.staff"], ["tables", ""],
      ["database-account", "dbo"], ["database-account", "a b"], ["boundary", "sales orders"], ["boundary", '{"schemas":"sales"}'], ["boundary", "{schemas:[sales]}"],
      ["row-limit", "0"], ["row-limit", "10001"], ["account-by", "me"], ["sign-in-by", "me"], ["client-id", "a-secret-value"],
    ];
    for (const [name, value] of refused) {
      const message = await stopped(w.run("set", name, value));
      expect(message, `${name}=${value}`).toMatch(/\b(?:Use|Give|Expected|Choose|listed twice)\b/);
    }
    expect(await stopped(w.run("set", "colour", "blue"))).toContain("There is no value colour");
    expect(w.files.get(`${APP}.setup.json`)).toBe(before);
    // Names with other characters go in brackets, and a file can hold the list.
    expect(parseTables("[my schema].[a]]b] ( [c,d] , e )\nsales.orders")).toEqual([{ schema: "my schema", table: "a]b", columns: ["c,d", "e"] }, { schema: "sales", table: "orders" }]);
    expect(formatTables(parseTables("[my schema].[a]]b]([c,d],e), sales.orders"))).toBe("[my schema].[a]]b]([c,d], e), sales.orders");
    w.files.set("tables.txt", "\uFEFFsales.orders\r\nhr.staff(id)\r\n");
    await w.run("set", "tables", "@tables.txt");
    await w.run("set", "database-server", "Contoso-SQL.database.windows.net");
    // The Boundary is given as schema names, because PowerShell takes the quotes out of JSON, or in full from a file.
    await w.run("set", "boundary", "sales, [odd ]]name]");
    expect(JSON.parse(w.files.get(`${APP}.setup.json`)!)).toMatchObject({ values: { boundary: '{"schemas":["sales","odd ]name"]}' } });
    w.files.set("boundary.json", '{"schemas":["sales"],"exclude":[["sales","payroll"]]}\n');
    await w.run("set", "boundary", "@boundary.json");
    expect(JSON.parse(w.files.get(`${APP}.setup.json`)!)).toMatchObject({ values: { boundary: '{"schemas":["sales"],"exclude":[["sales","payroll"]]}' } });
    const saved = JSON.parse(w.files.get(`${APP}.setup.json`)!) as { values: Record<string, string> };
    expect(saved.values).toMatchObject({ tables: "sales.orders, hr.staff(id)", "database-server": "contoso-sql" });
    // A name chosen again before anything is made keeps the values given so far; an earlier Deployment's file is left alone.
    await w.run("set", "app-name", "sql-two");
    expect(w.files.has(`${APP}.setup.json`)).toBe(false);
    expect((JSON.parse(w.files.get("sql-two.setup.json")!) as typeof saved).values).toMatchObject({ "app-name": "sql-two", tables: "sales.orders, hr.staff(id)" });
    const made = await deployed();
    await made.run("set", "app-name", "sql-two");
    expect(made.files.has(`${APP}.setup.json`)).toBe(true);
    expect((JSON.parse(made.files.get("sql-two.setup.json")!) as typeof saved).values).toEqual({ "app-name": "sql-two" });
  });

  it("azure_boundary_file_fits_one_parameter", async () => {
    const w = azureWorld();
    w.files.set("boundary.json", '{\r\n\t"schemas": ["sales"],\r\n\t"exclude": [["sales", "o\'hara"]]\r\n}\r\n');
    await w.ready({ boundary: "@boundary.json" });
    await w.run("apply", await w.plan());
    // A string in a parameter file ends on its own line, so a file written over several lines still has to fit one.
    expect(w.files.get(`${APP}.app.bicepparam`)).toMatch(/^param boundary = '.*'$/m);
    expect(JSON.parse(setting(w, "BOUNDARY")!)).toEqual({ schemas: ["sales"], exclude: [["sales", "o'hara"]] });
    // A setting added by hand keeps its line breaks when setup writes the file again.
    const file = `${APP}.app.bicepparam`;
    w.files.set(file, w.files.get(file)!.replace("param redaction = ''", "param redaction = 'one\\n\\ttwo'"));
    await w.run("apply", await w.plan());
    expect(setting(w, "REDACTION")).toBe("one\n\ttwo");
    await w.run("apply", await w.plan());
    expect(setting(w, "REDACTION")).toBe("one\n\ttwo");
  });

  it("azure_setup_file_never_holds_a_secret", async () => {
    const w = await deployed();
    expect(w.secrets.size).toBeGreaterThanOrEqual(5);
    for (const [path, text] of w.files) for (const secret of w.secrets) expect(text, path).not.toContain(secret);
    // Nor does it take one: a name that sounds like a secret's is pointed to the vault, and the value is not repeated.
    const message = await stopped(w.run("set", "client-secret", "hunter2-value"));
    expect(message).toContain("secret <database-password|idp-client-secret>");
    expect(message).not.toContain("hunter2-value");
    expect([...w.files.values()].join()).not.toContain("hunter2-value");
  });

  it("azure_setup_files_are_gitignored", () => {
    const names = ["sql-mcp.setup.json", "sql-mcp.base.bicepparam", "sql-mcp.app.bicepparam"];
    // `git check-ignore` prints each path git ignores.
    const run = spawnSync("git", ["check-ignore", "--no-index", ...names], { encoding: "utf8" });
    expect(run.stdout.trim().split(/\r?\n/)).toEqual(names);
  });
});

describe("check", () => {
  it("azure_check_names_each_missing_requirement", async () => {
    /** What check says about one thing that is not ready, with what to do about it. */
    const says = async (arrange: (w: World) => void, values: Record<string, string> = {}) => {
      const w = azureWorld();
      await w.ready(values);
      arrange(w);
      w.said.length = 0;
      await w.run("check");
      return w.output();
    };
    const fine = await says(() => undefined);
    expect(fine).not.toContain("MISSING");
    expect(fine).toContain("Everything setup needs is ready");
    for (const choice of ["contoso-sql", "data-rg", "sales"]) expect(fine).toContain(choice);
    expect(fine).toContain("except Microsoft.OperationalInsights, which apply registers");

    expect(await says((w) => (w.state.cli = null))).toMatch(/MISSING {2}the Azure CLI\n.*aka\.ms\/installazurecli/);
    // 2.9 is older than 2.54, though it sorts after it as text.
    expect(await says((w) => (w.state.cli = "2.9.1"))).toMatch(/MISSING {2}the Azure CLI 2\.54\.0 or later; this is 2\.9\.1\n.*az upgrade/);
    expect(await says((w) => (w.state.bicep = false))).toMatch(/MISSING {2}Bicep.*\n.*az bicep install/);
    expect(await says((w) => (w.state.signedIn = false))).toMatch(/MISSING {2}your Azure sign-in\n.*az login/);
    const several = await says((w) => w.state.subscriptions.push({ ...w.state.subscriptions[0]!, id: OTHER_SUB, name: "Fabrikam" }));
    expect(several).toMatch(/MISSING {2}the subscription\n.*set subscription <id>/);
    expect(several).toContain(`${OTHER_SUB}  Fabrikam`);
    expect(await says((w) => (w.state.actions = ["Microsoft.Resources/*", "Microsoft.App/*", "Microsoft.OperationalInsights/*", "Microsoft.ManagedIdentity/*", "Microsoft.KeyVault/*", "Microsoft.Sql/*"]))).toMatch(/MISSING {2}your rights.*you cannot assign roles there\n.*User Access Administrator/);
    expect(await says((w) => (w.state.actions = ["Microsoft.Authorization/*", "Microsoft.Sql/*"]))).toMatch(/MISSING {2}your rights.*you cannot create what the Deployment needs\n.*Owner/);
    expect(await says((w) => (w.state.actions = ["Microsoft.Authorization/*", "Microsoft.App/*", "Microsoft.Resources/*", "Microsoft.OperationalInsights/*", "Microsoft.ManagedIdentity/*", "Microsoft.KeyVault/*", "Microsoft.Sql/*/read"]))).toMatch(/MISSING {2}your right to change contoso-sql's firewall/);
    expect(await says((w) => w.state.otherServers.push("fabrikam-sql"))).toMatch(/MISSING {2}the Database server\n.*set database-server <name>/);
    expect(await says((w) => (w.state.server.publicNetworkAccess = "Disabled"))).toMatch(/MISSING {2}public network access on contoso-sql/);
    expect(await says((w) => (w.state.server.entraOnly = true))).toMatch(/MISSING {2}sign-in with a password on contoso-sql/);
    // What another person can do instead is a note, not something missing.
    const noAdmin = await says((w) => (w.state.server.adminSid = "someone-else"));
    expect(noAdmin).toMatch(/note {5}you are not contoso-sql's Microsoft Entra administrator, which is dba@contoso\.example/);
    expect(noAdmin).not.toContain("MISSING");
    const noRegistering = await says((w) => (w.state.mayCreateApps = false));
    expect(noRegistering).toMatch(/note {5}you cannot register an application/);
    expect(noRegistering).not.toContain("MISSING");
    // A group, or a directory role, can give the same right.
    const byGroup = await says((w) => {
      w.state.server.adminSid = "dba-group";
      w.state.server.adminType = "Group";
      w.state.myGroups.push("dba-group");
      w.state.mayCreateApps = false;
      w.state.directoryRoles.push("Application Developer");
    });
    expect(byGroup).toContain("ready    your right to register");
    expect(byGroup).toContain("ready    your Azure sign-in as contoso-sql's Microsoft Entra administrator");
  });

  it("azure_check_changes_nothing_but_its_leftover_rule", async () => {
    const w = azureWorld();
    await w.ready();
    await w.run("check");
    await w.run("values");
    expect(w.changes).toEqual([]);
    expect(w.requests).toEqual([]);
    expect(w.connections).toEqual([]);
    // A run that was killed left its rule: the next of any form removes it, and nothing else.
    for (const form of [["check"], ["values"], ["set", "row-limit", "100"]]) {
      w.state.rules.set("office", { start: "198.51.100.1", end: "198.51.100.9" });
      w.plant({ at: 2, what: "fails before" });
      await w.run("plan", "open-firewall");
      w.restart();
      expect(tempRules(w), form[0]).toHaveLength(1);
      w.deps.process.pid++;
      w.changes.length = 0;
      w.said.length = 0;
      await w.run(...form);
      expect(w.changes, form[0]).toEqual(["az sql server firewall-rule delete"]);
      expect([...w.state.rules.keys()], form[0]).toEqual(["office"]);
      expect(w.output(), form[0]).toContain("Removed a temporary firewall rule that an earlier run left");
    }
  });

  it("azure_cli_runs_without_a_shell", async () => {
    const path = String.raw`C:\Windows;"C:\Program Files\Azure\CLI2\wbin"`;
    const installed = new Set([String.raw`C:\Program Files\Azure\CLI2\wbin\az.cmd`, String.raw`C:\Program Files\Azure\CLI2\python.exe`]);
    const exists = (p: string) => installed.has(p);
    // On Windows, az.cmd is found on PATH, and the Python beside it runs: Node starts no .cmd without a shell.
    expect(findAz({ Path: path }, "win32", exists)).toEqual({ command: String.raw`C:\Program Files\Azure\CLI2\python.exe`, before: ["-X", "utf8", "-IBm", "azure.cli"], env: { AZ_INSTALLER: "MSI" } });
    expect(findAz({ Path: String.raw`C:\Windows` }, "win32", exists)).toBeUndefined();
    expect(findAz({ PATH: "/usr/bin" }, "linux", exists)).toEqual({ command: "az", before: [], env: {} });
    const started: { command: string; args: string[]; options: Record<string, unknown> }[] = [];
    const signal = new AbortController().signal;
    // A real child, which prints its arguments back: ids and quotes arrive as given, whatever the shell would do to them.
    const fake = ((command: string, args: string[], options: Record<string, unknown>) => {
      started.push({ command, args, options });
      return spawn(process.execPath, ["-e", "console.log(JSON.stringify(process.argv.slice(1)))", "--", ...args.slice(args.indexOf("azure.cli") + 1)], options);
    }) as unknown as typeof spawn;
    const awkward = ["rest", "--url", `${SERVER_ID}?api-version=1&$expand=a`, "--body", '{"a":"b c \\"d\\" %PATH% ^& |"}'];
    const result = await azRunner(fake, signal, { ...process.env, PATH: path, Path: undefined }, "win32", exists)(awkward);
    expect(JSON.parse(result.stdout)).toEqual(awkward);
    expect(started[0]!.options.shell).toBe(false);
    await expect(azRunner(fake, signal, {}, "win32", exists)(["version"])).rejects.toMatchObject({ code: "ENOENT" });
  });

  it("azure_cli_output_is_read_as_utf8", async () => {
    // The CLI's Python would otherwise write the Windows code page, and a name with an accent would not be recognised.
    expect(findAz({ Path: String.raw`C:\CLI2\wbin` }, "win32", (p) => !p.endsWith("az.exe"))!.before.join(" ")).toContain("-X utf8");
    // A character whose bytes arrive in two pieces is still one character.
    const script = `const b = Buffer.from('{"name":"Café-é"}'); let i = 0; const next = () => i < b.length && process.stdout.write(b.subarray(i, ++i), () => setTimeout(next, 5)); next();`;
    const fake = ((_: string, __: string[], options: Record<string, unknown>) => spawn(process.execPath, ["-e", script], options)) as unknown as typeof spawn;
    const result = await azRunner(fake, new AbortController().signal, process.env, "linux")(["group", "list"]);
    expect(JSON.parse(result.stdout)).toEqual({ name: "Café-é" });
  });

  it("azure_directory_calls_follow_the_subscription", async () => {
    const w = azureWorld();
    // The CLI's default subscription belongs to another organisation, and `az rest` asks its directory about everything in Entra ID.
    w.state.subscriptions.unshift({ ...w.state.subscriptions[0]!, id: OTHER_SUB, name: "Fabrikam", tenantId: OTHER_TENANT });
    await w.ready({ subscription: SUB });
    await w.run("check");
    expect(w.output()).toContain("ready    your Azure sign-in as contoso-sql's Microsoft Entra administrator");
    await w.run("apply", await w.plan());
    expect(w.output()).toContain("every check passed");
    expect(w.files.get(`${APP}.base.bicepparam`)).toContain(`param operatorPrincipalId = '${ME}'`);
    expect(w.state.registrations.size).toBe(1);
    await w.run("remove", await w.removal());
    expect([w.state.registrations.size, w.state.strayRegistrations.size]).toEqual([0, 0]);
  });

  it("azure_check_reports_provider_rights", async () => {
    const w = azureWorld();
    w.state.groups.set(GROUP, { name: GROUP, location: "westeurope", tags: {} });
    await w.ready();
    // Owner of the resource group, with nothing on the subscription.
    w.state.subscriptionActions = [];
    await w.run("check");
    expect(w.output()).toMatch(/MISSING {2}the resource providers Microsoft\.OperationalInsights, which you cannot register\n.*Ask whoever manages it to run, once: az provider register --namespace Microsoft\.OperationalInsights/);
    expect(w.output()).toContain("1 thing needs doing first");
    // apply says the same, rather than passing on Azure's refusal.
    expect(await stopped(w.run("apply", await w.plan()))).toMatch(/cannot register the resource provider Microsoft\.OperationalInsights.*az provider register --namespace Microsoft\.OperationalInsights/s);
    w.state.providers.set("Microsoft.OperationalInsights", "Registered");
    w.said.length = 0;
    await w.run("check");
    expect(w.output()).toContain("Everything setup needs is ready");
  });

  it("azure_calls_always_name_the_subscription", async () => {
    const w = azureWorld();
    // Two subscriptions, and the CLI's own default is the other one.
    w.state.subscriptions.unshift({ ...w.state.subscriptions[0]!, id: OTHER_SUB, name: "Fabrikam" });
    await w.ready({ subscription: SUB });
    await w.run("check");
    await w.run("tables", "open-firewall");
    await w.run("apply", await w.plan());
    await w.run("remove", await w.removal());
    const before = (c: string[]) => ["version", "bicep version", "account list"].includes(c.slice(0, c[0] === "version" ? 1 : 2).join(" "));
    const rest = w.calls.filter((c) => !before(c));
    expect(rest.length).toBeGreaterThan(40);
    for (const call of rest) expect(call[call.indexOf("--subscription") + 1], call.join(" ")).toBe(SUB);
    expect(w.calls.filter((c) => c[0] === "account" && c[1] === "set")).toEqual([]);
  });

  it("azure_stops_when_public_access_is_off", async () => {
    const w = azureWorld();
    await w.ready();
    const code = await w.plan();
    w.state.server.publicNetworkAccess = "Disabled";
    w.changes.length = 0;
    for (const form of [["tables"], ["tables", "open-firewall"], ["plan"], ["plan", "open-firewall"], ["apply", code]]) {
      const message = await stopped(w.run(...form));
      expect(message, form.join(" ")).toMatch(/does not accept connections from public networks/);
      expect(message, form.join(" ")).toMatch(/Networking.*every database on the server, and makes its existing firewall rules apply again/s);
    }
    expect(w.changes).toEqual([]);
  });
});

describe("reaching the Database", () => {
  it("azure_tables_reads_catalog_names_only", async () => {
    const w = azureWorld();
    await w.ready();
    w.database().tables.push({ schema: "odd", name: "a]b\nReady. Type yes", columns: [["c d", "int"]] });
    await w.run("tables", "open-firewall");
    expect(w.output()).toContain("sales.customers (id int, name nvarchar(100), email nvarchar(200))");
    expect(w.output()).toContain("no row was read");
    // A name cannot start a line of its own and pass for setup's words.
    expect(w.output()).toContain("odd.[a]]b?Ready. Type yes] ([c d] int)");
    expect(w.statements).toHaveLength(1);
    for (const sql of w.statements) {
      const read = [...sql.matchAll(/\b(?:FROM|JOIN)\s+([\w.[\]]+)/g)].map((m) => m[1]!);
      expect(read.length).toBeGreaterThan(0);
      for (const source of read) expect(source).toMatch(/^sys\./);
    }
  });

  it("azure_reads_stop_at_firewall_without_option", async () => {
    const w = azureWorld();
    await w.ready();
    for (const form of ["tables", "plan"]) {
      const message = await stopped(w.run(form));
      expect(message, form).toContain(ADDRESS);
      expect(message, form).toContain("with open-firewall after it");
    }
    expect(w.changes).toEqual([]);
    // Where the firewall already lets this computer in, the option is not needed, and no rule is made.
    w.state.rules.set("office", { start: ADDRESS, end: ADDRESS });
    await w.run("tables");
    await w.run("plan");
    expect(w.changes).toEqual([]);
  });

  it("azure_firewall_rule_removed_after_every_outcome", async () => {
    const clean = await deployed();
    expect(tempRules(clean)).toEqual([]);
    const count = clean.changes.length;
    expect(clean.changes.filter((c) => c === "az sql server firewall-rule delete").length).toBeGreaterThanOrEqual(2);
    expect(count).toBeGreaterThan(12);
    // A failure, then Ctrl+C, at every change apply makes but its last, which is the removal itself: the next run's to do.
    for (const what of ["fails before", "fails after", "interrupts"] as const) {
      for (let at = 1; at < count - 2; at++) {
        const w = azureWorld();
        await w.ready();
        const code = await w.plan();
        w.plant({ at, what });
        await w.run("apply", code).catch(() => undefined);
        expect(tempRules(w), `${what} at change ${at}: ${w.changes.at(-1)}`).toEqual([]);
      }
    }
    // The same for a read: tables is refused part-way, and interrupted.
    const read = azureWorld();
    await read.ready();
    const query = read.deps.connect;
    read.deps.connect = async (t, a) => ({ ...(await query(t, a)), query: async () => (read.interrupt(), []) });
    await read.run("tables", "open-firewall").catch(() => undefined);
    expect(read.changes).toEqual(["az sql server firewall-rule create", "az sql server firewall-rule delete"]);
  });

  it("azure_leftover_rule_removed_by_next_run", async () => {
    const w = azureWorld();
    await w.ready();
    // Azure refuses the removal: setup says so, and what it was doing is not undone.
    w.state.keepsRules = true;
    await w.run("tables", "open-firewall");
    const [left] = tempRules(w);
    expect(left).toBeDefined();
    expect(w.output()).toContain(`Azure did not remove the temporary firewall rule ${left}`);
    expect(w.output()).toContain("sales.orders");
    w.state.keepsRules = false;
    w.deps.process.pid++;
    for (const form of ["tables", "plan"]) {
      w.state.rules.set(left!, { start: ADDRESS, end: ADDRESS });
      w.said.length = 0;
      await w.run(form, "open-firewall");
      expect(tempRules(w), form).toEqual([]);
      expect(w.output(), form).toContain("that an earlier run left");
    }
    // Even with the setup file lost, the rule is found by its name on the server.
    w.state.rules.set(left!, { start: ADDRESS, end: ADDRESS });
    w.files.delete(`${APP}.setup.json`);
    await w.ready();
    await w.run("check");
    expect(tempRules(w)).toEqual([]);
  });

  it("azure_rule_in_use_is_left_alone", async () => {
    const w = azureWorld();
    await w.ready();
    w.state.keepsRules = true;
    await w.run("tables", "open-firewall");
    w.state.keepsRules = false;
    const [theirs] = tempRules(w);
    // The process that opened it is still running, and this is another run.
    w.state.running.add(w.deps.process.pid);
    w.deps.process.pid++;
    w.changes.length = 0;
    await w.run("check");
    await w.run("values");
    expect(tempRules(w)).toEqual([theirs]);
    // This run opens and removes its own rule beside it.
    w.state.rulesBlock = true;
    w.state.rules.set(theirs!, { start: "198.51.100.1", end: "198.51.100.1" });
    await w.run("tables", "open-firewall");
    expect(tempRules(w)).toEqual([theirs]);
    // Opened on another computer, only its age can tell: no run lasts 2 hours.
    w.deps.process.host = "another-pc";
    await w.run("check");
    expect(tempRules(w)).toEqual([theirs]);
    w.state.now += 2 * 3_600_000 + 1;
    await w.run("check");
    expect(tempRules(w)).toEqual([]);
  });

  it("azure_waits_for_a_paused_database", async () => {
    const w = azureWorld();
    await w.ready();
    w.database().pausedFor = 8;
    await w.run("tables", "open-firewall");
    expect(w.output()).toContain("sales.orders");
    expect(w.said.filter((t) => /Waiting for the database sales to wake/.test(t))).toHaveLength(1);
    const asleep = azureWorld();
    await asleep.ready();
    asleep.database().pausedFor = 1_000;
    const from = asleep.state.now;
    expect(await stopped(asleep.run("plan", "open-firewall"))).toMatch(/did not wake within 3 minutes/);
    expect(asleep.state.now - from).toBeGreaterThanOrEqual(180_000);
    expect(asleep.state.now - from).toBeLessThan(200_000);
    expect(tempRules(asleep)).toEqual([]);
  });

  it("azure_blocked_port_is_not_called_a_pause", async () => {
    const w = azureWorld();
    await w.ready();
    w.state.portBlocked = true;
    const from = w.state.now;
    const message = await stopped(w.run("tables", "open-firewall"));
    expect(message).toMatch(/did not answer within 3 minutes.*network blocks outbound port 1433/);
    expect(w.state.now - from).toBeLessThan(220_000);
    // Nothing sends the person to the Azure portal to look for a sleeping database.
    expect(message + w.output()).not.toMatch(/wake|portal/);
    // A database that stops answering while it wakes is still a sleeping one.
    const waking = azureWorld();
    await waking.ready();
    waking.database().pausedFor = 1_000;
    const connect = waking.deps.connect;
    let calls = 0;
    waking.deps.connect = async (t, a) => {
      if (++calls % 2 === 0) throw Object.assign(new Error("Failed to connect"), { code: "ETIMEOUT" });
      return connect(t, a);
    };
    expect(await stopped(waking.run("tables", "open-firewall"))).toContain("did not wake within 3 minutes");
  });
});

describe("the account's SQL", () => {
  it("azure_account_names_are_quoted_safely", () => {
    const awkward = { schema: "my]schema", table: "a'b]; DROP TABLE x;--", columns: ["c]d", "e'f"] };
    const sql = accountSql({ account: "reader", mark: "o'mark", exists: false, password: "p'w", change: accountChange("reader", [awkward], []) });
    expect(sql).toContain("GRANT SELECT ON [my]]schema].[a'b]]; DROP TABLE x;--] ([c]]d], [e'f]) TO [reader];");
    expect(sql).toContain("WITH PASSWORD = N'p''w';");
    expect(sql).toContain("@value = N'o''mark'");
    expect(quoteName("a]b")).toBe("[a]]b]");
    expect(quoteText("a'b")).toBe("N'a''b'");
    // The connection string holds any password, and the Server reads the same one back.
    const c = { server: "contoso-sql.database.windows.net", database: "my;db", account: "reader", password: "a};b'=\"c" };
    expect(readConnection(connectionString(c))).toEqual(c);
  });
});

describe("plan", () => {
  it("azure_plan_lists_every_change", async () => {
    const w = azureWorld();
    await w.ready({ region: "northeurope", "row-limit": "200" });
    await w.plan();
    const text = w.output();
    expect(w.changes).toEqual(["az sql server firewall-rule create", "az sql server firewall-rule delete"]);
    for (const part of [
      "version 0.3.0", `create: the resource group ${GROUP}, in northeurope`, "register the resource providers Microsoft.OperationalInsights",
      `create: the Log Analytics workspace log-${APP}`, `create: the Container Apps environment cae-${APP}`, `create: the managed identity id-${APP}`, `create: the Key Vault ${w.vaultName}`, `create: the Container App ${APP}`,
      "bills it all the time", "Key Vault Secrets User to the identity, and Key Vault Secrets Officer to you",
      'turn on "Allow Azure services', "Any Azure-hosted client, in any organisation", "add a rule for its address while setup runs, and remove it again",
      "create: the account sqlmcp_reader in the database sales on contoso-sql", "left out of sales.customers: email",
      "GRANT SELECT ON [sales].[orders] TO [sqlmcp_reader];", "GRANT SELECT ON [sales].[customers] ([id], [name]) TO [sqlmcp_reader];", "GRANT SHOWPLAN TO [sqlmcp_reader];",
      "Boundary: none", "Row limit: 200", "Audit records kept: 90 days", `create: the Entra registration ${APP}`, "on 2027-12-14",
    ]) expect(text, part).toContain(part);
    // A change to a Deployment that runs: only what differs, and what is taken back.
    const d = await deployed();
    await d.run("set", "tables", "sales.orders(id)");
    await d.run("set", "row-limit", "50");
    d.files.set("deploy/azure/release.json", JSON.stringify({ version: "0.4.0", imageTag: "b".repeat(40) }));
    await d.plan();
    for (const part of [`image: from ${"a".repeat(40)} to ${"b".repeat(40)}`, "Row limit: from 500 to 50", "take back: REVOKE SELECT ON [sales].[customers] ([id])", "take back: REVOKE SELECT ON [sales].[orders]", "grant: GRANT SELECT ON [sales].[orders] ([id])", `already there: the Container App ${APP}`, "already on for contoso-sql"]) {
      expect(d.output(), part).toContain(part);
    }
    expect(d.output()).not.toContain("Boundary: from");
    // Values still missing are named with where to get them, and a table that is not there is caught.
    const bare = azureWorld();
    await bare.run("set", "app-name", APP);
    expect(await stopped(bare.run("plan", "open-firewall"))).toMatch(/resource-group: .*\n.*audit-retention-days: .*\n.*tables: /);
    const typo = azureWorld();
    await typo.ready({ tables: "sales.order, SALES.Customers(ID, mail)" });
    expect(await stopped(typo.plan())).toMatch(/there is no table sales\.order; sales\.customers has no column mail/);
  });

  it("azure_apply_refuses_a_stale_plan", async () => {
    /** Changes something after the plan, and expects apply to change nothing but its own firewall rule. */
    const refuses = async (what: string, arrange: (w: World) => unknown) => {
      const w = azureWorld();
      await w.ready();
      const code = await w.plan();
      await arrange(w);
      w.changes.length = 0;
      expect(await stopped(w.run("apply", code)), what).toMatch(/has changed since that plan|is not the code of/);
      expect(w.changes.filter((c) => !c.startsWith("az sql server firewall-rule")), what).toEqual([]);
      expect(tempRules(w), what).toEqual([]);
      expect(w.state.rules.has("AllowAllWindowsAzureIps"), what).toBe(false);
    };
    await refuses("a value", (w) => w.run("set", "row-limit", "100"));
    await refuses("the tables", (w) => w.run("set", "tables", "sales.orders, hr.staff"));
    await refuses("a new column", (w) => void w.database().tables[0]!.columns.push(["card_number", "varchar(20)"]));
    await refuses("a grant to public", (w) => void w.database().publicGrants.push({ class: 1, schema_name: "hr", object_name: "staff" }));
    await refuses("the resource group", (w) => void w.state.groups.set(GROUP, { name: GROUP, location: "westeurope", tags: {} }));
    await refuses("the release", (w) => void w.files.set("deploy/azure/release.json", JSON.stringify({ version: "0.4.0", imageTag: "b".repeat(40) })));
    await refuses("a newer plan", (w) => w.plan());
    const w = azureWorld();
    await w.ready();
    await w.plan();
    expect(await stopped(w.run("apply", "0123456789ab"))).toContain("is not the code of this Deployment's latest plan");
  });

  it("azure_apply_resumes_with_the_approved_code", async () => {
    const w = azureWorld();
    await w.ready();
    const code = await w.plan();
    w.plant({ at: 7, what: "fails before" });
    await stopped(w.run("apply", code));
    w.restart();
    // What the run made is no longer what the plan started from, and the same code still carries on.
    expect(w.resource("Microsoft.KeyVault/vaults", w.vaultName)).toBeDefined();
    // A changed value or grant is refused, and putting it back lets it carry on.
    await w.run("set", "tables", "sales.orders, hr.staff");
    w.changes.length = 0;
    expect(await stopped(w.run("apply", code))).toContain("has changed since that plan");
    expect(w.changes.filter((c) => !c.startsWith("az sql server firewall-rule"))).toEqual([]);
    await w.run("set", "tables", VALUES_SET.tables!);
    await w.run("apply", code);
    expect(w.output()).toContain("is ready, and every check passed");
    expect(grants(w)).toEqual(PLANNED);
  });

  it("azure_finished_plan_code_is_refused", async () => {
    const w = azureWorld();
    await w.ready();
    const code = await w.plan();
    await w.run("apply", code);
    // The Database administrator takes a table back. The old code does not give it again.
    const user = w.database().users.get("sqlmcp_reader")!;
    user.held = user.held.filter((h) => h.object_name !== "orders");
    w.changes.length = 0;
    expect(await stopped(w.run("apply", code))).toContain("is not the code of this Deployment's latest plan");
    expect(w.changes).toEqual([]);
    expect(grants(w)).not.toContain("SELECT sales.orders");
    // A new plan shows that grant before it gives it.
    await w.plan();
    expect(w.output()).toContain("grant: GRANT SELECT ON [sales].[orders]");
    // Nor does a code from before a remove work after it, though everything is as it was then.
    const again = azureWorld();
    await again.ready();
    const first = await again.plan();
    await again.run("apply", first);
    await again.run("remove", await again.removal());
    again.state.rules.delete("AllowAllWindowsAzureIps");
    again.state.groups.delete(GROUP);
    again.state.providers.set("Microsoft.OperationalInsights", "NotRegistered");
    await again.ready();
    const second = await again.plan();
    expect(second).not.toBe(first);
    expect(await stopped(again.run("apply", first))).toContain("is not the code of");
  });

  it("azure_plan_stops_on_entra_only_server", async () => {
    const w = azureWorld();
    await w.ready();
    w.state.server.entraOnly = true;
    const message = await stopped(w.run("plan", "open-firewall"));
    expect(message).toMatch(/accepts Microsoft Entra sign-in only/);
    expect(message).toMatch(/Support only Microsoft Entra authentication for this server.*changes how everyone signs in to the server, so setup never changes it/s);
    expect(w.files.get(`${APP}.setup.json`)).not.toContain('"plan"');
    expect(w.changes.every((c) => c.startsWith("az sql server firewall-rule"))).toBe(true);
  });

  it("azure_boundary_stays_unset_unless_chosen", async () => {
    const w = await deployed();
    expect(w.files.get(`${APP}.app.bicepparam`)).toMatch(/^param boundary = ''$/m);
    const env = () => (w.resource("Microsoft.App/containerApps", APP)!.properties.template.containers[0].env as { name: string; value: string }[]).find((e) => e.name === "BOUNDARY")?.value;
    expect(env()).toBeUndefined();
    await w.run("set", "boundary", '{"schemas":["sales","o\'hara"]}');
    const code = await w.plan();
    expect(w.output()).toContain(`Boundary: from none to {"schemas":["sales","o'hara"]}`);
    await w.run("apply", code);
    expect(env()).toBe('{"schemas":["sales","o\'hara"]}');
    await w.run("set", "boundary", "none");
    await w.run("apply", await w.plan());
    expect(env()).toBeUndefined();
  });

  it("azure_plan_warns_what_public_can_read", async () => {
    const w = azureWorld();
    await w.ready();
    await w.plan();
    expect(w.output()).not.toContain("WARNING");
    w.database().publicGrants.push({ class: 1, schema_name: "hr", object_name: "staff" }, { class: 1, schema_name: "sales", object_name: "orders" }, { class: 3, schema_name: "lookup", object_name: null });
    await w.plan();
    const warning = w.output().split("\n").find((l) => l.includes("WARNING")) ?? "";
    expect(warning).toContain("already read hr.staff, every table in the schema lookup, so the Agent can too");
    // Only tables that were not chosen are a surprise.
    expect(warning).not.toContain("sales.orders");
    expect(warning).toContain('set boundary "sales"');
  });

  it("azure_plan_names_the_accounts_roles", async () => {
    const w = await deployed();
    await w.run("set", "row-limit", "100");
    const code = await w.plan();
    expect(w.output()).not.toContain("WARNING");
    // Someone adds the account to a role after the plan was made: what it can read is no longer what the plan said.
    w.database().users.get("sqlmcp_reader")!.roles = ["hr_readers", "odd]role"];
    expect(await stopped(w.run("apply", code))).toContain("has changed since that plan");
    await w.plan();
    const warning = w.output().split("\n").find((l) => l.includes("WARNING")) ?? "";
    expect(warning).toContain("was added to the roles hr_readers, [odd]]role], so the Agent can read whatever those roles can");
    expect(warning).toContain("ALTER ROLE [hr_readers] DROP MEMBER [sqlmcp_reader]; ALTER ROLE [odd]]role] DROP MEMBER [sqlmcp_reader];");
  });

  it("azure_plan_works_with_resource_group_rights", async () => {
    /** Someone who owns the resource group and has no right on the subscription. */
    const owner = async () => {
      const w = azureWorld();
      w.state.groups.set(GROUP, { name: GROUP, location: "westeurope", tags: {} });
      w.state.providers.set("Microsoft.OperationalInsights", "Registered");
      w.state.subscriptionActions = [];
      await w.ready();
      return w;
    };
    const w = await owner();
    const code = await w.plan();
    expect(w.output()).toMatch(/NOT CHECKED: whether a vault of that name was deleted in the last 7 days/);
    await w.run("apply", code);
    expect(w.output()).toContain("every check passed");
    await w.run("remove", await w.removal());
    expect(w.state.resources.size).toBe(0);
    expect(w.output()).toMatch(/Azure removes it for good 7 days on.*if you may see deleted vaults there; if not, choose another app name/s);
    // The name is still held by the vault just deleted, which this person cannot see: stage 1 finds out, and says what to do.
    await w.ready();
    const message = await stopped(w.run("apply", await w.plan()));
    expect(message).toMatch(/Stage 1 did not finish.*you may not see or recover it.*set app-name <name>.*Key Vault Contributor/s);
  });

  it("azure_plan_gives_the_secrets_own_expiry", async () => {
    const w = await deployed();
    expect(w.output()).toContain("create: its client secret, which goes straight into the vault, and expires one year on, on 2027-12-14");
    w.state.now += 100 * 86_400_000;
    await w.plan();
    expect(w.output()).toContain("keep: its client secret, which expires on 2027-12-14");
    expect(w.output()).not.toContain("2028");
    // Close to its end, the plan says that apply replaces it, and gives the new day.
    w.state.now += 220 * 86_400_000;
    await w.plan();
    expect(w.output()).toMatch(/replace: its client secret, which is missing, expired or in its last 60 days\. The new one .* on 2028-10-30/);
    // Someone who may not read the vault is told that the day is not known.
    w.state.roleDelay = 1_000;
    await w.plan();
    expect(w.output()).toContain("NOT CHECKED: setup could not read the vault, so it cannot say when the client secret expires");
  });
});

describe("apply", () => {
  /** What must be true of a finished Deployment, however it got there. */
  function finished(w: World, what = "") {
    expect(w.output(), what).toContain("is ready, and every check passed");
    expect([...w.state.resources.keys()], what).toHaveLength(5);
    expect(w.state.registrations.size, what).toBe(1);
    const [registration] = w.state.registrations.values();
    expect(w.state.servicePrincipals, what).toEqual(new Set([registration!.appId]));
    // One client secret, the one the vault holds.
    expect(registration!.passwordCredentials.map((k) => registration!.secrets.get(k.keyId)), what).toEqual([vaultOf(w).get("IDP-CLIENT-SECRET")!.value]);
    expect(registration!.web.redirectUris, what).toEqual([`https://${APP}.kindhill.westeurope.azurecontainerapps.io/oauth/callback`]);
    expect([...vaultOf(w).keys()].sort(), what).toEqual(["DATABASE-URL", "IDP-CLIENT-SECRET", "SERVER-SECRET"]);
    expect(grants(w), what).toEqual(PLANNED);
    expect([...w.state.rules.keys()], what).toEqual(["AllowAllWindowsAzureIps"]);
    // The running revision read the secrets the vault holds now.
    const app = w.resource("Microsoft.App/containerApps", APP)!;
    expect(app.properties.secretsRead, what).toEqual(Object.fromEntries([...vaultOf(w)].map(([k, s]) => [k, s.value])));
  }

  it("azure_apply_from_nothing_passes_checks", async () => {
    const w = await deployed();
    finished(w);
    const address = `https://${APP}.kindhill.westeurope.azurecontainerapps.io`;
    expect(w.output()).toContain(`The connector address: ${address}/mcp`);
    for (let n = 1; n <= 11; n++) expect(w.output()).toMatch(new RegExp(`\\[\\d\\d:\\d\\d:\\d\\d\\] Step ${n} of 11: `));
    // The steps ran in the order the plan's reader was told.
    const order = w.changes.slice(w.changes.indexOf("az provider register"));
    expect(order).toEqual([
      "az provider register", "az group create", "az deployment group create stage 1", "az sql server firewall-rule create", "vault: write SERVER-SECRET", "sql: make or change account", "vault: write DATABASE-URL",
      "graph: create registration", "graph: create service principal", "graph: add client secret", "vault: write IDP-CLIENT-SECRET", "az deployment group create stage 2", "az sql server firewall-rule delete",
    ]);
    for (const r of w.state.resources.values()) expect(r.tags, r.name).toEqual({ "sql-mcp-setup": mark() });
    expect([...w.state.registrations.values()][0]!.tags).toEqual([`sql-mcp-setup:${mark()}`]);
    expect(w.database().users.get("sqlmcp_reader")!.mark).toBe(mark());
    expect(w.files.get(`${APP}.app.bicepparam`)).toContain(`param imageTag = '${"a".repeat(40)}'`);
    expect(w.files.get(`${APP}.base.bicepparam`)).toContain("param logRetentionDays = 90");
    expect(w.files.get(`${APP}.base.bicepparam`)).toContain(`param operatorPrincipalId = '${ME}'`);
    // The vault's name is worked out before it exists, as Bicep works out these three.
    const named = (group: string, app: string) => uniqueString(`/subscriptions/${SUB}/resourceGroups/${group}`, app);
    expect([named("sql-mcp-rg", "sql-mcp"), named("data-rg", "a1"), named("Contoso_RG", "reporting-assistant")]).toEqual(["a7vf3ptcfk6ty", "igwawtnz5th6q", "vgymhx35b4hvq"]);
    // Applying again with nothing to change makes no new revision.
    w.changes.length = 0;
    await w.run("apply", await w.plan());
    expect(w.changes).not.toContain("az deployment group create stage 2");
    expect(w.changes.filter((c) => /^(?:sql|vault|graph)/.test(c))).toEqual([]);
  });

  it("azure_apply_resumes_after_each_step", async () => {
    const clean = azureWorld();
    await clean.ready();
    const code = await clean.plan();
    clean.changes.length = 0;
    await clean.run("apply", code);
    const total = clean.changes.length;
    expect(total).toBeGreaterThanOrEqual(13);
    for (const what of ["fails before", "fails after", "interrupts"] as const) {
      for (let at = 1; at <= total; at++) {
        const w = azureWorld();
        await w.ready();
        const planned = await w.plan();
        w.plant({ at, what });
        await w.run("apply", planned).catch(() => undefined);
        const where = `${what} at change ${at}: ${w.changes.at(-1)}`;
        const done = w.output().includes("is ready, and every check passed");
        w.restart();
        // The first change is the firewall rule, before the plan is approved, so its code still works too.
        // Done but for the removal of its rule, it leaves that to the next run of any form.
        await (done ? w.run("values") : w.run("apply", planned));
        finished(w, where);
      }
    }
  });

  it("azure_apply_keeps_working_secrets", async () => {
    const w = await deployed();
    const before = new Map([...vaultOf(w)].map(([k, s]) => [k, s.value]));
    const password = w.database().users.get("sqlmcp_reader")!.password;
    await w.run("set", "tables", "sales.orders");
    await w.run("apply", await w.plan());
    expect(new Map([...vaultOf(w)].map(([k, s]) => [k, s.value]))).toEqual(before);
    expect(w.database().users.get("sqlmcp_reader")!.password).toBe(password);
    expect(grants(w)).toEqual(["SELECT sales.orders", "SHOWPLAN"]);
    // Not being able to reach the Database is not a refusal: setup stops, and the password stays.
    await w.run("set", "row-limit", "20");
    const code = await w.plan();
    const connect = w.deps.connect;
    w.deps.connect = async (t, a) => {
      if ("user" in a) throw Object.assign(new Error("getaddrinfo ENOTFOUND"), { code: "ESOCKET" });
      return connect(t, a);
    };
    expect(await stopped(w.run("apply", code))).toContain("could not reach contoso-sql.database.windows.net");
    expect(w.database().users.get("sqlmcp_reader")!.password).toBe(password);
    expect(vaultOf(w).get("DATABASE-URL")!.value).toBe(before.get("DATABASE-URL"));
  });

  it("azure_apply_replaces_secrets_lost_in_a_stop", async () => {
    const at = async (what: string) => {
      const w = azureWorld();
      await w.ready();
      const code = await w.plan();
      const order = (await deployed()).changes.slice(2);
      w.plant({ at: order.indexOf(what) + 1, what: "fails after" });
      await stopped(w.run("apply", code));
      w.restart();
      return { w, code };
    };
    // The account was made, and the run stopped before the vault had its password.
    const account = await at("sql: make or change account");
    const lost = account.w.database().users.get("sqlmcp_reader")!.password;
    expect(lost).toBeDefined();
    expect(vaultOf(account.w).has("DATABASE-URL")).toBe(false);
    await account.w.run("apply", account.code);
    expect(account.w.database().users.get("sqlmcp_reader")!.password).not.toBe(lost);
    finished(account.w);
    // The client secret was made, and the run stopped before the vault had it: the one nobody holds is deleted.
    const client = await at("graph: add client secret");
    expect([...client.w.state.registrations.values()][0]!.passwordCredentials).toHaveLength(1);
    await client.w.run("apply", client.code);
    finished(client.w);
    // One that expired, or that someone deleted in Entra ID, is replaced too. One a person made there is left.
    const w = await deployed();
    const registration = [...w.state.registrations.values()][0]!;
    registration.passwordCredentials = [{ keyId: "by-hand", displayName: "for a script", endDateTime: "2030-01-01T00:00:00Z" }];
    await w.run("apply", await w.plan());
    expect(registration.passwordCredentials.map((k) => k.displayName)).toEqual(["for a script", "sql-mcp-setup"]);
    expect(w.output()).toContain("every check passed");
  });

  it("azure_client_secret_is_renewed_before_it_expires", async () => {
    const w = await deployed();
    const registration = [...w.state.registrations.values()][0]!;
    const [first] = registration.passwordCredentials;
    w.state.now += 100 * 86_400_000;
    await w.run("apply", await w.plan());
    expect(registration.passwordCredentials).toEqual([first]);
    w.state.now += 220 * 86_400_000;
    const code = await w.plan();
    w.changes.length = 0;
    await w.run("apply", code);
    finished(w);
    expect(registration.passwordCredentials).toHaveLength(1);
    expect(registration.passwordCredentials[0]!.keyId).not.toBe(first!.keyId);
    expect(w.clientSecretRunning()).toBe(vaultOf(w).get("IDP-CLIENT-SECRET")!.value);
    // Staff members can sign in throughout: the old one goes only when the Server runs with the new one.
    expect(w.changes.filter((c) => /secret|stage 2/i.test(c))).toEqual(["graph: add client secret", "vault: write IDP-CLIENT-SECRET", "az deployment group create stage 2", "graph: remove client secret"]);
  });

  it("azure_never_retags_an_existing_group", async () => {
    const w = azureWorld();
    await w.ready();
    const code = await w.plan();
    // It appears after setup has looked: Azure's create command would replace the tags it has.
    const az = w.deps.az;
    w.deps.az = async (args) => {
      if (args[0] === "provider") w.state.groups.set(GROUP, { name: GROUP, location: "westeurope", tags: { owner: "finance" } });
      return az(args);
    };
    expect(await stopped(w.run("apply", code))).toMatch(/There is a resource group sql-mcp-rg now, which the plan was going to create, so it was not changed/);
    expect(w.state.groups.get(GROUP)!.tags).toEqual({ owner: "finance" });
    expect(w.state.resources.size).toBe(0);
  });

  it("azure_changed_database_gets_a_new_connection", async () => {
    const w = await deployed();
    w.state.databases.set("archive", { ...w.database(), users: new Map([["dbo", { type: "S", held: [] }]]) });
    await w.run("set", "database", "archive");
    const code = await w.plan();
    // The plan names the account it leaves behind, with the SQL that drops only setup's own.
    expect(w.output()).toMatch(/Left behind: the account sqlmcp_reader in the database sales on contoso-sql\.database\.windows\.net/);
    expect(w.output()).toContain("DROP USER [sqlmcp_reader];");
    await w.run("apply", code);
    expect(readConnection(vaultOf(w).get("DATABASE-URL")!.value)).toMatchObject({ database: "archive", account: "sqlmcp_reader", password: w.state.databases.get("archive")!.users.get("sqlmcp_reader")!.password });
    expect(w.output()).toContain("every check passed");
    // The old account still works where it was: setup does not drop it.
    expect(w.database().users.has("sqlmcp_reader")).toBe(true);
    // The same for a new account name.
    await w.run("set", "database-account", "second_reader");
    await w.run("apply", await w.plan());
    expect(readConnection(vaultOf(w).get("DATABASE-URL")!.value)!.account).toBe("second_reader");
  });

  it("azure_replaced_secret_runs_stage_2", async () => {
    const w = await deployed();
    const revision = () => w.resource("Microsoft.App/containerApps", APP)!.properties.latestReadyRevisionName as string;
    const before = revision();
    // The Database refuses the password the vault holds, so setup makes another.
    w.database().users.get("sqlmcp_reader")!.password = "changed by hand";
    const code = await w.plan();
    // It stops after the vault has the new password and before stage 2: the next run still knows stage 2 is due.
    const order = ["az sql server firewall-rule create", "az deployment group create stage 1", "sql: make or change account", "vault: write DATABASE-URL", "az deployment group create stage 2"];
    w.plant({ at: order.length, what: "fails before" });
    w.changes.length = 0;
    await stopped(w.run("apply", code));
    expect(w.changes.slice(0, 4)).toEqual(order.slice(0, 4));
    expect(revision()).toBe(before);
    w.restart();
    await w.run("apply", code);
    expect(revision()).not.toBe(before);
    finished(w);
  });

  it("azure_apply_waits_for_vault_role", async () => {
    const w = azureWorld();
    await w.ready();
    const code = await w.plan();
    w.state.roleDelay = 30;
    await w.run("apply", code);
    finished(w);
    expect(w.said.filter((t) => /Waiting for your new role on the vault/.test(t))).toHaveLength(1);
    const never = azureWorld();
    await never.ready();
    const late = await never.plan();
    never.state.roleDelay = 10_000;
    const from = never.state.now;
    expect(await stopped(never.run("apply", late))).toContain("Key Vault Secrets Officer");
    expect(never.state.now - from).toBeGreaterThanOrEqual(600_000);
    expect(never.state.now - from).toBeLessThan(700_000);
    // An earlier run's stage can still be going in Azure: setup waits for it rather than failing.
    const busy = azureWorld();
    await busy.ready();
    const planned = await busy.plan();
    busy.state.busy = 4;
    await busy.run("apply", planned);
    finished(busy);
    expect(busy.output()).toContain("Waiting for an earlier run of this stage to finish in Azure");
    // The Deployment's own identity gets its role in stage 1 too, and stage 2 can fail until it takes effect.
    const identity = azureWorld();
    await identity.ready();
    const soon = await identity.plan();
    identity.state.identityDelay = 5;
    await identity.run("apply", soon);
    finished(identity);
    expect(identity.said.filter((t) => /Waiting for the Deployment's role on the vault/.test(t))).toHaveLength(1);
    const stuck = azureWorld();
    await stuck.ready();
    const planned2 = await stuck.plan();
    stuck.state.identityDelay = 10_000;
    const since = stuck.state.now;
    expect(await stopped(stuck.run("apply", planned2))).toMatch(/Stage 2 did not finish.*using Managed identity/);
    expect(stuck.state.now - since).toBeLessThan(700_000);
  });

  it("azure_never_takes_over_unmarked_resources", async () => {
    const before = (w: World) => JSON.stringify([[...w.state.resources], [...w.database().users], [...w.state.registrations]]);
    const names: [string, string][] = [
      ["Microsoft.App/containerApps", APP], ["Microsoft.App/managedEnvironments", `cae-${APP}`], ["Microsoft.OperationalInsights/workspaces", `log-${APP}`],
      ["Microsoft.ManagedIdentity/userAssignedIdentities", `id-${APP}`], ["Microsoft.KeyVault/vaults", azureWorld().vaultName],
    ];
    for (const tags of [{}, { "sql-mcp-setup": mark("another-app") }] as Record<string, string>[]) {
      for (const [type, name] of names) {
        const w = azureWorld();
        w.state.groups.set(GROUP, { name: GROUP, location: "westeurope", tags: {} });
        w.addResource(type, name, GROUP, tags, {});
        await w.ready();
        const was = before(w);
        const message = await stopped(w.run("plan", "open-firewall"));
        expect(message, name).toContain(name);
        expect(message, name).toMatch(/setup did not make for this Deployment.*set app-name/s);
        expect(before(w), name).toBe(was);
      }
    }
    // One that appears after the plan was approved stops the resumed run as well.
    const w = azureWorld();
    await w.ready();
    const code = await w.plan();
    w.plant({ at: 5, what: "fails before" });
    await stopped(w.run("apply", code));
    w.restart();
    w.addResource("Microsoft.App/containerApps", APP, GROUP, {}, { template: { containers: [{ image: "theirs" }] } });
    w.changes.length = 0;
    expect(await stopped(w.run("apply", code))).toContain(`the Container App ${APP}`);
    expect(w.changes.filter((c) => !c.startsWith("az sql server firewall-rule"))).toEqual([]);
    // A deleted vault that still holds the name is recovered only if it was this Deployment's.
    const deleted = azureWorld();
    deleted.state.deletedVaults.set(deleted.vaultName, { name: deleted.vaultName, location: "westeurope", tags: {}, secrets: new Map() });
    await deleted.ready();
    expect(await stopped(deleted.run("plan", "open-firewall"))).toMatch(/A deleted vault named .* setup did not make it/);
    deleted.state.deletedVaults.get(deleted.vaultName)!.tags = { "sql-mcp-setup": mark() };
    const recovered = await deleted.plan();
    expect(deleted.output()).toContain(`recover: the Key Vault ${deleted.vaultName}`);
    await deleted.run("apply", recovered);
    finished(deleted);
  });

  it("azure_no_secret_in_output_arguments_files_or_errors", async () => {
    const leaks = (w: World, what: string, errors: string[] = []) => {
      expect(w.secrets.size, what).toBeGreaterThanOrEqual(2);
      const places = { output: w.output(), arguments: w.calls.flat().join("\n"), files: [...w.files.values()].join("\n"), errors: errors.join("\n"), prompts: JSON.stringify(w.asked) };
      for (const [place, text] of Object.entries(places)) for (const secret of w.secrets) expect(text.includes(secret), `${what}: a secret in ${place}`).toBe(false);
    };
    const clean = await deployed();
    for (const token of Object.values(TOKENS)) expect(clean.secrets).toContain(token);
    // The three access tokens, the password, the connection string that holds it, the Server's secret and Entra's.
    expect(clean.secrets.size).toBe(7);
    await clean.run("remove", await clean.removal());
    leaks(clean, "a whole run");
    // Whatever Azure, the vault or the Database says when it fails, with every secret in it.
    const echo = async (what: string, break_: (w: World) => void) => {
      const w = azureWorld();
      await w.ready();
      const code = await w.plan();
      break_(w);
      leaks(w, what, [await stopped(w.run("apply", code))]);
    };
    const all = (w: World) => [...w.secrets].join(" ");
    await echo("the Database", (w) => {
      const connect = w.deps.connect;
      w.deps.connect = async (t, a) => {
        const s = await connect(t, a);
        return { ...s, query: async (sql: string) => (/CREATE USER/.test(sql) ? Promise.reject(new Error(`Incorrect syntax near ${/WITH PASSWORD = N'([^']*)'/.exec(sql)![1]} ${(w.secrets.add(/WITH PASSWORD = N'([^']*)'/.exec(sql)![1]!), all(w))}`)) : s.query(sql)) as never };
      };
    });
    await echo("the vault", (w) => {
      const fetch = w.deps.fetch;
      w.deps.fetch = (async (url: string, init: RequestInit) => (String(init.method) === "PUT" ? (await fetch(url, init), new Response(JSON.stringify({ error: { message: `bad value ${all(w)}` } }), { status: 400 })) : fetch(url, init))) as unknown as typeof globalThis.fetch;
    });
    await echo("the Azure CLI", (w) => {
      const az = w.deps.az;
      w.deps.az = async (args) => (args.join(" ").includes("stage") || args.includes(`${APP}.app.bicepparam`) ? { code: 1, stdout: all(w), stderr: `ERROR: ${all(w)}` } : az(args));
    });
    await echo("the checks", (w) => {
      w.state.smokeOutput = 'FAIL  healthz reaches the Database  (status 503, body {"config":"invalid"})';
      const script = w.deps.script;
      w.deps.script = async (p, u) => ({ ...(await script(p, u)), stderr: all(w) });
    });
    // The CLI's output that setup cannot read is never repeated.
    const odd = azureWorld();
    await odd.ready();
    const az = odd.deps.az;
    odd.deps.az = async (args) => (args[1] === "get-access-token" ? { code: 0, stdout: `<${TOKENS.database}`, stderr: "" } : az(args));
    const message = await stopped(odd.run("tables", "open-firewall"));
    expect(message).toContain("output setup cannot read");
    expect(message).not.toContain(TOKENS.database);
  });
});

describe("when another person holds the rights", () => {
  const ADDRESS_OF = `https://${APP}.kindhill.westeurope.azurecontainerapps.io`;

  it("azure_handoff_prints_sql_with_placeholder", async () => {
    const w = azureWorld();
    w.state.server.adminSid = "someone-else";
    await w.ready();
    await w.plan();
    const text = w.output();
    expect(text).toContain("CREATE USER [sqlmcp_reader] WITH PASSWORD = N'<password>';");
    expect(text).toContain(`@value = N'${mark()}'`);
    expect(text).toContain("GRANT SELECT ON [sales].[customers] ([id], [name]) TO [sqlmcp_reader];");
    expect(text).toContain("Run this in the database sales, never in master");
    expect(text).toContain("NOT CHECKED");
    expect(text).toContain("npm run setup:azure -- secret database-password");
    expect(w.statements).toEqual([]);
    // Asked for, though this person could do it: the Database is read, and the grants are checked.
    const chosen = azureWorld();
    await chosen.ready({ "account-by": "administrator" });
    await chosen.plan();
    expect(chosen.output()).toContain("WITH PASSWORD = N'<password>'");
    expect(chosen.output()).not.toContain("NOT CHECKED");
  });

  it("azure_handoff_prints_redirect_uri_after_stage_1", async () => {
    const w = azureWorld();
    w.state.mayCreateApps = false;
    await w.ready();
    const code = await w.plan();
    expect(w.output()).toContain("still to come from them: the Application (client) ID and the client secret");
    expect(w.output()).not.toContain("/oauth/callback");
    const message = await stopped(w.run("apply", code));
    expect(message).toContain(`${ADDRESS_OF}/oauth/callback`);
    expect(message).toContain("set client-id");
    expect(message).toContain("secret idp-client-secret");
    expect(message).toContain(`apply ${code}`);
    expect(w.state.registrations.size).toBe(0);
    expect(w.resource("Microsoft.App/containerApps", APP)).toBeUndefined();
    expect(tempRules(w)).toEqual([]);
  });

  it("azure_secret_refuses_without_hidden_input", () => {
    // The real command, with its input a pipe rather than a terminal: it stops before it looks at anything.
    const folder = mkdtempSync(join(tmpdir(), "setup-azure-"));
    try {
      const run = spawnSync(process.execPath, ["node_modules/tsx/dist/cli.mjs", "deploy/azure/setup.ts", "secret", "database-password"], { encoding: "utf8", input: "typed-in-the-open\n", env: { ...process.env, PATH: folder, Path: folder }, windowsHide: true });
      expect(run.status, run.stderr).toBe(1);
      expect(run.stderr).toContain("cannot hide what you type");
      expect(run.stderr).toContain("winpty npm.cmd run setup:azure -- secret database-password");
      expect(run.stdout + run.stderr).not.toContain("typed-in-the-open");
    } finally {
      rmSync(folder, { recursive: true, force: true });
    }
  });

  it("azure_apply_waits_for_handed_off_secret", async () => {
    const w = azureWorld({ answers: { "database-password": ["too-early", "wrong-password", "their-password"], "idp-client-secret": "their-client-secret" } });
    w.state.server.adminSid = "someone-else";
    w.state.mayCreateApps = false;
    await w.ready();
    // Before stage 1 there is no vault to put a secret in.
    expect(await stopped(w.run("secret", "database-password"))).toContain("no vault yet");
    const code = await w.plan();
    // Both people's parts are asked for at once, so one round of messages is enough.
    const first = await stopped(w.run("apply", code));
    expect(first).toContain("secret database-password");
    expect(first).toContain("secret idp-client-secret");
    // The Database administrator and the person who registers applications do their parts.
    const grant = (permission: string, table: string | null = null, column: string | null = null) => ({ class: table ? 1 : 0, state: "G", permission_name: permission, schema_name: table && "sales", object_name: table, column_name: column });
    w.database().users.set("sqlmcp_reader", { type: "S", mark: mark(), password: "their-password", held: [grant("CONNECT"), grant("SELECT", "orders"), grant("SELECT", "customers", "id"), grant("SELECT", "customers", "name"), grant("SHOWPLAN")] });
    w.state.registrations.set("theirs", { id: "theirs", appId: CLIENT_ID, displayName: "x", tags: [], web: { redirectUris: [`${ADDRESS_OF}/oauth/callback`] }, passwordCredentials: [{ keyId: "k", displayName: "x", endDateTime: "2028-01-01T00:00:00Z" }], secrets: new Map([["k", "their-client-secret"]]) });
    w.state.servicePrincipals.add(CLIENT_ID);
    await w.run("secret", "database-password");
    await w.run("set", "client-id", CLIENT_ID);
    await w.run("secret", "idp-client-secret");
    expect(w.asked.filter((p) => p.hidden).map((p) => p.key)).toEqual(["database-password", "database-password", "idp-client-secret"]);
    // The wrong password is caught here, and the same code carries on once it is right.
    expect(await stopped(w.run("apply", code))).toContain("The Database refused sqlmcp_reader with the password in the vault");
    await w.run("secret", "database-password");
    await w.run("apply", code);
    expect(w.output()).toContain("every check passed");
    expect(w.statements.filter((s) => /CREATE|ALTER|GRANT|REVOKE/.test(s))).toEqual([]);
    expect(w.state.registrations.size).toBe(1);
    for (const secret of w.secrets) expect(`${w.output()}${[...w.files.values()].join()}${w.calls.flat().join()}`).not.toContain(secret);
  });

  it("azure_handed_off_secret_belongs_to_its_client_id", async () => {
    const w = azureWorld({ answers: { "idp-client-secret": ["first-of-theirs", "second-of-theirs"] } });
    await w.ready();
    await w.run("apply", await w.plan());
    const ours = [...w.state.registrations.values()][0]!;
    const theirs = (appId: string) => {
      w.state.registrations.set(appId, { id: appId, appId, displayName: "x", tags: [], web: { redirectUris: [`${ADDRESS_OF}/oauth/callback`] }, passwordCredentials: [], secrets: new Map() });
      w.state.servicePrincipals.add(appId);
    };
    // Sign-in moves to another person's registration. The vault still holds the secret of setup's own, and no check would notice.
    theirs(CLIENT_ID);
    await w.run("set", "sign-in-by", "administrator");
    expect(await stopped(w.run("secret", "idp-client-secret"))).toContain("set client-id");
    await w.run("set", "client-id", CLIENT_ID);
    const code = await w.plan();
    expect(w.output()).toMatch(new RegExp(`left behind: the registration setup made earlier, with the client ID ${ours.appId}`));
    expect(await stopped(w.run("apply", code))).toContain(`not one given for the client ID ${CLIENT_ID}`);
    await w.run("secret", "idp-client-secret");
    await w.run("apply", code);
    expect([setting(w, "IDP_CLIENT_ID"), w.clientSecretRunning()]).toEqual([CLIENT_ID, "first-of-theirs"]);
    // The same when they register another one later.
    const another = CLIENT_ID.replace(/1$/, "2");
    theirs(another);
    await w.run("set", "client-id", another);
    const next = await w.plan();
    expect(await stopped(w.run("apply", next))).toContain("secret idp-client-secret");
    await w.run("secret", "idp-client-secret");
    await w.run("apply", next);
    expect([setting(w, "IDP_CLIENT_ID"), w.clientSecretRunning()]).toEqual([another, "second-of-theirs"]);
  });
});

describe("remove", () => {
  it("azure_remove_deletes_only_its_own", async () => {
    const w = await deployed();
    // Beside it: another Deployment, an unmarked one, the Database's other users, and another registration.
    w.addResource("Microsoft.App/containerApps", "sql-mcp-test", GROUP, {}, {});
    w.addResource("Microsoft.App/containerApps", "sql-two", GROUP, { "sql-mcp-setup": mark("sql-two") }, {});
    w.state.registrations.set("other", { id: "other", appId: CLIENT_ID, displayName: APP, tags: [`sql-mcp-setup:${mark("sql-two")}`], web: { redirectUris: [] }, passwordCredentials: [], secrets: new Map() });
    w.database().users.set("payroll_app", { type: "S", held: [] });
    w.files.set("sql-two.setup.json", w.files.get(`${APP}.setup.json`)!.replace(/"chosenAt": \d+/, '"chosenAt": 1'));
    const code = await w.removal();
    for (const name of [APP, `cae-${APP}`, `log-${APP}`, `id-${APP}`, w.vaultName, "the Database account sqlmcp_reader", "the Entra registration"]) expect(w.output(), name).toContain(name);
    await w.run("remove", code);
    expect([...w.state.resources.values()].map((r) => r.name).sort()).toEqual(["sql-mcp-test", "sql-two"]);
    expect(w.state.deletedVaults.size).toBe(0);
    expect([...w.state.registrations.keys()]).toEqual(["other"]);
    expect([...w.database().users.keys()]).toEqual(["dbo", "payroll_app"]);
    expect([...w.files.keys()].sort()).toEqual(["deploy/azure/release.json", "sql-two.setup.json"]);
    expect([...w.state.groups.keys()]).toContain(GROUP);
    expect(w.state.databases.has("sales")).toBe(true);
    expect(tempRules(w)).toEqual([]);
    expect(w.output()).toContain(`The resource group ${GROUP}, the Database server and the Database are as they were`);
    // Under the Deployment's own names, but without its mark: left alone, and named.
    const other = await deployed();
    for (const r of other.state.resources.values()) r.tags = {};
    other.database().users.get("sqlmcp_reader")!.mark = mark("sql-two");
    other.state.rules.set("office", { start: ADDRESS, end: ADDRESS });
    const second = await other.removal();
    expect(other.output()).toMatch(/Left alone, because setup did not make it: .*the Container App sql-mcp.*the Database account sqlmcp_reader/);
    await other.run("remove", second);
    expect(other.state.resources.size).toBe(5);
    expect(other.database().users.has("sqlmcp_reader")).toBe(true);
    // Without the right to purge, the vault stays soft-deleted, and setup says for how long.
    const limited = await deployed();
    limited.state.purgeAllowed = false;
    await limited.run("remove", await limited.removal());
    expect(limited.output()).toMatch(/Azure removes it for good 7 days on/);
    expect(limited.files.has(`${APP}.setup.json`)).toBe(true);
    // Whatever else keeps Azure from purging it, the rest still goes, and the reason is given.
    const stuck = await deployed();
    const real = stuck.deps.az;
    stuck.deps.az = async (args) => (args[1] === "purge" ? { code: 1, stdout: "", stderr: "ERROR: (Conflict) The vault is protected" } : real(args));
    await stuck.run("remove", await stuck.removal());
    expect(stuck.output()).toContain("Azure did not do it now: ERROR: (Conflict) The vault is protected");
    expect([stuck.state.registrations.size, stuck.database().users.has("sqlmcp_reader")]).toEqual([0, false]);
    // Stopped at any point, the same code finishes the removal.
    const total = (await (async () => { const x = await deployed(); x.changes.length = 0; await x.run("remove", await x.removal()); return x; })()).changes.length;
    for (let at = 1; at <= total; at++) {
      const x = await deployed();
      const c = await x.removal();
      x.plant({ at, what: "fails after" });
      await x.run("remove", c).catch(() => undefined);
      x.restart();
      if (x.files.has(`${APP}.setup.json`)) await x.run("remove", c);
      expect([x.state.resources.size, x.state.registrations.size, x.state.deletedVaults.size, x.database().users.has("sqlmcp_reader"), tempRules(x)], `stopped at ${at}`).toEqual([0, 0, 0, false, []]);
    }
  });

  it("azure_remove_works_without_the_database", async () => {
    // Whatever happened to the Database, the Deployment that bills can still go.
    // Whether it keeps the setup file: only a Database it sees is gone takes the account with it. A server
    // it no longer lists may be one the person can no longer see.
    const cases: [string, (w: World) => void, RegExp, boolean][] = [
      ["the database is gone", (w) => void w.state.databases.delete("sales"), /sales is no longer on contoso-sql/, false],
      ["the server is gone", (w) => void (w.state.serverGone = true), /contoso-sql is not in this subscription, or you may no longer see it/, true],
      ["public access is off", (w) => void (w.state.server.publicNetworkAccess = "Disabled"), /does not accept connections from public networks/, true],
      ["the port is blocked", (w) => void (w.state.portBlocked = true), /outbound port 1433/, true],
      ["the sign-in is refused", (w) => void (w.state.server.adminSid = "someone-else"), /cannot open the Database/, true],
    ];
    for (const [what, arrange, why, kept] of cases) {
      const w = await deployed();
      await w.run("set", "database", "sales");
      await w.run("set", "database-server", "contoso-sql");
      arrange(w);
      const code = await w.removal();
      expect(w.output(), what).toMatch(/NOT CHECKED: whether the Database account sqlmcp_reader is in sales on contoso-sql/);
      await w.run("remove", code);
      expect([w.state.resources.size, w.state.registrations.size, w.state.deletedVaults.size, tempRules(w).length], what).toEqual([0, 0, 0, 0]);
      expect(w.output(), what).toMatch(why);
      expect(w.output(), what).toContain("DROP USER [sqlmcp_reader];");
      expect(w.files.has(`${APP}.setup.json`), what).toBe(kept);
    }
    // It was read for the list, and cannot be reached when its turn comes.
    const w = await deployed();
    const code = await w.removal();
    const az = w.deps.az;
    w.deps.az = async (args) => {
      if (args.includes("purge")) w.state.portBlocked = true;
      return az(args);
    };
    await w.run("remove", code);
    expect(w.output()).toMatch(/The Database did not drop the account sqlmcp_reader.*DROP USER \[sqlmcp_reader\];/s);
    expect(w.state.registrations.size).toBe(0);
  });

  it("azure_remove_names_why_a_deletion_failed", async () => {
    const w = await deployed();
    w.state.locked.add(`log-${APP}`);
    const code = await w.removal();
    const message = await stopped(w.run("remove", code));
    expect(message).toMatch(new RegExp(`Azure did not delete the Log Analytics workspace log-${APP}: .*following scope\\(s\\) are locked: 'keep-it'`));
    expect(message).toContain("run the same command again to carry on");
    expect(w.files.has(`${APP}.setup.json`)).toBe(true);
    // With the lock gone, the same code carries on.
    w.state.locked.clear();
    await w.run("remove", code);
    expect(w.state.resources.size).toBe(0);
    // One that Azure never finishes deleting is reported, rather than waited for without end.
    const slow = await deployed();
    const next = await slow.removal();
    const get = slow.deps.az;
    slow.deps.az = async (args) => {
      const r = await get(args);
      for (const going of slow.state.deleting.values()) going.left = 1;
      return r;
    };
    const from = slow.state.now;
    expect(await stopped(slow.run("remove", next))).toMatch(/still there after 30 minutes/);
    expect(slow.state.now - from).toBeLessThan(32 * 60_000);
  });

  it("azure_remove_needs_its_plan_code", async () => {
    const w = await deployed();
    w.changes.length = 0;
    const code = await w.removal();
    expect(w.output()).toContain(`npm run setup:azure -- remove ${code}`);
    expect(w.changes).toEqual([]);
    expect(await stopped(w.run("remove", "0123456789ab"))).toContain("nothing was deleted");
    // A plan's code does not remove, and a removal's code does not apply.
    const plan = await w.plan();
    expect(await stopped(w.run("remove", plan))).toContain("nothing was deleted");
    expect(await stopped(w.run("apply", code))).toContain("is not the code of");
    // Something changed since the list: it is shown again before anything goes.
    w.state.resources.get([...w.state.resources.keys()].find((k) => k.includes("containerapps"))!)!.tags = {};
    w.changes.length = 0;
    expect(await stopped(w.run("remove", code))).toMatch(/has changed since that list, so nothing was deleted/);
    expect(w.changes.filter((c) => !c.startsWith("az sql server firewall-rule"))).toEqual([]);
  });
});

describe("setup without Claude Code", () => {
  it("azure_interactive_setup_asks_every_value_then_applies", async () => {
    const answers = { "app-name": ["Bad Name", APP], "resource-group": GROUP, "audit-retention-days": "90", tables: VALUES_SET.tables!, "list-tables": "yes", "open-firewall": ["yes", "yes"], apply: "yes" };
    const w = azureWorld({ answers });
    w.state.otherServers.push("fabrikam-sql");
    Object.assign(answers, { "database-server": "contoso-sql" });
    await w.run();
    // Each value that has to be given, or chosen from several, with what it is for and where it comes from.
    for (const name of ["app-name", "database-server", "resource-group", "audit-retention-days", "tables", "database-account", "boundary", "row-limit", "account-by", "sign-in-by"]) {
      const value = VALUES.find((v) => v.name === name)!;
      const prompt = w.asked.find((p) => p.key === name);
      expect(prompt?.text, name).toContain(value.purpose);
      expect(prompt?.text, name).toContain(value.source);
    }
    expect(w.asked.filter((p) => p.key === "app-name")).toHaveLength(2);
    expect(w.asked.find((p) => p.key === "database-server")!.choices).toEqual(["contoso-sql", "fabrikam-sql"]);
    // One subscription and one database: nothing to choose.
    expect(w.asked.some((p) => p.key === "subscription" || p.key === "database" || p.key === "client-id")).toBe(false);
    // The firewall has its own yes, for the list and for the plan, and the plan is shown before it is asked about.
    expect(w.asked.filter((p) => p.key === "open-firewall")).toHaveLength(2);
    expect(w.asked.at(-1)!.key).toBe("apply");
    expect(w.output()).toMatch(/Plan code: \w+[\s\S]*is ready, and every check passed/);
    expect(grants(w)).toEqual(PLANNED);
    // Any other answer than yes changes nothing.
    for (const [key, expected] of [["apply", "Nothing was changed"], ["open-firewall", "firewall blocks this computer"]] as const) {
      const no = azureWorld({ answers: { "app-name": APP, "resource-group": GROUP, "audit-retention-days": "90", tables: VALUES_SET.tables!, "open-firewall": "yes", apply: "yes", [key]: "y" } });
      expect(await stopped(no.run()), key).toContain(expected);
      expect(no.changes.filter((c) => !c.startsWith("az sql server firewall-rule")), key).toEqual([]);
    }
  });

  it("azure_prompts_show_what_enter_chooses", async () => {
    const answers = { "app-name": APP, "resource-group": GROUP, "audit-retention-days": "90", tables: VALUES_SET.tables!, subscription: ["", SUB], "open-firewall": "yes", apply: "no" };
    const w = azureWorld({ answers });
    w.state.subscriptions.push({ ...w.state.subscriptions[0]!, id: OTHER_SUB, name: "Fabrikam" });
    await stopped(w.run());
    const prompt = (key: string) => w.asked.find((p) => p.key === key)!;
    for (const name of ["region", "database-account", "boundary", "row-limit", "account-by", "sign-in-by"]) {
      expect(prompt(name).text, name).toContain(`Press Enter for: ${VALUES.find((v) => v.name === name)!.default}.`);
    }
    // Nothing is promised where Enter chooses nothing: a value with no default, or several to choose from.
    for (const name of ["app-name", "audit-retention-days", "tables", "subscription"]) expect(prompt(name).text, name).not.toContain("Press Enter");
    expect(w.asked.filter((p) => p.key === "subscription")).toHaveLength(2);
    // On a second run the saved value is what Enter keeps, and the terminal shows it beside the prompt.
    w.asked.length = 0;
    Object.assign(answers, { subscription: undefined });
    await stopped(w.run());
    expect([prompt("row-limit").default, prompt("row-limit").text.includes("Press Enter")]).toEqual([undefined, true]);
    expect([prompt("audit-retention-days").default, prompt("subscription").default]).toEqual(["90", SUB]);
  });

  it("azure_setup_exits_2_on_wrong_arguments", async () => {
    const w = azureWorld();
    for (const args of [["deploy"], ["plan", "--yes"], ["apply"], ["set", "app-name"], ["secret", "server-secret"], ["check", "now"]]) {
      const error = await w.run(...args).then(() => undefined, (e: unknown) => e);
      expect(error, args.join(" ")).toBeInstanceOf(UsageError);
      expect((error as Error).message, args.join(" ")).toContain("npm run setup:azure -- plan [open-firewall]");
    }
    expect(w.calls).toEqual([]);
    // The real command turns that into its exit code.
    const folder = mkdtempSync(join(tmpdir(), "setup-azure-"));
    try {
      const run = spawnSync(process.execPath, ["node_modules/tsx/dist/cli.mjs", "deploy/azure/setup.ts", "deploy"], { encoding: "utf8", env: { ...process.env, PATH: folder, Path: folder }, windowsHide: true });
      expect(run.status, run.stderr).toBe(2);
      expect(run.stderr).toContain("There is no form deploy.");
    } finally {
      rmSync(folder, { recursive: true, force: true });
    }
    expect((JSON.parse(readFileSync("package.json", "utf8")) as { scripts: Record<string, string> }).scripts["setup:azure"]).toBe("tsx deploy/azure/setup.ts");
  });
});
