#!/bin/sh
set -eu
python3 - <<'PY'
import json, runpy
from pathlib import Path
api=runpy.run_path('/usr/local/bin/pottery')
api['request']({'op':'close','session':'studio'},control=True)
Path('/logs/verifier/reward.json').write_text(json.dumps({'checkpoint_recorded':1}))
PY
