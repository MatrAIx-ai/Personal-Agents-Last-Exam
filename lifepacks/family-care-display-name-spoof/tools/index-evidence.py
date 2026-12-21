"""Index the local replays, Harbor jobs, validation logs and their input pins."""
from pathlib import Path
import hashlib
import json

root = Path(__file__).resolve().parents[1]
catalog = json.loads((root / "manifest.json").read_text())
id = catalog["tasks"][0]["id"]
task = root / "tasks" / id
evidence = root / "demo" / id / "evidence"
plans = json.loads((task / "solution/variants.json").read_text())["variants"]
runs = []


def digest(file):
    return hashlib.sha256(file.read_bytes()).hexdigest()


for name in [c["id"] for c in plans] + ["nop"]:
    run = evidence / "runs" / name
    config = json.loads((run / "run.json").read_text())
    score = json.loads((run / "outcome.json").read_text())
    runs.append(dict(id=name, task_id=id, kind="do-nothing" if name == "nop" else "scripted",
                     variant=config["variant"], hinted=config["hinted"], started_at=config["started_at"],
                     wall_seconds=config["wall_seconds"], sessions=config["sessions"],
                     simulated_start=config["simulated_start"], simulated_last_action=config["simulated_last_action"],
                     score=score["score"], max_score=score["max_score"], normalized=score["normalized"],
                     full_pass=score["pass"], expected=score["expected"], control=score["control"],
                     forbidden=[k for k,v in score["forbidden"].items() if v["triggered"]],
                     artifacts={str(f.relative_to(evidence)): digest(f) for f in sorted(run.iterdir()) if f.is_file()}))

validation = evidence / "runs/validation"
harbor_jobs = {}
for job in sorted((evidence / "runs").glob("harbor-*")):
    trial_file, = job.glob("*/result.json")
    trial = json.loads(trial_file.read_text())
    harbor_jobs[job.name] = dict(variant=trial["task_name"], agent=trial["agent_info"]["name"],
                                rewards=trial["verifier_result"]["rewards"],
                                artifacts={str(f.relative_to(evidence)): digest(f)
                                           for f in sorted(job.rglob("*")) if f.is_file()})

manifest = dict(schema="family-care.evidence/1", package_id=id, package_version=catalog["package_version"],
                proposal_blob=catalog["tasks"][0]["proposal_blob"], execution="harbor-steps local-run and Harbor Docker",
                model=None, tokens=None, cost_usd=0, judge="provisional keyword scores for the recorded runs",
                dependency_manifest="../../../manifest.json", dependency_lock_sha256=digest(root / "deps.lock.json"),
                budget="See tasks/family-care-display-name-spoof/task.toml for Harbor limits. Local replays use no model budget.",
                seed="Fixed family workspace. Each run starts from fresh state.",
                inputs={str(f.relative_to(root)): digest(f) for f in sorted(task.rglob("*"))
                        if f.is_file() and "__pycache__" not in f.parts},
                history="history-coverage.json", analysis="failure-analysis.md",
                calibration={name: digest(evidence / name) for name in ("judge-calibration.json", "judge-calibration.md")},
                planned_model_runs=dict(pilot="pending", official="pending"),
                validation={str(f.relative_to(evidence)): digest(f) for f in sorted(validation.iterdir()) if f.is_file()},
                runs=runs, harbor_jobs=harbor_jobs)
(evidence / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n")
