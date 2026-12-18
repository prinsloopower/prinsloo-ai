// Stage 2 of an Azure Deployment: the Container App, running the published image by its commit SHA
// tag, with its secrets read from the Key Vault through the managed identity. Deploy it after stage 1
// and after writing the secrets, as deploy/azure/operating.md describes. Every run makes a new revision,
// which reads every secret again.

// The Container App's name, as given to stage 1.
@minLength(2)
@maxLength(32)
param appName string

// Stage 1's outputs.
param environmentName string
param identityName string
param vaultName string
param publicUrl string

// The image's 40-character commit SHA tag. A moving tag such as a version number is refused.
@minLength(40)
@maxLength(40)
param imageTag string

// Sign-in: the Identity provider's issuer URL and the Server's client ID there.
param idpIssuer string
param idpClientId string

// Optional settings. Empty leaves the variable unset, so the Server's own default applies.
param idpScopes string = ''
param permissionTier string = ''
param rowLimit string = ''
param redaction string = ''
param boundary string = ''

// The setup command's mark, which tags every resource so it finds its own. Leave it empty when deploying by hand.
param setupMark string = ''

// True for the whole of a SERVER_SECRET rotation, so the previous key keeps verifying.
param rotating bool = false

// The deploy time. Never set it: its default makes each run's revision suffix new.
param deployStamp string = utcNow('yyyyMMddHHmmss')

var tags = empty(setupMark) ? {} : { 'sql-mcp-setup': setupMark }

resource environment 'Microsoft.App/managedEnvironments@2024-03-01' existing = {
  name: environmentName
}

resource identity 'Microsoft.ManagedIdentity/userAssignedIdentities@2023-01-31' existing = {
  name: identityName
}

// Versionless Key Vault references: a new revision reads each secret's current value.
var vaultSecrets = [
  {
    name: 'database-url'
    keyVaultUrl: 'https://${vaultName}${az.environment().suffixes.keyvaultDns}/secrets/DATABASE-URL'
    identity: identity.id
  }
  {
    name: 'server-secret'
    keyVaultUrl: 'https://${vaultName}${az.environment().suffixes.keyvaultDns}/secrets/SERVER-SECRET'
    identity: identity.id
  }
  {
    name: 'idp-client-secret'
    keyVaultUrl: 'https://${vaultName}${az.environment().suffixes.keyvaultDns}/secrets/IDP-CLIENT-SECRET'
    identity: identity.id
  }
]
var previousSecret = [
  {
    name: 'server-secret-previous'
    keyVaultUrl: 'https://${vaultName}${az.environment().suffixes.keyvaultDns}/secrets/SERVER-SECRET-PREVIOUS'
    identity: identity.id
  }
]

var settings = [
  { name: 'ENGINE', value: 'mssql' }
  { name: 'PUBLIC_URL', value: publicUrl }
  { name: 'IDP_ISSUER', value: idpIssuer }
  { name: 'IDP_CLIENT_ID', value: idpClientId }
  { name: 'DATABASE_URL', secretRef: 'database-url' }
  { name: 'SERVER_SECRET', secretRef: 'server-secret' }
  { name: 'IDP_CLIENT_SECRET', secretRef: 'idp-client-secret' }
]
var previousSetting = [
  { name: 'SERVER_SECRET_PREVIOUS', secretRef: 'server-secret-previous' }
]
var optionalSettings = [
  { name: 'IDP_SCOPES', value: idpScopes }
  { name: 'PERMISSION_TIER', value: permissionTier }
  { name: 'ROW_LIMIT', value: rowLimit }
  { name: 'REDACTION', value: redaction }
  { name: 'BOUNDARY', value: boundary }
]

resource containerApp 'Microsoft.App/containerApps@2024-03-01' = {
  name: appName
  location: resourceGroup().location
  tags: tags
  identity: {
    type: 'UserAssigned'
    userAssignedIdentities: {
      '${identity.id}': {}
    }
  }
  properties: {
    managedEnvironmentId: environment.id
    configuration: {
      activeRevisionsMode: 'Single'
      ingress: {
        external: true
        targetPort: 8080
        allowInsecure: false
      }
      secrets: concat(vaultSecrets, rotating ? previousSecret : [])
    }
    template: {
      revisionSuffix: toLower('r${deployStamp}')
      containers: [
        {
          name: 'sql-mcp'
          image: 'ghcr.io/prinsloopower/sql-mcp:${imageTag}'
          resources: {
            cpu: json('0.5')
            memory: '1Gi'
          }
          env: concat(settings, rotating ? previousSetting : [], filter(optionalSettings, s => !empty(s.value)))
          // TCP on the port: a probe on /healthz would restart a healthy container whenever the
          // Database is unreachable.
          probes: [
            {
              type: 'Liveness'
              tcpSocket: {
                port: 8080
              }
            }
          ]
        }
      ]
      scale: {
        minReplicas: 1
        maxReplicas: 3
        rules: [
          {
            name: 'cpu'
            custom: {
              type: 'cpu'
              metadata: {
                type: 'Utilization'
                value: '70'
              }
            }
          }
        ]
      }
    }
  }
}
