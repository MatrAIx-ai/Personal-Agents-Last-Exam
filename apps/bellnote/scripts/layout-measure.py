#!/usr/bin/env python3
"""Measure Bellnote's pages and the RosarioSIS parent portal with the repository skill gui-layout-compare.

    python3 -I apps/bellnote/scripts/layout-measure.py SIDE OUT.json SHOTS_DIR --width W --height H [--settle-ms 1000]

SIDE is one of:
  ref         RosarioSIS public demo (https://www.rosariosis.org/demonstration/), signed in with the parent account
              the project publishes at https://www.rosariosis.org/demo/ (parent / parent). Only pages are opened:
              no form is submitted and nothing is saved on the demo.
  cand        Bellnote on the shared Web Host (runtime/web/server.cjs), started by this script on a fresh run of the
              reference fixture in a temporary state directory. The page's own controls are driven through the same
              steps as tests/web-evidence.cjs up to each measured state; its writes go to that temporary run only.
  ref-phone / cand-phone   the phone pairs (b20-b23) at the viewport given.

Each state is measured with the skill's own FACTS script and picture (skills/env/skills/gui-layout-compare/
scripts/layout_facts.py, imported unchanged), and written in the JSON shape layout_facts.py writes, so
layout_compare.py scores the two files directly. Python standard library and Playwright only; Node runs the Host.
--debug also prints which elements form the card grid and the list rows (not written to OUT.json).
"""
import argparse, asyncio, json, os, re, shutil, subprocess, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
PKG = os.path.dirname(HERE)
REPO = os.path.dirname(os.path.dirname(PKG))
sys.path.insert(0, os.path.join(REPO, 'skills/env/skills/gui-layout-compare/scripts'))
import layout_facts as LF  # noqa: E402

R = 'https://www.rosariosis.org/demonstration/'
M = R + 'Modules.php?modname='
REF_SETTLE = 1500

# The pairs measured. b03, b04, b05, b06, b07, b09, b13, b15, b18 and b19 are qualitative references and b10 is N/A
# (see evidence/reference-pairs.md); none of them is measured. b04 (Bellnote's absence report form beside the
# password tab) is qualitative: RosarioSIS's parent role has no form to report an absence, so no page matches.
REF = {
    'b01-home': M + 'misc/Portal.php',
    # the parent role's own attendance page (the student's attendance by day), not the school calendar
    'b02-attendance': M + 'Attendance/DailySummary.php',
    'b08-pickup': M + 'Students/Student.php&category_id=3&student_id=1',
    'b11-way-home': M + 'Students/Student.php&category_id=3&address_id=1',
    'b12-lunch': M + 'Food_Service/Accounts.php',
    'b14-lunch-statement': M + 'Food_Service/Statements.php&search_modfunc=list&year_start=2026&month_start=06'
                           '&day_start=05&year_end=2026&month_end=12&day_end=01&type=student&detailed_view=true',
    'b16-preferences': M + 'Users/Preferences.php&tab=display_options',
    'b17-payments': M + 'Student_Billing/StudentPayments.php',
}
# The states whose live reference page can be scored at 390x844, the same page as its desktop pair. Account
# preferences (Users/Preferences.php&tab=display_options) and payments (Student_Billing/StudentPayments.php) are
# not in the list: at 390 px both RosarioSIS pages show too little for the skill to score (no list and fewer than
# 12 pieces of text: "the reference shows no content column, card grid or list"), so they are qualitative.
REF_PHONE = {
    'b20-phone-lunch': M + 'Food_Service/Accounts.php',
    'b21-phone-home': M + 'misc/Portal.php',
    'b22-phone-attendance': M + 'Attendance/DailySummary.php',
    'b23-phone-pickup': M + 'Students/Student.php&category_id=3&student_id=1',
    'b24-phone-way-home': REF['b11-way-home'],
    'b25-phone-lunch-statement': REF['b14-lunch-statement'],
}

