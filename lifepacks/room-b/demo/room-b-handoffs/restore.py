"""Restore the original two inputs and client sources to an empty directory. Offline only."""

import hashlib
import json
from pathlib import Path
import shutil
import sys

from control import build_control


def client_bytes(source):
    # The frozen generator had a trailing blank line, omitted in the review copy.
    return source.read_bytes() + (b"\n" if source.name == "v35.py" else b"")


def restore(root):
    demo = Path(__file__).resolve().parent
    pack = demo.parents[1]
    evidence = demo / "evidence"
    frozen = json.loads((evidence / "locks/screen.json").read_text())["files"]
    root.mkdir(parents=True, exist_ok=False)
    folder = root / "v35"
    for name in ("runs", "logs", "locks", "builds"):
        (folder / name).mkdir(parents=True)
    for key in frozen:
        path = Path(key)
        if path.is_absolute() or ".." in path.parts:
            raise ValueError(key)
        if path.parts[0] in ("control", "builds"):
            continue
        if path.parts[0] == "primary":
            relative = path.relative_to("primary")
            source = pack / relative
            if relative.as_posix() in ("README.md", "manifest.json"):
                source = evidence / "inputs" / key
        elif key == "design.json":
            source = evidence / key
        else:
            source = evidence / "client" / key
        destination = folder / key
        destination.parent.mkdir(parents=True, exist_ok=True)
        if source.parent == evidence / "client":
            destination.write_bytes(client_bytes(source))
        else:
            shutil.copy(source, destination)
    build_control(folder / "primary", folder / "control")
    for name in ("build.sh", "batch.py"):
        shutil.copyfile(folder / name, root / name)
    # The original batch compares the client and CLI with the earlier screen pins.
    pins = root / "v22-gpt6"
    pins.mkdir()
    shutil.copyfile(evidence / "client/baseline.json", pins / "screen-freeze.json")
    for key, expected in frozen.items():
        if key.startswith("builds/"):
            continue
        if hashlib.sha256((folder / key).read_bytes()).hexdigest() != expected:
            raise ValueError(f"Input differs from the screen lock: {key}")
    print("Restored both input packages and client sources. No models started.")


if __name__ == "__main__":
    restore(Path(sys.argv[1]).resolve())
