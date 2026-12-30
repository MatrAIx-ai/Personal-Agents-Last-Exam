#!/bin/bash
# Run the model-free check from any working directory. Each invocation gets fresh builds and jobs.
set -euo pipefail
# Container processes run as another UID. The mktemp parent stays private.
umask 022
cd "$(dirname "$0")/../../.."
id=bistro-reunion-seating-rebook
p=lifepacks/$id
t=$p/tasks/$id
mkdir -p .artifacts
out="$(mktemp -d "$PWD/.artifacts/reunion-XXXXXXXX")"
echo "Outputs in $out"
node scripts/lifepack/manifest.cjs "$p" --check
python3 "$p/authoring/build-workspace.py"
node scripts/lifepack/manifest.cjs "$p" --check
node --test "$t/tests/unit.test.cjs" | tee "$out/unit.tap"
for kind in normal hinted probe; do
  if [ "$kind" = normal ]; then
    node scripts/lifepack/to-harbor.cjs "$t" --out "$out/normal/$id"
  else
    node scripts/lifepack/to-harbor.cjs "$t" --out "$out/$kind/$id" "--$kind"
  fi
done
# The source checkout may have been created under umask 077. Adjust only
# copies staged for the oracle, never the agent workspace or source checkout.
chmod -R a+rX "$out/normal/$id"/steps/*/solution/reference
node scripts/lifepack/local-run.cjs "$out/normal/$id" --check | tee "$out/local.txt"
if [ "$#" -eq 0 ]; then exit 0; fi
if [ "$#" -ne 1 ] || [ "$1" != --containers ]; then
  echo 'Usage: check.sh [--containers]' >&2
  exit 2
fi
harbor --version | grep -w '0\.27\.0'
docker info --format '{{.OSType}} {{.Architecture}} {{.ServerVersion}}'
for job in reference nop probe; do
  kind=normal
  agent=oracle
  if [ "$job" = probe ]; then kind=probe; fi
  if [ "$job" = nop ]; then agent=nop; fi
  harbor run -p "$out/$kind/$id" -a "$agent" --jobs-dir "$out/jobs" --job-name "$job"
done
python3 "$p/authoring/verify-harbor.py" "$out/jobs" "$out/normal/$id"
