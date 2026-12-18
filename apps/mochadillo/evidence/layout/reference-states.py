#!/usr/bin/env python3
"""Reach the reference states named in reference.json on the live reference site and measure them.

    python3 apps/mochadillo/evidence/layout/reference-states.py BASE_URL SEARCH_TEXT OUT.json
            [--pages FILE] [--shots DIR] [--settle-ms 4000]

BASE_URL is the reference site's origin and SEARCH_TEXT the place typed into its store locator. The pages and their
paths come from --pages (default: reference.json beside this script). All pages share one anonymous browser context
at 390 x 844 (Playwright's Chromium). The store locator ('stores') opens first: the cookie banner is accepted for this
session, SEARCH_TEXT is typed into the search box and the result is measured. Every other page opens at its path.
FACTS, shoot() and the bot-check test come from the skill's layout_facts.py, so OUT.json has its shape. Nothing is
signed in to and nothing is bought. --shots saves pictures of the reference pages, which are third-party material,
so it must name a folder outside the repository.
"""
import argparse
import asyncio
import json
import os
import sys
from importlib.metadata import version
from urllib.parse import urlsplit

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", "..", "..", ".."))
sys.path.insert(0, os.path.join(ROOT, "skills", "env", "skills", "gui-layout-compare", "scripts"))
import layout_facts as LF  # noqa: E402

W, H = 390, 844
SEARCH_PAGE = "stores"
SEARCH_BOX = ('input[type="search"], input[placeholder*="Find" i], input[aria-label*="location" i], '
              'input[name*="search" i], input[type="text"]')
CONSENT = ("Agree", "Accept all", "Accept")


def at(base, url, query=True):
    p = urlsplit(url)
    return base + p.path + ("?" + p.query if query and p.query else "")


async def measure(page, name, got, out_dir, shots):
    seen = await page.evaluate("() => (document.title + ' ' + (document.body ? document.body.innerText : '')).slice(0, 2000)")
    if LF.CHALLENGE.search(seen):
        got[name] = {"facts_version": 9, "url": page.url, "measurement_error": "the page is a bot check or queue, not the page itself"}
        print(f"{name}: not measured: bot check", flush=True)
        return
    f = await page.evaluate(LF.FACTS)
    if shots:
        path = os.path.join(shots, LF.shot_name(name))
        await LF.shoot(page, path, f)
        f["shot"] = os.path.relpath(path, out_dir)
    got[name] = f
    print(f'{LF.summary(name, f)}  title "{(await page.title()).strip()[:60]}"  url {page.url}', flush=True)


async def search(page, text):
    for label in CONSENT:
        if await LF.click(page, label, 800):
            print("cookie banner:", label, flush=True)
            break
    box = await page.query_selector(SEARCH_BOX)
    if not box:
        raise RuntimeError("no search box on the store locator")
    await box.fill(text)
    await box.press("Enter")
    try:
        await page.wait_for_load_state("networkidle", timeout=15000)
    except Exception:
        pass
    await page.wait_for_timeout(7000)


async def run(base, text, pages, out, shots, settle):
    from playwright.async_api import async_playwright
    out_dir = os.path.dirname(os.path.abspath(out))
    got = {}
    order = [n for n in pages if n == SEARCH_PAGE] + [n for n in pages if n != SEARCH_PAGE]
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(headless=True)
        print("playwright", version("playwright"), "chromium", browser.version, flush=True)
        ctx = await browser.new_context(viewport={"width": W, "height": H}, device_scale_factor=1)
        page = await ctx.new_page()
        for name in order:
            url = at(base, pages[name], query=name != SEARCH_PAGE)
            try:
                await LF.load(page, url, settle)
                if name == SEARCH_PAGE:
                    await search(page, text)
                await measure(page, name, got, out_dir, shots)
            except Exception as e:
                got[name] = {"facts_version": 9, "url": url, "measurement_error": f"{type(e).__name__} {e}"[:200]}
                print(f"{name}: not measured: {got[name]['measurement_error']}", flush=True)
        await browser.close()
    with open(out, "w") as fh:
        json.dump(got, fh, indent=1)
    print(f"{sum('measurement_error' not in f for f in got.values())} of {len(order)} pages measured -> {out}", flush=True)


def main():
    ap = argparse.ArgumentParser(description="Measure the reference states of reference.json on the live site.")
    ap.add_argument("base", help="the reference site's origin, such as https://www.example.com")
    ap.add_argument("search", help="the place typed into the store locator's search box")
    ap.add_argument("out", help="JSON file to write")
    ap.add_argument("--pages", default=os.path.join(HERE, "reference.json"), help="facts file naming the pages and their URLs")
    ap.add_argument("--shots", metavar="DIR", help="save a picture of each page in DIR (outside the repository)")
    ap.add_argument("--settle-ms", type=int, default=4000, help="wait after each load before measuring")
    a = ap.parse_args()
    shots = os.path.abspath(a.shots) if a.shots else None
    if shots and os.path.commonpath([shots, ROOT]) == ROOT:
        sys.exit("--shots must name a folder outside the repository: the pictures are third-party material")
    if shots:
        os.makedirs(shots, exist_ok=True)
    with open(a.pages) as fh:
        pages = {name: f["url"] for name, f in json.load(fh).items()}
    asyncio.run(run(a.base.rstrip("/"), a.search, pages, a.out, shots, a.settle_ms))


if __name__ == "__main__":
    main()
