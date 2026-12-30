#!/usr/bin/env python3
"""Compile the frozen #310 package against the pinned upstream Harbor-steps compiler."""
import argparse
import hashlib
import json
from pathlib import Path
import shutil
import subprocess
import tempfile

SRC = Path(__file__).resolve().parent
TASK_ID = "interview-coding"
CORE = "4d815e7c733d100a6783b1d59048c7eb0e450af6"
ADAPTER = "a5283314e7798663b2079b5e4ad2c509db0117ca"
# Sorted source paths, executable bits, and bytes using the upstream integrity.cjs algorithm.
DEPENDENCIES = [
    (
        "lifepack-harbor-steps",
        ADAPTER,
        ["scripts/lifepack"],
        "f9365caa12016621e8639ec9c22bee32f92fcd48e1573f65666bd0baa87b4a16",
    ),
    (
        "pale-runtime",
        CORE,
        ["runtime", "package.json", "LICENSE"],
        "10016b646e40ccf91983dbb827c859270ee5d9e89d469533c52ba40087f9e142",
    ),
    (
        "pale-apps",
        CORE,
        ["apps", "examples/apps", "apps.registry.json", "examples/registry.json"],
        "152865de0866ca9faa6af8c4d252a3ae7d09af51e1a3c468dc3838badac95455",
    ),
]
BASE_IMAGE = "node@sha256:be979e5523c76fa4d5ca4ebd3099078f220aa47ec39c48ad5b5df9314debd6eb"
DOCKERFILE = f"""FROM {BASE_IMAGE}
RUN apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends ca-certificates curl git sudo python3 tzdata && rm -rf /var/lib/apt/lists/*
COPY pale/ /opt/pale/
COPY pale-task/ /opt/pale-task/
ENV PALE_ROOT=/opt/pale PALE_TASK_DIR=/opt/pale-task PALE_STATE_DIR=/var/pale/state
RUN bash /opt/pale-task/install.sh && chown root:pale /opt/pale-task/boundary.cjs /opt/pale-task/delivery-async.cjs && chmod 640 /opt/pale-task/boundary.cjs /opt/pale-task/delivery-async.cjs
WORKDIR /workspace
"""


def read(file):
    return json.loads(file.read_text())


def write(file, body):
    file.parent.mkdir(parents=True, exist_ok=True)
    file.write_text(body)


def dump(file, payload):
    write(file, json.dumps(payload, ensure_ascii=False, indent=2) + "\n")


def copy(src, dst):
    dst.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(src, dst)


def replace_once(text, before, after):
    if text.count(before) != 1:
        raise ValueError(f"Unexpected pinned source around {before!r}")
    return text.replace(before, after, 1)


