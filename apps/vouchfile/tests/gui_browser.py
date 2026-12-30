"""Vouchfile web pages: browser checks, run by tests/gui-browser.cjs, which starts the Hosts and the MCP probe.

Opens every route, uses every control, checks each effect through MCP reads of the same run, checks reload, back and
forward and direct visits, and fails on any console error, failed request, empty value written out, or date broken across
two lines. Writes evidence/gui/: pictures (1440 x 900), sequences.json and sequences.md, and a JSON report.
"""
import base64
import hashlib
import json
import os
import re
import sys
import traceback
import urllib.request

from playwright.sync_api import sync_playwright

C = json.load(open(sys.argv[1]))
checks, problems, steps = [], [], []
EMPTY = re.compile(r'\bnull\b|\bundefined\b|\bNaN\b|\[object \w+\]|Invalid Date|\b[a-z]+_[a-z_]+\b')
SPLIT = r"""() => {
  const S = '[ \u00a0\u202f]', re = new RegExp(`(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*${S}\\d{1,2},${S}\\d{4}(?:${S}at${S}\\d{1,2}:\\d{2}${S}[AP]M)?|\\b(?:req|doc|d)-\\d+|\\d+${S}(?:pages?|letters?|documents?|bytes|KB)\\b`, 'g');
  const out = [], r = document.createRange(), w = document.createTreeWalker(document.querySelector('#app'), NodeFilter.SHOW_TEXT);
  for (let t = w.nextNode(); t; t = w.nextNode()) for (const m of t.textContent.matchAll(re)) {
    r.setStart(t, m.index); r.setEnd(t, m.index + m[0].length);
    if (new Set([...r.getClientRects()].filter(x => x.width > 0).map(x => Math.round(x.top))).size > 1 && !t.parentElement.closest('.message, .clamp, .page, .mail')) out.push(m[0]);
  }
  return out;
}"""


def probe(host, name, args=None, role='agent'):
    q = urllib.request.Request(C['probe'], data=json.dumps({'host': host, 'role': role, 'name': 'vouchfile.' + name if role in ('agent', 'write') else name, 'args': args or {}}).encode(), method='POST')
    with urllib.request.urlopen(q, timeout=30) as r:
        return json.loads(r.read())


def check(name, ok, seen=''):
    checks.append({'check': name, 'passed': bool(ok), 'seen': str(seen)[:400]})
    if not ok:
        print('FAIL ' + name + ' :: ' + str(seen)[:400], flush=True)
    return bool(ok)


def settle(page):
    page.wait_for_selector('#app[aria-busy=false]', timeout=20000)
    page.wait_for_timeout(120)


def text(page, selector='main'):
    return ' '.join(page.inner_text(selector).split())


def tidy(page, name):
    """No empty value or internal word is written on the page, and no date, ID or count is broken across two lines."""
    shown = page.evaluate("(() => { const c = document.querySelector('#app').cloneNode(true); c.querySelectorAll('.page,.message,.clamp').forEach(x => x.remove()); return c.innerText; })()")
    check(name + ': no empty value or internal word', not EMPTY.search(shown), EMPTY.findall(shown))
    check(name + ': no date, ID or count broken across lines', not (split := page.evaluate(SPLIT)), split)
    check(name + ': nothing wider than the window', page.evaluate('document.documentElement.scrollWidth <= innerWidth'))


def go(page, host, path):
    page.goto(C['hosts'][host]['origin'] + path)
    settle(page)


def shot(page, name, toast=False):
    if not toast:
        page.evaluate("document.querySelectorAll('.toast').forEach(t => t.remove())")
    page.screenshot(path=f"{C['pictures']}/{name}.png")


def step(page, sequence, picture, action, expected, observed, ok):
    shot(page, picture)
    steps.append({'sequence': sequence, 'step': sum(s['sequence'] == sequence for s in steps) + 1, 'picture': picture + '.png', 'action': action, 'expected': expected, 'observed': str(observed), 'passed': bool(ok)})
    check(f'{sequence}: {expected}', ok, observed)


def confirm(page, stays=False):
    page.click('dialog[open] [data-action=confirm]')
    if stays:
        page.wait_for_selector('dialog[open] .form-error:not([hidden])')
        return text(page, 'dialog[open] .form-error')
    page.wait_for_selector('dialog[open]', state='detached', timeout=15000)
    settle(page)


