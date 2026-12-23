#!/usr/bin/env python3
"""Measure Chalkline candidate pages and the live reference pages with the
gui-layout-compare FACTS probe, writing evidence/layout/{reference,candidate}.json
plus screenshots. The reference pages are measured live (scripts kept), not
from a stripped local mirror.

Usage (from repo root, candidate host already running):
  node apps/chalkline/scripts/serve-gui.cjs gui-layout-1 .chalkline-state
  python3 apps/chalkline/scripts/measure-layout.py '<access-url>'
  python3 skills/env/skills/gui-layout-compare/scripts/layout_compare.py \
    apps/chalkline/evidence/layout/reference.json \
    apps/chalkline/evidence/layout/candidate.json --title 'Chalkline and Movement'

Requires Playwright + Chromium. If the reference site is only reachable
through a proxy, set CHALKLINE_PROXY=http://127.0.0.1:PORT (a local forwarding
proxy); HTTPS errors from a TLS-intercepting egress proxy are then ignored
for the reference measurement only.
"""
import asyncio, hashlib, json, os, re, sys
sys.path.insert(0, os.path.expanduser('~/.local/lib/python3.12/site-packages'))
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
sys.path.insert(0, os.environ.get('LAYOUT_SKILL_SCRIPTS', os.path.join(ROOT, 'skills/env/skills/gui-layout-compare/scripts')))
from layout_facts import FACTS, CHALLENGE  # noqa: E402

OUT = os.path.join(ROOT, 'apps/chalkline/evidence/layout')
REFERENCE = [('cl-membership', 'https://movementgyms.com/memberships-passes/'),
             ('cl-certifications', 'https://movementgyms.com/climbing-classes/'),
             ('cl-routes', 'https://movementgyms.com/routesetting/'),
             ('cl-competitions', 'https://movementgyms.com/portland/calendar/')]

def shot_name(name):
    stem = re.sub(r'[^A-Za-z0-9._-]', '_', name)[:80]
    return stem + '-' + hashlib.sha256(name.encode()).hexdigest() + '.jpg'

async def load(page, url):
    await page.goto(url, wait_until='commit', timeout=90000)
    await page.wait_for_timeout(6000)
    try:
        await page.wait_for_load_state('networkidle', timeout=20000)
    except Exception:
        pass
    await page.evaluate('document.fonts.ready')
    await page.wait_for_timeout(2500)

async def measure(browser, jobs, shots_dir, first=None, proxy=None):
    got = {}
    ctx = await browser.new_context(viewport={'width': 1280, 'height': 900},
                                    ignore_https_errors=bool(proxy), user_agent='Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36')
    if first:
        page = await ctx.new_page()
        await load(page, first)
        await page.close()
    os.makedirs(shots_dir, exist_ok=True)
    for name, url in jobs:
        page = await ctx.new_page()
        try:
            for attempt in range(3):
                try:
                    await load(page, url); break
                except Exception:
                    if attempt == 2: raise
                    await page.wait_for_timeout(3000)
            seen = await page.evaluate(
                "() => (document.title + ' ' + (document.body ? document.body.innerText : '')).slice(0, 2000)")
            if CHALLENGE.search(seen):
                got[name] = {'facts_version': 9, 'url': url,
                             'measurement_error': 'bot check page'}
            else:
                got[name] = await page.evaluate(FACTS)
                # Full-page picture (no 2,400 px clip). A screenshot failure
                # must not discard the measured facts: fall back to the
                # viewport picture and say so.
                try:
                    await page.screenshot(path=os.path.join(shots_dir, shot_name(name)),
                                          full_page=True, type='jpeg', quality=65)
                except Exception:
                    await page.screenshot(path=os.path.join(shots_dir, shot_name(name)),
                                          type='jpeg', quality=65)
                    got[name]['shot_note'] = 'viewport picture; full-page capture failed'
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
    candidate = [(name, base + '/#/' + name) for name, _ in REFERENCE]
    proxy = os.environ.get('CHALKLINE_PROXY') or os.environ.get('https_proxy')
    async with async_playwright() as pw:
        args = ([f'--proxy-server={proxy}'] if proxy else []) + ['--disable-gpu', '--disable-dev-shm-usage', '--js-flags=--max-old-space-size=256']
        exe = os.path.expanduser('~/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell')
        browser = await pw.chromium.launch(headless=True, args=args, executable_path=exe if os.path.exists(exe) else None)
        if '--candidate-only' in sys.argv:
            reference = json.load(open(os.path.join(OUT, 'reference.json')))
        else:
            reference = await measure(browser, REFERENCE, os.path.join(OUT, 'shots-ref'), proxy=proxy)
        # Candidate is local; measure without the proxy so 127.0.0.1 stays direct.
        browser2 = await pw.chromium.launch(headless=True, args=['--disable-gpu', '--disable-dev-shm-usage'], executable_path=exe if os.path.exists(exe) else None)
        cand = await measure(browser2, candidate, os.path.join(OUT, 'shots-app'), first=access)
        await browser.close(); await browser2.close()
    json.dump(reference, open(os.path.join(OUT, 'reference.json'), 'w'), indent=1)
    json.dump(cand, open(os.path.join(OUT, 'candidate.json'), 'w'), indent=1)
    print('wrote reference.json and candidate.json')

if __name__ == '__main__':
    asyncio.run(main())
