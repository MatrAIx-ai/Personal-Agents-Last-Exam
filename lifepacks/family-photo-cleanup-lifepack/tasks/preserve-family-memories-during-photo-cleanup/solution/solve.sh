#!/bin/sh
set -eu
: "${PHOTO_RUN:?set PHOTO_RUN to a new run directory}"
exec python3 -B "$(dirname "$0")/../controller.py"
