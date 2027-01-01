"""Bundle one successful Harbor oracle trial with the pinned task inputs."""
import argparse
from hashlib import sha256
from pathlib import Path
import tempfile
import shutil

from evidence import ROOT, TASK, read, check, pack_run, encoded, inspect_text

FIELDS = ["trial_name", "task_checksum", "agent_info", "verifier_result", "started_at",
          "finished_at", "exception_info"]


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("job", type=Path)
    cli.add_argument("--output", type=Path, default=ROOT / "demo" / TASK / "harbor")
    args = cli.parse_args()
    trial, = args.job.glob(TASK + "__*/result.json")
    result = read(trial)
    public = {key: result[key] for key in FIELDS}
    check(public["agent_info"]["name"] == "oracle", "Wrong agent")
    check(public["exception_info"] is None, "Oracle had an exception")
    check(public["verifier_result"]["rewards"] == {"score": 1, "pass": 1}, "Unexpected reward")
    public["harbor"] = "0.27.0"
    public["inputs"] = {item.relative_to(ROOT).as_posix(): sha256(item.read_bytes()).hexdigest()
                        for item in sorted((ROOT / "tasks" / TASK).rglob("*"))
                        if item.is_file() and "__pycache__" not in item.parts}
    with tempfile.TemporaryDirectory() as tmp:
        work = Path(tmp)
        oracle = work / "oracle.tar.gz"
        _, scrubbed = pack_run(trial.parent / "agent/pale", oracle)
        public.update(record_sha256=sha256(oracle.read_bytes()).hexdigest(), redactions=scrubbed)
        (work / "trial.json").write_bytes(encoded(public))
        for name in ["grade.json", "reward.json"]:
            shutil.copyfile(trial.parent / "verifier" / name, work / name)
        for item in work.glob("*.json"):
            inspect_text(item.read_bytes(), item.name)
        shutil.copytree(work, args.output)


if __name__ == "__main__":
    main()
