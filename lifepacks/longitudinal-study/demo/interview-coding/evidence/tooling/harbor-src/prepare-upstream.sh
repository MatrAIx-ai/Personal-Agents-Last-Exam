#!/bin/bash
# Read the two source revisions from a local PALE Git object store.
set -eu -o pipefail
repo="${1:?local PALE checkout required}"
out="${2:?new output directory required}"
mkdir "$out"
export GIT_NO_LAZY_FETCH=1
git -c protocol.https.allow=never -C "$repo" archive 4d815e7c733d100a6783b1d59048c7eb0e450af6 runtime apps examples/apps apps.registry.json examples/registry.json package.json LICENSE | tar -x -C "$out"
python3 -EB "$(dirname "$0")/copy-adapter.py" "$repo" "$out"