DEBUG_FACTS = LF.FACTS.replace("facts_version: 9,", """facts_version: 9,
    debug: (() => { const d = e => e.tagName + '.' + String(e.className).trim().split(/\\s+/)[0] + ' '
      + Math.round(e.getBoundingClientRect().width) + 'x' + Math.round(e.getBoundingClientRect().height);
      return {cards: cardGroup ? cardGroup.els.slice(0, 3).map(d) : null, rows: rowGroup ? rowGroup.els.slice(0, 3).map(d) : null,
              rail: sideEl ? d(sideEl) : null, sets: SETS.slice(0, 8)}; })(),""").replace(
    "const score = same.length * Math.min(w, 400);",
    "const score = same.length * Math.min(w, 400); if (stacked) SETS.push(kind(same[0][0]) + ' x' + same.length + ' w' + Math.round(w) + ' s' + score);").replace(
    "const group = (fits, stacked) => {", "const SETS = []; const group = (fits, stacked) => {")


async def settle(p, ms):
    try:
        await p.wait_for_load_state('networkidle', timeout=20000)
    except Exception:
        pass
    try:
        await p.evaluate('document.fonts.ready')
    except Exception:
        pass
    await p.wait_for_timeout(ms)


# ---------------------------------------------------------------- reference side
async def rosario_login(ctx):
    p = await ctx.new_page()
    await p.goto(R, wait_until='domcontentloaded', timeout=90000)
    await settle(p, REF_SETTLE)
    await p.fill('input[name=USERNAME]', 'parent')
    await p.fill('input[name=PASSWORD]', 'parent')
    await p.click('input[type=submit], button[type=submit]')
    await p.wait_for_selector('#body', timeout=30000)
    await settle(p, REF_SETTLE)
    print('signed in:', (await p.title()).strip()[:60], flush=True)
    await p.close()


# ---------------------------------------------------------------- Bellnote side
SETTLED = """() => document.querySelector('#app')?.getAttribute('aria-busy') === 'false'
  && document.querySelector('.detail .bn-page, .detail .empty h3')"""
NODE_MCP = r"""
const [repo, registry, role, stateDir, run, tool, args] = process.argv.slice(1);
const {Client} = require(repo + '/runtime/client.cjs');
(async () => {
  const c = new Client('bellnote', role, run, stateDir, 'layout-measure-' + role, {registry});
  try {
    await c.initialize();
    const a = JSON.parse(args || '{}');
    if (a.expected_version === '$snapshot') a.expected_version = (await c.call('env.snapshot')).version;
    if (a.expected_version === '$prefs') a.expected_version = (await c.call('bellnote.preferences.get')).version;
    console.log(JSON.stringify(await c.call(tool, a)));
  } finally { await c.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
"""
CTX = {}


def mcp(role, tool, args):
    r = subprocess.run(['node', '-e', NODE_MCP, REPO, os.path.join(PKG, 'web.registry.json'), role, CTX['state'],
                        CTX['run'], tool, json.dumps(args)], capture_output=True, text=True, timeout=120)
    if r.returncode:
        raise RuntimeError('mcp ' + tool + ': ' + r.stderr[-400:])
    return json.loads(r.stdout.strip().splitlines()[-1])


async def settled(p):
    await p.wait_for_function(SETTLED, timeout=20000)
    await p.wait_for_timeout(300)


async def section(p, label):
    await p.click(f'nav button:has-text("{label}")'); await p.wait_for_timeout(50); await settled(p)


async def child(p, cid):
    await p.click(f'button.bn-row[data-child-id={cid}]'); await settled(p)


async def submit(p):
    await p.click('dialog[open] .form-actions button.primary')


async def closed(p):
    await p.wait_for_function("() => !document.querySelector('dialog[open]')", timeout=20000); await settled(p)


async def close_dialog(p):
    await p.click('dialog[open] .form-actions button:not(.primary)'); await closed(p)


