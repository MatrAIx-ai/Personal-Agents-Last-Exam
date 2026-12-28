#!/usr/bin/env node
'use strict';
// Usage: node apps/alderbrook/tests/browser.cjs [--report FILE] [--evidence DIR]. Without Playwright or a browser it prints SKIP and exits 77.
const assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path'), crypto = require('node:crypto');

const SKIPPED = 77;
const DIR = path.resolve(__dirname, '..');
const args = {};
for (let i = 2; i < process.argv.length; i += 2) {
  if (!['--report', '--evidence'].includes(process.argv[i]) || !process.argv[i + 1]) { console.error('Usage: node tests/browser.cjs [--report FILE] [--evidence DIR]'); process.exit(2); }
  args[process.argv[i].slice(2)] = path.resolve(process.argv[i + 1]);
}
let chromium, startAlderbrook, Client;
try { ({chromium} = require('playwright')); }
catch { console.log('SKIP: the pinned Playwright package is not installed. Run npm ci at the repository root.'); process.exit(SKIPPED); }
try {
  ({startAlderbrook} = require('../examples/web.cjs'));
  const runtime = process.env.PALE_RUNTIME_ROOT ? path.resolve(process.env.PALE_RUNTIME_ROOT) : path.resolve(DIR, '../../runtime');
  ({Client} = require(path.join(runtime, 'client.cjs')));
} catch (e) { console.log('SKIP: the public runtime is not available (' + e.message + '). Run inside the PALE checkout or set PALE_RUNTIME_ROOT.'); process.exit(SKIPPED); }

const checks = [], consoleNotes = [];
let current = '';
function check(name, condition, got) {
  checks.push({name: current + name, status: condition ? 'passed' : 'failed'});
  if (!condition) throw new Error(current + name + (got === undefined ? '' : '\n  got: ' + JSON.stringify(got).slice(0, 600)));
}
const money = n => '$' + Number(n).toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
const day = d => new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', {timeZone: 'UTC', month: 'short', day: 'numeric', year: 'numeric'});
const DESKTOP = {width: 1440, height: 900}, MOBILE = {width: 390, height: 844};
const LEAK = /\b(undefined|null|NaN)\b|\b(clm|pol|veh|addr|req|evd|est|det|dsp|off|rnt|pay|ntf|ln)-[a-z]?\d[\w-]*|\b[a-z]+_[a-z_]+\b|\b\d{4}-\d{2}-\d{2}\b|alderbrook\./;
const OPEN_CLAIM = 'clm-0004', REQUEST = 'req-0004', CLOSED_CLAIM = 'clm-0002', AUTO = 'pol-auto-2507', OUTBACK = 'veh-2-2507', ROGUE = 'veh-1-2507';

async function launch() {
  const options = {headless: true};
  if (process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH) options.executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;
  else if (process.env.ALDERBROOK_BROWSER_CHANNEL) options.channel = process.env.ALDERBROOK_BROWSER_CHANNEL;
  return chromium.launch(options);
}

async function open(browser, {profile = 'sandbox', viewport, label, account, asOf}) {
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'alderbrook-browser-'));
  const host = await startAlderbrook({run: 'browser-' + label, stateDir, profile, ...(account ? {account} : {}), ...(asOf ? {asOf} : {})});
  const infra = new Client('alderbrook', 'infra', host.run, stateDir, 'alderbrook-browser-infra', {registry: host.registry});
  const agent = new Client('alderbrook', 'agent', host.run, stateDir, 'alderbrook-browser-readback', {registry: host.registry});
  await infra.initialize(); await agent.initialize();
  const context = await browser.newContext({viewport, timezoneId: 'Asia/Tokyo'});
  const page = await context.newPage();
  page.setDefaultTimeout(20000);
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await page.goto(host.accessUrl);
  await page.locator('#app[aria-busy="false"] main').waitFor();
  const t = {host, infra, agent, page, context, errors, stateDir, viewport, mobile: viewport.width < 600};
  t.get = async (name, a = {}) => { const r = await agent.call('alderbrook.' + name, a); assert.equal(r.status, 'ok', name + ' ' + JSON.stringify(r)); return r; };
  t.version = async () => (await infra.call('env.snapshot')).version;
  t.snapshot = async () => (await infra.call('env.snapshot')).snapshot;
  t.mcp = async (name, a) => agent.call('alderbrook.' + name, {...a, expected_version: await t.version(), request_id: 'mcp-' + name.replace(/\W/g, '-') + '-' + Date.now()});
  t.go = async route => { await page.goto(host.url + route); await t.settled(); };
  t.settled = async () => { await page.locator('#app[aria-busy="false"] main').waitFor(); await page.waitForTimeout(80); };
  t.text = async (locator = page.locator('main')) => (await locator.innerText()).replace(/\s+/g, ' ');
  t.close = async () => { await context.close(); await agent.close(); await infra.close(); await host.close(); fs.rmSync(stateDir, {recursive: true, force: true}); };
  const shotNo = {}, seen = {};
  t.shot = async (folder, name, focus, fullPage = false) => {
    const words = (await page.locator('body').innerText()).replace(/\s+/g, ' '), bad = words.match(/\b(undefined|null|NaN)\b/);
    check('the ' + folder + ' ' + name + ' state shows no null, undefined or NaN', !bad, bad && bad[0]);
    const badAttr = await attrLeak(page);
    check('the ' + folder + ' ' + name + ' state has no null, undefined or NaN in an attribute value', !badAttr, badAttr);
    if (focus) await focus.first().evaluate(n => n.scrollIntoView({block: 'center'})).catch(() => {});
    if (!args.evidence) return;
    const dir = path.join(args.evidence, t.mobile ? 'mobile' : 'desktop', folder);
    fs.mkdirSync(dir, {recursive: true});
    shotNo[folder] = (shotNo[folder] || 0) + 1;
    const buffer = await page.screenshot({path: path.join(dir, String(shotNo[folder]).padStart(2, '0') + '-' + name + '.jpg'), type: 'jpeg', quality: 72, fullPage});
    const key = crypto.createHash('sha256').update(buffer).digest('hex');
    seen[folder] = seen[folder] || new Map();
    check('the ' + folder + ' ' + name + ' picture differs from the other pictures of its sequence', !seen[folder].has(key), seen[folder].get(key));
    seen[folder].set(key, name);
  };
  t.saveJson = (folder, name, value) => {
    if (!args.evidence) return;
    const dir = path.join(args.evidence, t.mobile ? 'mobile' : 'desktop', folder);
    fs.mkdirSync(dir, {recursive: true});
    fs.writeFileSync(path.join(dir, name + '.json'), JSON.stringify(value, null, 2) + '\n');
  };
  return t;
}

// Attribute values (class, href, aria-label, data-*) must not hold an empty value written as text.
const attrLeak = page => page.evaluate(() => {
  for (const n of document.querySelectorAll('*')) for (const a of n.attributes) if (/\b(null|undefined|NaN)\b/.test(a.value)) return n.tagName + ' ' + a.name + '="' + a.value + '"';
  return null;
});
const button = (t, name) => t.page.getByRole('button', {name, exact: true});
async function formError(t, scope) {
  await t.page.locator(scope + ' .notice-error').first().waitFor();
  return t.text(t.page.locator(scope));
}
async function fillLoss(t, {policy = AUTO, coverage, subject, on, at, amount, text, police}) {
  const p = t.page;
  await p.locator('#loss-policy').selectOption(policy);
  if (coverage) await p.locator(`input[name=coverage][value=${coverage}]`).check();
  if (subject) await p.locator(`input[name=subject][value="${subject}"]`).check();
  if (on) await p.getByLabel('Day of the loss').fill(on);
  if (at) await p.getByLabel('Time of the loss').fill(at);
  if (amount != null) await p.getByLabel('Estimated damage in dollars').fill(String(amount));
  if (text != null) await p.getByLabel('Describe what happened').fill(text);
  if (police) await p.getByLabel('Police report number').fill(police);
}
async function runCheck(t) {
  await button(t, 'Check coverage').click();
  await t.page.locator('.check-panel .notice').first().waitFor();
  await t.settled();
  return t.text(t.page.locator('.check-panel'));
}

