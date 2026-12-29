#!/usr/bin/env python3
"""Download 48 distinct, modern, permissively licensed Wikimedia Commons photographs for CutRoom.

Writes:
  apps/cutroom/assets/<asset_id>.jpg  (48 real 16:9 photographs; ep16-keyframe has visible soft-focus + low contrast)
  apps/cutroom/evidence/photos-manifest.json
"""
import hashlib
import io
import json
import re
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path
from PIL import Image, ImageEnhance, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
ASSETS_DIR = ROOT / "assets"
MANIFEST_PATH = ROOT / "evidence" / "photos-manifest.json"
API = "https://commons.wikimedia.org/w/api.php"
HEADERS = {"User-Agent": "CutRoomDatasetBuilder/1.1 (https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam)"}

ALLOWED_LICENSES = ("cc0", "cc-zero", "public domain", "pd", "cc by", "cc-by")
BAD_TITLE_SUBSTRINGS = (
    "render", "ray-tracing", "diagram", "chart", "icon", "logo", "vector",
    "drawing", "illustration", "map", "flag", "letter from", "screenshot",
    "poster", "banner", "advertisement", "patent", "blueprint", "schema",
    "smoothie", "cartoon", "comic", "clipart", "symbol", "collage",
    "met ", "met_", "dp1", "bronze", "192", "193", "194", "195", "196",
    "dog", "cat", "eagle", "bird", "animal", "horse", "tennis", "theatre",
    "theater", "konzert", "concert", "band", "museum", "statue", "painting",
    "engraving", "etching", "postcard", "stamp", "coin", "medal", "grave",
    "street view", "monument", "church", "cathedral", "ruins", "war ",
    "army", "military", "navy", "soldier", "aircraft", "tank ", "ship",
    "trinket", "sensor.jpg", "nude", "nsfw", "child ", "uni color", "baby",
    "fortepan", "nara -", "1970s", "amenity kit", "efta000", "typewriter",
    "dpla", "statelibqld", "sts0", "nasa", "apollo", "flood", "city night lights", "cockpit", "pilot", "airplane",
)

