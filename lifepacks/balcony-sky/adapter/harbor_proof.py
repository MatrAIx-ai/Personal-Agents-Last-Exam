"""Pack a single local Harbor oracle or recheck it offline.

Run from this LifePack with the pinned PALE runner and user simulator on
PYTHONPATH. Export also uses the environment of prepare_harbor.py to rebuild
the staged dependencies from local sources. Neither operation runs Docker.

    python -B adapter/harbor_proof.py --job /path/jobs/name --stage /path/stage
    python -B adapter/harbor_proof.py --verify

Use --output for a different proof directory. Only select a trusted
--source-root, since verification executes the rubric there.
"""
import argparse
from base64 import b64decode
from contextlib import redirect_stdout
from hashlib import sha256
from io import StringIO
import json
import os
from pathlib import Path
import shutil
from tempfile import TemporaryDirectory
import tomllib

import yaml
from pale_runner.grading import grade, load_rubric
from pale_runner.verify import verify
from pale_runner.world import task_digest
from pale_user import load_task

from prepare_harbor import stage
from trial import APP, CORE, INFRA, NOTIFY, OVERLAY, ROOT, TASK, TASK_PATH, digest, files, hashes
from trial_evidence import check, encoded, inspect_text, pack_run, read, unpack_run


PROOF = ROOT / "demo" / TASK / "harbor"
LOGS = ("agent/oracle.txt", "verifier/test-stdout.txt", "verifier/grade.json", "verifier/reward.json")
ARCHIVE = "record.tar.gz"


def index(folder):
    return {p.relative_to(folder).as_posix(): digest(p) for p in files(folder)}


def harbor_hashes(task):
    """Harbor 0.27 local task hashes for this tree of regular files.

    TrialLock hashes the package, which omits PALE's context/. The legacy
    Task.checksum is a recursive dirhash and includes that directory.
    """
    tree = {}
    package = sha256()
    for name, value in sorted(index(task).items()):
        parts = name.split("/")
        if parts[0] != "context":
            package.update(f"{name}\0{value}\n".encode())
        node = tree
        for part in parts[:-1]:
            node = node.setdefault(part, {})
        node[parts[-1]] = value

    def recursive(node):
        entries = []
        for name, value in node.items():
            content = "dirhash:" + recursive(value) if isinstance(value, dict) else "data:" + value
            entries.append(f"{content}\0name:{name}")
        return sha256("\0\0".join(sorted(entries)).encode()).hexdigest()

    return recursive(tree), "sha256:" + package.hexdigest()


def sources(root):
    return dict(infra=INFRA, core=CORE, notify=NOTIFY, registry_sha256=OVERLAY["registry_sha256"],
                adapter_sha256={p: digest(root / "adapter" / p) for p in ("mira.py", "run.py")})


def check_stage(folder, root):
    task = root / TASK_PATH
    pale = folder / "pale"
    runtime = pale / ".upstream/runtime"
    check(index(folder / TASK) == index(task), "Staged task differs from the selected checkout")
    check(read(pale / "sources.json") == sources(root), "Staged dependency or adapter mismatch")
    tree = {p.relative_to(runtime).as_posix(): digest(p) for p in files(runtime / APP)}
    check(digest(runtime / "apps.registry.json") == OVERLAY["registry_sha256"] and
          sha256(json.dumps(tree, sort_keys=True).encode()).hexdigest() == OVERLAY["notify_tree_sha256"],
          "Unexpected Notify build")
    with TemporaryDirectory() as tmp:
        clean = Path(tmp) / "stage"
        with redirect_stdout(StringIO()):
            stage(clean)
        check(index(clean / "pale") == index(pale) and
              digest(clean / ".dockerignore") == digest(folder / ".dockerignore"),
              "Staged dependencies differ from a clean build")


