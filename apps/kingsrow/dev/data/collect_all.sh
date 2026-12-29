#!/bin/sh
# Streams the first BYTES of every monthly export 2025-01..2026-11 and the puzzle
# database into RAW (default .artifacts/kingsrow-raw, outside source control).
set -eu
RAW=${1:-.artifacts/kingsrow-raw}; BYTES=${BYTES:-150000000}
HERE=$(cd "$(dirname "$0")" && pwd)
mkdir -p "$RAW"
for y in 2025 2026; do for m in 01 02 03 04 05 06 07 08 09 10 11 12; do
  month="$y-$m"; [ "$month" = "2026-12" ] && continue
  [ -s "$RAW/stats-$month.json" ] && continue
  url="https://database.lichess.org/standard/lichess_db_standard_rated_$month.pgn.zst"
  curl -sS --fail -r 0-$((BYTES-1)) "$url" | (zstd -dc 2>/dev/null || true) | python3 "$HERE/collect_games.py" --month "$month" --out "$RAW" --bytes "$BYTES"
done; done
if [ ! -s "$RAW/lichess_db_puzzle.csv.zst" ]; then
  curl -sS --fail -o "$RAW/lichess_db_puzzle.csv.zst" https://database.lichess.org/lichess_db_puzzle.csv.zst
fi
date -u +%Y-%m-%dT%H:%M:%SZ > "$RAW/collected_at.txt"
echo done
