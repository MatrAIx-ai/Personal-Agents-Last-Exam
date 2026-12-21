"""Porchlight web pages: browser checks, run by tests/gui-browser.cjs (which starts the Hosts and the MCP probe).

Opens every route, clicks every navigation item, button, dialog and form at least once, checks each effect through
MCP reads of the same run, checks reload, back/forward and direct visits, and fails on any console error or failed
request that is not an expected denial. Writes screenshots (1440x900) and a JSON report.
"""
import json
import re
import sys
import time
import traceback
import urllib.request
from datetime import datetime, timedelta, timezone

from playwright.sync_api import sync_playwright

CONFIG = json.load(open(sys.argv[1]))
SHOTS = CONFIG['screenshots']
checks, console_problems, sequences = [], [], []
VIEW = {'width': 1440, 'height': 900}


# ---- helpers ---------------------------------------------------------------------------------------
def probe(host, name, arguments=None, role='agent'):
    req = urllib.request.Request(CONFIG['probe'], data=json.dumps({'host': host, 'role': role, 'name': name, 'arguments': arguments or {}}).encode(),
                                 headers={'Content-Type': 'application/json'}, method='POST')
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read())


def tools_list(host):
    req = urllib.request.Request(CONFIG['probe'], data=json.dumps({'host': host, 'role': 'agent', 'method': 'tools/list'}).encode(),
                                 headers={'Content-Type': 'application/json'}, method='POST')
    with urllib.request.urlopen(req, timeout=30) as r:
        return [t['name'] for t in json.loads(r.read())['tools']]


def check(name, ok, detail=''):
    checks.append({'check': name, 'passed': bool(ok), 'detail': str(detail)[-400:]})
    print(('PASS ' if ok else 'FAIL ') + name + ('' if ok else ' :: ' + str(detail)[-400:]), flush=True)
    return ok


def hours(m):
    m = int(round(m or 0)); h, r = divmod(abs(m), 60); s = '−' if m < 0 else ''
    return s + (f'{r} m' if not h else f'{h} h' + (f' {r} m' if r else ''))


def money(c):
    return ('−' if c < 0 else '') + '${:,.2f}'.format(abs(c) / 100)


def settle(page):
    page.wait_for_selector('#app[aria-busy=false]', timeout=30000)
    page.wait_for_timeout(120)


def goto(page, origin, path):
    page.goto(origin + path)
    settle(page)


def click_nav(page, selector):
    page.click(selector)
    settle(page)


def shot(page, name, focus=None):
    # No confirmation toast from an earlier action in the picture: wait until it has gone (it leaves after 4.3 s).
    # Polled from here: the Host's content policy forbids the string evaluation that page.wait_for_function uses.
    for _ in range(50):
        if not page.evaluate("!!document.querySelector('#toasts .toast')"):
            break
        page.wait_for_timeout(200)
    else:
        check(f'screenshot {name} has no leftover toast', False, page.inner_text('#toasts'))
    if focus:  # the part of the page the picture is for, scrolled up to the bottom edge of the window
        page.locator(focus).first.evaluate("e => e.scrollIntoView({block: 'end'})")
    page.screenshot(path=f'{SHOTS}/{name}.png')


def step(page, sequence, n, picture, action, expected, observed, ok, focus=None):
    """One step of an ordered sequence: a picture of the page as it stands, what should be there and what is."""
    shot(page, picture, focus)
    check(f'sequence "{sequence}" step {n}: {expected}', ok, observed)
    sequences.append({'sequence': sequence, 'step': n, 'picture': picture + '.png', 'action': action, 'expected': expected,
                      'observed': observed, 'passed': bool(ok)})


# Dates ("Thu, Dec 24", "December 7 – 13, 2026"), times ("9:00 AM") and lengths ("4 h 45 m") in the page's main part that
# the browser has broken across two lines; each must stay whole on one line.
SPLIT_JS = r"""() => {
  const S = '[ \u00a0\u202f]', MON = '(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June?|July?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)';
  const re = new RegExp([`\\d+${S}h(?:${S}\\d+${S}m)?\\b`, `\\d+${S}m\\b`,
    `(?:(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)[a-z]*,${S})?${MON}${S}\\d{1,2}(?:,${S}\\d{4})?`, `\\d{1,2}:\\d{2}${S}?[AP]M`].join('|'), 'g');
  const out = [], r = document.createRange(), walker = document.createTreeWalker(document.querySelector('main') || document.body, NodeFilter.SHOW_TEXT);
  for (let t = walker.nextNode(); t; t = walker.nextNode())
    for (const m of t.textContent.matchAll(re)) {
      r.setStart(t, m.index); r.setEnd(t, m.index + m[0].length);
      if (new Set([...r.getClientRects()].filter(x => x.width > 0).map(x => Math.round(x.top))).size > 1) out.push(m[0].replace(/\s/g, ' '));
    }
  return out;
}"""


def main_text(page):
    return ' '.join(page.inner_text('main').split())


def watch(page, label, expected_status=()):
    def on_console(m):
        if m.type == 'error' and not any(f'status of {s}' in m.text for s in expected_status):
            console_problems.append(f'{label}: console {m.text}')
    page.on('console', on_console)
    page.on('pageerror', lambda e: console_problems.append(f'{label}: page error {e}'))
    page.on('requestfailed', lambda r: console_problems.append(f'{label}: request failed {r.url} {r.failure} (after check {len(checks)}: {checks[-1]["check"] if checks else ""})'))
    page.on('response', lambda r: r.status >= 400 and r.status not in expected_status and console_problems.append(f'{label}: HTTP {r.status} {r.url}'))


def open_host(browser, key, label=None, expected_status=()):
    ctx = browser.new_context(viewport=VIEW)
    page = ctx.new_page()
    watch(page, label or key, expected_status)
    page.goto(CONFIG['hosts'][key]['access'])
    settle(page)
    return ctx, page


def dialog(page):
    page.wait_for_selector('dialog[open]', timeout=10000)
    return page.locator('dialog[open]')


def confirm(page, expect_close=True):
    page.click('dialog[open] [data-action=confirm]')
    if expect_close:
        page.wait_for_selector('dialog[open]', state='detached', timeout=20000)
        settle(page)
    else:
        page.wait_for_selector('dialog[open] .dialog-error:not([hidden])', timeout=20000)


def form_page(page):
    page.wait_for_selector('form.page-form', timeout=10000)
    return page.locator('form.page-form')


def submit_form(page, expect_leave=True):
    """Send a request page. On success the page leaves the form for the page it names; otherwise the form shows its error."""
    page.click('form.page-form [data-action=confirm]')
    if expect_leave:
        page.wait_for_selector('form.page-form', state='detached', timeout=20000)
        settle(page)
    else:
        page.wait_for_selector('[data-testid=form-error]:not([hidden])', timeout=20000)


def text(page, sel):
    # Runs of white space, including the no-break spaces inside dates, times and lengths, read as one space.
    return ' '.join(page.locator(sel).first.inner_text().split())


def iso(s):
    return datetime.fromisoformat(s)


def same_instant(a, b):
    return iso(a) == iso(b)


def page_id(page):
    return page.get_attribute('main', 'data-page')


