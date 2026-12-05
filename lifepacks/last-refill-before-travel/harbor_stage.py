"""Stage a self-contained Harbor oracle, no-op or saved-action replay."""

import argparse
import json
from pathlib import Path
import shutil
import tarfile
import tempfile

from setup import APP, PACKAGE, PINS, ROOT, check_app


TASK = "last-refill-before-travel"
SOURCE = PACKAGE / "tasks" / TASK
ARCHIVE = "controller.tar.gz"
CLI = (PACKAGE / "cli.cjs").relative_to(ROOT).as_posix()
UNPACK = """work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
"""


def bundle(path):
    files = [ROOT / "runtime", ROOT / "apps.registry.json", ROOT / "package.json",
             PACKAGE / "cli.cjs", PACKAGE / "dependencies.json", SOURCE, APP / PINS["mendwell"]["path"]]
    with tarfile.open(path, "w:gz", compresslevel=2) as archive:
        for item in files:
            archive.add(item, arcname=item.relative_to(ROOT),
                        filter=lambda info: None if Path(info.name).name in {
                            ".git", "node_modules", "__pycache__", ".DS_Store"} else info)


def write_script(path, body):
    path.write_text("#!/bin/sh\nset -eu\n" + body.strip() + "\n")
    path.chmod(0o755)


def stage(target, variant, trace, noop):
    for name in ("environment", "tests", "solution"):
        (target / name).mkdir(parents=True)
    for name in ("instruction.md", "task.toml", "environment/Dockerfile"):
        shutil.copyfile(SOURCE / name, target / name)
    verifier = target / "tests"
    solution = target / "solution"
    bundle(verifier / ARCHIVE)
    if trace:
        record = json.loads(trace.read_text())
        if record["task"] != TASK or record["variant"] not in {"primary", "paired"}:
            raise ValueError("Unrecognized task or history in trace")
        if variant and variant != record["variant"]:
            raise ValueError("Trace history differs from --variant")
        variant = record["variant"]
        meta = trace.parent / "run.json"
        if meta.is_file():
            manifest = PACKAGE / "demo" / TASK / "evidence" / "manifest.json"
            if json.loads(meta.read_text())["task_fingerprint"] != json.loads(manifest.read_text())["task_fingerprint"]:
                raise ValueError("Use replay_archived.py for a different task revision")
        actions = []
        for event in record["events"]:
            if event["kind"] == "act":
                actions.append({key: event[key] for key in ("kind", "name", "args")})
            elif event["kind"] == "next":
                actions.append({"kind": "next"})
        (solution / "actions.json").write_text(json.dumps({"task": TASK, "variant": variant, "events": actions}))
        write_script(solution / "solve.sh", "cp /solution/actions.json /tmp/pale-actions.json")
    else:
        variant = variant or "primary"
        if noop:
            write_script(solution / "solve.sh", ":")
        else:
            shutil.copyfile(verifier / ARCHIVE, solution / ARCHIVE)
            write_script(solution / "solve.sh", UNPACK + f'''
tar xzf /solution/{ARCHIVE} -C "$work"
PALE_TRACE_OUT=/tmp/pale-actions.json node "$work/{CLI}" reference {TASK} {variant}
''')
    write_script(verifier / "test.sh", UNPACK + f'''
tar xzf /tests/{ARCHIVE} -C "$work"
mkdir -p /logs/verifier
if [ -f /tmp/pale-actions.json ]; then
    node -e 'if (require("/tmp/pale-actions.json").variant !== process.argv[1]) process.exit(1)' {variant}
    node "$work/{CLI}" grade {TASK} /tmp/pale-actions.json > /logs/verifier/rubric.json
else
    node "$work/{CLI}" noop {TASK} {variant} > /logs/verifier/rubric.json
fi
node -e 'const s = require("/logs/verifier/rubric.json"); console.log(JSON.stringify({{ normalized: s.normalized, full_pass: Number(s.passed) }}))' > /logs/verifier/reward.json
''')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("destination", type=Path, help="New directory for the staged Harbor task")
    parser.add_argument("--variant", choices=("primary", "paired"), help="Defaults to primary or the trace history")
    group = parser.add_mutually_exclusive_group()
    group.add_argument("--noop", action="store_true", help="Stage an empty oracle")
    group.add_argument("--trace", type=Path, help="Stage recorded actions as the oracle")
    args = parser.parse_args()
    target = args.destination.resolve()
    if target.exists():
        parser.error("Choose a new destination directory")
    check_app(APP)
    target.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=target.parent) as tmp:
        staged = Path(tmp) / TASK
        stage(staged, args.variant, args.trace, args.noop)
        staged.rename(target)
    print(f"Staged Harbor task in {target}")


if __name__ == "__main__":
    main()
