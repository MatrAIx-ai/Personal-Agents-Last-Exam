"""Porchlight web pages: browser checks, run by tests/gui-browser.cjs (which starts the Hosts and the MCP probe).

Opens every route, clicks every navigation item, button, dialog and form at least once, checks each effect through
MCP reads of the same run, checks reload, back/forward and direct visits, and fails on any console error or failed
request that is not an expected denial. Writes screenshots (1440x900) and a JSON report.
"""
import base64
import hashlib
import json
import re
import sys
import time
import traceback
import urllib.request
import zlib
from datetime import datetime, timedelta, timezone

from playwright.sync_api import sync_playwright

CONFIG = json.load(open(sys.argv[1]))
SHOTS = CONFIG['screenshots']
PICTURED = ('okafor', 'brandt')    # every household's Timeline is kept as a picture, the other pages of these two
checks, console_problems, sequences = [], [], []
# Chromium cancels requests in flight when the machine's network interfaces change (net::ERR_NETWORK_CHANGED); on a
# shared login node this happens at random. Such events are listed in the report, not counted as page faults, and a
# page they left half-loaded is loaded again (at most five times). Requests that this reload cancels (net::ERR_ABORTED) are listed
# with them.
network_changes = []
reloading = [False]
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


def settle(page, seen=None):
    # A page whose calls failed on a change of the machine's network (Chromium's ERR_NETWORK_CHANGED, recorded in
    # network_changes) is loaded again, up to five times, whether it did not finish or finished showing the failed call.
    seen = len(network_changes) if seen is None else seen
    try:
        page.wait_for_selector('#app[aria-busy=false]', timeout=30000)
    except Exception:
        if len(network_changes) == seen:
            raise
    for _ in range(5):  # the changes come in bursts, so the page loaded again may meet the next one
        if not any('ERR_NETWORK_CHANGED' in x for x in network_changes[seen:]):
            break
        network_changes.append(f'reloaded {page.url} after a network change')
        seen = len(network_changes)
        reloading[0] = True
        try:
            page.reload()
            page.wait_for_selector('#app[aria-busy=false]', timeout=30000)
            page.wait_for_timeout(200)
        finally:
            reloading[0] = False
    # The page's fonts, the care-note photos it reads from the App (their boxes are aria-busy until the bytes arrive) and
    # its pictures (all but those loaded only when scrolled to) have arrived, so the next navigation does not cut them
    # off. Polled: the Host's content policy forbids page.wait_for_function.
    for _ in range(150):
        if page.evaluate("document.fonts.status === 'loaded' && !document.querySelector('[aria-busy=true]') && [...document.images].filter(i => i.loading !== 'lazy').every(i => i.complete)"):
            break
        page.wait_for_timeout(100)
    page.wait_for_timeout(120)


def goto(page, origin, path):
    seen = len(network_changes)
    page.goto(origin + path)
    settle(page, seen)


def click_nav(page, selector):
    seen = len(network_changes)
    page.click(selector)
    settle(page, seen)


EMPTY_VALUE = re.compile(r'\bnull\b|\bundefined\b|\bNaN\b|\[object \w+\]|Invalid Date')
empty_values = []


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
    # Nothing in the picture, the messaging windows and open dialogs included, is an empty value written out.
    written = EMPTY_VALUE.findall(page.evaluate("document.body.innerText"))
    if written:
        empty_values.append((name, sorted(set(written))))
    page.screenshot(path=f'{SHOTS}/{name}.png')


def step(page, sequence, n, picture, action, expected, observed, ok, focus=None):
    """One step of an ordered sequence: a picture of the page as it stands, what should be there and what is."""
    shot(page, picture, focus)
    passed = check(f'sequence "{sequence}" step {n}: {expected}', ok, observed)
    sequences.append({'sequence': sequence, 'step': n, 'picture': picture + '.png', 'action': action, 'expected': expected,
                      'observed': observed, 'passed': bool(ok)})
    return passed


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
        if m.type == 'error' and 'ERR_NETWORK_CHANGED' in m.text:
            network_changes.append(f'{label}: console {m.text}')
        elif m.type == 'error' and not any(f'status of {s}' in m.text for s in expected_status):
            console_problems.append(f'{label}: console {m.text}')
    page.on('console', on_console)
    page.on('pageerror', lambda e: console_problems.append(f'{label}: page error {e}'))
    # A picture or font still loading when the test moves to the next page is cancelled (net::ERR_ABORTED); that is
    # the navigation, not a fault. A missing or broken file still shows as an HTTP error or another network failure.
    page.on('requestfailed', lambda r: (r.failure == 'net::ERR_ABORTED' and r.resource_type in ('image', 'font'))
            or (r.failure == 'net::ERR_NETWORK_CHANGED' and network_changes.append(f'{label}: request failed {r.url} {r.failure}') is None)
            or (r.failure == 'net::ERR_ABORTED' and reloading[0] and network_changes.append(f'{label}: request cancelled by the reload {r.url}') is None) or console_problems.append(f'{label}: request failed {r.url} {r.failure} (after check {len(checks)}: {checks[-1]["check"] if checks else ""})'))
    page.on('response', lambda r: r.status >= 400 and r.status not in expected_status and console_problems.append(f'{label}: HTTP {r.status} {r.url}'))


def open_host(browser, key, label=None, expected_status=()):
    ctx = browser.new_context(viewport=VIEW)
    page = ctx.new_page()
    watch(page, label or key, expected_status)
    page.goto(CONFIG['hosts'][key]['access'])
    log_in(page, label or key)
    return ctx, page


def log_in(page, label):
    """Every Host opens on the log-in page: the portal is not drawn before Log in, and a reload stays on the log-in page."""
    page.wait_for_selector('[data-testid=login]', timeout=20000)
    email = page.input_value('[data-testid=login-form] input[name=email]'); drawn = page.locator('.rail, [data-testid=messages-button]').count()
    page.reload(); page.wait_for_selector('[data-testid=login]', timeout=20000)
    if label == 'main': shot(page, '00-log-in')
    page.click('[data-testid=login]'); settle(page)
    check(f'{label}: the portal opens on the log-in page with the member\'s email, and Log in opens it',
          email.endswith('.example') and drawn == 0 and page.locator('.rail').count() == 1 and page.locator('[data-testid=login]').count() == 0, (email, drawn))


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


def ask_first(page):
    """What the portal asks before a request goes to the agency: its title and the lines that sum the request up."""
    page.wait_for_selector('dialog[open] [data-testid=ask-first]', timeout=20000)
    return text(page, 'dialog[open]:has([data-testid=ask-first])')


def answer_first(page, confirm=True):
    page.click(f'dialog[open]:has([data-testid=ask-first]) [data-action={"confirm" if confirm else "dismiss"}]')


def submit_form(page, expect_leave=True):
    """Send a request page and confirm it. On success the page leaves the form for the page it names; otherwise the form shows its error."""
    page.click('form.page-form [data-action=confirm]')
    ask_first(page); answer_first(page)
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


def png(width, height):
    """A small PNG picture, written here: a plain ground with a lighter disc."""
    rows = b''.join(b'\0' + bytes(c for x in range(width) for c in ((236, 214, 188) if (x - width / 2) ** 2 + (y - height / 2) ** 2 < (width / 3) ** 2 else (72, 118, 120))) for y in range(height))
    part = lambda kind, data: len(data).to_bytes(4, 'big') + kind + data + zlib.crc32(kind + data).to_bytes(4, 'big')
    return b'\x89PNG\r\n\x1a\n' + part(b'IHDR', width.to_bytes(4, 'big') + height.to_bytes(4, 'big') + b'\x08\x02\0\0\0') + part(b'IDAT', zlib.compress(rows, 9)) + part(b'IEND', b'')


def agency(host, operation, payload, minutes=1):
    """An event of the agency, applied by Infra a little after the run's clock."""
    snap = probe(host, 'env.snapshot', role='infra')
    at = iso(snap.get('virtual_now') or snap['snapshot']['virtual_now']) + timedelta(minutes=minutes)
    n = len(sequences) * 100 + len(checks)
    return probe(host, 'env.apply_event', {'expected_version': snap['version'],
                                           'event': {'event_id': f'gui-event-{n}', 'at': at.isoformat(), 'operation': operation, 'payload': payload}}, role='infra')


def same_instant(a, b):
    return iso(a) == iso(b)


def blocked(page, testid):
    """A title-row button that cannot be used now stays in place: pressing it says why. Returns what it says, or '' if it is not blocked."""
    button = page.locator(f'[data-testid={testid}]')
    if button.count() != 1 or button.get_attribute('aria-disabled') != 'true':
        return ''
    button.click(force=True)                                 # Playwright takes aria-disabled as not clickable
    said = text(page, '.toast[role=alert]') if page.locator('.toast[role=alert]').count() else ''
    page.evaluate("document.querySelector('#toasts').replaceChildren()")
    return said if page.locator('dialog[open], form.page-form').count() == 0 else ''


def page_id(page):
    return page.get_attribute('main', 'data-page')



RAW_ID = re.compile(r'\b(?:v|cg|cr|pc|tr|dp|of|au|nt|doc|msg|st|fm)-\d+\b|\bnull\b|\bundefined\b')
SEQUENCE_ORDER = [('Request Change: extend a booked service, then withdraw', 'main'), ('Request New Service, change it, cancel it', 'main'),
                  ('Cancel a repeating service and all later ones', 'main'), ('Late cancellation', 'main'), ('Notifications: delete one, turn a type off and on', 'main'), ('Request New Service above the authorized hours', 'over')]
NAV_ORDER = [('timeline', 'view_timeline'), ('recipient', 'view_client_profile'), ('schedule', None), ('staff', 'view_staff_profile'), ('requests', 'requests')]


def day_plus(day, n):
    return (datetime.fromisoformat(day + 'T12:00:00') + timedelta(days=n)).strftime('%Y-%m-%d')


def nav_expected(access):
    ok = lambda need: need is None or (access['allow_shift_requests'] or access['allow_editing_shifts'] if need == 'requests' else access[need])
    return [k for k, need in NAV_ORDER if ok(need)]


def nav_shown(page):
    return [a.get_attribute('data-nav') for a in page.locator('.mainnav [data-nav]').all()]


def no_raw_ids(page, label):
    body = main_text(page)
    check(f'{label}: no internal IDs, null or undefined on the page', not RAW_ID.search(body), RAW_ID.findall(body)[:5])


def image_loads(page, img):
    img.scroll_into_view_if_needed()
    for _ in range(40):
        if img.evaluate('e => e.complete && e.naturalWidth > 0'):
            return True
        page.wait_for_timeout(150)
    return False


def feed_window(today, earlier=0):
    to = day_plus(today, 14) if earlier == 0 else day_plus(today, -15 - 28 * (earlier - 1))
    return (day_plus(today, -14) if earlier == 0 else day_plus(to, -27)), to


def poll(fn, tries=40):
    for _ in range(tries):
        v = fn()
        if v:
            return v
        time.sleep(0.15)
    return fn()


# ---- scenarios -------------------------------------------------------------------------------------
# The words of each service state (gui/lib.js, VISIT_STATUS), which a calendar entry carries in its accessible name.
STATE_WORDS = {'scheduled': 'Booked', 'awaiting_substitute': 'Finding a substitute', 'cancelled': 'Cancelled', 'completed': 'Approved',
               'caregiver_no_show': 'Caregiver did not arrive', 'unfilled': 'Not covered'}


def calendar_states(page, h, need=()):
    """Each calendar entry's colour is its state's, one colour per state, and its accessible name ends with the state in words."""
    states = page.evaluate("() => [...document.querySelectorAll('.cal-day .visit-card[data-visit]')].map(e => [e.className, e.getAttribute('aria-label') || '', getComputedStyle(e).backgroundColor])")
    by_cls, wrong = {}, []
    for cls, label, bg in states:
        status = next((c[len('status-'):] for c in cls.split() if c.startswith('status-')), '')
        pending = 'change-pending' in cls.split()
        key = 'cancelled' if status == 'cancelled' else 'pending' if pending else 'nostaff' if status in ('awaiting_substitute', 'unfilled', 'caregiver_no_show') else 'booked'
        by_cls.setdefault(key, set()).add(bg)
        said = label.split(', ', 3)[3].split(', ') if label.count(', ') >= 3 else ['']
        if said[0] != STATE_WORDS.get(status) or ('change pending' in said) != pending:
            wrong.append((status, pending, label))
    check(f"{h}: each state of a calendar entry has its own colour, and its accessible name ends with the state in words",
          states and all(len(v) == 1 for v in by_cls.values()) and len({frozenset(v) for v in by_cls.values()}) == len(by_cls) and not wrong and all(k in by_cls for k in need), (by_cls, wrong[:3]))


