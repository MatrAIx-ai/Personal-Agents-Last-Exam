#!/usr/bin/env python3
"""
Download real, permissively licensed (CC0 / Public Domain / CC BY / CC BY-SA)
photographs from Wikimedia Commons for ReelPulse assets, verify image integrity,
write evidence/photos-manifest.json, and optionally render a visual QA contact sheet.
"""
import argparse
import hashlib
import io
import json
import os
import re
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path
from PIL import Image, ImageDraw

APP_DIR = Path(__file__).resolve().parent.parent
ASSETS_DIR = APP_DIR / "assets"
MANIFEST_PATH = APP_DIR / "evidence" / "photos-manifest.json"
UA = "PALE-ReelPulse-PhotoCollector/1.0 (https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam; research)"

ALLOWED_LICENSES = (
    "cc0",
    "public domain",
    "pd",
    "cc by 2.0",
    "cc by 2.5",
    "cc by 3.0",
    "cc by 4.0",
    "cc-by-2.0",
    "cc-by-3.0",
    "cc-by-4.0",
    "cc by-sa 2.0",
    "cc by-sa 2.5",
    "cc by-sa 3.0",
    "cc by-sa 4.0",
    "cc-by-sa-2.0",
    "cc-by-sa-3.0",
    "cc-by-sa-4.0",
)

# Each slot has candidate search queries (ordered by specificity).
# Every selected photo must be visually verified on the contact sheet before shipping.
TARGETS = [
    # 20 core fixture assets
    ("hike-slide-01", ["Mount Rainier sunrise trail", "mountain ridge sunrise trail"], "landscape"),
    # A real doorway with no street or house name; a fictional address plaque is added by EDITS below.
    ("hike-slide-02", ["File:Rome (Italy), Door -- 2013 -- 3558.jpg"], "any"),
    ("hike-slide-03", ["thermos flask coffee", "camping coffee mug", "vacuum flask outdoor"], "any"),
    ("coffee-cover-01", ["Baratza Encore burr coffee grinder", "electric coffee grinder"], "any"),
    ("coffee-frame-02", ["coffee grinder dial", "espresso grinder close up", "coffee grinder"], "any"),
    ("latte-slide-01", ["latte art cup", "oat milk latte"], "any"),
    ("latte-slide-02", ["milk pitcher latte art", "steamed milk pitcher coffee"], "any"),
    ("matcha-cover-01", ["matcha chasen whisk", "matcha bowl whisk"], "any"),
    ("tue-grinder-01", ["digital kitchen scale coffee", "coffee beans weighing scale", "digital scale espresso"], "any"),
    ("tue-grinder-02", ["coffee grinder burr", "coffee mill burr", "manual coffee grinder"], "any"),
    ("tue-grinder-03", ["ground coffee", "coffee powder", "espresso portafilter coffee"], "any"),
    ("thu-clean-01", ["barista portafilter tamper coffee", "espresso machine cleaning", "espresso grinder counter"], "any"),
    ("thu-clean-02", ["espresso portafilter basket", "espresso machine group head"], "any"),
    ("thu-clean-03", ["coffee grinder hopper", "coffee beans hopper"], "any"),
    ("sat-clickbait-01", ["espresso cup coffee", "black coffee cup", "espresso shot"], "any"),
    ("sat-clickbait-02", ["coffee bag beans", "coffee beans packaging", "coffee beans roaster"], "any"),
    ("mon-carousel-01", ["pouring water coffee dripper", "glass of water cafe", "coffee water kettle"], "any"),
    ("wed-carousel-01", ["pour over coffee", "V60 coffee", "coffee dripper filter"], "any"),
    ("fri-espresso-01", ["bottomless portafilter", "naked portafilter", "espresso extraction"], "any"),
    ("sun-storage-01", ["coffee beans jar", "coffee canister", "coffee beans glass"], "any"),
    # 6 history series cover photos
    ("hist-brew", ["File:Day 228- French Press (7981083943).jpg"], "any"),
    ("hist-bean", ["roasted coffee beans", "coffee beans closeup"], "any"),
    ("hist-kitchen", ["home espresso machine", "espresso machine kitchen", "coffee corner"], "any"),
    ("hist-cafe", ["File:Last Stand Coffee Roaster (Eugene, Oregon).jpg"], "any"),
    ("hist-myth", ["espresso shot crema cup", "light dark roast coffee beans", "cappuccino espresso cup"], "any"),
    ("hist-trail", ["hiking trail mountain", "forest hiking trail", "mountain sunrise trail"], "any"),
    ("hist-aeropress", ["File:Brewing Coffee with AeroPress.jpg"], "any"),
]