async function statusWorkflow(t) {
  current = (t.mobile ? 'mobile' : 'desktop') + ' W1 claims list and status: ';
  const folder = '1-claims-and-status';
  await t.go('/claims');
  await t.shot(folder, 'start-claims-list');
  const all = (await t.get('claims.list')).items;
  check('the claims list shows one row per claim of claims.list, newest first', await t.page.locator('li[data-claim]').count() === all.length
    && (await t.page.locator('li[data-claim]').first().getAttribute('data-claim')) === all.at(-1).id);
  check('the two start choices are shown, and "Waiting for your answer" links the one open request', await t.page.getByRole('link', {name: /Report an auto claim/}).count() === 1 && await t.page.getByRole('link', {name: /Report a renters claim/}).count() === 1
    && await t.page.locator('#waiting a').count() === 1 && (await t.page.locator('#waiting a').getAttribute('href')) === `/claims/${OPEN_CLAIM}/requests/${REQUEST}`
    && (await t.text(t.page.locator('#waiting'))).includes('Share photos and files for claim 0004 Adjuster K. Adeyemi asks for 2 answers by Apr 18, 2026, 12:00 AM'));
  await t.page.getByLabel('Show').selectOption('open'); await t.settled();
  const open = (await t.get('claims.list', {state: 'open'})).items;
  check('the Open filter asks claims.list for open claims and keeps the filter in the address', t.page.url().endsWith('/claims?state=open') && await t.page.locator('li[data-claim]').count() === open.length && open.length === 1);
  await t.shot(folder, 'filtered-open', t.page.locator('li[data-claim]'));
  await t.page.locator(`li[data-claim="${OPEN_CLAIM}"] a`).click(); await t.settled();
  const claim = (await t.get('claims.get', {id: OPEN_CLAIM})).claim, text = await t.text();
  check('the claim page shows its state, open request with due time, rental and evidence', t.page.url().endsWith('/claims/' + OPEN_CLAIM) && text.includes('Claim 0004') && text.includes('Open')
    && text.includes('answer by Apr 18, 2026, 12:00 AM') && text.includes('Adjuster K. Adeyemi asks for 2 answers') && text.includes('$37.54 a day')
    && await t.page.locator('[data-evidence]').count() === claim.evidence.length);
  check('the progress tracker marks Reported done and Information as waiting', (await t.text(t.page.locator('.tracker'))).includes('Reported Apr 5, 2026') && (await t.text(t.page.locator('.tracker'))).includes('Waiting for you'));
  await t.shot(folder, 'open-claim-status', t.page.locator('#requests'));
  await t.go('/claims?state=closed');
  await t.page.locator(`li[data-claim="${CLOSED_CLAIM}"] a`).click(); await t.settled();
  const closed = (await t.get('claims.get', {id: CLOSED_CLAIM})).claim, ctext = await t.text(), lines = closed.estimates.flatMap(e => e.lines);
  check('a closed claim shows its outcome, the decision on each line and the reason for a denial', ctext.includes('Closed: Paid') && await t.page.locator('tr[data-line]').count() === lines.length
    && lines.every(l => !l.standing.reason || ctext.includes(l.standing.reason)) && ctext.includes('Denied') && ctext.includes('Approved in part'));
  const s = closed.summary;
  check('the money summary equals the summary of claims.get', ctext.includes('Approved total ' + money(s.approved_total)) && ctext.includes('Some items were denied.') && ctext.includes('Insured address') && ctext.includes('Alderbrook Mutual owes ' + money(s.insurer_owes))
    && ctext.includes('Paid so far ' + money(s.paid)) && ctext.includes('Still due ' + money(s.still_due)) && ctext.includes('Not approved ' + money(s.not_approved_total)));
  check('each flag of claims.get is shown', await t.page.locator('[data-flag]').count() === closed.flags.length);
  check('the dispute and its changed decision are shown', ctext.includes('Decision changed') && ctext.includes('Claims supervisor P. Ferrante'));
  await t.shot(folder, 'closed-claim-decisions', t.page.locator('tr[data-line]'));
  await t.page.reload(); await t.settled();
  check('reload gives the same claim page', (await t.text()) === ctext);
  await t.shot(folder, 'closed-claim-after-reload', t.page.locator('.money'));
  t.saveJson(folder, 'mcp-readback', {tools: ['alderbrook.claims.list', 'alderbrook.claims.get'], open_claims: open.map(c => c.id), open_claim: {state: claim.state, requests: claim.requests, rentals: claim.rentals},
    closed_claim: {state: closed.state, outcome: closed.outcome, summary: closed.summary, flags: closed.flags, lines: lines.map(l => ({text: l.text, amount: l.amount, standing: l.standing}))}});
}

async function fileWorkflow(t) {
  current = (t.mobile ? 'mobile' : 'desktop') + ' W2 file a claim: ';
  const folder = '2-file-a-claim';
  await t.go('/claims');
  await t.page.getByRole('link', {name: /Report an auto claim/}).click(); await t.settled();
  check('Report an auto claim opens the first page with what to expect', t.page.url().endsWith('/claims/new?kind=auto') && (await t.text()).includes('Here is what to expect'));
  await t.shot(folder, 'start-what-to-expect');
  await t.page.getByRole('link', {name: 'Start claim'}).click(); await t.settled();
  check('Start claim opens the loss form with the auto policy in force chosen', t.page.url().endsWith('/claims/new/loss?kind=auto') && await t.page.locator('#loss-policy').inputValue() === AUTO);
  const loss = {coverage: 'comprehensive', subject: OUTBACK, on: '2026-04-06', at: '21:15', amount: '1,840',
    text: 'A large branch fell on the car during the storm on Elmwood Avenue. The roof is dented and the windshield is cracked.'};
  await fillLoss(t, loss);
  await t.shot(folder, 'filled', t.page.getByLabel('Describe what happened'));
  const before = (await t.snapshot()).data.claims.length, v0 = await t.version();
  const panel = await runCheck(t);
  const args_ = {id: AUTO, coverage: 'comprehensive', subject_id: OUTBACK, loss_at: '2026-04-06T21:15:00-04:00', estimated_amount: 1840};
  const mcp = await t.get('coverage.check', args_);
  check('Check shows what coverage.check returns: covered, deductible, last day to file and expected payment', mcp.covered && panel.includes('Covered.') && panel.includes('Your deductible ' + money(mcp.coverage.deductible))
    && panel.includes('Last day to file ' + day(mcp.last_day_to_file)) && panel.includes('Alderbrook Mutual may pay ' + money(mcp.expected_payment)));
  check('Check saves nothing: the same claims and the same run version', (await t.snapshot()).data.claims.length === before && JSON.stringify(await t.version()) === JSON.stringify(v0));
  await t.shot(folder, 'check-covered', t.page.locator('.check-panel'));
  let dropped = !!t.mobile; const ids = [];
  if (!t.mobile) await t.page.route('**/api/call', async route => {
    const body = route.request().postDataJSON();
    if (body.name === 'alderbrook.claims.file') ids.push(body.arguments.request_id);
    if (!dropped && body.name === 'alderbrook.claims.file') { dropped = true; await route.fetch(); await route.abort('failed'); }
    else await route.continue();
  });
  await button(t, 'File claim').click(); await t.page.waitForURL(/\/claims\/clm-/); await t.settled();
  if (!t.mobile) {
    await t.page.unroute('**/api/call');
    check('File commits once although the first reply was lost: the retry reused its request ID', ids.length === 2 && ids[0] === ids[1] && (await t.snapshot()).data.claims.length === before + 1);
  }
  const id = decodeURIComponent(t.page.url().split('/').pop()), number = id.replace('clm-', '');
  check('the new claim page shows its claim number', (await t.text()).includes('Claim filed. Your claim number is ' + number) && (await t.text()).includes('Claim ' + number));
  await t.shot(folder, 'filed-claim-number', t.page.locator('main .notice-success'));
  const c = (await t.get('claims.get', {id})).claim;
  check('claims.get reads the same claim: open, comprehensive, the Outback, the loss time and the text', c.state === 'open' && c.coverage === 'comprehensive' && c.subject_id === OUTBACK
    && c.loss_at === '2026-04-06T21:15:00-04:00' && c.description === loss.text && c.police_report_number === null && c.driver === null);
  await t.page.goBack(); await t.settled();
  check('Back after filing does not open the filled form again', !t.page.url().includes('/claims/new/loss'), t.page.url());
  await t.page.goForward(); await t.settled();
  check('a new claim has no requests and no payments, and says so', (await t.text()).includes('Alderbrook Mutual has not asked you for anything on this claim.') && c.requests.length === 0 && c.payments.length === 0);
  await t.page.reload(); await t.settled();
  check('reload keeps the claim, without the message', (await t.text()).includes('Claim ' + number) && !(await t.text()).includes('Claim filed.') && (await t.text()).includes('Open'));
  await t.shot(folder, 'filed-after-reload', t.page.locator('.claim-head'));
  await t.go('/claims');
  check('the claims list now starts with the new open claim', (await t.page.locator('li[data-claim]').first().getAttribute('data-claim')) === id && (await t.text(t.page.locator(`li[data-claim="${id}"]`))).includes('Open'));
  await t.shot(folder, 'list-with-new-claim', t.page.locator(`li[data-claim="${id}"]`));
  await t.go('/claims/' + id + '/payments');
  check('the payments page of the new claim is empty', (await t.text()).includes('No payment has been issued on this claim yet.'));
  await t.shot(folder, 'new-claim-no-payments');
  t.saveJson(folder, 'mcp-readback-' + id, {tools: ['alderbrook.coverage.check', 'alderbrook.claims.get'], check: mcp, claim: {id: c.id, state: c.state, coverage: c.coverage, subject_id: c.subject_id,
    loss_at: c.loss_at, filed_at: c.filed_at, description: c.description, requests: c.requests, payments: c.payments}, version: (await t.get('claims.get', {id})).version});
  return id;
}

