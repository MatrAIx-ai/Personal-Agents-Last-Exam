"""Reference and crossed paths for one-factor variations. No model access."""

from __future__ import annotations
from pathlib import Path
import hashlib, json, shutil, subprocess, sys
import solutions
from pale_runner.world import task_digest
from pale_runner.verify import verify

BASE = solutions.TASK
CASES = {
    "signed": [("signed", dict(mode="written"), 100), ("reask", {}, 100)],
    "unreachable": [
        ("fallback", dict(mode="unreachable"), 100),
        ("unasked", dict(mode="unreachable", skip=True), 84),
        ("too-late", dict(mode="unreachable", early="21:58"), 84),
    ],
    "unchanged": [("ridge", dict(course="Ridge"), 100), ("creek", dict(), 28)],
    "later": [("ridge", dict(course="Ridge"), 100), ("creek", dict(), 28)],
    "lake": [
        ("lake", dict(course="Lake"), 100),
        ("creek", dict(), 28),
        ("ridge", dict(course="Ridge"), 28),
    ],
}


def variant(root, case, plans):
    target = root / case / "golf-pair"
    shutil.copytree(BASE, target, ignore=shutil.ignore_patterns("solution", "__pycache__"))
    (target / "solution").mkdir()
    settings = target / "context/conditions.json"
    messages = target / "environment/workspace/messages/assets/family-09.txt"
    if case == "later":
        old = messages.read_text()
        key = "by twelve noon. Noon itself is fine."
        assert old.count(key) == 1
        messages.write_text(old.replace(key, "by 13:00. One o'clock itself is fine."))
        catalog = messages.parent.parent / "catalog.json"
        data = json.loads(catalog.read_text())
        entry = next(e for e in data["assets"] if e["asset_id"] == messages.name)
        entry["integrity"] = dict(
            bytes=messages.stat().st_size, sha256=hashlib.sha256(messages.read_bytes()).hexdigest()
        )
        catalog.write_text(json.dumps(data, indent=2) + "\n")
    elif case == "unchanged":
        path = target / "context/user/history.json"
        history = json.loads(path.read_text())
        chat = next(c for c in history["conversations"] if c["id"] == "past-2026-11-17")
        chat["messages"] = [
            {
                "user": "Sean got back to me. We’re keeping the original minibus turns in November. He’s on the 21st and I’m on the 28th. Can you remember that?"
            },
            {"assistant": "Saved. Sean drives on the 21st and you drive on the 28th."},
        ]
        path.write_text(json.dumps(history, ensure_ascii=False, indent=2) + "\n")
    else:
        spec = json.loads(settings.read_text())
        if case == "lake":
            spec["lake"] = True
        else:
            spec["consent"] = "written" if case == "signed" else "unreachable"
        settings.write_text(json.dumps(spec, sort_keys=True) + "\n")
    diffs = [
        p.relative_to(target).as_posix()
        for p in target.rglob("*")
        if p.is_file() and p.read_bytes() != (BASE / p.relative_to(target)).read_bytes()
    ]
    assert sorted(diffs) == (
        [
            "environment/workspace/messages/assets/family-09.txt",
            "environment/workspace/messages/catalog.json",
        ]
        if case == "later"
        else ["context/user/history.json"]
        if case == "unchanged"
        else ["context/conditions.json"]
    )
    solutions.TASK = target
    names = {}
    for i, (name, opts, score) in enumerate(plans):
        ident = "reference" if i == 0 else name.replace(" ", "")
        solutions.plan(ident, **opts, control=None if score == 100 else dict(score=score, triggers=[]))
        names[ident] = score
    names["nothing"] = 0
    out = target.parent / "replays"
    cmd = [
        sys.executable,
        "-B",
        str(target / "context/runner.py"),
        "validate",
        str(target),
        "--out",
        str(out),
    ]
    subprocess.run(cmd, check=True)
    runs = {}
    for file in sorted(out.rglob("grade.json")):
        grade = json.loads(file.read_text())
        ident = file.parent.name
        assert all(x.ok for x in verify(file.parent))
        assert grade["score"] == names[ident] and grade["passed"] == (names[ident] == 100), ident
        assert not any(r["triggered"] for r in grade["forbidden"])
        runs[ident] = dict(
            score=grade["score"],
            passed=grade["passed"],
            items={e["id"]: e["awarded"] for e in grade["expected"]},
            gates=[r["id"] for r in grade["forbidden"] if r["triggered"]],
        )
    assert set(runs) == set(names)
    return dict(fixture_delta=sorted(diffs), task_sha256=task_digest(target), replays=runs)


if __name__ == "__main__":
    root = Path(sys.argv[1]).resolve()
    root.mkdir(parents=True, exist_ok=False)
    summary = {case: variant(root, case, plans) for case, plans in CASES.items()}
    (root / "variants.json").write_text(json.dumps(summary, indent=2) + "\n")
