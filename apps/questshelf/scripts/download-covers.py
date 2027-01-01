#!/usr/bin/env python3
"""
Download official vertical portrait Steam covers (library_capsule / library_600x900.jpg)
for all 224 additional 2025-2026 games in QuestShelf's evaluation dataset into
apps/questshelf/gui/covers/.

Uses Steam's public IStoreBrowseService/GetItems/v1 API to resolve each app's
exact hashed portrait capsule URL (eliminating cropped landscape headers). If an
app has no portrait capsule on Steam, falls back to its uncropped header art
framed cleanly on a dark backdrop so the title is never cut off.

Records the exact downloaded URL, source_kind, dimensions, byte size, SHA-256,
and license for every file in datasets/eval-2025-2026/covers-manifest.json.
"""
import concurrent.futures
import hashlib
import io
import json
import pathlib
import sys
import urllib.parse
import urllib.request
from PIL import Image, ImageFilter

APP_ROOT = pathlib.Path(__file__).resolve().parent.parent
COLLECTED_PATH = APP_ROOT / "datasets" / "eval-2025-2026" / "steam-collected-2025-2026.json"
OUT_DIR = APP_ROOT / "gui" / "covers"
MANIFEST_PATH = APP_ROOT / "datasets" / "eval-2025-2026" / "covers-manifest.json"
TARGET_W, TARGET_H = 200, 300
HEADERS = {"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) QuestShelfCoverCollector/2.0"}
CDN_PREFIX = "https://shared.fastly.steamstatic.com/store_item_assets/"


def fetch_bytes(url, timeout=20):
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return resp.read()


def fetch_store_browse_assets(appids):
    """Batch-fetch exact Steam CDN asset paths from IStoreBrowseService/GetItems/v1."""
    by_appid = {}
    batch_size = 50
    for i in range(0, len(appids), batch_size):
        chunk = appids[i : i + batch_size]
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
                ("library_capsule", "portrait_capsule"),
                ("library_capsule_2x", "portrait_capsule"),
                ("header", "header_uncropped"),
                ("main_capsule", "header_uncropped"),
            ):
                fn = assets.get(key)
                if fn:
                    urls.append((CDN_PREFIX + fmt.replace("${FILENAME}", fn), kind))
            by_appid[aid] = urls
    return by_appid


def encode_portrait(raw_bytes):
    img = Image.open(io.BytesIO(raw_bytes)).convert("RGB")
    w, h = img.size
    if h >= w:
        # Already portrait (2:3): resize cleanly without cropping text
        img = img.resize((TARGET_W, TARGET_H), Image.Resampling.LANCZOS)
    else:
        # Landscape header fallback: NEVER crop title; compose full uncropped image
        # over a softly blurred/darkened vertical matte so every letter stays readable
        bg = img.resize((TARGET_W, TARGET_H), Image.Resampling.LANCZOS).filter(ImageFilter.GaussianBlur(radius=14))
        dark = Image.new("RGB", (TARGET_W, TARGET_H), (18, 22, 29))
        bg = Image.blend(bg, dark, 0.58)
        scale = min(TARGET_W / w, TARGET_H / h)
        nw = max(1, int(round(w * scale)))
        nh = max(1, int(round(h * scale)))
        fg = img.resize((nw, nh), Image.Resampling.LANCZOS)
        bg.paste(fg, ((TARGET_W - nw) // 2, (TARGET_H - nh) // 2))
        img = bg
    buf = io.BytesIO()
    img.save(buf, format="JPEG", quality=80, optimize=True)
    return buf.getvalue(), (w, h)


def download_one(game, browse_urls, existing_by_id, force=False):
    gid = game["id"]
    appid = game["provenance"]["steam_appid"]
    out_file = OUT_DIR / f"cover-{gid}.jpg"

    if not force and out_file.exists() and out_file.stat().st_size > 1000 and gid in existing_by_id:
        prev = existing_by_id[gid]
        jpg_bytes = out_file.read_bytes()
        sha = hashlib.sha256(jpg_bytes).hexdigest()
        if sha == prev.get("sha256") and prev.get("source_kind") == "portrait_capsule":
            return {"ok": True, **prev}

    candidates = list(browse_urls.get(appid, []))
    candidates.extend([
        (f"https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/{appid}/library_600x900.jpg", "portrait_capsule"),
        (f"https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/{appid}/library_capsule.jpg", "portrait_capsule"),
        (f"https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/{appid}/header.jpg", "header_uncropped"),
    ])

    used_url = None
    used_kind = None
    jpg_bytes = None
    orig_dims = None
    seen = set()
    for u, kind in candidates:
        if u in seen:
            continue
        seen.add(u)
        try:
            raw = fetch_bytes(u)
            jpg_bytes, orig_dims = encode_portrait(raw)
            used_url = u
            used_kind = "portrait_capsule" if orig_dims[1] >= orig_dims[0] else "header_uncropped"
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
        "source_kind": used_kind,
        "source_dimensions": {"width": orig_dims[0], "height": orig_dims[1]},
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
    existing_by_id = {}
    if MANIFEST_PATH.exists():
        prev_manifest = json.loads(MANIFEST_PATH.read_text("utf-8"))
        for c in prev_manifest.get("covers", []):
            existing_by_id[c["game_id"]] = c

    appids = [g["provenance"]["steam_appid"] for g in new_games]
    print(f"Resolving exact Steam portrait capsules via IStoreBrowseService for {len(appids)} games...")
    browse_urls = fetch_store_browse_assets(appids)
    print(f"Resolved asset metadata for {len(browse_urls)}/{len(appids)} apps. Downloading (force={force})...")

    results = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
        for res in pool.map(lambda g: download_one(g, browse_urls, existing_by_id, force=force), new_games):
            results.append(res)

    failed = [r for r in results if not r["ok"]]
    ok = [r for r in results if r["ok"]]
    portrait_cnt = sum(1 for r in ok if r["source_kind"] == "portrait_capsule")
    header_cnt = sum(1 for r in ok if r["source_kind"] == "header_uncropped")
    total_bytes = sum(r["bytes"] for r in ok)
    print(
        f"Downloaded {len(ok)}/{len(new_games)} covers ({total_bytes / 1024:.1f} KiB total): "
        f"{portrait_cnt} true portrait capsules, {header_cnt} uncropped headers, {len(failed)} failed."
    )
    if failed:
        for f in failed:
            print("  FAILED:", f)
        raise SystemExit(1)

    manifest = {
        "schema_version": "questshelf.gui-covers.v1",
        "generated_at": collected.get("collected_at"),
        "count": len(ok),
        "portrait_capsule_count": portrait_cnt,
        "header_uncropped_count": header_cnt,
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