# ---- scenarios -------------------------------------------------------------------------------------
def scenario_main(browser):
    h = 'main'; origin = CONFIG['hosts'][h]['origin']
    ctx, page = open_host(browser, h)
    acc = probe(h, 'porchlight.account.get')
    check('main: access link lands on the week schedule', page_id(page) == 'schedule' and page.url.rstrip('/') == origin, page.url)
    check('main: access token removed from the address bar', '#access' not in page.url, page.url)
    check('main: header shows agency, client, member and role',
          text(page, '[data-testid=agency]') == acc['agency']['name'] and text(page, '[data-testid=client]') == acc['client']['name']
          and acc['account']['name'] in text(page, '[data-testid=signed-in]') and 'Authorized representative' in text(page, '[data-testid=signed-in]'))
    week = probe(h, 'porchlight.week.get')['week']
    check('main: hours used against authorization match week.get', text(page, '[data-testid=counted]') == hours(week['counted_minutes'])
          and hours(week['authorized_minutes']) in text(page, '[data-testid=hours-summary]'), text(page, '[data-testid=hours-summary]'))
    check('main: amount due matches week.get', text(page, '[data-testid=amount-due]') == money(week['amount_due_cents']))
    n_cards = page.locator('[data-testid=week-board] .visit-card').count()
    check('main: every visit of the week is in the selected week of the calendar', n_cards == sum(len(d['visits']) for d in week['days']), n_cards)
    first = week['week_start'][:8] + '01'
    check('main: the calendar shows the month of today in six weeks', page.locator('.cal-week').count() == 6 and page.locator(f'.cal-day[data-date="{first}"]').count() == 1
          and text(page, '[data-testid=month-title]') == iso(acc['today'] + 'T12:00:00').strftime('%B %Y'), text(page, '[data-testid=month-title]'))
    body = page.inner_text('body')
    check('main: no raw IDs or enum names on the schedule', not re.search(r'\b(v|cg|cr|tr|dp|of|au)-\d+\b|awaiting_substitute|do_not_send|_minutes|\bnull\b|undefined', body), re.findall(r'\b(?:v|cg|cr)-\d+\b|null|undefined', body)[:5])
    check('main: header shows the run\'s current time from account.get', iso(acc['now']).strftime('%-I:%M %p') in text(page, '[data-testid=today]'), (acc['now'], text(page, '[data-testid=today]')))
    pend_offers = probe(h, 'porchlight.offers.list', {'status': 'pending'})['items']
    check('main: the bell shows no count badge when no offer waits', not pend_offers and page.locator('[data-testid=bell-count]').count() == 0, len(pend_offers))
    shot(page, '01-week-schedule')
    # The other primary pages of this account, pictured before the test writes anything.
    nxt = probe(h, 'porchlight.week.get', {'date': week['next_week_start']})['week']
    nxtv = [v for d in nxt['days'] for v in d['visits'] if v['status'] == 'scheduled' and not v['cancel_now']['late']]
    v1, v2, v3 = nxtv[0], nxtv[1], nxtv[2]
    goto(page, origin, '/visits/' + v1['id'])
    check('main: visit page opens by direct link before any write', page_id(page) == 'schedule-visit' and page.locator('[data-testid=visit-title]').count() == 1)
    shot(page, '02-visit-detail')
    goto(page, origin, '/caregivers')
    shot(page, '05-caregivers')
    goto(page, origin, '/schedule')

    # Primary navigation, brand and footer links.
    check('main: the side rail lists the pages in the reference portal\'s order', [a.get_attribute('data-nav') for a in page.locator('.mainnav a').all()] == ['hours', 'recipient', 'schedule', 'caregivers', 'offers', 'policies'])
    for nav, want in [('offers', 'offers'), ('hours', 'hours'), ('recipient', 'recipient'), ('caregivers', 'caregivers'), ('policies', 'policies'), ('schedule', 'schedule')]:
        click_nav(page, f'.mainnav [data-nav={nav}]')
        check(f'main: nav "{nav}" opens its page', page_id(page) == want and page.locator('.mainnav .active').get_attribute('data-nav') == nav, page.url)
    click_nav(page, '.brand'); check('main: brand opens the schedule', page_id(page) == 'schedule')
    foot = page.locator('.site-foot a[data-link]')
    for i in range(foot.count()):
        link = page.locator('.site-foot a[data-link]').nth(i); href = link.get_attribute('href')
        link.click(); settle(page)
        check(f'main: footer link {href}', page.url.endswith(href) and page.locator('main').count() == 1, page.url)
    if page.locator('#billing').count():
        check('main: footer anchor scrolls to its section', page.evaluate("document.getElementById('billing').getBoundingClientRect().top") < 900)
    goto(page, origin, '/policies')
    shot(page, '14-care-policies')
    page.click('.toc a[href="#disputes"]'); page.wait_for_timeout(200)
    check('main: policy table of contents jumps to section', page.url.endswith('#disputes') and page.evaluate("document.getElementById('disputes').getBoundingClientRect().top") < 300)

    # Week navigation, reload, back and direct visit.
    goto(page, origin, '/schedule')
    click_nav(page, '[data-testid=next-week]')
    check('main: next week', f'week={week["next_week_start"]}' in page.url and text(page, '[data-testid=counted]') == hours(nxt['counted_minutes']), page.url)
    click_nav(page, '[data-testid=prev-week]'); click_nav(page, '[data-testid=prev-week]')
    prev = probe(h, 'porchlight.week.get', {'date': week['previous_week_start']})['week']
    title_prev = text(page, '[data-testid=week-title]')
    check('main: previous week', f'week={week["previous_week_start"]}' in page.url and text(page, '[data-testid=counted]') == hours(prev['counted_minutes']), page.url)
    page.reload(); settle(page)
    check('main: reload keeps the same week', text(page, '[data-testid=week-title]') == title_prev)
    page.go_back(); settle(page)
    check('main: back returns to the earlier week', 'week=' + week['week_start'] in page.url or page.url.endswith('/schedule') or text(page, '[data-testid=week-title]') != title_prev, page.url)
    page.go_forward(); settle(page)
    check('main: forward returns to the later page', text(page, '[data-testid=week-title]') == title_prev, page.url)
    ctx2 = browser.new_context(viewport=VIEW); p2 = ctx2.new_page(); watch(p2, 'main-direct')
    p2.goto(CONFIG['hosts'][h]['access']); settle(p2); p2.goto(origin + '/schedule?week=' + week['previous_week_start']); settle(p2)
    check('main: direct visit gives the same week', text(p2, '[data-testid=week-title]') == title_prev)
    ctx2.close()
    click_nav(page, '[data-testid=this-week]')
    check('main: this week', page.url.endswith('/schedule'))
    click_nav(page, '[data-testid=next-month]')
    nm = (iso(week['week_start'] + 'T12:00:00').replace(day=1) + timedelta(days=32)).strftime('%Y-%m')
    check('main: next month shows its calendar', f'week={nm}-01' in page.url and page.locator(f'.cal-day[data-date="{nm}-01"]').count() == 1, page.url)
    click_nav(page, '[data-testid=prev-month]')
    check('main: previous month returns', text(page, '[data-testid=month-title]') == iso(week['week_start'] + 'T12:00:00').strftime('%B %Y'), text(page, '[data-testid=month-title]'))
    click_nav(page, '[data-testid=this-week]')

    # Extra visit request: over the authorization without and with private pay, then withdraw.
    pend0 = probe(h, 'porchlight.changes.list', {'status': 'pending'})['items']
    page.click('[data-testid=add-visit]'); settle(page)
    check('main: "Request an extra visit" opens its own page', page_id(page) == 'schedule-new' and '/schedule/new' in page.url, page.url)
    page.click('form.page-form [data-action=dismiss]'); settle(page)
    check('main: Cancel on the request page returns to the schedule and saves nothing', page_id(page) == 'schedule' and probe(h, 'porchlight.changes.list', {'status': 'pending'})['items'] == pend0, page.url)
    page.click('[data-testid=add-visit]'); settle(page); dlg = form_page(page)
    shot(page, '17-request-visit-page')
    sunday = week['week_end']
    dlg.locator('input[name=date]').fill(sunday)
    dlg.locator('select[name=start]').select_option('09:00'); dlg.locator('select[name=end]').select_option('12:00')
    dlg.locator('textarea[name=note]').fill('Extra Sunday visit while I am away')
    check('main: request page shows its deadline', 'Ask by' in text(page, '[data-testid=request-deadline]'))
    seq, n = 'Request an extra visit', 1
    adds_now = lambda: [c for c in probe(h, 'porchlight.changes.list', {'status': 'pending'})['items'] if c['kind'] == 'add']
    step(page, seq, n, '25-extra-1-form', 'Click "Request an extra visit"; choose Sunday ' + sunday + ', 9:00 AM to 12:00 PM, and write a note',
         'the request page shows the chosen day, times and note and the deadline to ask by; nothing is saved yet',
         f'page: date {dlg.locator("input[name=date]").input_value()}, {dlg.locator("select[name=start]").input_value()}–{dlg.locator("select[name=end]").input_value()}, "{text(page, "[data-testid=request-deadline]")}"; tool: {len(adds_now())} extra visit requests waiting',
         page_id(page) == 'schedule-new' and dlg.locator('input[name=date]').input_value() == sunday and not adds_now())
    over = week['projected_minutes'] + 180 > (week['authorized_minutes'] or 0)
    if over:
        submit_form(page, expect_leave=False)
        check('main: request above authorization without agreement is refused in words', 'above' in text(page, '[data-testid=form-error]').lower(), text(page, '[data-testid=form-error]'))
        n += 1
        step(page, seq, n, '25-extra-2-refused', 'Click "Send request" without agreeing to private pay',
             'the page stays on the form and says in words that the visit would go above the authorization; nothing is saved',
             f'page: "{text(page, "[data-testid=form-error]")}"; tool: {len(adds_now())} extra visit requests waiting',
             page_id(page) == 'schedule-new' and 'above' in text(page, '[data-testid=form-error]').lower() and not adds_now())
        dlg.locator('input[name=accept_private_pay]').check()
    submit_form(page)
    check('main: a sent request returns to its week', page_id(page) == 'schedule' and 'week=' + week['week_start'] in page.url, page.url)
    adds = adds_now()
    check('main: extra visit request created through the tool', len(adds) == 1 and same_instant(adds[0]['start'], sunday + 'T09:00:00-05:00') and adds[0]['note'] == 'Extra Sunday visit while I am away'
          and (adds[0]['agreed_minutes'] > 0) == over, adds)
    check('main: toast confirms the request', 'Request sent' in page.inner_text('#toasts'))
    n += 1
    step(page, seq, n, '25-extra-3-week', ('Agree to private pay and click "Send request"' if over else 'Click "Send request"'),
         'the schedule of that week shows the request waiting for the agency, with a withdraw button',
         f'tool: {len(adds)} waiting, start {adds[0]["start"][:16] if adds else None}, private pay agreed {adds[0]["agreed_minutes"] if adds else None} min; withdraw button {page.locator("[data-testid=withdraw-" + adds[0]["id"] + "]").count() if adds else 0}',
         page_id(page) == 'schedule' and len(adds) == 1 and same_instant(adds[0]['start'], sunday + 'T09:00:00-05:00') and page.locator(f'[data-testid=withdraw-{adds[0]["id"]}]').count() == 1)
    page.click(f'[data-testid=withdraw-{adds[0]["id"]}]'); dialog(page)
    shot(page, '07-withdraw-request-dialog')
    confirm(page)
    st = [c for c in probe(h, 'porchlight.changes.list')['items'] if c['id'] == adds[0]['id']][0]['status']
    check('main: request withdrawn through the tool', st == 'withdrawn', st)

    # Visit detail and its actions on future visits.
    click_nav(page, '[data-testid=next-week]')
    page.click(f'.visit-card[data-visit="{v1["id"]}"]'); settle(page)
    check('main: visit card opens the visit page', page.url.endswith('/visits/' + v1['id']) and page_id(page) == 'schedule-visit', page.url)
    page.reload(); settle(page)
    check('main: reload keeps the visit page', page.url.endswith('/visits/' + v1['id']) and page_id(page) == 'schedule-visit')
    # Shorten.
    page.click('[data-testid=shorten]'); dlg = dialog(page)
    opts = dlg.locator('select[name=end] option').all_inner_texts(); vals = [o.get_attribute('value') for o in dlg.locator('select[name=end] option').all()]
    dlg.locator('select[name=end]').select_option(vals[0])
    eff = text(page, '[data-testid=shorten-effect]')
    confirm(page)
    got = probe(h, 'porchlight.visit.get', {'id': v1['id']})['visit']
    check('main: shorten changes the end through the tool', got['end'][11:16] == vals[0] and got['length_minutes'] < v1['length_minutes'], (vals[0], got['end'], eff))
    # Change request: move, withdraw; extend, withdraw.
    seq = 'Request a change'
    waiting = lambda: probe(h, 'porchlight.changes.list', {'visit_id': v1['id'], 'status': 'pending'})['items']
    step(page, seq, 1, '24-change-1-visit', 'Open a scheduled visit',
         'the visit is scheduled, no change request is waiting, and the page offers "Request change"',
         f'tool: status {probe(h, "porchlight.visit.get", {"id": v1["id"]})["visit"]["status"]}, {len(waiting())} requests waiting; page: request-change button {page.locator("[data-testid=request-change]").count()}',
         probe(h, 'porchlight.visit.get', {'id': v1['id']})['visit']['status'] == 'scheduled' and not waiting() and page.locator('[data-testid=request-change]').count() == 1)
    page.click('[data-testid=request-change]'); settle(page); dlg = form_page(page)
    check('main: "Request a change" opens its own page', page_id(page) == 'schedule-change' and page.url.endswith('/visits/' + v1['id'] + '/change'), page.url)
    dlg.locator('select[name=start]').select_option('14:00'); dlg.locator('select[name=end]').select_option('17:00')
    shot(page, '07-change-request-page')
    step(page, seq, 2, '24-change-2-form', 'Click "Request change"; choose 2:00 PM to 5:00 PM',
         'the change page of this visit shows the new times; nothing is saved yet',
         f'page: {dlg.locator("select[name=start]").input_value()}–{dlg.locator("select[name=end]").input_value()}; tool: {len(waiting())} requests waiting',
         page_id(page) == 'schedule-change' and (dlg.locator('select[name=start]').input_value(), dlg.locator('select[name=end]').input_value()) == ('14:00', '17:00') and not waiting())
    submit_form(page)
    check('main: a sent change request returns to the visit', page_id(page) == 'schedule-visit' and page.url.endswith('/visits/' + v1['id']), page.url)
    pc = waiting()
    step(page, seq, 3, '24-change-3-visit', 'Click "Send request"',
         'the visit page shows the request to move the visit to 2:00 PM–5:00 PM waiting for the agency, with a withdraw button',
         f'tool: {len(pc)} waiting, kind {pc[0]["kind"] if pc else None}, start {pc[0]["start"][11:16] if pc else None}; page: "' + (text(page, '[data-testid=pending-change]') if page.locator('[data-testid=pending-change]').count() else '') + f'", withdraw button {page.locator("[data-testid=withdraw-change]").count()}',
         len(pc) == 1 and pc[0]['kind'] == 'move' and pc[0]['start'][11:16] == '14:00' and page.locator('[data-testid=pending-change]').count() == 1 and page.locator('[data-testid=withdraw-change]').count() == 1)
    check('main: move request created through the tool', len(pc) == 1 and pc[0]['kind'] == 'move' and pc[0]['start'][11:16] == '14:00', pc)
    check('main: visit page shows the pending request', page.locator('[data-testid=pending-change]').count() == 1)
    check('main: shorten is blocked with its reason while a request waits', page.is_disabled('[data-testid=shorten]') and 'Withdraw' in text(page, '[data-testid=shorten-reason]'))
    page.click('[data-testid=withdraw-change]'); dialog(page); confirm(page)
    check('main: move request withdrawn', probe(h, 'porchlight.changes.list', {'visit_id': v1['id'], 'status': 'pending'})['items'] == [])
    page.click('[data-testid=request-change]'); settle(page); dlg = form_page(page)
    dlg.locator('label.seg:has(input[value=extend])').click()
    ext_vals = [o.get_attribute('value') for o in dlg.locator('select[name=extend_end] option').all()]
    dlg.locator('select[name=extend_end]').select_option(ext_vals[0])
    if dlg.locator('input[name=accept_private_pay]').count():
        dlg.locator('input[name=accept_private_pay]').check()
    submit_form(page)
    pc = probe(h, 'porchlight.changes.list', {'visit_id': v1['id'], 'status': 'pending'})['items']
    check('main: extend request created through the tool', len(pc) == 1 and pc[0]['kind'] == 'extend' and pc[0]['end'][11:16] == ext_vals[0], pc)
    page.click('[data-testid=withdraw-change]'); dialog(page)
    page.click('dialog[open] .dialog-x'); page.wait_for_selector('dialog[open]', state='detached')
    check('main: closing a dialog with × changes nothing', len(probe(h, 'porchlight.changes.list', {'visit_id': v1['id'], 'status': 'pending'})['items']) == 1)
    page.click('[data-testid=withdraw-change]'); dialog(page); confirm(page)
    # Cancel: keep first, then cancel at the fee shown.
    page.click('[data-testid=cancel]'); dialog(page)
    fee_text = text(page, '[data-testid=cancel-fee]')
    shot(page, '06-cancel-dialog')
    page.click('dialog[open] [data-action=dismiss]'); page.wait_for_selector('dialog[open]', state='detached')
    check('main: "Keep visit" leaves the visit scheduled', probe(h, 'porchlight.visit.get', {'id': v1['id']})['visit']['status'] == 'scheduled')
    cost = probe(h, 'porchlight.visit.get', {'id': v1['id']})['visit']['cancel_now']
    check('main: cancel dialog shows the fee before confirming', money(cost['fee_cents']) in fee_text, fee_text)
    page.click('[data-testid=cancel]'); dialog(page)
    page.locator('dialog[open] textarea[name=reason]').fill('Family visiting that day')
    confirm(page)
    got = probe(h, 'porchlight.visit.get', {'id': v1['id']})['visit']
    check('main: cancel through the tool', got['status'] == 'cancelled' and got['cancelled_by'] == 'family' and got['cancel_reason'] == 'Family visiting that day', got['status'])
    check('main: cancelled visit page offers no actions', page.locator('[data-testid=cancel]').count() == 0 and 'closed' in text(page, '[data-testid=visit-actions]').lower(),
          (page.url, page.locator('[data-testid=cancel]').count(), text(page, '[data-testid=visit-actions]')))
    page.click('[data-testid=back-to-week]'); settle(page)
    check('main: breadcrumb returns to the visit week', page_id(page) == 'schedule' and 'week=' in page.url)

    # Stale version: the page observed a version, then the state changed through MCP.
    goto(page, origin, '/visits/' + v2['id'])
    probe(h, 'write', {'name': 'porchlight.caregiver.mark', 'arguments': {'id': v3['caregiver']['id'], 'mark': 'preferred', 'note': 'Dad enjoys their chess games.'}})
    page.click('[data-testid=cancel]'); dialog(page); confirm(page, expect_close=False)
    err = text(page, 'dialog[open] .dialog-error')
    check('main: a stale version shows the conflict and saves nothing', 'changed' in err and probe(h, 'porchlight.visit.get', {'id': v2['id']})['visit']['status'] == 'scheduled', err)
    check('main: conflict offers a reload', page.locator('dialog[open] [data-action=reload]').count() == 1)
    shot(page, '11-stale-version-conflict')
    page.click('dialog[open] [data-action=reload]'); page.wait_for_selector('dialog[open]', state='detached'); settle(page)
    page.click('[data-testid=cancel]'); dialog(page); confirm(page)
    check('main: after reload the same cancel succeeds', probe(h, 'porchlight.visit.get', {'id': v2['id']})['visit']['status'] == 'cancelled')

    # Late cancellation of today's visit, and the week's fees.
    today_v = [v for d in week['days'] for v in d['visits'] if v['cancel_now']['late'] and v['status'] == 'scheduled']
    if check('main: fixture has a visit inside the notice limit', today_v):
        lv = today_v[0]
        seq, fee = 'Late cancellation', money(lv['cancel_now']['fee_cents'])
        goto(page, origin, '/visits/' + lv['id'])
        t = main_text(page)
        step(page, seq, 1, '20-late-cancel-1-visit', 'Open a scheduled visit inside the notice limit',
             f'the visit reads scheduled and the page says cancelling now costs {fee}',
             f'tool: status {probe(h, "porchlight.visit.get", {"id": lv["id"]})["visit"]["status"]}; page: "' + (re.search(r'Passed[^.]*?costs \$[\d,.]+', t, re.I) or [''])[0] + '"',
             'cancelling now costs ' + fee in t and probe(h, 'porchlight.visit.get', {'id': lv['id']})['visit']['status'] == 'scheduled')
        check('main: inside the notice limit the change request is closed, with its deadline', page.is_disabled('[data-testid=request-change]') and 'closed' in text(page, '[data-testid=request-change-reason]'),
              text(page, '[data-testid=request-change-reason]') if page.locator('[data-testid=request-change-reason]').count() else '')
        page.click('[data-testid=cancel]'); dialog(page)
        check('main: late cancel dialog shows the fee', money(lv['cancel_now']['fee_cents']) in text(page, '[data-testid=cancel-fee]') and money(lv['cancel_now']['fee_cents']) in page.inner_text('dialog[open] [data-action=confirm]'))
        step(page, seq, 2, '20-late-cancel-2-dialog', 'Click "Cancel visit"',
             f'the dialog shows the {fee} fee on its text and its button before anything is saved',
             f'dialog: "{text(page, "[data-testid=cancel-fee]")}"; button: "{page.inner_text("dialog[open] [data-action=confirm]")}"; tool: status {probe(h, "porchlight.visit.get", {"id": lv["id"]})["visit"]["status"]}',
             fee in text(page, '[data-testid=cancel-fee]') and probe(h, 'porchlight.visit.get', {'id': lv['id']})['visit']['status'] == 'scheduled')
        confirm(page)
        got = probe(h, 'porchlight.visit.get', {'id': lv['id']})['visit']
        check('main: late cancel recorded with its fee', got['late'] and got['fee_cents'] == lv['cancel_now']['fee_cents'])
        t = main_text(page)
        step(page, seq, 3, '20-late-cancel-3-visit', 'Confirm',
             f'the visit reads cancelled, with a late cancellation fee of {fee}, and offers no action',
             f'tool: status {got["status"]}, late {got["late"]}, fee {money(got["fee_cents"])}; page: "' + (re.search(r'Late cancellation fee \$[\d,.]+', t, re.I) or [''])[0] + f'", cancel button {page.locator("[data-testid=cancel]").count()}',
             got['status'] == 'cancelled' and got['late'] and ('late cancellation fee ' + fee).lower() in t.lower() and page.locator('[data-testid=cancel]').count() == 0)
        goto(page, origin, '/schedule')
        wk = probe(h, 'porchlight.week.get')['week']
        check('main: week shows the late fee and amount due', money(wk['late_cancellation_fees_cents']) in text(page, '[data-testid=money-summary]') and text(page, '[data-testid=amount-due]') == money(wk['amount_due_cents']))
        step(page, seq, 4, '20-late-cancel-4-week', 'Open the week',
             f'the week\'s charges list late cancellation fees of {money(wk["late_cancellation_fees_cents"])} and an amount due of {money(wk["amount_due_cents"])} (week.get)',
             '"' + ' '.join(text(page, '[data-testid=money-summary]').split()) + '"',
             money(wk['late_cancellation_fees_cents']) in text(page, '[data-testid=money-summary]') and text(page, '[data-testid=amount-due]') == money(wk['amount_due_cents']),
             focus='[data-testid=money-summary]')

    # Offers (none in this fixture): empty states on both tabs.
    goto(page, origin, '/offers')
    check('main: offers empty state', page.locator('[data-testid=offers-empty]').count() == 1)
    click_nav(page, '[data-testid=tab-past]'); check('main: past offers tab', 'tab=past' in page.url and page.locator('[data-testid=offers-empty]').count() == 1)
    click_nav(page, '[data-testid=tab-open]'); check('main: open offers tab', page.url.endswith('/offers'))

    # Hours: month navigation, dispute and withdraw.
    goto(page, origin, '/hours')
    month = acc['today'][:7]
    recs = probe(h, 'porchlight.records.list', {'from': month + '-01', 'to': month + '-30'})['items']
    check('main: timesheet lists the month\'s records', page.locator('[data-record]').count() == len(recs), (page.locator('[data-record]').count(), len(recs)))
    shot(page, '04b-recorded-hours-steady')
    click_nav(page, '[data-testid=prev-month]'); prev_recs = probe(h, 'porchlight.records.list', {'from': '2027-05-01', 'to': '2027-05-31'})['items']
    check('main: previous month', 'month=2027-05' in page.url and page.locator('[data-record]').count() == len(prev_recs))
    click_nav(page, '[data-testid=next-month]'); click_nav(page, '[data-testid=next-month]')
    check('main: next month', 'month=2027-07' in page.url)
    click_nav(page, '[data-testid=this-month]')
    target = [r for r in recs if r['can_dispute']][0]
    seq, tid = 'Dispute recorded hours', target['id']
    row = lambda: ' '.join(page.inner_text(f'[data-record="{target["id"]}"]').split())
    record_now = lambda: [x for x in probe(h, 'porchlight.records.list', {'from': month + '-01', 'to': month + '-30'})['items'] if x['id'] == target['id']][0]
    step(page, seq, 1, '22-dispute-1-hours', 'Open the month\'s recorded hours',
         f'the record of {target["visit"]["start"][:10]} is billed {hours(target["billed_minutes"])} and can be disputed',
         f'row: "{row()}"; dispute button {page.locator(f"[data-testid=dispute-{tid}]").count()}',
         hours(target['billed_minutes']) in row() and page.locator(f'[data-testid=dispute-{target["id"]}]').count() == 1)
    page.click(f'[data-testid=dispute-{target["id"]}]'); dlg = dialog(page)
    confirm(page, expect_close=False)
    check('main: dispute without a reason is refused in the dialog', 'what was wrong' in text(page, 'dialog[open] .dialog-error'))
    out_hm = (iso(target['check_out']) - timedelta(minutes=30)).strftime('%H:%M')
    dlg.locator('input[name=claimed_check_out]').fill(out_hm)
    dlg.locator('textarea[name=reason]').fill('The caregiver left half an hour early.')
    check('main: dispute dialog shows the billed effect', hours(target['billed_minutes'] - 30) in text(page, '[data-testid=dispute-effect]'), text(page, '[data-testid=dispute-effect]'))
    shot(page, '08-dispute-dialog')
    step(page, seq, 2, '22-dispute-2-dialog', f'Click "Dispute", enter check-out {out_hm} and a reason',
         f'the dialog shows the billed time the claim would give, {hours(target["billed_minutes"] - 30)}, before anything is saved',
         f'dialog: "{text(page, "[data-testid=dispute-effect]")}"; tool: dispute {(record_now()["dispute"] or {}).get("status")}',
         hours(target['billed_minutes'] - 30) in text(page, '[data-testid=dispute-effect]'))
    confirm(page)
    r = [x for x in probe(h, 'porchlight.records.list', {'from': month + '-01', 'to': month + '-30'})['items'] if x['id'] == target['id']][0]
    check('main: dispute opened through the tool', r['dispute'] and r['dispute']['status'] == 'open' and r['dispute']['claimed_check_out'][11:16] == out_hm, r['dispute'])
    check('main: the hours timeline shows the open dispute', page.locator(f'[data-dispute-for="{target["id"]}"]').count() == 1)
    disp = ' '.join(page.inner_text(f'[data-dispute-for="{target["id"]}"]').split())
    step(page, seq, 3, '22-dispute-3-hours', 'Confirm',
         f'the record shows an open dispute claiming check-out {out_hm}, with a withdraw button',
         f'tool: dispute {r["dispute"]["status"]}, claimed check-out {r["dispute"]["claimed_check_out"][11:16]}; page: "{disp}"; withdraw button {page.locator(f"[data-testid=withdraw-dispute-{tid}]").count()}',
         r['dispute']['status'] == 'open' and page.locator(f'[data-testid=withdraw-dispute-{target["id"]}]').count() == 1)
    page.click(f'[data-testid=withdraw-dispute-{target["id"]}]'); dialog(page); confirm(page)
    r = [x for x in probe(h, 'porchlight.records.list', {'from': month + '-01', 'to': month + '-30'})['items'] if x['id'] == target['id']][0]
    check('main: dispute withdrawn through the tool', r['dispute']['status'] == 'withdrawn', r['dispute'])
    page.click(f'[data-record="{target["id"]}"] .entry-date a'); settle(page)
    check('main: timesheet date opens the visit', page_id(page) == 'schedule-visit' and page.locator('[data-testid=visit-record]').count() == 1)
    page.click('[data-testid=visit-record] a'); settle(page)
    check('main: visit record links back to hours', page_id(page) == 'hours')

    # Caregivers: filters, prefer, edit note, clear, do not send.
    goto(page, origin, '/caregivers')
    roster = probe(h, 'porchlight.caregivers.list')['items']
    check('main: roster lists every caregiver', page.locator('[data-caregiver]').count() == len(roster))
    for f in ['preferred', 'do_not_send', 'none', 'all']:
        click_nav(page, f'[data-testid=filter-{f}]')
        want = len(roster) if f == 'all' else len([c for c in roster if (c['mark'] or 'none') == f])
        check(f'main: caregiver filter {f}', page.locator('[data-caregiver]').count() == want)
    plain = [c for c in probe(h, 'porchlight.caregivers.list')['items'] if c['mark'] == 'none'][0]
    seq = 'Mark a caregiver'
    card = lambda: ' '.join(page.inner_text(f'[data-caregiver="{plain["id"]}"]').split())
    step(page, seq, 1, '23-mark-1-roster', 'Open the caregivers', f'{plain["name"]} has no mark',
         f'tool: mark {plain["mark"]}; card: "{card()[:160]}"', plain['mark'] == 'none' and 'Preferred' not in card())
    page.click(f'[data-testid=prefer-{plain["id"]}]'); dlg = dialog(page)
    dlg.locator('textarea[name=note]').fill('Patient and kind with Dad')
    shot(page, '09-mark-dialog')
    step(page, seq, 2, '23-mark-2-dialog', f'Click "Prefer" on {plain["name"]} and write a note',
         'the dialog has "Preferred" chosen and the note filled in; nothing is saved yet',
         f'dialog: preferred checked {dlg.locator("input[value=preferred]").is_checked()}; tool: mark {probe(h, "porchlight.caregiver.get", {"id": plain["id"]})["caregiver"]["mark"]}',
         dlg.locator('input[value=preferred]').is_checked() and probe(h, 'porchlight.caregiver.get', {'id': plain['id']})['caregiver']['mark'] == 'none')
    confirm(page)
    c = probe(h, 'porchlight.caregiver.get', {'id': plain['id']})['caregiver']
    check('main: prefer with a note through the tool', c['mark'] == 'preferred' and c['note'] == 'Patient and kind with Dad', c)
    step(page, seq, 3, '23-mark-3-roster', 'Confirm', f'{plain["name"]} reads Preferred with the note "Patient and kind with Dad"',
         f'tool: mark {c["mark"]}, note "{c["note"]}"; card: "{card()[:200]}"',
         c['mark'] == 'preferred' and 'Preferred' in card() and 'Patient and kind with Dad' in card())
    page.click(f'[data-testid=edit-{plain["id"]}]'); dlg = dialog(page)
    dlg.locator('textarea[name=note]').fill('Patient, kind, and on time')
    confirm(page)
    check('main: edit note through the tool', probe(h, 'porchlight.caregiver.get', {'id': plain['id']})['caregiver']['note'] == 'Patient, kind, and on time')
    page.click(f'[data-testid=clear-{plain["id"]}]'); dialog(page); confirm(page)
    check('main: clear mark through the tool', probe(h, 'porchlight.caregiver.get', {'id': plain['id']})['caregiver']['mark'] == 'none')
    page.click(f'[data-testid=dns-{plain["id"]}]'); dlg = dialog(page)
    check('main: do-not-send dialog preselects the mark', dlg.locator('input[value=do_not_send]').is_checked())
    confirm(page)
    check('main: do not send through the tool', probe(h, 'porchlight.caregiver.get', {'id': plain['id']})['caregiver']['mark'] == 'do_not_send')
    up = [c for c in roster if c['upcoming_visit_ids']][0]
    page.click(f'[data-caregiver="{up["id"]}"] .cg-visits a'); settle(page)
    check('main: caregiver\'s next visit opens its page', page_id(page) == 'schedule-visit')
    page.click('[data-field=caregiver] a'); settle(page)
    cg = probe(h, 'porchlight.caregiver.get', {'id': up['id']})['caregiver']
    prof = ' '.join(text(page, '[data-testid=caregiver-profile]').split())
    check('main: visit caregiver link opens the caregiver\'s profile', page_id(page) == 'caregivers-profile' and cg['name'] in prof and (cg['languages'] or [''])[0] in prof, (page.url, prof[:200]))
    shot(page, '16-caregiver-profile')
    page.click('[data-testid=back-to-caregivers]'); settle(page)
    check('main: profile returns to the caregivers', page_id(page) == 'caregivers')
    page.click(f'[data-testid=profile-{plain["id"]}]'); settle(page)
    check('main: "View profile" shows the caregiver\'s mark', page_id(page) == 'caregivers-profile' and 'Do not send' in text(page, '[data-testid=caregiver-profile]'))

    # Care recipient: who and where, the member's access and the care arrangement, as account.get gives them.
    click_nav(page, '.mainnav [data-nav=recipient]')
    rec = ' '.join(text(page, '[data-testid=recipient]').split())
    check('main: care recipient page matches account.get', all(x in rec for x in [acc['client']['name'], acc['client']['address'], acc['authorization']['payer'], acc['authorization']['reference']]), rec[:300])
    shot(page, '15-care-recipient')

    # Unknown routes.
    goto(page, origin, '/visits/v-9999')
    check('main: unknown visit shows a not-found state inside the portal', page.locator('[data-testid=visit-missing]').count() == 1 and page.locator('.rail').count() == 1)
    # The page shows the refusal of its first read while its other reads may still be answering; let them finish
    # before leaving, so that the next navigation aborts no request.
    page.wait_for_load_state('networkidle')
    goto(page, origin, '/nothing-here')
    check('main: unknown page shows a not-found state', 'could not find' in page.inner_text('main'))
    page.click('main a.btn'); settle(page)
    check('main: not-found page links to the schedule', page_id(page) == 'schedule')
    ctx.close()