async def error_of(p):
    await p.wait_for_function("() => document.querySelector('dialog[open] .form-error')?.textContent", timeout=20000)
    return await p.eval_on_selector('dialog[open] .form-error', 'e => e.textContent')


async def desktop_flow(p, measure):
    await measure('b01-home')
    await section(p, 'Attendance')
    await child(p, 'child-theo')
    await measure('b02-attendance')
    await p.click('button:has-text("Report absence or late arrival")')
    await p.select_option('dialog[open] [data-field=start]', '2026-11-18')
    await p.fill('dialog[open] [data-field=reason]', 'Dentist appointment')
    # b04 (the report form) is a qualitative reference now; the report is still sent, the later states need it
    await submit(p); await closed(p)
    await section(p, 'Pickup')
    await measure('b08-pickup')
    await p.click('button:has-text("Add pickup person")')
    await p.fill('dialog[open] [data-field=name]', 'June Park')
    await p.fill('dialog[open] [data-field=relationship]', 'neighbor')
    await p.fill('dialog[open] [data-field=phone]', '555-0166')
    await submit(p); await closed(p)
    await p.click('[data-date="2026-11-18"] button:has-text("Change")')
    await p.select_option('dialog[open] [data-field=mode]', 'pickup')
    await p.select_option('dialog[open] [data-field=person_id]', 'person-rosa')
    await p.fill('dialog[open] [data-field=note]', 'Dentist, Rosa collects')
    await submit(p); await closed(p)
    await measure('b11-way-home')
    await section(p, 'Lunch')
    await child(p, 'child-ines')
    await measure('b12-lunch')
    await p.click('button:has-text("Add money")')
    await p.fill('dialog[open] [data-money-for=amount_cents]', '20.00')
    await p.select_option('dialog[open] [data-field=payment_method_id]', 'pm-0001')
    await submit(p); await closed(p)
    await p.click('button:has-text("Alerts and limits")')
    await p.fill('dialog[open] [data-money-for=low_balance_threshold_cents]', '8.00')
    await p.fill('dialog[open] [data-money-for=daily_limit_cents]', '')
    await submit(p); await closed(p)
    print('  cafeteria charge:', mcp('infra', 'env.apply_event', {'expected_version': '$snapshot', 'event': {
        'event_id': 'ev-layout-charge', 'at': '2026-11-17T07:20:00-08:00', 'operation': 'bellnote.lunch.charged',
        'payload': {'transaction_id': 'tx-layout-1', 'child_id': 'child-ines', 'kind': 'purchase', 'amount_cents': -425,
                    'item': 'Peanut noodle bowl', 'allergens': ['peanut', 'wheat', 'soy']}}}).get('status'), flush=True)
    await p.click('.bn-top button:has-text("Refresh")'); await settled(p)
    await p.reload(); await settled(p)
    await measure('b14-lunch-statement')
    await section(p, 'Account')
    await p.click('.bn-tabs [data-tab=email]'); await settled(p)
    await p.click('.detail button:has-text("Edit")')
    await p.select_option('dialog[open] [data-field=default_payment_method_id]', 'pm-0002')
    await measure('b16-preferences')
    await submit(p); await closed(p)
    await p.reload(); await settled(p)
    await p.click('.bn-tabs [data-tab=payments]'); await settled(p)
    await measure('b17-payments')


async def phone_section(p, label):
    await p.click('.bn-top .bn-menu-btn')
    await p.click(f'dialog[open] button[data-more]:has-text("{label}")')
    await p.wait_for_timeout(50); await settled(p)


