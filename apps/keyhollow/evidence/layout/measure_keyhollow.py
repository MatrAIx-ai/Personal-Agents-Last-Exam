"""Measure Keyhollow's pages in the states of the Bitwarden captures, with the facts of layout_facts.py.

Most states need a sign-in, a click, a typed value or a signed-out session, which layout_facts.py's --click cannot
reach. This script reaches each state with Playwright, as the gui-layout-compare skill allows, and then measures it
with the skill's own FACTS and pictures, in the same JSON shape.

    python3 apps/keyhollow/evidence/layout/measure_keyhollow.py --access "<access link the launcher prints>" \
        --out apps/keyhollow/evidence/layout/candidate.json --shots <pictures folder>

It measures the pairs whose "measured" value in pairs.json is "scored"; --all adds the pairs that are not scored,
for their pictures. Each page opens in a fresh tab of one browser context, as layout_facts.py does with --first.
"""
import argparse, asyncio, json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, '..', '..', '..', '..'))
sys.path.insert(0, os.path.join(ROOT, 'skills', 'env', 'skills', 'gui-layout-compare', 'scripts'))
import layout_facts as LF  # noqa: E402

# The family dataset's test sign-in, given in the App README; it opens only that dataset's synthetic account.
EMAIL, MASTER = 'lauren.castillo@inbox.example', 'kh-test-Larkspur-Ferry-2025'
SETTLE = 1500


async def settled(page):
    try:
        await page.locator('#app[aria-busy=false]').wait_for(timeout=10000)
    except Exception:
        pass  # a page outside the App shell has no busy flag
    await page.evaluate('document.fonts.ready')
    await page.wait_for_timeout(SETTLE)


async def click(page, role, name, scope=None, exact=True):
    await (scope or page).get_by_role(role, name=name, exact=exact).first.click()
    await page.wait_for_timeout(400)


def main_area(page):
    return page.locator('main')


async def status(page, label):
    await page.get_by_role('group', name='Member status filter').get_by_role('button', name=re.compile('^' + label)).click()


async def tick(page, text):
    await page.locator('main table tbody tr', has_text=text).first.get_by_role('checkbox').check()


async def sign_in(page):
    if await page.get_by_label('Email address').is_visible():
        await page.get_by_label('Email address').fill(EMAIL)
        await click(page, 'button', 'Continue')
    await page.get_by_label('Master password').fill(MASTER)
    await click(page, 'button', re.compile('^(Log in|Unlock)$'), exact=False)
    await settled(page)


async def passphrase(page):
    await page.get_by_text('Passphrase', exact=True).first.click()
    await page.get_by_label('Number of words').fill('3')
    await page.get_by_label('Number of words').blur()


async def lock(page):
    await click(page, 'button', re.compile('^Account menu'), exact=False)
    await click(page, 'menuitem', 'Lock now')


async def login_email(page):
    await click(page, 'button', 'Log out')
    # Like Bitwarden, the lock page asks before logging out.
    await click(page, 'button', 'Log out', page.locator('[role=dialog], [role=alertdialog]').last)
    await settled(page)
    await page.get_by_label('Email address').fill(EMAIL)
    await page.get_by_label('Remember email').check()


async def login_device(page):
    await page.go_back()
    await settled(page)
    if await page.get_by_label('Email address').is_visible():
        await page.get_by_label('Email address').fill(EMAIL)
        await click(page, 'button', 'Continue')
    await click(page, 'button', 'Log in with device', exact=False)