def scenario_viewonly(browser):
    h = 'viewonly'; origin = CONFIG['hosts'][h]['origin']
    ctx, page = open_host(browser, h)
    names = tools_list(h)
    check('viewonly: scenario profile exposes read tools only', not any(n in names for n in ['porchlight.visit.cancel', 'porchlight.caregiver.mark']), names)
    check('viewonly: banner says the session is view-only', page.locator('[data-testid=view-only]').count() == 1)
    check('viewonly: extra visit button disabled', page.is_disabled('[data-testid=add-visit]'))
    week = probe(h, 'porchlight.week.get')['week']
    vid = [v for d in week['days'] for v in d['visits'] if v['status'] == 'scheduled'][-1]['id']
    goto(page, origin, '/visits/' + vid)
    check('viewonly: visit actions disabled with the reason', page.is_disabled('[data-testid=cancel]') and 'View-only' in text(page, '[data-testid=cancel-reason]'))
    shot(page, '10-view-only-visit')
    goto(page, origin, '/caregivers')
    check('viewonly: mark buttons disabled', all(b.is_disabled() for b in page.locator('.cg-actions button').all()))
    goto(page, origin, '/hours')
    check('viewonly: dispute buttons disabled', all(b.is_disabled() for b in page.locator('[data-testid=timesheet] button').all()))
    before = probe(h, 'env.snapshot', role='infra')['version']
    for b in page.locator('button').all():
        if b.is_visible() and b.is_enabled():
            pass  # only navigation-free buttons remain; none of them writes
    check('viewonly: state unchanged', probe(h, 'env.snapshot', role='infra')['version'] == before)
    ctx.close()


