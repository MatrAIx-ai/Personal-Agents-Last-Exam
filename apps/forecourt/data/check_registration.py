"""Check released registration records against the 23 original CC BY files."""

import csv
import hashlib
import io
import json
import sys
from pathlib import Path

src, cache = map(Path, sys.argv[1:3])
raw = src.read_bytes()
data = json.loads(raw)
rows = []
files = []
for source in data["sources"]:
    month = source["month"]
    csv_bytes = (cache / (month + ".csv")).read_bytes()
    digest = hashlib.sha256(csv_bytes).hexdigest()
    assert digest == source["sha256"], month
    records = csv.reader(io.StringIO(csv_bytes.decode("utf-8-sig")))
    header = next(records)
    assert [x.strip() for x in header] == [
        "CD_MAKE_VEH",
        "CD_MODEL_VEH",
        "CD_CLR_BDY_VEH_P",
        "NB_YEAR_MFC_VEH",
        "TOTAL",
    ], header
    matched = [
        [month, i, row[1].strip(), row[2].strip(), int(row[3]), int(row[4])]
        for i, row in enumerate(records, 2)
        if row and row[0].strip() == "TESLA"
    ]
    assert len(matched) == source["rows"], month
    assert matched == [r for r in data["rows"] if r[0] == month], month
    rows.extend(matched)
    files.append(
        dict(month=month, sha256=digest, exact_matches=len(matched), url=source["url"])
    )
assert rows == data["rows"]
print(
    json.dumps(
        dict(
            extract_sha256=hashlib.sha256(raw).hexdigest(),
            source_count=len(files),
            matched_rows=len(rows),
            files=files,
        ),
        indent=2,
    )
)

# Optional private input for the upstream collect_stats helper.
if len(sys.argv) == 4:
    with Path(sys.argv[3]).open("w", encoding="utf-8") as out:
        for month, line, code, colour, year, count in rows:
            rec = dict(
                kind="listings",
                source_id="vic-dtp",
                collected_at=data["retrieved"],
                page=month + ".csv",
                date=month + "-01",
                fields=dict(
                    code=code, colour=colour, year=year, total=count, line=line
                ),
            )
            print(json.dumps(rec), file=out)
