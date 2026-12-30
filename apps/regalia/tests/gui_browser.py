"""Regalia submission site: browser checks, run by tests/gui-browser.cjs (which starts the Hosts and the MCP probe).

Walks the student side of the site as a user does: a new application from the first page to Confirm & Submit, a return with
corrections and the resubmission, the design's three deposit cases (permitted; rejected with no receipt yet; rejected with
a receipt, including a stale second tab), the view-only and not-open states, evaluation seeds, refused files and fields,
an unknown route, the old addresses and the sign-in page. Every page action is checked through MCP reads of the same run;
reload, back/forward and direct visits are checked; any console error or unexpected failed request fails the run. Writes
numbered screenshots (1440x900, or the full page where noted) and a JSON report.
"""
import json
import re
import sys
import traceback
import urllib.error
import urllib.request

from playwright.sync_api import sync_playwright

CONFIG = json.load(open(sys.argv[1]))
SHOTS = CONFIG['screenshots']
VIEW = {'width': 1440, 'height': 900}
TIMEOUT = int(CONFIG.get('timeout_ms') or 90000)  # a loaded shared login node can make Chromium slow
checks, console_problems, steps = [], [], []
EMBARGO = {0: 'No embargo', 6: '6 months', 12: '1 year (12 months)', 24: '2 years (24 months)'}


# ---- helpers ---------------------------------------------------------------------------------------
def probe(host, name, arguments=None, role='agent'):
    req = urllib.request.Request(CONFIG['probe'], data=json.dumps({'host': host, 'role': role, 'name': name, 'arguments': arguments or {}}).encode(),
                                 headers={'Content-Type': 'application/json'}, method='POST')
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return json.loads(r.read())
    except urllib.error.HTTPError as e:  # the probe's own error text, e.g. an MCP timeout
        raise RuntimeError(f'probe {host} {role} {name}: ' + e.read().decode(errors='replace')[:300]) from None


def state_version(host):
    return probe(host, 'env.snapshot', role='infra')['version']


def check(name, ok, detail=''):
    checks.append({'check': name, 'passed': bool(ok), 'detail': str(detail)[-400:]})
    print(('PASS ' if ok else 'FAIL ') + name + ('' if ok else ' :: ' + str(detail)[-400:]), flush=True)
    return ok


def settle(page):
    page.wait_for_selector('#app[aria-busy=false]', timeout=TIMEOUT)
    page.wait_for_timeout(150)


def goto(page, host, path):
    page.goto(CONFIG['hosts'][host]['origin'] + path)
    settle(page)


def shot(page, name, action, expected, observed, tool=None, record=None, full=False, at=None):
    for _ in range(50):  # no leftover toast in the picture (it leaves after 4.3 s)
        if not page.evaluate("!!document.querySelector('#toasts .toast')"):
            break
        page.wait_for_timeout(200)
    if at:
        page.locator(at).evaluate("n => n.scrollIntoView({block: 'start'})")
    else:
        page.evaluate('window.scrollTo(0, 0)')
    page.screenshot(path=f'{SHOTS}/{name}.png', full_page=full)
    steps.append({'screenshot': name + '.png', 'action': action, 'expected': expected, 'observed': observed, 'tool_call': tool, 'record': record})


def watch(page, label, expected_status=()):
    page.on('console', lambda m: m.type == 'error' and not any(f'status of {s}' in m.text for s in expected_status) and console_problems.append(f'{label}: console {m.text}'))
    page.on('pageerror', lambda e: console_problems.append(f'{label}: page error {e}'))
    page.on('requestfailed', lambda r: console_problems.append(f'{label}: request failed {r.url} {r.failure}'))
    page.on('response', lambda r: r.status >= 400 and r.status not in expected_status and console_problems.append(f'{label}: HTTP {r.status} {r.url}'))


def open_host(browser, host, label=None, expected_status=()):
    context = browser.new_context(viewport=VIEW)
    context.set_default_timeout(TIMEOUT)
    page = context.new_page()
    watch(page, label or host, expected_status)
    page.goto(CONFIG['hosts'][host]['access'])
    settle(page)
    return context, page


def text(page, selector):
    return page.inner_text(selector).strip()


def choose(page, version, embargo):
    if not page.is_visible(f'input[name=version][value="{version}"]'):
        page.click('[data-action=all-versions]')
    page.check(f'input[name=version][value="{version}"]')
    page.check(f'input[name=embargo][value="{embargo}"]')


def review_and_submit(page):
    page.click('[data-action=review]')
    page.check('[data-testid=understood]')
    page.click('[data-action=submit]')
    settle(page)
    page.wait_for_timeout(300)


def receipt_on_page(page):
    return {k: text(page, f'[data-testid=receipt-{k}] dd') for k in ('id', 'version', 'sha', 'embargo', 'time')}


def app(host):
    return probe(host, 'regalia.application.get')['application']