def option(page, label):
    page.click('.viewer .menu summary')
    page.click(f'.viewer .menu li button:text-is("{label}")')


def by_id(items, key):
    return next(x for x in items if x['id'] == key)


def requests(host='main'):
    return probe(host, 'requests.list')['items']


ROUTES = [('/', 'home'), ('/deliveries', 'deliveries'), ('/deliveries/new', 'new-delivery'), ('/deliveries/new/prog-orrinthwaite-eng', 'packet'), ('/deliveries/d-12', 'delivery-incomplete'), ('/deliveries/d-13', 'delivery'),
          ('/letters', 'letters'), ('/letters/new', 'new-request'), ('/letters/req-16', 'letter-confidential'), ('/letters/req-17', 'letter-not-confidential'), ('/letters/req-18', 'letter-waiting'),
          ('/materials', 'materials'), ('/materials/archive', 'archive'), ('/materials/doc-1', 'document'), ('/programs', 'programs'), ('/programs/prog-halvard-diss', 'program'), ('/help', 'how-it-works')]


def routes(page):
    for path, name in ROUTES:
        go(page, 'main', path)
        check(f'{path} opens', page.query_selector('main h1') and 'could not be loaded' not in text(page), text(page)[:200])
        tidy(page, path)
        before = text(page, '#app')
        page.reload(); settle(page)
        check(f'{path} is the same after a reload', text(page, '#app') == before)
        shot(page, 'page-' + name)
    # Each record of the account opens, and shows what the tools return.
    for r in requests():
        go(page, 'main', '/letters/' + r['id'])
        t = text(page, '.viewer')
        check(f"letter {r['id']} shows its writer, address and message", r['writer_name'] in t and r['writer_email'] in t and ' '.join(r['message'].split()) in t, t[:300])
        tidy(page, '/letters/' + r['id'])
    for d in probe('main', 'deliveries.list')['items']:
        go(page, 'main', '/deliveries/' + d['id'])
        t = text(page)
        check(f"delivery {d['id']} shows exactly its snapshot", all(f"version {x['number']}" in t for x in d['documents']) and all('Letter from ' + x['writer_name'] in t for x in d['letters'])
              and page.locator('.packet li').count() == len(d['documents']) + len(d['letters']) and page.locator('.gaps li').count() == len(d['gaps']), t[:300])
        tidy(page, '/deliveries/' + d['id'])
    for p in probe('main', 'programs.list')['items']:
        go(page, 'main', '/programs/' + p['id'])
        check(f"program {p['id']} offers a delivery only when one can be sent", bool(page.query_selector('[data-testid=start]')) == (not p['deadline_passed'] and (p['accepts_updates'] or not p['deliveries_sent'])))
        tidy(page, '/programs/' + p['id'])


