#!/bin/bash
# Use fresh directories. No Codex calls or model credentials are needed here.
set -euo pipefail
driver="$(cd "$(dirname "$0")" && pwd)/harbor_driver"
slug="$(basename "$(dirname "$(dirname "$driver")")")"
builds="$(cd "$1" && pwd)"
dest="$2"
mkdir "$dest"
cp -R "$builds/$slug-plain" "$builds/$slug-alternative"
python -B - "$builds/$slug-alternative" <<'PY'
from pathlib import Path
import sys
for solve in Path(sys.argv[1]).glob('steps/*/solution/solve.sh'):
    text=solve.read_text()
    before='bash "$DIR/reference/solve.sh"'
    assert text.count(before)==1
    solve.write_text(text.replace(before,'PALE_SOLUTION_VARIANT=alt '+before))
PY
for kind in reference plumbing probe nop alternative; do
  arm=plain
  case "$kind" in
    probe|alternative) arm="$kind" ;;
  esac
  python -B "$driver/trial.py" "$builds/$slug-$arm" "$dest/$kind" "$kind" "$kind"
done
