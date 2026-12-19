#!/usr/bin/env bash
set -euo pipefail
p=lifepacks/inez-calder
t=$p/tasks/fixture-swap-limit
out=${1:-.artifacts/fg17-check}
mkdir -p "$out"
node scripts/lifepack/manifest.cjs "$p" --check
node scripts/lifepack/to-harbor.cjs "$t" --out "$out/fixture-swap-limit"
node scripts/lifepack/to-harbor.cjs "$t" --out "$out/fixture-swap-limit.probe" --probe
for name in reference nop probe; do
  dir="$out/fixture-swap-limit"
  agent=oracle
  if [[ $name == nop ]]; then agent=nop; fi
  if [[ $name == probe ]]; then dir="$dir.probe"; fi
  harbor run -p "$dir" -a "$agent" --jobs-dir "$out/jobs" --job-name "$name"
done
python3 "$p/authoring/fixture-swap-limit/check-harbor.py" "$out/jobs" | tee "$out/checks.json"
