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
      async function step(workflow, kind, name, action, expected, {expect = [], absent = [], mcp = null} = {}) {
        const file = String(++shot).padStart(2, '0') + '-' + workflow + '-' + name + '.png';
        await page.screenshot({path: path.join(dir, file), fullPage: true});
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
      'Who handles what, laid out like the SFO page: airplane and airline areas, terminal and checkpoints, checked baggage, ground transportation, not sure; desk hours, return fees and holding periods.',
      {expect: ['Lost & Found desks', 'Airplane, airline gate area or airline lounge', 'How long items are held']});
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
      'Review dialog with the server\'s preview terms: Airport Lost and Found handles Gates - Concourse C; filing is free; the review is held for ten minutes.',
      {expect: ['Review your report', 'Airport Lost and Found', 'Free']});
    const beforeBack = (await A.snapshot()).version;
    await A.backAndResubmit('Submit Report');
    await A.step('W1', 'review', 'report-review-again', 'Click "Back" in the review, then "Submit Report" again without changing anything.',
      'A new review opens; there is no "GateReturn changed while you were filling this in" message and no report is filed yet (only a second review was stored).',
      {expect: ['Review your report', 'Airport Lost and Found'], absent: ['changed while you were filling this in', 'Something changed in GateReturn', 'Nothing was saved'],
        mcp: async () => ({reports_total: (await A.independent('reports.list', {limit: 1})).total, version_before_back: beforeBack})});
    await A.confirmDialog('Submit report');
    const filed = (await A.independent('reports.list', {order: 'newest', limit: 1})).reports[0];
    const ref = filed.reference;
    assert.ok(page.url().endsWith('/reports/' + ref + '?filed=1'));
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
      'Ownership confirmed; the desk holds the item until Feb 10, 5:00 PM.', {expect: ['Ownership confirmed', 'Choose how to get it back'],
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
    await B.step('W1', 'outcome', 'independent-update', 'Click "Refresh now" and open the report.', 'The other connection\'s description is shown, with the time it was last updated (no internal version number).',
      {expect: ['blue water bottle', 'Last updated'], absent: ['version 2', 'Version 2']});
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
    assert.ok(P.url().endsWith('/reports/' + onboard.reference + '?filed=1'), P.url());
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
    await B.advance('2027-02-06T13:00:00-08:00');
    await B.go('/reports/' + onboard.reference);
    await B.step('W4', 'outcome', 'expired', 'File a rainbow-stripe umbrella on the airline form, get it verified, arrange nothing; Infra advances the clock to the exact hold deadline.',
      'The hold has ended; the history shows a hold-ended notice derived from the clock.', {expect: ['The hold has ended', 'Hold ended for ' + onboard.reference],
        mcp: async () => ({status: (await B.independent('reports.get', {report_id: onboard.report_id})).report.status})});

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
