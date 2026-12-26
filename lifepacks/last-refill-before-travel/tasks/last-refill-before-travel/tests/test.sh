#!/bin/sh
set -eu
pkg=$(CDPATH= cd -- "$(dirname -- "$0")/../../.." && pwd)
trace=${1:-${PALE_TRANSCRIPT:-/logs/agent/transcript.json}}
logdir=${PALE_VERIFIER_DIR:-/logs/verifier}
mkdir -p "$logdir"
node "$pkg/cli.cjs" grade last-refill-before-travel "$trace" > "$logdir/rubric.json"
node -e 'const fs=require("node:fs"),d=process.argv[1],r=JSON.parse(fs.readFileSync(d+"/rubric.json"));fs.writeFileSync(d+"/reward.txt",String(r.normalized)+"\n");' "$logdir"
