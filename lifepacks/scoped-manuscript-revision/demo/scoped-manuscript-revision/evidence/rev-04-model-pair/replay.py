"""Use an isolated, offline verifier container. Never contacts a provider."""
import hashlib
import json
import lzma
import os
from pathlib import Path
import subprocess
import sys
import tempfile

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[3]
TESTS = ROOT / "tasks/scoped-manuscript-revision/tests"


def read(path):
    return json.loads(path.read_bytes())


def check_figure(base, state, env):
    sys.path.insert(0, str(TESTS))
    import editions
    original = TESTS / "trusted/rev-04"
    proof, msg = editions.compile_tex(original, "clean.tex", base)
    assert msg == "ok", msg
    baseline = editions.extract(proof).plot
    unpacked = base / "unpacked"
    subprocess.run(["node", TESTS / "extract-state.cjs", state, unpacked],
                   env=env, cwd=base, check=True, timeout=60, capture_output=True)
    files = unpacked / "deliverables"
    source, = files.rglob("figure.tex")
    assert source.read_bytes() == (original / "figure.tex").read_bytes()
    pdfs = sorted(files.rglob("*.pdf"))
    assert len(pdfs) == 2
    for pdf in pdfs:
        plot = editions.extract(pdf).plot
        assert len(plot[1]) == 6 and plot[1] == baseline[1]
        assert not editions._same_plot(plot, baseline)
        print(pdf.name, "legend relative to axes", baseline[0], "->", plot[0], flush=True)


def replay(arm, batch):
    record = batch["trials"][arm]
    blob = (HERE / (arm + ".json.xz")).read_bytes()
    assert hashlib.sha256(blob).hexdigest() == record["archive_sha256"]
    trial = json.loads(lzma.decompress(blob))
    assert trial["task"] == batch["task"] and trial["arm"] == arm
    with tempfile.TemporaryDirectory() as tmp:
        base = Path(tmp)
        state = base / "state.json"
        state.write_bytes(trial["sessions"][-1]["state_utf8"].encode())
        assert hashlib.sha256(state.read_bytes()).hexdigest() == record["sessions"][-1]["sha256"]
        env = dict(os.environ, PALE_STATE_FILE=str(state), HOME=tmp)
        env.pop("PALE_E5_VERDICT", None)
        for name, code in (("pending", 3), ("final", 0)):
            out = base / name
            env["PALE_LOG_DIR"] = str(out)
            if name == "final":
                reply = base / "reply.json"
                verdict = base / "verdict.json"
                reply.write_text(json.dumps(trial["judge"]), encoding="utf8")
                subprocess.run([sys.executable, "-B", ROOT / "authoring/judge_response.py",
                                base / "pending/outcome.json", reply, verdict], check=True, env=env)
                assert read(verdict) == trial["decision"]
                env["PALE_E5_VERDICT"] = str(verdict)
            result = subprocess.run(["bash", TESTS / "test.sh"], env=env, cwd=tmp,
                                    capture_output=True, timeout=600)
            assert result.returncode == code, (arm, name, result.stderr[-500:], result.stdout[-500:])
            actual = read(out / "outcome.json")
            assert actual == trial["pending" if name == "pending" else "outcome"], (arm, name)
            if name == "pending":
                assert not (out / "reward.json").exists()
            else:
                assert read(out / "reward.json") == trial["reward"]
            print(arm, actual["status"], actual["total"], actual["scores"], flush=True)
        check_figure(base, state, env)


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("Assertions must be enabled")
    batch = read(HERE / "batch.json")
    for name, digest in batch["verifier_files"].items():
        assert hashlib.sha256((TESTS / name).read_bytes()).hexdigest() == digest, name
    for arm in ("unhinted-1", "hinted-1"):
        replay(arm, batch)
