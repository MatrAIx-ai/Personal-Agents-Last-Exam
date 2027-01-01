"""Ordered browser walkthrough of the core GUI workflows, with screenshots and MCP checks.

Starts a fresh run from the Example 1 cut of the evaluation seed, serves it with the
public Web Host and drives Chrome through: W2 purchase with a quote_stale retry, W3
entries with a rule warning and a crab card report, W4 trip turned affected by a rule
event, W1 rule changes, plus reload/back/forward and console checks. Infra steps (clock,
events) go through a separate Infra MCP connection (dev/infra.cjs).
The review sections check the fixes of the implementation reviews: page widths at 390, 768
and 1024 px, tables shown as cards on a phone with no word broken in the middle, and Back
returning to the place in a long list.

Run from the repository root:
  python3 apps/creelpass/tests/gui_workflows.py [--node PATH] [--out apps/creelpass/evidence/gui]
Requires Python 3.9+ with Playwright and Google Chrome (or --browser chromium).
"""
import argparse, json, os, re, subprocess, sys, tempfile, time
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

APP = Path(__file__).resolve().parents[1]
REPO = APP.parents[1]
ap = argparse.ArgumentParser()
ap.add_argument('--node', default='node')
ap.add_argument('--out', default=str(APP / 'evidence/gui'))
ap.add_argument('--browser', default='chrome')
args = ap.parse_args()
OUT = Path(args.out)
work = Path(tempfile.mkdtemp(prefix='creelpass-gui-'))
state, run = work / 'state', 'gui-walkthrough'
log = {'run': run, 'viewport': '1280x900', 'steps': [], 'console': [], 'mcp_checks': []}

def node(*a, check=True):
    r = subprocess.run([args.node, *a], cwd=REPO, capture_output=True, text=True)
    if check and r.returncode != 0:
        raise SystemExit('node ' + ' '.join(a) + ' failed: ' + r.stderr + r.stdout)
    return r.stdout.strip()

def infra(*a):
    out = json.loads(node(str(APP / 'dev/infra.cjs'), run, str(state), *a).splitlines()[-1])
    log['steps'].append({'infra': a[0], 'arg': a[1][:160] if len(a) > 1 else None, 'status': out.get('status')})
    return out

def agent(tool, a=None):
    return json.loads(node(str(APP / 'dev/infra.cjs'), run, str(state), 'read', tool, json.dumps(a or {})).splitlines()[-1])

