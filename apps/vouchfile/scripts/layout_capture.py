"""Measure the Vouchfile pages for the layout comparison; run by scripts/layout-capture.cjs.

  python3 layout_capture.py ACCESS_URL SKILL_SCRIPTS_DIR OUT_DIR chrome|chromium
Each page is measured with FACTS of the skill's layout_facts.py, in the state its reference page shows.
"""
import json
import os
import sys

from playwright.sync_api import sync_playwright

ACCESS, SKILL, OUT, BROWSER = sys.argv[1:]
sys.path.insert(0, SKILL)
import layout_facts as lf  # noqa: E402

HISTORY = '.viewer [role=tab]:text-is("History")'
# NAME, path, what is pressed before the page is measured
PAGES = [
    ('home', '/', []),
    ('letters', '/letters', []),
    ('letter_pending', '/letters/req-18', []),
    ('letter_history', '/letters/req-18', [HISTORY]),
    ('letter_confidential', '/letters/req-16', []),
    ('letter_not_confidential', '/letters/req-17', []),
    ('resend', '/letters', ['[data-remind=req-14]']),
    ('request_new', '/letters/new', []),
    ('materials', '/materials', []),
    ('material_view', '/materials/doc-1', []),
    ('material_history', '/materials/doc-1', [HISTORY]),
    ('add_file', '/materials', ['[data-testid=add-file]']),
    ('archive_confirm', '/materials', ['[data-pick]', '[data-testid=archive-picked]']),
    ('archived', '/materials/archive', []),
    ('delivery_new', '/deliveries/new', []),
]
got, origin = {}, ACCESS.split('/#')[0]
os.makedirs(os.path.join(OUT, 'shots-app'), exist_ok=True)
with sync_playwright() as pw:
    browser = pw.chromium.launch(**({'channel': 'chrome'} if BROWSER == 'chrome' else {}))
    page = browser.new_page(viewport={'width': 1440, 'height': 900})
    page.goto(ACCESS)
    page.wait_for_selector('#app[aria-busy=false]')
    for name, path, presses in PAGES:
        page.goto(origin + path)
        page.wait_for_selector('#app[aria-busy=false]')
        page.evaluate('document.fonts.ready')
        for target in presses:
            page.locator(target).first.click()
        page.wait_for_timeout(1200)
        facts = page.evaluate(lf.FACTS)
        facts['url'] = path  # the Host's port changes on every run
        shot = lf.shot_name(name)
        # The window as it stands, like the reference pictures: a dialog and an open letter cover the window only.
        page.screenshot(path=os.path.join(OUT, 'shots-app', shot), type='jpeg', quality=70)
        facts['shot'] = 'shots-app/' + shot
        got[name] = facts
        print(lf.summary(name, facts))
    print('browser ' + browser.version)
    browser.close()
with open(os.path.join(OUT, 'candidate.json'), 'w') as f:
    json.dump(got, f, indent=1)
    f.write('\n')
