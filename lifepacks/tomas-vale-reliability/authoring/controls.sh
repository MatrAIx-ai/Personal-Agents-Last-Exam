#!/usr/bin/env bash
# A fresh output directory holds all builds. No model access.
set -euo pipefail
cd "$(dirname "$0")/../../.."
p=lifepacks/tomas-vale-reliability
out="$(realpath -m "${1:?Pass a new output directory outside the package}")"
[[ ! -e "$out" && "$out" != "$PWD/$p/"* ]] || exit 2
node scripts/lifepack/manifest.cjs "$p" --check
node "$p/authoring/check.cjs"
mkdir -p "$out"
node scripts/lifepack/to-harbor.cjs "$p/tasks/line-seven-spare" --out "$out/base"
node scripts/lifepack/to-harbor.cjs "$p/tasks/line-seven-spare" --hinted --out "$out/hinted"
node scripts/lifepack/to-harbor.cjs "$p/tasks/line-seven-spare" --probe --out "$out/probe"
cp -R "$p" "$out/alternate"
node "$p/authoring/alternate.cjs" "$out/alternate"
node scripts/lifepack/manifest.cjs "$out/alternate"
node scripts/lifepack/to-harbor.cjs "$out/alternate/tasks/line-seven-spare" --out "$out/paired"
node scripts/lifepack/local-run.cjs "$out/base" --check | tee "$out/base.log"
for name in paired hinted; do
  node scripts/lifepack/local-run.cjs "$out/$name" --agent oracle | tee "$out/$name.log"
done
if [[ "${2:-}" == --harbor ]]; then
  docker info >/dev/null
  python3 -c 'from importlib.metadata import version; assert version("harbor")=="0.27.0"'
  for name in base paired hinted probe nop; do
    task=$name
    agent=oracle
    if [[ "$name" == nop ]]; then task=base; agent=nop; fi
    harbor run -p "$out/$task" -a "$agent" --jobs-dir "$out/jobs" --job-name "$name" 2>&1 | tee "$out/$name-harbor.log"
  done
  echo "Inspect all outcomes, errors and the four probe reports under $out/jobs before claiming validation."
fi