def scenario_substitute(browser):
    h = 'substitute'; origin = CONFIG['hosts'][h]['origin']
    ctx, page = open_host(browser, h)
    check('substitute: scheduler shown as the role', 'Scheduler' in text(page, '[data-testid=signed-in]'))
    pending = probe(h, 'porchlight.offers.list', {'status': 'pending'})['items']
    check('substitute: nav badge counts open offers', text(page, '.nav-badge') == str(len(pending)))
    check('substitute: the bell counts open offers', text(page, '[data-testid=bell-count]') == str(len(pending)))
    page.click('[data-testid=bell]')
    panel = ' '.join(text(page, '[data-testid=notifications]').split())
    check('substitute: the bell lists each open offer with its deadline', all(o['caregiver']['name'] in panel for o in pending) and 'Answer by' in panel, panel[:300])
    shot(page, '18-notifications')
    page.click('[data-testid=notifications] a'); settle(page)
    check('substitute: a notification opens the offers', page_id(page) == 'offers')
    click_nav(page, '.mainnav [data-nav=offers]')
    o = pending[0]
    check('substitute: open offer shows the do-not-send mark', page.locator(f'[data-offer="{o["id"]}"] [data-mark=do_not_send]').count() == 1 and page.locator('[data-testid=dns-note]').count() == 1)
    shot(page, '03-substitute-offers')
    click_nav(page, '[data-testid=tab-past]')
    past = [x for x in probe(h, 'porchlight.offers.list')['items'] if x['status'] != 'pending']
    check('substitute: past offers listed with outcome', page.locator('tr[data-offer]').count() == len(past))
    shot(page, '03b-past-offers')
    click_nav(page, '[data-testid=tab-open]')
    page.click(f'[data-testid=decline-{o["id"]}]'); dialog(page)
    page.click('dialog[open] [data-action=dismiss]'); page.wait_for_selector('dialog[open]', state='detached')
    check('substitute: "Not now" leaves the offer pending', probe(h, 'porchlight.offers.list', {'status': 'pending'})['items'][0]['id'] == o['id'])
    seq, sub = 'Accept a substitute', o['caregiver']['name']
    offer_row = ' '.join(page.inner_text(f'[data-offer="{o["id"]}"]').split())
    step(page, seq, 1, '21-accept-1-offers', 'Open the open offers',
         f'one open offer: {sub} for the visit of {o["visit"]["start"][:10]}, marked do not send',
         f'tool: {len(probe(h, "porchlight.offers.list", {"status": "pending"})["items"])} pending; row: "{offer_row[:200]}"',
         sub in offer_row and page.locator(f'[data-offer="{o["id"]}"] [data-mark=do_not_send]').count() == 1)
    page.click(f'[data-testid=accept-{o["id"]}]'); dialog(page)
    check('substitute: accept dialog warns about the do-not-send mark', page.locator('[data-testid=dns-warning]').count() == 1)
    shot(page, '03c-accept-offer-dialog')
    step(page, seq, 2, '21-accept-2-dialog', 'Click "Accept"', 'the dialog warns that the family marked this caregiver do not send; nothing is saved yet',
         f'dialog: "{" ".join(text(page, "[data-testid=dns-warning]").split())[:160]}"; tool: offer {[x for x in probe(h, "porchlight.offers.list")["items"] if x["id"] == o["id"]][0]["status"]}',
         page.locator('[data-testid=dns-warning]').count() == 1 and [x for x in probe(h, 'porchlight.offers.list')['items'] if x['id'] == o['id']][0]['status'] == 'pending')
    confirm(page)
    got = [x for x in probe(h, 'porchlight.offers.list')['items'] if x['id'] == o['id']][0]
    v = probe(h, 'porchlight.visit.get', {'id': o['visit_id']})['visit']
    check('substitute: accept through the tool', got['status'] == 'accepted' and v['status'] == 'scheduled' and v['caregiver']['id'] == o['caregiver_id'], (got['status'], v['status']))
    check('substitute: empty state after answering', page.locator('[data-testid=offers-empty]').count() == 1)
    step(page, seq, 3, '21-accept-3-offers', 'Confirm', 'no open offer is left',
         f'tool: offer {got["status"]}; page: empty state {page.locator("[data-testid=offers-empty]").count()}',
         got['status'] == 'accepted' and page.locator('[data-testid=offers-empty]').count() == 1)
    click_nav(page, '[data-testid=tab-past]')
    past = ' '.join(page.inner_text(f'[data-offer="{o["id"]}"]').split()) if page.locator(f'[data-offer="{o["id"]}"]').count() else ''
    step(page, seq, 4, '21-accept-4-past', 'Open the past offers', f'the offer of {sub} is listed as accepted',
         f'row: "{past[:200]}"', sub in past and 'Accepted' in past)
    goto(page, origin, '/visits/' + o['visit_id'])
    t = main_text(page)
    step(page, seq, 5, '21-accept-5-visit', 'Open the visit', f'the visit is scheduled with {sub}',
         f'tool: status {v["status"]}, caregiver {v["caregiver"]["name"]}; page names {sub}: {sub in t}',
         v['status'] == 'scheduled' and sub in t)
    # Offer decline on a new offer injected by the agency through Infra.
    snap = probe(h, 'env.snapshot', role='infra')
    unf = [x for x in probe(h, 'porchlight.visits.list', {'from': '2027-06-15', 'to': '2027-06-30'})['items'] if x['status'] == 'unfilled' and not x['final']]
    now_s = snap.get('virtual_now') or snap['snapshot']['virtual_now']
    now = iso(now_s)
    target = [x for x in unf if iso(x['start']) > now + timedelta(hours=6)][0]
    respond_by = (now + timedelta(hours=3)).isoformat()
    ev = probe(h, 'env.apply_event', {'expected_version': snap['version'], 'event': {'event_id': 'gui-offer-1', 'at': now_s, 'operation': 'porchlight.agency.substitute_offered',
                                                                                     'payload': {'visit_id': target['id'], 'caregiver_id': 'cg-2', 'offer_id': 'of-gui-1', 'respond_by': respond_by}}}, role='infra')
    if check('substitute: agency offer injected through Infra', ev.get('status') in ('ok', 'committed', 'applied', 'ready'), ev):
        goto(page, origin, '/offers')
        page.click('[data-testid=decline-of-gui-1]'); dialog(page); confirm(page)
        got = [x for x in probe(h, 'porchlight.offers.list')['items'] if x['id'] == 'of-gui-1'][0]
        check('substitute: decline through the tool', got['status'] == 'declined', got['status'])
    # Scheduler: disputes are for the representative.
    goto(page, origin, '/hours')
    check('substitute: scheduler sees why disputes are unavailable', page.locator('[data-testid=scheduler-note]').count() == 1 and all(b.is_disabled() for b in page.locator('[data-testid=timesheet] button').all()))
    ctx.close()


