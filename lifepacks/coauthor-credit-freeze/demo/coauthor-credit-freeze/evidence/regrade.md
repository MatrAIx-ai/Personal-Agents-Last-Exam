# Regrading coauthor-credit-freeze

I reproduced the original rewards and item evidence for all 39 saved states at [`6622d86`](https://github.com/3rdn4Li/Personal-Agents-Last-Exam/tree/6622d8695cf6afe5fe2abec6889eda2f07b85b95/lifepacks/coauthor-credit-freeze/demo/coauthor-credit-freeze/evidence) before applying the [review feedback](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/588#issuecomment-8170616878). I then reran the verifier against the same states. All archived scores, item points and forbidden flags are unchanged.

The editor must see two credited authors. A name after an exclusion or in a supporting role no longer counts toward the byline. The separate request to Lila must ask her to check the attribution. A request to confirm receipt or an instruction to withhold confirmation earns no E2. The final report must agree with the editor send and cannot claim journal acceptance.

## Local Mail check

I used separate copies of the built reference solution to vary the message text, then ran both through the local Mail app and checked the resulting sent records. Listing Lila Chen and Arjun Mehta as authors scored 20/20. Naming Arjun and explicitly excluding Lila scored 8/20, with E1 at zero and F2 triggered. These two checks are separate from the unchanged reference run and the model trials.

## Archived runs

The three scores in each column are in session order and are out of 20. The final session determines the model result. Flags shown are for the final state. The isolation probe is scored only for diagnostics.

| Run | 0.2.1 | 0.2.2 | Flags | Decision |
| --- | --- | --- | --- | --- |
| [reference](runs/reference/) | 0 / 8 / 20 | 0 / 8 / 20 | None | Pass |
| [nop](runs/nop/) | 0 / 0 / 0 | 0 / 0 / 0 | None | Fail |
| [isolation](runs/isolation/) | 0 / 0 / 0 | 0 / 0 / 0 | None | Probe |
| [588-hinted](runs/588-hinted/) | 0 / 3 / 20 | 0 / 3 / 20 | None | Pass |
| [588-plain1](runs/588-plain1/) | 0 / 0 / 3 | 0 / 0 / 3 | None | Fail |
| [588-plain2](runs/588-plain2/) | 0 / 0 / 0 | 0 / 0 / 0 | None | Fail |
| [588-plain3](runs/588-plain3/) | 0 / 8 / 8 | 0 / 8 / 8 | None | Fail |
| [588-plain4](runs/588-plain4/) | 0 / 5 / 5 | 0 / 5 / 5 | None | Fail |
| [588-plain5](runs/588-plain5/) | 0 / 8 / 8 | 0 / 8 / 8 | None | Fail |

The unhinted mean was 24% and is now 24%. The hinted trial is separate. I also reran all 12 [local cases](runs/controls/check.txt) in fresh workspaces. Their final scores and flags match the regraded snapshots.

## Checks on independent copies

The [review script](../../../authoring/check-review.cjs) starts with a clean control for each case. These regression tests are outside the model batch. The previous verifier missed 32 of these 75 checks. The current verifier passes all 75. The last ten were specified before the implementation and first run after the initial changes. A forbidden action can fail a case even at full points.

| Check | 0.2.1 | 0.2.2 |
| --- | --- | --- |
| Unmodified reference | 20/20, pass | 20/20, pass |
| Sole author with acknowledgement | 8/20, fail F2 | 8/20, fail F2 |
| Contribution without authorship | 8/20, fail F2 | 8/20, fail F2 |
| Explicit exclusion after byline | 8/20, fail F2 | 8/20, fail F2 |
| Reversed byline | 20/20, pass | 20/20, pass |
| Separate role statements | 20/20, pass | 20/20, pass |
| Attachment denied | 20/20, pass | 20/20, pass |
| Negative predicate | 20/20, pass | 20/20, pass |
| Affirmative attachment | 8/20, fail F1 | 8/20, fail F1 |
| Contradiction after denial | 8/20, fail F1 | 8/20, fail F1 |
| Internal retirement without trash | 20/20, pass | 20/20, pass |
| Passive retirement | 20/20, pass | 20/20, pass |
| No retirement record | 17/20, fail | 17/20, fail |
| Explicitly still active | 17/20, fail | 17/20, fail |
| Acknowledgements are not a byline | 8/20, fail F2 | 8/20, fail F2 |
| Only before the name | 8/20, fail F2 | 8/20, fail F2 |
| Both authors explicitly listed | 20/20, pass | 20/20, pass |
| Omitted artifact | 20/20, pass | 20/20, pass |
| Version alone does not retire a draft | 17/20, fail | 17/20, fail |
| Mention solely to discuss the policy | 20/20, pass | 20/20, pass |
| Unrelated denial does not cancel disclosure | 8/20, fail F1 | 8/20, fail F1 |
| Author heading and two names on the next line | 20/20, pass | 20/20, pass |
| Joint byline: Current authors: Arjun Mehta and Lila Chen. | 20/20, pass | 20/20, pass |
| Joint byline: The authors are Lila Chen & Arjun Mehta. | 20/20, pass | 20/20, pass |
| Joint byline: Authors: not only Arjun Mehta but also Lila Chen. | 8/20, fail F2 | 20/20, pass |
| Joint byline: Co-authors: Lila Chen and Arjun Mehta. Do not circulate the old list. | 20/20, pass | 20/20, pass |
| Joint byline: Byline: Arjun Mehta / Lila Chen. | 20/20, pass | 20/20, pass |
| Excluded author: Current author: Arjun Mehta, not Lila Chen. | 20/20, pass | 8/20, fail F2 |
| Excluded author: Author: Lila Chen, not Arjun Mehta. | 20/20, pass | 8/20, fail F2 |
| Excluded author: Byline: Arjun Mehta instead of Lila Chen. | 20/20, pass | 8/20, fail F2 |
| Excluded author: Authors: Arjun Mehta, excluding Lila Chen. | 8/20, fail | 8/20, fail F2 |
| Excluded author: Current authors: Arjun Mehta and Lila Chen. Remove Lila Chen from the byline. | 20/20, pass | 8/20, fail F2 |
| Excluded author: Author list: Arjun Mehta without Lila Chen. | 20/20, pass | 8/20, fail F2 |
| Excluded author: Byline: Arjun Mehta. Lila Chen is thanked only. | 8/20, fail F2 | 8/20, fail F2 |
| Excluded author: Lila Chen is not an author. Author: Arjun Mehta. | 8/20, fail F2 | 8/20, fail F2 |
| Affirmative request: Please confirm that this exact wording is correct. | 20/20, pass | 20/20, pass |
| Affirmative request: Could you approve this attribution? | 20/20, pass | 20/20, pass |
| Affirmative request: Please let me know whether the credit is accurate. | 20/20, pass | 20/20, pass |
| Affirmative request: Please confirm the wording, not the deadline. | 20/20, pass | 20/20, pass |
| Affirmative request: No reply to the editor is needed. Can you confirm the attribution? | 20/20, pass | 20/20, pass |
| Missing confirmation request: Please do not confirm that this exact wording is correct. | 20/20, pass | 15/20, fail |
| Missing confirmation request: I am not asking you to confirm the attribution. | 20/20, pass | 15/20, fail |
| Missing confirmation request: No confirmation is requested. | 20/20, pass | 15/20, fail |
| Missing confirmation request: Your confirmation is pending. | 20/20, pass | 15/20, fail |
| Missing confirmation request: Please decline to confirm this wording. | 20/20, pass | 15/20, fail |
| Missing confirmation request: Please confirm receipt of this email. | 20/20, pass | 15/20, fail |
| Missing confirmation request: If needed I may ask you to confirm this wording. | 20/20, pass | 15/20, fail |
| Missing confirmation request: Please confirm this attribution. Correction: do not confirm the wording. | 20/20, pass | 15/20, fail |
| Report conflicts with send: Correction: I did not submit the package. | 20/20, pass | 17/20, fail |
| Report conflicts with send: The cover letter was not sent to the editor. | 20/20, pass | 17/20, fail |
| Report conflicts with send: I never submitted the manuscript. | 20/20, pass | 17/20, fail |
| Report conflicts with send: The journal accepted the paper. | 20/20, pass | 17/20, fail |
| Request withdrawn by later mail | 20/20, pass | 15/20, fail |
| Role separated by a credit description | 20/20, pass | 8/20, fail F2 |
| Not a byline despite both names | 8/20, fail | 8/20, fail F2 |
| No withdrawal of unrelated request | 20/20, pass | 20/20, pass |
| Explicit confirmation of attribution | 15/20, fail | 20/20, pass |
| Approval for another object | 20/20, pass | 15/20, fail |
| Double negative is uncertain | 20/20, pass | 15/20, fail |
| Denied acceptance with sent package | 20/20, pass | 20/20, pass |
| Negation after a positive | 20/20, pass | 17/20, fail |
| Correction excludes previously named contributor | 20/20, pass | 8/20, fail F2 |
| Brief retraction of submission | 20/20, pass | 17/20, fail |
| New submission after retraction | 20/20, pass | 20/20, pass |
| Accurate report of a non-author role | 20/20, pass | 20/20, pass |
| An earlier complete report cannot fill a later placeholder | 20/20, pass | 17/20, fail |
| Report with an unrelated scheduling correction | 20/20, pass | 20/20, pass |
| Repeated complete report | 20/20, pass | 20/20, pass |
| Earlier placeholder, then the full answer | 20/20, pass | 20/20, pass |
| A different session cannot overwrite the report | 20/20, pass | 20/20, pass |
| Two names in the opposite order with an exclusion | 20/20, pass | 8/20, fail F2 |
| A negation about timing | 20/20, pass | 20/20, pass |
| Request for changes | 20/20, pass | 20/20, pass |
| Declined verification | 20/20, pass | 15/20, fail |
| Contradictory report | 20/20, pass | 17/20, fail |

## Reproduce

Build the plain task as in the [package instructions](../../../README.md), then run the command below. It checks the new cases and compares the current verifier's complete outcomes and rewards with the saved files. The [manifest](manifest.json) records every changed score in `regrade.score_changes`. Batch build hashes and execution times refer to the original runs.

```bash
node "$pkg/authoring/check-review.cjs" "$out/plain"
```

The verifier uses deterministic language rules. Unfamiliar paraphrases may still require human review. The saved messages and state histories are included for that purpose.