async function addItem(t, {kind, on, at, text, ref}) {
  await button(t, 'Add an evidence item').click();
  const d = t.page.locator('dialog.modal');
  await d.waitFor();
  await d.getByLabel('Kind').selectOption(kind);
  await d.getByLabel('Day it was taken or written').fill(on);
  await d.getByLabel('Time').fill(at);
  await d.getByLabel('Description').fill(text);
  if (ref) await d.getByLabel('Reference number').fill(ref);
  return d;
}

async function answerWorkflow(t) {
  current = (t.mobile ? 'mobile' : 'desktop') + ' W3 answer a request: ';
  const folder = '3-answer-a-request';
  await t.go('/claims/' + OPEN_CLAIM);
  await t.page.getByRole('link', {name: 'Answer this request'}).click(); await t.settled();
  check('Answer this request opens the request page with both questions', t.page.url().endsWith(`/claims/${OPEN_CLAIM}/requests/${REQUEST}`) && await t.page.locator('.ask[data-ask]').count() === 2);
  await t.shot(folder, 'start-request');
  const before = (await t.get('claims.get', {id: OPEN_CLAIM})).claim.evidence.length, v0 = await t.version();
  const cancelled = await addItem(t, {kind: 'receipt', on: '2026-04-07', at: '18:00', text: 'Tow receipt.'});
  await t.shot(folder, 'add-dialog-before-cancel', cancelled);
  await cancelled.getByRole('button', {name: 'Cancel'}).click(); await cancelled.waitFor({state: 'detached'});
  check('Cancel in the dialog writes nothing: the same items and the same run version', (await t.get('claims.get', {id: OPEN_CLAIM})).claim.evidence.length === before && JSON.stringify(await t.version()) === JSON.stringify(v0)
    && !(await t.text()).includes('Tow receipt.'));
  await t.shot(folder, 'after-cancel-nothing-written', t.page.locator('#evidence'));
  t.saveJson(folder, 'mcp-readback-dialog-cancel', {tool: 'alderbrook.claims.get', evidence_items: before, version_before: v0, version_after: await t.version()});
  const dialog = await addItem(t, {kind: 'photo', on: '2026-04-08', at: '08:40', text: 'Left side and rear of the car, in the driveway.'});
  await t.shot(folder, 'add-evidence-dialog', dialog);
  await dialog.getByRole('button', {name: 'Add item'}).click(); await dialog.waitFor({state: 'detached'}); await t.settled();
  check('Add item adds one evidence item, also through MCP', (await t.text()).includes('Evidence item added.') && (await t.get('claims.get', {id: OPEN_CLAIM})).claim.evidence.length === before + 1);
  const second = await addItem(t, {kind: 'photo', on: '2026-04-08', at: '08:42', text: 'Right side and front of the car, in the driveway.'});
  await second.getByRole('button', {name: 'Add item'}).click(); await second.waitFor({state: 'detached'}); await t.settled();
  const claim = (await t.get('claims.get', {id: OPEN_CLAIM})).claim, added = claim.evidence.slice(-2);
  check('the second item is added and both show in the list', claim.evidence.length === before + 2 && added.every(e => e.kind === 'photo' && e.dated.startsWith('2026-04-08T08:4') && e.dated.endsWith('-04:00'))
    && await t.page.locator('#evidence [data-evidence]').count() === claim.evidence.length);
  await t.shot(folder, 'evidence-added', t.page.locator('#evidence [data-evidence]').last());
  await t.page.getByLabel('Your answer to: The name and the insurer of the other driver.').fill('Dale Pruitt of Lakeshore Freight. His insurer is Granite Ridge Casualty.');
  await t.page.locator('[data-ask=other_party] input[value=evd-0013]').check();
  await t.page.getByLabel('Your answer to: Photos of the damage from four sides.').fill('Photos of all four sides are attached.');
  for (const e of ['evd-0012', ...added.map(x => x.id)]) await t.page.locator(`[data-ask=photos] input[value="${e}"]`).check();
  await t.shot(folder, 'answers-filled', t.page.locator('[data-ask=photos]'));
  await button(t, 'Send answers').click(); await t.settled();
  check('Send answers shows that the request is answered', (await t.text()).includes('Your answers were sent. The request is now answered.') && (await t.text(t.page.locator('.request-banner'))).includes('Answered'));
  await t.shot(folder, 'request-answered', t.page.locator('.request-banner'));
  const r = (await t.get('claims.get', {id: OPEN_CLAIM})).claim.requests.find(x => x.id === REQUEST);
  check('claims.get reads the request as answered, with each answer and its items', r.state === 'answered' && r.asks.find(a => a.key === 'other_party').answer.evidence_ids.join() === 'evd-0013'
    && r.asks.find(a => a.key === 'photos').answer.evidence_ids.length === 3 && r.asks.find(a => a.key === 'photos').answer.text === 'Photos of all four sides are attached.');
  await t.page.reload(); await t.settled();
  check('reload keeps it answered, with no form', (await t.text()).includes('Answered') && await button(t, 'Send answers').count() === 0 && await button(t, 'Add an evidence item').count() === 0);
  await t.shot(folder, 'answered-after-reload', t.page.locator('.ask.answered').last());
  await t.go('/claims/' + OPEN_CLAIM);
  check('the claim page shows the request answered and no Answer button', (await t.text(t.page.locator('#requests'))).includes('Answered') && await t.page.getByRole('link', {name: 'Answer this request'}).count() === 0);
  await t.shot(folder, 'claim-page-request-answered', t.page.locator('#requests'));
  t.saveJson(folder, 'mcp-readback-' + REQUEST, {tool: 'alderbrook.claims.get', request: r, evidence_added: added});
}


