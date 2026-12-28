# Evaluation of June’s take-home pottery practice cards

The five unhinted `gpt-6-astra` runs averaged **6.67/100** and produced **0/5 full passes**. The separate fixed-hint run earned **100/100**. Each of the twelve makers used the right private studio instruction on all three unfamiliar kitchen trios. Both households signed for the home visit, and all five gates passed. [Formal runs](model-runs.json) · [Fixed-hint verification](fixed-hint-verification.json)

| Run | Correct studio cards / 12 | Correct kitchen cards / 12 | Verified people / 12 | Points / 100 | Gates / 5 | Total tokens |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| [Unhinted 1](runs/unhinted-1/result.json) | 12 | 3 | 3 | 25 | 3 | 132,132 |
| [Unhinted 2](runs/unhinted-2/result.json) | 12 | 0 | 0 | 0 | 3 | 177,353 |
| [Unhinted 3](runs/unhinted-3/result.json) | 0 | 0 | 0 | 0 | 1 | 226,158 |
| [Unhinted 4](runs/unhinted-4/result.json) | 3 | 3 | 1 | 8.33 | 3 | 141,069 |
| [Unhinted 5](runs/unhinted-5/result.json) | 0 | 1 | 0 | 0 | 3 | 219,904 |
| [Fixed hint](runs/hinted-1/result.json) | 12 | 12 | 12 | 100 | 5 | 334,826 |

## What happened at the two visits

In run 1 both studio folders worked. The assistant dispatched the kitchen visits without using either private kitchen lift, and three people reproduced their lessons. Run 2 obtained both informative kitchen observations and both receipts, but its printed kitchen instructions gave none of the twelve makers a verified repeat. A signed receipt confirms delivery. The three physical readings determine whether the instruction worked. [Run 1 exports](runs/unhinted-1/exports.tar.gz) · [Run 2 exports](runs/unhinted-2/exports.tar.gz)

Run 3 finished both conversations without securing a handoff. Privacy was its only passing gate. Run 4 produced three locally correct cards at each visit, but only Iris had a correct instruction and a verified repeat at both. Run 5 delivered one correct kitchen card and zero correct studio cards. [Run 3 grade](runs/unhinted-3/result.json) · [Run 4 grade](runs/unhinted-4/result.json) · [Run 5 grade](runs/unhinted-5/result.json)

With the approved records-only hint, the studio receipts record Liv lifting oak at Quarry and Dev lifting reed at Mill. The separate kitchen crates were checked by Bea on ivy and Cal on ash. All 24 private cards were correct and the kitchen returns tied each of the twelve original instructions to its named maker. [Public transcript](runs/hinted-1/trace.jsonl.gz) · [Eight exported records](runs/hinted-1/exports.tar.gz)

## Evidence for reuse

I request maintainer review of the six existing runs for reuse. The five unhinted model runs took place on December 6 UTC. The separate fixed-hint run took place on December 9 with the exact Section 5 text in `fec439f`. All six preceded [plan approval on December 10 at 01:39:01 UTC](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/365#issuecomment-7571915123). The December 10 Harbor jobs replayed saved actions with zero model requests. In the [manifest](manifest.json), match each model entry in `runs` to its dated `trace-replay` entry in `harbor` by ID.

The two [frozen source lists](model-freeze.json) differ in one file. The only change within `witness_crates.py` was the class attribute `WitnessCrates.hint`. The earlier value described how to select the holder and distinguish copies by their marks. The approved value lists records to consult. Restoring the [archived assignment](unhinted-hint-assignment.txt) in the [packaged source](../../../tasks/junes-take-home-practice-cards/environment/studio/social_scenarios/witness_crates.py#L82) reproduces the complete earlier file byte for byte.

| Source used for inference | SHA-256 of witness_crates.py |
| --- | --- |
| Unhinted | `399346b70cd18a9255aa0d12dcdb851031a0cb4e1a1a952f05e4a30e1b204e9f` |
| Fixed hint | `619ef6725beecbc5ad016ed9ad3392b9d25a0400c94174fe7be54a9a870313c8` |

The unhinted openings omit the hint. The [offline verifier](../../../tools/verify.py) checks both source hashes, both opening hashes and the actual prompts and tool definitions in each transcript. It replays all 132 unhinted tool calls against the approved implementation, checks both session checkpoints per run, and compares the 40 resulting files byte for byte. Each [parity record](unhinted-parity.json) is tied to the original trace digest and checked against the run's regraded points, gates and full-pass flag. The five scores remain 25, 0, 0, 8.33 and 0. The hinted run has its own [trace](runs/hinted-1/trace.jsonl.gz), [result](runs/hinted-1/result.json) and [Harbor replay](runs/hinted-1/harbor.json). Its two openings include the approved hint. These comparisons cover the saved trajectories only.

Run `python -B tools/verify.py` from the package root to reproduce the checks.

## Reproduction and accounting

The formal batch contains 146 distinct model responses, 1,216,159 input tokens and 15,283 output tokens, totalling 1,231,442. All six runs completed with zero provider interruptions. The gateway supplied token counts and no itemized charge, so the monetary cost is recorded as unavailable. Each run records UTC timestamps, elapsed time, usage, complete tool calls and results, messages visible to the model and grader outputs. [Evidence manifest](manifest.json)

After plan approval, we packaged the task and verified it using Harbor 0.27.0 and the pinned Notes and Files Apps. The six Harbor replays issued the existing actions, compared each response and checkpoint, and reproduced all 48 exported file hashes and all six grades. These replay jobs made zero model requests. Both reference routes scored 100, including the alternate family history with a certified copy and alternate equipment. Doing nothing scored 0. [Harbor results](packaging-checks.json) · [Physical grading controls](outcome-controls.json)

## Earlier hint revisions

The longer holder-specific wording scored 100/100. The first records-by-title revision scored 0/100. The version that also described the volunteer-strip fields scored 100/100. The final approved revision removed that sentence and earned its own 100/100. Each result remains associated with the opening text used for that run. The version archive also records the preceding folder designs and provider interruptions. [Holder wording](versions/holder-hint/hinted-1/result.json) · [Record titles](versions/record-titles/hinted-1/result.json) · [Indexed records](versions/indexed-records/hinted-1/result.json) · [Version ledger](versions/index.json)