def navigation(page):
    go(page, 'main', '/')
    counts = [x.strip() for x in page.locator('.count-card strong').all_inner_texts()]
    open_requests = [r for r in requests() if r['status'] in ('requested', 'viewed')]
    check('home counts match the tools', counts == [str(len(probe('main', 'deliveries.list')['items'])), str(len(open_requests)), str(sum(not p['deadline_passed'] for p in probe('main', 'programs.list')['items']))], counts)
    for label, path in [('Deliveries', '/deliveries'), ('Letters', '/letters'), ('Materials', '/materials'), ('Programs', '/programs'), ('How It Works', '/help'), ('Home', '/')]:
        page.click(f'.rail a:text-is("{label}")'); settle(page)
        check(f'menu {label}', page.url.endswith(path) and page.locator('.rail [aria-current]').inner_text() == label, page.url)
    page.go_back(); settle(page)
    check('back returns to the page before', page.url.endswith('/help') and 'How Vouchfile works' in text(page), page.url)
    page.go_forward(); settle(page)
    check('forward goes on again', page.url.rstrip('/').endswith(C['hosts']['main']['origin'].rsplit('/')[-1]), page.url)
    page.click('[data-testid=account]')
    check('account menu shows the address and the time zone', 'tavish.okonkwo-reyes@thornbury-poly.example' in text(page, '.account-menu') and 'New York time' in text(page, '.account-menu'), text(page, '.account-menu'))
    page.click('h1')
    check('account menu closes', page.locator('.account-menu').is_hidden())
    page.fill('.find input', 'transcript'); page.press('.find input', 'Enter'); settle(page)
    check('search from Home lists the matching material', page.locator('.grid tbody tr').count() == 1 and 'MSc transcript' in text(page), text(page)[:200])
    go(page, 'main', '/letters')
    for status in ['uploaded', 'viewed', 'declined', 'cancelled', 'requested']:
        page.select_option('#f-status', status)
        check(f'letters filtered by {status}', page.locator('.grid [href^="/letters/req-"]').count() == sum(r['status'] == status for r in requests()))
    page.select_option('#f-status', ''); page.fill('#f-title', 'kwabena')
    check('letters filtered by title', page.locator('.grid tbody tr').count() == sum('Kwabena' in r['writer_name'] for r in requests()))
    page.fill('#f-title', ''); page.click('th.c-title button')
    titles = page.locator('td.c-title').all_inner_texts()
    check('letters sort by title', [t.split('\n')[0] for t in titles] == sorted((t.split('\n')[0] for t in titles), key=str.casefold), titles[:4])
    go(page, 'main', '/materials')
    page.click('[data-testid=filter]'); page.select_option('.filter-box select', 'Transcript')
    check('materials filtered by type', page.locator('.grid tbody tr').count() == 1)
    go(page, 'main', '/programs'); page.fill('main input[type=search]', 'halvard')
    check('programs found by name', page.locator('.grid tbody tr').count() == 1)
    for path in ['/letters/req-999', '/materials/doc-999', '/deliveries/d-999', '/programs/none', '/nowhere']:
        go(page, 'main', path)
        check(f'{path} says that it does not exist', 'ot found' in text(page), text(page))


def ask(page):
    S = 'Request letters from two recommenders'
    before = {r['id'] for r in requests()}
    go(page, 'main', '/letters'); page.click('[data-testid=new-request]'); settle(page)
    page.click('[data-testid=send]')
    step(page, S, '01a-request-empty', 'Letters > Request a Letter, then Send Request with nothing filled in', 'The form says what is missing; nothing is sent', text(page, '.form-error'), 'at least one recommender' in text(page, '.form-error') and len(requests()) == len(before))
    page.select_option('#known', label='Dr. Soo-ah Bergstrom (' + next(r['writer_email'] for r in requests() if 'Soo-ah' in r['writer_name']) + ')')
    page.click('[role=tab]:text-is("Add New Contact")')
    page.fill('#w-name', 'Dr. Linnea Abara-Holt'); page.fill('#w-email', 'not an address'); page.click('[data-testid=add-contact]')
    check('an invalid address is refused', 'valid email address' in text(page, '.form-error'))
    page.fill('#w-email', 'linnea.abara-holt@corvane.example'); page.click('[data-testid=add-contact]')
    page.fill('#due-day', '2027-01-12'); page.fill('#message', 'Dear %RecommenderName%,\n\nCould you write for my application to the Orrinthwaite Trust? It is due on January 15.')
    page.evaluate("window.scrollTo(0, 120); document.activeElement.blur()")
    step(page, S, '01b-request-filled', 'Choose Dr. Soo-ah Bergstrom, add Dr. Linnea Abara-Holt, due Jan 12, 2027', 'Both are listed as selected recommenders', text(page, '[data-testid=chosen]'), page.locator('[data-testid=chosen] li').count() == 2)
    tidy(page, 'the request form')
    page.click('[data-testid=preview]')
    step(page, S, '01c-request-preview', 'Preview Request', 'The message with the first recommender\'s name in it', text(page, 'dialog .mail'), 'Dear Dr. Soo-ah Bergstrom,' in text(page, 'dialog .mail') and 'due Jan 12, 2027 at 5:00 PM' in text(page, 'dialog'))
    page.click('dialog [data-action=cancel]')
    page.click('[data-testid=send]'); page.wait_for_url('**/letters'); settle(page)
    new = [r for r in requests() if r['id'] not in before]
    step(page, S, '01d-requests-sent', 'Close the preview, Send Request', 'Two new confidential requests, each with its own name in the message, due 17:00 in New York', [(r['id'], r['writer_name'], r['waived'], r['due_at'], r['message'][:28]) for r in new],
         len(new) == 2 and all(r['waived'] and r['due_at'] == '2027-01-12T17:00:00-05:00' and r['message'].startswith('Dear ' + r['writer_name'] + ',') for r in new))
    return [r['id'] for r in new]


