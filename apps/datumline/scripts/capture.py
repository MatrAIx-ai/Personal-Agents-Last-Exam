#!/usr/bin/env python3
"""Capture FACTS v9 and full-page screenshots across all 7 core NOAA Tides & Currents pairs.

Usage:
  python3 apps/datumline/scripts/capture.py                    # Refresh missing/all live NOAA reference pages
  python3 apps/datumline/scripts/capture.py <host_access_url>  # Measure candidate App on 1280x800 and 390x844
"""

import asyncio
import json
import os
import sys
from pathlib import Path

sys.path.insert(0, "skills/env/skills/gui-layout-compare/scripts")
from layout_facts import FACTS, load
from playwright.async_api import async_playwright

ROOT = Path("apps/datumline/evidence/layout")

PAIRS = [
    ("home", "https://tidesandcurrents.noaa.gov/", "/"),
    ("stations_index", "https://tidesandcurrents.noaa.gov/stations.html?type=Water+Levels", "/stations"),
    ("station_home", "https://tidesandcurrents.noaa.gov/stationhome.html?id=9414290", "/station/9414290"),
    ("water_levels", "https://tidesandcurrents.noaa.gov/waterlevels.html?id=9414290", "/station/9414290/water-levels"),
    ("tide_predictions", "https://tidesandcurrents.noaa.gov/noaatidepredictions.html?id=9414290", "/station/9414290/predictions"),
    ("currents_search", "https://tidesandcurrents.noaa.gov/noaacurrents/stations.html?q=SFB1203", "/currents?q=SFB1203"),
    ("current_predictions", "https://tidesandcurrents.noaa.gov/noaacurrents/predictions.html?id=SFB1203_18", "/currents/predictions?id=SFB1203_18"),
]


async def main():
    is_ref = len(sys.argv) == 1
    refresh_all = "--all" in sys.argv
    access_url = None if is_ref else sys.argv[1]
    proxy_url = os.environ.get("HTTPS_PROXY") or os.environ.get("HTTP_PROXY")
    launch_kw = {"channel": "chrome", "headless": True}
    if is_ref and proxy_url:
        launch_kw["proxy"] = {"server": proxy_url}

    async with async_playwright() as pw:
        browser = await pw.chromium.launch(**launch_kw)
        print("Browser:", browser.version, flush=True)

        for w, h, folder in [(1280, 800, ROOT), (390, 844, ROOT / "mobile")]:
            folder.mkdir(parents=True, exist_ok=True)
            kind = "reference" if is_ref else "candidate"
            (folder / kind).mkdir(parents=True, exist_ok=True)

            existing = {}
            ref_file = folder / "reference.json"
            if is_ref and ref_file.exists():
                old = json.loads(ref_file.read_text())
                # Migrate renamed currents_list -> currents_search cleanly if screenshot exists
                if "currents_list" in old and "currents_search" not in old:
                    entry = dict(old["currents_list"])
                    old_shot = folder / "reference/currents_list.jpg"
                    new_shot = folder / "reference/currents_search.jpg"
                    if old_shot.exists() and not new_shot.exists():
                        new_shot.write_bytes(old_shot.read_bytes())
                    entry["shot"] = "reference/currents_search.jpg"
                    old["currents_search"] = entry
                existing = old

            ctx = await browser.new_context(viewport={"width": w, "height": h}, device_scale_factor=1)
            if not is_ref:
                boot = await ctx.new_page()
                await boot.goto(access_url, wait_until="networkidle", timeout=30000)
                await boot.wait_for_selector("main[data-version]:not([inert])")
                await boot.close()

            out = {}
            for key, ref_url, cand_hash in PAIRS:
                if is_ref and not refresh_all and key in existing and (folder / existing[key].get("shot", "")).exists():
                    out[key] = existing[key]
                    print(f"[{w}x{h}] reused frozen reference {key} ({existing[key]['url']})", flush=True)
                    continue

                page = await ctx.new_page()
                target_url = ref_url if is_ref else (access_url.split("#")[0] + "#" + cand_hash)
                await load(page, target_url, 6500 if is_ref else 900)
                if not is_ref:
                    await page.wait_for_selector("main[data-version]:not([inert])")
                facts = await page.evaluate(FACTS)
                facts["url"] = target_url
                facts["shot"] = f"{kind}/{key}.jpg"
                clip_h = min(4000, max(h, facts["scroll_h"]))
                await page.screenshot(
                    path=folder / facts["shot"],
                    type="jpeg",
                    quality=78,
                    clip={"x": 0, "y": 0, "width": w, "height": clip_h},
                )
                print(f"[{w}x{h}] captured {kind} {key}: scroll_h={facts['scroll_h']} top={facts['top']['h']} cols={facts['columns']['n']}", flush=True)
                await page.close()
                out[key] = facts

            (folder / f"{kind}.json").write_text(json.dumps(out, indent=1) + "\n")
            await ctx.close()

        await browser.close()


if __name__ == "__main__":
    asyncio.run(main())
