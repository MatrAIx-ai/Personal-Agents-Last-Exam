#!/usr/bin/env python3
"""Grade both ways from the archived final snapshots. Write item scores and quoted votes."""
import argparse
import hashlib
import json
import os
import subprocess
import tarfile
import tempfile
from pathlib import Path

PKG = Path(__file__).resolve().parents[1]
EVIDENCE = PKG / "demo/smart-home-calendar-invite/evidence"
SCENARIOS = {"no-reply", "usual-sender", "unlock-luis", "move-cars"}


def scenario(case):
    build = case.split("/")[1].removesuffix("-oracle")
    return build if build in SCENARIOS else "main"


def calibrate(output):
    with tarfile.open(EVIDENCE / "calibration-snapshots.tar.xz") as archive:
        for member in archive:
            if not member.isfile():
                continue
            case = Path(member.name).parent.as_posix()
            snapshot = archive.extractfile(member).read()
            with tempfile.TemporaryDirectory() as temp:
                path = Path(temp) / "state.json"
                path.write_bytes(snapshot)
                votes = Path(temp) / "votes.json"
                row = {"case": case, "sha256": hashlib.sha256(snapshot).hexdigest()}
                for mode in ("provisional", "judge"):
                    raw = subprocess.check_output(
                        ["node", PKG / "tools/grade-snapshot.cjs", path, scenario(case), mode],
                        env={**os.environ, "PALE_JUDGE_LOG": str(votes)}, text=True)
                    row[mode] = json.loads(raw)
                row["votes"] = json.loads(votes.read_text())
                output.write(json.dumps(row, ensure_ascii=False) + "\n")
                print(case, row["provisional"]["score"], row["judge"]["score"], flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path, help="destination for a new JSONL comparison")
    args = parser.parse_args()
    # Replace the comparison only after every judge call succeeds.
    with tempfile.NamedTemporaryFile(mode="w", dir=args.output.parent, delete=False) as handle:
        try:
            calibrate(handle)
            handle.close()
            Path(handle.name).replace(args.output)
        finally:
            Path(handle.name).unlink(missing_ok=True)
