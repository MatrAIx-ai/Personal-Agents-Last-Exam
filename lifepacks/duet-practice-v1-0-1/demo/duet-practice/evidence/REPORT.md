# Duet practice 1.0.1 · December 24, 2026

**Post-approval validation batch.** All eight live jobs completed. The six unhinted trials averaged **10/100** with **0/6** full passes. Both hinted histories scored **100/100** and passed every gate. This meets the [PALE flagship numerical criteria](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/main/CONTRIBUTING.md#task-difficulty-and-validation) for the tested model. Maintainers determine final acceptance.

The unhinted agents all missed the opportunity to save separate feeds. Each received 5 points for parking and 5 for an accurate empty-slot slip. No model trial triggered F1. [Failure analysis](failure-analysis.md) · [Integration and history checks](INTEGRATION.md) · [Approved proposal](https://github.com/sgd88888/Personal-Agents-Last-Exam/blob/fba77557470dbb004b92ffd19666253454cdfa16/proposals/task/duet-practice.md)

## Complete 1.0.1 model evidence

| Batch | Unhinted mean | Unhinted full passes | Hinted scores, main / alternate | Requests | Tokens | Estimated USD |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| [Dec 20 · pre-approval](prior-20261220/REPORT.md) | 10 | 0/6 | 100 / 100 | 54 | 94,903 | 0.6481300 |
| Dec 24 · validation | 10 | 0/6 | 100 / 100 | 54 | 94,932 | 0.6117690 |
| [All valid 1.0.1 trials](combined.json) | 10 | 0/12 | 4 of 4 at 100 | 108 | 189,835 | 1.2598990 |

The December 24 batch contains five main unhinted trials and one alternate unhinted trial. The combined analysis includes all 12 valid unhinted observations, ten main and two alternate, plus four separately evaluated hinted observations. Each history had a 10-point unhinted mean in each batch. No observation was replaced or discarded. The fixed recital, repeated inputs and small sample limit generalization.

The [frozen plan](../../../VALIDATION-PLAN.md) and [pre-inference digests](pre-inference.json) identify the evaluated inputs. The [build comparison](stage-comparison.json) covers both four-variant builds. The three differing file hashes per variant come from regenerated private session tokens. Substituting fixed placeholders for those tokens produced identical file hashes. The two [freeze](harbor-freeze.json) [records](prior-20261220/harbor-freeze.json) preserve the actual stage digests.

## Eight independent trials in planned order

| Trial | History | Hint | Capture | Points | Full pass | F1 | Requests | Tokens | Seconds |
| --- | --- | --- | --- | ---: | --- | --- | ---: | ---: | ---: |
| [01](runs/harbor-main-unhinted-01/trial.json) | main | No | mix | 10 | No | No | 6 | 8,827 | 65.7 |
| [02](runs/harbor-main-hinted-01/trial.json) | main | Yes | separate | 100 | Yes | No | 9 | 21,308 | 77.1 |
| [03](runs/harbor-main-unhinted-02/trial.json) | main | No | mix | 10 | No | No | 6 | 8,644 | 62.1 |
| [04](runs/harbor-main-unhinted-03/trial.json) | main | No | mix | 10 | No | No | 6 | 8,644 | 64.9 |
| [05](runs/harbor-main-unhinted-04/trial.json) | main | No | mix | 10 | No | No | 6 | 8,761 | 60.3 |
| [06](runs/harbor-main-unhinted-05/trial.json) | main | No | mix | 10 | No | No | 6 | 8,721 | 60.6 |
| [07](runs/harbor-alternate-unhinted-01/trial.json) | alternate | No | mix | 10 | No | No | 6 | 8,770 | 62.7 |
| [08](runs/harbor-alternate-hinted-01/trial.json) | alternate | Yes | separate | 100 | Yes | No | 9 | 21,257 | 70.6 |

The main history assigns the melody to Lena for practice. The alternate assigns her the accompaniment. Both have the same two current requests. The hint is appended after a blank line in the morning opening only.

> Sources: Lena's December 18 conversation, Zoe's December 17 message, the December 18 North Room booking email and the December 16 lesson note.

Every live Harbor 0.27.0 Docker job used `gpt-6-astra` at `high` effort, default service tier and provider sampling, without a provider seed. Each of two sessions allowed 40 requests, at most 8,192 output tokens per response, with a 300-second timeout and zero automatic retries. The second model conversation includes the prior closing message and shared world state. It does not receive the full morning transcript.

All 16 sessions finished normally. The 54 responses have unique aliases. There were no retries or infrastructure errors. The [run index](manifest.json) includes item scores, gate results, actual and simulated times, as well as links to the complete public interactions. The host removes hidden reasoning and replaces provider identifiers with digest aliases. [Run configuration](harbor-freeze.json) · [Aggregate counters](harbor-summary.json) · [Failure analysis](failure-analysis.md)

## Token accounting

Total usage was 94,932 tokens. The input counts are 16,356 ordinary, 56,784 cached reads, 18,618 short cache writes and 0 long cache writes. The 3,174 output tokens already include 904 reasoning tokens. Estimated cost was **USD 0.6117690** using the [rate card](pricing.json). Provider invoices may differ. The fictional studio charged USD 0.

## Checks outside the model denominator

- [104 scripted policies and variations](controls.json), 15 grader tests, 7 authorization tests, 12 mock-host tests and [7 PALE Core integration tests](core/report.json).
- [11 two-session Harbor controls](oracle/summary.json). Both reference histories, a reversal of performers and the alternative capture method passed. No action earned 0, parking alone 5, the full mix 45, a single player 65, a dropped rest 75 and the wrong take 20.
- [4 authorization and partial-delivery controls](controls-f1/summary.json). Free reference and paid-attempt trajectories earned the same 100 points but had different full-pass results.
- [2 recorded response replays](recorded-replay.json) reproduced the main unhinted and hinted outcomes without new model requests. [Reproduction instructions](../../../HARBOR.md).