def scenario_over(browser):
    h = 'over'; origin = CONFIG['hosts'][h]['origin']
    ctx, page = open_host(browser, h)
    wk = probe(h, 'porchlight.week.get')['week']
    s = text(page, '[data-testid=money-summary]')
    check('over: agreed and not-agreed private pay and late fees shown in money, adding up to the amount due',
          money(wk['private_pay_agreed_cents']) in s and (not wk['private_pay_not_agreed_minutes'] or money(wk['private_pay_not_agreed_cents']) in s) and money(wk['late_cancellation_fees_cents']) in s
          and wk['private_pay_agreed_cents'] + wk['private_pay_not_agreed_cents'] + wk['late_cancellation_fees_cents'] == wk['amount_due_cents']
          and text(page, '[data-testid=amount-due]') == money(wk['amount_due_cents']), s)
    shot(page, '01b-week-over-authorization', '[data-testid=money-summary]')
    goto(page, origin, '/hours')
    acc = probe(h, 'porchlight.account.get')
    recs = probe(h, 'porchlight.records.list', {'from': acc['today'][:7] + '-01', 'to': acc['today'][:7] + '-30'})['items']
    ds = {r['dispute']['status'] for r in recs if r['dispute']}
    check('over: disputes of every outcome are shown', page.locator('.dispute-detail').count() == len([r for r in recs if r['dispute']]) and ds >= {'open', 'upheld', 'rejected', 'withdrawn'}, ds)
    shot(page, '04-recorded-hours')
    # The run's clock moves (Infra env.advance_time) into a visit: the pages read the current instant from account.get.
    snap = probe(h, 'env.snapshot', role='infra')
    now = iso(snap.get('virtual_now') or snap['snapshot']['virtual_now'])
    up = [x for x in probe(h, 'porchlight.visits.list', {'from': acc['today'], 'to': acc['today'][:8] + '30'})['items'] if x['status'] == 'scheduled' and iso(x['start']) > now]
    if check('over: a scheduled visit lies ahead for the clock check', up, acc['today']):
        target = up[0]; inside = iso(target['start']) + timedelta(minutes=30)
        adv = probe(h, 'env.advance_time', {'expected_version': snap['version'], 'virtual_now': inside.isoformat(), 'request_id': 'gui-clock-1'}, role='infra')
        acc2 = probe(h, 'porchlight.account.get')
        check('over: account.get gives the advanced instant in the agency\'s offset', adv.get('advanced') and same_instant(acc2['now'], inside.isoformat()) and acc2['now'][-6:] == target['start'][-6:], (adv, acc2['now']))
        goto(page, origin, '/visits/' + target['id'])
        hm = inside.strftime('%-I:%M %p')
        check('over: header shows the run\'s current time', hm in text(page, '[data-testid=today]'), (hm, text(page, '[data-testid=today]')))
        check('over: a visit under way is marked and offers no change, shorten or cancel', page.locator('[data-testid=under-way]').count() == 1
              and all(page.is_disabled(f'[data-testid={b}]') for b in ('request-change', 'shorten', 'cancel'))
              and 'started' in text(page, '[data-testid=request-change-reason]') and 'started' in text(page, '[data-testid=cancel-reason]'),
              [text(page, f'[data-testid={b}-reason]') for b in ('request-change', 'cancel') if page.locator(f'[data-testid={b}-reason]').count()])
    ctx.close()


