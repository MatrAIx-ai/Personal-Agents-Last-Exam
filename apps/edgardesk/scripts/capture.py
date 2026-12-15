from layout import *
import subprocess

host = subprocess.Popen(
    ["node", "apps/edgardesk/scripts/host.cjs", "2026-12-15T00:00:00-05:00"],
    stdin=subprocess.PIPE,
    stdout=subprocess.PIPE,
    text=True,
)
try:
    asyncio.run(run(json.loads(host.stdout.readline())["access"]))
finally:
    host.communicate()
for side in ("reference", "candidate"):
    data = json.loads((raw / (side + ".json")).read_text())
    assert len(data) == 10 and not any("measurement_error" in f for f in data.values())
    if side == "reference":
        for f in data.values():
            f.pop("shot")
    (base / (side + ".json")).write_text(json.dumps(data, indent=2) + "\n")
cmd = [
    "python3",
    "skills/env/skills/gui-layout-compare/scripts/layout_compare.py",
    str(base / "reference.json"),
    str(base / "candidate.json"),
    "--title",
    "SEC EDGAR and EdgarDesk · December 15, 2026",
]
with (base / "layout-compare.txt").open("w") as out:
    subprocess.run(cmd, stdout=out, check=True)
report = base / "layout-compare.txt"
report.write_text("\n".join(line.rstrip() for line in report.read_text().splitlines()) + "\n")
# Local-only paired review. The approved distribution excludes reference captures.
paired = json.loads((raw / "reference.json").read_text())
for facts in paired.values():
    facts["shot"] = Path(facts["shot"]).name
(raw / "local.json").write_text(json.dumps(paired, indent=2))
subprocess.run(
    [
        *cmd[:2],
        str(raw / "local.json"),
        str(base / "candidate.json"),
        "--report",
        str(raw / "report"),
        "--quiet",
    ],
    check=True,
)
from hashlib import sha256
from datetime import datetime, timezone

captures = {}
for key, facts in paired.items():
    file = raw / facts["shot"]
    captures[key] = dict(
        url=facts["url"],
        image=file.name,
        sha256=sha256(file.read_bytes()).hexdigest(),
        captured_at=datetime.fromtimestamp(
            file.stat().st_mtime, timezone.utc
        ).isoformat(),
    )
(base / "captures.json").write_text(json.dumps(captures, indent=2) + "\n")
