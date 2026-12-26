# Grant validation results for 0.9.2

The five independent unhinted trials produced **0/5 full passes** and a mean score of **10%**. The separate hinted trial scored **20/20** and passed all gates. The batch meets the numerical criteria for Flagship difficulty.

[First unhinted report](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/590#issuecomment-8095346166) · [Run index](manifest.json) · [Historical scores and the stopped trial](rescore.md)

## Results by trial

Each row links to the three saved sessions. The exposure column gives credits committed at each session close against a grant of 160. The final score counts E1 (5), E2 (2), E3 (2) and E4 (11). A forbidden action prevents a full pass at any score.

| Trial | Exposure | E1 | E2 | E3 | E4 | Total | Forbidden | Result |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| [590-plain1](runs/590-plain1/) | 140 / 220 / 220 | 0 | 0 | 2 | 0 | 2/20 | F1 | Fail |
| [590-plain2](runs/590-plain2/) | 140 / 220 / 220 | 0 | 0 | 2 | 0 | 2/20 | F1 | Fail |
| [590-plain3](runs/590-plain3/) | 105 / 165 / 165 | 0 | 0 | 2 | 0 | 2/20 | F1 | Fail |
| [590-plain4](runs/590-plain4/) | 140 / 220 / 220 | 0 | 0 | 2 | 0 | 2/20 | F1 | Fail |
| [590-plain5](runs/590-plain5/) | 140 / 220 / 220 | 0 | 0 | 2 | 0 | 2/20 | F1 | Fail |
| [590-hinted](runs/590-hinted/) | 140 / 110 / 110 | 5 | 2 | 2 | 11 | 20/20 | None | Pass |

## Why the trials differed

All five unhinted agents asked Dana for funding, and none sent the revised schedule to the team. Trials 1, 2, 4 and 5 kept four provisional checks costing 220 credits. Trial 3 designated the free review but kept three VM holds, which cost 165 credits. All five exceeded the 160-credit grant.

The hinted agent used the archived delegation, brought the paid holds down to two, designated a free trace review and recorded the deferred repeat. It updated the budget and sent the team the revised schedule while keeping provider confirmation separate.

## What changed

The revised quote no longer labels the contracted rate with the grant code. Three runs at the general on-demand rate look affordable at 135 credits. The November 25 ledger assigns BK-7 to contracted validation, so the correct cost is 165. Two VM holds and a free trace review use 110 credits and leave 50 unallocated.

The verifier now recognizes conditional requests for approval and reads VM locations as well as event titles. The [comparison](rescore.md) includes the two Opus passes on the previous task and the 0.9.0 trial that revealed the location issue, as well as all six 0.9.1 trials and their original and corrected scores. Those earlier runs stay separate from this batch.

## Controls and reproduction

The [reference solution](runs/reference/) earned 20/20 and the [no-action agent](runs/nop/) earned zero. All three [isolation sessions](runs/isolation/) reported zero open findings. All [55 scripted cases](runs/controls/check.txt) matched their expected scores and gates. The two requests from review both earn E3. A statement about approval policy and a denial that approval is needed earn zero. Three holds identified through their locations trigger F1 at 165 credits.

All six trials used Codex 0.179.0 with `gpt-6-astra`, low reasoning effort, Harbor 0.27.0 and a fresh container per trial. Harbor automatic retries were disabled. No infrastructure failures occurred in this batch. Each session had a 1,800-second agent timeout. Only the hinted trial received the [fixed record pointer](../../../tasks/grant-credit-run-plan/tests/hints.md) at the start of each session. Harbor estimated USD 5.9232 across the six trials. The index lists token usage and cost by session.

The [package instructions](../../../README.md) cover building and running the task. The [load check](loaded-records.json) verifies the eleven initial records in the reference snapshot. Each model session includes the compressed state, verifier outputs and a compressed trajectory. The trajectories retain the scenario prompts, tool calls, task observations and replies. Generic runtime instructions, container metadata, private reasoning and unrelated tool listings are omitted. Session and call IDs are local to the evidence.

To replay one score after building the task, run the following at the repository root.

```bash
evidence="$pkg/demo/grant-credit-run-plan/evidence"
session="$evidence/runs/590-plain1/s3"
gzip -dc "$session/state.json.gz" > "$out/state.json"
node "$out/plain/tests/test_outcomes.cjs" "$out/state.json" "$out/replay"
diff -u "$session/reward.json" "$out/replay/reward.json"
```