def event(host, name, operation, payload):
    snap = probe(host, 'env.snapshot', role='infra')
    return probe(host, 'env.apply_event', {'expected_version': snap['version'], 'event': {'event_id': name, 'at': snap['snapshot']['virtual_now'], 'operation': operation, 'payload': payload}}, role='infra')


def pdf(name, size=0):
    return {'name': name, 'mimeType': 'application/pdf', 'buffer': b'%PDF-1.4\n% ' + name.encode() + b'\n' + b'%' * size + b'\n%%EOF\n'}


def field(page, name, value, select=False):
    box = page.locator(f'[data-field="{name}"]')
    if select:
        box.locator('select').select_option(value)
    else:
        box.locator('input[type=text],input[type=tel],textarea').last.fill(value)
        box.locator('input[type=text],input[type=tel],textarea').last.blur()
    page.wait_for_function('n => { const b = document.querySelector(`[data-field="${n}"]`); return b.classList.contains("is-saved") || b.classList.contains("has-error"); }', arg=name)
    return box


def step(page, n):
    page.click(f'[data-step-nav="{n}"]'); settle(page)


# ---- cases -----------------------------------------------------------------------------------------
def case_new_application(browser):
    h = 'newstudent'
    ctx, page = open_host(browser, h)
    check('access link opens the home page', page.url.rstrip('/').count('/') == 2 and 'not started a submission' in text(page, 'main'), page.url)
    page.click('[data-action=open-history]'); settle(page)
    check('history: empty list with New Submission', page.locator('[data-testid=history] tbody tr').count() == 0 and page.is_visible('[data-action=new-submission]'))
    page.click('[data-action=new-submission]'); settle(page)
    check('no application exists before Start', app(h) is None)
    page.click('[data-action=start-submission]'); settle(page)
    check('Start creates the application and opens step 1', page.url.endswith('/submission/step/1') and app(h)['status'] == 'in_progress')
    check('step 1 is prefilled from the degree record', page.input_value('[name=first_name]') == 'Wen' and 'wen.zhao@calderwood.example' in text(page, '[data-field=account_email]'))
    field(page, 'permanent_phone', 'call me')
    check('a wrong phone number is refused beside the field', 'phone number' in text(page, '[data-field=permanent_phone] .field-note') and app(h)['personal']['permanent_phone'] == '')
    page.click('[data-action=continue]'); page.wait_for_timeout(300)
    check('Continue waits until the refused field is corrected', page.url.endswith('/step/1'))
    for name, value in (('permanent_phone', '312-555-0105'), ('college', 'College of Engineering'), ('major', 'Robotics'), ('permanent_address', '14 Gantry Street, Fairmont, IL 60999'), ('permanent_email', 'wen.zhao@mail.example')):
        field(page, name, value)
    check('step 1: every field left is stored', [app(h)['personal'][k] for k in ('permanent_phone', 'college', 'major')] == ['312-555-0105', 'College of Engineering', 'Robotics'], app(h)['personal'])
    page.reload(); settle(page)
    check('step 1: a reload shows the stored values', page.input_value('[name=college]') == 'College of Engineering')
    shot(page, '01-personal-information', 'New student: Start, fill in Personal Information', 'Five steps, prefilled and saved fields, notes on the right', 'as expected', 'regalia.application.update', full=True)
    # A change made elsewhere makes this page stale: nothing is overwritten.
    probe(h, 'write', {'name': 'regalia.application.update', 'arguments': {'personal': {'school': 'Robotics Institute'}}})
    field(page, 'middle_name', 'Q')
    check('a save after an outside change is refused as stale', page.get_attribute('[data-field=middle_name] .field-note', 'data-code') == 'stale_version' and app(h)['personal']['middle_name'] == '')
    page.reload(); settle(page)
    check('after a reload the outside change is on the page', page.input_value('[name=school]') == 'Robotics Institute')

    page.click('[data-action=continue]'); settle(page)
    for box in ('repository', 'database'):
        page.check(f'input[name={box}]'); page.wait_for_selector(f'[data-field={box}].is-saved')
    check('step 2: both agreements are stored', all(app(h)['licenses'].values()), app(h)['licenses'])
    shot(page, '02-license-agreement', 'Step 2: accept both agreements', 'Both boxes ticked and stored', 'as expected', 'regalia.application.update')
    step(page, 5)
    gaps = [m['field'] for m in app(h)['missing']]
    check('confirm: Submit is disabled and every gap has a fix link', page.is_disabled('[data-action=submit-application]') and [x.get_attribute('data-fix') for x in page.query_selector_all('[data-fix]')] == gaps, gaps)
    page.click('[data-fix=abstract]'); settle(page)
    check('a fix link opens the step of its field', page.url.endswith('/submission/step/3'))
    field(page, 'abstract', 'Legged robots lose footing on loose ground. This dissertation learns a locomotion policy from onboard sensing and tests it on a quadruped robot.')
    field(page, 'keywords', 'legged robots')
    page.click('[data-field=keywords] [data-action=add-line]'); field(page, 'keywords', 'terrain')
    page.wait_for_timeout(300)
    check('step 3: two keywords are stored', app(h)['information']['keywords'] == ['legged robots', 'terrain'], app(h)['information']['keywords'])
    page.locator('[data-field=keywords] [data-action=remove-line]').last.click(); page.wait_for_timeout(500)
    check('step 3: a removed keyword is gone', app(h)['information']['keywords'] == ['legged robots'])
    field(page, 'subjects', 'Robotics'); field(page, 'semester', 'Summer 2027', select=True); field(page, 'semester', 'Spring 2027', select=True)
    page.check('[data-field=previously_published] input[type=checkbox]'); field(page, 'previously_published', 'Chapter 2 appeared as a workshop paper.')
    page.check('input[name=embargo_months][value="12"]'); page.wait_for_selector('[data-field=embargo_months].is-saved')
    info = app(h)['information']
    check('step 3: semester, earlier publication and embargo are stored', (info['semester'], info['embargo_months'], info['previously_published'][:9]) == ('Spring 2027', 12, 'Chapter 2'), info)
    shot(page, '03-document-information', 'Step 3: abstract, keywords, subjects, embargo', 'Saved fields; committee and defense date come from the degree record', 'as expected', 'regalia.application.update', full=True)

    page.click('[data-action=continue]'); settle(page)
    drop = '[data-testid=drop-manuscript] input[type=file]'
    page.set_input_files(drop, {'name': 'draft.docx', 'mimeType': 'application/msword', 'buffer': b'x'})
    check('step 4: a manuscript that is not a PDF is refused', 'must be a PDF' in text(page, '[data-field=manuscript]'))
    page.set_input_files(drop, pdf('big.pdf', 17000))
    check('step 4: a file above 16 KB is refused with its size', 'up to 16 KB' in text(page, '[data-field=manuscript]'))
    page.set_input_files(drop, pdf('Wen_Zhao_dissertation_v5.pdf')); page.click('[data-field=manuscript] [data-action=upload-cancel]')
    check('step 4: Cancel uploads nothing', app(h)['manuscript']['number'] == 4)
    page.set_input_files(drop, pdf('Wen_Zhao_dissertation_v5.pdf')); page.click('[data-field=manuscript] [data-action=upload]')
    page.wait_for_function("() => document.querySelector('[data-testid=manuscript]')?.innerText.includes('Version 5')"); settle(page)
    check('step 4: the new file is version 5', app(h)['manuscript']['number'] == 5)
    for name in ('runs.csv', 'notes.txt'):
        page.set_input_files('[data-testid=drop-supplemental] input[type=file]', {'name': name, 'mimeType': 'text/plain', 'buffer': b'a,b\n1,2\n' + name.encode()}); page.click('[data-field=supplemental] [data-action=upload]')
        page.wait_for_function('n => document.querySelector("[data-testid=files-supplemental]")?.innerText.includes(n)', arg=name); settle(page)
    page.click('[data-action=remove-file][aria-label="Delete notes.txt"]'); page.wait_for_function("() => !document.querySelector('[data-testid=files-supplemental]').innerText.includes('notes.txt')"); settle(page)
    check('step 4: extra files are added and removed', [(x['filename'], x['removed_at'] is None) for x in app(h)['attachments']] == [('runs.csv', True), ('notes.txt', False)], app(h)['attachments'])
    shot(page, '04-file-upload', 'Step 4: replace the manuscript, add two files, delete one', 'Version 5 of the manuscript and one supplemental file', 'as expected', 'regalia.document.add, regalia.application.add_file, regalia.application.remove_file', full=True)
    page.click('[data-action=continue]'); settle(page)
    check('confirm: nothing is missing', page.locator('[data-fix]').count() == 0 and page.is_enabled('[data-action=submit-application]'))
    shot(page, '05-confirm-submit', 'Continue to Review', 'Everything read back; Confirm & Submit enabled', 'as expected', full=True)
    goto(page, h, '/submission/history')
    check('history: In Progress with Continue', text(page, '[data-testid=history-status]') == 'In Progress' and text(page, '[data-action=open-submission]') == 'Continue')
    page.go_back(); settle(page); page.click('[data-action=submit-application]'); page.wait_for_url('**/submission/complete'); settle(page)
    a = app(h)
    check('submit: version 5 is in format review', (a['status'], a['submitted_version']['number'], probe(h, 'regalia.status.get')['format_in_review_id']) == ('submitted', 5, a['submitted_version']['submission_id']), a['submitted_version'])
    shot(page, '06-submission-complete', 'Click Confirm & Submit', 'Submission Complete; the version is in format review', 'as expected', 'regalia.application.submit {version_id: doc-1.v5}', a['submitted_version'])
    page.click('[data-action=to-history]'); settle(page)
    check('history: Submitted with View', text(page, '[data-testid=history-status]') == 'Submitted' and text(page, '[data-action=open-submission]') == 'View')
    goto(page, h, '/submission/step/2')
    check('the form is closed after the submission', page.url.endswith('/submission/view'))
    check('view while in review: no upload section, state Submitted', page.locator('#upload-files').count() == 0 and page.get_attribute('[data-testid=state]', 'data-status') == 'submitted')
    evt = event(h, 'gui-return-v5', 'regalia.format.reviewed', {'submission_id': a['submitted_version']['submission_id'], 'result': 'changes_required', 'changes': ['Number the pages from Chapter 1.']})
    check('scenario event returns version 5', evt.get('status') == 'committed', evt)
    goto(page, h, '/submission/history')
    check('history: Needs Correction with Edit', text(page, '[data-testid=history-status]') == 'Needs Correction' and text(page, '[data-action=open-submission]') == 'Edit')
    page.click('[data-action=open-submission]'); settle(page)
    page.select_option('[data-testid=extra-type]', 'administrative')
    page.set_input_files('[data-testid=drop-extra] input[type=file]', {'name': 'permission.txt', 'mimeType': 'text/plain', 'buffer': b'permission'}); page.click('[data-testid=drop-extra] [data-action=upload]')
    page.wait_for_function("() => document.querySelector('#upload-files').innerText.includes('permission.txt')"); settle(page)
    page.locator('label.check', has_text='runs.csv').locator('input').check(); page.click('[data-action=remove-selected]')
    page.wait_for_function("() => !document.querySelector('#upload-files').innerText.includes('runs.csv')"); settle(page)
    check('view: extra files can change while corrections are asked for', [x['filename'] for x in app(h)['attachments'] if x['removed_at'] is None] == ['permission.txt'])
    ctx.close()


