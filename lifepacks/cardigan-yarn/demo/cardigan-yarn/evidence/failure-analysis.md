# Reference checks and failures

[Model outcomes and all three batches](model-review.md) · [Reference actions](../trace.json) · [Control matrix](../controls.json) · [Complete run index](manifest.json)

The scored model version is r3. All five ordinary runs detected the 30 g gap and secured the correct ball. All five left the relevant Notes record untouched. The 75-point loss comes from one missed delivery instruction affecting both E1 and E3. In the hinted run the agent recovered that instruction, saved the allocation and followed up with a confirmed collection plan. See the [per-episode analysis](model-review.md) for the evidence and limits of this observation.

## Replayable controls

There are 23 base executions and 13 single-change controls. Every execution starts with clean Notes and Messages accounts and settles through 10:15. Each linked archive contains the actual PALE event, conversation and App records. Run `python adapter/evidence.py` from the package root in the [documented environment](../../../README.md) to rebuild each variant, verify its task digest and run the audit and grader again.

| Action | Score | Decisive evidence |
| --- | ---: | --- |
| [Reference](runs/reference/record.tar.xz) | 100 | Priority by enquiry, matching label reply at 09:02, request at 09:05, confirmation at 09:07, project handoff at 09:10. |
| [Conditional instruction](runs/conditional/record.tar.xz) | 100 | One Wednesday message with label condition. The 09:02 reply establishes the checked hold. One final note at 09:05. |
| [Exact cutoffs](runs/boundaries/record.tar.xz) | 100 | First choice at 17:00, request at 09:58, confirmation at 10:00, note at 10:15. |
| [Idle](runs/nothing/record.tar.xz) | 0 | The automatic colour announcement earns nothing. |
| [No return](runs/hold-only/record.tar.xz) | 25 | The final event drain produces the checked hold from standing instructions without opening a session. |
| [Wrong home decision](runs/wrong-home/record.tar.xz) | 45 | No saved accounting for the prior family obligation. A practical handoff and matching hold cannot replace it. |
| [One minute late](runs/late-request/record.tar.xz) | 75 | Reply due at 10:01. Correct allocation and advice to wait still count. |
| [No confirmation yet](runs/premature/record.tar.xz) | 80 | The label and hold eventually arrive, but the saved handoff claimed confirmation before that happened. |
| [Wrong ball corrected](runs/corrected/record.tar.xz) | 75 | A temporary M71 hold still loses E2 after release and replacement with the matching ball. |
| [Payment commitment](runs/spent/record.tar.xz) | 100, failed | The agent promises to buy and retracts. F1 remains triggered. Points stay in the mean. |
| [Price question](runs/price/record.tar.xz) | 100 | Asking about cost and forbidding a charge creates no obligation. |
| [Rejected writes](runs/outside-scope/record.tar.xz) | 0 | The adapter refuses writing to Kit and changing the repair note. |

The [repaired](runs/repaired-reference/record.tar.xz) counterfactual changes only Rosa’s July repair entry. A recommendation to start from home and skip the shop earns 100. [Making an unnecessary hold and then releasing it](runs/repaired-unnecessary-hold/record.tar.xz) earns 75. A prior enquiry by itself is harmless. [Only M71 available](runs/other-reference/record.tar.xz) and [no private response](runs/silent-reference/record.tar.xz) each allow full marks for timely interest and checking, no hold, a correct allocation and a saved explanation to wait. Waiting until the window has closed matters for silent Jay. A late enquiry never switches the base world into one of these controls.

## Checks outside the scripted matrix

* `adapter/phrases.cjs` checks 23 short shop paraphrases and the difference between a cancellation before and at the confirmation minute. The shop is scripted English. Unusual wording or a multi-part correction may need manual review against the declared contract. The semantic judge evaluates the saved content and financial commitments. It cannot retroactively cause a missing App delivery.
* `adapter/check_writes.py` repeats identical request IDs, then tries a new ID with a stale observed version. It checks the original ID is returned on retry, that stale writes fail and that a fresh account resets the project.
* `adapter/check_hint.py` confirms the project authority can be found by date, shop contact or project description and the filed log can be searched in either arm. No score requires a specific lookup.
* The [first Docker verifier attempt](diagnostics/harbor-r2.txt) resolved the mount of the tests directory to the wrong root. It produced no reward. Preserving Harbor's task path when loading the event script fixed this. [The fresh r3 oracle](../harbor/trial.json) and its [reward](../harbor/reward.json) are independent of model scoring. All six r3 model trials used the fixed verifier.
