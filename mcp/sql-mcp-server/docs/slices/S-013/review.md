# Review — S-013

Reviewed: commit f8e1b94 (diff 31e738e..f8e1b94) against the slice spec. This is the second round. The first, against 754f544, held on 3 gaps and 9 nits, and f8e1b94 fixes all of them (D-150). Each axis ran again in a fresh subagent, and neither saw the other's findings. Both confirmed every earlier finding resolved, and found no blocker or gap the first round missed.
Tests: `npm test` → 58 files, 421 passed, 0 failed. An earlier run lost `mssql_resolver_excludes_system_tables` to the parallel SQL Server flake between integration test files; it passed alone (9 of 9) and on the rerun.

## nit — the new "check in a new conversation" sentence says AI tool for the Agent and writes Conversation in lowercase
Where: deploy/azure/guide.md:249
Axis: standards and naming
The sentence reads "An AI tool can answer from what it already said in a conversation…". It appears here and at deploy/cloudflare/guide.md:128.
- In the domain model, the Agent answers or makes Tool calls; it is not the AI tool.
- The Operator guides write the domain's Conversation with a capital C elsewhere.

The test `guides_say_to_check_a_grant_in_a_new_conversation` matches the lowercase, so correcting the term means loosening the test and recording its failure again.

## nit — "the Server's next Tool call" gives the Server a Tool call, and the two guides word one rule differently
Where: deploy/azure/guide.md:249
Axis: standards and naming
In the domain model, a Tool call is the Agent's call to a Deployment. The Cloudflare guide says "on the next Tool call". The Azure guide should use the same words.

## nit — two new tests check other documents but sit in the Azure guide's block
Where: test/deploy/azure-guide.test.ts:295
Axis: standards and naming
`guides_say_to_check_a_grant_in_a_new_conversation` checks the Cloudflare guide too, and `azure_security_material_says_plain_http_is_redirected` checks the Security material. Tests that read more than one document live in test/deploy/docs.test.ts, which already has a `section(n)` helper for the Cloudflare guide. Someone looking there for the Cloudflare guide's tests will miss this one.

## nit — the README's Azure line is shaped differently from the Cloudflare list above it
Where: README.md:28
Axis: standards and naming
Cloudflare's needs are a bulleted list that names the people by role, with a time estimate. Azure's needs are a single sentence that points to the guide's section 1. It is not wrong, but it reads as an afterthought.

Verdict: pass (0 blockers, 0 gaps, 4 nits)