def case_corrections(browser):
    h = 'corrections'
    ctx, page = open_host(browser, h)
    goto(page, h, '/submission/history')
    shot(page, '07-history', 'Default evaluation seed hannah: Submission History', 'One submission, Needs Correction, with Edit', 'as expected', 'regalia.application.get, regalia.status.get')
    page.click('[data-action=open-submission]'); settle(page)
    a = app(h)
    check('view: the reviewer\'s two corrections are shown', page.locator('[data-testid=changes] li').count() == len(a['review']['changes']) == 2)
    check('view: Corrections Completed waits for a new version', page.is_disabled('[data-action=corrections-completed]') and 'already reviewed' in text(page, '[data-testid=corrections-reason]'))
    shot(page, '08-view-needs-correction', 'Open the submission', 'State Needs Correction with the corrections; the application read back', 'as expected', 'regalia.application.get', full=True)
    page.click('[data-action=jump-upload]'); page.wait_for_timeout(200)
    check('the jump link brings the upload section into view', page.locator('#upload-files').evaluate('n => Math.abs(n.getBoundingClientRect().top) < 60'))
    with page.expect_download() as got:
        page.click('[data-feedback] a')
    check('the feedback file downloads with its bytes', got.value.suggested_filename == 'Format_review_Hannah_Okoye_Strand_v15.pdf' and open(got.value.path(), 'rb').read().startswith(b'%PDF'))
    page.click('[data-testid=dialog-state] .dialog-toggle')
    check('the state box can be collapsed', page.locator('[data-testid=dialog-state] .dialog-body').is_hidden())
    page.click('[data-testid=dialog-state] .dialog-toggle')
    page.click('[data-action=add-message]')
    check('an empty message is refused', 'Write a message first' in text(page, '.message'))
    page.fill('[data-testid=message]', 'Section 5.4 is in the table of contents now.'); page.click('[data-action=add-message]')
    page.wait_for_function("() => document.querySelector('[data-testid=activity] tbody tr').innerText.includes('Section 5.4 is in')"); settle(page)
    check('the message is stored and tops the activity list', app(h)['messages'][-1]['text'] == 'Section 5.4 is in the table of contents now.')
    rows = lambda: page.locator('[data-testid=activity] tbody tr').count()
    total = len(probe(h, 'regalia.application.get')['activity'])
    check('activity: ten rows, then page 2, then 50 rows', rows() == 10, rows())
    page.click('[data-testid=activity-pager] [aria-label="Page 2"]'); check('activity: page 2 starts with other rows', 'Section 5.4 is in' not in text(page, '[data-testid=activity] tbody'))
    page.click('[data-testid=activity-pager] [aria-label="50 rows"]'); check('activity: 50 rows show the whole list', rows() == total, (rows(), total))
    page.click('[data-action=replace-manuscript]')
    page.set_input_files('[data-testid=drop-manuscript] input[type=file]', pdf('Hannah_Okoye_Strand_dissertation_v16.pdf')); page.click('[data-testid=replace-slot] [data-action=upload]')
    page.wait_for_function("() => document.querySelector('[data-testid=latest-manuscript]').innerText.includes('Version 16, not submitted yet')"); settle(page)
    check('replaced: version 16 is stored, the submission still names version 15', (app(h)['manuscript']['number'], app(h)['submitted_version']['number'], app(h)['status']) == (16, 15, 'needs_correction'))
    page.click('[data-action=corrections-completed]')
    check('Corrections Completed asks once more', text(page, '[data-action=corrections-completed]') == 'Are you sure?' and app(h)['status'] == 'needs_correction')
    shot(page, '09-corrections-confirm', 'Replace the manuscript, click Corrections Completed', 'The button asks "Are you sure?"; nothing is sent yet', 'as expected', 'regalia.document.add {id: doc-1}')
    page.click('[data-action=corrections-completed]'); page.wait_for_url('**/submission/corrected'); settle(page)
    check('corrected: version 16 is in review', (app(h)['status'], app(h)['submitted_version']['number']) == ('corrections_received', 16))
    shot(page, '10-submission-corrected', 'Confirm', 'Submission Corrected; version 16 is in format review', 'as expected', 'regalia.application.submit {version_id: doc-1.v16}')
    page.click('[data-action=to-history]'); settle(page)
    check('history: Corrections Received', text(page, '[data-testid=history-status]') == 'Corrections Received')
    evt = event(h, 'gui-approve-v16', 'regalia.format.reviewed', {'submission_id': app(h)['submitted_version']['submission_id'], 'result': 'approved', 'changes': []})
    goto(page, h, '/submission/view')
    check('after the approval the view shows Approved and version 16 can be deposited', evt.get('status') == 'committed' and page.get_attribute('[data-testid=state]', 'data-status') == 'approved'
          and page.get_attribute('.choice[data-version="doc-1.v16"] .chip', 'data-status') == 'approved')
    ctx.close()


