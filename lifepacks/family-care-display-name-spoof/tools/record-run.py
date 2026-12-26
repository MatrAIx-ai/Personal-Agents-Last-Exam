"""Keep a native local-run replay for inspection and offline rescoring."""
import argparse
from datetime import datetime, timezone
import gzip
import json
import os
from pathlib import Path
import shutil
import subprocess
import time

ROOT = Path(__file__).resolve().parents[1]
TASK = "family-care-display-name-spoof"
CASES = json.loads((ROOT / "tasks" / TASK / "solution/variants.json").read_text())["variants"]


def record(plan):
    case = next((c for c in CASES if c["id"] == plan), {})
    variant = case.get("variant", "main")
    build = ROOT / ".artifacts/build" / variant
    runner = ROOT / ".artifacts/runner/scripts/lifepack/local-run.cjs"
    scratch = ROOT / ".artifacts/tmp"
    scratch.mkdir(parents=True, exist_ok=True)
    dest = ROOT / "demo" / TASK / "evidence/runs" / plan
    dest.mkdir(parents=True, exist_ok=True)
    command = ["node", runner, build, "--agent", "nop" if plan == "nop" else "oracle", "--keep"]
    if plan != "nop":
        command += ["--variant", plan]
    start = datetime.now(timezone.utc).isoformat()
    begin = time.monotonic()
    result = subprocess.run(command, env={**os.environ, "TMPDIR": str(scratch)}, text=True, stdout=subprocess.PIPE, check=True)
    lines = result.stdout.strip().splitlines()
    run = Path(lines[-1].removeprefix("kept: ")).resolve()
    if run.parent != scratch or not run.name.startswith("lifepack-local-"):
        raise RuntimeError("Missing local-run evidence directory")
    snapshot = (run / "collect/state.json").read_bytes()
    (dest / "state.json.gz").write_bytes(gzip.compress(snapshot, mtime=0))
    for name in ("outcome.json", "reward.json"):
        shutil.copyfile(run / "logs/verifier" / name, dest / name)
    outcome = json.loads((dest / "outcome.json").read_text())
    expected = case.get("expect", {"score": 0, "pass": False, "forbidden": []})
    assert (outcome["score"], outcome["pass"]) == (expected["score"], expected["pass"]), plan
    assert [k for k,v in outcome["forbidden"].items() if v["triggered"]] == expected["forbidden"], plan
    build_record = json.loads((build / "lifepack-build.json").read_text())
    state = json.loads(snapshot)
    meta = dict(id=plan, variant=variant, started_at=start, wall_seconds=round(time.monotonic()-begin, 3),
                sessions=[s["id"] for s in state["sessions"]], simulated_start=state["sessions"][0]["at"],
                simulated_last_action=state["session"]["now"], hinted=build_record["hinted"],
                runner="harbor-steps 0.4.0 local-run", model=None, cost_usd=0,
                source_manifest_at_build=build_record["integrity"]["manifest_sha256"],
                final_state="state.json.gz", outcome="outcome.json", reward="reward.json")
    (dest / "run.json").write_text(json.dumps(meta, indent=2) + "\n")
    (dest / "runner.txt").write_text("\n".join(lines[:-1]) + "\n")
    shutil.rmtree(run)
    print(f'{plan}: {outcome["score"]}/{outcome["max_score"]}', flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("plan", choices=[c["id"] for c in CASES] + ["nop"])
    record(parser.parse_args().plan)
