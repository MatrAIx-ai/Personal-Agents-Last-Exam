#!/usr/bin/env python3
"""Measure the reference product's public booking page for the layout comparison, and save its picture.

    python3 dev/layout-reference.py OUT.json --shots DIR [--width 1280] [--height 900] [--settle-ms 4000]

This is step 2 of the repository's gui-layout-compare skill for the reference side. It uses the skill's own
measurement (FACTS, load and shoot from skills/env/skills/gui-layout-compare/scripts/layout_facts.py) and writes
the same JSON. It differs from running layout_facts.py directly in two things.

The state that is measured has no address of its own. The reference is Tekmetric's Online Booking page, the page
a shop's customer opens to book an appointment. The shop measured is the one whose booking ID Tekmetric prints in
its own help article "Installing Tekmetric Online Booking"; its page is public and needs no sign-in. The page is
served in one of two forms, chosen by the product: in one the list of services is on the first screen, in the
other the first screen asks "What brings you in?" and "Select service(s)" leads to the list. This script brings
either form to the list of services, which is the state this App's booking page is compared in, and prints which
form it met.

The picture at the head of that page is a photograph of a person at work. A picture of the page is kept with this
package, so the page is measured first, as it is served, and only then is the photograph taken out of the page
before its picture is taken. The facts are those of the unchanged page.

Nothing is typed into the page and nothing is sent: the script opens the page and, in one of the two forms,
clicks one row to see the list. It does not choose a service and does not press Continue.

The reference's other customer screens (the estimate a customer answers, the invoice a customer pays) open only
from a link a shop sends to one of its own customers and are not measured; evidence/layout/README.md lists them
as N/A.

Needs Python 3.9 or newer with Playwright, and Google Chrome, as the skill does. Nothing is written inside the
package except OUT.json and the picture in DIR.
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

NAME = "services"
URL = "https://booking.tekmetric.com/?shop=a895cc57-db2b-442d-9b75-f7e8a8c4edf4"

# The list of services is on the page when at least six rows with a tick box are drawn.
LISTED = r"""() => document.querySelectorAll('input[type=checkbox], [role=checkbox]').length >= 6"""

# The photograph at the head of the page is a background picture. It is replaced by a plain shade of about its
# own darkness, and a line says so, before the picture of the page is taken.
REDACT = r"""() => {
  let n = 0;
  for (const e of document.querySelectorAll('body *')) {
    const box = e.getBoundingClientRect(), style = getComputedStyle(e);
    if (box.width < 100 || box.height < 100) continue;
    if (e.tagName === 'IMG' || /url\(/.test(style.backgroundImage)) {
      if (e.tagName === 'IMG') e.removeAttribute('srcset'), e.removeAttribute('src');
      e.style.backgroundImage = 'linear-gradient(#4a5568, #1a202c)';
      const label = document.createElement('div');
      label.textContent = '[photograph of a person at work, not reproduced]';
      label.style.cssText = 'position:absolute;top:8px;left:8px;right:48px;font:12px/1.3 sans-serif;color:#e2e8f0;z-index:5';
      if (getComputedStyle(e).position === 'static') e.style.position = 'relative';
      e.appendChild(label);
      n++;
    }
  }
  return n;
}"""


async def measure(out, shots, width, height, settle_ms):
    from playwright.async_api import async_playwright

    got = {}
    os.makedirs(shots, exist_ok=True)
    relative = os.path.relpath(shots, os.path.dirname(os.path.abspath(out)) or ".")
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(channel="chrome", headless=True)
        page = await browser.new_page(viewport={"width": width, "height": height}, device_scale_factor=1)
        try:
            await load(page, URL, settle_ms)
            seen = await page.evaluate("() => (document.title + ' ' + (document.body ? document.body.innerText : '')).slice(0, 2000)")
            if CHALLENGE.search(seen):
                raise RuntimeError("the page is a bot check or queue, not the page itself")
            form = "the list of services on the first screen"
            if not await page.evaluate(LISTED):
                form = "the first screen asks what brings the customer in; 'Select service(s)' leads to the list"
                await page.get_by_text("Select service(s)", exact=True).first.click()
            await page.wait_for_function(LISTED, timeout=30000)
            await page.wait_for_timeout(1500)
            got[NAME] = await page.evaluate(FACTS)
            removed = await page.evaluate(REDACT)
            await shoot(page, os.path.join(shots, shot_name(NAME)), got[NAME])
            got[NAME]["shot"] = os.path.join(relative, shot_name(NAME))
            print(f"{summary(NAME, got[NAME])}  title \"{(await page.title()).strip()[:60]}\"", flush=True)
            print(f"form of the page met: {form}; photographs taken out of the picture: {removed}", flush=True)
        except Exception as error:  # keep the page in the output, as the skill does, so a failure cannot hide
            got[NAME] = {"facts_version": 9, "url": URL, "measurement_error": f"{type(error).__name__} {error}"[:200]}
            print(f"{NAME}: not measured: {got[NAME]['measurement_error']}", flush=True)
        await page.close()
        await browser.close()
    with open(out, "w", encoding="utf-8") as handle:
        json.dump(got, handle, indent=1)
        handle.write("\n")
    measured = sum(1 for facts in got.values() if not facts.get("measurement_error"))
    print(f"{measured} of {len(got)} pages measured -> {out}")
    return 0 if measured == len(got) else 1


def main():
    parser = argparse.ArgumentParser(description="Measure the reference's public booking page and save its picture without the photograph.")
    parser.add_argument("out", help="JSON file to write")
    parser.add_argument("--shots", required=True, metavar="DIR", help="directory for the picture")
    parser.add_argument("--width", type=int, default=1280)
    parser.add_argument("--height", type=int, default=900)
    parser.add_argument("--settle-ms", type=int, default=4000)
    args = parser.parse_args()
    sys.exit(asyncio.run(measure(args.out, args.shots, args.width, args.height, args.settle_ms)))


if __name__ == "__main__":
    main()
