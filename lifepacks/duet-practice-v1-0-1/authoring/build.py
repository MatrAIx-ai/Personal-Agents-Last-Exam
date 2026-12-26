"""Stage duet-practice as a two-step Harbor 0.27.0 task for Linux or WSL."""
from __future__ import annotations

import argparse
import hashlib
import io
import json
from pathlib import Path
import runpy
import secrets
import subprocess
import sys
import tarfile

sys.dont_write_bytecode = True
ROOT = Path(__file__).resolve().parents[1]
TASK = ROOT / "tasks/duet-practice"
ADAPTER = "duet-harbor-core/1.0.1"
UPSTREAM = "40393ae0b3678ed39435542f184b6b4c48c08ea4"
STEPS = ("morning", "afternoon")
POLICIES = tuple(runpy.run_path(str(TASK / "solution/reference.py"))["POLICIES"]) + ("probe",)
PRIVATE = ("core.py", "bridge.cjs", "service.py", "door")
GRADER = ("test.sh", "test_outcomes.py", "rubrics.yaml")


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def vendor_archive(vendor):
    head = subprocess.check_output(["git", "-C", str(vendor), "rev-parse", "HEAD"], text=True).strip()
    if head != UPSTREAM:
        raise ValueError("Use the documented PALE checkout pinned at " + UPSTREAM)
    # Never read dirty or untracked checkout files into the build.
    data = subprocess.check_output(["git", "-C", str(vendor), "archive", "--format=tar", UPSTREAM,
        "runtime", "apps", "examples/apps/mail", "examples/apps/calendar",
        "apps.registry.json", "package.json", "LICENSE"])
    with tarfile.open(fileobj=io.BytesIO(data)) as stream:
        for member in stream:
            if member.name.startswith("/") or ".." in Path(member.name).parts or not (
                member.isfile() or member.isdir()
            ):
                raise ValueError("Disallowed file in vendor archive")
    return data


def write(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(value, encoding="utf-8", newline="\n")
    if path.suffix == ".sh" or path.name == "door":
        path.chmod(0o755)


def copy(source, target):
    if source.is_symlink() or not source.is_file():
        raise ValueError("Expected a regular file: " + str(source))
    write(target, source.read_text(encoding="utf-8"))


def sources():
    files = [ROOT / "adapter" / name for name in PRIVATE + ("verifier.py", "probe.py", "oracle.py")]
    files += [TASK / "tests" / name for name in GRADER + ("hints.md",)]
    files += [TASK / name for name in ("task.toml", "instruction.md", "context/timeline.yaml", "environment/Dockerfile",
              "environment/service-source/fixtures.py", "environment/service-source/world.py",
              "solution/reference.py", "solution/solve.sh")]
    files += [TASK / "context/permissions.yaml", *sorted((TASK / "context/user").glob("*.json")),
              *sorted((TASK / "environment/workspace").rglob("*.json"))]
    files += [ROOT / "authoring/build.py"]
    return {f.relative_to(ROOT).as_posix(): sha(f) for f in files}


def build(out, vendor, history="main", scenario="recital", policy="reference", hinted=False):
    if policy not in POLICIES:
        raise ValueError("Unknown control policy")
    out = Path(out).resolve()
    if out.exists() or out.is_relative_to(ROOT):
        raise ValueError("Select a fresh staging directory outside the package")
    source_snapshot = sources()
    source = TASK / "environment/service-source"
    fixtures = runpy.run_path(str(source / "fixtures.py"))
    if fixtures["SCHEMA"] != "duet-practice/1.0.1":
        raise ValueError("Unexpected simulator version")
    catalog = json.loads((TASK / "context/user/history.json").read_bytes())
    if catalog["source_ids"] != [r["id"] for r in fixtures["records"](history)]:
        raise ValueError("Declared and staged source IDs differ")
    requests = list(fixtures["REQUESTS"])
    if len(requests) != 2 or requests[0] != (TASK / "instruction.md").read_text(encoding="utf-8").strip():
        raise ValueError("Public opening mismatch")
    if fixtures["HINT"] != (TASK / "tests/hints.md").read_text(encoding="utf-8").strip().split("\n\n")[0]:
        raise ValueError("Documented hint mismatch")
    if history not in fixtures["HISTORIES"] or scenario not in fixtures["SCENARIOS"]:
        raise ValueError("Unsupported history or realization")
    hint = fixtures["HINT"] if hinted else ""
    if hint:
        requests[0] += "\n\n" + hint
    archive = vendor_archive(vendor)
    private = out / "environment/private"
    private.mkdir(parents=True)
    (out / "environment/pale.tar").write_bytes(archive)
    for name in PRIVATE:
        copy(ROOT / "adapter" / name, private / name)
    for name in ("world.py", "fixtures.py"):
        copy(source / name, private / "source" / name)
    copy(TASK / "context/timeline.yaml", private / "source/timeline.yaml")
    config = {"history": history, "scenario": scenario, "hint": hint,
              "session_tokens": [secrets.token_hex(32) for _ in STEPS]}
    write(private / "config.json", json.dumps(config) + "\n")
    for name in ("task.toml", "environment/Dockerfile"):
        copy(TASK / name, out / name)
    for name in GRADER:
        copy(TASK / "tests" / name, out / "tests" / name)
    copy(ROOT / "adapter/verifier.py", out / "tests/verifier.py")
    write(out / "instruction.md", requests[0] + "\n")
    for index, step in enumerate(STEPS):
        path = out / "steps" / step
        write(path / "instruction.md", requests[index] + "\n")
        write(path / "workdir/setup.sh", "#!/bin/bash\nset -euo pipefail\n"
              + "duet session " + config["session_tokens"][index]
              + " > /logs/agent/session-open.json\n"
              + "duet observe > /logs/agent/opening.json\nrm -f setup.sh\n")
        copy(ROOT / "adapter/oracle.py", path / "solution/oracle.py")
        if policy == "probe":
            copy(ROOT / "adapter/probe.py", path / "solution/probe.py")
        else:
            copy(TASK / "solution/reference.py", path / "solution/reference.py")
        oracle = (TASK / "solution/solve.sh").read_text(encoding="utf-8")
        write(path / "solution/solve.sh", oracle.replace('${1:-reference}', policy))
    if sources() != source_snapshot:
        raise RuntimeError("Sources changed while staging. Keep this build and start a new one.")
    manifest = {"schema": "duet-harbor-build/1", "package": "duet-practice-v1-0-1",
                "version": "1.0.1", "adapter": ADAPTER, "official_revision": UPSTREAM,
                "harbor": "0.27.0", "history": history, "scenario": scenario,
                "oracle": policy, "hinted": hinted, "sources": source_snapshot,
                "staged": {p.relative_to(out).as_posix(): sha(p) for p in sorted(out.rglob("*")) if p.is_file()}}
    write(out / "build.json", json.dumps(manifest, indent=2) + "\n")
    return manifest


if __name__ == "__main__":
    choices = runpy.run_path(str(TASK / "environment/service-source/fixtures.py"))
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--vendor", type=Path, default=ROOT.parents[1] / ".tmp/vendor/pale-40393ae")
    parser.add_argument("--history", choices=choices["HISTORIES"], default="main")
    parser.add_argument("--scenario", choices=choices["SCENARIOS"], default="recital")
    parser.add_argument("--policy", choices=POLICIES, default="reference")
    parser.add_argument("--hinted", action="store_true")
    args = parser.parse_args()
    result = build(args.output, args.vendor, args.history, args.scenario, args.policy, args.hinted)
    print(json.dumps({"staged": len(result["staged"]), "output": str(args.output)}))
