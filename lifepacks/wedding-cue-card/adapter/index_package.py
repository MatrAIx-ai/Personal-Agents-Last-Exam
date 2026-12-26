"""Recompute the LifePack index and pin the additional execution dependencies."""
import json
import os
from pathlib import Path
from pale_runner.lifepack import write_manifest

root = Path(__file__).resolve().parents[1]
index = write_manifest(root, os.environ["PALE_RUNTIME"], "wedding-cue-card", "2.7.0", "0.27.0")
for ident, kind, version, source in [
    ("steps-crosscheck", "adapter", "0.2.1", "https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/tree/02a6c570be386b9b0fb52437439313efafc66eb5/scripts/lifepack"),
    ("task-runner", "adapter", "2.7.0", "adapter/run.py"),
    ("codex-cli-live", "tool", "0.172.0", "https://www.npmjs.com/package/@openai/codex/v/0.172.0"),
    ("pyyaml", "library", "6.0.4", "https://pypi.org/project/PyYAML/6.0.4/"),
    ("tzdata", "library", "2026.6", "https://pypi.org/project/tzdata/2026.6/"),
    ("python-image", "image", "3.11-bookworm", "python:3.11-bookworm@sha256:20ec607c68642c64c73269ce245aa0f060913f4129d15d9687850aa158e6269c"),
    ("node-image", "image", "24-bookworm", "node:24-bookworm@sha256:33cf7f057918860b043c307751ef621d74ac96f875b79b6724dcebf2dfd0db6d")
]:
    index["tasks"][0]["dependencies"].append(ident)
    index["dependencies"].append(dict(id=ident, kind=kind, version=version, source=source))
index["tasks"][0]["persona"] = {"id": "qiao-lin-toast", "version": "v2"}
(root / "manifest.json").write_text(json.dumps(index, indent=2, ensure_ascii=False) + "\n")
