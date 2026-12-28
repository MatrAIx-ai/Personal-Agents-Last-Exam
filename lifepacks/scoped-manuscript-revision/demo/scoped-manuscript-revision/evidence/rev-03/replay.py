"""Re-score the archived final sessions from the package root inside the offline verifier image."""
import json
import lzma
import os
from pathlib import Path
import subprocess
import tempfile

ARCHIVE = Path(__file__).with_name("harbor.json.xz")
VERIFIER = Path("tasks/scoped-manuscript-revision/tests/test.sh")


def main():
    groups = json.loads(lzma.decompress(ARCHIVE.read_bytes()))
    for group, trials in groups.items():
        for name, trial in trials.items():
            step = trial["steps"]["s3"]
            with tempfile.TemporaryDirectory() as folder:
                snapshot = Path(folder) / "pale-state.json"
                snapshot.write_bytes(json.dumps(step["artifacts/pale-state.json"]).encode())
                proc = subprocess.run(
                    ["bash", str(VERIFIER)],
                    env={**os.environ, "PALE_STATE_FILE": str(snapshot), "PALE_LOG_DIR": folder},
                    capture_output=True,
                )
                assert proc.returncode == (2 if name == "missing" else 0), (name, proc.stderr[-800:])
                outcome = json.loads((Path(folder) / "outcome.json").read_bytes())
                assert outcome == step["verifier/outcome.json"], (name, outcome)
                reward_file = Path(folder) / "reward.json"
                reward = json.loads(reward_file.read_bytes()) if reward_file.exists() else None
                assert reward == step.get("verifier/reward.json"), (name, reward)
                print(group, name, "match", flush=True)


if __name__ == "__main__":
    main()
