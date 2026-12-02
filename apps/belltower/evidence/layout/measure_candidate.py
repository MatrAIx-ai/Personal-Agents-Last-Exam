#!/usr/bin/env python3
"""Measure Belltower's pages in the states of the layout pairs, as gui-layout-compare's layout_facts.py measures a page.

    python3 measure_candidate.py OUT.json SHOTS_DIR TOOL_DIR --access URL [--phone] [--width 1360 --height 960]

TOOL_DIR is the skill's scripts folder (skills/env/skills/gui-layout-compare/scripts). URL is the access link that
`node apps/belltower/examples/web.cjs --runtime runtime` prints. A state that needs clicks is reached with Playwright
as a person would reach it; then the tool's own FACTS is evaluated on the page after the tool's own settle time, and
the tool's own shoot() saves a picture of the first 2400 px. Writes the JSON shape of layout_facts.py.
"""
import argparse, asyncio, datetime, importlib.util, json, os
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

BRIDGE, RETRACTED = 'it-roads-0031', 'it-ledg-0421'   # the corrected bridge notice; a retracted item of the fixture
async def ready(page):
    await page.wait_for_selector('#app[aria-busy=false]', timeout=20000)
def item(page, id_):
    return page.locator('.detail article[data-item-id="%s"][data-loaded="true"]' % id_)
async def open_item(page, id_):
    await page.locator('#records [data-record-id="%s"]' % id_).click(); await ready(page)
    await item(page, id_).wait_for(timeout=20000)

# The states: what each layout pair shows of Belltower, reached as a person would.
async def news(page):      # News, the list page
    await page.locator('#records .bt-list-head').wait_for(timeout=20000)
async def opened(page):    # the corrected bridge notice, at its correction
    await open_item(page, BRIDGE)
async def earlier(page):   # its revision 1, an earlier version
    await open_item(page, BRIDGE)
    await item(page, BRIDGE).get_by_role('button', name='Read the earlier version', exact=True).click()
    await page.wait_for_selector('.detail section[aria-label="Revision text"][data-revision="1"]', timeout=20000)
    await item(page, BRIDGE).wait_for(timeout=20000)
async def retracted(page): # a retracted item: the notice and no text of its own
    box = page.locator('details.bt-filters')
    if await box.get_attribute('open') is None:   # the filters are open beside the list on a wide screen
        await box.locator('summary').click()
    await page.locator('details.bt-filters select[data-field=status]').select_option('retracted'); await ready(page)
    await open_item(page, RETRACTED)
async def changes(page):   # the bridge notice, at What changed
    await open_item(page, BRIDGE)
    await item(page, BRIDGE).get_by_role('button', name='See what changed', exact=True).click()
    await page.wait_for_selector('#bt-changes[data-loaded="true"]', timeout=20000)
DESKTOP = {'list': news, 'item': opened, 'earlier': earlier, 'withdrawn': retracted}
PHONE = {'list': news, 'item': opened, 'diff': changes, 'earlier': earlier}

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
                                      timezone_id='America/Chicago', **({'is_mobile': True, 'has_touch': True} if a.phone else {}))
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