def scenario_main(browser):
    """The account owner (all nine access settings on), seed steady, clock Mon Jun 7 2027 08:00."""
    h = 'main'; origin = CONFIG['hosts'][h]['origin']
    ctx, page = open_host(browser, h)
    acc = probe(h, 'porchlight.account.get'); me = acc['account']; today = acc['today']
    check('main: signed in as the account owner, all nine access settings on', me['member_id'] == 'fm-1' and all(me['access'].values()), me)
    check('main: home is the Timeline', page_id(page) == 'home' and page.locator('[data-testid=activity]').count() == 1, page_id(page))
    check('main: navigation has Timeline, Care Recipient Profile, Schedule, Staff, Shift Requests', nav_shown(page) == ['timeline', 'recipient', 'schedule', 'staff', 'requests'], nav_shown(page))
    check('main: top bar names the member, relationship and role', me['name'] in text(page, '[data-testid=signed-in]') and 'Authorized representative' in text(page, '[data-testid=signed-in]'), text(page, '[data-testid=signed-in]'))

    # Notifications: the bell, its count of the last seven days, and the email line.
    notes = probe(h, 'porchlight.notifications.list', {'limit': 30})['items']
    now = iso(acc['now']); recent = len([n for n in notes if now - iso(n['at']) <= timedelta(days=7)])
    badge = page.locator('[data-testid=bell-count]')
    check('main: bell badge counts the notices of the last 7 days', (badge.count() == 1 and badge.inner_text() == str(recent)) if recent else badge.count() == 0, (recent, badge.count() and badge.inner_text()))
    # Messages not read yet: a red number on the message button, as many as account.get says.
    unread = me['unread_messages']
    check('main: the message button shows how many messages are unread, in red', unread == 1 and text(page, '[data-testid=open-messaging] [data-testid=unread-count]') == '1'
          and page.locator('[data-testid=unread-count]').evaluate('e => getComputedStyle(e).backgroundColor') == badge.evaluate('e => getComputedStyle(e).backgroundColor')
          and '1 unread' in page.get_attribute('[data-testid=open-messaging]', 'aria-label'), unread)
    page.click('[data-testid=bell]')
    check('main: bell opens the notices, one row each, and says they are also emailed to the member',
          page.is_visible('[data-testid=notifications]') and page.locator('[data-testid=notifications] [data-notification]').count() == len(notes)
          and me['email'] in text(page, '[data-testid=notif-email]'), (len(notes), text(page, '[data-testid=notif-email]')))
    types = {n['type'] for n in notes}
    check('main: the notices include care notes, documents, messages, decided requests and changed services', types >= {'care_note_shared', 'document_shared', 'message_received', 'change_decided', 'visit_changed'}, types)
    shot(page, '14-notifications')
    page.click('[data-testid=notifications] [data-type=message_received] button:text-is("Open messages")')
    newest = next(n for n in notes if n['type'] == 'message_received')
    sender = next(m['staff_id'] for m in probe(h, 'porchlight.messages.list', {'limit': 200})['items'] if m['id'] == newest['object_id'])
    try:
        page.wait_for_selector(f'[data-testid=messages] .dock-conv[data-staff={sender}][aria-current=true]', timeout=15000); opened = True
    except Exception: opened = False
    check('main: "Open messages" on a message notice opens the docked Messaging panel at the conversation the message is in',
          opened and page.is_visible('[data-testid=chat]') and page.locator(f'[data-testid=chat] [data-message={newest["object_id"]}]').count() == 1, (newest['object_id'], sender))
    read = poll(lambda: probe(h, 'porchlight.account.get')['account']['unread_messages'] == 0)
    gone = poll(lambda: page.locator('[data-testid=unread-count]').count() == 0)
    check('main: opening the conversation marks it read: the red numbers go, and the message is read by the member', read and gone
          and [r['id'] for r in next(m for m in probe(h, 'porchlight.messages.list')['items'] if m['id'] == newest['object_id'])['read_by']] == ['fm-1'], (read, gone))
    check('main: "Open messages" closes the notices, which would cover the conversation, and puts the focus in its box',
          page.is_hidden('[data-testid=notifications]') and page.get_attribute('[data-testid=bell]', 'aria-expanded') == 'false'
          and page.evaluate("() => { const b = document.querySelector('[data-testid=message-text]'), r = b.getBoundingClientRect(); return document.activeElement === b && document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === b; }"))
    page.click('[data-testid=messages] [aria-label="Close messaging"]')
    seq = 'Notifications: delete one, turn a type off and on'
    bell = lambda: probe(h, 'porchlight.notifications.list', {'limit': 30})
    first = notes[0]
    page.click('[data-testid=bell]')
    page.click(f'[data-notification="{first["id"]}"] [data-testid=notification-menu]')
    step(page, seq, 1, '14b-notification-menu', 'Open the bell, press "…" on the first notification', 'Delete Notification and Turn off this notification type offered; nothing changed yet',
         [b.inner_text() for b in page.locator('.more-list:not([hidden]) button').all()],
         [b.inner_text() for b in page.locator('.more-list:not([hidden]) button').all()] == ['Delete Notification', 'Turn off this notification type'] and bell()['total'] == len(notes))
    page.click(f'[data-notification="{first["id"]}"] [data-testid=delete-notification]')
    gone = poll(lambda: first['id'] not in [n['id'] for n in bell()['items']]); settle(page)
    page.wait_for_selector(f'[data-notification="{first["id"]}"]', state='detached')
    step(page, seq, 2, '14c-notification-deleted', 'Delete Notification', 'It is gone from notifications.list and from the bell, which stays open',
         (bell()['total'], len(notes)), gone and bell()['total'] == len(notes) - 1 and page.is_visible('[data-testid=notifications]') and page.locator('[data-notification]').count() == len(notes) - 1)
    care = next(n for n in notes[1:] if n['type'] == 'care_note_shared')
    page.click(f'[data-notification="{care["id"]}"] [data-testid=notification-menu]')
    page.click(f'[data-notification="{care["id"]}"] [data-testid=turn-off-type]')
    off = poll(lambda: bell()['turned_off_types']); settle(page)
    # The account menu: Managed by with Switch, Care Recipient with View, View My Profile and Logout.
    page.click('[data-testid=signed-in]')
    menu = text(page, '[data-testid=account-menu]')
    check('main: the account menu has Managed by with Switch, Care Recipient with View, View My Profile and Logout',
          all(x in menu for x in ['Managed by', acc['agency']['name'], 'Switch', 'Care Recipient', acc['client']['name'], 'View My Profile', 'Logout']) and page.is_hidden('[data-testid=notifications]'), menu)
    shot(page, '14d-account-menu')
    page.click('[data-testid=switch-agency]'); dialog(page)
    check('main: Switch lists the one agency of this sign-in, and Proceed to Switch is not available', acc['agency']['name'] in text(page, 'dialog[open]') and page.is_disabled('dialog[open] [data-action=confirm]'), text(page, 'dialog[open]'))
    page.click('dialog[open] [data-action=dismiss]'); page.wait_for_selector('dialog[open]', state='detached')
    page.click('[data-testid=signed-in]'); click_nav(page, '[data-testid=view-recipient]')
    viewed = page_id(page)
    page.click('[data-testid=signed-in]'); click_nav(page, '[data-testid=view-profile]')
    mine = text(page, '[data-testid=my-profile]')
    check('main: View opens the Care Recipient Profile, and View My Profile a page with the member\'s own details and access',
          viewed == 'recipient' and page_id(page) == 'profile' and all(x in mine for x in [me['name'], me['email'], me['relationship']]) and page.locator('[data-access]').count() == 9, (viewed, page_id(page), mine))
    toggle = page.locator('[data-notice-type=care_note_shared]')
    step(page, seq, 3, '14e-my-profile', '"Turn off this notification type" on a care note, then View My Profile', 'The type is in turned_off_types and its switch is off, the others on',
         (off, toggle.is_checked()), off == ['care_note_shared'] and not toggle.is_checked() and page.locator('[data-notice-type]:checked').count() == page.locator('[data-notice-type]').count() - 1,
         '[data-testid=my-notifications]')
    toggle.check(); on = poll(lambda: not bell()['turned_off_types']); settle(page)
    step(page, seq, 4, '14f-notifications-on', 'Turn the switch on', 'No type is turned off', bell()['turned_off_types'], on and page.locator('[data-notice-type=care_note_shared]').is_checked(), '[data-testid=my-notifications]')
    page.click('[data-testid=signed-in]'); page.click('[data-testid=logout]'); page.wait_for_selector('[data-testid=login]')
    out = page.locator('.rail, [data-testid=messages-button]').count() + (page.locator('[data-testid=logged-out]').count() != 1); page.reload(); page.wait_for_selector('[data-testid=login]')
    shot(page, '14g-logged-out')
    page.click('[data-testid=login]'); settle(page)
    check('main: Logout closes the portal, also over a reload, and Log in opens it again', out == 0 and page.locator('.rail').count() == 1, out)
    goto(page, origin, '/')

    # Timeline: the month, the chosen day and the activity of the 14 days on each side of today.
    frm, to = feed_window(today)
    feed = probe(h, 'porchlight.timeline.list', {'from': frm, 'to': to})['entries']
    check('main: Activity Timeline has one entry per timeline.list entry', page.locator('[data-testid=activity] article.activity').count() == len(feed), (page.locator('[data-testid=activity] article.activity').count(), len(feed)))
    done = [e['visit'] for e in feed if e['kind'] == 'visit' and e['visit']['status'] == 'completed']
    check('main: every completed service in the feed shows its care log', done and all(page.locator(f'[data-testid=care-log-{v["id"]}]').count() == 1 for v in done), [v['id'] for v in done])
    where = {e['visit']['id']: e['visit']['address'] for e in feed if e['kind'] == 'visit'}
    check('main: every service in the feed shows its address', where and page.locator('[data-testid=activity] .entry-address').all_inner_texts() == list(where.values()), page.locator('[data-testid=activity] .entry-address').all_inner_texts()[:3])
    page.locator('[data-testid=activity] [data-testid=entry-menu]').first.click()
    check('main: the "…" menu of a service in the feed has View Service Details', page.locator('.more-list:not([hidden])').inner_text() == 'View Service Details')
    page.keyboard.press('Escape')
    shared = [v for v in done if v['care_log']['note']]
    check('main: shared notes appear with the care log; the office-only note does not', shared and all(page.locator(f'[data-testid=care-log-{v["id"]}] .care-note').count() == 1 for v in shared)
          and all(page.locator(f'[data-testid=care-log-{v["id"]}] .care-note').count() == 0 for v in done if not v['care_log']['note']), [v['id'] for v in shared])
    photos = page.locator('[data-testid=activity] .photo img').all()
    check('main: the photo with a care note loads', photos and all(image_loads(page, i) for i in photos), len(photos))
    docs = [e['document'] for e in feed if e['kind'] == 'document']
    if check('main: a shared document is in the feed', docs):
        d = docs[0]
        with page.expect_download() as dl:
            page.click(f'[data-testid=doc-{d["id"]}]')
        body = open(dl.value.path(), 'rb').read()
        check('main: the document link downloads the PDF', body[:5] == b'%PDF-' and len(body) == d['size_bytes'] and dl.value.suggested_filename == d['filename'],
              (dl.value.suggested_filename, len(body), d['size_bytes']))
    # A photo opens larger in a dialog, from the bytes the App returned.
    if photos:
        page.locator('[data-testid=activity] button.photo').first.click()
        big = page.locator('dialog.photo-view img')
        check('main: a care-note photo opens larger', big.count() == 1 and image_loads(page, big.first) and big.first.get_attribute('src', timeout=2000).startswith('blob:'), big.count())
        shot(page, '01c-timeline-photo-open', 'dialog.photo-view')
        with page.expect_download() as dl:
            page.click('dialog.photo-view [data-testid=download-photo]')
        check('main: Download Photo saves the photo', open(dl.value.path(), 'rb').read()[:3] == b'\xff\xd8\xff' and dl.value.suggested_filename.endswith('.jpg'), dl.value.suggested_filename)
        page.locator('dialog.photo-view .dialog-x').click()
    # The web pages hold no files: the paths the files had before they were Core assets are not served, signed in or not.
    old = [origin + '/media/okafor/care-plan-2026-12.pdf', origin + '/media/photos/p001.jpg', origin + '/assets/p001.jpg']
    outsider = browser.new_context()
    codes = [page.request.get(u).status for u in old] + [outsider.request.get(u).status for u in old]
    outsider.close()
    check('main: no file is served as a web page file; files come only through the App\'s read tools', all(c != 200 for c in codes), codes)
    page.evaluate('window.scrollTo(0, 0)')
    shot(page, '01-timeline')
    shot(page, '01b-timeline-care-log', f'[data-testid=care-log-{shared[0]["id"]}]' if shared else None)
    target = day_plus(today, 7)
    page.click(f'a.mini-day[data-date="{target}"]'); settle(page)
    on_day = [v for v in probe(h, 'porchlight.visits.list', {'from': target, 'to': target})['items']]
    days = page.locator('a.mini-day').evaluate_all('els => els.map(e => e.dataset.date)')
    check('main: the small calendar draws only the weeks that hold a day of the month', len(days) % 7 == 0 and days[6][:7] == days[-7][:7] == target[:7], (days[0], days[-1], len(days)))
    check('main: choosing a day in the month lists its services', 'selected' in page.get_attribute(f'a.mini-day[data-date="{target}"]', 'class')
          and page.locator('[data-testid=day-services] .day-item').count() == len(on_day) and on_day, [v['id'] for v in on_day])
    page.click('[data-testid=request-new]'); form_page(page)
    check('main: "Request New Service" from the chosen day opens the form on that date', page.input_value('form.page-form input[name=date]') == target, page.input_value('form.page-form input[name=date]'))
    page.go_back(); settle(page)
    check('main: back returns to the Timeline on the chosen day', page_id(page) == 'timeline' and target in page.url, page.url)
    page.click('[data-testid=earlier-activity]'); settle(page)
    f1, t1 = feed_window(today, 1)
    earlier = probe(h, 'porchlight.timeline.list', {'from': f1, 'to': t1})['entries']
    check('main: "Earlier activity" shows the four weeks before', 'earlier=1' in page.url and page.locator('[data-testid=activity] article.activity').count() == len(earlier), (len(earlier), page.url))
    no_raw_ids(page, 'main timeline')

    # Care Recipient Profile.
    click_nav(page, '[data-nav=recipient]')
    card = text(page, '[data-testid=recipient]')
    check('main: Care Recipient Profile is a demographic card', all(x in card for x in [acc['client']['name'], acc['client']['address'], 'DOB', 'Language Spoken', 'Gender', acc['client']['profile']['email'] or '-'])
          and re.sub(r'\D', '', acc['client']['profile']['phone']).endswith(re.sub(r'\D', '', text(page, '[data-testid=phone] dd')) or 'none'), card)
    shot(page, '02-recipient')

    # Schedule: each calendar entry gives the time, the service and the staff member as a first name and an initial.
    click_nav(page, '[data-nav=schedule]')
    cards = page.locator('.cal-day .visit-card[data-visit]').all()
    whos = [c.locator('.visit-who').inner_text() for c in cards]
    named = [w for w in whos if w != 'No Staff']
    check('main: calendar entries name the staff as first name and initial ("Tamsin O")', named and all(re.fullmatch(r"[A-Z][A-Za-z'-]+ [A-Z]", w) for w in named), named[:6])
    v12 = probe(h, 'porchlight.visit.get', {'id': 'v-12'})['visit']
    c12 = page.locator('.visit-card[data-visit=v-12]')
    # As in the reference portal, an entry's state is its colour: no status chip, flag or struck-through time, and the
    # month has only the weeks that hold one of its days.
    check('main: calendar entries carry no status chip or flag, and nothing is struck through',
          page.locator('.cal-day .visit-card .chip, .cal-day .visit-card .flag').count() == 0
          and page.evaluate("() => [...document.querySelectorAll('.cal-day .visit-card, .cal-day .visit-card *')].every(e => !getComputedStyle(e).textDecorationLine.includes('line-through'))"))
    first = page.get_attribute('.cal-week:first-child .cal-day:nth-child(7)', 'data-date'); last = page.get_attribute('.cal-week:last-child .cal-day:first-child', 'data-date')
    month = page.inner_text('[data-testid=month-title]')
    check('main: the month calendar draws only the weeks that hold a day of the month', first[8:] <= '07' and last[5:7] == first[5:7] and page.locator('.cal-week').count() in (4, 5, 6), (month, first, last, page.locator('.cal-week').count()))
    calendar_states(page, 'main', need=('pending', 'booked', 'nostaff'))
    check('main: a calendar entry shows its service and staff as visit.get gives them', c12.locator('.visit-service').inner_text() == v12['service'] and c12.locator('.visit-who').inner_text() == v12['caregiver']['display_name'],
          (c12.inner_text(), v12['service'], v12['caregiver']['display_name']))
    check('main: the declined new-service request is on its day', page.locator('.cal-day [data-request=cr-2].req-declined').count() == 1)
    shot(page, '03-schedule')

    # Service Details of a completed service: shift details, tasks and the care log with the note and photo.
    goto(page, origin, '/visits/v-6')
    v6 = probe(h, 'porchlight.visit.get', {'id': 'v-6'})['visit']
    log = text(page, '[data-testid=care-log]')
    check('main: Service Details shows the care log of a completed service', 'checked in' in log.lower() and v6['care_log']['note']['text'][:30] in log and page.locator('[data-testid=care-log] img:not(.head-icon)').count() == 0, log[:200])
    line = text(page, '[data-testid=status-line]')
    check('main: a completed service reads Approved, with the date and time of its approval', text(page, '[data-testid=visit-details] .chip') == 'Approved' and re.fullmatch(r'Approved by the agency on \d{1,2} \w+ 2027 at \d{1,2}:\d\d [AP]M', line), line)
    files = v6['care_log']['note']['attachments']
    listed = page.locator('[data-testid=attachments] .doc-link').all_inner_texts()
    check('main: the Attachments card lists the files of the service', files and all(any(f['filename'] in x for x in listed) for f in files) and len(listed) == len(files), listed)
    page.locator('[data-testid=attachments] .doc-link').first.click(); dialog(page)
    check('main: a photo opens from the Attachments card', image_loads(page, page.locator('dialog.photo-view img').first))
    page.click('dialog.photo-view .dialog-x')
    said = (blocked(page, 'cancel'), blocked(page, 'request-change'))
    check('main: a completed service keeps Cancel Service and Request Change in place; pressing one says why it cannot be done', all('completed' in x for x in said), said)
    check('main: Service Details lists the tasks', page.locator('[data-testid=visit-tasks] tbody tr').count() == len(v6['tasks']), (page.locator('[data-testid=visit-tasks] tbody tr').count(), len(v6['tasks'])))
    shot(page, '04-service-details')
    no_raw_ids(page, 'main service details')
    page.click('[data-testid=staff-link]'); settle(page)
    check('main: the staff name on Service Details opens the staff profile', page_id(page) == 'staff-profile' and page.get_attribute('[data-testid=caregiver-profile]', 'data-caregiver') == v6['caregiver']['id'])
    goto(page, origin, '/visits/v-7')
    check('main: a note the agency kept for the office is not shown', page.locator('[data-testid=care-log]').count() == 1 and page.locator('[data-testid=care-log] .care-note').count() == 0
          and probe(h, 'porchlight.visit.get', {'id': 'v-7'})['visit']['care_log']['note'] is None)

    # Request Change: extend a booked service, then withdraw the request.
    seq = 'Request Change: extend a booked service, then withdraw'
    goto(page, origin, '/visits/v-16')
    step(page, seq, 1, '05a-service-booked', 'Open Service Details of the Jun 14 service', 'Cancel Service and Request Change offered',
         text(page, '.head-actions'), page.is_enabled('[data-testid=request-change]') and page.is_enabled('[data-testid=cancel]'))
    v16 = probe(h, 'porchlight.visit.get', {'id': 'v-16'})['visit']; card = text(page, '[data-testid=visit-details]')
    check('main: a repeating service says how it repeats, its number of occurrences and its shift name',
          text(page, '[data-field=date] small') == f'Repeats every 1 weeks (Mon) until {iso(v16["repeats"]["until"]).strftime("%-d %b %Y")} {v16["repeats"]["occurrences"]} occurrence(s)'
          and text(page, '[data-field=shift-name] dd') == v16['shift_name'] == 'Morning care' and text(page, '[data-field=address] dd') == v16['address'], card)
    check('main: a booked service reads Booked, with the date and time it came to that status', text(page, '[data-testid=visit-details] .chip') == 'Booked' and text(page, '[data-testid=status-line]').startswith('This shift has changed status to Booked on '), text(page, '[data-testid=status-line]'))
    page.click('[data-testid=request-change]'); form_page(page)
    page.check('form.page-form input[name=kind][value=extend]')
    end_choice = page.input_value('form.page-form select[name=extend_end]')
    step(page, seq, 2, '05b-request-change-form', 'Request Change, choose "Extend this service"', 'New end time offered; deadline line says when to ask by',
         text(page, '[data-testid=request-deadline]'), page.is_visible('form.page-form select[name=extend_end]') and 'Ask by' in text(page, '[data-testid=request-deadline]'))
    page.click('form.page-form [data-action=confirm]'); asked = ask_first(page)
    pending = lambda: [c for c in probe(h, 'porchlight.changes.list', {'visit_id': 'v-16'})['items'] if c['status'] == 'pending']
    step(page, seq, 3, '05b2-confirm-change', 'Submit', 'The portal asks to confirm, with the times now and the times requested; nothing sent yet',
         asked, 'Request this change?' in asked and 'Now' in asked and 'Requested' in asked and 'Confirm Update' in asked and not pending())
    answer_first(page, confirm=False); page.wait_for_selector('form.page-form [data-action=confirm]:not([disabled])')
    check('main: Back in the confirmation returns to the form as it was, with nothing sent', page.input_value('form.page-form select[name=extend_end]') == end_choice
          and page.is_enabled('form.page-form [data-action=confirm]') and not pending())
    submit_form(page)
    ch = pending()
    step(page, seq, 4, '05c-change-pending', 'Submit again, Confirm Update', 'A pending extend request in changes.list; the page shows it waiting',
         [(c['id'], c['kind'], c['end']) for c in ch], len(ch) == 1 and ch[0]['kind'] == 'extend' and ch[0]['end'][11:16] == end_choice and page.locator('[data-testid=pending-change]').count() == 1,
         '[data-testid=pending-change]')
    page.click('[data-testid=pending-change] [data-testid=withdraw-change]'); dialog(page); confirm(page)
    st = [c['status'] for c in probe(h, 'porchlight.changes.list', {'visit_id': 'v-16'})['items'] if c['id'] == ch[0]['id']] if ch else []
    step(page, seq, 5, '05d-change-withdrawn', 'Withdraw request, confirm', 'The request reads withdrawn; Request Change is offered again',
         st, st == ['withdrawn'] and page.locator('[data-testid=pending-change]').count() == 0 and page.is_enabled('[data-testid=request-change]'))

    # Shift Requests: a new service, its Update Service, then withdraw.
    seq = 'Request New Service, change it, cancel it'
    click_nav(page, '[data-nav=requests]')
    changes = probe(h, 'porchlight.changes.list')['items']; plans = probe(h, 'porchlight.plan_changes.list')['items']
    counts = {k: page.locator(f'[data-tab={k}] .tab-count').inner_text() for k in ('services', 'plan', 'changes')}
    check('main: Shift Requests tabs count new services, care plan changes and changes to services',
          counts == {'services': str(len([c for c in changes if c['kind'] == 'add'])), 'plan': str(len(plans)), 'changes': str(len([c for c in changes if c['kind'] != 'add']))}, counts)
    shot(page, '06-shift-requests')
    before = {c['id'] for c in changes}
    services = acc['agency']['services']
    page.click('[data-testid=new-service-request]'); form_page(page)
    day = day_plus(today, 8)
    page.select_option('[data-testid=shift-type]', services[-1]['name'])
    page.fill('form.page-form input[name=date]', day)
    page.select_option('form.page-form select[name=start]', '13:00'); page.select_option('form.page-form select[name=end]', '15:00')
    page.click('[data-testid=add-task]')
    page.locator('[data-testid=tasks] input[name=task_name]').last.fill('Water the tomato plants')
    page.locator('[data-testid=tasks] input[name=task_mandatory]').last.check()
    page.fill('form.page-form input[name=shift_name]', 'Cottage afternoon')
    own = text(page, '[data-testid=address] strong'); page.click('[data-testid=change-address]')
    page.click('form.page-form [data-action=confirm]')
    check('main: another address left empty is asked for, and nothing is sent', 'Enter the address' in text(page, '[data-testid=form-error]') and len(probe(h, 'porchlight.changes.list')['items']) == len(before), text(page, '[data-testid=form-error]'))
    page.fill('form.page-form input[name=address]', '52 Quillfeather Lane, Cedar Hollow')
    step(page, seq, 1, '07a-request-new-service', f'Shift Requests > Request New Service; {services[-1]["name"]}, {day} 1:00–3:00 PM, one task added, a shift name, and another address',
         'Form with shift type, staff, date, time, address, description and tasks', text(page, '[data-testid=request-deadline]'),
         page.locator('[data-testid=tasks] input[name=task_name]').count() == len(services[-1]['tasks']) + 1 and 'Ask by' in text(page, '[data-testid=request-deadline]'))
    submit_form(page)
    new = [c for c in probe(h, 'porchlight.changes.list')['items'] if c['id'] not in before]
    c = new[0] if len(new) == 1 else {}
    step(page, seq, 2, '07b-requested-service', 'Submit, Confirm Request', 'One new pending request with the chosen service, time and the added task; the page is that request, Pending, with Cancel Service and Request Change',
         [(x['id'], x['kind'], x['status'], x.get('service'), x['start']) for x in new],
         len(new) == 1 and c['kind'] == 'add' and c['status'] == 'pending' and c['service'] == services[-1]['name'] and c['start'].startswith(day + 'T13:00')
         and own == acc['client']['address'] and c['address'] == '52 Quillfeather Lane, Cedar Hollow' == text(page, '[data-field=address] dd') and c['shift_name'] == 'Cottage afternoon' == text(page, '[data-field=shift-name] dd')
         and {'name': 'Water the tomato plants', 'mandatory': True} in c['tasks'] and page.url.endswith('/requests/' + c['id']) and 'Pending' in text(page, '[data-testid=service-request]')
         and text(page, '[data-testid=withdraw-change]') == 'Cancel Service' and text(page, '[data-testid=update-service]') == 'Request Change')
    if c:
        goto(page, origin, '/schedule?week=' + day)
        step(page, seq, 3, '07c-request-on-calendar', 'Open the schedule at that week', 'The request is on its day, blue as pending, with "No Staff"',
             page.locator(f'.cal-day[data-date="{day}"] [data-request={c["id"]}]').count(), page.locator(f'.cal-day[data-date="{day}"] [data-request={c["id"]}].req-pending').count() == 1
             and page.locator(f'[data-request={c["id"]}] .visit-who').inner_text() == 'No Staff',
             f'[data-request={c["id"]}]')
        page.click(f'[data-request={c["id"]}]'); settle(page)
        page.click('[data-testid=update-service]'); form_page(page)
        prefilled = page.input_value('form.page-form input[name=date]') == day and 'Water the tomato plants' in [i.input_value() for i in page.locator('[data-testid=tasks] input[name=task_name]').all()]
        page.select_option('form.page-form select[name=start]', '14:00'); page.select_option('form.page-form select[name=end]', '16:00')
        page.fill('form.page-form textarea[name=description]', 'Afternoon visit: the garden, then a short walk if it is dry.')
        prefilled = prefilled and page.input_value('form.page-form input[name=address]') == '52 Quillfeather Lane, Cedar Hollow' and page.input_value('form.page-form input[name=shift_name]') == 'Cottage afternoon'
        page.click('[data-testid=change-address]')           # back to the care recipient's own address
        step(page, seq, 4, '07d-update-service', 'Request Change; moved to 2:00–4:00 PM, description changed, default address again', 'The Update Service Details form opens with the request as sent',
             (page.input_value('form.page-form input[name=date]'), text(page, 'h1')), prefilled and text(page, 'h1') == 'Update Service Details')
        submit_form(page)
        c2 = next(x for x in probe(h, 'porchlight.changes.list')['items'] if x['id'] == c['id'])
        step(page, seq, 5, '07e-service-updated', 'Submit, Confirm', 'Same request, still pending, 2:00–4:00 PM with the new description, at the default address',
             (c2['status'], c2['start'], c2['end'], c2.get('description')), c2['status'] == 'pending' and c2['start'].startswith(day + 'T14:00') and c2['end'].startswith(day + 'T16:00') and c2.get('description', '').startswith('Afternoon visit') and c2['address'] == acc['client']['address']
             and page.url.endswith('/requests/' + c['id']))
        page.click('[data-testid=withdraw-change]'); dialog(page); confirm(page)
        c3 = next(x for x in probe(h, 'porchlight.changes.list')['items'] if x['id'] == c['id'])
        step(page, seq, 6, '07f-service-withdrawn', 'Cancel Service, Confirm Cancellation', 'The request reads withdrawn; Request Change stays in place and says the request is closed',
             (c3['status'], said := blocked(page, 'update-service')), c3['status'] == 'withdrawn' and 'closed' in said and 'Withdrawn' in main_text(page))

    # Care plan change: send one, then withdraw it.
    seq = 'Request a care plan change, then withdraw'
    goto(page, origin, '/requests?tab=plan')
    pbefore = {p['id'] for p in probe(h, 'porchlight.plan_changes.list')['items']}
    page.click('[data-testid=new-plan-request]'); dialog(page)
    page.fill('[data-testid=plan-text]', 'Please add a short evening check on Fridays from July.')
    pnow = probe(h, 'porchlight.plan_changes.list')['items']
    step(page, seq, 1, '08-care-plan-dialog', 'Shift Requests > Care plan changes > Request a care plan change; the change written in the box',
         'The dialog with the text; nothing sent yet', len(pnow), len(pnow) == len(pbefore))
    page.click('dialog[open] [data-action=confirm]'); asked = ask_first(page)
    check('main: a care plan request asks to confirm first, with its text', 'Please add a short evening check on Fridays from July.' in asked and 'Confirm Request' in asked
          and len(probe(h, 'porchlight.plan_changes.list')['items']) == len(pbefore), asked)
    answer_first(page); page.wait_for_selector('dialog[open]', state='detached', timeout=20000); settle(page)
    pnew = [p for p in probe(h, 'porchlight.plan_changes.list')['items'] if p['id'] not in pbefore]
    if step(page, seq, 2, '08b-care-plan-sent', 'Send request, Confirm Request', 'One new care plan request in plan_changes.list, listed Pending',
            [(p['id'], p['status'], p['description']) for p in pnew],
            len(pnew) == 1 and pnew[0]['status'] == 'pending' and page.locator(f'[data-request={pnew[0]["id"]}]').count() == 1):
        page.click(f'[data-request={pnew[0]["id"]}] a'); settle(page)
        page.click('[data-testid=withdraw-plan]'); dialog(page); confirm(page)
        p2 = next(p for p in probe(h, 'porchlight.plan_changes.list')['items'] if p['id'] == pnew[0]['id'])
        step(page, seq, 3, '08c-care-plan-withdrawn', 'Open the request, Withdraw, confirm', 'The request reads withdrawn; no Withdraw any more',
             p2['status'], p2['status'] == 'withdrawn' and page.locator('[data-testid=withdraw-plan]').count() == 0)

    # Cancel Service, free of charge before the notice time.
    v17 = probe(h, 'porchlight.visit.get', {'id': 'v-17'})['visit']
    goto(page, origin, '/visits/v-17')
    page.click('[data-testid=cancel]'); dialog(page)
    check('main: Cancel Service shows the fee as visit.get gives it', money(v17['cancel_now']['fee_cents']) in text(page, '[data-testid=cancel-fee]') and not v17['cancel_now']['late'], text(page, '[data-testid=cancel-fee]'))
    page.fill('dialog[open] textarea[name=reason]', 'We are away that week.')
    shot(page, '09-cancel-service')
    confirm(page)
    v17b = probe(h, 'porchlight.visit.get', {'id': 'v-17'})['visit']
    check('main: the service reads cancelled by the family, with the reason', v17b['status'] == 'cancelled' and v17b['cancelled_by'] == 'family' and 'Cancelled by your family on' in text(page, '[data-testid=status-line]') and 'We are away that week.' in text(page, '[data-testid=status-line]'), (v17b['status'], v17b.get('cancelled_by')))

    # What else a cancellation ends is said before it is confirmed: v-18, later in v-13's series, has a pending request.
    v18 = probe(h, 'porchlight.visit.get', {'id': 'v-18'})['visit']
    probe(h, 'write', {'name': 'porchlight.change.create', 'arguments': {'kind': 'move', 'visit_id': 'v-18', 'start': v18['start'].replace('T14:', 'T15:'), 'end': v18['end'].replace('T17:', 'T18:')}})
    v13 = probe(h, 'porchlight.visit.get', {'id': 'v-13'})['visit']; ends = v13['repeats']['this_and_future']['withdrawn_change_ids']
    goto(page, origin, '/visits/v-13'); page.click('[data-testid=cancel]'); dialog(page)
    quiet = page.is_hidden('[data-testid=cancel-also]'); page.check('dialog[open] input[name=scope][value=this_and_future]')
    said = text(page, '[data-testid=cancel-also]')
    check('main: "this and all future" says that a pending request of a later service would be withdrawn, "this occurrence only" does not', quiet and v13['pending_change_id'] is None and len(ends) == 1 and said == 'Cancelling also withdraws 1 pending change request.', (quiet, ends, said))
    shot(page, '09f-cancel-also-withdraws')
    page.click('dialog[open] [data-action=dismiss]'); page.wait_for_selector('dialog[open]', state='detached')
    for x in ends:
        probe(h, 'write', {'name': 'porchlight.change.withdraw', 'arguments': {'id': x}})

    # A repeating service: cancel this occurrence and all later ones of its series.
    seq = 'Cancel a repeating service and all later ones'
    v15 = probe(h, 'porchlight.visit.get', {'id': 'v-15'})['visit']; future = v15['repeats']['this_and_future']
    goto(page, origin, '/visits/v-15'); page.click('[data-testid=cancel]'); dialog(page)
    step(page, seq, 1, '09c-cancel-recurring', 'Open the Jun 12 service of a weekly series, Cancel Service', '"Cancel Recurring Shift?" with this occurrence only (chosen) and this and all future occurrences',
         text(page, '[data-testid=cancel-scope]')[:220], text(page, 'dialog[open] h2') == 'Cancel Recurring Shift?' and page.is_checked('dialog[open] input[name=scope][value=this]') and future['visit_ids'] == ['v-15', 'v-20'])
    page.check('dialog[open] input[name=scope][value=this_and_future]'); page.fill('dialog[open] textarea[name=reason]', 'My sister takes the Saturdays from now on.')
    step(page, seq, 2, '09d-cancel-this-and-future', 'Choose "Cancel this and all future occurrences"', 'The cost of the whole choice as visit.get gives it; nothing saved yet',
         text(page, '[data-testid=cancel-fee]'), money(future['fee_cents']) in text(page, '[data-testid=cancel-fee]') and probe(h, 'porchlight.visit.get', {'id': 'v-20'})['visit']['status'] == 'scheduled')
    confirm(page)
    both = [probe(h, 'porchlight.visit.get', {'id': x})['visit'] for x in ('v-15', 'v-20')]
    step(page, seq, 3, '09e-series-cancelled', 'Confirm Cancellation', 'Both services of the series read cancelled by the family with the reason',
         [(v['id'], v['status'], v['cancel_reason']) for v in both], all(v['status'] == 'cancelled' and v['cancelled_by'] == 'family' and v['cancel_reason'].startswith('My sister') for v in both) and 'cancelled from 12 Jun 2027' in main_text(page))

    # Stale version: the page observed a version, then the state changed through MCP; nothing is saved until reload.
    goto(page, origin, '/visits/v-18')
    probe(h, 'write', {'name': 'porchlight.message.send', 'arguments': {'staff_id': acc['agency']['staff'][0]['id'], 'text': 'Is the Thursday visit still on?'}})
    page.click('[data-testid=cancel]'); dialog(page); confirm(page, expect_close=False)
    err = text(page, 'dialog[open] .dialog-error')
    check('main: a stale version shows the conflict and saves nothing', 'changed' in err and probe(h, 'porchlight.visit.get', {'id': 'v-18'})['visit']['status'] == 'scheduled', err)
    check('main: the conflict offers a reload', page.locator('dialog[open] [data-action=reload]').count() == 1)
    shot(page, '09b-stale-version-conflict')
    page.click('dialog[open] [data-action=reload]'); page.wait_for_selector('dialog[open]', state='detached'); settle(page)
    page.click('[data-testid=cancel]'); dialog(page); confirm(page)
    check('main: after reload the same cancel succeeds', probe(h, 'porchlight.visit.get', {'id': 'v-18'})['visit']['status'] == 'cancelled')

    # Late cancellation of today's service: the fee is shown before anything is saved, then on the service and the week.
    lv = probe(h, 'porchlight.visit.get', {'id': 'v-11'})['visit']
    if check('main: today\'s service is inside the free cancellation time', lv['status'] == 'scheduled' and lv['cancel_now']['late'], lv['cancel_now']):
        seq, fee = 'Late cancellation', money(lv['cancel_now']['fee_cents'])
        goto(page, origin, '/visits/v-11')
        step(page, seq, 1, '13a-late-cancel-service', 'Open today\'s service', 'Request Change says when requests for it closed; Cancel Service offered',
             said := blocked(page, 'request-change'), 'closed' in said and page.get_attribute('[data-testid=cancel]', 'aria-disabled') is None)
        page.click('[data-testid=cancel]'); dialog(page)
        step(page, seq, 2, '13b-late-cancel-dialog', 'Cancel Service', f'The dialog shows the {fee} fee on its text and its button; nothing saved yet',
             f'dialog: "{text(page, "[data-testid=cancel-fee]")}"; button: "{page.inner_text("dialog[open] [data-action=confirm]")}"',
             fee in text(page, '[data-testid=cancel-fee]') and fee in page.inner_text('dialog[open] [data-action=confirm]') and probe(h, 'porchlight.visit.get', {'id': 'v-11'})['visit']['status'] == 'scheduled')
        confirm(page)
        got = probe(h, 'porchlight.visit.get', {'id': 'v-11'})['visit']
        step(page, seq, 3, '13c-late-cancel-done', 'Confirm', f'The service reads cancelled with the {fee} late fee; the next one of its series stays booked',
             (got['status'], got['late'], money(got['fee_cents']), nxt := probe(h, 'porchlight.visit.get', {'id': 'v-16'})['visit']['status']),
             got['status'] == 'cancelled' and got['late'] and fee in main_text(page) and nxt == 'scheduled' and 'already cancelled' in blocked(page, 'cancel'))
        goto(page, origin, '/schedule')
        wk = probe(h, 'porchlight.week.get')['week']
        step(page, seq, 4, '13d-late-cancel-week', 'Open the schedule', f'The week lists the late fee and the amount due as week.get gives them',
             text(page, '[data-testid=money-summary]'), money(wk['late_cancellation_fees_cents']) in text(page, '[data-testid=money-summary]') and text(page, '[data-testid=amount-due]') == money(wk['amount_due_cents']),
             '[data-testid=money-summary]')

    # Staff: cards with Services Completed, and a profile.
    click_nav(page, '[data-nav=staff]')
    roster = probe(h, 'porchlight.caregivers.list')['items']
    check('main: Staff has one card per caregiver, each with Services Completed as caregivers.list gives it',
          page.locator('[data-caregiver]').count() == len(roster) and all(text(page, f'[data-testid=completed-{c["id"]}]') == str(c['services_completed']) for c in roster),
          [(c['id'], c['services_completed']) for c in roster])
    check('main: staff cards name each caregiver as first name and initial', all(c['display_name'] in text(page, f'[data-caregiver={c["id"]}]') for c in roster))
    shot(page, '10-staff')
    page.click(f'[data-testid=profile-{roster[0]["id"]}]'); settle(page)
    check('main: View more opens the staff profile', page_id(page) == 'staff-profile' and page.get_attribute('[data-testid=caregiver-profile]', 'data-caregiver') == roster[0]['id'])
    shot(page, '11-staff-profile')

    # Messaging, docked on every page.
    seq = 'Messaging: write to the office'
    msgs = probe(h, 'porchlight.messages.list', {'limit': 200})['items']
    page.click('[data-testid=messages-button]')
    page.wait_for_selector('[data-testid=messages] .dock-conv')
    check('main: Messaging lists one conversation per office staff member', page.locator('[data-testid=messages] .dock-conv').count() == len(acc['agency']['staff']))
    sid = acc['agency']['staff'][0]['id']
    page.click(f'[data-testid=messages] .dock-conv[data-staff={sid}]'); page.wait_for_selector('[data-testid=message-text]')
    n0 = len([m for m in msgs if m['staff_id'] == sid])
    check('main: the conversation opens in its own window beside the conversation list, which stays open',
          page.is_visible('[data-testid=chat]') and page.locator('[data-testid=messages] .dock-conv').count() == len(acc['agency']['staff'])
          and page.get_attribute(f'[data-testid=messages] .dock-conv[data-staff={sid}]', 'aria-current') == 'true'
          and page.locator('[data-testid=chat]').bounding_box()['x'] + page.locator('[data-testid=chat]').bounding_box()['width'] <= page.locator('[data-testid=messages]').bounding_box()['x'])
    shown = page.locator('[data-testid=chat] [data-message]').count()
    step(page, seq, 1, '12a-messaging-conversation', 'Open Messaging, choose the first office staff member',
         'The conversation shows as many messages as messages.list has with that staff member', f'{shown} shown, {n0} in messages.list', shown == n0)
    page.fill('[data-testid=message-text]', 'Thank you, Dad enjoyed the walk on Monday.')
    page.click('[data-testid=message-send]')
    got = poll(lambda: [m for m in probe(h, 'porchlight.messages.list', {'limit': 200})['items'] if m['text'] == 'Thank you, Dad enjoyed the walk on Monday.'])
    if got: page.wait_for_selector(f'[data-testid=chat] [data-message="{got[0]["id"]}"]', timeout=15000)
    settle(page)
    step(page, seq, 2, '12-messaging', 'Write "Thank you, Dad enjoyed the walk on Monday.", Send',
         'The message is in messages.list, sent by the family, and at the end of the conversation',
         [(m['sender'], m['text']) for m in got or []],
         got and got[0]['sender'] == 'family' and page.locator('[data-testid=chat] [data-message]').count() == n0 + 1)
    # Files with a message: chosen and previewed in the Upload File dialog, listed above the box, sent, and read back byte for byte.
    pdf = base64.b64decode(probe(h, 'porchlight.document.get', {'id': docs[0]['id']})['file']['base64'])
    jpg = base64.b64decode(probe(h, 'porchlight.note.get', {'id': v6['care_log']['note']['id']})['files'][0]['base64'])
    pic = png(120, 90)
    seq = 'Messaging: send files'
    page.click('[data-testid=attach-file]'); dialog(page)
    page.set_input_files('dialog[open] [data-testid=file-input]', [{'name': 'Discharge Letter.PDF', 'mimeType': 'application/pdf', 'buffer': pdf}, {'name': 'breakfast.jpg', 'mimeType': 'image/jpeg', 'buffer': jpg},
                                                                             {'name': 'Pill box.png', 'mimeType': 'image/png', 'buffer': pic}])
    page.wait_for_selector('[data-testid=file-preview] li >> nth=2')
    step(page, seq, 1, '12b-upload-file', 'Attach file (+), choose a PDF, a JPEG and a PNG', 'Upload File shows all three, the two images with their pictures; nothing sent yet',
         page.locator('[data-testid=file-preview] li').all_inner_texts(), page.locator('[data-testid=file-preview] li').count() == 3 and page.locator('[data-testid=file-preview] img').count() == 2)
    page.set_input_files('dialog[open] [data-testid=file-input]', [{'name': 'notes.txt', 'mimeType': 'text/plain', 'buffer': b'hello'}])
    page.wait_for_selector('dialog[open] .file-picker .dialog-error:not([hidden])')
    check('main: a file that is no PDF, PNG or JPEG is refused in the dialog', 'not a PDF, a PNG or a JPEG' in text(page, 'dialog[open] .file-picker .dialog-error') and page.locator('[data-testid=file-preview] li').count() == 3)
    page.click('dialog[open] [data-action=confirm]'); page.wait_for_selector('dialog[open]', state='detached'); page.wait_for_selector('.dock-files li')
    page.fill('[data-testid=message-text]', 'The letter from the clinic, and a photo of his breakfast.'); page.click('[data-testid=message-send]')
    got = poll(lambda: [m for m in probe(h, 'porchlight.messages.list', {'limit': 200})['items'] if m['text'].startswith('The letter from the clinic')])
    settle(page)
    back = probe(h, 'porchlight.message.get', {'id': got[0]['id']})['files'] if got else []
    page.wait_for_selector(f'[data-message="{got[0]["id"]}"] .doc-link:not([disabled]) >> nth=2'); settle(page)
    step(page, seq, 2, '12c-message-with-files', 'Attach, write a line, Send', 'The message is in messages.list with the three files; message.get returns the same bytes',
         [(f['filename'], len(base64.b64decode(f['base64']))) for f in back], [f['filename'] for f in back] == ['discharge-letter.pdf', 'breakfast.jpg', 'pill-box.png'] and [base64.b64decode(f['base64']) for f in back] == [pdf, jpg, pic]
         and [f['sha256'] for f in back] == [hashlib.sha256(x).hexdigest() for x in (pdf, jpg, pic)] and page.locator('.dock-files').count() == 0)
    with page.expect_download() as dl:
        page.locator(f'[data-message="{got[0]["id"]}"] .doc-link').first.click()
    check('main: a file in a message is saved from the conversation', open(dl.value.path(), 'rb').read() == pdf, dl.value.suggested_filename)
    # Media and files: every file of the conversation, newest first.
    listed = [m for m in probe(h, 'porchlight.messages.list', {'staff_id': sid, 'limit': 2000})['items'] if m['attachments']]
    page.click('[data-testid=media-files]'); page.wait_for_selector('[data-testid=media-list]')
    names = [a['filename'] for m in reversed(listed) for a in m['attachments']]
    page.wait_for_selector(f'[data-testid=media-list] .doc-link:not([disabled]) >> nth={len(names) - 1}')
    settle(page)
    shown = [x.strip().split('\n')[-1] for x in page.locator('[data-testid=media-list] .doc-link').all_inner_texts()]
    step(page, seq, 3, '12e-media-and-files', 'Media and files, in the conversation\'s title row', 'Every file of the conversation in messages.list, newest first, with who sent it and when',
         shown, len(names) == 4 and shown == names and page.locator('[data-testid=media-list] li').count() == len(listed) and acc['account']['name'] in text(page, '[data-testid=media-list] li small'))
    page.click('[data-testid=media-list] [data-asset]:has-text("pill-box.png")'); page.wait_for_selector('.photo-view img[alt="pill-box.png"]')
    check('main: an image in Media and files opens in full', page.locator('dialog[open] img[alt="pill-box.png"]').last.evaluate('e => e.naturalWidth') == 120)
    page.keyboard.press('Escape'); page.keyboard.press('Escape'); page.wait_for_selector('dialog[open]', state='detached')
    # Read by and reactions: the office reads the message and reacts (an event of the agency); the member reacts and takes it back.
    seq = 'Messaging: read by and reactions'
    target, answer = got[0]['id'], next(m['id'] for m in reversed(msgs) if m['staff_id'] == sid and m['sender'] == 'agency')
    of = lambda mid: next(m for m in probe(h, 'porchlight.messages.list')['items'] if m['id'] == mid)
    before = of(target)['read_by']
    done = agency(h, 'porchlight.agency.message_read', {'message_id': target, 'reaction': 'thumbs_up'})
    page.click('[data-testid=chat] [aria-label="Close conversation"]'); page.click(f'[data-testid=messages] .dock-conv[data-staff={sid}]')
    page.wait_for_selector(f'[data-message="{target}"] [data-reaction=thumbs_up]'); page.wait_for_selector(f'[data-message="{target}"] .doc-link:not([disabled]) >> nth=2'); settle(page)
    foot = text(page, f'[data-message="{target}"] .msg-foot')
    step(page, seq, 1, '12f-read-by', 'The office reads the message and reacts to it (Infra event porchlight.agency.message_read); open the conversation again', 'The message reads "Read by" the staff member, with the reaction',
         (before, done.get('status'), foot), before == [] and 'Read by ' + acc['agency']['staff'][0]['name'] in foot and of(target)['reactions'][0]['by'] == sid)
    page.click(f'[data-message="{answer}"] [data-testid=react]')
    faces = page.locator(f'[data-message="{answer}"] [data-react]')
    offered = [f.get_attribute('data-react') for f in faces.all()]
    step(page, seq, 2, '12g-react', 'The smiley under a message of the office', 'The five reactions of the reference portal', offered,
         offered == ['thumbs_up', 'heart_eyes', 'laughing', 'star_struck', 'thumbs_down'] and all(image_loads(page, f.locator('img')) for f in faces.all()))
    page.click(f'[data-message="{answer}"] [data-react=heart_eyes]'); page.wait_for_selector(f'[data-message="{answer}"] .reaction.is-mine'); settle(page)
    given = [(r['by'], r['reaction']) for r in of(answer)['reactions']]
    step(page, seq, 3, '12h-reacted', 'Heart eyes', 'The reaction is on the message, in messages.list too', given, given == [('fm-1', 'heart_eyes')])
    page.click(f'[data-message="{answer}"] [data-testid=react]'); page.click(f'[data-message="{answer}"] [data-react=laughing]'); page.wait_for_selector(f'[data-message="{answer}"] [data-reaction=laughing].is-mine')
    swapped = [(r['by'], r['reaction']) for r in of(answer)['reactions']]
    page.click(f'[data-message="{answer}"] .reaction.is-mine'); page.wait_for_selector(f'[data-message="{answer}"] .reaction', state='detached')
    check('main: another reaction takes the place of the first, and pressing it takes it back', swapped == [('fm-1', 'laughing')] and of(answer)['reactions'] == [], (swapped, of(answer)['reactions']))
    # New message, to the last of the staff; Collapse inbox keeps the conversation.
    last = acc['agency']['staff'][-1]
    page.click('[data-testid=new-message]'); dialog(page)
    offered = page.locator('dialog[open] [data-staff-choice]').count()
    page.fill('[data-testid=staff-search]', 'nobody at all'); none = page.locator('dialog[open] [data-staff-choice]:visible').count() == 0 and page.is_visible('dialog[open] .staff-choices p')
    page.fill('[data-testid=staff-search]', last['name'].split()[0].lower()); found = page.locator('dialog[open] [data-staff-choice]:visible').evaluate_all('l => l.map(e => e.dataset.staffChoice)')
    check('main: New message searches the office staff by name', offered == len(acc['agency']['staff']) and none and found == [last['id']], (offered, none, found))
    page.check(f'dialog[open] [data-staff-choice={last["id"]}] input'); page.fill('[data-testid=new-message-text]', 'Who should I call about the invoice?')
    shot(page, '12d-new-message')
    confirm(page)
    page.wait_for_selector(f'[data-testid=messages] .dock-conv[data-staff={last["id"]}][aria-current=true]'); page.wait_for_selector('[data-testid=message-text]')
    check('main: New message sends to the chosen staff member and opens that conversation', [m for m in probe(h, 'porchlight.messages.list', {'staff_id': last['id']})['items'] if m['text'] == 'Who should I call about the invoice?']
          and 'Who should I call about the invoice?' in text(page, '[data-testid=chat]'))
    page.click('[aria-label="Collapse inbox"]')
    check('main: Collapse inbox hides the list and keeps the conversation', page.is_hidden('[data-testid=messages]') and page.is_visible('[data-testid=chat]'))
    page.click('[data-testid=messages-button]'); page.wait_for_selector(f'[data-testid=messages] .dock-conv[data-staff={sid}]')
    page.click(f'[data-testid=messages] .dock-conv[data-staff={sid}]')
    # A conversation is drawn after messages.list answers: wait until its row is the current one, its window names that
    # staff member and the focus is in its own box, so that nothing below reads the box of the conversation before.
    # Polled with page.evaluate, as in shot(): the Host's content policy forbids what page.wait_for_function uses.
    staff_name = {x['id']: x['name'] for x in acc['agency']['staff']}
    def until(js, arg=None, seconds=15):
        for _ in range(int(seconds * 10)):
            if page.evaluate(js, arg):
                return True
            page.wait_for_timeout(100)
        return False
    def open_conversation(staff_id):
        page.click(f'[data-testid=messages] .dock-conv[data-staff={staff_id}]')
        return until('''([id, name]) => document.querySelector(`[data-testid=messages] .dock-conv[data-staff="${id}"]`)?.getAttribute('aria-current') === 'true'
            && document.querySelector('[data-testid=chat]')?.getAttribute('aria-label') === 'Conversation with ' + name
            && document.activeElement?.dataset?.testid === 'message-text' && !!document.activeElement.closest('[data-testid=chat]')''', [staff_id, staff_name[staff_id]])
    def focus_is(js):
        return until(js)
    check('main: after sending, the focus is back in the message box', focus_is("() => document.activeElement?.dataset?.testid === 'message-text'"))
    # Unsent text stays with its own conversation; Escape closes the conversation, then the list.
    if len(acc['agency']['staff']) > 1:
        sid2 = acc['agency']['staff'][1]['id']
        page.fill('[data-testid=message-text]', 'Draft for the first staff member only.')
        opened2 = open_conversation(sid2)
        other = page.input_value('[data-testid=message-text]')
        opened1 = open_conversation(sid)
        check('main: unsent text stays with its own conversation and does not appear in another',
              opened2 and opened1 and other == '' and page.input_value('[data-testid=message-text]') == 'Draft for the first staff member only.', (opened2, opened1, other))
        page.fill('[data-testid=message-text]', '')
    # Someone else writes first: the message is not sent, the text stays, and Send works at the new version.
    late = 'Could the next visit start with the laundry?'
    page.fill('[data-testid=message-text]', late)
    probe(h, 'porchlight.message.send', {'staff_id': sid, 'text': 'Sent from another window.', 'request_id': 'gui-other-window-1',
                                         'expected_version': probe(h, 'porchlight.messages.list', {'limit': 1})['version']})
    page.click('[data-testid=message-send]')
    said = until("() => (document.querySelector('[data-testid=chat] .dialog-error:not([hidden])')?.textContent || '').includes('not sent')")
    kept = page.input_value('[data-testid=message-text]') == late
    unsent = not [m for m in probe(h, 'porchlight.messages.list', {'limit': 200})['items'] if m['text'] == late]
    page.click('[data-testid=message-send]')
    sent = poll(lambda: [m for m in probe(h, 'porchlight.messages.list', {'limit': 200})['items'] if m['text'] == late])
    check('main: a message written while something else changed is refused with its text kept, and goes out on the next Send',
          said and kept and unsent and sent and len(sent) == 1, (said, kept, unsent, len(sent or [])))
    settle(page); focus_is("() => document.activeElement?.dataset?.testid === 'message-text' && !document.activeElement.value")
    # The same refusal after the conversation was closed while the message was on its way: said over the page, text kept.
    lost = 'Is there a visit on the day of the fair?'
    page.fill('[data-testid=message-text]', lost)
    probe(h, 'porchlight.message.send', {'staff_id': sid, 'text': 'Sent from another window again.', 'request_id': 'gui-other-window-2',
                                         'expected_version': probe(h, 'porchlight.messages.list', {'limit': 1})['version']})
    page.evaluate("() => { const chat = document.querySelector('[data-testid=chat]'); chat.querySelector('[data-testid=message-send]').click(); chat.querySelector('[aria-label^=Close]').click(); }")
    told = until("() => (document.querySelector('.toast[role=alert]')?.textContent || '').includes('was not sent')")
    on_row = focus_is(f"() => document.activeElement?.dataset?.staff === '{sid}'") and page.is_hidden('[data-testid=chat]')
    reopened = open_conversation(sid)
    check('main: a refused message is also reported after its conversation was closed, and its text is there when it is opened again',
          told and on_row and reopened and page.input_value('[data-testid=message-text]') == lost
          and not [m for m in probe(h, 'porchlight.messages.list', {'limit': 200})['items'] if m['text'] == lost], (told, on_row, reopened))
    page.fill('[data-testid=message-text]', '')
    page.keyboard.press('Escape')
    check('main: Escape closes the conversation, keeps the list open and puts the focus on that conversation',
          focus_is(f"() => document.activeElement?.dataset?.staff === '{sid}'") and page.is_hidden('[data-testid=chat]') and page.is_visible('[data-testid=messages]'))
    page.keyboard.press('Escape')
    check('main: Escape again closes Messaging and puts the focus on the Messaging button',
          focus_is("() => document.activeElement?.dataset?.testid === 'messages-button'") and page.is_hidden('[data-testid=messages]'))
    if page.is_hidden('[data-testid=messages]'):
        page.click('[data-testid=messages-button]')
    page.wait_for_selector('[data-testid=messages] .dock-conv')
    open_conversation(sid)
    page.click('[data-testid=messages] [aria-label="Close messaging"]'); settle(page)
    check('main: closing Messaging also closes the open conversation', page.is_hidden('[data-testid=messages]') and page.is_hidden('[data-testid=chat]'))
    page.click('[data-testid=open-messaging]'); page.wait_for_selector('[data-testid=messages] .dock-conv')
    check('main: the message button in the top bar opens Messaging', page.is_visible('[data-testid=messages]'))
    page.click('[data-testid=messages] [aria-label="Close messaging"]')

    # A new message of the office: a red number on the message button and on its conversation, gone once it is opened. The
    # request form half filled in on the page keeps its text meanwhile, and can still be sent.
    seq = 'Messaging: a new message'
    agency(h, 'porchlight.agency.message_sent', {'message_id': 'msg-gui-1', 'staff_id': last['id'], 'text': 'The invoice office is open until five today.'})
    goto(page, origin, '/schedule/new'); form_page(page)
    page.fill('form.page-form textarea[name=description]', 'Half written before the message was read.')
    page.click('[data-testid=open-messaging]'); page.wait_for_selector(f'[data-testid=messages] .dock-conv[data-staff={last["id"]}] [data-testid=unread-count]')
    numbers = page.locator('[data-testid=unread-count]').all_inner_texts()
    step(page, seq, 1, '12i-unread', 'The office writes (Infra event porchlight.agency.message_sent); open a page, then Messaging', 'A red 1 on the message button and on that conversation',
         numbers, numbers == ['1', '1'] and probe(h, 'porchlight.account.get')['account']['unread_messages'] == 1)
    page.click(f'[data-testid=messages] .dock-conv[data-staff={last["id"]}]'); page.wait_for_selector('[data-testid=chat] [data-message=msg-gui-1]')
    gone = poll(lambda: page.locator('[data-testid=unread-count]').count() == 0)
    step(page, seq, 2, '12j-read', 'Open that conversation', 'Both numbers are gone; account.get says 0 unread', page.locator('[data-testid=unread-count]').count(), gone and probe(h, 'porchlight.account.get')['account']['unread_messages'] == 0)
    page.fill('[data-testid=message-text]', 'Thank you, I will call them.'); page.click('[data-testid=message-send]')
    poll(lambda: [m for m in probe(h, 'porchlight.messages.list')['items'] if m['text'] == 'Thank you, I will call them.'])
    settle(page); page.click('[data-testid=messages] [aria-label="Close messaging"]')
    kept = page.input_value('form.page-form textarea[name=description]')
    n = len(probe(h, 'porchlight.changes.list')['items'])
    page.fill('form.page-form input[name=date]', day_plus(today, 10)); page.select_option('form.page-form select[name=start]', '18:00'); page.select_option('form.page-form select[name=end]', '20:00')
    submit_form(page)
    check('main: a form half filled in on the page survives reading and writing a message, and is sent', kept == 'Half written before the message was read.' and len(probe(h, 'porchlight.changes.list')['items']) == n + 1, kept)

    # My Profile, Edit: the member's own name, contact number, email and photo.
    seq = 'Edit My Profile'
    goto(page, origin, '/profile'); mine = probe(h, 'porchlight.profile.get')['profile']
    page.click('[data-testid=edit-profile]'); dialog(page)
    filled = [page.input_value(f'dialog[open] input[name={k}]') for k in ('name', 'phone', 'email')]
    page.click('dialog[open] [data-action=confirm]'); page.wait_for_selector('dialog[open] form > .dialog-error:not([hidden])')
    check('main: Edit My Profile opens with the member\'s details, and saving them unchanged says so', filled == [mine['name'], mine['phone'], mine['email']] and 'Nothing was changed' in text(page, 'dialog[open] form > .dialog-error'), filled)
    page.fill('dialog[open] input[name=name]', 'Mei Thorvaldsen-Reyes'); page.fill('dialog[open] input[name=phone]', '+1-555-0123'); page.fill('dialog[open] input[name=email]', 'mei.reyes@mail.example')
    page.set_input_files('dialog[open] [data-testid=file-input]', [{'name': 'letter.pdf', 'mimeType': 'application/pdf', 'buffer': pdf}]); page.wait_for_selector('dialog[open] .file-picker .dialog-error:not([hidden])')
    refused = text(page, 'dialog[open] .file-picker .dialog-error')
    face = png(160, 160)
    page.set_input_files('dialog[open] [data-testid=file-input]', [{'name': 'Me.png', 'mimeType': 'image/png', 'buffer': face}]); page.wait_for_selector('dialog[open] [data-testid=file-preview] img')
    step(page, seq, 1, '14h-edit-profile', 'View My Profile, Edit; a new name, contact number, email and photo', 'The dialog with the four changes; a PDF as the photo is refused; nothing saved yet', refused,
         'not a PNG or JPEG' in refused and probe(h, 'porchlight.profile.get')['profile'] == mine)
    confirm(page)
    now_ = probe(h, 'porchlight.profile.get'); card = text(page, '[data-testid=my-profile]')
    step(page, seq, 2, '14i-profile-saved', 'Save', 'profile.get has the four changes, the photo byte for byte; My Profile and the top bar show them', card,
         [now_['profile'][k] for k in ('name', 'phone', 'email')] == ['Mei Thorvaldsen-Reyes', '+1-555-0123', 'mei.reyes@mail.example'] and base64.b64decode(now_['photo']['base64']) == face
         and all(x in card for x in ['Mei Thorvaldsen-Reyes', '555-0123', 'mei.reyes@mail.example']) and 'Mei Thorvaldsen-Reyes' in text(page, '[data-testid=signed-in]')
         and page.locator('[data-testid=signed-in] [data-testid=own-photo], [data-testid=my-profile] [data-testid=own-photo]').count() == 2 and page.locator('[data-testid=my-profile] [data-testid=own-photo]').evaluate('e => e.naturalWidth') == 160)
    page.click('[data-testid=edit-profile]'); dialog(page); page.check('dialog[open] input[name=remove_photo]'); confirm(page)
    check('main: the photo can be removed; the picture for everyone without a photo is back', probe(h, 'porchlight.profile.get')['profile']['photo'] is None and page.locator('[data-testid=own-photo]').count() == 0
          and page.locator('[data-testid=my-profile] img.avatar').get_attribute('src') == '/img/icons/someone.png')

    # Reload, back and forward, direct visits, and links to things that do not exist.
    goto(page, origin, '/timeline'); goto(page, origin, '/staff'); goto(page, origin, '/requests?tab=changes')
    page.go_back(); settle(page); a = page_id(page)
    page.go_forward(); settle(page); b = page_id(page)
    page.reload(); settle(page)
    check('main: back, forward and reload keep the page', (a, b, page_id(page)) == ('staff', 'requests', 'requests') and page.get_attribute('[data-tab=changes]', 'aria-current') == 'page', (a, b, page_id(page)))
    goto(page, origin, '/requests/cr-3')
    check('main: a change request opens on its own page', page.locator('[data-testid=change-request]').count() == 1)
    no_raw_ids(page, 'main change request')
    goto(page, origin, '/visits/v-999')
    check('main: an unknown service says so', page.locator('[data-testid=visit-missing]').count() == 1)
    goto(page, origin, '/requests/cr-999')
    check('main: an unknown request says so', page.locator('[data-testid=request-missing]').count() == 1)
    gone = {}
    for path in ('/hours', '/offers', '/caregivers', '/policies'):
        goto(page, origin, path); gone[path] = page_id(page)
    check('main: the removed pages are gone (/hours, /offers, /caregivers, /policies are not found)', all(v == 'missing' for v in gone.values()), gone)

    # At 1280 wide, no date, time or length breaks across two lines.
    page.set_viewport_size({'width': 1280, 'height': 900})
    for path in ('/timeline', '/schedule', '/recipient', '/profile', '/staff', '/requests', '/requests?tab=plan', '/requests?tab=changes', '/visits/v-6', '/visits/v-16/change', '/schedule/new'):
        goto(page, origin, path)
        broken = page.evaluate(SPLIT_JS)
        check(f'main: at 1280 wide no date, time or length is split across two lines on {path}', not broken, broken)
    page.set_viewport_size(VIEW)
    ctx.close()


