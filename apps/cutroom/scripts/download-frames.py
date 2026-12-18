#!/usr/bin/env python3
"""Download the Content-page frames for the 33 history episodes that have no thumbnail asset.

Each episode gets one permissively licensed Wikimedia Commons photograph, picked by hand for its
topic and fetched by exact file title (no search, so the result is reproducible). The frames are
local GUI files served from gui/frames/ by the Web Host; they are not MCP assets, so the Agent
asset bundle (and its 64-asset limit) is unchanged.

Writes:
  apps/cutroom/gui/frames/<episode_id>.jpg   (480x270, 16:9 centre crop)
  apps/cutroom/gui/frames/manifest.json      (episode -> file and alt text, read by the GUI)
  apps/cutroom/evidence/frames-manifest.json (source page, credit, licence, sha256 per frame)
Run from the repository root:
  python3 apps/cutroom/scripts/download-frames.py
"""
import hashlib
import io
import json
import re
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


def main():
    FRAMES.mkdir(parents=True, exist_ok=True)
    gui_manifest, evidence = {}, []
    for ep, (title, alt) in FRAMES_SPEC.items():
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
    (FRAMES / "manifest.json").write_text(json.dumps(gui_manifest, indent=2, ensure_ascii=False) + "\n")
    (ROOT / "evidence" / "frames-manifest.json").write_text(json.dumps({
        "schema_version": 1, "source": "Wikimedia Commons", "collected_at": time.strftime("%Y-%m-%d"),
        "purpose": "Content-page frames for history episodes without a thumbnail asset; local GUI files, not MCP assets.",
        "total_frames": len(evidence), "total_bytes": sum(e["bytes"] for e in evidence), "frames": evidence,
    }, indent=2, ensure_ascii=False) + "\n")


if __name__ == "__main__":
    main()
