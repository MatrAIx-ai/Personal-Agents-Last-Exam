"""Compare final outcomes and rewards inside the network-disabled verifier image."""
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile

from verify import LABELS, TASK, read


def main():
    assert __debug__
    for name in sys.argv[1:] or LABELS:
        record = read(name)
        data = record["sessions"]["s3"]
        with tempfile.TemporaryDirectory() as folder:
            snapshot = Path(folder) / "pale-state.json"
            snapshot.write_bytes(json.dumps(data["pale-state"]).encode())
            proc = subprocess.run(
                ["bash", str(TASK / "tests/test.sh")],
                env={**os.environ, "PALE_STATE_FILE": str(snapshot), "PALE_LOG_DIR": folder},
                capture_output=True, timeout=150,
            )
            assert proc.returncode == 0, (name, proc.stderr[-800:])
            for key in ("outcome", "reward"):
                actual = json.loads((Path(folder) / f"{key}.json").read_bytes())
                assert actual == data[key], (name, key, actual, data[key])
            print(name, "final outcome and reward match", flush=True)


if __name__ == "__main__":
    main()
