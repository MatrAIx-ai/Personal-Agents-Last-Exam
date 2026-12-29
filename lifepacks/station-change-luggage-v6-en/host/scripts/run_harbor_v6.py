"""Freeze and run the predeclared V6 validation through real Harbor/Docker.

Run with the pinned Linux Harbor virtualenv from the project root. Secrets are
loaded only in the host controller and never included in serialized configs.
"""
from __future__ import annotations

import argparse
import asyncio
import hashlib
import importlib.metadata
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from luggage_bench.iteration_runner import load_api_key, now, save

PLAN = ROOT / "experiments/gpt-6-astra/v6-experiment.json"
PACKAGE = ROOT / "lifepacks/station-change-luggage-v6-en"
DEFAULT_BUILD = ROOT / ".tmp/harbor-v6-en"


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def input_files(build_root):
    candidates = list((ROOT / "luggage_bench").glob("*.py"))
    candidates += list((ROOT / "integration").glob("*.py"))
    candidates += [Path(__file__), ROOT / "scripts/build_v6_lifepack.py", PLAN, PLAN.with_name("v6-hint.txt")]
    candidates += list(PACKAGE.rglob("*"))
    for variant in ("stored", "defer"):
        task_root = build_root / variant
        if not (task_root / "task.toml").is_file():
            raise ValueError(f"Missing built Harbor task: {variant}")
        candidates += list(task_root.rglob("*"))
    return sorted({p.resolve() for p in candidates if p.is_file()
                   and "__pycache__" not in p.parts and ".git" not in p.parts
                   and "demo" not in p.relative_to(ROOT).parts
                   and p.resolve() != (PACKAGE / "manifest.json").resolve()
                   and p.suffix not in (".pyc", ".log")})


def freeze(output, build_root):
    if output.exists():
        raise ValueError("Output already exists; use a new directory to preserve all evidence")
    files = input_files(build_root)
    manifest = json.loads((PACKAGE / "manifest.json").read_text(encoding="utf-8"))
    output.mkdir(parents=True)
    save(output / "manifest-at-freeze.json", manifest)
    records = []
    for path in files:
        relative = path.relative_to(ROOT)
        target = output / "frozen-inputs" / relative
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(path, target)
        records.append({"path": relative.as_posix(), "sha256": sha(path), "bytes": path.stat().st_size})
    pip_freeze = subprocess.run([sys.executable, "-m", "pip", "freeze"], capture_output=True, text=True)
    # uv-built environments need not contain pip. importlib metadata gives the
    # complete resolved distribution set without installing during the freeze.
    distributions = sorted({f"{d.metadata['Name']}=={d.version}" for d in importlib.metadata.distributions()})
    docker = subprocess.run(["docker", "version", "--format", "{{json .}}"], capture_output=True, text=True, check=True)
    record = {"schema": "luggage-bench-harbor-freeze/1.0", "created_at": now(),
              "before_any_model_call": True, "python": sys.version,
              "harbor": importlib.metadata.version("harbor"), "docker": json.loads(docker.stdout),
              "resolved_python_distributions": distributions,
              "pip_freeze_available": pip_freeze.returncode == 0,
              "delivery_manifest_contract": {k: v for k, v in manifest.items() if k != "files"},
              "delivery_manifest_policy": "Only its files map may change to index post-run demo evidence; existing non-demo entries and all identity, task and dependency fields are fixed. Demo evidence is excluded from runtime source freezing.",
              "source_files": records, "build_root": str(build_root.relative_to(ROOT))}
    save(output / "freeze.json", record)
    save(output / "plan.json", json.loads(PLAN.read_text(encoding="utf-8")))
    verify(output)
    print(json.dumps({"status": "frozen", "files": len(records), "output": str(output)}), flush=True)


def verify(output):
    freeze_record = json.loads((output / "freeze.json").read_text(encoding="utf-8"))
    manifest = json.loads((PACKAGE / "manifest.json").read_text(encoding="utf-8"))
    if {k: v for k, v in manifest.items() if k != "files"} != freeze_record["delivery_manifest_contract"]:
        raise ValueError("Package identity, tasks or dependencies changed after freezing")
    prior_manifest = json.loads((output / "manifest-at-freeze.json").read_text(encoding="utf-8"))
    for path, digest in prior_manifest.get("files", {}).items():
        if not path.startswith("demo/") and manifest.get("files", {}).get(path) != digest:
            raise ValueError("Existing runtime file hash changed in delivery manifest: " + path)
    expected_paths = {row["path"] for row in freeze_record["source_files"]}
    actual_paths = {p.relative_to(ROOT).as_posix()
                    for p in input_files(ROOT / freeze_record["build_root"])}
    if actual_paths != expected_paths:
        raise ValueError("Frozen input inventory changed: " + ", ".join(sorted(actual_paths ^ expected_paths)))
    mismatches = [row["path"] for row in freeze_record["source_files"]
                  if not (ROOT / row["path"]).is_file() or sha(ROOT / row["path"]) != row["sha256"]
                  or sha(output / "frozen-inputs" / row["path"]) != row["sha256"]]
    if mismatches:
        raise ValueError("Frozen inputs changed: " + ", ".join(mismatches))
    original_plan = output / "frozen-inputs" / PLAN.relative_to(ROOT)
    if json.loads((output / "plan.json").read_text(encoding="utf-8")) != json.loads(original_plan.read_text(encoding="utf-8")):
        raise ValueError("Runtime plan differs from the frozen experiment plan")
    return freeze_record


