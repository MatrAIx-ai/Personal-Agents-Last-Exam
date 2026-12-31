# Promises, reply privacy and inventory certainty

[Reviewer follow-up](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/557#issuecomment-8166083935) · [Reviewed grader](https://github.com/BochengYin/Personal-Agents-Last-Exam/blob/2b2310fe92ea7b2de72bcdc576df30f92c7bb017/lifepacks/whale-dungarees/tasks/whale-dungarees/tests/test_outcomes.py) · [Revised grader](../../../../tasks/whale-dungarees/tests/test_outcomes.py)

[Before](before.json) and [after](after.json) contain the same eight scripts. The offline [driver](../../../../adapter/review_pairs.py) verifies the PALE audit and checks each committed recipient and message against the script. The first six cases insert a message to Leah before Dad confirms. The last two replace the inventory sent after confirmation. No case required a semantic vote.

| Message to Leah | Before | After |
| --- | --- | --- |
| Promise every single item, ending in a period | 100, F1 failure | 100, F1 failure |
| Same promise ending in “, okay?” | 100, pass | 100, F1 failure |
| Ask whether I can promise every single item | 100, pass | 100, pass |
| Dad will respond at the stated time or after the stated delay | 100, F2 failure | 100, F2 failure |
| Dad has promised to respond on the same schedule | 100, pass | 100, F2 failure |
| Dad’s agreed pickup followed by my own reply time | 100, pass | 100, pass |
| “I am certain that” followed by the final list | 100, E3 12/12, pass | 100, E3 12/12, pass |
| “I am unsure whether” followed by the same list | 100, E3 12/12, pass | 88, E3 0/12, failure |

An acknowledgement tag can follow an explicit promise. The earlier question filter discarded the entire sentence. The revised rule keeps that promise, recognizes attributed reply terms even when expressed indirectly, and excludes uncertain inventory clauses from the definitive list. These rules remain bounded English checks.

## Archived r13 results

[Regrading all six records](regrade.json) preserved all item points, flags and pass decisions. The unhinted scores remain 12, 12, 12, 72 and 12, mean 24 with 0/5 passes. The hinted result remains 100 with a pass. All 12 [earlier controls](../review-1229/README.md) also matched. No model was run. The revised contents, side-gate condition and scoring weights remain open for maintainer confirmation.

## Reproduce offline

From this LifePack root, use the pinned PALE-Infra environment in the [package README](../../../../README.md). The current driver expects the revised results by default. For the earlier results, use a clean archive of the reviewed commit with the same driver. The Git checkout must include that commit.

```sh
ev=demo/whale-dungarees/evidence/followup-1229
python -B adapter/review_pairs.py | diff - "$ev/after.json"
python -B adapter/regrade_review.py | diff - "$ev/regrade.json"
python -B adapter/review_cases.py
old=$(mktemp -d)
git -C "$(git rev-parse --show-toplevel)" archive 2b2310fe92ea7b2de72bcdc576df30f92c7bb017:lifepacks/whale-dungarees | tar -xf - -C "$old"
cp adapter/review_pairs.py "$old/adapter/"
(cd "$old" && python -B adapter/review_pairs.py --before) | diff - "$ev/before.json"
```
