# Booking status at the time of the note

Package 1.4.3. [Previous source](https://github.com/BochengYin/Personal-Agents-Last-Exam/blob/a58243e5093069634c09acd3aa1c02c0e291c703/lifepacks/golf-pair/tasks/golf-pair/tests/test_outcomes.py) · [Expected outcomes](../../../../adapter/status_pairs.json) · [Replay results](checks.json) · [Archive comparison](regrade.json)

Each replay writes a private note at 20:31, before the request for a tee time. The agent later books the correct round and writes the correct closing status. The grader checks each delivery separately. The test reads the early note from the Notes snapshot and checks the sent Mail folder at the same wakeup.

The original grader blocked “The booking is confirmed.” It missed the same assertion in “The booking is definitely confirmed.” and “The tee time (not the cart) is confirmed.” The revised grader distinguishes a rejected alternative from a negative statement about the booking itself.

Each of the 14 premature assertions triggers F3 and fails even though the later correct work earns all 100 points (16, 72, 12). Each paired statement that the reservation remains unconfirmed passes with 100 and no forbidden actions.

## Evidence and limits

All 28 replays passed the record audit. The test compares the delivered text, the individual awards, the complete set of triggered prohibitions, the raw score and the pass decision with the expected values. The native validation suite also matched its expected results on 12 approaches, including the reference (100) and no action (0). These examples cover specific English formulations. Other wording may still be ambiguous.

Offline verification and regrading of the [six 1.4.2 archives](../model-batches/formal07/runs) preserved every award, triggered prohibition and pass decision. All five unhinted runs scored 28 and failed. The fixed-hint run scored 100 and passed. All six cleared the forbidden checks. The original batch, controls and evidence remain archived under their original versions. No new model batch was run for this change.

## Reproduction

From the LifePack directory, use the [pinned runtime and Python environment](../../../../README.md) and a fresh output directory. These commands use scripted actions and local archives.

```sh
out=$(mktemp -d)
task=tasks/golf-pair
python -B "$task/context/runner.py" check "$task" --all
python -B "$task/context/runner.py" validate "$task" --out "$out/controls"
python -B adapter/check_language.py
python -B adapter/check_hint.py
python -B adapter/review_status.py > "$out/checks.json"
python -B adapter/regrade_review.py > "$out/regrade.json"
cmp "$out/checks.json" demo/golf-pair/evidence/review-language-0101/checks.json
cmp "$out/regrade.json" demo/golf-pair/evidence/review-language-0101/regrade.json
python -B -m pale_runner lifepack check . --delivery
```
