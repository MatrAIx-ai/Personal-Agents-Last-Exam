#!/bin/bash
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
python3 -B "$here/oracle.py" "${1:-reference}"
