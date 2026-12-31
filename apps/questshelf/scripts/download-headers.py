#!/usr/bin/env python3
"""
Download sharp wide landscape Steam artwork (library_hero / header) for all 260 games
in QuestShelf into apps/questshelf/gui/headers/ so the Game Detail page header banner
is always a crisp landscape image (never a stretched portrait cover).

Records exact URL, source_kind, original dimensions, resized dimensions, bytes, and
SHA-256 in datasets/eval-2025-2026/headers-manifest.json.
"""
import concurrent.futures
import hashlib
import io
import json
import pathlib
import sys
import urllib.parse
import urllib.request
from PIL import Image

APP_ROOT = pathlib.Path(__file__).resolve().parent.parent
SEED_PATH = APP_ROOT / "datasets" / "eval-2025-2026" / "seed.json"
OUT_DIR = APP_ROOT / "gui" / "headers"
MANIFEST_PATH = APP_ROOT / "datasets" / "eval-2025-2026" / "headers-manifest.json"
TARGET_W, TARGET_H = 920, 260
HEADERS = {"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) QuestShelfHeaderCollector/1.0"}
CDN_PREFIX = "https://shared.fastly.steamstatic.com/store_item_assets/"


def fetch_bytes(url, timeout=20):
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return resp.read()


def fetch_browse_heroes(appids):
    by_appid = {}
    for i in range(0, len(appids), 50):
        chunk = appids[i : i + 50]
        payload = {
            "ids": [{"appid": a} for a in chunk],
            "context": {"language": "english", "country_code": "US"},
            "data_request": {"include_assets": True},
        }
        url = (
            "https://api.steampowered.com/IStoreBrowseService/GetItems/v1/?input_json="
            + urllib.parse.quote(json.dumps(payload))
        )
        data = json.loads(fetch_bytes(url, timeout=25).decode("utf-8"))
        for item in data.get("response", {}).get("store_items", []):
            aid = item.get("appid")
            assets = item.get("assets") or {}
            fmt = assets.get("asset_url_format") or f"steam/apps/{aid}/${{FILENAME}}"
            urls = []
            for key, kind in (
                ("library_hero", "library_hero"),
                ("library_hero_2x", "library_hero"),
                ("page_background_path", "page_background"),
                ("header", "header"),
                ("main_capsule", "main_capsule"),
            ):
                fn = assets.get(key)
                if fn:
                    urls.append((CDN_PREFIX + fmt.replace("${FILENAME}", fn), kind))
            by_appid[aid] = urls
    return by_appid


def encode_banner(raw_bytes):
    img = Image.open(io.BytesIO(raw_bytes)).convert("RGB")
    w, h = img.size
    if w < h:
        raise ValueError(f"Expected landscape image, got {w}x{h}")
    # Center-crop to TARGET_W:TARGET_H aspect ratio (3.54:1) from wide hero/header, then LANCZOS resize
    target_ratio = TARGET_W / TARGET_H
    cur_ratio = w / h
    if cur_ratio > target_ratio:
        new_w = int(round(h * target_ratio))
        left = (w - new_w) // 2
        img = img.crop((left, 0, left + new_w, h))
    else:
        new_h = int(round(w / target_ratio))
        top = max(0, int(round((h - new_h) * 0.35)))
        img = img.crop((0, top, w, min(h, top + new_h)))
    img = img.resize((TARGET_W, TARGET_H), Image.Resampling.LANCZOS)
    buf = io.BytesIO()
    img.save(buf, format="JPEG", quality=80, optimize=True)
    return buf.getvalue(), (w, h)


def download_one(game, browse_urls, existing_by_id, force=False):
    gid = game["id"]
    appid = game["provenance"]["steam_appid"]
    out_file = OUT_DIR / f"header-{gid}.jpg"
    if not force and out_file.exists() and out_file.stat().st_size > 2000 and gid in existing_by_id:
        prev = existing_by_id[gid]
        sha = hashlib.sha256(out_file.read_bytes()).hexdigest()
        if sha == prev.get("sha256"):
            return {"ok": True, **prev}

    candidates = list(browse_urls.get(appid, []))
    candidates.extend([
        (f"https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/{appid}/library_hero.jpg", "library_hero"),
        (f"https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/{appid}/header.jpg", "header"),
    ])
    seen = set()
    for u, kind in candidates:
        if u in seen:
            continue
        seen.add(u)
        try:
            raw = fetch_bytes(u)
            jpg_bytes, orig_dims = encode_banner(raw)
            out_file.write_bytes(jpg_bytes)
            sha = hashlib.sha256(jpg_bytes).hexdigest()
            return {
                "ok": True,
                "game_id": gid,
                "steam_appid": appid,
                "title": game["title"],
                "local_path": f"gui/headers/header-{gid}.jpg",
                "web_path": f"/headers/header-{gid}.jpg",
                "source_url": u,
                "source_kind": kind,
                "source_dimensions": {"width": orig_dims[0], "height": orig_dims[1]},
                "width": TARGET_W,
                "height": TARGET_H,
                "bytes": len(jpg_bytes),
                "sha256": sha,
                "license": "Publisher promotional wide hero artwork via Steam CDN (bundled locally for offline evaluation UI; zero remote fetches at runtime)",
            }
        except Exception:
            continue
    return {"ok": False, "game_id": gid, "steam_appid": appid, "title": game["title"]}


def main():
    force = "--force" in sys.argv
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    seed = json.loads(SEED_PATH.read_text("utf-8"))
    games = seed["games"]
    existing_by_id = {}
    if MANIFEST_PATH.exists():
        try:
            for row in json.loads(MANIFEST_PATH.read_text("utf-8")).get("headers", []):
                existing_by_id[row["game_id"]] = row
        except Exception:
            pass
    appids = [int(g["provenance"]["steam_appid"]) for g in games if g.get("provenance", {}).get("steam_appid")]
    browse_urls = fetch_browse_heroes(appids)
    results = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=12) as pool:
        futs = [pool.submit(download_one, g, browse_urls, existing_by_id, force) for g in games]
        for f in concurrent.futures.as_completed(futs):
            results.append(f.result())
    ok = sorted([r for r in results if r.get("ok")], key=lambda r: r["game_id"])
    failed = [r for r in results if not r.get("ok")]
    total_bytes = sum(r["bytes"] for r in ok)
    MANIFEST_PATH.write_text(json.dumps({
        "schema": "questshelf.headers-manifest.v1",
        "total_headers": len(ok),
        "total_bytes": total_bytes,
        "dimensions": {"width": TARGET_W, "height": TARGET_H},
        "headers": [{k: v for k, v in r.items() if k != "ok"} for r in ok],
    }, indent=2) + "\n", "utf-8")
    print(json.dumps({"ok": len(ok), "failed": len(failed), "total_kib": round(total_bytes / 1024, 1), "failed_items": failed[:10]}, indent=2))
    if failed:
        sys.exit(1)


if __name__ == "__main__":
    main()
