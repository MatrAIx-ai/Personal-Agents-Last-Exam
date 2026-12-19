#!/bin/bash
set -euo pipefail
node "$(cd "$(dirname "$0")" && pwd)/replay.cjs" "$1"