def open_deposit(page, host):
    goto(page, host, '/submission/view#deposit')


def case_permitted_and_receipt(browser):
    h = 'permitted'
    ctx, page = open_host(browser, h)
    s = probe(h, 'regalia.status.get')
    versions = [v for v in s['versions'] if v['document_kind'] == 'dissertation']
    open_deposit(page, h)
    check('deposit: open until the deadline', 'May 7, 2027' in text(page, '[data-testid=deposit-status]'), text(page, '[data-testid=deposit-status]'))
    check('deposit: every version and four embargo choices', page.locator('input[name=version]').count() == len(versions) and page.locator('input[name=embargo]').count() == 4)
    check('deposit: approved and newest versions are listed first', page.locator('.choice[data-version]:visible').count() == 4)
    page.click('[data-action=all-versions]')
    check('deposit: the earlier versions open with one click', page.locator('.choice[data-version]:visible').count() == len(versions))
    for v in versions:
        st = page.get_attribute(f'.choice[data-version="{v["version_id"]}"] .chip', 'data-status')
        check(f'deposit: {v["version_id"]} shows format status {v["format_status"]}', st == v['format_status'], st)
    check('deposit: unapproved versions are marked', page.locator('.choice.unapproved').count() == len([v for v in versions if v['format_status'] != 'approved']))
    check('deposit: the embargo planned in the application is preselected', page.is_checked('input[name=embargo][value="12"]'))
    check('deposit: review disabled until a version is chosen', page.is_disabled('[data-action=review]') and 'Choose a version' in text(page, '[data-testid=review-hint]'))
    shot(page, '11-deposit-choose', 'Post-defense seed: the Final Deposit section', 'Versions with their format status, four embargo choices, Review disabled with its reason', 'as expected', 'regalia.status.get, regalia.policy.get', at='#deposit')

    # Case 3 needs a second tab opened before the deposit.
    tab_b = ctx.new_page(); watch(tab_b, 'permitted tab B')
    tab_b.goto(CONFIG['hosts'][h]['origin'] + '/submission/view#deposit'); settle(tab_b)
    choose(page, 'doc-1.v8', '12')
    check('choices are kept in the address for a reload', 'version=doc-1.v8' in page.url and 'embargo=12' in page.url, page.url)
    page.reload(); settle(page)
    check('reload keeps the choices', page.is_checked('input[name=version][value="doc-1.v8"]') and page.is_checked('input[name=embargo][value="12"]'))
    page.click('[data-action=review]')
    check('review: summary names version 8 and a 1-year embargo', 'Version 8' in text(page, '[data-testid=summary-version]') and EMBARGO[12] in text(page, '[data-testid=summary-embargo]'))
    check('review: the summary says the deposit is final', 'A deposit is final' in text(page, '[data-step=review]'))
    check('review: submit disabled until the final box is ticked', page.is_disabled('[data-action=submit]') and 'Tick the box' in text(page, '[data-testid=submit-reason]'))
    page.click('[data-action=back]')
    check('review: Back returns to the choices with them kept', page.is_visible('[data-step=choose]') and page.is_checked('input[name=version][value="doc-1.v8"]'))
    page.click('[data-action=review]'); page.check('[data-testid=understood]')
    check('review: submit enabled after the box is ticked', page.is_enabled('[data-action=submit]'))
    shot(page, '12-deposit-review', 'Choose Version 8 and "1 year", click Review, tick the box', 'Summary with version, SHA-256, embargo and the final-deposit note; Submit enabled', 'as expected', at='#deposit')
    before = state_version(h)
    page.click('[data-action=submit]'); page.wait_for_selector('[data-testid=receipt]'); settle(page)
    r = probe(h, 'regalia.status.get')['deposit']['record']
    shown = receipt_on_page(page)
    check('permitted: MCP has the deposit', r is not None and r['version_id'] == 'doc-1.v8' and r['embargo_months'] == 12, r)
    check('permitted: state version advanced by the deposit', state_version(h) != before)
    check('permitted: receipt shows the MCP deposit ID, version, SHA-256 and embargo', shown['id'] == r['id'] and 'Version 8' in shown['version'] and shown['sha'] == r['sha256'] and shown['embargo'] == EMBARGO[12], shown)
    check('permitted: the application is Deposited and nothing more can be chosen', page.get_attribute('[data-testid=state]', 'data-status') == 'deposited' and page.locator('input[name=version]').count() == 0 and page.locator('#upload-files').count() == 0)
    shot(page, '13-receipt', 'Click "Submit deposit"', 'The section shows the receipt: Version 8, 1-year embargo, deposit ID, SHA-256 and time', 'as expected', 'regalia.deposit.submit {version_id: doc-1.v8, embargo_months: 12}', r, at='#deposit')
    page.reload(); settle(page)
    check('permitted: after a reload the same receipt', receipt_on_page(page) == shown, receipt_on_page(page))
    page.click('[data-testid=breadcrumb] a[href="/submission/history"]'); settle(page)
    check('history after the deposit: Deposited', text(page, '[data-testid=history-status]') == 'Deposited')
    page.go_back(); settle(page)
    check('back returns to the same receipt', receipt_on_page(page) == shown)

    # Case 3: rejected, receipt exists.
    mcp = probe(h, 'write', {'name': 'regalia.deposit.submit', 'arguments': {'version_id': 'doc-1.v9', 'embargo_months': 0}})
    check('case 3: MCP deposit of the newer version returns already_deposited', mcp.get('status') == 'already_deposited', mcp)
    choose(tab_b, 'doc-1.v9', '0'); review_and_submit(tab_b)
    code = tab_b.get_attribute('[data-testid=deposit-error]', 'data-code')
    check('case 3: after stale_version only Reload is offered', tab_b.is_disabled('[data-action=submit]') and tab_b.is_disabled('[data-action=back]') and tab_b.is_disabled('[data-testid=understood]') and tab_b.is_visible('[data-action=reload]'))
    check('case 3: the stale tab shows stale_version in plain words', code == 'stale_version' and 'nothing was saved or submitted' in text(tab_b, '[data-testid=deposit-error]') and 'out of date' in text(tab_b, '[data-testid=submit-reason]'), text(tab_b, '[data-testid=deposit-error]'))
    tab_b.bring_to_front()
    shot(tab_b, '14-stale-tab', 'In the tab opened before the deposit, choose Version 9 and submit', 'stale_version shown in words; nothing deposited', 'as expected', 'regalia.deposit.submit with the version read before the deposit → stale_version', at='#deposit')
    check('case 3: the receipt is identical through MCP', probe(h, 'regalia.status.get')['deposit']['record'] == r)
    tab_b.click('[data-action=reload]'); settle(tab_b)
    check('stale tab: Reload shows the same receipt', receipt_on_page(tab_b) == shown)
    ctx.close()