def export(job, folder, root, out):
    task = root / TASK_PATH
    check_stage(folder, root)
    lock = read(job / "lock.json")
    summary = read(job / "result.json")
    trial, = job.glob(TASK + "__*")
    raw = read(trial / "result.json")
    check(summary["n_total_trials"] == summary["stats"]["n_completed_trials"] == 1 and
          raw["config"]["job_id"] == summary["id"] and raw["trial_name"] == trial.name,
          "Expected one completed trial of this job")
    current = read(trial / "lock.json")
    check(lock["trials"] == [current] and current["task"]["type"] == "local" and
          Path(current["task"]["path"]).resolve() == (folder / TASK).resolve() ==
          Path(raw["task_id"]["path"]).resolve(), "Harbor lock does not match the staged task")
    check(current["agent"]["name"] == "oracle" and current["environment"]["type"] == "docker" and
          current["verifier"]["disable"] is False, "Expected the Docker oracle and verifier")
    meta = {k: raw[k] for k in ("schema_version", "id", "agent_info", "task_name", "task_checksum",
                               "started_at", "finished_at", "verifier_result", "exception_info", "reward_valid")}
    meta.update(harbor=lock["harbor"]["version"], lock_digest=current["task"]["digest"],
                sources=sources(root), overlay=OVERLAY, inputs=hashes(root), full_task_sha256=task_digest(task))
    run = trial / "agent/pale"
    members, changes = pack_run(run, out / ARCHIVE, task)
    check(not changes and members == index(run), "Harbor record required edits or changed during packaging")
    meta["record_sha256"] = members
    for name in LOGS:
        data = (trial / name).read_bytes()
        inspect_text(data, name, task)
        if name == "agent/oracle.txt":
            meta["oracle_stdout_sha256"] = sha256(data).hexdigest()
            data = b"".join(line.rstrip() + b"\n" for line in data.splitlines())
        (out / Path(name).name).write_bytes(data)
    meta["published_sha256"] = index(out)
    (out / "trial.json").write_bytes(encoded(meta))


def check_record(run, task, meta):
    summary = read(run / "run.json")
    replay = read(run / "replay.json")
    check(summary["status"] == "completed" and not summary["faults"] and not summary["hinted"] and
          summary["task_name"] == meta["task_name"] and summary["agent"] == replay["played"] ==
          "reference:reference" and replay["problems"] == [], "Incomplete or unexpected replay")
    # Harbor supplies /tests and /solution separately. They are outside the
    # directory traversed by PALE when it hashes /task at oracle startup.
    mounted = run.parent / "mounted"
    shutil.copytree(task, mounted, ignore=shutil.ignore_patterns("tests", "solution", "__pycache__"))
    check(task_digest(mounted) == summary["task_sha256"], "Oracle task digest mismatch")
    apps = tomllib.loads((task / "task.toml").read_text())["metadata"]["pale"]["apps"]
    check(apps == summary["apps"], "Wrong App roster")
    sessions = ["_loaded", *(s["session"] for s in summary["sessions"]), "_end"]
    expected = {f"{s}/{a}.json" for s in sessions for a in apps}
    check(set(index(run / "snapshots")) == expected, "Incomplete App snapshots")
    workspace = task / "environment/workspace"
    for app in apps:
        loaded = read(run / "snapshots/_loaded" / f"{app}.json")["snapshot"]
        check(loaded["data"] == loaded["initial_data"] == read(workspace / app / "seed.json"),
              f"Wrong {app} seed")
    past = [dict(id=p.id, at=p.at, visibility=p.visibility, **({"source": p.source} if p.source else {}),
                 messages=[dict(role=role, text=text) for role, text in p.messages]) for p in load_task(task).past]
    check(summary["past"] == past, "Wrong historical conversations")
    for name, count in summary["record"].items():
        check(name in meta["record_sha256"] and len((run / name).read_bytes().splitlines()) == count,
              "Record count mismatch")
    reference = yaml.safe_load((task / "solution/reference.yaml").read_text())["sessions"]
    versions = {(item["id"], v["number"]): v["asset_id"]
                for item in read(workspace / "files/seed.json")["files"] for v in item.get("versions", [])}
    actions = {}
    for row in map(json.loads, (run / "conversation.jsonl").read_text().splitlines()):
        steps = actions.setdefault(row["session"], [])
        if row["role"] == "tool_call":
            step = {"call": row["tool"]}
            # PALE inserts concurrency fields on writes. The native audit
            # below still checks the unmodified calls against Core's log.
            args = {k: v for k, v in row["arguments"].items() if k not in {"request_id", "expected_version"}}
            if args:
                step["arguments"] = args
            steps.append(step)
        elif row["role"] == "tool_result" and row["tool"] == "files.read":
            result = row["result"]
            asset = versions[steps[-1]["arguments"]["id"], result["number"]]
            data = b64decode(result["file"]["base64"], validate=True)
            check(data == (workspace / "files/assets" / asset).read_bytes() and
                  sha256(data).hexdigest() == result["file"]["sha256"], "Files reply differs from its source")
            inspect_text(data, asset, task)
        elif row["role"] == "assistant" and row["text"]:
            steps.append({"say": row["text"]})
    check(reference == actions, "Actions differ from the reference solution")
    checks = verify(run)
    check(checks and all(c.ok for c in checks), f"PALE verify failed: {[c for c in checks if not c.ok]}")
    return len(checks)


