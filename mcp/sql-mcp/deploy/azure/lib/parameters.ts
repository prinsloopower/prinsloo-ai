import type { Resource } from "./azure-view.js";
import type { Files } from "./deps.js";
import type { Target } from "./survey.js";
import { appPath, basePath } from "./store.js";

/** Settings an Operator can add to the parameter files by hand, which setup keeps when it writes them again. */
export type Kept = { idpScopes: string; permissionTier: string; redaction: string; rotating: boolean; customUrl: string };

const text = (v: string) => `'${v.replace(/\\/g, "\\\\").replace(/'/g, "\\'").replace(/\$\{/g, "\\${").replace(/\n/g, "\\n").replace(/\r/g, "\\r").replace(/\t/g, "\\t")}'`;
const untext = (v: string) => v.replace(/\\(.)/g, (_, c: string) => ({ n: "\n", r: "\r", t: "\t" })[c] ?? c);

/** One parameter of a parameter file, as text; undefined when the file does not give it. */
function parameter(file: string | undefined, name: string): string | undefined {
  const m = new RegExp(`^param ${name} = (?:'((?:\\\\.|[^'\\\\])*)'|(\\S+))`, "m").exec(file ?? "");
  return m ? (m[1] !== undefined ? untext(m[1]) : m[2]) : undefined;
}

/** The plain settings of a running Container App. A secret's setting only names it, so none is here. */
export function runningSettings(app: Resource | undefined): Record<string, string> {
  const template = app?.properties.template as { containers?: { env?: { name: string; value?: string; secretRef?: string }[] }[] } | undefined;
  return Object.fromEntries((template?.containers?.[0]?.env ?? []).map((e) => [e.name, e.value ?? `secret ${e.secretRef}`]));
}
export const runningImage = (app: Resource | undefined) => (app?.properties.template as { containers?: { image?: string }[] } | undefined)?.containers?.[0]?.image;

/** Whether an address is the Operator's own, not the one Azure gives a Container App. */
export const isCustom = (url: string | undefined) => url !== undefined && !/\.azurecontainerapps\.io$/.test(url);

/** From this Deployment's parameter files, or, where they are lost, from the Container App itself. */
export function keptSettings(files: Files, app: string, running: Resource | undefined): Kept {
  const appFile = files.read(appPath(app));
  const env = runningSettings(running);
  const kept = (name: string, variable: string) => parameter(appFile, name) ?? env[variable] ?? "";
  return {
    idpScopes: kept("idpScopes", "IDP_SCOPES"),
    permissionTier: kept("permissionTier", "PERMISSION_TIER"),
    redaction: kept("redaction", "REDACTION"),
    rotating: (parameter(appFile, "rotating") ?? String("SERVER_SECRET_PREVIOUS" in env)) === "true",
    customUrl: parameter(files.read(basePath(app)), "publicUrl") ?? (isCustom(env.PUBLIC_URL) ? env.PUBLIC_URL! : ""),
  };
}

/** What stage 1 gives stage 2. */
export type Outputs = { publicUrl: string; environmentName: string; identityName: string; vaultName: string };

const header = (stage: string, app: string) =>
  `// ${stage}'s parameters for the Deployment ${app}, written by npm run setup:azure. They hold no secret.\n// deploy/azure/operating.md says which of them to change by hand, and how to deploy them.\n`;

export function baseParameters(t: Target): string {
  return `${header("Stage 1", t.app)}using 'deploy/azure/base.bicep'

param appName = ${text(t.app)}
param logRetentionDays = ${t.retentionDays}
param operatorPrincipalId = ${text(t.operator)}
param publicUrl = ${text(t.kept.customUrl)}
param setupMark = ${text(t.mark)}
`;
}

const issuerOf = (tenant: string) => `https://login.microsoftonline.com/${tenant}/v2.0`;

export function appParameters(t: Target, outputs: Outputs, clientId: string): string {
  return `${header("Stage 2", t.app)}using 'deploy/azure/app.bicep'

param appName = ${text(t.app)}
param environmentName = ${text(outputs.environmentName)}
param identityName = ${text(outputs.identityName)}
param vaultName = ${text(outputs.vaultName)}
param publicUrl = ${text(outputs.publicUrl)}
param imageTag = ${text(t.imageTag)}
param idpIssuer = ${text(issuerOf(t.tenant))}
param idpClientId = ${text(clientId)}
param idpScopes = ${text(t.kept.idpScopes)}
param permissionTier = ${text(t.kept.permissionTier)}
param rowLimit = ${text(t.rowLimit)}
param redaction = ${text(t.kept.redaction)}
param boundary = ${text(t.boundary)}
param rotating = ${t.kept.rotating}
param setupMark = ${text(t.mark)}
`;
}

/** Whether the running Container App already has the image and settings the plan gives it. */
export function runsAsPlanned(app: Resource | undefined, t: Target, outputs: Outputs, clientId: string): boolean {
  if (!app) return false;
  const wanted: Record<string, string> = {
    ENGINE: "mssql",
    PUBLIC_URL: outputs.publicUrl,
    IDP_ISSUER: issuerOf(t.tenant),
    IDP_CLIENT_ID: clientId,
    IDP_SCOPES: t.kept.idpScopes,
    PERMISSION_TIER: t.kept.permissionTier,
    ROW_LIMIT: t.rowLimit,
    REDACTION: t.kept.redaction,
    BOUNDARY: t.boundary,
  };
  const has = runningSettings(app);
  return (
    runningImage(app)?.split(":").at(-1) === t.imageTag &&
    "SERVER_SECRET_PREVIOUS" in has === t.kept.rotating &&
    Object.entries(wanted).every(([name, value]) => (has[name] ?? "") === value)
  );
}

/** When the running revision was deployed: the template names it after that time, in UTC. */
export function revisionTime(app: Resource | undefined): number {
  const m = /--r(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)(\d\d)$/.exec(String(app?.properties.latestReadyRevisionName ?? ""));
  return m ? Date.UTC(+m[1]!, +m[2]! - 1, +m[3]!, +m[4]!, +m[5]!, +m[6]!) : 0;
}
