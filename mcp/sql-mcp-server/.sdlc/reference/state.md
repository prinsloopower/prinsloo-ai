# State

What `state.json` holds and how an artifact's status moves. Written only by
`sdlc_lint.py`; read here by the router, which reports position from it.

```json
{
  "product": "acme-portal",
  "iteration": 1,
  "size": "product",
  "phase": "architect",
  "artifacts": {
    "discovery":       { "status": "approved", "hash": "sha256:a1b2…",
                     "gate": { "result": "pass", "by": "human", "at": "2026-07-27T10:00:00Z" } },
    "journeys":    { "status": "approved", "hash": "sha256:c3d4…", "gate": { … } },
    "prd":         { "status": "stale",    "hash": "sha256:e5f6…", "gate": { … } },
    "architecture":{ "status": "draft" }
  },
  "slices": [
    { "id": "S-001", "title": "Sign-in", "status": "deployed", "traces": ["R-001","R-004"] }
  ],
  "blocked_on": null,
  "open_questions": ["Q-003"]
}
```

**Artifact status:** `absent → draft → critiqued → approved`, plus `stale`.

**Slice status:** `planned → specified → built → reviewed → deployed → verified`. Checks
that only make sense against code — that a task's named tests exist — apply from
`built` onward, so a slice spec is not judged against code nobody has written.

**Nothing writes this file by hand.** `sdlc_lint.py next` says what runs now;
`sdlc_lint.py gate` records a result and advances. Every field it sets is a
measurement — an upstream hash, an elapsed time, a count of revisions — and a
model reporting a measurement is reporting a guess. Editing `state.json`
directly puts the pipeline in a state the script did not produce and cannot
verify.

**Staleness.** On a pass, the script records the hash of the phase's upstream
inputs. When an upstream file later changes, the hash no longer matches and the
artifact reads `stale`. Nothing sets `stale` by judgement, and nothing has to
remember to compute it.

**Retired slices** keep their entry, with `retired` holding the decision, the
status it was retired from, the date, and any `removed_by` slice. `next` passes
over them, the lint stops checking their specs, and their IDs are not reused.

**Rounds.** `rounds` counts, per gate and slice, the results since its last pass
or since a handoff last brought it to a fresh session. At four, `next` reports
`fresh_session`.

## Handoff

`.sdlc/handoff.md` carries one round from a session that has run long to a fresh
one. It holds only what the record does not: what this session was in the middle
of, and what it learned that is written nowhere yet. The rest the next session
reads from disk, so do not retell it.

```markdown
# Handoff — review S-004, 2026-08-14
Phase: review S-004
Open: docs/slices/S-004/review.md round 4, blockers 2 and 3; Q-021 asked, unanswered
Next: fix blocker 2 in src/session.ts, rebuild, then run the review in a fresh critic

The staging database pauses when idle; wake it before the live checks or they
time out. The human said to keep the error text as it is; that is not yet a D-###.
```

`Phase:` names the gate and its slice. When that gate is next recorded, the
script removes the file, restarts that gate's round count, and marks the metrics
line `handoff: true`. `Open:` points at each open finding by file and section.
`Next:` is the first action. There is one handoff at a time; a session that runs
long again writes a new one.
