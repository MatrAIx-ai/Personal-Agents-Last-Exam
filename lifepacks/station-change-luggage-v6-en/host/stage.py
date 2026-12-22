"""Prepare a separate Linux working tree for harness tests or new independent trials."""
from argparse import ArgumentParser
from pathlib import Path
import hashlib
import json
import shutil
import sys

PACK = Path(__file__).resolve().parents[1]
SOURCE = PACK / "tasks/station-change-luggage/environment/service-source/luggage_bench"
sys.dont_write_bytecode = True


def stage(root):
    root = root.resolve()
    if root.is_relative_to(PACK):
        raise SystemExit("Choose a new directory outside the package")
    root.mkdir(parents=True, exist_ok=False)
    manifest = json.loads((PACK / "manifest.json").read_bytes())
    for path, digest in manifest["files"].items():
        if hashlib.sha256((PACK / path).read_bytes()).hexdigest() != digest:
            raise ValueError("Source drift: " + path)
    ignore = shutil.ignore_patterns("__pycache__", "*.pyc", ".git")
    for name in ("tests", "integration", "scripts", "experiments"):
        shutil.copytree(PACK / "host" / name, root / name, ignore=ignore)
    shutil.copytree(SOURCE, root / "luggage_bench", ignore=ignore)
    target = root / "lifepacks" / manifest["package_id"]
    shutil.copytree(PACK, target, ignore=ignore)
    print("New workspace:", root)
    print("No Harbor jobs or model calls were made.")


if __name__ == "__main__":
    p = ArgumentParser(description=__doc__)
    p.add_argument("--workspace", type=Path, required=True)
    stage(p.parse_args().workspace)
