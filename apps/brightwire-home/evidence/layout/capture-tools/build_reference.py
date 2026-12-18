#!/usr/bin/env python3
"""Build reference.json from console-exported facts plus manual full-page PNGs.

The layout skill's layout_facts.py measures live pages or MHTML in a browser.
It cannot ingest a facts JSON and a PNG on its own. This script does that
step: it keeps the console facts (version 9), remasks UUIDs in each URL,
writes a JPEG of the first 2400 px of each manual shot under the same
hashed name layout_facts.py would use, and adds a "shot" field so
layout_compare.py can put the picture in report/index.html.

Example, after the six st-*.json files are in Downloads and the redacted
PNGs are in shots-ref-manual/:

  python3 build_reference.py \
    --facts-dir ~/Downloads \
    --shots-dir shots-ref-manual \
    --out-dir reference-build

Then, once the pictures and scores look right, copy reference.json and
shots-ref/ into apps/brightwire-home/evidence/layout/ and rerun
layout_compare.py / finish-layout.sh as needed. This script does not
write into the repository by default.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import shutil
import sys
from pathlib import Path

try:
    from PIL import Image
except ImportError:
    sys.exit("Install Pillow (the pale-notes pwvenv already has it).")

PAGES = ("home", "rooms", "devices", "device", "scenes", "activity")
UUID = re.compile(
    r"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}",
    re.I,
)
REQUIRED = (
    "facts_version",
    "url",
    "viewport",
    "scroll_h",
    "top",
    "side",
    "columns",
    "content",
    "cards",
    "rows",
    "pictures",
    "type",
    "palette",
)


def shot_name(name: str) -> str:
    stem = re.sub(r"[^A-Za-z0-9._-]", "_", name)[:80]
    return stem + "-" + hashlib.sha256(name.encode("utf-8")).hexdigest() + ".jpg"


def mask(value: str) -> str:
    return UUID.sub("<id>", value)


def find_shot(shots_dir: Path, name: str) -> Path | None:
    for ext in (".png", ".jpg", ".jpeg"):
        path = shots_dir / f"st-{name}{ext}"
        if path.is_file():
            return path
    return None


def write_shot(src: Path, dest: Path) -> tuple[int, int]:
    im = Image.open(src).convert("RGB")
    width, height = im.size
    clipped = im.crop((0, 0, width, min(2400, height)))
    dest.parent.mkdir(parents=True, exist_ok=True)
    clipped.save(dest, "JPEG", quality=70, optimize=True)
    return width, height


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--facts-dir", type=Path, required=True)
    ap.add_argument("--shots-dir", type=Path, required=True)
    ap.add_argument("--out-dir", type=Path, required=True)
    args = ap.parse_args()

    out = args.out_dir
    shots_out = out / "shots-ref"
    if out.exists():
        # Replace only what we write, keep anything else.
        pass
    out.mkdir(parents=True, exist_ok=True)
    if shots_out.exists():
        shutil.rmtree(shots_out)
    shots_out.mkdir()

    reference = {}
    warnings = []
    missing = []
    for name in PAGES:
        facts_path = args.facts_dir / f"st-{name}.json"
        if not facts_path.is_file():
            missing.append(str(facts_path))
            continue
        facts = json.loads(facts_path.read_text())
        absent = [key for key in REQUIRED if key not in facts]
        if absent:
            sys.exit(f"{facts_path} is missing {', '.join(absent)}")
        if facts.get("facts_version") != 9:
            warnings.append(f"{name}: facts_version is {facts.get('facts_version')}, expected 9")
        if facts.get("viewport") != 1920:
            warnings.append(f"{name}: viewport is {facts.get('viewport')}, expected 1920")
        facts["url"] = mask(facts["url"])
        shot = find_shot(args.shots_dir, name)
        if shot is None:
            warnings.append(f"{name}: no st-{name}.png or .jpg in {args.shots_dir}")
        else:
            dest = shots_out / shot_name(name)
            width, height = write_shot(shot, dest)
            facts["shot"] = str(Path("shots-ref") / dest.name)
            if abs(width - facts.get("viewport")) > 20:  # a page scrollbar takes up to 17 px
                warnings.append(
                    f"{name}: shot width {width} does not match facts.viewport {facts.get('viewport')}"
                )
            print(f"{name}: {facts_path.name} + {shot.name} ({width}x{height}) -> {dest.name}")
        reference[name] = facts

    if missing:
        sys.exit("Missing facts files:\n  " + "\n  ".join(missing))

    dest_json = out / "reference.json"
    dest_json.write_text(json.dumps(reference, indent=2) + "\n")
    print(f"Wrote {dest_json}")
    for line in warnings:
        print("warning:", line, file=sys.stderr)
    return 1 if warnings else 0


if __name__ == "__main__":
    raise SystemExit(main())