# (asset_id, size_wh, soft_blur, must_match_any_title_words, queries, description_hint)
SPECS = [
    # --- Core 24 assets ---
    ("thumb-a", (360, 202), False, ["laptop", "macbook", "notebook", "computer"],
     ["laptop wooden desk", "macbook desk workspace", "laptop desk"],
     "Laptop open on a wooden workspace desk"),
    ("thumb-b", (360, 202), False, ["laptop", "macbook", "keyboard", "thinkpad"],
     ["laptop keyboard closeup", "macbook keyboard", "thinkpad laptop"],
     "Close-up of a laptop keyboard and screen"),
    ("thumb-c", (360, 202), False, ["laptop", "macbook", "coffee", "desk"],
     ["laptop coffee desk", "macbook coffee", "working laptop desk"],
     "Laptop next to a coffee mug on a desk"),
    ("keyframe-0845", (480, 270), False, ["laptop", "macbook", "screen", "desk", "unsplash"],
     ["laptop unsplash", "macbook unsplash", "open laptop desk"],
     "Laptop on a desk with an email inbox open on screen, beside potted plants"),

    ("ep15-thumb-a", (360, 202), False, ["editing", "monitor", "workstation", "desk", "screen"],
     ["video editing suite", "dual monitor desk", "computer monitors desk"],
     "Dual-monitor video editing workstation"),
    ("ep15-thumb-b", (360, 202), False, ["editing", "color", "grading", "monitor", "video", "studio"],
     ["color grading", "video editing desk", "editing monitor"],
     "Color grading and video editing workstation"),
    ("ep15-thumb-c", (360, 202), False, ["camera", "cinema", "lens", "video", "rig"],
     ["cinema camera", "video camera rig", "dslr video rig"],
     "Cinema camera rig with lens and monitor"),
    ("ep15-keyframe", (480, 270), False, ["studio", "camera", "interview", "filming", "video", "tv"],
     ["video interview studio", "television studio camera", "filming studio presenter"],
     "Black-and-white frame of a presenter on set, seen past a studio camera and its field monitor"),

    ("ep16-thumb-a", (360, 202), False, ["camera", "bag", "backpack", "lens", "gear"],
     ["camera bag lenses", "camera backpack", "what's in my bag camera"],
     "Camera backpack and lenses packed for a field shoot"),
    ("ep16-thumb-b", (360, 202), False, ["camera", "lens", "lenses", "fujifilm", "sony", "canon", "nikon"],
     ["camera lenses table", "mirrorless camera lens", "canon camera lenses"],
     "Mirrorless camera body and lenses arranged on table"),
    ("ep16-thumb-c", (360, 202), False, ["tripod", "camera", "dslr", "photo"],
     ["tripod", "camera tripod", "manfrotto tripod", "dslr tripod"],
     "Camera mounted on a travel tripod outdoors"),
    ("ep16-keyframe", (480, 270), True, ["camera", "lens", "bag", "gear", "tripod", "equipment"],
     ["camera gear flat lay", "photography equipment table", "camera bag equipment"],
     "Out-of-focus overhead flat-lay of camera gear; nothing in the frame is sharp"),

    ("ep17-thumb-a", (360, 202), False, ["softbox", "studio", "flash", "light"],
     ["softbox studio", "studio softbox", "flash softbox"],
     "Studio softbox mounted on a light stand"),
    ("ep17-thumb-b", (360, 202), False, ["studio", "light", "lighting", "softbox", "umbrella"],
     ["photography studio lighting", "studio lighting umbrella", "photo studio light"],
     "Budget studio lighting setup with diffusers"),
    ("ep17-thumb-c", (360, 202), False, ["light", "lighting", "studio", "led", "lamp"],
     ["studio light stand", "video light studio", "lighting rig studio"],
     "Studio key light and stand setup"),
    ("ep17-keyframe", (480, 270), False, ["studio", "light", "softbox", "portrait", "photo"],
     ["photo studio setup", "photography studio backdrop", "studio portrait lighting"],
     "Wide shot of an interview set: guests seated, two cameras on tripods, a small mixer on the floor"),

    ("ep18-thumb-a", (360, 202), False, ["microphone", "mic", "studio", "broadcast", "podcast"],
     ["broadcast microphone", "podcast microphone", "studio microphone arm"],
     "Broadcast microphone mounted on studio boom arm"),
    ("ep18-thumb-b", (360, 202), False, ["headphones", "mixer", "audio", "studio", "interface"],
     ["audio mixer studio", "audio interface headphones", "studio headphones desk"],
     "Audio mixer and monitoring headphones on studio desk"),
    ("ep18-thumb-c", (360, 202), False, ["microphone", "condenser", "mic", "pop"],
     ["condenser microphone", "studio microphone closeup", "rode microphone"],
     "Close-up of a studio condenser microphone"),
    ("ep18-keyframe", (480, 270), False, ["studio", "microphone", "audio", "radio", "podcast", "desk"],
     ["podcast studio desk", "radio studio microphone", "recording studio desk"],
     "Large analogue studio mixing console with rows of faders and knobs"),

    ("ep19-thumb-a", (360, 202), False, ["train", "window", "unsplash", "railway"],
     ["train window unsplash", "train unsplash", "passenger train window"],
     "View through a commuter train window"),
    ("ep19-thumb-b", (360, 202), False, ["train", "interior", "seat", "coach", "amtrak"],
     ["passenger train interior", "train interior table", "train coach seats"],
     "Passenger train interior seats and tray table"),
    ("ep19-thumb-c", (360, 202), False, ["train", "station", "platform", "commuter"],
     ["commuter train platform", "passenger train platform", "train railway platform"],
     "Commuter train arriving at station platform"),
    ("ep19-keyframe", (480, 270), False, ["train", "window", "laptop", "table", "interior"],
     ["train table window", "interior train window", "train seat window"],
     "Empty commuter train window with seats on both sides"),

    # --- History 24 A/B thumbnails (12 varied odd+even month episodes) ---
    ("ep-2025-01a-thumb-a", (360, 202), False, ["keyboard", "mechanical", "keycap"],
     ["mechanical keyboard", "custom mechanical keyboard", "keycaps keyboard"],
     "Mechanical keyboard angled on a desk"),
    ("ep-2025-01a-thumb-b", (360, 202), False, ["switch", "keyboard", "keycap", "cherry"],
     ["cherry mx switch", "mechanical keyboard switches", "keyboard switches exposed"],
     "Exposed mechanical keyboard switches"),

    ("ep-2025-02b-thumb-a", (360, 202), False, ["tripod", "camera", "photographer"],
     ["photographer tripod coast", "camera tripod sunset", "tripod landscape"],
     "Travel tripod holding a camera by the coastline"),
    ("ep-2025-02b-thumb-b", (360, 202), False, ["tripod", "ball", "head", "manfrotto", "gitzo"],
     ["tripod ball head", "manfrotto tripod", "camera tripod head"],
     "Close-up of tripod head and leg locks"),

    ("ep-2025-04a-thumb-a", (360, 202), False, ["monitor", "display", "screen", "desk", "computer"],
     ["computer monitor desk", "apple monitor desk", "desktop monitor workspace"],
     "Editing monitor set up on a studio desk"),
    ("ep-2025-04a-thumb-b", (360, 202), False, ["monitor", "display", "screen", "color", "calibrat"],
     ["color calibration", "computer monitor screen", "monitor workstation"],
     "Display monitor showing colour reference on desk"),

    ("ep-2025-05a-thumb-a", (360, 202), False, ["backpack", "bag", "camera", "travel"],
     ["backpack unsplash", "hiking backpack", "travel backpack"],
     "Compact travel backpack packed for location shooting"),
    ("ep-2025-05a-thumb-b", (360, 202), False, ["camera", "bag", "lens", "kit", "gear"],
     ["camera bag", "camera gear unsplash", "photography bag"],
     "Compact camera and lens travel kit"),

    ("ep-2025-06b-thumb-a", (360, 202), False, ["desk", "monitor", "workspace", "computer", "unsplash"],
     ["desk workspace unsplash", "computer desk monitor", "desk setup"],
     "Wide shot of a home studio editing desk"),
    ("ep-2025-06b-thumb-b", (360, 202), False, ["desk", "computer", "monitor", "keyboard", "office", "unsplash"],
     ["desk unsplash", "home office unsplash", "computer desk"],
     "Studio desk with monitor, keyboard, and lighting"),

    ("ep-2025-07b-thumb-a", (360, 202), False, ["usb", "cable", "connector", "type-c", "port"],
     ["usb-c", "usb type-c cable", "usb c connector"],
     "USB-C cable and connector close-up"),
    ("ep-2025-07b-thumb-b", (360, 202), False, ["usb", "hub", "cable", "adapter", "hdmi", "port", "connector"],
     ["usb hub", "usb cable", "hdmi cable", "computer cables"],
     "USB hub and cables connected on a desk"),

    ("ep-2025-09a-thumb-a", (360, 202), False, ["night", "rain", "neon", "street", "city", "unsplash"],
     ["night street unsplash", "neon night street", "rain night city"],
     "Rain-slicked city street reflecting neon lights at night"),
    ("ep-2025-09a-thumb-b", (360, 202), False, ["street", "neon", "tokyo", "shibuya", "rain", "night"],
     ["tokyo street night unsplash", "shibuya night street", "neon street night"],
     "Handheld night city street with neon signs and pedestrians"),

    ("ep-2025-12a-thumb-a", (360, 202), False, ["camera", "lens", "gear", "unsplash", "photo"],
     ["camera unsplash", "camera lens unsplash", "photography gear"],
     "Creator camera accessories arranged on a desk"),
    ("ep-2025-12a-thumb-b", (360, 202), False, ["headphones", "notebook", "desk", "unsplash", "audio"],
     ["headphones unsplash", "studio headphones", "headphones desk"],
     "Studio headphones and notebook on edit desk"),

    ("ep-2026-01a-thumb-a", (360, 202), False, ["led", "light", "panel", "video", "studio", "lamp"],
     ["led light panel", "studio lighting", "led lamp photography", "video light"],
     "LED video panel light mounted on stand"),
    ("ep-2026-01a-thumb-b", (360, 202), False, ["film", "lighting", "studio", "cinema", "camera", "set", "stage"],
     ["film set", "movie set camera", "television studio", "studio camera"],
     "Studio LED lighting rig illuminating film set"),

    ("ep-2026-04a-thumb-a", (360, 202), False, ["smartphone", "phone", "mobile", "iphone", "camera", "unsplash"],
     ["smartphone camera unsplash", "iphone camera", "smartphone tripod", "mobile phone video"],
     "Smartphone rigged on a tripod for short-form video"),
    ("ep-2026-04a-thumb-b", (360, 202), False, ["video", "editing", "laptop", "computer", "desk", "unsplash"],
     ["editing unsplash", "laptop desk unsplash", "computer workstation", "video editing"],
     "Video editing workstation exporting clips"),

    ("ep-2026-07b-thumb-a", (360, 202), False, ["microphone", "lavalier", "wireless", "lapel", "mic", "audio"],
     ["lavalier microphone", "wireless microphone", "microphone closeup", "studio microphone"],
     "Wireless clip-on lavalier microphone"),
    ("ep-2026-07b-thumb-b", (360, 202), False, ["recorder", "zoom", "tascam", "audio", "microphone", "sound"],
     ["zoom h4n", "tascam", "audio recorder", "sound mixer"],
     "Portable handheld field audio recorder"),

    ("ep-2026-10b-thumb-a", (360, 202), False, ["keyboard", "desk", "keycap", "mechanical", "unsplash"],
     ["keyboard unsplash", "computer keyboard", "mechanical keyboard"],
     "Compact mechanical keyboard on studio desk mat"),
    ("ep-2026-10b-thumb-b", (360, 202), False, ["typing", "keyboard", "hands", "laptop", "unsplash"],
     ["typing unsplash", "hands keyboard", "laptop hands"],
     "Hands typing on a quiet studio keyboard"),
]


