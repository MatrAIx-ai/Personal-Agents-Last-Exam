#!/bin/bash
set -euo pipefail
node "$(dirname "$0")/reference.cjs" "$1"
