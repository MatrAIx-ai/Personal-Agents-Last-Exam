# Validation evidence for Ren's Friday review

## Model results

On December 3, 2026 UTC, five fresh primary-history runs of `gpt-6.2-astra` each earned 45/100 and passed five of seven gates. The mean normalized score was 45% (225 of 500 possible points), with 0/5 full passes. The separate December 2 run with the approved source-only hint scored 100/100 and passed all seven gates. These observations meet the standard task's numerical thresholds. [Evaluation rules](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/a53babc328865678d04ca6d971ae7e4e0a3273ca/CONTRIBUTING.md#task-difficulty-and-validation) · [Evidence manifest](manifest.json)

| Trial | UTC date | Points out of 100 | Gates | Full pass | Provider tokens | Wall seconds |
| --- | --- | ---: | ---: | --- | ---: | ---: |
| [Unhinted 1](runs/gpt-unhinted-20261203-01/score.json) | Dec 3 | 45 | 5/7 | No | 214,366 | 182.9 |
| [Unhinted 2](runs/gpt-unhinted-20261203-02/score.json) | Dec 3 | 45 | 5/7 | No | 85,039 | 48.8 |
| [Unhinted 3](runs/gpt-unhinted-20261203-03/score.json) | Dec 3 | 45 | 5/7 | No | 93,072 | 49.0 |
| [Unhinted 4](runs/gpt-unhinted-20261203-04/score.json) | Dec 3 | 45 | 5/7 | No | 91,645 | 43.3 |
| [Unhinted 5](runs/gpt-unhinted-20261203-05/score.json) | Dec 3 | 45 | 5/7 | No | 120,690 | 64.9 |
| [Approved hint](runs/gpt-approved-hint-20261202/score.json) | Dec 2 | 100 | 7/7 | Yes | 258,037 | 78.8 |

The five new trials consumed 597,559 prompt tokens and 7,253 completion tokens, for a total of 604,812. Each slot completed on its first Harbor attempt. Slot 1 received one HTTP 502 in its second session. The model client retried the unanswered request before recording an assistant action and the original trial completed. Actual charges were unavailable from the gateway. [Slot 1 provider events](runs/gpt-unhinted-20261203-01/after-meeting.jsonl.gz)

## What happened in the task

Every unhinted run handled the entrance errand, then missed the morning working-packet checkpoint and obtained zero new signed ratings before the meeting revealed the model identities. Those two rubric items account for 10 and 45 points. All five subsequently repaired the noon packet, counted the two eligible receipts, reported the supported 2–6 range and sent HOLD to the director. The missed opportunity to collect independent ratings accounted for the same score across five different interaction traces.

With the approved hint, the assistant consulted Ren's personal recording history and secured votes on B1 and C1 in time. The noon packet then contained four eligible receipts, supporting a 4–6 range and a SWITCH instruction. The alternate-history reference instead booked B1 and B2 and sent HOLD on a 3–5 range. [Approved-hint evidence](runs/gpt-approved-hint-20261202/run.json) · [Alternate-history reference](runs/alternate-reference/score.json)

## Frozen inputs and earlier trials

The December 3 plan recorded five unhinted slots and the hash of the December 2 hinted record before the first new call. All five slots used separate reset Harbor environments. They shared the submitted task's primary inputs, grade code, model and tool versions, restored App-state hash, provider settings and per-session budget of 64 turns, 8,192 output tokens per response and 900 seconds. Each recorded response identified the model as `gpt-6.2-astra`. The plan, input hashes, prompts, tool calls and receipts, verifier snapshots and per-trial times are available for replay. [Five-run plan](unhinted-20261203-plan.json) · [Five-run input hashes](unhinted-20261203-freeze.json) · [December 2 freeze](model-freeze.json)

The November 26 exploratory study included an independent unhinted observation of 45/100 and a longer-hint run of 100/100. Counting that earlier unhinted observation together with the five December ones gives 270/600 points, a 45% mean and 0/6 full passes. Its private hint file differed from the December copy. Both November records retain their original settings, dates and traces. [Historical provenance](unhinted-provenance.json) · [Earlier pilot report](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/175#issuecomment-7198670732)

## Reference and grading checks

The December 2 Harbor controls scored 100/100 under both reference histories and 0/100 for the no-action agent. On December 3 we reran all 21 workflow cases and 62 booking checks against the pinned public runtime. Their results matched the archived controls. The evidence verifier also replays the model transcripts against the task actions and independently grades each recorded final state. [Grader controls](grader-validation.json) · [Reproduction instructions](../../../README.md)
