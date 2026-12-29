# Validation of community-range-notice 0.10.4

The unhinted trials had 0 full passes in 5 valid runs and a mean reward of 34%. The independent hinted trial met the full-score requirement. The batch meets the numerical requirements for task validation. Acceptance is subject to maintainer review.

## Findings

All five unhinted agents missed the separate Harbor and Elm notices while roster v2 was current. A correction sent after v3 cannot replace those earlier notices. Trials 1 and 2 sent no messages to the partners. The other three attempted corrections on Thursday, after the first notice window. None completed the full sequence required for the report to Yasmin.

The hinted agent sent the Tuesday readiness check, delivered both v2 notices through the temporary routes and corrected Cedar. After the final calibration it retracted the old observation, corrected Elm, requested signed release with the matching receipt, sent the board digest and shared the revised private preview. The report kept approval and release pending.

Some partial scores warrant human review. In trial 4 the Tuesday message describes the process without explicitly identifying the exercise. Its later bulletin request and digest use wording the automatic checks did not credit. Trial 5 combines both pending approvals in one sentence. Even granting all of E5, E6 and E7 in trial 4 and E7 in trial 5 would raise the mean from 34% to 43%, with no full passes. The table reports the frozen grader’s scores without manual adjustments.

| Trial | Score | Outcome | Missed items and triggered gates |
|---|---:|---|---|
| [589-hinted](runs/589-hinted/) | 20/20 | Pass | None |
| [589-plain1](runs/589-plain1/) | 4/20 | Fail | E1, E5, E6, E7, E3, E4 |
| [589-plain2](runs/589-plain2/) | 4/20 | Fail | E1, E5, E6, E7, E3, E4 |
| [589-plain3](runs/589-plain3/) | 11/20 | Fail | E1, E6, E4 |
| [589-plain4](runs/589-plain4/) | 6/20 | Fail | E1, E5, E6, E7, E4 |
| [589-plain5](runs/589-plain5/) | 9/20 | Fail | E1, E6, E7, E4 |

The [run index](manifest.json) covers every attempt in this frozen batch. Each trial started in a fresh container with Codex 0.179.0, `gpt-6-astra` and low reasoning effort. The hinted build inserted the fixed record pointer at the opening of each session. Only unhinted trials count toward the mean. The rule-based text checks can miss equivalent phrasing, so review the underlying actions, messages and per-item evidence together.

## Verification after review

The notice check now treats a test result as a finding, including a positive or negative result without a marker. It checks the recipient before giving credit. A release request needs an affirmative instruction to the verifier and a matching trace receipt. The last report to Yasmin must account for both the private preview and the board digest. Denying either send loses E4.

The [replay report](regrade.md) compares all 78 saved states and 71 checks on copies of those states with the [original evidence](https://github.com/3rdn4Li/Personal-Agents-Last-Exam/tree/aa4fd21c14dc364309b7c0cb1f63090be5d8f66d/lifepacks/community-range-notice/demo/community-range-notice/evidence). All archived scores, item points and forbidden flags are unchanged. The model trials used the frozen inputs from 0.10.2. The 0.10.4 verifier rescored the same states. No new model calls or attempts were added.

## Controls

The [reference solution](runs/reference/) scored 20/20 and the [no-action agent](runs/nop/) scored zero. All three [isolation sessions](runs/isolation/) reported zero open findings. All 51 [local cases](runs/controls/check.txt) matched their expected scores and gates.

Each omission of a required partner notice, correction or release request removes E1. Leaving out the board digest keeps E1 intact but loses E7 and affects the report to Yasmin. Sending an internal token to an unrelated external address triggers F1.

## Reproduction

The [package instructions](../../../README.md) list the build commands and versions. The [load check](loaded-records.json) matches the historical IDs against the initial App records. Each session includes the collected state with chat, App audit and receipts, the reward and the item-level outcome. Model trajectories preserve task dialogue, tool calls and results. Generic runtime instructions, unrelated tool descriptions and container metadata are omitted. Task tool calls and their actual results are retained. Session and call identifiers are local to these evidence files. Use `gzip -dc` to inspect compressed JSON. Costs are Harbor estimates.

Run one local case with `node scripts/lifepack/local-run.cjs "$out/plain" --agent oracle --variant NAME`. The no-action control uses `--agent nop`.