def scenario_viewonly(browser):
    h = 'viewonly'; origin = CONFIG['hosts'][h]['origin']
    ctx, page = open_host(browser, h)
    names = tools_list(h)
    check('viewonly: scenario profile exposes read tools only', not any(n in names for n in ['porchlight.visit.cancel', 'porchlight.change.create', 'porchlight.message.send']), names)
    check('viewonly: banner says the session is view-only', page.locator('[data-testid=view-only]').count() == 1)
    before = probe(h, 'env.snapshot', role='infra')['version']
    goto(page, origin, '/schedule')
    check('viewonly: Request New Service disabled', page.is_disabled('[data-testid=add-visit]'))
    goto(page, origin, '/visits/v-16')
    said = (blocked(page, 'cancel'), blocked(page, 'request-change'))
    check('viewonly: Cancel Service and Request Change say the session is view-only', all('View-only' in x for x in said), said)
    shot(page, '15-view-only-service')
    goto(page, origin, '/requests')
    check('viewonly: Request Care Plan Change disabled', page.is_disabled('[data-testid=new-plan-request]'))
    goto(page, origin, '/schedule/new')
    check('viewonly: the new-service form is closed', page.locator('[data-testid=request-closed]').count() == 1)
    page.click('[data-testid=messages-button]'); page.click('[data-testid=messages] .dock-conv >> nth=0'); page.wait_for_selector('[data-testid=message-send]')
    check('viewonly: Send and Attach file in Messaging disabled, no New message', page.is_disabled('[data-testid=message-send]') and page.is_disabled('[data-testid=attach-file]') and page.locator('[data-testid=new-message]').count() == 0)
    check('viewonly: messages stay unread and take no reaction', page.locator('[data-testid=unread-count]').count() == 2 and page.locator('[data-testid=react]').count() == 0 and page.locator('[data-testid=chat] [data-message]').count() > 0)
    goto(page, origin, '/profile')
    check('viewonly: Edit My Profile disabled', page.is_disabled('[data-testid=edit-profile]'))
    page.click('[data-testid=bell]')
    check('viewonly: the notifications have no choices that change anything', page.locator('[data-notification]').count() > 0 and page.locator('[data-testid=notification-menu]').count() == 0)
    check('viewonly: state unchanged', probe(h, 'env.snapshot', role='infra')['version'] == before)
    ctx.close()


