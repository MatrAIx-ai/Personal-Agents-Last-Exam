#!/usr/bin/env python3
"""Write package manifest.json and the evidence run index."""
from __future__ import annotations
import hashlib, json
from pathlib import Path

PACK = Path(__file__).resolve().parents[1]
SKIP_NAMES = {"manifest.json"}
VERSION = "0.1.1"  # package and local adapter


def sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def rel(path: Path) -> str:
    return path.relative_to(PACK).as_posix()


def main() -> None:
    meta = json.loads((PACK / "tasks/orchard-frost-watch/environment/workspace/meta.json").read_text())
    runs_dir = PACK / "demo/orchard-frost-watch/evidence/runs"
    summary = json.loads((runs_dir / "summary.json").read_text()) if (runs_dir / "summary.json").exists() else {}

    evidence = {
        "package_id": "matraix.lifepack.orchard-frost-watch",
        "package_version": VERSION,
        "scored_batch": f"author-local-adapter-v{VERSION}",
        "note": "Author-run local-adapter trajectories. Official model rollouts are not included.",
        "executed_at": summary.get("executed_at"),
        "adapter": summary.get("adapter"),
        "runtime_version": summary.get("runtime_version"),
        "runs": [],
    }
    for row in summary.get("results") or []:
        name = row["name"]
        evidence["runs"].append(
            {
                "run_id": name,
                "task_id": "orchard-frost-watch",
                "run_type": "author_trajectory",
                "trajectory": name,
                "points": row["points"],
                "full_task_pass": row["pass"],
                "branch": row.get("branch"),
                "duration_ms": row.get("duration_ms"),
                "paths": {
                    "result": f"runs/{name}/result.json",
                    "reward_json": f"runs/{name}/verifier/reward.json",
                    "reward_txt": f"runs/{name}/verifier/reward.txt",
                },
            }
        )
    (PACK / "demo/orchard-frost-watch/evidence/manifest.json").write_text(json.dumps(evidence, indent=2) + "\n")

    # The evidence index is a delivered file too, so it is written before the hashes are taken.
    files = {}
    for path in sorted(PACK.rglob("*")):
        if not path.is_file():
            continue
        if path.name in SKIP_NAMES and path.parent == PACK:
            continue
        if path.name.endswith(".pyc") or "__pycache__" in path.parts:
            continue
        files[rel(path)] = sha256(path)

    manifest = {
        "format": "lifepack",
        "format_version": "1.0",
        "package_id": "matraix.lifepack.orchard-frost-watch",
        "package_version": VERSION,
        "tasks": [
            {
                "id": "orchard-frost-watch",
                "path": "tasks/orchard-frost-watch/",
                "proposal_url": "https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/281",
                "proposal_path": "proposals/task/orchard-frost-watch.md",
                "primary_domain": "Weather & outdoors",
                "secondary_domains": ["Work & business"],
                "dependency_ids": [
                    "pale-runtime-1.6.0",
                    "pale-core-api-1.2.0",
                    "app-notes-1.0.0",
                    "app-tasks-1.0.0",
                    "app-contacts-1.0.0",
                    "app-files-1.0.0",
                    "app-messages-1.0.0",
                    "app-mail-1.3.0",
                    f"local-adapter-orchard-frost-watch-{VERSION}",
                ],
            }
        ],
        "dependencies": [
            {
                "id": "pale-runtime-1.6.0",
                "kind": "runtime",
                "version": "1.6.0",
                "source": "runtime/ in this repository, public Core API 1.2.0",
            },
            {
                "id": "pale-core-api-1.2.0",
                "kind": "core-api",
                "version": "1.2.0",
                "source": "runtime/core",
            },
            {"id": "app-notes-1.0.0", "kind": "app", "version": "1.0.0", "source": "apps/notes"},
            {"id": "app-tasks-1.0.0", "kind": "app", "version": "1.0.0", "source": "apps/tasks"},
            {"id": "app-contacts-1.0.0", "kind": "app", "version": "1.0.0", "source": "apps/contacts"},
            {"id": "app-files-1.0.0", "kind": "app", "version": "1.0.0", "source": "apps/files"},
            {"id": "app-messages-1.0.0", "kind": "app", "version": "1.0.0", "source": "apps/messages"},
            {"id": "app-mail-1.3.0", "kind": "app", "version": "1.3.0", "source": "examples/apps/mail"},
            {
                "id": f"local-adapter-orchard-frost-watch-{VERSION}",
                "kind": "runner-adapter",
                "version": VERSION,
                "source": "lifepacks/orchard-frost-watch/runner/",
                "notes": "Tested adapter for this version. Harbor is not a tested dependency yet.",
            },
        ],
        "files": files,
        "artifacts": [],
        "workspace_meta": {
            "snapshot_id": meta["snapshot_id"],
            "virtual_now": meta["virtual_now"],
            "counts": meta["counts"],
            "file_snapshots": {
                "h19_sha256": meta["file_snapshots"]["h19_sha256"],
                "h24_sha256": meta["file_snapshots"]["h24_sha256"],
            },
        },
        "author_validation": {
            "adapter": summary.get("adapter"),
            "runtime_version": summary.get("runtime_version"),
            "executed_at": summary.get("executed_at"),
            "wordings": summary.get("wordings"),
            "results": summary.get("results"),
        },
    }
    (PACK / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n")
    print(f"wrote manifest with {len(files)} files")


if __name__ == "__main__":
    main()
