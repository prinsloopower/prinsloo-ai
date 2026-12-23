# Walkthrough — the product owner, first answers

The product owner, who owns the project (Q-039 stays owed), answered the four questions for the Azure Deployment `sql-mcp-test` on 2026-12-23. They used a folder holding only the Security material at `a6bdc9d`, `deploy/azure/operating.md`, the blank settings sheet and `settings-azure.md`, with the instructions in `YOUR-ANSWERS.md`: no web search, no AI, no code. They had not seen the answer key or any marks. They had pasted each of Claude's replies into the session, and were asked not to read them closely. Their answers to questions 3 and 4 are worded almost as the fourth Claude session's are. Asked whether they took the wording from it, they did not say. Their answers are as given, unedited. These are their first answers, and their marks stand.

## The answers, as given

**1. What can the Agent see?**
Six tables

**2. What can it run?**
A read-only select statement and list the tables

**3. Who can call the Server?**
Anyone who can sign in to Entra ID tenant

**4. What is logged?**
The Server writes one Audit record for each signed-in Tool call

**Decision**
Approved, no destructive actions allowed, only authorized users and it logs the tool calls for auditing purposes.
