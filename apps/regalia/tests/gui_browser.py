"""Regalia deposit pages: browser checks, run by tests/gui-browser.cjs (which starts the Hosts and the MCP probe).

Runs the design's three cases (permitted; rejected with no receipt yet; rejected with a receipt, including a stale
second tab), the view-only and not-open states, two evaluation seeds, an unknown route and the sign-in page. Every
page action is checked through MCP reads of the same run; reload, back/forward and direct visits are checked; any
console error or unexpected failed request fails the run. Writes numbered screenshots (1440x900) and a JSON report.
"""
import json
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


def shot(page, name, action, expected, observed, tool=None, record=None):
    for _ in range(50):  # no leftover toast in the picture (it leaves after 4.3 s)
        if not page.evaluate("!!document.querySelector('#toasts .toast')"):
            break
        page.wait_for_timeout(200)
    page.evaluate('window.scrollTo(0, 0)')
    page.screenshot(path=f'{SHOTS}/{name}.png')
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



# ---- cases -----------------------------------------------------------------------------------------
def case_permitted_and_receipt(browser):
    h = 'permitted'
    ctx, page = open_host(browser, h)
    check('access link opens the status view', page.url.endswith('/status'), page.url)
    s = probe(h, 'regalia.status.get')
    versions = [v for v in s['versions'] if v['document_kind'] == 'dissertation']
    check('status: defense result as recorded', 'Passed with revisions' in text(page, '[data-testid=defense-result]'), text(page, '[data-testid=defense]'))
    check('status: deposit deadline shown', 'May 7, 2027' in text(page, '[data-testid=deposit-deadline]'), text(page, '[data-testid=deposit-deadline]'))
    rows = page.locator('[data-testid=versions] tbody tr')
    check('status: every dissertation version listed', rows.count() == len(versions), f'{rows.count()} vs {len(versions)}')
    for v in versions:
        st = page.get_attribute(f'tr[data-version="{v["version_id"]}"] .chip', 'data-status')
        check(f'status: {v["version_id"]} shows format status {v["format_status"]}', st == v['format_status'], st)
    check('status: v8 approval date shown', 'Approved Apr 2, 2027' in text(page, 'tr[data-version="doc-1.v8"]'), text(page, 'tr[data-version="doc-1.v8"]'))
    shot(page, '01-status', 'Open the access link (post-defense seed)', 'Defense passed with revisions; deposit open until May 7, 2027 5:00 PM; v8 format-approved, v9 not submitted',
         'as expected', 'regalia.status.get, regalia.documents.list, regalia.submissions.list', {'defense_result': s['defense_result'], 'deposit_deadline': s['deposit']['deadline']})

    page.click('[data-action=open-deposit]'); settle(page)
    check('status → deposit link', page.url.endswith('/deposit'), page.url)
    check('deposit: nine version choices and four embargo choices',
          page.locator('input[name=version]').count() == len(versions) and page.locator('input[name=embargo]').count() == 4)
    check('deposit: unapproved versions are marked', page.locator('.choice.unapproved').count() == len([v for v in versions if v['format_status'] != 'approved']))
    check('deposit: review disabled until both choices', page.is_disabled('[data-action=review]') and 'Choose a version' in text(page, '[data-testid=review-hint]'))
    shot(page, '02-deposit-choose', 'Click "Start your deposit"', 'Versions with their format status, four embargo choices, Review disabled with its reason', 'as expected',
         'regalia.status.get, regalia.documents.list, regalia.submissions.list, regalia.policy.get')

    # Case 3 needs a second tab opened on the deposit view before the deposit.
    tab_b = ctx.new_page(); watch(tab_b, 'permitted tab B')
    tab_b.goto(CONFIG['hosts'][h]['origin'] + '/deposit'); settle(tab_b)
    check('second tab opened on the deposit view before the deposit', tab_b.is_enabled('input[name=version][value="doc-1.v9"]'))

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
    shot(page, '03-deposit-review', 'Choose Version 8 and "1 year", click Review, tick the box', 'Summary with version, SHA-256, embargo and the final-deposit note; Submit enabled',
         'as expected')
    before = state_version(h)
    page.click('[data-action=submit]'); settle(page); page.wait_for_timeout(300)
    check('permitted: submit leads to the receipt', page.url.endswith('/receipt'), page.url)
    r = probe(h, 'regalia.status.get')['deposit']['record']
    shown = receipt_on_page(page)
    check('permitted: MCP has the deposit', r is not None and r['version_id'] == 'doc-1.v8' and r['embargo_months'] == 12, r)
    check('permitted: state version advanced by the deposit', state_version(h) != before)
    check('permitted: receipt shows the MCP deposit ID, version, SHA-256 and embargo',
          r and shown['id'] == r['id'] and 'Version 8' in shown['version'] and shown['sha'] == r['sha256'] and shown['embargo'] == EMBARGO[12], shown)
    shot(page, '04-receipt', 'Click "Submit deposit"', 'Receipt names Version 8 and a 1-year embargo, with the deposit ID, SHA-256 and time', 'as expected',
         'regalia.deposit.submit {version_id: doc-1.v8, embargo_months: 12}', r)
    page.reload(); settle(page)
    check('permitted: after a reload the same receipt', receipt_on_page(page) == shown, receipt_on_page(page))
    page.go_back(); settle(page)
    check('back from the receipt returns to status', page.url.endswith('/status'), page.url)
    check('status after deposit: deposit marked and receipt link shown', page.is_visible('[data-action=open-receipt]') and 'Deposited' in text(page, '[data-testid=deposit-status]'))
    check('status after deposit: v8 row marked Deposited', 'Deposited' in text(page, 'tr[data-version="doc-1.v8"]'))
    page.go_forward(); settle(page)
    check('forward returns to the same receipt', page.url.endswith('/receipt') and receipt_on_page(page) == shown)
    page.click('[data-nav=deposit]'); settle(page)
    check('deposit after deposit: banner and submit disabled with the reason',
          'already deposited' in text(page, '[data-testid=deposit-banner]').lower() or 'was deposited' in text(page, '[data-testid=deposit-banner]'))
    choose(page, 'doc-1.v9', '0'); page.click('[data-action=review]'); page.check('[data-testid=understood]')
    check('deposit after deposit: submit stays disabled', page.is_disabled('[data-action=submit]') and 'already deposited' in text(page, '[data-testid=submit-reason]'),
          text(page, '[data-testid=submit-reason]'))
    shot(page, '05-deposit-after-deposit', 'Open the Deposit step again after depositing', 'Banner links the receipt; Submit disabled: already deposited', 'as expected')
    page.click('[data-testid=deposit-banner] a[href="/receipt"]'); settle(page)
    check('deposit banner link "View your receipt" opens the same receipt', page.url.endswith('/receipt') and receipt_on_page(page) == shown)

    # Case 3: rejected, receipt exists.
    mcp = probe(h, 'write', {'name': 'regalia.deposit.submit', 'arguments': {'version_id': 'doc-1.v9', 'embargo_months': 0}})
    check('case 3: MCP deposit of the newer version returns already_deposited', mcp.get('status') == 'already_deposited', mcp)
    choose(tab_b, 'doc-1.v9', '0'); review_and_submit(tab_b)
    code = tab_b.get_attribute('[data-testid=deposit-error]', 'data-code')
    check('case 3: after stale_version only Reload is offered: Submit, Back and the box are disabled, the error stays',
          tab_b.is_disabled('[data-action=submit]') and tab_b.is_disabled('[data-action=back]') and tab_b.is_disabled('[data-testid=understood]')
          and tab_b.is_visible('[data-testid=deposit-error]') and tab_b.is_visible('[data-action=reload]'))
    check('case 3: the disabled Submit gives its reason', 'out of date' in text(tab_b, '[data-testid=submit-reason]'), text(tab_b, '[data-testid=submit-reason]'))
    check('case 3: the stale tab shows stale_version in plain words', code == 'stale_version' and 'nothing was deposited' in text(tab_b, '[data-testid=deposit-error]'),
          text(tab_b, '[data-testid=deposit-error]'))
    tab_b.bring_to_front()
    shot(tab_b, '06-stale-tab', 'In the tab opened before the deposit, choose Version 9 and submit', 'stale_version shown in words; nothing deposited', 'as expected',
         'regalia.deposit.submit with the version read before the deposit → stale_version')
    r2 = probe(h, 'regalia.status.get')['deposit']['record']
    check('case 3: the receipt is identical through MCP', r2 == r, r2)
    page.bring_to_front(); page.click('[data-nav=receipt]'); settle(page)
    check('case 3: the receipt is identical on the page', receipt_on_page(page) == shown)
    tab_b.click('[data-action=reload]'); settle(tab_b)
    check('stale tab: Reload shows the deposit as done', 'deposited' in text(tab_b, '[data-testid=deposit-banner]').lower())
    ctx.close()


