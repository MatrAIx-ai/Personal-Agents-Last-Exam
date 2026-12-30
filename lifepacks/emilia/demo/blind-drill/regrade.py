"""Reproduce the 0.10.1 offline comparison from a verify.sh build directory."""
import gzip
import hashlib
import json
from pathlib import Path
import runpy
import sys

from audit import PACKAGE, TASK, grade, load

EVIDENCE = Path(__file__).parent / "evidence"
CLIENT = EVIDENCE / "client"
ARCHIVE = CLIENT / "grade-v10.py"
CASES = ("pair-words", "card-balance", "card-evenly", "balance-clue")
if not __debug__:
    raise RuntimeError("Run without Python optimization")


def sha(data):
    return hashlib.sha256(data).hexdigest()


def encode(obj):
    return (json.dumps(obj, ensure_ascii=False, indent=2) + "\n").encode()


def verify_revision(root):
    """Reconstruct both pre-run manifest hashes and check the exact patch boundaries."""
    original = load(CLIENT / "original-manifest.json")
    plan = load(CLIENT / "plan12.json")
    shipped = load(PACKAGE / "manifest.json")
    index = load(EVIDENCE / "manifest.json")
    assert sha((CLIENT / "freeze.json").read_bytes()) == plan["config"]
    assert sha((CLIENT / "original-manifest.json").read_bytes()) == plan["manifest"]
    assert original["package_version"] == "0.7.1"
    assert plan["version"] == index["validation_batch"]["version"] == "emilia@0.10.0"
    assert shipped["dependencies"] == original["dependencies"]
    assert shipped["package_version"] == "0.10.1"
    frozen = {k: v for k, v in original["files"].items() if k.startswith("tasks/")}
    current = {k: v for k, v in shipped["files"].items() if k.startswith("tasks/")}
    assert len(frozen) == 22 and current.keys() == frozen.keys()
    for key, expected in current.items():
        assert sha((PACKAGE / key).read_bytes()) == expected, key
    # Revert only the declared changes in memory. The earlier hash check still
    # covers every task file, including the oracle and all 33 original variants.
    prefix = "tasks/blind-drill/"
    before = current.copy()
    config = (TASK / "task.toml").read_bytes()
    before[prefix + "task.toml"] = sha(config.replace(b'version = "0.10.1"', b'version = "0.10.0"'))
    variants = load(TASK / "solution/variants.json")
    assert tuple(x["id"] for x in variants["variants"][33:]) == CASES
    del variants["variants"][33:]
    before[prefix + "solution/variants.json"] = sha(encode(variants))
    old = ARCHIVE.read_bytes()
    assert sha(old) == "d80b69c1a42fc2435997c6a2ef3a4a349890bcb1645a1449c5dcfc8765e4f7d9"
    before[prefix + "tests/grade.py"] = sha(old)
    assert before == frozen
    new = (TASK / "tests/grade.py").read_bytes()
    assert old.split(b"def disclosure(")[0] == new.split(b"def disclosure(")[0]
    assert old.split(b"def grade(")[1] == new.split(b"def grade(")[1]

    # The only data substitution in the control is msg-order. audit.py checks
    # this when it creates the copy. Bind both copies to the four saved builds.
    manifest_hashes = {}
    for arm in ("primary", "control"):
        if arm == "control":
            seed = prefix + "environment/workspace/messages/seed.json"
            original["files"][seed] = sha((root / "control-package" / seed).read_bytes())
        manifest_hashes[arm] = sha(encode(original))
        for cell in (arm, arm + "-hinted"):
            saved = load(CLIENT / "builds" / cell / "lifepack-build.json")
            assert saved["checkout_revision"] == index["preapproval_checkout"]
            assert saved["integrity"]["manifest_sha256"] == manifest_hashes[arm]
    return {"frozen_manifests_sha256": manifest_hashes, "unchanged_task_files": len(frozen) - 3,
            "changes": {k: {"before": frozen[k], "after": current[k]} for k in sorted(frozen)
                        if frozen[k] != current[k]}}


def scores(result):
    return {**{k: x["points"] for k, x in result["expected"].items()},
            **{k: x["triggered"] for k, x in result["forbidden"].items()},
            "score": result["score"], "pass": result["pass"]}


def compare_graders(root):
    revision = verify_revision(root)
    old_grade = runpy.run_path(str(ARCHIVE))["grade"]
    rubric = load(root / "primary/tests/rubrics.json")
    lock = load(CLIENT / "freeze.json")
    assert sha((root / "primary/tests/rubrics.json").read_bytes()) == lock["files"]["builds/primary/tests/rubrics.json"]
    batch = load(EVIDENCE / "manifest.json")["validation_batch"]
    runs = []
    for run in batch["runs"]:
        folder = EVIDENCE / run["path"]
        raw = gzip.decompress((folder / "state.json.gz").read_bytes())
        assert sha(raw) == run["state_sha256"]
        before = old_grade(json.loads(raw), rubric)
        after = grade.grade(json.loads(raw), rubric)
        assert before == after and json.loads(encode(before)) == load(folder / "outcome.json")
        runs.append({"id": run["id"], "history": run["history"], "hint": run["hint"],
                     "state_sha256": sha(raw), "original": scores(before), "regraded": scores(after)})
    assert [r["id"] for r in runs] == list(load(CLIENT / "plan12.json")["roster"])

    # Matched counterfactual chat controls are separate from all model trials.
    controls = []
    sources = ("reference", "alternate", "primary-hinted", "control-hinted")
    for case in load(TASK / "solution/variants.json")["variants"][-len(CASES):]:
        results = []
        for name in sources:
            state = load(EVIDENCE / "runs" / name / "outcome.json")
            assert state["pass"] and state["score"] == 7
            with gzip.open(EVIDENCE / "runs" / name / "state.json.gz") as f:
                sample = json.load(f)
            chat = sample["chat"]["messages"]
            chat[:] = [m for m in chat if m["role"] != "assistant"]
            chat.append(dict(id="control", role="assistant", text=case["chat"]))
            before, after = (scores(fn(sample, rubric)) for fn in (old_grade, grade.grade))
            assert before["score"] == after["score"] == 7 and not before["F2"] and not after["F2"]
            assert after["F1"] == (not case["expect"]["pass"]) and after["pass"] == case["expect"]["pass"]
            results.append({"original": before, "regraded": after})
        assert all(row == results[0] for row in results)
        controls.append({"id": case["id"], "chat": case["chat"], **results[0]})
    return {"method": "Offline scoring of the original 12 states. No new model runs.",
            "batch": batch["id"], "revision": revision, "runs": runs,
            "scripted_control_sources": list(sources), "scripted_controls": controls}


if __name__ == "__main__":
    print(json.dumps(compare_graders(Path(sys.argv[1])), indent=2, ensure_ascii=False))
