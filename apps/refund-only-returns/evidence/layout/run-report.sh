#!/usr/bin/env bash
set -euo pipefail
comparator="$(realpath "${1:?pass the official gui-layout-compare/scripts/layout_compare.py path}")"
cd "$(dirname "$0")"
python "$comparator" reference.json candidate.json --title "Paperfield Goods vs Loop Returns: production lookup + official Playground panels" --report report | tee layout-compare.txt
python add_visual_evidence.py
