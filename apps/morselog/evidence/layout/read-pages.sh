#!/bin/bash
# The pages and dialogs of some people as text: read-pages.sh CLONE PWNODE OUT PERSON[:pages] ...
#   CLONE   a clean clone of the repository (read only here)
#   PWNODE  a folder whose node_modules holds playwright 1.56.1
#   OUT     gets PERSON.txt for each; PERSON is an id of seeds/index.json. With ":pages" the dialogs are left out (about a minute, not fifteen).
set -u
clone=$(realpath "$1"); pw=$(realpath "$2"); mkdir -p "$3"; out=$(realpath "$3"); shift 3; here=$(cd "$(dirname "$0")" && pwd)
one() { docker run --rm --name "ml-read-${1%%:*}" --tmpfs /tmp:exec,mode=1777,size=4g --network host --user "$(id -u):$(id -g)" -e HOME=/tmp -e NODE_PATH=/deps/node_modules \
  -v "$clone:/repo:ro" -v "$pw:/deps:ro" -v "$here:/here:ro" -v "$out:/out" -w /repo mcr.microsoft.com/playwright:v1.56.1-noble \
  node /here/read-pages.cjs "${1%%:*}" "/out/${1%%:*}.txt" $([[ $1 == *:pages ]] && echo pages-only) || echo "failed: $1"; }
for p in "$@"; do while [ "$(jobs -rp | wc -l)" -ge 6 ]; do sleep 1; done; one "$p" & done; wait
ls "$out" | wc -l
