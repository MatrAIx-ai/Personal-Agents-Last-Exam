#!/usr/bin/env bash
# From the repository root: finish-layout.sh --reference-json | CAPTURE_DIR [OUTPUT_DIR]
# CAPTURE_DIR holds st-home|rooms|devices|device|scenes|activity.mhtml. The viewport is 1920 x 1072 on both sides;
# set LAYOUT_WIDTH and LAYOUT_HEIGHT to measure both sides at another size.
set -euo pipefail
source=${1:?supply --reference-json or a folder with st-*.mhtml}
out=${2:-apps/brightwire-home/evidence/layout}
skill=skills/env/skills/gui-layout-compare/scripts
names=(home rooms devices device scenes activity)
refs=()
if [[ $source == --reference-json ]]; then
  [[ -f "$out/reference.json" ]] || { echo "Missing $out/reference.json" >&2; exit 1; }
  view=(--width 1920 --height 1072 --browser chrome)
else
  caps=$(cd "$source" && pwd)
  view=(--width "${LAYOUT_WIDTH:-1920}" --height "${LAYOUT_HEIGHT:-1072}" --browser chrome)
  for name in "${names[@]}"; do
    file="$caps/st-$name.mhtml"
    [[ -f "$file" ]] || { echo "Missing capture: $file" >&2; exit 1; }
    refs+=("$name=$(python3 -c 'from pathlib import Path; import sys; print(Path(sys.argv[1]).as_uri())' "$file")")
  done
fi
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
"${facts[@]}" "$out/candidate.json" "${pages[@]}" "${view[@]}" --settle-ms 1500 --shots "$out/shots-app" --first "$access"
if (( ${#refs[@]} )); then
  "${facts[@]}" "$out/reference.json" "${refs[@]}" "${view[@]}" --settle-ms 3000 --shots "$out/shots-ref"
fi
python3 "$skill/layout_compare.py" "$out/reference.json" "$out/candidate.json" \
  --title "Brightwire Home and SmartThings" | tee "$out/layout-compare.txt"
