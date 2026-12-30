"""Measure four live ordinary-user stages at each viewport from the browser traces."""
import json
from pathlib import Path
import subprocess
import sys

here = Path(__file__).resolve().parent
tool = here.parents[3] / "skills/env/skills/gui-layout-compare/scripts/layout_compare.py"
reference = json.loads((here / "reference/workflow.json").read_text())
assert reference["passed"]
screens = {s["name"]: s for s in reference["states"]}
for size in ("desktop", "mobile"):
    mobile = size == "mobile"
    folder = here / size
    trace = json.loads((folder / "trace.json").read_text())
    assert trace["passed"]
    steps = {s["stage"]: s for s in trace["steps"]}
    pairs = {
        "01-search": "01-search-mobile" if mobile else "01-search",
        "03-create": "02-create-mobile" if mobile else "02-create",
        "06-edit": "05-mobile-edit" if mobile else "05-edit",
        "08-cancel": "08-cancel-confirmation-mobile" if mobile else "08-cancel-confirmation",
    }
    original, candidate = {}, {}
    for stage, name in pairs.items():
        screen = screens[name]
        assert screen["viewport"] == trace["viewport"]
        left, right = screen["facts"], steps[stage]["layout"]
        assert left["facts_version"] == right["facts_version"] == 9
        original[stage] = dict(left, shot="../reference/" + left["shot"])
        candidate[stage] = dict(right, shot=stage + ".png")
    for file, data in [("reference", original), ("candidate", candidate)]:
        (folder / (file + ".json")).write_text(json.dumps(data, indent=2) + "\n")
    cmd = [sys.executable, str(tool), "reference.json", "candidate.json",
           "--title", "SpaceBook and LibreBooking · " + size]
    for output, flags in [("comparison.txt", []), ("result.json", ["--json", "--no-report"])]:
        with (folder / output).open("w") as f:
            subprocess.run(cmd + flags, check=True, cwd=folder, stdout=f)
    result = json.loads((folder / "result.json").read_text())
    print(size, result["status"], result["average"], {k:v["score"] for k,v in result["pages"].items()})
    assert result["pass"] and result["scored_pages"] == 4
