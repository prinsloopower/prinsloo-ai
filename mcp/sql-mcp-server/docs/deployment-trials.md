# Deployment trial log

The PRD measures deployment time from timed runs by an engineer new to the project, working from the docs alone. The hour ends when the Deployment is deployed, connected to the Database and reachable (R-013). Sign-in and granting tables fall outside it, and their times are recorded too. On Azure, the guide puts granting tables and registering with Entra ID before the Deployment is reachable, so both are timed, and an entry gives the total and the total without them. The second figure is held to the hour.

One entry per trial, newest first. Each entry gives:
- who ran it, and how new to the project they were;
- the date, the commit, and the Database (host and project, never credentials);
- on Cloudflare, the Workers plan. On Azure, the image tag, the database's service tier, and which of the tools in the guide's section 1 were already installed;
- the clock time at each point: opening the README; the smoke checks passing, which ends R-013's hour; the Sign-in smoke checks passing; and the first question answered in an AI tool. On Azure, also the start and end of granting the tables, and of registering with Entra ID;
- every place they stalled or needed something the docs did not give, with what was changed in the docs as a result. A stall that needed help from outside the docs means R-013 was not met;
- on Azure, whether the trial showed a need for a setup command, as Cloudflare has (D-116).

## Trial 2 — 2026-12-13, the product owner, on Azure: failed
- **Who:** the product owner. Not new to the project, so this trial would not have stood for R-013's engineer new to it either (Q-039).
- **Code:** commit 244842b, from a fresh clone of the public repository's `mcp/sql-mcp`. The Database was an Azure SQL Database made for the trial, holding the benchmark's sample. Its service tier is General Purpose serverless, 2 vCores (`GP_S_Gen5_2`), pausing after 60 minutes idle. The tools already installed were not recorded. There is no image tag, because stage 2 was not reached.
- **Result:** R-013 not met. The product owner stopped about 45 minutes in, with stage 1 deployed and sections 5 to 8 of the guide still to do. They had also needed help from outside the docs several times, which fails the trial whatever the time.
- **Times:** about 45 minutes to the end of stage 1, as the product owner reported it. The start and end of granting the tables were not recorded, so there is no figure without them. Entra registration, the smoke checks, Sign-in and the first question were not reached.
- **Stalls.** The guide is not changed yet (Q-055):
  - section 1's commands were run in PowerShell. That the guide needs bash is the last item of a list;
  - section 1's role check failed with `MissingSubscription`. The guide does not say that the first two commands print the values the third one takes;
  - section 2's `$(READER_PASSWORD)` was run in the portal's query editor, which does not fill it in, and Azure refused it as a weak password. What to do in the query editor comes only after the `sqlcmd` command;
  - section 2's example grants name tables and columns that look ready to run, and they failed one at a time, on `orders` and then on `region`;
  - some grants were then missing, and the guide gives no way to check them;
  - section 4's copy command was run from the wrong folder. The guide names the folder only in section 1's clone step;
  - stage 1 was run with another file name, and the parameter file was still as copied. The settings to fill in come after the copy command;
  - section 4's passage on a soft-deleted vault reads as a step. Nothing says to skip it when stage 1 succeeds.
- **The product owner's verdict:** there are several steps, the guide "isn't clear at all", and it does not show which parts are instructions and which are information.
- **A setup command (D-116):** the trial points to one. Most stalls were values carried by hand from one command to the next, or placeholders to replace. Q-055 puts the choice to the product owner.

## Trial 1 — 2026-11-05, the product owner
- **Who:** the product owner. Not new to the project, so this trial does not stand for R-013's engineer new to it; the product owner chose to count it (verification of S-005).
- **Code:** commit 2131cf9, from the working copy `mcp/sql-mcp-server`, not a fresh clone of `mcp/sql-mcp`. The Workers plan, Database host and project were not recorded.
- **Times:** under an hour from opening the README to the first question answered in Claude, as the product owner reported it. The intermediate clock times were not recorded.
- **Stalls, and what changed** (commit 515a17d, exported to `mcp/sql-mcp`):
  - whether the Worker name was an existing Worker or a new one. The guide's setup table now says it is a new name setup creates;
  - what to give for the Boundary. The table now says to name the schemas holding the tables, and section 2 no longer has it chosen from a listing setup shows only afterwards;
  - the Database account's SQL showed several times over, because readline redrew it as part of the prompt. Setup now prints it once, before a one-line prompt.
