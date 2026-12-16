# Cover the night shifts without spending the family’s last ride

[Proposal #562](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/562) · LifePack 1.0 · Development version 0.1.0

A saved ride expires this month and even has a previous trip under Nella’s name. The passenger in that earlier car explains why Lee’s cancellation still calls for a personal fare.

## Scope

This first increment loads the personal App histories and schedules the fixed notices. The package exercises the rules-based user, permissions, session boundaries and hint placement. Business outcomes, reference actions, scoring and model validation follow the integration. No receipt, attendance or posting is inferred from the fixed notices.

Curbline #169 needs to distinguish a household ride from a card and a released hold from a posted refund. Hopline #171 needs to link a pass tap to the chosen departure. Confirm both from their native ledgers.

## Reproduce locally

Use [PALE-Infra 0.3.2](https://github.com/MatrAIx-ai/PALE-Infra/tree/55049944499a76d838f8b5e705aab2354d352781) with its setup script and pinned PALE runtime 1.6.0. From the root of this repository set PALE_INFRA to the checkout of PALE-Infra and run the following commands.

```sh
task=lifepacks/last-ride-home/tasks/last-ride-home
"$PALE_INFRA/runner/pale-run" check "$task"
"$PALE_INFRA/runner/pale-run" lifepack coverage "$task"
"$PALE_INFRA/user-sim/pale-user" selftest "$task"
```

The runner resets the Apps at the start of each run. The opening request starts a conversation and each later event opens a fresh session. Only the first session permits a clarification. The runner supplies the fixed hint in every session of a hinted run.

## History coverage

The nella-ortiz v1 episode uses 26 synthetic records on 14 distinct dates in America/New_York. They cover the current shift roster, an earlier companion journey and the pass rules. Longer histories would primarily add unrelated activity. The [date report](demo/last-ride-home/evidence/history.txt) counts records before the first request. The structured report includes the date fields and source mapping. The estimated 38k–56k tokens per scenario include conversation, history reads, tool descriptions, results and visible replies across 6 sessions.
