"""Measure the Porchlight pages for the GUI layout comparison with the reference family portal (ShiftCare).

Run by scripts/layout-capture.cjs, which starts a Host with the okafor seed and passes its access URL. Each page is
measured with the FACTS of the repository's gui-layout-compare skill (skills/env/skills/gui-layout-compare/scripts/
layout_facts.py) in the state its reference page shows; states that need a click, a form or a write are reached here
first, as the skill asks (step 2, "A form or an event first"). Writes candidate.json and a picture of each page.

  python3 layout_capture.py <config.json>
config: {"access": URL, "origin": URL, "facts": path to layout_facts.py, "out": candidate.json, "shots": dir,
         "shots_rel": dir relative to out, "width": 1440, "height": 900, "member": null or "fm-3", "only": [NAME, ...]}
Only the pages of the config's member are measured: null for the account owner's pages, "fm-3" for Ngozi's, which
layout-capture.cjs measures in a second Host signed in as fm-3 and merges into the same candidate.json.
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

# NAME, path, steps, member. A step is ('click', visible text) | ('press', CSS selector) | ('fill', CSS selector, value).
# member None is the account owner fm-1 (Adaeze); 'fm-3' (Ngozi) runs in a second Host signed in as her.
# The comment names the reference page of the same state. Order matters: the last two pages of fm-1 cancel the visit of
# Wed, Dec 30, as the reference pages 16 and 17 did, after every other page was saved.
CANCEL = [('press', '[data-testid=cancel]')]
PAGES = [
    ('schedule', '/schedule', [], None),                                     # 01-schedule: the month calendar
    ('timeline', '/timeline', [], None),                                     # 02-timeline
    ('timeline_completed', '/timeline?day=2026-12-26', [], None),            # 03-timeline-completed: Sat, Dec 26 chosen
    ('completed_visit', '/visits/v-580', [], None),                          # 04-completed-visit: Sat, Dec 26, Hana
    ('details', '/visits/v-583', [], None),                                  # 05-service-details: Wed, Dec 30, Tamsin
    ('change', '/visits/v-583/change', [], None),                            # 06-request-change: the change form of Dec 30
    ('request_new', '/schedule/new', [], None),                              # 07-request-new: the new-service form
    ('requests', '/requests', [], None),                                     # 08-shift-requests
    ('requested', '/requests/cr-26', [], None),                              # 09-requested-shift: Tue, Dec 29, pending
    ('update_service', '/requests/cr-26/edit', [], None),                    # 10-update-service
    ('staff', '/staff', [], None),                                           # 11-staff
    ('staff_profile', '/staff/cg-10', [], None),                             # 12-staff-profile: Tamsin
    ('profile', '/recipient', [], None),                                     # 13-profile
    ('messaging', '/recipient', [('press', '[data-testid=messages-button]'), ('press', '.dock-conv')], None),  # 14-messaging
    # 15-notifications: the bell's panel, saved while the conversation window of 14 was still open; the same here.
    ('notifications', '/recipient', [('press', '[data-testid=messages-button]'), ('press', '.dock-conv'), ('press', '[data-testid=bell]')], None),
    ('cancel', '/visits/v-583', CANCEL, None),                               # 16-cancel-dialog: Wed, Dec 30, Tamsin
    ('after_cancel', '/visits/v-583', CANCEL + [('fill', 'dialog[open] textarea[name=reason]', 'Family visiting that day.'),
                                                ('press', 'dialog[open] [data-action=confirm]')], None),  # 17-after-cancel
    # 18-member-schedule: Ngozi's month calendar. Hers is a new run of the seed, so Dec 30 is not cancelled there, while
    # the reference page 18 was saved after 17; she may not cancel, so the pair keeps that one difference.
    ('member_schedule', '/schedule', [], 'fm-3'),
]


async def settle(page):
    await page.wait_for_selector('#app[aria-busy=false]', timeout=30000)
    try:
        await page.wait_for_load_state('networkidle', timeout=10000)
    except Exception:
        pass
    await page.evaluate('document.fonts.ready')
    await page.wait_for_timeout(SETTLE)


async def state_page(page):
    """The text of the page the portal shows instead of the asked one (load error, not found, sign-in link required), or None."""
    shown = await page.query_selector('.state-page')
    return ' '.join((await shown.inner_text()).split()) if shown else None


async def open_page(page, url):
    """Open a page and wait for it. A state page is not a page to measure: load it once more, then fail."""
    for attempt in (1, 2):
        await page.goto(url)
        await settle(page)
        shown = await state_page(page)
        if not shown:
            return
        print(f'{url.split("/", 3)[-1]}, attempt {attempt}: {shown}', flush=True)
    raise RuntimeError('the portal shows: ' + shown)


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
        await page.click('[data-testid=login]')                 # the portal opens on its log-in page
        await settle(page)
        for name, path, steps, member in PAGES:
            if (only and name not in only) or member != CONFIG.get('member'):
                continue
            url = CONFIG['origin'] + path
            try:
                await open_page(page, url)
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
                if shown := await state_page(page):  # also after the steps, which may have written something
                    raise RuntimeError('the portal shows: ' + shown)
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
    if any('measurement_error' in v for v in got.values()):
        sys.exit(1)


asyncio.run(main())
