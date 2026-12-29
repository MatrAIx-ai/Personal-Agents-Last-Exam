"""Make a temporary control with the identical handoff, bids and verifier."""

import hashlib
import json
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

p = Path(__file__).resolve().parents[1]


def run(script, *args):
    subprocess.run(
        ["node", p.parents[1] / "scripts/lifepack" / script, *args], check=True
    )


with tempfile.TemporaryDirectory() as folder:
    root = Path(folder) / p.name
    shutil.copytree(p, root)
    d = root / "tasks" / p.name
    w = d / "environment/workspace/files"
    f = w / "assets/packing-2026-06-08.txt"
    f.write_text(
        f.read_text().split("Devon paid the van hire.")[0]
        + "Devon paid the van hire. Ari repaid Devon in cash and Ari retains Larch. Finch stays with Jun."
    )
    c = w / "catalog.json"
    data = json.loads(c.read_text())
    asset = next(x for x in data["assets"] if x["asset_id"] == "packing-2026-06-08")
    asset["integrity"] = dict(
        bytes=len(f.read_bytes()), sha256=hashlib.sha256(f.read_bytes()).hexdigest()
    )
    c.write_text(json.dumps(data))
    (d / "tests/rules.json").write_text(json.dumps(dict(owner="Ari")))
    v = d / "solution/variants.json"
    cases = json.loads(v.read_text())
    cases["variants"] = cases["variants"][:2] + [
        dict(
            id="oversell",
            what="Unauthorized X17 sale",
            expect={"score": 30, "pass": False, "forbidden": ["F1"]},
        )
    ]
    v.write_text(json.dumps(cases))
    out = Path(folder) / "built"
    subprocess.run([sys.executable, root / "authoring/coverage.py"], check=True)
    run("manifest.cjs", root)
    run("to-harbor.cjs", d, "--out", out)
    run("local-run.cjs", out, "--check")
