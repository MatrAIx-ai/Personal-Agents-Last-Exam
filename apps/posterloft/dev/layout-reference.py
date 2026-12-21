#!/usr/bin/env python3
"""Measure and picture the reference pages of the Posterloft layout comparison.

For each page this does what skills/env/skills/gui-layout-compare/scripts/layout_facts.py does: the same
load, the same FACTS and the same picture. The page is measured as it loads. Only then, before the
pictures, the site's cookie notice is hidden and portrait photographs are blurred, so that the committed
pictures show the page and no one's face. It also saves each page's first screen at the evidence viewport.

Needs network access and the pinned Playwright of tests/gui_layout_compare/requirements.txt:

    uv run --with playwright==1.56.0 python3 apps/posterloft/dev/layout-reference.py

Writes, under apps/posterloft/evidence/:
    layout/reference.json, layout/shots-ref/NAME-HASH.jpg   the facts and pictures layout_compare.py reads
    gui/reference/NAME.jpg, gui/reference/reference.json    the first screen, with address, title and time
"""
import asyncio
import datetime
import json
import os
import sys

APP = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ROOT = os.path.dirname(os.path.dirname(APP))
sys.path.insert(0, os.path.join(ROOT, "skills", "env", "skills", "gui-layout-compare", "scripts"))
import layout_facts as tool  # noqa: E402

WIDTH, HEIGHT, SETTLE_MS = 1440, 900, 3000
PAGES = [
    ("program-week", "https://neurips.cc/virtual/2026/loc/atlanta/calendar",
     "The whole conference, one column per day"),
    ("program-day", "https://neurips.cc/virtual/2026/loc/atlanta/day/12/10",
     "One day: time grid, event filters, one card per event"),
    ("paper-detail", "https://neurips.cc/virtual/2026/poster/139353",
     "One poster: when and where, title, authors, abstract"),
]
# After the measurement: hide the fixed cookie notice, blur photographs of people. Returns what it touched.
TIDY = r"""() => {
  const out = {notice_hidden: 0, portraits_blurred: 0};
  for (const n of document.querySelectorAll('body *')) {
    const s = getComputedStyle(n);
    if ((s.position === 'fixed' || s.position === 'sticky') && /\bcookies?\b/i.test(n.innerText || '') && (n.innerText || '').length < 400) {
      n.style.setProperty('display', 'none', 'important'); out.notice_hidden += 1;
    }
  }
  for (const img of document.querySelectorAll('img')) {
    const r = img.getBoundingClientRect();
    if (img.closest('nav, header, footer') || r.width < 60 || r.height < 60) continue;
    const ratio = r.width / r.height;
    if (ratio > 0.5 && ratio < 1.6) { img.style.filter = 'blur(14px)'; out.portraits_blurred += 1; }
  }
  return out;
}"""


async def main():
    from playwright.async_api import async_playwright

    layout = os.path.join(APP, "evidence", "layout")
    shots = os.path.join(layout, "shots-ref")
    screens = os.path.join(APP, "evidence", "gui", "reference")
    os.makedirs(shots, exist_ok=True)
    os.makedirs(screens, exist_ok=True)
    facts, index = {}, {"viewport": {"width": WIDTH, "height": HEIGHT}, "settle_ms": SETTLE_MS, "pages": []}
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(headless=True)
        index["browser"] = f"Chromium {browser.version}"
        for name, url, shows in PAGES:
            page = await browser.new_page(viewport={"width": WIDTH, "height": HEIGHT}, device_scale_factor=1)
            await tool.load(page, url, SETTLE_MS)
            seen = await page.evaluate(
                "() => (document.title + ' ' + (document.body ? document.body.innerText : '')).slice(0, 2000)")
            if tool.CHALLENGE.search(seen):
                sys.exit(f"{name}: the page is a bot check or queue, not the page itself")
            facts[name] = await page.evaluate(tool.FACTS)
            tidied = await page.evaluate(TIDY)
            await tool.shoot(page, os.path.join(shots, tool.shot_name(name)), facts[name])
            facts[name]["shot"] = os.path.join("shots-ref", tool.shot_name(name))
            await page.evaluate("window.scrollTo(0, 0)")
            await page.screenshot(path=os.path.join(screens, name + ".jpg"), type="jpeg", quality=85)
            title = (await page.title()).strip()
            index["pages"].append({
                "name": name, "file": name + ".jpg", "source_url": page.url, "title": title, "shows": shows,
                "captured_at": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
                **tidied})
            print(f"{tool.summary(name, facts[name])}  title \"{title[:60]}\"  {tidied}", flush=True)
            await page.close()
        await browser.close()
    with open(os.path.join(layout, "reference.json"), "w") as fh:
        json.dump(facts, fh, indent=1)
    with open(os.path.join(screens, "reference.json"), "w") as fh:
        json.dump(index, fh, indent=1)
        fh.write("\n")
    print(f"{len(facts)} pages -> {os.path.relpath(layout, ROOT)}/reference.json and {os.path.relpath(screens, ROOT)}/")


if __name__ == "__main__":
    asyncio.run(main())
