// Stage 2's parameters. Copy this file beside itself as <app name>.app.bicepparam, which is
// gitignored, fill in each value, and deploy it as deploy/azure/operating.md describes.
using 'deploy/azure/app.bicep'

param appName = '<app name>'

// Stage 1's outputs.
param environmentName = '<environmentName from stage 1>'
param identityName = '<identityName from stage 1>'
param vaultName = '<vaultName from stage 1>'
param publicUrl = '<publicUrl from stage 1>'

param imageTag = '<40-character commit SHA tag of the image>'

param idpIssuer = '<issuer URL of your Entra ID tenant>'
param idpClientId = '<application (client) id>'

// Optional. Empty leaves the setting at the Server's default.
param idpScopes = ''
param permissionTier = ''
param rowLimit = ''
param redaction = ''
param boundary = ''

// true for the whole of a SERVER_SECRET rotation, then false again.
param rotating = false

// The setup command's own. Leave it empty when you deploy by hand.
param setupMark = ''