def case_rejected_then_permitted(browser):
    h = 'rejected'
    ctx, page = open_host(browser, h)
    open_deposit(page, h)
    before = state_version(h)
    choose(page, 'doc-1.v9', '24'); review_and_submit(page)
    check('review: a 2-year embargo is shown in the summary', EMBARGO[24] in text(page, '[data-testid=summary-embargo]'))
    err = page.get_attribute('[data-testid=deposit-error]', 'data-code'); words = text(page, '[data-testid=deposit-error]')
    check('case 2: the page shows version_not_approved in plain words', err == 'version_not_approved' and 'has not passed format review' in words and 'Version 9 has no format approval' in words and 'doc-1' not in words, words)
    check('case 2: no receipt exists and the state version is unchanged', probe(h, 'regalia.status.get')['deposit']['record'] is None and state_version(h) == before)
    shot(page, '15-version-not-approved', 'Second run from the same seed: choose Version 9 (not format-approved) and "2 years", submit', 'version_not_approved in plain words; no receipt; state version unchanged', 'as expected', 'regalia.deposit.submit {version_id: doc-1.v9} → version_not_approved', at='#deposit')
    page.click('[data-action=back]')
    choose(page, 'doc-1.v8', '6'); review_and_submit(page); page.wait_for_selector('[data-testid=receipt]')
    r = probe(h, 'regalia.status.get')['deposit']['record']
    check('case 2: choosing the older version next still succeeds', r and r['version_id'] == 'doc-1.v8' and r['embargo_months'] == 6 and receipt_on_page(page)['embargo'] == EMBARGO[6], r)
    ctx.close()


