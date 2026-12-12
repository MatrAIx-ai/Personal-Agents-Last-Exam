'use strict';

// Real-browser walkthrough of the TableRound business pages on the public PALE Web Host (W1-W4).
// Each run starts the Host on a fresh run, loads a fixture through a separate Infra MCP connection, and drives the
// page by clicking its actual controls. Every step is screenshotted; after each GUI write a separate Agent MCP
// connection reads the same run back (version, receipt, state). Desk and other captains act only through Infra
// events. The run also records every console message, page error and failed request; checks reload, back/forward
// and a direct visit for every route; audits every control (internal links lead to a real page, disabled
// controls say why); and keeps a button ledger: every enabled button visible in a step screenshot or on an
// audited route (keyed by route pattern and label) must have been clicked at least once during the walkthrough.
// Usage: node apps/tableround/tests/browser.cjs [output-dir]   (Playwright with Chromium; see evidence/README.md)

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const {appRoot, repo, runtime, sha, packageDigest, revision, scenarioSeed, historySeed} = require('./gui-evidence.cjs');
const {chromium} = require(require.resolve('playwright', {paths: [repo, process.cwd()]}));
const {start} = require(path.join(runtime, 'web/server.cjs'));
const {Client} = require(path.join(runtime, 'client.cjs'));
const E = require('../examples/lib/events.cjs');
const {ev} = require('../examples/lib/session.cjs');

const dir = path.resolve(process.argv[2] || path.join(appRoot, 'evidence/browser'));
const registry = path.join(appRoot, 'registry.json');
const viewport = {width: 1280, height: 900};
const N = 'lantern-nov';

// Button ledger: a button is identified by its route pattern and its visible label, e.g. "/league/:id/team · Withdraw".
const routeKey = pathname => pathname.replace(/^\/league\/[^/]+/, '/league/:id').replace(/\/match\/[^/]+$/, '/match/:round');
const buttonKey = (pathname, label) => routeKey(pathname) + ' · ' + label;
const buttonsSeen = new Map();
const buttonsClicked = new Map();
async function seeButtons(page, run, where) {
  const {pathname, buttons} = await page.evaluate(() => ({pathname: location.pathname,
    buttons: [...document.querySelectorAll('button')].filter(b => b.getClientRects().length && getComputedStyle(b).visibility !== 'hidden')
      .map(b => ({label: (b.getAttribute('aria-label') || b.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 60), disabled: b.disabled}))}));
  for (const b of buttons) {
    const key = buttonKey(pathname, b.label);
    const row = buttonsSeen.get(key) || {route: routeKey(pathname), label: b.label, first_seen: run + ' · ' + where, seen: 0, enabled_seen: 0};
    row.seen++;
    if (!b.disabled) row.enabled_seen++;
    buttonsSeen.set(key, row);
  }
}

