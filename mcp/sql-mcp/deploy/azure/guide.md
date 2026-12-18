# Deploying sql-mcp-server on Azure

This guide puts the Server on Azure, reading an Azure SQL Database, so Staff members can ask questions of it from Claude or ChatGPT. One command makes every change, after showing you a plan. Claude can run that command for you, or you can.

It works with Azure SQL Database only, not SQL Server on a virtual machine or on your own premises. [operating.md](operating.md) has everything beyond these steps: what each change is, and how to run a Deployment afterwards.

## What you need

Software, on the computer you deploy from:
- [Claude Code](https://claude.com/claude-code), if Claude will do the steps;
- [Node 24](https://nodejs.org) or later;
- [git](https://git-scm.com);
- [the Azure CLI](https://aka.ms/installazurecli), 2.54.0 or later.

Rights, which may belong to more than one person. The first step checks them, and setup prints what to send to anyone else:
- in Azure, Owner on a resource group or the subscription, or Contributor together with User Access Administrator;
- on the Database server, its Microsoft Entra administrator, who makes the Database account;
- in Entra ID, permission to register an application, for Sign-in.

Two decisions that are your organisation's to make:
- which tables and columns Staff members may ask about;
- how many days to keep the record of who asked what, from 30 to 730.

## Deploy with Claude

1. In a terminal, get the code and go to its folder:

   ```
   git clone https://github.com/prinsloopower/prinsloo-ai.git
   cd prinsloo-ai/mcp/sql-mcp
   ```
2. Sign in to Azure. A browser opens: choose the account that will deploy.

   ```
   az login
   ```
3. Start Claude Code in the same folder. If it asks whether you trust the folder, say yes.

   ```
   claude
   ```
4. Type `/deploy-azure` and press Enter.
5. Answer Claude's questions. It asks a few at a time, and says where to find each answer. The full list is under "What you are asked for". Never type a password or a secret into the conversation: Claude does not need one.

   If the Database server's firewall blocks this computer, Claude asks whether setup may add a temporary rule for it, so it can read the names of your tables. That needs its own yes. Setup removes the rule again when the command ends.
6. Read the plan Claude shows you, and say yes if it is right. Apart from that temporary rule, nothing in Azure changes before your yes. Claude Code also asks you to approve the command itself.
7. Wait for the last check to pass. Claude then gives you the Deployment's address, which ends in `/mcp`.

## Deploy without Claude

1. Get the code, as in step 1 above, and install what the command needs:

   ```
   npm ci
   ```
2. Sign in to Azure with `az login`.
3. Start the setup command. It checks what is ready, then asks for each value in turn. Where it says what pressing Enter chooses, you can press Enter.

   ```
   npm run setup:azure
   ```

   If the Database server's firewall blocks this computer, it asks whether it may add a temporary rule for it. That needs its own yes, and setup removes the rule again.
4. Read the plan it prints, and type `yes` to run it. Apart from that temporary rule, nothing in Azure changes before your yes.
5. If it stops, do what its last message says, then run the command that message gives. It carries on from where it stopped.
6. When every check has passed, copy the address it prints, which ends in `/mcp`.

## What you are asked for

Setup works out what it can, and offers it. Claude and the command ask for the rest in these words.

| value | what it is for | where to get it | if you leave it |
|---|---|---|---|
| `app-name` | names the Deployment, and becomes part of its address | choose one, such as `sql-mcp`: 2 to 32 lowercase letters, digits and dashes, starting with a letter | none: you are asked |
| `subscription` | the Azure subscription that holds the Database server, and will hold the Deployment | `check` lists those your Azure sign-in reaches, with their ids | the only one your sign-in reaches |
| `database-server` | the Azure SQL server that holds the Database | `check` lists those in the subscription; in the Azure portal, under SQL servers | the only one in the subscription |
| `database` | the Database Staff members will ask about | `check` lists those on the server | the only one on the server |
| `resource-group` | the Azure resource group the Deployment goes into | one `check` lists, or a new name, which setup then creates | none: you are asked |
| `region` | the Azure region for a new resource group; an existing one keeps its own | a region's short name, such as `westeurope` | the Database server's |
| `audit-retention-days` | how many days Azure keeps Audit records | your organisation's retention policy: 30 to 730 | none: you are asked |
| `tables` | the tables, and the columns where not all of them, that the Agent may read | the Database administrator's choice, from `tables` or typed in, such as `sales.orders, sales.customers(id, name)`, or `"@<file>"`, a file in this folder with the same list | none: you are asked |
| `database-account` | the Database account the Server connects as, used by this Deployment alone | a new name; setup makes the account | `sqlmcp_reader` |
| `boundary` | the Boundary, which narrows what the account can read to some schemas | the schemas to keep to, such as `sales, finance`, or `"@<file>"`, a file in this folder with JSON that can leave tables out too; `plan` suggests one when it is needed | none: the grants alone decide |
| `row-limit` | the Row limit: the most rows one query can return | a whole number from 1 to 10,000 | 500 |
| `account-by` | who makes the Database account | `setup`, or `administrator` if a Database administrator will run the SQL that `plan` prints | `setup`, unless `check` finds you cannot |
| `sign-in-by` | who registers Sign-in in Entra ID | `setup`, or `administrator` if another person will follow the steps that `apply` prints | `setup`, unless `check` finds you cannot |
| `client-id` | the Application (client) ID, when another person registers Sign-in | from the person who registered it | none yet: `apply` stops and prints the steps for the person who registers it |

Setup saves these in `<app name>.setup.json`, beside two parameter files it writes for Azure. None of the three holds a secret. Keep them: they are how you change the Deployment later.

## Connect Staff members

1. Add the address to your own Claude or ChatGPT first, with the steps in [staff.md](../cloudflare/staff.md), and ask a question in a new conversation.
2. Send Staff members [staff.md](../cloudflare/staff.md) and the address.

To change which tables they can ask about, save the new list and make a new plan. Claude does this too, if you ask it in `/deploy-azure`.

## Remove it

1. See what would be deleted. This deletes nothing, and prints a code:

   ```
   npm run setup:azure -- remove
   ```
2. Check the list. It includes the Audit records. Then delete exactly that, with the code:

   ```
   npm run setup:azure -- remove <removal code>
   ```
3. Do what it lists at the end, if anything. It never deletes a resource group, a Database server or a database.

With Claude, type `/deploy-azure remove` instead, and Claude takes you through the same steps.