def http_get_json(params, retries=5):
    url = API + "?" + urllib.parse.urlencode(params)
    for attempt in range(retries):
        try:
            req = urllib.request.Request(url, headers=HEADERS)
            with urllib.request.urlopen(req, timeout=25) as r:
                return json.loads(r.read().decode("utf-8"))
        except Exception:
            if attempt == retries - 1:
                raise
            time.sleep(min(20, 1.5 * (2 ** attempt)))


def download_bytes(url, retries=5):
    for attempt in range(retries):
        try:
            req = urllib.request.Request(url, headers=HEADERS)
            with urllib.request.urlopen(req, timeout=30) as r:
                return r.read()
        except Exception:
            if attempt == retries - 1:
                raise
            time.sleep(min(25, 2.0 * (2 ** attempt)))


def strip_html(s):
    return re.sub(r"<[^>]+>", "", s or "").strip()


def is_allowed_license(lic):
    low = (lic or "").lower()
    if "noncommercial" in low or "nc" in re.split(r"[^a-z]+", low):
        return False
    return any(tok in low for tok in ALLOWED_LICENSES)


def search_candidates(query, must_words):
    data = http_get_json({
        "action": "query",
        "format": "json",
        "generator": "search",
        "gsrnamespace": 6,
        "gsrsearch": query,
        "gsrlimit": 35,
        "prop": "imageinfo",
        "iiprop": "url|size|mime|extmetadata",
        "iiurlwidth": 640,
    })
    pages = list((data.get("query") or {}).get("pages", {}).values())
    out = []
    for p in pages:
        title = p.get("title", "")
        low = title.lower()
        if any(b in low for b in BAD_TITLE_SUBSTRINGS):
            continue
        if not (low.endswith(".jpg") or low.endswith(".jpeg")):
            continue
        score = sum(1 for w in must_words if w in low)
        if score == 0:
            continue
        ii = (p.get("imageinfo") or [None])[0]
        if not ii or ii.get("mime") != "image/jpeg":
            continue
        w, h = ii.get("width", 0), ii.get("height", 0)
        if w < 480 or h < 270:
            continue
        aspect = w / max(1, h)
        if aspect < 0.9 or aspect > 2.5:
            continue
        meta = ii.get("extmetadata") or {}
        lic = strip_html((meta.get("LicenseShortName") or {}).get("value", ""))
        if not is_allowed_license(lic):
            continue
        artist = strip_html((meta.get("Artist") or {}).get("value", "")) or "Wikimedia Commons contributor"
        artist = re.sub(r"\s+", " ", artist)[:120]
        desc_url = ii.get("descriptionurl") or f"https://commons.wikimedia.org/wiki/{urllib.parse.quote(title.replace(' ', '_'))}"
        thumb_url = ii.get("thumburl") or ii.get("url")
        # Prefer landscape photos closer to 16:9 and with higher keyword match
        aspect_pen = abs(aspect - 1.55)
        out.append((
            -score,
            aspect_pen,
            {
                "title": title,
                "source_url": desc_url,
                "thumb_url": thumb_url,
                "license": lic,
                "credit": artist,
            },
        ))
    out.sort(key=lambda x: (x[0], x[1]))
    return [x[2] for x in out]