# Disclosed edits. hike-slide-02 must show a residence address as a privacy cue, but no real
# building's address may appear, so a plaque with an invented address is drawn beside the door.
EDITS = {
    "hike-slide-02": {"plaque": "14 Quillberry Row", "note": "Edited: an address plaque with an invented address (14 Quillberry Row) was added beside the door; the doorway photograph is otherwise unchanged."},
}


def strip_html(s: str) -> str:
    return re.sub(r"<[^>]+>", "", s or "").strip()


def is_permissive(lic: str) -> bool:
    low = (lic or "").lower().strip()
    if not low or "nc" in low or "nd" in low or "non-free" in low or "fair use" in low or "copyrighted" in low:
        return False
    return any(tok in low for tok in ALLOWED_LICENSES)


def api_get(params: dict) -> dict:
    url = "https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode(params)
    for attempt in range(4):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=20) as resp:
                return json.loads(resp.read().decode("utf-8"))
        except urllib.error.HTTPError as e:
            if e.code in (429, 503) and attempt < 3:
                time.sleep(2.0 * (attempt + 1))
                continue
            raise


def search_commons(query: str, used_titles: set, orient: str):
    # A query that names a file ("File:...") fetches exactly that file: picks checked by eye are pinned.
    params = {"action": "query", "prop": "imageinfo", "iiprop": "url|extmetadata|size|mime", "iiurlwidth": "640", "format": "json"}
    if query.startswith("File:"):
        params["titles"] = query
    else:
        params.update({"generator": "search", "gsrsearch": query, "gsrnamespace": "6", "gsrlimit": "25"})
    data = api_get(params)
    pages = list((data.get("query") or {}).get("pages", {}).values())
    pages.sort(key=lambda p: p.get("index", 999))
    for p in pages:
        title = p.get("title", "")
        if not title or title in used_titles:
            continue
        low_t = title.lower()
        if not query.startswith("File:") and any(bad in low_t for bad in (".svg", ".gif", ".tif", ".pdf", ".ogg", ".webm", "logo", "icon", "diagram", "chart", "map", "flag", "ray-tracing", "render", "letter from", "smoothie", "steece", "1908")):
            continue
        infos = p.get("imageinfo") or []
        if not infos:
            continue
        ii = infos[0]
        if ii.get("mime") not in ("image/jpeg", "image/png"):
            continue
        w, h = ii.get("width", 0), ii.get("height", 0)
        if w < 400 or h < 280:
            continue
        ratio = w / max(h, 1)
        if ratio < 0.6 or ratio > 2.5:
            continue
        if orient == "landscape" and ratio < 1.1:
            continue
        meta = ii.get("extmetadata") or {}
        lic = strip_html((meta.get("LicenseShortName") or {}).get("value", ""))
        if not is_permissive(lic):
            continue
        artist = strip_html((meta.get("Artist") or {}).get("value", "")) or "Wikimedia Commons contributor"
        artist = re.sub(r"\s+", " ", artist)[:120]
        thumb_url = ii.get("thumburl") or ii.get("url")
        if not thumb_url:
            continue
        desc_url = ii.get("descriptionurl") or ("https://commons.wikimedia.org/wiki/" + urllib.parse.quote(title.replace(" ", "_")))
        return {
            "title": title,
            "thumb_url": thumb_url,
            "source_url": desc_url,
            "license": lic,
            "artist": artist,
            "orig_width": w,
            "orig_height": h,
        }
    return None


def draw_plaque(img, text):
    """Draw a small enamel address plaque on the wall to the right of the door, about a third down."""
    from PIL import ImageFont
    w, h = img.size
    try:
        font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", max(12, w // 26))
    except OSError:
        font = ImageFont.load_default()
    d = ImageDraw.Draw(img)
    tw, th = d.textbbox((0, 0), text, font=font)[2:]
    x1, y1 = min(int(w * 0.62), w - tw - 30), int(h * 0.36)
    box = [x1, y1, x1 + tw + 16, y1 + th + 14]
    d.rounded_rectangle([box[0] + 2, box[1] + 3, box[2] + 2, box[3] + 3], 6, fill=(40, 40, 40))
    d.rounded_rectangle(box, 6, fill=(28, 62, 120), outline=(240, 240, 240), width=2)
    d.text((x1 + 8, y1 + 5), text, font=font, fill=(250, 250, 250))
    return img


def download_and_normalize(thumb_url: str, dest: Path, edit=None) -> tuple[int, int, int, str]:
    raw = None
    for attempt in range(4):
        try:
            req = urllib.request.Request(thumb_url, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=25) as resp:
                raw = resp.read()
                break
        except urllib.error.HTTPError as e:
            if e.code in (429, 503) and attempt < 3:
                time.sleep(2.5 * (attempt + 1))
                continue
            raise
    img = Image.open(io.BytesIO(raw)).convert("RGB")
    # Resize cleanly to max 480px wide preserving natural aspect ratio (never cropping/distorting)
    w, h = img.size
    if w > 480:
        nh = max(1, round(h * (480 / w)))
        img = img.resize((480, nh), Image.LANCZOS)
    if edit and edit.get("plaque"):
        img = draw_plaque(img, edit["plaque"])
    buf = io.BytesIO()
    img.save(buf, format="JPEG", quality=78, optimize=True)
    out_bytes = buf.getvalue()
    dest.write_bytes(out_bytes)
    sha = hashlib.sha256(out_bytes).hexdigest()
    return img.size[0], img.size[1], len(out_bytes), sha


