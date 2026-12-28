"""Check both dated hints against the proposal and the three-session snapshots."""
import copy
import json
import lzma
import subprocess
import tempfile
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
TASK = ROOT / "tasks/scoped-manuscript-revision"
EV = ROOT / "demo/scoped-manuscript-revision/evidence/rev-04-hints"
PROPOSAL = ROOT.parents[1] / "proposals/task/scoped-manuscript-revision.md"


def extract(snapshot, reject=False):
    with tempfile.TemporaryDirectory() as directory:
        state = Path(directory) / "state.json"
        state.write_bytes(json.dumps(snapshot).encode())
        result = subprocess.run(["node", TASK / "tests/extract-state.cjs", state, directory],
                                capture_output=True, text=True)
        if reject:
            assert result.returncode != 0 and "Hint injection does not match scheme" in result.stderr
        else:
            assert result.returncode == 0, result.stderr


def check(hinted, ordinary):
    proposal = PROPOSAL.read_text(encoding="utf-8").split("### Hint\n", 1)[1].split("### Reference solution", 1)[0]
    hints = json.loads((TASK / "tests/expectations.json").read_bytes())["hints"]
    assert set(hints) == {"s2", "s3"}
    assert "September 18" not in hints["s2"] and "production records" not in hints["s2"]
    assert "September 18 production records" in hints["s3"]
    for sid, filename in (("s2", "hints-s2.md"), ("s3", "hints.md")):
        text = (TASK / "tests" / filename).read_text(encoding="utf-8").strip()
        assert text == hints[sid] and proposal.count(text) == 1
        assert any(line.startswith(f"- **Session {sid[1]} ") and line.endswith(text)
                   for line in proposal.splitlines())

    for run, enabled in ((ordinary, False), (hinted, True)):
        for sid in ("s1", "s2", "s3"):
            step = run[sid]
            state = step["artifacts/pale-state.json"]
            extract(state)
            instruction = step["agent/responses-trace.jsonl"][0]["instruction"]
            messages = state["chat"]["messages"]
            actual = [(m["session"], m["text"]) for m in messages if m["id"].endswith("-hint")]
            assert actual == [(s, h) for s, h in hints.items() if enabled and s <= sid]
            for name, hint in hints.items():
                assert instruction.count(hint) == int(enabled and name == sid)
            if sid != "s3":
                assert "September 18 production records" not in instruction
                assert not any("September 18 production records" in m["text"] for m in messages)
            if enabled and sid in hints:
                time = datetime.fromisoformat(state["session"]["at"])
                files = {r["id"]: r for r in state["apps"]["files"]["data"]["files"]}
                names = ["prior-export", "proof-p1", "proof-p2"]
                if sid == "s3":
                    names.extend(["review-cards-v2", "withdrawal-c", "rev04-manuscript"])
                else:
                    assert {"review-cards-v2", "withdrawal-c", "rev04-manuscript"}.isdisjoint(files)
                assert all(datetime.fromisoformat(files[key]["created_at"]) <= time for key in names)
                assert messages[0]["at"] == "2026-09-10T14:30:00-04:00"
                print(sid, state["session"]["at"], hints[sid])
    print("All six actual snapshots, agent instructions, proposal texts and release dates agree.")

    def probe(session, label, mutate):
        state = copy.deepcopy(hinted[session]["artifacts/pale-state.json"])
        rows = state["chat"]["messages"]
        mutate(rows)
        extract(state, reject=True)
        print("Rejected", label)

    def find(rows, sid):
        return next(m for m in rows if m["id"] == sid + "-hint")

    probe("s1", "premature delivery in session 1", lambda ms: ms.append(dict(
        id="s1-hint", session="s1", role="user", text=hints["s2"], at=ms[-1]["at"])))
    probe("s2", "old September 18 text in session 2", lambda ms: find(ms, "s2").update(text=hints["s3"]))
    probe("s2", "duplicate delivery", lambda ms: ms.append(find(ms, "s2")))
    probe("s2", "wrong time", lambda ms: find(ms, "s2").update(at="2026-09-16T08:54:00-04:00"))
    probe("s3", "missing second hint", lambda ms: ms.remove(find(ms, "s3")))
    probe("s3", "short hint repeated in session 3", lambda ms: find(ms, "s3").update(text=hints["s2"]))


if __name__ == "__main__":
    runs = json.loads(lzma.decompress((EV / "harbor.json.xz").read_bytes()))["responses"]
    check(runs["hinted"]["steps"], runs["allowed"]["steps"])