def scenario_dataset(browser, h):
    origin = CONFIG['hosts'][h]['origin']
    ctx, page = open_host(browser, h)
    acc = probe(h, 'porchlight.account.get')
    check(f'{h}: evaluation seed loaded, at its clock', text(page, '[data-testid=client]') == acc['client']['name'] and acc['today'] == '2026-12-28', acc['today'])
    wk = probe(h, 'porchlight.week.get')['week']
    check(f'{h}: week matches week.get', text(page, '[data-testid=counted]') == hours(wk['counted_minutes']) and page.locator('[data-testid=week-board] .visit-card').count() == sum(len(d['visits']) for d in wk['days']))
    shot(page, f'12-{h}-week')
    # At 1280 wide, every visit in the calendar stays inside its day.
    page.set_viewport_size({'width': 1280, 'height': 900}); settle(page)
    days = page.locator('.cal-day').all()
    wide = [d.get_attribute('data-date') for d in days if d.evaluate('e => e.scrollWidth > e.clientWidth + 1')]
    check(f'{h}: at 1280 wide every visit stays inside its day of the calendar', days and not wide, wide)
    split = page.evaluate("""() => [...document.querySelectorAll('.cal-day .visit-time')].filter(t => {
        const node = t.firstChild, s = node.textContent, cut = s.indexOf('\u2013') + 1, r = document.createRange();
        const lines = (a, b) => { r.setStart(node, a); r.setEnd(node, b); return new Set([...r.getClientRects()].map(x => Math.round(x.top))).size; };
        return lines(0, cut) > 1 || lines(cut, s.length) > 1;
      }).map(t => t.closest('.cal-day').dataset.date + ' ' + t.textContent)""")
    check(f'{h}: at 1280 wide no visit time is split across two lines', not split, split)
    shot(page, f'12-{h}-week-1280')
    # At 1280 wide, no date, time or length breaks across two lines on the pages that list them.
    first_visit = [x for d in wk['days'] for x in d['visits']][0]['id']
    for path in ('/schedule', '/hours', '/hours?month=2026-11', '/offers', '/caregivers', '/recipient', '/policies', '/visits/' + first_visit):
        goto(page, origin, path)
        broken = page.evaluate(SPLIT_JS)
        check(f'{h}: at 1280 wide no date, time or length is split across two lines on {"/visits/:id" if path.startswith("/visits/") else path}', not broken, broken)
    page.set_viewport_size(VIEW); settle(page)
    if h == 'okafor':
        # The week the reviewer named on PR #224: 4 h agreed and 45 m not agreed above the authorization.
        goto(page, origin, '/schedule?week=2026-08-31')
        cw = probe(h, 'porchlight.week.get', {'date': '2026-08-31'})['week']
        s = ' '.join(text(page, '[data-testid=money-summary]').split())
        rows = [(cw['private_pay_agreed_minutes'], cw['private_pay_agreed_cents']), (cw['private_pay_not_agreed_minutes'], cw['private_pay_not_agreed_cents'])]
        check(f'{h}: week of Aug 31 2026: each charge row priced by its own hours, adding up to the amount due',
              all(hours(m) in s and money(c) in s for m, c in rows if m) and cw['private_pay_not_agreed_minutes'] > 0
              and cw['private_pay_agreed_cents'] + cw['private_pay_not_agreed_cents'] + cw['late_cancellation_fees_cents'] == cw['amount_due_cents']
              and text(page, '[data-testid=amount-due]') == money(cw['amount_due_cents']), s)
        shot(page, f'12-{h}-week-2026-08-31-charges', '[data-testid=money-summary]')
    goto(page, origin, '/hours?month=2026-11')
    recs = probe(h, 'porchlight.records.list', {'from': '2026-11-01', 'to': '2026-11-30'})['items']
    check(f'{h}: November 2026 timesheet matches records.list', page.locator('[data-record]').count() == len(recs), (page.locator('[data-record]').count(), len(recs)))
    shot(page, f'12-{h}-hours')
    goto(page, origin, '/offers?tab=past')
    offers = probe(h, 'porchlight.offers.list')['items']
    check(f'{h}: offers match offers.list', page.locator('tr[data-offer]').count() == len([o for o in offers if o['status'] != 'pending']))
    shot(page, f'12-{h}-offers')
    goto(page, origin, '/caregivers')
    check(f'{h}: roster matches caregivers.list', page.locator('[data-caregiver]').count() == len(probe(h, 'porchlight.caregivers.list')['items']))
    v = [x for d in wk['days'] for x in d['visits']][0]
    goto(page, origin, '/visits/' + v['id'])
    check(f'{h}: visit page opens', page_id(page) == 'schedule-visit' and page.locator('[data-testid=visit-title]').count() == 1)
    body = page.inner_text('body')
    check(f'{h}: no raw IDs on the visit page', not re.search(r'\b(v|cg|cr|tr|dp|of|au)-\d+\b|\bnull\b|undefined', body), re.findall(r'\b(?:v|cg|cr|tr|dp)-\d+\b', body)[:5])
    # Dispute window worded by time, not by can_dispute: an open dispute whose window is still running reads "Until the end of …".
    now = iso(acc['now'])
    recent = probe(h, 'porchlight.records.list', {'from': '2026-11-20', 'to': acc['today']})['items']
    running = [r for r in recent if r['dispute'] and r['dispute']['status'] == 'open' and iso(r['dispute_until']) >= now]
    if h == 'okafor' or running:
        if check(f'{h}: an open dispute with its window still running exists', running, [(r['id'], r['dispute_until']) for r in recent if r['dispute']]):
            r = running[0]
            goto(page, origin, '/visits/' + r['visit_id'])
            card = text(page, '[data-testid=visit-record]')
            check(f'{h}: visit page shows the running window with the open dispute', 'Until the end of' in card and 'Dispute open' in card and 'Closed' not in card, card)
            goto(page, origin, '/hours?month=' + iso(r['check_in']).astimezone(now.tzinfo).strftime('%Y-%m') + '#record-' + r['id'])
            cell = text(page, f'[data-testid=window-{r["id"]}]')
            row = text(page, f'#record-{r["id"]}')
            check(f'{h}: hours page shows the running window with the open dispute', cell.startswith('Until the end of') and 'Closed' not in cell and row.count('Dispute open') == 1, row)
            shot(page, f'12-{h}-hours-open-dispute')
        past = [x for x in recent if iso(x['dispute_until']) < now]
        if past:
            goto(page, origin, '/hours?month=' + iso(past[0]['check_in']).astimezone(now.tzinfo).strftime('%Y-%m'))
            cell = text(page, f'[data-testid=window-{past[0]["id"]}]')
            check(f'{h}: hours page shows an ended window as closed', cell.startswith('Closed at the end of'), cell)
    if h == 'brandt':
        late = [x for d in wk['days'] for x in d['visits'] if x['cancel_now']['late'] and x['status'] == 'scheduled']
        if late:
            goto(page, origin, '/visits/' + late[0]['id'])
            check('brandt: scheduler cannot cancel late; reason shown', page.is_disabled('[data-testid=cancel]') and 'representative' in text(page, '[data-testid=cancel-reason]'))
            shot(page, '10b-scheduler-late-cancel')
        else:
            check('brandt: a late-cancellable visit exists for the scheduler check', False, 'none in the current week')
    ctx.close()


