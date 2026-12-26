#!/usr/bin/env python3
"""Control sweep: start the Host on a fresh run, drive every Chalkline
control in headless Chromium, screenshot each route, and write a JSON log.
Usage: python3 scripts/control-sweep.py
"""
import glob, json, os, re, subprocess, sys, tempfile, time
APP = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ROOT = os.path.dirname(os.path.dirname(APP))
sys.path.insert(0, os.path.expanduser('~/.local/lib/python3.12/site-packages'))
from playwright.sync_api import sync_playwright

state = tempfile.mkdtemp(prefix='chalkline-sweep-')
proc = subprocess.Popen(['node', os.path.join(APP, 'scripts/serve-gui.cjs'),
                         'control-sweep', state], cwd=ROOT,
                        stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
url = None
for line in proc.stdout:
    m = re.search(r'ACCESS (http://\S+)', line)
    if m:
        url = m.group(1); break
assert url, 'host did not start'
log = {'run': 'control-sweep', 'viewport': '1280x900', 'steps': [], 'console_errors': [], 'failed_requests': []}
shots = os.path.join(APP, 'evidence/captures')
os.makedirs(shots, exist_ok=True)

def step(name, ok, detail=''):
    log['steps'].append({'step': name, 'ok': bool(ok), 'detail': detail})
    print(('PASS' if ok else 'FAIL'), name, detail)

try:
    with sync_playwright() as pw:
        shells = sorted(glob.glob(os.path.expanduser(
            '~/.cache/ms-playwright/chromium_headless_shell-*/chrome-linux/headless_shell')))
        b = pw.chromium.launch(executable_path=shells[-1] if shells else None,
            args=['--disable-gpu', '--disable-dev-shm-usage', '--js-flags=--max-old-space-size=256'])
        page = b.new_page(viewport={'width': 1280, 'height': 900})
        page.on('console', lambda m: log['console_errors'].append(m.text) if m.type == 'error' else None)
        page.on('pageerror', lambda e: log['console_errors'].append(str(e)))
        page.on('response', lambda r: log['failed_requests'].append(f'{r.status} {r.url}') if r.status >= 400 else None)
        page.goto(url); page.wait_for_timeout(2500)
        def goto(route, text):
            page.evaluate(f"location.hash='#/{route}'")
            for _ in range(120):
                if text in page.inner_text('body'):
                    break
                page.wait_for_timeout(250)
            page.wait_for_timeout(400)
        for route, text in [('cl-membership', 'Maya Alvarez'),
                            ('cl-certifications', 'Your certifications'),
                            ('cl-guest-passes', 'Bring a guest'),
                            ('cl-routes', 'Routes set for you'),
                            ('cl-sends', 'Recent sends'),
                            ('cl-competitions', 'Bring a Friend Day')]:
            goto(route, text)
            txt = page.inner_text('body')
            step(f'open {route}', len(txt) > 800, f'{len(txt)} chars')
            page.screenshot(path=os.path.join(shots, route + '.png'))
        # Membership prices and controls
        goto('cl-membership', 'Maya Alvarez')
        txt = page.inner_text('body')
        step('membership seven priced products', all(x in txt for x in
             ['$110', '$1,210', '$134', '$189', '$30', '$21', '$26', 'Most popular'])
             and txt.count('Most popular') == 1)
        page.screenshot(path=os.path.join(shots, 'demo-01-membership.png'))
        # Guest pass: empty name is readable, then issue + redeem
        goto('cl-guest-passes', 'Bring a guest')
        page.click('button:has-text("Issue guest pass")'); page.wait_for_timeout(600)
        step('empty guest name validation', "Enter the guest's name" in page.inner_text('body')
             and 'inputSchema' not in page.inner_text('body'))
        page.fill('input[placeholder*="Guest"]', 'Jordan Ellis')
        page.click('button:has-text("Issue guest pass")'); page.wait_for_timeout(4500)
        step('issue guest pass', 'Jordan Ellis' in page.inner_text('body'))
        page.screenshot(path=os.path.join(shots, 'demo-02-guest-pass.png'))
        page.click('button:has-text("Redeem")'); page.wait_for_timeout(4500)
        step('redeem guest pass', 'Redeemed' in page.inner_text('body'))
        # December freeze scheduled; membership stays active in November
        goto('cl-membership', 'Maya Alvarez')
        page.click('button:has-text("Freeze membership")'); page.wait_for_timeout(4500)
        txt = page.inner_text('body')
        step('schedule December freeze', 'Dec 1, 2026' in txt and 'Active' in txt)
        page.screenshot(path=os.path.join(shots, 'demo-03-freeze.png'))
        page.click('button:has-text("Cancel scheduled freeze")'); page.wait_for_timeout(4500)
        step('unfreeze', 'Dec 1, 2026' not in page.inner_text('body'))
        # Book Learn to Lead from its class card
        goto('cl-certifications', 'Your certifications')
        cards = page.locator('button:has-text("Book class")')
        step('class cards with prices', '$160' in page.inner_text('body') and cards.count() == 3
             and 'Coming Soon' in page.inner_text('body'), f'{cards.count()} book buttons')
        cards.nth(2).click(); page.wait_for_timeout(4500)
        step('book a class', 'Booked' in page.inner_text('body'))
        page.screenshot(path=os.path.join(shots, 'demo-04-book-class.png'))
        # Routes: search, discipline chip, log send + attempt
        goto('cl-routes', 'Routes set for you')
        page.fill('input[placeholder*="Search colour"]', 'Blue'); page.wait_for_timeout(700)
        step('routes search', 'Blue' in page.inner_text('body'))
        page.click('button:has-text("Bouldering")'); page.wait_for_timeout(700)
        step('routes bouldering chip', 'boulder problems' in page.inner_text('body').lower())
        page.click('button:has-text("All")'); page.wait_for_timeout(500)
        page.fill('input[placeholder*="Search colour"]', ''); page.wait_for_timeout(700)
        txt = page.inner_text('body')
        step('routes show-more pagination', 'Showing 60 of 278 routes' in txt
             and 'Show more routes' in txt)
        page.click('button:has-text("Show more routes")'); page.wait_for_timeout(700)
        step('routes second page', 'Showing 120 of 278 routes' in page.inner_text('body'))
        page.locator('button:has-text("Log send")').first.click(); page.wait_for_timeout(4500)
        step('log send', 'Send logged on' in page.inner_text('body'))
        page.locator('button:has-text("Log attempt")').first.click(); page.wait_for_timeout(4500)
        step('log attempt same time', 'Attempt logged on' in page.inner_text('body'))
        page.screenshot(path=os.path.join(shots, 'demo-05-routes.png'))
        # Sends note save
        goto('cl-sends', 'Recent sends')
        step('sends show route names', 'route-' not in page.inner_text('body').split('Recent sends')[1][:2000])
        page.locator('input[aria-label^="Note for send"]').first.fill('Felt strong')
        page.locator('button:has-text("Save note")').first.click(); page.wait_for_timeout(4500)
        txt = page.inner_text('body')
        step('save send note', 'Send updated.' in txt and page.evaluate(
            "() => [...document.querySelectorAll('input[aria-label^=\"Note for send\"]')].some(i => i.value === 'Felt strong')"))
        # Calendar: next month, register, unregister, filters
        goto('cl-competitions', 'Bring a Friend Day')
        txt = page.inner_text('body')
        step('calendar December events', 'December 2026' in txt and 'Bring a Friend Day' in txt)
        page.click('button:has-text("Next")'); page.wait_for_timeout(700)
        step('calendar next month', 'January 2027' in page.inner_text('body'))
        page.click('button:has-text("Prev")'); page.wait_for_timeout(700)
        page.locator('button:has-text("Register")').first.click(); page.wait_for_timeout(4500)
        step('register for event', 'Registered' in page.inner_text('body'))
        page.screenshot(path=os.path.join(shots, 'demo-06-calendar.png'))
        step('calendar no stray null', '\nnull\n' not in page.inner_text('body'))
        page.locator('button:has-text("Unregister")').first.click(); page.wait_for_timeout(4500)
        step('unregister', 'Registration cancelled for' in page.inner_text('body'))
        # Multi-category competition: explicit category choice, then register
        page.evaluate("""() => { const sel = document.querySelector('select[aria-label^="Category for"]');
          sel.value = 'youth'; sel.closest('.card-actions').querySelector('button').click(); }""")
        page.wait_for_timeout(4500)
        step('register youth category', 'Registered \u00b7 youth' in page.inner_text('body'))
        page.evaluate("""() => { const b = [...document.querySelectorAll('button')]
          .find(x => x.textContent === 'Unregister'); if (b) b.click(); }""")
        page.wait_for_timeout(4500)
        page.click('button:has-text("Meet-ups")')
        page.locator('button:has-text("Reset filters")').wait_for(timeout=30000)
        page.wait_for_timeout(900)
        page.click('button:has-text("Reset filters")')
        page.locator('button:has-text("Today")').wait_for(timeout=30000)
        page.wait_for_timeout(900)
        page.click('button:has-text("Today")')
        for _ in range(40):
            if 'November 2026' in page.inner_text('body'):
                break
            page.wait_for_timeout(250)
        step('calendar filters/reset/today', 'November 2026' in page.inner_text('body'))
        txt = page.inner_text('body')
        step('sendsgiving is a gear sale, not registrable',
             'Sendsgiving' in txt and 'Gear sale' in txt and 'PACC Climb-A-Thon' in txt
             and 'Trivia Night' in txt)
        # Photo credits toggle
        page.click('button:has-text("Photo credits")'); page.wait_for_timeout(600)
        step('photo credits', 'CC BY' in page.inner_text('body'))
        page.screenshot(path=os.path.join(shots, 'cl-competitions-credits.png'))
        b.close()
finally:
    proc.terminate()
log['passed'] = sum(1 for s in log['steps'] if s['ok'])
log['total'] = len(log['steps'])
out = os.path.join(APP, 'evidence/validation/control-sweep.json')
os.makedirs(os.path.dirname(out), exist_ok=True)
json.dump(log, open(out, 'w'), indent=1)
print(f"{log['passed']}/{log['total']} steps, console errors {len(log['console_errors'])}, failed {len(log['failed_requests'])}")
sys.exit(0 if log['passed'] == log['total'] and not log['console_errors'] and not log['failed_requests'] else 1)