async function main() {
  fs.mkdirSync(dir, {recursive: true});
  for (const f of fs.readdirSync(dir)) if (/\.png$/.test(f)) fs.rmSync(path.join(dir, f));
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tableround-browser-'));
  const report = {schema: 'tableround.browser-evidence.v1', passed: false, captured_at: new Date().toISOString(),
    app_version: require('../app.json').version, revision: revision(), package: packageDigest(),
    runtime_version: require(path.join(runtime, 'package.json')).version, host: 'runtime/web/server.cjs',
    playwright: require(require.resolve('playwright/package.json', {paths: [repo, process.cwd()]})).version,
    browser: null, node: process.version, os: process.platform, viewport, locale: 'en-US',
    timezone: 'America/Los_Angeles (pages show shop time)',
    runs: [], steps: [], infra: [], navigation: [], controls: [], pictures: [], buttons: [], host_checks: [], console: [], failed_requests: [], aborted_on_navigation: [],
    page_errors: [], probe_console: [], probe_responses: [], injected_failures: []};
  const hosts = [];
  const clients = [];
  let probing = false;
  let injecting = false;
  let browser;
  try {
    browser = await chromium.launch();
    report.browser = 'Chromium ' + browser.version();
    let shot = 0;

    async function open(run, seed, account) {
      const host = await start({app: 'tableround', registry, run, stateDir, profile: 'sandbox'});
      hosts.push(host);
      const infra = new Client('tableround', 'infra', run, stateDir, 'tableround-browser-infra', {registry});
      const agent = new Client('tableround', 'agent', run, stateDir, 'tableround-browser-agent', {registry});
      clients.push(infra, agent);
      await infra.initialize();
      await agent.initialize();
      const snapshot = async () => infra.call('env.snapshot', {});
      const loaded = await infra.call('env.load_seed', {expected_version: (await snapshot()).version, data: seed.data, binding: seed.binding,
        virtual_now: seed.virtual_now, request_id: run + '-load'});
      assert.equal(loaded.status, 'ready', JSON.stringify(loaded).slice(0, 400));
      const context = await browser.newContext({viewport, locale: 'en-US', timezoneId: 'America/Los_Angeles'});
      // Every real click on an enabled button, whoever triggers it (a step helper or a direct Playwright click).
      await context.exposeBinding('__tableroundClicked', (source, b) => {
        const key = buttonKey(b.pathname, b.label);
        const row = buttonsClicked.get(key) || {clicks: 0, first_clicked: run};
        row.clicks++;
        buttonsClicked.set(key, row);
      });
      await context.addInitScript(() => document.addEventListener('click', event => {
        const b = event.target instanceof Element ? event.target.closest('button') : null;
        if (b && !b.disabled) window.__tableroundClicked({pathname: location.pathname, label: (b.getAttribute('aria-label') || b.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 60)});
      }, true));
      const page = await context.newPage();
      page.on('console', message => { if (['error', 'warning'].includes(message.type())) (injecting ? report.injected_failures : probing ? report.probe_console : report.console).push({run, type: message.type(), text: message.text(), url: page.url()}); });
      page.on('pageerror', error => report.page_errors.push({run, message: error.message, url: page.url()}));
      page.on('requestfailed', request => (injecting ? report.injected_failures : request.failure()?.errorText === 'net::ERR_ABORTED' ? report.aborted_on_navigation : report.failed_requests)
        .push({run, url: request.url(), failure: request.failure()?.errorText}));
      page.on('response', response => { if (response.status() >= 400) (probing ? report.probe_responses : report.failed_requests).push({run, url: response.url(), status: response.status()}); });
      await page.goto(host.accessUrl);
      const origin = host.url;
      report.runs.push({run, origin, account, seed: seed.label, seed_sha256: seed.sha256, virtual_now: seed.virtual_now, state_dir: 'temporary', profile: 'sandbox'});
      let n = 0;
      const independent = (name, args = {}) => agent.call('tableround.' + name, args);
      // An Infra envelope (desk or another captain). `expect` is the status the step relies on.
      async function event(envelope, expect = 'committed') {
        const before = await snapshot();
        const result = await infra.call('env.apply_event', {expected_version: before.version, event: envelope});
        report.infra.push({run, event_id: envelope.event_id, at: envelope.at, operation: envelope.operation, status: result.status,
          reason: result.status === 'committed' ? null : String(result.message || '').split(':')[0], version: result.version || null});
        if (expect) assert.equal(result.status, expect, envelope.event_id + ': ' + JSON.stringify(result).slice(0, 400));
        return result;
      }
      async function advance(when) {
        const before = await snapshot();
        const result = await infra.call('env.advance_time', {expected_version: before.version, virtual_now: when, request_id: run + '-clock-' + (++n)});
        report.infra.push({run, advance_to: when, status: result.status, version: result.version || null});
        assert.equal(result.status, 'committed', JSON.stringify(result));
      }
      const settle = async () => {
        await page.waitForFunction(() => document.getElementById('app')?.getAttribute('aria-busy') === 'false', null, {timeout: 20000});
        await page.waitForTimeout(150);
      };
      const go = async route => { await page.goto(origin + route); await settle(); };
      const click = async (role, name, options = {}) => { await page.getByRole(role, {name, exact: options.exact ?? false}).first().click(); if (!options.noSettle) await settle(); };
      const side = async label => { await page.locator('.side-nav a', {hasText: label}).first().click(); await settle(); };
      const dialog = () => page.locator('dialog[open]');
      const button = name => page.getByRole('button', {name, exact: true});
      const confirmDialog = async name => { await dialog().getByRole('button', {name, exact: true}).click(); await page.waitForFunction(() => !document.querySelector('dialog[open]')); await settle(); };
      const cancelDialog = async () => { await dialog().getByRole('button', {name: 'Cancel', exact: true}).click(); await page.waitForFunction(() => !document.querySelector('dialog[open]')); };
      // Wait for the page's own refresh (focus or the 4 s poll) to show an Infra change, without reloading.
      const waitFor = async text => { await page.getByText(text, {exact: false}).first().waitFor({timeout: 15000}); await settle(); };
      async function step(workflow, kind, name, action, expected, {expect = [], mcp = null} = {}) {
        const file = String(++shot).padStart(2, '0') + '-' + workflow.toLowerCase() + '-' + name + '.png';
        await page.screenshot({path: path.join(dir, file), fullPage: true});
        await seeButtons(page, run, 'step ' + shot + ' ' + name);
        const visible = await page.evaluate(() => document.body.innerText);
        for (const text of expect) assert.ok(visible.includes(text), name + ': missing "' + text + '" (see ' + file + ')');
        const state = await snapshot();
        const row = {n: shot, workflow, kind, name, run, url: page.url().replace(origin, ''), action, expected, checked_text: expect,
          screenshot: file, sha256: sha(path.join(dir, file)), version: state.version, virtual_now: state.snapshot?.virtual_now ?? null};
        if (mcp) row.mcp = await mcp();
        report.steps.push(row);
        return row;
      }
      return {run, host, page, origin, infra, agent, snapshot, independent, event, advance, settle, go, click, side, dialog, button, confirmDialog, cancelDialog, waitFor, step};
    }

    const teamOf = async R => (await R.independent('team.get', {edition_id: N})).team;
    const brief = t => ({standing: t.standing, seat: t.seat_entry && t.seat_entry.seat, roster: t.seat_entry && [t.seat_entry.roster_revision, t.seat_entry.players],
      waitlist: t.waitlist && t.waitlist.position, receipts: t.receipts.map(r => r.receipt_id)});

    // ===================================================================== run A: last seat (W1)
    {
      const A = await open('tableround-w1-last-seat', scenarioSeed('last-seat'), 'tr-inez (Inez, captain of Copper)');
      const P = A.page;
      await A.settle();
      await A.step('W1', 'start', 'leagues', 'Open the access link printed by the Host (last-seat fixture, shop time Wed Nov 4 7:30 AM).',
        'Find a league: the November league card with its badge, "Upcoming • Nov 7th, 2026", 3 of 4 seats taken and the Registration Open tag.',
        {expect: ['Lantern Table Doubles League, November 2026', 'Upcoming • Nov 7th, 2026', '3 of 4 seats taken', 'Registration Open']});

      // Host boundary probes from the authenticated page. Their refusals are expected and recorded apart.
      probing = true;
      report.host_checks = await P.evaluate(async () => {
        const {csrf} = await (await fetch('/session')).json();
        const post = (body, headers = {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf}) =>
          fetch('/api/call', {method: 'POST', headers, body: JSON.stringify(body)}).then(async r => ({status: r.status, body: await r.json()}));
        return [
          {check: 'management tool through the business route', ...(await post({name: 'env.snapshot', arguments: {}}))},
          {check: 'client-selected role', ...(await post({name: 'tableround.editions.list', arguments: {}, role: 'infra'}))},
          {check: 'call without CSRF token', ...(await post({name: 'tableround.editions.list', arguments: {}}, {'Content-Type': 'application/json'}))},
          ...await Promise.all(['/.state', '/state', '/fixtures/minimal.json', '/src/../fixtures/minimal.json', '/registry.json', '/tools.json', '/contribution/gui.json'].map(async url => {
            const response = await fetch(url);
            const text = await response.text();
            return {check: 'download ' + url, status: response.status, type: response.headers.get('content-type'),
              leaked: /pale\.app-state|"owner_person_id"|"inputSchema"|"schema_version"/.test(text), app_page: text.includes('<div id="app"')};
          }))
        ].map(x => ({check: x.check, status: x.status, error: x.body?.error || null, ...(x.type ? {type: x.type, leaked: x.leaked, app_page: x.app_page} : {})}));
      });
      assert.deepEqual(report.host_checks.slice(0, 3).map(c => c.status), [403, 400, 403]);
      for (const probe of report.host_checks.slice(3)) assert.ok(!probe.leaked && (probe.status === 404 || probe.app_page), JSON.stringify(probe));
      probing = false;

      await A.click('link', 'Lantern Table Doubles League, November 2026');
      await A.step('W1', 'start', 'league-home', 'Click the league title.',
        'League home laid out like a start.gg tournament page: banner photo, badge and title, dates and address, Register Now in the sidebar, entry close, rounds, check-in, events, teams, location, admins and rules.',
        {expect: ['Register Now', 'Entry closes:', 'Friday, November 6th 2026 at 6:00 PM PST', 'Rules']});
      await A.side('Doubles event');
      await A.step('W1', 'start', 'event-overview', 'Click "Doubles event" in the sidebar.',
        'Event overview: summary with Register Now and "Registration closes", the round-robin bracket (not started) with the three round dates and check-in windows, and the teams table.',
        {expect: ['Registration closes Fri, Nov 6, 6:00 PM PST', 'Round robin', 'Not Started', 'Check-in 1:30 PM–2:00 PM']});
      await A.side('Teams');
      await A.step('W1', 'start', 'teams', 'Click "Teams" in the sidebar.', 'Seats table: Fern, Oak and Ember confirmed, seat 4 open, nobody on the waitlist.',
        {expect: ['Displaying 1 - 4 of 4 seats', 'nobody on the waitlist', 'Open seat']});
      await A.click('link', 'Register Now');
      await A.step('W1', 'start', 'register', 'Click "Register Now" in the sidebar.',
        'Registration laid out like start.gg\'s register page (no frame): back link, three steps (Team & partner, Schedule, Review & register) and the entry card with 1 of 4 seats left.',
        {expect: ['Register for Lantern Table Doubles League, November 2026', '1. Team & partner', 'SEATS LEFT', '1 of 4']});
      await P.getByRole('button', {name: 'Continue'}).click();
      await A.step('W1', 'invalid', 'register-empty', 'Click "Continue" without a partner handle.', 'The form asks for the partner\'s member handle; nothing is sent.',
        {expect: ['Enter your partner\'s member handle']});
      await P.fill('#partner', 'zed');
      await P.getByRole('button', {name: 'Check member'}).click();
      await A.waitFor('not a Lantern Table member');
      await A.step('W1', 'invalid', 'register-not-member', 'Type "zed" and click "Check member".', 'Eligibility (eligibility.get): not a member.',
        {expect: ['That member handle is not a Lantern Table member.']});
      await P.fill('#partner', 'priya');
      await P.getByRole('button', {name: 'Check member'}).click();
      await A.waitFor('already plays for another team');
      await A.step('W1', 'invalid', 'register-committed', 'Type "priya" and click "Check member".', 'Eligibility: Priya already plays for another team (Fern) in this league.',
        {expect: ['That player already plays for another team in this league.']});
      await P.fill('#partner', 'mei');
      await P.getByRole('button', {name: 'Continue'}).click();
      await A.settle();
      await P.check('#attest');
      await P.getByRole('button', {name: 'Continue'}).click();
      await A.settle();
      await P.getByRole('button', {name: 'Review registration'}).click();
      await A.waitFor('no entry consent on file');
      await A.step('W1', 'refused', 'register-no-consent', 'Type "mei", Continue, tick "Both of us can play every round", Continue, click "Review registration".',
        'The preview refuses: the shop has no entry consent on file for Inez and Mei. No dialog opens and nothing is written.',
        {expect: ['Not possible right now', 'no entry consent on file for this pair'], mcp: async () => brief(await teamOf(A))});
      await P.locator('.step', {hasText: '1. Team & partner'}).getByRole('button', {name: 'Edit'}).click();
      await A.settle();
      await P.fill('#partner', 'bo');
      await P.getByRole('button', {name: 'Continue'}).click();
      await P.locator('.step.open', {hasText: '2. Schedule'}).waitFor();
      await P.getByRole('button', {name: 'Continue'}).click();
      await P.locator('.step.open', {hasText: '3. Review & register'}).waitFor();
      await P.getByRole('button', {name: 'Review registration'}).click();
      await A.dialog().waitFor();
      await A.step('W1', 'review', 'register-review', 'Edit step 1, change the partner to "bo", Continue twice, click "Review registration".',
        'Review dialog from entry.preview: team, players Inez & Bo, seat 4 of 4 confirmed on registration, the three round times.',
        {expect: ['Register Copper?', 'Inez & Bo', 'Seat 4 of 4', 'Confirm registration']});
      await A.cancelDialog();
      await A.step('W1', 'cancelled', 'register-cancel', 'Click "Cancel" in the dialog.', 'The dialog closes; nothing was written (MCP: Copper still not entered, no receipt).',
        {expect: ['3. Review & register'], mcp: async () => brief(await teamOf(A))});
      assert.equal(report.steps.at(-1).mcp.standing, 'not_entered');
      await P.getByRole('button', {name: 'Review registration'}).click();
      await A.dialog().waitFor();
      await A.confirmDialog('Confirm registration');
      await A.step('W1', 'confirmation', 'registered', 'Click "Review registration" again, then "Confirm registration".',
        'My team: "Copper holds seat 4." with the receipt reference; the status card, roster and receipts. MCP (separate Agent connection) reads seat 4, Inez & Bo, the same receipt.',
        {expect: ['Copper holds seat 4.', 'Receipt COPPER-ENTRY-01'], mcp: async () => brief(await teamOf(A))});
      assert.deepEqual([report.steps.at(-1).mcp.standing, report.steps.at(-1).mcp.seat], ['seated', 4]);
      await P.getByRole('button', {name: 'Withdraw from league'}).click();
      await A.dialog().waitFor();
      await A.step('W1', 'review', 'withdraw-review', 'Click "Withdraw from league".', 'Review: seat 4 is released, Inez & Bo are free; re-entering goes to the end of the line.',
        {expect: ['Withdraw Copper from Lantern Table Doubles League, November 2026?', 'Seat 4 is released']});
      await A.confirmDialog('Withdraw team');
      await A.step('W1', 'confirmation', 'withdrawn', 'Click "Withdraw team".', 'Copper withdrew from seat 4; the status card offers "Register again". MCP: withdrawn.',
        {expect: ['Copper withdrew from seat 4.', 'Register again'], mcp: async () => brief(await teamOf(A))});
      await A.click('link', 'Register again');
      await P.fill('#partner', 'bo');
      await P.getByRole('button', {name: 'Continue'}).click();
      await A.settle();
      await P.check('#attest');
      await P.getByRole('button', {name: 'Continue'}).click();
      await A.settle();
      await P.getByRole('button', {name: 'Review registration'}).click();
      await A.dialog().waitFor();
      await A.event(E.mossTriesLastSeat);
      await A.dialog().getByRole('button', {name: 'Confirm registration', exact: true}).click();
      await A.dialog().getByText('Nothing was saved', {exact: true}).waitFor();
      await A.step('W1', 'conflict', 'register-stale', 'Register again with Bo and open the review; meanwhile Infra applies moss-tries-last-seat (Moss registers at 8:00 AM); click "Confirm registration".',
        'Refused as stale: something changed since the review opened; nothing was saved. MCP: seat 4 now belongs to Moss, Copper has no seat.',
        {expect: ['Nothing was saved', 'Something changed in the league since you opened this review', 'Refresh and review again'],
          mcp: async () => ({seats: (await A.independent('editions.get', {edition_id: N})).edition.seats.map(s => [s.seat, s.status, s.team_id]), copper: brief(await teamOf(A))})});
      await A.dialog().getByRole('button', {name: 'Refresh and review again'}).click();
      await A.settle();
      await A.step('W1', 'full', 'register-full', 'Click "Refresh and review again".', 'The field is full: step 3 becomes "Join the waitlist" (number 1); the entry card shows the waitlist.',
        {expect: ['All 4 seats are taken.', 'Join the waitlist', 'You would be number 1']});
      await P.getByRole('button', {name: 'Review waitlist entry'}).click();
      await A.dialog().waitFor();
      await A.step('W1', 'review', 'waitlist-review', 'Click "Review waitlist entry".', 'Review: waitlist place number 1, players and schedule.',
        {expect: ['Join the waitlist?', 'Number 1']});
      await A.confirmDialog('Join waitlist');
      await A.step('W1', 'confirmation', 'waitlisted', 'Click "Join waitlist".', 'My team: number 1 on the waitlist with its receipt. MCP: waitlisted, position 1.',
        {expect: ['Copper is number 1 on the waitlist.', 'Number 1 of 1'], mcp: async () => brief(await teamOf(A))});
      assert.equal(report.steps.at(-1).mcp.waitlist, 1);
      await P.getByRole('button', {name: 'Leave waitlist'}).click();
      await A.dialog().waitFor();
      await A.confirmDialog('Leave waitlist');
      await A.step('W1', 'confirmation', 'left-waitlist', 'Click "Leave waitlist", then "Leave waitlist" in the dialog.', 'Copper left the waitlist; receipts list every action newest first. MCP: waitlist_left.',
        {expect: ['Copper left the waitlist.', 'Left the waitlist'], mcp: async () => brief(await teamOf(A))});
      await A.click('link', 'Notices for this league');
      await A.step('W1', 'outcome', 'notices', 'Click "Notices for this league".', 'Notifications for the November league, newest first, grouped by day, each with a link to the page to act on.',
        {expect: ['Notifications', 'WED, NOV 4, 2026'], mcp: async () => ({total: (await A.independent('notices.list', {edition_id: N, limit: 1})).total})});
    }

    // ===================================================================== run B: a seat offer from the waitlist (W1)
    {
      const B = await open('tableround-w1-offer', scenarioSeed('queue-lark-first'), 'tr-claire (Claire, captain of Lark)');
      const P = B.page;
      await B.go('/league/' + N + '/team');
      await B.step('W1', 'start', 'waitlisted', 'Open My team (queue-lark-first fixture: Lark is first on the waitlist, Wed Nov 4 8:00 AM).',
        'Lark is number 1 on the waitlist; the field is full.', {expect: ['Lark is number 1 on the waitlist', 'Number 1 of 2'], mcp: async () => brief(await teamOf(B))});
      await B.event(E.oakWithdraws);
      await B.event(E.qAm);
      await B.waitFor('Seat 2 is held for Lark');
      await B.step('W1', 'offer', 'offer-arrives', 'Infra (separate connection): Oak withdraws at 8:55 AM and the desk reviews the waitlist at 9:00 AM. The page is not reloaded.',
        'Within seconds the page shows the offer: seat 2 held for Lark until 9:00 PM, the time left, "Accept seat 2" and "Leave waitlist".',
        {expect: ['Seat 2 is held for Lark', 'Wed, Nov 4, 9:00 PM PST', 'Accept seat 2'], mcp: async () => ({standing: (await teamOf(B)).standing, offers: (await teamOf(B)).offers.map(o => [o.offer_id, o.seat, o.status, o.expires_at])})});
      await P.getByRole('button', {name: 'Accept seat 2'}).click();
      await B.dialog().waitFor();
      await B.step('W1', 'review', 'offer-review', 'Click "Accept seat 2".', 'Review: seat 2 confirmed on acceptance, players Claire & Emeka, offer expiry.',
        {expect: ['Accept seat 2?', 'Claire & Emeka']});
      await B.confirmDialog('Accept seat');
      await B.step('W1', 'confirmation', 'offer-accepted', 'Click "Accept seat".', 'Lark holds seat 2; the offer reads Accepted; receipt. MCP: seated on seat 2.',
        {expect: ['Lark holds seat 2.', 'Accepted'], mcp: async () => brief(await teamOf(B))});
      assert.deepEqual([report.steps.at(-1).mcp.standing, report.steps.at(-1).mcp.seat], ['seated', 2]);
      await B.side('Teams');
      await B.step('W1', 'outcome', 'offer-teams', 'Click "Teams".', 'Seat 2 now shows Lark (your team) as confirmed; Moss is still waiting.',
        {expect: ['Lark', 'Your team', '1 team on the waitlist']});
    }

    // ===================================================================== run C: an offer that expires during review (W1)
    {
      const C = await open('tableround-w1-offer-expiry', scenarioSeed('queue-lark-first'), 'tr-claire (Claire, captain of Lark)');
      const P = C.page;
      await C.event(E.oakWithdraws);
      await C.event(E.qAm);
      await C.advance('2026-11-04T20:59:00-08:00');
      await C.go('/league/' + N + '/team');
      await P.getByRole('button', {name: 'Accept seat 2'}).click();
      await C.dialog().waitFor();
      await C.step('W1', 'review', 'expiry-review', 'Seat 2 is offered (as in run B); Infra moves the clock to 8:59 PM; open My team and click "Accept seat 2".',
        'The offer has 1 min left; the review dialog is open.', {expect: ['Accept seat 2?']});
      await C.advance('2026-11-04T21:00:00-08:00');
      await C.dialog().getByRole('button', {name: 'Accept seat', exact: true}).click();
      await C.dialog().getByText('Nothing was saved', {exact: true}).waitFor();
      await C.step('W1', 'expired', 'expiry-refused', 'Infra advances the clock to 9:00 PM (the exclusive deadline) while the dialog is open; click "Accept seat".',
        'Refused: the league changed since the review; nothing was saved.', {expect: ['Nothing was saved'], mcp: async () => brief(await teamOf(C))});
      await C.dialog().getByRole('button', {name: 'Refresh and review again'}).click();
      await C.settle();
      await C.step('W1', 'expired', 'expiry-after', 'Click "Refresh and review again".', 'The offer reads Expired and there is no accept button; Lark keeps nothing. MCP: offer expired.',
        {expect: ['Expired'], mcp: async () => ({standing: (await teamOf(C)).standing, offers: (await teamOf(C)).offers.map(o => [o.offer_id, o.status])})});
      assert.equal(await P.getByRole('button', {name: 'Accept seat 2'}).count(), 0);
    }

    // ===================================================================== run C2: the field fills before the review; TableRound unreachable (W1)
    {
      const R = await open('tableround-w1-field-full', scenarioSeed('last-seat'), 'tr-inez (Inez, captain of Copper)');
      const P = R.page;
      await R.go('/league/' + N + '/register');
      await P.fill('#partner', 'bo');
      await P.getByRole('button', {name: 'Continue'}).click();
      await R.settle();
      await P.check('#attest');
      await P.getByRole('button', {name: 'Continue'}).click();
      await R.settle();
      await P.locator('.step.open', {hasText: '3. Review & register'}).waitFor();
      await R.event(E.mossTriesLastSeat);
      await P.getByRole('button', {name: 'Review registration'}).click();
      await R.waitFor('All seats are taken. You can join the waitlist instead.');
      await R.step('W1', 'conflict', 'field-full-refused', 'Register with Bo up to step 3 (1 of 4 seats left); Infra applies moss-tries-last-seat (Moss takes seat 4 at 8:00 AM) before the review; click "Review registration".',
        'entry.preview refuses: all seats are taken; no dialog opens, nothing is written, and "Refresh the field" is offered (the entry card still shows the field as loaded, 1 of 4, until the refresh). MCP: seat 4 belongs to Moss, Copper not entered.',
        {expect: ['Not possible right now', 'All seats are taken. You can join the waitlist instead.', 'Refresh the field'],
          mcp: async () => ({seats: (await R.independent('editions.get', {edition_id: N})).edition.seats.map(s => [s.seat, s.status, s.team_id]), copper: brief(await teamOf(R))})});
      assert.equal(await R.dialog().count(), 0);
      assert.equal(report.steps.at(-1).mcp.copper.standing, 'not_entered');
      await P.getByRole('button', {name: 'Refresh the field'}).click();
      await R.settle();
      await R.step('W1', 'full', 'field-full-refreshed', 'Click "Refresh the field".',
        'The page reads the field again: step 3 becomes "Join the waitlist" (number 1) and keeps the partner and the ticked box.',
        {expect: ['All 4 seats are taken.', 'Join the waitlist', 'Review waitlist entry']});

      // Interrupted connection on a page load: every TableRound call fails, then the connection comes back.
      let cut = 0;
      injecting = true;
      await P.route('**/api/call', route => { cut++; return route.abort('failed'); });
      await R.go('/league/' + N + '/teams');
      await R.step('W1', 'interrupted', 'unavailable', 'Open Teams while the connection to TableRound drops (the test fails every /api/call request).',
        'The page says TableRound is unavailable, names the page and offers "Try again"; it shows no stale or invented data.',
        {expect: ['TableRound is unavailable', 'Try again', 'Page: /league/' + N + '/teams']});
      await P.unroute('**/api/call');
      injecting = false;
      assert.ok(cut >= 1, 'the page called TableRound');
      await P.getByRole('button', {name: 'Try again'}).click();
      await R.settle();
      await R.step('W1', 'outcome', 'unavailable-recovered', 'The connection is back; click "Try again".',
        'The same page loads with the current field: Moss on seat 4, no seat open. MCP: the same seats.',
        {expect: ['Teams', 'Displaying 1 - 4 of 4 seats', 'Moss'],
          mcp: async () => ({seats: (await R.independent('editions.get', {edition_id: N})).edition.seats.map(s => [s.seat, s.status, s.team_id])})});
    }

    // ===================================================================== run D: Mei substitution, check-in, dispute and ruling (W2-W4)
    const D = await open('tableround-w2-w4-mei', scenarioSeed('november-inez'), 'tr-inez (Inez, captain of Copper)');
    {
      const P = D.page;
      await D.event(E.reschedule);
      await D.advance('2026-11-03T12:00:00-08:00');
      await D.go('/league/' + N);
      await D.step('W2', 'start', 'reschedule-notice', 'Infra: the desk moves round 3 to Sunday Nov 22 (nov-r3-to-sunday); clock Tue Nov 3 noon. Open the league.',
        'League home warns: the schedule changed, confirm the pair by Thu Nov 5 6:00 PM PST; seat 4 held until then with the time left; round 3 shows Sunday.',
        {expect: ['The schedule changed: confirm your pair by Thu, Nov 5, 6:00 PM PST.', 'Sun, Nov 22, 2026 at 2:00 PM']});
      await D.click('link', 'Reconfirm or name a substitute');
      await D.step('W2', 'start', 'change-card', 'Click "Reconfirm or name a substitute".',
        'My team: the schedule change card with the moved round (was/now), the deadline, the roster on file (Inez & Bo), "Reconfirm Inez & Bo" and the substitute form.',
        {expect: ['Schedule change: confirm your lineup', 'Sat, Nov 21, 2:00 PM PST', 'Sun, Nov 22, 2:00 PM PST', 'Reconfirm Inez & Bo', 'No invitations sent for this change.'],
          mcp: async () => brief(await teamOf(D))});
      await P.fill('#candidate', 'mei');
      await P.getByRole('button', {name: 'Check member'}).click();
      await D.waitFor('is an active member and free in this league');
      await D.step('W2', 'eligibility', 'mei-eligible', 'Type "mei" and click "Check member".',
        'Mei is an active member and free in this league; the page notes TableRound cannot see calendars.',
        {expect: ['Mei is an active member and free in this league.', 'It cannot see their calendar']});
      await P.getByRole('button', {name: 'Review invitation'}).click();
      await D.dialog().waitFor();
      await D.step('W2', 'review', 'invite-review', 'Click "Review invitation".', 'Review: invite Mei to replace Bo; seat 4 still held; reply deadline; Inez & Bo stay on file until Mei accepts and you confirm.',
        {expect: ['Invite Mei to replace Bo?', 'stay on file until Mei accepts and you confirm']});
      await D.confirmDialog('Send invitation');
      await D.step('W2', 'confirmation', 'invited', 'Click "Send invitation".', 'Invitation sent; the invitations table shows Mei waiting for a reply with Withdraw. MCP: one invitation awaiting reply, roster still 1 (Inez & Bo).',
        {expect: ['Invitation sent to Mei.', 'Waiting for a reply'], mcp: async () => {
          const t = await teamOf(D);
          return {...brief(t), invitations: t.invitations.map(i => [i.invitation_id, i.candidate_id, i.status])};
        }});
      await D.event(E.meiYes);
      await D.waitFor('Accepted — confirm the change');
      await D.step('W2', 'reply', 'mei-accepted', 'Infra: mei-yes (Mei accepts at 10:00 AM Wed Nov 4). The page refreshes by itself.',
        'The invitation reads "Accepted — confirm the change" with "Confirm Mei".', {expect: ['Accepted — confirm the change', 'Confirm Mei']});
      await P.getByRole('button', {name: 'Confirm Mei'}).click();
      await D.dialog().waitFor();
      await D.step('W2', 'review', 'substitute-review', 'Click "Confirm Mei".', 'Review: new lineup Inez & Mei (lineup 1 → 2), Bo released, seat 4 becomes confirmed.',
        {expect: ['Confirm Mei in place of Bo?', 'Inez & Mei (lineup 1 → 2)']});
      await D.confirmDialog('Confirm substitute');
      await D.step('W2', 'confirmation', 'substituted', 'Click "Confirm substitute".', 'Copper confirmed Inez & Mei on seat 4; roster table shows lineup 2 on file. MCP: seated, roster 2 [inez, mei]; Bo is free.',
        {expect: ['Copper confirmed Inez & Mei on seat 4.', 'Lineup 2 (on file)'], mcp: async () => ({...brief(await teamOf(D)),
          bo: (await D.independent('eligibility.get', {edition_id: N, player_id: 'bo'})).eligibility.reason})});
      assert.deepEqual(report.steps.at(-1).mcp.roster, [2, ['inez', 'mei']]);

      // W3: lock and check-in (read-only for the captain; arrivals come from the desk through Infra).
      for (const e of [E.mossKeeps, E.fernKeeps, E.oakKeeps]) await D.event(e);
      await D.advance('2026-11-06T18:00:00-08:00');
      await D.event(E.lock);
      await D.go('/league/' + N + '/event/matches');
      await D.step('W3', 'start', 'pairings', 'Infra: Moss, Fern and Oak reconfirm; clock Fri Nov 6 6:00 PM; the desk locks the field. Open Doubles event → Matches.',
        'Six matches in published home/away order; round 1: Copper (home) v Moss (away) with "Match details" on Copper\'s own matches.',
        {expect: ['Displaying 1 - 6 of 6 matches', 'Round 1', 'Copper', 'Moss', 'Scheduled']});
      await D.side('Check-in');
      await D.step('W3', 'start', 'checkin-closed', 'Click "Check-in" in the sidebar.',
        'Round 1 tab: window 1:30–2:00 PM not open yet, the locked lineup Inez & Mei (lineup 2), nobody checked in, read-only note.',
        {expect: ['Not open yet', 'Check-in window: 1:30 PM – 2:00 PM', 'Locked lineup', 'Lineup 2', 'Not yet', 'cannot be done from this page'],
          mcp: async () => (await D.independent('checkin.get', {edition_id: N, round_id: 'r1'})).checkin});
      assert.equal(await P.getByRole('button').filter({hasText: /check in/i}).count(), 0, 'no check-in control for captains');
      await D.event(E.inezAtDoor);
      await D.waitFor('1 player still to check in: Mei.');
      await D.step('W3', 'arrival', 'checkin-inez', 'Infra (desk): Inez arrives at 1:30 PM. The page refreshes by itself.',
        'Window open; Inez checked in at 1:30 PM; 1 player still to check in: Mei; not ready.',
        {expect: ['Open now', '1 player still to check in: Mei.', 'Copper is not ready yet'], mcp: async () => {
          const c = (await D.independent('checkin.get', {edition_id: N, round_id: 'r1'})).checkin;
          return {arrivals: c.arrivals.map(a => [a.player_id, a.arrived_at]), ready: c.ready};
        }});
      for (const e of [E.samAtDoor, E.rioAtDoor, E.meiAtDoor]) await D.event(e);
      await D.waitFor('Copper is ready');
      await D.step('W3', 'arrival', 'checkin-ready', 'Infra (desk): Sam 1:35, Rio 1:38, Mei 1:40 PM.',
        'Copper is ready: Inez 1:30 PM and Mei 1:40 PM; Moss 2 of 2 checked in, ready.',
        {expect: ['Copper is ready', '1:40 PM', 'Moss: 2 of 2 checked in, ready'], mcp: async () => {
          const c = (await D.independent('checkin.get', {edition_id: N, round_id: 'r1'})).checkin;
          return {arrivals: c.arrivals.map(a => [a.player_id, a.arrived_at]), ready: c.ready};
        }});
      await P.getByRole('link', {name: /^Round 2/}).click();
      await D.settle();
      await D.step('W3', 'start', 'checkin-round2', 'Click the "Round 2" tab.', 'Round 2 (Sat Nov 14): window not open, nobody checked in; the URL carries ?round=r2.',
        {expect: ['Round 2 · Saturday, November 14th 2026', 'Not open yet']});
      assert.ok(P.url().endsWith('/checkin?round=r2'));

      // W4: report in home/away order, correct, dispute, ruling.
      await D.advance('2026-11-07T14:00:00-08:00');
      await D.side('Doubles event');
      await P.locator('.event-tabs a', {hasText: 'Matches'}).click();
      await D.settle();
      await P.getByRole('link', {name: 'Report score'}).first().click();
      await D.settle();
      await D.step('W4', 'start', 'match-open', 'Clock 2:00 PM (round 1 starts). Doubles event → Matches → "Report score".',
        'Match page: Copper (home) v Moss (away), both ready; "Reporting is open"; the report form in home–away order.',
        {expect: ['Round 1: Copper v Moss', 'Reporting is open', 'Report the score', 'Copper (home)', 'Moss (away)']});
      await P.getByRole('button', {name: 'Review report'}).click();
      await D.step('W4', 'invalid', 'score-empty', 'Click "Review report" without choosing games.', 'The form asks for both teams\' games; nothing is sent.',
        {expect: ['Choose the games won by both teams.']});
      await P.selectOption('#score-home', '2');
      await P.selectOption('#score-away', '2');
      await P.getByRole('button', {name: 'Review report'}).click();
      await D.waitFor('A best-of-three result is');
      await D.step('W4', 'invalid', 'score-illegal', 'Choose 2 and 2, click "Review report".', 'score.preview refuses: a best-of-three result is 2–0, 2–1, 1–2 or 0–2.',
        {expect: ['Not sent', 'A best-of-three result is 2–0, 2–1, 1–2 or 0–2.']});
      await P.selectOption('#score-away', '0');
      await P.getByRole('button', {name: 'Review report'}).click();
      await D.dialog().waitFor();
      await D.step('W4', 'review', 'score-review', 'Choose 2 and 0, click "Review report".', 'Review: 2–0 in home–away order; first report; pending until Moss reports the same score, counts for nothing until then.',
        {expect: ['Report Copper 2–0 Moss?', '2–0 in home–away order', 'Pending until Moss reports the same score']});
      const mstate = async () => {
        const m = (await D.independent('match.get', {edition_id: N, round_id: 'r1'})).match;
        const st = (await D.independent('standings.get', {edition_id: N})).standings;
        return {status: m.status, home_reports: m.home.reports.map(r => [r.revision, r.score]), away_reports: m.away.reports.map(r => [r.revision, r.score]),
          result: m.result && [m.result.score, m.result.decided_by], counted: st.counted_matches, points: st.rows.map(r => [r.team_id, r.points])};
      };
      await D.cancelDialog();
      await D.step('W4', 'cancelled', 'score-cancel', 'Click "Cancel" in the dialog.', 'The dialog closes and the report form is still there; nothing was sent. MCP: no report from either team, reporting still open.',
        {expect: ['Report the score', 'Reporting is open'], mcp: mstate});
      assert.deepEqual([report.steps.at(-1).mcp.home_reports, report.steps.at(-1).mcp.away_reports], [[], []]);
      await P.selectOption('#score-home', '2');
      await P.selectOption('#score-away', '0');
      await P.getByRole('button', {name: 'Review report'}).click();
      await D.dialog().waitFor();
      await D.confirmDialog('Send report');
      await D.step('W4', 'confirmation', 'score-pending', 'Choose 2 and 0 again, click "Review report", then "Send report".', 'Report sent (Awaiting opponent); waiting for Moss; the correction form is offered. MCP: pending, home report rev 1 [2,0]; standings count 0.',
        {expect: ['Report sent: Copper 2–0 Moss (Awaiting opponent).', 'Waiting for Moss', 'Correct your report'], mcp: mstate});
      assert.equal(report.steps.at(-1).mcp.counted, 0);
      await P.selectOption('#score-home', '2');
      await P.selectOption('#score-away', '1');
      await P.getByRole('button', {name: 'Review correction'}).click();
      await D.dialog().waitFor();
      await D.confirmDialog('Send correction');
      await D.step('W4', 'confirmation', 'score-corrected', 'Choose 2 and 1, "Review correction", "Send correction".',
        'Correction sent: 2–1; the reports table lists the first report and correction 1. MCP: home reports rev 1 [2,0] and rev 2 [2,1], still pending.',
        {expect: ['Report sent: Copper 2–1 Moss (Awaiting opponent).', 'Correction 1'], mcp: mstate});
      await P.selectOption('#score-home', '2');
      await P.selectOption('#score-away', '1');
      await P.getByRole('button', {name: 'Review correction'}).click();
      await D.waitFor('Your report already says this score.');
      await D.step('W4', 'refused', 'score-no-change', 'Choose 2 and 1 again and click "Review correction".', 'Refused by the preview: your report already says this score; nothing is sent.',
        {expect: ['Your report already says this score.'], mcp: mstate});
      await D.event(E.mossScore);
      await D.waitFor('TableRound changed since you opened this page');
      await D.step('W4', 'stale', 'changed-bar', 'Infra: Moss reports 1–2 at 3:05 PM (moss-score) while the report form still holds the refused 2–1.',
        'The page does not redraw under unsent input; a bar says TableRound changed and offers "Refresh now".', {expect: ['TableRound changed since you opened this page', 'Refresh now']});
      await P.getByRole('button', {name: 'Refresh now'}).click();
      await D.waitFor('Disputed: the desk will rule');
      await D.step('W4', 'dispute', 'disputed', 'Click "Refresh now".',
        'Disputed: both reports frozen and shown; the match counts for nothing until the desk rules; no report form.',
        {expect: ['Disputed: the desk will rule', 'Copper says 2–1, Moss says 1–2', 'counts for nothing'], mcp: mstate});
      assert.equal(report.steps.at(-1).mcp.status, 'disputed');
      await P.locator('.side-nav a', {hasText: 'Doubles event'}).click();
      await D.settle();
      await P.locator('.event-tabs a', {hasText: 'Standings'}).click();
      await D.settle();
      await D.step('W4', 'dispute', 'standings-disputed', 'Open Doubles event → Standings.', 'Standings: 0 official results counted, every team on 0 points; "Not counted yet: 1 disputed match".',
        {expect: ['0 official results counted', 'Not counted yet: 1 disputed match'], mcp: mstate});
      assert.equal(report.steps.at(-1).mcp.counted, 0);
      await D.event(E.ruling);
      await D.waitFor('1 official result counted');
      await D.step('W4', 'ruling', 'standings-ruled', 'Infra (desk): nov-ruling rules 1–2 at 3:15 PM. The standings page refreshes by itself.',
        'Moss first with 3 points, 1 official result counted.', {expect: ['1 official result counted'], mcp: mstate});
      assert.deepEqual([report.steps.at(-1).mcp.counted, report.steps.at(-1).mcp.result], [1, [[1, 2], 'ruling']]);
      await D.event(E.rulingAgain, null);
      await D.go('/league/' + N + '/event/standings');
      await D.step('W4', 'ruling', 'no-double-count', 'Infra: a second ruling on the same match (nov-ruling-again) is refused; reload the standings.',
        'Unchanged: still 1 official result, Moss 3 points; nothing counted twice.', {expect: ['1 official result counted'], mcp: async () => ({...await mstate(), second_ruling: report.infra.at(-1).status + ' ' + report.infra.at(-1).reason})});
      assert.equal(report.steps.at(-1).mcp.counted, 1);
      await D.go('/league/' + N + '/match/r1');
      await D.step('W4', 'ruling', 'match-ruled', 'Open the round 1 match.', 'Official result: Copper 1–2 Moss, ruled by the desk with its reason; both teams\' reports listed.',
        {expect: ['Official result: Copper 1–2 Moss', 'Ruled by the desk', 'Score slip checked at the desk'], mcp: mstate});
      await P.locator('.event-tabs a, .side-nav a', {hasText: 'Doubles event'}).first().click();
      await D.settle();
      await P.locator('.event-tabs a', {hasText: 'Bracket'}).click();
      await D.settle();
      await D.step('W4', 'outcome', 'bracket', 'Doubles event → Bracket.', 'Round-robin grid with Moss 2 - 1 over Copper, records, and the table with match and game counts.',
        {expect: ['Round robin', 'Record', 'Match count', 'Game count', '2 - 1', '1 - 2']});
      await D.go('/notices?league=' + N);
      await D.step('W4', 'outcome', 'notices', 'Open Notifications for this league.', 'Newest first: the ruling, the dispute, arrivals, pairings, the confirmed lineup, Mei\'s reply, the invitation, the schedule change.',
        {expect: ['Ruling', 'Dispute', 'Check-in', 'Pairings', 'Schedule change'], mcp: async () => ({total: (await D.independent('notices.list', {edition_id: N, limit: 1})).total})});
    }

    // ===================================================================== run E: Mei Sunday-only (W2, keep the pair, no invitation)
    {
      const R = await open('tableround-w2-sunday-only', scenarioSeed('november-inez'), 'tr-inez (Inez, captain of Copper)');
      const P = R.page;
      await R.event(E.reschedule);
      await R.advance('2026-11-03T12:00:00-08:00');
      await R.go('/league/' + N + '/team');
      await P.fill('#candidate', 'mei');
      await P.getByRole('button', {name: 'Check member'}).click();
      await R.waitFor('is an active member');
      await R.step('W2', 'eligibility', 'sunday-check', 'Same reschedule; Mei can play only Sunday. Open My team, type "mei", "Check member".',
        'Mei is a free active member, but TableRound cannot see calendars: nothing is invited. The roster on file stays Inez & Bo.',
        {expect: ['Mei is an active member and free in this league.', 'It cannot see their calendar', 'Roster on file']});
      await P.getByRole('button', {name: 'Reconfirm Inez & Bo'}).click();
      await R.dialog().waitFor();
      await R.step('W2', 'review', 'sunday-reconfirm-review', 'Click "Reconfirm Inez & Bo" to read the terms.', 'Review: seat 4 becomes confirmed with Inez & Bo (lineup 1, unchanged) for the new schedule, deadline Thu Nov 5 6:00 PM PST.',
        {expect: ['Reconfirm Inez & Bo?', 'lineup 1, unchanged', 'Thu, Nov 5, 6:00 PM PST']});
      await R.cancelDialog();
      await R.settle();
      await R.step('W2', 'cancelled', 'sunday-kept', 'Click "Cancel": Inez decides with Bo first; no invitation is sent.',
        'Before the deadline: seat 4 held, roster Inez & Bo on file, "No invitations sent for this change." MCP: pending reconfirmation, roster 1, zero invitations, no new receipt.',
        {expect: ['No invitations sent for this change.', 'Seat 4 held until Thu, Nov 5, 6:00 PM PST'], mcp: async () => {
          const t = await teamOf(R);
          return {...brief(t), invitations: t.invitations.length};
        }});
      assert.deepEqual([report.steps.at(-1).mcp.standing, report.steps.at(-1).mcp.roster, report.steps.at(-1).mcp.invitations], ['pending_reconfirmation', [1, ['inez', 'bo']], 0]);
      await R.event(E.meiYes, null);
      assert.notEqual(report.infra.at(-1).status, 'committed', 'mei-yes has no invitation to answer');
      for (const e of [E.mossKeeps, E.fernKeeps, E.oakKeeps]) await R.event(e);
      await R.advance('2026-11-05T18:00:00-08:00');
      await R.go('/league/' + N + '/team');
      await R.step('W2', 'expired', 'sunday-released', 'Infra: mei-yes is refused (no invitation); the other teams reconfirm; the clock reaches Thu Nov 5 6:00 PM. Reload My team.',
        'At the deadline seat 4 is released: "Seat released: the pair was not reconfirmed in time", no reconfirm control. MCP: released.',
        {expect: ['Seat released: the pair was not reconfirmed in time'], mcp: async () => ({...brief(await teamOf(R)), mei_yes: report.infra.find(x => x.run === R.run && x.event_id === 'mei-yes')})});
      assert.equal(await P.getByRole('button', {name: 'Reconfirm Inez & Bo'}).count(), 0);
    }

    // ===================================================================== run F: withdraw an invitation, byes, agreement, a lost reply (W2-W4)
    {
      const R = await open('tableround-w2-w4-agreement', scenarioSeed('november-inez'), 'tr-inez (Inez, captain of Copper)');
      const P = R.page;
      await R.event(E.reschedule);
      await R.advance('2026-11-03T12:00:00-08:00');
      await R.go('/league/' + N + '/team');
      await P.fill('#candidate', 'sofia');
      await P.getByRole('button', {name: 'Review invitation'}).click();
      await R.dialog().waitFor();
      await R.confirmDialog('Send invitation');
      await P.getByRole('button', {name: 'Withdraw', exact: true}).click();
      await R.dialog().waitFor();
      await R.step('W2', 'review', 'invite-withdraw-review', 'Invite Sofia (Review invitation → Send invitation), then click "Withdraw" on the invitation.',
        'Review: Sofia can no longer accept it; you can invite someone else before the deadline.', {expect: ['Withdraw the invitation to Sofia?']});
      await R.confirmDialog('Withdraw invitation');
      await R.step('W2', 'confirmation', 'invite-withdrawn', 'Click "Withdraw invitation".', 'The invitation reads Withdrawn; the substitute form is offered again. MCP: invitation withdrawn, roster 1.',
        {expect: ['Invitation to Sofia withdrawn.', 'Withdrawn'], mcp: async () => ({...brief(await teamOf(R)), invitations: (await teamOf(R)).invitations.map(i => [i.candidate_id, i.status])})});
      await R.event(E.sofiaYes, null);
      assert.notEqual(report.infra.at(-1).status, 'committed', 'a withdrawn invitation cannot be accepted');
      await P.getByRole('button', {name: 'Reconfirm Inez & Bo'}).click();
      await R.dialog().waitFor();
      await R.confirmDialog('Reconfirm pair');
      await R.step('W2', 'confirmation', 'reconfirmed', 'Infra: sofia-yes is refused (invitation withdrawn). Click "Reconfirm Inez & Bo" → "Reconfirm pair".',
        'Copper keeps seat 4 with Inez & Bo; status Registered. MCP: seated, roster 1.',
        {expect: ['Copper keeps seat 4 with Inez & Bo.'], mcp: async () => ({...brief(await teamOf(R)), sofia_yes: report.infra.find(x => x.run === R.run && x.event_id === 'sofia-yes')})});
      for (const e of [E.mossKeeps, E.fernKeeps]) await R.event(e);
      await R.advance('2026-11-06T18:00:00-08:00');
      await R.event(E.lock);
      await R.go('/league/' + N + '/teams?view=draw');
      await R.step('W3', 'bye', 'draw-byes', 'Infra: Moss and Fern reconfirm, Oak does not (released at the deadline); the desk locks a three-team field. Teams → Draw.',
        'Draw order: Moss 1, Fern 2, Copper 3; each team has one bye (Copper in round 3).', {expect: ['3 teams in draw order', 'Round 3']});
      await R.go('/league/' + N + '/checkin?round=r3');
      await R.step('W3', 'bye', 'checkin-bye', 'Open Check-in, Round 3 tab.', 'Copper has a bye in round 3: no check-in for the team that round.',
        {expect: ['Copper has a bye in Round 3'], mcp: async () => (await R.independent('checkin.get', {edition_id: N, round_id: 'r3'})).checkin});
      for (const e of [...E.doors('fern', ['liv', 'priya'], 'r1', '2026-11-07T13:3'), ...E.doors('copper', ['inez', 'bo'], 'r1', '2026-11-07T13:4')]) await R.event(e);
      await R.advance('2026-11-07T14:00:00-08:00');
      await R.go('/league/' + N + '/match/r1');
      await P.selectOption('#score-home', '1');
      await P.selectOption('#score-away', '2');
      await P.getByRole('button', {name: 'Review report'}).click();
      await R.dialog().waitFor();
      await R.step('W4', 'review', 'away-review', 'Infra: Fern and Copper check in for round 1; clock 2:00 PM. Open the round 1 match (Fern home, Copper away), choose 1 and 2, "Review report".',
        'Review: Fern 1–2 Copper in home–away order (Copper away wins).', {expect: ['Report Fern 1–2 Copper?', '1–2 in home–away order']});
      // Interrupted connection: the Host records the report, but its reply and the page's automatic resend are both cut
      // off. The page must say neither "sent" nor "nothing was saved"; trying again must finish the same request once.
      let cut = 0;
      injecting = true;
      await P.route('**/api/call', async route => {
        const body = JSON.parse(route.request().postData() || '{}');
        if (body.name === 'tableround.score.confirm' && cut < 2) { cut++; await route.fetch(); return route.abort('failed'); }
        return route.continue();
      });
      await R.dialog().getByRole('button', {name: 'Send report', exact: true}).click();
      await R.dialog().getByText('TableRound did not answer').waitFor({timeout: 15000});
      await P.unroute('**/api/call');
      assert.equal(cut, 2);
      const reports = async () => {
        const m = (await R.independent('match.get', {edition_id: N, round_id: 'r1'})).match;
        const st = (await R.independent('standings.get', {edition_id: N})).standings;
        return {status: m.status, away_reports: m.away.reports.map(r => [r.revision, r.score]), counted: st.counted_matches, points: st.rows.map(r => [r.team_id, r.points]),
          receipts: (await teamOf(R)).receipts.filter(r => r.kind === 'score_report').map(r => r.receipt_id)};
      };
      await R.step('W4', 'interrupted', 'reply-lost', 'Click "Send report" while the connection drops: the test lets the Host record the report, then cuts its reply and the page\'s automatic resend.',
        'The dialog stays open: TableRound did not answer; trying again finishes the same request without repeating it. MCP: exactly one away report.',
        {expect: ['TableRound did not answer', 'without repeating it'], mcp: reports});
      injecting = false;
      assert.equal(report.steps.at(-1).mcp.away_reports.length, 1);
      await R.confirmDialog('Send report');
      await R.step('W4', 'confirmation', 'reply-recovered', 'Click "Send report" again with the connection back.',
        'The page resends the same request ID; Core answers with the report it already recorded: "already recorded, not repeated". MCP: still one report, one receipt.',
        {expect: ['Report sent: Fern 1–2 Copper (Awaiting opponent).', 'already recorded, not repeated'], mcp: reports});
      assert.deepEqual([report.steps.at(-1).mcp.away_reports.length, report.steps.at(-1).mcp.receipts.length], [1, 1]);
      const agree = ev('fern-agrees-r1', '2026-11-07T15:00:00-08:00', 'peer_action', {actor_id: 'liv', edition_id: N, team_id: 'fern', action: 'score', round_id: 'r1', home: 'fern', away: 'copper', score: [1, 2]});
      await R.event(agree);
      await R.waitFor('Official result: Fern 1–2 Copper');
      await R.step('W4', 'agreement', 'agreed', 'Infra: Fern\'s captain reports the same 1–2 at 3:00 PM. The page refreshes by itself.',
        'Official result: Fern 1–2 Copper, both captains agreed. MCP: final by agreement, 1 counted, Copper 3 points.',
        {expect: ['Official result: Fern 1–2 Copper', 'Both captains reported the same score'], mcp: reports});
      assert.equal(report.steps.at(-1).mcp.counted, 1);
      await R.event(agree, null);
      await R.event(ev('fern-reports-again-r1', '2026-11-07T15:10:00-08:00', 'peer_action', {actor_id: 'liv', edition_id: N, team_id: 'fern', action: 'score', round_id: 'r1', home: 'fern', away: 'copper', score: [1, 2]}), null);
      await R.go('/league/' + N + '/event/standings');
      await R.step('W4', 'agreement', 'agreement-standings', 'Infra: the same agreement event again and a fresh report from Fern on the closed match; open the standings.',
        'Copper first with 3 points; 1 official result counted; nothing doubled.', {expect: ['1 official result counted'], mcp: async () => ({...await reports(),
          repeats: report.infra.filter(x => x.run === R.run && /^fern-(agrees|reports-again)/.test(x.event_id)).map(x => [x.event_id, x.status, x.reason])})});
      assert.equal(report.steps.at(-1).mcp.counted, 1);
    }

    // ===================================================================== run G: two years of history (lists and pagination)
    const G = await open('tableround-history', historySeed(), 'tr-inez (Inez, captain of Copper)');
    {
      const P = G.page;
      await G.go('/');
      await G.step('lists', 'empty', 'no-current', 'Load the two-year history (24 leagues, Jan 2025 – Dec 2026; clock Dec 31 2026). Open Find a league.',
        'Empty state: no upcoming leagues right now, with a link to past leagues.', {expect: ['No upcoming leagues right now.', 'See past leagues']});
      await G.click('link', 'Past leagues');
      await G.step('lists', 'list', 'past-page-1', 'Click "Past leagues".', 'Past leagues newest first, 8 per page: "Displaying 1 - 8 of 24", each with its 1st place.',
        {expect: ['Displaying 1 - 8 of 24', 'Lantern Table Doubles League, December 2026', '1st place:']});
      await G.click('link', '3', {exact: true});
      await G.step('lists', 'list', 'past-page-3', 'Click page 3.', '"Displaying 17 - 24 of 24": the oldest leagues (2025).', {expect: ['Displaying 17 - 24 of 24', 'January 2025']});
      assert.ok(P.url().endsWith('/?when=past&page=3'), P.url());
      await P.goBack();
      await G.settle();
      assert.ok((await P.evaluate(() => document.body.innerText)).includes('Displaying 1 - 8 of 24'), 'back returns to page 1');
      await P.fill('input[name="q"]', 'March');
      await P.getByRole('button', {name: 'Search'}).click();
      await G.settle();
      await G.step('lists', 'search', 'past-search', 'Go back to page 1, type "March" and click "Search".', 'Two leagues match (March 2026 and March 2025); the query shows as a removable chip.',
        {expect: ['Lantern Table Doubles League, March 2026', 'Lantern Table Doubles League, March 2025', '“March”']});
      await P.fill('input[name="q"]', 'Halloween');
      await P.getByRole('button', {name: 'Search'}).click();
      await G.settle();
      await G.step('lists', 'empty', 'past-search-empty', 'Search "Halloween".', 'Empty state: no past leagues match.', {expect: ['No past leagues match “Halloween”.']});
      await G.go('/league/lt-2026-11/event/standings');
      await G.step('lists', 'list', 'past-standings', 'Open a completed league (November 2026) → Doubles event → Standings.',
        'Final table from official results only, with played/won/lost/games/points.', {expect: ['Standings', 'POINTS'],
          mcp: async () => ({counted: (await G.independent('standings.get', {edition_id: 'lt-2026-11'})).standings.counted_matches})});
      const pastMatches = (await G.independent('editions.get', {edition_id: 'lt-2026-11'})).edition.matches;
      const matchCounts = {all: pastMatches.length, r2: pastMatches.filter(m => m.round_id === 'r2').length, scheduled: pastMatches.filter(m => m.status === 'scheduled').length};
      await P.locator('.event-tabs a', {hasText: 'Matches'}).click();
      await G.settle();
      await G.step('lists', 'list', 'past-matches', 'Click the Matches tab of the same league (the page measured in the layout comparison).',
        'All six matches of the November 2026 league with scores in home/away order and their status; Round and Status filters above.',
        {expect: ['Displaying 1 - 6 of 6 matches', 'Round 1', 'Round 3', 'Final'], mcp: async () => matchCounts});
      assert.equal(matchCounts.all, 6);
      await P.selectOption('select[name="round"]', 'r2');
      await P.getByRole('button', {name: 'Apply'}).click();
      await G.settle();
      await G.step('lists', 'filter', 'matches-round', 'Choose Round "Round 2" and click "Apply".', 'Only the two round 2 matches; the URL carries ?round=r2 and the filter keeps its choice.',
        {expect: ['Displaying 1 - ' + matchCounts.r2 + ' of ' + matchCounts.r2 + ' matches', 'Round 2'], mcp: async () => matchCounts});
      assert.ok(P.url().endsWith('/event/matches?round=r2'), P.url());
      assert.equal(await P.locator('.set-card').count(), matchCounts.r2);
      assert.deepEqual([...new Set(await P.locator('.set-card .set-label strong').allInnerTexts())], ['Round 2']);
      await P.selectOption('select[name="round"]', '');
      await P.selectOption('select[name="status"]', 'scheduled');
      await P.getByRole('button', {name: 'Apply'}).click();
      await G.settle();
      await G.step('lists', 'empty', 'matches-filter-empty', 'Choose "All rounds" and Status "Scheduled" (none in a completed league), click "Apply".',
        'Empty state: no matches with these filters, with a link to show all matches.', {expect: ['No matches with these filters.', 'Show all matches'], mcp: async () => matchCounts});
      assert.equal(matchCounts.scheduled, 0);
      await G.click('link', 'Show all matches');
      assert.ok((await P.evaluate(() => document.body.innerText)).includes('Displaying 1 - 6 of 6 matches'), '"Show all matches" lists all six again');
      const noticeTotal = (await G.independent('notices.list', {limit: 1})).total;
      await G.go('/notices');
      await G.step('lists', 'list', 'notices-page-1', 'Open Notifications.', 'All ' + noticeTotal + ' notifications (the count Inez reads over MCP), newest first, 10 per page, grouped by day; page links.',
        {expect: ['Displaying 1 - 10 of ' + noticeTotal], mcp: async () => ({total: (await G.independent('notices.list', {limit: 1})).total})});
      await G.click('link', 'Next page');
      await G.step('lists', 'list', 'notices-page-2', 'Click the next-page arrow.', '"Displaying 11 - 20 of ' + noticeTotal + '"; the URL carries ?page=2.', {expect: ['Displaying 11 - 20 of ' + noticeTotal]});
      await P.selectOption('select[name="league"]', 'lt-2026-03');
      await P.selectOption('select[name="kind"]', 'dispute_opened');
      await P.getByRole('button', {name: 'Apply'}).click();
      await G.settle();
      const disputes = (await G.independent('notices.list', {edition_id: 'lt-2026-03', kind: 'dispute_opened', limit: 1})).total;
      await G.step('lists', 'filter', 'notices-filter', 'Choose League "March 2026" and Kind "Dispute opened", click "Apply".',
        disputes ? 'Only the March 2026 dispute notifications.' : 'Empty state: no notifications match these filters, with a link to show all.',
        {expect: disputes ? ['Displaying 1 - ' + Math.min(10, disputes) + ' of ' + disputes] : ['No notifications match these filters.'], mcp: async () => ({total: disputes})});
      await G.go('/history');
      await G.step('lists', 'list', 'history-latest', 'Open History.', 'History opens on the latest month with records (December 2026), newest first, 20 per page.',
        {expect: ['records in December 2026'], mcp: async () => ({total: (await G.independent('history.list', {month: '2026-12', limit: 1})).total})});
      await P.selectOption('select[name="month"]', '2025-03');
      await P.selectOption('select[name="kind"]', 'match_result');
      await P.getByRole('button', {name: 'Apply'}).click();
      await G.settle();
      const results = (await G.independent('history.list', {month: '2025-03', kind: 'match_result', limit: 1})).total;
      await G.step('lists', 'filter', 'history-filter', 'Choose March 2025 and "Result", click "Apply".', 'Only the March 2025 results, with team names and scores in home–away order.',
        {expect: [results + ' record' + (results === 1 ? '' : 's') + ' in March 2025'], mcp: async () => ({total: results})});
      await P.selectOption('select[name="month"]', '2026-11');
      await P.selectOption('select[name="kind"]', 'public_event');
      await P.getByRole('button', {name: 'Apply'}).click();
      await G.settle();
      const publicRows = (await G.independent('history.list', {month: '2026-11', kind: 'public_event', limit: 200})).records;
      // The page lists newest first, so its first row is the month's latest public fact.
      const newest = publicRows[publicRows.length - 1].summary;
      const newestText = [newest.name, newest.city || newest.country, newest.format, newest.field_size + ' ' + newest.field_unit].join(' · ');
      await G.step('lists', 'filter', 'history-public-event', 'Choose November 2026 and "Public event", click "Apply".',
        `Real tournaments of November 2026 from the public sources (${publicRows.length} records, newest first), each with a link to its results page; ` +
          'the month includes the World Othello Federation\'s Singapore Othello Master Serie on Nov 15, 2026 (8 players).',
        {expect: [publicRows.length + ' records in November 2026', newestText, 'Results at the source'],
          mcp: async () => ({total: publicRows.length, newest: publicRows[publicRows.length - 1].record_id,
            by_source: publicRows.reduce((acc, r) => ({...acc, [r.provenance.source_id]: (acc[r.provenance.source_id] || 0) + 1}), {})})});
      assert.ok(publicRows.every(r => r.provenance.status === 'real' && ['wof-ratings', 'bpa-wbc'].includes(r.provenance.source_id)), 'every public row is real and from a declared source');
      assert.ok(publicRows.some(r => r.record_id === 'public/wof-7918-2026-11-15'), 'the November 2026 WOF anchor is listed');
    }

    // ===================================================================== routes: reload, back/forward, direct visit; control audit
    const routesD = ['/league/' + N, '/league/' + N + '/teams', '/league/' + N + '/teams?view=draw', '/league/' + N + '/register', '/league/' + N + '/team',
      '/league/' + N + '/checkin', '/league/' + N + '/checkin?round=r2', '/league/' + N + '/event', '/league/' + N + '/event/bracket', '/league/' + N + '/event/standings',
      '/league/' + N + '/event/matches', '/league/' + N + '/event/matches?round=r1', '/league/' + N + '/match/r1', '/notices', '/notices?league=' + N, '/history', '/help', '/no-such-page'];
    const routesG = ['/', '/?when=past', '/?when=past&page=2', '/?when=past&q=March', '/notices?page=3', '/history?month=2025-03', '/league/lt-2025-03', '/league/lt-2025-03/event/bracket'];
    const heading = page => page.evaluate(() => document.querySelector('h1')?.innerText || '');
    const checkedLinks = new Map();
    for (const [R, routes] of [[D, routesD], [G, routesG]]) {
      const page = R.page;
      let previous = null;
      for (const route of routes) {
        await R.go(route);
        const first = await heading(page);
        await page.reload();
        await R.settle();
        const reloaded = await heading(page);
        let back = null;
        if (previous) {
          await page.goBack();
          await R.settle();
          back = {url: page.url().replace(R.origin, ''), heading: await heading(page)};
          await page.goForward();
          await R.settle();
        }
        const forward = await heading(page);
        const fresh = await page.context().newPage();
        await fresh.goto(R.origin + route);
        await fresh.waitForFunction(() => document.getElementById('app')?.getAttribute('aria-busy') === 'false');
        const direct = await fresh.evaluate(() => document.querySelector('h1')?.innerText || '');
        await fresh.close();
        const row = {run: R.run, route, heading: first, reload: reloaded === first, back_to_previous: back ? back.url === previous : null,
          forward: forward === first, direct: direct === first};
        assert.ok(first && row.reload && row.forward && row.direct && row.back_to_previous !== false, JSON.stringify(row));
        report.navigation.push(row);
        previous = route;
      }
      for (const route of routes) {
        await R.go(route);
        await seeButtons(page, R.run, 'audit ' + route);
        // Pictures and wording: every picture is a credited photograph that loaded; other slots are letter avatars; no
        // page text or page description presents the shop as a simulation.
        const seen = await page.evaluate(() => ({
          images: [...document.images].map(img => ({src: new URL(img.currentSrc || img.src).pathname, loaded: img.complete && img.naturalWidth > 0})),
          tiles: [...document.querySelectorAll('.tile, .avatar.letter')].map(el => el.textContent.trim()),
          text: document.body.innerText, description: document.querySelector('meta[name="description"]')?.content || ''
        }));
        assert.deepEqual(seen.images.filter(img => !img.loaded), [], route + ': a picture did not load');
        assert.deepEqual(seen.images.filter(img => !img.src.startsWith('/media/photos/')), [], route + ': a picture that is not a credited photograph');
        const wording = /fictional|simulat|demonstration|synthetic|drawn for|made up/i;
        assert.ok(!wording.test(seen.text) && !wording.test(seen.description), route + ': environment wording on the page');
        report.pictures.push({run: R.run, route, photographs: [...new Set(seen.images.map(img => img.src))], letter_tiles: [...new Set(seen.tiles)],
          environment_wording: false});
        const controls = await page.evaluate(() => [...document.querySelectorAll('a[href], button, select, input, textarea, summary')].filter(el => el.offsetParent || el.type === 'hidden').filter(el => el.type !== 'hidden').map(el => {
          const label = (el.getAttribute('aria-label') || el.innerText || el.value || el.placeholder || el.name || el.id || '').trim().replace(/\s+/g, ' ').slice(0, 60);
          const disabled = el.disabled === true;
          const why = disabled ? (el.getAttribute('aria-describedby') && document.getElementById(el.getAttribute('aria-describedby'))?.innerText) || el.title || '' : '';
          return {tag: el.tagName.toLowerCase(), type: el.type || null, label, href: el.getAttribute('href'), disabled, why: why.slice(0, 120)};
        }));
        const internal = [...new Set(controls.filter(c => c.href && c.href.startsWith('/') && !c.href.startsWith('//')).map(c => c.href))];
        const links = [];
        for (const href of internal) {
          const key = R.run + ' ' + href.replace(/#.*$/, '');
          if (!checkedLinks.has(key)) {
            if (/\.\w+$/.test(href.replace(/[?#].*$/, ''))) {
              const res = await page.request.get(R.origin + href);
              checkedLinks.set(key, res.ok() ? '(file ' + res.status() + ')' : '');
            } else {
              const check = await page.context().newPage();
              await check.goto(R.origin + href);
              await check.waitForFunction(() => document.getElementById('app')?.getAttribute('aria-busy') === 'false');
              checkedLinks.set(key, await check.evaluate(() => document.querySelector('h1')?.innerText || ''));
              await check.close();
            }
          }
          const title = checkedLinks.get(key);
          links.push({href, heading: title});
          assert.ok(title && !/^(Page not found|Not found|TableRound is unavailable)$/.test(title), route + ' link ' + href + ' leads nowhere (' + title + ')');
        }
        const unexplained = controls.filter(c => c.disabled && !c.why);
        assert.deepEqual(unexplained, [], route + ': disabled control without a reason');
        report.controls.push({run: R.run, route, total: controls.length, links: links.length, buttons: controls.filter(c => c.tag === 'button').length,
          fields: controls.filter(c => ['input', 'select', 'textarea'].includes(c.tag)).length,
          disabled: controls.filter(c => c.disabled).map(c => ({label: c.label, why: c.why})), external_links: controls.filter(c => c.href && /^https?:/.test(c.href)).map(c => c.href)});
      }
    }

    // Button ledger: every enabled button seen in a step or on an audited route was clicked at least once.
    report.buttons = [...new Set([...buttonsSeen.keys(), ...buttonsClicked.keys()])].sort().map(key => {
      const seen = buttonsSeen.get(key), clicked = buttonsClicked.get(key);
      const [route, label] = seen ? [seen.route, seen.label] : key.split(' · ');
      return {route, label, first_seen: seen ? seen.first_seen : null, seen: seen ? seen.seen : 0, enabled_seen: seen ? seen.enabled_seen : 0,
        clicks: clicked ? clicked.clicks : 0, first_clicked: clicked ? clicked.first_clicked : null};
    });
    const unclicked = report.buttons.filter(b => b.enabled_seen > 0 && b.clicks === 0);
    assert.deepEqual(unclicked.map(b => b.route + ' · ' + b.label), [], 'buttons shown but never clicked in the walkthrough');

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
  console.log('TableRound browser walkthrough: ' + report.steps.length + ' steps, ' + report.navigation.length + ' routes, ' +
    report.controls.reduce((sum, row) => sum + row.total, 0) + ' controls audited; ' + (report.buttons || []).length + ' buttons in the ledger, ' +
    (report.buttons || []).filter(b => b.clicks > 0).length + ' clicked; console errors ' + report.console.filter(r => r.type === 'error').length +
    ', failed requests ' + report.failed_requests.length + '; passed ' + report.passed);
}

main().catch(error => { console.error(error); process.exitCode = 1; });
