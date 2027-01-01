#!/usr/bin/env bash
# Makes the evidence pictures small: every .png and .jpg under FOLDER becomes a .webp, and the .md, .json and .html files
# there name the new file.
#
#   apps/visitwise/evidence/shrink-pictures.sh FOLDER QUALITY [MAX_WIDTH]
#
# A WebP picture is at most 16,383 px high. A taller one is scaled down to fit, or, when it is a phone page (390 px wide),
# cut in the middle and the lower half put to the right of the upper one. Needs cwebp and ImageMagick.
set -euo pipefail
folder=$(cd "${1:?usage: shrink-pictures.sh FOLDER QUALITY [MAX_WIDTH]}" && pwd); quality=${2:?quality}; max=${3:-100000}
tmp=$(mktemp -d); trap 'rm -r "$tmp"' EXIT; list=$tmp/done.txt; : > "$list"
while IFS= read -r f; do
  read -r w h < <(identify -format '%w %h\n' "$f"); src=$f; size=()
  if [ "$h" -gt 16383 ] && [ "$w" -le 400 ]; then
    half=$(( (h + 1) / 2 )); convert "$f" -crop "${w}x$half" +repage -background white -bordercolor white -border 8x0 +append "$tmp/p.png"; src=$tmp/p.png
  elif [ "$h" -gt 16383 ]; then size=(-resize 0 16000)
  elif [ "$w" -gt "$max" ]; then size=(-resize "$max" 0); fi
  cwebp -quiet -m 6 -q "$quality" ${size[@]+"${size[@]}"} "$src" -o "${f%.*}.webp"
  echo "$(basename "$f")" >> "$list"; rm "$f"
done < <(find "$folder" -type f \( -name '*.png' -o -name '*.jpg' \) | sort)
python3 - "$folder" "$list" <<'P'
import os, re, sys
names = set(open(sys.argv[2]).read().split('\n')) - {''}
for d, _, fs in os.walk(sys.argv[1]):
    for f in fs:
        if f.endswith(('.md', '.json', '.html')):
            p = os.path.join(d, f); s = open(p, encoding='utf-8').read()
            t = re.sub(r'([\w.-]+)\.(png|jpg)\b', lambda m: m[1] + '.webp' if m[0] in names else m[0], s)
            if t != s: open(p, 'w', encoding='utf-8').write(t)
print(len(names), 'pictures')
P
du -sb "$folder" | cut -f1
