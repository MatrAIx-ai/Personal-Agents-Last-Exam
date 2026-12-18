#!/usr/bin/env python3
"""Writes the identity, task and dependency sections of the package manifest.json (LifePack 1.0 manifest
contract, harbor-steps adapter locks). The "files" section is refreshed afterwards with the adapter's own tool:
    node scripts/lifepack/manifest.cjs lifepacks/fellowship-letter-reminders

The adapter lock points at PR #322 (branch lifepack-conditional-events), which adds `opened_by: system` and
`event_script`. When #322 merges, re-lock: set ADAPTER_REVISION to the merge commit and recompute the three
content snapshots with integrity.cjs sourceHash() on that checkout.
"""
import json
from pathlib import Path

PKG = Path(__file__).resolve().parents[1]
ADAPTER_REVISION = "9fdc5e336c4789d1d101f96d9875c69f087f5cfb"      # head of PR #322 (lifepack-conditional-events)
ADAPTER_SHA256 = "e273dfca6668aac440afbcee30a4e06ea2fb34739dcd9cd82ce7235d0348ae18"
CORE_REVISION = "25d559778696dff849bb88fcca03f325185f2599"          # runtime and Apps in the #322 checkout
RUNTIME_SHA256 = "bc1a59b73285fcc3c8bc32b6346f610d854878cb141241ec89def6cf705f4f3c"
APPS_SHA256 = "ab0b34a1cf86828a9ec66b81313eacc4fd855c803df28a3fca0937eeb7127818"
BASE_IMAGE = "sha256:be979e5523c76fa4d5ca4ebd3099078f220aa47ec39c48ad5b5df9314debd6eb"
GH = "https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam"


def main():
    path = PKG / "manifest.json"
    old = json.loads(path.read_text()) if path.exists() else {}
    manifest = {
        "format": "lifepack", "format_version": "1.0",
        "package_id": "fellowship-letter-reminders", "package_version": "0.3.0",
        "tasks": [{"id": "fellowship-letter-reminders", "path": "tasks/fellowship-letter-reminders",
                   "proposal_url": "https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/185",
                   "primary_domain": "Learning & research", "secondary_domains": [],
                   "dependencies": ["harbor", "lifepack-harbor-steps", "pale-runtime", "pale-apps", "base-image", "python"]}],
        "dependencies": [
            {"id": "harbor", "kind": "runner", "version": "0.27.0", "source": "https://pypi.org/project/harbor/0.27.0/"},
            {"id": "lifepack-harbor-steps", "kind": "adapter", "version": "0.2.2 + PR #322 (opened_by: system, event_script)",
             "revision": ADAPTER_REVISION, "source": GH + "/pull/322",
             "note": "Unmerged PR #322. Re-lock to the merge commit (revision and content_snapshot) when it merges.",
             "content_snapshot": {"algorithm": "sha256", "roots": ["scripts/lifepack"], "sha256": ADAPTER_SHA256}},
            {"id": "pale-runtime", "kind": "core", "version": "1.6.0", "revision": CORE_REVISION, "source": GH + "/tree/" + CORE_REVISION + "/runtime",
             "content_snapshot": {"algorithm": "sha256", "roots": ["runtime", "package.json", "LICENSE"], "sha256": RUNTIME_SHA256}},
            {"id": "pale-apps", "kind": "apps", "version": "mail 1.3.0, messages/notes/files/contacts 1.0.0", "revision": CORE_REVISION,
             "source": GH + "/tree/" + CORE_REVISION + "/apps",
             "content_snapshot": {"algorithm": "sha256", "roots": ["apps", "examples/apps", "apps.registry.json", "examples/registry.json"], "sha256": APPS_SHA256}},
            {"id": "base-image", "kind": "container-image", "version": "node:22-bookworm-slim", "revision": BASE_IMAGE,
             "source": "https://hub.docker.com/_/node"},
            {"id": "python", "kind": "interpreter", "version": "python3 from Debian bookworm (3.11) in the image; 3.9+ for host checks",
             "source": "https://packages.debian.org/bookworm/python3"},
        ],
        "files": old.get("files", {}),
        "artifacts": [],
    }
    path.write_text(json.dumps(manifest, indent=2) + "\n")
    print("wrote manifest identity and dependencies; refresh files with scripts/lifepack/manifest.cjs")


if __name__ == "__main__":
    main()
