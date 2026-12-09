"""Pilot-only, bounded operator wait. The frozen interpreter owns all decisions."""
import base64
import hashlib
import json
import os
import tempfile
import time
from pathlib import Path
from interpret_frozen import interpret_roster as frozen_interpret, ReviewRequired

CONTROL = Path("/opt/pale-task/private")
# A single process has one cumulative wait budget across all saved versions.
DEADLINE = time.monotonic() + 3000


def interpret_roster(raw, reviews_path=None):
    if isinstance(raw, str):
        raw = raw.encode("utf-8")
    sha = hashlib.sha256(raw).hexdigest()
    decision = CONTROL / "operator-decisions" / (sha+".json")
    try:
        return frozen_interpret(raw, decision if decision.is_file() else reviews_path)
    except ReviewRequired as unknown:
        assert unknown.sha256 == sha
        reason = unknown.reason
    role = "verifier" if Path(__file__).parent.name == "tests" else "controller"
    folder = CONTROL / "operator-requests"
    # Each committed request is immutable. The public study environment has no
    # permission to traverse its protected parent, including during the wait.
    path = folder / (sha+"."+role+".json")
    request = {"status":"pending","role":role,"sha256":sha,"raw_base64":base64.b64encode(raw).decode(),
               "reason":reason,"observed_unix":int(time.time()),"wait_remaining_seconds":max(0,int(DEADLINE-time.monotonic()))}
    if not path.exists():
        with tempfile.NamedTemporaryFile(dir=folder,mode="w",delete=False) as temporary:
            json.dump(request,temporary,ensure_ascii=False)
            temporary.flush()
            os.fsync(temporary.fileno())
            os.fchmod(temporary.fileno(),0o644)
        os.replace(temporary.name,path)
    while time.monotonic() < DEADLINE and not decision.is_file():
        time.sleep(1)
    if not decision.is_file():
        raise ReviewRequired(sha, "Pilot operator wait expired; source remains ungraded")
    result = frozen_interpret(raw, decision)
    receipt = folder / (sha+"."+role+".accepted.json")
    receipt.write_text(json.dumps({"status":"interpreted",**result[1]},ensure_ascii=False))
    receipt.chmod(0o644)
    return result
