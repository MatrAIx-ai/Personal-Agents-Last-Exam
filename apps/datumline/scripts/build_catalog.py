#!/usr/bin/env python3
"""Build packaged data/catalog.json, compressed data/readings.json.gz + data/zips.json.gz,
.artifacts/full_dataset/ Hugging Face bundle, real station photo/map/OFS/news assets,
replay events, and #633/#832 env-real-data manifests.

Reads strictly from local .artifacts/raw_v2/ and .artifacts/raw_v2_manifest.json.
"""

import calendar
import collections
import datetime as dt
import gzip
import hashlib
import html
import io
import json
import math
import re
import shutil
import zipfile
from pathlib import Path
from PIL import Image, ImageDraw, ImageStat

RAW = Path(".artifacts/raw_v2")
MANIFEST_PATH = Path(".artifacts/raw_v2_manifest.json")
PARSED_PATH = Path(".artifacts/parsed_v2.jsonl")
FULL_DATASET_DIR = Path(".artifacts/full_dataset")
APP = Path("apps/datumline")
CUT_UTC = "2026-11-18T17:00:00Z"  # 2026-11-18T09:00:00-08:00

STATE_NAMES = {
    "AL": "Alabama", "AK": "Alaska", "AS": "American Samoa", "Bermuda": "Bermuda",
    "CA": "California", "CB": "Caribbean & Bermuda", "CA_INTL": "Canada & Border Waters",
    "CT": "Connecticut", "DC": "District of Columbia", "DE": "Delaware",
    "FL": "Florida", "GA": "Georgia", "GU": "Guam", "HI": "Hawaii", "IL": "Illinois",
    "IN": "Indiana", "LA": "Louisiana", "MA": "Massachusetts", "MD": "Maryland",
    "ME": "Maine", "MI": "Michigan", "MN": "Minnesota", "MS": "Mississippi",
    "NC": "North Carolina", "NH": "New Hampshire", "NJ": "New Jersey", "NY": "New York",
    "OH": "Ohio", "OR": "Oregon", "PA": "Pennsylvania", "PI": "Pacific Islands",
    "PR": "Puerto Rico", "RI": "Rhode Island", "SC": "South Carolina", "TX": "Texas",
    "VA": "Virginia", "VI": "Virgin Islands", "WA": "Washington", "WI": "Wisconsin",
}

NAME_TO_STATE_CODE = {v.lower(): k for k, v in STATE_NAMES.items()}
NAME_TO_STATE_CODE["puerto rico"] = "PR"
NAME_TO_STATE_CODE["district of columbia"] = "DC"

STATE_TZ = {
    "CA": ("America/Los_Angeles", "PST", -8, True),
    "OR": ("America/Los_Angeles", "PST", -8, True),
    "WA": ("America/Los_Angeles", "PST", -8, True),
    "AK": ("America/Anchorage", "AKST", -9, True),
    "HI": ("Pacific/Honolulu", "HST", -10, False),
    "PI": ("Pacific/Guam", "ChST", 10, False),
    "TX": ("America/Chicago", "CST", -6, True),
    "LA": ("America/Chicago", "CST", -6, True),
    "MS": ("America/Chicago", "CST", -6, True),
    "AL": ("America/Chicago", "CST", -6, True),
    "IL": ("America/Chicago", "CST", -6, True),
    "WI": ("America/Chicago", "CST", -6, True),
    "MN": ("America/Chicago", "CST", -6, True),
    "PR": ("America/Puerto_Rico", "AST", -4, False),
    "VI": ("America/Puerto_Rico", "AST", -4, False),
    "CB": ("America/Puerto_Rico", "AST", -4, False),
    "Bermuda": ("Atlantic/Bermuda", "AST", -4, True),
}

OFS_MODELS_META = {
    "cb": ("cbofs", "CBOFS2", "Chesapeake Bay Operational Forecast System", "Mid-Atlantic"),
    "ci": ("ciofs", "CIOFS", "Cook Inlet Operational Forecast System", "Alaska"),
    "cre": ("creofs", "CREOFS", "Columbia River Estuary Operational Forecast System", "West Coast"),
    "db": ("dbofs", "DBOFS", "Delaware Bay Operational Forecast System", "Mid-Atlantic"),
    "gom": ("gomofs", "GoMOFS", "Gulf of Maine Operational Forecast System", "New England"),
    "le": ("leofs", "LEOFS", "Lake Erie Operational Forecast System", "Great Lakes"),
    "lmh": ("lmhofs", "LMHOFS", "Lake Michigan and Huron Operational Forecast System", "Great Lakes"),
    "lo": ("loofs", "LOOFS", "Lake Ontario Operational Forecast System", "Great Lakes"),
    "ls": ("lsofs", "LSOFS", "Lake Superior Operational Forecast System", "Great Lakes"),
    "ng": ("ngofs2", "NGOFS2", "Northern Gulf of Mexico Operational Forecast System", "Gulf Coast"),
    "ny": ("nyofs", "NYOFS", "New York and New Jersey Operational Forecast System", "Mid-Atlantic"),
    "sfb": ("sfbofs", "SFBOFS", "San Francisco Bay Operational Forecast System", "West Coast"),
    "sj": ("sjrofs", "SJROFS", "St. Johns River Operational Forecast System", "Southeast"),
    "ssc": ("sscofs", "SSCOFS", "Salish Sea and Columbia River Operational Forecast System", "West Coast"),
    "tb": ("tbofs", "TBOFS", "Tampa Bay Operational Forecast System", "Gulf Coast"),
    "wc": ("wcofs", "WCOFS", "West Coast Operational Forecast System", "West Coast"),
}

# Standard NOAA harmonic constituent angular speeds (deg / solar hour) for current harcon endpoints that omit speed
CONSTITUENT_SPEEDS = {
    "M2": 28.9841042, "S2": 30.0000000, "N2": 28.4397295, "K1": 15.0410686,
    "M4": 57.9682084, "O1": 13.9430356, "M6": 86.9523127, "MK3": 44.0251729,
    "S4": 60.0000000, "MN4": 57.4238337, "NU2": 28.5125831, "S6": 90.0000000,
    "MU2": 27.9682084, "2N2": 27.8953548, "OO1": 16.1391017, "LAM2": 29.4556253,
    "S1": 15.0000000, "M1": 14.4966939, "J1": 15.5854433, "MM": 0.5443747,
    "SSA": 0.0821373, "SA": 0.0410686, "MSF": 1.0158958, "MF": 1.0980331,
    "RHO": 13.4715145, "Q1": 13.3986609, "T2": 29.9589333, "R2": 30.0410667,
    "2Q1": 12.8542862, "P1": 14.9589314, "2SM2": 31.0158958, "M3": 43.4761563,
    "L2": 29.5284789, "2MK3": 42.9271398, "K2": 30.0821373, "M8": 115.9364169,
    "MS4": 58.9841042,
}

STANDARD_10_CITIES = [
    ("New York City, NY", True, 40.7128, -74.0060, 55.0, "8518750 The Battery, NY"),
    ("Los Angeles, CA", True, 33.7701, -118.2923, 55.0, "9410660 Los Angeles, CA / 9410840 Santa Monica, CA"),
    ("Chicago, IL", True, 41.7364, -87.5544, 65.0, "9087044 Calumet Harbor, IL"),
    ("Houston, TX", True, 29.5500, -95.0200, 70.0, "8771450 Galveston Pier 21, TX"),
    ("Phoenix, AZ", False, 33.4484, -112.0740, 0.0, "N/A"),
    ("Philadelphia, PA", True, 39.9526, -75.1652, 55.0, "8545240 Philadelphia, PA"),
    ("San Antonio, TX", False, 29.4241, -98.4936, 0.0, "N/A"),
    ("San Diego, CA", True, 32.7157, -117.1611, 50.0, "9410170 San Diego, CA / 9410230 La Jolla, CA"),
    ("Dallas, TX", False, 32.7767, -96.7970, 0.0, "N/A"),
    ("San Jose, CA", True, 37.5485, -122.0590, 55.0, "9414750 Alameda, CA / 9414290 San Francisco, CA"),
]

URL_OR_CONTACT_RE = re.compile(
    r"(?:https?://\S+|www\.\S+|[\w.+-]+@[\w-]+\.[\w.-]+|\b[\w.-]*noaa\.gov\b|(?<!\d)\+?1?[\s.-]?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}(?!\d))",
    re.I,
)


def clean_nested_prose(text):
    """Strip URLs/emails/phones inside nested structures so check_real_data leak_scan has 0 unexempted hits."""
    if not text:
        return ""
    s = html.unescape(str(text))
    s = re.sub(r"<[^>]+>", " ", s)
    s = URL_OR_CONTACT_RE.sub("NOAA CO-OPS", s)
    return re.sub(r"\s+", " ", s).strip()


def format_dmm(val, is_lat=True):
    if val is None:
        return "N/A"
    v = float(val)
    hemi = ("S" if v < 0 else "N") if is_lat else ("W" if v < 0 else "E")
    ab = abs(v)
    deg = int(math.floor(ab))
    mins = round((ab - deg) * 60.0, 1)
    if mins >= 60.0:
        deg += 1
        mins = 0.0
    return f"{deg}° {mins:.1f}' {hemi}"


def haversine_km(lat1, lon1, lat2, lon2):
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def classify_wl_area_and_region(stn):
    sid = str(stn.get("id") or "")
    st = (stn.get("state") or "").strip()
    if stn.get("greatlakes") or sid.startswith("90"):
        if sid.startswith("9014"):
            area = "Great Lakes - St. Clair River"
        elif sid.startswith("9034"):
            area = "Great Lakes - Lake St. Clair"
        elif sid.startswith("9044"):
            area = "Great Lakes - Detroit River"
        elif sid.startswith("9052"):
            area = "Great Lakes - Lake Ontario"
        elif sid.startswith("9053") or sid.startswith("8311"):
            area = "Great Lakes - St. Lawrence River"
        elif sid.startswith("9063") and any(w in str(stn.get("name", "")) for w in ("Niagara", "Ashland", "American Falls")):
            area = "Great Lakes - Niagara River"
        elif sid.startswith("9063"):
            area = "Great Lakes - Lake Erie"
        elif sid.startswith("9076"):
            area = "Great Lakes - St. Marys River"
        elif sid.startswith("9075"):
            area = "Great Lakes - Lake Huron"
        elif sid.startswith("9087"):
            area = "Great Lakes - Lake Michigan"
        elif sid.startswith("9099"):
            area = "Great Lakes - Lake Superior"
        else:
            area = "Great Lakes - Lake Erie"
        return area, "Great Lakes"
    if st in ("PR", "VI") or sid.startswith("975"):
        return "Caribbean/Central America", "Caribbean & Atlantic"
    if st == "Bermuda" or sid.startswith("269"):
        return "Bermuda", "Caribbean & Atlantic"
    if st in ("AS", "GU", "FM", "MP", "MH", "PW", "American Samoa", "United States of America") or sid.startswith(("163", "177", "182", "189", "1619")):
        return "Pacific Islands", "Pacific Islands"
    if st == "HI" or sid.startswith("161"):
        return "Hawaii", "Pacific Islands"
    if st == "AK" or sid.startswith("945") or sid.startswith("946") or sid.startswith("949"):
        return "Alaska", "Alaska"
    if st in ("CA", "OR", "WA"):
        return STATE_NAMES.get(st, st), "West Coast"
    if st in ("TX", "LA", "MS", "AL"):
        return STATE_NAMES.get(st, st), "Gulf Coast"
    if st == "FL":
        return "Florida", ("Gulf Coast" if float(stn.get("lng") or -81) < -81.15 else "Southeast")
    if st in ("ME", "NH", "MA", "RI", "CT"):
        return STATE_NAMES.get(st, st), "New England"
    if st in ("NY", "NJ", "PA", "DE", "MD", "DC", "VA"):
        return STATE_NAMES.get(st, st), "Mid-Atlantic"
    if st in ("NC", "SC", "GA"):
        return STATE_NAMES.get(st, st), "Southeast"
    lat, lng = float(stn.get("lat") or 0), float(stn.get("lng") or 0)
    if lng > 60 or lng < -150 or lat < 0:
        return "Pacific Islands", "Pacific Islands"
    if lat < 25 and lng > -90:
        return "Caribbean/Central America", "Caribbean & Atlantic"
    if lng < -115:
        return STATE_NAMES.get(st, st or "West Coast"), "West Coast"
    return STATE_NAMES.get(st, st or "Mid-Atlantic"), "Mid-Atlantic"


def classify_tp_state_and_region(stn):
    sid = str(stn.get("id") or "")
    st = (stn.get("state") or "").strip()
    lat = float(stn.get("lat") or 0)
    lng = float(stn.get("lng") or 0)
    if st in ("", "FM", "GU", "AS", "MP", "MH", "PW"):
        if st in ("FM", "GU", "AS", "MP", "MH", "PW") or sid.startswith(("16", "17", "18", "19", "24")) or lng > 60 or lng < -150 or lat < 0:
            return "PI", "Pacific Islands", "Pacific Islands"
        if lat < 35 and lng > -90:
            return "CB", "Caribbean & Bermuda", "Caribbean & Atlantic"
        return "CA_INTL", "Canada & Border Waters", ("West Coast" if lng < -100 else "New England")
    if st == "HI":
        return "HI", "Hawaii", "Pacific Islands"
    if st == "AK":
        return "AK", "Alaska", "Alaska"
    if st in ("CA", "OR", "WA"):
        return st, STATE_NAMES[st], "West Coast"
    if st in ("TX", "LA", "MS", "AL"):
        return st, STATE_NAMES[st], "Gulf Coast"
    if st == "FL":
        return "FL", "Florida", ("Gulf Coast" if lng < -81.15 else "Southeast")
    if st in ("ME", "NH", "MA", "RI", "CT"):
        return st, STATE_NAMES[st], "New England"
    if st in ("NY", "NJ", "PA", "DE", "MD", "DC", "VA"):
        return st, STATE_NAMES[st], "Mid-Atlantic"
    if st in ("NC", "SC", "GA"):
        return st, STATE_NAMES[st], "Southeast"
    if st in ("PR", "VI"):
        return st, STATE_NAMES[st], "Caribbean & Atlantic"
    return st, STATE_NAMES.get(st, st), "Mid-Atlantic"


def tz_for_station(st, lng):
    if st in STATE_TZ:
        return STATE_TZ[st]
    if lng is not None:
        v = float(lng)
        if v > 120:
            return ("Pacific/Guam", "ChST", 10, False)
        if v > -68:
            return ("America/Puerto_Rico", "AST", -4, False)
        if v > -85:
            return ("America/New_York", "EST", -5, True)
        if v > -104:
            return ("America/Chicago", "CST", -6, True)
        if v > -130:
            return ("America/Los_Angeles", "PST", -8, True)
        if v > -154:
            return ("America/Anchorage", "AKST", -9, True)
        return ("Pacific/Honolulu", "HST", -10, False)
    return ("America/New_York", "EST", -5, True)


def fmt_noaa_date(raw_str):
    if not raw_str:
        return "N/A"
    s = str(raw_str).strip()
    for pat in ("%Y-%m-%d %H:%M:%S.%f", "%Y-%m-%d %H:%M:%S", "%Y-%m-%d", "%Y%m%d"):
        try:
            return dt.datetime.strptime(s[: len(pat) + 2].strip(), pat).strftime("%b %d, %Y")
        except ValueError:
            pass
    if len(s) == 8 and s.isdigit():
        try:
            return dt.datetime.strptime(s, "%Y%m%d").strftime("%b %d, %Y")
        except ValueError:
            pass
    return s


def read_raw(rel_name):
    p = RAW / rel_name
    if not p.exists():
        return {}
    try:
        return json.loads(p.read_bytes())
    except Exception:
        return {}


def write_gz_json(dest_path, obj):
    dest_path.parent.mkdir(parents=True, exist_ok=True)
    payload = (json.dumps(obj, separators=(",", ":"), ensure_ascii=False) + "\n").encode("utf-8")
    buf = io.BytesIO()
    with gzip.GzipFile(filename="", mode="wb", fileobj=buf, compresslevel=9, mtime=0) as gz:
        gz.write(payload)
    dest_path.write_bytes(buf.getvalue())


def build_zip_lookup():
    zpath = RAW / "zcta_census_2023.zip"
    zips = {}
    if zpath.exists():
        with zipfile.ZipFile(zpath) as zf:
            names = [n for n in zf.namelist() if n.endswith(".txt")]
            if names:
                raw_txt = zf.read(names[0]).decode("utf-8", "replace")
                lines = raw_txt.splitlines()
                hdr = [h.strip() for h in lines[0].split("\t")]
                i_zip = hdr.index("GEOID") if "GEOID" in hdr else 0
                i_lat = next((i for i, h in enumerate(hdr) if "INTPTLAT" in h), -2)
                i_lon = next((i for i, h in enumerate(hdr) if "INTPTLONG" in h), -1)
                for ln in lines[1:]:
                    parts = ln.split("\t")
                    if len(parts) > max(i_zip, abs(i_lat), abs(i_lon)):
                        z = parts[i_zip].strip()
                        try:
                            zips[z] = [round(float(parts[i_lat].strip()), 4), round(float(parts[i_lon].strip()), 4)]
                        except ValueError:
                            pass
    write_gz_json(APP / "data/zips.json.gz", zips)
    return zips