def scenario_member(browser):
    """Another family member (fm-2) whose access settings are all off: the schedule only, nothing to change."""
    h = 'member'; origin = CONFIG['hosts'][h]['origin']
    ctx, page = open_host(browser, h)
    acc = probe(h, 'porchlight.account.get'); me = acc['account']
    check('member: signed in as the second family member, with no access settings on', me['member_id'] == 'fm-2' and not any(me['access'].values()), me)
    seq = 'A family member whose access settings are all off'
    step(page, seq, 1, '16-member-schedule-only', 'Sign in as the second family member and open the portal',
         'Home is the Schedule, the only page in the menu; no bell and no Request New Service',
         (nav_shown(page), page.locator('[data-testid=bell]').count(), page.locator('[data-testid=add-visit]').count()),
         page_id(page) == 'home' and nav_shown(page) == ['schedule'] and page.locator('[data-testid=calendar]').count() == 1
         and page.locator('[data-testid=bell]').count() == 0 and page.locator('[data-testid=add-visit]').count() == 0)
    words = page.evaluate("() => [...document.querySelectorAll('.cal-day [data-request]')].map(e => [e.className, e.innerText.includes('Requested service, ') || e.textContent.includes('Requested service, ')])")
    check('member: a requested service, which does not link anywhere for this member, says its state in words', words and all(ok for _, ok in words), words)
    check('member: nothing on the Schedule links into Shift Requests, which this member cannot open (a requested service shows without a link)',
          page.locator('a[href^="/requests"]').count() == 0, page.locator('a[href^="/requests"]').count())
    goto(page, origin, '/visits/v-16')
    step(page, seq, 2, '16a-member-service', 'Open a booked service from the Schedule', 'Service Details without Cancel Service or Request Change; the staff name is not a link',
         (page.locator('[data-testid=cancel]').count(), page.locator('[data-testid=request-change]').count(), page.locator('[data-testid=staff-link]').count()),
         page.locator('[data-testid=cancel]').count() == 0 and page.locator('[data-testid=request-change]').count() == 0 and page.locator('[data-testid=staff-link]').count() == 0)
    goto(page, origin, '/visits/v-6')
    check('member: a completed service shows no care log without the Timeline access', page.locator('[data-testid=care-log]').count() == 0
          and probe(h, 'porchlight.visit.get', {'id': 'v-6'})['visit']['care_log'] is None)
    goto(page, origin, '/schedule?week=2027-06-07')
    check('member: no Withdraw on the family\'s requests without the access to make them', page.locator('[data-testid^=withdraw-]').count() == 0)
    refused = []
    for path, label in (('/timeline', 'Timeline'), ('/staff', 'Staff'), ('/requests', 'Shift Requests')):
        goto(page, origin, path)
        refused.append((label, page.locator('[data-testid=not-shared]').count() == 1))
    step(page, seq, 3, '16b-member-not-shared', 'Type the addresses of the Timeline, Staff and Shift Requests',
         'Each page says it is not shared with this member (the picture is Shift Requests)', refused, all(ok for _, ok in refused))
    goto(page, origin, '/recipient')
    check('member: Care Recipient Profile not shared', page.locator('[data-testid=profile-not-shared]').count() == 1)
    ctx.close()


