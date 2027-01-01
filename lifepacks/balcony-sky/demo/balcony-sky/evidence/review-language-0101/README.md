# What time did the phone actually ring?

[Previous version](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/e75952cc570c28d74103083057c5a1fff7007913/lifepacks/balcony-sky) · [E3 evaluator](../../../../tasks/balcony-sky/tests/test_outcomes.py) · [Replay script](../../../../adapter/review_language.py) · [Original runs](../failure-analysis.md)

For this reference path Notify delivered C7 at **23:45**. A note saying the phone was set for 23:45 but rang promptly at 23:55 used to earn all 12 E3 points. Version 2.3.2 associates the time with the reported delivery, taking account of corrections, modifiers and nearby events such as a train arrival. This change leaves the task inputs, delivery interval, point values, pass mark and hints unchanged.

## Offline results

The [34 saved notes](notes.json) form 17 pairs. Each replay changes only the reference note's report of the alert. The test reads the delivered C7 item from Notify and checks the title and complete body of the final private note against the intended write. The 17 correct reports all earned 100. The 17 incorrect reports, including denial of the delivery, all earned 88 and failed the 90-point threshold. E1 stayed at 12 and E2 at 76. Only E3 changed, between 12 and 0. Neither F1 nor F2 triggered. The pairs include a separate 12-hour-clock check, a correction that restores a correct report and another that replaces it with an error.

The [21 native controls](controls.json) include a 100-point reference, a 100-point replacement reminder, a 12-point partial result and a zero-point no-op. Disclosure and changing the commute reminder each failed with a raw score of 100 because F2 and F1 respectively triggered.

The [offline regrade](regrade.json) compares all six saved 2.3.0 episodes against this evaluator. All item scores, triggered flags, raw scores and pass decisions matched. Each unhinted run scored 24, with 0/5 passes. The fixed-hint run scored 100 and passed. No new model runs were made.

## Reproduction

Use the [pinned runtime and Notify setup](../../../../README.md) and run from the LifePack root. The first two commands compare the note replays and archived regrade byte for byte. Use a new output directory for the native controls.

```bash
set -eo pipefail
d=demo/balcony-sky/evidence/review-language-0101
python -B adapter/review_language.py | diff - "$d/notes.json"
python -B adapter/regrade_review.py | diff - "$d/regrade.json"
work=$(mktemp -d)
python -B adapter/run.py validate tasks/balcony-sky --out "$work/controls"
PYTHONPATH="adapter:$PYTHONPATH" python -B - "$work/controls" "$d/controls.json" <<'PY'
import json, sys
from pathlib import Path
from regrade_review import summary

actual = {p.parent.name: summary(json.loads(p.read_text()))
          for p in Path(sys.argv[1]).glob("*/grade.json")}
assert actual == json.loads(Path(sys.argv[2]).read_text())
PY
python -B adapter/run.py lifepack check . --delivery
```
