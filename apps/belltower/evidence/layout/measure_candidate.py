#!/usr/bin/env python3
"""Measure Belltower's pages in the states of the layout pairs, as gui-layout-compare's layout_facts.py measures a page.

    python3 measure_candidate.py OUT.json SHOTS_DIR TOOL_DIR --access URL [--phone] [--width 1360 --height 960]

TOOL_DIR is the skill's scripts folder (skills/env/skills/gui-layout-compare/scripts). URL is the access link that
`node apps/belltower/examples/web.cjs --runtime runtime --dataset real-sample` prints: the pages show the real sample
(datasets/real-sample), so the story and its revisions are the very ones the Wikinews reference pages show. A state that needs clicks is reached with Playwright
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

STORY, NOTICE = 'wn-2026-musique-libre-femmes', 'fr-2021-15986'   # the Wikinews story (3 revisions) and a Coast Guard notice
async def ready(page):
    await page.wait_for_selector('#app[aria-busy=false]', timeout=20000)
def item(page, id_):
    return page.locator('.detail article[data-item-id="%s"][data-loaded="true"]' % id_)
async def open_item(page, id_):
    await page.locator('#records [data-record-id="%s"]' % id_).click(); await ready(page)
    await item(page, id_).wait_for(timeout=20000)
async def changes_loaded(page, id_):
    await item(page, id_).locator('section[aria-label="What changed"][data-loaded="true"]').wait_for(timeout=20000)

# The states: what each layout pair shows of Belltower, reached as a person would.
async def news(page):      # News, the list page with its search and filters
    await page.locator('#records .bt-results-head').wait_for(timeout=20000)
async def article(page):   # the story at its correction (revision 3): the note and what changed under the headline, the photo
    await open_item(page, STORY); await changes_loaded(page, STORY)
async def notice(page):    # the Coast Guard notice at its correction (revision 2), text only
    await open_item(page, NOTICE); await changes_loaded(page, NOTICE)
async def earlier(page):   # the story at revision 2, chosen in the bar of revisions: the revision Wikinews shows as oldid 5001456
    await open_item(page, STORY)
    await item(page, STORY).locator('nav.bt-versions button.bt-ver[data-revision="2"]').click()
    await page.wait_for_selector('.detail section[aria-label="Revision text"][data-revision="2"]', timeout=20000)
    await changes_loaded(page, STORY)
async def diff(page):      # the comparison of revisions 2 and 3: the change Wikinews shows as diff 5001601
    await open_item(page, STORY)
    await item(page, STORY).get_by_role('button', name='Compare revisions 2 and 3', exact=True).click()
    await item(page, STORY).locator('section.bt-cmp').wait_for(timeout=20000)
STATES = {'list': news, 'article': article, 'notice': notice, 'earlier': earlier, 'diff': diff}

async def main():
    base = a.access.split('#')[0]
    os.makedirs(a.shots, exist_ok=True)
    rel = os.path.relpath(a.shots, os.path.dirname(os.path.abspath(a.out)))
    states = STATES
    names = [n for n in states if not a.only or n in a.only.split(',')]
    got = {}
    async with async_playwright() as p:
        b = await p.chromium.launch(channel='chrome')
        print('browser', b.version, flush=True)
        for name in names:
            # Each state in a fresh browser session. None of them writes anything, so none carries over.
            ctx = await b.new_context(viewport={'width': a.width, 'height': a.height}, device_scale_factor=1,
                                      timezone_id='America/New_York', **({'is_mobile': True, 'has_touch': True} if a.phone else {}))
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