async def phone_flow(p, measure):
    # the same states as the desktop pairs, at the start of the run (no write is needed for them)
    await measure('b21-phone-home')
    await phone_section(p, 'Attendance')
    await child_phone(p, 'child-theo')
    await measure('b22-phone-attendance')
    await phone_section(p, 'Pickup')
    await child_phone(p, 'child-theo')
    await measure('b23-phone-pickup')
    await phone_section(p, 'Lunch')
    await child_phone(p, 'child-ines')
    await measure('b20-phone-lunch')
    # then the same writes as the desktop run, through the phone layout, up to b11's and b14's states
    await phone_section(p, 'Attendance')
    await child_phone(p, 'child-theo')
    await p.click('button:has-text("Report absence or late arrival")')
    await p.select_option('dialog[open] [data-field=start]', '2026-11-18')
    await p.fill('dialog[open] [data-field=reason]', 'Dentist appointment')
    await submit(p); await closed(p)
    await phone_section(p, 'Pickup')
    await child_phone(p, 'child-theo')
    await p.click('button:has-text("Add pickup person")')
    await p.fill('dialog[open] [data-field=name]', 'June Park')
    await p.fill('dialog[open] [data-field=relationship]', 'neighbor')
    await p.fill('dialog[open] [data-field=phone]', '555-0166')
    await submit(p); await closed(p)
    await p.click('[data-date="2026-11-18"] button:has-text("Change")')
    await p.select_option('dialog[open] [data-field=mode]', 'pickup')
    await p.select_option('dialog[open] [data-field=person_id]', 'person-rosa')
    await p.fill('dialog[open] [data-field=note]', 'Dentist, Rosa collects')
    await submit(p); await closed(p)
    await measure('b24-phone-way-home')
    await phone_section(p, 'Lunch')
    await child_phone(p, 'child-ines')
    await p.click('button:has-text("Add money")')
    await p.fill('dialog[open] [data-money-for=amount_cents]', '20.00')
    await p.select_option('dialog[open] [data-field=payment_method_id]', 'pm-0001')
    await submit(p); await closed(p)
    await p.click('button:has-text("Alerts and limits")')
    await p.fill('dialog[open] [data-money-for=low_balance_threshold_cents]', '8.00')
    await p.fill('dialog[open] [data-money-for=daily_limit_cents]', '')
    await submit(p); await closed(p)
    print('  cafeteria charge:', mcp('infra', 'env.apply_event', {'expected_version': '$snapshot', 'event': {
        'event_id': 'ev-layout-charge', 'at': '2026-11-17T07:20:00-08:00', 'operation': 'bellnote.lunch.charged',
        'payload': {'transaction_id': 'tx-layout-1', 'child_id': 'child-ines', 'kind': 'purchase', 'amount_cents': -425,
                    'item': 'Peanut noodle bowl', 'allergens': ['peanut', 'wheat', 'soy']}}}).get('status'), flush=True)
    await p.click('.bn-top button:has-text("Refresh")'); await settled(p)
    await p.reload(); await settled(p)
    await measure('b25-phone-lunch-statement')


async def child_phone(p, cid):
    await p.select_option('select[data-kid-select]', cid); await settled(p)