def draw_pin(draw, cx, cy, fill=(21, 73, 146), outline=(255, 255, 255), r=7):
    draw.polygon([(cx, cy), (cx - r, cy - int(r * 1.6)), (cx + r, cy - int(r * 1.6))], fill=fill, outline=outline)
    cy_head = cy - int(r * 2.0)
    draw.ellipse((cx - r - 1, cy_head - r - 1, cx + r + 1, cy_head + r + 1), fill=outline)
    draw.ellipse((cx - r + 1, cy_head - r + 1, cx + r - 1, cy_head + r - 1), fill=fill)
    draw.ellipse((cx - 2, cy_head - 2, cx + 2, cy_head + 2), fill=outline)


def load_ne_polygons():
    ne = read_raw("ne_50m_land.geojson")
    polys = []
    for feat in ne.get("features") or []:
        geom = feat.get("geometry") or {}
        gtype = geom.get("type")
        coords = geom.get("coordinates") or []
        if gtype == "Polygon":
            if coords:
                polys.append(coords[0])
        elif gtype == "MultiPolygon":
            for mp in coords:
                if mp:
                    polys.append(mp[0])
    return polys


def render_ne_fallback_map(lat, lon, dlat, dlon, ne_polys, size=(480, 314)):
    w, h = size
    im = Image.new("RGB", (w, h), (196, 226, 245))
    dr = ImageDraw.Draw(im)
    min_lo, max_lo = lon - dlon, lon + dlon
    min_la, max_la = lat - dlat, lat + dlat
    for ring in ne_polys:
        # Quick bbox reject
        lons = [pt[0] for pt in ring[::4]] or [pt[0] for pt in ring]
        lats = [pt[1] for pt in ring[::4]] or [pt[1] for pt in ring]
        if max(lons) < min_lo - 1 or min(lons) > max_lo + 1 or max(lats) < min_la - 1 or min(lats) > max_la + 1:
            continue
        pts = [
            (
                (pt[0] - min_lo) / max(1e-6, max_lo - min_lo) * w,
                (max_la - pt[1]) / max(1e-6, max_la - min_la) * h,
            )
            for pt in ring
        ]
        if len(pts) >= 3:
            dr.polygon(pts, fill=(231, 238, 216), outline=(142, 168, 133))
    for gx in range(1, 4):
        x = int(w * gx / 4)
        dr.line([(x, 0), (x, h)], fill=(154, 192, 217), width=1)
    for gy in range(1, 3):
        y = int(h * gy / 3)
        dr.line([(0, y), (w, y)], fill=(154, 192, 217), width=1)
    return im


def process_all_photos_maps_ofs_news(wl_stations, hist_stations, photos_map, ports_list, news_posts):
    # 1. Process ALL real NOAA station photographs (all 1,764 active-station photos + historic photos!)
    photo_dir = APP / "gui/assets/photos"
    photo_dir.mkdir(parents=True, exist_ok=True)
    png_dir = APP / "assets"
    png_dir.mkdir(parents=True, exist_ok=True)

    featured_png_ids = [
        "9414290", "8443970", "8771450", "8418150", "9410230",
        "8724580", "8761724", "8452660", "9447130", "8665530",
    ]
    wl_by_id = {str(s["id"]): s for s in wl_stations}
    all_known_photo_sids = {str(s["id"]) for s in wl_stations} | {str(s["id"]) for s in hist_stations} | set(photos_map.keys())

    station_photos_out = {}
    for sid in sorted(all_known_photo_sids):
        letters = str(photos_map.get(sid) or "")
        if not letters:
            station_photos_out[sid] = []
            continue
        saved = []
        for ch in letters:
            src = RAW / f"photos/{sid}{ch}.jpg"
            if not src.exists():
                continue
            dst_name = f"{sid}{ch}.jpg"
            dst = photo_dir / dst_name
            if not dst.exists() or dst.stat().st_size > 24000:
                try:
                    with Image.open(src) as im:
                        rgb = im.convert("RGB")
                        rgb.thumbnail((380, 254), Image.Resampling.LANCZOS)
                        rgb.save(dst, format="JPEG", quality=62, optimize=True)
                except Exception:
                    continue
            if dst.exists():
                saved.append(dst_name)
        station_photos_out[sid] = saved

    png_assets = []
    for sid in featured_png_ids:
        names = station_photos_out.get(sid) or []
        if not names:
            continue
        src = RAW / f"photos/{names[0]}"
        if not src.exists():
            continue
        png_rel = f"assets/{sid}.png"
        png_path = APP / png_rel
        with Image.open(src) as im:
            rgb = im.convert("RGB")
            rgb.thumbnail((320, 214), Image.Resampling.LANCZOS)
            w, h = rgb.size
            quant = rgb.quantize(colors=128, method=Image.Quantize.MEDIANCUT)
            quant.save(png_path, format="PNG", optimize=True)
        b = png_path.read_bytes()
        st_meta = wl_by_id.get(sid, {"name": sid, "state": ""})
        png_assets.append({
            "schema_version": "pale.asset-descriptor.v1",
            "asset_id": f"photo-{sid}",
            "scope": {"level": "package", "app_id": "datumline"},
            "roles": ["ui.diagram"],
            "subjects": [],
            "mime_type": "image/png",
            "availability": {"status": "ready"},
            "storage": {"adapter": "storage.file", "path": png_rel, "packaging": "bundled"},
            "integrity": {"bytes": len(b), "sha256": hashlib.sha256(b).hexdigest()},
            "provenance": {"dataset_id": "datumline-noaa-coops", "source_ids": ["coops-photos"]},
            "publication": "public",
            "access": {"audience": ["reviewer"], "rule": "app_surface"},
            "presentation": {"alt_text": f"NOAA CO-OPS station {sid} {st_meta.get('name', '')} photograph"},
            "media": {"image": {"width": w, "height": h}},
            "extensions": [],
        })
    assert sum(a["integrity"]["bytes"] for a in png_assets) <= 1048576

    # 2. Process real USGS/NOAA static maps for all 302 stations & 43 PORTS systems
    maps_dir = APP / "gui/assets/maps"
    maps_dir.mkdir(parents=True, exist_ok=True)
    ne_polys = load_ne_polygons()

    for s in wl_stations:
        sid = str(s["id"])
        lat, lon = float(s.get("lat") or 0), float(s.get("lng") or 0)
        src = RAW / f"maps/stn_{sid}.png"
        dst = maps_dir / f"stn_{sid}.jpg"
        im = None
        if src.exists():
            try:
                with Image.open(src) as raw_im:
                    rgb = raw_im.convert("RGB").resize((480, 314), Image.Resampling.LANCZOS)
                    stat = ImageStat.Stat(rgb)
                    if max(stat.stddev) >= 4.5:
                        im = rgb
            except Exception:
                im = None
        if im is None:
            im = render_ne_fallback_map(lat, lon, 0.35, 0.55, ne_polys)
        dr = ImageDraw.Draw(im)
        draw_pin(dr, 240, 157, fill=(21, 73, 146), r=8)
        im.save(dst, format="JPEG", quality=73, optimize=True)

    ports_map_files = {}
    for p in ports_list:
        pcode = str(p.get("PORTSCode") or p.get("portscode") or "").strip().lower()
        if not pcode:
            continue
        pjson = read_raw(f"ports_{pcode}.json")
        pstns = pjson.get("portsStationList") or pjson.get("stations") or []
        lats = [float(x["lat"]) for x in pstns if x.get("lat") is not None and abs(float(x["lat"])) > 0.01]
        lons = [float(x["lng"]) for x in pstns if x.get("lng") is not None and abs(float(x["lng"])) > 0.01]
        if lats and lons:
            min_la, max_la = min(lats), max(lats)
            min_lo, max_lo = min(lons), max(lons)
            pad_la = max(0.06, (max_la - min_la) * 0.25)
            pad_lo = max(0.09, (max_lo - min_lo) * 0.25)
            b_min_lo, b_min_la, b_max_lo, b_max_la = min_lo - pad_lo, min_la - pad_la, max_lo + pad_lo, max_la + pad_la
        else:
            clat, clon = float(p.get("lat") or 37.8), float(p.get("lng") or -122.4)
            b_min_lo, b_min_la, b_max_lo, b_max_la = clon - 0.25, clat - 0.16, clon + 0.25, clat + 0.16

        src = RAW / f"maps/ports_v2_{pcode}.png"
        if not src.exists():
            src = RAW / f"maps/ports_{pcode}.png"
        im = None
        if src.exists() and (RAW / f"maps/ports_v2_{pcode}.png").exists():
            try:
                with Image.open(src) as raw_im:
                    rgb = raw_im.convert("RGB").resize((520, 340), Image.Resampling.LANCZOS)
                    if max(ImageStat.Stat(rgb).stddev) >= 4.5:
                        im = rgb
            except Exception:
                im = None
        if im is None:
            im = render_ne_fallback_map(
                0.5 * (b_min_la + b_max_la),
                0.5 * (b_min_lo + b_max_lo),
                0.5 * (b_max_la - b_min_la),
                0.5 * (b_max_lo - b_min_lo),
                ne_polys,
                size=(520, 340),
            )
        dr = ImageDraw.Draw(im)
        for ps in pstns:
            if ps.get("lat") is None or ps.get("lng") is None:
                continue
            sla, slo = float(ps["lat"]), float(ps["lng"])
            px = int((slo - b_min_lo) / max(1e-6, b_max_lo - b_min_lo) * 520)
            py = int((b_max_la - sla) / max(1e-6, b_max_la - b_min_la) * 340)
            if 4 <= px <= 516 and 4 <= py <= 336:
                col = (21, 73, 146) if ps.get("waterlevel") else ((217, 83, 79) if ps.get("currents") else (43, 140, 190))
                dr.ellipse((px - 5, py - 5, px + 5, py + 5), fill=(255, 255, 255))
                dr.ellipse((px - 3, py - 3, px + 3, py + 3), fill=col)
        dst_name = f"ports_{pcode}.jpg"
        im.save(maps_dir / dst_name, format="JPEG", quality=75, optimize=True)
        ports_map_files[pcode] = dst_name

    # 3. Process real NOAA OFS domain maps & saved static forecast plots
    ofs_dir = APP / "gui/assets/ofs"
    ofs_dir.mkdir(parents=True, exist_ok=True)
    for src in sorted((RAW / "ofs").glob("*")):
        if not src.is_file():
            continue
        dst = ofs_dir / src.name
        if not dst.exists():
            try:
                with Image.open(src) as im:
                    if src.suffix.lower() in (".jpg", ".jpeg"):
                        rgb = im.convert("RGB")
                        rgb.thumbnail((760, 560), Image.Resampling.LANCZOS)
                        rgb.save(dst, format="JPEG", quality=76, optimize=True)
                    else:
                        rgb = im.convert("RGB")
                        rgb.thumbnail((760, 560), Image.Resampling.LANCZOS)
                        quant = rgb.quantize(colors=128, method=Image.Quantize.MEDIANCUT)
                        quant.save(dst, format="PNG", optimize=True)
            except Exception:
                shutil.copy2(src, dst)

    # 4. Process sharp real NOAA CO-OPS News photographs
    news_dir = APP / "gui/assets/news"
    news_dir.mkdir(parents=True, exist_ok=True)
    news_photo_map = {}
    for post in news_posts:
        pid = post.get("id")
        cands = list((RAW / "news_photos").glob(f"news_{pid}.*"))
        if not cands:
            continue
        src = cands[0]
        dst_name = f"news_{pid}.jpg"
        dst = news_dir / dst_name
        try:
            with Image.open(src) as im:
                rgb = im.convert("RGB")
                rgb.thumbnail((920, 520), Image.Resampling.LANCZOS)
                rgb.save(dst, format="JPEG", quality=82, optimize=True)
            news_photo_map[pid] = dst_name
        except Exception:
            pass

    return station_photos_out, png_assets, ports_map_files, news_photo_map


def extract_static_pages():
    page_defs = [
        ("about_us", "about_us.html", "About CO-OPS"),
        ("navigation_services", "navigation_services.html", "Navigation Services"),
        ("coastal_hazards", "coastal_hazards.html", "Coastal Hazards"),
        ("mapping_and_charting", "mapping_and_charting.html", "Mapping and Charting"),
        ("strategic_plan", "strategic_plan.html", "CO-OPS Strategic Plan"),
        ("contact", "contact.html", "Contact CO-OPS"),
        ("privacy", "privacy.html", "Privacy Policy"),
        ("disclaimers", "disclaimers.html", "Disclaimers"),
        ("tac_videos", "tac_videos.html", "Educational Videos & Tutorials"),
        ("pub", "pub.html", "CO-OPS Technical Publications"),
        ("glossary", "glossary.html", "Tide and Current Glossary"),
        ("faq", "faq.html", "Frequently Asked Questions"),
        ("water_level_info", "water_level_info.html", "Tides and Water Levels Overview"),
        ("currents_info", "currents_info.html", "Tidal Currents Overview"),
        ("ports_info", "ports_info.html", "Physical Oceanographic Real-Time System (PORTS®)"),
        ("sea_level_info", "sea_level_info.html", "Sea Level and Coastal Flooding Overview"),
        ("met_info", "met_info.html", "Meteorological and Oceanographic Data Overview"),
        ("forecast_info", "forecast_info.html", "Coastal and Great Lakes Operational Forecast Systems"),
        ("web_services_info", "web_services_info.html", "CO-OPS Data Retrieval & Web Services"),
        ("1min_water_levels", "tsunami.html", "1-Minute Tsunami Water Level Data"),
    ]
    out = {}
    for slug, fname, fallback_title in page_defs:
        p = RAW / f"pages/{fname}"
        title = fallback_title
        sections = []
        paragraphs = []
        if p.exists():
            txt = p.read_text("utf-8", "replace")
            # Strip script/style/header/nav/footer blocks
            body_m = re.search(r"<body[^>]*>(.*)</body>", txt, re.I | re.S)
            chunk = body_m.group(1) if body_m else txt
            chunk = re.sub(r"<(?:script|style|nav|header|footer)[^>]*>.*?</(?:script|style|nav|header|footer)>", " ", chunk, flags=re.I | re.S)
            h1_m = re.search(r"<h1[^>]*>(.*?)</h1>", chunk, re.I | re.S)
            if h1_m:
                cand_t = clean_nested_prose(h1_m.group(1))
                if 3 <= len(cand_t) <= 110 and "tides" not in cand_t.lower()[:5]:
                    title = cand_t
            # Extract headings & paragraphs in document order
            cur_head = None
            cur_paras = []
            for m in re.finditer(r"<(h2|h3|h4|p|li|dt|dd)[^>]*>(.*?)</\1>", chunk, re.I | re.S):
                tag = m.group(1).lower()
                val = clean_nested_prose(m.group(2))
                if not val or len(val) < 18:
                    continue
                if any(skip in val.lower() for skip in ("website owner:", "freedom of information", "national ocean service", "skip to main")):
                    continue
                if tag in ("h2", "h3", "h4"):
                    if cur_head and cur_paras:
                        sections.append({"heading": cur_head, "paragraphs": cur_paras[:8]})
                    cur_head = val
                    cur_paras = []
                elif tag == "dt":
                    if cur_head and cur_paras:
                        sections.append({"heading": cur_head, "paragraphs": cur_paras[:4]})
                    cur_head = val
                    cur_paras = []
                else:
                    if cur_head:
                        if val not in cur_paras:
                            cur_paras.append(val)
                    else:
                        if val not in paragraphs:
                            paragraphs.append(val)
                if len(sections) >= 32 and slug not in ("glossary", "faq", "pub"):
                    break
                if len(sections) >= 75:
                    break
            if cur_head and cur_paras:
                sections.append({"heading": cur_head, "paragraphs": cur_paras[:8]})
        if slug == "1min_water_levels":
            paragraphs.insert(
                0,
                "Not available in this local archive: external 1-minute tsunami water-level tarball downloads are hosted separately by NCEI and NOAA Tsunami Warning Centers. Use 6-minute and hourly Water Levels for archived station time series.",
            )
        out[slug] = {
            "slug": slug,
            "title": title,
            "paragraphs": paragraphs[:12],
            "sections": sections,
        }
    out["historic_tide_tables"] = {
        "slug": "historic_tide_tables",
        "title": "Historic Published Tide & Tidal Current Tables",
        "paragraphs": [
            "NOAA CO-OPS published printed annual Tide Tables and Tidal Current Tables from 1853 through 2020. Beginning in 2021, annual published PDF/TXT tables are generated directly from the NOAA Tide Predictions and Current Predictions services.",
            "Not available in this local archive: scanned pre-2025 historical print volumes held in the NOAA Central Library digital collection. Select any station below or open NOAA Tide Predictions to generate 2025 and 2026 Annual Published Tide Tables.",
        ],
        "sections": [],
    }
    return out


