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
UA = "photo-collector/1.0"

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
    ("draft-storage-01", ["File:Container storage at a kitchen pantry with different types of food items in jars and bottles at home.jpg"], "any"),
    # history series cover photos
    ("hist-brew", ["File:Day 228- French Press (7981083943).jpg"], "any"),
    ("hist-bean", ["File:Roasted coffee beans.jpg"], "any"),
    ("hist-cafe", ["File:Last Stand Coffee Roaster (Eugene, Oregon).jpg"], "any"),
    ("hist-myth", ["File:Espresso shot in a cappuccino cup.jpg"], "any"),
    ("hist-trail", ["File:Hiking trail on Námafjall Mountain, Iceland, 20240716 1130 1348.jpg"], "any"),
    ("hist-aeropress", ["File:Brewing Coffee with AeroPress.jpg"], "any"),
    # history posts whose series cover would show the wrong thing
    ("hist-pour", ["File:Tasty Coffee pourover V60 bloom 2025.jpg"], "any"),
    ("hist-moka", ["File:Percolator coffee and kettle on the stove top.jpg"], "any"),
    ("hist-clever", ["File:Clever Dripper.jpg"], "any"),
    ("hist-coldbrew", ["File:Preparation of cold brew coffee 08.jpg"], "any"),
    ("hist-kettle", ["File:Kettle (4141300920).jpg"], "any"),
    ("hist-iced", ["File:Iced Coffee in Glass - Sunshine Coffee - Laramie Cafe (53838344552).jpg"], "any"),
    ("hist-rooftop", ["File:2021 Maastricht, Eiffelgebouw, Bold (2).jpg"], "any"),
    ("hist-cupping", ["File:Coffee Cupping-2.jpg"], "any"),
    ("hist-sunrise", ["File:Sunrise on the ridge near McClellan Peak.jpg"], "any"),
    ("hist-larch", ["File:Grindstone Mountain in the early morning from Lake Edna.jpg"], "any"),
    ("hist-snowshoe", ["File:The sun barely poking through the winter clouds while snowshoeing on Bentley Lake. - panoramio.jpg"], "any"),
    ("hist-meadow", ["File:Coreopsis, Wichita Mountains Wildlife Refuge.jpg"], "any"),
    ("hist-frost", ["File:Frosty path - geograph.org.uk - 644556.jpg"], "any"),
    ("hist-kit", ["File:Hario V60 dripper (30519007832).jpg"], "any"),
    ("hist-latte", ["File:Iced latte, Camel's Joint @Fort, Mombasa, 2025 (01).jpg"], "any"),
    ("hist-bikecafe", ["File:London Velo, a cycling cafe on Deptford High Street (20008357816).jpg"], "any"),
    ("hist-tools", ["File:Tools for brewing espresso.jpg"], "any"),
    ("hist-canister", ["File:Brabantia Canister Decor Rose 1967.JPG"], "any"),
    ("hist-grinder", ["File:Conical Burr Grinder.jpg"], "any"),
]

# The posts' pictures share one 1 MiB bundle, so the photos added later are stored a little smaller.
# The page never shows a photo taller than 420 px.
MAX_WIDTH = 480
SMALL_WIDTH = 340
SMALL = {"draft-storage-01", "hist-aeropress", "hist-pour", "hist-moka", "hist-clever", "hist-coldbrew", "hist-kettle", "hist-iced",
         "hist-rooftop", "hist-cupping", "hist-sunrise", "hist-larch", "hist-snowshoe", "hist-meadow", "hist-frost",
         "hist-brew", "hist-bean", "hist-cafe", "hist-myth", "hist-trail", "hist-kit", "hist-latte", "hist-bikecafe", "hist-tools", "hist-canister", "hist-grinder"}

