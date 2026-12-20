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
o="$out/primary"
p="$out/proof"
mkdir "$p"
python3 native-build.py "$o" --benchline "$bench"
for variant in north-flip south-flip both-flip; do
  python3 native-build.py "$out/$variant" --benchline "$bench" --history "$variant"
done
pale-run check "$o/$id" --runtime "$o/runtime" --registry "$o/runtime/registry.json" --all | tee "$p/check.txt"
pale-run validate "$o/$id" --runtime "$o/runtime" --registry "$o/runtime/registry.json" --out "$p/records" | tee "$p/validate.txt"
for v in full hinted north-flip south-flip both-flip; do
  stage=$o
  flag=()
  if [[ $v == *-flip ]]; then stage="$out/$v"; fi
  if [[ $v == hinted ]]; then flag=(--hinted); fi
  python3 native-memory.py "$stage" "$p/records/$v" "${flag[@]}" > "$p/$v-memory.json"
  pale-run grade "$p/records/$v" --task "$stage/$id" | tee "$p/$v-grade.txt"
done
python3 native-verify.py "$o" "$p/records" > "$p/summary.json"
python3 - "$p/summary.json" <<'PY'
import json, sys
with open(sys.argv[1]) as source:
    proof = json.load(source)
print(f"Verified {len(proof['cases'])} deterministic records and {len(proof['rejected'])} invalid inputs. See {sys.argv[1]}.")
PY
