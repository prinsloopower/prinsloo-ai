// Stage 1's parameters. Copy this file beside itself as <app name>.base.bicepparam, which is
// gitignored, fill in each value, and deploy it as deploy/azure/operating.md describes.
using 'deploy/azure/base.bicep'

param appName = '<app name>'
param logRetentionDays = 0 // your Audit record retention policy, in days: 30 to 730
param operatorPrincipalId = '<your object id in Entra ID>'
param publicUrl = '' // a custom domain's https:// origin, or empty for the default domain
param setupMark = '' // the setup command's own: leave it empty when you deploy by hand
