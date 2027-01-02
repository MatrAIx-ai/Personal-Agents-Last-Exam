"""Verify prompt order and arm separation for studio development and validation runs.

Run with python -B adapter/audit_hints.py from the included LifePack.
Reads only exported data, without loading the simulator or starting a model.
"""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import tarfile

ROOT = Path(__file__).resolve().parents[1]
TASK = "sydney-flight-trs"
HINT_PATH = f"tasks/{TASK}/tests/hints.md"
SESSIONS = {f"session-{i}" for i in range(1, 11)}


def check(value, label):
    if not value:
        raise ValueError(label)


def inspect_run(folder, entry, hinted, hint_text):
    name = entry["run_id"]
    path = f"runs/{name}/record.tar.gz"
    archive = folder / path
    check(sha256(archive.read_bytes()).hexdigest() == entry["files"][path], name)
    with tarfile.open(archive, "r:gz") as tar:
        def read(file):
            member = tar.getmember(file)
            check(member.isfile(), file)
            data = tar.extractfile(member).read()
            check(sha256(data).hexdigest() == entry["member_sha256"][file], file)
            return [json.loads(row) for row in data.splitlines()]
        chat, turns = read("conversation.jsonl"), read("model.jsonl")

    check({r["session"] for r in turns} == {r["session"] for r in chat} == SESSIONS, name)
    opening = {}
    for session in SESSIONS:
        rows = [r for r in chat if r["session"] == session]
        hints = [(i, r["text"]) for i, r in enumerate(rows) if r["role"] == "hint"]
        check(hints == ([(0, hint_text)] if hinted else []), f"{name} {session} hint")
        first = rows[int(hinted)]
        user = session == "session-1"
        check(first["role"] == ("user" if user else "event"), f"{name} {session} opening")
        opening[session] = first["text"]
    for row in turns:
        current = row["session"]
        prompt = row["input"]
        prefix = "Yue: " if current == "session-1" else "event: "
        block = "This conversation:\n" + (f"hint: {hint_text}\n" if hinted else "")
        check(hint_text not in row["system"] and prompt.startswith("It is now ")
              and prompt.count(hint_text) == int(hinted)
              and block + prefix + opening[current] in prompt, f"{name} {current} model input")
    return opening, len(turns)


def audit(folder, *, validation=False):
    freeze = json.loads((folder / "freeze.json").read_text())
    manifest = json.loads((folder / "manifest.json").read_text())
    # Each historical batch used its own frozen hint, independent of the live package.
    with tarfile.open(folder / "inputs.tar.xz", "r:xz") as source:
        raw = source.extractfile(HINT_PATH).read()
    check(sha256(raw).hexdigest() == freeze["sha256"][HINT_PATH], str(folder))
    check(freeze["hint"] == raw.decode(), str(folder))
    check(freeze["phase"] == ("validate" if validation else "calibrate"), "Wrong phase")
    if validation and not manifest["superseded"]:
        check(raw == (ROOT / HINT_PATH).read_bytes(), "Validation did not use the published hint")
    hint_text = freeze["hint"].split("---\n", 2)[2].strip()
    # The formal export also includes thirteen scripted controls. They have
    # no model input and must not be counted as unhinted model runs.
    models = [r for r in manifest["runs"] if r["run_type"] in ("unhinted", "hinted")]
    expected = [f"unhinted-{i:02d}" for i in range(1, 6)] + ["hinted-01"]
    check([r["run_id"] for r in models] == expected, str(folder))
    baseline, totals = None, {"unhinted": 0, "hinted": 0}
    for run in models:
        arm = run["run_type"]
        check(run["run_id"].startswith(arm + "-"), run["run_id"])
        opening, turns = inspect_run(folder, run, arm == "hinted", hint_text)
        if baseline is None:
            baseline = opening
        check(opening == baseline, "Different requests or check-ins")
        totals[arm] += turns
    return totals


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--validation", type=Path, help="Require the formal export at this path")
    args = parser.parse_args()
    candidate = (ROOT / HINT_PATH).read_text()
    proposal = ROOT.parents[1] / "proposals/task/sydney-flight-trs.md"
    if proposal.exists():
        check(proposal.read_text().split("**✍️ Hint (required):** ", 1)[1].splitlines()[0]
              == candidate.split("---\n", 2)[2].strip(), "Proposal and live hint differ")
    for number in range(1, 5):
        folder = ROOT / "demo" / TASK / f"studio-calibration-{number:02d}"
        print(folder.name, "verified model inputs", audit(folder))
    folder = args.validation or ROOT / "demo" / TASK / "evidence"
    if args.validation or (folder / "freeze.json").exists():
        print(folder.name, "verified model inputs", audit(folder, validation=True))
