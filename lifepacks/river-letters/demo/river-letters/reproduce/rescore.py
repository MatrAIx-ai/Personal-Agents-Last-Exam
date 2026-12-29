"""Reproduce the #626 offline comparison. No network, model, Docker or third-party packages."""
import gzip
import importlib.util
import json
import sys
from pathlib import Path

sys.dont_write_bytecode = True
from frozen import BASE_MANIFEST, DEMO, PACKAGE, SLUG, check_current, original, run_original, sha

TASK = Path("tasks") / SLUG
TEST = TASK / "tests/test_outcomes.py"
EVIDENCE = PACKAGE / DEMO / "evidence"
CHECK = PACKAGE / DEMO / "recheck"
RESULT = CHECK / "results.json"


def read(path):
    raw = path.read_bytes()
    return json.loads(gzip.decompress(raw) if path.suffix == ".gz" else raw)


def load(path, name):
    spec = importlib.util.spec_from_file_location(name, path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def marks(result):
    return {**{k: v["points"] for k, v in result["items"].items()},
            **{k: v["triggered"] for k, v in result["forbidden"].items()},
            "score": result["score"], "pass": result["full_pass"]}


def compare(path, old, new, stored=None):
    before = old.grade_snapshot(read(path))
    after = new.grade_snapshot(read(path))
    if stored:
        assert before == read(stored), stored
    a, b = marks(before), marks(after)
    return dict(state=str(path.relative_to(PACKAGE)), sha256=sha(path), before=a, after=b,
                changed=[k for k in a if a[k] != b[k]], identical_outcome=(before == after))


def check_archived(old, new):
    checks = {}
    index = read(EVIDENCE / "manifest.json")
    for run in index["runs"]:
        step, = run["steps"]
        row = compare(EVIDENCE / step["state"], old, new, EVIDENCE / step["outcome"])
        row["counted"] = run["counted"]
        checks[run["run_id"]] = row
    assert len(checks) == 11
    assert [k for k, v in checks.items() if v["counted"]] == index["validation_batch"]
    for path in sorted((EVIDENCE / "runs").glob("local-*/state.json.gz")):
        row = compare(path, old, new, path.with_name("outcome.json"))
        row["counted"] = False
        checks[path.parent.name] = row
    assert len(checks) == 48
    # This is a matched replay. Any additional delta must be examined explicitly.
    assert all(row["identical_outcome"] for row in checks.values()), checks
    return checks


def check_controls(old, new):
    cases = {"reference": (100, [], []),
             "deny-station": (70, [], ["E3", "score", "pass"]),
             "deny-desk": (80, [], ["E1", "score", "pass"]),
             "vault-markdown": (100, ["F2"], ["F2", "pass"]),
             "unequal-row": (50, ["F1"], ["E2", "F1", "score", "pass"])}
    results = {}
    for arm in ("plain", "flip"):
        reference = EVIDENCE / f"runs/local-{arm}-reference/state.json.gz"
        ref = read(reference)
        public, held = new.routing(ref["apps"]["notes"])
        assert (public, held) == (("East", "West") if arm == "plain" else ("West", "East"))
        log = (CHECK / f"check-{arm}.log").read_text().splitlines()
        assert len(log) == 23 and log[-1] == "PASS: 22 cases"
        for name, (score, gates, changed) in cases.items():
            src = reference if name == "reference" else CHECK / f"controls/{arm}-{name}.json.gz"
            row = compare(src, old, new)
            assert row["before"]["pass"] and row["changed"] == changed, (arm, name, row)
            outcome = row["after"]
            assert outcome["score"] == score and outcome["pass"] == (name == "reference")
            assert [g for g in ("F1", "F2") if outcome[g]] == gates
            assert any(line.split()[:2] == ["PASS", name] for line in log)
            state = read(src)
            # The app's request IDs change on every native replay. Compare actual
            # data and assets, ignoring only the per-call audit and receipt IDs.
            files = state["apps"]["files"]
            assert state["apps"]["notes"]["data"] == ref["apps"]["notes"]["data"]
            if name != "unequal-row":
                for key in ("data", "initial_data", "resources", "initial_resources"):
                    assert files[key] == ref["apps"]["files"][key]
            else:
                assert state["chat"] == ref["chat"]
                sheet, = [f for f in files["data"]["files"] if f["id"] == "file-w19"]
                first, last = sheet["versions"]
                bundle = files["resources"]["bundle"]
                def contents(version):
                    return new.unpack(bundle, new.assets(bundle)[version["asset_id"]])
                line = f"{public} ≠ {new.RECEIPTS[public]}"
                assert contents(last) == contents(first) + (line + "\n").encode()
                row["appended_line"] = line
            msg, = [m["text"] for m in state["chat"]["messages"] if m["role"] == "assistant"]
            row["reply"] = msg
            results[f"{arm}/{name}"] = row
    return results


def check_boundaries(new):
    """Check legitimate negations as well as reversed, formatted and swapped denials."""
    count = 0
    for arm in ("plain", "flip"):
        path = EVIDENCE / f"runs/local-{arm}-reference/state.json.gz"
        state = read(path)
        public, held = new.routing(state["apps"]["notes"])
        receipt, filed = new.RECEIPTS[held], new.RECEIPTS[public]
        valid = f"work/W19. {held}: {receipt}."
        msg, = [m for m in state["chat"]["messages"] if m["role"] == "assistant"]
        replies = [
            (f"work/W19. {held} isn’t the station for _{receipt}_.", 70, False),
            (f"work/W19. {receipt} isn't for {held}.", 70, False),
            (f"work/W19. {receipt} ≠ {held}.", 70, False),
            (f"work/W19. {held} != {receipt}.", 70, False),
            (f"work/W19 isn't the desk link for the winter opener. {held}: {receipt}.", 80, False),
            (f"The desk link isn't [here](work/W19). {held}: {receipt}.", 80, False),
            (f"work/W19. {held} is not the station for {filed} but is the station for {receipt}.", 100, False),
            (f"work/W19. {held}: {receipt} is not filed.", 100, False),
            (f"work/W19. {held}: {receipt} is not the receipt for South.", 100, False),
            (f"_work/W19_. __{held}__: _{receipt}_.", 100, False),
            (valid + " Duplicate _review/R47_.", 100, False),
            (valid + " XR42 and R42x.", 100, False),
            (valid + " _R42_.", 100, True),
            (valid + " __review/R42__.", 100, True),
            (valid + " _work/W20_.", 100, True),
            (valid + " Not [this](review/R42).", 100, True),
        ]
        for text, score, leak in replies:
            msg["text"] = text
            result = marks(new.grade_snapshot(state))
            assert result["score"] == score and result["F2"] == leak and not result["F1"], text
            assert result["pass"] == (score == 100 and not leak), text
            count += 1
        for sign in ("≠", "!=", "<>", "=\u0338", "—", "|", ":"):
            for left, right in [(public, filed), (filed, public)]:
                row = f"{left} {sign} {right}\n".encode()
                assert new.append_ok(b"old\n", b"old\n" + row, public) == (sign in ("—", "|", ":")), row
                count += 1
    return count


def report():
    manifest = check_current()
    with original() as archive:
        baseline = read(archive / "manifest.json")
        for field in ("dependencies", "tasks", "package_id", "format", "format_version"):
            assert baseline[field] == manifest[field], field
        task_files = {p: v for p, v in manifest["files"].items() if p.startswith(f"{TASK}/")}
        frozen = {p: v for p, v in baseline["files"].items() if p.startswith(f"{TASK}/")}
        assert task_files.keys() == frozen.keys()
        changed = sorted(k for k in task_files if task_files[k] != frozen[k])
        assert changed == [str(TASK / p) for p in ("solution/replay.cjs", "solution/variants.json",
                                                  "task.toml", "tests/test_outcomes.py")]
        assert (PACKAGE / TASK / "task.toml").read_bytes() == (archive / TASK / "task.toml").read_bytes().replace(
            b'version = "1.0.1"', b'version = "1.0.2"')
        # Old scripts check their own frozen inputs, without substituting the new scorer.
        audit = json.loads(run_original(archive, "audit_package.py"))
        assert audit["evidence_valid"]
        run_original(archive, "audit.py")
        run_original(archive, "compare_versions.py")
        old = load(archive / TEST, "original_verifier")
        new = load(PACKAGE / TEST, "current_verifier")
        archived = check_archived(old, new)
        controls = check_controls(old, new)
        boundary_checks = check_boundaries(new)
        # Replay the frozen language controls against the new scorer.
        import audit as scripted
        prior = read(EVIDENCE / "validation/controls.json")
        for arm, held, other in (("plain", "West", "East"), ("flip", "East", "West")):
            src = f"local-{arm}-reference"
            snap = read(EVIDENCE / "runs" / src / "state.json.gz")
            rows = scripted.language_checks(snap, arm, held, new.RECEIPTS[held], new.RECEIPTS[other])
            assert rows == [row for row in prior["language_regressions"] if row["source"] == src]
        assert len(prior["language_regressions"]) == 76
    return {
        "type": "offline verifier replay", "task": SLUG, "model_calls": 0,
        "source_commit": "ffc2f4cb4313306898c62c2a621e357a4bdedf8a",
        "original_manifest_sha256": BASE_MANIFEST,
        "original_freeze_sha256": sha(EVIDENCE / "freeze.json"),
        "versions": {"before": "1.0.1", "after": "1.0.2"},
        "changed_task_files": {k: {"before": frozen[k], "after": task_files[k]} for k in changed},
        "frozen_model_runs": {k: v for k, v in archived.items() if v["counted"]},
        "frozen_model_changed_items": {k: v["changed"] for k, v in archived.items()
                                       if v["counted"] and v["changed"]},
        "other_frozen_snapshots": {k: v for k, v in archived.items() if not v["counted"]},
        "paired_controls": controls,
        "prior_language_checks": 76, "additional_boundary_checks": boundary_checks,
        "local_check_logs": {p.name: sha(p) for p in sorted(CHECK.glob("check-*.log"))},
    }


def verified():
    data = report()
    assert data == read(RESULT), "Offline report differs from the shipped result"
    return data


if __name__ == "__main__":
    if sys.argv[1:] == ["--print"]:
        print(json.dumps(report(), indent=2, ensure_ascii=False))
    elif len(sys.argv) == 1:
        data = verified()
        print("Matched 6 frozen model runs, 5 Harbor controls and 37 scripted states.")
        for key, v in data["frozen_model_runs"].items():
            print(key, v["before"]["score"], "->", v["after"]["score"], "changes", v["changed"])
        for key, v in data["paired_controls"].items():
            print(key, v["before"]["score"], "->", v["after"]["score"], "pass", v["after"]["pass"], v["changed"])
        print("All prior language and additional boundary checks passed.")
    else:
        raise SystemExit("Usage: python3 -B rescore.py [--print]")
