"""Measure the Porchlight pages for the GUI layout comparison with the reference family portal (ShiftCare).

Run by scripts/layout-capture.cjs, which starts a Host with the okafor seed and passes its access URL. Each page is
measured with the FACTS of the repository's gui-layout-compare skill (skills/env/skills/gui-layout-compare/scripts/
layout_facts.py) in the state its reference page shows; states that need a click, a form or a write are reached here
first, as the skill asks (step 2, "A form or an event first"). Writes candidate.json and a picture of each page.

  python3 layout_capture.py <config.json>
config: {"access": URL, "origin": URL, "facts": path to layout_facts.py, "out": candidate.json, "shots": dir,
         "shots_rel": dir relative to out, "width": 1440, "height": 900}
"""
import asyncio
import importlib.util
import json
import os
import sys

CONFIG = json.load(open(sys.argv[1]))
spec = importlib.util.spec_from_file_location('layout_facts', CONFIG['facts'])
lf = importlib.util.module_from_spec(spec)
spec.loader.exec_module(lf)
SETTLE = 1200

# NAME, path, steps. A step is ('click', visible text) | ('press', CSS selector) | ('fill', CSS selector, value).
# Order matters: the last two pages cancel the visit of Thu, Dec 31, as the reference pages 04 and 05 did.
PAGES = [
    ('schedule', '/schedule', []),                                   # 01-schedule: the month calendar
    ('details', '/visits/v-584', []),                                # 02-service-details: Wed, Dec 30, Tamsin
    ('change', '/visits/v-585/change', []),                          # 03-request-change: the change form
    ('request_new', '/schedule/new', []),                            # 06-request-new: the new-visit form
    ('staff', '/caregivers', []),                                    # 08-staff
    ('staff_profile', '/caregivers/cg-10', []),                      # 09-staff-profile: Tamsin
    ('timeline', '/hours', []),                                      # 10-timeline
    ('profile', '/recipient', []),                                   # 11-profile
    ('notifications', '/visits/v-583', [('press', '[data-testid=bell]')]),  # 12-notifications: the bell's panel
    ('cancel', '/visits/v-585', [('press', '[data-testid=cancel]')]),       # 04-cancel-dialog: Thu, Dec 31, Casimir
    ('after_cancel', '/visits/v-585', [('press', '[data-testid=cancel]'), ('fill', 'dialog[open] textarea[name=reason]', 'Family visiting'),
                                       ('press', 'dialog[open] [data-action=confirm]')]),  # 05-after-cancel
]


async def settle(page):
    await page.wait_for_selector('#app[aria-busy=false]', timeout=30000)
    try:
        await page.wait_for_load_state('networkidle', timeout=10000)
    except Exception:
        pass
    await page.evaluate('document.fonts.ready')
    await page.wait_for_timeout(SETTLE)


async def main():
    from playwright.async_api import async_playwright
    only = set(CONFIG.get('only') or [])
    got = {}
    os.makedirs(CONFIG['shots'], exist_ok=True)
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(headless=True)
        ctx = await browser.new_context(viewport={'width': CONFIG['width'], 'height': CONFIG['height']}, device_scale_factor=1)
        page = await ctx.new_page()
        await page.goto(CONFIG['access'])
        await settle(page)
        for name, path, steps in PAGES:
            if only and name not in only:
                continue
            url = CONFIG['origin'] + path
            try:
                await page.goto(url)
                await settle(page)
                for st in steps:
                    if st[0] == 'click':
                        if not await lf.click(page, st[1], SETTLE):
                            raise RuntimeError('no visible control named ' + st[1])
                    elif st[0] == 'press':
                        await page.click(st[1])
                    elif st[0] == 'fill':
                        await page.fill(st[1], st[2])
                    await page.wait_for_timeout(300)
                if steps and steps[-1][1].endswith('[data-action=confirm]'):
                    await page.wait_for_selector('dialog[open]', state='detached', timeout=20000)
                    # The toast that confirms the write leaves after 4.3 s; measure the page without it.
                    await page.wait_for_timeout(4600)
                await settle(page)
                facts = await page.evaluate(lf.FACTS)
                facts['url'] = path  # the Host's port changes on every run; the path names the page
                await lf.shoot(page, os.path.join(CONFIG['shots'], lf.shot_name(name)), facts)
                facts['shot'] = os.path.join(CONFIG['shots_rel'], lf.shot_name(name))
                got[name] = facts
                print(lf.summary(name, facts) + '  title "' + (await page.title())[:60] + '"', flush=True)
            except Exception as e:
                got[name] = {'facts_version': 9, 'url': path, 'measurement_error': (type(e).__name__ + ' ' + str(e))[:200]}
                print(name + ': not measured: ' + got[name]['measurement_error'], flush=True)
        await browser.close()
    json.dump(got, open(CONFIG['out'], 'w'), indent=1)
    print(f'{sum(1 for v in got.values() if "measurement_error" not in v)} of {len(got)} pages measured -> {CONFIG["out"]}')


asyncio.run(main())
