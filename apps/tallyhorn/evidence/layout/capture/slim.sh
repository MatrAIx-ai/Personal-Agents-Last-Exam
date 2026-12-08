#!/bin/sh
# Lossless size optimisation of the measured pictures (the skill saves them as JPEG, quality 70): jpegtran keeps every
# pixel and drops metadata. Deterministic, so the report built from them is the same on a re-run. Run it before
# layout_compare.py, which copies the pictures into the report. (A second lossy pass at quality 50-60 saved only
# 9-16% on these blurred pictures, so it is not used.)
#   sh apps/tallyhorn/evidence/layout/capture/slim.sh apps/tallyhorn/evidence/layout/shots-*/*.jpg
set -e
for f in "$@"; do jpegtran -copy none -optimize -progressive -outfile "$f.slim" "$f" && mv "$f.slim" "$f"; done