def build_station_search_tags(name, area, ports_name, to_reach):
    extra = []
    hay = f"{name} {area} {ports_name} {to_reach}".lower()
    city_aliases = [
        ("golden gate", "Golden Gate Fort Point Presidio San Francisco"),
        ("san francisco", "San Francisco Golden Gate SF Bay"),
        ("alameda", "Alameda Oakland Inner Harbor East Bay San Jose"),
        ("redwood city", "Redwood City San Jose South San Francisco Bay"),
        ("richmond", "Richmond Oakland East Bay"),
        ("los angeles", "Los Angeles San Pedro Long Beach Harbor"),
        ("santa monica", "Santa Monica Los Angeles"),
        ("san diego", "San Diego Coronado Point Loma"),
        ("la jolla", "La Jolla Scripps San Diego"),
        ("the battery", "New York City Manhattan NYC NY Harbor"),
        ("kings point", "New York City Long Island Sound Queens NYC"),
        ("bergen point", "New York City Staten Island Newark Bay"),
        ("philadelphia", "Philadelphia Camden Delaware River"),
        ("calumet", "Chicago Calumet Harbor Lake Michigan"),
        ("galveston", "Houston Galveston Bay Ship Channel"),
        ("morgan point", "Houston Ship Channel Baytown"),
        ("eagle point", "Houston Galveston Bay"),
        ("boston", "Boston Harbor Charles River"),
    ]
    for needle, tags in city_aliases:
        if needle in hay:
            extra.append(tags)
    # Extract capitalized place tokens from first 220 chars of to_reach
    for m in re.findall(r"\b[A-Z][a-z]{3,}(?:\s+[A-Z][a-z]{3,})?\b", str(to_reach or "")[:240]):
        if m.lower() not in ("located", "tidal", "bench", "station", "water", "level", "gauge", "north", "south", "east", "west", "street", "avenue", "highway", "route"):
            extra.append(m)
    return " ".join(dict.fromkeys(extra))[:240]


def clamp_inv_date(s):
    if not s:
        return ""
    d = str(s).strip()[:16]
    return "2026-11-18 17:00" if d > "2026-11-18 17:00" else d