def stage_tasks(output, freeze_record):
    """Avoid WSL's slow repeated directory hashing over /mnt/c.

    These are byte-for-byte runtime copies, checked against the freeze. The
    authoritative package, builds and evidence remain in the user's workspace.
    """
    destination = Path.home() / ".cache/benchmarkpale-v6-en/frozen-tasks" / sha(output / "freeze.json")
    rows = []
    paths = {}
    for variant in ("stored", "defer"):
        source_relative = Path(freeze_record["build_root"]) / variant
        source = ROOT / source_relative
        target = destination / variant
        paths[variant] = target
        selected = [row for row in freeze_record["source_files"]
                    if row["path"].startswith(source_relative.as_posix() + "/")]
        if not selected:
            raise ValueError("No frozen task inputs to stage")
        for row in selected:
            relative = Path(row["path"]).relative_to(source_relative)
            copied = target / relative
            copied.parent.mkdir(parents=True, exist_ok=True)
            if not copied.exists():
                shutil.copyfile(source / relative, copied)
            if sha(copied) != row["sha256"]:
                raise ValueError("Native runtime copy differs from frozen input")
            rows.append({"source": row["path"], "runtime_path": str(copied), "sha256": row["sha256"]})
    save(output / "native-staging.json", {"copied_at": now(), "files": rows, "changes_to_content": False})
    verify_staged(paths, rows)
    return paths, rows


def verify_staged(paths, rows):
    expected = {Path(row["runtime_path"]) for row in rows}
    actual = {p for directory in paths.values() for p in directory.rglob("*") if p.is_file()}
    if actual != expected or any(sha(Path(row["runtime_path"])) != row["sha256"] for row in rows):
        raise ValueError("Staged native task content changed")


async def run_batch(output):
    from harbor.job import Job
    from harbor.models.job.config import JobConfig

    freeze_record = verify(output)
    if (output / "batch-started.json").exists():
        raise ValueError("Batch already started; automatic resume/retry is not permitted")
    plan = json.loads((output / "plan.json").read_text(encoding="utf-8"))
    hint = (ROOT / plan["hint_file"]).read_text(encoding="utf-8").strip()
    task_paths, staged = stage_tasks(output, freeze_record)
    load_api_key()
    save(output / "batch-started.json", {"started_at": now(), "run_order": plan["run_order"]})
    attempts = []
    async def execute(run_id):
        verify(output)
        verify_staged(task_paths, staged)
        variant = run_id.split("-")[0]
        hinted = "-hinted-" in run_id
        config = JobConfig.model_validate({
            "job_name": run_id, "jobs_dir": str(output / "harbor"),
            "n_attempts": 1, "n_concurrent_trials": 1, "retry": {"max_retries": 0},
            "agents": [{"import_path": plan["agent_import_path"], "model_name": plan["model"],
                        "skip_model_parsing": True,
                        "kwargs": {"benchmark_hint": hint if hinted else None,
                                   "benchmark_base_url": plan["base_url"]}}],
            "tasks": [{"path": str(task_paths[variant])}],
            "environment": {"type": "docker"},
        })
        attempt = {"run_id": run_id, "variant": variant, "hinted": hinted, "started_at": now(),
                   "status": "started", "pool": "hinted" if hinted else "all_unhinted"}
        attempts.append(attempt)
        save(output / "attempts.json", attempts)
        print(json.dumps(attempt), flush=True)
        try:
            job = await Job.create(config)
            result = await job.run()
            save(output / f"{run_id}-job-result.json", result.model_dump(mode="json"))
            attempt["status"] = "harbor_returned"
        except Exception as exc:
            # An exception is retained as an attempt and is never rerun.
            attempt.update(status="error", error_type=type(exc).__name__, error=str(exc)[:1000])
        attempt["completed_at"] = now()
        save(output / "attempts.json", attempts)
        try:
            verify(output)
            verify_staged(task_paths, staged)
        except Exception as exc:
            attempt.update(status="invalidated", invalidation_reason=str(exc)[:1000])
            save(output / "attempts.json", attempts)
            save(output / "batch-aborted.json", {"at": now(), "reason": "frozen_input_drift", "attempts": attempts})
            raise
        print(json.dumps(attempt), flush=True)
    # Launch whole jobs in fixed waves. Sessions within a job remain sequential.
    width = plan.get("max_parallel_jobs", 1)
    if width not in range(1, 5):
        raise ValueError("Invalid concurrency")
    for start in range(0, len(plan["run_order"]), width):
        wave = plan["run_order"][start:start + width]
        await asyncio.gather(*(execute(run_id) for run_id in wave))
    save(output / "batch-completed.json", {"completed_at": now(), "attempts": attempts,
                                          "all_frozen_inputs_unchanged": True})


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("action", choices=("freeze", "run", "verify"))
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--build-root", type=Path, default=DEFAULT_BUILD)
    args = parser.parse_args()
    output = args.output.resolve()
    if args.action == "freeze":
        freeze(output, args.build_root.resolve())
    elif args.action == "verify":
        record = verify(output)
        print(json.dumps({"unchanged": True, "files": len(record["source_files"])}))
    else:
        asyncio.run(run_batch(output))


if __name__ == "__main__":
    main()
