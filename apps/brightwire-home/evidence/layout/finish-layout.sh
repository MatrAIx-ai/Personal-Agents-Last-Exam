#!/usr/bin/env bash
# From the repository root: finish-layout.sh CAPTURE_DIR [OUTPUT_DIR]
set -euo pipefail
caps="$(cd "${1:?folder with st-*.mhtml}" && pwd)"
out=${2:-apps/brightwire-home/evidence/layout}
skill=skills/env/skills/gui-layout-compare/scripts
names=(home rooms devices device scenes activity confirmations)
refs=()
for name in "${names[@]}"; do
  file="$caps/st-$name.mhtml"
  [[ -f "$file" ]] || { echo "Missing capture: $file" >&2; exit 1; }
  refs+=("$name=$(python3 -c 'from pathlib import Path; import sys; print(Path(sys.argv[1]).as_uri())' "$file")")
done
mkdir -p "$out"

exec 3< <(exec node apps/brightwire-home/tests/layout-capture.cjs)
host=$!
trap 'kill "$host" 2>/dev/null || true; wait "$host" || true' EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
pages=()
for name in access "${names[@]}"; do
  if ! IFS= read -r -t 30 line <&3 || [[ $line != "$name="http* ]]; then
    echo "Layout Host did not supply the $name URL." >&2
    exit 1
  fi
  if [[ $name == access ]]; then access=${line#access=}; else pages+=("$line"); fi
done

facts=(python3 "$skill/layout_facts.py")
view=(--width 1280 --height 900 --browser chrome)
"${facts[@]}" "$out/candidate.json" "${pages[@]}" "${view[@]}" --settle-ms 1500 --shots "$out/shots-app" --first "$access"
"${facts[@]}" "$out/reference.json" "${refs[@]}" "${view[@]}" --settle-ms 3000 --shots "$out/shots-ref"
python3 "$skill/layout_compare.py" "$out/reference.json" "$out/candidate.json" \
  --title "Brightwire Home and SmartThings" | tee "$out/layout-compare.txt"
