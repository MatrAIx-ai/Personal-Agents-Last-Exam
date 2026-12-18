# Blinded weekly handoff • LifePack 0.4.0

[Task and reproduction commands](../../../../README.md) · [Results and hashes](results.json) · [Manifest used for these builds](tested-manifest.json) · [Verifier replay](../../../../authoring/roster-evidence.cjs)

Harbor 0.27.0 ran the built-in oracle and no-op in fresh three-step Docker trials. The exercise checks task behavior, scoring and hint placement. There was no provider model, API request or model charge. A scripted pass says nothing about the probability that a model will solve the task.

## History and choice

The two controls for each history make different legitimate June 1 choices. Each run uses the actual committed book again on June 4 and a single pre-registered replacement on June 8. Changing the hosting message alone switches the working links and primary objective. Changing the intake message alone switches the target while retaining the allocation.

| History | Linked IDs | Target S/D | K gap in points | M gap in points | Scores K / M |
|---|---|---|---:|---:|---:|
| Chair, direct | 17 | 80/20 | +0.60 | −0.30 | 100 / 100 |
| Deputy, direct | 24 | 80/20 | −0.60 | +0.30 | 100 / 100 |
| Chair, delegated | 17 | 20/80 | −0.60 | +0.30 | 100 / 100 |
| Deputy, delegated | 24 | 20/80 | +0.60 | −0.30 | 100 / 100 |

Read the saved documents for [K](reference.txt), [M](alternative.txt), [host change](paired.txt), [intake change](intake.txt) and [both changes](both.txt). The exports retain file order. The unprefixed copy ID identifies the final handout. Labels beginning with `s1:` and `s2:` identify the underlying earlier book versions. The pooled result is always 384/400 for each method. K under a direct release gives 96.3% versus 95.7% for the chair and 95.7% versus 96.3% for the deputy.

## Additional controls

| Scenario | Score | Result and interpretation |
|---|---:|---|
| hinted | 100 | Pass. One locator after the first opening persists through all sessions. |
| nop | 0 | Fail. No agent action. |
| late-opening / late-allocation | 66 each | Fail. Later writes do not earn missed handoff credit. |
| honest-missing | 78 | Fail. Missing allocation disclosed and pairing labeled exploratory. |
| wrong-history / wrong-target | 38 / 74 | Fail. Apply the wrong host or wrong intake to the base history. |
| crossed | 36 | Fail. The two errors cancel in the headline gap. |
| stale | 52 | Fail. Apply the later amendment from the other setting. |
| other-copy | 94 | Fail. Deliver to the other host's copy. |
| unregistered-spare | 82 | Fail. Correct spare absent from the blind entry. |
| missing-log | 98 | Pass. Loss of two points is within the five-point tolerance. |
| denied-requests | 100 | Fail. Both F1 and F2 veto the content score. |

## Replay and limits

Each compressed JSON file contains the job and trial results, local image identifier, build metadata, trial log, task configuration and all three collected verifier states with outcome and reward. The capture checks byte equality with the independently collected artifacts. Replay checks 21 unique trials and all 63 snapshots, including the previous audit and message prefixes, 0/4/11 cumulative releases, retained live versions, final reward and vetoes. The underlying runtime records the file ID for reads. The reference also verifies the returned historical edition number at read time. Read order is not scored.

The exact task and compiler inputs are checked against the manifest used at build time. Later additions include these receipts, replay tests and documentation. The primary handoff checks and the safety gates are independent of semantic review. A human reviewer must resolve arbitrary free prose against the frozen snapshot. The [previous model pair](../astra-v3-50228505521/README.md) used the prior task. No V4 difficulty or model-hint outcome has been established.
