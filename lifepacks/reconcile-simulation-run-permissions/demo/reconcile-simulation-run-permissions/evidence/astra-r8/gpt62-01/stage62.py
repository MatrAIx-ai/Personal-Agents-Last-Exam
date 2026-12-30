"""Prepare a separate GPT-6.2 controller from the pinned R8 sources."""
import hashlib
import json
from pathlib import Path

if not __debug__:
    raise RuntimeError("enable assertions")

manifest = json.loads(Path("manifest.json").read_bytes())["files"]
dest = Path("authoring62")
dest.mkdir()
edits = {
    "cp21_transport.py": [
        ('MODEL = "gpt-6-astra"', 'MODEL = "gpt-6.2-astra"'),
        ("(25 * (prompt - cached) + 1) // 2 + cached + 50 * output",
         "10 * (prompt - cached) + (2 * cached + 4) // 5 + 40 * output"),
        ("2 * cost - 25 * output", "2 * cost - 20 * output")],
    "test_cp21_transport.py": [
        ("2090000", "1536000"), ("6000000", "4800000"), ("8250000", "6600000"),
        ("(25 * estimate + 1) // 2 + 50 * MAX_OUTPUT", "10 * estimate + 40 * MAX_OUTPUT"),
        ("875 + 30 + 350", "700 + 12 + 280")]}
for name in ("native-batch.py", "native-build.py", "cp21_responses.py", "wire-budget.py", *edits):
    source = Path("authoring") / name
    raw = source.read_bytes()
    assert hashlib.sha256(raw).hexdigest() == manifest[source.as_posix()]
    for previous, replacement in edits.get(name, []):
        assert raw.count(previous.encode()) == 1, previous
        raw = raw.replace(previous.encode(), replacement.encode())
    (dest/name).write_bytes(raw)
    print(name, hashlib.sha256(raw).hexdigest())