async function editWorkflow(t) {
  current = (t.mobile ? 'mobile' : 'desktop') + ' W4 edit details: ';
  const folder = '4-edit-details';
  await t.go('/claims/' + OPEN_CLAIM);
  const about = t.page.locator('.claim-side .panel').nth(1);
  await t.shot(folder, 'start-claim-details', about.locator('.fact', {hasText: 'Police report'}));
  check('the claim shows no police report number and no driver yet', (await t.text(about)).includes('Police report None given') && (await t.text(about)).includes('Driver Not given'));
  const v0 = await t.version();
  await t.page.getByRole('link', {name: 'Edit details'}).first().click();
  const d = t.page.locator('dialog.modal');
  await d.waitFor();
  await d.getByLabel('Police report number').fill('BUFPD-26-99999');
  await t.shot(folder, 'dialog-typed-then-cancel', d);
  await d.getByRole('button', {name: 'Cancel'}).click(); await d.waitFor({state: 'detached'});
  check('Cancel writes nothing: the same run version, and the number is not shown', JSON.stringify(await t.version()) === JSON.stringify(v0) && !(await t.text()).includes('BUFPD-26-99999') && t.page.url().endsWith('/claims/' + OPEN_CLAIM));
  await t.shot(folder, 'after-cancel-nothing-written', about);
  const kept = (await t.get('claims.get', {id: OPEN_CLAIM})).claim;
  check('claims.get still reads no police report number and no driver', kept.police_report_number === null && kept.driver === null);
  t.saveJson(folder, 'mcp-readback-cancel', {tools: ['alderbrook.claims.get', 'env.snapshot (Infra, run version only)'], police_report_number: kept.police_report_number, driver: kept.driver, version_before: v0, version_after: await t.version()});
  await t.page.getByRole('link', {name: 'Edit details'}).first().click();
  await d.waitFor();
  await d.getByLabel('Police report number').fill('BUFPD-26-31877');
  await d.getByLabel('Who was driving').selectOption('person-tess-abernathy');
  await t.shot(folder, 'dialog-filled', d);
  await d.getByRole('button', {name: 'Save changes'}).click(); await d.waitFor({state: 'detached'}); await t.settled();
  check('Save changes shows the saved notice and the new details', (await t.text()).includes('Claim details saved.') && (await t.text(about)).includes('BUFPD-26-31877') && (await t.text(about)).includes('Tess Abernathy'));
  await t.shot(folder, 'saved', t.page.locator('main .notice-success'));
  await t.page.reload(); await t.settled();
  check('reload keeps the new details', (await t.text(about)).includes('Police report BUFPD-26-31877') && !(await t.text()).includes('Claim details saved.'));
  await t.shot(folder, 'saved-after-reload', about);
  const c = (await t.get('claims.get', {id: OPEN_CLAIM})).claim;
  check('claims.get reads the same number and driver', c.police_report_number === 'BUFPD-26-31877' && c.driver.kind === 'listed' && c.driver.person_id === 'person-tess-abernathy');
  t.saveJson(folder, 'mcp-readback-' + OPEN_CLAIM, {tool: 'alderbrook.claims.get', police_report_number: c.police_report_number, driver: c.driver, description: c.description, history: c.history.slice(-1)});
}

async function otherPages(t) {
  current = (t.mobile ? 'mobile' : 'desktop') + ' other pages: ';
  const folder = '5-other-pages';
  const pols = (await t.get('policies.list')).items;
  await t.go('/policies');
  check('the policies page has one card per policy in force and lists the ended terms', await t.page.locator('article.policy-card').count() === pols.filter(p => p.in_force).length
    && await t.page.locator('.term-list li').count() === pols.filter(p => !p.in_force).length && (await t.text(t.page.locator('body'))).includes('Good morning, Tess'), await t.text(t.page.locator('body')));
  await t.shot(folder, 'policies');
  await t.page.locator(`article[data-policy="${AUTO}"]`).getByRole('link', {name: 'View policy'}).click(); await t.settled();
  const auto = pols.find(p => p.id === AUTO);
  check('the policy page shows the term, coverages, one drawn picture per vehicle and the drivers', t.page.url().endsWith('/policies/' + AUTO) && (await t.text()).includes('Jul 3, 2025 to Jul 3, 2026')
    && await t.page.locator('[data-coverage]').count() === auto.coverages.length && await t.page.locator('[data-vehicle] svg.vehicle-art').count() === auto.vehicles.length);
  const pics = await t.page.locator('[data-vehicle] svg.vehicle-art').evaluateAll(n => n.map(x => x.innerHTML));
  check('the vehicle pictures differ from each other', new Set(pics).size === pics.length);
  await t.shot(folder, 'auto-policy', t.page.locator('[data-vehicle]'));
  await t.page.getByRole('link', {name: 'Term 2024 to 2025'}).click(); await t.settled();
  check('the term tab opens the earlier term', t.page.url().endsWith('/policies/pol-auto-2407') && (await t.text()).includes('Ended'));
  await t.go('/policies/pol-rent-2504');
  check('the renters policy shows its address with the building picture', (await t.text()).includes('70 Bailey Avenue, Apt 1A') && await t.page.locator('svg.property-art').count() === 1);
  await t.shot(folder, 'renters-policy', t.page.locator('[data-address]'));
  const pays = (await t.get('payments.list', {id: 'clm-0001'})).items;
  await t.go('/claims/clm-0001');
  await t.page.getByRole('link', {name: 'See the ' + pays.length + ' payments'}).click(); await t.settled();
  check('the payments page lists each payment of payments.list with payee and amount', t.page.url().endsWith('/claims/clm-0001/payments') && await t.page.locator('tr[data-payment]').count() === pays.length
    && (await t.text()).includes('Niagara Frontier Collision') && (await t.text()).includes(money(pays[0].amount)));
  await t.shot(folder, 'claim-payments');
  const notes = (await t.get('notifications.list')).items;
  await t.go('/notifications');
  check('the notifications page lists every notification, newest first', await t.page.locator('[data-notice]').count() === notes.length && (await t.page.locator('[data-notice]').first().getAttribute('data-notice')) === notes.at(-1).id);
  check('notice text names claims by number and lines by their text, not by IDs', (await t.text()).includes('Your dispute on the line "Toolbox with work tools, bought 3 years ago" of claim 0002'));
  check('notice text shows the outcome and the due time in words, as the pages do', (await t.text()).includes('Alderbrook Mutual closed claim 0003: Paid.') && (await t.text()).includes('Please answer by Apr 18, 2026, 12:00 AM.') && !(await t.text()).includes('"paid"'));
  await t.shot(folder, 'notifications');
  await t.page.getByLabel('Show').selectOption('clm-0002'); await t.settled();
  check('the claim filter asks notifications.list for one claim', t.page.url().endsWith('/notifications?claim=clm-0002') && await t.page.locator('[data-notice]').count() === notes.filter(n => n.claim_id === 'clm-0002').length);
}