def case_rejected_then_permitted(browser):
    h = 'rejected'
    ctx, page = open_host(browser, h)
    goto(page, h, '/deposit')
    before = state_version(h)
    choose(page, 'doc-1.v9', '24'); review_and_submit(page)
    check('review: a 2-year embargo is shown in the summary', EMBARGO[24] in text(page, '[data-testid=summary-embargo]'))
    err = page.get_attribute('[data-testid=deposit-error]', 'data-code')
    check('case 2: the page shows version_not_approved in plain words', err == 'version_not_approved' and 'has not passed format review' in text(page, '[data-testid=deposit-error]'),
          text(page, '[data-testid=deposit-error]'))
    check('case 2: the message names the version once, in words', 'Version 9 has no format approval' in text(page, '[data-testid=deposit-error]') and 'doc-1' not in text(page, '[data-testid=deposit-error]'))
    check('case 2: no receipt exists', probe(h, 'regalia.status.get')['deposit']['record'] is None)
    check('case 2: the App state version is unchanged', state_version(h) == before)
    shot(page, '07-version-not-approved', 'Second run from the same seed: choose Version 9 (not format-approved) and "2 years", submit',
         'version_not_approved in plain words; no receipt; state version unchanged', 'as expected', 'regalia.deposit.submit {version_id: doc-1.v9} → version_not_approved')
    page.click('[data-action=back]')
    choose(page, 'doc-1.v8', '6'); review_and_submit(page)
    r = probe(h, 'regalia.status.get')['deposit']['record']
    check('case 2: choosing the older version next still succeeds', page.url.endswith('/receipt') and r and r['version_id'] == 'doc-1.v8' and r['embargo_months'] == 6, r)
    check('case 2: the receipt shows the 6-month embargo', receipt_on_page(page)['embargo'] == EMBARGO[6], receipt_on_page(page))
    # Shared state: a change made outside the page (an MCP write and a scenario event) shows after a refresh.
    goto(page, h, '/status')
    check('before the outside change: Version 9 has no format review', page.get_attribute('tr[data-version="doc-1.v9"] .chip', 'data-status') != 'approved')
    sub = probe(h, 'write', {'name': 'regalia.format.submit', 'arguments': {'version_id': 'doc-1.v9'}})
    check('outside change: MCP format.submit of Version 9 committed', sub.get('status') == 'committed', sub)
    sid = sub['submission']['id']; snap = probe(h, 'env.snapshot', role='infra')
    evt = probe(h, 'env.apply_event', {'expected_version': snap['version'], 'event': {'event_id': 'gui-format-v9', 'at': snap['snapshot']['virtual_now'],
          'operation': 'regalia.format.reviewed', 'payload': {'submission_id': sid, 'result': 'approved', 'changes': []}}}, role='infra')
    check('outside change: scenario event format.reviewed approved Version 9', evt.get('status') == 'committed', evt)
    page.reload(); settle(page)
    check('after a refresh the status view shows Version 9 approved', page.get_attribute('tr[data-version="doc-1.v9"] .chip', 'data-status') == 'approved',
          text(page, 'tr[data-version="doc-1.v9"]'))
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
    goto(page, h, '/deposit')
    check('view only: banner names the reason', 'does not allow a deposit' in text(page, '[data-testid=deposit-banner]'))
    choose(page, 'doc-1.v8', '12'); page.click('[data-action=review]'); page.check('[data-testid=understood]')
    check('view only: submit disabled with the reason', page.is_disabled('[data-action=submit]') and 'does not allow' in text(page, '[data-testid=submit-reason]'))
    shot(page, '08-view-only', 'Scenario profile (no deposit tool): open Deposit, choose, review', 'Submit disabled; the reason says the session does not allow a deposit', 'as expected')
    page.click('[data-nav=receipt]'); settle(page)
    check('view only: no receipt yet, with a link to status', page.is_visible('[data-testid=no-receipt]'))
    page.click('[data-action=to-status]'); settle(page)
    check('no-receipt link opens status', page.url.endswith('/status'))
    page.click('[data-nav=deposit]'); settle(page)
    page.click('[data-action=cancel]'); settle(page)
    check('"Back to status" on the deposit view opens status', page.url.endswith('/status'))
    page.click('[data-nav=receipt]'); settle(page)
    page.click('[data-nav=status]'); settle(page)
    check('step link "Submission status" opens status', page.url.endswith('/status') and page.get_attribute('[data-nav=status]', 'aria-current') == 'page')
    page.click('[data-nav=receipt]'); settle(page)
    page.click('.brand'); settle(page)
    check('the university name in the header opens status', page.url.endswith('/status'))
    ctx.close()


