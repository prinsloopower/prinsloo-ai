// Stage 1 of an Azure Deployment: the Log Analytics workspace, the Container Apps environment, the
// managed identity and the Key Vault, with roles on the vault only. Deploy it into an existing
// resource group with `az deployment group create`, as deploy/azure/operating.md describes. It fixes the
// Deployment's URL, so the Identity provider's redirect URI can be registered before stage 2.

// The Container App's name, which stage 2 takes too: lowercase letters, digits and dashes.
@minLength(2)
@maxLength(32)
param appName string

// How long Log Analytics keeps Audit records, from your own retention policy. It has no default, so
// the choice cannot be skipped, and Log Analytics accepts 30 to 730 days.
@minValue(30)
@maxValue(730)
param logRetentionDays int

// Your own object id in Entra ID (`az ad signed-in-user show --query id -o tsv`): it gets Key Vault
// Secrets Officer on the vault, to write the secrets.
param operatorPrincipalId string

// A custom domain's origin, such as `https://sql.example.com`. Empty means the default domain.
param publicUrl string = ''

// The setup command's mark, which tags every resource so it finds its own. Leave it empty when deploying by hand.
param setupMark string = ''

// True for one run only, on the command line, to bring back a soft-deleted vault of the same name.
param recoverVault bool = false

var location = resourceGroup().location
var tags = empty(setupMark) ? {} : { 'sql-mcp-setup': setupMark }

resource workspace 'Microsoft.OperationalInsights/workspaces@2023-09-01' = {
  name: 'log-${appName}'
  location: location
  tags: tags
  properties: {
    sku: {
      name: 'PerGB2018'
    }
    retentionInDays: logRetentionDays
  }
}

// Consumption plan. The Server's console lines, Audit records among them, go to the workspace.
resource environment 'Microsoft.App/managedEnvironments@2024-03-01' = {
  name: 'cae-${appName}'
  location: location
  tags: tags
  properties: {
    appLogsConfiguration: {
      destination: 'log-analytics'
      logAnalyticsConfiguration: {
        customerId: workspace.properties.customerId
        sharedKey: workspace.listKeys().primarySharedKey
      }
    }
  }
}

resource identity 'Microsoft.ManagedIdentity/userAssignedIdentities@2023-01-31' = {
  name: 'id-${appName}'
  location: location
  tags: tags
}

// Purge protection is left off, so a removed Deployment's vault can be purged and its name reused.
resource vault 'Microsoft.KeyVault/vaults@2023-07-01' = {
  name: 'kv-${uniqueString(resourceGroup().id, appName)}'
  location: location
  tags: tags
  properties: {
    tenantId: subscription().tenantId
    sku: {
      family: 'A'
      name: 'standard'
    }
    enableRbacAuthorization: true
    softDeleteRetentionInDays: 7
    createMode: recoverVault ? 'recover' : 'default'
  }
}

var secretsUser = '4633458b-17de-408a-b874-0445c86b69e6'
var secretsOfficer = 'b86a8fe4-44ce-4948-aee5-eccb2c155cd7'

// The Container App reads the secrets through the identity. ServicePrincipal, so a just-made identity
// is not looked up before it has replicated.
resource identityReadsSecrets 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(vault.id, identity.id, secretsUser)
  scope: vault
  properties: {
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', secretsUser)
    principalId: identity.properties.principalId
    principalType: 'ServicePrincipal'
  }
}

resource operatorWritesSecrets 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(vault.id, operatorPrincipalId, secretsOfficer)
  scope: vault
  properties: {
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', secretsOfficer)
    principalId: operatorPrincipalId
  }
}

output publicUrl string = empty(publicUrl) ? 'https://${appName}.${environment.properties.defaultDomain}' : publicUrl
output environmentName string = environment.name
output identityName string = identity.name
output vaultName string = vault.name