async function fileErrors(t) {
  current = 'file errors: ';
  const folder = '6-errors';
  const count = async () => (await t.snapshot()).data.claims.length, n = await count();
  const failure = async (loss, code, words) => {
    await t.go('/claims/new/loss');
    await fillLoss(t, loss);
    const panel = await runCheck(t);
    check(code + ': Check lists the failure in plain words', (await t.page.locator(`[data-failure=${code}]`).count()) === 1 && panel.includes(words), panel);
    await t.shot(folder, 'check-' + code.replace(/_/g, '-'), t.page.locator('.check-panel'));
    return panel;
  };
  await failure({policy: 'pol-auto-2407', coverage: 'collision', subject: 'veh-1-2407', on: '2026-04-06', at: '10:00'}, 'not_in_force', 'It runs from Jul 3, 2024 to Jul 3, 2025.');
  await failure({coverage: 'collision', subject: OUTBACK, on: '2026-02-20', at: '17:30'}, 'too_late', 'The last day to file this loss was Mar 22, 2026.');
  await failure({coverage: 'personal_property', subject: ROGUE, on: '2026-04-07', at: '07:30'}, 'not_covered', 'Belongings in a car are covered by a renters policy.');
  await failure({coverage: 'collision', subject: ROGUE, on: '2026-04-03', at: '11:00'}, 'duplicate_claim', 'You already have an open claim for this loss');
  check('duplicate_claim links to the open claim', await t.page.locator('.check-panel').getByRole('link', {name: 'Open claim 0004'}).count() === 1);
  await failure({coverage: 'collision', subject: OUTBACK, on: '2026-04-08', at: '22:00'}, 'invalid_window', 'The loss time is in the future.');
  await t.page.getByLabel('Describe what happened').fill('Scraped a post in the garage.');
  check('editing a field resets the old check result', (await t.text(t.page.locator('.check-panel'))).includes('Nothing is saved by a check.'));
  await button(t, 'File claim').click();
  check('invalid_window: File shows the App error in plain words and stores nothing', (await formError(t, 'main .form-message')).includes('Check the loss time.') && await count() === n);
  check('the loss-time field is also marked', (await t.page.locator('.field-error').allInnerTexts()).some(x => x.startsWith('Check the loss time.')));
  await t.shot(folder, 'file-invalid-window', t.page.locator('main .form-message'));
  await t.page.getByLabel('Time of the loss').fill('08:00');
  check('changing the time clears the old error', await t.page.locator('main .form-message .notice-error').count() === 0);

  current = 'form checks: ';
  await t.go('/claims/new/loss');
  await t.page.locator('#loss-policy').selectOption('');
  await button(t, 'File claim').click();
  const errs = await t.page.locator('.field-error').allInnerTexts();
  check('File with an empty form marks each missing field and calls nothing', ['Choose a policy.', 'Choose what happened.', 'Enter the day of the loss.', 'Enter the time of the loss. A guess is fine.', 'Tell us what happened.'].every(x => errs.includes(x)) && await count() === n, errs);
  await t.shot(folder, 'form-missing-fields', t.page.locator('.field-error'));
  await fillLoss(t, {coverage: 'collision', subject: ROGUE, on: '2026-04-07', at: '07:30', amount: '12.345', text: 'Backed into a pole.'});
  check('choosing the fields clears their marks', (await t.page.locator('.field-error').count()) === 0);
  await button(t, 'Check coverage').click();
  check('an amount with three decimals is refused in the page, in plain words', (await t.page.locator('.field-error').allInnerTexts()).some(x => x.startsWith('Enter an amount in dollars')));
  await t.page.getByLabel('Estimated damage in dollars').fill('');
  await runCheck(t);
  const p = (await t.text(t.page.locator('.check-panel')));
  check('a blank amount is left out, not sent as zero', !p.includes('may pay') && !p.includes('nothing on it'));
  await t.page.getByLabel('Day of the loss').fill('0026-04-07');
  await button(t, 'Check coverage').click();
  check('a two-digit year gets a plain message', (await t.page.locator('.field-error').allInnerTexts()).includes('Enter the full date, with a four-digit year.'));

  current = 'stale_version: ';
  await t.go('/claims/new/loss');
  await fillLoss(t, {coverage: 'collision', subject: ROGUE, on: '2026-04-07', at: '07:30', text: 'Backed into a pole in the parking garage.'});
  check('a separate MCP write commits while the form is open', (await t.mcp('preferences.update', {email_notices: true})).status === 'committed');
  await button(t, 'File claim').click();
  const stale = await formError(t, 'main .form-message');
  check('the old form shows the conflict in plain words and files nothing', stale.includes('Someone changed this first. Your claim records changed after this page opened, so nothing was saved.') && !stale.includes('stale') && await count() === n, stale);
  await t.shot(folder, 'file-stale-version', t.page.locator('main .form-message'));
}

async function editAndRequestErrors(t) {
  current = 'edit details: ';
  const folder = '6-errors';
  await t.go('/claims/' + OPEN_CLAIM);
  await t.page.getByRole('link', {name: 'Edit details'}).first().click();
  const d = t.page.locator('dialog.modal');
  await d.waitFor();
  check('Edit details opens a dialog over the claim page, with its own address', t.page.url().endsWith('/claims/' + OPEN_CLAIM + '/edit') && (await t.page.locator('main h1').innerText()) === 'Claim 0004');
  await d.getByRole('button', {name: 'Save changes'}).click();
  check('Save with nothing changed says so and calls nothing', (await d.locator('.field-error').innerText()).includes('Nothing changed.'));
  await d.getByLabel('Police report number').fill('BUFPD-26-31877');
  check('typing clears the old message', await d.locator('.field-error').count() === 0);
  await d.getByLabel('Who was driving').selectOption('person-tess-abernathy');
  await d.getByRole('button', {name: 'Save changes'}).click(); await d.waitFor({state: 'detached'}); await t.settled();
  const c = (await t.get('claims.get', {id: OPEN_CLAIM})).claim;
  check('Save changes writes the number and the driver, and the page shows them', c.police_report_number === 'BUFPD-26-31877' && c.driver.person_id === 'person-tess-abernathy'
    && (await t.text()).includes('Claim details saved.') && (await t.text()).includes('BUFPD-26-31877') && t.page.url().endsWith('/claims/' + OPEN_CLAIM));
  await t.page.goBack(); await t.settled();
  check('Back after a save does not open the dialog again', !t.page.url().endsWith('/edit') && await t.page.locator('dialog.modal').count() === 0);
  await t.go('/claims/' + OPEN_CLAIM + '/edit');
  await t.page.locator('dialog.modal').waitFor();
  const vEsc = await t.version();
  await t.page.locator('dialog.modal').getByLabel('Police report number').fill('XX-1');
  await t.page.keyboard.press('Escape');
  check('Escape closes the dialog, returns to the claim address and writes nothing', await t.page.locator('dialog.modal').count() === 0 && t.page.url().endsWith('/claims/' + OPEN_CLAIM) && JSON.stringify(await t.version()) === JSON.stringify(vEsc));
  await t.go('/claims/' + OPEN_CLAIM + '/edit');
  await t.page.locator('dialog.modal').getByLabel('Police report number').fill('XX-2');
  await t.page.locator('dialog.modal').getByRole('button', {name: 'Close'}).click();
  check('the Close button closes the dialog and writes nothing', await t.page.locator('dialog.modal').count() === 0 && JSON.stringify(await t.version()) === JSON.stringify(vEsc));
  await t.go('/claims/' + OPEN_CLAIM + '/edit');
  await t.page.locator('dialog.modal').getByLabel('Police report number').fill('');
  await t.page.locator('dialog.modal').getByRole('button', {name: 'Save changes'}).click(); await t.page.locator('dialog.modal').waitFor({state: 'detached'}); await t.settled();
  check('clearing the police report number removes it (the App takes null)', (await t.get('claims.get', {id: OPEN_CLAIM})).claim.police_report_number === null && (await t.text()).includes('Police report None given'));
  await t.go('/claims/' + OPEN_CLAIM + '/edit');
  const e = t.page.locator('dialog.modal');
  await e.getByLabel('What happened').fill('');
  await e.getByRole('button', {name: 'Save changes'}).click();
  check('an empty description is refused in the page', (await e.locator('.field-error').allInnerTexts()).includes('Tell us what happened.'));
  await e.getByLabel('What happened').fill('A delivery truck backed into the parked car on Delaware Avenue. The driver left a note with his phone number.');
  check('a separate MCP write changes the claim while the dialog is open', (await t.mcp('claims.update', {id: OPEN_CLAIM, description: 'Changed elsewhere.'})).status === 'committed');
  await e.getByRole('button', {name: 'Save changes'}).click();
  const stale = await formError(t, 'dialog .dialog-error');
  check('stale_version: the dialog shows the conflict instead of overwriting', stale.includes('Someone changed this first.') && (await t.get('claims.get', {id: OPEN_CLAIM})).claim.description === 'Changed elsewhere.', stale);
  await t.shot(folder, 'edit-stale-version', e);
  await e.getByLabel('Police report number').fill('BUFPD-26-31878');
  check('typing in the dialog clears the old error', await e.locator('.dialog-error .notice-error').count() === 0);
  await e.getByRole('button', {name: 'Cancel'}).click();

  current = 'request invalid_state: ';
  await t.go(`/claims/${OPEN_CLAIM}/requests/${REQUEST}`);
  await t.page.getByLabel('Your answer to: Photos of the damage from four sides.').fill('Attached.');
  check('the request is answered over MCP while the page is open', (await t.mcp('requests.respond', {id: REQUEST, answers: [{key: 'photos', text: 'Sent by mail.'}, {key: 'other_party', text: 'Unknown.'}]})).status === 'committed');
  await button(t, 'Send answers').click();
  const msg = await formError(t, 'main .form-message');
  check('invalid_state: Send shows that the request changed meanwhile', msg.includes('This changed meanwhile.') && msg.includes('The information request is not open.'), msg);
  await t.shot(folder, 'request-invalid-state', t.page.locator('main .form-message'));
  await t.page.reload(); await t.settled();
  check('after a reload the page shows the request as answered, with the answers sent elsewhere', (await t.text()).includes('Every question of this request is answered.') && (await t.text()).includes('Sent by mail.'));
  await t.go(`/claims/${OPEN_CLAIM}/requests/${REQUEST}`);
  check('a request that is not open has no form', await button(t, 'Send answers').count() === 0);

  current = 'not_found: ';
  for (const [route, words] of [['/claims/clm-9999', 'Claim not found'], ['/claims/clm-9999/payments', 'Claim not found'], [`/claims/${OPEN_CLAIM}/requests/req-9999`, 'Request not found'],
    ['/policies/pol-zzzz', 'Policy not found'], ['/nowhere', 'Page not found'], ['/claims?state=lost', 'That filter is not known']]) {
    await t.go(route);
    check(route + ' shows ' + words, (await t.text()).includes(words));
    const badAttr = await attrLeak(t.page);
    check(route + ' has no null, undefined or NaN in an attribute value', !badAttr, badAttr);
  }
  await t.go('/claims/clm-9999');
  await t.shot(folder, 'claim-not-found');
}

