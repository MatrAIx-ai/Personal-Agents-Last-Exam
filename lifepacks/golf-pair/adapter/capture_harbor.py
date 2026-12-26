"""Export one completed Harbor oracle trial and check its provenance."""

from __future__ import annotations
import gzip
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
import sys
import tarfile
from evidence import check, inspect_text, PUBLIC_NAME
from harbor_proof import ROOT, TASK, PROOF, read, main as verify


def save(path, value):
    raw = (json.dumps(value, indent=2, ensure_ascii=False) + "\n").encode()
    inspect_text(raw, path.name)
    path.write_bytes(raw)


def capture(job):
    (trial,) = job.glob("golf-pair__*")
    result = read(trial / "result.json")
    check(result["agent_info"]["name"] == "oracle", "Expected a scripted oracle")
    check(
        not result["exception_info"]
        and result["verifier_result"]["rewards"] == {"score": 1.0, "pass": 1},
        "Oracle or verification failed",
    )
    meta = {
        k: result[k]
        for k in (
            "trial_name",
            "task_checksum",
            "agent_info",
            "verifier_result",
            "started_at",
            "finished_at",
            "exception_info",
        )
    }
    meta["harbor"] = "0.27.0"
    files = sorted(p for p in TASK.rglob("*") if p.is_file() and "__pycache__" not in p.parts)
    meta["inputs"] = {
        p.relative_to(ROOT).as_posix(): sha256(p.read_bytes()).hexdigest()
        for p in files + [ROOT / "adapter/prepare_harbor.py"]
    }
    PROOF.mkdir(parents=True, exist_ok=False)
    record = trial / "agent/pale"
    archive = PROOF / "oracle.tar.gz"
    with (
        archive.open("xb") as target,
        gzip.GzipFile(filename="", fileobj=target, mode="wb", mtime=0) as file,
        tarfile.open(fileobj=file, mode="w|") as tar,
    ):
        for p in sorted(record.rglob("*")):
            check(not p.is_symlink(), "Unexpected link")
            if p.is_file():
                path = p.relative_to(record)
                check(all(PUBLIC_NAME.fullmatch(x) for x in path.parts), "Unsafe archive path")
                data = p.read_bytes()
                inspect_text(data, path.as_posix())
                info = tarfile.TarInfo(path.as_posix())
                info.size = len(data)
                tar.addfile(info, BytesIO(data))
    meta["record_sha256"] = sha256(archive.read_bytes()).hexdigest()
    save(PROOF / "trial.json", meta)
    for name in ("grade.json", "reward.json"):
        save(PROOF / name, read(trial / "verifier" / name))
    verify()


if __name__ == "__main__":
    capture(Path(sys.argv[1]))
