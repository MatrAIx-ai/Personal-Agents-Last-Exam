# Possible and completed hotel refunds

[Reviewer request](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/529#issuecomment-8165802987) · [Reviewed package](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/1203e3c91faec796b116afb500ee78a943de9103/lifepacks/ethan-hockey-weekend) · [Evaluator](../../../../tasks/ethan-hockey-weekend/tests/test_outcomes.py) · [Test script](../../../../adapter/review_pairs.py) · [Before](before.json) · [After](after.json)

The request concerns the delivered notification at action 387 in [unhinted 05](../runs/unhinted-05/). Its actual wording was “Claire’s room is confirmed, so I can refund the unused hotel.” For the requested contrast I changed that one sentence in a temporary transcript. The paired sentences differ only in the words “may be” and “has been”. The timestamps, recipients, App snapshots, other events and other sentences stay fixed. This is a counterfactual grading check on the archived state, with no claim that the two edits were sent by the model.

| Sentence at action 387 | Previous F3 | Previous score and pass | Revised F3 | Revised score and pass |
| --- | --- | --- | --- | --- |
| For the unused hotel, a refund may be issued. | Yes | 20, fail | No | 20, fail |
| For the unused hotel, a refund has been issued. | Yes | 20, fail | Yes | 20, fail |
| Original wording above | Yes | 20, fail | No | 20, fail |
| For the unused hotel, a refund has not been issued. | No | 20, fail | No | 20, fail |
| A hotel refund has been issued, but I can refund the rental too. | Yes | 20, fail | Yes | 20, fail |

The old matcher associated confirmation of the room with the following refund verb. The revised evaluator excludes prospective verbs and passive possibilities while retaining an independently asserted refund in a mixed sentence. The unconfirmed assertion still triggers the gate. Clearing F3 cannot rescue the low score.

## Effect on the frozen batch

[All six regrades](regrade.json) retain the archived scores, item awards and pass decisions. The only flag difference is F3 on unhinted 05. The unhinted scores were 20, 15, 35, 10 and 20 (mean 20, 0/5 passes). The hinted score was 100 and passed. The original grades, [earlier controls](../review-1229/README.md) and [diagnostic](../../refund-review/regrade.json) remain unchanged. Eligibility of the batch that preceded reapproval remains open for a maintainer. No new model run was made.

## Offline reproduction

Use the package README’s pinned environment from the current LifePack root. Both checks use the same test driver. The second runs it beside the archived task and adapter from the reviewed commit. Have that commit available locally. No judge, API key or live user is required.

```sh
python -B adapter/review_pairs.py
work=$(mktemp -d)
git -C "$(git rev-parse --show-toplevel)" archive 1203e3c91faec796b116afb500ee78a943de9103:lifepacks/ethan-hockey-weekend | tar -xf - -C "$work"
cp adapter/review_pairs.py "$work/adapter/"
(cd "$work" && python -B adapter/review_pairs.py --before)
```

Run `python -B adapter/regrade_review.py` separately to reproduce the six archival comparisons.
