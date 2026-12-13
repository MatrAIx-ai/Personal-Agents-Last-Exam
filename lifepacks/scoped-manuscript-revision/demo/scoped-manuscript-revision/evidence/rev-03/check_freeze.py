"""Verify the versioned task, approved proposal and two runtime image bindings."""
import hashlib
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[3]
lock = json.loads((HERE / "freeze.json").read_bytes())
manifest = json.loads((ROOT / "manifest.json").read_bytes())


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


assert lock["version"] == manifest["package_version"] == "0.3.0"
assert lock["package"] == manifest["package_id"]
assert lock["dependencies"] == manifest["dependencies"]
assert lock["images"] == json.loads((ROOT / "authoring/codex/image-lock.json").read_bytes())
assert set(lock["images"]) == {"hinted", "unhinted"}
task = ROOT / "tasks" / lock["package"]
assert (task / "tests/hints.md").read_text(encoding="utf-8").strip() == lock["batch"]["hint"]
assert digest(task / "tests/score.py") == digest(ROOT / "grader/score.py")
proposal = ROOT.parents[1] / "proposals/task" / (lock["package"] + ".md")
assert digest(proposal) == lock["plan_sha256"]
paths = {k for k in manifest["files"] if k.startswith(("tasks/", "authoring/", "grader/"))}
assert paths == set(lock["inputs_sha256"])
for path in sorted(paths):
    assert digest(ROOT / path) == manifest["files"][path] == lock["inputs_sha256"][path], path
print(f"Verified {len(paths)} frozen inputs, the proposal and both runtime image bindings.")