def crop_16_9(img, target_wh, soft_blur=False):
    img = img.convert("RGB")
    tw, th = target_wh
    target_ratio = tw / th
    w, h = img.size
    cur_ratio = w / h
    if cur_ratio > target_ratio:
        new_w = int(round(h * target_ratio))
        left = (w - new_w) // 2
        img = img.crop((left, 0, left + new_w, h))
    else:
        new_h = int(round(w / target_ratio))
        top = (h - new_h) // 2
        img = img.crop((0, top, w, top + new_h))
    img = img.resize((tw, th), Image.Resampling.LANCZOS)
    if soft_blur:
        img = img.filter(ImageFilter.GaussianBlur(radius=4.5))
        img = ImageEnhance.Contrast(img).enhance(0.56)
        img = ImageEnhance.Brightness(img).enhance(1.06)
    return img


def save_manifest(by_id):
    ordered = [by_id[s[0]] for s in SPECS if s[0] in by_id]
    total_bytes = sum(r["bytes"] for r in ordered)
    core_ids = {s[0] for s in SPECS[:24]}
    core_bytes = sum(r["bytes"] for r in ordered if r["asset_id"] in core_ids)
    manifest = {
        "schema_version": 1,
        "collected_at": "2026-12-14T21:30:00Z",
        "source": "Wikimedia Commons",
        "total_assets": len(ordered),
        "core_assets_bytes": core_bytes,
        "total_bytes": total_bytes,
        "assets": ordered,
    }
    MANIFEST_PATH.write_text(json.dumps(manifest, indent=2) + "\n")


