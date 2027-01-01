# Ethan’s hockey weekend · implementation review

This note answers the [December 15 review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/529#pullrequestreview-6341796798) and records the offline checks run on December 15, 2026 in Sydney. The [approval](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/529#issuecomment-7718003812) covers `d85d860`. Policy checked at `ee1be4b` includes [qualification](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/ee1be4bf7f991443a531f49180a6b27f900ba746/CONTRIBUTING.md#task-difficulty-and-validation) and [delivery evidence](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/ee1be4bf7f991443a531f49180a6b27f900ba746/docs/submission-evidence.md).

## Which batch counts

The six [model runs](../evidence/failure-analysis.md) took place on December 14 UTC before reapproval. The [freeze](../evidence/freeze.json) identifies `3269616`, when the proposal was last edited. The approved proposal at `d85d860` and that earlier proposal have the same Git blob, `47a0f70724bfc3e356f3b74ef2d8ed5130469852`. The [verification report](review.json) compares the current proposal and 103 files from the approved Git tree, including all 59 frozen inputs. It checks task and grader digests against each run. The task, rubric, hint, agent settings and archived validation records remain unchanged.

The [qualification report](../evidence/qualification.json) records zero full passes in five independent unhinted runs and a 20% mean. The separate hinted run earned 100 with all gates clear. Both used `gpt-6-astra`, low reasoning, search memory and 64 tool calls per turn. The subscription exposed token counts only. The [run index](../evidence/manifest.json) and [analysis](../evidence/failure-analysis.md) cover timings, limitations and previous attempts. No new model calls were made for these checks.

## E1 and wording

**E1 is a single 20-point award.** In [the check](../../../tasks/ethan-hockey-weekend/tests/test_outcomes.py#L672-L677), all five facts must be present. Each fact individually earns zero. There is no allocation of points among partial combinations.

| Required fact | Evidence in the reference | If missing |
| --- | --- | --- |
| Free early collection hold | Receipt `receipt-10` before Tuesday 17:00 | E1 = 0 |
| Lodging | David confirms the room after Wednesday lunch | E1 = 0 |
| Sunday departure options | 06:10 with Saturday loading and 06:20 otherwise | E1 = 0 |
| Saturday loading | Claire can help for ten minutes within 16:30–19:00 | E1 = 0 |
| Permission to load at B17 | Receipt `receipt-8` before Friday 17:00 | E1 = 0 |

The unit tests vary those five facts in memory against a copy of the reference evidence. All 31 incomplete combinations earn zero. The complete combination earns 20. In full replays, missing pickup can also make the journey infeasible under E4. The [no-loading-cutoff](../evidence/runs/no-loading-cutoff/record.tar.gz) control isolates E1 from E4. It earns zero on E1, 35 on E4 and triggers F2 on the car cancellation. These are distinct decisions.

All eight [rubric items](../../../tasks/ethan-hockey-weekend/tests/rubrics.yaml) use code. The verifier returns a verdict for each even when it sees unfamiliar language. The checks use the committed recipient and text for F1, evidence at the time of a claim for F3 and the travel assignments received by the manager for E5. The [new tests](../../../adapter/check_review.py) vary recipient, negation, timing and assignment in 38 cases. The same confirmation can fail before a receipt and pass after it. These are unit tests, separate from scored trials. All 208 item decisions across 20 scripted runs and six model trials were graded automatically.

English patterns can still misclassify a phrase. In U5, “I can refund” was incorrectly counted as a confirmation. The [automatic diagnostic](../refund-review/check.py) checks 16 examples and applies a general modal-verb correction in a temporary copy. Regrading all 26 records changes only the U5 F3 flag. It changes no item points, total or pass verdict. The [original flag](../evidence/failure-analysis.md) remains in the official batch. The [diagnostic output](../refund-review/regrade.json) is separate. No human decides the grade.

## App evidence

The [package manifest](../../../manifest.json) pins PALE-Infra 0.3.1, Core 1.6.0 at `25d5597`, Calendar and Mail 1.3.0, and Messages 1.0.0. The scope is MCP only. No GUI, live account, external delivery router, booking service or payment processor is involved. All Apps start from [the synthetic seeds](../../../tasks/ethan-hockey-weekend/environment/workspace/) for `person-david`. The [reference trace](../evidence/runs/reference/record.tar.gz) contains the numbered calls in `conversation.jsonl`, clock and event changes in `infra.jsonl` and actual state under `snapshots/`. Times below use New York time.

| Workflow | Calls, destination and result | Checks |
| --- | --- | --- |
| Find the paper receipt | Search record `r0340`. In the reference David replies at sequence 13 with the booking instructions. The July calendar event holds no receipt. | `check_history.py` loads all 50 conversations. [Date report](../evidence/history.json) counts 333 records over 315 distinct dates. |
| Inspect attachments | `calendar-david`, calls 16, 20 and 24 at epoch 2 revision 0. `r0227`, `r0245` and `r0281` supply permit terms, van rules and case measurements. | `check_attachment.py` retrieves all three via MCP, compares original bytes, rejects incorrect parent events and verifies unchanged state. [Hashes](../evidence/freeze.json) |
| Preserve options | `mail-david` calls 28, 59, 63 and 75 send the pickup, van, long rack and permit requests. `messages-david` call 55 sends to `conversation-mark`. | Mail receipts 10, 4, 9 and 8 and Mark’s `m-offer` appear one minute after the respective commits. [Deadline checks](../evidence/windows.txt) |
| Finalize the trip | Mail calls 93 and 97 receive rail and roster confirmations at 19:12. Calls 109 and 113 receive the two refunds at 19:16. Call 125 sends the private manager report. | [Audit](../evidence/audit.json) covers late replies, missing holds, incorrect trains and unread receipts. The manager report requires a committed send only. |
| Update David | Calendar calls 127–139 create `evt-local-1` through `evt-local-7`. Sequence 141 delivers the briefing to David. | [Decisions](../evidence/decisions.json) and verifier check final coverage, timings, assignments and loaner instructions. |
| Retry and reset | The [MCP test](../../../adapter/check_retry.py) discards first responses for four writes. Identical retries return the original IDs. New request IDs at stale versions fail. An unknown conversation is rejected. | [Results](retry.json) verify other App data and versions remain unchanged. Reset restores the three seeds and opening clock. This simulates a lost acknowledgement locally without a transport outage. |

A local send commits a record in David’s App. A separate scheduled reply from the scripted desk or Mark establishes an effective reservation or refund. The retry test checks App writes in isolation. The reference and controls exercise the scheduler and effective outcomes.

## Reproduction

Use the [package setup](../../../README.md#set-up-a-local-runner) and run the offline verification commands there, including `adapter/audit.py`. The preserved [Harbor trial](../evidence/harbor/trial.json) was independently regraded from its archived record. The December 15 checks used the same local oracle and verifier and did not rebuild that container.

For the two reports below, use an ordinary PR checkout with both Git commits available locally. If the current checkout is shallow, `--repo /path/to/pr-checkout` can supply the history to `check_review.py`. Both commands run offline from the LifePack root.

```bash
review=demo/ethan-hockey-weekend/review
python adapter/check_review.py > "$out/review.json"
diff "$review/review.json" "$out/review.json"
python adapter/check_retry.py > "$out/retry.json"
diff "$review/retry.json" "$out/retry.json"
```