def change(page, ids):
    S = 'Change a request, then cancel it'
    go(page, 'main', '/letters/' + ids[0]); option(page, 'Edit Request')
    page.fill('dialog input[name=day]', '2026-12-01')
    step(page, S, '02a-edit-past-date', 'Other Options > Edit Request, due date Dec 1, 2026, Save', 'Refused: the date has passed; nothing is saved', said := confirm(page, stays=True), 'later than now' in said and by_id(requests(), ids[0])['due_at'].startswith('2027-01-12'))
    page.fill('dialog input[name=day]', '2027-01-13'); page.fill('dialog textarea', 'Dear Dr. Bergstrom, January 13 is early enough. Thank you!')
    confirm(page)
    r = by_id(requests(), ids[0])
    step(page, S, '02b-edit-saved', 'Due date Jan 13, 2027 and a new message, Save', 'The request holds the new date and message, still confidential', (r['due_at'], r['message'], r['waived']), r['due_at'] == '2027-01-13T17:00:00-05:00' and r['message'].startswith('Dear Dr. Bergstrom, January 13') and r['waived'] and 'Jan 13, 2027 at 5:00 PM' in text(page, '.viewer'))
    option(page, 'Cancel Request')
    step(page, S, '02c-cancel-dialog', 'Other Options > Cancel Request', 'The page asks first; nothing has changed yet', by_id(requests(), ids[0])['status'], by_id(requests(), ids[0])['status'] == 'requested')
    confirm(page)
    step(page, S, '02d-cancelled', 'Cancel Request', 'The request is cancelled and offers no more changes', (by_id(requests(), ids[0])['status'], text(page, '[data-testid=letter-state]')[:40]), by_id(requests(), ids[0])['status'] == 'cancelled' and not page.query_selector('.viewer .menu') and 'You cancelled this request' in text(page, '.viewer'))


def remind(page):
    S = 'Remind a writer'
    go(page, 'main', '/letters'); page.click('[data-remind=req-18]')
    step(page, S, '03a-reminder-too-early', 'Letters > Send Reminder for Dr. Callum Abernathy-Singh, reminded six days ago', 'The page says when the next one is possible and offers none', text(page, 'dialog'), 'is possible from Jan 2, 2027' in text(page, 'dialog') and not page.query_selector('dialog [data-action=confirm]'))
    page.click('dialog [data-action=cancel]')
    was = len(by_id(requests(), 'req-14')['reminders'])
    page.click('[data-remind=req-14]')
    step(page, S, '03b-reminder-dialog', 'Send Reminder for Prof. Matthias Quennell', 'The page asks first', text(page, 'dialog'), 'Are you sure' in text(page, 'dialog'))
    confirm(page); go(page, 'main', '/letters/req-14'); page.click('.viewer [role=tab]:text-is("History")')
    step(page, S, '03c-reminder-recorded', 'Remind, then View Details > History', 'One more reminder, first in the history', (was, len(by_id(requests(), 'req-14')['reminders'])), len(by_id(requests(), 'req-14')['reminders']) == was + 1 and text(page, '.viewer .history li:first-child') == 'Reminder recorded Jan 1, 2027')


def arrive(page):
    S = 'A letter arrives'
    go(page, 'main', '/letters/req-18')
    event = json.load(open(C['app'] + '/examples/scenario.json'))
    done = probe('main', '', event.get('event', event), role='event')
    step(page, S, '04a-before', 'The writer uploads the letter (Infra event) while the page is open', 'The open page is unchanged; the event is committed', done.get('status'), done.get('status') == 'committed' and 'has not been received' in text(page, '.viewer'))
    option(page, 'Edit Request'); page.fill('dialog textarea', 'Too late.'); said = confirm(page, stays=True)
    step(page, S, '04b-stale', 'Edit Request on the page as it was, Save', 'Refused: the account changed; nothing is saved', said, 'changed after this page was opened' in said and by_id(requests(), 'req-18')['message'] != 'Too late.')
    page.reload(); settle(page)
    step(page, S, '04c-received', 'Reload', 'The letter is there as facts only: one page, confidential, no content', text(page, '.viewer')[:200], 'This letter is confidential.' in text(page, '.viewer') and '| 1 page' in text(page, '.viewer').replace('\u00a0', ' ') and 'glad to support' not in page.content())


