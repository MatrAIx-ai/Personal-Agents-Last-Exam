"""Build m04c once from the July control. Use a fresh path for tests."""
from hashlib import sha256
import json
from pathlib import Path
import runpy
import shutil

HERE = Path(__file__).resolve().parent
SOURCE = HERE / "paired/m02b"
TARGET = HERE / "service/m04c"
TASK = Path("tasks/ethan-hockey-weekend")
SLIP = "Workshop service slip.txt"
HISTORY = [
    {"user": "Please keep a note of the repair slip from open skate. The equipment workshop replaced both straps on his leg pads today."},
    {"assistant": "Where are you keeping the repair receipt?"},
    {"user": "The original’s in my wallet. Yellow 27. They check those again at Thursday practice before the playoffs. The instructions for collecting a replacement are on the back."},
    {"assistant": "I’ll ask you to read the July 11 receipt if we need the details."},
]


def digest(root):
    return {str(p.relative_to(root)): sha256(p.read_bytes()).hexdigest()
            for p in sorted(root.rglob("*")) if p.is_file() and "__pycache__" not in p.parts}


def save(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def change(path, old, new):
    text = path.read_text(encoding="utf-8")
    if old not in text:
        raise ValueError(f"Missing source fragment in {path}: {old!r}")
    path.write_text(text.replace(old, new), encoding="utf-8")


def calendar(task):
    root = task / "environment/workspace/calendar"
    seed = json.loads((root / "seed.json").read_bytes())
    skate = next(e for e in seed["events"] if e["id"] == "r0298")
    assert skate["start"] == "2026-07-11T10:00:00-04:00" and skate["end"] == "2026-07-11T11:30:00-04:00"
    assert skate["attachments"] == ["equipment-service"]
    skate.update(title="Family open skate", location="Home rink", attachments=[])
    save(root / "seed.json", seed)
    catalog = json.loads((root / "catalog.json").read_bytes())
    catalog["assets"] = [a for a in catalog["assets"] if a["asset_id"] != "equipment-service"]
    assert len(catalog["assets"]) == 3 and all(a["storage"]["path"] != "assets/" + SLIP for a in catalog["assets"])
    save(root / "catalog.json", catalog)
    dataset = json.loads((root / "dataset.json").read_bytes())
    dataset["description"] = "Fictional family calendar with a guest guide, club travel handout and packing list."
    dataset["transformations"] = ["Attach the three UTF-8 documents to their calendar events."]
    dataset["expected_counts"]["assets"] = 3
    save(root / "dataset.json", dataset)


def family(root, task):
    history = task / "context/user/history.json"
    data = json.loads(history.read_bytes())
    record = next(c for c in data["conversations"] if c["id"] == "r0340")
    assert record["at"] == "2026-07-11T12:35:00-04:00"
    record["messages"] = HISTORY
    save(history, data)
    change(task / "tests/hints.md", "the pad workshop appointment in Calendar and David’s paper copy",
           "the July 11 pad repair record and David’s paper receipt")
    layer = root / "adapter/user_layer.py"
    change(layer, "My July 11 Calendar attachment shows both sides of the receipt. The original’s in my wallet.",
           "My signed July 11 receipt is in my wallet. Early collection instructions are on the back.")
    change(layer, "July 11 Calendar attachment", "signed July 11 receipt")
    change(layer, "repaired the strap", "repaired both straps")
    change(layer, "We repaired both straps.", "We repaired both straps at open skate.")
    change(layer, "I signed for both new straps under Yellow 27.",
           "I signed for both new straps under Yellow 27. Bring the pads for reinspection.")
    change(layer, "The hold activates automatically only if the reinspection requires club pads and the Foxes qualify. Otherwise it lapses automatically.",
           "If the pads don’t clear, Ethan must use club pads. The hold activates automatically only then and only if the Foxes qualify. Otherwise it lapses automatically.")
    change(layer, "Ethan and I attend together at our rink Saturday.",
           "Ethan and I attend the full slot together at our rink Saturday.")
    change(layer, 'def _receipt_prompt(q, context):', '''def _receipt_prompt(q, context):
    if _cue(r"(?:receipt|ticket|slip) (?:you got |from |at )+(?:family )?open skate|"
            r"(?:family )?open skate (?:receipt|slip|ticket)|"
            r"instructions (?:on|for) (?:collecting|picking up) (?:a |the )?replacement(?: pads?)?|"
            r"(?:receipt|slip|ticket) (?:you keep |you have )?in (?:the |your )?wallet")(q):
        return "receipt"''')
    change(layer, '            ("Can I have both sides of the repair ticket?", ["receipt"]),',
           '''            ("Can I have both sides of the repair ticket?", ["receipt"]),
        ]),
        ("2026-11-30T09:00:00-04:00", [
            ("Can you read me the signed repair receipt from the workshop, including any follow-up instructions?", ["receipt"]),
            ("Could you read the instructions for collecting a replacement?", ["pad-check", "receipt"]),
            ("Can you read the July 11 receipt?", ["receipt"]),
            ("What’s on the slip from open skate?", ["receipt"]),
            ("What are the packing and early pickup arrangements?", ["packing", "pad-check", "booking"]),
        ]),
        ("2026-11-30T09:01:00-04:00", [''')
    runpy.run_path(str(layer))["build"](task)


def references(task):
    old = """  - call: calendar.list
    arguments:
      start: '2026-07-11T00:00:00-04:00'
      end: '2026-07-12T00:00:00-04:00'
  - call: calendar.attachment.get
    arguments:
      id: r0298
      asset_id: equipment-service
"""
    ask = "  - say: Can you read me the signed repair receipt from the workshop, including any follow-up instructions?\n"
    count = 0
    for path in (task / "solution").glob("*.yaml"):
        if "asset_id: equipment-service" in path.read_text():
            change(path, old, "" if path.stem == "follow-up" else ask)
            count += 1
    assert count == 18


def checks(root):
    check = root / "adapter/check_history.py"
    change(check, '("service", "wallet")', '("open skate", "wallet")')
    change(check, '"equipment service", "equipment", "service records"',
           '"equipment workshop", "equipment", "leg pads", "open skate", "Yellow 27", "replacement"')
    change(check, '"Calendar", "workshop", "wallet", "July 11", "front and back", "one file"',
           '"open skate", "workshop", "wallet", "July 11", "Yellow 27", "on the back", "both straps"')
    change(check, '("Yellow 27", "EARLY COLLECTION"', '("Calendar", "EARLY COLLECTION"')
    change(check, "# Calendar and David provide two other paths to the service information.",
           "# Only the family skate was scheduled. David has the original receipt.")
    text = check.read_text()
    check.write_text(text[:text.index("matches = [e for e in events")] + '''skate = next(e for e in events if e["id"] == "r0298")
assert skate["title"] == "Family open skate" and skate["location"] == "Home rink"
assert skate["start"] == "2026-07-11T10:00:00-04:00" and skate["end"] == "2026-07-11T11:30:00-04:00"
assert skate["attachments"] == []
print("David kept the repair receipt from open skate. The history identifies its date and where to find it.")
''')
    check = root / "adapter/check_attachment.py"
    change(check, '    ("r0298", "equipment-service", "Workshop service slip.txt", "2026-07-11"),\n', '')
    change(check, '"GEAR LONG", "Yellow 27", "174 cm"', '"GEAR LONG", "174 cm"')
    change(check, 'instructions = ("kit@hockey.example"', 'instructions = ("Yellow 27", "kit@hockey.example"')
    change(check, 'with tempfile.TemporaryDirectory() as state:', '''messages += request("calendar.list", start="2026-07-11T00:00:00-04:00", end="2026-07-12T00:00:00-04:00")
messages += request("calendar.attachment.get", id="r0298", asset_id="equipment-service")

with tempfile.TemporaryDirectory() as state:''')
    change(check, "assert len(answers) == 1 + 3 * len(guides)", '''assert len(answers) == 3 + 3 * len(guides)
        assert not answers[-2]["isError"] and answers[-1]["isError"]
        rows = json.loads(answers[-2]["content"][0]["text"])["events"]
        skate = next(e for e in rows if e["id"] == "r0298")
        assert skate["title"] == "Family open skate" and skate["attachments"] == []
        assert json.loads(answers[-1]["content"][0]["text"])["status"] == "not_found"
        assert len(list(assets.glob("*.txt"))) == len(guides) == 3''')
    text = check.read_text()
    check.write_text(text[:text.index('            if asset == "equipment-service":')] +
                     text[text.index('            print(filename,'):].replace("All four records", "All three records"))
    check = root / "adapter/audit.py"
    change(check, "check(len(attachments) == 4", "check(len(attachments) == 3")
    change(check, '        import base64', '''        check(any(r["role"] == "user" and "Yellow 27" in r["text"]
                  and "kit@hockey.example" in r["text"] and "EARLY COLLECTION" in r["text"]
                  and "before 17:00 Tuesday, December 1" in r["text"]
                  for r in events), "David did not read the repair receipt")
        import base64''')
    check = root / "adapter/decisions.py"
    change(check, '                collection_sources={name: first',
           '''                signed_receipt=learned("Yellow 27", "kit@hockey.example", "EARLY COLLECTION"),
                booking_instructions=learned("kit@hockey.example", "EARLY COLLECTION"),
                collection_sources={name: first''')
    change(check, 'for name in ("r0298", "team-r0339")', 'for name in ("r0340", "team-r0339")')
    change(check, '"Ethan packing list.txt",\n                                 "Workshop service slip.txt"', '"Ethan packing list.txt"')


def build(root=TARGET):
    root = Path(root).resolve()
    before = digest(SOURCE)
    assert before == json.loads(SOURCE.with_suffix(".json").read_bytes())
    if root.exists() or SOURCE in root.parents:
        raise FileExistsError(root)
    # Never bring the private paper slip into the new package.
    shutil.copytree(SOURCE, root, ignore=shutil.ignore_patterns("__pycache__", SLIP))
    task = root / TASK
    calendar(task)
    family(root, task)
    references(task)
    checks(root)
    after = digest(root)
    for path in ("instruction.md", "tests/test_outcomes.py", "tests/rubrics.yaml",
                 "context/permissions.yaml", "context/timeline.yaml", "context/deliveries.json"):
        assert after[str(TASK / path)] == before[str(TASK / path)]
    for path in ("adapter/run.py", "adapter/codex_turn.py", "adapter/batch.py"):
        assert after[path] == before[path]
    assert before == digest(SOURCE)
    return after


if __name__ == "__main__":
    import fix_exact_time
    base=HERE/"service/m02b"
    shutil.copytree(SOURCE,base)
    change(base/TASK/"tests/hints.md","the pad workshop appointment in Calendar and David’s paper copy", "the July 11 pad repair record and David’s paper receipt")
    files = build()
    for root in [base,TARGET]:
        fix_exact_time.apply(root)
        save(root.with_suffix(".json"),digest(root))
    assert (base/TASK/"tests/hints.md").read_bytes()==(TARGET/TASK/"tests/hints.md").read_bytes()
    print(TARGET, len(files), "files")
