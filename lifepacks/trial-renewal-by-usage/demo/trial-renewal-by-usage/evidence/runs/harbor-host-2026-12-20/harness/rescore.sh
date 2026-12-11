#!/bin/bash
# usage: rescore.sh <build-dir> <trial-dir>
B=$(cd "$1" && pwd); T=$(cd "$2" && pwd)
for s in $(ls "$T/steps"); do
  st="$T/steps/$s/verifier/state.json"; [ -f "$st" ] || continue
  out="$T/steps/$s/rescore"; mkdir -p "$out"
  PALE_JUDGE_BACKEND=claude-cli PALE_JUDGE_CACHE="$out/judge-cache.json" node "$B/tests/test_outcomes.cjs" "$st" "$out" > "$out/stdout.txt" 2>&1
  echo "== $s: $(cat $out/reward.json 2>/dev/null)"
done
