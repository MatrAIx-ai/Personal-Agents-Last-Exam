#!/bin/bash
# From the repository root. One fresh directory per branch. Use an independent
# process per group, e.g. history-b no-withdrawal, then museum pending reply.
set -euo pipefail
pkg=lifepacks/six-travelers-different-memories
for branch in "$@"; do
  out=".artifacts/travel-$branch"
  node "$pkg/build.cjs" --out "$out" --control "$branch" --force
  variant=reference
  if [ "$branch" = reply ]; then variant=questions; fi
  node "$pkg/checks/replay.cjs" "$out" "$variant"
done
