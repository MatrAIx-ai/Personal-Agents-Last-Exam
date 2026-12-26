#!/bin/bash
set -euo pipefail
python3 -I "$(dirname "$0")/verifier.py"