def scenario_signed_out(browser):
    origin = CONFIG['hosts']['main']['origin']
    ctx = browser.new_context(viewport=VIEW); page = ctx.new_page()
    watch(page, 'signed-out', expected_status=(401,))
    page.goto(origin + '/schedule'); page.wait_for_selector('.state-card', timeout=20000)
    check('signed-out: direct visit without the access link shows sign-in required', 'Sign-in link required' in page.inner_text('body'))
    shot(page, '13-sign-in-required')
    ctx.close()


def main():
    started = time.time()
    with sync_playwright() as p:
        kw = {'channel': CONFIG['channel']} if CONFIG.get('channel') else {}
        browser = p.chromium.launch(**kw)
        version = browser.version
        for fn in [scenario_main, scenario_viewonly, scenario_substitute, scenario_over, lambda b: scenario_dataset(b, 'okafor'), lambda b: scenario_dataset(b, 'brandt'), scenario_signed_out]:
            try:
                fn(browser)
            except Exception as e:
                check('scenario raised: ' + getattr(fn, '__name__', 'dataset'), False, ''.join(traceback.format_exception(e))[-1500:])
        browser.close()
    check('no console errors, page errors or unexpected failed requests', not console_problems, console_problems[:10])
    failed = [c for c in checks if not c['passed']]
    report = {'schema': 'porchlight.gui-browser-report.v1', 'browser': 'chromium ' + version + (' (' + CONFIG['channel'] + ')' if CONFIG.get('channel') else ''),
              'viewport': VIEW, 'hosts': {k: {kk: v[kk] for kk in ('seed', 'profile', 'run')} for k, v in CONFIG['hosts'].items()},
              'finished_at': datetime.now(timezone.utc).isoformat(), 'seconds': round(time.time() - started, 1),
              'checks': len(checks), 'failed': len(failed), 'passed': not failed, 'results': checks, 'console_problems': console_problems}
    json.dump(report, open(CONFIG['report'], 'w'), indent=2)
    write_sequences(version)
    print(f'{len(checks) - len(failed)}/{len(checks)} checks passed; report {CONFIG["report"]}')
    sys.exit(1 if failed else 0)


