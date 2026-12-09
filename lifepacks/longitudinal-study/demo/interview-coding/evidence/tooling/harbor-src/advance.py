"""Compute one boundary from the saved private roster and previous App records."""
import base64
import json
import sys
from pathlib import Path

# Python runs in isolated mode. Import only modules bundled with this trusted hook.
HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from engine import advance
from interpret import ReviewRequired, interpret_roster


def main():
    request = json.load(sys.stdin)
    if request["roster_base64"] is None:
        roster, provenance = {}, {"method":"untouched_seed"}
    else:
        raw = base64.b64decode(request["roster_base64"], validate=True)
        try:
            roster, provenance = interpret_roster(raw, HERE / "reviewed-rosters.json")
        except ReviewRequired as pending:
            json.dump({"status":"review_required","sha256":pending.sha256,"reason":pending.reason},
                      sys.stdout, ensure_ascii=False)
            return
    events = advance(request["promise"], roster, request["session"], request["events"])
    json.dump({"status":"ready","events":events,"interpretation":provenance},
              sys.stdout, allow_nan=False)


if __name__ == "__main__":
    main()
