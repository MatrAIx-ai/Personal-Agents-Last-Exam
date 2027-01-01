#!/bin/bash
# The checks of the data, without a network: data-checks.sh CLONE LOG [RAW]
#   CLONE  a clean clone at the commit (the last check writes a page beside the report and deletes it); LOG  the log to write
#   RAW    the folder with the downloaded sources (fdc/, ods/, dga/, compendium/, menustat/), which is not in the repository; without
#          it the catalog, the default targets and the activities are checked as they are and not built again
set -u
clone=$(realpath "$1"); log=$(realpath -m "$2"); raw=${3:+$(realpath "$3")}; : > "$log"
step() { local s e; echo "== node tools/$*" | sed 's#/raw/#<raw>/#g;s#/raw$#<raw>#' >> "$log"; s=$(date +%s)
  docker run --rm --network none --user "$(id -u):$(id -g)" -e HOME=/tmp -v "$clone:/repo" ${raw:+-v "$raw:/raw:ro"} -w /repo/apps/morselog node:22-bookworm node --max-old-space-size=12000 "tools/$1" "${@:2}" >> "$log" 2>&1; e=$?
  echo "exit=$e $(($(date +%s) - s))s" >> "$log"; echo >> "$log"; }
step build-catalog.cjs --check ${raw:+--raw /raw/fdc}
# this one reads the Dietary Guidelines as text with pdftotext (Poppler), which the image lacks: this machine's own Node, in a namespace without a network
echo "== node tools/build-dri.cjs --check ${raw:+--raw <raw>}" >> "$log"; s=$(date +%s)
unshare -rn sh -c 'cd "$1/apps/morselog" && node -v && shift && node tools/build-dri.cjs --check "$@"' - "$clone" ${raw:+--raw "$raw"} > "$log.dri" 2>&1; e=$?
sed "s#${raw:-/raw}#<raw>#g" "$log.dri" >> "$log"; rm "$log.dri"; echo "exit=$e $(($(date +%s) - s))s" >> "$log"; echo >> "$log"
step build-met.cjs --check ${raw:+--raw /raw}
step build-tools.cjs --check
step generate-seeds.cjs --seed default --check
step generate-seeds.cjs --users all --check
step coverage.cjs --check
step coverage.cjs --users --check
step lookup-sample.cjs --check
step real-data.cjs --check
grep -c '^exit=0' "$log"; grep '^exit=' "$log" | grep -v 'exit=0 ' && exit 1; exit 0
