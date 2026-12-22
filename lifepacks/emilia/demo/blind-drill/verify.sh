#!/usr/bin/env bash
# Run from the repository root. All generated builds and runs stay in scratch.
set -euo pipefail
export PYTHONDONTWRITEBYTECODE=1
pack=$(cd "$(dirname "$0")/../.." && pwd)
task=$pack/tasks/blind-drill
demo=$pack/demo/blind-drill
tools=scripts/lifepack
root=$(mktemp -d "${TMPDIR:-/tmp}/emilia-check.XXXXXXXX")
# mktemp keeps the host directory private. The generated step files need
# ordinary read permissions when Harbor copies them into the agent account.
umask 022
echo "Reproduction directory $root"
node "$tools/manifest.cjs" "$pack" --check
python3 "$demo/audit.py" --copy-to "$root/control-package" > "$root/audit.json"
diff -u "$demo/evidence/audit.json" "$root/audit.json"
node "$tools/manifest.cjs" "$root/control-package"
for history in primary control; do
  source=$task
  if [[ $history == control ]]; then source=$root/control-package/tasks/blind-drill; fi
  node "$tools/to-harbor.cjs" "$source" --out "$root/$history"
  node "$tools/to-harbor.cjs" "$source" --out "$root/$history-hinted" --hinted
  node "$tools/local-run.cjs" "$root/$history" --check | tee "$root/$history-cases.log"
  node "$tools/local-run.cjs" "$root/$history-hinted" --agent oracle | tee "$root/$history-hinted.log"
done
python3 "$demo/check.py" "$root"

if [[ ${1:-} == --harbor ]]; then
  node "$tools/to-harbor.cjs" "$task" --out "$root/probe" --probe
  run_trial() {
    harbor run -p "$root/$1" -a "$2" --jobs-dir "$root/jobs" --job-name "$3" -n 1
  }
  run_trial primary oracle reference
  run_trial control oracle alternate
  run_trial primary nop nop
  run_trial probe oracle isolation
  python3 "$demo/check.py" "$root" --harbor
fi