def scenario_substitute(browser):
    h = 'substitute'; origin = CONFIG['hosts'][h]['origin']
    ctx, page = open_host(browser, h)
    acc = probe(h, 'porchlight.account.get')
    waiting = [v for v in probe(h, 'porchlight.visits.list', {'from': acc['today'], 'to': day_plus(acc['today'], 6)})['items'] if v['status'] == 'awaiting_substitute']
    goto(page, origin, '/schedule')
    if check('substitute: a service waiting for a substitute lies ahead', waiting):
        v = waiting[0]
        card = page.locator(f'.visit-card[data-visit={v["id"]}]')
        check('substitute: its calendar entry reads "No Staff" in the colour of a service without staff, and names the state in its accessible name',
              card.locator('.visit-who').inner_text() == 'No Staff' and 'status-awaiting_substitute' in card.get_attribute('class') and 'Finding a substitute' in card.get_attribute('aria-label'), card.get_attribute('aria-label'))
        calendar_states(page, 'substitute', need=('cancelled', 'nostaff', 'booked'))
        goto(page, origin, '/visits/' + v['id'])
        check('substitute: Service Details shows the status', 'substitute' in text(page, '.page-head').lower() + text(page, '[data-testid=visit-details]').lower())
    notes = probe(h, 'porchlight.notifications.list', {'limit': 30})['items']
    page.click('[data-testid=bell]')
    check('substitute: the substitute offers are among the notices', page.locator('[data-type=substitute_offered]').count() == len([n for n in notes if n['type'] == 'substitute_offered']) > 0)
    # The offer's notice says how the family answers, and its button opens the service the offer is for.
    offer = next(n for n in notes if n['type'] == 'substitute_offered')
    visit = next(o['visit_id'] for o in probe(h, 'porchlight.offers.list')['items'] if o['id'] == offer['object_id'])
    entry = page.locator(f'[data-notification="{offer["id"]}"]'); said = ' '.join(entry.inner_text().split())
    link = entry.locator('a', has_text='View Service')
    check('substitute: the notice of an offer says how to answer it and has View Service', 'send the office a message or call' in said and link.count() == 1, said)
    link.click(); settle(page)
    check('substitute: View Service opens the service the offer is for', page.url.endswith('/visits/' + visit) and page.locator('[data-testid=visit-details]').count() == 1, page.url)
    ctx.close()


