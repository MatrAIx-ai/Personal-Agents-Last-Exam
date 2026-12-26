#!/usr/bin/env python3
"""Measure Pegboard's pages in the states its evidence pairs show, as gui-layout-compare's layout_facts.py measures a page.

    python3 measure_candidate.py OUT.json SHOTS_DIR TOOL_DIR --access URL [--phone] [--width 1360 --height 960]

TOOL_DIR is the skill's scripts folder (skills/env/skills/gui-layout-compare/scripts). URL is the access link that
`node apps/pegboard/examples/web.cjs --runtime runtime` prints. A state that needs clicks is reached with Playwright
as a person would reach it; then the tool's own FACTS is evaluated on the page after the tool's own settle time, and
the tool's own shoot() saves a picture of the first 2400 px. Writes the JSON shape of layout_facts.py, so the file
can be scored with layout_compare.py against facts of the matching When I Work pages (see README.md).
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
    await page.wait_for_selector('.detail [data-loaded="true"]', timeout=20000)
async def nav(page, name):
    await page.locator('.sidebar nav').get_by_role('button', name=re.compile(r'^\S*\s*' + name)).click(); await ready(page)

# The states: what each evidence pair shows of Pegboard, reached as a person would.
async def schedule(page):      # Schedule as it opens: the week of my next shift, that shift selected (on a phone the list alone)
    await page.locator('#records .record').first.wait_for(timeout=20000)
    if not a.phone: await loaded(page)
async def shift(page):         # a tap on my next shift: the shift alone, its actions at the bottom of the screen
    await page.locator('[aria-label="My hours this week"] .pb-next').click(); await ready(page); await loaded(page)
async def open_shifts(page):   # Schedule, Shifts shown: Open shifts, the first selected
    await page.locator('select[aria-label="Shifts shown"]').select_option('open'); await ready(page)
    await page.locator('#records button.record').first.click(); await ready(page); await loaded(page)
async def handoffs(page):      # Handoffs, the first request selected
    await nav(page, 'Handoffs'); await page.locator('#records button.record').first.click(); await ready(page); await loaded(page)
async def time_off(page):      # Time off, the first request selected
    await nav(page, 'Time off'); await page.locator('#records button.record').first.click(); await ready(page); await loaded(page)
async def availability(page):  # Availability
    await nav(page, 'Availability'); await loaded(page)
async def cover(page):         # Ask for cover on Thursday's shift sh-1126-02 (the form's own address), Kai Moreno chosen and reviewed
    await page.evaluate("location.hash = '#/schedule/sh-1126-02/cover'"); await ready(page)
    form = page.locator('dialog.pb-dialog[open]'); await form.wait_for(timeout=20000)
    await form.locator('label.pb-taker', has_text='Kai Moreno').click()
    await form.locator('.pb-review[data-loaded]').wait_for(timeout=20000)
DESKTOP = {'schedule': schedule, 'cover': cover, 'open': open_shifts, 'handoffs': handoffs, 'time-off': time_off, 'availability': availability}
PHONE = {'schedule': schedule, 'shift': shift, 'cover': cover, 'time-off': time_off}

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
                                      timezone_id='America/Los_Angeles', **({'is_mobile': True, 'has_touch': True} if a.phone else {}))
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
