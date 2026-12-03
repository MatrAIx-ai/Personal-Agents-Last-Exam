"""Reach the Counterline states of pairs 01-03 as tests/evidence.capture.cjs sequence 8 does, then evaluate FACTS
from layout_facts.py and save a picture with its shoot(), in layout_facts.py's JSON shape.
usage: candidate.py SCRIPTS_DIR ACCESS_URL OUT_DIR
It also measures 03-help-search, which evidence/layout/ leaves out (see README.md)."""
import asyncio, json, os, sys
sys.path.insert(0, sys.argv[1])
from layout_facts import FACTS, shoot, shot_name, summary
from playwright.async_api import async_playwright

ACCESS, OUT = sys.argv[2], sys.argv[3]
SETTLE = 1200

async def main():
    shots = os.path.join(OUT, "shots-app"); os.makedirs(shots, exist_ok=True)
    got = {1280: {}, 390: {}}
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(headless=True)
        print("browser", browser.version)
        ctx = await browser.new_context(viewport={"width": 1280, "height": 800}, device_scale_factor=1,
                                        timezone_id="America/New_York", locale="en-US")
        page = await ctx.new_page()
        await page.goto(ACCESS)
        await page.wait_for_selector('#status:has-text("Ready")')
        idle = lambda: page.locator("#app[aria-busy=false]").wait_for()

        async def measure(name, width):
            await page.evaluate("document.fonts.ready")
            await page.wait_for_timeout(SETTLE)
            f = await page.evaluate(FACTS)
            f["url"] = page.url.split("#")[0] + " (state: " + name + ")"
            await shoot(page, os.path.join(shots, shot_name(name)), f)
            f["shot"] = os.path.join("shots-app", shot_name(name))
            got[width][name] = f
            print(summary(name, f), ' title "%s"' % (await page.title()))

        await page.click('nav button:has-text("Help center")'); await idle()
        await page.fill('input[aria-label="Search help"]', "fee")
        await page.press('input[aria-label="Search help"]', "Enter"); await idle()
        await measure("03-help-search", 1280)
        await page.click('.case-row:has-text("Questions about your annual fee")'); await idle()
        await page.get_by_text("Account Review team handles fee reviews").wait_for()
        await measure("01-help-article-1280", 1280)
        await page.set_viewport_size({"width": 390, "height": 844})
        await measure("02-help-article-390", 390)
        await browser.close()
    for w, d in got.items():
        with open(os.path.join(OUT, "candidate-%d.json" % w), "w") as fh:
            json.dump(d, fh, indent=1)

asyncio.run(main())
