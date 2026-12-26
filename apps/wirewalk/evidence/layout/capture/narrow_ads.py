#!/usr/bin/env python3
"""Measure the two saved X phone pages again with their ad and the capture's hover labels hidden, to state which facts
they enter. The phone counterpart of ads.py.

    python3 apps/wirewalk/evidence/layout/capture/narrow_ads.py \
        --skill skills/env/skills/gui-layout-compare/scripts --raw RAW_DIR --mhtml MHTML_DIR --out HIDDEN.json
    python3 skills/env/skills/gui-layout-compare/scripts/layout_compare.py HIDDEN.json \
        apps/wirewalk/evidence/layout/narrow/candidate.json --no-report

The phone pairs measure the saved pages as they are; this check does not change them. For each page:
- the skill's own load() opens it in installed Chrome at 390 x 844, and the skill's own FACTS must equal the raw
  measurement in RAW_DIR/reference.json (as narrow.py requires), so the check starts from the measured state;
- what is marked: a post labelled "Ad" or "Promoted" in the first 2400 px; a hover label X shows in a tooltip layer
  (role "tooltip"; on Bookmarks the "Back" label under the back arrow); and on Bookmarks the dark title label at
  the bottom of the first large link card, which appeared as a hover tooltip when the page was saved;
- they are hidden (display: none), FACTS is evaluated again, and the result is written with the page's public
  address, like reference.json.
It prints what it found on each page, by kind and size only.
"""
import argparse
import asyncio
import importlib.util
import json
import os
import sys

sys.dont_write_bytecode = True  # loading narrow.py and the skill's script must leave no __pycache__ in the package

from playwright.async_api import async_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
FIND = """(name) => {
  const out = [], top = n => n.getBoundingClientRect().top + scrollY;
  for (const t of document.querySelectorAll('[data-testid="tweet"]')) {
    const label = [...t.querySelectorAll('span')].some(x => /^(Ad|Promoted)$/.test(x.textContent.trim()));
    if (label && top(t) < 2400) out.push({kind: 'promoted post', el: t.closest('[data-testid="cellInnerDiv"]') || t});
  }
  for (const n of document.querySelectorAll('[role="tooltip"]')) out.push({kind: 'hover label (tooltip layer)', el: n});
  const card = name === 'bookmarks' && document.querySelector('[data-testid="card.layoutLarge.media"]');
  if (card) {
    const pill = [...card.querySelectorAll('*')].find(n => getComputedStyle(n).position === 'absolute' && n.textContent.trim()
      && n.getBoundingClientRect().height <= 60);
    if (pill) out.push({kind: 'link-card title label', el: pill});
  }
  for (const x of out) x.el.setAttribute('data-hidden-check', '');
  return out.map(x => x.kind + ', ' + Math.round(x.el.getBoundingClientRect().width) + ' x ' + Math.round(x.el.getBoundingClientRect().height) + ' px at y ' + Math.round(top(x.el)));
}"""


def load_module(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


async def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    for name in ("--skill", "--raw", "--mhtml", "--out"):
        ap.add_argument(name, required=True)
    a = ap.parse_args()
    lf = load_module("layout_facts", os.path.join(a.skill, "layout_facts.py"))
    narrow = load_module("narrow", os.path.join(HERE, "narrow.py"))
    raw = json.load(open(os.path.join(a.raw, "reference.json")))
    result = {}
    async with async_playwright() as p:
        browser = await p.chromium.launch(channel="chrome", headless=True)
        for name, facts in raw.items():
            ctx = await browser.new_context(viewport=narrow.VIEW, device_scale_factor=1)
            page = await ctx.new_page()
            try:
                await lf.load(page, "file://" + os.path.abspath(os.path.join(a.mhtml, narrow.PAGES[name])), 1200)
                if not narrow.publish.same(facts, await page.evaluate(lf.FACTS)):
                    raise SystemExit(f"{name}: the page measures differently now than in the raw facts; measure again")
                found = await page.evaluate(FIND, name)
                await page.evaluate("() => { const s = document.createElement('style'); s.textContent = '[data-hidden-check]{display:none !important}'; document.head.append(s); }")
                await page.wait_for_timeout(300)
                result[name] = {**await page.evaluate(lf.FACTS), "url": narrow.PUBLIC[name]}
                print(f"{name}: " + ("; ".join(found) if found else "nothing found"))
            finally:
                await ctx.close()
        await browser.close()
    with open(a.out, "w") as fh:
        fh.write(json.dumps(result, indent=1) + "\n")


if __name__ == "__main__":
    asyncio.run(main())