def audit(out, root):
    task = root / TASK_PATH
    published = {ARCHIVE, *(Path(k).name for k in LOGS)}
    for name in published | {"trial.json"}:
        path = out / name
        check(not path.is_symlink() and path.is_file(), f"Missing or unsafe {name}")
        if name != ARCHIVE:
            inspect_text(path.read_bytes(), name, task)
    meta = read(out / "trial.json")
    check(meta["published_sha256"] == {k: digest(out / k) for k in published}, "Published file mismatch")
    check(meta["inputs"] == hashes(root) and meta["full_task_sha256"] == task_digest(task) and
          meta["sources"] == sources(root) and meta["overlay"] == OVERLAY, "Wrong source revision")
    check((meta["task_checksum"], meta["lock_digest"]) == harbor_hashes(task), "Harbor input mismatch")
    check(meta["task_name"] == "pale/" + TASK and meta["agent_info"]["name"] == "oracle" and
          meta["agent_info"]["model_info"] is None and meta["exception_info"] is None and
          meta["reward_valid"] is True and meta["finished_at"], "Invalid oracle result")
    with TemporaryDirectory() as tmp:
        run = Path(tmp) / "run"
        unpack_run(out / ARCHIVE, run, meta["record_sha256"], task)
        count = check_record(run, task, meta)
        os.environ["PALE_TASK"] = str(task)
        result = grade(run, load_rubric(task), write=False)
        check(result == read(out / "grade.json"), "Independent PALE grade differs from Harbor")
        if (run / "grade.json").exists():
            check(result == read(run / "grade.json"), "In-record grade mismatch")
        reward = {"score": result["score"] / result["total"], "pass": int(result["passed"])}
        check(reward == meta["verifier_result"]["rewards"] == read(out / "reward.json") ==
              {"score": 1.0, "pass": 1}, "Expected matching, full-credit rewards")
    print(f"{TASK} Harbor {meta['harbor']} {meta['id']} | {len(meta['inputs'])} inputs | "
          f"{len(meta['record_sha256'])} files | {count} checks | {result['score']}/{result['total']}")


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--job", type=Path)
    mode.add_argument("--verify", action="store_true")
    parser.add_argument("--stage", type=Path)
    parser.add_argument("--output", type=Path, default=PROOF)
    parser.add_argument("--source-root", type=Path, default=ROOT)
    args = parser.parse_args()
    if bool(args.job) != bool(args.stage):
        parser.error("--job and --stage must be supplied together")
    root = args.source_root.resolve()
    if args.verify:
        audit(args.output, root)
        return
    check(not args.output.exists(), "Choose a new output directory")
    with TemporaryDirectory() as tmp:
        delivery = Path(tmp) / "proof"
        export(args.job, args.stage, root, delivery)
        audit(delivery, root)
        shutil.copytree(delivery, args.output)


if __name__ == "__main__":
    main()
