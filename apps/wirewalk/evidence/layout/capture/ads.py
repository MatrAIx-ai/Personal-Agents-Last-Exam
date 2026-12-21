#!/usr/bin/env python3
"""Measure the five saved X pages again with their ads hidden, to state which facts the ads enter.

    python3 apps/wirewalk/evidence/layout/capture/ads.py \
        --skill skills/env/skills/gui-layout-compare/scripts --raw RAW_DIR --mhtml MHTML_DIR --out NO_ADS.json
    python3 skills/env/skills/gui-layout-compare/scripts/layout_compare.py NO_ADS.json \
        apps/wirewalk/evidence/layout/candidate.json --no-report

The layout run measures the saved pages as they are, ads included; this check does not change it. For each page:
- the skill's own load() opens it in installed Chrome at 1360 x 900, and the skill's own FACTS must equal the raw
  measurement in RAW_DIR/reference.json (as publish.py requires), so the check starts from the measured state;
- the ads are marked: a post labelled "Ad" or "Promoted" in the first 2400 px, X's "Subscribe to Premium" box,
  and a trend in the right-hand column marked "Promoted by";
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

# Loading publish.py and the skill's script as modules must not leave a __pycache__ folder in the package, whose hash
# covers every file under apps/wirewalk/.
sys.dont_write_bytecode = True

from playwright.async_api import async_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
FIND = """() => {
  const out = [], top = n => n.getBoundingClientRect().top + scrollY;
  for (const t of document.querySelectorAll('[data-testid="tweet"]')) {
    const label = [...t.querySelectorAll('span')].some(x => /^(Ad|Promoted)$/.test(x.textContent.trim()));
    if (label && top(t) < 2400) out.push({kind: 'promoted post', el: t.closest('[data-testid="cellInnerDiv"]') || t});
  }
  const side = document.querySelector('[data-testid="sidebarColumn"]');
  if (side) {
    const h = [...side.querySelectorAll('h2, [role="heading"], span')].find(x => x.textContent.trim() === 'Subscribe to Premium');
    if (h) {
      let box = h;
      while (box.parentElement && box.parentElement !== side && box.parentElement.textContent.trim().length < 200) box = box.parentElement;
      out.push({kind: 'Premium box', el: box});
    }
    for (const n of side.querySelectorAll('[data-testid="trend"]')) if (/Promoted by/.test(n.textContent)) out.push({kind: 'promoted trend', el: n});
  }
  for (const x of out) x.el.setAttribute('data-ad', '');
  return out.map(x => x.kind + ', ' + Math.round(x.el.getBoundingClientRect().height) + ' px tall');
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
    publish = load_module("publish", os.path.join(HERE, "publish.py"))
    raw = json.load(open(os.path.join(a.raw, "reference.json")))
    result = {}
    async with async_playwright() as p:
        browser = await p.chromium.launch(channel="chrome", headless=True)
        for name, facts in raw.items():
            ctx = await browser.new_context(viewport={"width": 1360, "height": 900}, device_scale_factor=1)
            page = await ctx.new_page()
            try:
                await lf.load(page, "file://" + os.path.abspath(os.path.join(a.mhtml, name + ".mhtml")), 1200)
                if not publish.same(facts, await page.evaluate(lf.FACTS)):
                    raise SystemExit(f"{name}: the page measures differently now than in the raw facts; measure again")
                found = await page.evaluate(FIND)
                await page.evaluate("() => { const s = document.createElement('style'); s.textContent = '[data-ad]{display:none !important}'; document.head.append(s); }")
                await page.wait_for_timeout(300)
                result[name] = {**await page.evaluate(lf.FACTS), "url": publish.PUBLIC[name]}
                print(f"{name}: " + ("; ".join(found) if found else "no ads"))
            finally:
                await ctx.close()
        await browser.close()
    with open(a.out, "w") as fh:
        fh.write(json.dumps(result, indent=1) + "\n")


if __name__ == "__main__":
    asyncio.run(main())
