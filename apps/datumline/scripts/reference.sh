#!/bin/sh
# Capture or update live NOAA Tides & Currents reference layouts on 1280x800 and 390x844.
set -eu
PY=.artifacts/venv/bin/python3
if [ ! -x "$PY" ]; then PY=python3; fi
"$PY" -B apps/datumline/scripts/capture.py "$@"
