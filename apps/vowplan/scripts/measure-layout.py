#!/usr/bin/env python3
"""Measure VowPlan candidate pages and the live reference pages with the
gui-layout-compare FACTS probe, writing evidence/layout/{reference,candidate}.json
plus screenshots. The reference pages are measured live (scripts kept), not
from a stripped local mirror.

Usage (from repo root, candidate host already running):
  node apps/vowplan/scripts/serve-gui.cjs gui-layout-1 .vowplan-state
  python3 apps/vowplan/scripts/measure-layout.py '<access-url>'
  python3 skills/env/skills/gui-layout-compare/scripts/layout_compare.py \
    apps/vowplan/evidence/layout/reference.json \
    apps/vowplan/evidence/layout/candidate.json --title 'VowPlan and Zola'

Requires Playwright + Chromium. If the reference site is only reachable
through a proxy, set VOWPLAN_PROXY=http://127.0.0.1:PORT (a local forwarding
proxy); HTTPS errors from a TLS-intercepting egress proxy are then ignored
for the reference measurement only.
"""
import asyncio, hashlib, json, os, re, sys
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
sys.path.insert(0, os.path.join(ROOT, 'skills/env/skills/gui-layout-compare/scripts'))
from layout_facts import FACTS, CHALLENGE  # noqa: E402

OUT = os.path.join(ROOT, 'apps/vowplan/evidence/layout')
REFERENCE = [('venue-list', 'https://www.zola.com/wedding-vendors/wedding-venues'),
             ('vendor-list', 'https://www.zola.com/wedding-vendors')]

def shot_name(name):
    stem = re.sub(r'[^A-Za-z0-9._-]', '_', name)[:80]
    return stem + '-' + hashlib.sha256(name.encode()).hexdigest() + '.jpg'

async def load(page, url):
    await page.goto(url, wait_until='domcontentloaded', timeout=90000)
    try:
        await page.wait_for_load_state('networkidle', timeout=20000)
    except Exception:
        pass
    await page.evaluate('document.fonts.ready')
    await page.wait_for_timeout(2500)

async def measure(browser, jobs, shots_dir, first=None, proxy=None):
    got = {}
    ctx = await browser.new_context(viewport={'width': 1440, 'height': 1000},
                                    ignore_https_errors=bool(proxy))
    if first:
        page = await ctx.new_page()
        await load(page, first)
        await page.close()
    os.makedirs(shots_dir, exist_ok=True)
    for name, url in jobs:
        page = await ctx.new_page()
        try:
            await load(page, url)
            seen = await page.evaluate(
                "() => (document.title + ' ' + (document.body ? document.body.innerText : '')).slice(0, 2000)")
            if CHALLENGE.search(seen):
                got[name] = {'facts_version': 9, 'url': url,
                             'measurement_error': 'bot check page'}
            else:
                got[name] = await page.evaluate(FACTS)
                await page.screenshot(path=os.path.join(shots_dir, shot_name(name)),
                                      full_page=True, type='jpeg', quality=70,
                                      clip={'x': 0, 'y': 0, 'width': 1440,
                                            'height': min(2400, got[name]['scroll_h'])})
                got[name]['shot'] = os.path.join(os.path.basename(shots_dir), shot_name(name))
            print(name, 'title', (await page.title()).strip()[:60], flush=True)
        except Exception as e:
            got[name] = {'facts_version': 9, 'url': url,
                         'measurement_error': f'{type(e).__name__} {e}'[:200]}
            print(name, 'not measured:', got[name]['measurement_error'], flush=True)
        await page.close()
    await ctx.close()
    return got

async def main():
    from playwright.async_api import async_playwright
    access = sys.argv[1]
    base = access.split('#')[0].rstrip('/')
    candidate = [('venue-list', base + '/#/vp-venue-list'),
                 ('vendor-list', base + '/#/vp-vendor-list')]
    proxy = os.environ.get('VOWPLAN_PROXY')
    async with async_playwright() as pw:
        args = [f'--proxy-server={proxy}'] if proxy else []
        browser = await pw.chromium.launch(headless=True, args=args)
        reference = await measure(browser, REFERENCE, os.path.join(OUT, 'shots-ref'), proxy=proxy)
        # Candidate is local; measure without the proxy so 127.0.0.1 stays direct.
        browser2 = await pw.chromium.launch(headless=True)
        cand = await measure(browser2, candidate, os.path.join(OUT, 'shots-app'), first=access)
        await browser.close(); await browser2.close()
    json.dump(reference, open(os.path.join(OUT, 'reference.json'), 'w'), indent=1)
    json.dump(cand, open(os.path.join(OUT, 'candidate.json'), 'w'), indent=1)
    print('wrote reference.json and candidate.json')

if __name__ == '__main__':
    asyncio.run(main())
