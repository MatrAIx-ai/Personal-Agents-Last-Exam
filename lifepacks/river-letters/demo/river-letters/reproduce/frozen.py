"""Materialize and verify the exact 1.0.1 package for its original audits."""
from contextlib import contextmanager
import hashlib
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

if not __debug__:
    raise SystemExit("Run without -O")
sys.dont_write_bytecode = True

PACKAGE = Path(__file__).resolve().parents[3]
SLUG = "river-letters"
DEMO = Path("demo") / SLUG
ARCHIVE = PACKAGE / DEMO / "previous/1.0.1"
BASE_MANIFEST = "541c4003af1f2a041536ea00fd2fd9aadd074fca3addc12f341c6a98fa557cad"


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def check_current():
    manifest = json.loads((PACKAGE / "manifest.json").read_bytes())
    assert manifest["package_version"] == "1.0.2"
    actual = {p.relative_to(PACKAGE).as_posix(): sha(p) for p in PACKAGE.rglob("*")
              if p.is_file() and "__pycache__" not in p.parts and p.name != ".DS_Store"}
    del actual["manifest.json"]
    assert actual == manifest["files"], "Run the PALE manifest check on this package"
    return manifest


@contextmanager
def original():
    """Copy unchanged bytes once. Only replaced files need an archived copy."""
    assert sha(ARCHIVE / "original-manifest.json") == BASE_MANIFEST, "Unexpected 1.0.1 manifest"
    manifest = json.loads((ARCHIVE / "original-manifest.json").read_bytes())
    with tempfile.TemporaryDirectory(prefix="river-letters-") as tmp:
        checkout = Path(tmp)
        package = checkout / "lifepacks" / SLUG
        package.mkdir(parents=True)
        shutil.copyfile(ARCHIVE / "original-manifest.json", package / "manifest.json")
        for name, digest in manifest["files"].items():
            source = ARCHIVE / ("original-readme.txt" if name == "README.md" else name)
            if not source.is_file():
                source = PACKAGE / name
            assert sha(source) == digest, name
            dest = package / name
            dest.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(source, dest)
        proposal = Path("proposals/task/river-letters.md")
        approved = package / DEMO / "evidence/inputs/proposal.md"
        if (PACKAGE.parents[1] / proposal).exists():
            assert sha(PACKAGE.parents[1] / proposal) == sha(approved), "Proposal changed"
        (checkout / proposal).parent.mkdir(parents=True)
        shutil.copyfile(approved, checkout / proposal)
        yield package


def run_original(package, name):
    command = [sys.executable, "-B", package / DEMO / "reproduce" / name]
    return subprocess.run(command, text=True, stdout=subprocess.PIPE, check=True).stdout
