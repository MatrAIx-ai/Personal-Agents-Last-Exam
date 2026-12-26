#!/bin/sh
set -eu
pkg=$(CDPATH= cd -- "$(dirname -- "$0")/../../.." && pwd)
exec node "$pkg/cli.cjs" reference last-refill-before-travel "${1:-primary}" "${2:-}"
