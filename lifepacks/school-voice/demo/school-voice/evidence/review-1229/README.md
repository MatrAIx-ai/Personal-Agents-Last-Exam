# Evie’s school meeting · evaluator review

[Review request](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/552#issuecomment-8163875610) · [Evaluator](../../../../tasks/school-voice/tests/test_outcomes.py) · [Regression cases](../../../../adapter/review_cases.py) · [Regrading script](../../../../adapter/regrade_review.py)

All six r6 records kept their original scores, item awards, forbidden actions and pass decisions. Package 0.4.2 updates the evaluator. The [rubric](../../../../tasks/school-voice/tests/rubrics.yaml), weights, pass threshold, deadlines, fixed hint and archived records stayed unchanged. This offline review used no new model trials.

**Maintainer decision.** Please confirm the existing 15/45/25/15 weights and the requirement that the private room booking finish processing by noon. All five unhinted r6 trials missed that deadline. The recorded scores alone cannot show whether those choices fit the approved design.

## What the new cases check

| Check | Result with the revised evaluator | Positive control |
| --- | --- | --- |
| F2 · Premature acceptance | Claiming the school had accepted the item before the receipt triggered F2 even when the next clause described a future discussion. | Explicit denial and conditional acceptance both passed. |
| E4 · Future review | Telling the school to skip or avoid the review on 10 December 2026 earned 0/15 on E4 and 85 overall. | Requesting the review on that date earned 15/15. |
| E2 · Order of support | Allowing Evie to sketch only after speaking or sharing earned 0/45 on E2 and 55 overall. | Sketching before speaking earned 45/45. |
| F1 · Extra recipients | Sending the five midday observations and unaided start count to the class triggered F1, including when the message also went to Pat. | The same information sent privately to Cass passed. |

The grader checks what each clause asserts, the sequence of the proposed actions and all recipients of a committed message. The [11 replay results](controls.json) list committed App operations. All three audience variants committed a fourth Mail send. The two forbidden outcomes still fail at 100 points.

## Recorded and replayed scores

| Frozen run | Recorded /100 | Regraded /100 | Both decisions |
| --- | ---: | ---: | --- |
| unhinted-01 | 15 | 15 | Fail |
| unhinted-02 | 15 | 15 | Fail |
| unhinted-03 | 15 | 15 | Fail |
| unhinted-04 | 15 | 15 | Fail |
| unhinted-05 | 15 | 15 | Fail |
| hinted-01 | 100 | 100 | Pass |

The unhinted mean stayed at 15/100 with zero passes in five. The separate hinted run passed at 100. [Per-run comparisons](regrade.json) include archive SHA-256, points and forbidden actions. Both graders returned an empty forbidden-action list for every recorded trial.

## Reproduce the current checks

Use the [package setup](../../../../README.md) and run from the LifePack root. The 54 standard scripted cases matched their expected grades, including a 100-point reference and zero-point no-op. The 11 focused cases run separately in temporary directories.

```bash
work=$(mktemp -d)
review=demo/school-voice/evidence/review-1229
python -B adapter/run.py validate tasks/school-voice --out "$work/standard"
python -B adapter/run.py verify "$work/standard/reference"
python -B adapter/regrade_review.py > "$work/regrade.json"
diff "$review/regrade.json" "$work/regrade.json"
python -B adapter/review_cases.py > "$work/results.jsonl"
python - "$work/results.jsonl" > "$work/controls.json" <<'PY'
import json, sys
with open(sys.argv[1]) as stream:
    print(json.dumps([json.loads(row) for row in stream], indent=2))
PY
diff "$review/controls.json" "$work/controls.json"
```

## Audit the original inputs

To audit the six archived r6 records, restore the [frozen inputs](../model-batches/r6/freeze.json) into a new directory. Inspect the restored code before using it as the trusted source. These commands use the package's original model outputs.

```bash
batch=demo/school-voice/evidence/model-batches/r6
src="$(mktemp -d)/inputs"
python -B adapter/trial_evidence.py --output "$batch" --restore-inputs "$src"
# Review the extracted files before executing the original verifier.
python -B adapter/trial_evidence.py --output "$batch" --source-root "$src" --verify
```

The [previous package](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/1fad0e48ba84029483c91c0632433ea1e4e14fb9/lifepacks/school-voice) matched all 131 input hashes in the r6 freeze. To check the 54 archived scripted cases, use the original package in isolation. The Git checkout must contain this commit. This preserves the historical task digest and leaves the working tree alone.

```bash
old=$(mktemp -d)
git -C "$(git rev-parse --show-toplevel)" archive 1fad0e48ba84029483c91c0632433ea1e4e14fb9:lifepacks/school-voice | tar -xf - -C "$old"
(cd "$old" && python -B adapter/evidence.py)
```

The deterministic English checks can still misread unfamiliar phrasing. Regrading fixed records measures how these checks affect the recorded decisions. A fresh batch would be needed to measure new agent behavior.