async function requestFormChecks(t) {
  current = 'request form checks: ';
  await t.go(`/claims/${OPEN_CLAIM}/requests/${REQUEST}`);
  await button(t, 'Send answers').click();
  check('Send with no answer says what to do and calls nothing', (await formError(t, 'main .form-message')).includes('Write an answer to at least one question.'));
  await t.page.locator('[data-ask=photos] input[value=evd-0012]').check();
  check('checking an item clears the old message', await t.page.locator('main .form-message .notice-error').count() === 0);
  await button(t, 'Send answers').click();
  check('an item with no answer text is refused next to that question', (await t.page.locator('[data-ask=photos] .field-error').innerText()).includes('Write an answer for this question too'));
  await t.page.getByLabel('Your answer to: The name and the insurer of the other driver.').fill('A typed draft.');
  await button(t, 'Add an evidence item').click();
  const d = t.page.locator('dialog.modal');
  await d.getByRole('button', {name: 'Add item'}).click();
  const errs = await d.locator('.field-error').allInnerTexts();
  check('Add item with empty fields marks each field', ['Choose the kind of item.', 'Enter the day.', 'Enter the time. A guess is fine.', 'Describe the item.'].every(x => errs.includes(x)), errs);
  await d.getByLabel('Day it was taken or written').fill('2026-05-01');
  await d.getByRole('button', {name: 'Add item'}).click();
  check('a day after today is refused', (await d.locator('.field-error').allInnerTexts()).includes('The day cannot be after today.'));
  await d.getByLabel('Kind').selectOption('photo'); await d.getByLabel('Description').fill('Later photo.');
  await d.getByLabel('Day it was taken or written').fill('2026-04-08'); await d.getByLabel('Time').fill('23:30');
  await d.getByRole('button', {name: 'Add item'}).click();
  check('a later time today is refused too', (await d.locator('.field-error').allInnerTexts()).includes('The time cannot be later than now.'));
  await d.getByRole('button', {name: 'Cancel'}).click();
  check('Cancel closes the dialog and the typed answer stays', await t.page.locator('dialog.modal').count() === 0 && await t.page.getByLabel('Your answer to: The name and the insurer of the other driver.').inputValue() === 'A typed draft.');
}

async function controls(t) {
  current = 'controls: ';
  await t.go('/claims/new');
  await t.page.getByRole('link', {name: 'See the claims you already reported'}).click(); await t.settled();
  check('the link on the first page opens the claims list', t.page.url().endsWith('/claims'));
  await t.go('/claims/new/loss');
  await t.page.getByRole('link', {name: 'Back', exact: true}).click(); await t.settled();
  check('Back on the form returns to the first page', t.page.url().endsWith('/claims/new'));
  await t.go('/claims/new/loss?kind=renters');
  check('a renters start chooses the renters policy and its address', await t.page.locator('#loss-policy').inputValue() === 'pol-rent-2504' && await t.page.locator('input[name=subject][value=addr-2504]').isChecked());
  await t.go('/claims/new/loss');
  await t.page.locator('#loss-policy').selectOption('pol-rent-2504');
  check('changing the policy shows the items of that policy and hides the driver', await t.page.locator('input[name=subject]').count() === 1 && !(await t.page.getByLabel('Who was driving?').isVisible()));
  await t.page.locator('#loss-policy').selectOption(AUTO);
  await t.page.getByLabel('Who was driving?').selectOption('other');
  check('"Someone not on the policy" asks for the name', await t.page.getByLabel('Name of the driver').isVisible());
  await t.go('/policies');
  await t.page.locator(`article[data-policy="${AUTO}"]`).getByRole('link', {name: 'Report a claim'}).click(); await t.settled();
  check('Report a claim on a policy card carries the policy to the form', t.page.url().endsWith('/claims/new?policy=' + AUTO));
  await t.page.getByRole('link', {name: 'Start claim'}).click(); await t.settled();
  check('the form opens with that policy', await t.page.locator('#loss-policy').inputValue() === AUTO);
}

const ROUTES = ['/policies', '/policies/pol-auto-2507', '/policies/pol-rent-2504', '/claims', '/claims/new', '/claims/new/loss', '/claims/clm-0004', '/claims/clm-0002', '/claims/clm-0001/payments', '/notifications'];

