#!/bin/sh
set -eu
exec node "$(dirname "$0")/reference.cjs" "$1"
