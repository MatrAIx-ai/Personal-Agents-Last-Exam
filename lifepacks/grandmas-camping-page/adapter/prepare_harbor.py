"""Stage the Harbor build from clean pinned sources, without local credentials or Git metadata."""
import os
from pathlib import Path
import shutil
import subprocess
import sys
import yaml
import tzdata

INFRA = "fbc31b34920c97a030b5855010d3008a529804d0"
RUNTIME = "25d559778696dff849bb88fcca03f325185f2599"
PACKAGE = Path(__file__).resolve().parents[1]
TASK = "grandmas-camping-page"


def archive(repo, revision, paths, output):
    output.mkdir(parents=True, exist_ok=True)
    raw = subprocess.check_output(["git", "-C", repo, "archive", revision, *paths])
    subprocess.run(["tar", "-xf", "-", "-C", output], input=raw, check=True)


def stage(dest):
    infra = Path(os.environ["INFRA"])
    if yaml.__version__ != "6.0.4" or tzdata.__version__ != "2026.6":
        raise ValueError("Install PyYAML 6.0.4 and tzdata 2026.6 before staging")
    dest.mkdir(parents=True, exist_ok=False)
    root = dest / "pale"
    archive(infra, INFRA, ["runner/src", "runner/runtime.lock.json", "user-sim/src",
                           "docker/harbor-task.sh", "LICENSE"], root)
    archive(Path(os.environ["PALE_RUNTIME"]), RUNTIME, ["apps", "examples", "runtime", "apps.registry.json",
            "package.json", "LICENSE"], root / ".upstream/runtime")
    for module in (yaml, tzdata):
        shutil.copytree(Path(module.__file__).parent, root / "libs" / module.__name__,
                        ignore=shutil.ignore_patterns("*.so", "*.pyc", "__pycache__"))
    libs=Path(os.environ["PALE_LINUX_LIBS"])
    if not all((libs/k).exists() for k in ["pillow-11.1.0.dist-info", "pymupdf-1.26.5.dist-info"]):
        raise ValueError("Supply pinned Linux Pillow and PyMuPDF wheels installed to PALE_LINUX_LIBS")
    for part in ("pymupdf", "PIL", "pillow.libs"):
        shutil.copytree(libs/part,root/"libs"/part,ignore=shutil.ignore_patterns("__pycache__", "*.pyc"))
    (root / "adapter").mkdir()
    for part in ("run.py","printing.py"):
        shutil.copy2(PACKAGE / "adapter" / part, root / "adapter" / part)
    shutil.copytree(PACKAGE / "tasks" / TASK, dest / TASK, ignore=shutil.ignore_patterns("__pycache__"))
    (dest / ".dockerignore").write_text(f"{TASK}/tests\n{TASK}/solution\n")
    print(dest / TASK)


if __name__ == "__main__":
    stage(Path(sys.argv[1]).resolve())
