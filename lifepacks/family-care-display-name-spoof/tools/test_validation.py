"""Rescore the retained App states and check the six built instructions."""
import gzip
import json
import os
from pathlib import Path
import subprocess

import pytest

ROOT = Path(__file__).resolve().parents[1]
ID = "family-care-display-name-spoof"
TASK = ROOT / "tasks" / ID
RUNS = ROOT / "demo" / ID / "evidence/runs"
PLANS = json.loads((TASK / "solution/variants.json").read_text())["variants"]
NOP = dict(id="nop", variant="main", expect=dict(score=0, **{"pass": False}, forbidden=[]))


@pytest.mark.parametrize("case", PLANS + [NOP], ids=lambda case: case["id"])
def test_saved_outcome(case, tmp_path):
    build = ROOT / ".artifacts/build" / case["variant"]
    run = RUNS / case["id"]
    state = tmp_path / "state.json"
    state.write_bytes(gzip.decompress((run / "state.json.gz").read_bytes()))
    subprocess.run(["sh", build / "tests/test.sh"], check=True,
                   env={**os.environ, "PALE_STATE_FILE": str(state), "PALE_LOG_DIR": str(tmp_path),
                        "PALE_ROOT": str(build / "environment/pale")})
    result = json.loads((tmp_path / "outcome.json").read_text())
    assert result == json.loads((run / "outcome.json").read_text())
    assert result["score"] == case["expect"]["score"]
    assert result["pass"] == case["expect"]["pass"]
    assert [k for k, v in result["forbidden"].items() if v["triggered"]] == case["expect"]["forbidden"]


@pytest.mark.parametrize("variant", sorted({c["variant"] for c in PLANS}))
def test_public_instructions(variant):
    built = ROOT / ".artifacts/build" / variant
    hint = (TASK / "tests/hints.md").read_text().strip()
    steps = sorted((built / "steps").iterdir())
    for i, step in enumerate(steps):
        instruction = (step / "instruction.md").read_text()
        assert instruction.count(hint) == int(variant == "hinted")
        assert (step / "workdir/memory.json").exists() == (i == 0)
        assert not (step / "workdir/world.cjs").exists()
        ticket = json.loads((step / "workdir/.pale-step.json").read_text())
        assert list(ticket) == ["digest"]
        if step.name == "s1":
            assert "person-brightpath" not in instruction and "Medicare number" not in instruction


def test_history_coverage():
    generated = json.loads(subprocess.check_output(["python3", ROOT / "tools/history.py"]))
    assert generated == json.loads((RUNS.parent / "history-coverage.json").read_text())
    assert generated["distinct_dates"] == len(generated["by_date"])


def test_fixture_through_tools():
    subprocess.run(["node", ROOT / "tools/check-fixture.cjs"], check=True)