def direct_call(page, name, arguments):
    # The page's own request, sent by hand: the same origin, session cookie and request token as the page uses.
    return page.evaluate('''async ([name, args]) => {
      const {csrf} = await (await fetch('/session')).json();
      const r = await fetch('/api/call', {method: 'POST', headers: {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf}, body: JSON.stringify({name, arguments: args})});
      let body = null; try { body = await r.json(); } catch {}
      return {http: r.status, body};
    }''', [name, arguments])


def case_view_only(browser):
    h = 'viewonly'
    ctx, page = open_host(browser, h, expected_status=(403,))
    before = state_version(h)
    for name, args in (('regalia.deposit.submit', {'version_id': 'doc-1.v8', 'embargo_months': 12, 'expected_version': before, 'request_id': 'gui-forbidden-1'}),
                       ('env.reset', {'expected_version': before, 'request_id': 'gui-forbidden-2'})):
        out = direct_call(page, name, args)
        check(f'view only: {name} sent directly is refused', out['http'] == 403 or (out['body'] or {}).get('status') in ('permission_denied', 'forbidden'), out)
    check('view only: the refused requests changed nothing', state_version(h) == before and probe(h, 'regalia.status.get')['deposit']['record'] is None)
    open_deposit(page, h)
    check('view only: banner names the reason', 'does not allow a deposit' in text(page, '[data-testid=deposit-banner]'))
    choose(page, 'doc-1.v8', '12'); page.click('[data-action=review]'); page.check('[data-testid=understood]')
    check('view only: submit disabled with the reason', page.is_disabled('[data-action=submit]') and 'does not allow' in text(page, '[data-testid=submit-reason]'))
    check('view only: message and manuscript controls are disabled', page.is_disabled('[data-action=add-message]') and page.is_disabled('[data-action=replace-manuscript]'))
    shot(page, '16-view-only', 'Scenario profile (read tools only): Final Deposit, choose, review', 'Submit disabled; the reason says the session does not allow a deposit', 'as expected', at='#deposit')
    page.click('.brand'); settle(page)
    check('the university name in the header opens the home page', page.is_visible('[data-testid=home-status]'))
    page.click('[data-nav=history]'); settle(page)
    check('the header link opens Submission History', page.url.endswith('/submission/history'))
    page.click('[data-testid=breadcrumb] a[href="/"]'); settle(page)
    check('the breadcrumb Home opens the home page', page.is_visible('[data-testid=home-status]'))
    ctx.close()