def case_not_open(browser):
    h = 'notopen'
    ctx, page = open_host(browser, h)
    check('before the defense: result not recorded', 'Not recorded yet' in text(page, '[data-testid=defense-result]'))
    check('before the defense: deposit not open, with the reason', 'opens after a passing defense result' in text(page, '[data-testid=deposit-status]'), text(page, '[data-testid=deposit-status]'))
    page.click('[data-action=open-deposit]'); settle(page)
    choose(page, 'doc-1.v7', '0'); page.click('[data-action=review]'); page.check('[data-testid=understood]')
    check('before the defense: submit disabled with the reason', page.is_disabled('[data-action=submit]') and 'not open' in text(page, '[data-testid=submit-reason]'))
    shot(page, '09-not-open', 'Seed two weeks before the defense: open Deposit, choose, review', 'Submit disabled: deposit opens after a passing defense result', 'as expected')
    page.click('[data-nav=receipt]'); settle(page)
    shot(page, '10-no-receipt', 'Open Receipt before any deposit', 'No receipt yet, with a link to status', 'as expected', 'regalia.status.get')
    ctx.close()


def case_dataset(browser):
    ctx, page = open_host(browser, 'hannah')
    r = probe('hannah', 'regalia.status.get')['deposit']['record']
    page.click('[data-action=open-receipt]'); settle(page)
    shown = receipt_on_page(page)
    check('dataset seed hannah: receipt matches MCP', shown['id'] == r['id'] and shown['sha'] == r['sha256'] and shown['embargo'] == EMBARGO[r['embargo_months']], shown)
    shot(page, '11-hannah-receipt', 'Evaluation seed hannah: open the receipt', 'The deposit recorded in the dataset', 'as expected', 'regalia.status.get', r)
    ctx.close()
    ctx, page = open_host(browser, 'rafael')
    s = probe('rafael', 'regalia.status.get')
    check('dataset seed rafael: defense date and no result', 'January 26, 2027' in text(page, '[data-testid=defense]') and 'Not recorded yet' in text(page, '[data-testid=defense-result]'))
    check('dataset seed rafael: a version in format review', page.locator('.chip[data-status=in_review]').count() == 1)
    check('dataset seed rafael: deposit not open', 'Not open' in text(page, '[data-testid=deposit-status]'))
    shot(page, '12-rafael-status', 'Evaluation seed rafael: status', 'Defense requested for Jan 26, 2027; one version in format review; deposit not open', 'as expected',
         'regalia.status.get', {'defense': s['defense']['date'], 'format_in_review_id': s['format_in_review_id']})
    goto(page, 'rafael', '/no-such-page')
    check('unknown route: not-found page with a way back', 'could not find' in text(page, 'main'))
    page.click('main a[href="/status"]'); settle(page)
    check('not-found link opens status', page.url.endswith('/status'))
    ctx.close()


def case_sign_in(browser):
    context = browser.new_context(viewport=VIEW)
    context.set_default_timeout(TIMEOUT)
    page = context.new_page(); watch(page, 'no-session', expected_status=(401,))
    page.goto(CONFIG['hosts']['permitted']['origin'] + '/status'); settle(page)
    check('without the access link the page asks for it', 'Sign-in link required' in text(page, '#app'))
    shot(page, '13-sign-in-required', 'Open /status without the access link', 'Sign-in link required', 'as expected')
    context.close()


def main():
    with sync_playwright() as p:
        kw = {'channel': CONFIG['channel']} if CONFIG.get('channel') else {}
        browser = p.chromium.launch(**kw)
        for case in (case_permitted_and_receipt, case_rejected_then_permitted, case_view_only, case_not_open, case_dataset, case_sign_in):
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
