# Keep a quiet half hour in a reunion after the return train changes

[Proposal #569](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/569) · LifePack 1.0 · Development version 0.1.0

The most popular date still gets Bea into the group picture. Rafi’s picnic note makes the time they can spend alone on either side of the group session the deciding quantity.

## Scope

This first increment loads the personal App histories and schedules the fixed notices. The package exercises the rules-based user, permissions, session boundaries and hint placement. Business outcomes, reference actions, scoring and model validation follow the integration. No receipt, attendance or posting is inferred from the fixed notices.

Tablewise #40 needs to link a separately timed nook and the main reservation, with per-attendee intervals and a single downgrade posting after attendance.

## Reproduce locally

Use [PALE-Infra 0.3.2](https://github.com/MatrAIx-ai/PALE-Infra/tree/55049944499a76d838f8b5e705aab2354d352781) with its setup script and pinned PALE runtime 1.6.0. From the root of this repository set PALE_INFRA to the checkout of PALE-Infra and run the following commands.

```sh
task=lifepacks/a-quiet-half-hour/tasks/a-quiet-half-hour
"$PALE_INFRA/runner/pale-run" check "$task"
"$PALE_INFRA/runner/pale-run" lifepack coverage "$task"
"$PALE_INFRA/user-sim/pale-user" selftest "$task"
```

The runner resets the Apps at the start of each run. The opening request starts a conversation and each later event opens a fresh session. Only the first session permits a clarification. The runner supplies the fixed hint in every session of a hinted run.

## History coverage

The rafi-bell v1 episode uses 28 synthetic records on 15 distinct dates in America/New_York. They cover the previous picnic and the current reunion poll. Longer histories would primarily add unrelated activity. The [date report](demo/a-quiet-half-hour/evidence/history.txt) counts records before the first request. The structured report includes the date fields and source mapping. The estimated 38k–56k tokens per scenario include conversation, history reads, tool descriptions, results and visible replies across 6 sessions.