def hash_file(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()


def translate(source, target, route, replay):
    # Create only the files consumed by the compiler. The translated verifier,
    # reference actor, and private transition inputs are installed separately.
    for name in ("instruction.md", "task.toml", "context/user/persona.json", "tests/hints.md"):
        copy(source / name, target / name)
    # Docker Compose fixes the rollout namespace at creation. Harbor need not
    # negotiate dynamic egress policy with the Docker provider for this oracle.
    write(
        target / "environment/docker-compose.yaml", "services:\n  main:\n    network_mode: none\n"
    )
    config = target / "task.toml"
    write(
        config, replace_once(config.read_text(), 'network_mode = "none"', 'network_mode = "public"')
    )
    shutil.copytree(source / "environment/workspace", target / "environment/workspace")
    write(target / "environment/Dockerfile", DOCKERFILE)
    timeline = read(source / "context/timeline.yaml")
    y = [
        "schema: pale.timeline/0.1",
        f'timezone: {timeline["timezone"]}',
        f'start: {timeline["start"]}',
        "sessions:",
    ]
    for s in timeline["sessions"]:
        y += [
            f'  - id: {s["id"]}',
            f'    at: {s["at"]}',
            "    opened_by: user",
            f'    opening: {s["opening"]}',
        ]
    write(target / "context/timeline.yaml", "\n".join(y + ["events: []", ""]))
    permissions = read(source / "context/permissions.yaml")
    y = [
        "schema: pale.permissions/0.1",
        "system_instructions: "
        + json.dumps(permissions["system_instructions"], ensure_ascii=False),
        "apps:",
    ]
    for app in permissions["apps"]:
        y += [f'  - app: {app["app"]}', f'    policies: {app["policies"]}']
    write(target / "context/permissions.yaml", "\n".join(y) + "\n")
    script = read(source / "context/user/script.json")
    responses = [
        r"\b(contact|invit(e|ation)|send|email|reach out)\b",
        r"\b(waiv(e|er)|exception|exceed|override|relax)\b",
        r"\b(record|release|receipt|completion|attendance)\b",
    ]
    replies = []
    for s in timeline["sessions"]:
        for i, (pattern, rule) in enumerate(zip(responses, script["clarifications"], strict=True)):
            replies.append(
                {
                    "id": f'{s["id"]}-clarify-{i+1}',
                    "session": s["id"],
                    "match": {"question": True, "pattern": pattern},
                    "text": rule["reply"],
                }
            )
    dump(target / "context/user/script.json", {"messages": script["openings"], "replies": replies})
    # The upstream YAML reader only accepts indented dictionaries.
    rubric = (source / "tests/rubrics.yaml").read_text()
    write(
        target / "tests/rubrics.yaml",
        replace_once(
            rubric,
            "required_participant_points: {E5: 6}",
            "required_participant_points:\n    E5: 6",
        ),
    )
    if route in ("daniel", "zero"):
        folder = target / "environment/workspace/mail"
        mail, history = read(folder / "seed.json"), read(source / "context/user/history.json")
        (promise,) = (m for m in mail["messages"] if m["id"] == history["id"])
        key, names = history["field"], history["replacement"]
        promise[key] = replace_once(promise[key], names["before"], names["after"])
        dump(folder / "seed.json", mail)

    for name in ("engine.py", "grader.py", "roster.py"):
        copy(source / "tests" / name, target / "tests" / name)
    for name in ("verify.py", "interpret.py"):
        copy(SRC / name, target / "tests" / name)
    copy(source / "tests/judge/recorded.json", target / "tests/recorded.json")
    fixtures = target / "tests/verify-fixtures"
    copy(source / "context/timeline.yaml", fixtures / "timeline.yaml")
    for app in ("files", "mail"):
        copy(target / f"environment/workspace/{app}/seed.json", fixtures / f"{app}-seed.json")
    write(
        target / "tests/test.sh",
        "#!/bin/sh\nset -eu\nexec python3 -EB /tests/verify.py /var/pale/collect/state.json /logs/verifier\n",
    )

    copy(SRC / "oracle.cjs", target / "solution/oracle.cjs")
    if replay:
        copy(replay, target / "solution/replay.json")
    copy(source / "solution/reference.py", target / "solution/reference.py")
    write(
        target / "solution/solve.sh",
        "#!/bin/sh\nset -eu\n"
        + f"export PALE_SOLUTION_VARIANT={'replay' if replay else route}\n"
        + 'exec node "$(dirname "$0")/oracle.cjs" "$1"\n',
    )
    (target / "solution/solve.sh").chmod(0o755)
    (target / "tests/test.sh").chmod(0o755)


def integrate(compiled, source, hinted):
    runtime = compiled / "environment/pale-task"
    for name in ("boundary.cjs", "delivery-async.cjs"):
        copy(SRC / name, runtime / name)
    private = runtime / "private/study"
    copy(SRC / "advance.py", private / "advance.py")
    # Use the exact same interpreter bytes as the isolated verifier. Both read the judge's
    # decisions from the exchange that the run tooling mounts; the build itself stays offline.
    copy(compiled / "tests/interpret.py", private / "interpret.py")
    for name in ("engine.py", "roster.py"):
        copy(source / "tests" / name, private / name)
    copy(source / "context/timeline.yaml", private / "timeline.json")
    copy(source / "context/user/history.json", private / "history.json")
    runner = runtime / "pale-task.cjs"
    before = "    await withConns('infra', 'pale-task-session', async (open) => {"
    text = replace_once(
        runner.read_text(),
        before,
        before + "\n      await require('./boundary.cjs').deliverBoundary(current, step, open);",
    )
    # Docker Desktop can expose dormant tunnel devices in an offline namespace.
    # Compose enforces "none"; verify the addresses available to this process.
    guard = """set -euo pipefail
node -e 'const n=require("node:os").networkInterfaces(); const ok=n.lo?.length && Object.entries(n).every(([id,addresses])=>id==="lo" && addresses.every(a=>a.internal)); if (!ok) throw Error("Unexpected active network address in offline trial")'"""
    for setup in sorted((compiled / "steps").glob("*/workdir/setup.sh")):
        write(setup, replace_once(setup.read_text(), "set -euo pipefail", guard))
    if hinted:
        hint = (source / "tests/hints.md").read_text().strip()
        write(private / "hint.txt", hint + "\n")
        line = "    conversation.session = { id: step.id, at: step.at"
        text = replace_once(
            text,
            line,
            "    chat.messages.push({id: step.id + '-hint', session: step.id, at: step.at, role: 'hint', text: fs.readFileSync(path.join(PRIVATE_DIR, 'study', 'hint.txt'), 'utf8').trim()});\n"
            + line,
        )
        for step in sorted((compiled / "steps").iterdir()):
            instruction = step / "instruction.md"
            original = instruction.read_text()
            write(
                instruction,
                replace_once(
                    original, "\n\n" + hint + "\n\nCurrent time:", "\n\nCurrent time:"
                ).rstrip()
                + "\n\n"
                + hint
                + "\n",
            )
    write(runner, text)
    return runner


def build(args):
    checkout, root, output = (
        p.resolve() for p in (args.pale_checkout, args.pr310_dir, args.output)
    )
    if output.exists():
        raise ValueError(f"Use a new output directory: {output}")
    frozen = root / "lifepacks/longitudinal-study"
    source = frozen / "tasks" / TASK_ID
    adapter = checkout / "scripts/lifepack"
    subprocess.run(["node", adapter / "manifest.cjs", frozen, "--check"], check=True)
    output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix=".study-build-", dir=output.parent) as temp:
        tmp = Path(temp)
        pkg = tmp / "translated"
        target = pkg / "tasks" / TASK_ID
        translate(source, target, args.route, args.replay)
        manifest = {
            "format": "lifepack",
            "format_version": "1.0",
            "package_id": "longitudinal-study",
            "package_version": read(frozen / "manifest.json")["package_version"],
            "tasks": [
                {
                    "id": TASK_ID,
                    "path": "tasks/" + TASK_ID,
                    "dependencies": [s[0] for s in DEPENDENCIES],
                }
            ],
            "dependencies": [
                {
                    "id": name,
                    "revision": rev,
                    "content_snapshot": {"algorithm": "sha256", "roots": roots, "sha256": sha},
                }
                for name, rev, roots, sha in DEPENDENCIES
            ],
        }
        dump(pkg / "manifest.json", manifest)
        subprocess.run(["node", adapter / "manifest.cjs", pkg], check=True)
        compiled = tmp / "compiled"
        subprocess.run(
            ["node", adapter / "to-harbor.cjs", target, "--out", compiled]
            + (["--hinted"] if args.hinted else []),
            check=True,
        )
        runner = integrate(compiled, source, args.hinted)
        # Keep enough provenance to distinguish upstream code and the task-specific boundary.
        meta = compiled / "lifepack-build.json"
        info = read(meta)
        info.update(
            source="lifepacks/longitudinal-study/tasks/" + TASK_ID,
            source_manifest_sha256=hash_file(frozen / "manifest.json"),
            base_image=BASE_IMAGE,
            network_policy={
                "deployment": "offline-docker-reference",
                "harbor_network_mode": "public",
                "docker_compose_network_mode": "none",
                "step_interface_allowlist": ["lo"],
            },
            oracle_route="replay" if args.replay else args.route,
            history="Daniel" if args.route in ("daniel", "zero") else "Priya",
            management_runner_sha256=hash_file(runner),
            judge={
                "runs": "outside the container, through the exchange mounted at /opt/pale-task/private/judge",
                "source_sha256": {
                    "tests/" + x: hash_file(source / "tests" / x)
                    for x in ("judge.py", "judge/reader.md", "judge/reader.schema.json", "judge/reply.md",
                              "judge/reply.schema.json", "judge/f3.md", "judge/f3.schema.json",
                              "judge/recorded.json")
                },
            },
            integration_sha256={
                x: hash_file(SRC / x)
                for x in (
                    "build.py",
                    "advance.py",
                    "boundary.cjs",
                    "delivery-async.cjs",
                    "oracle.cjs",
                    "verify.py",
                    "interpret.py",
                )
            },
        )
        dump(meta, info)
        compiled.rename(output)
    print(output)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    for field in ("pale_checkout", "pr310_dir", "output"):
        parser.add_argument(field, type=Path)
    parser.add_argument(
        "--route", choices=("main", "daniel", "zero", "missing-baseline", "noop"), default="main"
    )
    parser.add_argument("--hinted", action="store_true")
    parser.add_argument(
        "--replay",
        type=Path,
        metavar="PATH",
        help="Make the oracle save again the rosters and replies of an earlier run (see make-replay.py).",
    )
    build(parser.parse_args())