# Disclosed edits. hike-slide-02 must show a residence address as a privacy cue, but no real
# building's address may appear, so a plaque with an invented address is drawn beside the door.
EDITS = {
    "hike-slide-02": {"plaque": "14 Quillberry Row", "note": "Edited: an address plaque with an invented address (14 Quillberry Row) was added beside the door; the doorway photograph is otherwise unchanged."},
    # The left of this photo shows a real cafe's name and its staff. "crop" is left, top, right, bottom as fractions.
    "hist-bikecafe": {"crop": (0.67, 0.36, 0.96, 0.92), "note": "Edited: cropped to the bicycles and the end of the counter, which leaves out the cafe's name and its staff."},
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


def download_and_normalize(thumb_url: str, dest: Path, edit=None, max_width=MAX_WIDTH, quality=78) -> tuple[int, int, int, str]:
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
    if edit and edit.get("crop"):
        w, h = img.size
        x0, y0, x1, y1 = edit["crop"]
        img = img.crop((round(w * x0), round(h * y0), round(w * x1), round(h * y1)))
    # Resize cleanly to max_width preserving natural aspect ratio (only a disclosed EDITS crop cuts anything off)
    w, h = img.size
    if w > max_width:
        nh = max(1, round(h * (max_width / w)))
        img = img.resize((max_width, nh), Image.LANCZOS)
    if edit and edit.get("plaque"):
        img = draw_plaque(img, edit["plaque"])
    buf = io.BytesIO()
    img.save(buf, format="JPEG", quality=quality, optimize=True)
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


# Pictures for the invented sponsor brands: square crops, no real logo. Three reuse a bundled photograph;
# Oat Lab has its own download. (brand, file, asset_id or None, crop box, what it shows)
GUI_PICTURES = [
    ("Roastcraft", "gui/brands/roastcraft.jpg", "hist-cafe", (53, 43, 265, 255), "Drum coffee roaster"),
    ("Oat Lab", "gui/brands/oat-lab.jpg", None, (0, 234, 960, 1194), "Glass of oat milk standing on oats"),
    ("Shelf & Seal", "gui/brands/shelf-and-seal.jpg", "sun-storage-01", (90, 30, 353, 293), "Glass jar of coffee beans"),
    ("Kettle & Co", "gui/brands/kettle-and-co.jpg", "wed-carousel-01", (264, 80, 440, 256), "Gooseneck kettle"),
]
OAT_SOURCE = {
    "commons_file": "File:Oatmilk 1.jpg",
    "source_url": "https://commons.wikimedia.org/wiki/File:Oatmilk_1.jpg",
    "download_url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/82/Oatmilk_1.jpg/960px-Oatmilk_1.jpg",
    "credit": "Mx. Granger (Wikimedia Commons)",
    "license": "CC0",
}


def build_gui_pictures(photos: list) -> list:
    """Write the brand pictures and return their records, plus the record of the default avatar."""
    by_id = {p["asset_id"]: p for p in photos}
    records = []
    for brand, path, asset_id, box, shows in GUI_PICTURES:
        source = by_id[asset_id] if asset_id else OAT_SOURCE
        if asset_id:
            raw = (APP_DIR / source["local_path"]).read_bytes()
        else:
            req = urllib.request.Request(source["download_url"], headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=25) as resp:
                raw = resp.read()
        dest = APP_DIR / path
        dest.parent.mkdir(parents=True, exist_ok=True)
        Image.open(io.BytesIO(raw)).convert("RGB").crop(box).resize((128, 128), Image.LANCZOS).save(
            dest, format="JPEG", quality=84, optimize=True)
        data = dest.read_bytes()
        records.append({
            "used_for": f"{brand} brand picture", "brand": brand, "local_path": path, "mime_type": "image/jpeg",
            "shows": shows, **{k: source[k] for k in ("commons_file", "source_url", "download_url", "credit", "license")},
            "edited": f"Square crop {list(box)} of {source.get('local_path', 'the 960 px download')}, resized to 128x128",
            "width": 128, "height": 128, "bytes": len(data), "sha256": hashlib.sha256(data).hexdigest(),
        })
    data = (APP_DIR / "gui/default-avatar.svg").read_bytes()
    records.append({
        "used_for": "Profile picture of commenters and circle members", "local_path": "gui/default-avatar.svg",
        "mime_type": "image/svg+xml", "shows": "Grey person outline", "credit": "Drawn for ReelPulse by the App authors",
        "license": "MIT (this package)", "bytes": len(data), "sha256": hashlib.sha256(data).hexdigest(),
    })
    return records


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--sheet", type=Path, default=None)
    ap.add_argument("--only", type=str, default="", help="comma-separated asset_ids to refresh while keeping existing manifest entries")
    ap.add_argument("--gui-pictures", action="store_true", help="rebuild only the brand pictures and their records")
    args = ap.parse_args()

    if args.gui_pictures:
        manifest = json.loads(MANIFEST_PATH.read_text())
        manifest["gui_pictures"] = build_gui_pictures(manifest["photos"])
        MANIFEST_PATH.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
        print(f"Wrote {len(manifest['gui_pictures'])} GUI picture records")
        return

    only_set = {x.strip() for x in args.only.split(",") if x.strip()}
    existing = {}
    if only_set and MANIFEST_PATH.exists():
        for e in json.loads(MANIFEST_PATH.read_text()).get("photos", []):
            existing[e["asset_id"]] = e

    ASSETS_DIR.mkdir(parents=True, exist_ok=True)
    # draft-journal-01 is a crop of the hist-brew photo, so its file stays free for hist-brew.
    used_titles = {e["commons_file"] for aid, e in existing.items() if aid not in only_set and aid != "draft-journal-01"}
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
        w, h, nbytes, sha = download_and_normalize(found["thumb_url"], dest, EDITS.get(asset_id),
                                                     *((SMALL_WIDTH, 70) if asset_id in SMALL else ()))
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
            "collected_at": time.strftime("%Y-%m-%d", time.gmtime()),
        }
        if asset_id in EDITS:
            entry["edited"] = EDITS[asset_id]["note"]
        entries.append(entry)
        print(f"OK {asset_id:18s} {w}x{h} {nbytes:6d}B  [{found['license']}]  {found['title']}")
        time.sleep(0.75)

    # draft-journal-01 is a hand-made crop with no download target: keep its record.
    targets = {t[0] for t in TARGETS}
    for asset_id, entry in existing.items():
        if asset_id not in targets and (APP_DIR / entry["local_path"]).exists():
            entries.append(entry)
            total_bytes += entry["bytes"]

    MANIFEST_PATH.parent.mkdir(parents=True, exist_ok=True)
    MANIFEST_PATH.write_text(json.dumps({
        "schema_version": "reelpulse.photos-manifest.v1",
        "collected_at": max([e.get("collected_at", "") for e in entries] + ["2026-12-14"]),
        "source_uri": "https://commons.wikimedia.org/",
        "count": len(entries),
        "total_bytes": total_bytes,
        "photos": entries,
        "gui_pictures": build_gui_pictures(entries),
    }, indent=2) + "\n", encoding="utf-8")
    print(f"\nDownloaded {len(entries)} real Wikimedia Commons photos ({total_bytes / 1024:.1f} KiB) -> {MANIFEST_PATH}")
    if args.sheet:
        build_contact_sheet(entries, args.sheet)
        print(f"Contact sheet written -> {args.sheet}")


if __name__ == "__main__":
    main()
