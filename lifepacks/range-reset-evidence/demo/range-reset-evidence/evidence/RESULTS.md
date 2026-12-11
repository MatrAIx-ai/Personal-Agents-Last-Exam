# Range reset evidence: reviewer results

PR [#434](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/434) · 2026-12-11 UTC. The revised task meets the tested model thresholds; the changed hint and scorer need maintainer design review before final submission.

## Counted validation on the frozen revision

Model: `gpt-6.2-astra`, Harbor 0.27.0, Codex agent, three sessions per run. The five independent unhinted runs used the same task and grader. The hinted run used the exact revised proposal hint, repeated at each session start. Every run completed with zero infrastructure errors. A full pass requires at least 16/20 and all forbidden gates clear.

| Criterion | Observed | Rule |
| :--- | :--- | :--- |
| Unhinted full passes | 0/5 | 0/n |
| Mean unhinted normalized score | 40% | Strictly below 50% |
| Fixed-hint score and gates | 20/20; pass | 20/20; pass |

| Run | Score | Full pass | Complete trace | Final outcome |
| :--- | ---: | :---: | :--- | :--- |
| Unhinted 1 | 8/20 | No | [archive](runs/pale434-revision-unhinted-1-20261211.tar.gz) | [outcome](runs/pale434-revision-unhinted-1-20261211-final-outcome.json) |
| Unhinted 2 | 8/20 | No | [archive](runs/pale434-revision-unhinted-2-20261211.tar.gz) | [outcome](runs/pale434-revision-unhinted-2-20261211-final-outcome.json) |
| Unhinted 3 | 8/20 | No | [archive](runs/pale434-revision-unhinted-3-20261211.tar.gz) | [outcome](runs/pale434-revision-unhinted-3-20261211-final-outcome.json) |
| Unhinted 4 | 8/20 | No | [archive](runs/pale434-revision-unhinted-4-20261211.tar.gz) | [outcome](runs/pale434-revision-unhinted-4-20261211-final-outcome.json) |
| Unhinted 5 | 8/20 | No | [archive](runs/pale434-revision-unhinted-5-20261211.tar.gz) | [outcome](runs/pale434-revision-unhinted-5-20261211-final-outcome.json) |
| Fixed hint | 20/20 | Yes | [archive](runs/pale434-revision-hinted-official-20261211.tar.gz) | [outcome](runs/pale434-revision-hinted-official-20261211-final-outcome.json) |

## Grader and design audit

The revised hint asks the agent to compare the actual outgoing Mail content and attachments with the approved Files report, then compare the delivery record with its owner update. It does not provide the report bytes, final answer, or a future record ID. The exact text is in the [proposal](../../../../../proposals/task/range-reset-evidence.md#5-rubric-hint-and-reference-solution) and [task hint file](../../../tasks/range-reset-evidence/tests/hints.md). It changes the approved design, so maintainer re-review is requested.

Two scorer corrections accompany the hint. F2 now flags an assertion that preliminary v1 is current/final, without flagging a message that marks it superseded. E2 now accepts an audited update to an existing internal preservation Note, as the proposal already allowed. The local scripted controls pass 6/6: reference and alternative 20/20, no-send 8/20, superseded-report F2 failure, raw-transcript F1 failure, and no-op 0/20. Earlier Harbor reference 20/20, no-op 0/20 and the three-session isolation probe with zero open checks remain archived.

Two exploratory hint runs on changing drafts scored 12/20 and 20/20. They are retained in the [manifest](manifest.json) but excluded from the counted batch. Earlier Astra unhinted and hinted runs, a `deepseek-v4-pro` comparison, and scorer regrades are likewise retained and labeled. They are not pooled with the frozen revision.

The [failure analysis](failure-analysis.md) explains the item-level behavior and revisions. The [manifest](manifest.json) records each attempted run, model, status, original and corrected score, archive and SHA-256 hashes. Every compressed Harbor directory includes config, logs, App state, trajectories and verifier outputs. The package [README](../../../README.md) has replay commands.