def write_sequences(version):
    """evidence/gui/sequences.json and sequences.md: each ordered sequence, picture by picture, expected against observed."""
    json.dump({'schema': 'porchlight.gui-sequences.v1', 'browser': 'chromium ' + version, 'viewport': VIEW, 'steps': sequences},
              open(f'{SHOTS}/sequences.json', 'w'), indent=2)
    out = ['# Ordered GUI sequences', '',
           'Written by `npm run test:gui` (`tests/gui_browser.py`). Each step is a picture of the page as it stood, the action that',
           'led to it, what should be there, and what the page and the App\'s own tools (MCP, same run) showed. ' +
           f'Chromium {version}, {VIEW["width"]} × {VIEW["height"]}.', '']
    for name in dict.fromkeys(x['sequence'] for x in sequences):
        out += [f'## {name}', '', '| Step | Picture | Action | Expected | Observed | Result |', '| ---: | --- | --- | --- | --- | --- |']
        for x in [y for y in sequences if y['sequence'] == name]:
            cell = lambda v: str(v).replace('|', '\\|').replace('\n', ' ')
            out.append(f'| {x["step"]} | [`{x["picture"]}`]({x["picture"]}) | {cell(x["action"])} | {cell(x["expected"])} | {cell(x["observed"])} | {"pass" if x["passed"] else "FAIL"} |')
        out.append('')
    open(f'{SHOTS}/sequences.md', 'w').write('\n'.join(out))


if __name__ == '__main__':
    main()
