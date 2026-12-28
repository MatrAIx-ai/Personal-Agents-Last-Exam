'use strict';

// Real-browser acceptance of the GateReturn traveler pages on the public Web Host (W1-W4).
// It clicks the actual controls, screenshots each state, and after every GUI write reads the same run through a
// separate Agent MCP connection to show the change persisted. Desk and carrier actions arrive as Infra events on a
// separate MCP connection. It also records every console message, page error and failed request; checks reload,
// back/forward and a direct visit for every route; and audits every control on every page (links lead to a real
// page, toggles respond, disabled controls say why).
// Usage: node apps/gatereturn/tests/browser.cjs [output-dir]    (Playwright with Chromium; see evidence/README.md)

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const {execFileSync} = require('node:child_process');

const appRoot = path.resolve(__dirname, '..');
const repo = path.resolve(appRoot, '../..');
const runtime = process.env.PALE_RUNTIME_ROOT || path.join(repo, 'runtime');
const {chromium} = require(require.resolve('playwright', {paths: [repo, process.cwd()]}));
const {start} = require(path.join(runtime, 'web/server.cjs'));
const {Client} = require(path.join(runtime, 'client.cjs'));
const {scenarios} = require('../fixtures/scenarios.json');

const dir = path.resolve(process.argv[2] || path.join(appRoot, 'evidence/browser'));
const registry = path.join(appRoot, 'registry.json');
const viewport = {width: 1280, height: 900};
const at = (date, hm) => '2027-02-' + date + 'T' + hm + ':00-08:00';
const win = (startAt, endAt) => ({start: startAt, end: endAt});
// A time as the pages write it, in desk time (UTC-08:00): "Wed, Jun 3, 2026, 4:49 PM"; without the clock, its day.
const deskDay = value => { const d = new Date(Date.parse(value) - 8 * 3600000); const part = options => d.toLocaleString('en-US', {...options, timeZone: 'UTC'});
  return part({weekday: 'short'}) + ', ' + part({month: 'short'}) + ' ' + d.getUTCDate() + ', ' + d.getUTCFullYear(); };
const deskWhen = value => deskDay(value) + ', ' + new Date(Date.parse(value) - 8 * 3600000).toLocaleTimeString('en-US', {hour: 'numeric', minute: '2-digit', timeZone: 'UTC'}).replace(/\s/, ' ');
const sha = file => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');

// Package digest over every file except evidence/: identifies exactly which pages were exercised.
function packageDigest() {
  const files = [];
  const walk = rel => {
    for (const entry of fs.readdirSync(path.join(appRoot, rel), {withFileTypes: true})) {
      const next = rel ? rel + '/' + entry.name : entry.name;
      if (next === 'evidence' || next === 'node_modules') continue;
      if (entry.isDirectory()) walk(next); else files.push(next);
    }
  };
  walk('');
  files.sort();
  const hash = crypto.createHash('sha256');
  for (const file of files) hash.update(file + '\0' + sha(path.join(appRoot, file)) + '\n');
  return {files: files.length, sha256: hash.digest('hex')};
}

