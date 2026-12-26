"""Recompute the LifePack index and pin the additional execution dependencies."""
import json
import os
from pathlib import Path
from pale_runner.lifepack import write_manifest

root = Path(__file__).resolve().parents[1]
index = write_manifest(root, os.environ["PALE_RUNTIME"], "grandmas-camping-page", "1.3.0", "0.27.0")
for ident, kind, version, source in [
    ("dana-runner", "adapter", "1.3.0", "adapter/run.py"),
    ("pymupdf", "library", "1.26.5", "https://pypi.org/project/PyMuPDF/1.26.5/"),
    ("pillow", "library", "11.1.0", "https://pypi.org/project/Pillow/11.1.0/"),
    ("pyyaml", "library", "6.0.4", "https://pypi.org/project/PyYAML/6.0.4/"),
    ("tzdata", "library", "2026.6", "https://pypi.org/project/tzdata/2026.6/"),
    ("python-image", "image", "3.11-bookworm", "python:3.11-bookworm@sha256:20ec607c68642c64c73269ce245aa0f060913f4129d15d9687850aa158e6269c"),
    ("node-image", "image", "24-bookworm", "node:24-bookworm@sha256:33cf7f057918860b043c307751ef621d74ac96f875b79b6724dcebf2dfd0db6d")
]:
    index["tasks"][0]["dependencies"].append(ident)
    index["dependencies"].append(dict(id=ident, kind=kind, version=version, source=source))
index["tasks"][0]["persona"] = {"id": "dana-lam", "version": "v1"}
(root / "manifest.json").write_text(json.dumps(index, indent=2, ensure_ascii=False) + "\n")
