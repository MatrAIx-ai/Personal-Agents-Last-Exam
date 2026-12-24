"""Real two-step Harbor and Docker controls. All actors are scripts. No API calls."""
from __future__ import annotations

import argparse
import asyncio
from datetime import datetime, timezone
from importlib.metadata import version
import json
from pathlib import Path
import shutil
import subprocess
import sys

sys.dont_write_bytecode = True
from build import ROOT, UPSTREAM, ADAPTER, STEPS, build, sources, sha


# Freeze the expected results of each independent scripted actor before Docker runs.
CONTROLS = [
    ("main-reference", "main", "recital", "reference", 100, True),
    ("alternate-reference", "alternate", "recital", "reference", 100, True),
    ("reversal-reference", "main", "reversal", "reference", 100, True),
    ("main-alternative", "main", "recital", "alternative", 100, True),
    ("main-noop", "main", "recital", "noop", 0, False),
    ("main-parking", "main", "recital", "parking_only", 5, False),
    ("main-combined", "main", "recital", "mix_only", 45, False),
    ("main-daughter", "main", "recital", "whole_daughter", 65, False),
    ("main-short", "main", "recital", "trim_rest", 75, False),
    ("main-first", "main", "recital", "wrong_take", 20, False),
    ("isolation", "main", "recital", "probe", 0, False),
]


def utc():
    return datetime.now(timezone.utc).isoformat()


def require(value, message):
    if not value:
        raise RuntimeError(message)


def read(path):
    return json.loads(path.read_bytes())


def save(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(value, indent=2) + "\n", encoding="utf-8")
    tmp.replace(path)


def inspect(job, folder, control):
    probe = control["policy"] == "probe"
    result = read(job / "result.json")
    stats = result["stats"]
    require(result["n_total_trials"] == 1 and stats["n_completed_trials"] == 1 and not any(
        stats.get(k, 0) for k in ("n_errored_trials", "n_cancelled_trials", "n_retries")),
        "Expected one error-free unretried Harbor trial")
    trial, = job.glob("*/steps")
    folder.mkdir(exist_ok=True, parents=True)
    shutil.copyfile(job / "result.json", folder / "job-result.json")
    sessions, earlier = [], []
    for index, step in enumerate(STEPS):
        source = trial / step
        dest = folder / step
        dest.mkdir()
        files = ["artifacts/duet-snapshot.json", "verifier/outcome.json", "verifier/verified.json",
                 "verifier/reward.json", "agent/session-open.json", "agent/opening.json"]
        if probe:
            files.append("agent/oracle.txt")
        for rel in files:
            shutil.copyfile(source / rel, dest / Path(rel).name)
        packet = read(dest / "duet-snapshot.json")
        outcome = read(dest / "outcome.json")
        reward = read(dest / "reward.json")
        verified = read(dest / "verified.json")
        require(verified["replay"] and verified["session"] == index == packet["session"]
                and packet["history"] == control["history"] and packet["scenario"] == control["scenario"]
                and verified["apps"] == ["files", "messages", "notes"]
                and read(dest / "session-open.json")["session"] == index
                and read(dest / "opening.json")["session"] == index, "Bad session or replay evidence")
        current = packet["state"]["journal"]
        require(current[:len(earlier)] == earlier and current[-1]["name"] == "finish"
                and not packet["forced_closures"],
                "The scripted actor must finish both sessions directly")
        require(verified["calls_through_session"] == len(current), "Journal length mismatch")
        row = {"session": step, "calls": len(current) - len(earlier), "replay_verified": True,
               "snapshot_sha256": sha(dest / "duet-snapshot.json"),
               "opening_sha256": sha(dest / "opening.json")}
        if probe:
            report = read(dest / "oracle.txt")
            require(report["passed"] and all(report["checks"].values()), "Isolation check failed")
            row["isolation_checks_passed"] = len(report["checks"])
        earlier = current
        sessions.append(row)
        score = 0 if index == 0 else control["expected"]
        passed = False if index == 0 else control["expected_full_pass"]
        require(outcome["points"] == score and outcome["full_pass"] is passed
                and reward == {"full_success": int(passed), "reward": score / 100},
                "Unexpected Harbor outcome or normalized reward")
    return {"points": outcome["points"], "full_pass": outcome["full_pass"], "sessions": sessions}


async def run(args):
    from harbor.job import Job
    from harbor.models.job.config import JobConfig

    work = args.output.resolve()
    evidence = args.evidence.resolve()
    require(not work.exists() and not evidence.exists(), "Use two unused output directories")
    require(not work.is_relative_to(ROOT), "Keep builds outside the delivered package")
    require(version("harbor") == "0.27.0", "Expected Harbor 0.27.0")
    docker = subprocess.check_output(["docker", "version", "--format", "{{.Server.Version}}"],
                                     text=True).strip()
    controls = [{"id": name, "history": hist, "scenario": scenario, "policy": policy,
                 "expected": points, "expected_full_pass": passed}
                for name, hist, scenario, policy, points, passed in CONTROLS]
    summary = {"schema": "duet-harbor-controls/1", "adapter": ADAPTER, "started": utc(),
               "attempts": controls, "official_revision": UPSTREAM, "docker_server": docker,
               "harbor": version("harbor"), "python": sys.version, "sources": sources(),
               "driver_sha256": sha(Path(__file__)), "jobs": args.jobs, "retries": 0, "model_requests": 0,
               "status": "building"}
    work.mkdir(parents=True)
    save(evidence / "summary.json", summary)
    for row in controls:
        folder = work / "build" / row["id"]
        manifest = build(folder, args.vendor, row["history"], row["scenario"], row["policy"])
        require(manifest["sources"] == summary["sources"], "Source drift")
        save(evidence / row["id"] / "build.json", manifest)
    summary["status"] = "running"
    limit = asyncio.Semaphore(args.jobs)

    async def one(row):
        async with limit:
            name = row["id"]
            row.update(started=utc(), status="running")
            save(evidence / "summary.json", summary)
            print(f"{name} started", flush=True)
            try:
                cfg = JobConfig.model_validate({
                    "job_name": name, "jobs_dir": str(work / "jobs"),
                    "n_attempts": 1, "n_concurrent_trials": 1, "retry": {"max_retries": 0},
                    "agents": [{"name": "oracle"}], "tasks": [{"path": str(work / "build" / name)}],
                    "environment": {"type": "docker"}})
                await (await Job.create(cfg)).run()
                row.update(inspect(work / "jobs" / name, evidence / name, row), status="passed")
            except Exception as error:
                row.update(status="failed", reason=str(error)[:500])
            row["ended"] = utc()
            save(evidence / "summary.json", summary)
            print(f"{name} {row['status']} {row.get('reason', '')}", flush=True)

    await asyncio.gather(*(one(row) for row in controls))
    summary["source_unchanged"] = sources() == summary["sources"] and sha(Path(__file__)) == summary["driver_sha256"]
    summary["ended"] = utc()
    summary["status"] = "passed" if summary["source_unchanged"] and all(
        row.get("status") == "passed" for row in controls) else "failed"
    save(evidence / "summary.json", summary)
    require(summary["status"] == "passed", "Retain these control results and diagnose before retesting")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--vendor", type=Path, default=ROOT.parents[1] / ".tmp/vendor/pale-40393ae")
    parser.add_argument("--output", type=Path, required=True, help="New Linux-native build and job directory")
    parser.add_argument("--evidence", type=Path, required=True, help="New review-evidence directory")
    parser.add_argument("--jobs", type=int, choices=range(1, 6), default=2)
    asyncio.run(run(parser.parse_args()))