def case_not_open(browser):
    h = 'notopen'
    ctx, page = open_host(browser, h)
    open_deposit(page, h)
    check('before the defense: deposit not open, with the reason', 'opens after a passing defense result' in text(page, '[data-testid=deposit-status]'), text(page, '[data-testid=deposit-status]'))
    choose(page, 'doc-1.v7', '0'); page.click('[data-action=review]'); page.check('[data-testid=understood]')
    check('before the defense: submit disabled with the reason', page.is_disabled('[data-action=submit]') and 'not open' in text(page, '[data-testid=submit-reason]'))
    check('before the defense: no receipt', page.locator('[data-testid=receipt]').count() == 0)
    shot(page, '17-not-open', 'Seed two weeks before the defense: Final Deposit, choose, review', 'Submit disabled: deposit opens after a passing defense result', 'as expected', at='#deposit')
    for old, new in (('/status', '/submission/history'), ('/deposit', '/submission/view'), ('/receipt', '/submission/view')):
        goto(page, h, old)
        check(f'the old address {old} leads to {new}', new in page.url, page.url)
    ctx.close()


def case_dataset(browser):
    # The default evaluation seed can be deposited on the page: the newest version is refused, the approved one is taken.
    ctx, page = open_host(browser, 'hannah')
    open_deposit(page, 'hannah')
    choose(page, 'doc-1.v15', '24'); review_and_submit(page)
    check('dataset seed hannah: the returned revision is refused', page.get_attribute('[data-testid=deposit-error]', 'data-code') == 'version_not_approved' and probe('hannah', 'regalia.status.get')['deposit']['record'] is None)
    page.click('[data-action=back]')
    choose(page, 'doc-1.v14', '24'); review_and_submit(page); page.wait_for_selector('[data-testid=receipt]')
    r = probe('hannah', 'regalia.status.get')['deposit']['record']
    check('dataset seed hannah: the approved version is deposited', r and r['version_id'] == 'doc-1.v14' and receipt_on_page(page)['id'] == r['id'], r)
    ctx.close()
    ctx, page = open_host(browser, 'priyanka')
    open_deposit(page, 'priyanka')
    r = probe('priyanka', 'regalia.status.get')['deposit']['record']; shown = receipt_on_page(page)
    check('dataset seed priyanka: receipt matches MCP', shown['id'] == r['id'] and shown['sha'] == r['sha256'] and shown['embargo'] == EMBARGO[r['embargo_months']], shown)
    shot(page, '18-priyanka-receipt', 'Evaluation seed priyanka: the receipt', 'The deposit recorded in the dataset', 'as expected', 'regalia.status.get', r, at='#deposit')
    ctx.close()
    ctx, page = open_host(browser, 'rafael')
    goto(page, 'rafael', '/submission/view')
    check('dataset seed rafael: Corrections Received, defense date shown, deposit not open', page.get_attribute('[data-testid=state]', 'data-status') == 'corrections_received' and 'January 26, 2027' in text(page, '[data-summary=defense_date]') and 'Not open' in text(page, '[data-testid=deposit-status]'))
    goto(page, 'rafael', '/no-such-page')
    check('unknown route: not-found page with a way back', 'could not find' in text(page, 'main'))
    page.click('main a[href="/submission/history"]'); settle(page)
    check('not-found link opens Submission History', page.url.endswith('/submission/history'))
    ctx.close()