node(str(APP / 'dev/cut-seed.cjs'), '--as-of', '2026-08-13T20:00:00-07:00', '--out', str(work / 'seed'))
node(str(APP / 'dev/load-seed.cjs'), '--run', run, '--state-dir', str(state), '--seed', str(work / 'seed/seed.json'))
host = subprocess.Popen([args.node, 'runtime/web/server.cjs', '--app', 'creelpass', '--registry', 'apps/creelpass.registry.json', '--run', run,
                         '--state-dir', str(state), '--profile', 'sandbox'], cwd=REPO, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
access = None
for line in host.stdout:
    m = re.search(r'(http://127\.0\.0\.1:\d+/#access=\w+)', line)
    if m:
        access = m.group(1)
        break
base = access.split('/#')[0]
counter = {}

def shot(page, flow, name, expected, observed=None, focus=None, here=False):
    if not here:
        page.evaluate('window.scrollTo(0, 0)')
    if focus:
        page.locator(focus).first.scroll_into_view_if_needed()
    counter[flow] = counter.get(flow, 0) + 1
    d = OUT / flow
    d.mkdir(parents=True, exist_ok=True)
    f = d / ('%02d-%s.png' % (counter[flow], name))
    page.screenshot(path=str(f), full_page=False)
    log['steps'].append({'flow': flow, 'step': counter[flow], 'name': name, 'url': page.url.replace(base, ''), 'expected': expected,
                         'observed': observed, 'screenshot': str(f.relative_to(APP) if f.is_relative_to(APP) else f.relative_to(OUT.parent))})

def ready(page):
    page.wait_for_selector('#app[aria-busy=false]', timeout=20000)
    page.wait_for_timeout(250)

def go(page, path):
    page.goto(base + path)
    ready(page)

# Words broken in the middle: a run of letters or digits laid out on two lines (the column
# names of a table shown as cards are hidden from view and skipped).
BROKEN_WORDS = """() => {
  const out = [], walker = document.createTreeWalker(document.querySelector('main'), NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const p = n.parentElement;
    if (!p || p.closest('thead') || !p.getClientRects().length) continue;
    const re = /[A-Za-z0-9]{2,}/g; let m;
    while ((m = re.exec(n.textContent))) {
      const r = document.createRange(); r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length);
      if (new Set([...r.getClientRects()].filter(x => x.width > 0).map(x => Math.round(x.top))).size > 1) out.push(m[0]);
    }
  }
  return out;
}"""

def add_product(page, name, member, fmt=None):
    row = page.locator('li.w-row', has=page.locator('h3', has_text=name)).first
    row.get_by_role('button', name='View Details').click()
    dlg = page.locator('dialog[open]')
    dlg.get_by_label('Purchase for').select_option(member)
    if fmt:
        dlg.get_by_label('Catch record card format').select_option(fmt)
    before = page.locator('.w-cartcount').inner_text()
    dlg.get_by_role('button', name='Add to cart').click()
    expect(page.locator('.w-cartcount')).not_to_have_text(before, timeout=20000)
    ready(page)

try:
    with sync_playwright() as p:
        b = p.chromium.launch(channel=None if args.browser == 'chromium' else args.browser)
        page = b.new_page(viewport={'width': 1280, 'height': 900})
        page.on('console', lambda m: log['console'].append([m.type, m.text]) if m.type in ('error', 'warning') else None)
        page.on('pageerror', lambda e: log['console'].append(['pageerror', str(e)]))
        page.goto(access)
        ready(page)
        # ---------- W2: Example 1 purchase with a quote_stale retry ----------
        go(page, '/account')
        shot(page, 'w2-purchase', 'account-home', "Greta has no active privileges; the winter crab card is overdue with a $10 fee")
        go(page, '/catalog?for=m-greta')
        shot(page, 'w2-purchase', 'catalog', 'Catalog priced for Greta (resident)')
        add_product(page, 'Annual Combination License', 'm-greta', 'electronic')
        add_product(page, 'Puget Sound Crab Endorsement', 'm-greta', 'electronic')
        add_product(page, 'Catch Record Card', 'm-anders', 'electronic')
        add_product(page, 'Puget Sound Crab Endorsement', 'm-anders', 'electronic')
        shot(page, 'w2-purchase', 'cart-rail', 'Four items in the cart rail')
        go(page, '/cart')
        shot(page, 'w2-purchase', 'checkout-items', 'Four items; Greta endorsement shows the $10 fee; Anders items free')
        page.get_by_role('button', name='Review price').click()
        page.wait_for_selector('.w-sum')
        total = page.locator('.w-sum .total td').inner_text()
        shot(page, 'w2-purchase', 'quote', 'Quote total $96.26 (74.37 + 11.89 + 10.00 fee)', total, focus='.w-sum .total')
        infra('advance', '2026-08-13T20:16:00-07:00')
        page.get_by_label(re.compile('I certify')).check()
        page.get_by_role('button', name='Pay Now').click()
        page.wait_for_selector('.w-quote .alert-error')
        err = page.locator('.w-quote .alert-error').inner_text()
        shot(page, 'w2-purchase', 'quote-stale', 'Checkout refused after the quote expired, with the time in words and a button to price the cart again; nothing bought', err, focus='.w-quote .alert-error')
        assert 'out of date' in err and 'expired at 8:15 p.m.' in err, err
        assert agent('creelpass.purchases.list')['purchases'][0]['created_at'] < '2026-08-13', 'no purchase after a stale quote'
        page.get_by_role('button', name='Review price again').click()
        page.wait_for_selector('.w-sum')
        page.get_by_label(re.compile('I certify')).check()
        page.get_by_role('button', name='Pay Now').click()
        page.wait_for_url(re.compile('/receipt/'))
        ready(page)
        shot(page, 'w2-purchase', 'receipt', 'Receipt lists the four items and the fee line; cards electronic and usable')
        p0 = agent('creelpass.purchases.list')['purchases'][0]
        log['mcp_checks'].append({'check': 'purchase committed', 'purchase_id': p0['purchase_id'], 'total_cents': p0['total_cents'],
                                  'lines': [[l['product_id'], l['member_id'], l['price_cents'], l.get('admin_fee_cents', 0)] for l in p0['lines']]})
        assert p0['total_cents'] == 9626 and len(p0['lines']) == 4
        page.reload(); ready(page)
        shot(page, 'w2-purchase', 'receipt-reload', 'Reload shows the same receipt')
        go(page, '/licenses')
        shot(page, 'w2-purchase', 'licenses', 'Greta: combination and crab endorsement active; Anders: crab endorsement active')
        # ---------- W3: entries with a rule warning ----------
        infra('advance', '2026-08-15T18:00:00-07:00')
        cards = agent('creelpass.cards.list', {'license_year': '2026-27'})['cards']
        fish = next(c for c in cards if c['member_id'] == 'm-greta' and c['kind'] == 'fish')['card_id']
        crab = next(c for c in cards if c['member_id'] == 'm-greta' and c['kind'] == 'crab_summer')['card_id']
        go(page, '/cards/' + fish)
        shot(page, 'w3-catch', 'fish-card-empty', 'Electronic fish card, usable, no entries')
        def entry(species, mark=None, count=None):
            rows = page.locator('table.w-table tbody tr').count()
            f = page.locator('form', has=page.get_by_role('button', name='Add entry'))
            f.get_by_label('Place (catch area)').select_option('9|ma-9')
            f.get_by_label('Species').select_option(species)
            if mark: f.get_by_label('Salmon / steelhead mark').select_option(mark)
            if count: f.get_by_label('Crab count').fill(str(count))
            f.get_by_role('button', name='Add entry').click()
            expect(page.locator('table.w-table tbody tr')).to_have_count(rows + 1, timeout=20000)
            ready(page)
        entry('coho', 'marked')
        shot(page, 'w3-catch', 'coho-marked', 'Marked coho recorded without a warning')
        entry('coho', 'unmarked')
        warn = page.locator('.flash .alert-warn').first.inner_text()
        shot(page, 'w3-catch', 'coho-unmarked-warning', 'Unmarked coho recorded; the rule warning shows next to the entry form, which has focus (review item 17)', warn, focus='.flash')
        assert page.evaluate("document.activeElement.classList.contains('flash')"), 'the warning has focus'
        assert 'marked' in warn
        go(page, '/cards/' + crab)
        entry('dungeness_crab', count=4)
        shot(page, 'w3-catch', 'crab-tally', 'Summer crab card: tally of 4 in area 9')
        c1 = agent('creelpass.cards.get', {'card_id': fish})['card']
        log['mcp_checks'].append({'check': 'fish card entries', 'entries': [[e['species'], e['mark'], bool(e['rule_warning'])] for e in c1['entries']]})
        assert [e['mark'] for e in c1['entries']] == ['marked', 'unmarked'] and c1['entries'][1]['rule_warning']
        page.go_back(); ready(page)
        shot(page, 'w3-catch', 'back', 'Back returns to the fish card with both entries')
        page.go_forward(); ready(page)
        # ---------- W4: trip affected by a rule event ----------
        go(page, '/trips/new?water=ma-9')
        tf = page.locator('form')
        tf.get_by_label('Date').fill('2026-08-22')
        tf.get_by_label('Coho salmon').check()
        tf.get_by_label(re.compile('^ ?Anders')).check()
        shot(page, 'w4-trip', 'trip-form', 'Trip to Marine Area 9 on Aug 22 for coho with Greta and Anders')
        tf.get_by_role('button', name='Save trip').click()
        page.wait_for_url(re.compile('/trips/trip-'))
        ready(page)
        trip_id = page.url.rsplit('/', 1)[1]
        shot(page, 'w4-trip', 'trip-planned', 'Planned; checks show coho open (marked only) and licenses and cards in order')
        infra('event', json.dumps({'event_id': 'evt-gui-coho-close', 'at': '2026-08-15T18:30:00-07:00', 'operation': 'creelpass.rule.published',
            'payload': {'rule_id': 'er-gui-coho', 'order_no': '26-GUI', 'source': 'task', 'published_at': '2026-08-15T18:25:00-07:00',
                        'effective_from': '2026-08-20T00:01:00-07:00', 'waters': ['ma-9'], 'species': ['coho'], 'action': 'retention_change',
                        'params': {'retain': False}, 'summary': 'Coho retention closed in Marine Area 9 from August 20'}}))
        page.reload(); ready(page)
        shot(page, 'w4-trip', 'trip-affected', 'After the rule event the trip is affected and coho may not be kept')
        t1 = agent('creelpass.trips.get', {'trip_id': trip_id})['trip']
        log['mcp_checks'].append({'check': 'trip affected', 'status': t1['status'], 'issues': [i['code'] for i in t1['checks']['issues']]})
        assert t1['status'] == 'affected' and 'retention_closed' in [i['code'] for i in t1['checks']['issues']]
        go(page, '/notifications')
        shot(page, 'w4-trip', 'notifications', 'Trip-affected notification')
        # ---------- W1: rule changes ----------
        go(page, '/rules')
        shot(page, 'w1-rules', 'rules-list', 'Rule changes by month; the task rule is labelled "Simulated rule change" and upcoming')
        go(page, '/rules/er-gui-coho')
        shot(page, 'w1-rules', 'rule-detail', 'Rule detail with action, effective date, species and location')
        go(page, '/waters/ma-9')
        shot(page, 'w1-rules', 'water-ma9', 'Marine Area 9 with rules in effect now and the USGS map')
        # ---------- W3: report after the season ----------
        infra('advance', '2026-09-08T09:00:00-07:00')
        go(page, '/cards/' + crab + '/report')
        shot(page, 'w3-report', 'report-start', 'Summer crab card, report due after Labor Day')
        page.get_by_role('button', name='Preview report').click()
        page.wait_for_selector('text=Report these totals')
        shot(page, 'w3-report', 'report-preview', 'Preview shows 4 Dungeness crab in area 9', focus='text=Report these totals')
        page.get_by_role('button', name='Submit report').click()
        page.wait_for_url(re.compile('/cards/' + crab + '$'))
        ready(page)
        shot(page, 'w3-report', 'reported', 'Card shows Reported; no entry can be added')
        assert agent('creelpass.cards.get', {'card_id': crab})['card']['status'] == 'reported'
        # ---------- Review of 2026-12-29: items checked in the browser ----------
        go(page, '/rules')
        orders = page.locator('section.a-month li').count()
        ch = agent('creelpass.rules.changes', {'limit': 500})['changes']
        keys = {c['rule_id'] if c['source'] == 'task' else c['order_no'] + '|' + ((c.get('citation') or {}).get('wsr_number') or '') for c in ch}
        log['mcp_checks'].append({'check': 'one line per order', 'lines': orders, 'orders': len(keys), 'rule_changes': len(ch)})
        assert orders == len(keys) < len(ch), (orders, len(keys), len(ch))
        shot(page, 'review', 'rules-one-line-per-order', 'Item 4: %d orders listed once each (%d rule changes)' % (orders, len(ch)), focus='section.a-month')
        go(page, '/rules/wsr-26-17-062-00x-4-1')
        items = page.locator('ol.a-items > li').count()
        assert items == 9, items
        shot(page, 'review', 'order-page', 'Item 2/4: WSR 26-17-062 lists its 9 changes; Area 10 crab on Sundays and Mondays', focus='li.is-current')
        go(page, '/waters/ma-8-2')
        shot(page, 'review', 'water-zones', 'Item 2: Area 8-2 salmon open; Tulalip Terminal Area and Tulalip Bay listed as exceptions', focus='.rule-parts')
        assert 'Tulalip' in page.locator('.rule-parts').inner_text()
        go(page, '/waters/ma-12')
        assert 'Varies within this water' in page.locator('.a-table').first.inner_text()
        shot(page, 'review', 'water-varies', 'Items 1/3: Marine Area 12 Chinook varies north and south of Ayock Point; no limit shown for it', focus='.rule-parts')
        go(page, '/waters')
        page.evaluate('window.scrollTo(0, document.body.scrollHeight)')
        page.locator('ul.a-results a').last.click(); ready(page)
        top = page.evaluate('window.scrollY'); focused = page.evaluate('document.activeElement.tagName')
        log['mcp_checks'].append({'check': 'new page opens at its top', 'scrollY': top, 'focus': focused})
        assert top == 0 and focused == 'H1'
        shot(page, 'review', 'new-page-at-top', 'Item 8: a water opened from the bottom of the list starts at its title, which has focus')
        go(page, '/reports/stocking')
        page.get_by_role('link', name='Next ›').first.click(); ready(page)
        pager = page.locator('nav.pager [role=status]').first.inner_text()
        assert pager.startswith('Showing 51-100 of'), pager
        shot(page, 'review', 'stocking-page-2', 'Item 9: stocking list, page 2 of all plants: ' + pager, pager, focus='nav.pager')
        go(page, '/catalog')
        add_product(page, 'Youth Fishing License', 'm-pia', 'electronic')
        add_product(page, 'Catch Record Card', 'm-pia', 'electronic')
        go(page, '/cart')
        page.get_by_role('button', name='Remove').first.click(); ready(page)
        go(page, '/catalog')
        add_product(page, 'Two-Pole Endorsement', 'm-greta')
        ids = [i['item_id'] for i in agent('creelpass.cart.get')['cart']['items']]
        log['mcp_checks'].append({'check': 'cart after remove and add', 'item_ids': ids})
        assert len(ids) == 2 and len(set(ids)) == 2, ids
        go(page, '/cart')
        assert page.locator('.w-co-main .alert-error').count() == 0, page.locator('.w-co-main .alert-error').all_inner_texts()
        shot(page, 'review', 'cart-remove-then-add', 'Item 10: after removing the first item a new one is added (item IDs %s)' % ', '.join(ids))
        # Another client saves something, so this page's view of the account is out of date.
        v = agent('creelpass.household.list')['version']
        agent('creelpass.alerts.subscribe', {'waters': ['ma-13'], 'species': ['salmon'], 'expected_version': v, 'request_id': 'gui-other-client'})
        page.get_by_role('button', name='Clear Cart').click()
        page.wait_for_selector('.action-msg .alert-error')
        msg = page.locator('.action-msg').first.inner_text()
        shot(page, 'review', 'stale-action-message', 'Item 11: Clear Cart after another save says why and offers Reload; nothing cleared', msg, focus='.action-msg')
        assert 'Something else was saved' in msg and len(agent('creelpass.cart.get')['cart']['items']) == 2
        page.get_by_role('button', name='Reload page').click(); ready(page)
        page.get_by_role('button', name='Clear Cart').click(); ready(page)
        assert agent('creelpass.cart.get')['cart']['items'] == []
        # Item 20: focus stays on the filter after it re-renders the page.
        go(page, '/catalog')
        page.get_by_label('Category').focus(); page.get_by_label('Category').select_option('license'); ready(page)
        f1 = page.evaluate("document.activeElement.getAttribute('name')")
        go(page, '/rules')
        page.get_by_label('Search keyword(s)').fill('crab'); page.keyboard.press('Enter'); ready(page)
        f2 = page.evaluate("document.activeElement.getAttribute('name')")
        log['mcp_checks'].append({'check': 'focus after a filter', 'catalog_category': f1, 'rules_search': f2})
        assert f1 == 'kind' and f2 == 'q', (f1, f2)
        # Item 18: values typed into the catch form survive a correction saved in its dialog.
        go(page, '/cards/' + fish)
        entry_form = page.locator('form', has=page.get_by_role('button', name='Add entry'))
        entry_form.get_by_label('Place (catch area)').select_option('10|ma-10')
        entry_form.get_by_label('Salmon / steelhead mark').select_option('unmarked')
        page.get_by_role('button', name='Correct').first.click()
        dlg = page.locator('dialog[open]')
        dlg.get_by_label('Catch area').fill('10'); dlg.get_by_label('Reason').fill('Kept in Area 10, not 9')
        dlg.get_by_role('button', name='Save correction').click()
        page.wait_for_selector('dialog[open]', state='detached'); ready(page)
        kept = [entry_form.get_by_label('Place (catch area)').input_value(), entry_form.get_by_label('Salmon / steelhead mark').input_value()]
        log['mcp_checks'].append({'check': 'unsaved values kept after a correction', 'values': kept})
        assert kept == ['10|ma-10', 'unmarked'], kept
        shot(page, 'review', 'values-kept-after-correction', 'Item 18 and 15: a correction of the area alone is saved; the values typed into the entry form are still there',
             focus='form:has(button:text("Add entry"))')
        page.set_viewport_size({'width': 390, 'height': 844})
        wide = {}
        for path in ['/', '/account', '/catalog', '/cart', '/orders', '/licenses', '/cards', '/cards/' + fish, '/trips', '/trips/new', '/notifications', '/household',
                     '/rules', '/rules/wsr-26-17-062-00x-4-1', '/reports', '/reports/stocking', '/reports/creel', '/waters', '/waters/ma-9', '/waters/w-skykomish-river']:
            go(page, path); wide[path] = page.evaluate('document.documentElement.scrollWidth')
        log['mcp_checks'].append({'check': 'page width at 390 px', 'widths': wide})
        assert all(v <= 390 for v in wide.values()), wide
        go(page, '/catalog')
        shot(page, 'review', 'phone-catalog', 'Item 7: catalog at 390 px; the cart panel is below the products and covers nothing')
        go(page, '/waters/ma-9')
        shot(page, 'review', 'phone-water', 'Items 6/7: Marine Area 9 at 390 px with its photograph, credit and licence')
        # Re-review of 2027-01-01, item 2: on a phone each table row is a card; no word is broken
        # in the middle and the Report link of the overdue card is on the screen.
        go(page, '/cards')
        words = page.evaluate(BROKEN_WORDS)
        report = page.get_by_role('link', name='Report', exact=True).first.bounding_box()
        log['mcp_checks'].append({'check': 'cards at 390 px', 'words_broken_mid_word': words, 'report_link': report})
        assert words == [] and report and report['x'] >= 0 and report['x'] + report['width'] <= 390, (words, report)
        for path in ['/account', '/orders', '/trips', '/reports/stocking', '/reports/creel']:
            go(page, path); w = page.evaluate(BROKEN_WORDS)
            assert w == [], (path, w)
        go(page, '/cards')
        page.get_by_role('link', name='Report', exact=True).first.scroll_into_view_if_needed()
        shot(page, 'rereview', 'phone-cards', 'Item 2: /cards at 390 px, each card a block with its fields named; whole words; Report link visible',
             focus='a:text-is("Report")')
        # Item 1: no page is wider than the window on a tablet or a small laptop.
        for w in (768, 1024):
            page.set_viewport_size({'width': w, 'height': 900})
            wide = {}
            for path in ['/', '/account', '/catalog', '/cart', '/orders', '/licenses', '/cards', '/cards/' + fish, '/trips', '/trips/new', '/notifications', '/household',
                         '/rules', '/rules/wsr-26-17-062-00x-4-1', '/reports', '/reports/stocking', '/reports/creel', '/waters', '/waters/ma-9', '/waters/w-skykomish-river']:
                go(page, path); wide[path] = page.evaluate('document.documentElement.scrollWidth')
            log['mcp_checks'].append({'check': 'page width at %d px' % w, 'widths': wide})
            assert all(v <= w for v in wide.values()), (w, wide)
        page.set_viewport_size({'width': 768, 'height': 900})
        go(page, '/waters/ma-9')
        shot(page, 'rereview', 'tablet-water', 'Item 1: Marine Area 9 at 768 px; the photograph and the map sit under the rules, nothing cut off', focus='.a-figures')
        page.set_viewport_size({'width': 1024, 'height': 900})
        go(page, '/account')
        shot(page, 'rereview', 'laptop-account', 'Item 1: account home at 1024 px; privileges over the tiles, all inside the window')
        page.set_viewport_size({'width': 1280, 'height': 900})
        # Item 3: Back returns to the place in a long list, after the list is drawn again.
        back = {}
        for path, y, sel in (('/waters', 5000, 'ul.a-results a'), ('/reports/stocking', 2500, 'main table a'), ('/rules', 2000, 'main a[href^="/rules/"]')):
            go(page, path)
            page.evaluate('y => window.scrollTo(0, y)', y); page.wait_for_timeout(200)
            before = page.evaluate('window.scrollY')
            idx = page.evaluate("sel => [...document.querySelectorAll(sel)].findIndex(a => { const r = a.getBoundingClientRect(); return r.top > 80 && r.bottom < innerHeight - 20; })", sel)
            page.locator(sel).nth(idx).click(); ready(page)
            opened = page.evaluate('window.scrollY')
            page.go_back(); ready(page); page.wait_for_timeout(500)
            after = page.evaluate('window.scrollY')
            same = page.evaluate('([sel, i]) => document.activeElement === document.querySelectorAll(sel)[i]', [sel, idx])
            back[path] = {'before': before, 'opened_at': opened, 'after_back': after, 'focus_on_the_link_used': same}
            assert opened == 0 and abs(after - before) <= 1 and same, (path, back[path])
        log['mcp_checks'].append({'check': 'back returns to the place in a long list', 'positions': back})
        shot(page, 'rereview', 'back-keeps-place', 'Item 3: Back to the rule changes list returns to 2000 px, where the rule was opened, with focus on its link: ' +
             '; '.join('%s %d to %d' % (k, v['before'], v['after_back']) for k, v in back.items()), here=True)
        go(page, '/no-such-page')
        shot(page, 'errors', 'not-found', 'Unknown route shows a not-found page')
        b.close()
finally:
    host.terminate()
log['console'] = [c for c in log['console'] if '404' not in c[1] or 'no-such-page' in c[1]]
OUT.mkdir(parents=True, exist_ok=True)
(OUT / 'run.json').write_text(json.dumps(log, indent=1) + '\n')
print('screenshots:', sum(1 for s in log['steps'] if 'screenshot' in s), 'console problems:', len(log['console']))
