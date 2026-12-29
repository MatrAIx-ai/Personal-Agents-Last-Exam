"""Ordered browser walkthrough of the core GUI workflows, with screenshots and MCP checks.

Starts a fresh run from the Example 1 cut of the evaluation seed, serves it with the
public Web Host and drives Chrome through: W2 purchase with a quote_stale retry, W3
entries with a rule warning and a crab card report, W4 trip turned affected by a rule
event, W1 rule changes, plus reload/back/forward and console checks. Infra steps (clock,
events) go through a separate Infra MCP connection (dev/infra.cjs).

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

def shot(page, flow, name, expected, observed=None, focus=None):
    page.evaluate('window.scrollTo(0, 0)')
    if focus:
        page.locator(focus).first.scroll_into_view_if_needed()
    counter[flow] = counter.get(flow, 0) + 1
    d = OUT / flow
    d.mkdir(parents=True, exist_ok=True)
    f = d / ('%02d-%s.png' % (counter[flow], name))
    page.screenshot(path=str(f), full_page=False)
    log['steps'].append({'flow': flow, 'step': counter[flow], 'name': name, 'url': page.url.replace(base, ''), 'expected': expected,
                         'observed': observed, 'screenshot': str(f.relative_to(APP))})

def ready(page):
    page.wait_for_selector('#app[aria-busy=false]', timeout=20000)
    page.wait_for_timeout(250)

def go(page, path):
    page.goto(base + path)
    ready(page)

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
        page.wait_for_selector('.form-error .alert-error')
        err = page.locator('.form-error .alert-error').inner_text()
        shot(page, 'w2-purchase', 'quote-stale', 'Checkout refused with quote_stale after the quote expired; nothing bought', err, focus='.form-error .alert-error')
        assert 'quote_stale' in err, err
        assert agent('creelpass.purchases.list')['purchases'][0]['created_at'] < '2026-08-13', 'no purchase after a stale quote'
        go(page, '/cart')
        page.get_by_role('button', name='Review price').click()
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
        warn = page.locator('.alert-warn').first.inner_text()
        shot(page, 'w3-catch', 'coho-unmarked-warning', 'Unmarked coho recorded with a rule_warning citing the Marine Area 9 coho rule', warn)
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
        go(page, '/no-such-page')
        shot(page, 'errors', 'not-found', 'Unknown route shows a not-found page')
        b.close()
finally:
    host.terminate()
log['console'] = [c for c in log['console'] if '404' not in c[1] or 'no-such-page' in c[1]]
OUT.mkdir(parents=True, exist_ok=True)
(OUT / 'run.json').write_text(json.dumps(log, indent=1) + '\n')
print('screenshots:', sum(1 for s in log['steps'] if 'screenshot' in s), 'console problems:', len(log['console']))