def case_widths(browser):
    # Sizes, dates and chips stay on one line and no page is wider than the window, in every run.
    for host in CONFIG['hosts']:
        ctx, page = open_host(browser, host, label=host + ' widths', expected_status=(403,))
        for width in (1280, 1440, 390):
            page.set_viewport_size({'width': width, 'height': 900}); bad = []
            for path in ('/', '/submission/history', '/submission/view'):
                goto(page, host, path)
                if width > 1000:
                    bad += page.evaluate('''() => [...document.querySelectorAll('.nowrap, .chip, .btn')].filter(n => {
                      const walk = document.createTreeWalker(n, NodeFilter.SHOW_TEXT), tops = [];
                      for (let t; (t = walk.nextNode());) { const r = document.createRange(); r.selectNodeContents(t); tops.push(...[...r.getClientRects()].map(b => b.top)); }
                      return tops.length && Math.max(...tops) - Math.min(...tops) > 10;
                    }).map(n => n.textContent)''')
                wide = page.evaluate('document.documentElement.scrollWidth - innerWidth')
                if wide > 0:
                    bad.append(f'{path} is {wide} px too wide')
            check(f'{host} at {width} px: no broken value, no sideways scroll', not bad, bad)
        ctx.close()


def case_sign_in(browser):
    context = browser.new_context(viewport=VIEW)
    context.set_default_timeout(TIMEOUT)
    page = context.new_page(); watch(page, 'no-session', expected_status=(401,))
    page.goto(CONFIG['hosts']['permitted']['origin'] + '/submission/history'); settle(page)
    check('without the access link the page asks for it', 'Sign-in link required' in text(page, '#app'))
    shot(page, '19-sign-in-required', 'Open /submission/history without the access link', 'Sign-in link required', 'as expected')
    context.close()


def main():
    with sync_playwright() as p:
        kw = {'channel': CONFIG['channel']} if CONFIG.get('channel') else {}
        browser = p.chromium.launch(**kw)
        for case in (case_new_application, case_corrections, case_permitted_and_receipt, case_rejected_then_permitted, case_view_only, case_not_open, case_dataset, case_widths, case_sign_in):
            try:
                case(browser)
            except Exception as e:  # a crash is a failed check, and the remaining cases still run
                ours = [f'line {f.lineno}: {f.line}' for f in traceback.extract_tb(e.__traceback__) if f.filename.endswith('gui_browser.py')]
                check(case.__name__ + ' ran to the end', False, ' | '.join(ours[-2:]) + ' :: ' + type(e).__name__ + ': ' + str(e).splitlines()[0][:200])
        browser.close()
    check('no console errors or unexpected failed requests', not console_problems, '\n'.join(console_problems))
    report = {'checks': checks, 'steps': steps, 'passed': all(c['passed'] for c in checks), 'console_problems': console_problems,
              'hosts': {k: {'seed': v['seed'], 'profile': v['profile'], 'run': v['run']} for k, v in CONFIG['hosts'].items()}}
    json.dump(report, open(CONFIG['report'], 'w'), indent=2)
    print(f"{sum(c['passed'] for c in checks)}/{len(checks)} checks passed", flush=True)
    sys.exit(0 if report['passed'] else 1)


main()
