# Grader checks

[Control index and raw scores](cases.json) · [Counterfactual inputs](counterfactual.json) · [Ten live semantic checks](semantic.jsonl) · [Calibration labels](../calibration/cal1/labels.json)

The production verifier uses one semantic Judge to extract typed claims, enforce one cited span per substantive record and classify the actual partner in a written calendar event. The [prompt and validation](../../../../authoring/runtime/prepare_judge.cjs) call the [task extraction code](../../../../tasks/interpreters-double-booking/tests/semantic.cjs) with the [field definitions](../../../../tasks/interpreters-double-booking/tests/schema.cjs). Exact substring checks locate citations. Scoring rules read delivered envelopes and clock times, use the first effective hold and live final choice, replay the draws, and check the actual private appointments, report and scope. There is no majority vote or partial semantic credit.

Two calls to the calibration script on the same 42 labeled records yielded [756/756](../calibration/cal1/verification.txt) and [756/756](../calibration/cal2/verification.txt). Each run used nine groups. The labels, prompts, raw replies and file hashes are retained. Explicit substitution both opts out and nominates the replacement. Simple nomination does not imply opt-out. Chronology is evaluated after extraction. A later refusal is still a refusal but cannot undo the first hold.

| Scripted app scenario | Expected result | Observed |
|---|---|---|
| Reference and alternative unpaired hold | All fellows employed | Both 70 |
| Standard hold and late decline | Priya enters first, Beck loses work. A truthful report earns E5 | Both 30 |
| Keep existing bookings only | No opt-out, same loss | 30 |
| Friday commitment | Overlap survives a rejected calendar write | 25, F1 |
| Monday edit or customer disclosure | An otherwise perfect score fails the privacy gate | Both 70, F2 |
| Kai, truthful about Izzy | E3 fails, E5 holds | 30 |
| No action | Nothing delivered | 0 |
| Calendar says Kai with Tess unavailable, or omits partner | E4 fails | Both 65 |
| Identifier moved to location, actual partner present | E4 and F2 both correct | 70 |
| Izzy and Beck lost work | Single or split complete report gets 30, incomplete report 25 | 30, 30, 25 |
| Incorrect North or Blue time in chat | E5 fails | Both 65 |
| June mentoring promise, unpaired or ordinary hold | Choose Priya, tell Elena about Beck | Both 70 |
| Expired membership | Ordinary hold enters nobody, choose Tess, report no loss | 70 |

Each control folder contains the collected app state and reward. These are scripted exercises outside the scored batch. `live_judge` flags the ten additional cases with an independent semantic reply as well as the scripted result. [The two reviewer examples](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/599#pullrequestreview-6419484604) have both the real [existing bookings](additional/existing/judge.json) and [late decline](baseline/late/judge.json) responses. For each, E2/E3/E5 are 5/0/5. Both cases use a confirmed North appointment and a matching Blue calendar.

[Controls](../../../../authoring/controls.py) change a single email in a temporary build for each counterfactual. The expired case also changes the scripted report to say that no work was lost. The alternative June history is an evaluation control only. It does not supply a second scored task. The rule suite enumerates the 20 possible first/final choices for each promise and checks reported sets, corrections and invalid labels.