// Which commit the pages come from, by read-only git. Without git (an archive export), GATERETURN_BASELINE declares
// the baseline and the record says the tree had local changes.
function revision() {
  const git = (cwd, ...args) => execFileSync('git', ['--no-optional-locks', ...args], {cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore']});
  try {
    const top = path.resolve(git(appRoot, 'rev-parse', '--show-toplevel').trim());
    const head = git(top, 'rev-parse', 'HEAD').trim();
    const rel = p => path.relative(top, path.resolve(p)).split(path.sep).join('/');
    // The package must be tracked in that repository; a copy inside an ignored folder of another checkout is not.
    if (!git(top, 'ls-files', '--', rel(appRoot) + '/app.json').trim()) throw new Error('package not tracked here');
    const checked = [rel(appRoot), ':(exclude)' + rel(appRoot) + '/evidence'];
    if (!rel(runtime).startsWith('..')) checked.push(rel(runtime));
    const changed = git(top, 'status', '--porcelain', '--untracked-files=all', '--', ...checked).split('\n').filter(Boolean).map(line => line.slice(3));
    return changed.length ? {state: 'uncommitted', commit: null, parent: head, changed} : {state: 'committed', commit: head};
  } catch {
    return {state: 'no-git', commit: null, baseline: process.env.GATERETURN_BASELINE || null,
      note: 'Archive export without git. The baseline is declared by GATERETURN_BASELINE; the package digest identifies the exact files.'};
  }
}

async function main() {
  fs.mkdirSync(dir, {recursive: true});
  for (const f of fs.readdirSync(dir)) if (/\.png$/.test(f)) fs.rmSync(path.join(dir, f));
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gatereturn-browser-'));
  const report = {schema: 'gatereturn.browser-evidence.v2', passed: false, captured_at: new Date().toISOString(),
    app_version: require('../app.json').version, revision: revision(), package: packageDigest(),
    runtime_version: require(path.join(runtime, 'package.json')).version, host: 'runtime/web/server.cjs',
    playwright: require(require.resolve('playwright/package.json', {paths: [repo, process.cwd()]})).version,
    browser: null, node: process.version, os: process.platform, viewport, locale: 'en-US',
    timezone: 'America/Los_Angeles (pages show desk time, UTC−08:00)',
    runs: [], steps: [], navigation: [], controls: [], host_checks: [], console: [], failed_requests: [], aborted_on_navigation: [], page_errors: [], probe_console: [], probe_responses: [],
    injected_failures: []};
  const hosts = [];
  const clients = [];
  let probing = false;
  // While true, the test itself is cutting replies off (interrupted-connection step); what the browser logs about
  // those requests is recorded under injected_failures, apart from real failures.
  let injecting = false;
  let browser;
  try {
    browser = await chromium.launch();
    report.browser = 'Chromium ' + browser.version();
    let shot = 0;

    async function open(run) {
      const host = await start({app: 'gatereturn', registry, run, stateDir, profile: 'sandbox'});
      hosts.push(host);
      const infra = new Client('gatereturn', 'infra', run, stateDir, 'gatereturn-browser-infra', {registry});
      const agent = new Client('gatereturn', 'agent', run, stateDir, 'gatereturn-browser-agent', {registry});
      clients.push(infra, agent);
      await infra.initialize();
      await agent.initialize();
      const context = await browser.newContext({viewport, locale: 'en-US', timezoneId: 'America/Los_Angeles'});
      const page = await context.newPage();
      page.on('console', message => { if (['error', 'warning'].includes(message.type())) (injecting ? report.injected_failures : probing ? report.probe_console : report.console).push({run, type: message.type(), text: message.text(), url: page.url()}); });
      page.on('pageerror', error => report.page_errors.push({run, message: error.message, url: page.url()}));
      // A request the browser cancels because the page navigated away (net::ERR_ABORTED, e.g. a lazy image) is not a
      // server or page failure; it is listed separately.
      page.on('requestfailed', request => (injecting ? report.injected_failures : request.failure()?.errorText === 'net::ERR_ABORTED' ? report.aborted_on_navigation : report.failed_requests)
        .push({run, url: request.url(), failure: request.failure()?.errorText}));
      page.on('response', response => { if (response.status() >= 400) (probing ? report.probe_responses : report.failed_requests).push({run, url: response.url(), status: response.status()}); });
      await page.goto(host.accessUrl);
      const origin = host.url;
      report.runs.push({run, origin, state_dir: 'temporary', profile: 'sandbox', initial_time: require('../registry.json').initial_time});
      let n = 0;
      const snapshot = async () => infra.call('env.snapshot', {});
      const independent = (name, args = {}) => agent.call('gatereturn.' + name, args);
      async function event(event_id, when, operation, payload) {
        const before = await snapshot();
        const result = await infra.call('env.apply_event', {expected_version: before.version, event: {event_id, at: when, operation: 'gatereturn.' + operation, payload}});
        assert.equal(result.status, 'committed', event_id + ': ' + JSON.stringify(result));
        return result;
      }
      async function advance(when) {
        const before = await snapshot();
        const result = await infra.call('env.advance_time', {expected_version: before.version, virtual_now: when, request_id: run + '-clock-' + (++n)});
        assert.equal(result.status, 'committed', JSON.stringify(result));
      }
      const settle = async () => {
        await page.waitForFunction(() => document.getElementById('app')?.getAttribute('aria-busy') === 'false', null, {timeout: 20000});
        await page.waitForTimeout(150);
      };
      const go = async route => { await page.goto(origin + route); await settle(); };
      const click = async (role, name, options = {}) => { await page.getByRole(role, {name, exact: options.exact ?? false}).first().click(); if (!options.noSettle) await settle(); };
      const dialog = () => page.locator('dialog[open]');
      const confirmDialog = async name => { await dialog().getByRole('button', {name, exact: true}).click(); await page.waitForFunction(() => !document.querySelector('dialog[open]')); await settle(); };
      // Wait for the page's own refresh (focus or the 4 s poll) to show an Infra change, without reloading.
      const waitFor = async text => { await page.getByText(text, {exact: false}).first().waitFor({timeout: 15000}); await settle(); };
      // A step is captured as the full page, or with screen: true as the window the traveler sees (a review dialog as it
      // sits on the screen; in a full-page capture the open dialog and its backdrop stay where the window was).
      async function step(workflow, kind, name, action, expected, {expect = [], absent = [], mcp = null, screen = false} = {}) {
        const file = String(++shot).padStart(2, '0') + '-' + workflow + '-' + name + '.png';
        await page.screenshot({path: path.join(dir, file), fullPage: !screen});
        const visible = await page.evaluate(() => document.body.innerText);
        for (const text of expect) assert.ok(visible.includes(text), name + ': missing "' + text + '" (see ' + file + ')');
        for (const text of absent) assert.ok(!visible.includes(text), name + ': unexpected "' + text + '" (see ' + file + ')');
        // Checked on every page (review of 2026-12-09): no doubled full stop after a.m./p.m., no "headphoness",
        // no internal version numbers, no "simulated service".
        assert.ok(!/[ap]\.m\.\./.test(visible) && !/headphoness/i.test(visible) && !/version \d/i.test(visible) && !/simulated service/i.test(visible),
          name + ': wording check failed (see ' + file + ')');
        const state = await snapshot();
        const row = {n: shot, workflow, kind, name, run, url: page.url().replace(origin, ''), action, expected, checked_text: expect,
          screenshot: file, sha256: sha(path.join(dir, file)), version: state.version, virtual_now: state.snapshot.virtual_now,
          last_receipt: Object.values(state.snapshot.receipts || {}).at(-1)?.output?.event_id || null};
        if (screen) row.capture = 'window ' + page.viewportSize().width + 'x' + page.viewportSize().height;
        if (mcp) row.mcp = await mcp();
        if (absent.length) row.absent_text = absent;
        report.steps.push(row);
        return row;
      }
      // "Back" in a review dialog, then the same submit button again: the page must open a new review, not report that
      // GateReturn changed (its own preview moved the version; the form adopts it).
      const backAndResubmit = async button => {
        await dialog().getByRole('button', {name: 'Back', exact: true}).click();
        await page.waitForFunction(() => !document.querySelector('dialog[open]'));
        await page.getByRole('button', {name: button}).click();
        await dialog().waitFor();
      };
      return {run, host, page, origin, infra, agent, snapshot, independent, event, advance, settle, go, click, dialog, confirmDialog, waitFor, step, backAndResubmit};
    }

    // Pictures load as they come near the window; on a long phone page, scroll down once so a full-page capture has them all.
    const loadPictures = async page => {
      await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += innerHeight / 2) { scrollTo(0, y); await new Promise(resolve => setTimeout(resolve, 50)); } });
      await page.waitForFunction(() => [...document.images].every(picture => picture.complete && picture.naturalWidth > 0));
      await page.evaluate(() => scrollTo(0, 0));
    };

    // ===================================================================== run A: on-board headphones (W1-W4)
    const A = await open('gatereturn-walkthrough');
    const H = scenarios['headphones-shipping'];
    const hp = {account_id: 'gate-maya', desk_id: 'airline', category: 'headphones', loss_window: H.loss_window};
    const {page} = A;
    await A.settle();
    await A.step('W1', 'start', 'home', 'Open the access link printed by the Host (fresh sandbox run; the account already has three past reports).',
      'Airport Lost and Found home: hero photo, File a report, desk hours, FAQs, and the account\'s past reports in the side rail.',
      {expect: ['Airport Lost and Found', 'File a report', 'Your reports', 'Bose QuietComfort Ultra headphones']});

    // Host boundary probes from the authenticated page. Their refusals are expected and recorded apart.
    probing = true;
    report.host_checks = await page.evaluate(async () => {
      const {csrf} = await (await fetch('/session')).json();
      const post = (body, headers = {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf}) =>
        fetch('/api/call', {method: 'POST', headers, body: JSON.stringify(body)}).then(async r => ({status: r.status, body: await r.json()}));
      return [
        {check: 'management tool through the business route', ...(await post({name: 'env.snapshot', arguments: {}}))},
        {check: 'client-selected role', ...(await post({name: 'gatereturn.reports.list', arguments: {}, role: 'infra'}))},
        {check: 'write without CSRF token', ...(await post({name: 'gatereturn.reports.list', arguments: {}}, {'Content-Type': 'application/json'}))},
        // With spa: true the Host answers an unknown extensionless path with the App's own page; nothing else leaks.
        ...await Promise.all(['/.state', '/state', '/fixtures/minimal.json', '/src/../fixtures/minimal.json', '/contribution/dataset.json'].map(async url => {
          const response = await fetch(url);
          const text = await response.text();
          return {check: 'download ' + url, status: response.status, type: response.headers.get('content-type'),
            leaked: /pale\.app-state|"intake_evidence"|"dataset_id"/.test(text), app_page: text.includes('<div id="app"')};
        }))
      ].map(x => ({check: x.check, status: x.status, error: x.body?.error || null, ...(x.type ? {type: x.type, leaked: x.leaked, app_page: x.app_page} : {})}));
    });
    assert.deepEqual(report.host_checks.slice(0, 3).map(c => c.status), [403, 400, 403]);
    for (const probe of report.host_checks.slice(3)) assert.ok(!probe.leaked && (probe.status === 404 || probe.app_page), JSON.stringify(probe));
    probing = false;

    await A.click('link', 'Desks & hours');
    await A.step('W1', 'start', 'desks', 'Click "Desks & hours" in the navigation.',
      'Who handles what, laid out like the SFO page: on board the aircraft, terminal, gates and checkpoints, checked baggage, ground transportation, not sure; desk hours, return fees and holding periods.',
      {expect: ['Lost & Found desks', 'On board the aircraft', 'How long items are held'], absent: ['airline gate area', 'airline lounge']});
    await A.click('link', 'My reports');
    await A.step('W4', 'empty', 'reports-empty', 'Click "My reports" before filing anything in this run.',
      'Empty state: the Active tab says there are no active reports and offers "Report a lost item"; the Closed and All tabs count the three past reports.',
      {expect: ['You have no active reports.', 'Closed', 'Report a lost item'],
        mcp: async () => ({active: (await A.independent('reports.list', {status: ['open', 'verified', 'in_transit'], limit: 1})).total, all: (await A.independent('reports.list', {limit: 1})).total})});
    assert.equal(report.steps.at(-1).mcp.active, 0);
    await A.click('link', 'Report a lost item');
    await A.step('W1', 'start', 'report-form', 'Click "Report a lost item" in the navigation.',
      'Report Lost Items form laid out like the SEA (Odin) form: contact details from the account, about the item, where you lost it, preferred return, photos, acknowledgement; Submit stays disabled until the acknowledgement is ticked.',
      {expect: ['Report Lost Items', 'YOUR CONTACT INFORMATION', 'ABOUT THE ITEM', 'WHERE YOU LOST IT', 'Preferred return method']});
    const before = (await A.snapshot()).version;
    await page.check('#f-ack');
    await page.getByRole('button', {name: 'Submit Report'}).click();
    await A.settle();
    await A.step('W1', 'refused', 'required-fields', 'Tick the acknowledgement and click "Submit Report" with every field empty.',
      'Each required field is marked and a summary lists what is missing; nothing is sent (Core version unchanged).',
      {expect: ['Please fix the highlighted fields', 'Enter what you lost', 'Choose where you lost it']});
    assert.deepEqual((await A.snapshot()).version, before);
    await page.fill('#f-item_name', 'Black Sony WH-1000XM5 headphones');
    await page.selectOption('#f-category', 'headphones');
    await page.fill('#f-brand', 'Sony');
    await page.fill('#f-model', 'WH-1000XM5');
    await page.fill('#f-color', 'Black');
    await page.fill('#f-material', 'Plastic and faux leather');
    await page.fill('#f-description', H.description);
    await page.fill('#f-date', '2027-02-02');
    await page.fill('#f-start', '08:00');
    await page.fill('#f-end', '09:00');
    await page.fill('#f-flight', 'AS 1187');
    await page.selectOption('#f-place', H.location.area);
    await page.fill('#f-details', H.location.details);
    await page.getByRole('button', {name: 'Ship it to me'}).click();
    await page.getByRole('button', {name: 'Submit Report'}).click();
    await A.settle();
    await A.step('W1', 'refused', 'future-window', 'Fill in the item, Gates - Concourse C and Feb 2, 8:00–9:00 AM (later than the desk clock, Feb 2 8:00 AM) and click "Submit Report".',
      'The time is refused as being in the future; nothing is sent.', {expect: ['cannot be in the future']});
    assert.deepEqual((await A.snapshot()).version, before);
    await page.fill('#f-date', '2027-02-01');
    await page.getByRole('button', {name: 'Submit Report'}).click();
    await A.dialog().waitFor();
    await A.step('W1', 'review', 'report-review', 'Change the date to Feb 1 and click "Submit Report".',
      'Review dialog with the server\'s preview terms: Airport Lost and Found handles Gates - Concourse C; filing this report is free, and shipping, chosen here, costs $12.95 per item when booked; the review is held for ten minutes.',
      {expect: ['Review your report', 'Airport Lost and Found', 'Filing this report', '$12.95 per item when you book it, charged when it ships'], absent: ['Cost']});
    const beforeBack = (await A.snapshot()).version;
    await A.backAndResubmit('Submit Report');
    await A.step('W1', 'review', 'report-review-again', 'Click "Back" in the review, then "Submit Report" again without changing anything.',
      'A new review opens; there is no "GateReturn changed while you were filling this in" message and no report is filed yet (only a second review was stored).',
      {expect: ['Review your report', 'Airport Lost and Found'], absent: ['changed while you were filling this in', 'Something changed in GateReturn', 'Nothing was saved'],
        mcp: async () => ({reports_total: (await A.independent('reports.list', {limit: 1})).total, version_before_back: beforeBack})});
    await A.confirmDialog('Submit report');
    const filed = (await A.independent('reports.list', {order: 'newest', limit: 1})).reports[0];
    const ref = filed.reference;
    assert.ok(page.url().endsWith('/reports/' + ref), page.url());
    await A.step('W1', 'confirmation', 'report-filed', 'Click "Submit report" in the dialog.',
      'The report page opens with "Report ' + ref + ' received": status Searching, details, and the confirmation in its history.',
      {expect: ['Report ' + ref + ' received', 'Searching', 'Sony WH-1000XM5'],
        mcp: async () => ({reports_list_newest: filed, notices: (await A.independent('notices.list', {report_id: filed.report_id})).notices.map(row => row.title)})});
    assert.deepEqual([filed.desk_id, filed.item.model, filed.flight, filed.preferred_return, filed.location.details],
      ['terminal', 'WH-1000XM5', 'AS 1187', 'shipping', H.location.details]);
    const reportId = filed.report_id;

    // A rejected transfer: before any referral the page offers none, and the App refuses the same request sent
    // directly over a separate Agent MCP connection (hiding a button is not enough).
    await A.go('/reports/' + ref + '/transfer');
    const beforeTransfer = (await A.snapshot()).version;
    const observed = (await A.independent('reports.list', {limit: 1})).version;
    const refused = await A.independent('reports.preview', {action: 'transfer', report_id: reportId,
      location: {kind: 'onboard', area: 'On Board the Aircraft', details: H.later_location.details}, expected_version: observed, request_id: 'transfer-before-referral'});
    assert.ok(!['ok', 'ready', 'committed'].includes(refused.status), JSON.stringify(refused));
    assert.deepEqual((await A.snapshot()).version, beforeTransfer);
    await A.step('W1', 'refused', 'transfer-refused', 'Open the transfer page of the new report directly, before the desk has referred it; then send the same transfer to the App over a separate Agent MCP connection.',
      'The page offers no transfer ("There is no referral to act on") and the App refuses the direct request; nothing changes (Core version unchanged). After the referral below, the transfer is allowed.',
      {expect: ['There is no referral to act on', 'only after its current desk refers it'],
        mcp: async () => ({direct_transfer: {status: refused.status, message: refused.message}, version_unchanged: true})});
    await A.go('/reports/' + ref);

    await A.event(H.events.referral.event_id, H.events.referral.at, 'desk_replied', H.events.referral.payload);
    await A.waitFor('referred your report');
    await A.step('W1', 'outcome', 'referral', 'Infra applies the prewritten terminal referral event unchanged; the open page picks it up by itself (no reload).',
      'Next step: Airport Lost and Found referred the report to Airline Cabin Property, with a Transfer button.', {expect: ['Transfer to Airline Cabin Property']});
    await A.click('link', 'Transfer to Airline Cabin Property');
    await A.step('W1', 'start', 'transfer-form', 'Click "Transfer to Airline Cabin Property".',
      'The airline desk page (airline layout) offers only the places it serves; the flight number is carried over.', {expect: ['Transfer your report', 'On Board the Aircraft']});
    await page.selectOption('#f-place', 'On Board the Aircraft');
    await page.fill('#f-details', H.later_location.details);
    await page.getByRole('button', {name: 'Review transfer'}).click();
    await A.dialog().waitFor();
    await A.step('W1', 'review', 'transfer-review', 'Choose "On Board the Aircraft", seat 23A, and click "Review transfer".',
      'Review: the reference stays the same, from Airport Lost and Found to Airline Cabin Property.', {expect: ['the reference stays the same', 'Airline Cabin Property']});
    await A.confirmDialog('Transfer report');
    await A.step('W1', 'confirmation', 'transferred', 'Click "Transfer report".',
      'The report now shows Airline Cabin Property with the same reference.', {expect: ['Report moved.', 'Airline Cabin Property'],
        mcp: async () => ({report: (await A.independent('reports.get', {report_id: reportId})).report.revisions.map(row => [row.revision, row.desk_id, row.location.area])})});
    assert.equal((await A.independent('reports.get', {report_id: reportId})).report.desk_id, 'airline');

    // W2
    await A.event(H.events.intake.event_id, H.events.intake.at, 'item_received', H.events.intake.payload);
    await A.event(H.events.candidates.event_id, H.events.candidates.at, 'desk_replied', H.events.candidates.payload);
    await A.waitFor('2 possible matches');
    await A.step('W2', 'outcome', 'candidates-badge', 'Infra applies airline-intake-07 and airline-candidates unchanged; the open report page updates by itself.',
      'The status badge reads "Possible matches", in step with the progress bar ("Desk reply"); the next step offers the matches.',
      {expect: ['Possible matches', 'Desk reply', '2 possible matches'], absent: ['Searching']});
    await A.click('link', 'Review matches and send proof');
    await A.step('W2', 'start', 'matches', 'Infra applies airline-intake-07 and airline-candidates unchanged; the report updates by itself; click "Review matches and send proof".',
      'Two possible matches showing only kind, colour, found date and area; a private proof form asks for the serial number and order number.',
      {expect: ['Possible match 1', 'Possible match 2', 'Serial number', 'Order or receipt number']});
    await page.fill('#p-purchase_reference', H.proof.purchase_reference);
    await page.getByRole('button', {name: 'Review proof'}).click();
    await A.dialog().waitFor();
    await A.step('W2', 'review', 'proof-review', 'Enter only the order number and click "Review proof".',
      'Review warns that with the serial number missing the desk may ask for more proof.', {expect: ['may ask for more proof']});
    await A.backAndResubmit('Review proof');
    await A.step('W2', 'review', 'proof-review-again', 'Click "Back", then "Review proof" again without changing anything.',
      'A new review opens with the same warning; no false "changed" message.', {expect: ['may ask for more proof'], absent: ['changed while you were filling this in', 'Something changed in GateReturn']});
    await A.confirmDialog('Send proof');
    await A.step('W2', 'confirmation', 'proof-sent', 'Click "Send proof".', 'Proof sent; the next step reads "Proof under review".',
      {expect: ['Proof sent.', 'Proof under review'], mcp: async () => ({claims: (await A.independent('reports.get', {report_id: reportId})).report.claims.map(row => row.status)})});
    await A.event('airline-review-1', at('02', '09:30'), 'claim_reviewed', {report: hp, target_window: win(at('02', '09:00'), at('02', '09:30'))});
    await A.waitFor('More proof needed');
    await A.step('W2', 'outcome', 'more-evidence', 'Infra reviews that submission; the page updates by itself.',
      'More proof needed: two items fit and a detail was missing.', {expect: ['More proof needed', 'Send proof again']});
    await A.click('link', 'Send proof again');
    await page.fill('#p-serial_number', '5102974');
    await page.fill('#p-purchase_reference', H.proof.purchase_reference);
    await page.getByRole('button', {name: 'Review proof'}).click();
    await A.dialog().waitFor();
    await A.confirmDialog('Send proof');
    await A.event('airline-review-2', at('02', '10:00'), 'claim_reviewed', {report: hp, target_window: win(at('02', '09:30'), at('02', '10:00'))});
    await A.waitFor('last proof was not accepted');
    await A.step('W2', 'outcome', 'declined', 'Send the serial with two digits swapped (5102974) plus the order number; Infra reviews it.',
      'Your last proof was not accepted; the report stays open.', {expect: ['Your last proof was not accepted'],
        mcp: async () => ({claims: (await A.independent('reports.get', {report_id: reportId})).report.claims.map(row => [row.status, row.reason || null])})});
    await A.click('link', 'Send proof again');
    await page.fill('#p-serial_number', H.proof.serial_number);
    await page.fill('#p-purchase_reference', H.proof.purchase_reference);
    await A.advance(at('02', '10:05'));
    await page.getByRole('button', {name: 'Review proof'}).click();
    await A.waitFor('Something changed in GateReturn');
    await A.step('W2', 'conflict', 'stale-form', 'Open the proof form and type the correct serial; meanwhile Infra advances the clock (an independent change); click "Review proof".',
      'The write is refused as stale (Core version changed since the form opened); nothing is sent.', {expect: ['Something changed in GateReturn']});
    await A.go('/reports/' + ref + '/matches');
    await page.fill('#p-serial_number', H.proof.serial_number);
    await page.fill('#p-purchase_reference', H.proof.purchase_reference);
    await page.getByRole('button', {name: 'Review proof'}).click();
    await A.dialog().waitFor();
    await A.confirmDialog('Send proof');
    await A.event('airline-review-3', at('02', '10:30'), 'claim_reviewed', {report: hp, target_window: win(at('02', '10:05'), at('02', '10:30'))});
    await A.waitFor('Choose how to get it back');
    await A.step('W2', 'outcome', 'verified', 'Reload the proof form, enter the correct serial and order number, send; Infra reviews it.',
      'Ownership confirmed; the desk holds the item 30 days from intake, until Thu, Mar 4, 8:45 AM.', {expect: ['Ownership confirmed', 'Choose how to get it back', 'until Thu, Mar 4, 8:45 AM'],
        mcp: async () => ({status: (await A.independent('reports.get', {report_id: reportId})).report.status})});

    // W3
    await A.click('link', 'Choose how to get it back');
    await A.step('W3', 'start', 'return-options', 'Click "Choose how to get it back".',
      'Three ways: pick up in person, send someone (Alex Rivera), ship it; the hotel address is disabled because it expires before arrival, the Vancouver office because shipping is domestic only.',
      {expect: ['Pick it up in person', 'Send someone to collect', 'Ship it to me']});
    await page.getByText('Ship it to me', {exact: true}).click();
    await A.settle();
    await A.step('W3', 'start', 'shipping-options', 'Choose "Ship it to me".', 'Saved addresses with fee, dispatch and arrival; unusable ones show why.',
      {expect: ['expires before the item would arrive', 'United States only']});
    await page.getByText('Send someone to collect', {exact: true}).click();
    await A.settle();
    await page.selectOption('#r-collector', 'person-02');
    await page.selectOption('#r-slot', {index: 2});
    await page.getByRole('button', {name: 'Review return'}).click();
    await A.dialog().waitFor();
    await A.step('W3', 'review', 'delegate-review', 'Choose "Send someone to collect", Alex Rivera and a one-hour slot, then "Review return".',
      'Review: Alex Rivera collects at Airline Cabin Property in the chosen slot; bring photo ID.', {expect: ['Alex Rivera', 'Photo ID']});
    await A.confirmDialog('Book return');
    await A.step('W3', 'confirmation', 'delegate-booked', 'Click "Book return".', 'Return booked: collection by Alex Rivera.',
      {expect: ['Return booked.', 'Collection by Alex Rivera'], mcp: async () => ({arrangements: (await A.independent('reports.get', {report_id: reportId})).report.arrangements.map(row => [row.method, row.status])})});
    await A.click('link', 'Change or cancel');
    await A.click('link', 'Change');
    await page.getByText('Ship it to me', {exact: true}).click();
    await A.settle();
    await page.getByRole('radio', {name: /Home/}).check();
    await page.getByRole('button', {name: 'Review change'}).click();
    await A.dialog().waitFor();
    await A.step('W3', 'review', 'replace-review', 'Click "Change or cancel", "Change", choose "Ship it to me" → Home, then "Review change".',
      'Review warns that the current arrangement stops applying; fee $15.95; arrival estimate.', {expect: ['current arrangement stops applying', '$15.95']});
    await A.confirmDialog('Replace return');
    await A.step('W3', 'confirmation', 'shipping-booked', 'Click "Replace return".', 'Return booked: ship to the Portland home address.',
      {expect: ['Return booked.', '4127 SE Brookmere St'], mcp: async () => ({arrangements: (await A.independent('reports.get', {report_id: reportId})).report.arrangements.map(row => [row.method, row.status])})});
    await A.advance(at('02', '15:30'));
    await A.waitFor('Action needed');
    await A.step('W3', 'outcome', 'needs-action', 'Infra advances the clock past the 3:00 PM airline dispatch cutoff; the page updates by itself.',
      'Action needed: the item could not leave on the quoted day; a "Fix your return" button.', {expect: ['Action needed', 'Fix your return']});
    await A.click('link', 'Fix your return');
    await A.click('link', 'Change');
    await page.getByText('Ship it to me', {exact: true}).click();
    await A.settle();
    await page.getByRole('radio', {name: /Home/}).check();
    await page.getByRole('button', {name: 'Review change'}).click();
    await A.dialog().waitFor();
    await A.confirmDialog('Replace return');
    await A.event('airline-dispatch', at('02', '16:00'), 'return_progress', {report: hp, target_window: win(at('02', '15:30'), at('02', '16:00')), stage: 'dispatched', shipment_ref: '773219846602'});
    await A.waitFor('On its way');
    await A.step('W4', 'outcome', 'in-transit', 'Click "Fix your return", re-book shipping to Home; Infra applies the dispatch event for that confirmation.',
      'On its way with tracking number and estimated arrival.', {expect: ['On its way', '773219846602'],
        mcp: async () => ({status: (await A.independent('reports.get', {report_id: reportId})).report.status})});
    await A.event('carrier-delivery', at('05', '15:00'), 'return_progress', {account_id: 'gate-maya', stage: 'delivered', shipment_ref: '773219846602'});
    await A.waitFor('Delivered on');
    await A.step('W4', 'outcome', 'delivered', 'Infra applies the carrier delivery event.',
      'Delivered; receipts for dispatch ($15.95) and delivery; the history lists every step in plain language.',
      {expect: ['Delivered', 'Returns and receipts', 'charged $15.95'], mcp: async () => {
        const r = (await A.independent('reports.get', {report_id: reportId})).report;
        return {status: r.status, resolution: r.resolution, receipts: r.receipts.map(row => row.type), shipments: r.shipments.length};
      }});
    await page.reload();
    await A.settle();
    await A.step('W4', 'outcome', 'after-reload', 'Reload the browser tab.', 'The same report page and state come back from the server.', {expect: ['Delivered', ref]});
    await A.click('link', 'Notices');
    await A.step('W4', 'start', 'notices', 'Click "Notices" in the navigation.', 'Notices newest first, ten per page, each with its report and a link to it.',
      {expect: ['Notices', 'Delivered: ' + ref], mcp: async () => {
        const n = await A.independent('notices.list', {order: 'newest', limit: 10});
        return {total: n.total, first: n.notices.map(row => row.title).slice(0, 3)};
      }});
    await page.selectOption('#n-report', ref);
    await A.settle();
    assert.ok(page.url().endsWith('/notices?report=' + ref));
    await A.step('W4', 'start', 'notices-filtered', 'Choose this report in "Show".', 'Only this report\'s notices, newest first; the filter is in the address (?report=…), with paging to older ones.',
      {expect: ['Delivered: ' + ref, 'Page 1 of 2']});
    await A.click('link', 'Older →');
    await A.step('W4', 'start', 'notices-page-2', 'Click "Older →".', 'Page 2 of this report\'s notices, ending with the filing confirmation.', {expect: ['Report ' + ref + ' received', 'Page 2 of 2']});
    await A.click('link', 'My reports');
    await A.click('tab', 'Closed');
    await A.step('W4', 'start', 'reports-closed', 'Click "My reports", then the "Closed" tab.', 'Closed reports with photo, reference, desk, status and last update.',
      {expect: ['Bose QuietComfort Ultra headphones', 'Delivered', 'Withdrawn']});
    // A past report of the default seed names a flight SEA listed on its loss date: the page shows it as listed.
    await A.click('link', 'Bose QuietComfort Ultra headphones');
    const past = (await A.independent('reports.list', {status: ['closed'], limit: 100})).reports.find(row => row.item?.brand === 'Bose');
    assert.ok(past.flight_details, 'the past Bose report names a listed SEA flight');
    await A.step('W4', 'start', 'past-report', 'Click the past Bose QuietComfort Ultra report.',
      'The delivered report shows its flight as SEA listed it on that date (airline, flight number, origin, scheduled time, gate, carousel), from the real flights table of the seed.',
      {expect: ['Delivered', past.flight_details.airline + ' ' + past.flight_details.flight_number, 'gate ' + past.flight_details.gate, 'carousel ' + past.flight_details.baggage_claim],
        mcp: async () => ({flight: past.flight, flight_details: past.flight_details})});
    await A.go('/reports/GR-000000-0000');
    await A.step('W4', 'refused', 'unknown-report', 'Open /reports/GR-000000-0000 directly (no such report on this account).', 'Page not found, with links back.', {expect: ['Page not found']});

    // Phone width: the header wraps and nothing in it overlaps.
    await page.setViewportSize({width: 390, height: 844});
    await A.go('/');
    const headerBoxes = await page.evaluate(() => [...document.querySelectorAll('.brand, .utility > a, .utility > .who')].map(el => {
      const box = el.getBoundingClientRect();
      return {text: el.innerText.replace(/\s+/g, ' ').trim().slice(0, 40), x: Math.round(box.x), y: Math.round(box.y), w: Math.round(box.width), h: Math.round(box.height)};
    }));
    const overlaps = [];
    for (const [index, a] of headerBoxes.entries()) for (const b of headerBoxes.slice(index + 1)) {
      if (a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) overlaps.push([a.text, b.text]);
    }
    assert.deepEqual(overlaps, [], 'header items overlap at 390 px: ' + JSON.stringify(overlaps));
    const pageWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    assert.ok(pageWidth <= 390, 'the page scrolls sideways at 390 px: ' + pageWidth);
    await loadPictures(page);
    await A.step('W1', 'start', 'home-390', 'Resize the browser to 390 x 844 (phone width) and open the home page.',
      'The header wraps: the GateReturn name keeps its own line; Notices, My reports, Help and the account initials sit below it; no two header items overlap and the page does not scroll sideways (bounding boxes and page width in the MCP column).',
      {expect: ['GateReturn', 'Notices', 'My reports'], mcp: async () => ({header_boxes: headerBoxes, overlaps, page_width: pageWidth})});
    await page.setViewportSize(viewport);
    await A.go('/help');
    await A.step('W1', 'start', 'help', 'Open /help (Help in the header).',
      'Contact details for both desks, privacy policy, terms and the photo and map credits listed by title, author, licence and source; no file paths and no "simulated service" wording.',
      {expect: ['Photo credits', 'Sea-tac terminal map.png', 'PerryPlanet', 'Airport Lost and Found:'], absent: ['media/photos/', 'media/items/', 'simulated', 'Simulated']});

    // Navigation: reload, back/forward and a direct visit return the same page for every route.
    // Every route gui.json declares, plus the query-string states (tabs, notice filter). The edit and transfer routes of
    // a delivered report show their "no longer possible" page; their forms are exercised in run B and run A above.
    const routes = ['/', '/report', '/airline', '/airline/report', '/desks', '/help', '/reports', '/reports?show=closed', '/reports/' + ref,
      '/reports/' + ref + '/edit', '/reports/' + ref + '/transfer', '/reports/' + ref + '/matches', '/reports/' + ref + '/return', '/notices', '/notices?report=' + ref];
    const heading = () => page.evaluate(() => document.querySelector('h1')?.innerText || '');
    let previous = null;
    for (const route of routes) {
      await A.go(route);
      const first = await heading();
      await page.reload();
      await A.settle();
      const reloaded = await heading();
      let back = null;
      if (previous) {
        await page.goBack();
        await A.settle();
        back = {url: page.url().replace(A.origin, ''), heading: await heading()};
        await page.goForward();
        await A.settle();
      }
      const forward = await heading();
      const fresh = await page.context().newPage();
      await fresh.goto(A.origin + route);
      await fresh.waitForFunction(() => document.getElementById('app')?.getAttribute('aria-busy') === 'false');
      const direct = await fresh.evaluate(() => document.querySelector('h1')?.innerText || '');
      await fresh.close();
      const row = {route, heading: first, reload: reloaded === first, back_to_previous: back ? back.url === previous.route : null,
        forward: forward === first, direct: direct === first};
      assert.ok(first && row.reload && row.forward && row.direct && row.back_to_previous !== false, JSON.stringify(row));
      report.navigation.push(row);
      previous = {route};
    }

    // Control audit: every link leads to a real GateReturn page; every toggle responds; every disabled control says why.
    for (const route of routes) {
      await A.go(route);
      const controls = await page.evaluate(() => [...document.querySelectorAll('a[href], button, select, input, textarea, summary')].filter(el => el.offsetParent || el.tagName === 'SUMMARY').map(el => {
        const label = (el.getAttribute('aria-label') || el.innerText || el.value || el.placeholder || el.name || el.id || '').trim().slice(0, 60);
        const disabled = el.disabled === true;
        const why = disabled ? (el.getAttribute('aria-describedby') && document.getElementById(el.getAttribute('aria-describedby'))?.innerText)
          || el.closest('.field')?.querySelector('.hint')?.innerText || el.closest('.ack, form')?.querySelector('.ack label')?.innerText || '' : '';
        return {tag: el.tagName.toLowerCase(), type: el.type || null, label, href: el.getAttribute('href'), disabled, why: why.slice(0, 120)};
      }));
      const internal = [...new Set(controls.filter(c => c.href && c.href.startsWith('/') && !c.href.startsWith('//')).map(c => c.href))];
      const links = [];
      for (const href of internal) {
        const check = await page.context().newPage();
        await check.goto(A.origin + href);
        await check.waitForFunction(() => document.getElementById('app')?.getAttribute('aria-busy') === 'false');
        const title = await check.evaluate(() => document.querySelector('h1')?.innerText || '');
        await check.close();
        links.push({href, heading: title});
        assert.ok(title && title !== 'Page not found', route + ' link ' + href + ' leads nowhere');
      }
      const toggles = await page.$$('summary');
      for (const summary of toggles) {
        const details = await summary.evaluateHandle(el => el.parentElement);
        const was = await details.evaluate(el => el.open);
        await summary.click();
        assert.notEqual(await details.evaluate(el => el.open), was, 'toggle on ' + route + ' did not respond');
        await summary.click();
      }
      const unexplained = controls.filter(c => c.disabled && !c.why && !/Submit/.test(c.label));
      assert.deepEqual(unexplained, [], route + ': disabled control without a reason');
      report.controls.push({route, total: controls.length, links: links.length, toggles: toggles.length,
        disabled: controls.filter(c => c.disabled).map(c => ({label: c.label, why: c.why})), external_links: controls.filter(c => c.href && /^https?:/.test(c.href)).length});
    }

    // ===================================================================== run B: pickup, cancel, amend, withdraw, airline form, expiry
    const B = await open('gatereturn-walkthrough-2');
    const U = scenarios['umbrella-owner'];
    const um = {account_id: 'gate-maya', desk_id: 'terminal', category: 'umbrella', loss_window: U.loss_window};
    const P = B.page;
    await B.settle();
    async function fileOdin(fields) {
      await B.go('/report');
      for (const [id, value] of Object.entries(fields)) {
        if (['category', 'place'].includes(id)) await P.selectOption('#f-' + id, value); else await P.fill('#f-' + id, value);
      }
      await P.getByRole('button', {name: 'Pick it up in person'}).click();
      await P.check('#f-ack');
      await P.getByRole('button', {name: 'Submit Report'}).click();
      await B.dialog().waitFor();
      await B.confirmDialog('Submit report');
      return (await B.independent('reports.list', {order: 'newest', limit: 1})).reports[0];
    }
    const umbrella = await fileOdin({item_name: 'Navy Totes compact umbrella', category: 'umbrella', brand: 'Totes', color: 'Navy', description: U.description,
      date: '2027-02-01', start: '08:00', end: '09:00', place: 'Baggage Claim', details: U.location.details});
    await B.event('terminal-candidates', at('02', '08:30'), 'desk_replied', {report: um, target_window: win(at('02', '08:00'), at('02', '08:30')), outcome: 'candidates', item_ids: ['item-01', 'item-02']});
    await B.go('/reports/' + umbrella.reference + '/matches');
    await P.fill('#p-distinctive_marking', U.proof.distinctive_marking);
    await P.fill('#p-purchase_reference', U.proof.purchase_reference);
    await P.getByRole('button', {name: 'Review proof'}).click();
    await B.dialog().waitFor();
    await B.confirmDialog('Send proof');
    await B.event('terminal-review', at('02', '09:00'), 'claim_reviewed', {report: um, target_window: win(at('02', '08:30'), at('02', '09:00'))});
    await B.go('/reports/' + umbrella.reference + '/return');
    await P.getByText('Pick it up in person', {exact: true}).click();
    await B.settle();
    await P.selectOption('#r-slot', {index: 1});
    await P.getByRole('button', {name: 'Review return'}).click();
    await B.dialog().waitFor();
    await B.step('W3', 'review', 'pickup-review', 'Second run: file a navy umbrella at Baggage Claim, Infra replies with two candidates, send the matching proof, Infra verifies it; choose "Pick it up in person" and the first slot, then "Review return".',
      'Review: pick up in person at Airport Lost and Found, baggage claim level.', {expect: ['Pick it up in person', 'Airport Lost and Found']});
    await B.confirmDialog('Book return');
    await B.click('link', 'Change or cancel');
    await P.getByRole('button', {name: 'Cancel return'}).click();
    await B.dialog().waitFor();
    await B.step('W3', 'review', 'cancel-review', 'Click "Change or cancel", then "Cancel return".', 'Confirmation dialog with the arrangement and the hold deadline.', {expect: ['Cancel this return?']});
    await B.confirmDialog('Cancel return');
    await B.step('W3', 'confirmation', 'cancelled', 'Click "Cancel return" in the dialog.', 'Return cancelled; the report again offers to choose a return.',
      {expect: ['Return cancelled.', 'Choose how to get it back'], mcp: async () => ({arrangements: (await B.independent('reports.get', {report_id: umbrella.report_id})).report.arrangements.map(row => row.status)})});
    await B.advance(at('02', '09:20'));
    await B.go('/reports/' + umbrella.reference + '/return');
    await P.getByText('Pick it up in person', {exact: true}).click();
    await B.settle();
    await P.selectOption('#r-slot', {index: 1});
    await P.getByRole('button', {name: 'Review return'}).click();
    await B.dialog().waitFor();
    await B.confirmDialog('Book return');
    const booked = (await B.independent('reports.get', {report_id: umbrella.report_id})).report.arrangements.at(-1);
    await B.event('terminal-collection', booked.terms.pickup_window.start.replace(/:00\.000Z$/, ':10.000Z'), 'return_progress',
      {report: um, target_window: win(at('02', '09:20'), at('02', '09:21')), stage: 'collected', collector_id: 'person-01'});
    await B.waitFor('collected it on');
    await B.step('W4', 'outcome', 'collected', 'After 9:20 AM book a new in-person pickup; Infra applies the collection event at the start of the slot.',
      'Collected by Maya Chen; the report is closed with a collection receipt.', {expect: ['Collected', 'Maya Chen collected it'],
        mcp: async () => ({receipts: (await B.independent('reports.get', {report_id: umbrella.report_id})).report.receipts.map(row => [row.type, row.collector_name])})});

    // W1 amend, stale amend, withdraw on a backpack with no match.
    const backpack = await fileOdin({item_name: 'Olive Fjällräven Kånken backpack', category: 'backpack', brand: 'Fjällräven', model: 'Kånken', color: 'Olive',
      description: 'Olive Kånken with a laptop sleeve inside.', date: '2027-02-02', start: '07:15', end: '08:05', place: 'Gates - Concourse B', details: 'Gate B9 seating'});
    const bp = {account_id: 'gate-maya', desk_id: 'terminal', category: 'backpack', loss_window: {start: at('02', '07:15'), end: at('02', '08:05')}};
    await B.event('terminal-no-match', at('02', '10:00'), 'desk_replied', {report: bp, target_window: win(at('02', '09:20'), at('02', '10:00')), outcome: 'no_match'});
    await B.go('/reports/' + backpack.reference);
    await B.step('W2', 'outcome', 'no-match', 'File an olive backpack at Gates - Concourse B; Infra applies a no-match desk reply.', 'No match yet; the desk keeps checking.',
      {expect: ['No match yet']});
    await B.click('link', 'Update report');
    await P.getByRole('button', {name: 'Review changes'}).click();
    await B.settle();
    await B.step('W1', 'refused', 'amend-no-change', 'Click "Update report", then "Review changes" without changing anything.', 'Nothing to save; nothing is sent.',
      {expect: ['Nothing to save']});
    await P.fill('#f-details', 'Gate B9 seating, under the charging bench');
    const other = await B.independent('reports.list');
    await B.agent.call('gatereturn.reports.preview', {action: 'amend', report_id: backpack.report_id, description: 'Olive Kånken; laptop sleeve and a blue water bottle inside.',
      expected_version: other.version, request_id: 'independent-amend-1'})
      .then(async preview => B.agent.call('gatereturn.reports.confirm', {preview_id: preview.preview_id, expected_version: preview.version, request_id: 'independent-amend-2'}));
    await P.getByRole('button', {name: 'Review changes'}).click();
    await B.waitFor('Something changed in GateReturn');
    await B.step('W1', 'conflict', 'amend-stale', 'Change the location details; meanwhile a separate Agent MCP connection amends the description; click "Review changes".',
      'Refused as stale: something changed since the form opened. Nothing is sent; the typed details stay in the form.', {expect: ['Something changed in GateReturn']});
    await P.getByRole('button', {name: 'Refresh now'}).click();
    await B.settle();
    await B.go('/reports/' + backpack.reference);
    await B.step('W1', 'outcome', 'independent-update', 'Click "Refresh now" and open the report.', 'The other connection\'s description is shown, with the time the details last changed (no internal version number).',
      {expect: ['blue water bottle', 'Details last changed'], absent: ['version 2', 'Version 2', 'Last updated']});
    await B.click('link', 'Update report');
    await P.fill('#f-details', 'Gate B9 seating, under the charging bench');
    await P.getByRole('button', {name: 'Review changes'}).click();
    await B.dialog().waitFor();
    await B.backAndResubmit('Review changes');
    await B.step('W1', 'review', 'amend-review-again', 'Click "Update report", change the location details, click "Review changes", then "Back", then "Review changes" again.',
      'A new review of the same change opens; the page does not claim GateReturn changed.', {expect: ['Review your changes', 'under the charging bench'],
        absent: ['changed while you were filling this in', 'Something changed in GateReturn']});
    await B.confirmDialog('Save changes');
    await B.step('W1', 'confirmation', 'amend-saved', 'Click "Save changes".', 'Report updated; the page says the desk works from the updated details and shows no version number.',
      {expect: ['updated.', 'The desk now works from your updated details.', 'under the charging bench'], absent: ['Version 3', 'version 3'],
        mcp: async () => ({revision: (await B.independent('reports.get', {report_id: backpack.report_id})).report.revision})});
    await P.getByRole('button', {name: 'Withdraw report'}).click();
    await B.dialog().waitFor();
    await B.step('W1', 'review', 'withdraw-review', 'Click "Withdraw report".', 'Confirmation dialog explaining the desk stops looking.', {expect: ['Withdraw report ' + backpack.reference + '?']});
    await B.confirmDialog('Withdraw report');
    await B.step('W1', 'confirmation', 'withdrawn', 'Click "Withdraw report" in the dialog.', 'Report withdrawn; no update or withdraw buttons remain.',
      {expect: ['Report withdrawn.'], mcp: async () => ({status: (await B.independent('reports.get', {report_id: backpack.report_id})).report.status})});

    // Airline desk form (Delta layout) and an expired hold.
    await B.click('link', 'Lost on a plane');
    await B.step('W1', 'start', 'airline-landing', 'Click "Lost on a plane" in the navigation.', 'Airline Cabin Property entry page laid out like Delta\'s lost-and-found landing.',
      {expect: ['Do you need to report lost item(s)?', 'Manage my reports']});
    await B.click('link', 'Report items left on board the aircraft');
    await B.step('W1', 'start', 'airline-form', 'Click "Report items left on board the aircraft".', 'Lost Report form in stacked cards: item, contact, flight details, submit.',
      {expect: ['Lost Report', 'Item Information', 'Contact Information', 'Additional Information']});
    await P.selectOption('#f-category', 'umbrella');
    await P.fill('#f-color', 'Rainbow stripe');
    await P.fill('#f-item_name', 'Rainbow-stripe compact umbrella');
    await P.fill('#f-description', 'Compact umbrella, rainbow stripes, star sticker on the handle.');
    await P.fill('#f-date', '2027-02-01');
    await P.fill('#f-start', '08:00');
    await P.fill('#f-end', '09:00');
    await P.fill('#f-flight', 'AS 2240');
    await P.fill('#f-seat', 'Overhead bin, row 14');
    await P.selectOption('#f-preferred_return', 'pickup');
    await P.check('#f-ack');
    await P.getByRole('button', {name: 'Submit'}).click();
    await B.dialog().waitFor();
    // Interrupted connection: the Host files the report, but its reply and the page's automatic resend are both cut
    // off. The page must not claim success or "nothing was saved"; trying again must finish the same request once.
    const reportsBefore = (await B.independent('reports.list', {limit: 1})).total;
    let cut = 0;
    injecting = true;
    await P.route('**/api/call', async route => {
      const body = JSON.parse(route.request().postData() || '{}');
      if (body.name === 'gatereturn.reports.confirm' && cut < 2) { cut++; await route.fetch(); return route.abort('failed'); }
      return route.continue();
    });
    await B.dialog().getByRole('button', {name: 'Submit report', exact: true}).click();
    await B.dialog().getByText('GateReturn did not answer').waitFor({timeout: 15000});
    await P.unroute('**/api/call');
    assert.equal(cut, 2);
    const afterCut = await B.independent('reports.list', {order: 'newest', limit: 1});
    assert.equal(afterCut.total, reportsBefore + 1);
    await B.step('W1', 'interrupted', 'reply-lost', 'Click "Submit report" in the review dialog while the connection drops: the test lets the Host file the report, then cuts off its reply and the page\'s automatic resend of the same request.',
      'The dialog stays open and says GateReturn did not answer and that trying again finishes the same request; it claims neither success nor "nothing was saved". MCP shows the report was filed once.',
      {expect: ['GateReturn did not answer', 'without repeating it'], mcp: async () => ({reports_total: afterCut.total, newest: [afterCut.reports[0].reference, afterCut.reports[0].status]})});
    injecting = false;
    await B.confirmDialog('Submit report');
    const onboard = (await B.independent('reports.list', {order: 'newest', limit: 1})).reports[0];
    assert.equal(onboard.reference, afterCut.reports[0].reference);
    assert.equal((await B.independent('reports.list', {limit: 1})).total, reportsBefore + 1);
    assert.ok(P.url().endsWith('/reports/' + onboard.reference), P.url());
    await B.step('W1', 'confirmation', 'reply-recovered', 'Click "Submit report" again with the connection back.',
      'The page resends the same request ID; Core answers with the filing it already committed, so the report page opens with "received" and there is still exactly one new report and one filing notice.',
      {expect: ['Report ' + onboard.reference + ' received'], mcp: async () => {
        const notes = (await B.independent('notices.list', {report_id: onboard.report_id})).notices;
        return {reports_total: (await B.independent('reports.list', {limit: 1})).total, filing_notices: notes.filter(row => / received$/.test(row.title)).length};
      }});
    assert.equal(report.steps.at(-1).mcp.filing_notices, 1);
    assert.equal(onboard.desk_id, 'airline');
    const ab = {account_id: 'gate-maya', desk_id: 'airline', category: 'umbrella', loss_window: {start: at('01', '08:00'), end: at('01', '09:00')}};
    await B.event('airline-umbrella-candidates', at('02', '10:15'), 'desk_replied', {report: ab, target_window: win(at('02', '10:00'), at('02', '10:15')), outcome: 'candidates', item_ids: ['item-05']});
    await B.go('/reports/' + onboard.reference + '/matches');
    await P.fill('#p-distinctive_marking', 'star sticker on handle');
    await P.fill('#p-purchase_reference', '9081-0042-6617');
    await P.getByRole('button', {name: 'Review proof'}).click();
    await B.dialog().waitFor();
    await B.confirmDialog('Send proof');
    await B.event('airline-umbrella-review', at('02', '10:30'), 'claim_reviewed', {report: ab, target_window: win(at('02', '10:15'), at('02', '10:30'))});
    // item-05 was turned in on Mon, Feb 1, 1:00 PM; its 30-day hold ends on Wed, Mar 3, 1:00 PM.
    await B.advance('2027-03-03T13:00:00-08:00');
    await B.go('/reports/' + onboard.reference);
    await B.step('W4', 'outcome', 'expired', 'File a rainbow-stripe umbrella on the airline form, get it verified, arrange nothing; Infra advances the clock to the exact hold deadline.',
      'The hold has ended; the history shows a hold-ended notice derived from the clock.', {expect: ['The hold has ended', 'Hold ended for ' + onboard.reference],
        mcp: async () => ({status: (await B.independent('reports.get', {report_id: onboard.report_id})).report.status})});

    // Phone width: the report filter is as wide as its longest option; it must shrink to the screen, on the full list,
    // on an older page and with a report chosen.
    await P.setViewportSize({width: 390, height: 844});
    const pastBose = (await B.independent('reports.list', {status: ['closed'], limit: 100})).reports.find(row => row.item?.brand === 'Bose');
    const noticeWidths = {};
    const fits = async state => {
      const box = await P.evaluate(() => ({page: document.documentElement.scrollWidth,
        filter: Math.ceil(document.getElementById('n-report').getBoundingClientRect().right), count: Math.ceil(document.querySelector('.toolbar .small').getBoundingClientRect().right)}));
      assert.ok(Math.max(box.page, box.filter, box.count) <= 390, 'Notices (' + state + ') scrolls sideways at 390 px: ' + JSON.stringify(box));
      noticeWidths[state] = box;
    };
    await B.go('/notices');
    await fits('all reports');
    await B.click('link', 'Older →');
    assert.ok(P.url().endsWith('/notices?page=2'), P.url());
    await fits('page 2');
    await P.selectOption('#n-report', pastBose.reference);
    await B.settle();
    assert.ok(P.url().endsWith('/notices?report=' + pastBose.reference), P.url());
    await fits('one report');
    await B.step('W4', 'start', 'notices-390', 'Resize the browser to 390 x 844 (phone width), open Notices, click "Older →", then choose the past Bose report in "Show".',
      'The filter shrinks to the screen and the notice count sits on its own line; the page does not scroll sideways on the full list, on page 2 or with a report chosen (right edges and page width in the MCP column).',
      {expect: ['Notices', 'Delivered: ' + pastBose.reference], mcp: async () => ({widths: noticeWidths, notices: (await B.independent('notices.list', {report_id: pastBose.report_id})).total})});
    await P.setViewportSize(viewport);

    // ===================================================================== run C: the sixteen points of the 2026-12-14 review
    // Each step repeats the reviewer's own steps on a fresh run and fails on the earlier pages. Every "Leave this page?"
    // question the browser shows is recorded (and answered "Cancel", which would keep the page and fail the step).
    const C = await open('gatereturn-walkthrough-3');
    const Q = C.page;
    const prompts = [];
    Q.on('dialog', async question => { prompts.push(question.type() + ': ' + question.message()); await question.dismiss(); });
    await C.settle();
    const pageText = () => Q.evaluate(() => document.body.innerText);
    const focused = () => Q.evaluate(() => { const el = document.activeElement; return !el || el === document.body ? 'BODY' : (el.innerText || el.getAttribute('aria-label') || el.id || el.tagName).trim(); });
    const summaryShown = () => Q.evaluate(() => [...document.querySelectorAll('.form-summary .notice, .notice-error')].filter(n => n.offsetParent && /Please fix|Please complete/.test(n.innerText)).length);
    const closed = () => Q.waitForFunction(() => !document.querySelector('dialog[open]'));
    const urlNow = () => Q.url().replace(C.origin, '');
    const fillReport = async (fields, button = 'Pick it up in person') => {
      for (const [id, value] of Object.entries(fields)) {
        if (['category', 'place', 'preferred_return'].includes(id)) await Q.selectOption('#f-' + id, value); else await Q.fill('#f-' + id, value);
      }
      if (button) await Q.getByRole('button', {name: button}).click();
      await Q.check('#f-ack');
    };
    const headphonesForm = {item_name: 'Black Sony WH-1000XM5 headphones', category: 'headphones', description: 'Black over-ear headphones in a gray case.', date: '2027-02-01', start: '08:00', end: '09:00'};

    // Must fix 7: a malformed fragment.
    await C.go('/help#%E0%A4%A');
    await C.step('W1', 'refused', 'malformed-hash', 'Open /help#%E0%A4%A directly: the fragment is not valid percent-encoding.',
      'The Help page opens; the fragment is ignored and no script error ("URI malformed") is shown.',
      {expect: ['Photo credits', 'Contact GateReturn'], absent: ['URI malformed', 'could not load this page']});

    // Must fix 8: the track box opens a report only for its whole reference (any case).
    const seeded = (await C.independent('reports.list', {order: 'oldest', limit: 100})).reports;
    const tries = [];
    await C.go('/');
    for (const typed of ['9', seeded[0].reference.slice(-4), seeded[0].reference.slice(3), seeded[0].reference.slice(0, -1)]) {
      await Q.fill('input[name=reference]', typed);
      await Q.getByRole('button', {name: 'Find'}).click();
      await Q.waitForTimeout(400);
      tries.push({typed, url: urlNow(), message: await Q.evaluate(() => document.querySelector('input[name=reference]').validationMessage)});
    }
    assert.ok(tries.every(row => row.url === '/' && /whole reference/.test(row.message)), JSON.stringify(tries));
    await C.step('W4', 'refused', 'track-partial', 'Type "9", then the last four digits, then the reference without "GR-", then the reference without its last digit into "Track a report" and press Find each time.',
      'No report opens: the box asks for the whole reference ("Enter the whole reference from your report: GR, the six-digit filing date and four more digits."); the page stays on Home.',
      {expect: ['Airport Lost and Found'], mcp: async () => ({tries})});
    await Q.fill('input[name=reference]', seeded[0].reference.toLowerCase());
    await Q.getByRole('button', {name: 'Find'}).click();
    await C.waitFor('Report details');
    assert.equal(urlNow(), '/reports/' + seeded[0].reference);
    await C.step('W4', 'start', 'track-whole', 'Type the whole reference of the past umbrella report in lower case (' + seeded[0].reference.toLowerCase() + ') and press Find.',
      'That report opens, at its upper-case address.', {expect: [seeded[0].reference, 'Collected', 'Report details'], absent: ['File a report online']});

    // Must fix 9: lower-case references in the address, on the report page and every page under it.
    const lowerRoutes = [];
    for (const sub of ['', '/edit', '/transfer', '/matches', '/return']) {
      await C.go('/reports/' + seeded[1].reference.toLowerCase() + sub);
      lowerRoutes.push({opened: '/reports/' + seeded[1].reference.toLowerCase() + sub, address: urlNow(), heading: await Q.evaluate(() => document.querySelector('h1')?.innerText || '')});
    }
    assert.ok(lowerRoutes.every(row => row.address === row.opened.replace(seeded[1].reference.toLowerCase(), seeded[1].reference) && row.heading !== 'Page not found'), JSON.stringify(lowerRoutes));
    await C.go('/notices?report=' + seeded[1].reference.toLowerCase());
    assert.equal(urlNow(), '/notices?report=' + seeded[1].reference);
    await C.go('/reports/' + seeded[1].reference.toLowerCase());
    await C.step('W4', 'start', 'lowercase-reference', 'Open /reports/' + seeded[1].reference.toLowerCase() + ' directly, then the same reference in lower case under /edit, /transfer, /matches, /return and in /notices?report=.',
      'Each opens the same page as the upper-case address, and the address is corrected to upper case (MCP column: every address and heading).',
      {expect: [seeded[1].reference, 'Bose QuietComfort Ultra headphones'], absent: ['Page not found'], mcp: async () => ({routes: lowerRoutes})});

    // Must fix 16: the desks page writes closed days like the home page; the GUI README names the months the pages show.
    await C.go('/desks');
    const {desks: deskRows} = await C.independent('desks.list');
    const closures = deskRows.find(row => row.id === 'terminal').next_closures;
    const deskText = await pageText();
    const escaped = name => name.replace(/[.*+?^${}()|[\]\\']/g, '.');
    for (const row of closures) {
      assert.ok(new RegExp(escaped(row.name) + ' \\(\\w{3}, \\w{3} \\d{1,2}, \\d{4}\\)').test(deskText), row.name + ' in brackets');
      assert.ok(!new RegExp(escaped(row.name) + ', \\w{3}, \\w{3} \\d').test(deskText), row.name + ' without brackets');
    }
    const month = value => new Date(Date.parse(value) - 8 * 3600000).toLocaleString('en-US', {month: 'long', year: 'numeric', timeZone: 'UTC'});
    const details = await Promise.all(seeded.map(async row => (await C.independent('reports.get', {report_id: row.report_id})).report));
    const umbrellaDone = details.find(row => row.category === 'umbrella').receipts.find(row => row.type === 'collected').at;
    const boseShipped = details.find(row => row.category === 'headphones').receipts.find(row => row.type === 'dispatched').at;
    const backpackWithdrawn = details.find(row => row.status === 'withdrawn').updated_at;
    const readme = fs.readFileSync(path.join(appRoot, 'gui/README.md'), 'utf8');
    const months = {collected: month(umbrellaDone), shipped: month(boseShipped), withdrawn: month(backpackWithdrawn)};
    assert.ok(readme.includes('collected by Alex Rivera in ' + months.collected) && readme.includes('shipped home in ' + months.shipped) && readme.includes('withdrew in ' + months.withdrawn), JSON.stringify(months));
    await C.step('W1', 'start', 'desks-closed-days', 'Open "Desks & hours" and read "Next closed days"; compare the GUI README with the past reports.',
      'Closed days are written as on the home page, "Independence Day (Sun, Jul 4, 2027)". The GUI README names the months the past reports were collected, shipped and withdrawn, as the pages and MCP show them (' + months.collected + ', ' + months.shipped + ', ' + months.withdrawn + ').',
      {expect: [closures[0].name + ' ('], mcp: async () => ({next_closures: closures, readme_months: months, desks_line: (deskText.match(/Next closed days:[^\n]*/g) || [])})});

    // Must fix 6: page numbers seeded the end, zero or malformed.
    const gray = await C.independent('reports.preview', {action: 'file', category: 'backpack', description: 'Gray backpack with a laptop sleeve.', location: {kind: 'terminal', area: 'Baggage Claim'},
      loss_window: {start: at('01', '10:00'), end: at('01', '11:00')}, item: {name: 'Gray Peak Design Everyday backpack', brand: 'Peak Design', color: 'Charcoal'},
      expected_version: (await C.independent('desks.list')).version, request_id: 'c-gray-preview'});
    const grayFiled = (await C.independent('reports.confirm', {preview_id: gray.preview_id, expected_version: gray.version, request_id: 'c-gray-confirm'})).report;
    const paging = [];
    for (const asked of ['/reports?page=99', '/reports?show=closed&page=0', '/reports?page=abc&show=active', '/notices?page=999', '/notices?page=2&report=gr-000000-0000']) {
      await C.go(asked);
      paging.push({asked, address: urlNow(), shown: ((await pageText()).match(/Showing [^\n]*|Page \d+ of \d+|\d+ notices?/g) || []).join(' | ')});
    }
    const noticeTotal = (await C.independent('notices.list', {limit: 1})).total;
    const lastNoticePage = Math.ceil(noticeTotal / 10);
    assert.deepEqual(paging.map(row => row.address), ['/reports', '/reports?show=closed', '/reports?show=active', '/notices?page=' + lastNoticePage, '/notices']);
    await C.go('/reports?page=99');
    await C.step('W4', 'refused', 'reports-page-99', 'With one active report, open /reports?page=99 directly (also /reports?show=closed&page=0 and ?page=abc).',
      'The first page opens with the active report and "Showing 1–1 of 1."; the address is corrected to /reports. Zero and malformed numbers open page 1 of their tab (MCP column).',
      {expect: ['Showing 1–1 of 1.', grayFiled.item.name], absent: ['You have no active reports', 'Showing 491'], mcp: async () => ({paging})});
    await C.go('/notices?page=999');
    await C.step('W4', 'refused', 'notices-page-999', 'Open /notices?page=999 directly.',
      'The last page of notices opens with the real count ("' + noticeTotal + ' notices", "Page ' + lastNoticePage + ' of ' + lastNoticePage + '"); the address is corrected to ?page=' + lastNoticePage + '.',
      {expect: [noticeTotal + ' notices', 'Page ' + lastNoticePage + ' of ' + lastNoticePage], absent: ['0 notices', 'No notices.'], mcp: async () => ({total: noticeTotal, address: urlNow()})});

    // Must fix 2: a form opened and left untouched does not report a change made afterwards (both report forms).
    const untouched = async (formRoute, leave, back) => {
      await C.go(formRoute);
      await C.click('link', leave);
      await C.click('link', 'My reports');
      const newest = (await C.independent('reports.list', {status: ['open'], order: 'newest', limit: 1})).reports[0];
      await C.click('link', newest.item.name);
      await Q.getByRole('button', {name: 'Withdraw report'}).click();
      await C.dialog().waitFor();
      await C.confirmDialog('Withdraw report');
      for (const name of back) await C.click('link', name);
      return newest;
    };
    const withdrawnFirst = await untouched('/report', '← Back to Lost and Found', ['Report a lost item']);
    await fillReport({...headphonesForm, place: 'Baggage Claim'});
    await Q.getByRole('button', {name: 'Submit Report'}).click();
    await C.dialog().waitFor();
    await C.step('W1', 'review', 'untouched-report-form', 'Open /report and type nothing; "Back to Lost and Found", "My reports", open the active report and withdraw it; then "Report a lost item", fill the form in and press "Submit Report".',
      'The review opens: the untouched form read GateReturn again when it was reopened, so the withdrawal is not reported as a change ("Something changed …" does not appear).',
      {expect: ['Review your report'], absent: ['Something changed in GateReturn', 'changed while you were filling this in'], mcp: async () => ({withdrawn: [withdrawnFirst.reference, (await C.independent('reports.get', {report_id: withdrawnFirst.report_id})).report.status]})});
    await C.confirmDialog('Submit report');
    const withdrawnSecond = await untouched('/airline/report', 'GateReturn home', ['Lost on a plane', 'Report items left on board the aircraft']);
    await fillReport({...headphonesForm, flight: 'AS 2240', seat: 'Seat 14C', preferred_return: 'pickup'}, null);
    await Q.getByRole('button', {name: 'Submit', exact: true}).click();
    await C.dialog().waitFor();
    await C.step('W1', 'review', 'untouched-airline-form', 'The same on the airline form: open /airline/report, go Home, "My reports", withdraw the report just filed, then "Lost on a plane" → "Report items left on board the aircraft", fill in and press "Submit".',
      'The review opens; no "Something changed" message.', {expect: ['Review your lost report'], absent: ['Something changed in GateReturn'],
        mcp: async () => ({withdrawn: [withdrawnSecond.reference, (await C.independent('reports.get', {report_id: withdrawnSecond.report_id})).report.status]})});
    await C.confirmDialog('Submit report');
    const airlineReport = (await C.independent('reports.list', {order: 'newest', limit: 1})).reports[0];

    // Must fix 3: the summary follows the fields.
    await C.go('/report');
    await fillReport({category: 'headphones', description: 'Black headphones.', date: '2027-02-01', start: '09:00', end: '08:00', place: 'Baggage Claim'});
    await Q.getByRole('button', {name: 'Submit Report'}).click();
    await C.settle();
    const firstSummary = await summaryShown();
    await Q.fill('#f-item_name', 'Black Sony WH-1000XM5 headphones');
    await Q.fill('#f-end', '10:00');
    await Q.getByRole('button', {name: 'Submit Report'}).click();
    await C.dialog().waitFor();
    const withDialog = await summaryShown();
    await C.dialog().getByRole('button', {name: 'Back', exact: true}).click();
    await closed();
    const afterBack = await summaryShown();
    const focusAfterBack = await focused();
    await Q.getByRole('button', {name: 'Submit Report'}).click();
    await C.dialog().waitFor();
    await Q.keyboard.press('Escape');
    await closed();
    const afterEscape = await summaryShown();
    const focusAfterEscape = await focused();
    const fieldErrors = await Q.evaluate(() => [...document.querySelectorAll('.field.has-error, [aria-invalid="true"]')].length);
    assert.deepEqual([firstSummary, withDialog, afterBack, afterEscape, fieldErrors], [1, 0, 0, 0, 0]);
    // Back or Escape, then Enter at once: the form has already adopted its own preview's version, so the new review
    // opens and nothing reports a change.
    const resubmits = [];
    for (let round = 0; round < 4; round++) {
      await Q.keyboard.press('Enter');
      await C.dialog().waitFor();
      if (round % 2) await C.dialog().getByRole('button', {name: 'Back', exact: true}).click(); else await Q.keyboard.press('Escape');
      await Q.keyboard.press('Enter');
      await C.dialog().waitFor();
      resubmits.push({closed_with: round % 2 ? 'Back' : 'Escape', review_opened: true, stale_message: (await pageText()).includes('Something changed in GateReturn')});
      await Q.keyboard.press('Escape');
      await closed();
    }
    assert.ok(resubmits.every(row => !row.stale_message), JSON.stringify(resubmits));
    await C.step('W1', 'refused', 'summary-cleared', 'Press "Submit Report" with the item name empty and "Noticed it was missing" before "Last had it"; correct both and press it again; then "Back", "Submit Report" again and Escape. Then four times: Enter, close the review with Escape or Back and press Enter at once.',
      'The first press lists both problems; once they are corrected the summary and the field messages are gone, with the review open, after Back and after Escape. Each immediate Enter opens a new review, never "Something changed".',
      {expect: ['Report Lost Items'], absent: ['Please fix the highlighted fields', 'Something changed in GateReturn'], mcp: async () => ({summary: {first: firstSummary, with_review: withDialog, after_back: afterBack, after_escape: afterEscape}, marked_fields: fieldErrors, immediate_resubmits: resubmits})});

    // Must fix 4: focus goes back to the button that opened the dialog.
    assert.deepEqual([focusAfterBack, focusAfterEscape], ['Submit Report', 'Submit Report']);
    await C.go('/reports/' + airlineReport.reference);
    await Q.getByRole('button', {name: 'Withdraw report'}).focus();
    await Q.keyboard.press('Enter');
    await C.dialog().waitFor();
    await Q.keyboard.press('Escape');
    await closed();
    const focusWithdrawEscape = await focused();
    await Q.keyboard.press('Enter');
    await C.dialog().waitFor();
    await C.dialog().getByRole('button', {name: 'Keep it'}).click();
    await closed();
    const focusWithdrawKeep = await focused();
    assert.deepEqual([focusWithdrawEscape, focusWithdrawKeep], ['Withdraw report', 'Withdraw report']);
    await C.step('W1', 'review', 'focus-returns', 'Focus "Withdraw report" with the keyboard, press Enter, then Escape; press Enter again and choose "Keep it". (Before: the review dialog on the report form, closed with Back and with Escape.)',
      'Focus returns to "Withdraw report" after Escape and after "Keep it", and to "Submit Report" after Back and Escape in the review; nothing is withdrawn.',
      {expect: ['Withdraw report', airlineReport.reference], mcp: async () => ({focus: {review_back: focusAfterBack, review_escape: focusAfterEscape, withdraw_escape: focusWithdrawEscape, withdraw_keep: focusWithdrawKeep},
        status: (await C.independent('reports.get', {report_id: airlineReport.report_id})).report.status})});

    // Must fix 5: two tabs. This tab edits; another tab withdraws the same report.
    await C.go('/reports/' + airlineReport.reference + '/edit');
    await Q.fill('#f-description', 'Black over-ear headphones in a gray case, with a sticker on the left cup.');
    const tabA = await Q.context().newPage();
    tabA.on('pageerror', error => report.page_errors.push({run: C.run, message: error.message, url: tabA.url()}));
    tabA.on('console', message => { if (message.type() === 'error') report.console.push({run: C.run, type: 'error', pageText: message.text(), url: tabA.url()}); });
    await tabA.goto(C.origin + '/reports/' + airlineReport.reference);
    await tabA.waitForFunction(() => document.getElementById('app')?.getAttribute('aria-busy') === 'false');
    await tabA.getByRole('button', {name: 'Withdraw report'}).click();
    await tabA.locator('dialog[open]').getByRole('button', {name: 'Withdraw report', exact: true}).click();
    await tabA.waitForFunction(() => !document.querySelector('dialog[open]'));
    await tabA.close();
    await Q.bringToFront();
    await Q.getByRole('button', {name: 'Review changes'}).click();
    await C.waitFor('can no longer be changed');
    const promptsBefore = prompts.length;
    await C.click('link', 'Back to the report');
    assert.deepEqual(prompts.slice(promptsBefore), []);
    assert.equal(urlNow(), '/reports/' + airlineReport.reference);
    await C.step('W1', 'conflict', 'form-gone-no-prompt', 'In this tab open "Update report" and type in Description; in a second tab withdraw the same report; back here press "Review changes", then "Back to the report".',
      'The form is replaced by "This report can no longer be changed." and "Back to the report" opens the report at once: no "Leave this page?" question, since there is no form left.',
      {expect: ['Report withdrawn', airlineReport.reference], mcp: async () => ({leave_questions: prompts.slice(promptsBefore), status: (await C.independent('reports.get', {report_id: airlineReport.report_id})).report.status})});

    // Must fix 10: confirmations are shown once and end with the next change.
    const Uc = scenarios['umbrella-owner'];
    const umc = {account_id: 'gate-maya', desk_id: 'terminal', category: 'umbrella', loss_window: Uc.loss_window};
    const navy = await C.independent('reports.preview', {action: 'file', category: 'umbrella', description: Uc.description, location: {kind: 'terminal', area: 'Baggage Claim', details: Uc.location.details},
      loss_window: Uc.loss_window, item: {name: 'Navy Totes compact umbrella', brand: 'Totes', color: 'Navy'}, preferred_return: 'pickup',
      expected_version: (await C.independent('desks.list')).version, request_id: 'c-navy-preview'});
    const navyFiled = (await C.independent('reports.confirm', {preview_id: navy.preview_id, expected_version: navy.version, request_id: 'c-navy-confirm'})).report;
    await C.event('c-terminal-candidates', at('02', '08:30'), 'desk_replied', {report: umc, target_window: win(at('02', '08:00'), at('02', '08:30')), outcome: 'candidates', item_ids: ['item-01', 'item-02']});
    await C.go('/reports/' + navyFiled.reference + '/matches');
    await Q.fill('#p-distinctive_marking', Uc.proof.distinctive_marking);
    await Q.fill('#p-purchase_reference', Uc.proof.purchase_reference);
    await Q.getByRole('button', {name: 'Review proof'}).click();
    await C.dialog().waitFor();
    await C.confirmDialog('Send proof');
    assert.equal(urlNow(), '/reports/' + navyFiled.reference);
    await C.step('W2', 'confirmation', 'proof-banner', 'File a navy umbrella over MCP; Infra replies with two candidates; send the matching proof from the matches page.',
      '"Proof sent." appears once on the report page; the address carries no confirmation (/reports/' + navyFiled.reference + ').', {expect: ['Proof sent.', 'Proof under review']});
    await C.event('c-terminal-review', at('02', '09:00'), 'claim_reviewed', {report: umc, target_window: win(at('02', '08:30'), at('02', '09:00'))});
    await Q.getByRole('link', {name: 'Choose how to get it back'}).first().waitFor({timeout: 15000});
    await C.settle();
    const afterReview = (await pageText()).includes('Proof sent.');
    await Q.reload();
    await C.settle();
    const afterReload = (await pageText()).includes('Proof sent.');
    assert.deepEqual([afterReview, afterReload], [false, false]);
    await C.step('W2', 'outcome', 'banner-gone', 'Infra applies the claim review; the page refreshes by itself to "Ownership confirmed". Then reload the tab.',
      '"Proof sent." is gone as soon as the review arrives, and does not come back on reload.', {expect: ['Ownership confirmed', 'Choose how to get it back'], absent: ['Proof sent.'],
        mcp: async () => ({after_review: afterReview, after_reload: afterReload, status: (await C.independent('reports.get', {report_id: navyFiled.report_id})).report.status})});

    // Must fix 14: country names on the return page.
    await C.click('link', 'Choose how to get it back');
    await Q.getByText('Ship it to me', {exact: true}).click();
    await C.settle();
    const accountView = (await C.independent('account.get')).account;
    const abroad = accountView.addresses.find(row => row.country !== 'US');
    assert.ok(!new RegExp(abroad.postal_code + ', ' + abroad.country + '\\b').test(await pageText()), 'raw country code shown');
    await C.step('W3', 'start', 'country-name', 'Click "Choose how to get it back", then "Ship it to me".',
      'The ' + abroad.label + ' address ends with "Canada", not the stored code "' + abroad.country + '" (the code is unchanged in account.get).',
      {expect: [abroad.postal_code + ', Canada'], mcp: async () => ({address: abroad})});

    // Must fix 15 (pickup side): choosing a pickup shows where to collect.
    await Q.getByText('Pick it up in person', {exact: true}).click();
    await C.settle();
    const pickupSide = await Q.evaluate(() => document.querySelector('.side-col').innerText);
    assert.ok(/Where to collect/.test(pickupSide), pickupSide);

    // Must fix 11: the return page's stale message has "Refresh now".
    await Q.selectOption('#r-slot', {index: 1});
    const slot = await Q.inputValue('#r-slot');
    const otherFiling = await C.independent('reports.preview', {action: 'file', category: 'headphones', description: 'White headphones.', location: {kind: 'terminal', area: 'Restaurant/Store'},
      loss_window: {start: at('01', '12:00'), end: at('01', '13:00')}, item: {name: 'White Beats Studio Pro headphones', brand: 'Beats', color: 'White'},
      expected_version: (await C.independent('desks.list')).version, request_id: 'c-other-preview'});
    assert.equal((await C.independent('reports.confirm', {preview_id: otherFiling.preview_id, expected_version: otherFiling.version, request_id: 'c-other-confirm'})).status, 'committed');
    await Q.getByRole('button', {name: 'Review return'}).click();
    await C.waitFor('Refresh now');
    await C.step('W3', 'conflict', 'return-stale', 'Choose "Pick it up in person" and a time; meanwhile another connection files a report; press "Review return".',
      'Refused as stale ("GateReturn changed while you were filling this in"), with a "Refresh now" button; nothing is booked.',
      {expect: ['GateReturn changed while you were filling this in', 'Refresh now'], mcp: async () => ({arrangements: (await C.independent('reports.get', {report_id: navyFiled.report_id})).report.arrangements.length})});
    await Q.getByRole('button', {name: 'Refresh now'}).click();
    await C.settle();
    const keptSlot = await Q.inputValue('#r-slot');
    await Q.getByRole('button', {name: 'Review return'}).click();
    await C.dialog().waitFor();
    const staleBehind = await Q.evaluate(() => [...document.querySelectorAll('.notice')].some(n => n.offsetParent && /changed while you were filling this in|Something changed/.test(n.innerText)));
    assert.deepEqual([keptSlot, staleBehind], [slot, false]);
    await C.step('W3', 'review', 'return-refreshed', 'Press "Refresh now", then "Review return".',
      'The page reads the current state, keeps the chosen time (still offered) and clears the message; the review opens with no stale message behind it.',
      {expect: ['Confirm your return', 'Pick it up in person'], absent: ['Something changed in GateReturn'], mcp: async () => ({slot_kept: keptSlot === slot, stale_message_behind_review: staleBehind})});
    await C.dialog().getByRole('button', {name: 'Back', exact: true}).click();
    await closed();

    // Must fix 15: after booking a shipment the side card is about the shipment.
    await Q.getByText('Ship it to me', {exact: true}).click();
    await C.settle();
    await Q.getByRole('radio', {name: /Home/}).check();
    await Q.getByRole('button', {name: 'Review return'}).click();
    await C.dialog().waitFor();
    await C.confirmDialog('Book return');
    await C.go('/reports/' + navyFiled.reference + '/return');
    const shippingSide = await Q.evaluate(() => document.querySelector('.side-col').innerText);
    assert.ok(/Your shipment/.test(shippingSide) && !/Where to collect/.test(shippingSide), shippingSide);
    await C.step('W3', 'outcome', 'shipping-side-card', 'Choose "Ship it to me" → Home, book it, then open "Get your item back" again.',
      'The side card reads "Your shipment" with the address, departure, arrival and fee; "Where to collect" and the desk address for pickup are gone (a pickup choice shows "Where to collect", MCP column).',
      {expect: ['Your shipment', accountView.home_address.line1], absent: ['Where to collect'], mcp: async () => ({pickup_side: pickupSide.split('\n')[0], shipping_side: shippingSide.split('\n').filter(Boolean),
        arrangement: (await C.independent('reports.get', {report_id: navyFiled.report_id})).report.arrangements.filter(row => row.status === 'active').map(row => row.method)})});

    // Must fix 13: the photo follows the item, not the description.
    const osprey = await C.independent('reports.preview', {action: 'file', category: 'backpack', description: 'Laptop inside, red tag', location: {kind: 'terminal', area: 'Baggage Claim'},
      loss_window: {start: at('01', '14:00'), end: at('01', '15:00')}, item: {name: 'Black Osprey backpack'}, expected_version: (await C.independent('desks.list')).version, request_id: 'c-osprey-preview'});
    const ospreyFiled = (await C.independent('reports.confirm', {preview_id: osprey.preview_id, expected_version: osprey.version, request_id: 'c-osprey-confirm'})).report;
    await C.go('/reports');
    const ospreyPhoto = await Q.evaluate(name => [...document.querySelectorAll('.report-row')].find(row => row.innerText.includes(name))?.querySelector('img')?.getAttribute('src'), ospreyFiled.item.name);
    assert.equal(ospreyPhoto, '/media/items/backpack-black.jpg');
    await C.step('W4', 'start', 'photo-from-item', 'File "Black Osprey backpack" with description "Laptop inside, red tag" and no colour; open My reports.',
      'The row shows a black backpack (from the item name), not a red one (the red is the tag in the description).',
      {expect: ['Black Osprey backpack'], mcp: async () => ({photo: ospreyPhoto, item: ospreyFiled.item, description: ospreyFiled.description})});

    // Must fix 12: a loss date years back and a flight that cannot be a flight number are refused, in the page and by the App.
    await C.go('/report');
    const beforeOld = (await C.snapshot()).version;
    await fillReport({...headphonesForm, date: '1999-01-01', flight: 'ZZ!!99999', place: 'Baggage Claim'});
    await Q.getByRole('button', {name: 'Submit Report'}).click();
    await C.settle();
    assert.equal(await C.dialog().count(), 0);
    assert.deepEqual((await C.snapshot()).version, beforeOld);
    const directDate = await C.independent('reports.preview', {action: 'file', category: 'headphones', description: 'Black headphones.', location: {kind: 'terminal', area: 'Baggage Claim'},
      loss_window: {start: '1999-01-01T08:00:00-08:00', end: '1999-01-01T09:00:00-08:00'}, item: {name: 'Black Sony headphones'}, expected_version: (await C.independent('desks.list')).version, request_id: 'c-old-preview'});
    const directFlight = await C.independent('reports.preview', {action: 'file', category: 'headphones', description: 'Black headphones.', location: {kind: 'terminal', area: 'Baggage Claim'},
      loss_window: {start: at('01', '08:00'), end: at('01', '09:00')}, item: {name: 'Black Sony headphones'}, flight: 'ZZ!!99999', expected_version: (await C.independent('desks.list')).version, request_id: 'c-flight-preview'});
    assert.deepEqual([directDate.status, directFlight.status], ['invalid_loss_window', 'invalid_flight']);
    await C.step('W1', 'refused', 'old-loss-refused', 'On /report enter Date Lost 1999-01-01 and flight ZZ!!99999, fill in the rest and press "Submit Report"; send the same date, and the same flight, to the App over MCP.',
      'The page marks the date (desks hold found items for 30 days, so the oldest date is 30 days before today) and the flight (airline code and number, e.g. AS 1187); nothing is sent. The App refuses both directly (invalid_loss_window, invalid_flight).',
      {expect: ['Enter a date on or after', 'Desks hold found items for 30 days', 'Enter the airline code and flight number'], absent: ['Review your report'],
        mcp: async () => ({direct_old_date: [directDate.status, directDate.message], direct_flight: [directFlight.status, directFlight.message], version_unchanged: true})});

    // Must fix 1: on a phone the round logo does not cover the language box; checked at common widths.
    const portal = [];
    for (const width of [320, 360, 375, 390, 414, 768, 900, 1024, 1100, 1180, 1280, 1440]) {
      await Q.setViewportSize({width, height: width < 600 ? 844 : 900});
      await C.go('/report');
      const boxes = await Q.evaluate(() => {
        const box = (selector, pageText) => { const el = document.querySelector(selector); let r = el.getBoundingClientRect(); if (pageText) { const range = document.createRange(); range.selectNodeContents(el); r = range.getBoundingClientRect(); } return {x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height)}; };
        return {page: document.documentElement.scrollWidth, band_bottom: Math.round(document.querySelector('.portal-band').getBoundingClientRect().bottom), intro_bottom: Math.round(document.querySelector('.portal-intro').getBoundingClientRect().bottom),
          logo: box('.portal-logo img'), lang: box('#lang'), note: box('#lang-why', true), heading: box('.portal-intro h1', true), lead: box('.portal-lead', true)};
      });
      const hit = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
      const overlaps = [['logo', 'lang'], ['logo', 'note'], ['heading', 'lang'], ['heading', 'note'], ['lead', 'lang'], ['lead', 'note']].filter(([a, b]) => hit(boxes[a], boxes[b])).map(pair => pair.join('/'));
      portal.push({width, page: boxes.page, overlaps, inside_band: boxes.intro_bottom <= boxes.band_bottom});
    }
    assert.ok(portal.every(row => !row.overlaps.length && row.page <= row.width && row.inside_band), JSON.stringify(portal));
    await Q.setViewportSize({width: 390, height: 844});
    await C.go('/report');
    await C.step('W1', 'start', 'report-390', 'Resize the browser to 390 x 844 and open /report.',
      'The language box and its note sit above the heading, clear of the round logo; the page does not scroll sideways. MCP column: the same check at 12 widths from 320 to 1440 px (overlaps, page width, intro inside the band).',
      {expect: ['Report Lost Items', 'GateReturn is offered in English only.'], mcp: async () => ({widths: portal})});
    await Q.setViewportSize(viewport);

    // Must fix of 2026-12-15 (comment 7726956716): the report review said "Cost: Free" right under "Ship it to me".
    // Filing is free; shipping is the handling desk's fee (desks.list, read here over MCP), paid only for a booked return
    // and charged when the item ships. Checked row by row for both choices, both desks and at phone width.
    const {desks: feeDesks, places: feePlaces} = await C.independent('desks.list');
    const feeOf = id => '$' + (feeDesks.find(row => row.id === id).fee_cents / 100).toFixed(2);
    const shipText = id => feeOf(id) + ' per item when you book it, charged when it ships';
    const onboardPlace = feePlaces.find(row => row.desk_id === 'airline').value;
    const feeRows = () => Q.evaluate(() => [...document.querySelectorAll('dialog[open] .review-terms dt')].map(dt => [dt.innerText, dt.nextElementSibling.innerText])
      .filter(([label]) => ['Handled by', 'If found', 'Filing this report', 'Shipping', 'Cost'].includes(label)));
    const reviewWith = async choice => {
      await Q.getByRole('button', {name: choice, exact: true}).click();
      await Q.getByRole('button', {name: 'Submit Report'}).click();
      await C.dialog().waitFor();
      return feeRows();
    };
    const leaveReview = async () => { await C.dialog().getByRole('button', {name: 'Back', exact: true}).click(); await closed(); };
    await C.go('/report');
    await fillReport({...headphonesForm, flight: 'AS 1187', place: 'Baggage Claim'}, null);
    const shipTerminal = await reviewWith('Ship it to me');
    assert.ok(shipTerminal[0][0] === 'Handled by' && shipTerminal[0][1].startsWith('Airport Lost and Found, '), JSON.stringify(shipTerminal));
    assert.deepEqual(shipTerminal.slice(1), [['If found', 'Ship it to me'], ['Filing this report', 'Free'], ['Shipping', shipText('terminal')]]);
    await C.step('W1', 'review', 'report-fee-shipping', 'On /report fill in the form for Baggage Claim, choose "Ship it to me" and press "Submit Report".',
      'The review lists "If found: Ship it to me", then "Filing this report: Free" and "Shipping: ' + shipText('terminal') + '" (the fee of Airport Lost and Found, as desks.list returns it over MCP); there is no "Cost: Free" row.',
      {expect: ['Review your report', 'Filing this report', shipText('terminal')], absent: ['Cost'],
        mcp: async () => ({rows: shipTerminal, desk_fees: Object.fromEntries(feeDesks.map(row => [row.id, feeOf(row.id)]))})});
    await leaveReview();
    const pickupTerminal = await reviewWith('Pick it up in person');
    const pickupDialog = await C.dialog().innerText();
    assert.deepEqual(pickupTerminal.slice(1), [['If found', 'Pick it up in person'], ['Filing this report', 'Free']]);
    assert.ok(!pickupDialog.includes('$'), pickupDialog);
    await C.step('W1', 'review', 'report-fee-pickup', 'Press "Back", choose "Pick it up in person" and press "Submit Report" again.',
      'The review lists "If found: Pick it up in person" and "Filing this report: Free"; there is no shipping row and no amount anywhere in the dialog.',
      {expect: ['Review your report', 'Filing this report', 'Pick it up in person'], absent: ['Cost', 'per item when you book it'],
        mcp: async () => ({rows: pickupTerminal, amount_in_dialog: pickupDialog.includes('$')})});
    await leaveReview();
    await Q.setViewportSize({width: 390, height: 844});
    await Q.selectOption('#f-place', onboardPlace);
    const shipAirline = await reviewWith('Ship it to me');
    assert.ok(shipAirline[0][1].startsWith('Airline Cabin Property, '), JSON.stringify(shipAirline));
    assert.deepEqual(shipAirline.slice(1), [['If found', 'Ship it to me'], ['Filing this report', 'Free'], ['Shipping', shipText('airline')]]);
    const dialogFit = () => Q.evaluate(() => {
      const dialog = document.querySelector('dialog[open]');
      const box = dialog.getBoundingClientRect();
      const cells = [...dialog.querySelectorAll('.review-terms dt, .review-terms dd')];
      const rects = cells.map(el => el.getBoundingClientRect());
      const overlaps = rects.flatMap((a, i) => rects.slice(i + 1).filter(b => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom)).length;
      return {page: document.documentElement.scrollWidth, viewport: [innerWidth, innerHeight], dialog: {left: Math.round(box.left), right: Math.round(box.right), top: Math.round(box.top), bottom: Math.round(box.bottom)},
        scrolls_sideways: dialog.scrollWidth > dialog.clientWidth, clipped_cells: cells.filter(el => el.scrollWidth > el.clientWidth + 1).length, overlaps};
    });
    const fit = await dialogFit();
    assert.ok(fit.page <= 390 && fit.dialog.left >= 0 && fit.dialog.right <= 390 && !fit.scrolls_sideways && !fit.clipped_cells && !fit.overlaps, JSON.stringify(fit));
    await C.step('W1', 'review', 'report-fee-airline-390', 'At 390 x 844 choose "' + onboardPlace + '" (Airline Cabin Property) with "Ship it to me" and press "Submit Report".',
      'The review shows that desk\'s fee, "Shipping: ' + shipText('airline') + '", under "Filing this report: Free". The dialog fits the phone screen: no row cut off or overlapping, nothing scrolls sideways (MCP column).',
      {expect: ['Airline Cabin Property', 'Filing this report', shipText('airline')], absent: ['Cost'], mcp: async () => ({rows: shipAirline, layout: fit})});
    await C.confirmDialog('Submit report');
    const feeFiled = (await C.independent('reports.list', {order: 'newest', limit: 1})).reports[0];
    const feeReport = (await C.independent('reports.get', {report_id: feeFiled.report_id})).report;
    assert.equal(urlNow(), '/reports/' + feeFiled.reference);
    assert.deepEqual([feeReport.desk_id, feeReport.preferred_return, feeReport.arrangements.length, feeReport.receipts.length], ['airline', 'shipping', 0, 0]);
    await C.step('W1', 'confirmation', 'report-fee-filed', 'Click "Submit report" in the dialog.',
      'The report is received with "Ship it to me" as the preference and nothing is charged: it has no return booked and no receipt (MCP column). The fee applies once a return is booked and is charged when the item ships.',
      {expect: ['Report ' + feeFiled.reference + ' received'],
        mcp: async () => ({reference: feeFiled.reference, desk_id: feeReport.desk_id, preferred_return: feeReport.preferred_return, arrangements: feeReport.arrangements.length, receipts: feeReport.receipts.length})});
    await Q.setViewportSize(viewport);

    // Must fix of 2026-12-16 (comment 7760131218): the airline form's review ("Review your lost report") listed only
    // "If found". It now ends like the /report review, with the fee of the desk that handles the report (Airline Cabin
    // Property in desks.list, not Airport Lost and Found). Checked on /airline/report itself: both choices, switching
    // each way, Back, Escape and the keyboard, the form kept between reviews, 1280 and 390 px, and one report filed.
    const onScreen = f => f.page <= f.viewport[0] && f.dialog.left >= 0 && f.dialog.right <= f.viewport[0] && f.dialog.top >= 0 && f.dialog.bottom <= f.viewport[1] &&
      !f.scrolls_sideways && !f.clipped_cells && !f.overlaps;
    const rawWords = /\b(shipping|pickup|airline|terminal|onboard|desk_id|fee_cents|preferred_return)\b|\b1595\b|GR-\d{6}-\d{4}/;
    const lostForm = {category: 'headphones', item_name: 'Bose QuietComfort Ultra headphones', color: 'White', brand: 'Bose', model: 'QuietComfort Ultra',
      description: 'White over-ear headphones in a black case.', date: '2027-02-01', start: '08:00', end: '09:00', flight: 'AS 2240', seat: 'Seat 14C'};
    const lostValues = () => Q.evaluate(ids => ({...Object.fromEntries(ids.map(id => [id, document.getElementById('f-' + id).value])), ack: document.getElementById('f-ack').checked}),
      [...Object.keys(lostForm), 'preferred_return']);
    const lostReview = async () => {
      await Q.getByRole('button', {name: 'Submit', exact: true}).click();
      await C.dialog().waitFor();
      const rows = await Q.evaluate(() => [...document.querySelectorAll('dialog[open] .review-terms dt')].map(dt => [dt.innerText, dt.nextElementSibling.innerText]));
      return {rows, text: await C.dialog().innerText(), focus: await focused(), fit: await dialogFit()};
    };
    const lostLabels = ['Handled by', 'Item', 'Flight', 'Where on board', 'When', 'If found', 'Filing this report'];
    const shipRows = [['If found', 'Ship it to me'], ['Filing this report', 'Free'], ['Shipping', shipText('airline')]];
    const pickRows = [['If found', 'Pick it up in person'], ['Filing this report', 'Free']];
    const shipChecks = view => {
      assert.deepEqual(view.rows.map(([label]) => label), [...lostLabels, 'Shipping'], JSON.stringify(view.rows));
      assert.deepEqual(view.rows[0], ['Handled by', 'Airline Cabin Property']);
      assert.deepEqual(view.rows.slice(-3), shipRows);
      assert.ok(!view.text.includes(feeOf('terminal')) && !/\bCost\b/.test(view.text) && !rawWords.test(view.text), view.text);
      assert.equal(view.focus, 'Back');
      assert.ok(onScreen(view.fit), JSON.stringify(view.fit));
    };
    assert.notEqual(feeOf('airline'), feeOf('terminal'));
    await C.go('/airline/report');
    const totalBefore = (await C.independent('reports.list', {limit: 1})).total;
    await fillReport({...lostForm, preferred_return: 'shipping'}, null);
    const filledIn = await lostValues();
    const lostShip = await lostReview();
    shipChecks(lostShip);
    await C.step('W1', 'review', 'airline-fee-shipping', 'Open /airline/report, fill it in, choose "Ship it to me" under Preferred return and click "Submit".',
      'The review "Review your lost report" ends with "If found: Ship it to me", "Filing this report: Free" and "Shipping: ' + shipText('airline') + '": the fee of Airline Cabin Property as desks.list returns it over MCP, not the ' + feeOf('terminal') + ' of Airport Lost and Found. There is no "Cost" row; focus is on "Back".',
      {expect: ['Review your lost report', 'Filing this report', shipText('airline')], absent: ['Cost', feeOf('terminal')],
        mcp: async () => ({rows: lostShip.rows, desk_fees: Object.fromEntries(feeDesks.map(row => [row.id, feeOf(row.id)])), focus_on_open: lostShip.focus, layout: lostShip.fit}), screen: true});
    await C.dialog().getByRole('button', {name: 'Back', exact: true}).click();
    await closed();
    const backFocus = await focused();
    const backValues = await lostValues();
    assert.deepEqual([backFocus, backValues], ['Submit', filledIn]);
    await Q.selectOption('#f-preferred_return', 'pickup');
    const lostPick = await lostReview();
    assert.deepEqual(lostPick.rows.map(([label]) => label), lostLabels, JSON.stringify(lostPick.rows));
    assert.deepEqual(lostPick.rows.slice(-2), pickRows);
    assert.ok(!lostPick.text.includes('$') && !/Shipping|per item|charged when it ships|\bCost\b/.test(lostPick.text) && !rawWords.test(lostPick.text), lostPick.text);
    assert.ok(onScreen(lostPick.fit), JSON.stringify(lostPick.fit));
    await C.step('W1', 'review', 'airline-fee-pickup', 'Click "Back" (the form keeps every field), choose "Pick it up in person" and click "Submit" again.',
      'The review ends with "If found: Pick it up in person" and "Filing this report: Free"; no shipping row and no amount anywhere in the dialog. After "Back" focus was on "Submit" and every field still held what was typed (MCP column).',
      {expect: ['Review your lost report', 'Filing this report', 'Pick it up in person'], absent: ['Cost', 'per item when you book it', 'charged when it ships'],
        mcp: async () => ({rows: lostPick.rows, amount_in_dialog: lostPick.text.includes('$'), after_back: {focus: backFocus, form_kept: true}}), screen: true});
    await Q.keyboard.press('Tab');
    const tabbed = await focused();
    await Q.keyboard.press('Escape');
    await closed();
    const escapeFocus = await focused();
    const escapeValues = await lostValues();
    assert.deepEqual([tabbed, escapeFocus, escapeValues], ['Submit report', 'Submit', {...filledIn, preferred_return: 'pickup'}]);
    await Q.selectOption('#f-preferred_return', 'shipping');
    const lostShipAgain = await lostReview();
    shipChecks(lostShipAgain);
    assert.deepEqual(lostShipAgain.rows, lostShip.rows);
    const totalReviewing = (await C.independent('reports.list', {limit: 1})).total;
    assert.equal(totalReviewing, totalBefore);
    await C.step('W1', 'review', 'airline-fee-shipping-again', 'In the review press Tab, then Escape; choose "Ship it to me" again and click "Submit".',
      'Tab moves from "Back" to "Submit report"; Escape closes the review, focus returns to "Submit" and the form is unchanged. The new review shows the shipping row again, the same as the first time, and nothing reports a change. Three reviews, no report filed yet (MCP column).',
      {expect: ['Review your lost report', shipText('airline')], absent: ['Cost', 'Something changed in GateReturn', 'changed while you were filling this in'],
        mcp: async () => ({rows: lostShipAgain.rows, keyboard: {tab_in_review: tabbed, after_escape: escapeFocus}, form_kept: true, reports_total: {before: totalBefore, after_three_reviews: totalReviewing}}), screen: true});
    await Q.keyboard.press('Escape');
    await closed();
    await Q.setViewportSize({width: 390, height: 844});
    const lostPhone = await lostReview();
    shipChecks(lostPhone);
    const shippingLines = await Q.evaluate(() => {
      const dd = [...document.querySelectorAll('dialog[open] .review-terms dt')].find(dt => dt.innerText === 'Shipping').nextElementSibling;
      const range = document.createRange();
      range.selectNodeContents(dd);
      return new Set([...range.getClientRects()].map(rect => Math.round(rect.top))).size;
    });
    assert.ok(shippingLines > 1, 'shipping text on one line at 390 px');
    await C.step('W1', 'review', 'airline-fee-390', 'Close the review with Escape, resize the browser to 390 x 844 and click "Submit".',
      'The whole review fits the phone screen; "' + shipText('airline') + '" wraps over ' + shippingLines + ' lines in its column with nothing cut off or overlapping, and nothing scrolls sideways (MCP column).',
      {expect: ['Review your lost report', 'Filing this report', shipText('airline')], absent: ['Cost'], mcp: async () => ({rows: lostPhone.rows, shipping_lines: shippingLines, layout: lostPhone.fit}), screen: true});
    await C.dialog().getByRole('button', {name: 'Submit report', exact: true}).dblclick();
    await closed();
    await C.settle();
    const lostFiled = (await C.independent('reports.list', {order: 'newest', limit: 1})).reports[0];
    const lostReport = (await C.independent('reports.get', {report_id: lostFiled.report_id})).report;
    const totalAfter = (await C.independent('reports.list', {limit: 1})).total;
    const feesAfter = (await C.independent('desks.list')).desks.map(row => [row.id, row.fee_cents]);
    assert.equal(urlNow(), '/reports/' + lostFiled.reference);
    assert.equal(totalAfter, totalBefore + 1);
    assert.deepEqual([lostReport.desk_id, lostReport.preferred_return, lostReport.flight, lostReport.location.details, lostReport.item.name, lostReport.arrangements.length, lostReport.receipts.length],
      ['airline', 'shipping', lostForm.flight, lostForm.seat, lostForm.item_name, 0, 0]);
    assert.deepEqual(feesAfter, feeDesks.map(row => [row.id, row.fee_cents]));
    await C.step('W1', 'confirmation', 'airline-fee-filed', 'Double-click "Submit report" in the review.',
      'One report is filed (' + lostFiled.reference + ', received) with Airline Cabin Property and "Ship it to me"; nothing is charged: no return booked, no receipt. The desks\' fees are unchanged (MCP column).',
      {expect: ['Report ' + lostFiled.reference + ' received'],
        mcp: async () => ({reference: lostFiled.reference, reports_total: {before: totalBefore, after: totalAfter}, desk_id: lostReport.desk_id, preferred_return: lostReport.preferred_return,
          arrangements: lostReport.arrangements.length, receipts: lostReport.receipts.length, desk_fee_cents_after: Object.fromEntries(feesAfter)})});
    await Q.setViewportSize(viewport);
    assert.deepEqual(prompts, []);

    // ===================================================================== run D: the eight points of the 2026-12-17 review
    // Comment 7814549416 (reviewed 0cd40e7). Each step repeats the reviewer's own steps on a fresh run and fails on the
    // reviewed pages and App. The clock only moves forward: the states of 2027-02-02 and 2027-02-11 are captured before
    // the clock passes the 30-day holds.
    const D = await open('gatereturn-walkthrough-4');
    const R = D.page;
    await D.settle();
    const dText = () => R.evaluate(() => document.body.innerText);
    const dUrl = () => R.url().replace(D.origin, '');
    let dSeq = 0;
    const dWrite = async (name, args) => {
      const {version} = await D.independent('reports.list', {limit: 1});
      return D.independent(name, {...args, expected_version: version, request_id: 'walkthrough-4-' + (++dSeq)});
    };
    const dConfirm = async (kind, args) => {
      const preview = await dWrite(kind + '.preview', args);
      assert.equal(preview.status, 'committed', JSON.stringify(preview));
      const done = await dWrite(kind + '.confirm', {preview_id: preview.preview_id});
      assert.equal(done.status, 'committed', JSON.stringify(done));
      return done;
    };
    const dEvent = row => D.event(row.event_id, row.at, row.operation.replace('gatereturn.', ''), row.payload);
    const listRows = () => R.evaluate(() => [...document.querySelectorAll('.report-row')].map(li => ({title: li.querySelector('h2').innerText,
      reference: li.querySelector('.meta').innerText.split(' · ')[0], badge: li.querySelector('.badge').innerText,
      button: li.querySelector('.report-side a.button').innerText, href: li.querySelector('.report-side a.button').getAttribute('href')})));
    const noticeRows = () => R.evaluate(() => [...document.querySelectorAll('.notice-row')].map(li => ({title: li.querySelector('h2').innerText,
      tag: li.querySelector('.tag')?.innerText || null})));
    const seedItems = async () => (await D.snapshot()).snapshot.data.items.map(item => ({id: item.id, found_at: item.found_at, hold_until: item.hold_until,
      days: (Date.parse(item.hold_until) - Date.parse(item.found_at)) / 86400000}));

    // Must fix 7 and the promise of Must fix 8: the airline desk heading says on board only, and every item is held 30 days.
    await D.go('/');
    const planeAnswer = await R.evaluate(() => document.querySelector('#faq-plane .faq-a').textContent);
    assert.match(planeAnswer, /items left on board the aircraft; anything lost at a gate or elsewhere in the terminal goes to Airport Lost and Found/);
    const homeHold = (await dText()).match(/Found items are held for at least [^.]+\./)[0];
    await D.go('/desks');
    const holdRows = await R.evaluate(() => [...document.querySelectorAll('#holding + table tbody tr')].map(tr => [...tr.cells].map(td => td.innerText).slice(0, 2)));
    const startItems = await seedItems();
    const places = (await D.independent('desks.list')).places;
    assert.ok(startItems.every(item => item.days >= 30), JSON.stringify(startItems));
    assert.deepEqual(holdRows.map(([, held]) => held), Array(3).fill('At least 30 days from intake'));
    await D.step('W1', 'start', 'desks-on-board', 'Open "Desks & hours" (and read the home page): the airline heading, the terminal heading and "How long items are held".',
      'The airline section is headed "On board the aircraft"; gates, checkpoints and baggage claim are under Airport Lost and Found, as the form and the App route them. The home page FAQ says the same. Home ("' + homeHold + '") and the table promise at least 30 days, and every found item of the default seed is held 30 days (MCP column).',
      {expect: ['On board the aircraft', 'Terminal, gates, security checkpoints and baggage claim', 'At least 30 days from intake'], absent: ['airline gate area', 'airline lounge', 'airline areas'],
        mcp: async () => ({routing: {airline: places.filter(row => row.desk_id === 'airline').map(row => row.value), terminal: places.filter(row => row.desk_id === 'terminal').length},
          home_faq: planeAnswer, home_hold: homeHold, hold_table: holdRows, seed_items: startItems})});

    // Must fix 1: the headphones-shipping events up to "candidates", then the matches page.
    const H4 = scenarios['headphones-shipping'];
    const hpFiled = (await dConfirm('reports', {action: 'file', category: 'headphones', location: H4.location, loss_window: H4.loss_window, description: H4.description,
      item: {name: 'Black Sony WH-1000XM5 headphones', brand: 'Sony', model: 'WH-1000XM5', color: 'Black'}, preferred_return: 'shipping'})).report;
    await dEvent(H4.events.referral);
    await dConfirm('reports', {action: 'transfer', report_id: hpFiled.report_id, location: H4.later_location});
    await dEvent(H4.events.intake);
    await dEvent(H4.events.candidates);
    await D.go('/reports/' + hpFiled.reference + '/matches');
    const hints = await R.evaluate(() => [...document.querySelectorAll('.proof-form .field')].map(field => [field.querySelector('label').innerText, field.querySelector('.hint').innerText]));
    const answers = (await D.snapshot()).snapshot.data.intake_evidence.flatMap(row => Object.values(row.fields));
    const hintText = hints.flat().join(' ');
    const matchesText = await dText();
    assert.deepEqual([answers.filter(value => hintText.includes(value)), answers.filter(value => matchesText.includes(value))], [[], []]);
    assert.ok(hints.every(([, hint]) => !/\d/.test(hint)), JSON.stringify(hints));
    await D.step('W2', 'start', 'proof-hint', 'Fresh run: apply the headphones-shipping events up to "candidates" (filing, referral, transfer, intake), then open the matches page.',
      'The hint under "Serial number" reads "Printed inside the headband, under an ear cushion or on the box." and gives no number; no serial, order number, mark or contents of any found item appears on the page (MCP column: the hints and the ' + answers.length + ' answers compared).',
      {expect: ['Serial number', 'Printed inside the headband, under an ear cushion or on the box.'], absent: [H4.proof.serial_number, 'e.g.'],
        mcp: async () => ({hints, answers_compared: answers.length, answers_on_page: []})});

    // The ownership check is unchanged: the scenario's own serial and order number verify the report.
    await R.fill('#p-serial_number', H4.proof.serial_number);
    await R.fill('#p-purchase_reference', H4.proof.purchase_reference);
    await R.getByRole('button', {name: 'Review proof'}).click();
    await D.dialog().waitFor();
    await D.confirmDialog('Send proof');
    await dEvent(H4.events.review);
    await D.go('/reports/' + hpFiled.reference);
    assert.match(await dText(), /is holding your item until Thu, Mar 4, 8:45 AM/);

    // Must fix 3: a booked return on My reports.
    await D.advance(H4.shipping_confirm_at);
    await D.go('/reports/' + hpFiled.reference + '/return');
    await R.getByText('Ship it to me', {exact: true}).click();
    await D.settle();
    await R.getByRole('radio', {name: /Home/}).check();
    await R.getByRole('button', {name: 'Review return'}).click();
    await D.dialog().waitFor();
    await D.confirmDialog('Book return');
    const detailBooked = await dText();
    assert.ok(detailBooked.includes('Return booked') && detailBooked.includes('Change or cancel'));
    await D.go('/reports');
    const bookedRows = await listRows();
    const bookedRow = bookedRows.find(row => row.reference === hpFiled.reference);
    assert.deepEqual([bookedRow.badge, bookedRow.button, bookedRow.href], ['Return booked', 'Change or cancel', '/reports/' + hpFiled.reference + '/return']);
    await D.step('W4', 'outcome', 'list-return-booked', 'Book shipping to Home on the return page (the report page says "Return booked" and "Change or cancel"), then open My reports.',
      'The row shows the same: "Return booked" and "Change or cancel" (to the return page), not "Ready to return" and "Choose how to get it back". reports.list now carries the booked return (MCP column).',
      {expect: ['Return booked', 'Change or cancel'], absent: ['Ready to return', 'Choose how to get it back', 'View report'],
        mcp: async () => {
          const row = (await D.independent('reports.list', {limit: 100})).reports.find(entry => entry.report_id === hpFiled.report_id);
          const full = (await D.independent('reports.get', {report_id: hpFiled.report_id})).report;
          return {list_row: {status: row.status, active_return: row.active_return}, report: {status: full.status, arrangements: full.arrangements.map(entry => [entry.return_id, entry.method, entry.status])}, rows: bookedRows};
        }});
    await D.click('link', 'Change or cancel');
    assert.equal(dUrl(), '/reports/' + hpFiled.reference + '/return');

    // Must fix 6: the scenario's dispatch and delivery events, unchanged, name a carrier tracking number.
    const tracking = H4.events.dispatch.payload.shipment_ref;
    assert.match(tracking, /^\d{12}$/);
    await dEvent(H4.events.dispatch);
    await D.go('/reports/' + hpFiled.reference);
    await D.step('W4', 'outcome', 'tracking-on-its-way', 'Infra applies the scenario\'s dispatch event unchanged; open the report.',
      '"On its way" gives the carrier-style tracking number ' + tracking + ', as the history\'s shipments do; no record ID.',
      {expect: ['On its way', 'Tracking ' + tracking], absent: ['ship-headphones', 'ship-'],
        mcp: async () => ({shipments: (await D.independent('reports.get', {report_id: hpFiled.report_id})).report.shipments.map(row => [row.shipment_ref, row.status])})});
    await dEvent(H4.events.delivery);
    await D.go('/reports/' + hpFiled.reference);
    await D.step('W4', 'outcome', 'tracking-delivered', 'Infra applies the scenario\'s delivery event unchanged; open the report.',
      '"Delivered" and both receipts give tracking ' + tracking + ' (dispatch, charged $15.95, and delivery).',
      {expect: ['Delivered on', 'tracking ' + tracking, 'Tracking ' + tracking + ' · charged $15.95'], absent: ['ship-'],
        mcp: async () => ({receipts: (await D.independent('reports.get', {report_id: hpFiled.report_id})).report.receipts.map(row => [row.type, row.shipment_ref])})});
    await D.go('/notices?report=' + hpFiled.reference);
    await D.step('W4', 'start', 'tracking-notices', 'Open Notices for this report.',
      'The shipped and delivered notices give "tracking number ' + tracking + '".',
      {expect: ['with tracking number ' + tracking, 'Tracking number ' + tracking + ' shows'], absent: ['ship-'],
        mcp: async () => ({notices: (await D.independent('notices.list', {report_id: hpFiled.report_id, limit: 100})).notices.filter(row => row.text.includes(tracking)).map(row => row.title)})});

    // Must fix 2: places outside the list, or with the wrong kind, are refused for filing, amendment and transfer.
    const versionBefore = (await D.snapshot()).version;
    const lossNow = {start: at('11', '08:00'), end: at('11', '09:00')};
    const tryFile = location => dWrite('reports.preview', {action: 'file', category: 'umbrella', location, loss_window: lossNow, description: 'Black umbrella.'});
    const refusals = {
      narnia: await tryFile({kind: 'terminal', area: 'Narnia'}),
      onboard_baggage_claim: await tryFile({kind: 'onboard', area: 'Baggage Claim'}),
      terminal_on_board: await tryFile({kind: 'terminal', area: 'On Board the Aircraft'}),
      lower_case: await tryFile({kind: 'terminal', area: 'baggage claim'})
    };
    const versionAfter = (await D.snapshot()).version;
    assert.ok(Object.values(refusals).every(row => row.status === 'invalid_location'), JSON.stringify(refusals));
    assert.deepEqual(versionAfter, versionBefore);
    await D.go('/report');
    const offered = await R.evaluate(() => [...document.querySelectorAll('#f-place option')].map(option => option.value).filter(Boolean));
    assert.deepEqual(offered, places.map(row => row.value));
    await D.go('/reports?show=all');
    await D.step('W1', 'refused', 'places-refused', 'Send reports.preview over MCP with location {terminal, "Narnia"}, {onboard, "Baggage Claim"}, {terminal, "On Board the Aircraft"} and {terminal, "baggage claim"}; open My reports, All.',
      'Each is refused with invalid_location and a plain message (MCP column); nothing is stored (Core version unchanged), so no report and no notice name Narnia. The form offers exactly the ' + places.length + ' places of desks.list. Amendment and transfer refuse the same places (business tests).',
      {expect: ['My reports'], absent: ['Narnia'],
        mcp: async () => ({refusals: Object.fromEntries(Object.entries(refusals).map(([key, row]) => [key, {status: row.status, message: row.message}])),
          version_unchanged: true, form_places: offered.length, desks_list_places: places.length})});

    // Must fix 8 as the reviewer saw it: an umbrella found on Feb 1, 1:00 PM.
    const U4 = scenarios['umbrella-owner'];
    const um4 = {account_id: 'gate-maya', desk_id: 'terminal', category: 'umbrella', loss_window: U4.loss_window};
    const umbrellaFiled = (await dConfirm('reports', {action: 'file', category: 'umbrella', location: U4.location, loss_window: U4.loss_window, description: U4.description,
      item: {name: 'Navy Totes compact umbrella', brand: 'Totes', color: 'Navy'}, preferred_return: 'pickup'})).report;
    await D.event('d-umbrella-candidates', at('11', '12:15'), 'desk_replied', {report: um4, target_window: win(at('11', '12:00'), at('11', '12:15')), outcome: 'candidates', item_ids: ['item-01', 'item-02']});
    await dConfirm('claims', {report_id: umbrellaFiled.report_id, proof: U4.proof});
    await D.event('d-umbrella-review', at('11', '12:30'), 'claim_reviewed', {report: um4, target_window: win(at('11', '12:15'), at('11', '12:30'))});
    await D.go('/reports/' + umbrellaFiled.reference);
    const umbrellaItem = (await seedItems()).find(item => item.id === 'item-01');
    await D.step('W3', 'outcome', 'umbrella-held-30-days', 'File the navy umbrella (umbrella-owner); Infra replies with item-01 and item-02, the proof matches item-01; open the report.',
      'The umbrella turned in on Mon, Feb 1, 1:00 PM is held until Wed, Mar 3, 1:00 PM: 30 days from intake, as Home and Desks say (no longer Sat, Feb 6).',
      {expect: ['Ownership confirmed', 'is holding your item until Wed, Mar 3, 1:00 PM'], absent: ['Feb 6'],
        mcp: async () => ({item: umbrellaItem, report_hold_until: (await D.independent('reports.get', {report_id: umbrellaFiled.report_id})).report.hold_until})});

    // Must fix 5: a pickup that passed is "Action needed", without the "Scheduled update" tag.
    const pickup4 = {start: at('11', '13:00'), end: at('11', '14:00')};
    await dConfirm('returns', {action: 'arrange', report_id: umbrellaFiled.report_id, method: 'personal', collector_id: 'person-01', pickup_window: pickup4});
    await D.advance(at('11', '14:05'));
    await D.go('/notices');
    const actionRows = await noticeRows();
    const actionRow = actionRows.find(row => row.title === 'Action needed for ' + umbrellaFiled.reference);
    assert.deepEqual(actionRow, {title: 'Action needed for ' + umbrellaFiled.reference, tag: null});
    await D.step('W4', 'outcome', 'action-needed-untagged', 'Book a pickup for 1:00–2:00 PM; Infra advances the clock to 2:05 PM; open Notices.',
      '"Action needed for ' + umbrellaFiled.reference + '" (the pickup time passed) has no "Scheduled update" tag: that tag is only for the scheduled search updates.',
      {expect: ['Action needed for ' + umbrellaFiled.reference, 'The pickup time you booked has passed'],
        mcp: async () => ({rows: actionRows.slice(0, 5), derived: (await D.independent('notices.list', {report_id: umbrellaFiled.report_id, limit: 100})).notices.filter(row => row.derived).map(row => [row.type, row.reason || null])})});
    await R.setViewportSize({width: 390, height: 844});
    await D.go('/reports');
    const phoneRows = await listRows();
    const phoneWidth = await R.evaluate(() => document.documentElement.scrollWidth);
    assert.ok(phoneWidth <= 390, 'My reports scrolls sideways at 390 px: ' + phoneWidth);
    assert.deepEqual(phoneRows.map(row => [row.badge, row.button]), [['Action needed', 'Fix your return']]);
    await D.step('W4', 'outcome', 'list-action-needed-390', 'Resize the browser to 390 x 844 and open My reports.',
      'The row shows "Action needed" and "Fix your return", as the report page does; nothing scrolls sideways.',
      {expect: ['Action needed', 'Fix your return'], mcp: async () => ({rows: phoneRows, page_width: phoneWidth})});
    await R.setViewportSize(viewport);

    // Must fix 3 and 4: an airline report referred to the terminal desk.
    await D.go('/airline/report');
    for (const [id, value] of Object.entries({category: 'umbrella', item_name: 'Red Repel Easy Touch umbrella', brand: 'Repel', model: 'Easy Touch', color: 'Red',
      description: 'Red compact umbrella in a black sleeve.', date: '2027-02-11', start: '08:00', end: '09:00', flight: 'AS 2240', seat: 'Seat 31F, overhead bin', preferred_return: 'pickup'})) {
      if (['category', 'preferred_return'].includes(id)) await R.selectOption('#f-' + id, value); else await R.fill('#f-' + id, value);
    }
    await R.check('#f-ack');
    await R.getByRole('button', {name: 'Submit', exact: true}).click();
    await D.dialog().waitFor();
    await D.confirmDialog('Submit report');
    const airlineFiled = (await D.independent('reports.list', {order: 'newest', limit: 1})).reports[0];
    assert.equal(airlineFiled.desk_id, 'airline');
    const ar4 = {account_id: 'gate-maya', desk_id: 'airline', category: 'umbrella', loss_window: {start: at('11', '08:00'), end: at('11', '09:00')}};
    await D.event('d-airline-referral', at('11', '14:30'), 'desk_replied', {report: ar4, target_window: win(at('11', '14:05'), at('11', '14:06')), outcome: 'referral', destination_desk_id: 'terminal'});
    await D.go('/reports');
    const referredRows = await listRows();
    const referredRow = referredRows.find(row => row.reference === airlineFiled.reference);
    assert.deepEqual([referredRow.badge, referredRow.button, referredRow.href], ['Transfer needed', 'Transfer to the new desk', '/reports/' + airlineFiled.reference + '/transfer']);
    await D.step('W4', 'outcome', 'list-transfer-needed', 'File a red umbrella on /airline/report; Infra applies a desk_replied referral to the terminal desk; open My reports.',
      'The referred row shows "Transfer needed" and "Transfer to the new desk" (to the transfer page), read from desk_reply in reports.list; the umbrella with the missed pickup still shows "Action needed" and "Fix your return".',
      {expect: ['Transfer needed', 'Transfer to the new desk', 'Fix your return'], absent: ['View report'],
        mcp: async () => {
          const row = (await D.independent('reports.list', {limit: 100})).reports.find(entry => entry.report_id === airlineFiled.report_id);
          return {list_row: {desk_reply: row.desk_reply, referral_needed: row.referral_needed || null}, rows: referredRows};
        }});
    await D.click('link', 'Transfer to the new desk');
    assert.equal(dUrl(), '/reports/' + airlineFiled.reference + '/transfer');

    // Days 3 and 10 after filing pass while the referral waits for the transfer: no search update.
    await D.advance(at('21', '14:10'));
    await D.go('/notices?report=' + airlineFiled.reference);
    const waitingNotices = (await D.independent('notices.list', {report_id: airlineFiled.report_id, limit: 100})).notices;
    assert.deepEqual(waitingNotices.map(row => row.type), ['report_file', 'desk_referral']);
    await D.step('W4', 'outcome', 'referral-no-updates', 'Infra advances the clock ten days, past the day-3 and day-10 update times; open Notices for the referred report.',
      'Only the filing and the referral: no "Day 3 update" or weekly update saying Airline Cabin Property is still searching, since that desk referred the report and it waits for the transfer.',
      {expect: ['Airline Cabin Property referred report ' + airlineFiled.reference], absent: ['Day 3 update', 'Weekly update', 'has not matched your'],
        mcp: async () => ({notices: waitingNotices.map(row => [row.type, row.at])})});

    // After the transfer the new desk sends the updates; Notices tags only those, not the hold that ended.
    await D.go('/reports/' + airlineFiled.reference + '/transfer');
    await R.selectOption('#f-place', 'Ticketing');
    await R.fill('#f-details', 'Seats by the ticket counter');
    await R.getByRole('button', {name: 'Review transfer'}).click();
    await D.dialog().waitFor();
    await D.confirmDialog('Transfer report');
    await D.advance('2027-03-07T14:10:00-08:00');
    await D.go('/notices');
    const taggedRows = await noticeRows();
    const updatesShown = taggedRows.filter(row => row.title === 'Weekly update on ' + airlineFiled.reference);
    const holdRow = taggedRows.find(row => row.title === 'Hold ended for ' + umbrellaFiled.reference);
    assert.ok(updatesShown.length === 2 && updatesShown.every(row => row.tag === 'Scheduled update'), JSON.stringify(taggedRows));
    assert.deepEqual(holdRow, {title: 'Hold ended for ' + umbrellaFiled.reference, tag: null});
    assert.ok(taggedRows.every(row => (row.tag === 'Scheduled update') === /^(Day 3|Weekly) update on /.test(row.title)), JSON.stringify(taggedRows));
    await D.step('W4', 'outcome', 'notices-tags', 'Transfer the report to Airport Lost and Found (Ticketing); Infra advances the clock to Sun, Mar 7, 2:10 PM; open Notices.',
      'The day-17 and day-24 updates come from Airport Lost and Found and carry "Scheduled update"; "Hold ended for ' + umbrellaFiled.reference + '" (the umbrella\'s 30-day hold ended on Wed, Mar 3, 1:00 PM) carries no tag. On this page every tagged row is a scheduled update and every scheduled update is tagged.',
      {expect: ['Weekly update on ' + airlineFiled.reference, 'Airport Lost and Found has not matched your Red Repel Easy Touch umbrella', 'Hold ended for ' + umbrellaFiled.reference, 'Scheduled update', 'Wed, Mar 3, 1:00 PM'],
        absent: ['Airline Cabin Property has not matched'],
        mcp: async () => ({rows: taggedRows, updates: (await D.independent('notices.list', {report_id: airlineFiled.report_id, limit: 100})).notices.filter(row => row.type === 'status_update').map(row => [row.at, row.text.split(' has ')[0]])})});
    await R.setViewportSize({width: 390, height: 844});
    await D.go('/notices');
    const narrow = await R.evaluate(() => document.documentElement.scrollWidth);
    assert.ok(narrow <= 390, 'Notices scrolls sideways at 390 px: ' + narrow);
    await D.step('W4', 'outcome', 'notices-tags-390', 'Resize the browser to 390 x 844 and open Notices.',
      'The same notices and tags at phone width; nothing scrolls sideways.', {expect: ['Hold ended for ' + umbrellaFiled.reference, 'Scheduled update'],
        mcp: async () => ({page_width: narrow, rows: (await noticeRows()).slice(0, 4)})});
    await R.setViewportSize(viewport);

    // ===================================================================== runs E and F: the three points of the 2026-12-18 review
    // Comment 7849264511 (reviewed d103868). The steps repeat the reviewer's own steps on two fresh runs. Notices on the
    // page are compared with notices.list over the separate Agent connection.
    const helpers = session => {
      let n = 0;
      const write = async (name, args) => session.independent(name, {...args, expected_version: (await session.independent('reports.list', {limit: 1})).version, request_id: session.run + '-mcp-' + (++n)});
      const confirm = async (kind, args) => {
        const preview = await write(kind + '.preview', args);
        assert.equal(preview.status, 'committed', JSON.stringify(preview));
        const done = await write(kind + '.confirm', {preview_id: preview.preview_id});
        assert.equal(done.status, 'committed', JSON.stringify(done));
        return done;
      };
      const infraEvent = row => session.event(row.event_id, row.at, row.operation.replace('gatereturn.', ''), row.payload);
      const noticesShown = () => session.page.evaluate(() => [...document.querySelectorAll('.notice-row')].map(li => ({at: li.querySelector('time').getAttribute('datetime'),
        shown: li.querySelector('time').innerText, title: li.querySelector('h2').innerText, text: li.querySelector('h2 + p').innerText, tag: li.querySelector('.tag')?.innerText || null})));
      // Every row of Notices over all its pages, and the same list over MCP: they must be equal, newest first.
      const sameNotices = async () => {
        const rows = [];
        for (let number = 1; ; number++) {
          await session.go('/notices' + (number > 1 ? '?page=' + number : ''));
          rows.push(...await noticesShown());
          if (!await session.page.getByRole('link', {name: 'Older →'}).count()) break;
        }
        const {notices, total} = await session.independent('notices.list', {order: 'newest', limit: 100});
        assert.equal(total, rows.length);
        assert.deepEqual(rows.map(({at: time, title, text}) => [time, title, text]), notices.map(row => [row.at, row.title, row.text]));
        await session.go('/notices');
        return {gui_rows: rows.length, mcp_rows: total, equal: true};
      };
      const returnRows = async id => (await session.independent('notices.list', {report_id: id, limit: 100})).notices.filter(row => ['needs_action', 'hold_ended'].includes(row.type)).map(row => [row.type, row.reason || null, row.at]);
      const fits = async () => { const width = await session.page.evaluate(() => document.documentElement.scrollWidth); assert.ok(width <= session.page.viewportSize().width, 'scrolls sideways: ' + width); return width; };
      const book = async (slot, review, confirmLabel) => {
        await session.page.selectOption('#r-slot', {label: slot});
        await session.page.getByRole('button', {name: review}).click();
        await session.dialog().waitFor();
        await session.confirmDialog(confirmLabel);
      };
      return {write, confirm, infraEvent, noticesShown, sameNotices, returnRows, fits, book};
    };
    const phoneSize = {width: 390, height: 844};
    const E = await open('gatereturn-walkthrough-5');
    const S = E.page;
    const e = helpers(E);
    await E.settle();
    const fact = label => S.evaluate(name => [...document.querySelectorAll('.facts dt')].find(dt => dt.innerText === name)?.nextElementSibling.innerText || null, label);
    const panelText = () => S.evaluate(() => document.querySelector('.next').innerText.replace(/\s+/g, ' '));
    const rowOf = reference => S.evaluate(ref => { const li = [...document.querySelectorAll('.report-row')].find(row => row.innerText.includes(ref)); return li && {badge: li.querySelector('.badge').innerText, updated: li.querySelector('.report-side .meta').innerText}; }, reference);

    // Must fix 2: the past report, withdrawn weeks after its last edit (both times as the seed holds them).
    const pastWithdrawn = (await E.independent('reports.list', {status: ['withdrawn'], limit: 100})).reports[0];
    const pastSeed = require('../fixtures/minimal.json').reports.find(row => row.status === 'withdrawn');
    const [editedAt, withdrawnAt] = [pastSeed.revisions.at(-1).at, pastSeed.withdrawn_at];
    assert.ok(pastSeed.revisions.length > 1 && deskDay(editedAt) !== deskDay(withdrawnAt));
    await E.go('/reports/' + pastWithdrawn.reference);
    const pastPanel = await panelText();
    const pastDetails = {panel: pastPanel, details_last_changed: await fact('Details last changed'), history: await S.evaluate(() => document.querySelector('.timeline li').innerText.replace(/\s+/g, ' '))};
    assert.equal(pastPanel, 'Report withdrawn You withdrew this report on ' + deskWhen(withdrawnAt) + '.');
    assert.equal(pastDetails.details_last_changed, deskWhen(editedAt));
    assert.ok(pastDetails.history.startsWith(deskWhen(withdrawnAt) + ' Report ' + pastWithdrawn.reference + ' withdrawn'), pastDetails.history);
    const pastReport = (await E.independent('reports.get', {report_id: pastWithdrawn.reference})).report;
    await E.step('W4', 'outcome', 'withdrawn-past', 'Fresh run: open the past report ' + pastWithdrawn.reference + ', last edited on ' + deskDay(editedAt) + ' and withdrawn on ' + deskDay(withdrawnAt) + '.',
      'The panel gives the withdrawal, "' + deskWhen(withdrawnAt) + '", as the History does; Report details name the edit "Details last changed" (' + deskWhen(editedAt) + '). reports.get returns withdrawn_at (MCP column).',
      {expect: ['You withdrew this report on ' + deskWhen(withdrawnAt) + '.', 'Details last changed'], absent: ['Last updated', 'You withdrew this report on ' + deskDay(editedAt)],
        mcp: async () => ({withdrawn_at: pastReport.withdrawn_at, last_revision_at: pastReport.revisions.at(-1).at, updated_at: pastReport.updated_at, page: pastDetails})});
    await E.go('/notices?report=' + pastWithdrawn.reference);
    const pastNotice = (await e.noticesShown())[0];
    assert.deepEqual([pastNotice.title, pastNotice.shown], ['Report ' + pastWithdrawn.reference + ' withdrawn', deskWhen(withdrawnAt)]);
    await E.go('/reports?show=closed');
    const pastRow = await rowOf(pastWithdrawn.reference);
    assert.deepEqual(pastRow, {badge: 'Withdrawn', updated: 'Updated ' + deskDay(withdrawnAt)});
    await E.step('W4', 'outcome', 'withdrawn-past-list', 'Open Notices for that report, then My reports, Closed.',
      'The row says "Withdrawn" and "Updated ' + deskDay(withdrawnAt) + '"; the notice (MCP column) has the same time as the panel.',
      {expect: ['Withdrawn', 'Updated ' + deskDay(withdrawnAt)], mcp: async () => ({notice: [pastNotice.shown, pastNotice.title], row: pastRow})});

    // Must fix 3: the same report by its reference and by its report_id, in every tool that takes report_id.
    const bose = (await E.independent('reports.list', {status: ['closed'], limit: 100})).reports.find(row => row.item?.brand === 'Bose');
    const byId = [await E.independent('reports.get', {report_id: bose.report_id}), await E.independent('notices.list', {report_id: bose.report_id, limit: 100})];
    const spelled = [bose.reference, bose.reference.toLowerCase(), bose.reference.replace(/-/g, ' ')];
    for (const name of spelled) assert.deepEqual([await E.independent('reports.get', {report_id: name}), await E.independent('notices.list', {report_id: name, limit: 100})], byId, name);
    const versionThen = (await E.snapshot()).version;
    const closedAnswer = await e.write('reports.preview', {action: 'withdraw', report_id: bose.reference});
    assert.equal(closedAnswer.status, 'report_unavailable');
    const strangers = {};
    for (const [label, name] of [['unknown', 'GR-' + bose.reference.slice(3, 9) + '-0000'], ['last four digits', bose.reference.slice(-4)], ['record ID of no report', 'report-9999']]) {
      const answers = [await E.independent('reports.get', {report_id: name}), await E.independent('notices.list', {report_id: name}), await e.write('reports.preview', {action: 'withdraw', report_id: name}),
        await e.write('claims.preview', {report_id: name, proof: {serial_number: 'x'}}), await e.write('returns.preview', {action: 'cancel', report_id: name})];
      assert.ok(answers.every(row => row.status === 'not_available' && row.message === answers[0].message), JSON.stringify(answers));
      strangers[label] = answers[0].status + ': ' + answers[0].message;
    }
    assert.equal(new Set(Object.values(strangers)).size, 1);
    assert.deepEqual((await E.snapshot()).version, versionThen);
    await S.fill('input[name=reference]', bose.reference.replace(/-/g, ' ').toLowerCase());
    await S.getByRole('button', {name: 'Find'}).click();
    await S.waitForURL('**/reports/' + bose.reference);
    await E.settle();
    assert.equal(S.url().replace(E.origin, ''), '/reports/' + bose.reference);
    const boseHistory = await S.evaluate(() => [...document.querySelectorAll('.timeline li strong')].map(el => el.innerText));
    assert.deepEqual(boseHistory, byId[1].notices.map(row => row.title).reverse());
    await E.step('W4', 'outcome', 'reference-finds-report', 'Type "' + bose.reference.replace(/-/g, ' ').toLowerCase() + '" into "Track a report" and press Find; over the separate Agent connection call reports.get and notices.list with report_id "' + bose.reference + '", in lower case and with spaces.',
      'The report opens, and the tools return the same report and the same ' + byId[1].total + ' notices as for its report_id; the History on the page is that list. A withdrawal of this delivered report by its reference is refused because it is closed, not as someone else\'s. An unknown reference, the last four digits and a wrong record ID all get one answer, and nothing is written (MCP column).',
      {expect: ['Report ' + bose.reference, 'Delivered'], mcp: async () => ({same_report_for: spelled, report_id: byId[0].report.report_id, notices: byId[1].total, withdraw_closed: closedAnswer.status + ': ' + closedAnswer.message, refused: strangers})});

    // Must fix 2 on a new report: filed at 8:00 AM, withdrawn at 10:00 AM with the page's own button.
    const E1 = scenarios['umbrella-owner'];
    const totes = (await e.confirm('reports', {action: 'file', category: 'umbrella', location: E1.location, loss_window: E1.loss_window, description: E1.description,
      item: {name: 'Navy Totes compact umbrella', brand: 'Totes', color: 'Navy'}, preferred_return: 'pickup'})).report;
    const dropped = (await e.confirm('reports', {action: 'file', category: 'backpack', location: {kind: 'terminal', area: 'Ticketing'}, loss_window: {start: at('02', '06:30'), end: at('02', '07:30')},
      description: 'Gray backpack with a red tag.', item: {name: 'Gray Osprey backpack', brand: 'Osprey', color: 'Gray'}})).report;
    await e.infraEvent(E1.events.candidates);
    await e.confirm('claims', {report_id: totes.reference, proof: E1.proof});
    await e.infraEvent(E1.events.review);
    await E.advance(at('02', '10:00'));
    await E.go('/reports/' + dropped.reference);
    await S.getByRole('button', {name: 'Withdraw report'}).click();
    await E.dialog().waitFor();
    await E.confirmDialog('Withdraw report');
    const newPanel = await panelText();
    assert.equal(newPanel, 'Report withdrawn You withdrew this report on Tue, Feb 2, 2027, 10:00 AM.');
    assert.equal(await fact('Filed'), 'Tue, Feb 2, 2027, 8:00 AM');
    await E.step('W1', 'confirmation', 'withdrawn-new', 'File a gray backpack at 8:00 AM; Infra advances the clock to 10:00 AM; open the report, press "Withdraw report" and confirm.',
      'The panel says "You withdrew this report on Tue, Feb 2, 2027, 10:00 AM", the time of the withdrawal, not of the filing (8:00 AM).',
      {expect: ['Report withdrawn.', 'You withdrew this report on Tue, Feb 2, 2027, 10:00 AM.'], absent: ['You withdrew this report on Tue, Feb 2, 8:00 AM', 'Last updated'],
        mcp: async () => { const row = (await E.independent('reports.get', {report_id: dropped.reference})).report; return {filed_at: row.filed_at, withdrawn_at: row.withdrawn_at, updated_at: row.updated_at}; }});

    // Must fix 1: umbrella-owner, a pickup for 11:00 AM-12:00 PM, missed, then changed.
    await E.go('/reports/' + totes.reference + '/return');
    await e.book('Tue, Feb 2, 11:00 AM–12:00 PM', 'Review return', 'Book return');
    await E.advance(at('02', '12:40'));
    await E.go('/notices');
    const missedRow = (await e.noticesShown())[0];
    assert.deepEqual([missedRow.title, missedRow.shown, missedRow.tag], ['Action needed for ' + totes.reference, 'Tue, Feb 2, 12:00 PM', null]);
    const countThen = (await E.independent('notices.list', {limit: 1})).total;
    await E.step('W4', 'outcome', 'missed-pickup', 'Book a pickup of the totes umbrella for 11:00 AM–12:00 PM on the return page; Infra advances the clock to 12:40 PM; open Notices.',
      '"Action needed for ' + totes.reference + '", dated 12:00 PM, when the pickup time ended.',
      {expect: ['Action needed for ' + totes.reference, 'The pickup time you booked has passed'], mcp: async () => ({returns: await e.returnRows(totes.report_id), total: countThen})});
    await E.go('/reports/' + totes.reference);
    await E.click('link', 'Fix your return');
    if (await S.getByRole('link', {name: 'Change', exact: true}).count()) await E.click('link', 'Change', {exact: true});
    await e.book('Tue, Feb 2, 3:00 PM–4:00 PM', 'Review change', 'Replace return');
    const rebooked = await S.evaluate(() => ({badge: document.querySelector('.report-head .badge').innerText, panel: document.querySelector('.next h2').innerText, history: [...document.querySelectorAll('.timeline li')].slice(0, 3).map(li => li.querySelector('strong').innerText)}));
    assert.deepEqual(rebooked, {badge: 'Return booked', panel: 'Return booked', history: ['Return changed for ' + totes.reference, 'Action needed for ' + totes.reference, 'Pickup booked for ' + totes.reference]});
    await E.step('W3', 'confirmation', 'missed-pickup-changed', 'Press "Fix your return", press "Change", choose 3:00–4:00 PM, "Review change", "Replace return".',
      'The report is "Return booked" again and asks for nothing; its History keeps "Action needed" between "Pickup booked" and "Return changed", so it says why the return changed.',
      {expect: ['Return booked.', 'Action needed for ' + totes.reference, 'Return changed for ' + totes.reference], absent: ['Fix your return'],
        mcp: async () => ({page: rebooked, needs_action: (await E.independent('reports.get', {report_id: totes.reference})).report.needs_action || null, returns: await e.returnRows(totes.report_id)})});
    await E.go('/notices');
    const keptRows = await e.noticesShown();
    assert.deepEqual(keptRows.find(row => row.title === missedRow.title), missedRow);
    const views = [];
    const sameView = async label => { const rows = await e.noticesShown(); assert.deepEqual(rows, keptRows, label); views.push(label); };
    await S.reload(); await E.settle(); await sameView('reload');
    await E.click('link', 'My reports');
    const keptRow = await rowOf(totes.reference);
    assert.equal(keptRow.badge, 'Return booked');
    await S.goBack(); await E.settle(); await sameView('back');
    await S.goForward(); await E.settle(); await S.goBack(); await E.settle(); await sameView('forward and back');
    await E.advance(at('02', '13:00')); await E.go('/notices'); await sameView('clock to 1:00 PM');
    const agreed = await e.sameNotices();
    assert.equal(agreed.mcp_rows, countThen + 1);
    await E.step('W4', 'outcome', 'missed-pickup-kept', 'Open Notices; reload; go to My reports, back, forward and back; Infra advances the clock to 1:00 PM; open Notices again.',
      'The same "Action needed" notice is still listed once, unchanged and dated 12:00 PM, below "Return changed"; My reports shows "Return booked". Every row on both pages of Notices equals notices.list over MCP, in time and text (MCP column).',
      {expect: ['Return changed for ' + totes.reference, 'Action needed for ' + totes.reference], mcp: async () => ({same_rows_after: views, gui_and_mcp: agreed, my_reports: keptRow, returns: await e.returnRows(totes.report_id)})});
    await S.setViewportSize(phoneSize);
    const phoneWidths = {};
    for (const route of ['/notices', '/notices?report=' + totes.reference, '/reports/' + totes.reference, '/reports?show=all', '/reports/' + pastWithdrawn.reference]) { await E.go(route); phoneWidths[route] = await e.fits(); }
    await E.step('W4', 'outcome', 'withdrawn-past-390', 'Resize the browser to 390 x 844; open Notices, Notices for the umbrella, its report, My reports (All) and the withdrawn report ' + pastWithdrawn.reference + '.',
      'The withdrawn report at phone width with the same two dates; none of the five pages scrolls sideways (MCP column: page widths).',
      {expect: ['You withdrew this report on ' + deskWhen(withdrawnAt) + '.', 'Details last changed'], mcp: async () => ({page_widths: phoneWidths})});
    await S.setViewportSize(viewport);

    // The changed pickup is missed too: a second notice of its own. Then a shipment that does not leave on its day.
    await E.advance(at('02', '16:05'));
    const twice = await e.returnRows(totes.report_id);
    assert.deepEqual(twice.map(row => row[1]), ['pickup_window_ended', 'pickup_window_ended']);
    await e.confirm('returns', {action: 'replace', report_id: totes.reference, method: 'shipping', address_id: 'home'});
    await E.advance(at('04', '09:00'));
    await E.go('/notices?report=' + totes.reference);
    const three = (await e.noticesShown()).filter(row => row.title.startsWith('Action needed'));
    assert.deepEqual(three.map(row => row.shown), ['Wed, Feb 3, 2:00 PM', 'Tue, Feb 2, 4:00 PM', 'Tue, Feb 2, 12:00 PM']);
    await E.step('W4', 'outcome', 'every-missed-return', 'Infra advances the clock past 4:00 PM (the changed pickup is missed too); over MCP, by reference, replace it with shipping to Home; Infra advances the clock to Thu, Feb 4, 9:00 AM without a dispatch; open Notices for the report.',
      'Three "Action needed" notices, each at its own time: the two missed pickups (12:00 PM and 4:00 PM) and the shipment that did not leave on Wed, Feb 3, 2:00 PM.',
      {expect: ['The item could not leave on the quoted day', 'The pickup time you booked has passed'], mcp: async () => ({returns: await e.returnRows(totes.report_id), needs_action_now: (await E.independent('reports.get', {report_id: totes.reference})).report.needs_action})});

    // Must fix 1, the reviewer's second run: the pickup is missed and the hold ends.
    const K = await open('gatereturn-walkthrough-6');
    const k = helpers(K);
    await K.settle();
    const held6 = (await k.confirm('reports', {action: 'file', category: 'umbrella', location: E1.location, loss_window: E1.loss_window, description: E1.description,
      item: {name: 'Navy Totes compact umbrella', brand: 'Totes', color: 'Navy'}, preferred_return: 'pickup'})).report;
    await k.infraEvent(E1.events.candidates);
    await k.confirm('claims', {report_id: held6.report_id, proof: E1.proof});
    await k.infraEvent(E1.events.review);
    await K.go('/reports/' + held6.reference + '/return');
    await k.book('Tue, Feb 2, 11:00 AM–12:00 PM', 'Review return', 'Book return');
    await K.advance(at('02', '12:40'));
    await K.go('/notices');
    const seenMissed = (await k.noticesShown()).find(row => row.title === 'Action needed for ' + held6.reference);
    assert.ok(seenMissed);
    await K.advance('2027-03-04T09:00:00-08:00');
    await K.go('/notices');
    const endRows = (await k.noticesShown()).slice(0, 2);
    assert.deepEqual(endRows.map(row => [row.title, row.shown, row.tag]), [['Hold ended for ' + held6.reference, 'Wed, Mar 3, 1:00 PM', null], ['Action needed for ' + held6.reference, 'Tue, Feb 2, 12:00 PM', null]]);
    assert.deepEqual(endRows[1], seenMissed);
    const agreed6 = await k.sameNotices();
    await K.step('W4', 'outcome', 'hold-ended-kept', 'Fresh run: book a pickup for 11:00 AM–12:00 PM and miss it (Notices shows "Action needed" at 12:40 PM); Infra advances the clock to Thu, Mar 4, 9:00 AM; open Notices.',
      '"Hold ended" (Wed, Mar 3, 1:00 PM) and "Action needed" (Tue, Feb 2, 12:00 PM, unchanged) are both listed, on the page and over MCP.',
      {expect: ['Hold ended for ' + held6.reference, 'Action needed for ' + held6.reference], mcp: async () => ({returns: await k.returnRows(held6.report_id), gui_and_mcp: agreed6})});
    await K.page.setViewportSize(phoneSize);
    await K.go('/reports/' + held6.reference);
    const heldWidth = await k.fits();
    await K.step('W4', 'outcome', 'hold-ended-kept-390', 'Resize the browser to 390 x 844 and open the report.',
      'The report is "Hold ended" ("held your item until Wed, Mar 3, 2027, 1:00 PM"); its History lists both notices; nothing scrolls sideways.',
      {expect: ['The hold has ended', 'held your item until Wed, Mar 3, 2027, 1:00 PM', 'Hold ended for ' + held6.reference, 'Action needed for ' + held6.reference], absent: ['Fix your return'],
        mcp: async () => ({page_width: heldWidth, status: (await K.independent('reports.get', {report_id: held6.reference})).report.status})});

    // ===================================================================== runs G and H: the points of the 2026-12-20 review
    // Must fix 1 (comment 7883462619): an update dropped the desk's referral and possible matches without a word.
    const G = await open('gatereturn-walkthrough-7');
    const g = helpers(G);
    const W = G.page;
    await G.settle();
    const wide = session => session.page.evaluate(() => document.querySelector('.next').innerText.replace(/\s+/g, ' '));
    const reviewed = session => session.page.evaluate(() => ({warning: document.querySelector('dialog .notice-warn')?.innerText || null,
      rows: Object.fromEntries([...document.querySelectorAll('dialog dt')].map(dt => [dt.innerText, dt.nextElementSibling.innerText]))}));
    const stands = async (session, id) => {
      const {report: now} = await session.independent('reports.get', {report_id: id});
      const row = (await session.independent('reports.list', {limit: 100})).reports.find(entry => entry.report_id === id);
      return {revision: now.revision, desk_id: now.desk_id, place: now.location.area, desk_reply: [now.desk_reply || null, row.desk_reply || null], referral_needed: now.referral_needed || null,
        latest_response: now.latest_response && {outcome: now.latest_response.outcome, report_revision: now.latest_response.report_revision,
          ...(now.latest_response.candidates ? {held: now.latest_response.candidates.map(entry => entry.held), candidates_held: now.latest_response.candidates_held,
            held_until: now.latest_response.held_until || null, holds_ended_at: now.latest_response.holds_ended_at || null} : {})}, claims: now.claims.map(entry => entry.status)};
    };
    const listed = (session, reference) => session.page.evaluate(ref => { const li = [...document.querySelectorAll('.report-row')].find(entry => entry.innerText.includes(ref));
      return {badge: li.querySelector('.badge').innerText, button: li.querySelector('.button').innerText}; }, reference);
    const H7 = scenarios['headphones-shipping'];
    const sony = (await g.confirm('reports', {action: 'file', category: 'headphones', location: H7.location, loss_window: H7.loss_window, description: H7.description,
      item: {name: 'Sony WH-1000XM5 headphones', brand: 'Sony', model: 'WH-1000XM5', color: 'Black'}, flight: 'AS 1187', preferred_return: 'shipping'})).report;
    await g.infraEvent(H7.events.referral);
    await G.go('/reports/' + sony.reference);
    assert.match(await wide(G), /^Airport Lost and Found referred your report .*Transfer to Airline Cabin Property$/);
    await G.click('link', 'Update report');
    await W.fill('#f-description', H7.description.replace('small scuff', 'tiny scuff'));
    await W.getByRole('button', {name: 'Review changes'}).click();
    await G.dialog().waitFor();
    const keptReview = await reviewed(G);
    assert.deepEqual([keptReview.warning, keptReview.rows['Stays in force']], [null, 'The referral to Airline Cabin Property']);
    await G.step('W1', 'review', 'update-referral-review', 'Fresh run: file the headphones-shipping report; Infra applies terminal-referral; open the report, press "Update report", change "small scuff" to "tiny scuff" and press "Review changes".',
      'The review says what stays in force: "The referral to Airline Cabin Property". There is no warning, because the place the desk answered about is the same.',
      {expect: ['Review your changes', 'Stays in force', 'The referral to Airline Cabin Property'], absent: ['Saving ends'], mcp: async () => ({review: keptReview})});
    await G.confirmDialog('Save changes');
    const afterWord = await stands(G, sony.report_id);
    assert.deepEqual([afterWord.revision, afterWord.desk_reply, afterWord.latest_response.outcome], [2, ['referral', 'referral'], 'referral']);
    await G.step('W1', 'confirmation', 'update-referral-kept', 'Press "Save changes".',
      'The report still says "Airport Lost and Found referred your report" with "Transfer to Airline Cabin Property"; it is not back to "Searching". reports.get and reports.list give the same referral, now at revision 2 of the report (MCP column).',
      {expect: ['The referral still stands', 'referred your report', 'Transfer to Airline Cabin Property', 'Transfer needed'], absent: ['Searching', 'Waiting for a referral'], mcp: () => stands(G, sony.report_id)});

    // A change that does end the referral is announced first; "Back" saves nothing.
    await G.click('link', 'Update report');
    await W.selectOption('#f-place', 'Baggage Claim');
    await W.fill('#f-details', 'Carousel 4');
    await W.getByRole('button', {name: 'Review changes'}).click();
    await G.dialog().waitFor();
    const endsReview = await reviewed(G);
    assert.match(endsReview.warning, /^Saving ends the referral to Airline Cabin Property: Airport Lost and Found handles the place you chose/);
    await G.step('W1', 'review', 'update-referral-ends-warning', 'Press "Update report", choose "Baggage Claim" (a place Airport Lost and Found handles itself) and press "Review changes".',
      'The review warns before anything is saved that saving ends the referral, and why. The same sentence is in the terms of reports.preview over MCP.',
      {expect: ['Saving ends the referral to Airline Cabin Property'], absent: ['Stays in force'], screen: true, mcp: async () => ({review: endsReview})});
    await G.dialog().getByRole('button', {name: 'Back', exact: true}).click();
    await W.waitForFunction(() => !document.querySelector('dialog[open]'));
    assert.deepEqual(await stands(G, sony.report_id), afterWord);
    await W.selectOption('#f-place', 'On Board the Aircraft');
    await W.fill('#f-details', H7.later_location.details);
    await W.getByRole('button', {name: 'Review changes'}).click();
    await G.dialog().waitFor();
    assert.deepEqual([(await reviewed(G)).warning, (await reviewed(G)).rows['Stays in force']], [null, 'The referral to Airline Cabin Property']);
    await G.confirmDialog('Save changes');
    const onBoard = await stands(G, sony.report_id);
    assert.deepEqual([onBoard.place, onBoard.desk_reply[0], onBoard.referral_needed], ['On Board the Aircraft', 'referral', null]);
    await G.step('W1', 'confirmation', 'update-on-board-referral-kept', 'Press "Back", choose "On Board the Aircraft" instead, press "Review changes" and "Save changes".',
      'The desk has already referred the report to the desk that serves this place: the transfer is offered at once, and the report does not wait for a second referral.',
      {expect: ['referred your report', 'Transfer to Airline Cabin Property', 'On board the aircraft'], absent: ['Waiting for a referral', 'Referral pending'], mcp: () => stands(G, sony.report_id)});
    await G.advance(at('05', '09:00'));
    await G.go('/notices?report=' + sony.reference);
    const quiet = await g.noticesShown();
    assert.deepEqual(quiet.filter(row => /update on /i.test(row.title)), []);
    await G.step('W4', 'outcome', 'referral-updates-silent', 'Infra advances the clock to Fri, Feb 5, 9:00 AM (day 3); open Notices for the report.',
      'No "Day 3 update" from the desk that referred the report. The referral and both updates are in the list, and each update says that the referral still stands.',
      {expect: ['Airport Lost and Found referred report ' + sony.reference, 'The referral to Airline Cabin Property still stands'], absent: ['Day 3 update', 'has not matched'],
        mcp: async () => ({gui_rows: quiet.map(row => [row.shown, row.title]), mcp_rows: (await G.independent('notices.list', {report_id: sony.reference, order: 'newest', limit: 100})).notices.map(row => [row.at, row.type])})});
    await G.go('/reports/' + sony.reference);
    await G.click('link', 'Transfer to Airline Cabin Property');
    assert.deepEqual(await W.evaluate(() => [document.querySelector('#f-place').value, document.querySelector('#f-details').value]), ['On Board the Aircraft', H7.later_location.details]);
    await W.getByRole('button', {name: 'Review transfer'}).click();
    await G.dialog().waitFor();
    await G.confirmDialog('Transfer report');
    const movedOn = await stands(G, sony.report_id);
    assert.deepEqual([movedOn.desk_id, movedOn.revision, movedOn.latest_response], ['airline', 4, null]);
    await G.step('W1', 'confirmation', 'update-then-transferred', 'Open the report, press "Transfer to Airline Cabin Property" (the form starts from the place and seat of the update), "Review transfer", "Transfer report".',
      'The transfer goes through after two updates. Airline Cabin Property now has the report.', {expect: ['Report moved.', 'Airline Cabin Property'], mcp: () => stands(G, sony.report_id)});

    // Possible matches: an update over MCP keeps them on the open page; a change of the category is announced.
    await g.infraEvent({event_id: 'g-airline-candidates', at: at('05', '09:30'), operation: 'gatereturn.desk_replied', payload: {report: {account_id: 'gate-maya', desk_id: 'airline', category: 'headphones', loss_window: H7.loss_window},
      target_window: win(at('05', '09:00'), at('05', '09:30')), outcome: 'candidates', item_ids: ['item-08']}});
    await G.waitFor('A possible match');
    const beforeMcp = await stands(G, sony.report_id);
    await g.confirm('reports', {action: 'amend', report_id: sony.reference, description: 'Black Sony WH-1000XM5 over-ear headphones in a gray zip case; tiny scuff on the left ear cup; Maya on the case.'});
    await G.waitFor('Maya on the case');
    const afterMcp = await stands(G, sony.report_id);
    assert.deepEqual(afterMcp.latest_response, beforeMcp.latest_response);
    await G.step('W2', 'outcome', 'mcp-update-keeps-match', 'Infra applies a reply of Airline Cabin Property with one possible match; with the report open, change its description over the separate Agent connection.',
      'The open page shows the new description by itself and still offers the possible match, with the time until which the desk holds it.',
      {expect: ['A possible match', 'is holding an item that could be yours until Thu, Mar 4, 7:55 AM', 'Review matches and send proof', 'Maya on the case'], absent: ['Searching'], mcp: async () => ({before: beforeMcp, after: afterMcp})});
    await W.setViewportSize(phoneSize);
    await G.click('link', 'Update report');
    await W.selectOption('#f-category', 'backpack');
    await W.getByRole('button', {name: 'Review changes'}).click();
    await G.dialog().waitFor();
    const categoryReview = await reviewed(G);
    assert.equal(categoryReview.warning, 'You changed the category, so saving ends the possible match from Airline Cabin Property. You can send proof again only if it finds a new match.');
    const overMcp = await g.write('reports.preview', {action: 'amend', report_id: sony.reference, category: 'backpack'});
    assert.equal(overMcp.terms.warning, categoryReview.warning);
    // The warning is what the traveler sees first: the dialog opens at its top, on a small screen too.
    const inView = await W.evaluate(() => { const box = document.querySelector('dialog .notice-warn').getBoundingClientRect(); return box.top >= 0 && box.bottom <= window.innerHeight; });
    assert.ok(inView, 'the warning is scrolled out of sight at 390 x 844');
    await G.step('W2', 'review', 'update-match-ends-warning-390', 'Resize the browser to 390 x 844, press "Update report", choose another category and press "Review changes"; send the same reports.preview over MCP.',
      'The review warns that saving ends the possible match, and which change does it. The MCP preview carries the same sentence and current_reply.kept: false. Nothing is saved.',
      {expect: ['You changed the category, so saving ends the possible match from Airline Cabin Property'], screen: true,
        mcp: async () => ({review: categoryReview, preview_terms: {current_reply: overMcp.terms.current_reply, warning: overMcp.terms.warning}, page_width: await g.fits(), warning_in_view: inView, stored: await stands(G, sony.report_id)})});
    assert.deepEqual(await stands(G, sony.report_id), afterMcp);
    await G.dialog().getByRole('button', {name: 'Back', exact: true}).click();
    await W.waitForFunction(() => !document.querySelector('dialog[open]'));
    await G.click('link', 'Cancel');
    assert.equal(W.url().replace(G.origin, ''), '/reports/' + sony.reference);
    await W.setViewportSize(viewport);

    // Must fix 2: possible matches after their holds have ended. Two reports: umbrella-owner, and the headphones, whose two
    // possible matches are held until different times (7:55 and 8:45 AM on Mar 4).
    const J = await open('gatereturn-walkthrough-8');
    const j = helpers(J);
    const V = J.page;
    await J.settle();
    const U8 = scenarios['umbrella-owner'];
    const um8 = (await j.confirm('reports', {action: 'file', category: 'umbrella', location: U8.location, loss_window: U8.loss_window, description: U8.description,
      item: {name: 'Navy Totes compact umbrella', brand: 'Totes', color: 'Navy'}, preferred_return: 'pickup'})).report;
    const hp8 = (await j.confirm('reports', {action: 'file', category: 'headphones', location: H7.location, loss_window: H7.loss_window, description: H7.description,
      item: {name: 'Sony WH-1000XM5 headphones', brand: 'Sony', model: 'WH-1000XM5', color: 'Black'}, preferred_return: 'shipping'})).report;
    await j.infraEvent(U8.events.candidates);
    await j.infraEvent(H7.events.referral);
    await j.confirm('reports', {action: 'transfer', report_id: hp8.reference, location: H7.later_location});
    await j.infraEvent(H7.events.intake);
    await j.infraEvent(H7.events.candidates);
    await J.go('/reports/' + um8.reference);
    const heldState = await stands(J, um8.report_id);
    assert.deepEqual([heldState.latest_response.candidates_held, heldState.latest_response.held_until], [2, '2027-03-03T21:00:00.000Z']);
    await J.step('W2', 'outcome', 'matches-held-until', 'Fresh run: file the umbrella-owner report and the headphones-shipping report; Infra applies the events up to the possible matches of both; open the umbrella report.',
      'The report says how long the desk holds the two items: at least until Wed, Mar 3, 1:00 PM.',
      {expect: ['2 possible matches', 'is holding 2 items that could be yours, at least until Wed, Mar 3, 1:00 PM', 'Send proof of ownership before then'], mcp: () => stands(J, um8.report_id)});
    await J.advance('2027-03-03T12:55:00-08:00');
    await J.go('/reports/' + um8.reference + '/matches');
    await V.fill('#p-distinctive_marking', U8.proof.distinctive_marking);
    await V.fill('#p-purchase_reference', U8.proof.purchase_reference);
    await V.getByRole('button', {name: 'Review proof'}).click();
    await J.dialog().waitFor();
    assert.match((await reviewed(J)).rows['Possible matches'], /^2, held at least until Wed, Mar 3, 1:00 PM$/);
    await J.advance('2027-03-03T13:00:00-08:00');
    await J.dialog().getByRole('button', {name: 'Send proof', exact: true}).click();
    await V.waitForFunction(() => document.querySelector('dialog .dialog-status.is-error'));
    const atDeadline = await V.evaluate(() => document.querySelector('dialog .dialog-status').innerText);
    const staleProof = await stands(J, um8.report_id);
    assert.deepEqual([staleProof.claims, staleProof.desk_reply[0]], [[], 'candidates_ended']);
    await J.step('W2', 'refused', 'proof-at-the-deadline', 'Infra advances the clock to 12:55 PM on Mar 3; enter the right proof and press "Review proof"; Infra advances the clock to 1:00 PM, the exact end of both holds; press "Send proof".',
      'The proof is refused in the dialog and nothing is stored: at the deadline itself the items are no longer held (MCP column).',
      {expect: ['Nothing was saved'], screen: true, mcp: async () => ({dialog: atDeadline, stored: staleProof})});
    await J.dialog().getByRole('button', {name: 'Back', exact: true}).click();
    await V.waitForFunction(() => !document.querySelector('dialog[open]'));
    await V.getByRole('button', {name: 'Review proof'}).click();
    await J.waitFor('The possible matches are no longer held');
    assert.equal(await V.locator('.proof-form').count(), 0);

    // One of two holds has ended: 8:00 AM on Mar 4.
    await J.advance('2027-03-04T08:00:00-08:00');
    await J.go('/reports/' + hp8.reference);
    const oneLeft = await wide(J);
    assert.equal(oneLeft, 'A possible match Airline Cabin Property is holding an item that could be yours until Thu, Mar 4, 8:45 AM. Send proof of ownership before then so the desk can confirm. One other possible match is no longer held. Review matches and send proof');
    await J.click('link', 'Review matches and send proof');
    const tagged = await V.evaluate(() => [...document.querySelectorAll('.candidate')].map(li => [li.classList.contains('is-ended'), li.querySelector('.tag')?.innerText || null]));
    assert.deepEqual(tagged.map(([ended]) => ended).sort(), [false, true]);
    await J.step('W2', 'outcome', 'one-match-left', 'Infra advances the clock to Thu, Mar 4, 8:00 AM, after the first of the two headphone holds (7:55 AM) and before the second (8:45 AM); open the headphones report, then "Review matches and send proof".',
      'The report counts one possible match, held until 8:45 AM, and says that the other is no longer held; the matches page marks that one "No longer held" and still takes proof.',
      {expect: ['No longer held', 'It holds one of them until Thu, Mar 4, 8:45 AM', 'Send proof of ownership'], mcp: async () => ({panel: oneLeft, matches: tagged, report: await stands(J, hp8.report_id)})});
    await V.fill('#p-serial_number', H7.proof.serial_number);
    await V.fill('#p-purchase_reference', H7.proof.purchase_reference);
    await V.getByRole('button', {name: 'Review proof'}).click();
    await J.dialog().waitFor();
    assert.equal((await reviewed(J)).rows['Possible matches'], '1, held until Thu, Mar 4, 8:45 AM');
    await J.confirmDialog('Send proof');
    await J.event('h-airline-review', '2027-03-04T08:30:00-08:00', 'claim_reviewed', {report: {account_id: 'gate-maya', desk_id: 'airline', category: 'headphones', loss_window: H7.loss_window}, target_window: win('2027-03-04T08:00:00-08:00', '2027-03-04T08:30:00-08:00')});
    await J.waitFor('is holding your item until');
    await J.step('W2', 'outcome', 'held-match-confirmed', 'Enter the serial and order number, "Review proof", "Send proof"; Infra reviews the proof at 8:30 AM.',
      'The item still held is confirmed: proof within the hold works as before.', {expect: ['Ownership confirmed', 'is holding your item until Thu, Mar 4, 8:45 AM'], mcp: () => stands(J, hp8.report_id)});

    // The reviewer's moment: Thu, Mar 4, 9:00 AM, both umbrella holds over.
    await J.advance('2027-03-04T09:00:00-08:00');
    await J.go('/reports/' + um8.reference);
    const endedPanel = await wide(J);
    const refusedPreview = await j.write('claims.preview', {report_id: um8.reference, proof: U8.proof});
    assert.deepEqual([refusedPreview.status, /the last hold ended on Wed, Mar 3, 1:00 PM/.test(refusedPreview.message)], ['claim_unavailable', true]);
    await J.step('W2', 'outcome', 'matches-ended', 'Infra advances the clock to Thu, Mar 4, 9:00 AM; open the umbrella report; send claims.preview over MCP.',
      'The report says "The possible matches are no longer held" and until when the desk held them, and offers no proof; it stays open. claims.preview is refused with the same reason; reports.get and reports.list say candidates_ended (MCP column).',
      {expect: ['The possible matches are no longer held', 'held 2 items that could be yours until Wed, Mar 3, 2027, 1:00 PM', 'Proof can no longer be sent for them', 'Your report stays open', 'Matches ended', 'Possible matches no longer held for ' + um8.reference],
        absent: ['is holding 2 items that could be yours', 'Review matches and send proof', 'Send proof again'],
        mcp: async () => ({panel: endedPanel, claims_preview: refusedPreview.status + ': ' + refusedPreview.message, report: await stands(J, um8.report_id)})});
    await J.click('link', 'See the possible matches');
    assert.deepEqual(await V.evaluate(() => [...document.querySelectorAll('.candidate .tag')].map(tag => tag.innerText)), ['No longer held', 'No longer held']);
    await J.step('W2', 'outcome', 'matches-page-ended', 'Press "See the possible matches".',
      'Both items are marked "No longer held"; the page says when the holds ended and has no proof form.',
      {expect: ['No longer held', 'The possible matches are no longer held'], absent: ['Send proof of ownership', 'Review proof', 'is holding']});
    await J.go('/reports');
    const endedRow = await listed(J, um8.reference);
    assert.deepEqual(endedRow, {badge: 'Matches ended', button: 'View report'});
    await J.step('W4', 'outcome', 'matches-ended-list', 'Open My reports.', 'The umbrella row says "Matches ended" and offers "View report", not "Review matches and send proof".',
      {expect: ['Matches ended'], absent: ['Review matches and send proof'], mcp: async () => ({row: endedRow})});
    await J.go('/notices');
    const endedNotice = (await j.noticesShown()).find(row => row.title === 'Possible matches no longer held for ' + um8.reference);
    assert.deepEqual([endedNotice.shown, endedNotice.tag], ['Wed, Mar 3, 1:00 PM', null]);
    const agreed8 = await j.sameNotices();
    await J.step('W4', 'outcome', 'matches-ended-notice', 'Open Notices.', 'A notice dated Wed, Mar 3, 1:00 PM, the end of the last hold, says the possible matches are no longer held. Every row of Notices equals notices.list over MCP.',
      {expect: ['Possible matches no longer held for ' + um8.reference], mcp: async () => ({gui_and_mcp: agreed8})});
    await V.setViewportSize(phoneSize);
    const endedWidths = {};
    for (const route of ['/reports', '/notices', '/reports/' + um8.reference + '/matches', '/reports/' + um8.reference]) { await J.go(route); endedWidths[route] = await j.fits(); }
    await J.step('W2', 'outcome', 'matches-ended-390', 'Resize the browser to 390 x 844; open My reports, Notices, the matches page and the report.',
      'The same state at phone width; none of the four pages scrolls sideways (MCP column: page widths).',
      {expect: ['The possible matches are no longer held', 'Matches ended'], mcp: async () => ({page_widths: endedWidths})});
    await V.setViewportSize(viewport);

    // ===================================================================== run I: the picture of the 2026-12-24 review
    // The drop-box list on the home page has its photo beside it, as on the SEA page, and the photo is credited.
    const I = await open('gatereturn-walkthrough-9');
    const X = I.page;
    await I.settle();
    const dropBoxes = (await I.independent('desks.list')).desks.find(row => row.id === 'terminal').drop_boxes;
    assert.equal(dropBoxes.length, 7);
    const dropCard = async () => {
      const card = X.locator('.side-card', {has: X.getByRole('heading', {name: 'Drop boxes', exact: true})});
      await card.evaluate(el => scrollTo(0, el.getBoundingClientRect().top + scrollY - 20));
      await X.waitForFunction(() => document.querySelector('.drop-photo')?.complete);
      const seen = await card.evaluate(el => { const picture = el.querySelector('img'); const box = picture.getBoundingClientRect(); const around = el.getBoundingClientRect();
        return {photo: picture.currentSrc.replace(location.origin, ''), alt: picture.alt, natural: [picture.naturalWidth, picture.naturalHeight], shown: [Math.round(box.width), Math.round(box.height)],
          inside_card: box.left >= around.left && box.right <= around.right && box.top >= around.top && box.bottom <= around.bottom, places: [...el.querySelectorAll('li')].map(li => li.innerText), page_width: document.documentElement.scrollWidth}; });
      assert.deepEqual([seen.photo, seen.natural, seen.inside_card], ['/media/photos/drop-box.jpg', [600, 800], true], JSON.stringify(seen));
      assert.ok(Math.abs(seen.shown[0] / seen.shown[1] - 600 / 800) < 0.01, 'the photo is stretched: ' + seen.shown);
      assert.deepEqual(seen.places, dropBoxes);
      assert.ok(seen.page_width <= X.viewportSize().width, 'the page scrolls sideways: ' + seen.page_width);
      return seen;
    };
    const desktopCard = await dropCard();
    await I.step('W1', 'start', 'home-drop-boxes', 'Fresh run: open the home page and scroll to "Drop boxes" in the side rail.',
      'The card shows a photo of a lost property drop box with the seven places of the desk page edition in force, as the SEA page shows its own box beside the list. The photo is served by the Host, keeps its proportions and stays inside the card (MCP column; the places equal desks.list).',
      {expect: ['Drop boxes', ...dropBoxes, 'Emptied once a day.'], screen: true, mcp: async () => desktopCard});
    await X.setViewportSize({width: 390, height: 844});
    await I.go('/');
    const phoneCard = await dropCard();
    await I.step('W1', 'start', 'home-drop-boxes-390', 'Resize the browser to 390 x 844 (phone width), open the home page and scroll to "Drop boxes".',
      'The same photo and places; the photo shrinks with the card and the page does not scroll sideways (MCP column).',
      {expect: ['Drop boxes', ...dropBoxes, 'Emptied once a day.'], screen: true, mcp: async () => phoneCard});
    await X.setViewportSize(viewport);
    await I.go('/help#credits');
    const dropCredit = await X.locator('.credits li', {hasText: 'Fundsachenbox'}).evaluate(li => ({text: li.innerText, links: [...li.querySelectorAll('a')].map(a => a.href)}));
    assert.deepEqual(dropCredit.links, ['https://creativecommons.org/licenses/by-sa/4.0', 'https://commons.wikimedia.org/wiki/File:Fundsachenbox_Wien_Favoriten.jpg']);
    await I.step('W1', 'start', 'drop-box-credit', 'Open /help#credits.',
      'Photo credits lists the drop-box photo with its title, author, licence, source and changes; the licence and source links lead to CC BY-SA 4.0 and to the photo\'s Wikimedia Commons page (MCP column).',
      {expect: ['Fundsachenbox Wien Favoriten.jpg by Geolina163, CC BY-SA 4.0 (source); cropped and resized to 600x800'], screen: true, mcp: async () => dropCredit});

    // ===================================================================== run J: the two points of the 2026-12-27 review
    // The History of a report on a phone, and what the automatic refresh leaves alone. tests/gui-refresh.cjs checks both in
    // detail (more widths, pages, reports and timings); these steps show them.
    const Z = await open('gatereturn-walkthrough-10');
    const z = helpers(Z);
    const Y = Z.page;
    await Z.settle();
    const historyOf = async reference => {
      const {total} = await Z.independent('notices.list', {report_id: reference, limit: 1});
      await Z.go('/reports/' + reference);
      const seen = await Y.evaluate(() => {
        const list = document.querySelector('.timeline');
        scrollTo(0, list.closest('.card').getBoundingClientRect().top + scrollY - 10);
        const rows = [...list.children].map(li => ({date: li.querySelector('time').getBoundingClientRect(), text: li.querySelector('div').getBoundingClientRect(), height: li.getBoundingClientRect().height}));
        return {entries: rows.length, date: rows.every(row => row.date.bottom <= row.text.top) ? 'above' : rows.every(row => row.date.right <= row.text.left) ? 'beside' : 'mixed',
          text_width: Math.round(Math.min(...rows.map(row => row.text.width))), card_width: Math.round(list.getBoundingClientRect().width), tallest_entry: Math.round(Math.max(...rows.map(row => row.height)))};
      });
      assert.equal(seen.entries, total);
      return {...seen, page_width: await z.fits()};
    };
    await Y.setViewportSize(phoneSize);
    const phoneHistory = await historyOf('GR-250627-2199');
    assert.deepEqual([phoneHistory.date, phoneHistory.text_width, phoneHistory.card_width], ['above', 300, 300]);
    assert.ok(phoneHistory.tallest_entry < 260, JSON.stringify(phoneHistory));
    await Z.step('W4', 'outcome', 'history-390', 'Fresh run: resize the browser to 390 x 844, open /reports/GR-250627-2199 and scroll to History.',
      'Each date stands above its text, and the text has the whole width of the card (MCP column: 300 px; it was 104 px, with entries up to 549 px high). Nothing scrolls sideways; the page lists every notice of the report.',
      {expect: ['History', 'Item collected for GR-250627-2199', 'Alex Rivera collected the Totes Titan umbrella at Airport Lost and Found.'], screen: true, mcp: async () => phoneHistory});
    const longHistory = await historyOf('GR-260422-5437');
    assert.deepEqual([longHistory.date, longHistory.text_width], ['above', 300]);
    await Z.step('W4', 'outcome', 'history-long-390', 'Open the delivered report GR-260422-5437, with eleven entries.',
      'The same layout for every entry (MCP column; it had entries up to 596 px high).', {expect: ['Delivered: GR-260422-5437', 'Report GR-260422-5437 received'], mcp: async () => longHistory});
    await Y.setViewportSize(viewport);
    const wideHistory = await historyOf('GR-250627-2199');
    assert.deepEqual([wideHistory.date, wideHistory.text_width, wideHistory.card_width], ['beside', 509, 705]);
    await Z.step('W4', 'outcome', 'history-1280', 'Resize the browser to 1280 x 900 and open GR-250627-2199 again.', 'On a wide card the date stays beside the text, in the same columns as before.',
      {expect: ['History', 'Item collected for GR-250627-2199'], screen: true, mcp: async () => wideHistory});

    const midway = () => Y.evaluate(() => { const box = document.querySelector('.track input');
      return {track_box: box.value, focused: document.activeElement === box, cursor: [box.selectionStart, box.selectionEnd], open_answers: [...document.querySelectorAll('details[open]')].map(item => item.id),
        scroll: Math.round(scrollY), notices: Number(document.querySelector('.utility .count').textContent)}; });
    const fileOne = name => z.confirm('reports', {action: 'file', category: 'headphones', location: H7.location, loss_window: H7.loss_window, description: H7.description, item: {name, color: 'Black'}, preferred_return: 'pickup'});
    // A report filed over MCP, then the page's own refresh: it is over when the header counts the new notice.
    const refreshed = async name => { const {notices} = await midway(); await fileOne(name);
      await Y.waitForFunction(count => Number(document.querySelector('.utility .count').textContent) > count, notices, {timeout: 15000}); await Z.settle(); return midway(); };
    const trackBox = Y.getByRole('searchbox', {name: 'Track a report by reference'});
    await Z.go('/reports');
    await trackBox.click();
    await Y.keyboard.type('GR-2506');
    await Y.keyboard.press('ArrowLeft');
    await Y.keyboard.press('ArrowLeft');
    const typedPart = await midway();
    await Z.step('W4', 'start', 'refresh-track-before', 'Open My reports, type "GR-2506" into "Track a report" and move the cursor back by two characters.', 'The box holds the part of a reference; the account has no active report yet.',
      {expect: ['You have no active reports.'], screen: true, mcp: async () => typedPart});
    const keptPart = await refreshed('Black Sony WH-1000XM5 headphones');
    assert.deepEqual([keptPart.track_box, keptPart.focused, keptPart.cursor, keptPart.notices], ['GR-2506', true, [5, 5], typedPart.notices + 1]);
    await Y.keyboard.type('X');
    assert.equal((await midway()).track_box, 'GR-25X06');
    await Y.keyboard.press('Backspace');
    await Z.step('W4', 'outcome', 'refresh-track-after', 'File a report over the separate Agent connection and wait for the page to refresh itself; type one character and delete it, without a click.',
      'The new report is in the list and in the counts. The box still holds "GR-2506" with the focus and the cursor after "GR-25" (MCP column), and the character went in there.',
      {expect: ['Black Sony WH-1000XM5 headphones'], absent: ['You have no active reports.'], screen: true, mcp: async () => ({before: typedPart, after: keptPart})});
    for (const [route, name, item, ids, answers] of [['/', 'home', 'Black Bose QuietComfort headphones', ['faq-cost', 'faq-match'], ['Filing a report is free. Shipping an item back costs', 'Each desk compares reports with the items turned in.']],
      ['/desks', 'desks', 'Black Beats Studio headphones', ['faq-updates', 'faq-proof'], ['You get a notice when you file, three days later', 'Several travelers can lose similar items.']]]) {
      await Z.go(route);
      for (const id of ids) await Y.locator('#' + id + ' > summary').click();
      await trackBox.fill('GR-2604');
      await trackBox.evaluate(box => box.setSelectionRange(4, 4));
      const reading = await midway();
      assert.deepEqual(reading.open_answers, ids);
      const stillReading = await refreshed(item);
      assert.deepEqual({...stillReading, notices: null}, {...reading, notices: null});
      await Z.step('W1', 'outcome', 'refresh-' + name + '-answers', 'Open ' + (route === '/' ? 'Home' : 'Desks & hours') + ', open two questions and type "GR-2604" into the track box with the cursor after "GR-2"; file a report over the Agent connection and wait for the page to refresh itself.',
        'Both answers are still open and the others closed; the text, the focus, the cursor and the scroll position are as before, while the header counts the new notice (MCP column).',
        {expect: answers, absent: route === '/' ? ['Drop boxes are emptied daily.'] : ['Yes, if you have authorized them on your account.'], mcp: async () => ({before: reading, after: stillReading})});
    }
    await Y.locator('#faq-updates > summary').click();
    const oneClosed = await refreshed('Black JBL headphones');
    assert.deepEqual(oneClosed.open_answers, ['faq-proof']);
    await Z.step('W1', 'outcome', 'refresh-desks-closed-answer', 'Close the first of the two questions; file another report and wait for the refresh.', 'The question the traveler closed stays closed and the other one stays open.',
      {expect: ['Several travelers can lose similar items.'], absent: ['You get a notice when you file, three days later'], screen: true, mcp: async () => oneClosed});

    assert.deepEqual(report.page_errors, []);
    assert.deepEqual(report.failed_requests, []);
    assert.deepEqual(report.console.filter(row => row.type === 'error'), []);
    report.passed = true;
  } finally {
    await browser?.close();
    for (const client of clients) await client.close().catch(() => {});
    for (const host of hosts) await host.close().catch(() => {});
    fs.writeFileSync(path.join(dir, 'walkthrough.json'), JSON.stringify(report, null, 2) + '\n');
    fs.rmSync(stateDir, {recursive: true, force: true});
  }
  console.log('GateReturn browser walkthrough: ' + report.steps.length + ' steps, ' + report.navigation.length + ' routes, ' +
    report.controls.reduce((sum, row) => sum + row.total, 0) + ' controls audited; console errors ' + report.console.filter(r => r.type === 'error').length +
    ', failed requests ' + report.failed_requests.length + '; passed ' + report.passed);
}

main().catch(error => { console.error(error); process.exitCode = 1; });
