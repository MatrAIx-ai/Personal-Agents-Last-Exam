"""Build new frozen qualification directories. Never starts a paid run."""

import hashlib
import json
import subprocess
import sys
from pathlib import Path
from urllib.parse import urlsplit
from importlib.metadata import version

from harbor.models.task.task import Task

pack = Path(__file__).resolve().parents[1]
root = pack.parents[1]
task = pack / "tasks" / pack.name


def sha(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()


def prepare(config, output):
    if version("harbor") != "0.27.0":
        raise ValueError("Expected Harbor 0.27.0")
    if set(config) != {"mode", "model", "endpoint"} or config["mode"] != "semantic":
        raise ValueError(
            "Use only mode=semantic, model and endpoint, without credentials"
        )
    url = urlsplit(config["endpoint"])
    if (
        url.scheme != "https"
        or not url.hostname
        or url.username
        or url.password
        or url.query
        or url.fragment
    ):
        raise ValueError("Expected HTTPS completion endpoint without credentials")
    if not config["model"].strip() or any(
        t in config["model"].lower() for t in ["latest", "placeholder"]
    ):
        raise ValueError("Supply the exact frozen judge model")

    def node(script, *args):
        subprocess.run(
            ["node", root / "scripts/lifepack" / script, *args], cwd=root, check=True
        )

    node("manifest.cjs", pack, "--check")
    output.mkdir(parents=True, exist_ok=False)
    for name, flags in [
        ("plain", []),
        ("hinted", ["--hinted"]),
        ("probe", ["--probe"]),
    ]:
        dest = output / name
        node("to-harbor.cjs", task, "--out", dest, *flags)
        if name != "probe":
            (dest / "tests/judge.json").write_text(
                json.dumps(config, sort_keys=True) + "\n"
            )
        parsed = Task(dest)
        if (
            len(parsed.config.steps) != 1
            or parsed.config.verifier.environment_mode != "separate"
        ):
            raise ValueError("Expected a single session with a separate verifier")
    for file in (output / "plain/tests").rglob("*"):
        if file.is_file() and sha(file) != sha(
            output / "hinted" / file.relative_to(output / "plain")
        ):
            raise ValueError("Verifier drift")
    (output / "source.sha256").write_text(sha(pack / "manifest.json") + "\n")
    files = sorted(p for p in output.rglob("*") if p.is_file())
    (output / "SHA256SUMS").write_text(
        "".join(f"{sha(p)}  {p.relative_to(output)}\n" for p in files)
    )
    print("Prepared only. No Docker invocation or provider call.")


if __name__ == "__main__":
    prepare(json.loads(Path(sys.argv[1]).read_text()), Path(sys.argv[2]).resolve())
