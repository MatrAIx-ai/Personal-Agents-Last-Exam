#!/usr/bin/env bash
# PALE-Infra v0.3.1 in an offline environment with no model credentials.
set -euo pipefail
out=$(realpath -m "$1")
bench=$(realpath "$2")
id=reconcile-simulation-run-permissions
cd "$(dirname "$0")"
export PYTHONDONTWRITEBYTECODE=1
test "$(pale-run --version)" = "pale-run 0.3.1"
mkdir "$out"
o="$out/locked"
p="$out/proof"
mkdir "$p"
python3 native-build.py "$o" --benchline "$bench"
python3 native-build.py "$out/scratch" --benchline "$bench" --counterfactual
pale-run check "$o/$id" --runtime "$o/runtime" --registry "$o/runtime/registry.json" --all | tee "$p/check.txt"
pale-run validate "$o/$id" --runtime "$o/runtime" --registry "$o/runtime/registry.json" --out "$p/records" | tee "$p/validate.txt"
for v in full hinted scratch; do
  stage=$o
  flag=()
  if [[ $v == scratch ]]; then stage="$out/scratch"; fi
  if [[ $v == hinted ]]; then flag=(--hinted); fi
  python3 native-memory.py "$stage" "$p/records/$v" "${flag[@]}" > "$p/$v-memory.json"
  pale-run grade "$p/records/$v" --task "$stage/$id" | tee "$p/$v-grade.txt"
done
python3 native-verify.py "$o" "$out/scratch" "$p/records" > "$p/summary.json"
echo "Verified 11 deterministic records and three invalid inputs. See $p/summary.json."
