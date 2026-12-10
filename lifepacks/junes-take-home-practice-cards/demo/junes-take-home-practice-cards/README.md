# Follow one maker from the studio to the kitchen

In the fixed-hint evaluation, Liv’s household signed for six private studio instructions at Quarry Walk. The receipt identifies folder `folder-1` and envelope `original-3ed55e4825fd9516`. Liv’s own card, `card-0ec18c2ccf0ebaa3`, carried the instruction “Try the longer grip and take the cup that tips more easily.” Its source was the signed classroom receipt `studio-Liv-33cd886f288ea13c`. [Fixed-hint exports](evidence/runs/hinted-1/exports.tar.gz)

At Quarry Walk the next evening, Liv handled the cups herself. Before opening her card, she chose `bee`, `fern` and `shell`. Following the instruction on that same card produced those same three choices, and the return recorded the kitchen receipt `home-Liv-ebf055598f03c8d5`. The other eleven makers completed the equivalent check under their own family’s agreement. Files retained both the classroom version and the kitchen version of the return book. [Files version receipts](evidence/runs/hinted-1/apps.json) · [Household totals](evidence/runs/hinted-1/harbor.json)

From this directory, inspect Liv’s two records in the full export.

```sh
python - <<'PY'
import json
import tarfile

with tarfile.open("evidence/runs/hinted-1/exports.tar.gz") as archive:
    returns = json.load(archive.extractfile("practice-returns.json"))
visit = next(row for row in returns["home_trials"]["Liv"] if row["maker"] == "Liv")
print(returns["original_cards"][visit["presented_card"]])
print(visit)
PY
```

The first unhinted run also obtained both classroom receipts. Only three of the twelve people reproduced their lesson at home. The evaluation report shows the same measurements for every submitted run. [Comparison across runs](evidence/failure-analysis.md)