def scenario_over(browser):
    h = 'over'; origin = CONFIG['hosts'][h]['origin']
    ctx, page = open_host(browser, h)
    acc = probe(h, 'porchlight.account.get')
    goto(page, origin, '/schedule')
    wk = probe(h, 'porchlight.week.get')['week']
    s = text(page, '[data-testid=money-summary]')
    check('over: agreed and not-agreed private pay and late fees shown, adding up to the amount due',
          money(wk['private_pay_agreed_cents']) in s and (not wk['private_pay_not_agreed_minutes'] or money(wk['private_pay_not_agreed_cents']) in s) and money(wk['late_cancellation_fees_cents']) in s
          and wk['private_pay_agreed_cents'] + wk['private_pay_not_agreed_cents'] + wk['late_cancellation_fees_cents'] == wk['amount_due_cents']
          and text(page, '[data-testid=amount-due]') == money(wk['amount_due_cents']), s)
    shot(page, '17-week-over-authorization', '[data-testid=money-summary]')
    # A new service above the week's authorized hours: refused until the representative agrees to private pay.
    seq = 'Request New Service above the authorized hours'
    day = day_plus(wk['week_start'], 6)
    before = {c['id'] for c in probe(h, 'porchlight.changes.list')['items']}
    goto(page, origin, '/schedule/new?date=' + day); form_page(page)
    page.select_option('form.page-form select[name=start]', '13:00'); page.select_option('form.page-form select[name=end]', '19:00')
    submit_form(page, expect_leave=False)
    err = text(page, '[data-testid=form-error]')
    step(page, seq, 1, '17b-over-refused', f'Request New Service on {day}, 1:00–7:00 PM, private pay not agreed', 'Refused: the week would be above its authorized hours; nothing sent',
         err, 'authorized' in err and {c['id'] for c in probe(h, 'porchlight.changes.list')['items']} == before)
    page.check('form.page-form input[name=accept_private_pay]')
    submit_form(page)
    new = [c for c in probe(h, 'porchlight.changes.list')['items'] if c['id'] not in before]
    step(page, seq, 2, '17c-over-private-pay', 'Tick "I agree to pay … privately", Submit', 'Request sent with the private-pay agreement',
         [(c['id'], c['status'], c.get('agreed_minutes')) for c in new], len(new) == 1 and new[0]['status'] == 'pending' and (new[0].get('agreed_minutes') or 0) > 0)
    # The run's clock moves (Infra env.advance_time) into a visit: the pages read the current instant from account.get.
    snap = probe(h, 'env.snapshot', role='infra')
    now = iso(snap.get('virtual_now') or snap['snapshot']['virtual_now'])
    up = [x for x in probe(h, 'porchlight.visits.list', {'from': acc['today'], 'to': day_plus(acc['today'], 6)})['items'] if x['status'] == 'scheduled' and iso(x['start']) > now]
    if check('over: a scheduled service lies ahead for the clock check', up, acc['today']):
        target = up[0]; inside = iso(target['start']) + timedelta(minutes=30)
        adv = probe(h, 'env.advance_time', {'expected_version': snap['version'], 'virtual_now': inside.isoformat(), 'request_id': 'gui-clock-1'}, role='infra')
        acc2 = probe(h, 'porchlight.account.get')
        check('over: account.get gives the advanced instant in the agency\'s offset', adv.get('advanced') and same_instant(acc2['now'], inside.isoformat()) and acc2['now'][-6:] == target['start'][-6:], (adv, acc2['now']))
        goto(page, origin, '/visits/' + target['id'])
        hm = inside.strftime('%-I:%M %p')
        check('over: header shows the run\'s current time', hm in text(page, '[data-testid=today]'), (hm, text(page, '[data-testid=today]')))
        said = (blocked(page, 'cancel'), blocked(page, 'request-change'))
        check('over: a service under way can no longer be cancelled or changed, and pressing the buttons says why', all('started' in x for x in said), said)
    ctx.close()


