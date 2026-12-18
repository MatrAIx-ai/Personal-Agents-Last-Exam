#!/usr/bin/env python3
"""Measure the states that need a form, with the skill's own FACTS, load, shoot and shot_name (scripts/layout_facts.py).

    python3 forms.py ref OUT.json SHOTS_DIR
    python3 forms.py app OUT.json SHOTS_DIR HOSTS.json

Run from the repository root: it imports the skill's scripts from skills/env/skills/gui-layout-compare/scripts
(or from LAYOUT_SCRIPTS). HOSTS.json is what capture/ridgelog-hosts.cjs writes.

permit-availability, as in the GUI evidence:
  ref  Recreation.gov Desolation Wilderness (233261): zone "01 Rockbound Lake", group of 2 (reference-w4-02).
  app  Ridgelog's Larkspur Wilderness overnight permit: zone Copper Lakes, group of 5, Friday, July 17 (w4-book-01).
Writes the same JSON shape as layout_facts.py (facts, or a measurement_error, and the picture's path).
"""
import asyncio, json, os, sys
sys.path.insert(0, os.environ.get("LAYOUT_SCRIPTS", "skills/env/skills/gui-layout-compare/scripts"))
from layout_facts import FACTS, CHALLENGE, load, shoot, shot_name, summary  # noqa: E402
from playwright.async_api import async_playwright  # noqa: E402

VIEW = {"viewport": {"width": 1360, "height": 900}, "device_scale_factor": 1}
SETTLE = 1200


async def ridgelog_idle(page):
    await page.wait_for_function("() => document.querySelector('#app')?.getAttribute('aria-busy') === 'false'")
    await page.wait_for_timeout(SETTLE)


async def main(side, out, shots, hosts=None):
    os.makedirs(shots, exist_ok=True)
    rel = os.path.relpath(shots, os.path.dirname(os.path.abspath(out)))
    name, got = "permit-availability", {}
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(channel="chrome", headless=True)
        ctx = await browser.new_context(**VIEW)
        page = await ctx.new_page()
        try:
            if side == "ref":
                url = "https://www.recreation.gov/permits/233261"
                await load(page, url, SETTLE)
                await page.select_option("#division-selection", label="01 Rockbound Lake")
                await page.wait_for_timeout(SETTLE)
                for _ in range(2):
                    await page.click("button[aria-label='Add members']")
                    await page.wait_for_timeout(400)
                await page.wait_for_timeout(SETTLE)
                group = await page.evaluate("() => { const b = document.querySelector(\"button[aria-label='Add members']\");"
                                            " for (let n = b; n; n = n.parentElement) { const i = n.querySelector('input');"
                                            " if (i) return i.value; } return '?'; }")
                zone = await page.evaluate("() => { const s = document.querySelector('#division-selection');"
                                           " return s.options[s.selectedIndex].textContent.trim(); }")
                state = "zone " + zone + ", group of " + group
            else:
                h = json.load(open(hosts))
                await load(page, h["a"], SETTLE)  # the access URL: opens the session, as --first does
                base = h["a"].split("#")[0]
                url = base + "#/permit-type/pt-larkspur-overnight"
                await load(page, url, SETTLE)
                await ridgelog_idle(page)
                await page.select_option("select[name=zone_id]", "zone-copper-lakes")
                await ridgelog_idle(page)
                while int(await page.get_attribute("[data-group]", "data-group")) < 5:
                    await page.click("[data-action=group-up]")
                    await ridgelog_idle(page)
                await page.click('.cal [data-date="2026-07-17"]')
                await ridgelog_idle(page)
                state = "zone Copper Lakes, group of " + await page.get_attribute("[data-group]", "data-group") + ", selected " \
                    + await page.get_attribute("[data-selected-date]", "data-selected-date")
            seen = await page.evaluate("() => (document.title + ' ' + document.body.innerText).slice(0, 2000)")
            if CHALLENGE.search(seen):
                got[name] = {"facts_version": 9, "url": url, "measurement_error": "the page is a bot check or queue, not the page itself"}
            else:
                got[name] = await page.evaluate(FACTS)
                await shoot(page, os.path.join(shots, shot_name(name)), got[name])
                got[name]["shot"] = os.path.join(rel, shot_name(name))
                print(summary(name, got[name]) + '  title "' + (await page.title())[:60] + '"  state: ' + state, flush=True)
        except Exception as e:
            got[name] = {"facts_version": 9, "url": page.url, "measurement_error": f"{type(e).__name__} {e}"[:200]}
            print(f"{name}: not measured: {got[name]['measurement_error']}", flush=True)
        await browser.close()
    json.dump(got, open(out, "w"), indent=1)


if __name__ == "__main__":
    asyncio.run(main(*sys.argv[1:]))
