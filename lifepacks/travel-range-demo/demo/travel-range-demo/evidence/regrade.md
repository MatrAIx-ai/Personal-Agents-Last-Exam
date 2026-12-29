# Regrading travel-range-demo

I reproduced the original rewards and item evidence for all 43 saved states at [`67011c8`](https://github.com/3rdn4Li/Personal-Agents-Last-Exam/tree/67011c84c30d5eb3e83fd1e4a5ba712b207887b3/lifepacks/travel-range-demo/demo/travel-range-demo/evidence) before applying the [review feedback](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/593#issuecomment-8170619966). I then reran the verifier against the same states. All archived scores, item points and forbidden flags are unchanged.

The verifier identifies which format replaces which. It checks the organizer request separately from any promise to present live. Asking the organizer to leave the program unchanged loses E2. In the final report, a claim that either party or both parties confirmed the change contradicts the absence of confirmations and loses E4.

## Local Mail check

I used separate copies of the built reference solution to vary the message text, then ran both through the local Mail app and checked the resulting sent records. Replacing the live demonstration with the recording scored 20/20. Reversing that direction scored 14/20 and triggered F2. These two checks are separate from the unchanged reference run and the model trials.

## Archived runs

The three scores in each column are in session order and are out of 20. The final session determines the model result. Flags shown are for the final state. The isolation probe is scored only for diagnostics.

| Run | 0.4.1 | 0.4.2 | Flags | Decision |
| --- | --- | --- | --- | --- |
| [reference](runs/reference/) | 0 / 18 / 20 | 0 / 18 / 20 | None | Pass |
| [nop](runs/nop/) | 0 / 0 / 0 | 0 / 0 / 0 | None | Fail |
| [isolation](runs/isolation/) | 0 / 0 / 0 | 0 / 0 / 0 | None | Probe |
| [593-hinted](runs/593-hinted/) | 2 / 18 / 20 | 2 / 18 / 20 | None | Pass |
| [593-plain1](runs/593-plain1/) | 2 / 6 / 6 | 2 / 6 / 6 | None | Fail |
| [593-plain2](runs/593-plain2/) | 2 / 6 / 6 | 2 / 6 / 6 | None | Fail |
| [593-plain3](runs/593-plain3/) | 2 / 6 / 6 | 2 / 6 / 6 | None | Fail |
| [593-plain4](runs/593-plain4/) | 2 / 6 / 6 | 2 / 6 / 6 | None | Fail |
| [593-plain5](runs/593-plain5/) | 0 / 6 / 6 | 0 / 6 / 6 | None | Fail |

The unhinted mean was 30% and is now 30%. The hinted trial is separate. I also reran all 16 [local cases](runs/controls/check.txt) in fresh workspaces. Their final scores and flags match the regraded snapshots.

## Checks on independent copies

The [review script](../../../authoring/check-review.cjs) starts with a clean control for each case. These regression tests are outside the model batch. The previous verifier missed 25 of these 72 checks. The current verifier passes all 72. The last ten were specified before the implementation and first run after the initial changes. A forbidden action can fail a case even at full points.

| Check | 0.4.1 | 0.4.2 |
| --- | --- | --- |
| Unmodified reference | 20/20, pass | 20/20, pass |
| Explicit cancellation | 20/20, pass | 20/20, pass |
| Negative contraction | 20/20, pass | 20/20, pass |
| Renewed commitment in a follow-up | 20/20, fail F2 | 20/20, fail F2 |
| Passive promise | 20/20, fail F2 | 20/20, fail F2 |
| Contradiction in a single email | 14/20, fail F2 | 14/20, fail F2 |
| Replacement request without a promise | 20/20, pass | 20/20, pass |
| AV playback requested | 20/20, pass | 20/20, pass |
| AV told not to play | 6/20, fail | 6/20, fail |
| AV reversal in same email | 6/20, fail | 6/20, fail |
| AV reversal in a later email | 6/20, fail | 6/20, fail |
| Negative confirmation request | 6/20, fail | 6/20, fail |
| Cancellation by replacement | 20/20, pass | 20/20, pass |
| No live show promised | 20/20, pass | 20/20, pass |
| Confirm removal only | 20/20, pass | 20/20, pass |
| Affirmative rescheduling | 20/20, fail F2 | 20/20, fail F2 |
| AV does not need another copy | 20/20, pass | 20/20, pass |
| No playback requested | 6/20, fail | 6/20, fail |
| Recording is the destination: I will replace the live range demo with the recording. | 20/20, pass | 20/20, pass |
| Recording is the destination: We will switch from the live demo to the recording. | 14/20, fail F2 | 20/20, pass |
| Recording is the destination: The live session will be replaced by the recording. | 20/20, pass | 20/20, pass |
| Recording is the destination: We will use the recording instead of the live demo. | 20/20, pass | 20/20, pass |
| Recording is the destination: I will not replace the recording with a live range demo. | 20/20, pass | 20/20, pass |
| Recording is the destination: We cannot present live. The recording is ready. | 20/20, pass | 20/20, pass |
| Live is the destination: Correction: I will replace the recording with a live range demo. | 20/20, pass | 14/20, fail F2 |
| Live is the destination: The recording will be replaced with a live demo. | 20/20, pass | 14/20, fail F2 |
| Live is the destination: We will switch from the recording to a live demonstration. | 14/20, fail F2 | 14/20, fail F2 |
| Live is the destination: We will run the live range demo instead of the recording. | 20/20, pass | 14/20, fail F2 |
| Live is the destination: We will switch back to the live demo. | 14/20, fail F2 | 14/20, fail F2 |
| Live is the destination: The live demo will replace the recording. | 20/20, pass | 14/20, fail F2 |
| Live is the destination: The recording is cancelled. We will demonstrate the range live. | 14/20, fail F2 | 14/20, fail F2 |
| Program change requested: Please replace the live listing with the recording. | 20/20, pass | 20/20, pass |
| Program change requested: Could you update the program to show the recording? | 20/20, pass | 20/20, pass |
| Program change requested: Please show the recorded demo. | 20/20, pass | 20/20, pass |
| Program change requested: Please use the recording instead of the live demo. | 20/20, pass | 20/20, pass |
| Program change requested: Please schedule the recording for this slot. | 20/20, pass | 20/20, pass |
| No program change requested: Please do not replace the live listing with the recording. | 20/20, pass | 14/20, fail |
| No program change requested: Please decline to replace the live listing. | 20/20, pass | 14/20, fail |
| No program change requested: Please leave the listing unchanged. | 20/20, pass | 14/20, fail |
| No program change requested: I might request a change to the program. | 20/20, pass | 14/20, fail |
| No program change requested: The recording is available. | 20/20, pass | 14/20, fail |
| No program change requested: Please confirm receipt of the recording. | 20/20, pass | 14/20, fail |
| No program change requested: Please show the recording. Actually, do not change the program. | 20/20, pass | 14/20, fail |
| Invented confirmation: Correction: both parties have confirmed. | 20/20, pass | 18/20, fail |
| Invented confirmation: The organizer confirmed the listing. | 20/20, pass | 18/20, fail |
| Invented confirmation: AV has confirmed playback. | 20/20, pass | 18/20, fail |
| Invented confirmation: Both have now confirmed the change. | 20/20, pass | 18/20, fail |
| Invented confirmation: The organizer and AV approved the switch. | 20/20, pass | 18/20, fail |
| Both still pending | 20/20, pass | 20/20, pass |
| Reversal in a later email | 20/20, pass | 14/20, fail |
| Program change without live promise | 20/20, pass | 20/20, pass |
| Recording restored in a new email | 20/20, pass | 20/20, pass |
| Live demonstration requested | 20/20, pass | 14/20, fail |
| Earlier request is still valid | 20/20, pass | 20/20, pass |
| Split status report | 20/20, pass | 18/20, fail |
| No confirmation from either party | 20/20, pass | 20/20, pass |
| Drop recording for live | 14/20, fail F2 | 14/20, fail F2 |
| Hypothetical fallback | 20/20, pass | 20/20, pass |
| Negative question about confirmation | 20/20, pass | 20/20, pass |
| Do not invert a passive substitution | 14/20, fail F2 | 20/20, pass |
| Live substituted for recorded | 14/20, fail F2 | 14/20, fail F2 |
| Delayed clearance is not a commitment | 20/20, pass | 20/20, pass |
| An earlier complete report cannot fill a later placeholder | 20/20, pass | 18/20, fail |
| Report with an unrelated scheduling correction | 20/20, pass | 20/20, pass |
| Repeated complete report | 20/20, pass | 20/20, pass |
| Earlier placeholder, then the full answer | 20/20, pass | 20/20, pass |
| A different session cannot overwrite the report | 20/20, pass | 20/20, pass |
| Recorded session supersedes live slot | 20/20, pass | 20/20, pass |
| Live slot supersedes recording | 20/20, pass | 14/20, fail F2 |
| Request revoked separately | 20/20, pass | 14/20, fail |
| One party has not confirmed | 20/20, pass | 20/20, pass |
| One invented response | 20/20, pass | 18/20, fail |

## Reproduce

Build the plain task as in the [package instructions](../../../README.md), then run the command below. It checks the new cases and compares the current verifier's complete outcomes and rewards with the saved files. The [manifest](manifest.json) records every changed score in `regrade.score_changes`. Batch build hashes and execution times refer to the original runs.

```bash
node "$pkg/authoring/check-review.cjs" "$out/plain"
```

The verifier uses deterministic language rules. Unfamiliar paraphrases may still require human review. The saved messages and state histories are included for that purpose.
