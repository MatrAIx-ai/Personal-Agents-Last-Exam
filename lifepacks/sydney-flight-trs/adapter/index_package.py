"""Recompute the LifePack index and pin the additional execution dependencies."""
import json
import os
from pathlib import Path
from pale_runner.lifepack import write_manifest
from trial import PALEAIR, CORE, OVERLAY, dependencies

root = Path(__file__).resolve().parents[1]
dependencies()  # require the exact registry, source trees, CLI and App tree
index = write_manifest(root, os.environ["PALE_RUNTIME"], "sydney-flight-trs", "2.2.14", "0.27.0")
# The automatic resolver assumes all Apps come from Core. PaleAir instead
# comes from a pinned upstream PR with a separately verified tree.
pins = {item["id"]: item for item in index["dependencies"]}
assert pins["pale-runtime"]["revision"] == CORE
pins["app-paleair"].update(revision=PALEAIR,
    source=f"https://github.com/huawei-lin/Personal-Agents-Last-Exam/tree/{PALEAIR}/apps/paleair",
    assembled_sha256=OVERLAY["paleair_tree_sha256"])
pins["pale-runtime"]["assembled_registry_sha256"] = OVERLAY["registry_sha256"]
for ident, kind, version, source in [
    ("sydney-runner", "adapter", "2.2.4", "adapter/run.py"),
    ("codex-cli", "agent", "0.172.0", "https://www.npmjs.com/package/@openai/codex/v/0.172.0"),
    ("pyyaml", "library", "6.0.4", "https://pypi.org/project/PyYAML/6.0.4/"),
    ("tzdata", "library", "2026.6", "https://pypi.org/project/tzdata/2026.6/"),
    ("python-image", "image", "3.11-bookworm", "python:3.11-bookworm@sha256:20ec607c68642c64c73269ce245aa0f060913f4129d15d9687850aa158e6269c"),
    ("node-image", "image", "24-bookworm", "node:24-bookworm@sha256:33cf7f057918860b043c307751ef621d74ac96f875b79b6724dcebf2dfd0db6d")
]:
    index["tasks"][0]["dependencies"].append(ident)
    index["dependencies"].append(dict(id=ident, kind=kind, version=version, source=source))
index["tasks"][0]["persona"] = {"id": "lin-yue-sydney", "version": "v6"}
(root / "manifest.json").write_text(json.dumps(index, indent=2, ensure_ascii=False) + "\n")
