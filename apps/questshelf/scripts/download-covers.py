#!/usr/bin/env python3
"""
Download and resize official Steam cover art for all 224 additional 2025-2026
games in QuestShelf's evaluation dataset into apps/questshelf/gui/covers/.
Zero remote fetches occur at runtime; every cover is bundled locally and logged
with its exact source URL, dimensions, byte size, SHA-256, and license in
datasets/eval-2025-2026/covers-manifest.json.
"""
import concurrent.futures
import hashlib
import io
import json
import pathlib
import sys
import time
import urllib.error
import urllib.request
from PIL import Image

APP_ROOT = pathlib.Path(__file__).resolve().parent.parent
COLLECTED_PATH = APP_ROOT / "datasets" / "eval-2025-2026" / "steam-collected-2025-2026.json"
OUT_DIR = APP_ROOT / "gui" / "covers"
MANIFEST_PATH = APP_ROOT / "datasets" / "eval-2025-2026" / "covers-manifest.json"
TARGET_W, TARGET_H = 200, 300
HEADERS = {"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) QuestShelfCoverCollector/1.0"}


def fetch_bytes(url, timeout=15):
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return resp.read()


def get_store_images(appid):
    url = f"https://store.steampowered.com/api/appdetails?appids={appid}"
    try:
        data = json.loads(fetch_bytes(url, timeout=20).decode("utf-8", "ignore"))
        info = data.get(str(appid), {}).get("data", {})
        urls = []
        for k in ("header_image", "capsule_image", "capsule_imagev5"):
            if info.get(k):
                urls.append(info[k])
        return urls
    except Exception:
        return []


def resize_to_cover(raw_bytes):
    img = Image.open(io.BytesIO(raw_bytes)).convert("RGB")
    w, h = img.size
    target_ratio = TARGET_W / TARGET_H
    cur_ratio = w / h
    if abs(cur_ratio - target_ratio) > 0.04:
        if cur_ratio > target_ratio:
            new_w = int(round(h * target_ratio))
            left = (w - new_w) // 2
            img = img.crop((left, 0, left + new_w, h))
        else:
            new_h = int(round(w / target_ratio))
            top = (h - new_h) // 2
            img = img.crop((0, top, w, top + new_h))
    img = img.resize((TARGET_W, TARGET_H), Image.Resampling.LANCZOS)
    buf = io.BytesIO()
    img.save(buf, format="JPEG", quality=78, optimize=True)
    return buf.getvalue()


def download_one(game, force=False):
    gid = game["id"]
    appid = game["provenance"]["steam_appid"]
    out_file = OUT_DIR / f"cover-{gid}.jpg"
    primary_url = game["provenance"].get("cover_url") or (
        f"https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/{appid}/library_600x900.jpg"
    )
    if not force and out_file.exists() and out_file.stat().st_size > 1000:
        jpg_bytes = out_file.read_bytes()
        sha = hashlib.sha256(jpg_bytes).hexdigest()
        return {
            "ok": True,
            "game_id": gid,
            "steam_appid": appid,
            "title": game["title"],
            "local_path": f"gui/covers/cover-{gid}.jpg",
            "web_path": f"/covers/cover-{gid}.jpg",
            "source_url": primary_url,
            "width": TARGET_W,
            "height": TARGET_H,
            "bytes": len(jpg_bytes),
            "sha256": sha,
            "license": "Publisher promotional cover art via Steam CDN (bundled locally for offline evaluation UI; zero remote fetches at runtime)",
        }

    candidates = [
        primary_url,
        f"https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/{appid}/library_600x900_2x.jpg",
        f"https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/{appid}/library_capsule.jpg",
        f"https://cdn.cloudflare.steamstatic.com/steam/apps/{appid}/library_600x900.jpg",
        f"https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/{appid}/header.jpg",
    ]
    used_url = None
    jpg_bytes = None
    for u in candidates:
        try:
            raw = fetch_bytes(u)
            jpg_bytes = resize_to_cover(raw)
            used_url = u
            break
        except Exception:
            continue
    if jpg_bytes is None:
        time.sleep(0.4)
        for u in get_store_images(appid):
            try:
                raw = fetch_bytes(u)
                jpg_bytes = resize_to_cover(raw)
                used_url = u
                break
            except Exception:
                continue
    if jpg_bytes is None:
        return {"ok": False, "game_id": gid, "steam_appid": appid, "title": game["title"]}

    out_file.write_bytes(jpg_bytes)
    sha = hashlib.sha256(jpg_bytes).hexdigest()
    return {
        "ok": True,
        "game_id": gid,
        "steam_appid": appid,
        "title": game["title"],
        "local_path": f"gui/covers/cover-{gid}.jpg",
        "web_path": f"/covers/cover-{gid}.jpg",
        "source_url": used_url,
        "width": TARGET_W,
        "height": TARGET_H,
        "bytes": len(jpg_bytes),
        "sha256": sha,
        "license": "Publisher promotional cover art via Steam CDN (bundled locally for offline evaluation UI; zero remote fetches at runtime)",
    }


def main():
    force = "--force" in sys.argv
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    collected = json.loads(COLLECTED_PATH.read_text("utf-8"))
    new_games = collected["new_games"]
    print(f"Downloading covers for {len(new_games)} games (force={force})...")
    results = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
        for res in pool.map(lambda g: download_one(g, force=force), new_games):
            results.append(res)
    failed = [r for r in results if not r["ok"]]
    ok = [r for r in results if r["ok"]]
    total_bytes = sum(r["bytes"] for r in ok)
    print(f"Downloaded {len(ok)}/{len(new_games)} covers ({total_bytes / 1024:.1f} KiB total). Failed: {len(failed)}")
    if failed:
        for f in failed:
            print("  FAILED:", f)
        raise SystemExit(1)

    manifest = {
        "schema_version": "questshelf.gui-covers.v1",
        "generated_at": collected.get("collected_at"),
        "count": len(ok),
        "total_bytes": total_bytes,
        "dimensions": {"width": TARGET_W, "height": TARGET_H},
        "source_uri": "https://shared.fastly.steamstatic.com/",
        "license": "Publisher promotional cover art via Steam CDN (bundled locally for offline evaluation UI; zero remote fetches at runtime)",
        "covers": [
            {k: v for k, v in r.items() if k != "ok"}
            for r in sorted(ok, key=lambda x: x["game_id"])
        ],
    }
    MANIFEST_PATH.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    print(f"Wrote {MANIFEST_PATH}")


if __name__ == "__main__":
    main()
