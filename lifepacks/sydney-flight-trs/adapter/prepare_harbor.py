"""Stage a clean, offline Harbor oracle build from three pinned source trees."""
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys

import yaml
import tzdata

from airline import APP, CORE, PALEAIR

INFRA = "fbc31b34920c97a030b5855010d3008a529804d0"
PACK = Path(__file__).resolve().parents[1]
TASK = "sydney-flight-trs"
SKIP = shutil.ignore_patterns("__pycache__", "*.pyc", "*.so", ".DS_Store", ".git", ".env*")


def archive(source, revision, paths, target):
    target.mkdir(parents=True, exist_ok=True)
    raw = subprocess.check_output(["git", "-C", source, "archive", revision, *paths])
    subprocess.run(["tar", "-xf", "-", "-C", target], input=raw, check=True)


def stage(out):
    infra = Path(os.environ["INFRA"]).resolve()
    air = Path(os.environ["PALEAIR_REPO"]).resolve()
    if (yaml.__version__, tzdata.__version__) != ("6.0.4", "2026.6"):
        raise ValueError("Stage with PyYAML 6.0.4 and tzdata 2026.6")
    if PACK in out.parents or not out.is_absolute():
        raise ValueError("Choose a new staging directory outside this package")
    out.mkdir(parents=True, exist_ok=False)
    root = out / "pale"
    runtime = root / ".upstream/runtime"
    archive(infra, INFRA, ["runner/src", "runner/runtime.lock.json", "user-sim/src",
                           "docker/harbor-task.sh", "LICENSE"], root)
    archive(infra / ".upstream/runtime", CORE,
            ["apps", "examples", "runtime", "apps.registry.json", "package.json", "LICENSE"], runtime)
    # No photo collection, GUI photo assets, sample solutions or upstream run logs.
    parts = ("app.json", "contribution", "fixtures", "LICENSE", "plugin.cjs",
             "schemas", "service.cjs", "src", "tools.json", "assets", "README.md", "gui/app.js")
    archive(air, PALEAIR, [APP / part for part in parts], runtime)
    registry = runtime / "apps.registry.json"
    data = json.loads(registry.read_text())
    data["apps"].append({"app_id": "paleair", "version": "1.0.0", "path": APP.as_posix()})
    registry.write_text(json.dumps(data, indent=2) + "\n")
    subprocess.run(["node", "-e", "require('./runtime/core/registry.cjs').load('apps.registry.json')"],
                   cwd=runtime, check=True)
    # The local and Docker builds must use byte-identical run-time PaleAir files.
    if os.environ.get("PALE_RUNTIME"):
        local = Path(os.environ["PALE_RUNTIME"])
        for file in [registry, *((runtime / APP).rglob("*"))]:
            if file.is_file() and file.read_bytes() != (local / file.relative_to(runtime)).read_bytes():
                raise ValueError("Mismatched runtime build: " + str(file.relative_to(runtime)))
    metadata = {"infra": INFRA, "core": CORE, "paleair": PALEAIR,
                "registry_sha256": hashlib.sha256(registry.read_bytes()).hexdigest()}
    for module in [yaml, tzdata]:
        shutil.copytree(Path(module.__file__).parent, root / "libs" / module.__name__, ignore=SKIP)
    (root / "adapter").mkdir()
    metadata["adapter_sha256"] = {}
    for name in ("airline.py", "airline.cjs", "yue.py", "run.py", "worksheet.py"):
        shutil.copyfile(PACK / "adapter" / name, root / "adapter" / name)
        metadata["adapter_sha256"][name] = hashlib.sha256((root / "adapter" / name).read_bytes()).hexdigest()
    (root / "sources.json").write_text(json.dumps(metadata, indent=2) + "\n")
    task = PACK / "tasks" / TASK
    if any(path.is_symlink() for path in task.rglob("*")):
        raise ValueError("Task files must not be symlinks")
    shutil.copytree(task, out / TASK, ignore=SKIP)
    (out / ".dockerignore").write_text(f"{TASK}/solution\n{TASK}/tests\n")
    print(out / TASK)


if __name__ == "__main__":
    stage(Path(sys.argv[1]).resolve())