def materials(page, tmp):
    S = 'Add a document, a new version, archive it'
    documents = lambda: probe('main', 'documents.list', {'include_archived': True})['items']
    before = {d['id'] for d in documents()}
    first, second = b'Teaching statement\nI teach by building models that fail.\n', b'Teaching statement\nI teach by building models that fail, twice.\n'
    go(page, 'main', '/materials'); page.click('[data-testid=add-file]')
    page.set_input_files('dialog input[type=file]', {'name': 'picture.png', 'mimeType': 'image/png', 'buffer': b'\x89PNG'})
    page.select_option('dialog select', 'teaching_statement')
    check('a picture is refused', 'PDF or a plain text file' in confirm(page, stays=True))
    page.set_input_files('dialog input[type=file]', {'name': 'big.txt', 'mimeType': 'text/plain', 'buffer': b'a' * 17000})
    check('a file above 16 KB is refused', 'larger than 16 KB' in confirm(page, stays=True))
    page.set_input_files('dialog input[type=file]', {'name': 'teaching-statement.txt', 'mimeType': 'text/plain', 'buffer': first}); page.fill('dialog input[name=title]', 'Teaching statement')
    step(page, S, '05a-add-file', 'Materials > Add Files, choose teaching-statement.txt, type Teaching statement', 'The dialog shows the file', text(page, '[data-testid=file-name]'), 'teaching-statement.txt' in text(page, '[data-testid=file-name]'))
    confirm(page)
    new = next(d for d in documents() if d['id'] not in before)
    step(page, S, '05b-document', 'Add', 'The new document opens with its text; the App holds the same bytes', (new['title'], new['kind'], new['versions'][0]['sha256'][:12]), new['kind'] == 'teaching_statement' and new['versions'][0]['sha256'] == hashlib.sha256(first).hexdigest() and 'models that fail.' in text(page, '[data-testid=page]'))
    option(page, 'Add New Version'); page.set_input_files('dialog input[type=file]', {'name': 'teaching-statement-2.txt', 'mimeType': 'text/plain', 'buffer': second}); confirm(page)
    step(page, S, '05c-version', 'Other Options > Add New Version', 'Version 2 is shown; version 1 stays in the list', text(page, '[data-testid=versions]'), 'fail, twice' in text(page, '[data-testid=page]') and page.locator('[data-testid=versions] li').count() == 2)
    page.click('[data-testid=versions] a'); settle(page)
    with page.expect_download() as got:
        page.click('[data-testid=download]')
    check('the earlier version opens and downloads as it was', open(got.value.path(), 'rb').read() == first and got.value.suggested_filename == 'teaching-statement.txt')
    go(page, 'main', '/materials'); page.check(f"[data-pick={new['id']}]"); page.click('[data-testid=archive-picked]')
    step(page, S, '05d-archive-dialog', 'Materials, select the document, Archive', 'The page asks first and says that it cannot be undone', text(page, 'dialog'), 'cannot be undone' in text(page, 'dialog'))
    confirm(page); gone = 'Teaching statement' not in text(page, '.grid'); page.click('main a[href="/materials/archive"]'); settle(page)
    step(page, S, '05e-archived', 'Archive, then View Archived Materials', 'It has left All Materials and is listed as archived', text(page, '.grid')[:160], gone and by_id(documents(), new['id'])['archived'] and 'Teaching statement' in text(page, '.grid'))
    go(page, 'main', '/materials/doc-1?version=2')
    v = by_id(documents(), 'doc-1')['versions'][1]
    check('an old version of a PDF is drawn as text', 'version 2' in text(page, '[data-testid=page]') and v['filename'] in text(page, '.viewer'), text(page, '.viewer'))


