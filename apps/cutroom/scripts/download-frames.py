#!/usr/bin/env python3
"""Download the Content-page frames for the 33 history episodes that have no thumbnail asset.

Each episode gets one permissively licensed Wikimedia Commons photograph, picked by hand for its
topic and fetched by exact file title (no search, so the result is reproducible). The frames are
local GUI files served from gui/frames/ by the Web Host; they are not MCP assets, so the Agent
asset bundle (and its 64-asset limit) is unchanged.

The Library's B-roll clips and the channel avatar reuse photographs the App already has: B_ROLL_SPEC
and AVATAR_SPEC name the file, and the source, credit and licence are copied from its record.
`--records-only` rewrites those records (and the avatar crop) without downloading anything.

Writes:
  apps/cutroom/gui/frames/<episode_id>.jpg   (480x270, 16:9 centre crop)
  apps/cutroom/gui/channel-avatar.jpg        (96x96 crop)
  apps/cutroom/gui/frames/manifest.json      (episode or B-roll clip -> file and alt text, read by the GUI)
  apps/cutroom/evidence/frames-manifest.json (source page, credit, licence, sha256 per frame)
Run from the repository root:
  python3 apps/cutroom/scripts/download-frames.py [--records-only]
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

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
FRAMES = ROOT / "gui" / "frames"
API = "https://commons.wikimedia.org/w/api.php"
HEADERS = {"User-Agent": "CutRoomDatasetBuilder/1.2 (https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam)"}
SIZE = (480, 270)
ALLOWED = ("cc0", "cc by", "cc-by", "public domain")

# episode_id -> (Commons file title, alt text describing what the photo shows)
FRAMES_SPEC = {
    "ep-2025-01b": ("File:Condenser microphone mounted on shock mount - mike's mic - instrumental (2007-11-05 00.59.33 by Karen @ Flickr 1915228220).jpg", "Gold condenser microphone in a shock mount"),
    "ep-2025-02a": ("File:247 Home Rescue plug extension cable wires.jpg", "Tangle of power and data cables under a desk"),
    "ep-2025-03a": ("File:DJI OSMO camera and gimbal 2.jpg", "Handheld camera gimbal on a white table"),
    "ep-2025-03b": ("File:Copped Hall partly restored first floor room, Epping, Essex, England.jpg", "Grey room lit by tall windows on one side"),
    "ep-2025-05b": ("File:Vertex 2 Solid State Drive by OCZ-top oblique PNr°0307.jpg", "2.5-inch solid state drive"),
    "ep-2025-06a": ("File:X-Rite ColorChecker Passport - 27 Jan. 2013.jpg", "Colour checker chart opened on a table"),
    "ep-2025-07a": ("File:Got Audio? (5841058123).jpg", "Handheld field audio recorder on a wooden surface"),
    "ep-2025-08a": ("File:Sticky notes on the wall of the Wikimedia Foundation office, 2010-10-26.jpg", "Rows of sticky notes on a wall"),
    "ep-2025-08b": ("File:My new 2019 camera gear (48315703117).jpg", "Camera bodies, lenses and an air blower laid out on a blue cloth"),
    "ep-2025-09b": ("File:Desk-laptop-notebook-table (23697249344).jpg", "Laptop open on a wooden desk in front of a bookshelf"),
    "ep-2025-10a": ("File:Click & Grow Smart Garden 27.jpg", "Shelf of plants under grow lights beside a window"),
    "ep-2025-10b": ("File:Webcam - 720p - P059054-570342.jpg", "USB webcam on a yellow stand"),
    "ep-2025-11a": ("File:Fountain pen writing (literacy).jpg", "Fountain pen writing on paper"),
    "ep-2025-11b": ("File:Three external hard drives are stacked on a wooden table.jpg", "Three external hard drives stacked on a table"),
    "ep-2026-01b": ("File:Focusrite Scarlett 2i2, 2i4, 6i6 USB2.0 Audio Interfaces with Focusrite Mic Preamps - 2014 NAMM Show (by Matt Vanacoro).jpg", "Stacked red two-channel USB audio interfaces"),
    "ep-2026-02a": ("File:Redmi 13 Product photography 10.jpg", "Phone camera module shot close up on a black background"),
    "ep-2026-02b": ("File:Baden-Baden-Regentropfen auf Fensterglas-02-2016-gje.jpg", "Raindrops on a window pane"),
    "ep-2026-03a": ("File:Autocue teleprompter.jpg", "Teleprompter glass and screen mounted on a studio camera"),
    "ep-2026-03b": ("File:Fisher dolly on track wide.JPG", "Camera dolly on a short length of track"),
    "ep-2026-04b": ("File:Sound diffusor (left) in front of loudspeaker driver, on Sansui SP-Z6 Hi-Fi loudspeaker box 4-way.jpg", "Sound diffuser beside a loudspeaker driver"),
    "ep-2026-05a": ("File:Yoshino B330 SST Power Station.jpg", "Portable power station with USB and AC outlets"),
    "ep-2026-05b": ("File:Cameras on table.jpg", "Several cameras and lenses on a table"),
    "ep-2026-06a": ("File:Studio Lighting Equipment WMDE IMG 3236 edit.jpg", "Inside of a softbox and its mounting ring"),
    "ep-2026-06b": ("File:Hard disk drive platter, Western Digital Caviar 250Gb WD2500AAKS.jpg", "Opened hard disk drive showing the platter and arm"),
    "ep-2026-07a": ("File:Computer keyboard, smart card reader, and mouse on a wooden desk.jpg", "Keyboard and mouse on a wooden desk"),
    "ep-2026-08a": ("File:Double bass flight cases, CBSO, 2013-06-23.jpg", "Row of white hard flight cases"),
    "ep-2026-09a": ("File:Vivitar 35EM compact, front.jpg", "Pocket compact camera, front view"),
    "ep-2026-09b": ("File:Elephants Dream Subtitles German.jpg", "Film frame with a subtitle line at the bottom"),
    "ep-2026-10a": ("File:Rylsee-sketchbook-2018.jpg", "Hands holding an open sketchbook of ink drawings"),
    "ep-2026-11a": ("File:Nucoda with Precision Panel and Dolby Reference Monitor.jpg", "Colour grading suite with a control panel and reference monitor"),
    "ep-2026-11b": ("File:Fujifilm FinePix X100 with Handmade Leather Camera Strap.jpg", "Compact camera with a leather strap"),
    "ep-2026-12a": ("File:Working on a planning session with stationery items, notebook, and colorful pencils on a wooden desk.jpg", "Open planner with coloured pencils and glasses"),
    "ep-2026-12b": ("File:Stringbot's Desk.jpg", "Home studio desk with a keyboard, monitors and speakers"),
}


# B-roll clip -> (picture file, alt text describing what the photo shows)
B_ROLL_SPEC = {
    "b_roll-1": ("gui/frames/ep-2025-09b.jpg", "Laptop open on a wooden desk in front of a bookshelf"),
    "b_roll-2": ("assets/ep19-thumb-c.jpg", "Metro train waiting behind platform doors at a station"),
    "b_roll-3": ("gui/frames/ep-2025-06a.jpg", "Colour checker chart opened on a table"),
    "b_roll-4": ("assets/ep17-thumb-a.jpg", "Two softbox lights on stands in a studio"),
    "b_roll-5": ("gui/frames/ep-2026-05a.jpg", "Portable power station with USB and AC outlets"),
    "b_roll-6": ("gui/frames/ep-2025-07a.jpg", "Handheld field audio recorder on a wooden surface"),
    "b_roll-7": ("assets/ep-2026-04a-thumb-b.jpg", "Person working on a laptop outdoors above a city at dusk"),
    "b_roll-8": ("assets/ep16-thumb-b.jpg", "Suitcase packed with cameras, lenses and flashes"),
    "b_roll-9": ("gui/frames/ep-2025-02a.jpg", "Tangle of power and data cables under a desk"),
    "b_roll-10": ("gui/frames/ep-2025-08b.jpg", "Camera bodies, lenses and an air blower laid out on a blue cloth"),
    "b_roll-11": ("gui/frames/ep-2025-11a.jpg", "Fountain pen writing on paper"),
    "b_roll-12": ("gui/frames/ep-2026-11a.jpg", "Colour grading suite with a control panel and reference monitor"),
}
# Channel avatar: (picture file, crop box in that file, alt text). No person and no real channel's logo.
AVATAR_SPEC = ("gui/frames/ep-2025-03a.jpg", (125, 0, 395, 270), "Handheld gimbal camera on a white background")


def get_json(params):
    url = API + "?" + urllib.parse.urlencode(params)
    for attempt in range(5):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=HEADERS), timeout=30) as r:
                return json.loads(r.read().decode("utf-8"))
        except Exception:
            if attempt == 4:
                raise
            time.sleep(2 * (attempt + 1))


def get_bytes(url):
    for attempt in range(5):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=HEADERS), timeout=40) as r:
                return r.read()
        except Exception:
            if attempt == 4:
                raise
            time.sleep(3 * (attempt + 1))


def clean(s):
    return re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", s or "")).strip()


def crop(img):
    img = img.convert("RGB")
    tw, th = SIZE
    w, h = img.size
    if w / h > tw / th:
        nw = round(h * tw / th)
        img = img.crop(((w - nw) // 2, 0, (w - nw) // 2 + nw, h))
    else:
        nh = round(w * th / tw)
        img = img.crop((0, (h - nh) // 2, w, (h - nh) // 2 + nh))
    return img.resize(SIZE, Image.Resampling.LANCZOS)


def reuse_records(frames):
    """Records for pictures reused from the frames above or from the MCP assets."""
    photos = json.loads((ROOT / "evidence" / "photos-manifest.json").read_text())["assets"]
    known = {r["path"]: r for r in [*photos, *frames]}
    seed = json.loads((ROOT / "datasets" / "history" / "seed.json").read_text())
    titles = {t["id"]: t["title"] for t in seed["library"]}

    def record(path, source, alt):
        data = (ROOT / path).read_bytes()
        width, height = Image.open(io.BytesIO(data)).size
        return {"path": path, "width": width, "height": height, "bytes": len(data),
                "sha256": hashlib.sha256(data).hexdigest(),
                **{k: known[source][k] for k in ("wikimedia_title", "source_url", "credit", "license")},
                "description": alt}

    b_roll = [{"item_id": i, "title": titles[i], **record(path, path, alt)} for i, (path, alt) in B_ROLL_SPEC.items()]
    source, box, alt = AVATAR_SPEC
    Image.open(ROOT / source).convert("RGB").crop(box).resize((96, 96), Image.Resampling.LANCZOS).save(
        ROOT / "gui" / "channel-avatar.jpg", format="JPEG", quality=88, optimize=True)
    avatar = {**record("gui/channel-avatar.jpg", source, alt), "edited": f"Square crop of {source}, resized to 96x96"}
    return b_roll, avatar


def main():
    records_only = "--records-only" in sys.argv[1:]
    old = json.loads((ROOT / "evidence" / "frames-manifest.json").read_text()) if records_only else None
    FRAMES.mkdir(parents=True, exist_ok=True)
    gui_manifest, evidence = {}, []
    if records_only:
        evidence = old["frames"]
        gui_manifest = {r["episode_id"]: {"file": f"/frames/{r['episode_id']}.jpg", "alt": r["description"]} for r in evidence}
    for ep, (title, alt) in ({} if records_only else FRAMES_SPEC).items():
        page = next(iter(get_json({"action": "query", "format": "json", "titles": title, "prop": "imageinfo",
                                   "iiprop": "url|extmetadata|mime", "iiurlwidth": 960})["query"]["pages"].values()))
        info = page["imageinfo"][0]
        meta = info.get("extmetadata") or {}
        licence = clean((meta.get("LicenseShortName") or {}).get("value"))
        if not any(t in licence.lower() for t in ALLOWED) or "nc" in re.split(r"[^a-z]+", licence.lower()):
            raise SystemExit(f"{ep}: licence not allowed: {licence}")
        raw = get_bytes(info.get("thumburl") or info["url"])
        buf = io.BytesIO()
        crop(Image.open(io.BytesIO(raw))).save(buf, format="JPEG", quality=78, optimize=True, progressive=True)
        data = buf.getvalue()
        (FRAMES / f"{ep}.jpg").write_bytes(data)
        gui_manifest[ep] = {"file": f"/frames/{ep}.jpg", "alt": alt}
        evidence.append({
            "episode_id": ep, "path": f"gui/frames/{ep}.jpg", "width": SIZE[0], "height": SIZE[1],
            "bytes": len(data), "sha256": hashlib.sha256(data).hexdigest(),
            "wikimedia_title": title, "source_url": info.get("descriptionurl"),
            "credit": clean((meta.get("Artist") or {}).get("value"))[:160] or "Wikimedia Commons contributor",
            "license": licence, "description": alt,
        })
        print(ep, licence, len(data), flush=True)
        time.sleep(0.5)
    b_roll, avatar = reuse_records(evidence)
    for r in b_roll:
        gui_manifest[r["item_id"]] = {"file": "/" + r["path"].split("/", 1)[1], "alt": r["description"]}
    (FRAMES / "manifest.json").write_text(json.dumps(gui_manifest, indent=2, ensure_ascii=False) + "\n")
    (ROOT / "evidence" / "frames-manifest.json").write_text(json.dumps({
        "schema_version": 1, "source": "Wikimedia Commons", "collected_at": old["collected_at"] if old else time.strftime("%Y-%m-%d"),
        "purpose": "Content-page frames for history episodes without a thumbnail asset; local GUI files, not MCP assets.",
        "total_frames": len(evidence), "total_bytes": sum(e["bytes"] for e in evidence), "frames": evidence,
        "b_roll": b_roll, "channel_avatar": avatar,
    }, indent=2, ensure_ascii=False) + "\n")


if __name__ == "__main__":
    main()
