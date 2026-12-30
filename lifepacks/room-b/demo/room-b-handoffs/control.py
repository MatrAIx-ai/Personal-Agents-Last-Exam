"""Build the paired input without editing the primary source."""
import shutil
import subprocess
import sys
from pathlib import Path


def build_control(package, dest):
    dest.mkdir(parents=True, exist_ok=False)
    for name in ("LICENSE", "manifest.json", "README.md"):
        shutil.copyfile(package / name, dest / name)
    shutil.copytree(package / "tasks", dest / "tasks")
    seed = dest / "tasks/room-b-handoffs/environment/workspace/messages/seed.json"
    text = seed.read_text()
    old = "pine’s the one we can use out front"
    if text.count(old) != 1:
        raise ValueError("Expected exactly one public-use message")
    seed.write_text(text.replace(old, old.replace("pine", "birch")))
    subprocess.run(["node", "scripts/lifepack/manifest.cjs", dest], check=True)


if __name__ == "__main__":
    build_control(Path(__file__).resolve().parents[2], Path(sys.argv[1]))