# What to do once a pair's route has loaded; a list runs its steps in order. A pair not named loads as it is.
STEPS = {
    'admin-members-invited': [lambda p: status(p, 'Invited')],
    'admin-members-accepted': [lambda p: status(p, 'Needs confirmation')],
    'vault-folders-chip': [lambda p: click(p, 'button', re.compile('^My folders'), main_area(p), exact=False)],
    'vault-row-menu': [lambda p: click(p, 'button', 'Options for Amazon')],
    'vault-selection': [lambda p: tick(p, 'ACME Markets'), lambda p: tick(p, 'Adobe')],
    'vault-customize': [lambda p: click(p, 'button', 'Customize', main_area(p))],
    'new-menu': [lambda p: click(p, 'button', 'Add', main_area(p))],
    'folder-dialog': [lambda p: click(p, 'button', 'Add', main_area(p)), lambda p: click(p, 'menuitem', 'Folder')],
    'item-password-history': [lambda p: click(p, 'button', 'Password history')],
    'send-view': [lambda p: click(p, 'button', 'Door code for the dog sitter', exact=False)],
    'send-new': [lambda p: click(p, 'button', 'Create', main_area(p)), lambda p: click(p, 'menuitem', 'Text')],
    'generator-password': [lambda p: p.get_by_text('Password', exact=True).first.click()],
    'generator-passphrase': [passphrase],
    'generator-username': [lambda p: p.get_by_text('Username', exact=True).first.click()],
    'generator-history': [lambda p: click(p, 'button', 'Generator history', exact=False)],
    'report-data-breach': [lambda p: p.get_by_label('Email', exact=False).first.fill(EMAIL)],
    'account-menu': [lambda p: click(p, 'button', re.compile('^Account menu'), exact=False)],
    'product-switcher': [lambda p: click(p, 'button', 'Switch products', exact=False)],
    'admin-member-menu': [lambda p: click(p, 'button', 'Options for Sofia Castillo')],
    'admin-member-edit': [lambda p: click(p, 'button', 'Sofia Castillo', main_area(p), exact=False)],
    'admin-member-access': [lambda p: click(p, 'link', re.compile('Member access'), exact=False)],
    'lock': [lock],
    'login-email': [login_email],
    'login-password': [lambda p: click(p, 'button', 'Continue')],
    'hint': [lambda p: click(p, 'link', 'Hint')],
    'login-device': [login_device],
}
# The sign-in pages follow one another in one tab, each reached by a click from the page before.
CHAIN = {'login-email', 'login-password', 'hint', 'login-device'}


async def run(a):
    from playwright.async_api import async_playwright
    wanted = ('scored', 'not scored') if a.all else ('scored',)
    pairs = [x for x in json.load(open(a.pairs))['pairs'] if x['measured'] in wanted]
    base = a.access.split('#')[0]
    os.makedirs(a.shots, exist_ok=True)
    rel = os.path.relpath(a.shots, os.path.dirname(os.path.abspath(a.out)))
    got = {}
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(channel='chrome' if a.browser == 'chrome' else None, headless=True)
        ctx = await browser.new_context(viewport={'width': a.width, 'height': a.height}, device_scale_factor=1)
        page = await ctx.new_page()
        await page.goto(a.access, wait_until='domcontentloaded')
        await settled(page)
        await sign_in(page)
        for x in pairs:
            name, route = x['pair'], x['keyhollow']['route']
            if name not in CHAIN:
                await page.close()
                page = await ctx.new_page()

            async def one():
                if name not in CHAIN:
                    await page.goto(base + route, wait_until='domcontentloaded')
                    await settled(page)
                for step in STEPS.get(name, []):
                    await step(page)
                await settled(page)
                facts = await page.evaluate(LF.FACTS)
                facts['url'] = base + route
                await LF.shoot(page, os.path.join(a.shots, LF.shot_name(name)), facts)
                facts['shot'] = os.path.join(rel, LF.shot_name(name))
                got[name] = facts
                print(f'{LF.summary(name, facts)}  title "{(await page.title())[:50]}"', flush=True)
            try:
                await asyncio.wait_for(one(), 90)
            except Exception as e:
                got[name] = {'facts_version': 9, 'url': base + route, 'measurement_error': f'{type(e).__name__} {e}'[:200]}
                print(f'{name}: not measured: {got[name]["measurement_error"]}', flush=True)
        await browser.close()
    json.dump(got, open(a.out, 'w'), indent=1)
    print(sum('measurement_error' not in v for v in got.values()), 'of', len(pairs), 'pages measured ->', a.out)


if __name__ == '__main__':
    ap = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    ap.add_argument('--access', required=True, help='the access link the Keyhollow launcher prints')
    ap.add_argument('--out', required=True, help='JSON file to write')
    ap.add_argument('--shots', required=True, help='folder for the pictures')
    ap.add_argument('--pairs', default=os.path.join(HERE, 'pairs.json'))
    ap.add_argument('--all', action='store_true', help='also measure the pairs that are not scored')
    ap.add_argument('--width', type=int, default=1440)
    ap.add_argument('--height', type=int, default=900)
    ap.add_argument('--browser', choices=['chrome', 'chromium'], default='chrome')
    asyncio.run(run(ap.parse_args()))