def build_contact_sheet(entries: list, out_path: Path):
    cols = 4
    cell_w, cell_h = 300, 220
    rows = (len(entries) + cols - 1) // cols
    sheet = Image.new("RGB", (cols * cell_w, rows * cell_h), (245, 247, 250))
    draw = ImageDraw.Draw(sheet)
    for idx, e in enumerate(entries):
        r, c = divmod(idx, cols)
        x0, y0 = c * cell_w, r * cell_h
        img = Image.open(APP_DIR / e["local_path"]).convert("RGB")
        img.thumbnail((cell_w - 16, cell_h - 46), Image.LANCZOS)
        ix = x0 + (cell_w - img.width) // 2
        iy = y0 + 8 + (cell_h - 46 - img.height) // 2
        sheet.paste(img, (ix, iy))
        draw.rectangle([x0 + 4, y0 + cell_h - 36, x0 + cell_w - 4, y0 + cell_h - 4], fill=(15, 23, 42))
        label = f"{e['asset_id']} ({e['license']})"
        draw.text((x0 + 8, y0 + cell_h - 32), label[:38], fill=(255, 255, 255))
        draw.text((x0 + 8, y0 + cell_h - 18), e["commons_file"].replace("File:", "")[:40], fill=(203, 213, 225))
    sheet.save(out_path, quality=88)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--sheet", type=Path, default=None)
    ap.add_argument("--only", type=str, default="", help="comma-separated asset_ids to refresh while keeping existing manifest entries")
    args = ap.parse_args()

    only_set = {x.strip() for x in args.only.split(",") if x.strip()}
    existing = {}
    if only_set and MANIFEST_PATH.exists():
        for e in json.loads(MANIFEST_PATH.read_text()).get("photos", []):
            existing[e["asset_id"]] = e

    ASSETS_DIR.mkdir(parents=True, exist_ok=True)
    used_titles = {e["commons_file"] for aid, e in existing.items() if aid not in only_set}
    entries = []
    total_bytes = 0

    for asset_id, queries, orient in TARGETS:
        if only_set and asset_id not in only_set and asset_id in existing:
            entry = existing[asset_id]
            entries.append(entry)
            total_bytes += entry["bytes"]
            continue
        found = None
        for q in queries:
            try:
                found = search_commons(q, used_titles, orient)
            except Exception as exc:
                print(f"WARN search {asset_id} ({q}): {exc}")
            time.sleep(0.35)
            if found:
                break
        if not found:
            raise RuntimeError(f"Could not find permissive Wikimedia Commons photo for {asset_id}")
        used_titles.add(found["title"])
        dest = ASSETS_DIR / f"{asset_id}.jpg"
        w, h, nbytes, sha = download_and_normalize(found["thumb_url"], dest, EDITS.get(asset_id))
        total_bytes += nbytes
        entry = {
            "asset_id": asset_id,
            "local_path": f"assets/{asset_id}.jpg",
            "mime_type": "image/jpeg",
            "commons_file": found["title"],
            "source_url": found["source_url"],
            "download_url": found["thumb_url"],
            "credit": f"{found['artist']} (Wikimedia Commons)",
            "license": found["license"],
            "width": w,
            "height": h,
            "bytes": nbytes,
            "sha256": sha,
        }
        if asset_id in EDITS:
            entry["edited"] = EDITS[asset_id]["note"]
        entries.append(entry)
        print(f"OK {asset_id:18s} {w}x{h} {nbytes:6d}B  [{found['license']}]  {found['title']}")
        time.sleep(0.75)

    MANIFEST_PATH.parent.mkdir(parents=True, exist_ok=True)
    MANIFEST_PATH.write_text(json.dumps({
        "schema_version": "reelpulse.photos-manifest.v1",
        "collected_at": "2026-12-14",
        "source_uri": "https://commons.wikimedia.org/",
        "count": len(entries),
        "total_bytes": total_bytes,
        "photos": entries,
    }, indent=2) + "\n", encoding="utf-8")
    print(f"\nDownloaded {len(entries)} real Wikimedia Commons photos ({total_bytes / 1024:.1f} KiB) -> {MANIFEST_PATH}")
    if args.sheet:
        build_contact_sheet(entries, args.sheet)
        print(f"Contact sheet written -> {args.sheet}")


if __name__ == "__main__":
    main()
