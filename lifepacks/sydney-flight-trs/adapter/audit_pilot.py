"""Reproduce a historical wording review from the LifePack directory.

    python adapter/audit_pilot.py pilot-01 "$old"
    python adapter/audit_pilot.py pilot-01 "$old" --review-root "$v132"

Supply the pilot's original LifePack or its frozen inputs as $old. A standalone
package without Git history also needs the v1.3.2 LifePack as $v132. These
diagnostics do not run a model or contribute to qualification.
"""
import argparse
from contextlib import contextmanager
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
import subprocess
import sys
import tarfile
from tempfile import TemporaryDirectory

ROOT = Path(__file__).resolve().parents[1]
TASK = "sydney-flight-trs"
REVISION = "194dca3ba8d961ac0930dca5c3cd2411e228af99"
# Authenticate the manifest itself, including in a standalone export. Its
# file hashes authenticate both the review code and each pilot's freeze.
MANIFEST = "432c9bf1049d7d6dfda7972240abaa0a9228c2f28dfaf6b0e9dda4647e40009f"


def read_file(root, name):
    path = root / name
    if path.resolve() != path or not path.is_file():
        raise ValueError(f"Expected a regular file at {path}")
    return path.read_bytes()


@contextmanager
def review_source(root):
    if root is not None:
        folder = root.resolve(strict=True)
        yield lambda name: read_file(folder, name)
        return
    try:
        repo = subprocess.check_output(["git", "rev-parse", "--show-toplevel"], text=True).strip()
        data = subprocess.check_output(["git", "-C", repo, "--no-replace-objects", "archive",
                                        f"{REVISION}:lifepacks/{TASK}", "--", "manifest.json",
                                        "adapter", "tasks", "patches"])
    except (FileNotFoundError, subprocess.CalledProcessError) as exc:
        raise ValueError(f"Cannot archive {REVISION}. Supply --review-root with the v1.3.2 package.") from exc
    with tarfile.open(fileobj=BytesIO(data)) as archive:
        def read(name):
            member = archive.getmember(name)
            if not member.isfile():
                raise ValueError(f"Unexpected archive entry {name}")
            return archive.extractfile(member).read()
        yield read


def stage(folder, name, data, expected):
    if sha256(data).hexdigest() != expected:
        raise ValueError(f"SHA-256 mismatch for {name}")
    path = folder / name
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(data)


def audit(pilot, old, review_root):
    old = old.resolve(strict=True)
    evidence = f"demo/{TASK}/{pilot}/"
    with TemporaryDirectory() as temp:
        review, source = Path(temp) / "review", Path(temp) / "pilot"
        # Only materialize authenticated paths. Unlisted Python modules,
        # bytecode and extra files from either caller-supplied tree stay out.
        with review_source(review_root) as read:
            stage(review, "manifest.json", read("manifest.json"), MANIFEST)
            files = json.loads((review / "manifest.json").read_bytes())["files"]
            for name, expected in files.items():
                if name.startswith(("adapter/", "tasks/", "patches/")):
                    stage(review, name, read(name), expected)
                elif name.startswith(evidence):
                    stage(review, name, read_file(ROOT, name), expected)
        freeze = json.loads((review / evidence / "freeze.json").read_bytes())
        for name, expected in freeze["sha256"].items():
            stage(source, name, read_file(old, name), expected)
        result = subprocess.check_output([sys.executable, "-B", "adapter/audit_pilot.py", pilot, source],
                                         cwd=review)
        if result != (review / evidence / "wording-review.json").read_bytes():
            raise ValueError(f"{pilot} differs from its archived wording review")
        sys.stdout.buffer.write(result)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("pilot", choices=[f"pilot-{i:02}" for i in range(1, 5)])
    parser.add_argument("old", type=Path)
    parser.add_argument("--review-root", type=Path)
    args = parser.parse_args()
    try:
        audit(args.pilot, args.old, args.review_root)
    except (ValueError, OSError, KeyError) as error:
        parser.error(str(error))
