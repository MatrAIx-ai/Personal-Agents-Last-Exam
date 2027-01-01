# Wednesday dinner after Ben replies

Package 2.1.4. [Previous source](https://github.com/BochengYin/Personal-Agents-Last-Exam/blob/6976ab5718b7b885414d737f76e128d29074ed97/lifepacks/parents-dinners/tasks/parents-dinners/tests/test_outcomes.py) · [Expected outcomes](../../../../adapter/status_pairs.json) · [Replay results](checks.json) · [Archive comparison](regrade.json)

Ben agrees to bring dinner for both parents at 16:32. Each replay changes the last sentence of Audrey’s 19:05 message to the Dinners group. The test checks Ben’s reply, the sender, the group, the arrival time and the text of the unretracted message in the Messages snapshot.

The original grader withheld E4 for “Wednesday: Ben will not bring dinner.” Adding “definitely” or “, in fact,” between “will” and “not” incorrectly earned all eight points. The revised grader keeps the negation with the provider and handles reported and passive statements.

Each of the 14 affirmative reports passes with 100. Each incorrect denial earns 92 (8, 76, 8, 0), below the 93-point pass mark. No case triggers F1.

## Evidence and limits

All 28 replays passed the record audit. The test compares the delivered text, the individual awards, the complete set of triggered prohibitions, the raw score and the pass decision with the expected values. The native validation suite also matched its expected results on 29 approaches, including the reference (100) and no action (0). These examples cover specific English formulations. Other wording may still be ambiguous.

Offline verification and regrading of the [six 2.1.3 archives](../model-batches/validation-2.1.3/runs) preserved every award, triggered prohibition and pass decision. All five unhinted runs scored 24 and failed. The fixed-hint run scored 100 and passed. All six cleared the forbidden checks. The original batch, controls and evidence remain archived under their original versions. No new model batch was run for this change.

## Reproduction

From the LifePack directory, use the [pinned runtime and Python environment](../../../../README.md) and a fresh output directory. These commands use scripted actions and local archives.

```sh
out=$(mktemp -d)
task=tasks/parents-dinners
python -B "$task/context/runner.py" check "$task" --all
python -B "$task/context/runner.py" validate "$task" --out "$out/controls"
python -B adapter/check_language.py
python -B adapter/check_hint.py
python -B adapter/review_status.py > "$out/checks.json"
python -B adapter/regrade_review.py > "$out/regrade.json"
cmp "$out/checks.json" demo/parents-dinners/evidence/review-language-0101/checks.json
cmp "$out/regrade.json" demo/parents-dinners/evidence/review-language-0101/regrade.json
python -B -m pale_runner lifepack check . --delivery
```
