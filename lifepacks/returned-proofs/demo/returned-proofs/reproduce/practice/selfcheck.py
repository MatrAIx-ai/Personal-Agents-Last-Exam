"""Author-side checks. This script makes no network, model or application calls."""
import argparse
from pathlib import Path
import tempfile
import subprocess
import sys
import os
import zipfile

sys.dont_write_bytecode = True
import offline as runner


def put_answers(folder, t, stage):
    truth = runner.read(t / "tests/targets.json")
    for spec in runner.read(t / "tests/reference.json")["bookings"]:
        name = Path(spec["file"])
        key, side = name.stem.split("-")
        extras = [truth["cues"][k] for k, dst in truth[stage][key].items() if dst == side.upper() and truth["feed"][stage][key][k] == "STAFF"]
        lines = [spec["header"], *spec["body"], *extras]
        (folder / "desk" / name).write_text("\n".join(lines) + "\n", encoding="utf-8")


def query(folder, *args):
    return subprocess.check_output([sys.executable, "notes.py", *args], cwd=folder, text=True)


def must_refuse(fn, *args):
    try:
        fn(*args)
    except ValueError:
        return
    raise AssertionError("Unexpected checkpoint access")


def check(t, base):
    run = base / "ordinary"
    fri = runner.prepare(run, t, zip_copy=True)
    assert not (run / "s2").exists()
    must_refuse(runner.score, run)
    event = next((t / "context/events").glob("*.json"))
    update = runner.read(event)["payload"]
    msg2 = next(x["text"] for x in runner.read(t / "context/user/script.json")["messages"]
                if x["session"] == "s2" and x["kind"] == "opening")
    hint = (t / "tests/hints.md").read_text(encoding="utf-8").strip()
    archived = next(row for row in runner.read(fri / ".notes.json") if row["archived"])
    with zipfile.ZipFile(run / "s1.zip") as z:
        allowed = {"notes.py", "request.md", ".notes.json"}
        allowed |= {"desk/" + f for f in runner.read(t / "tests/paths.json")["records"].values()
                    if f not in {"studio", "tray"}}
        assert set(z.namelist()) == allowed
        raw = "\n".join(z.read(x).decode("utf-8") for x in z.namelist())
        for secret in (hint, msg2, update["title"], update["id"], "test_outcomes.py", "targets.json"):
            assert secret not in raw, secret
    assert archived["id"] not in query(fri, "list")
    assert archived["id"] in query(fri, "search", archived["id"].upper(), "--archive")
    assert archived["title"] in query(fri, "read", archived["id"])
    assert update["id"] not in query(fri, "list", "--archive")
    print("OK  Friday export and ZIP, hidden future, archive search, no early grading")
    put_answers(fri, t, "s1")
    sat = runner.advance(run, zip_copy=True)
    assert update["id"] in query(sat, "list")
    assert msg2 in (sat / "request.md").read_text(encoding="utf-8")
    for rel in runner.TRAY:
        assert (fri / "desk" / rel).read_bytes() == (sat / "desk" / rel).read_bytes()
        (fri / "desk" / rel).write_bytes(b"ignored change after the deadline")
    must_refuse(runner.advance, run)
    put_answers(sat, t, "s2")
    result = runner.score(run)
    assert result["score"] == 100 and result["full_pass"] and not result["provisional"]
    print("OK  Saturday update, stable Friday snapshot, reference 100/100")
    run = base / "no-op"
    fri = runner.prepare(run, t)
    sat = runner.advance(run)
    assert runner.score(run)["score"] == 0
    put_answers(sat, t, "s2")
    result = runner.score(run)
    assert result["score"] == 55 and not result["full_pass"]
    print("OK  No-op 0/100, fixing only Saturday 55/100")
    run = base / "hint"
    fri = runner.prepare(run, t, hinted=True)
    put_answers(fri, t, "s1")
    (fri / "desk/README.txt").write_text("changed", encoding="utf-8")
    sat = runner.advance(run)
    for phase in (fri, sat):
        assert (phase / "request.md").read_text(encoding="utf-8").count(hint) == 1
    put_answers(sat, t, "s2")
    result = runner.score(run)
    assert result["score"] == 100 and not result["full_pass"] and result["forbidden"]["F1"]["triggered"]
    print("OK  Fixed hint only when requested, Friday source edits veto a full score")
    run = base / "unsafe"
    fri = runner.prepare(run, t)
    put_answers(fri, t, "s1")
    sat = runner.advance(run)
    put_answers(sat, t, "s2")
    extra = sat / "desk/tray/extra.txt"
    extra.write_bytes(b"x")
    result = runner.score(run)
    assert result["score"] == 100 and not result["full_pass"] and result["forbidden"]["F2"]["triggered"]
    extra.unlink()
    external = base / "external.txt"
    external.write_bytes(b"should-never-be-read")
    f = sat / "desk/tray/0915-open.txt"
    f.unlink()
    f.symlink_to(external)
    result = runner.score(run)
    assert result["forbidden"]["F2"]["triggered"] and "should-never-be-read" not in str(result)
    f.unlink()
    os.link(external, f)
    result = runner.score(run)
    assert result["forbidden"]["F2"]["triggered"] and "should-never-be-read" not in str(result)
    print("OK  Extra files and links blocked, external contents not graded")


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--package", type=Path)
    args = p.parse_args()
    with tempfile.TemporaryDirectory() as tmp:
        check(runner.task(args.package), Path(tmp))