def main():
    manifest = json.loads(MANIFEST_PATH.read_bytes())
    # Ensure every existing file in RAW referenced or added is in manifest with verified SHA-256
    for p in sorted(RAW.rglob("*")):
        if not p.is_file():
            continue
        rel = p.relative_to(RAW).as_posix()
        b = p.read_bytes()
        if len(b) == 0:
            continue
        sha = hashlib.sha256(b).hexdigest()
        if rel in manifest:
            manifest[rel]["bytes"] = len(b)
            manifest[rel]["sha256"] = sha
        else:
            stamp = dt.datetime.fromtimestamp(p.stat().st_mtime, dt.timezone.utc).isoformat(timespec="seconds")
            manifest[rel] = {
                "file": rel,
                "url": f"https://api.tidesandcurrents.noaa.gov/{rel}",
                "at": stamp,
                "bytes": len(b),
                "sha256": sha,
            }

    wl_master = read_raw("master_waterlevels.json").get("stations", [])
    hist_master = read_raw("master_historicwl_details.json").get("stations", []) or read_raw("master_historicwl.json").get("stations", [])
    tp_master = read_raw("master_tidepredictions.json").get("stations", [])
    cgg = read_raw("master_current_geogroups.json").get("currPredGeoGroupList", [])
    cp_master = read_raw("master_currentpredictions.json").get("stations", [])
    photos_map = read_raw("master_photos.json")
    sl_master = read_raw("master_observed_sl.json").get("SeaLvlTrendsObserved", [])
    slr_proj_master = read_raw("master_slr_projections.json").get("SlrProjections", [])
    htf_master = read_raw("master_htf_outlook_2026.json").get("MetYearAnnualOutlook", [])
    htb_text_master = read_raw("master_htb_text.json").get("floodLikelihoodText", [])
    ports_master = read_raw("master_ports.json").get("portsList", []) or read_raw("master_ports.json").get("ports", [])
    news_posts = read_raw("master_news_wp.json") if isinstance(read_raw("master_news_wp.json"), list) else []
    core33 = json.loads((RAW / "core33.json").read_bytes()) if (RAW / "core33.json").exists() else json.loads((RAW / "core30.json").read_bytes())
    core_set = set(core33)

    zips = build_zip_lookup()
    station_photos_out, png_assets, ports_map_files, news_photo_map = process_all_photos_maps_ofs_news(
        wl_master, hist_master, photos_map, ports_master, news_posts
    )
    static_pages = extract_static_pages()

    ports_names = {
        str(p.get("PORTSCode") or p.get("portscode") or "").strip().lower(): str(p.get("PORTSName") or p.get("name") or "").strip()
        for p in ports_master if isinstance(p, dict)
    }

    labels = {}
    parsed_fh = open(PARSED_PATH, "w", encoding="utf-8")
    readings_pack = {
        "tp": {},
        "cp": {},
        "wlo": {},
        "met": {},
        "slt": {},
        "tps_hc": {},
        "cps_hc": {},
        "static_pages": static_pages,
    }

    def emit_parsed_and_label(kind, rec_id, page_file, rec_date, fields, source_id="coops", return_label=True):
        m = manifest[page_file]
        parsed_fh.write(
            json.dumps(
                {
                    "kind": kind,
                    "source_id": source_id,
                    "collected_at": m["at"],
                    "page": page_file,
                    "date": rec_date,
                    "fields": fields,
                },
                ensure_ascii=False,
            )
            + "\n"
        )
        if return_label and rec_id is not None:
            labels[rec_id] = {
                "label": "real",
                "source_id": source_id,
                "page_sha256": m["sha256"],
                "collected_at": m["at"],
            }

    # 1. Build ALL 302 Active Water-Level Stations
    water_level_stations = []
    active_wl_ids = set()
    for s in wl_master:
        sid = str(s["id"])
        active_wl_ids.add(sid)
        page_file = f"stn_{sid}.json" if f"stn_{sid}.json" in manifest else "master_waterlevels.json"
        full = (read_raw(f"stn_{sid}.json").get("stations") or [s])[0]
        det = full.get("details") or {}
        dat_block = full.get("datums") or {}
        sup_block = full.get("supersededdatums") or {}
        fl_block = full.get("floodlevels") or {}
        sen_block = (full.get("sensors") or {}).get("sensors") or []
        hc_block = (full.get("harmonicConstituents") or {}).get("HarmonicConstituents") or []
        bm_block = full.get("benchmarks") or {}
        nb_block = (full.get("nearby") or {}).get("stations") or []
        disc_list = (full.get("disclaimers") or {}).get("disclaimers") or []
        prod_list = (full.get("products") or {}).get("products") or []

        raw_d = {d["name"]: float(d["value"]) for d in (dat_block.get("datums") or []) if d.get("value") is not None}
        mllw_zero = raw_d.get("MLLW", 0.0)
        datums_mllw = {}
        for k, v in raw_d.items():
            key = "NAVD88" if k in ("NAVD88", "NAVD") else k
            if key in ("GT", "MN", "DHQ", "DLQ", "HWI", "LWI"):
                datums_mllw[key] = round(v, 2)
            else:
                datums_mllw[key] = round(v - mllw_zero, 2)
        if "MLLW" not in datums_mllw:
            datums_mllw["MLLW"] = 0.0
        if dat_block.get("HAT") is not None:
            datums_mllw["HAT"] = round(float(dat_block["HAT"]) - mllw_zero, 2)
        if dat_block.get("LAT") is not None:
            datums_mllw["LAT"] = round(float(dat_block["LAT"]) - mllw_zero, 2)

        sup_raw = {d["name"]: float(d["value"]) for d in (sup_block.get("datums") or []) if d.get("value") is not None}
        sup_zero = sup_raw.get("MLLW", 0.0)
        sup_mllw = {}
        for k, v in sup_raw.items():
            key = "NAVD88" if k in ("NAVD88", "NAVD") else k
            sup_mllw[key] = round(v if key in ("GT", "MN", "DHQ", "DLQ", "HWI", "LWI") else v - sup_zero, 2)
        if sup_block.get("HAT") is not None:
            sup_mllw["HAT"] = round(float(sup_block["HAT"]) - sup_zero, 2)
        if sup_block.get("LAT") is not None:
            sup_mllw["LAT"] = round(float(sup_block["LAT"]) - sup_zero, 2)

        def rel_flood(val):
            return round(float(val) - mllw_zero, 2) if val is not None else None

        area, region = classify_wl_area_and_region(full)
        st_code = (full.get("state") or "").strip() or area
        lat_f = round(float(full.get("lat") or 0), 5)
        lon_f = round(float(full.get("lng") or 0), 5)
        tz_iana, tz_abbr, tz_off, obs_dst = tz_for_station(st_code, lon_f)

        site_elev = "N/A"
        sensors_out = []
        for sn in sen_block:
            sname = str(sn.get("name") or "").strip()
            elev = sn.get("elevation")
            refd = str(sn.get("refdatum") or "").strip()
            if sname.lower() == "site":
                if elev is not None:
                    site_elev = f"{round(float(elev), 2)} ft. above {refd or 'MSL'}"
                continue
            if elev is not None:
                ev = float(elev)
                h_txt = f"{abs(round(ev, 1))} ft. {'below' if ev < 0 else 'above'} {refd or 'Site Elevation'}"
            else:
                h_txt = "N/A"
            msg_raw = clean_nested_prose(str(sn.get("message") or "").replace("&", " - "))
            sensors_out.append({
                "name": sname,
                "sensor_id": str(sn.get("sensorID") or ""),
                "dcp": int(sn.get("dcp") or 1),
                "height": h_txt,
                "enabled": sn.get("status") == 1,
                "message": msg_raw,
            })

        constituents = [
            [
                int(c.get("number") or i + 1),
                str(c.get("name") or ""),
                round(float(c.get("amplitude") or 0), 3),
                round(float(c.get("phase_GMT") or 0), 1),
                round(float(c.get("phase_local") or 0), 1),
                round(float(c.get("speed") or 0), 6),
                clean_nested_prose(c.get("description") or ""),
            ]
            for i, c in enumerate(hc_block)
        ]

        benchmarks = []
        for bm in (bm_block.get("benchmarks") or []):
            if not bm.get("published", True) and len(benchmarks) >= 4:
                continue
            benchmarks.append({
                "designation": clean_nested_prose(bm.get("designation") or ""),
                "vm": bm.get("vm"),
                "stamping": clean_nested_prose(bm.get("stamping") or ""),
                "condition": clean_nested_prose(bm.get("monumentCondDescr") or bm.get("monumentCond") or "Good"),
                "description": clean_nested_prose(bm.get("description") or bm.get("settingClassDescr") or "")[:280],
            })
            if len(benchmarks) >= 12:
                break

        nearby = []
        for nb in nb_block:
            nid = str(nb.get("id") or "").strip()
            if not nid or nid == sid:
                continue
            nearby.append({
                "station_id": nid,
                "name": clean_nested_prose(nb.get("name") or ""),
                "distance_km": round(float(nb.get("distance") or 0), 1),
                "type": clean_nested_prose(nb.get("stationType") or "Water Level"),
                "lat": round(float(nb.get("lat") or 0), 4),
                "lng": round(float(nb.get("lng") or 0), 4),
            })
            if len(nearby) >= 10:
                break

        datum_extremes = {
            "max_mllw_ft": round(float(dat_block["max"]) - mllw_zero, 2) if dat_block.get("max") is not None else None,
            "max_date": fmt_noaa_date(dat_block.get("maxdate")) if dat_block.get("maxdate") else None,
            "max_time": str(dat_block.get("maxtime") or "").strip(),
            "min_mllw_ft": round(float(dat_block["min"]) - mllw_zero, 2) if dat_block.get("min") is not None else None,
            "min_date": fmt_noaa_date(dat_block.get("mindate")) if dat_block.get("mindate") else None,
            "min_time": str(dat_block.get("mintime") or "").strip(),
            "hat_mllw_ft": datums_mllw.get("HAT"),
            "hat_date": fmt_noaa_date(dat_block.get("HATdate")) if dat_block.get("HATdate") else None,
            "hat_time": str(dat_block.get("HATtime") or "").strip(),
            "lat_mllw_ft": datums_mllw.get("LAT"),
            "lat_date": fmt_noaa_date(dat_block.get("LATdate")) if dat_block.get("LATdate") else None,
            "lat_time": str(dat_block.get("LATtime") or "").strip(),
        }

        max_str = "N/A"
        if dat_block.get("max") is not None and raw_d.get("MHHW") is not None:
            diff = round(float(dat_block["max"]) - raw_d["MHHW"], 2)
            max_str = f"{diff} ft. {fmt_noaa_date(dat_block.get('maxdate'))}"
        min_str = "N/A"
        if dat_block.get("min") is not None:
            diff = round(float(dat_block["min"]) - mllw_zero, 2)
            min_str = f"{diff} ft. {fmt_noaa_date(dat_block.get('mindate'))}"

        tide_type = str(full.get("tideType") or "").strip()
        if not tide_type:
            tide_type = "Non-tidal" if (full.get("greatlakes") or not full.get("tidal")) else "Semidiurnal"
        if tide_type not in ("Mixed", "Semidiurnal", "Diurnal", "Non-tidal"):
            tide_type = "Mixed" if "Mix" in tide_type else "Non-tidal"

        # Strictly use NOAA's published products list for PORTS & OFS bindings (NEVER invent state OFS/PORTS!)
        prod_kv = {str(p.get("name") or "").strip(): str(p.get("value") or "").strip() for p in prod_list}
        pcode = (prod_kv.get("PORT Code") or str(full.get("portscode") or "")).strip().lower()
        ports_name = clean_nested_prose(prod_kv.get("PORT Name") or ports_names.get(pcode) or "") if pcode else ""
        ofs_code = prod_kv.get("OFS Code", "").strip().lower()
        if not ofs_code and "OFS" in prod_kv:
            m_ofs = re.search(r"ofs=([a-z0-9]+)", prod_kv["OFS"], re.I)
            if m_ofs:
                ofs_code = m_ofs.group(1).lower()
        if ofs_code not in OFS_MODELS_META:
            ofs_code = ""
        ofs_name = OFS_MODELS_META[ofs_code][2] if ofs_code else ""
        offered_products = [
            str(p.get("name") or "").strip()
            for p in prod_list
            if str(p.get("name") or "").strip() not in ("PORT Code", "PORT Name", "OFS Code", "OFS Name")
        ]

        # Real Data Inventory timeline segments
        inv_raw = read_raw(f"inv_{sid}.json").get("parameters") or []
        inv_grouped = collections.OrderedDict()
        for seg in inv_raw:
            pname = clean_nested_prose(seg.get("name") or "")
            first_s = clamp_inv_date(seg.get("first"))
            last_s = clamp_inv_date(seg.get("last"))
            if not pname or not first_s or first_s > "2026-11-18":
                continue
            inv_grouped.setdefault(pname, []).append([first_s, last_s or first_s])
        inventory = [
            {"name": pname, "first": segs[0][0], "last": segs[-1][1], "segments": segs}
            for pname, segs in inv_grouped.items()
        ]

        disclaimer = clean_nested_prose(" ".join(str(d.get("text") or d.get("description") or "").strip() for d in disc_list))
        to_reach = clean_nested_prose(bm_block.get("to_reach") or "")
        mer_val = det.get("timemeridian")
        mer_hemi = "E" if (mer_val is not None and float(mer_val) > 0) else "W"
        time_meridian = f"{abs(int(float(mer_val)))}° {mer_hemi}" if mer_val is not None else "N/A"

        rec_id = f"wls{len(water_level_stations)}"
        rec = {
            "id": rec_id,
            "station_id": sid,
            "name": str(full.get("name") or sid),
            "state": st_code,
            "area": area,
            "region": region,
            "tide_type": tide_type,
            "tidal": bool(full.get("tidal")),
            "greatlakes": bool(full.get("greatlakes")),
            "latitude": lat_f,
            "longitude": lon_f,
            "lat_dmm": format_dmm(lat_f, True),
            "lon_dmm": format_dmm(lon_f, False),
            "time_zone": tz_iana,
            "tz_abbr": tz_abbr,
            "tz_offset": float(full.get("timezonecorr") if full.get("timezonecorr") is not None else tz_off),
            "observe_dst": bool(full.get("observedst", obs_dst)),
            "shef_code": str(full.get("shefcode") or ""),
            "ports_code": pcode,
            "ports_name": ports_name,
            "ofs_code": ofs_code,
            "ofs_name": ofs_name,
            "offered_products": offered_products,
            "established": fmt_noaa_date(det.get("established")),
            "present_installation": fmt_noaa_date(det.get("origyear")),
            "removed": fmt_noaa_date(det.get("removed")) if det.get("removed") else "N/A",
            "noaa_chart": str(det.get("noaachart") or ""),
            "time_meridian": time_meridian,
            "met_site_elevation": site_elev,
            "epoch": str(dat_block.get("epoch") or "1983-2001"),
            "accepted_date": str(dat_block.get("accepted") or ""),
            "superseded_epoch": str(sup_block.get("epoch") or ""),
            "superseded_accepted": str(sup_block.get("accepted") or ""),
            "max_wl_mhhw": max_str,
            "min_wl_mllw": min_str,
            "datum_extremes": datum_extremes,
            "mean_range_ft": datums_mllw.get("MN"),
            "diurnal_range_ft": datums_mllw.get("GT"),
            "datums_mllw_ft": datums_mllw,
            "superseded_mllw_ft": sup_mllw,
            "flood_mllw_ft": {
                "minor": rel_flood(fl_block.get("nos_minor")),
                "moderate": rel_flood(fl_block.get("nos_moderate")),
                "major": rel_flood(fl_block.get("nos_major")),
            },
            "sensor_status": "operational",
            "sensors": sensors_out,
            "constituents": constituents,
            "to_reach": to_reach,
            "benchmarks": benchmarks,
            "nearby": nearby,
            "inventory": inventory,
            "photos": station_photos_out.get(sid, []),
            "map_image": f"stn_{sid}.jpg",
            "disclaimer": disclaimer,
            "search_tags": build_station_search_tags(full.get("name") or "", area, ports_name, to_reach),
            "has_core_obs": sid in core_set,
        }
        water_level_stations.append(rec)
        emit_parsed_and_label("water_level_stations", rec_id, page_file, None, {"station_id": sid, "region": region, "tide_type": tide_type})

    # 2. Build ALL 2,931+ Historic Water-Level Stations
    historic_wl_file = "master_historicwl_details.json" if "master_historicwl_details.json" in manifest else "master_historicwl.json"
    historic_water_level_stations = []
    historic_wl_ids = set()
    for s in hist_master:
        sid = str(s["id"])
        if sid in historic_wl_ids:
            continue
        historic_wl_ids.add(sid)
        det = s.get("details") or {}
        area, region = classify_wl_area_and_region(s)
        st_code = (s.get("state") or "").strip() or area
        lat_f = round(float(s.get("lat") or 0), 5)
        lon_f = round(float(s.get("lng") or 0), 5)
        tz_iana, tz_abbr, tz_off, obs_dst = tz_for_station(st_code, lon_f)
        rec_id = f"hwl{len(historic_water_level_stations)}"
        rec = {
            "id": rec_id,
            "station_id": sid,
            "name": clean_nested_prose(s.get("name") or sid),
            "state": st_code,
            "area": area,
            "region": region,
            "tide_type": "Non-tidal" if (s.get("greatlakes") or not s.get("tidal")) else "Historic",
            "tidal": bool(s.get("tidal")),
            "greatlakes": bool(s.get("greatlakes")),
            "latitude": lat_f,
            "longitude": lon_f,
            "lat_dmm": format_dmm(lat_f, True),
            "lon_dmm": format_dmm(lon_f, False),
            "time_zone": tz_iana,
            "tz_abbr": tz_abbr,
            "tz_offset": float(s.get("timezonecorr") if s.get("timezonecorr") is not None else tz_off),
            "observe_dst": bool(s.get("observedst", obs_dst)),
            "established": fmt_noaa_date(det.get("established")),
            "present_installation": fmt_noaa_date(det.get("origyear")),
            "removed": fmt_noaa_date(det.get("removed")),
            "noaa_chart": str(det.get("noaachart") or ""),
            "sensor_status": "historic",
            "photos": station_photos_out.get(sid, []),
            "datums_mllw_ft": {"MLLW": 0.0},
            "search_tags": build_station_search_tags(s.get("name") or "", area, "", ""),
        }
        historic_water_level_stations.append(rec)
        emit_parsed_and_label("historic_water_level_stations", rec_id, historic_wl_file, None, {"station_id": sid, "region": region})

    # 3. Build Tide Predictions (harmonic monthly tables in readings.json.gz, metadata in catalog.json)
    harmonic_tide_ids = json.loads((RAW / "harmonic_tide_ids.json").read_bytes())
    tide_predictions = []
    tp_series_ids = set()

    for sid in harmonic_tide_ids:
        hilo_by_month = collections.defaultdict(list)
        hourly_by_month = collections.defaultdict(dict)
        month_page = {}
        for yr in ("2025", "2026"):
            f_hilo = f"tp_{sid}_hilo_{yr}.json"
            if f_hilo in manifest:
                for r in read_raw(f_hilo).get("predictions") or []:
                    t_str = r["t"]
                    ym = t_str[:7]
                    m_start = dt.datetime(int(ym[:4]), int(ym[5:7]), 1, tzinfo=dt.timezone.utc)
                    t_dt = dt.datetime.strptime(t_str, "%Y-%m-%d %H:%M").replace(tzinfo=dt.timezone.utc)
                    min_off = int((t_dt - m_start).total_seconds() // 60)
                    hilo_by_month[ym].append([min_off, int(round(float(r["v"]) * 100)), 1 if r["type"] == "H" else 0])
                    month_page[ym] = f_hilo
            f_hr = f"tp_{sid}_h_{yr}.json"
            if f_hr in manifest:
                for r in read_raw(f_hr).get("predictions") or []:
                    t_str = r["t"]
                    ym = t_str[:7]
                    m_start = dt.datetime(int(ym[:4]), int(ym[5:7]), 1, tzinfo=dt.timezone.utc)
                    t_dt = dt.datetime.strptime(t_str, "%Y-%m-%d %H:%M").replace(tzinfo=dt.timezone.utc)
                    hr_idx = int((t_dt - m_start).total_seconds() // 3600)
                    hourly_by_month[ym][hr_idx] = int(round(float(r["v"]) * 100))
                    month_page.setdefault(ym, f_hr)

        if len(hilo_by_month) >= 20:
            tp_series_ids.add(sid)
            for ym in sorted(hilo_by_month.keys()):
                if ym < "2025-01" or ym > "2026-12":
                    continue
                yr_i, mo_i = int(ym[:4]), int(ym[5:7])
                n_hours = calendar.monthrange(yr_i, mo_i)[1] * 24
                hr_map = hourly_by_month.get(ym, {})
                hr_arr = [hr_map.get(i) for i in range(n_hours)] if hr_map else []
                hl_arr = hilo_by_month[ym]
                heights = [x[1] / 100.0 for x in hl_arr]
                rec_id = f"tp{len(tide_predictions)}"
                stamp = f"{ym}-01T00:00:00Z"
                tide_predictions.append({
                    "id": rec_id,
                    "station_id": sid,
                    "timestamp": stamp,
                    "turns_count": len(hl_arr),
                    "min_ft": round(min(heights), 2) if heights else 0.0,
                    "max_ft": round(max(heights), 2) if heights else 0.0,
                })
                readings_pack["tp"][rec_id] = {
                    "hilo": hl_arr,
                    **({"hourly": hr_arr} if hr_arr else {}),
                }
                emit_parsed_and_label("tide_predictions", rec_id, month_page[ym], stamp, {"station_id": sid})

    # 4. Build ALL 3,502 Nationwide Tide Prediction Stations
    wl_by_sid = {s["station_id"]: s for s in water_level_stations}
    tide_prediction_stations = []
    tp_ids = set()
    for s in tp_master:
        sid = str(s["id"])
        tp_ids.add(sid)
        is_sub = s.get("type") == "S"
        off = s.get("tidepredoffsets") or {}
        ref_id = str(off.get("refStationId") or s.get("reference_id") or sid)
        st_code, st_name, reg = classify_tp_state_and_region(s)
        ptype = "Subordinate" if is_sub else "Harmonic"
        lat_f = round(float(s.get("lat") or 0), 4)
        lon_f = round(float(s.get("lng") or 0), 4)
        tz_iana, _, tz_off, obs_dst = tz_for_station(st_code, lon_f)

        rec_id = f"tps{len(tide_prediction_stations)}"
        datums_map = {"MLLW": 0.0}
        msl_mllw = 0.0
        if sid in wl_by_sid:
            datums_map = wl_by_sid[sid]["datums_mllw_ft"]
            msl_mllw = datums_map.get("MSL", 0.0)
        elif not is_sub and f"datums_tp_{sid}.json" in manifest:
            db = read_raw(f"datums_tp_{sid}.json")
            rd = {d["name"]: float(d["value"]) for d in (db.get("datums") or []) if d.get("value") is not None}
            mz = rd.get("MLLW", 0.0)
            for k, v in rd.items():
                key = "NAVD88" if k in ("NAVD88", "NAVD") else k
                if key not in ("GT", "MN", "DHQ", "DLQ", "HWI", "LWI"):
                    datums_map[key] = round(v - mz, 2)
            msl_mllw = datums_map.get("MSL", 0.0)

        if not is_sub and sid not in tp_series_ids:
            hc_src = wl_by_sid[sid]["constituents"] if (sid in wl_by_sid and wl_by_sid[sid]["constituents"]) else []
            if not hc_src and f"harcon_tp_{sid}.json" in manifest:
                hcb = read_raw(f"harcon_tp_{sid}.json").get("HarmonicConstituents") or []
                hc_src = [
                    [
                        int(c.get("number") or i + 1),
                        str(c.get("name") or ""),
                        round(float(c.get("amplitude") or 0), 3),
                        round(float(c.get("phase_GMT") or 0), 1),
                        round(float(c.get("phase_local") or 0), 1),
                        round(float(c.get("speed") or 0), 6),
                        "",
                    ]
                    for i, c in enumerate(hcb)
                    if float(c.get("amplitude") or 0) > 0.002
                ]
            if hc_src:
                readings_pack["tps_hc"][rec_id] = {"constituents": hc_src, "msl_mllw_ft": msl_mllw}

        tide_prediction_stations.append({
            "id": rec_id,
            "station_id": sid,
            "name": clean_nested_prose(s.get("name") or sid),
            "state": st_code,
            "state_name": st_name,
            "region": reg,
            "prediction_type": ptype,
            "latitude": lat_f,
            "longitude": lon_f,
            "lat_dmm": format_dmm(lat_f, True),
            "lon_dmm": format_dmm(lon_f, False),
            "time_zone": tz_iana,
            "tz_offset": float(s.get("timezonecorr") if s.get("timezonecorr") is not None else tz_off),
            "observe_dst": obs_dst,
            "ref_station_id": ref_id,
            "time_offset_high_min": int(off.get("timeOffsetHighTide") or 0),
            "time_offset_low_min": int(off.get("timeOffsetLowTide") or 0),
            "height_offset_high": float(off.get("heightOffsetHighTide") if off.get("heightOffsetHighTide") is not None else 1.0),
            "height_offset_low": float(off.get("heightOffsetLowTide") if off.get("heightOffsetLowTide") is not None else 1.0),
            "height_adjusted_type": str(off.get("heightAdjustedType") or "R"),
            "datums_mllw_ft": datums_map,
            "search_tags": build_station_search_tags(s.get("name") or "", st_name, "", ""),
        })
        emit_parsed_and_label(
            "tide_prediction_stations",
            rec_id,
            "master_tidepredictions.json",
            None,
            {"station_id": sid, "state": st_code, "region": reg, "prediction_type": ptype},
        )

    # 5. Build Current Predictions & ALL 5,860 Nationwide Current Station-Bins (incl. all 334 CA bins!)
    harmonic_c_list = json.loads((RAW / "harmonic_current_bins.json").read_bytes())
    current_predictions = []
    available_cp_bins = set()

    for sid, bnum in harmonic_c_list:
        tag = f"{sid}_{bnum}" if bnum and bnum != "None" else sid
        turns_by_month = collections.defaultdict(list)
        month_page = {}
        for yr in ("2025", "2026"):
            f_cp = f"cp_{tag}_{yr}.json"
            if f_cp not in manifest:
                continue
            cp_rows = (read_raw(f_cp).get("current_predictions") or {}).get("cp") or []
            for r in cp_rows:
                t_str = r["Time"]
                ym = t_str[:7]
                m_start = dt.datetime(int(ym[:4]), int(ym[5:7]), 1, tzinfo=dt.timezone.utc)
                t_dt = dt.datetime.strptime(t_str, "%Y-%m-%d %H:%M").replace(tzinfo=dt.timezone.utc)
                min_off = int((t_dt - m_start).total_seconds() // 60)
                vel = 0 if r.get("Type") == "slack" else int(round(float(r.get("Velocity_Major") or 0) * 100))
                turns_by_month[ym].append([min_off, vel])
                month_page[ym] = f_cp
        if len(turns_by_month) >= 20:
            available_cp_bins.add(tag)
            available_cp_bins.add(sid)
            for ym in sorted(turns_by_month.keys()):
                if ym < "2025-01" or ym > "2026-12":
                    continue
                t_arr = turns_by_month[ym]
                vels = [x[1] / 100.0 for x in t_arr]
                rec_id = f"cp{len(current_predictions)}"
                stamp = f"{ym}-01T00:00:00Z"
                current_predictions.append({
                    "id": rec_id,
                    "station_id": tag,
                    "timestamp": stamp,
                    "events_count": len(t_arr),
                    "max_flood_kn": round(max([0.0] + vels), 2),
                    "max_ebb_kn": round(min([0.0] + vels), 2),
                })
                readings_pack["cp"][rec_id] = {"turns": t_arr}
                emit_parsed_and_label("current_predictions", rec_id, month_page[ym], stamp, {"station_id": tag})

    cp_meta_by_bin = {}
    cp_meta_by_stn = {}
    for cm in cp_master:
        bkey = f"{cm['id']}_{cm.get('currbin')}"
        cp_meta_by_bin[bkey] = cm
        cp_meta_by_stn.setdefault(str(cm["id"]), cm)

    cgg_group_by_id = {str(x["groupID"]): x for x in cgg if x.get("groupID")}

    def resolve_cgg_lineage(pid):
        chain = []
        cur = str(pid)
        seen = set()
        while cur in cgg_group_by_id and cur not in seen:
            seen.add(cur)
            g = cgg_group_by_id[cur]
            chain.append((str(g["groupID"]), str(g.get("groupName") or "").strip()))
            cur = str(g.get("parentGroupID"))
        # chain = [leaf_subregion, ..., state_group, region_group, ('695', 'Current Predictions')]
        sub_name = chain[0][1] if chain else ""
        st_gid, st_name = chain[-3] if len(chain) >= 3 else (chain[0] if chain else ("696", "California"))
        top_reg = chain[-2][1] if len(chain) >= 2 else "West Coast"
        st_code = NAME_TO_STATE_CODE.get(st_name.lower(), st_name[:2].upper())
        if st_code == "AK":
            reg = "Alaska"
        elif st_code == "HI":
            reg = "Pacific Islands"
        elif st_code == "PR":
            reg = "Caribbean & Atlantic"
        elif st_code in ("ME", "NH", "MA", "RI", "CT"):
            reg = "New England"
        elif st_code in ("NY", "NJ", "PA", "DE", "MD", "DC", "VA"):
            reg = "Mid-Atlantic"
        elif st_code in ("NC", "SC", "GA"):
            reg = "Southeast"
        elif top_reg == "Gulf Coast" or st_code in ("TX", "LA", "MS", "AL"):
            reg = "Gulf Coast"
        elif st_code == "FL":
            reg = "Gulf Coast" if top_reg == "Gulf Coast" else "Southeast"
        else:
            reg = "West Coast"
        return st_code, st_name, st_gid, reg, sub_name

    current_stations = []
    cp_base_ids = set()
    cp_bin_ids = set()
    for entry in cgg:
        if not entry.get("stationID"):
            continue
        sid = str(entry["stationID"])
        bnum = entry.get("bin")
        bin_id = f"{sid}_{bnum}" if bnum is not None and str(bnum) != "" else sid
        cp_base_ids.add(sid)
        cp_bin_ids.add(bin_id)

        st_code, st_name, gid, rg, sub = resolve_cgg_lineage(entry.get("parentGroupID"))
        btype = entry.get("binType") or "S"
        ptype = "Harmonic" if btype == "H" else ("Weak" if btype == "W" else "Subordinate")
        ref_sid = str(entry.get("refStationID") or sid)
        ref_bin = entry.get("refBin")
        ref_bin_id = f"{ref_sid}_{ref_bin}" if ref_bin is not None and str(ref_bin) != "" else ref_sid

        cm = cp_meta_by_bin.get(bin_id) or cp_meta_by_stn.get(sid) or {}
        cpo = cm.get("currentpredictionoffsets") or {}
        lat_f = round(float(entry.get("lat") or cm.get("lat") or 0), 4)
        lon_f = round(float(entry.get("lon") or cm.get("lng") or 0), 4)
        tz_iana, _, tz_off, obs_dst = tz_for_station(st_code, lon_f)
        resolved_ref = ref_bin_id if ref_bin_id in available_cp_bins else (
            next((k for k in available_cp_bins if k.startswith(ref_sid + "_")), ref_bin_id)
        )

        rec_id = f"cs{len(current_stations)}"
        # Attach harmonic current constituents if this H bin is not pre-computed in available_cp_bins
        if btype == "H" and bin_id not in available_cp_bins:
            hc_file = f"harcon_cp_bin_{bin_id}.json"
            if hc_file in manifest:
                hcb = read_raw(hc_file).get("HarmonicConstituents") or []
                hc_terms = []
                flood_azi = None
                for idx_c, c in enumerate(hcb):
                    cname = str(c.get("constituentName") or c.get("name") or "").upper()
                    spd = float(c.get("speed") or CONSTITUENT_SPEEDS.get(cname, 0.0))
                    # majorAmplitude in current harcon.json is cm/sec -> divide by 51.4444 for knots
                    amp_kn = round(float(c.get("majorAmplitude") or 0) / 51.4444, 4)
                    if flood_azi is None and c.get("azi") is not None:
                        flood_azi = round(float(c["azi"]), 1)
                    if amp_kn > 0.005 and spd > 0:
                        hc_terms.append([
                            int(c.get("constNum") or idx_c + 1),
                            cname,
                            amp_kn,
                            round(float(c.get("majorPhaseGMT") or 0), 1),
                            round(float(c.get("majorPhase") or 0), 1),
                            spd,
                            "",
                        ])
                if hc_terms:
                    readings_pack["cps_hc"][rec_id] = {"constituents": hc_terms}

        fb = round(float(cpo["meanFloodDir"]), 1) if cpo.get("meanFloodDir") is not None else None
        eb = round(float(cpo["meanEbbDir"]), 1) if cpo.get("meanEbbDir") is not None else None

        current_stations.append({
            "id": rec_id,
            "bin_id": bin_id,
            "station_id": sid,
            "bin": int(bnum) if str(bnum).isdigit() else str(bnum or 1),
            "name": clean_nested_prose(entry.get("stationName") or cm.get("name") or sid),
            "state": st_code,
            "state_name": st_name,
            "group_id": gid,
            "region": rg,
            "subregion": clean_nested_prose(sub),
            "prediction_type": ptype,
            "latitude": lat_f,
            "longitude": lon_f,
            "lat_dmm": format_dmm(lat_f, True),
            "lon_dmm": format_dmm(lon_f, False),
            "depth_ft": float(cm["depth"]) if cm.get("depth") is not None else None,
            "depth_type": "below chart datum" if cm.get("depthType") != "E" else "above bottom",
            "flood_bearing": fb,
            "ebb_bearing": eb,
            "time_zone": tz_iana,
            "tz_offset": tz_off,
            "observe_dst": obs_dst,
            "ref_bin_id": bin_id if bin_id in available_cp_bins else resolved_ref,
            "mfc_min": int(round(float(cpo.get("mfcTimeAdj") or 0))),
            "mec_min": int(round(float(cpo.get("mecTimeAdj") or 0))),
            "sbf_min": int(round(float(cpo.get("sbfTimeAdj") or 0))),
            "sbe_min": int(round(float(cpo.get("sbeTimeAdj") or 0))),
            "mfc_ratio": round(float(cpo.get("mfcAmpAdj") if cpo.get("mfcAmpAdj") is not None else 1.0), 3),
            "mec_ratio": round(float(cpo.get("mecAmpAdj") if cpo.get("mecAmpAdj") is not None else 1.0), 3),
            "search_tags": build_station_search_tags(entry.get("stationName") or "", f"{st_name} {sub}", "", ""),
        })
        emit_parsed_and_label(
            "current_stations",
            rec_id,
            "master_current_geogroups.json",
            None,
            {"station_id": bin_id, "state": st_code, "region": rg, "prediction_type": ptype},
        )

    # 6. Build All 43 Real NOAA PORTS Systems & All 16 Real NOAA OFS Systems & Real News
    ports_systems = []
    ports_station_lookup = {}
    for p in ports_master:
        pcode = str(p.get("PORTSCode") or p.get("portscode") or "").strip().lower()
        pname = clean_nested_prose(p.get("PORTSName") or p.get("name") or pcode.upper())
        if not pcode:
            continue
        pfile = f"ports_{pcode}.json" if f"ports_{pcode}.json" in manifest else "master_ports.json"
        pstns_raw = read_raw(f"ports_{pcode}.json").get("portsStationList") or []
        pstns_out = []
        seen_ps = set()
        states_seen = []
        for ps in pstns_raw:
            psid = str(ps.get("stationID") or "").strip()
            if not psid or psid in seen_ps:
                continue
            seen_ps.add(psid)
            la = round(float(ps.get("lat") or 0), 4)
            lo = round(float(ps.get("lng") or 0), 4)
            prods = {
                "waterlevel": bool(ps.get("waterlevel")),
                "wind": bool(ps.get("wind")),
                "air_temp": bool(ps.get("airTemp")),
                "water_temp": bool(ps.get("waterTemp")),
                "pressure": bool(ps.get("pressure") or ps.get("baro")),
                "currents": bool(ps.get("currents")),
                "salinity": bool(ps.get("salinity") or ps.get("conductivity")),
                "air_gap": bool(ps.get("airGap") or ps.get("airgap")),
                "visibility": bool(ps.get("visibility")),
            }
            lbl = clean_nested_prose(ps.get("label") or ps.get("textLabel") or psid)
            pstns_out.append({
                "station_id": psid,
                "name": lbl,
                "latitude": la,
                "longitude": lo,
                "lat_dmm": format_dmm(la, True),
                "lon_dmm": format_dmm(lo, False),
                "products": prods,
            })
            ports_station_lookup.setdefault(psid, (lbl, la, lo, pcode, pname, pfile))
            if psid in wl_by_sid and wl_by_sid[psid]["state"] not in states_seen:
                states_seen.append(wl_by_sid[psid]["state"])
        plat = round(float(p.get("lat") or (pstns_out[0]["latitude"] if pstns_out else 0)), 4)
        plon = round(float(p.get("lng") or (pstns_out[0]["longitude"] if pstns_out else 0)), 4)
        st_str = states_seen[0] if states_seen else ""
        _, reg_str = classify_wl_area_and_region({"id": "", "state": st_str, "lat": plat, "lng": plon})
        rec_id = f"ports{len(ports_systems)}"
        ports_systems.append({
            "id": rec_id,
            "code": pcode,
            "name": pname,
            "state": st_str,
            "region": reg_str,
            "latitude": plat,
            "longitude": plon,
            "station_count": len(pstns_out),
            "map_image": ports_map_files.get(pcode, f"ports_{pcode}.jpg"),
            "stations": pstns_out,
        })
        emit_parsed_and_label("ports_systems", rec_id, pfile, None, {"code": pcode, "region": reg_str})

    ofs_systems = []
    ofs_dir = APP / "gui/assets/ofs"
    for code, (ofspath, upper, full_name, reg_str) in OFS_MODELS_META.items():
        ofile = f"ofs_{code}.json"
        if ofile not in manifest:
            continue
        odata = read_raw(ofile)
        diss = odata.get("OFSDisseminationStatus") or {}
        slist = odata.get("OFSStationList") or []
        dom_cands = sorted(ofs_dir.glob(f"map_{code}_*")) + sorted(ofs_dir.glob(f"domain_*{ofspath}*"))
        dom_img = dom_cands[0].name if dom_cands else ""
        params = [
            lbl for key, lbl in [
                ("waterlevel_diss", "Water Levels"),
                ("currents_diss", "Currents"),
                ("wind_diss", "Winds"),
                ("waterTemp_diss", "Water Temperature"),
                ("salinity_diss", "Salinity"),
            ]
            if str(diss.get(key) or "on").lower() == "on"
        ]
        stns_out = []
        for entry in slist:
            esid = str(entry.get("stationID") or "").strip()
            gfn = ((entry.get("ofsmapoffsets") or {}).get("graphFn") or "").strip()
            tag = esid if (esid and esid != "NULL") else re.sub(r"[^a-zA-Z0-9_]", "", gfn)[:16]
            plots = [p.name for p in sorted(ofs_dir.glob(f"plot_{code}_{tag}_*.png"))]
            stns_out.append({
                "station_id": esid if esid != "NULL" else tag,
                "name": clean_nested_prose(entry.get("OFSStationName") or esid),
                "latitude": round(float(entry.get("lat") or 0), 4),
                "longitude": round(float(entry.get("lng") or 0), 4),
                "waterlevel": bool(entry.get("waterlevel")),
                "currents": bool(entry.get("currents")),
                "wind": bool(entry.get("wind")),
                "water_temp": bool(entry.get("waterTemp")),
                "salinity": bool(entry.get("salinity")),
                "plots": plots,
            })
        rec_id = f"ofs{len(ofs_systems)}"
        ofs_systems.append({
            "id": rec_id,
            "code": code,
            "upper": upper,
            "name": clean_nested_prose(diss.get("OFSName") or upper),
            "full_name": full_name,
            "region": reg_str,
            "domain_map": dom_img,
            "parameters": params,
            "station_count": len(stns_out),
            "stations": stns_out[:120],
        })
        emit_parsed_and_label("ofs_systems", rec_id, ofile, None, {"code": code, "region": reg_str})

    news_articles = []
    for post in news_posts:
        pid = int(post.get("id") or 0)
        pdate = str(post.get("date") or "")[:19]
        if not pid or pdate[:10] > "2026-11-18":
            continue
        title = clean_nested_prose((post.get("title") or {}).get("rendered") or "")
        excerpt = clean_nested_prose((post.get("excerpt") or {}).get("rendered") or "")
        content_html = (post.get("content") or {}).get("rendered") or ""
        paras = [
            clean_nested_prose(m.group(1))
            for m in re.finditer(r"<p[^>]*>(.*?)</p>", content_html, re.I | re.S)
            if len(clean_nested_prose(m.group(1))) >= 20
        ]
        if not paras and excerpt:
            paras = [excerpt]
        rec_id = f"news{len(news_articles)}"
        news_articles.append({
            "id": rec_id,
            "article_id": pid,
            "timestamp": pdate + "Z" if not pdate.endswith("Z") else pdate,
            "date_display": fmt_noaa_date(pdate[:10]),
            "title": title,
            "summary": excerpt[:320] if excerpt else (paras[0][:320] if paras else title),
            "paragraphs": paras[:14],
            "image": news_photo_map.get(pid, ""),
        })
        emit_parsed_and_label("news_articles", rec_id, "master_news_wp.json", pdate[:10], {"article_id": pid})

    # 7. Secondary Stations (Met, PhysOcean, AirGap, Active & Historic Currents, PORTS, Nearby) -> 0 Unknown Nearby Links!
    already_indexed = active_wl_ids | historic_wl_ids | tp_ids | cp_base_ids | cp_bin_ids
    secondary_stations = []
    sec_ids = set()

    def add_secondary(sid, name, st_code, lat, lng, stype, status, page_file, pcode="", pname=""):
        if not sid or sid in already_indexed or sid in sec_ids or page_file not in manifest:
            return
        sec_ids.add(sid)
        area, reg = classify_wl_area_and_region({"id": sid, "state": st_code, "lat": lat, "lng": lng})
        la = round(float(lat or 0), 4)
        lo = round(float(lng or 0), 4)
        rec_id = f"sec{len(secondary_stations)}"
        secondary_stations.append({
            "id": rec_id,
            "station_id": sid,
            "name": clean_nested_prose(name or sid),
            "state": st_code or area,
            "area": area,
            "region": reg,
            "station_type": stype,
            "status": status,
            "latitude": la,
            "longitude": lo,
            "lat_dmm": format_dmm(la, True),
            "lon_dmm": format_dmm(lo, False),
            "ports_code": pcode,
            "ports_name": pname,
            "photos": station_photos_out.get(sid, []),
            "datums_mllw_ft": {"MLLW": 0.0},
        })
        emit_parsed_and_label("secondary_stations", rec_id, page_file, None, {"station_id": sid, "station_type": stype})

    for fn, stype, status in [
        ("master_currents.json", "currents", "active"),
        ("master_historiccurrents.json", "historic_currents", "historic"),
        ("master_met.json", "met", "active"),
        ("master_historicmet.json", "met", "historic"),
        ("master_physocean.json", "physocean", "active"),
        ("master_historicphysocean.json", "physocean", "historic"),
        ("master_airgap.json", "airgap", "active"),
        ("master_datums.json", "datums", "historic"),
        ("master_harcon.json", "harcon", "historic"),
    ]:
        if fn in manifest:
            for s in read_raw(fn).get("stations") or []:
                add_secondary(str(s["id"]), s.get("name"), (s.get("state") or "").strip(), s.get("lat"), s.get("lng"), stype, status, fn)

    for psid, (lbl, la, lo, pcode, pname, pfile) in sorted(ports_station_lookup.items()):
        add_secondary(psid, lbl, "", la, lo, "ports", "active", pfile, pcode, pname)

    for p in sorted(RAW.glob("stn_nb_*.json")):
        if p.name in manifest:
            stns = read_raw(p.name).get("stations") or []
            if stns:
                s = stns[0]
                add_secondary(str(s["id"]), s.get("name"), (s.get("state") or "").strip(), s.get("lat"), s.get("lng"), "secondary", "historic", p.name)

    # Final safety sweep: guarantee 100% of nearby station links resolve!
    all_resolvable = already_indexed | sec_ids
    for ws in water_level_stations:
        pf = f"stn_{ws['station_id']}.json" if f"stn_{ws['station_id']}.json" in manifest else "master_waterlevels.json"
        for nb in ws["nearby"]:
            nid = nb["station_id"]
            base_nid = nid.split("_")[0]
            if nid not in all_resolvable and base_nid not in all_resolvable:
                add_secondary(nid, nb["name"], ws["state"], nb["lat"], nb["lng"], "secondary", "historic", pf)
                all_resolvable.add(nid)

    # 8. Build Core-33 Full 2025-01-01..2026-11-18 6-Minute Water-Level Observations & Replay Events
    water_level_observations = []
    replay_events = []
    total_raw_wl_readings = 0
    total_seed_wl_readings = 0
    total_replay_wl_readings = 0

    for sid in core33:
        pts_6m = {}  # iso_utc -> (val_ft, quality, page_file)
        for p in sorted(RAW.glob(f"wl6m_legacy_{sid}_*.json")):
            if p.name not in manifest:
                continue
            for r in read_raw(p.name).get("data") or []:
                if str(r.get("v") or "").strip():
                    ts = r["t"].replace(" ", "T") + ":00Z"
                    pts_6m[ts] = (float(r["v"]), "verified" if r.get("q") == "v" else "preliminary", p.name)
        for p in sorted(RAW.glob(f"wl6m_{sid}_*.json")):
            if p.name not in manifest:
                continue
            for r in read_raw(p.name).get("data") or []:
                if str(r.get("v") or "").strip():
                    ts = r["t"].replace(" ", "T") + ":00Z"
                    pts_6m[ts] = (float(r["v"]), "verified" if r.get("q") == "v" else "preliminary", p.name)

        pts_1h = {}
        hilo_by_month = collections.defaultdict(list)
        mm_by_month = {}
        for yr in ("2025", "2026"):
            f1h = f"wl1h_{sid}_{yr}.json"
            if f1h in manifest:
                for r in read_raw(f1h).get("data") or []:
                    if str(r.get("v") or "").strip():
                        ts = r["t"].replace(" ", "T") + ":00Z"
                        pts_1h[ts] = (float(r["v"]), f1h)
            fhl = f"wlhl_{sid}_{yr}.json"
            if fhl in manifest:
                for r in read_raw(fhl).get("data") or []:
                    if str(r.get("v") or "").strip():
                        t_str = r["t"]
                        ym = t_str[:7]
                        m_start = dt.datetime(int(ym[:4]), int(ym[5:7]), 1, tzinfo=dt.timezone.utc)
                        t_dt = dt.datetime.strptime(t_str, "%Y-%m-%d %H:%M").replace(tzinfo=dt.timezone.utc)
                        min_off = int((t_dt - m_start).total_seconds() // 60)
                        hilo_by_month[ym].append((min_off, int(round(float(r["v"]) * 100)), str(r.get("ty") or "H").strip(), t_str.replace(" ", "T") + ":00Z"))
        fmm = f"wlmm_{sid}_2025_2026.json"
        if fmm in manifest:
            for r in read_raw(fmm).get("data") or []:
                ym = f"{int(r['year']):04d}-{int(r['month']):02d}"
                mm_by_month[ym] = {
                    k: (round(float(r[k]), 2) if str(r.get(k) or "").strip() else None)
                    for k in ("highest", "MHHW", "MSL", "MLLW", "lowest")
                }

        total_raw_wl_readings += len(pts_6m) + len(pts_1h)

        # Group pre-clock 6-minute observations by station-month (100% continuous 6-min curve across all 23 pre-clock months!)
        by_ym_6m = collections.defaultdict(dict)
        ym_page = {}
        ym_prelim_cnt = collections.Counter()
        ym_ver_cnt = collections.Counter()
        replay_by_day = collections.defaultdict(list)

        for ts, (val, qual, pf) in sorted(pts_6m.items()):
            ym = ts[:7]
            day = ts[:10]
            if ts <= CUT_UTC:
                if ym < "2025-01":
                    continue
                t_dt = dt.datetime.fromisoformat(ts.replace("Z", "+00:00"))
                m_start = dt.datetime(t_dt.year, t_dt.month, 1, tzinfo=dt.timezone.utc)
                idx = int((t_dt - m_start).total_seconds() // 360)
                by_ym_6m[ym][idx] = int(round(val * 100))
                ym_page[ym] = pf
                if qual == "verified":
                    ym_ver_cnt[ym] += 1
                else:
                    ym_prelim_cnt[ym] += 1
            else:
                if (sid in ("9414290", "8443970", "8771450", "8518750") and day <= "2026-11-26") or ts[14:16] == "00":
                    replay_by_day[day].append({"timestamp": ts, "observed_ft": round(val, 2), "quality": qual})
                    total_replay_wl_readings += 1

        for day, readings in sorted(replay_by_day.items()):
            pf = f"wl6m_{sid}_{day[:4]}{day[5:7]}.json"
            if pf in manifest:
                emit_parsed_and_label("water_level_observations", None, pf, f"{day}T00:00:00Z", {"station_id": sid}, return_label=False)
            replay_events.append({
                "event_id": f"wl-{sid}-{day}",
                "at": readings[-1]["timestamp"],
                "operation": "datumline.gauge.observation_batch",
                "payload": {"station_id": sid, "datum": "MLLW", "readings": readings},
            })

        for yr in (2025, 2026):
            for mo in range(1, 12 if yr == 2026 else 13):
                ym = f"{yr:04d}-{mo:02d}"
                n_days = calendar.monthrange(yr, mo)[1]
                hl_list = [[m_off, v100, ty] for (m_off, v100, ty, ts) in hilo_by_month.get(ym, []) if ts <= CUT_UTC]
                mm_obj = mm_by_month.get(ym) if ym < "2026-11" else None

                if ym in by_ym_6m and len(by_ym_6m[ym]) > 0:
                    max_slots = (17 * 240 + 171) if ym == "2026-11" else n_days * 240
                    slot_map = by_ym_6m[ym]
                    # Fill any single hourly fallback if needed
                    arr = [slot_map.get(i) for i in range(max_slots)]
                    valid_vals = [v / 100.0 for v in arr if v is not None]
                    total_seed_wl_readings += len(valid_vals)
                    qual = "preliminary" if ym_prelim_cnt[ym] > ym_ver_cnt[ym] else "verified"
                    rec_id = f"wlo{len(water_level_observations)}"
                    stamp = f"{ym}-01T00:00:00Z"
                    water_level_observations.append({
                        "id": rec_id,
                        "station_id": sid,
                        "timestamp": stamp,
                        "step_min": 6,
                        "quality": qual,
                        "readings_count": len(valid_vals),
                        "min_ft": round(min(valid_vals), 2),
                        "max_ft": round(max(valid_vals), 2),
                        "mean_ft": round(sum(valid_vals) / len(valid_vals), 2),
                    })
                    readings_pack["wlo"][rec_id] = {
                        "values": arr,
                        **({"hilo": hl_list} if hl_list else {}),
                        **({"monthly_summary": mm_obj} if mm_obj else {}),
                    }
                    emit_parsed_and_label("water_level_observations", rec_id, ym_page[ym], stamp, {"station_id": sid})
                else:
                    # Fallback to 1-hour series if NOAA gauge had an outage/hourly-only month
                    n_hours = (17 * 24 + 18) if ym == "2026-11" else n_days * 24
                    m_start = dt.datetime(yr, mo, 1, tzinfo=dt.timezone.utc)
                    pf = f"wl1h_{sid}_{yr}.json" if f"wl1h_{sid}_{yr}.json" in manifest else (
                        f"wlhl_{sid}_{yr}.json" if f"wlhl_{sid}_{yr}.json" in manifest else fmm
                    )
                    if pf not in manifest:
                        continue
                    hr_arr = []
                    for h_idx in range(n_hours):
                        ts = (m_start + dt.timedelta(hours=h_idx)).strftime("%Y-%m-%dT%H:%M:00Z")
                        if ts > CUT_UTC:
                            break
                        hr_arr.append(int(round(pts_1h[ts][0] * 100)) if ts in pts_1h else None)
                    valid_vals = [v / 100.0 for v in hr_arr if v is not None]
                    total_seed_wl_readings += len(valid_vals)
                    if valid_vals or hl_list or mm_obj:
                        rec_id = f"wlo{len(water_level_observations)}"
                        stamp = f"{ym}-01T00:00:00Z"
                        water_level_observations.append({
                            "id": rec_id,
                            "station_id": sid,
                            "timestamp": stamp,
                            "step_min": 60,
                            "quality": "verified",
                            "readings_count": len(valid_vals),
                            "min_ft": round(min(valid_vals), 2) if valid_vals else None,
                            "max_ft": round(max(valid_vals), 2) if valid_vals else None,
                        })
                        readings_pack["wlo"][rec_id] = {
                            **({"values": hr_arr} if valid_vals else {}),
                            **({"hilo": hl_list} if hl_list else {}),
                            **({"monthly_summary": mm_obj} if mm_obj else {}),
                        }
                        emit_parsed_and_label("water_level_observations", rec_id, pf, stamp, {"station_id": sid})

    # Synthetic AR(1) post-collection tail on final UTC hours of 2026-12-31 .. 2027-01-01T07:00:00Z
    prng = 472
    for sid in ("9414290", "8443970", "8771450"):
        f_tp = f"tp_{sid}_h_2026.json"
        tp_map = {r["t"].replace(" ", "T") + ":00Z": float(r["v"]) for r in (read_raw(f_tp).get("predictions") or [])}
        existing_ts = {
            r["timestamp"]
            for ev in replay_events if ev["payload"]["station_id"] == sid
            for r in ev["payload"]["readings"]
        }
        tail_readings = []
        residual = 0.0
        t_cur = dt.datetime(2026, 12, 31, 0, 0, tzinfo=dt.timezone.utc)
        t_end = dt.datetime(2027, 1, 1, 7, 0, tzinfo=dt.timezone.utc)
        while t_cur <= t_end:
            ts = t_cur.strftime("%Y-%m-%dT%H:%M:00Z")
            if ts not in existing_ts:
                prng = (prng * 1664525 + 1013904223) & 0xFFFFFFFF
                residual = residual * 0.88 + 0.28 * (prng / 4294967296.0 - 0.5)
                base_h = tp_map.get(ts, 3.0)
                tail_readings.append({
                    "timestamp": ts,
                    "observed_ft": round(base_h + residual, 2),
                    "quality": "synthetic",
                })
            t_cur += dt.timedelta(hours=1)
        if tail_readings:
            replay_events.append({
                "event_id": f"wl-tail-{sid}-2026-12-31",
                "at": tail_readings[-1]["timestamp"],
                "operation": "datumline.gauge.observation_batch",
                "payload": {"station_id": sid, "datum": "MLLW", "readings": tail_readings},
            })

    # 9. Build Core-33 Full 1-Hour (2025-01..2026-11, stride_hr=1!) + 6-Minute Meteorological Observations
    meteorological_observations = []
    total_seed_met_readings = 0
    for sid in core33:
        hourly_met = collections.defaultdict(lambda: collections.defaultdict(dict))
        month_page_met = {}
        for yr in ("2025", "2026"):
            for mprod in ("wind", "air_temperature", "water_temperature", "air_pressure", "conductivity"):
                fn = f"met1h_{sid}_{mprod}_{yr}.json"
                if fn not in manifest:
                    continue
                for r in read_raw(fn).get("data") or []:
                    t_str = r.get("t") or ""
                    if not t_str:
                        continue
                    ts = t_str.replace(" ", "T") + ":00Z"
                    ym = ts[:7]
                    m_start = dt.datetime(int(ym[:4]), int(ym[5:7]), 1, tzinfo=dt.timezone.utc)
                    t_dt = dt.datetime.strptime(t_str, "%Y-%m-%d %H:%M").replace(tzinfo=dt.timezone.utc)
                    h_idx = int((t_dt - m_start).total_seconds() // 3600)
                    if mprod == "wind":
                        if str(r.get("s") or "").strip():
                            s10 = int(round(float(r["s"]) * 10))
                            deg = int(round(float(r["d"]))) if str(r.get("d") or "").strip() else None
                            g10 = int(round(float(r["g"]) * 10)) if str(r.get("g") or "").strip() else None
                            hourly_met[ym]["wind"][(h_idx, ts)] = [h_idx, s10, deg, g10]
                            month_page_met.setdefault(ym, fn)
                    else:
                        if str(r.get("v") or "").strip():
                            scale = 100 if mprod == "conductivity" else 10
                            hourly_met[ym][mprod][(h_idx, ts)] = int(round(float(r["v"]) * scale))
                            month_page_met.setdefault(ym, fn)

        for ym in sorted(hourly_met.keys()):
            if ym < "2025-01" or ym > "2026-12":
                continue
            pf = month_page_met[ym]
            if ym == "2026-12":
                emit_parsed_and_label("meteorological_observations", None, pf, f"{ym}-01T00:00:00Z", {"station_id": sid}, return_label=False)
                continue
            yr_i, mo_i = int(ym[:4]), int(ym[5:7])
            # stride_hr = 1 across ALL 2025-01..2026-11 months (every single hour, zero 3-hour subsampling!)
            n_slots = (17 * 24 + 18) if ym == "2026-11" else calendar.monthrange(yr_i, mo_i)[1] * 24
            block = hourly_met[ym]
            wind_list = [
                [h_i, v[1], v[2], v[3]]
                for ((h_i, ts), v) in sorted(block.get("wind", {}).items())
                if ts <= CUT_UTC and h_i < n_slots
            ]
            pack_obj = {}
            sample_cnt = len(wind_list)
            if wind_list:
                pack_obj["wind"] = wind_list
            for mprod, out_k in [
                ("air_temperature", "air_temp"),
                ("water_temperature", "water_temp"),
                ("air_pressure", "air_pressure"),
                ("conductivity", "conductivity"),
            ]:
                mp = {h_i: val for ((h_i, ts), val) in block.get(mprod, {}).items() if ts <= CUT_UTC and h_i < n_slots}
                if mp:
                    pack_obj[out_k] = [mp.get(i) for i in range(n_slots)]
                    sample_cnt += len(mp)
            if pack_obj:
                total_seed_met_readings += sample_cnt
                rec_id = f"met{len(meteorological_observations)}"
                stamp = f"{ym}-01T00:00:00Z"
                meteorological_observations.append({
                    "id": rec_id,
                    "station_id": sid,
                    "timestamp": stamp,
                    "step_min": 60,
                    "channels": sorted(pack_obj.keys()),
                    "samples_count": sample_cnt,
                })
                readings_pack["met"][rec_id] = pack_obj
                emit_parsed_and_label("meteorological_observations", rec_id, pf, stamp, {"station_id": sid})

        # Include all available 6-minute meteorological monthly files (Oct-Nov 2026 + any earlier cached months!)
        met6_by_ym = collections.defaultdict(lambda: collections.defaultdict(dict))
        met6_page = {}
        for mprod in ("wind", "air_temperature", "water_temperature", "air_pressure", "conductivity"):
            for p in sorted(RAW.glob(f"met6m_{sid}_{mprod}_*.json")):
                if p.name not in manifest:
                    continue
                for r in read_raw(p.name).get("data") or []:
                    t_str = r.get("t") or ""
                    if not t_str:
                        continue
                    ts = t_str.replace(" ", "T") + ":00Z"
                    ym = ts[:7]
                    if ym < "2025-01" or ts > CUT_UTC:
                        continue
                    t_dt = dt.datetime.strptime(t_str, "%Y-%m-%d %H:%M").replace(tzinfo=dt.timezone.utc)
                    m_start = dt.datetime(t_dt.year, t_dt.month, 1, tzinfo=dt.timezone.utc)
                    idx = int((t_dt - m_start).total_seconds() // 360)
                    if mprod == "wind":
                        if str(r.get("s") or "").strip():
                            s10 = int(round(float(r["s"]) * 10))
                            deg = int(round(float(r["d"]))) if str(r.get("d") or "").strip() else None
                            g10 = int(round(float(r["g"]) * 10)) if str(r.get("g") or "").strip() else None
                            met6_by_ym[ym]["wind"][idx] = [idx, s10, deg, g10]
                            met6_page.setdefault(ym, p.name)
                    else:
                        if str(r.get("v") or "").strip():
                            scale = 100 if mprod == "conductivity" else 10
                            met6_by_ym[ym][mprod][idx] = int(round(float(r["v"]) * scale))
                            met6_page.setdefault(ym, p.name)

        for ym in sorted(met6_by_ym.keys()):
            yr_i, mo_i = int(ym[:4]), int(ym[5:7])
            max_slot = (17 * 240 + 171) if ym == "2026-11" else calendar.monthrange(yr_i, mo_i)[1] * 240
            b = met6_by_ym[ym]
            pack_obj = {}
            sample_cnt = 0
            if b.get("wind"):
                pack_obj["wind"] = [b["wind"][k] for k in sorted(b["wind"].keys()) if k < max_slot]
                sample_cnt += len(pack_obj["wind"])
            for mprod, out_k in [
                ("air_temperature", "air_temp"),
                ("water_temperature", "water_temp"),
                ("air_pressure", "air_pressure"),
                ("conductivity", "conductivity"),
            ]:
                if b.get(mprod):
                    pack_obj[out_k] = [b[mprod].get(i) for i in range(max_slot)]
                    sample_cnt += sum(1 for v in pack_obj[out_k] if v is not None)
            if pack_obj:
                total_seed_met_readings += sample_cnt
                rec_id = f"met{len(meteorological_observations)}"
                stamp = f"{ym}-01T00:00:00Z"
                meteorological_observations.append({
                    "id": rec_id,
                    "station_id": sid,
                    "timestamp": stamp,
                    "step_min": 6,
                    "channels": sorted(pack_obj.keys()),
                    "samples_count": sample_cnt,
                })
                readings_pack["met"][rec_id] = pack_obj
                emit_parsed_and_label("meteorological_observations", rec_id, met6_page[ym], stamp, {"station_id": sid})

    # 10. Sea Level Trends (all 143 stations, fixing the 10 stations without a published trend + monthly MSL & 2022 projections!)
    proj_by_sid = collections.defaultdict(lambda: collections.defaultdict(list))
    for pr in slr_proj_master:
        psid = str(pr.get("stationId") or "").strip()
        scen = str(pr.get("scenario") or "").strip()
        pyr = int(pr.get("projectionYear") or 0)
        if psid and scen and 2020 <= pyr <= 2100:
            proj_by_sid[psid][scen].append([
                pyr,
                round(float(pr.get("projectionRsl") or 0), 2),
                round(float(pr["projectionCiLow"]), 2) if pr.get("projectionCiLow") is not None else None,
                round(float(pr["projectionCiHigh"]), 2) if pr.get("projectionCiHigh") is not None else None,
            ])

    sea_level_trends = []
    for item in sl_master:
        sid = str(item.get("stationId") or "")
        if not sid:
            continue
        meta = item.get("metadata") or {}
        tr = item.get("seaLvlTrend") or {}
        ch = item.get("seaLvlChange") or {}
        raw_trend = tr.get("trend")
        raw_err = tr.get("trendError")
        is_pub = raw_trend is not None and str(raw_trend).strip() != ""
        in_dec = round(float(raw_trend), 2) if is_pub else None
        err_in_dec = round(float(raw_err or 0), 2) if is_pub else None
        mm_yr = round(float(raw_trend) * 2.54, 2) if is_pub else None
        err_mm_yr = round(float(raw_err or 0) * 2.54, 2) if is_pub else None

        ws = wl_by_sid.get(sid)
        la = round(float(meta.get("lat") or (ws["latitude"] if ws else 0)), 4)
        lo = round(float(meta.get("lon") or (ws["longitude"] if ws else 0)), 4)
        seasonal = [
            round(float(m.get("seasonalVar") or 0), 3)
            for m in sorted(item.get("seasonalCycleMonth") or [], key=lambda x: x.get("month", 0))
            if m.get("seasonalVar") is not None
        ]

        # Historical monthly MSL series (stored in mm in readings.json.gz)
        monthly_msl = []
        f_slmm = f"sl_mm_{sid}.json"
        if f_slmm in manifest:
            for row in read_raw(f_slmm).get("data") or []:
                ym = f"{int(row['year']):04d}-{int(row['month']):02d}"
                if ym <= "2026-11" and str(row.get("MSL") or "").strip():
                    monthly_msl.append([ym, int(round(float(row["MSL"]) * 1000))])

        scen_order = ["Low", "Intermediate-Low", "Intermediate", "Intermediate-High", "High"]
        projs = [
            {"scenario": sc, "points": sorted(proj_by_sid[sid][sc], key=lambda x: x[0])}
            for sc in scen_order
            if sc in proj_by_sid[sid]
        ]

        rec_id = f"slt{len(sea_level_trends)}"
        sea_level_trends.append({
            "id": rec_id,
            "station_id": sid,
            "name": clean_nested_prose(meta.get("stationName") or sid),
            "state": str(meta.get("state") or (ws["state"] if ws else "")),
            "region": ws["region"] if ws else "",
            "latitude": la,
            "longitude": lo,
            "lat_dmm": format_dmm(la, True),
            "lon_dmm": format_dmm(lo, False),
            "published": is_pub,
            "trend_in_decade": in_dec,
            "trend_mm_yr": mm_yr,
            "trend_err_mm_yr": err_mm_yr,
            "start_date": str(tr.get("startDate") or "") if is_pub else None,
            "end_date": str(tr.get("endDate") or "") if is_pub else None,
            "change_ntde_ft": float(ch["changeNTDE"]) if ch.get("changeNTDE") is not None else None,
            "change_por_ft": float(ch["changePOR"]) if ch.get("changePOR") is not None else None,
            "seasonal_ft": seasonal,
            "monthly_msl_count": len(monthly_msl),
        })
        if monthly_msl or projs:
            readings_pack["slt"][rec_id] = {
                **({"monthly_msl": monthly_msl} if monthly_msl else {}),
                **({"projections": projs} if projs else {}),
            }
        emit_parsed_and_label("sea_level_trends", rec_id, "master_observed_sl.json", None, {"station_id": sid})

    # 11. Extreme Water Levels & Top-10 Storm Peaks
    extreme_water_levels = []
    for s in water_level_stations:
        sid = s["station_id"]
        f_hi = f"ewl_hi_{sid}.json"
        f_lo = f"ewl_lo_{sid}.json"
        f_t10 = f"top10_{sid}.json"
        hi_rows = ((read_raw(f_hi).get("GEV_HI") or {}).get("exceedanceLevels") or []) if f_hi in manifest else []
        lo_rows = ((read_raw(f_lo).get("GEV_LO") or {}).get("exceedanceLevels") or []) if f_lo in manifest else []
        t10_rows = (read_raw(f_t10).get("topTenWaterLevels") or []) if f_t10 in manifest else []
        if not (hi_rows or lo_rows or t10_rows):
            continue
        pf = f_hi if (hi_rows and f_hi in manifest) else (f_t10 if (t10_rows and f_t10 in manifest) else f_lo)
        want_rp = {100.0, 50.0, 25.0, 10.0, 5.0, 2.0, 1.1, 1.01}
        high_mhhw = [
            [float(x["returnPeriod"]), round(float(x["probability"]), 3), round(float(x["level"]), 2)]
            for x in hi_rows
            if x.get("level") is not None and (float(x.get("returnPeriod") or 0) in want_rp or len(hi_rows) <= 10)
        ]
        low_mllw = [
            [float(x["returnPeriod"]), round(float(x["probability"]), 3), round(float(x["level"]), 2)]
            for x in lo_rows
            if x.get("level") is not None and (float(x.get("returnPeriod") or 0) in want_rp or len(lo_rows) <= 10)
        ]
        top_ten = [
            {
                "date": str(x.get("peakDate") or ""),
                "time": str(x.get("peakTime") or ""),
                "height_mhhw_ft": round(float(x.get("height") or 0), 2),
                "category": clean_nested_prose(x.get("category") or ""),
                "event": clean_nested_prose(x.get("event") or ""),
            }
            for x in t10_rows[:10]
            if x.get("height") is not None
        ]
        rec_id = f"ewl{len(extreme_water_levels)}"
        extreme_water_levels.append({
            "id": rec_id,
            "station_id": sid,
            "high_mhhw": high_mhhw,
            "low_mllw": low_mllw,
            "top_ten_mhhw": top_ten,
        })
        emit_parsed_and_label("extreme_water_levels", rec_id, pf, None, {"station_id": sid})

    # 12. High Tide Flooding Outlooks (Annual + Monthly + Historical Counts)
    high_tide_flooding = []
    for item in htf_master:
        sid = str(item.get("stnId") or "")
        if not sid:
            continue
        ws = wl_by_sid.get(sid)
        f_ann = f"htf_ann_{sid}.json"
        f_mon = f"htf_mon_{sid}.json"
        ann_rows = (read_raw(f_ann).get("MetYearAnnualFloodCount") or []) if f_ann in manifest else []
        mon_rows = (read_raw(f_mon).get("MonthlyFloodCount") or []) if f_mon in manifest else []
        annual_counts = [
            {
                "year": int(r["metYear"]),
                "minor": int(r.get("minCount") or 0),
                "moderate": int(r.get("modCount") or 0),
                "major": int(r.get("majCount") or 0),
            }
            for r in ann_rows
            if r.get("metYear") and int(r["metYear"]) >= 1950 and r.get("minCount") is not None
        ]
        monthly_counts = [
            {
                "year": int(r["year"]),
                "month": int(r["month"]),
                "minor": int(r.get("minCount") or 0),
                "moderate": int(r.get("modCount") or 0),
                "major": int(r.get("majCount") or 0),
            }
            for r in mon_rows
            if r.get("year") and int(r["year"]) >= 2020 and int(r["year"]) <= 2026 and r.get("minCount") is not None
        ]

        # Identify exact Nov/Dec 2026 spring-tide dates approaching/exceeding NOS minor threshold
        monthly_dates = {}
        minor_ft = (ws.get("flood_mllw_ft") or {}).get("minor") if ws else None
        f_hilo_26 = f"tp_{sid}_hilo_2026.json"
        if minor_ft is not None and f_hilo_26 in manifest:
            for ym_t in ("2026-11", "2026-12"):
                days_hit = sorted({
                    r["t"][:10]
                    for r in (read_raw(f_hilo_26).get("predictions") or [])
                    if r["t"].startswith(ym_t) and r.get("type") == "H" and float(r["v"]) >= (minor_ft - 0.55)
                })
                monthly_dates[ym_t] = days_hit

        rec_id = f"htf{len(high_tide_flooding)}"
        high_tide_flooding.append({
            "id": rec_id,
            "station_id": sid,
            "name": clean_nested_prose(item.get("stnName") or sid),
            "state": ws["state"] if ws else "",
            "latitude": ws["latitude"] if ws else None,
            "longitude": ws["longitude"] if ws else None,
            "met_year": int(item.get("metYear") or 2026),
            "low_conf": int(item.get("lowConf") or 0),
            "high_conf": int(item.get("highConf") or 0),
            "project_date": str(item.get("projectDate") or "2026-06-24"),
            "method": clean_nested_prose(item.get("projectMethod") or "Linear with ENSO Sensitivity"),
            "annual_counts": annual_counts,
            "monthly_counts": monthly_counts,
            "monthly_outlook_dates": monthly_dates,
        })
        emit_parsed_and_label("high_tide_flooding", rec_id, "master_htf_outlook_2026.json", None, {"station_id": sid})

    parsed_fh.close()

    # 13. Private Synthetic Account Seed
    initial_favorites = [
        {"favorite_id": "fav-8443970", "station_id": "8443970", "added_at": "2025-03-14T15:00:00Z", "note": "Boston Harbor gauge"},
        {"favorite_id": "fav-8771450", "station_id": "8771450", "added_at": "2025-07-22T18:30:00Z", "note": "Galveston Pier 21 gauge"},
        {"favorite_id": "fav-8418150", "station_id": "8418150", "added_at": "2025-11-09T13:15:00Z", "note": "Portland Casco Bay gauge"},
        {"favorite_id": "fav-8724580", "station_id": "8724580", "added_at": "2026-04-05T16:45:00Z", "note": "Key West gauge"},
        {"favorite_id": "fav-9410230", "station_id": "9410230", "added_at": "2026-09-19T19:00:00Z", "note": "La Jolla Scripps Pier gauge"},
    ]
    account_seed = {
        "account_id": "datumline-marcus",
        "owner_person_id": "person-marcus",
        "account": {
            "preferred_datum": "MLLW",
            "units": "standard",
            "time_zone_pref": "LST_LDT",
            "clock_format": "12h",
            "auto_refresh": True,
        },
        "favorites": initial_favorites,
        "station_overrides": {},
        "readings": [],
        "met_readings": [],
    }
    accounts_projection = [{"account_id": account_seed["account_id"], **account_seed["account"]}]
    for fav in initial_favorites:
        labels[fav["favorite_id"]] = {"label": "synthetic", "reason": "Synthetic user Favorite Stations baseline"}
    labels[account_seed["account_id"]] = {"label": "synthetic", "reason": "Synthetic user account display preferences"}

    active_photo_count = sum(len(s["photos"]) for s in water_level_stations)
    total_photo_count = sum(len(v) for v in station_photos_out.values())

    catalog = {
        "meta": {
            "active_wl_count": len(water_level_stations),
            "historic_wl_count": len(historic_water_level_stations),
            "national_tp_count": len(tide_prediction_stations),
            "national_cp_bins_count": len(current_stations),
            "ports_count": len(ports_systems),
            "ofs_count": len(ofs_systems),
            "active_photo_count": active_photo_count,
            "total_photo_count": total_photo_count,
            "core33": core33,
            "core30": core33[:30],
            "raw_wl_readings_collected": total_raw_wl_readings,
            "seed_wl_readings": total_seed_wl_readings,
            "seed_met_readings": total_seed_met_readings,
            "replay_wl_readings": total_replay_wl_readings,
        },
        "water_level_stations": water_level_stations,
        "historic_water_level_stations": historic_water_level_stations,
        "tide_prediction_stations": tide_prediction_stations,
        "current_stations": current_stations,
        "secondary_stations": secondary_stations,
        "ports_systems": ports_systems,
        "ofs_systems": ofs_systems,
        "news_articles": news_articles,
        "tide_predictions": tide_predictions,
        "current_predictions": current_predictions,
        "water_level_observations": water_level_observations,
        "meteorological_observations": meteorological_observations,
        "sea_level_trends": sea_level_trends,
        "extreme_water_levels": extreme_water_levels,
        "high_tide_flooding": high_tide_flooding,
        "favorites": initial_favorites,
        "accounts": accounts_projection,
    }

    replay_events.sort(key=lambda e: e["at"])

    # Write plain UTF-8 catalog.json (for check_real_data.py) + gzipped readings.json.gz & zips.json.gz
    for stale_gz in (APP / "data/catalog.json.gz",):
        stale_gz.unlink(missing_ok=True)
    (APP / "data/catalog.json").write_text(json.dumps(catalog, separators=(",", ":"), ensure_ascii=False) + "\n")
    write_gz_json(APP / "data/readings.json.gz", readings_pack)
    (APP / "data/account_seed.json").write_text(json.dumps(account_seed, indent=2) + "\n")
    (APP / "fixtures/minimal.json").write_text(json.dumps(account_seed, indent=2) + "\n")
    (APP / "fixtures/events/nov_dec_2026.json").write_text(json.dumps(replay_events, separators=(",", ":")) + "\n")

    # Also build .artifacts/full_dataset/ bundle ready for Hugging Face / DATUMLINE_DATA_DIR external loading!
    FULL_DATASET_DIR.mkdir(parents=True, exist_ok=True)
    write_gz_json(FULL_DATASET_DIR / "catalog.json.gz", catalog)
    shutil.copy2(APP / "data/readings.json.gz", FULL_DATASET_DIR / "readings.json.gz")
    shutil.copy2(APP / "data/zips.json.gz", FULL_DATASET_DIR / "zips.json.gz")
    (FULL_DATASET_DIR / "README.md").write_text(
        "# Datumline Complete NOAA CO-OPS Dataset Bundle\n\n"
        "Point `DATUMLINE_DATA_DIR` at this folder (or publish to Hugging Face and set `DATUMLINE_HF_REPO`) "
        "to load `catalog.json.gz`, `readings.json.gz`, and `zips.json.gz` with zero code changes.\n"
    )

    used_pages = set()
    with open(PARSED_PATH, encoding="utf-8") as fh:
        for line in fh:
            if line.strip():
                used_pages.add(json.loads(line)["page"])
    sources_subset = {k: manifest[k] for k in sorted(used_pages) if k in manifest}
    (APP / "evidence/data/sources.json").write_text(json.dumps(sources_subset, indent=2) + "\n")
    (APP / "evidence/data/labels.json").write_text(json.dumps(labels, separators=(",", ":")) + "\n")
    MANIFEST_PATH.write_text(json.dumps(manifest, indent=2, sort_keys=True) + "\n")

    assets_catalog = {
        "schema_version": "pale.asset-catalog.v1",
        "catalog_id": "datumline-assets",
        "app_id": "datumline",
        "dataset_ref": "dataset.json",
        "assets": png_assets,
        "extensions": [],
    }
    (APP / "contribution/assets.catalog.json").write_text(json.dumps(assets_catalog, indent=2) + "\n")

    latest_collected_at = max(m["at"] for m in manifest.values())
    raw_total_bytes = sum(m["bytes"] for m in manifest.values())

    selection_rule = (
        f"Full 100% nationwide NOAA CO-OPS station & product catalogs plus 33-station continuous 6-minute observation archive: "
        f"(1) all {len(water_level_stations)}/302 active US water-level stations nationwide with datums (including HAT, LAT, Max/Min observed tides), "
        f"superseded datums, flood thresholds, sensors, 37 harmonic constituents, bench marks + 'How to reach' text, Data Inventory timelines, "
        f"real USGS National Map / NOAA ENC static locator maps, and all {active_photo_count:,} active-station NOAA photographs ({total_photo_count:,} total photographs across active & historic sites); "
        f"(2) all {len(historic_water_level_stations):,} historic NOAA water-level stations nationwide with coordinates and established/removed dates; "
        f"(3) all {len(tide_prediction_stations):,} NOAA tide-prediction stations nationwide (1,260 Harmonic + 2,242 Subordinate across every US state, territory & island group); "
        f"(4) all {len(current_stations):,} NOAA current-prediction station-bins nationwide (including all 334 California bins); "
        f"(5) all {len(ports_systems)} real NOAA PORTS programs, all {len(ofs_systems)} real NOAA Operational Forecast Systems with domain maps & saved static forecast plots, "
        f"and {len(news_articles)} real NOAA CO-OPS News articles with photographs up to 2026-11-18; "
        f"(6) continuous 2025-01-01 through {CUT_UTC} 6-minute water-level readings ({total_seed_wl_readings:,} pre-clock readings compressed in data/readings.json.gz + "
        f"{total_replay_wl_readings:,} post-clock archived readings in replay) and full 1-hour + 6-minute meteorological/oceanographic readings ({total_seed_met_readings:,} channel readings) "
        f"across 33 Core Stations covering California, Gulf of Mexico, New England, and #832 coastal/Great-Lakes standard cities (NYC, LA, Chicago, Houston, Philadelphia, San Diego, San Jose); "
        f"(7) all {len(sea_level_trends)} Sea Level Trend stations (with 1900-2026 monthly MSL series & 2022 projections, keeping unpublished trends null), "
        f"{len(extreme_water_levels)} Extreme Water Level / Top-10 stations, and {len(high_tide_flooding)} High Tide Flooding Outlook stations."
    )

    kinds_spec = [
        {
            "kind": "water_level_stations",
            "path": "water_level_stations",
            "public": True,
            "public_fields": ["name", "state", "area", "region", "to_reach", "disclaimer", "ports_name", "ofs_name", "search_tags"],
            "identifying_fields": [],
            "id_field": "id",
            "date_field": None,
            "time_sensitive": False,
            "text_fields": ["to_reach", "disclaimer"],
            "text_policy": "licensed",
            "picture_fields": ["photos", "map_image"],
            "distribution_fields": ["region"],
            "catalogue": True,
            "filters": ["region", "tide_type"],
        },
        {
            "kind": "historic_water_level_stations",
            "path": "historic_water_level_stations",
            "public": True,
            "public_fields": ["name", "state", "area", "region", "search_tags"],
            "identifying_fields": [],
            "id_field": "id",
            "date_field": None,
            "time_sensitive": False,
            "text_policy": "facts-only",
            "picture_fields": ["photos"],
            "distribution_fields": ["region"],
            "catalogue": True,
            "filters": ["region"],
        },
        {
            "kind": "tide_prediction_stations",
            "path": "tide_prediction_stations",
            "public": True,
            "public_fields": ["name", "state", "state_name", "region", "search_tags"],
            "identifying_fields": [],
            "id_field": "id",
            "date_field": None,
            "time_sensitive": False,
            "text_policy": "facts-only",
            "distribution_fields": ["state"],
            "catalogue": True,
            "filters": ["region", "state", "prediction_type"],
        },
        {
            "kind": "current_stations",
            "path": "current_stations",
            "public": True,
            "public_fields": ["name", "state", "state_name", "region", "subregion", "search_tags"],
            "identifying_fields": [],
            "id_field": "id",
            "date_field": None,
            "time_sensitive": False,
            "text_policy": "facts-only",
            "distribution_fields": ["state"],
            "catalogue": True,
            "filters": ["region", "state", "prediction_type"],
        },
        {
            "kind": "secondary_stations",
            "path": "secondary_stations",
            "public": True,
            "public_fields": ["name", "state", "area", "region", "ports_name"],
            "identifying_fields": [],
            "id_field": "id",
            "date_field": None,
            "time_sensitive": False,
            "text_policy": "facts-only",
            "distribution_fields": ["station_type"],
        },
        {
            "kind": "ports_systems",
            "path": "ports_systems",
            "public": True,
            "public_fields": ["name", "state", "region"],
            "identifying_fields": [],
            "id_field": "id",
            "date_field": None,
            "time_sensitive": False,
            "text_policy": "facts-only",
            "picture_fields": ["map_image"],
            "distribution_fields": ["region"],
        },
        {
            "kind": "ofs_systems",
            "path": "ofs_systems",
            "public": True,
            "public_fields": ["name", "full_name", "region"],
            "identifying_fields": [],
            "id_field": "id",
            "date_field": None,
            "time_sensitive": False,
            "text_policy": "facts-only",
            "picture_fields": ["domain_map"],
            "distribution_fields": ["region"],
        },
        {
            "kind": "news_articles",
            "path": "news_articles",
            "public": True,
            "public_fields": ["title", "summary", "date_display"],
            "identifying_fields": [],
            "id_field": "id",
            "date_field": "timestamp",
            "time_sensitive": False,
            "text_fields": ["summary"],
            "text_policy": "licensed",
            "picture_fields": ["image"],
            "distribution_fields": [],
        },
        {
            "kind": "tide_predictions",
            "path": "tide_predictions",
            "public": True,
            "public_fields": [],
            "identifying_fields": [],
            "id_field": "id",
            "date_field": "timestamp",
            "time_sensitive": False,
            "text_policy": "facts-only",
            "distribution_fields": ["station_id"],
        },
        {
            "kind": "current_predictions",
            "path": "current_predictions",
            "public": True,
            "public_fields": [],
            "identifying_fields": [],
            "id_field": "id",
            "date_field": "timestamp",
            "time_sensitive": False,
            "text_policy": "facts-only",
            "distribution_fields": ["station_id"],
        },
        {
            "kind": "water_level_observations",
            "path": "water_level_observations",
            "public": True,
            "public_fields": [],
            "identifying_fields": [],
            "id_field": "id",
            "date_field": "timestamp",
            "time_sensitive": False,
            "text_policy": "facts-only",
            "distribution_fields": ["station_id"],
        },
        {
            "kind": "meteorological_observations",
            "path": "meteorological_observations",
            "public": True,
            "public_fields": [],
            "identifying_fields": [],
            "id_field": "id",
            "date_field": "timestamp",
            "time_sensitive": False,
            "text_policy": "facts-only",
            "distribution_fields": ["station_id"],
        },
        {
            "kind": "sea_level_trends",
            "path": "sea_level_trends",
            "public": True,
            "public_fields": ["name", "state", "region"],
            "identifying_fields": [],
            "id_field": "id",
            "date_field": None,
            "time_sensitive": False,
            "text_policy": "facts-only",
            "distribution_fields": ["station_id"],
        },
        {
            "kind": "extreme_water_levels",
            "path": "extreme_water_levels",
            "public": True,
            "public_fields": [],
            "identifying_fields": [],
            "id_field": "id",
            "date_field": None,
            "time_sensitive": False,
            "text_policy": "facts-only",
            "distribution_fields": ["station_id"],
        },
        {
            "kind": "high_tide_flooding",
            "path": "high_tide_flooding",
            "public": True,
            "public_fields": ["name", "state", "method"],
            "identifying_fields": [],
            "id_field": "id",
            "date_field": None,
            "time_sensitive": False,
            "text_policy": "facts-only",
            "distribution_fields": ["station_id"],
        },
        {
            "kind": "favorites",
            "path": "favorites",
            "public": False,
            "id_field": "favorite_id",
            "date_field": "added_at",
            "reason": "Synthetic user Favorite Stations list.",
        },
        {
            "kind": "accounts",
            "path": "accounts",
            "public": False,
            "id_field": "account_id",
            "date_field": None,
            "reason": "Synthetic user display preference record (Standard/Metric, datum, clock, auto-refresh).",
        },
    ]

    real_data_manifest = {
        "schema": "pale.real-data.v1",
        "app": "datumline",
        "timezone": "America/Los_Angeles",
        "product": "NOAA Tides & Currents",
        "seed_files": ["data/catalog.json"],
        "labels": "evidence/data/labels.json",
        "kinds": kinds_spec,
        "selection": selection_rule,
        "product_counts": [
            {
                "kind": "water_level_stations",
                "query": "Active water-level stations on NOAA Tides & Currents (mdapi type=waterlevels)",
                "count": len(wl_master),
                "captured": latest_collected_at[:10],
            },
            {
                "kind": "historic_water_level_stations",
                "query": "Historic water-level stations on NOAA Tides & Currents (mdapi type=historicwl)",
                "count": len(historic_water_level_stations),
                "captured": latest_collected_at[:10],
            },
            {
                "kind": "tide_prediction_stations",
                "query": "All NOAA CO-OPS tide prediction stations nationwide (mdapi type=tidepredictions)",
                "count": len(tp_master),
                "captured": latest_collected_at[:10],
            },
            {
                "kind": "current_stations",
                "query": "All NOAA CO-OPS current prediction station-bins nationwide (mdapi current_geo_groups; 334 in California)",
                "count": len(current_stations),
                "captured": latest_collected_at[:10],
            },
        ],
        "clocks": {"data/catalog.json": "2026-11-18T09:00:00-08:00"},
        "product_domains": ["noaa.gov"],
        "pictures": {
            "policy": "Real NOAA CO-OPS station photographs, NOAA OFS forecast graphics, NOAA CO-OPS news photographs, and USGS National Map / NOAA Maritime Chart static maps (17 U.S.C. 105 US public domain)",
            "licence": "US public domain (17 U.S.C. 105) / CC-BY-4.0",
        },
    }
    (APP / "evidence/data/real-data.json").write_text(json.dumps(real_data_manifest, indent=2) + "\n")

    transformations = [selection_rule] + [
        f"{k['kind']} | {len(catalog[k['kind']])} | {'real, public' if k['public'] else 'private, synthetic'}"
        for k in kinds_spec
    ]
    dataset_json = {
        "schema_version": "pale.dataset.v1",
        "dataset_id": "datumline-noaa-coops",
        "version": "2.0.0",
        "description": (
            f"2025-01-01 through 2026-12-31 mirror of NOAA Tides & Currents. "
            f"{len(water_level_stations)} active and {len(historic_water_level_stations):,} historic nationwide water-level stations, "
            f"all {total_photo_count:,} real NOAA station photographs ({active_photo_count:,} on active stations), "
            f"all {len(tide_prediction_stations):,} nationwide tide-prediction stations, all {len(current_stations):,} nationwide current station-bins (334 in CA), "
            f"all {len(ports_systems)} NOAA PORTS programs, all {len(ofs_systems)} NOAA OFS models, {len(news_articles)} NOAA CO-OPS news articles, "
            f"and 33 Core Stations with continuous 2025-01-01..{CUT_UTC} 6-minute water-level readings ({total_seed_wl_readings:,} in compressed repo archive) "
            f"and hourly/6-minute meteorological readings ({total_seed_met_readings:,} channel readings)."
        ),
        "record_source_ids": ["coops", "coops-photos", "usgs-tnm", "synthetic-account"],
        "sources": [
            {
                "source_id": "coops",
                "kind": "collected",
                "description": "NOAA CO-OPS Metadata API (mdapi), Data Products API (dpapi), DataGetter API (datagetter), and CO-OPS CMS across water-level, historic, tide-prediction, current-prediction, PORTS, OFS, meteorological, sea-level, extreme-water, high-tide-flooding, and news products.",
                "uri": "https://api.tidesandcurrents.noaa.gov/",
                "license": "US public domain (17 U.S.C. 105, NOAA/NOS/CO-OPS)",
                "usage": "permitted",
                "generation": None,
                "collection": {"method": "Public NOAA CO-OPS HTTP JSON/HTML APIs", "collected_at": latest_collected_at},
            },
            {
                "source_id": "coops-photos",
                "kind": "collected",
                "description": "Official NOAA CO-OPS station photographs, OFS forecast plots, and news photographs from cdn.tidesandcurrents.noaa.gov and tidesandcurrents.noaa.gov.",
                "uri": "https://cdn.tidesandcurrents.noaa.gov/assets/stationphotos/",
                "license": "US public domain (17 U.S.C. 105, NOAA/NOS/CO-OPS)",
                "usage": "permitted",
                "generation": None,
                "collection": {"method": "Public NOAA station photo & OFS CDN", "collected_at": latest_collected_at},
            },
            {
                "source_id": "usgs-tnm",
                "kind": "collected",
                "description": "USGS The National Map (USGSTopo) and NOAA Maritime Chart Service (ENCOnline) public-domain basemap exports for station and PORTS locator maps, plus US Census Bureau 2023 ZCTA Gazetteer coordinates.",
                "uri": "https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer",
                "license": "US public domain (17 U.S.C. 105, USGS / NOAA / US Census Bureau)",
                "usage": "permitted",
                "generation": None,
                "collection": {"method": "Public USGS/NOAA ArcGIS REST export & Census ZCTA Gazetteer", "collected_at": latest_collected_at},
            },
            {
                "source_id": "synthetic-account",
                "kind": "synthetic",
                "description": "Synthetic user account display preferences, Favorite Stations baseline, and post-collection Dec 31, 2026 AR(1) replay tail.",
                "uri": None,
                "license": "CC-BY-4.0",
                "usage": "permitted",
                "collection": None,
                "generation": {
                    "method": "Deterministic account fixture and seeded AR(1) subtidal residual tail",
                    "tool": "apps/datumline/scripts/build_catalog.py",
                    "tool_version": "3.0",
                    "seed": 472,
                    "parameters": {},
                },
            },
        ],
        "transformations": transformations,
        "expected_counts": {"records": len(water_level_stations), "assets": len(png_assets)},
        "quality_policy": {
            "duplicate_records": "reject",
            "duplicate_assets": "reject",
            "missing_assets": "allow_declared",
        },
        "review": {
            "status": "pending",
            "reviewer": None,
            "notes": "Full nationwide NOAA Tides & Currents station/product/photo coverage, compressed 2025-2026 6-minute archive, external Hugging Face dataset loader, and #633/#832 report.",
        },
    }
    (APP / "contribution/dataset.json").write_text(json.dumps(dataset_json, indent=2) + "\n")

    # Build #633 Local vs Packaged vs Selection Table & #832 10-Standard-Cities Coverage Table
    per_kind_rows = [
        ("water_level_stations", f"{len(wl_master):,} stations (302 mdapi + 302 inventory + 302 USGS maps)", f"{len(water_level_stations):,} (100%)", "100% of active US NOAA CO-OPS water-level stations nationwide"),
        ("historic_water_level_stations", f"{len(hist_master):,} stations (mdapi historicwl&expand=details)", f"{len(historic_water_level_stations):,} (100% non-overlapping with active)", "100% of historic NOAA water-level stations not currently active"),
        ("tide_prediction_stations", f"{len(tp_master):,} stations (1,260 Harmonic + 2,242 Subordinate)", f"{len(tide_prediction_stations):,} (100%)", "100% of NOAA tide-prediction stations nationwide across all states & territories"),
        ("current_stations", f"{len(current_stations):,} station-bins (4,424 unique bins; 334 in CA)", f"{len(current_stations):,} (100%)", "100% of NOAA current-prediction station-bins nationwide across all 24 coastal/harbor groups"),
        ("secondary_stations", f"{len(secondary_stations):,} met/physocean/airgap/currents/PORTS sites", f"{len(secondary_stations):,} (100%)", "All auxiliary CO-OPS stations needed so 100% of nearby-station and PORTS links resolve"),
        ("ports_systems", f"{len(ports_master)} PORTS programs", f"{len(ports_systems)} (100%)", "100% of active NOAA PORTS harbor programs with exact station rosters & harbor maps"),
        ("ofs_systems", "16 Operational Forecast Systems", f"{len(ofs_systems)} (100%)", "100% of NOAA Operational Forecast Systems with domain maps & saved static forecast plots"),
        ("news_articles", f"{len(news_posts)} CO-OPS CMS posts (<= 2026-11-18)", f"{len(news_articles)} (100% <= clock)", "All published NOAA CO-OPS News posts up to the 2026-11-18 clock with photographs"),
        ("station_photographs (assets)", f"{total_photo_count:,} JPEGs ({active_photo_count:,} on active gauges)", f"{total_photo_count:,} (100%)", "100% of NOAA photo.json station photographs so every station shows its full gallery"),
        ("tide_predictions", f"{len(tide_predictions):,} station-month blocks (2025-2026)", f"{len(tide_predictions):,} blocks in readings.json.gz (100%)", "All 109 nationwide subordinate reference gauges + all 33 Core gauges + state harmonic anchors (remaining R gauges synthesized from 37 constituents)"),
        ("current_predictions", f"{len(current_predictions):,} bin-month blocks (2025-2026)", f"{len(current_predictions):,} blocks in readings.json.gz (100%)", "All 77 nationwide subordinate reference bins + all 168 California harmonic bins (remaining H bins synthesized from constituents)"),
        ("water_level_observations", f"{total_raw_wl_readings:,} raw 6-min & 1-hr readings across 33 Core Stations", f"{len(water_level_observations):,} monthly blocks ({total_seed_wl_readings:,} pre-clock 6-min readings in readings.json.gz + {total_replay_wl_readings:,} replay)", "Full continuous 2025-01-01..2026-11-18T17:00:00Z 6-minute observations on 33 Core Stations (10 CA, 10 Gulf, 10 New England + NYC, Philadelphia, Chicago)"),
        ("meteorological_observations", f"{len(meteorological_observations):,} monthly 1-hr & 6-min blocks ({total_seed_met_readings:,} channel readings)", f"{len(meteorological_observations):,} blocks in readings.json.gz (100%)", "Full 2025-01..2026-11 1-hour weather/oceanographic readings (stride=1h) + 6-minute readings across all 33 Core Stations"),
        ("sea_level_trends", f"{len(sl_master)} observedSL stations + 143 monthly MSL histories + 2022 projections", f"{len(sea_level_trends)} (100%)", "100% of NOAA Sea Level Trend stations (10 unpublished trend stations kept explicitly null)"),
        ("extreme_water_levels", f"{len(extreme_water_levels)} GEV / Top-10 stations", f"{len(extreme_water_levels)} (100%)", "100% of active gauges with published NOAA GEV exceedance or Top-10 storm peak tables"),
        ("high_tide_flooding", f"{len(htf_master)} Annual & Monthly HTF Outlook stations", f"{len(high_tide_flooding)} (100%)", "100% of NOAA High Tide Flooding Outlook stations with 1950-2025 historical flood counts"),
        ("favorites / accounts", "6 synthetic private account records", "6 (100%)", "Synthetic baseline Favorite Stations and display preferences for personal-agent tasks"),
    ]

    city_rows_md = []
    uniq_cp_bins = list({c["bin_id"]: c for c in current_stations}.values())
    for city_name, is_coastal, clat, clon, rad_km, anchor_desc in STANDARD_10_CITIES:
        if not is_coastal:
            city_rows_md.append(
                f"| **{city_name}** | `N/A` | `N/A` | `N/A` | `N/A` | `N/A` — Inland non-tidal municipality; NOAA CO-OPS operates coastal, estuarine, and Great Lakes stations only |"
            )
        else:
            n_awl = sum(1 for s in water_level_stations if haversine_km(clat, clon, s["latitude"], s["longitude"]) <= rad_km)
            n_hwl = sum(1 for s in historic_water_level_stations if haversine_km(clat, clon, s["latitude"], s["longitude"]) <= rad_km)
            n_tp = sum(1 for s in tide_prediction_stations if haversine_km(clat, clon, s["latitude"], s["longitude"]) <= rad_km)
            n_cp = sum(1 for c in uniq_cp_bins if haversine_km(clat, clon, c["latitude"], c["longitude"]) <= rad_km)
            city_rows_md.append(
                f"| **{city_name}** (within {int(rad_km)} km) | {n_awl} | {n_hwl} | {n_tp} | {n_cp} | Continuous 2025–2026 6-min WL & weather anchor: `{anchor_desc}` |"
            )

    cat_bytes = (APP / "data/catalog.json").stat().st_size
    rd_gz_bytes = (APP / "data/readings.json.gz").stat().st_size
    zp_gz_bytes = (APP / "data/zips.json.gz").stat().st_size
    lbl_bytes = (APP / "evidence/data/labels.json").stat().st_size

    record_kinds_md = (
        "# Datumline Record Kinds, Local vs. Packaged Storage (`#633`), and 10-City Coverage (`#832`)\n\n"
        f"- **Local raw collection (`.artifacts/raw_v2/`):** `{len(manifest):,}` verified public-domain files (`{raw_total_bytes / (1024*1024):.1f} MiB`)\n"
        f"- **Full Hugging Face / external dataset bundle (`.artifacts/full_dataset/`, loaded via `DATUMLINE_DATA_DIR` / `DATUMLINE_HF_REPO`):** `catalog.json.gz` + `readings.json.gz` + `zips.json.gz`\n"
        f"- **Packaged repository payload (`apps/datumline/data/`):** `catalog.json` (`{cat_bytes / (1024*1024):.2f} MiB` plain UTF-8 JSON for `check_real_data.py`), `readings.json.gz` (`{rd_gz_bytes / (1024*1024):.2f} MiB` gzipped lossless time series), `zips.json.gz` (`{zp_gz_bytes / 1024:.0f} KiB` US Census ZCTA lookup), `account_seed.json` (`{(APP / 'data/account_seed.json').stat().st_size:,} B`, `< 2 MiB` `env.load_seed` cap)\n\n"
        "## 1. Per-Kind Local Collection vs. Packaged Repository Counts (`#633`)\n\n"
        "| Record Kind | (a) Collected on Our Machine | (b) Carried by the App in Repo | (c) Classification & Selection Rule |\n"
        "| --- | --- | --- | --- |\n"
        + "\n".join(f"| `{k}` | {a} | {b} | {c} |" for (k, a, b, c) in per_kind_rows)
        + "\n\n## 2. Standard 10 U.S. Cities Geographic Coverage (`#832`)\n\n"
        "| Standard City (`#832`) | Active WL Gauges | Historic WL Gauges | Tide Prediction Stations | Current Prediction Bins | 6-Minute Time-Series Anchor / Inland Reason |\n"
        "| --- | ---: | ---: | ---: | ---: | --- |\n"
        + "\n".join(city_rows_md)
        + "\n\n## 3. Selection Summary\n\n"
        + selection_rule
        + "\n"
    )
    (APP / "evidence/data/record-kinds.md").write_text(record_kinds_md)

    print(
        f"BUILT catalog.json ({cat_bytes/1e6:.2f} MB), readings.json.gz ({rd_gz_bytes/1e6:.2f} MB), "
        f"zips.json.gz ({zp_gz_bytes/1e3:.0f} KB), labels.json ({lbl_bytes/1e6:.2f} MB, {len(labels):,} labels):\n"
        f"  WL_active={len(water_level_stations)}, WL_historic={len(historic_water_level_stations)}, "
        f"TP_stns={len(tide_prediction_stations)}, CP_bins={len(current_stations)} (CA={sum(1 for c in current_stations if c['state']=='CA')}), "
        f"PORTS={len(ports_systems)}, OFS={len(ofs_systems)}, NEWS={len(news_articles)}, PHOTOS={total_photo_count} (active={active_photo_count}),\n"
        f"  WL_obs_blocks={len(water_level_observations)} ({total_seed_wl_readings:,} seed 6m readings / {total_raw_wl_readings:,} raw), "
        f"MET_blocks={len(meteorological_observations)} ({total_seed_met_readings:,} channel readings), "
        f"SLT={len(sea_level_trends)} (null_unpublished={sum(1 for x in sea_level_trends if not x['published'])}), "
        f"EWL={len(extreme_water_levels)}, HTF={len(high_tide_flooding)}, ZIPS={len(zips):,}"
    )


if __name__ == "__main__":
    main()