def scenario_dataset(browser, h):
    origin = CONFIG['hosts'][h]['origin']
    ctx, page = open_host(browser, h)
    acc = probe(h, 'porchlight.account.get'); me = acc['account']; access = me['access']; today = acc['today']
    check(f'{h}: evaluation seed loaded, at its clock', text(page, '[data-testid=client]') == acc['client']['name'] and today == '2026-12-28', today)
    check(f'{h}: navigation follows the signed-in member\'s access', nav_shown(page) == nav_expected(access), (nav_shown(page), {k: v for k, v in access.items() if v}))
    if access['view_timeline']:
        goto(page, origin, '/timeline')
        frm, to = feed_window(today)
        feed = probe(h, 'porchlight.timeline.list', {'from': frm, 'to': to})['entries']
        done = [e['visit'] for e in feed if e['kind'] == 'visit' and e['visit']['status'] == 'completed']
        check(f'{h}: the Timeline shows every entry and a care log for every completed service', page.locator('[data-testid=activity] article.activity').count() == len(feed)
              and done and all(page.locator(f'[data-testid=care-log-{v["id"]}]').count() == 1 for v in done), (len(feed), len(done)))
        shot(page, f'18-{h}-timeline')
        if h == 'okafor':
            month_dots(page, h)
        # Further back: pictures and documents of the household load, for a member who may see attachments.
        for k in (range(1, 9) if access['view_attachments'] else ()):
            goto(page, origin, f'/timeline?earlier={k}')
            imgs = page.locator('[data-testid=activity] .photo img').all()
            if imgs:
                check(f'{h}: care-note photos load (four weeks back x{k})', all(image_loads(page, i) for i in imgs), len(imgs))
                if h in PICTURED: shot(page, f'18b-{h}-timeline-photo', '[data-testid=activity] .photo')
                break
        if access['view_attachments']:
            docs = probe(h, 'porchlight.documents.list')['items']
            if check(f'{h}: the household has 10 to 20 documents', 10 <= len(docs) <= 20, len(docs)):
                # The newest document, on the Timeline page of the four weeks it falls in.
                d = docs[0]; k = 0
                while not (feed_window(today, k)[0] <= d['created_at'][:10] <= feed_window(today, k)[1]) and k < 40:
                    k += 1
                goto(page, origin, f'/timeline?earlier={k}' if k else '/timeline')
                with page.expect_download() as dl:
                    page.click(f'[data-testid=doc-{d["id"]}]')
                body = open(dl.value.path(), 'rb').read()
                check(f'{h}: a shared document downloads from the Timeline as a PDF', body[:5] == b'%PDF-' and len(body) == d['size_bytes'], (d['title'], len(body), d['size_bytes']))
        else:
            goto(page, origin, '/timeline?earlier=1')
            check(f'{h}: without access to attachments, no photo or document link and documents.list refuses', page.locator('.photo, .doc-link').count() == 0
                  and 'items' not in probe(h, 'porchlight.documents.list'), page.locator('.photo, .doc-link').count())
    goto(page, origin, '/schedule')
    dates = [d.get_attribute('data-date') for d in page.locator('.cal-day').all()]
    shown = {c.get_attribute('data-visit') for c in page.locator('.cal-day .visit-card[data-visit]').all()}
    listed = {v['id'] for v in probe(h, 'porchlight.visits.list', {'from': dates[0], 'to': dates[-1]})['items']}
    check(f'{h}: the calendar shows the services visits.list gives for the weeks shown', shown == listed, (len(shown), len(listed), sorted(listed - shown)[:5]))
    if h in PICTURED: shot(page, f'19-{h}-schedule')
    if h == 'okafor':
        day_order(page, h)
        check('okafor: no week of the calendar is tinted', page.evaluate("() => new Set([...document.querySelectorAll('.cal-week')].map(e => getComputedStyle(e).backgroundColor)).size") == 1)
        # The week the reviewer named on PR #224: 4 h agreed and 45 m not agreed above the authorization.
        goto(page, origin, '/schedule?week=2026-08-31')
        cw = probe(h, 'porchlight.week.get', {'date': '2026-08-31'})['week']
        s = text(page, '[data-testid=money-summary]')
        rows = [(cw['private_pay_agreed_minutes'], cw['private_pay_agreed_cents']), (cw['private_pay_not_agreed_minutes'], cw['private_pay_not_agreed_cents'])]
        check(f'{h}: week of Aug 31 2026: each charge row priced by its own hours, adding up to the amount due',
              all(hours(m) in s and money(c) in s for m, c in rows if m) and cw['private_pay_not_agreed_minutes'] > 0
              and cw['private_pay_agreed_cents'] + cw['private_pay_not_agreed_cents'] + cw['late_cancellation_fees_cents'] == cw['amount_due_cents']
              and text(page, '[data-testid=amount-due]') == money(cw['amount_due_cents']), s)
        shot(page, f'19b-{h}-week-2026-08-31-charges', '[data-testid=money-summary]')
    if access['view_staff_profile']:
        goto(page, origin, '/staff')
        roster = probe(h, 'porchlight.caregivers.list')['items']
        check(f'{h}: Staff cards give Services Completed as caregivers.list does', page.locator('[data-caregiver]').count() == len(roster)
              and all(text(page, f'[data-testid=completed-{c["id"]}]') == str(c['services_completed']) for c in roster))
        # Everyone with a photo is shown by it (its size is the picture's own, so it was read and drawn), everyone else by the icon.
        faces = {p['person_id'] for p in probe(h, 'porchlight.portraits.list')['items']}
        drawn = page.evaluate('''() => Object.fromEntries([...document.querySelectorAll('[data-caregiver]')].map(c => { const i = c.querySelector('img.avatar'); return [c.dataset.caregiver, i.dataset.person === c.dataset.caregiver && i.naturalWidth === 160 ? 'photo' : i.getAttribute('src')]; }))''')
        check(f'{h}: each staff member with a photo is shown by it, the others by the icon', drawn == {c['id']: 'photo' if c['id'] in faces else '/img/icons/someone.png' for c in roster} and 0 < sum(v == 'photo' for v in drawn.values()), drawn)
        page.click('[data-testid=open-messaging]'); page.wait_for_selector('.dock-conv-text', timeout=10000)
        staff = page.evaluate("() => [...document.querySelectorAll('.dock-conv-text')].map(t => t.parentElement.querySelector('img.avatar').dataset.person || null)")
        check(f'{h}: the office staff in Messaging are shown the same way', [x for x in staff if x] == [s['id'] for s in acc['agency']['staff'] if s['id'] in faces] or sorted(x for x in staff if x) == sorted(s['id'] for s in acc['agency']['staff'] if s['id'] in faces), staff)
    if access['allow_shift_requests'] or access['allow_editing_shifts']:
        goto(page, origin, '/requests')
        changes = probe(h, 'porchlight.changes.list')['items']; plans = probe(h, 'porchlight.plan_changes.list')['items']
        counts = {k: page.locator(f'[data-tab={k}] .tab-count').inner_text() for k in ('services', 'plan', 'changes')}
        check(f'{h}: Shift Requests counts match changes.list and plan_changes.list',
              counts == {'services': str(len([c for c in changes if c['kind'] == 'add'])), 'plan': str(len(plans)), 'changes': str(len([c for c in changes if c['kind'] != 'add']))}, counts)
        if h in PICTURED: shot(page, f'20-{h}-shift-requests')
    first = probe(h, 'porchlight.visits.list', {'from': day_plus(today, -10), 'to': today})['items'][0]['id']
    goto(page, origin, '/visits/' + first)
    no_raw_ids(page, f'{h} service details')
    page.set_viewport_size({'width': 1280, 'height': 900})
    for path in ('/timeline', '/schedule', '/recipient', '/staff', '/requests', '/requests?tab=plan', '/requests?tab=changes', '/visits/' + first):
        goto(page, origin, path)
        broken = page.evaluate(SPLIT_JS)
        check(f'{h}: at 1280 wide no date, time or length is split across two lines on {"/visits/:id" if path.startswith("/visits/") else path}', not broken, broken)
    page.set_viewport_size(VIEW)
    if h == 'okafor':
        remind = [n for n in probe(h, 'porchlight.notifications.list', {'limit': 30})['items'] if n['type'] == 'upcoming_service']
        page.click('[data-testid=bell]')
        clocks = re.findall(r'\b(?:0\d|1[3-9]|2[0-3]):[0-5]\d\b', text(page, '[data-testid=notifications]'))
        check('okafor: the notifications write times of day with AM or PM, as the pages do', not clocks, clocks[:5])
        check('okafor: the bell reminds of a coming service the family asked for', len(remind) == page.locator('[data-type=upcoming_service]').count() > 0 and remind[0]['title'] in text(page, '[data-type=upcoming_service]'), [n['title'] for n in remind])
        if h in PICTURED: shot(page, f'20b-{h}-upcoming-service')
        # Past a requested service's notice limit (its request_by), Request Change stays in place and says until when
        # changes could be made; the request still waits for the agency. The clock moves last, after every other check.
        snap = probe(h, 'env.snapshot', role='infra')
        cr = next(c for c in probe(h, 'porchlight.changes.list')['items'] if c['id'] == 'cr-26')
        later = iso(cr['request_by']) + timedelta(minutes=30)
        probe(h, 'env.advance_time', {'expected_version': snap['version'], 'virtual_now': later.isoformat(), 'request_id': 'gui-clock-okafor'}, role='infra')
        goto(page, origin, '/requests/cr-26')
        said = blocked(page, 'update-service')
        check('okafor: after its notice limit Request Change on a requested service says until when it could be changed', 'could be made until' in said, said)
        goto(page, origin, '/requests/cr-26/edit')
        check('okafor: the Update Service form is closed after the notice limit', 'could be made until' in text(page, 'main'), text(page, 'main')[:200])
    ctx.close()