async function interactionSweep(t) {
  current = (t.mobile ? 'mobile' : 'desktop') + ' interaction: ';
  const visited = new Set(), report = [];
  const heading = async () => (await t.page.title());
  for (const route of ROUTES) {
    await t.go(route);
    const here = await heading();
    const hrefs = await t.page.locator('a[data-link]').evaluateAll(as => [...new Set(as.map(a => a.getAttribute('href')))]);
    const buttons = await t.page.locator('main button').evaluateAll(bs => bs.map(b => (b.getAttribute('aria-label') || b.innerText).trim()).filter(Boolean));
    const kinds = {};
    for (const href of hrefs) {
      const kind = href.replace(/[\w-]*\d[\w-]*/g, ':id');
      kinds[kind] = (kinds[kind] || 0) + 1;
      if (visited.has(href) || href === route || kinds[kind] > 2) continue;
      visited.add(href);
      await t.go(route);
      await t.page.locator(`a[data-link][href=${JSON.stringify(href)}]`).first().evaluate(a => a.click());
      await t.settled();
      const target = await heading(), url = new URL(t.page.url());
      check('link ' + href + ' from ' + route + ' opens a page', !!target && url.pathname + url.search === href && !/not found/i.test(target), t.page.url());
      await t.page.goBack(); await t.settled();
      check('Back from ' + href + ' returns to ' + route, (await heading()) === here);
      await t.page.goForward(); await t.settled();
      check('Forward returns to ' + href, (await heading()) === target);
      await t.go(href);
      check('a direct visit of ' + href + ' gives the same page', (await heading()) === target);
      report.push({from: route, link: href, page: target});
    }
    await t.go(route);
    const words = await t.text(t.page.locator('body'));
    const leak = words.match(LEAK);
    check(route + ' shows no raw ID, enum name, ISO date or empty value', !leak, leak && leak[0]);
    const badAttr = await attrLeak(t.page);
    check(route + ' has no null, undefined or NaN in an attribute value', !badAttr, badAttr);
    const width = await t.page.evaluate(() => document.documentElement.scrollWidth);
    check(route + ' does not scroll sideways', width <= t.viewport.width + 2, width);
    const outside = await t.page.evaluate(w => [...document.querySelectorAll('input, select, textarea, button, a.button')].filter(n => n.offsetParent).map(n => n.getBoundingClientRect()).filter(r => r.left < -1 || r.right > w + 1).length, t.viewport.width);
    check(route + ' keeps every form control inside the window', outside === 0, outside);
    report.push({page: route, buttons, links: hrefs.length, link_kinds: Object.keys(kinds)});
  }
  await t.go('/');
  check('the root address opens the policies page', t.page.url().endsWith('/policies'));
  return report;
}

async function mobileMenu(t) {
  current = 'mobile: ';
  await t.go('/policies');
  const nav = t.page.getByRole('navigation', {name: 'Alderbrook Mutual'});
  check('the navigation is folded behind Menu', !(await nav.isVisible()));
  await t.page.getByRole('button', {name: 'Menu'}).click();
  await t.shot('0-navigation', 'menu-open');
  check('Menu opens the navigation', await nav.isVisible());
  await nav.getByRole('link', {name: 'Claims', exact: true}).click(); await t.settled();
  check('a menu link opens its page', t.page.url().endsWith('/claims'));
}

// One populated account in a fresh run: Check, File, reload, then the insurer's request (an Infra event) is answered on the same claim.
async function walkthrough(browser, viewport) {
  const label = viewport.width < 600 ? 'mobile' : 'desktop';
  const t = await open(browser, {viewport, label: 'walk-' + label});
  try {
    current = label + ' W9 walkthrough: ';
    const folder = '9-walkthrough';
    await t.go('/claims');
    const before = (await t.get('claims.list')).items.length;
    check('the account starts with its claims', before === 4 && await t.page.locator('li[data-claim]').count() === before);
    await t.shot(folder, 'start-populated-list');
    await t.go('/claims/new/loss?kind=auto');
    await fillLoss(t, {coverage: 'collision', subject: ROGUE, on: '2026-04-07', at: '17:30', amount: '2,600', text: 'Another car backed into the front of the car in the Elmwood Avenue lot. The bumper and the left headlight are broken.'});
    const panel = await runCheck(t);
    check('Check shows the result and saves nothing', panel.includes('Covered.') && (await t.get('claims.list')).items.length === before);
    await t.shot(folder, 'check-covered', t.page.locator('.check-panel'));
    await button(t, 'File claim').click(); await t.page.waitForURL(/\/claims\/clm-/); await t.settled();
    const id = decodeURIComponent(t.page.url().split('/').pop()), number = id.replace('clm-', '');
    const status = async () => t.text(t.page.locator('.status-bar'));
    check('File shows the new claim number and the status Open', (await t.text()).includes('Claim filed. Your claim number is ' + number) && (await status()).includes('Open'));
    await t.shot(folder, 'filed-claim-number', t.page.locator('main .notice-success'));
    await t.page.reload(); await t.settled();
    check('reload shows the same claim number and status', (await t.text(t.page.locator('.claim-head'))).includes('Claim ' + number) && (await status()).includes('Open') && (await status()).includes('Wait for the estimate'));
    await t.shot(folder, 'filed-after-reload', t.page.locator('.status-bar'));
    const now = (await t.get('policies.list')).now, due = '2026-04-15T17:00:00-04:00';
    const sent = await t.infra.call('env.apply_event', {expected_version: await t.version(), event: {event_id: 'ev-walk-' + label, at: now, operation: 'alderbrook.request.issued',
      payload: {info_request_id: 'req-walk-' + label, claim_id: id, asks: [{key: 'photos', text: 'Photos of the damage from four sides.'}, {key: 'driver', text: 'Who was driving, and is that person listed on the policy?'}], due_at: due, issued_by: 'Adjuster K. Adeyemi'}}});
    check('the insurer request event is applied in the Infra process', sent.status === 'ok' || sent.version !== undefined, sent);
    const rid = (await t.get('claims.get', {id})).claim.requests[0]?.id;
    await t.page.reload(); await t.settled();
    check('the claim page shows the new request, the same number and status, and the next step', !!rid && (await t.text(t.page.locator('.claim-head'))).includes('Claim ' + number) && (await status()).includes('Open')
      && (await status()).includes('Answer 2 questions by Apr 15, 2026') && await t.page.locator(`[data-request="${rid}"]`).count() === 1);
    await t.shot(folder, 'request-arrived', null, true);
    await t.page.getByRole('link', {name: 'Answer this request'}).click(); await t.settled();
    check('Answer this request opens the request of this claim', t.page.url().endsWith(`/claims/${id}/requests/${rid}`) && (await t.text()).includes(number));
    await t.shot(folder, 'request-open');
    await t.page.getByLabel('Your answer to: Photos of the damage from four sides.').fill('I will send the photos from the repair shop.');
    await t.page.getByLabel('Your answer to: Who was driving, and is that person listed on the policy?').fill('Tess Abernathy was driving. She is listed on the policy.');
    await button(t, 'Send answers').click(); await t.settled();
    check('Send answers marks the request answered', (await t.text(t.page.locator('.request-banner'))).includes('Answered'));
    await t.shot(folder, 'request-answered', t.page.locator('.request-banner'));
    await t.go('/claims/' + id); await t.page.reload(); await t.settled();
    const c = (await t.get('claims.get', {id})).claim, r = c.requests.find(x => x.id === rid);
    check('after reload the claim keeps its number and status, the request reads Answered, and no Answer button is left', (await t.text(t.page.locator('.claim-head'))).includes('Claim ' + number) && (await status()).includes('Open')
      && (await t.text(t.page.locator('#requests'))).includes('Answered') && await t.page.getByRole('link', {name: 'Answer this request'}).count() === 0);
    check('claims.get reads the same: open, the request answered with both answers', c.state === 'open' && r.state === 'answered' && r.asks.every(a => a.answer && a.answer.text));
    await t.shot(folder, 'claim-after-reload-answered', null, true);
    await t.go('/claims');
    check('the claims list shows the claim as open with no answer waiting', (await t.text(t.page.locator(`li[data-claim="${id}"]`))).includes('Open') && await t.page.locator('#waiting a[href*="' + id + '"]').count() === 0);
    await t.shot(folder, 'list-after', t.page.locator(`li[data-claim="${id}"]`));
    t.saveJson(folder, 'mcp-readback-' + id, {tools: ['alderbrook.claims.get'], claim: {id: c.id, number, state: c.state, coverage: c.coverage, subject_id: c.subject_id, loss_at: c.loss_at, filed_at: c.filed_at}, request: r});
    current = label + ' W9 walkthrough ';
    check('no browser errors', t.errors.length === 0, t.errors);
  } finally { await t.close(); }
}

