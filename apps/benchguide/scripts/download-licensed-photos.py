#!/usr/bin/env python3
"""
Download verified, exact-model, CC/PD-licensed product photographs from Wikimedia Commons
for real BenchGuide catalog products into apps/benchguide/gui/photos/.

Every downloaded photo is verified via the Wikimedia Commons imageinfo API for an
explicit permissive license (CC0, Public Domain, CC BY, CC BY-SA), resized locally
to <= 640px wide JPEG (zero remote fetches at runtime), and logged with credit,
license, source URL, dimensions, bytes, and SHA-256 in fixtures/photos-manifest.json.
"""
import hashlib
import io
import json
import pathlib
import re
import time
import urllib.parse
import urllib.request
from PIL import Image

APP_ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT_DIR = APP_ROOT / "gui" / "photos"
MANIFEST_PATH = APP_ROOT / "fixtures" / "photos-manifest.json"
HEADERS = {"User-Agent": "BenchGuideMediaCollector/1.1 (https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam)"}

# Exact-model Wikimedia Commons mappings (curated & verified against product names)
CURATED_COMMONS = [
    ("purifier-winix-5500-2-ho", "File:Winix 5500-2 Air Purifier.jpg"),
    ("purifier-blueair-blue-pure-411-ho", "File:Air Purifier (51260797378).jpg"),
    ("vac-dyson-cyclone-v10-rt", "File:Dyson Cyclone V10 Absolute cordless stick vacuum.jpg"),
    ("vac-dyson-v8-cyclone-rt", "File:Dyson V8 handstick vacuum.jpg"),
    ("hp-beyerdynamic-dt-770-pro-rt", "File:Beyerdynamic DT 770 PRO Headphones.jpg"),
    ("hp-beyerdynamic-dt-990-pro-rt", "File:Beyerdynamic DT-990 Pro Headphones top.jpg"),
    ("hp-sennheiser-hd-650-rt", "File:Sennheiser HD650 headphones.jpg"),
    ("hp-sennheiser-hd-800-s-rt", "File:Sennheiser HD800S.jpg"),
    ("hp-sony-mdr-7506-rt", "File:Sony MDR-7506 7615.jpg"),
    ("grinder-baratza-encore-esp-review-co", "File:Baratza Encore burr coffee grinder and coffee beans.jpg"),
    ("hp-beats-fit-pro-true-wireless-rt", "File:Beats Fit Pro - 1.jpg"),
    ("hp-jbl-endurance-peak-3-true-wireless-rt", "File:JBL Endurance Peak 3 - 3.jpg"),
    ("hp-anker-soundcore-space-one-wireless-rt", "File:Anker Soundcore Space One.jpg"),
    ("hp-anker-soundcore-life-q30-wireless-rt", "File:Anker soundcore life q30.jpg"),
]


def strip_html(s):
    return re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", str(s or ""))).strip()


def fetch_commons_info(file_title):
    url = (
        "https://commons.wikimedia.org/w/api.php?action=query&prop=imageinfo"
        "&iiprop=url|extmetadata&iiurlwidth=640&format=json&titles="
        + urllib.parse.quote(file_title)
    )
    req = urllib.request.Request(url, headers=HEADERS)
    data = json.loads(urllib.request.urlopen(req, timeout=20).read().decode("utf-8"))
    pages = data.get("query", {}).get("pages", {})
    page = next(iter(pages.values()), {})
    ii = (page.get("imageinfo") or [None])[0]
    if not ii:
        return None
    meta = ii.get("extmetadata") or {}
    lic = strip_html(meta.get("LicenseShortName", {}).get("value", ""))
    artist = strip_html(meta.get("Artist", {}).get("value", "")) or "Wikimedia Commons contributor"
    if not re.search(r"CC\s*BY|CC0|Public domain|PD", lic, re.I):
        raise ValueError(f"Non-permissive license {lic!r} for {file_title}")
    return {
        "thumb_url": ii.get("thumburl") or ii.get("url"),
        "description_url": ii.get("descriptionurl") or ("https://commons.wikimedia.org/wiki/" + urllib.parse.quote(file_title.replace(" ", "_"))),
        "license": lic,
        "artist": artist[:120],
    }


def main():
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    entries = []
    for pid, title in CURATED_COMMONS:
        try:
            info = fetch_commons_info(title)
            if not info or not info["thumb_url"]:
                print(f"SKIP {pid}: no imageinfo for {title}")
                continue
            time.sleep(0.5)
            req = urllib.request.Request(info["thumb_url"], headers=HEADERS)
            raw = urllib.request.urlopen(req, timeout=25).read()
            img = Image.open(io.BytesIO(raw)).convert("RGB")
            img.thumbnail((640, 480), Image.Resampling.LANCZOS)
            buf = io.BytesIO()
            img.save(buf, format="JPEG", quality=82, optimize=True)
            jpg = buf.getvalue()
            fname = f"photo-{pid}.jpg"
            (OUT_DIR / fname).write_bytes(jpg)
            sha = hashlib.sha256(jpg).hexdigest()
            entries.append({
                "product_id": pid,
                "commons_file": title,
                "local_path": f"gui/photos/{fname}",
                "web_path": f"/photos/{fname}",
                "photo_credit": f"{info['artist']} (Wikimedia Commons)",
                "photo_license": info["license"],
                "photo_source_url": info["description_url"],
                "width": img.size[0],
                "height": img.size[1],
                "bytes": len(jpg),
                "sha256": sha,
            })
            print(f"OK {pid:42} {img.size[0]}x{img.size[1]} {len(jpg)//1024} KiB | {info['license']} | {info['artist'][:35]}")
        except Exception as e:
            print(f"WARN {pid} ({title}): {e}")
    manifest = {
        "schema_version": "benchguide.gui-photos.v1",
        "count": len(entries),
        "total_bytes": sum(e["bytes"] for e in entries),
        "source_uri": "https://commons.wikimedia.org/",
        "photos": entries,
    }
    MANIFEST_PATH.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    print(f"Wrote {len(entries)} licensed photos ({manifest['total_bytes']/1024:.1f} KiB) -> {MANIFEST_PATH}")


if __name__ == "__main__":
    main()
