#!/usr/bin/env python3
"""Measure Rainshadow's pages in the states of the layout pairs, as gui-layout-compare's layout_facts.py measures a page.

    python3 measure_candidate.py OUT.json SHOTS_DIR TOOL_DIR --access URL [--phone] [--width 1360 --height 960]

TOOL_DIR is the skill's scripts folder (skills/env/skills/gui-layout-compare/scripts). URL is the access link that
`node apps/rainshadow/examples/web.cjs --runtime runtime` prints. A state that needs clicks or a form is reached with
Playwright as a person would reach it; then the tool's own FACTS is evaluated on the page after the tool's own settle
time, and the tool's own shoot() saves a picture of the first 2400 px. Writes the JSON shape of layout_facts.py.
"""
import argparse, asyncio, datetime, importlib.util, json, os, re
ap = argparse.ArgumentParser()
ap.add_argument('out'); ap.add_argument('shots'); ap.add_argument('tool')
ap.add_argument('--access', required=True, help='the access link the example Host prints')
ap.add_argument('--width', type=int, default=1360); ap.add_argument('--height', type=int, default=960)
ap.add_argument('--settle-ms', type=int, default=1200); ap.add_argument('--only', default='')
ap.add_argument('--phone', action='store_true', help='a touch phone window (use --width 390 --height 844): the phone states')
a = ap.parse_args()
spec = importlib.util.spec_from_file_location('layout_facts', os.path.join(a.tool, 'layout_facts.py'))
lf = importlib.util.module_from_spec(spec); spec.loader.exec_module(lf)
from playwright.async_api import async_playwright

async def ready(page):
    await page.wait_for_selector('#app[aria-busy=false]', timeout=20000)
async def loaded(page):
    await page.wait_for_selector('.detail article[data-loaded="true"]', timeout=20000)
async def visible(page, role_name):
    await page.get_by_role('button', name=role_name, exact=True).filter(visible=True).first.click(); await ready(page)

# The states: what each layout pair shows of Rainshadow, reached as a person would.
async def place(page):   # Wren Lake, saved as "Saturday hike": nothing in effect
    await visible(page, 'Saturday hike'); await loaded(page)
async def hourly(page):  # its hourly weather forecast graph
    await place(page); await visible(page, 'Hourly weather forecast graph')
    await page.wait_for_selector('article.rs-hourly[data-loaded="true"] canvas.rs-graph', timeout=20000)
async def air(page):     # its air-quality forecast
    await place(page); await visible(page, 'Air quality forecast')
    await page.wait_for_selector('article.rs-air[data-loaded="true"]', timeout=20000)
async def watch(page):   # New watch: the form, before anything is typed or sent
    await page.locator('nav').get_by_role('button', name=re.compile('^Watches')).click(); await ready(page)
    await page.get_by_role('button', name='New watch', exact=True).click()
    await page.wait_for_selector('dialog.rs-dialog[open]', timeout=10000)
async def search(page):  # Add place: a search with results, nothing saved
    await page.get_by_role('button', name='Add place', exact=True).filter(visible=True).first.click()
    d = page.locator('dialog.rs-dialog'); await d.wait_for()
    await d.locator('[data-field=query]').fill('Quill'); await d.get_by_role('button', name='Search', exact=True).click()
    await d.locator('[data-result-id]').first.wait_for(timeout=10000)
DESKTOP = {'place': place, 'hourly': hourly, 'air': air, 'watch': watch, 'search': search}
# On a phone: Mom's house (Marrowby) with its advisory, and the air-quality forecast of Wren Lake.
async def phone_place(page):
    await page.locator('#records [data-record-id="pl-marrowby"]').click(); await ready(page)
    await page.wait_for_selector('.detail article.rs-place[data-place-id="pl-marrowby"][data-loaded="true"]', timeout=20000)
async def phone_air(page):
    await page.locator('#records [data-record-id="pl-wren-lake"]').click(); await ready(page)
    await page.wait_for_selector('.detail article.rs-place[data-place-id="pl-wren-lake"][data-loaded="true"]', timeout=20000)
    await visible(page, 'Air quality forecast')
    await page.wait_for_selector('article.rs-air[data-loaded="true"]', timeout=20000)
PHONE = {'place': phone_place, 'air': phone_air}

async def main():
    base = a.access.split('#')[0]
    os.makedirs(a.shots, exist_ok=True)
    rel = os.path.relpath(a.shots, os.path.dirname(os.path.abspath(a.out)))
    states = PHONE if a.phone else DESKTOP
    names = [n for n in states if not a.only or n in a.only.split(',')]
    got = {}
    async with async_playwright() as p:
        b = await p.chromium.launch(channel='chrome')
        print('browser', b.version, flush=True)
        for name in names:
            # Each state in a fresh browser session. None of them writes anything, so none carries over.
            ctx = await b.new_context(viewport={'width': a.width, 'height': a.height}, device_scale_factor=1,
                                      timezone_id='America/Denver', **({'is_mobile': True, 'has_touch': True} if a.phone else {}))
            page = await ctx.new_page()
            await page.goto(a.access); await ready(page)
            await page.goto(base); await ready(page)
            await states[name](page)
            await page.evaluate('document.fonts.ready'); await page.wait_for_timeout(a.settle_ms)
            f = await page.evaluate(lf.FACTS)
            f['measured_at'] = datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='milliseconds').replace('+00:00', 'Z')
            await lf.shoot(page, os.path.join(a.shots, lf.shot_name(name)), f)
            f['shot'] = os.path.join(rel, lf.shot_name(name))
            got[name] = f
            print(lf.summary(name, f), flush=True)
            await ctx.close()
        await b.close()
    with open(a.out, 'w') as fh:
        json.dump(got, fh, indent=1)
    print(len(got), 'pages measured ->', a.out)
asyncio.run(main())