def start_host():
    state = tempfile.mkdtemp(prefix='bellnote-layout-')
    proc = subprocess.Popen(['node', os.path.join(REPO, 'runtime/web/server.cjs'), '--app', 'bellnote', '--registry',
                             os.path.join(PKG, 'web.registry.json'), '--run', CTX['run'], '--profile', 'sandbox',
                             '--state-dir', state], cwd=REPO, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    for line in proc.stdout:
        m = re.search(r'(http://127\.0\.0\.1:\d+/#access=\S+)', line)
        if m:
            return proc, state, m.group(1)
    raise RuntimeError('the Host did not print an access URL')


async def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('side', choices=['ref', 'cand', 'ref-phone', 'cand-phone']); ap.add_argument('out'); ap.add_argument('shots')
    ap.add_argument('--width', type=int, required=True); ap.add_argument('--height', type=int, required=True)
    ap.add_argument('--settle-ms', type=int, default=1000); ap.add_argument('--debug', action='store_true')
    a = ap.parse_args()
    CTX['run'] = 'bellnote-layout'
    os.makedirs(a.shots, exist_ok=True)
    rel = os.path.relpath(a.shots, os.path.dirname(os.path.abspath(a.out)))
    got = {}
    from playwright.async_api import async_playwright
    view = {'viewport': {'width': a.width, 'height': a.height}, 'device_scale_factor': 1,
            'locale': 'en-US', 'timezone_id': 'America/Los_Angeles'}

    async def record(p, name):
        try:
            seen = await p.evaluate("() => (document.title + ' ' + (document.body ? document.body.innerText : '')).slice(0, 2000)")
            if LF.CHALLENGE.search(seen):
                raise RuntimeError('the page is a bot check or queue, not the page itself')
            await p.mouse.move(0, 0)
            f = await p.evaluate(LF.FACTS)
            await LF.shoot(p, os.path.join(a.shots, LF.shot_name(name)), f)
            f['shot'] = os.path.join(rel, LF.shot_name(name))
            # RosarioSIS answers some pages with only its error line (for example "There are no calendars yet
            # setup." after a new school year begins). That is not the page: it is kept as a failed capture,
            # with its picture, and the run is reported incomplete.
            if a.side.startswith('ref'):
                err = await p.evaluate("""() => { const b = document.querySelector('#body'); const m = b && b.innerText.match(/^\\s*Error\\s*:\\s*(.+)$/m); return m ? m[1].trim() : null; }""")
                if err:
                    got[name] = {'facts_version': 9, 'url': p.url, 'shot': f['shot'], 'measurement_error': f'the demo served its error line instead of the page: "Error: {err}"'[:200]}
                    print(f'{name}: not measured: {got[name]["measurement_error"]}  title "{(await p.title()).strip()[:60]}"', flush=True)
                    return
            got[name] = f
            print(f'{LF.summary(name, f)}  title "{(await p.title()).strip()[:60]}"', flush=True)
            if a.debug:
                print('   ', json.dumps((await p.evaluate(DEBUG_FACTS))['debug']), flush=True)
        except Exception as e:
            got[name] = {'facts_version': 9, 'url': p.url, 'measurement_error': f'{type(e).__name__} {e}'[:200]}
            print(f'{name}: not measured: {got[name]["measurement_error"]}', flush=True)

    proc = state = None
    async with async_playwright() as pw:
        b = await pw.chromium.launch(headless=True)
        ctx = await b.new_context(**view)
        try:
            if a.side.startswith('ref'):
                await rosario_login(ctx)
                for name, url in (REF if a.side == 'ref' else REF_PHONE).items():
                    p = await ctx.new_page()
                    try:
                        await p.goto(url, wait_until='domcontentloaded', timeout=90000)
                        await settle(p, REF_SETTLE)
                        await record(p, name)
                    except Exception as e:
                        got[name] = {'facts_version': 9, 'url': url, 'measurement_error': f'{type(e).__name__} {e}'[:200]}
                        print(f'{name}: not measured: {got[name]["measurement_error"]}', flush=True)
                    await p.close()
            else:
                proc, state, access = start_host()
                CTX['state'] = state
                print('Host:', access.split('#')[0], flush=True)
                p = await ctx.new_page()
                await p.goto(access, wait_until='domcontentloaded'); await settled(p); await settle(p, 800)

                async def measure(name):
                    await settle(p, a.settle_ms)
                    await record(p, name)
                await (desktop_flow if a.side == 'cand' else phone_flow)(p, measure)
        finally:
            await b.close()
            if proc:
                proc.terminate()
                try:
                    proc.wait(timeout=10)
                except subprocess.TimeoutExpired:
                    proc.kill()
            if state:
                shutil.rmtree(state, ignore_errors=True)
    with open(a.out, 'w') as fh:
        json.dump(got, fh, indent=1)
    print(f"{sum('measurement_error' not in v for v in got.values())} of {len(got)} measured -> {a.out}")


asyncio.run(main())
