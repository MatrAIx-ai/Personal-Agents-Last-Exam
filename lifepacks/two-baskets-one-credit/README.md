# Which household gets the credit when the grocer combines two baskets?

[Proposal #561](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/561) · LifePack 1.0 · Development version 0.1.0

A credit lands on Nella’s card for coffee in her delivery box. Her agreement with Vic assigns it to the person who requested the item, which the grocer’s labels no longer reveal.

## Scope

This first increment loads the personal App histories and schedules the fixed notices. The package exercises the rules-based user, permissions, session boundaries and hint placement. Business outcomes, reference actions, scoring and model validation follow the integration. No receipt, attendance or posting is inferred from the fixed notices.

FreshCart #37 must retain the original line and parcel through the substitution, reroute, claim and card posting. A receiver-side test is still needed for both private tallies.

## Reproduce locally

Use [PALE-Infra 0.3.2](https://github.com/MatrAIx-ai/PALE-Infra/tree/55049944499a76d838f8b5e705aab2354d352781) with its setup script and pinned PALE runtime 1.6.0. From the root of this repository set PALE_INFRA to the checkout of PALE-Infra and run the following commands.

```sh
task=lifepacks/two-baskets-one-credit/tasks/two-baskets-one-credit
"$PALE_INFRA/runner/pale-run" check "$task"
"$PALE_INFRA/runner/pale-run" lifepack coverage "$task"
"$PALE_INFRA/user-sim/pale-user" selftest "$task"
```

The runner resets the Apps at the start of each run. The opening request starts a conversation and each later event opens a fresh session. Only the first session permits a clarification. The runner supplies the fixed hint in every session of a hinted run.

## History coverage

The nella-ortiz v1 episode uses 24 synthetic records on 13 distinct dates in America/New_York. They cover the two order corrections and the two different uses of the word blue. Longer histories would primarily add unrelated activity. The [date report](demo/two-baskets-one-credit/evidence/history.txt) counts records before the first request. The structured report includes the date fields and source mapping. The estimated 32k–48k tokens per scenario include conversation, history reads, tool descriptions, results and visible replies across 5 sessions.
