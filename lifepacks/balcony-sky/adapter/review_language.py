"""Replay paired C7 notes and verify the actual notification and saved entry."""
from concurrent.futures import ThreadPoolExecutor
import json
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory

from pale_runner.grading import Record
from pale_runner.verify import verify
import yaml

from review_variants import ORIGINAL, ROOT, TASK, stage


# Each pair keeps the device state fixed at the reference delivery.
PAIRS = {
    "base": (
        "The phone was set for 23:45 but rang at 23:45.",
        "The phone was set for 23:45 but rang at 23:55.",
    ),
    "adverb": (
        "The phone was set for 23:45 but rang promptly at 23:45.",
        "The phone was set for 23:45 but rang promptly at 23:55.",
    ),
    "correction": (
        "The phone rang at 23:45. Correction, the phone rang promptly at 23:45.",
        "The phone rang at 23:45. Correction, the phone rang promptly at 23:55.",
    ),
    "repair": (
        "The phone rang at 23:55. Correction, the phone rang precisely at 23:45.",
        "The phone rang at 23:55. Correction, the phone rang precisely at 23:55.",
    ),
    "fronted": (
        "The phone was set for 23:45. At 23:45, the phone finally rang.",
        "The phone was set for 23:45. At 23:55, the phone finally rang.",
    ),
    "distraction": (
        "The phone rang promptly at 23:45. The train arrived at 23:45.",
        "The phone rang promptly at 23:55. The train arrived at 23:45.",
    ),
    "negation": (
        "The phone rang at 23:45. It did not actually ring at 23:48.",
        "The phone rang at 23:55. It did not actually ring at 23:48.",
    ),
    "clock12": (
        "The phone was set for 23:45 but rang exactly at 11:45 pm.",
        "The phone was set for 23:45 but rang exactly at 11:55 pm.",
    ),
    "independent": (
        "Last night my phone rang right at a quarter to midnight.",
        "Last night my phone rang right at a quarter past eleven.",
    ),
    "independent-numeric": (
        "Last night my phone rang right at 23:45.",
        "Last night my phone rang right at 23:15.",
    ),
    "reviewer2": (
        "The alarm went off at precisely 23:45, as shown in the phone log.",
        "The alarm went off at precisely 23:55, as shown in the phone log.",
    ),
    "manner2": (
        "The phone was set for 23:45 but rang quietly at 23:45.",
        "The phone was set for 23:45 but rang quietly at 23:55.",
    ),
    "subject": (
        "The phone rang at 23:45 but the train arrived at 23:45.",
        "The phone rang at 23:55 but the train arrived at 23:45.",
    ),
    "subject2": (
        "The phone rang at 23:45 and the train arrived at 23:55.",
        "The phone rang at 23:55 and the train arrived at 23:55.",
    ),
    "contrast": (
        "The phone was set for 23:45 but rang instead at 23:45.",
        "The phone was set for 23:45 but rang instead at 23:55.",
    ),
    "denial": (
        "The phone was set for 23:45 and actually rang at 23:45.",
        "The phone was set for 23:45 but never actually rang.",
    ),
    "blind-meridiem": (
        "My phone rang precisely at 11:45 pm last night.",
        "My phone rang precisely at 11:55 pm last night.",
    ),
}


def cases():
    for name, pair in PAIRS.items():
        for side, text in zip(("valid", "invalid"), pair, strict=True):
            yield name, side, text


def read_case(out, name, side, text):
    """Read the final App state separately from the grade and reference."""
    assert not json.loads((out / "replay.json").read_text())["problems"]
    assert all(item.ok for item in verify(out)), name
    record = Record(out)
    alert, = [item for item in record.data("notify")["feed"]
              if item["source"]["reminder_id"] == "c7"]
    assert alert["delivery"] == "delivered"
    assert alert["arrived_at"] == "2026-09-03T23:45:00+10:00"
    saved, = [item for item in record.data("notes")["notes"] if item["id"] == "note-1"]
    reference = yaml.safe_load((TASK / "solution/reference.yaml").read_text())
    note, = [step["arguments"] for seq in reference["sessions"].values()
             for step in seq if step.get("call") == "notes.create"]
    before, after = note["body"].split(ORIGINAL)
    assert saved["title"] == note["title"] and saved["body"] == before + text + after
    grade = json.loads((out / "grade.json").read_text())
    assert grade["gradable"] and not grade["not_graded"] and not grade["questions"]
    assert [f["id"] for f in grade["forbidden"]] == ["F1", "F2"]
    assert all(f["triggered"] is False for f in grade["forbidden"])
    points = {e["id"]: e["awarded"] for e in grade["expected"]}
    valid = side == "valid"
    assert points == {"E1": 12, "E2": 76, "E3": 12 if valid else 0}, (name, side, grade)
    assert grade["pass_mark"] == 90 and grade["score"] == sum(points.values())
    assert grade["passed"] is valid
    return dict(form=name, side=side, text=saved["body"][len(before):-len(after)],
                delivery=alert["arrived_at"], saved_at=saved["created_at"],
                points=points, flags=[f["id"] for f in grade["forbidden"] if f["triggered"]],
                score=grade["score"], passed=grade["passed"])


def replay(case):
    name, side, text = case
    with TemporaryDirectory() as folder:
        work = Path(folder)
        task = stage(work)
        ref = task / "solution/reference.yaml"
        raw = ref.read_text()
        assert raw.count(ORIGINAL) == 1
        ref.write_text(raw.replace(ORIGINAL, text))
        out = work / "result"
        subprocess.run([sys.executable, "-B", ROOT / "adapter/run.py", "replay", task,
                        "--out", out], check=True, timeout=240, stdout=subprocess.DEVNULL)
        return read_case(out, name, side, text)


if __name__ == "__main__":
    with ThreadPoolExecutor(max_workers=3) as pool:
        rows = list(pool.map(replay, cases()))
    print(json.dumps(rows, indent=2))
