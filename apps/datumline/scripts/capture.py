"""Run from repository root. Use installed PALE facts without altering scoring."""

import asyncio
import json
import sys
from pathlib import Path

sys.path.insert(0, "skills/env/skills/gui-layout-compare/scripts")
from layout_facts import FACTS, load
from playwright.async_api import async_playwright

root = Path("apps/datumline/evidence/layout")
paths = dict(
    stations_index="/",
    station_home="/station/9414290",
    water_levels="/station/9414290/water-levels",
    tide_predictions="/station/9414290/predictions",
    currents_list="/currents",
)


async def main():
    ref = len(sys.argv) == 1
    async with async_playwright() as pw:
        b = await pw.chromium.launch(channel="chrome")
        print(b.version)
        for w, h, folder in [(1280, 800, root), (390, 844, root / "mobile")]:
            ctx = await b.new_context(viewport=dict(width=w, height=h))
            old = json.loads(
                (folder / ("deprecated.json" if ref else "reference.json")).read_text()
            )
            if not ref:
                page = await ctx.new_page()
                await page.goto(sys.argv[1])
                await page.wait_for_selector("main a")

            async def snap(key):
                page = await ctx.new_page()
                url = (
                    old[key]["url"]
                    if ref
                    else sys.argv[1].split("#")[0] + "#" + paths[key]
                )
                if ref and key == "currents_list":
                    url = "https://tidesandcurrents.noaa.gov/noaacurrents/stations.html?q=SFB1203"
                await load(page, url, 3200 if ref else 700)
                if not ref:
                    await page.wait_for_selector("main a")
                print(
                    w,
                    key,
                    page.url,
                    await page.title(),
                    (await page.locator("body").inner_text())[:250],
                    flush=True,
                )
                facts = await page.evaluate(FACTS)
                facts["url"] = url
                kind = "reference" if ref else "candidate"
                facts["shot"] = kind + "/" + key + ".jpg"
                (folder / kind).mkdir(exist_ok=True)
                await page.screenshot(
                    path=folder / facts["shot"], full_page=True, type="jpeg", quality=79
                )
                await page.close()
                return facts

            results = await asyncio.gather(*[snap(k) for k in paths])
            (folder / ("reference.json" if ref else "candidate.json")).write_text(
                json.dumps(dict(zip(paths, results)), indent=1) + "\n"
            )
            await ctx.close()
        await b.close()


asyncio.run(main())
