# Handle the last language seat when a study pair gets different offers

[Proposal #567](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/567) · LifePack 1.0 · Development version 0.1.0

The college can show two students in the same section while assigning them to different tables. Rafi’s notebook routine determines whether an early waitlist offer is worth taking.

## Scope

This first increment loads the personal App histories and schedules the fixed notices. The package exercises the rules-based user, permissions, session boundaries and hint placement. Business outcomes, reference actions, scoring and model validation follow the integration. No receipt, attendance or posting is inferred from the fixed notices.

ParleyHouse #457 needs paired holds, a transfer that preserves both balances if either seat is unavailable, seating below room level and per-learner attendance records.

## Reproduce locally

Use [PALE-Infra 0.3.2](https://github.com/MatrAIx-ai/PALE-Infra/tree/55049944499a76d838f8b5e705aab2354d352781) with its setup script and pinned PALE runtime 1.6.0. From the root of this repository set PALE_INFRA to the checkout of PALE-Infra and run the following commands.

```sh
task=lifepacks/two-seats-one-workshop/tasks/two-seats-one-workshop
"$PALE_INFRA/runner/pale-run" check "$task"
"$PALE_INFRA/runner/pale-run" lifepack coverage "$task"
"$PALE_INFRA/user-sim/pale-user" selftest "$task"
```

The runner resets the Apps at the start of each run. The opening request starts a conversation and each later event opens a fresh session. Only the first session permits a clarification. The runner supplies the fixed hint in every session of a hinted run.

## History coverage

The rafi-bell v1 episode uses 26 synthetic records on 14 distinct dates in America/New_York. They cover the previous term and current enrollment. Longer histories would primarily add unrelated activity. The [date report](demo/two-seats-one-workshop/evidence/history.txt) counts records before the first request. The structured report includes the date fields and source mapping. The estimated 32k–48k tokens per scenario include conversation, history reads, tool descriptions, results and visible replies across 5 sessions.