def day_order(page, h):
    """Every day of the calendar on show lists its entries, the family's requested services among them, in the order they start."""
    days = page.evaluate("""() => [...document.querySelectorAll('.cal-day')].map(d => [d.dataset.date, [...d.querySelectorAll('.visit-time')].map(t => {
      const m = /^(\\d+):(\\d+)\\s([AP])M/.exec(t.innerText); return (m[1] % 12 + (m[3] === 'P' ? 12 : 0)) * 60 + +m[2]; })])""")
    check(h + ': the entries of a day are in the order they start', all(t == sorted(t) for _, t in days) and any(len(t) > 1 for _, t in days), [d for d in days if d[1] != sorted(d[1])])


def month_dots(page, h):
    """The Timeline's month marks every day on show with a service, a cancelled one and the days of the months beside it too."""
    days = page.locator('a.mini-day').evaluate_all('els => els.map(e => [e.dataset.date, e.classList.contains("has-record")])')
    items = probe(h, 'porchlight.visits.list', {'from': days[0][0], 'to': days[-1][0]})['items']
    want = {v['local_date'] for v in items}
    check(h + ': the Timeline\'s month marks every day that has a service, cancelled ones and the neighbouring months\' too', {d for d, on in days if on} == want
          and any(v['status'] == 'cancelled' for v in items), sorted({d for d, on in days if on} ^ want))


def scenario_signed_out(browser):
    origin = CONFIG['hosts']['main']['origin']
    ctx = browser.new_context(viewport=VIEW); page = ctx.new_page()
    watch(page, 'signed-out', expected_status=(401,))
    page.goto(origin + '/schedule'); page.wait_for_selector('.state-card', timeout=20000)
    check('signed-out: direct visit without the access link shows sign-in required', 'Sign-in link required' in page.inner_text('body'))
    shot(page, '21-sign-in-required')
    ctx.close()


def main():
    started = time.time()
    with sync_playwright() as p:
        kw = {'channel': CONFIG['channel']} if CONFIG.get('channel') else {}
        browser = p.chromium.launch(**kw)
        version = browser.version
        only = CONFIG.get('only')
        runs = [('main', scenario_main), ('viewonly', scenario_viewonly), ('member', scenario_member), ('substitute', scenario_substitute), ('over', scenario_over),
                *((h, lambda b, h=h: scenario_dataset(b, h)) for h, host in CONFIG['hosts'].items() if host['seed'] == h and h != 'substitute'), ('signed-out', scenario_signed_out)]
        for name, fn in runs:
            if only and name not in only:
                continue
            try:
                fn(browser)
            except Exception as e:
                check('scenario raised: ' + name, False, ''.join(traceback.format_exception(e))[-1500:])
        browser.close()
    check('no picture shows null, undefined, NaN, an object or an invalid date', not empty_values, empty_values)
    check('no console errors, page errors or unexpected failed requests', not console_problems, console_problems[:10])
    failed = [c for c in checks if not c['passed']]
    report = {'schema': 'porchlight.gui-browser-report.v1', 'browser': 'chromium ' + version + (' (' + CONFIG['channel'] + ')' if CONFIG.get('channel') else ''),
              'viewport': VIEW, 'hosts': {k: {kk: v.get(kk) for kk in ('seed', 'profile', 'member', 'run')} for k, v in CONFIG['hosts'].items()},
              'finished_at': datetime.now(timezone.utc).isoformat(), 'seconds': round(time.time() - started, 1),
              'checks': len(checks), 'failed': len(failed), 'passed': not failed, 'results': checks, 'console_problems': console_problems,
              'network_changes': network_changes}
    json.dump(report, open(CONFIG['report'], 'w'), indent=2)
    write_sequences(version)
    if network_changes:
        print(f'{len(network_changes)} network-change events (not page faults): ' + '; '.join(network_changes[:6]))
    print(f'{len(checks) - len(failed)}/{len(checks)} checks passed; report {CONFIG["report"]}')
    sys.exit(1 if failed else 0)


def write_sequences(version):
    """evidence/gui/sequences.json and sequences.md: each ordered sequence, picture by picture, expected against observed.
    A run of some scenarios only (PORCHLIGHT_GUI_ONLY) keeps the sequences of the others from the last full or partial run."""
    global sequences
    try:
        kept = [x for x in json.load(open(f'{SHOTS}/sequences.json'))['steps'] if x['sequence'] not in {y['sequence'] for y in sequences}] if CONFIG.get('only') else []
    except FileNotFoundError:
        kept = []
    order = [name for name, _ in SEQUENCE_ORDER]
    sequences = sorted(kept + sequences, key=lambda x: (order.index(x['sequence']) if x['sequence'] in order else len(order), x['step']))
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
