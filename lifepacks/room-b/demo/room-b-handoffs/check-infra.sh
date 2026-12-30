#!/usr/bin/env bash
# Optional schema conversion for offline PALE-Infra checks. No model or service calls.
set -euo pipefail
export PYTHONDONTWRITEBYTECODE=1
demo=$(cd "$(dirname "$0")" && pwd)
runner=${PALE_RUN:-pale-run}
root=$(mktemp -d "${TMPDIR:-/tmp}/room-b-infra.XXXXXXXX")
echo "Infra check copies in $root"
for arm in primary control; do
  package="$root/$arm"
  if [[ $arm == primary ]]; then
    python3 "$demo/infra_check.py" "$package"
  else
    python3 "$demo/infra_check.py" "$package" --control
  fi
  "$runner" lifepack check --delivery "$package"
  "$runner" lifepack coverage "$package/tasks/room-b-handoffs" --out "$root/$arm-coverage.json"
  "$runner" check "$package/tasks/room-b-handoffs" --all
done