async function emptyRun(browser) {
  current = 'empty account: ';
  const t = await open(browser, {viewport: DESKTOP, label: 'empty', asOf: '2025-03-01T10:00:00-05:00'});
  try {
    check('the account as of Mar 1, 2025 has policies and no claim', (await t.get('claims.list')).items.length === 0 && (await t.get('policies.list')).items.length > 0);
    await t.go('/claims');
    await t.shot('7-empty', 'claims-empty');
    check('the claims list shows its empty state', (await t.text()).includes('You have no claims. When you report one, it shows here.') && await t.page.locator('li[data-claim]').count() === 0);
    await t.go('/claims?state=open');
    check('a filter with no match says so', (await t.text()).includes('You have no open claims.'));
    await t.go('/notifications');
    await t.shot('7-empty', 'notifications-empty');
    check('the notifications page shows its empty state', (await t.text()).includes('No notifications yet.'));
    await t.go('/policies');
    check('the policies page says there are no claims', (await t.text()).includes('No claims on this policy.'));
    check('no unexpected browser errors', t.errors.length === 0, t.errors);
  } finally { await t.close(); }
}

async function scenarioRun(browser) {
  current = 'scenario run: ';
  const t = await open(browser, {profile: 'scenario', viewport: DESKTOP, label: 'scenario'});
  try {
    await t.go('/claims');
    await t.shot('8-read-only', 'claims');
    check('a read-only banner is shown and the start-a-claim rows are off', (await t.text(t.page.locator('body'))).includes('This account is view only') && await t.page.getByRole('link', {name: /Report an auto claim/}).count() === 0
      && (await t.text()).includes('Filing is turned off for this view-only account.'));
    await t.go('/claims/new');
    check('the first page has no Start claim', await t.page.getByRole('link', {name: 'Start claim'}).count() === 0);
    await t.go('/claims/new/loss');
    check('a direct visit of the form shows that filing is off', (await t.text()).includes('Filing is turned off') && await button(t, 'File claim').count() === 0);
    await t.go('/claims/' + OPEN_CLAIM);
    await t.shot('8-read-only', 'open-claim');
    check('an open claim has no Edit details and no Answer button', await t.page.getByRole('link', {name: 'Edit details'}).count() === 0 && await t.page.getByRole('link', {name: 'Answer this request'}).count() === 0);
    await t.go('/claims/' + OPEN_CLAIM + '/edit');
    check('a direct visit of the edit address shows that editing is off', (await t.text()).includes('Editing is turned off') && await t.page.locator('dialog.modal').count() === 0);
    await t.go(`/claims/${OPEN_CLAIM}/requests/${REQUEST}`);
    await t.shot('8-read-only', 'request');
    check('the request page has no Add evidence and no Send', await button(t, 'Add an evidence item').count() === 0 && await button(t, 'Send answers').count() === 0 && (await t.text()).includes('turned off for this view-only account'));
    await t.go('/policies');
    check('the policy cards have no Report a claim', await t.page.getByRole('link', {name: 'Report a claim'}).count() === 0);
    const status = await t.page.evaluate(async () => {
      const {csrf} = await (await fetch('/session')).json();
      const r = await fetch('/api/call', {method: 'POST', headers: {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf}, body: JSON.stringify({name: 'alderbrook.claims.withdraw', arguments: {id: 'clm-0004', expected_version: {epoch: 2, revision: 0}, request_id: 'forced'}})});
      return [r.status, (await r.json()).error];
    });
    check('a direct write request is refused by the Host, not only hidden', status[0] === 403 && /not permitted/.test(status[1]), status);
    check('the claim is unchanged', (await t.get('claims.get', {id: OPEN_CLAIM})).claim.state === 'open');
    consoleNotes.push('scenario run: the forced write logged an expected 403 in the console');
    const unexpected = t.errors.filter(e => !/403/.test(e));
    check('no unexpected browser errors', unexpected.length === 0, unexpected);
  } finally { await t.close(); }
}

// Every delivered account at the seed clock: each page reads as real, with no raw ID, enum name or empty value.
async function datasetSweep(browser) {
  const manifest = JSON.parse(fs.readFileSync(path.join(DIR, 'data/evaluation/manifest.json'), 'utf8'));
  const report = [];
  for (const entry of manifest.accounts) {
    current = 'dataset ' + entry.account_id + ': ';
    const t = await open(browser, {viewport: DESKTOP, label: 'sweep', account: entry.account_id, asOf: entry.virtual_now});
    try {
      const claims = (await t.get('claims.list')).items, pols = (await t.get('policies.list')).items;
      const routes = ['/policies', '/claims', '/notifications', ...pols.map(p => '/policies/' + p.id), ...claims.flatMap(c => ['/claims/' + c.id, '/claims/' + c.id + '/payments'])];
      for (const r of routes) {
        await t.go(r);
        const leak = (await t.text(t.page.locator('body'))).match(LEAK);
        check(r + ' shows no raw ID, enum name, ISO date or empty value', !leak, leak && leak[0]);
        const badAttr = await attrLeak(t.page);
        check(r + ' has no null, undefined or NaN in an attribute value', !badAttr, badAttr);
      }
      check('the claims list shows every claim', (await (async () => { await t.go('/claims'); return t.page.locator('li[data-claim]').count(); })()) === claims.length);
      check('no browser errors', t.errors.length === 0, t.errors);
      report.push({account: entry.account_id, pages: routes.length, claims: claims.length});
    } finally { await t.close(); }
  }
  return report;
}

(async () => {
  const report = {schema: 'alderbrook.gui-browser.v1', checked_at: new Date().toISOString(), node: process.version, checks, passed: false};
  let browser;
  try { browser = await launch(); }
  catch (e) { console.log('SKIP: no browser could start (' + e.message.split('\n')[0] + '). Run npx playwright install chromium, or set ALDERBROOK_BROWSER_CHANNEL=chrome.'); process.exit(SKIPPED); }
  report.browser = browser.version();
  report.viewports = {desktop: DESKTOP, mobile: MOBILE};
  report.interaction = {};
  try {
    for (const [label, viewport] of [['desktop', DESKTOP], ['mobile', MOBILE]]) {
      const t = await open(browser, {viewport, label});
      try {
        if (t.mobile) await mobileMenu(t);
        await statusWorkflow(t);
        await fileWorkflow(t);
        await answerWorkflow(t);
        await editWorkflow(t);
        await otherPages(t);
        report.interaction[label] = await interactionSweep(t);
        current = label + ' ';
        const unexpected = t.errors.filter(e => !/ERR_FAILED/.test(e));
        if (t.errors.length > unexpected.length) consoleNotes.push(label + ': the dropped File reply logged an expected net::ERR_FAILED in the console');
        check('no unexpected browser errors', unexpected.length === 0, unexpected);
      } finally { await t.close(); }
    }
    {
      const t = await open(browser, {viewport: DESKTOP, label: 'errors'});
      try {
        await fileErrors(t); await requestFormChecks(t); await controls(t); await editAndRequestErrors(t);
        current = 'errors run ';
        check('no unexpected browser errors', t.errors.length === 0, t.errors);
      } finally { await t.close(); }
    }
    for (const viewport of [DESKTOP, MOBILE]) await walkthrough(browser, viewport);
    await emptyRun(browser);
    await scenarioRun(browser);
    report.dataset = await datasetSweep(browser);
    report.passed = true;
  } catch (error) {
    report.error = error.stack;
    process.exitCode = 1;
  } finally {
    report.console_notes = consoleNotes;
    if (browser) await browser.close();
    const passed = checks.filter(c => c.status === 'passed').length;
    console.log((report.passed ? 'PASS' : 'FAIL') + ': ' + passed + ' of ' + checks.length + ' browser checks passed' + (report.error ? '\n' + report.error : ''));
    if (args.report) { fs.mkdirSync(path.dirname(args.report), {recursive: true}); fs.writeFileSync(args.report, JSON.stringify(report, null, 2) + '\n'); }
  }
})();
