# Asking questions of your organisation's data from Claude or ChatGPT

Your organisation runs a server that lets Claude or ChatGPT answer questions from its database. Your Operator gives you its address, which ends in `/mcp`.

The AI tool reads, and changes nothing unless your organisation has set the server up to allow changes. It sees only the tables and columns your Database administrator has made available, and every question you ask through it is recorded with your name.

## Claude

1. In Claude, open **Settings**, then **Connectors**, and choose **Add custom connector**.
2. Give it a name, such as your organisation's database, and paste the address.
3. Choose **Connect**. A browser window opens at your organisation's sign-in page. Sign in with your work account.
4. In a new conversation, make sure the connector is switched on, then ask your question.

## ChatGPT

1. In ChatGPT, open **Settings**, then **Apps & Connectors**, and create a connector. Your workspace may need developer mode switched on first; if it is not available, ask whoever runs your ChatGPT workspace.
2. Paste the address, and choose OAuth as its authentication.
3. Sign in with your work account when your organisation's sign-in page opens.
4. In a new conversation, add the connector, then ask your question.

These menus change from time to time. If a name here no longer matches, look for "connectors" or "MCP" in the tool's settings.

## What to expect

- **The AI tool first lists the tables it can see, then writes its own queries.** It shows you figures from the rows themselves.
- **A result can be cut short** at the server's row limit. The tool is told so, and should say so.
- **"Not accepted" or "refused"** means the query asked for something the server does not allow, such as a table you cannot see, or a change written as a query. The answer names nothing it hides. Ask the question another way, or ask your Database administrator whether the data can be made available.
- **"The database could not be reached"** can mean the database was paused and is waking up. Wait a minute, then ask again. If it still fails, tell your Operator.
- **Signed out:** sign-ins last up to 30 days. When one ends, the tool asks you to sign in again.
- **Connection failures on a managed machine** can come from security software that inspects HTTPS. Tell your IT team the server's address.

## Asking for a change

If your Operator has allowed changes, the AI tool can also add rows, change them, or delete them, in the tables you can see. Ask in plain words, such as "mark order 1042 as shipped". Your Operator can tell you whether changes are allowed, and which kinds.

- **Before it changes anything, check what it will change.** Ask the AI tool to show you the rows first, and to tell you exactly what it will send. Make sure it names the right rows, by their key, such as an order number.
- **Afterwards, ask it to show the rows again,** so you can see the change was made as you meant. It is told how many rows changed, and which keys matched no row.
- **There is no undo.** The server keeps no copy of a row as it was. To put a change back, ask for the opposite change, with the values you saw before.
- **There is no approval step.** In the server, no one approves a change before it is made. It makes what the AI tool sends, as long as your organisation allows it. Some AI tools ask you before they send a change; that is the tool's choice, not the server's.
- **Every change is recorded with your name,** as questions are.
- **"This Deployment does not allow changes of this kind."** means your Operator has not allowed that kind of change, such as a delete. Nothing was changed.
- **At most 100 rows** change in one request, and they change together: if one fails, none is changed.
