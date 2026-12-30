#!/bin/bash
set -euo pipefail
umask 022
V=$(cd "$(dirname "$0")" && pwd)
D=$(dirname "$(dirname "$V")")
. "$D/env.sh"
cd "$D/../.."
export PYTHONPATH="$V"
unset OPENAI_API_KEY OPENAI_BASE_URL PALE_LIVE PALE_DRY
job=$1
case "$job" in
  hint-*) mode=hinted ;;
  plain-*) mode=normal ;;
  *) exit 2 ;;
esac
export PALE_TRACE="$V/traces/$job" PALE_LIVE=batch
mkdir -p "$V/traces"
mkdir "$PALE_TRACE"
id=bistro-reunion-seating-rebook
git rev-parse HEAD > "$PALE_TRACE/revision"
(cd "$V"; shasum -a 256 -c freeze.sha256 >/dev/null)
cp "$V/freeze.sha256" "$PALE_TRACE/freeze.sha256"
harbor run -p "$V/$mode/$id" -a pale_gpt:PaleGPT -m openai/gpt-6.2-astra --jobs-dir "$V/jobs" --job-name "$job" --skip-credential-checks
python "$V/report.py" "$job"
python - "$V" "$job" <<'PY'
from pathlib import Path
import sys,json
v=Path(sys.argv[1]);job=sys.argv[2]
r=json.loads((v/'jobs'/job/'result.json').read_bytes())
assert r['stats']['n_errored_trials']==0 and r['stats']['n_completed_trials']==1
for s in ['s1','s2','s3']:
    rows=list(map(json.loads,(v/'traces'/job/s/'trajectory.jsonl').read_text().splitlines()))
    assert rows[-1]['kind']=='finish' and rows[0]['dry']==False
    assert all(r['model']=='gpt-6.2-astra' for r in rows if r['kind']=='response')
PY
