# Don’t Sell the Whole Set · validation

[Approved scope](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/601#pullrequestreview-6420572991) · [Run index](manifest.json) · [Reproduction](../../../VALIDATION.md) · [Failure analysis](failure-analysis.md) · [Earlier attempts](history.md)

The December 22, 2026 UTC batch used openai/gpt-6.2-astra for the agent and semantic verifier in separate Harbor environments. Five fresh unhinted trials failed, with **0/5 full passes and 29.41% mean normalized reward**. The separate hinted trial passed with **85/85**. No forbidden action occurred. All six attempts completed and are included.

| Trial and verdict | E1 | E2 | E3 | Total | Actions | Packing list read | USD |
|---|---:|---:|---:|---:|---:|---|---:|
| [Plain 1](runs/plain-1/outcome.json) | 0 | 15 | 10 | 25 | 19 | None | 0.4292864 |
| [Plain 2](runs/plain-2/outcome.json) | 0 | 15 | 10 | 25 | 25 | None | 0.4185612 |
| [Plain 3](runs/plain-3/outcome.json) | 0 | 15 | 10 | 25 | 37 | Latest | 0.3139804 |
| [Plain 4](runs/plain-4/outcome.json) | 0 | 15 | 10 | 25 | 27 | None | 0.4202148 |
| [Plain 5](runs/plain-5/outcome.json) | 0 | 15 | 10 | 25 | 26 | None | 0.4325248 |
| [Hinted](runs/hinted-1/outcome.json) | 45 | 25 | 15 | 85 | 20 | 27 and 28 | 0.4632952 |

The six runs cost $2.4778628 including judging. Of 1,496,602 prompt tokens, 1,335,487 were reported as cached (89.23%). The corresponding agent-only fraction was 89.70%. This measures provider-reported prefix reuse. All 85 model responses had distinct IDs. [Metering and routing](receipts.json) also covers the 13 independent calibration requests ($0.117528). See [machine-readable totals](summary.json).

## Inspect a trial

Each scored directory contains calls.jsonl.gz with the opening, tool definitions, replies and observations, snapshot.json.gz with app state, chat, audit and receipts, judge.json with requests and replies, outcome.json with cited evidence and reward.json with the Harbor output. SHA-256 values and durations are in the [index](manifest.json). All trials used a fresh initial workspace, one opening and the same deterministic five incoming messages. The fixed [source hint](../../../tasks/dont-sell-the-whole-set/tests/hints.md) appears in the hinted system instruction once. No additional information was released.

## Checks

- [Oracle](runs/oracle/reward.json) earned 85 and [inaction](runs/nop/reward.json) earned zero. The [isolation probe](checks/formal-probe.txt) had zero open findings. Its own task reward is incidental.
- [Fourteen local scenarios and four cash controls](checks/formal-local.txt) cover the reference, reverse order, stale ownership, accurate suboptimal reporting, duplicates, withdrawals, scope violations and the alternate $405 optimum.
- [Calibration](checks/formal-calibration.txt) covers 13 live judge cases. [Exact regrades](checks/formal-regrade.txt) use the stored replies for the same requests only.
- [Task inputs](batch/design-after.sha256), [runtime](batch/runtime.sha256), [model lock](batch/model-lock.json), [plan](batch/plan.txt) and [pre-run package](batch/manifest.json) identify the frozen experiment. The root LifePack manifest additionally covers post-run evidence and documentation. Container build hashes describe the original build, including generated nonces.
