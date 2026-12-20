/** The audit check (S-009): `npm run audit -- <records file> <run file> [<run file> …]`. It calls no Deployment. */
import { auditCommand } from "./src/audit-command.js";
import { machine, terminalAsk } from "./src/machine.js";

process.exitCode = await auditCommand(process.argv.slice(2), { ...machine(), ask: terminalAsk() });