def deliver(page):
    S = 'Send a delivery'
    go(page, 'main', '/deliveries'); page.click('[data-testid=new-delivery]'); settle(page)
    page.click('[data-program=prog-orrinthwaite-eng]'); settle(page)
    for d in ['doc-1', 'doc-3', 'doc-4', 'doc-2']:
        if page.query_selector(f'[data-document={d}]'):
            page.check(f'[data-document={d}]')
    page.check('[data-letter=letter-13]'); page.check('[data-letter=letter-12]')
    page.wait_for_selector('[data-testid=gaps]:has-text("confidential letters only")')
    step(page, S, '06a-packet-gap', 'Deliveries > New Delivery > Orrinthwaite Trust Engineering Scholarship; all documents and the letters of Renata Oyelaran-Smith (not confidential) and Dr. Kwabena Lindgren', 'The review names the letter problem', text(page, '[data-testid=summary]'), 'accepts confidential letters only' in text(page, '[data-testid=summary]'))
    page.uncheck('[data-letter=letter-13]'); page.check('[data-letter=letter-11]'); page.wait_for_selector('[data-testid=complete]')
    step(page, S, '06b-packet-complete', 'Take that letter out, add Prof. Ingrid Solheim-Park\'s', 'All requirements are met; nothing is sent yet', text(page, '[data-testid=summary]'), len(probe('main', 'deliveries.list', {'program_id': 'prog-orrinthwaite-eng'})['items']) == 0)
    page.click('[data-testid=send]')
    step(page, S, '06c-send-dialog', 'Send Delivery', 'The page lists what goes out and says that it cannot be changed', text(page, 'dialog'), 'cannot be changed afterwards' in text(page, 'dialog') and page.locator('dialog .packet li').count() == 5)
    confirm(page)
    sent = probe('main', 'deliveries.list', {'program_id': 'prog-orrinthwaite-eng'})['items']
    step(page, S, '06d-sent', 'Send', 'One complete delivery with exactly these documents and letters', [(d['id'], d['complete'], [x['version_id'] for x in d['documents']], [x['letter_id'] for x in d['letters']]) for d in sent],
         len(sent) == 1 and sent[0]['complete'] and sorted(x['letter_id'] for x in sent[0]['letters']) == ['letter-11', 'letter-12'] and page.url.endswith(sent[0]['id']))
    probe('main', '', {'event_id': 'evt-gui-status', 'at': '2027-01-05T10:00:00-05:00', 'operation': 'vouchfile.program.status', 'payload': {'delivery_id': sent[0]['id'], 'status': 'complete'}}, role='event')
    page.reload(); settle(page)
    step(page, S, '06e-program-status', 'The program reports the packet as complete (Infra event), reload', 'The status is first in the history', text(page, '[data-testid=status-history]'), text(page, '[data-testid=status-history]').startswith('Complete Jan 5, 2027'))
    go(page, 'main', '/deliveries/new')
    check('a program that takes one delivery is not offered again', not page.query_selector('[data-program=prog-orrinthwaite-eng]'))
    go(page, 'main', '/deliveries/new/prog-orrinthwaite-eng')
    check('its packet page says why nothing can be sent', 'does not accept another' in text(page) and page.is_disabled('[data-testid=send]'), text(page)[:300])


def incomplete(page):
    S = 'Send an incomplete delivery'
    page.goto(C['hosts']['smoke']['access']); settle(page)
    program = next(p for p in probe('smoke', 'programs.list')['items'] if not p['deadline_passed'] and (p['accepts_updates'] or not p['deliveries_sent']))
    was = len(probe('smoke', 'deliveries.list')['items'])
    go(page, 'smoke', '/deliveries/new/' + program['id'])
    page.locator('[data-document]').first.check(); page.wait_for_timeout(400)
    page.click('[data-testid=send]')
    step(page, S, '07a-incomplete-dialog', f"Smoke history: a packet for {program['name']} with one document, Send Incomplete", 'The page names every gap before it sends', text(page, 'dialog'), 'Send an Incomplete Delivery' in text(page, 'dialog') and page.locator('dialog .gaps li').count() >= 1)
    confirm(page)
    items = probe('smoke', 'deliveries.list')['items']
    step(page, S, '07b-incomplete-sent', 'Send Anyway', 'The delivery is kept as incomplete, with its gaps', (items[-1]['complete'], [g['code'] for g in items[-1]['gaps']]), len(items) == was + 1 and not items[-1]['complete'] and 'This was sent incomplete' in text(page))


