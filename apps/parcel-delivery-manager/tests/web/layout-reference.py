#!/usr/bin/env python3
"""Measure the public reference page for the layout comparison, as a visitor sees it.

    python3 tests/web/layout-reference.py OUT.json --shots DIR [--width 1280] [--height 800] [--settle-ms 6000]

This is step 2 of the repository's gui-layout-compare skill for the reference side. It uses the skill's own
measurement (FACTS, load and shoot from skills/env/skills/gui-layout-compare/scripts/layout_facts.py) and writes the
same JSON. It differs from running layout_facts.py directly in two things, both about what is on the page when it is
measured:

  1. The site opens with a cookie notice over the lower half of the window. A visitor answers it before using the
     page, so it is answered here too, with "Reject optional cookies". The notice is drawn in a shadow tree, where
     the skill's own --click does not look.
  2. The list of locations is filled in after the page has loaded. The page is measured once the list is there.

The page, and why this one:
  locations  the carrier's location finder with its results for one place (FedEx, "Find FedEx locations", searched
             for Hartford, CT): compared with this App's Pickup points page, /locations

It is the one page of the two carriers the approved proposal cites that is both a screen of the product in use and
open without an account. Their tracking pages need the tracking number of a real shipment and refuse an automated
browser; the screens for changing a delivery are behind a sign-in. evidence/layout/README.md lists those as N/A.

Nothing on the page is personal data: it lists the carrier's own locations. Nothing is removed from the picture.

Needs Python 3.9 or newer with Playwright and a Chromium it can start, as the skill does with --browser chromium.
Nothing is written inside the package except OUT.json and the pictures in DIR.
"""
import argparse
import asyncio
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))


def skill_scripts():
    directory = HERE
    while True:
        candidate = os.path.join(directory, "skills", "env", "skills", "gui-layout-compare", "scripts")
        if os.path.exists(os.path.join(candidate, "layout_facts.py")):
            return candidate
        parent = os.path.dirname(directory)
        if parent == directory:
            raise SystemExit("Run inside the public PALE checkout: the gui-layout-compare skill was not found.")
        directory = parent


sys.path.insert(0, skill_scripts())
from layout_facts import CHALLENGE, FACTS, load, shoot, shot_name, summary  # noqa: E402

PAGES = [
    ("locations", "https://local.fedex.com/en/search?q=Hartford%2C+CT"),
]

# The results are listed: the page says how many locations it found, and the first of them is drawn.
LISTED = r"""() => /\d+\s+locations?\s+near/i.test(document.body.innerText)
  && [...document.querySelectorAll('[class*=Locator-results] *')].some(e => e.getBoundingClientRect().height > 60)"""


async def measure(out, shots, width, height, settle_ms):
    from playwright.async_api import async_playwright

    got = {}
    os.makedirs(shots, exist_ok=True)
    relative = os.path.relpath(shots, os.path.dirname(os.path.abspath(out)) or ".")
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(headless=True)
        for name, url in PAGES:
            page = await browser.new_page(viewport={"width": width, "height": height}, device_scale_factor=1)
            refused = []
            page.on("requestfailed", lambda request: refused.append(request.url))
            try:
                await load(page, url, settle_ms)
                await page.wait_for_function(LISTED, timeout=60000)
                notice = page.get_by_role("button", name="Reject optional cookies")
                answered = await notice.count() > 0
                if answered:
                    await notice.first.click()
                    await notice.first.wait_for(state="hidden", timeout=15000)
                await page.wait_for_timeout(1500)
                seen = await page.evaluate("() => (document.title + ' ' + (document.body ? document.body.innerText : '')).slice(0, 2000)")
                if CHALLENGE.search(seen):
                    raise RuntimeError("the page is a bot check or queue, not the page itself")
                got[name] = await page.evaluate(FACTS)
                await shoot(page, os.path.join(shots, shot_name(name)), got[name])
                got[name]["shot"] = os.path.join(relative, shot_name(name))
                hosts = sorted({address.split("/")[2] for address in refused if "//" in address})
                print(f"{summary(name, got[name])}  title \"{(await page.title()).strip()[:60]}\"  cookie notice answered: {'yes' if answered else 'not shown'}"
                      f"  requests that failed: {len(refused)}{' (' + ', '.join(hosts) + ')' if hosts else ''}", flush=True)
            except Exception as error:  # keep the page in the output, as the skill does, so a failure cannot hide
                got[name] = {"facts_version": 9, "url": url, "measurement_error": f"{type(error).__name__} {error}"[:200]}
                print(f"{name}: not measured: {got[name]['measurement_error']}", flush=True)
            await page.close()
        await browser.close()
    with open(out, "w", encoding="utf-8") as handle:
        json.dump(got, handle, indent=1)
        handle.write("\n")
    measured = sum(1 for facts in got.values() if not facts.get("measurement_error"))
    print(f"{measured} of {len(got)} pages measured -> {out}")
    return 0 if measured == len(got) else 1


def main():
    parser = argparse.ArgumentParser(description="Measure the public reference page as a visitor sees it.")
    parser.add_argument("out", help="JSON file to write")
    parser.add_argument("--shots", required=True, metavar="DIR", help="directory for the pictures")
    parser.add_argument("--width", type=int, default=1280)
    parser.add_argument("--height", type=int, default=800)
    parser.add_argument("--settle-ms", type=int, default=6000)
    args = parser.parse_args()
    sys.exit(asyncio.run(measure(args.out, args.shots, args.width, args.height, args.settle_ms)))


if __name__ == "__main__":
    main()