def main():
    ASSETS_DIR.mkdir(parents=True, exist_ok=True)
    MANIFEST_PATH.parent.mkdir(parents=True, exist_ok=True)
    force = "--force" in sys.argv
    only_ids = None
    for a in sys.argv[1:]:
        if a.startswith("--only="):
            only_ids = set(a.split("=", 1)[1].split(","))

    by_id = {}
    if MANIFEST_PATH.exists() and not force:
        try:
            old = json.loads(MANIFEST_PATH.read_text())
            for item in old.get("assets", []):
                p = ASSETS_DIR / f"{item['asset_id']}.jpg"
                if p.exists() and (only_ids is None or item["asset_id"] not in only_ids):
                    by_id[item["asset_id"]] = item
        except Exception:
            pass

    used_titles = {v["wikimedia_title"] for v in by_id.values() if "wikimedia_title" in v}
    used_hashes = {v["sha256"] for v in by_id.values() if "sha256" in v}

    for idx, (asset_id, wh, soft_blur, must_words, queries, hint) in enumerate(SPECS, 1):
        if asset_id in by_id:
            print(f"[{idx:02d}/{len(SPECS)}] CACHED {asset_id} ({by_id[asset_id]['bytes']} B)")
            continue
        chosen = None
        for q in queries:
            time.sleep(0.75)
            cands = search_candidates(q, must_words)
            if not cands and q == queries[-1]:
                time.sleep(0.75)
                cands = search_candidates(q, [w[:4] for w in must_words])
            for c in cands:
                if c["title"] in used_titles:
                    continue
                try:
                    time.sleep(0.45)
                    raw = download_bytes(c["thumb_url"])
                    im = Image.open(io.BytesIO(raw))
                    im = crop_16_9(im, wh, soft_blur=soft_blur)
                    buf = io.BytesIO()
                    quality = 72 if wh[0] >= 480 else 70
                    im.save(buf, format="JPEG", quality=quality, optimize=True, progressive=True)
                    data = buf.getvalue()
                    if len(data) > 21000:
                        buf = io.BytesIO()
                        im.save(buf, format="JPEG", quality=58, optimize=True, progressive=True)
                        data = buf.getvalue()
                    sha = hashlib.sha256(data).hexdigest()
                    if sha in used_hashes:
                        continue
                    (ASSETS_DIR / f"{asset_id}.jpg").write_bytes(data)
                    used_titles.add(c["title"])
                    used_hashes.add(sha)
                    chosen = {
                        "asset_id": asset_id,
                        "path": f"assets/{asset_id}.jpg",
                        "mime_type": "image/jpeg",
                        "width": wh[0],
                        "height": wh[1],
                        "bytes": len(data),
                        "sha256": sha,
                        "source_url": c["source_url"],
                        "wikimedia_title": c["title"],
                        "credit": c["credit"],
                        "license": c["license"],
                        "description": hint,
                        "soft_focus_applied": soft_blur,
                    }
                    by_id[asset_id] = chosen
                    save_manifest(by_id)
                    print(f"[{idx:02d}/{len(SPECS)}] OK {asset_id}: {len(data)} B | {c['license']} | {c['title']}")
                    break
                except Exception as e:
                    print(f"  skip {c['title']}: {e}", file=sys.stderr)
            if chosen:
                break
        if not chosen:
            raise RuntimeError(f"Failed to download a unique photo for {asset_id}")

    save_manifest(by_id)
    total = sum(v["bytes"] for v in by_id.values())
    core = sum(by_id[s[0]]["bytes"] for s in SPECS[:24])
    print(f"\nDONE: {len(by_id)}/48 assets | core={core} B ({core/1024:.1f} KiB) | total={total} B ({total/1024:.1f} KiB)")


if __name__ == "__main__":
    main()