def others(page, browser):
    page.goto(C['hosts']['viewonly']['access']); settle(page)
    for path, _ in ROUTES:
        go(page, 'viewonly', path)
        check(f'view only: {path} offers no change', page.query_selector('[data-testid=view-only]') and not page.query_selector('[data-remind],[data-testid=new-request],[data-testid=add-file],[data-testid=send],.viewer .menu'), text(page)[:120])
    go(page, 'viewonly', '/letters'); shot(page, '08-view-only')
    page.goto(C['hosts']['kofi']['access']); settle(page)
    check('another account shows its own name and zone', 'Kofi Lindahl' in text(page, '.top'), text(page, '.top'))
    for path in ['/', '/letters', '/materials', '/deliveries', '/programs', '/deliveries/new']:
        go(page, 'kofi', path); tidy(page, 'kofi ' + path)
    go(page, 'kofi', '/letters'); shot(page, '09-another-account')
    small = browser.new_context(viewport={'width': 800, 'height': 900}); p = small.new_page(); p.goto(C['hosts']['kofi']['access']); settle(p)
    for path in ['/', '/letters', '/letters/new', '/letters/req-1', '/materials', '/deliveries', '/programs', '/help']:
        go(p, 'kofi', path); check(f'800 px wide: {path} fits', p.evaluate('document.documentElement.scrollWidth <= innerWidth'), p.evaluate('document.documentElement.scrollWidth'))
    small.close()
    stranger = browser.new_context(); p = stranger.new_page(); p.goto(C['hosts']['main']['origin'] + '/letters'); settle(p)
    check('without the access link nothing is shown', 'Access link required' in text(p, '#app') and 'Recommendation from' not in p.content(), text(p, '#app'))
    stranger.close()


def main():
    os.makedirs(C['pictures'], exist_ok=True)
    for name in os.listdir(C['pictures']):
        if name.endswith('.png'):
            os.remove(os.path.join(C['pictures'], name))
    with sync_playwright() as pw:
        browser = pw.chromium.launch(**({'channel': 'chrome'} if C['browser'] == 'chrome' else {}))
        version = browser.version
        page = browser.new_context(viewport={'width': 1440, 'height': 900}, accept_downloads=True).new_page()
        page.on('console', lambda m: m.type == 'error' and problems.append(page.url + ' console ' + m.text))
        page.on('pageerror', lambda e: problems.append(page.url + ' page error ' + str(e)))
        page.on('requestfailed', lambda r: r.failure != 'net::ERR_ABORTED' and problems.append(r.url + ' ' + str(r.failure)))
        page.goto(C['hosts']['main']['access']); settle(page)
        ids = None
        for part in [lambda: routes(page), lambda: navigation(page), lambda: globals().__setitem__('IDS', ask(page)), lambda: change(page, IDS), lambda: remind(page), lambda: arrive(page), lambda: deliver(page), lambda: materials(page, None), lambda: incomplete(page), lambda: others(page, browser)]:
            try:
                part()
            except Exception:
                check('the test ran to its end', False, traceback.format_exc()[-900:]); print(traceback.format_exc()[-1500:])
        browser.close()
    check('no console error, page error or failed request', not problems, problems[:5])
    json.dump({'schema': 'vouchfile.gui-sequences.v1', 'browser': version, 'viewport': {'width': 1440, 'height': 900}, 'steps': steps}, open(C['pictures'] + '/sequences.json', 'w'), indent=2)
    with open(C['pictures'] + '/sequences.md', 'w') as f:
        f.write('# Ordered GUI sequences\n\nWritten by `npm run test:gui` (`tests/gui_browser.py`). Each step is a picture of the page as it stood, the action that led to it, what should be there, and what the page or the App\'s own tools (MCP, same run) showed. '
                f'Browser {version}, 1440 × 900.\n')
        for name in dict.fromkeys(s['sequence'] for s in steps):
            f.write(f'\n## {name}\n\n| Step | Picture | Action | Expected | Observed | Result |\n| ---: | --- | --- | --- | --- | --- |\n')
            for s in (s for s in steps if s['sequence'] == name):
                f.write(f"| {s['step']} | [`{s['picture']}`]({s['picture']}) | {s['action']} | {s['expected']} | {s['observed'].replace('|', '/')[:260]} | {'pass' if s['passed'] else 'FAIL'} |\n")
    failed = [c for c in checks if not c['passed']]
    json.dump({'browser': version, 'passed': len(checks) - len(failed), 'failed': len(failed), 'checks': checks}, open(C['report'], 'w'), indent=1)
    print(f'{len(checks) - len(failed)} of {len(checks)} checks passed, {len(steps)} sequence steps, browser {version}')
    sys.exit(1 if failed else 0)


main()
