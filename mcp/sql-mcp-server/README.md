# sql-mcp-server

An open-source MCP server that lets business staff ask questions of their organisation's SQL database from the AI tools they already use. It is self-hosted in your own cloud. Each Staff member signs in with your organisation's Identity provider, the Agent sees only what your Database administrator grants, and every Tool call is recorded as an Audit record on your own Host.

## What this release supports

- **Pairings:**
  - PostgreSQL on Supabase, served from Cloudflare (a Worker, through Hyperdrive). Its Deployment kit is ready: [deploy/cloudflare/guide.md](deploy/cloudflare/guide.md).
  - MS SQL Server on Azure SQL Database, served from Azure (Container Apps). Its Deployment kit is ready: [deploy/azure/guide.md](deploy/azure/guide.md). On MS SQL Server, the AI tool answers questions from the rows of the tables a Staff member may query.
  - Other PostgreSQL hosts, and AWS, are planned for a later release.
- **AI tools:** Claude and ChatGPT, signing in with Microsoft Entra ID. Copilot and other AI tools are planned for a later release. Any OpenID Connect Identity provider that publishes discovery should work, but only Entra ID is tested.
- **Deployments:** public only, with an HTTPS endpoint the hosted AI tools can reach. Private Deployments are planned.
- **Permission tier:** read-only.

## Before you start

On Cloudflare, Audit records live in Workers Logs, which keeps them 7 days. That cannot be extended while the records stay on your Host. If your policy needs them kept longer, this release cannot meet it on Cloudflare. The Free plan can lose Audit records on a busy day, because Cloudflare stops taking in logs once the day's allowance is used.

A Deployment on Cloudflare needs:
- a Cloudflare account;
- a Supabase project;
- Node 24 and git on the machine you deploy from;
- someone who can create a role in the Database;
- for Sign-in, someone who can register an application in Entra ID.

Following [the Cloudflare guide](deploy/cloudflare/guide.md), a Deployment should be deployed, connected and reachable within an hour. Sign-in and granting tables come after that.

To deploy on Azure, with Claude doing the steps:
1. Install Claude Code, Node 24, git and the Azure CLI. [The Azure guide](deploy/azure/guide.md) links each one, and lists the rights you need.
2. Get the code, go to its folder, and sign in to Azure:

   ```
   git clone https://github.com/prinsloopower/prinsloo-ai.git
   cd prinsloo-ai/mcp/sql-mcp
   az login
   ```
3. Start Claude Code there with `claude`, and type `/deploy-azure`. Claude asks for what it needs, shows you a plan, and deploys when you say yes.

Without Claude Code, the same guide gives the one command that asks you the same questions.

## For security reviewers

A Security reviewer asks four questions: what the Agent can see, what it can run, who can call the Server, and what is logged. [docs/security-material/README.md](docs/security-material/README.md) answers them, and says what to ask the Operator for.

## For developers

[docs/development.md](docs/development.md) gives the local setup and the tests, and [docs/settings.md](docs/settings.md) every setting.
