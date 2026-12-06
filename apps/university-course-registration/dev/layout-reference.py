#!/usr/bin/env python3
"""Measure the two public reference pages for the layout comparison, and save their pictures without instructor names.

    python3 dev/layout-reference.py OUT.json --shots DIR [--width 1280] [--height 900] [--settle-ms 6000]

This is step 2 of the repository's gui-layout-compare skill for the reference side. It uses the skill's own
measurement (FACTS, load and shoot from skills/env/skills/gui-layout-compare/scripts/layout_facts.py) and writes the
same JSON. It differs from running layout_facts.py directly in one thing: the reference is a public class schedule
that prints the name of each class's instructor, and a picture of it is committed with this package. So each page is
measured first, as it is served, and only then are the instructor names replaced in the page before its picture is
taken. The facts are those of the unchanged page.

The pages, and why these two:
  catalog  the class search for one term and one subject (Spring 2027, Computer Science): compared with this App's
           Catalog filtered to the Computer Science department
  course   the class page of one lecture (COMPSCI 61B, Data Structures): compared with this App's page for CS240,
           Data Structures

The reference's enrollment screens (cart, enroll, swap, drop, waitlist) are behind a student sign-in and are not
measured; evidence/layout/README.md lists them as N/A.

Needs Python 3.9 or newer with Playwright, and Google Chrome, as the skill does. Nothing is written inside the
package except OUT.json and the pictures in DIR.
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
    ("catalog", "https://classes.berkeley.edu/search/class?f%5B0%5D=term%3A8589&f%5B1%5D=subject_area%3A5582"),
    ("course", "https://classes.berkeley.edu/content/2027-spring-compsci-61b-001-lec-001"),
]

# The search page covers its list with a "Loading results." notice while it reads; wait until that is gone.
SETTLED = r"""() => ![...document.querySelectorAll('body *')].some(e => {
  if (e.children.length || !/^\s*Loading results\.?\s*$/.test(e.textContent)) return false;
  const box = e.getBoundingClientRect(), style = getComputedStyle(e);
  return box.width > 0 && box.height > 0 && style.visibility !== 'hidden' && style.display !== 'none' && Number(style.opacity) > 0;
})"""

# Personal data is taken out of the picture before it is taken: the instructor of each class, and the box that
# lists an instructor's other classes. The text put in its place has about the same length.
REDACT = r"""() => {
  let n = 0;
  for (const e of document.querySelectorAll('[class*=instructors]')) { e.textContent = ' [instructor name removed]'; n++; }
  for (const h of document.querySelectorAll('h2, h3, h4, .field-label, strong, button, summary, a')) {
    if (/^other classes by/i.test(h.textContent.trim())) { h.textContent = 'Other classes by [instructor name removed]'; n++; }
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
        for name, url in PAGES:
            page = await browser.new_page(viewport={"width": width, "height": height}, device_scale_factor=1)
            try:
                await load(page, url, settle_ms)
                await page.wait_for_function(SETTLED, timeout=60000)
                await page.wait_for_timeout(1000)
                seen = await page.evaluate("() => (document.title + ' ' + (document.body ? document.body.innerText : '')).slice(0, 2000)")
                if CHALLENGE.search(seen):
                    raise RuntimeError("the page is a bot check or queue, not the page itself")
                got[name] = await page.evaluate(FACTS)
                removed = await page.evaluate(REDACT)
                await shoot(page, os.path.join(shots, shot_name(name)), got[name])
                got[name]["shot"] = os.path.join(relative, shot_name(name))
                print(f"{summary(name, got[name])}  title \"{(await page.title()).strip()[:60]}\"  names removed from the picture: {removed}", flush=True)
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
    parser = argparse.ArgumentParser(description="Measure the public reference pages and save their pictures without instructor names.")
    parser.add_argument("out", help="JSON file to write")
    parser.add_argument("--shots", required=True, metavar="DIR", help="directory for the pictures")
    parser.add_argument("--width", type=int, default=1280)
    parser.add_argument("--height", type=int, default=900)
    parser.add_argument("--settle-ms", type=int, default=6000)
    args = parser.parse_args()
    sys.exit(asyncio.run(measure(args.out, args.shots, args.width, args.height, args.settle_ms)))


if __name__ == "__main__":
    main()
