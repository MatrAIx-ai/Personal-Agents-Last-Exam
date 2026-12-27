'use strict';

// Real-browser walkthrough of the TableRound business pages on the public PALE Web Host (W1-W4).
// Each run starts the Host on a fresh run, loads a fixture through a separate Infra MCP connection, and drives the
// page by clicking its actual controls. Every step is screenshotted; after each GUI write a separate Agent MCP
// connection reads the same run back (version, receipt, state). Desk and other captains act only through Infra
// events. The run also records every console message, page error and failed request; checks reload, back/forward
// and a direct visit for every route; audits every control (internal links lead to a real page, disabled
// controls say why); and keeps a button ledger: every enabled button visible in a step screenshot or on an
// audited route (keyed by route pattern and label) must have been clicked at least once during the walkthrough.
// Interaction checks: registration steps open only in order (no Edit on a step not reached, the captain cannot be her
// own partner, step 2 says why it cannot go on); dialogs open with focus on their heading, Enter there does nothing,
// Tab/Shift+Tab move between Cancel and the confirm button, Escape returns focus to the opener; after a version
// conflict the old review cannot be confirmed again and the page says why (an expired offer, a seat taken); dialogs and
// refusals show names, never handles or event IDs; an unknown round and a badly encoded path show Not found.
// Results: in every finished league the sidebar's 1st place, the Past leagues badge and rank 1 of the Standings tab are
// rank 1 of standings.get; once check-in has closed the check-in page no longer says a player can still check in, and it
// and the match page say the same thing: who did not check in and that the match was not played, or that it went ahead.
// Outside changes under typed input (runs I1-I3, D): a move of the shop clock alone redraws nothing that does not depend
// on it; when it closes entry or releases a seat the page shows that by itself within two polls, keeps what was typed
// (focus and cursor too), and its bar names the new shop time and what changed, never the desk or a captain; a change
// recorded at the same shop time is "a change was recorded"; nothing is redrawn under an open review or in a hidden tab.
// League status: every finished league reads "Completed" on League Home, the Doubles overview and Past leagues; a locked
// field before Round 1 is "Field locked", a league with a result outstanding "In progress". Score receipts on My team
// name both teams in home/away order and the status when sent, checked against MCP in every finished league.
// Opponent first (runs J and K, the 2026-12-19 review): with Moss's report in and none from Copper the match page offers
// the report form, live and after a reload; the same score makes the result final, a different one a dispute; at every
// step the form is there exactly when match.get says reporting_open and score.preview accepts a report.
// One status per match (runs F and J to M, the 2026-12-20 review): the Matches tab, the Bracket, the summary under the
// Bracket and the Standings, and the match page word each match alike, as editions.get has it: "Awaiting your report"
// or "Awaiting opponent" in the captain's own match, "1 of 2 reports in" in a match between other teams.
// League and event pictures (the 2026-12-22 review): on the first pages of run A and on every audited route, each slot
// where start.gg shows a tournament's or event's picture (league cards, profile, Doubles event card and summary, entry
// summary, side panel, rail) holds a credited photograph that loaded and is shown cropped to its size
// (gui-evidence.cjs pictureSlots); every league card of the current and past lists shows the same photograph as that
// league's League Home, Doubles overview and Register pages.
// Withdrawing (runs O to Q, the 2026-12-25 review): My team offers "Withdraw from league" once while entry is open and
// the team holds a seat, confirmed or held for reconfirmation, exactly when entry.preview (read over MCP) allows it;
// cancelling changes nothing, the seat, the pair and an open invitation are released, and neither the reconfirmation
// deadline nor entry close can be passed by a review opened before it.
// Same-time history, cancelled and two-team leagues (runs R to T, the 2026-12-26 review): records of one shop time read
// newest first as they happened, also across pages, as history.list has them; every page of a league cancelled at the
// lock says so and none still presents the entry, a seat or a match as valid; with two teams Rounds 2 and 3 say on the
// check-in and the match page that there is no match and why, apart from a bye and from a team outside the field.
// Cancelled without an answer (runs U and V, the 2026-12-27 review): with the connection cut, "Withdraw team" and "Confirm
// registration" get no answer; after Cancel or Escape the page sends nothing more, says that the outcome is not known,
// and once the connection is back, with nothing pressed, says whether the action was recorded, as MCP has it. Every
// action, both ways to lose the answer and the edge cases are in tests/lost-answer.cjs.
// Usage: node apps/tableround/tests/browser.cjs [output-dir]   (Playwright with Chromium; see evidence/README.md)

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const {appRoot, repo, runtime, sha, packageDigest, revision, scenarioSeed, historySeed, creditedPhotos, pictureSlots} = require('./gui-evidence.cjs');
const {chromium} = require(require.resolve('playwright', {paths: [repo, process.cwd()]}));
const {start} = require(path.join(runtime, 'web/server.cjs'));
const {Client} = require(path.join(runtime, 'client.cjs'));
const E = require('../examples/lib/events.cjs');
const {ev} = require('../examples/lib/session.cjs');

const dir = path.resolve(process.argv[2] || path.join(appRoot, 'evidence/browser'));
const registry = path.join(appRoot, 'registry.json');
const viewport = {width: 1280, height: 900};
const N = 'lantern-nov';
// Words that tell a captain a player can still check in: wrong once the window has closed.
const STILL_OPEN = /is not ready yet|still to check in|\bNot yet\b/;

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
    runs: [], steps: [], infra: [], navigation: [], controls: [], pictures: [], league_pictures: [], buttons: [], host_checks: [], console: [], failed_requests: [], aborted_on_navigation: [],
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

    // `holdTimers`: install Playwright's clock in the page (time still flows), so a step can hold the page's timers
    // while it clicks within the four seconds before the page's own refresh, as a quick captain would.
    async function open(run, seed, account, {holdTimers = false} = {}) {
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
      if (holdTimers) await context.clock.install();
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
      // Two of the page's four-second polls, with no click: what the captain sees after an outside change if they do nothing.
      const idle = async () => { await page.waitForTimeout(9000); await settle(); };
      // The change bar's words, and the main region's text.
      const bar = async () => (await page.locator('.changed-bar').count()) ? (await page.locator('.changed-bar').innerText()).trim() : null;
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
      return {run, host, page, origin, infra, agent, snapshot, independent, event, advance, settle, go, click, side, dialog, button, confirmDialog, cancelDialog, waitFor, idle, bar, step};
    }

    // Pictures and wording of the page now: every picture is a credited photograph that loaded; each league and event
    // picture slot the page must have holds one, shown cropped to its size (gui-evidence.cjs pictureSlots); people,
    // teams and the organizer keep their letter avatars; no page text or page description presents the shop as a
    // simulation. Recorded under "Pictures and wording".
    const credited = creditedPhotos();
    const auditPictures = async (R, route) => {
      const seen = await R.page.evaluate(() => ({
        images: [...document.images].map(img => ({src: new URL(img.currentSrc || img.src).pathname, loaded: img.complete && img.naturalWidth > 0})),
        text: document.body.innerText, description: document.querySelector('meta[name="description"]')?.content || ''
      }));
      const slots = await R.page.evaluate(pictureSlots, {credited});
      assert.deepEqual(seen.images.filter(img => !img.loaded), [], route + ': a picture did not load');
      assert.deepEqual(seen.images.filter(img => !credited.includes(img.src)), [], route + ': a picture that is not a credited photograph');
      assert.deepEqual(slots.problems, [], route + ': league and event pictures');
      const wording = /fictional|simulat|demonstration|synthetic|drawn for|made up/i;
      assert.ok(!wording.test(seen.text) && !wording.test(seen.description), route + ': environment wording on the page');
      const row = {run: R.run, route, photographs: [...new Set(seen.images.map(img => img.src))],
        picture_slots: slots.slots.map(s => ({slot: s.slot, photo: s.src.replace('/media/photos/', ''), shown: s.shown.join('x'), natural: s.natural.join('x'), fit: s.fit})),
        letter_avatars: [...new Set(slots.letters)], environment_wording: false};
      report.pictures.push(row);
      return row;
    };

    const teamOf = async R => (await R.independent('team.get', {edition_id: N})).team;
    const brief = t => ({standing: t.standing, seat: t.seat_entry && t.seat_entry.seat, roster: t.seat_entry && [t.seat_entry.roster_revision, t.seat_entry.players],
      waitlist: t.waitlist && t.waitlist.position, receipts: t.receipts.map(r => r.receipt_id)});

    // The league-wide pages as they show now: each card of the Matches tab ("Copper v Moss": its badge and its link), each
    // cell of the Bracket by row and column, and the summary under the Bracket and the Standings.
    const cardsOf = P => P.locator('.set-card').evaluateAll(els => Object.fromEntries(els.map(el => [
      [...el.querySelectorAll('.set-line .team-cell > span:not(.avatar)')].map(x => x.innerText.trim()).join(' v '),
      [el.querySelector('.badge').innerText.trim(), el.querySelector('.set-status a')?.innerText.trim() || null]])));
    const cellsOf = P => P.locator('.rr-grid').evaluate(grid => {
      const rows = [...grid.querySelectorAll('tbody tr')], name = tr => tr.querySelector('th').innerText.replace(/^\d+\s*/, '').trim();
      return Object.fromEntries(rows.flatMap((tr, i) => rows.map((other, j) => [name(tr) + ' v ' + name(other), tr.querySelectorAll('td')[j].innerText.trim()]).filter((_, j) => j !== i)));
    });
    const summaryOf = async P => ((await P.locator('p.note', {hasText: 'Not counted yet'}).allInnerTexts())[0] || '').replace(/^Not counted yet: |\. Only official results count.*$/g, '');
    const eventTab = async (R, name) => {
      if (!await R.page.locator('.event-tabs').count()) await R.side('Doubles event');
      await R.page.locator('.event-tabs a', {hasText: name}).click();
      await R.settle();
    };
    // The words a captain must read for a match, written out here from editions.get's status and own_reported.
    const wording = m => m.status !== 'pending' ? {scheduled: 'Scheduled', open: 'Reporting open', disputed: 'Disputed', final: 'Final', unplayed: 'Not played'}[m.status]
      : m.own_reported === null ? '1 of 2 reports in' : m.own_reported ? 'Awaiting opponent' : 'Awaiting your report';
    // Every league-wide page and the page of each of Copper's matches, reached by clicking and again after a reload or a
    // direct visit: all word each match as editions.get (read over MCP) has it, and `summary` is the summary's sentence.
    // "Report score" is offered exactly where Copper's report is missing. Returns what was seen, for the step's record.
    const oneStatus = async (R, summary) => {
      const P = R.page, g = await R.independent('editions.get', {edition_id: N});
      const name = id => g.names.teams[id], matches = g.edition.matches;
      const own = m => [m.home_team, m.away_team].includes('copper');
      const label = m => name(m.home_team) + ' v ' + name(m.away_team);
      for (const m of matches) assert.equal(m.own_reported === null, !own(m), label(m) + ': own_reported only for the captain\'s own match');
      const cards = Object.fromEntries(matches.map(m => [label(m), [wording(m), !own(m) ? null : wording(m) === 'Reporting open' || wording(m) === 'Awaiting your report' ? 'Report score' : 'Match details']]));
      const cells = {};
      for (const m of matches) {
        cells[label(m)] = m.result ? m.result.join(' - ') : wording(m);
        cells[name(m.away_team) + ' v ' + name(m.home_team)] = m.result ? [...m.result].reverse().join(' - ') : wording(m);
      }
      for (const again of [false, true]) {
        const how = again ? ' after a reload' : '';
        const open = async tab => { if (!again) return eventTab(R, tab); await R.go('/league/' + N + '/event/' + tab.toLowerCase()); await P.reload(); await R.settle(); };
        await open('Matches');
        assert.deepEqual(await cardsOf(P), cards, 'Matches tab' + how);
        await open('Bracket');
        const grid = await cellsOf(P);
        assert.deepEqual(Object.fromEntries(Object.entries(grid).filter(([k]) => k in cells)), cells, 'Bracket' + how);
        assert.ok(Object.entries(grid).every(([k, v]) => k in cells || v === '—'), 'Bracket: only byes besides the matches' + how);
        assert.equal(await summaryOf(P), summary, 'Bracket summary' + how);
        await open('Standings');
        assert.equal(await summaryOf(P), summary, 'Standings summary' + how);
      }
      const pages = {};
      for (const m of matches.filter(own)) {
        await R.go('/league/' + N + '/match/' + m.round_id);
        pages[label(m)] = (await P.locator('h1.page-title + p').innerText()).split(' · ').pop();
        assert.equal(pages[label(m)], wording(m), 'the match page of ' + label(m));
      }
      return {editions_get: matches.map(m => [m.round_id, label(m), m.status, m.own_reported]), matches_tab: cards, bracket: cells, summary, match_pages: pages};
    };

    // ===================================================================== run A: last seat (W1)
    {
      const A = await open('tableround-w1-last-seat', scenarioSeed('last-seat'), 'tr-inez (Inez, captain of Copper)');
      const P = A.page;
      await A.settle();
      await A.step('W1', 'start', 'leagues', 'Open the access link printed by the Host (last-seat fixture, shop time Wed Nov 4 7:30 AM).',
        'Find a league: the November league card with its photograph, "Upcoming • Nov 7th, 2026", 3 of 4 seats taken and the Registration Open tag.',
        {expect: ['Lantern Table Doubles League, November 2026', 'Upcoming • Nov 7th, 2026', '3 of 4 seats taken', 'Registration Open']});
      await auditPictures(A, '/');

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
        'League home laid out like a start.gg tournament page: banner photo, the league\'s picture and title, dates and address, Register Now in the sidebar, entry close, rounds, check-in, events (the Doubles event with its picture), teams, location, admins and rules.',
        {expect: ['Register Now', 'Entry closes:', 'Friday, November 6th 2026 at 6:00 PM PST', 'Rules']});
      // Teams and the organizer keep their letter avatars (Fern, Oak, Ember; the desk "L"); the league's pictures are photographs.
      assert.deepEqual((await auditPictures(A, '/league/' + N)).letter_avatars, ['F', 'O', 'E', 'L']);
      await A.side('Doubles event');
      await A.step('W1', 'start', 'event-overview', 'Click "Doubles event" in the sidebar.',
        'Event overview: summary with Register Now and "Registration closes", the round-robin bracket (not started) with the three round dates and check-in windows, and the teams table.',
        {expect: ['Registration closes Fri, Nov 6, 6:00 PM PST', 'Round robin', 'Not Started', 'Check-in 1:30 PM–2:00 PM']});
      await auditPictures(A, '/league/' + N + '/event');
      await A.side('Teams');
      await A.step('W1', 'start', 'teams', 'Click "Teams" in the sidebar.', 'Seats table: Fern, Oak and Ember confirmed, seat 4 open, nobody on the waitlist.',
        {expect: ['Displaying 1 - 4 of 4 seats', 'nobody on the waitlist', 'Open seat']});
      await A.click('link', 'Register Now');
      await A.step('W1', 'start', 'register', 'Click "Register Now" in the sidebar.',
        'Registration laid out like start.gg\'s register page (no frame): back link, three steps (Team & partner, Schedule, Review & register) and the entry card with 1 of 4 seats left.',
        {expect: ['Register for Lantern Table Doubles League, November 2026', '1. Team & partner', 'SEATS LEFT', '1 of 4']});
      await auditPictures(A, '/league/' + N + '/register');
      // Steps not reached yet have no Edit button: they cannot be opened before step 1 is complete.
      const editButtons = async title => P.locator('.step', {hasText: title}).getByRole('button').count();
      assert.deepEqual([await editButtons('2. Schedule'), await editButtons('3. Review & register')], [0, 0], 'no Edit on a step not reached');
      await P.getByRole('button', {name: 'Continue'}).click();
      await A.step('W1', 'invalid', 'register-empty', 'Click "Continue" without a partner handle (steps 2 and 3 show no Edit button: they are not reached yet).',
        'The form asks for the partner\'s member handle; step 1 stays open; nothing is sent.',
        {expect: ['Enter your partner\'s member handle']});
      assert.equal(await P.locator('.step.open', {hasText: '1. Team & partner'}).count(), 1);
      // The captain cannot name herself as partner, however the handle is typed.
      await P.fill('#partner', ' Inez ');
      await P.getByRole('button', {name: 'Check member'}).click();
      await A.waitFor('That is your own handle');
      await P.getByRole('button', {name: 'Continue'}).click();
      await A.settle();
      await A.step('W1', 'invalid', 'register-self', 'Type " Inez " (her own handle, with spaces and a capital), click "Check member", then "Continue".',
        'Step 1 refuses at once: that is your own handle, enter your partner\'s. "Continue" keeps step 1 open; step 2 still has no Edit button; nothing is sent.',
        {expect: ['That is your own handle.', 'enter your partner\'s member handle']});
      assert.equal(await P.locator('.step.open', {hasText: '1. Team & partner'}).count(), 1);
      assert.equal(await editButtons('2. Schedule'), 0);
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
      await P.locator('.step.open', {hasText: '2. Schedule'}).waitFor();
      await P.getByRole('button', {name: 'Continue'}).click();
      await A.step('W1', 'invalid', 'register-schedule-required', 'Type "mei" and click "Continue" (the member check runs), then click "Continue" on step 2 without ticking the box.',
        'Step 2 stays open and says, next to the box, to tick "Both of us can play every round on this schedule"; the box takes focus. Step 1 now shows Edit (it is done); step 3 does not.',
        {expect: ['Tick "Both of us can play every round on this schedule" to continue.']});
      assert.equal(await P.evaluate(() => document.activeElement && document.activeElement.id), 'attest', 'the box takes focus');
      assert.equal(await P.locator('.step.open', {hasText: '2. Schedule'}).count(), 1);
      assert.deepEqual([await editButtons('1. Team & partner'), await editButtons('3. Review & register')], [1, 0]);
      await P.check('#attest');
      assert.equal(await P.locator('#schedule-status .alert').count(), 0, 'ticking the box clears the message');
      await P.getByRole('button', {name: 'Continue'}).click();
      await A.settle();
      await P.getByRole('button', {name: 'Review registration'}).click();
      await A.waitFor('no entry consent on file');
      await A.step('W1', 'refused', 'register-no-consent', 'Tick the box, click "Continue", then "Review registration".',
        'The preview refuses: the shop has no entry consent on file for Inez and Mei. No dialog opens and nothing is written.',
        {expect: ['Not possible right now', 'no entry consent on file for this pair'], mcp: async () => brief(await teamOf(A))});
      // Edit on a step already done reopens it with what was entered; the steps after it close until it is done again.
      await P.locator('.step', {hasText: '2. Schedule'}).getByRole('button', {name: 'Edit'}).click();
      await A.settle();
      assert.equal(await P.locator('.step.open', {hasText: '2. Schedule'}).count(), 1);
      assert.equal(await P.isChecked('#attest'), true, 'Edit keeps the tick');
      assert.equal(await editButtons('3. Review & register'), 0);
      await P.getByRole('button', {name: 'Continue'}).click();
      await P.locator('.step.open', {hasText: '3. Review & register'}).waitFor();
      await P.locator('.step', {hasText: '1. Team & partner'}).getByRole('button', {name: 'Edit'}).click();
      await A.settle();
      await P.fill('#partner', 'bo');
      await P.getByRole('button', {name: 'Continue'}).click();
      await P.locator('.step.open', {hasText: '2. Schedule'}).waitFor();
      assert.equal(await P.isChecked('#attest'), false, 'a new partner clears the schedule tick given for the old pair');
      await P.check('#attest');
      await P.getByRole('button', {name: 'Continue'}).click();
      await P.locator('.step.open', {hasText: '3. Review & register'}).waitFor();
      await P.getByRole('button', {name: 'Review registration'}).click();
      await A.dialog().waitFor();
      const focused = () => P.evaluate(() => document.activeElement && (document.activeElement.id || document.activeElement.innerText.trim()));
      await A.step('W1', 'review', 'register-review', 'Click "Edit" on step 1, change the partner to "bo", "Continue", tick the box again (a new partner clears it), "Continue", click "Review registration".',
        'Review dialog from entry.preview: team, players Inez & Bo, seat 4 of 4 confirmed on registration, the three round times. Focus is on the dialog heading, not on the confirm button.',
        {expect: ['Register Copper?', 'Inez & Bo', 'Seat 4 of 4', 'Confirm registration']});
      assert.equal(await focused(), 'dialog-title', 'the dialog opens with focus on its heading');
      await P.keyboard.press('Enter');
      await P.waitForTimeout(400);
      assert.equal(await A.dialog().count(), 1, 'Enter on the heading does not confirm');
      await P.keyboard.press('Tab');
      assert.equal(await focused(), 'Cancel');
      await P.keyboard.press('Tab');
      assert.equal(await focused(), 'Confirm registration');
      await P.keyboard.press('Shift+Tab');
      assert.equal(await focused(), 'Cancel');
      await P.keyboard.press('Escape');
      await P.waitForFunction(() => !document.querySelector('dialog[open]'));
      await A.step('W1', 'cancelled', 'register-escape', 'Press Enter (nothing happens: focus is on the heading), Tab to "Cancel", Tab to "Confirm registration", Shift+Tab back to "Cancel", then press Escape.',
        'The dialog closes and focus returns to "Review registration", the button that opened it. Nothing was written (MCP: Copper not entered, no receipt).',
        {expect: ['3. Review & register'], mcp: async () => ({...brief(await teamOf(A)), focus: await focused()})});
      assert.deepEqual([report.steps.at(-1).mcp.standing, report.steps.at(-1).mcp.focus], ['not_entered', 'review-entry']);
      await P.getByRole('button', {name: 'Review registration'}).click();
      await A.dialog().waitFor();
      await A.cancelDialog();
      await A.step('W1', 'cancelled', 'register-cancel', 'Open the review again and click "Cancel" in the dialog.',
        'The dialog closes and focus is back on "Review registration"; nothing was written (MCP: Copper still not entered, no receipt).',
        {expect: ['3. Review & register'], mcp: async () => ({...brief(await teamOf(A)), focus: await focused()})});
      assert.deepEqual([report.steps.at(-1).mcp.standing, report.steps.at(-1).mcp.focus], ['not_entered', 'review-entry']);
      await P.getByRole('button', {name: 'Review registration'}).click();
      await A.dialog().waitFor();
      await P.keyboard.press('Tab');
      await P.keyboard.press('Tab');
      assert.equal(await focused(), 'Confirm registration');
      await P.keyboard.press('Enter');
      await P.waitForFunction(() => !document.querySelector('dialog[open]'));
      await A.settle();
      await A.step('W1', 'confirmation', 'registered', 'Click "Review registration" again, press Tab twice to reach "Confirm registration" and press Enter.',
        'My team: "Copper holds seat 4." with the receipt reference; the status card, roster and receipts. MCP (separate Agent connection) reads seat 4, Inez & Bo, the same receipt.',
        {expect: ['Copper holds seat 4.', 'Receipt COPPER-ENTRY-01'], mcp: async () => brief(await teamOf(A))});
      assert.deepEqual([report.steps.at(-1).mcp.standing, report.steps.at(-1).mcp.seat], ['seated', 4]);
      await P.getByRole('button', {name: 'Withdraw from league'}).click();
      await A.dialog().waitFor();
      await A.step('W1', 'review', 'withdraw-review', 'Click "Withdraw from league".', 'Review: seat 4 is released, Inez & Bo (display names, not handles) are free to enter elsewhere; re-entering goes to the end of the line.',
        {expect: ['Withdraw Copper from Lantern Table Doubles League, November 2026?', 'Seat 4 is released', 'Inez & Bo are free to enter elsewhere']});
      assert.ok(!/\binez\b/.test(await A.dialog().innerText()), 'no handle in the dialog');
      await P.keyboard.press('Escape');
      await P.waitForFunction(() => !document.querySelector('dialog[open]'));
      assert.equal(await focused(), 'Withdraw from league', 'Escape returns focus to the button that opened the dialog');
      await P.getByRole('button', {name: 'Withdraw from league'}).click();
      await A.dialog().waitFor();
      await A.confirmDialog('Withdraw team');
      await A.step('W1', 'confirmation', 'withdrawn', 'Press Escape (focus returns to "Withdraw from league"), click it again, then "Withdraw team".',
        'Copper withdrew from seat 4; the status card says when, with "Register again". MCP: withdrawn.',
        {expect: ['Copper withdrew from seat 4.', 'Withdrew', 'Wed, Nov 4, 7:30 AM PST', 'Register again'], mcp: async () => brief(await teamOf(A))});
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
      const confirms = [];
      const countConfirm = request => { if (request.url().endsWith('/api/call') && /"tableround\.entry\.confirm"/.test(request.postData() || '')) confirms.push(request.url()); };
      P.on('request', countConfirm);
      await A.dialog().getByRole('button', {name: 'Confirm registration', exact: true}).click();
      await A.dialog().getByText('Nothing was saved', {exact: true}).waitFor();
      const staleConfirm = A.dialog().getByRole('button', {name: 'Confirm registration', exact: true});
      assert.equal(await staleConfirm.isDisabled(), true, 'the out-of-date review cannot be confirmed again');
      await P.waitForTimeout(200);
      const focusAfterConflict = await focused();
      await staleConfirm.click({force: true});
      await P.waitForTimeout(400);
      P.off('request', countConfirm);
      await A.step('W1', 'conflict', 'register-stale', 'Register again with Bo and open the review; meanwhile Infra applies moss-tries-last-seat (Moss registers at 8:00 AM); click "Confirm registration", then click it again.',
        'Refused as stale and explained: something changed since the review opened, all seats are taken; nothing was saved. "Confirm registration" stays disabled, so the second click sends nothing (one confirm request in all); "Refresh and review again" has focus. MCP: seat 4 belongs to Moss, Copper has no seat.',
        {expect: ['Nothing was saved', 'Something changed in the league since you opened this review.', 'All seats are taken.', 'Refresh and review again'],
          mcp: async () => ({seats: (await A.independent('editions.get', {edition_id: N})).edition.seats.map(s => [s.seat, s.status, s.team_id]), copper: brief(await teamOf(A)),
            confirm_requests: confirms.length, confirm_disabled: await staleConfirm.isDisabled(), focus: focusAfterConflict})});
      assert.deepEqual([report.steps.at(-1).mcp.confirm_requests, report.steps.at(-1).mcp.confirm_disabled, report.steps.at(-1).mcp.focus], [1, true, 'Refresh and review again']);
      await A.dialog().getByRole('button', {name: 'Refresh and review again'}).click();
      await A.settle();
      await A.step('W1', 'full', 'register-full', 'Click "Refresh and review again".', 'The field is full: step 3 becomes "Join the waitlist" (number 1); the entry card shows the waitlist; focus is back on the review button.',
        {expect: ['All 4 seats are taken.', 'Join the waitlist', 'You would be number 1']});
      assert.equal(await focused(), 'review-entry');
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
      const leftCard = async () => (await P.locator('.status-card').innerText()).replace(/\s+/g, ' ');
      await A.step('W1', 'confirmation', 'left-waitlist', 'Click "Leave waitlist", then "Leave waitlist" in the dialog (8:00 AM; the team had withdrawn from its seat at 7:30 AM).',
        'The status card says Copper left the waitlist, at 8:00 AM, not that it withdrew from the league at 7:30; receipts list every action newest first. MCP: standing waitlist_left; the waitlist entry ended "left" at 8:00 AM, after the 7:30 seat withdrawal.',
        {expect: ['Copper left the waitlist.', 'Left the waitlist', 'Copper gave up its waitlist place', 'Wed, Nov 4, 8:00 AM PST'],
          mcp: async () => { const t = await teamOf(A); return {...brief(t), waitlist_history: t.waitlist_history.map(q => [q.status, q.joined_at, q.ended_at]), entries: t.entries.map(e => [e.status, e.ended_at])}; }});
      assert.ok(!(await leftCard()).includes('withdrew from'), 'the status card does not repeat the earlier withdrawal');
      const lastQueue = report.steps.at(-1).mcp.waitlist_history.at(-1);
      assert.deepEqual([report.steps.at(-1).mcp.standing, lastQueue[0], lastQueue[2]], ['waitlist_left', 'left', '2026-11-04T08:00:00-08:00'], 'GUI and MCP agree');
      const before = await leftCard();
      await P.reload();
      await A.settle();
      assert.equal(await leftCard(), before, 'a reload shows the same status card');
      await A.click('link', 'Notices for this league');
      await A.step('W1', 'outcome', 'notices', 'Click "Notices for this league".', 'Notifications for the November league, newest first, grouped by day, each with a link to the page to act on.',
        {expect: ['Notifications', 'WED, NOV 4, 2026'], mcp: async () => ({total: (await A.independent('notices.list', {edition_id: N, limit: 1})).total})});
      await A.go('/league/' + N + '/match/r9');
      await A.step('W1', 'not-found', 'match-unknown-round-open', 'Open /league/lantern-nov/match/r9 before the field locks (the league has rounds 1 to 3).',
        'Not found, as for an unknown league: not "Matches are published when the field locks".', {expect: ['Not found', 'This league or match does not exist at Lantern Table.']});
      assert.ok(!(await P.evaluate(() => document.body.innerText)).includes('Round 9'), 'no page for a round that does not exist');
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

    // ===================================================================== run C0: the clock moves, the offer is still open (W1)
    // A version conflict that is not an expiry must not be reported as one: the page previews again, finds the offer still
    // open and asks for a fresh review; accepting one second before the exclusive deadline works.
    {
      const C = await open('tableround-w1-offer-before-deadline', scenarioSeed('queue-lark-first'), 'tr-claire (Claire, captain of Lark)');
      const P = C.page;
      await C.event(E.oakWithdraws);
      await C.event(E.qAm);
      await C.advance('2026-11-04T20:58:00-08:00');
      await C.go('/league/' + N + '/team');
      await P.getByRole('button', {name: 'Accept seat 2'}).click();
      await C.dialog().waitFor();
      await C.advance('2026-11-04T20:59:59-08:00');
      await C.dialog().getByRole('button', {name: 'Accept seat', exact: true}).click();
      await C.dialog().getByText('Nothing was saved', {exact: true}).waitFor();
      await C.step('W1', 'conflict', 'offer-clock-moved', 'Seat 2 is offered; clock 8:58 PM; open My team and click "Accept seat 2". Infra moves the clock to 8:59:59 PM while the dialog is open; click "Accept seat".',
        'Core\'s version moved, so the old review is refused, but the offer has not expired: the page says that something changed and that the shop time is now 8:59 PM (no one is named as the cause), keeps "Accept seat" disabled and offers "Refresh and review again". MCP: the offer is still open.',
        {expect: ['Nothing was saved', 'Something changed in the league since you opened this review. Shop time is now Wed, Nov 4, 8:59 PM PST.', 'Refresh and review again'],
          mcp: async () => ({standing: (await teamOf(C)).standing, offers: (await teamOf(C)).offers.map(o => [o.offer_id, o.status, o.expires_at])})});
      assert.ok(!(await C.dialog().innerText()).includes('expired'), 'not reported as an expiry');
      assert.ok(!/another captain|the desk/.test(await C.dialog().innerText()), 'the clock move is not blamed on anyone');
      assert.equal(await C.dialog().getByRole('button', {name: 'Accept seat', exact: true}).isDisabled(), true);
      assert.equal(report.steps.at(-1).mcp.offers[0][1], 'open');
      await C.dialog().getByRole('button', {name: 'Refresh and review again'}).click();
      await C.settle();
      await P.getByRole('button', {name: 'Accept seat 2'}).click();
      await C.dialog().waitFor();
      await C.confirmDialog('Accept seat');
      await C.step('W1', 'confirmation', 'offer-accepted-last-second', 'Click "Refresh and review again", "Accept seat 2" and "Accept seat" (still 8:59:59 PM, one second before the deadline).',
        'Lark holds seat 2. MCP: seated on seat 2, the offer accepted.', {expect: ['Lark holds seat 2.'], mcp: async () => brief(await teamOf(C))});
      assert.deepEqual([report.steps.at(-1).mcp.standing, report.steps.at(-1).mcp.seat], ['seated', 2]);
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
      await C.dialog().getByText('Offer expired', {exact: true}).waitFor();
      await C.step('W1', 'expired', 'expiry-refused', 'Infra advances the clock to 9:00 PM (the exclusive deadline) while the dialog is open; click "Accept seat".',
        'Refused, and the page says why: the offer expired at 9:00 PM, before it was accepted (not that another captain or the desk acted); nothing was saved; "Accept seat" stays disabled. MCP: offer expired, Lark not seated.',
        {expect: ['Offer expired', 'The hold on seat 2 ended at Wed, Nov 4, 9:00 PM PST, before you accepted. Nothing was saved', 'Close and refresh'],
          mcp: async () => ({...brief(await teamOf(C)), offers: (await teamOf(C)).offers.map(o => [o.offer_id, o.status])})});
      assert.ok(!(await C.dialog().innerText()).includes('another captain'), 'the expiry is not blamed on another captain or the desk');
      assert.equal(await C.dialog().getByRole('button', {name: 'Accept seat', exact: true}).isDisabled(), true);
      assert.deepEqual([report.steps.at(-1).mcp.standing, report.steps.at(-1).mcp.offers[0][1]], ['waitlist_expired', 'expired']);
      await C.dialog().getByRole('button', {name: 'Close and refresh'}).click();
      await C.settle();
      const card = (await P.locator('.status-card').innerText()).replace(/\s+/g, ' ');
      await C.step('W1', 'expired', 'expiry-after', 'Click "Close and refresh".',
        'The status card says once that the offer expired ("Offer expired" badge, then "Lark did not accept seat 2 before its deadline" with the deadline); the seat offers table reads Expired; no accept button. MCP: offer expired.',
        {expect: ['Offer expired', 'Lark did not accept seat 2 before its deadline', 'Accept by', 'Expired'], mcp: async () => ({standing: (await teamOf(C)).standing, offers: (await teamOf(C)).offers.map(o => [o.offer_id, o.status])})});
      assert.equal(card.split('Offer expired').length - 1, 1, '"Offer expired" appears once in the status card: ' + card);
      assert.equal(await P.getByRole('button', {name: 'Accept seat 2'}).count(), 0);
    }

    // ===================================================================== run C2: the field fills before the review; TableRound unreachable (W1)
    {
      const R = await open('tableround-w1-field-full', scenarioSeed('last-seat'), 'tr-inez (Inez, captain of Copper)', {holdTimers: true});
      const P = R.page;
      await R.go('/league/' + N + '/register');
      await P.fill('#partner', 'bo');
      await P.getByRole('button', {name: 'Continue'}).click();
      await R.settle();
      await P.check('#attest');
      await P.getByRole('button', {name: 'Continue'}).click();
      await R.settle();
      await P.locator('.step.open', {hasText: '3. Review & register'}).waitFor();
      // The captain clicks before the page's own four-second refresh has shown the change: the page's timers are held
      // from the change to the click (otherwise the page redraws by itself into "Join the waitlist", see run I2).
      await P.clock.pauseAt(await P.evaluate(() => Date.now() + 1));
      await R.event(E.mossTriesLastSeat);
      await P.getByRole('button', {name: 'Review registration'}).click();
      await R.waitFor('All seats are taken. You can join the waitlist instead.');
      await R.step('W1', 'conflict', 'field-full-refused', 'Register with Bo up to step 3 (1 of 4 seats left); Infra applies moss-tries-last-seat (Moss takes seat 4 at 8:00 AM) and the captain clicks "Review registration" within the four seconds before the page\'s own refresh (the test holds the page\'s timers).',
        'entry.preview refuses: all seats are taken; no dialog opens, nothing is written, and "Refresh the field" is offered (the entry card still shows the field as loaded, 1 of 4, until the refresh). MCP: seat 4 belongs to Moss, Copper not entered.',
        {expect: ['Not possible right now', 'All seats are taken. You can join the waitlist instead.', 'Refresh the field'],
          mcp: async () => ({seats: (await R.independent('editions.get', {edition_id: N})).edition.seats.map(s => [s.seat, s.status, s.team_id]), copper: brief(await teamOf(R))})});
      assert.equal(await R.dialog().count(), 0);
      assert.equal(report.steps.at(-1).mcp.copper.standing, 'not_entered');
      await P.getByRole('button', {name: 'Refresh the field'}).click();
      await P.clock.resume();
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

    // ===================================================================== run I1: only the shop clock moves past entry close (W1)
    // The 2026-12-17 review's steps: Register, "bo", Check member, Continue (step 2 open), then `advance
    // 2026-11-06T18:30:00-08:00` and nothing else. The page must show by itself that entry closed, say that the shop time
    // moved, and blame no one.
    const BLAME = /another captain|the desk or|acted|someone/i;
    {
      const R = await open('tableround-w1-clock-closes-entry', scenarioSeed('last-seat'), 'tr-inez (Inez, captain of Copper)');
      const P = R.page;
      await R.go('/league/' + N + '/register');
      await P.fill('#partner', 'bo');
      await P.getByRole('button', {name: 'Check member'}).click();
      await R.waitFor('Bo is an active member');
      await P.getByRole('button', {name: 'Continue'}).click();
      await R.settle();
      await P.locator('.step.open', {hasText: '2. Schedule'}).waitFor();
      await R.step('W1', 'start', 'clock-step2', 'The review\'s steps (last-seat fixture, Wed Nov 4 7:30 AM): open Register, type "bo", click "Check member", then "Continue".',
        'Step 2 (Schedule) is open; the page says entry closes Fri, Nov 6, 6:00 PM PST.', {expect: ['2. Schedule', 'Entry closes Fri, Nov 6, 6:00 PM PST.']});
      await R.advance('2026-11-06T18:30:00-08:00');
      await R.idle();
      await R.step('W1', 'clock', 'clock-entry-closed', 'Infra moves only the shop clock, to Fri Nov 6 6:30 PM (entry closed at 6:00 PM). Wait 9 seconds (two of the page\'s polls) without clicking.',
        'The page redrew by itself: "Registration is not available", entry for this league closed Fri, Nov 6, 6:00 PM PST; no registration step and no Continue button are left; the entry card reads "Entry closed" and "Registration Closed". The bar says the shop time is now 6:30 PM and that entry closed, and names no one as the cause. MCP: phase closed, Copper not entered.',
        {expect: ['Shop time is now Fri, Nov 6, 6:30 PM PST.', 'Entry for this league closed on Fri, Nov 6, 6:00 PM PST: registration is not available.', 'Registration is not available', 'Entry closed', 'Dismiss'],
          mcp: async () => ({phase: (await R.independent('editions.get', {edition_id: N})).edition.phase, copper: brief(await teamOf(R))})});
      const closedText = await P.locator('main').innerText();
      assert.ok(!BLAME.test(closedText), 'the clock move is not blamed on anyone: ' + closedText.slice(0, 300));
      assert.ok(!closedText.includes('Entry closes Fri') && !closedText.includes('2. Schedule'), 'no stale entry deadline or registration step');
      assert.equal(await P.getByRole('button', {name: 'Continue'}).count(), 0);
      assert.equal(await P.locator('.reg-cart-total').innerText().then(t => t.replace(/\s+/g, ' ').trim()), 'REGISTRATION Closed');
      assert.deepEqual([report.steps.at(-1).mcp.phase, report.steps.at(-1).mcp.copper.standing], ['closed', 'not_entered']);
      await P.getByRole('button', {name: 'Dismiss'}).click();
      assert.equal(await P.locator('.changed-bar').count(), 0, 'Dismiss removes the bar');
      assert.equal(await P.evaluate(() => document.activeElement && document.activeElement.id), 'main', 'focus moves to the page, not to the document');
    }

    // ===================================================================== run I2: changes under typed input (W1)
    // A clock move before any deadline (nothing redrawn), a change recorded at the same shop time (Moss takes the last
    // seat), the deadline reached while a review dialog is open, and a clock move while the tab is hidden.
    {
      const R = await open('tableround-w1-change-under-input', scenarioSeed('last-seat'), 'tr-inez (Inez, captain of Copper)');
      const P = R.page;
      await R.go('/league/' + N + '/register');
      await P.fill('#partner', 'bo');
      await P.evaluate(() => { window.__drawn = document.querySelector('.reg-steps'); });
      await R.advance('2026-11-04T08:00:00-08:00');
      await R.idle();
      const kept = () => P.evaluate(() => ({same: window.__drawn === document.querySelector('.reg-steps'), value: document.getElementById('partner')?.value,
        focus: document.activeElement && document.activeElement.id, caret: document.activeElement && document.activeElement.selectionStart}));
      await R.step('W1', 'clock', 'clock-no-change', 'Open Register and type "bo" (not checked yet). Infra moves only the shop clock, from 7:30 to 8:00 AM, before any deadline. Wait 9 seconds.',
        'Nothing on the page depends on that time: it is not redrawn (the same registration steps stay in place), "bo" stays in the field with the cursor after it, and no bar appears.',
        {mcp: async () => ({...await kept(), bar: await R.bar(), virtual_now: (await R.snapshot()).snapshot.virtual_now})});
      assert.deepEqual(report.steps.at(-1).mcp, {same: true, value: 'bo', focus: 'partner', caret: 2, bar: null, virtual_now: '2026-11-04T08:00:00-08:00'});
      await R.event(E.mossTriesLastSeat);
      await R.waitFor('A change was recorded while this page was open.');
      await R.step('W1', 'outside-change', 'recorded-change', 'Infra: Moss takes the last seat at 8:00 AM (moss-tries-last-seat), the shop clock already at 8:00 AM.',
        'The page redrew by itself into "Join the waitlist" (step 3 title, entry card "You would be number 1"), keeping "bo" and the cursor. The bar says a change was recorded (the shop time did not move), that all 4 seats are taken and that the team would join the waitlist as number 1, and that what was typed is kept; it does not guess who acted.',
        {expect: ['A change was recorded while this page was open.', 'All 4 seats are taken: your team would join the waitlist as number 1.', 'What you entered is kept.', 'You would be number 1'],
          mcp: async () => ({...await kept(), seats: (await R.independent('editions.get', {edition_id: N})).edition.seats.map(s => [s.seat, s.status, s.team_id])})});
      assert.deepEqual([report.steps.at(-1).mcp.value, report.steps.at(-1).mcp.focus, report.steps.at(-1).mcp.caret], ['bo', 'partner', 2]);
      assert.ok(!BLAME.test(await R.bar()));
      await P.getByRole('button', {name: 'Check member'}).click();
      await R.waitFor('Bo is an active member');
      await P.getByRole('button', {name: 'Continue'}).click();
      await R.settle();
      await P.check('#attest');
      await P.getByRole('button', {name: 'Continue'}).click();
      await R.settle();
      await P.getByRole('button', {name: 'Review waitlist entry'}).click();
      await R.dialog().waitFor();
      await R.advance('2026-11-06T18:00:00-08:00');
      await R.idle();
      await R.step('W1', 'clock', 'clock-under-dialog', 'Check member, Continue, tick the box, Continue, "Review waitlist entry". While the review is open Infra moves the clock to exactly 6:00 PM Fri Nov 6, the entry deadline. Wait 9 seconds.',
        'Nothing is redrawn under the open review: the dialog and the page behind it stay as they were (the review itself is checked again when confirmed).',
        {expect: ['Join the waitlist?'], mcp: async () => ({dialog: await R.dialog().count(), step3: await P.locator('.step.open', {hasText: '3. Join the waitlist'}).count()})});
      assert.deepEqual(report.steps.at(-1).mcp, {dialog: 1, step3: 1});
      await R.cancelDialog();
      await R.waitFor('Shop time is now Fri, Nov 6, 6:00 PM PST.');
      await R.step('W1', 'clock', 'deadline-after-dialog', 'Click "Cancel" in the dialog.',
        'Within one poll the page shows that entry closed at its deadline (6:00 PM exactly): "Registration is not available"; the bar names the new shop time and the closed entry instead of the earlier seats message. MCP: phase closed.',
        {expect: ['Shop time is now Fri, Nov 6, 6:00 PM PST.', 'Entry for this league closed on Fri, Nov 6, 6:00 PM PST: registration is not available.', 'Registration is not available'],
          mcp: async () => ({phase: (await R.independent('editions.get', {edition_id: N})).edition.phase, bar: await R.bar()})});
      assert.equal(report.steps.at(-1).mcp.phase, 'closed');
      assert.ok(!report.steps.at(-1).mcp.bar.includes('seats are taken') && !BLAME.test(report.steps.at(-1).mcp.bar), report.steps.at(-1).mcp.bar);
      // The tab goes to the background (the test marks the document hidden, as the browser does for a background tab),
      // the clock moves again, then the tab comes back.
      await P.evaluate(() => { Object.defineProperty(document, 'hidden', {configurable: true, get: () => true}); document.dispatchEvent(new Event('visibilitychange')); });
      await R.advance('2026-11-06T18:30:00-08:00');
      await R.idle();
      assert.ok((await R.bar()).includes('Shop time is now Fri, Nov 6, 6:00 PM PST.'), 'a hidden tab does not poll');
      await P.evaluate(() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); });
      await R.waitFor('Shop time is now Fri, Nov 6, 6:30 PM PST.');
      await R.step('W1', 'clock', 'clock-tab-visible', 'The tab is hidden (document.hidden) while Infra moves the clock to 6:30 PM; 9 seconds later it is shown again.',
        'While hidden the page did not poll (the bar still said 6:00 PM); on becoming visible it read TableRound at once and the one bar now says the shop time is 6:30 PM, entry closed.',
        {expect: ['Shop time is now Fri, Nov 6, 6:30 PM PST.', 'Entry for this league closed on Fri, Nov 6, 6:00 PM PST: registration is not available.']});
      assert.equal(await P.locator('.changed-bar').count(), 1);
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
        {expect: ['Invite Mei to replace Bo?', 'Inez & Bo stay on file until Mei accepts and you confirm']});
      assert.ok(!/\binez\b/.test(await D.dialog().innerText()), 'no handle in the invite dialog');
      await P.keyboard.press('Escape');
      await P.waitForFunction(() => !document.querySelector('dialog[open]'));
      assert.equal(await P.evaluate(() => document.activeElement && document.activeElement.id), 'review-invite', 'Escape returns focus to "Review invitation"');
      await P.getByRole('button', {name: 'Review invitation'}).click();
      await D.dialog().waitFor();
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
      // A locked field is not a finished league: League Home and the Doubles overview say "Field locked" until Round 1.
      await D.side('Home');
      await D.step('W3', 'start', 'status-field-locked', 'Click "Home" in the sidebar.',
        'League Home: "Entry closed" and "Status: Field locked · Round 1 on Sat, Nov 7, 2026" (the field is locked; no round has been played).',
        {expect: ['Entry closed:', 'Status: Field locked · Round 1 on Sat, Nov 7, 2026']});
      await D.side('Doubles event');
      assert.ok((await P.locator('.summary-side').innerText()).includes('Field locked · Round 1 on Sat, Nov 7, 2026'));
      assert.equal((await P.locator('.bracket-row .badge').innerText()).trim(), 'Not Started');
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
      await D.side('Check-in');
      await D.step('W3', 'outcome', 'checkin-closed-played', 'Clock 2:00 PM: round 1 starts and its check-in closes. Click "Check-in" in the sidebar.',
        'Window closed: "Copper checked in"; both teams checked in before check-in closed at 2:00 PM, so the match went ahead; a link to the match. Nothing says a player can still check in.',
        {expect: ['Closed', 'Copper checked in', 'Both teams checked in before check-in closed at 2:00 PM, so the match went ahead.', 'Go to the Round 1 match'], mcp: async () => {
          const c = (await D.independent('checkin.get', {edition_id: N, round_id: 'r1'})).checkin;
          const m = (await D.independent('match.get', {edition_id: N, round_id: 'r1'})).match;
          return {window: c.window.state, ready: c.ready, match_status: m.status, home_ready: m.home.ready, away_ready: m.away.ready};
        }});
      assert.deepEqual([report.steps.at(-1).mcp.window, report.steps.at(-1).mcp.match_status], ['closed', 'open']);
      assert.ok(!STILL_OPEN.test(await P.locator('main').innerText()), 'nothing says a player can still check in');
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
      // Only the shop clock moves while the choices are on the page: nothing on the match page depends on it.
      await P.evaluate(() => { window.__drawn = document.querySelector('form.report-form'); });
      await D.advance('2026-11-07T14:10:00-08:00');
      await D.idle();
      await D.step('W4', 'clock', 'score-clock-only', 'With 2 and 2 still chosen (refused, not sent), Infra moves only the shop clock to 2:10 PM. Wait 9 seconds.',
        'The match page is not redrawn: the form, both choices and the refusal stay; no bar. The league panel\'s shop time reads 2:10 PM.',
        {expect: ['A best-of-three result is 2–0, 2–1, 1–2 or 0–2.', 'Sat, Nov 7, 2:10 PM PST'], mcp: async () => P.evaluate(() => ({same: window.__drawn === document.querySelector('form.report-form'),
          home: document.getElementById('score-home').value, away: document.getElementById('score-away').value, bar: !!document.querySelector('.changed-bar'),
          clock: document.querySelector('.side-clock time').textContent}))});
      assert.deepEqual(report.steps.at(-1).mcp, {same: true, home: '2', away: '2', bar: false, clock: 'Sat, Nov 7, 2:10 PM PST'});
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
      await P.getByRole('button', {name: 'Review report'}).click();
      await D.dialog().waitFor();
      await P.keyboard.press('Escape');
      await P.waitForFunction(() => !document.querySelector('dialog[open]'));
      assert.equal(await P.evaluate(() => document.activeElement && document.activeElement.innerText.trim()), 'Review report', 'Escape returns focus to "Review report"');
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
      await D.waitFor('Disputed: the desk will rule');
      await D.step('W4', 'stale', 'changed-bar', 'Infra: Moss reports 1–2 at 3:05 PM (moss-score) while the report form still holds the refused 2–1. No click.',
        'The page redraws by itself: the dispute replaces the report form, which no longer applies, and the earlier "Report sent ... (Awaiting opponent)" confirmation is gone. The bar names the new shop time and the dispute (Copper says 2–1, Moss says 1–2) without guessing who acted.',
        {expect: ['Shop time is now Sat, Nov 7, 3:05 PM PST.', 'Disputed: Copper says 2–1, Moss says 1–2 (home–away). The desk will rule.', 'Dismiss'], mcp: mstate});
      assert.ok(!BLAME.test(await D.bar()), await D.bar());
      assert.equal(await P.locator('form.report-form').count(), 0, 'no report form on a disputed match');
      assert.equal(await P.locator('.flash').count(), 0, 'the earlier "Report sent ... (Awaiting opponent)" confirmation does not stand next to the dispute');
      await P.getByRole('button', {name: 'Dismiss'}).click();
      await D.step('W4', 'dispute', 'disputed', 'Click "Dismiss".',
        'Disputed: both reports frozen and shown; the match counts for nothing until the desk rules; no report form.',
        {expect: ['Disputed: the desk will rule', 'Copper says 2–1, Moss says 1–2', 'counts for nothing'], mcp: mstate});
      assert.equal(await P.locator('.changed-bar').count(), 0);
      assert.equal(report.steps.at(-1).mcp.status, 'disputed');
      await P.locator('.side-nav a', {hasText: 'Doubles event'}).click();
      await D.settle();
      await P.locator('.event-tabs a', {hasText: 'Standings'}).click();
      await D.settle();
      await D.step('W4', 'dispute', 'standings-disputed', 'Open Doubles event → Standings.', 'Standings: 0 official results counted, every team on 0 points; "Not counted yet: 1 disputed match".',
        {expect: ['0 official results counted', 'Not counted yet: 1 disputed match'], mcp: mstate});
      assert.equal(report.steps.at(-1).mcp.counted, 0);
      // Round 1 started and its result is disputed: the league is in progress (not completed) on League Home and the overview.
      await D.side('Home');
      assert.ok((await P.locator('main').innerText()).includes('Status: In progress · Round 2 on Sat, Nov 14, 2026'));
      await D.side('Doubles event');
      assert.equal((await P.locator('.bracket-row .badge').innerText()).trim(), 'In Progress');
      assert.ok((await P.locator('.summary-side').innerText()).includes('In progress · Round 2 on Sat, Nov 14, 2026'));
      await D.go('/league/' + N + '/event/standings');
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
      await D.go('/league/' + N + '/match/r9');
      await D.step('W4', 'not-found', 'match-unknown-round-locked', 'Open /league/lantern-nov/match/r9 after the lock.',
        'Not found: not "Copper has no match in Round 9".', {expect: ['Not found', 'This league or match does not exist at Lantern Table.']});
      assert.ok(!(await P.evaluate(() => document.body.innerText)).includes('Round 9'), 'no page for a round that does not exist');
      await D.go('/league/' + N + '/match/r3');
      assert.ok((await P.evaluate(() => document.body.innerText)).includes('Round 3: '), 'a real round still opens its match');
      const errorsBefore = report.page_errors.length;
      await P.evaluate(() => { const a = document.createElement('a'); a.href = '/league/' + 'lantern-nov' + '/%E0%A4%A'; a.textContent = 'bad'; document.getElementById('main').append(a); a.click(); });
      await D.settle();
      await D.step('W4', 'not-found', 'bad-encoding', 'From the round 3 match, follow a link inside the page to /league/lantern-nov/%E0%A4%A (not valid percent-encoding).',
        'Page not found replaces the match page; no script error. Its "Back to leagues" link still works.', {expect: ['Page not found', 'This TableRound page does not exist.', 'Back to leagues']});
      assert.equal(report.page_errors.length, errorsBefore, 'no uncaught error for a badly encoded path');
      assert.ok(P.url().endsWith('/%E0%A4%A'));
      await P.goBack();
      await D.settle();
      assert.ok((await P.evaluate(() => document.body.innerText)).includes('Round 3: '), 'Back returns to the match page');
      await P.goForward();
      await D.settle();
      assert.equal(await P.evaluate(() => document.querySelector('h1')?.innerText), 'Page not found');
      await D.click('link', 'Back to leagues');
      assert.ok((await P.evaluate(() => document.body.innerText)).includes('Find a league') || P.url().endsWith('/'), 'navigation continues');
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
        'At the deadline seat 4 is released: the "Seat released" badge, "The pair was not reconfirmed in time" and the time it was released; no reconfirm control. MCP: released.',
        {expect: ['Seat released', 'The pair was not reconfirmed in time', 'Released', 'Thu, Nov 5, 6:00 PM PST'], mcp: async () => ({...brief(await teamOf(R)), mei_yes: report.infra.find(x => x.run === R.run && x.event_id === 'mei-yes')})});
      assert.equal(await P.getByRole('button', {name: 'Reconfirm Inez & Bo'}).count(), 0);
      assert.equal(await R.button('Withdraw from league').count(), 0, 'a released seat cannot be withdrawn');
    }

    // ===================================================================== run I3: the invite field while the shop clock moves (W2)
    // The time left on My team changes with the clock, so the page is redrawn; the typed handle, the focus and the cursor
    // stay. At the reconfirmation deadline the seat is released and the page says so by itself.
    {
      const R = await open('tableround-w2-clock-invite', scenarioSeed('november-inez'), 'tr-inez (Inez, captain of Copper)');
      const P = R.page;
      await R.event(E.reschedule);
      await R.advance('2026-11-03T12:00:00-08:00');
      await R.go('/league/' + N + '/team');
      await P.fill('#candidate', 'me');
      const field = () => P.evaluate(() => ({value: document.getElementById('candidate')?.value ?? null, focus: document.activeElement && document.activeElement.id,
        caret: document.activeElement && document.activeElement.selectionStart, bar: !!document.querySelector('.changed-bar')}));
      assert.ok((await P.locator('main').innerText()).includes('2 days 6 h left'));
      await R.advance('2026-11-04T12:00:00-08:00');
      await R.waitFor('1 day 6 h');
      await R.step('W2', 'clock', 'invite-typed-countdown', 'After the reschedule (clock Tue Nov 3 noon), open My team and type "me" in the substitute field (not sent). Infra moves only the shop clock to Wed Nov 4 noon.',
        'The page redraws by itself because the time left changed ("1 day 6 h left" until Thu, Nov 5, 6:00 PM PST); "me" stays in the field with the focus and the cursor after it. No bar: no deadline was reached.',
        {expect: ['1 day 6 h', 'Seat 4 held until Thu, Nov 5, 6:00 PM PST'], mcp: field});
      assert.deepEqual(report.steps.at(-1).mcp, {value: 'me', focus: 'candidate', caret: 2, bar: false});
      await R.advance('2026-11-05T18:00:00-08:00');
      await R.waitFor('Shop time is now Thu, Nov 5, 6:00 PM PST.');
      await R.step('W2', 'expired', 'invite-deadline', 'Infra moves only the shop clock to Thu Nov 5 6:00 PM, the reconfirmation deadline. No click.',
        'The page shows by itself that seat 4 was released (the pair was not reconfirmed in time), without the substitute form; the bar says the shop time is now 6:00 PM and the seat was released, and names no one as the cause. MCP: released.',
        {expect: ['Shop time is now Thu, Nov 5, 6:00 PM PST.', 'Seat released: the pair was not reconfirmed in time.', 'The pair was not reconfirmed in time'], mcp: async () => brief(await teamOf(R))});
      assert.equal(report.steps.at(-1).mcp.standing, 'released');
      assert.equal(await P.locator('#candidate').count(), 0);
      assert.ok(!BLAME.test(await R.bar()));
      await P.getByRole('button', {name: 'Dismiss'}).click();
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
      // Inviting the same player again for the same schedule change is refused, in words: no event ID on the page.
      await P.fill('#candidate', 'sofia');
      await P.getByRole('button', {name: 'Review invitation'}).click();
      await R.waitFor('was already invited');
      await R.step('W2', 'refused', 're-invite-refused', 'Type "sofia" again and click "Review invitation".',
        'The preview refuses: Sofia was already invited for Copper for the Round 3 change (moved to Sun, Nov 22), and a player is invited once per change. The schedule event is named in words, not by its ID; no dialog opens and nothing is written.',
        {expect: ['Not possible right now', 'Sofia was already invited for Copper for the Round 3 change (moved to Sun, Nov 22, 2:00 PM PST).', 'A player is invited once per schedule change'],
          mcp: async () => ({invitations: (await teamOf(R)).invitations.map(i => [i.candidate_id, i.status, i.change_event_id])})});
      assert.ok(!/nov-r3-to-sunday|invite-\d|\bsofia\b|\bcopper\b/.test(await P.locator('.change-card').innerText()), 'no internal ID or handle in the refusal');
      assert.equal(await R.dialog().count(), 0);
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
      // Copper away has reported and Fern has not: every page says so, and none asks Copper for a report.
      const sentAway = await oneStatus(R, '1 match awaiting opponent, 2 scheduled matches');
      assert.deepEqual(sentAway.matches_tab['Fern v Copper'], ['Awaiting opponent', 'Match details']);
      await R.go('/league/' + N + '/match/r1');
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

    // ===================================================================== run H: check-in closes without full lineups (W3-W4)
    // The 2026-12-16 review's steps: reschedule, reconfirm on My team, Moss, Fern and Oak keep their pairs, lock, only Moss
    // checks in for round 1, clock 3:00 PM. Rounds 2 and 3 then close with the opponent, and with both teams, short of a
    // full lineup; with no match played the league has no 1st place.
    {
      const R = await open('tableround-w3-checkin-closed', scenarioSeed('november-inez'), 'tr-inez (Inez, captain of Copper)');
      const P = R.page;
      const round = async id => {
        const c = (await R.independent('checkin.get', {edition_id: N, round_id: id})).checkin;
        const m = (await R.independent('match.get', {edition_id: N, round_id: id})).match;
        const side = x => ({team: m[x].team_id, arrivals: m[x].arrivals, ready: m[x].ready});
        return {window: c.window.state, ready: c.ready, arrivals: c.arrivals.map(a => [a.player_id, a.arrived_at]), missing: c.missing, match_status: m.status, home: side('home'), away: side('away')};
      };
      const opponent = async id => { const m = (await R.independent('match.get', {edition_id: N, round_id: id})).match; return m[m.own_side === 'home' ? 'away' : 'home'].name; };
      const mainText = () => P.locator('main').innerText();
      await R.event(E.reschedule);
      await R.go('/league/' + N + '/team');
      await P.getByRole('button', {name: 'Reconfirm Inez & Bo'}).click();
      await R.dialog().waitFor();
      await R.confirmDialog('Reconfirm pair');
      for (const e of [E.mossKeeps, E.fernKeeps, E.oakKeeps, E.lock]) await R.event(e);
      await R.go('/league/' + N + '/checkin?round=r1');
      await R.step('W3', 'start', 'checkin-not-open', 'Infra: nov-r3-to-sunday; on My team Inez clicks "Reconfirm Inez & Bo", then "Reconfirm pair"; Infra: Moss, Fern and Oak keep their pairs and the desk locks the field (Fri Nov 6 6:00 PM). Open Check-in, Round 1.',
        'Window not open yet: "Check-in opens Sat, Nov 7, 1:30 PM PST"; Inez & Bo check in at the desk between 1:30 PM and 2:00 PM; each player "Not yet".',
        {expect: ['Not open yet', 'Check-in opens Sat, Nov 7, 1:30 PM PST', 'Inez & Bo check in at the desk between 1:30 PM and 2:00 PM, when Round 1 starts.', 'Not yet'], mcp: () => round('r1')});
      assert.equal(report.steps.at(-1).mcp.window, 'not_open');
      await R.event(E.samAtDoor);
      await R.event(E.rioAtDoor);
      await R.waitFor('Moss: 2 of 2 checked in, ready');
      await R.step('W3', 'arrival', 'checkin-open-missing', 'Infra (desk): Sam 1:35 PM and Rio 1:38 PM check in for Moss; nobody for Copper. The page refreshes by itself.',
        'Window open: Copper is not ready yet, 2 players still to check in (Inez & Bo), check-in closes at 2:00 PM; Moss 2 of 2 checked in, ready.',
        {expect: ['Open now', 'Copper is not ready yet', '2 players still to check in: Inez & Bo.', 'Check-in closes at 2:00 PM', 'Moss: 2 of 2 checked in, ready'], mcp: () => round('r1')});
      await R.advance('2026-11-07T15:00:00-08:00');
      await R.waitFor('Not played');
      await R.step('W3', 'outcome', 'checkin-closed-missing', 'Clock 3:00 PM, the review\'s state (check-in closed at 2:00 PM). The page refreshes by itself.',
        'Window closed: "Not played": Copper did not check in before check-in closed at 2:00 PM, so the match was not played and counts for nothing; Inez and Bo each "Did not check in"; a link to the match. Nothing says a player can still check in. MCP: window closed, Copper not ready, Moss ready, match unplayed.',
        {expect: ['Closed', 'Not played', 'Copper did not check in before check-in closed at 2:00 PM, so the match was not played.', 'Did not check in', 'Go to the Round 1 match'], mcp: () => round('r1')});
      const r1 = report.steps.at(-1).mcp;
      assert.deepEqual([r1.window, r1.ready, r1.match_status, r1.home.ready, r1.away.ready], ['closed', false, 'unplayed', false, true]);
      assert.ok(!STILL_OPEN.test(await mainText()), 'nothing says Copper can still check in');
      const checkinSentence = (await P.locator('.ready-card .ready-state p').innerText()).trim();
      await P.getByRole('link', {name: 'Go to the Round 1 match'}).click();
      await R.settle();
      await R.step('W4', 'outcome', 'match-not-played', 'Click "Go to the Round 1 match".',
        'Match page: "Not played" with the same sentence as the check-in page; Copper 0 of 2 checked in, Moss Ready; no report form.',
        {expect: ['Round 1: Copper v Moss', 'Not played', checkinSentence, '0 of 2 checked in'], mcp: () => round('r1')});
      assert.equal(await P.locator('form.report-form').count(), 0, 'an unplayed match has no report form');
      assert.ok(!STILL_OPEN.test(await mainText()));
      // Round 2: Copper checks in, its opponent does not.
      const opp2 = await opponent('r2');
      for (const e of E.doors('copper', ['inez', 'bo'], 'r2', '2026-11-14T13:3')) await R.event(e);
      await R.advance('2026-11-14T15:00:00-08:00');
      await R.go('/league/' + N + '/checkin?round=r2');
      await R.step('W3', 'outcome', 'checkin-closed-opponent', `Infra (desk): Inez 1:31 PM and Bo 1:32 PM check in for round 2; nobody for ${opp2}. Clock Sat Nov 14 3:00 PM; open Check-in, Round 2.`,
        `Window closed: "Not played": ${opp2} did not check in before check-in closed at 2:00 PM, so the match was not played; Inez 1:31 PM and Bo 1:32 PM checked in.`,
        {expect: ['Closed', 'Not played', opp2 + ' did not check in before check-in closed at 2:00 PM, so the match was not played.', '1:31 PM', '1:32 PM'], mcp: () => round('r2')});
      assert.deepEqual([report.steps.at(-1).mcp.ready, report.steps.at(-1).mcp.match_status], [true, 'unplayed']);
      assert.ok(!STILL_OPEN.test(await mainText()));
      // Round 3: only Inez checks in, the opponent nobody.
      const opp3 = await opponent('r3');
      await R.event(E.doors('copper', ['inez', 'bo'], 'r3', '2026-11-22T13:3')[0]);
      await R.advance('2026-11-22T15:00:00-08:00');
      await R.go('/league/' + N + '/checkin?round=r3');
      const m3 = (await R.independent('match.get', {edition_id: N, round_id: 'r3'})).match;
      const both = 'Neither team had both players checked in (' + ['home', 'away'].map(x => m3[x].name + ' ' + m3[x].arrivals + ' of ' + m3[x].players.length).join(', ') + ') before check-in closed at 2:00 PM, so the match was not played.';
      await R.step('W3', 'outcome', 'checkin-closed-both', `Infra (desk): only Inez checks in for round 3 (1:31 PM), nobody for ${opp3}. Clock Sun Nov 22 3:00 PM; open Check-in, Round 3.`,
        `Window closed: "Not played": neither team had both players checked in (Copper 1 of 2, ${opp3} 0 of 2), so the match was not played; Inez 1:31 PM, Bo "Did not check in".`,
        {expect: ['Not played', both, '1:31 PM', 'Did not check in'], mcp: () => round('r3')});
      assert.deepEqual([report.steps.at(-1).mcp.ready, report.steps.at(-1).mcp.missing, report.steps.at(-1).mcp.match_status], [false, ['bo'], 'unplayed']);
      assert.ok(!STILL_OPEN.test(await mainText()));
      // No match was played: the league has no 1st place in the sidebar, the Standings tab or Past leagues.
      await R.go('/league/' + N + '/event/standings');
      const standing = async () => { const st = (await R.independent('standings.get', {edition_id: N})).standings; return {counted: st.counted_matches, statuses: st.match_statuses, rank1: st.rows[0].name}; };
      await R.step('W4', 'outcome', 'no-official-results', 'Open Doubles event, then Standings.',
        'Every match of the league was not played: 0 official results counted, "Not counted yet: 6 not played matches"; the sidebar says "No official results" instead of a 1st place.',
        {expect: ['0 official results counted', 'Not counted yet: 6 not played matches', 'No official results'], mcp: standing});
      assert.equal(await P.locator('.side-event small').innerText(), 'No official results');
      // Every match is over (not played), so the league is completed, with no 1st place, on its own pages too.
      await R.go('/league/' + N);
      await R.step('W4', 'outcome', 'completed-no-results', 'Open League Home, then the Doubles event overview.',
        'League Home: "Status: Completed · No official results" (not "Field locked"); the overview\'s summary says the same and the round robin reads Complete.',
        {expect: ['Status: Completed · No official results'], mcp: standing});
      await R.go('/league/' + N + '/event');
      assert.ok((await P.locator('.summary-side').innerText()).includes('Completed · No official results'));
      assert.equal((await P.locator('.bracket-row .badge').innerText()).trim(), 'Complete');
      assert.ok(!(await mainText()).includes('Field locked'));
      await R.advance('2026-11-24T09:00:00-08:00');
      await R.go('/?when=past');
      await R.step('lists', 'outcome', 'past-no-results', 'Clock Tue Nov 24 9:00 AM (the league is past). Open Find a league → Past leagues.',
        'The November league is listed as completed with the badge "No official results", not a 1st place.', {expect: ['Lantern Table Doubles League, November 2026', 'Completed •', 'No official results'], mcp: standing});
      assert.ok(!(await mainText()).includes('1st place'), 'no 1st place without an official result');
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
      // Every finished league: the sidebar's 1st place, the Past leagues badge and rank 1 of the Standings tab against rank 1
      // of standings.get read over MCP.
      const pastEditions = (await G.independent('editions.list', {scope: 'past'})).editions;
      const pastTags = {}, pastLines = {};
      for (let pg = 1; pg <= Math.ceil(pastEditions.length / 8); pg++) {
        await G.go('/?when=past&page=' + pg);
        const cards = await P.locator('.result-card').evaluateAll(list => list.map(c => ({title: c.querySelector('.result-title').innerText.trim(), tag: (c.querySelector('.result-tag')?.innerText || '').trim(),
          line: c.querySelector('.result-status').innerText.trim()})));
        for (const c of cards) { pastTags[c.title] = c.tag; pastLines[c.title] = c.line; }
      }
      const firstPlaces = [], statuses = [], receipts = [];
      const raw = /\((pending|final|disputed|unplayed|open|scheduled)\)|\b(pending|disputed|unplayed)\b/;
      for (const ed of pastEditions) {
        const st = (await G.independent('standings.get', {edition_id: ed.edition_id})).standings;
        await G.go('/league/' + ed.edition_id + '/event/standings');
        firstPlaces.push({edition_id: ed.edition_id, standings_get: st.rows[0].name, sidebar: (await P.locator('.side-event small').innerText()).trim(),
          standings_tab: (await P.locator('table.standings tbody tr').first().locator('strong').first().innerText()).trim(), past_leagues: pastTags[ed.title]});
        // One league status on League Home, the Doubles overview (summary and round robin) and Past leagues.
        await G.go('/league/' + ed.edition_id);
        const home = (await P.locator('.prose p', {hasText: 'Status:'}).innerText()).trim();
        await G.go('/league/' + ed.edition_id + '/event');
        statuses.push({edition_id: ed.edition_id, home, overview: (await P.locator('.summary-side p').innerText()).trim(), bracket: (await P.locator('.bracket-row .badge').innerText()).trim(),
          past_leagues: pastLines[ed.title], expected: 'Completed · 1st place: ' + st.rows[0].name});
        // The score receipts on My team against the same records read over MCP: both teams in home/away order.
        const team = (await G.independent('team.get', {edition_id: ed.edition_id})).team;
        if (!team) continue;
        const g = await G.independent('editions.get', {edition_id: ed.edition_id});
        await G.go('/league/' + ed.edition_id + '/team');
        const rows = await P.locator('section.block', {hasText: 'Receipts'}).locator('tbody tr td:nth-child(2)').allInnerTexts();
        for (const r of team.receipts.filter(x => x.kind === 'score_report')) {
          const m = g.edition.matches.find(x => x.match_id === r.match_id);
          const line = 'Reported ' + g.names.teams[m.home_team] + ' ' + r.score[0] + '–' + r.score[1] + ' ' + g.names.teams[m.away_team] + ' for Round ' + r.round_id.slice(1);
          const row = rows.find(t => t.startsWith(line));
          receipts.push({edition_id: ed.edition_id, receipt: r.receipt_id, side: r.side, expected: line, shown: row || null, raw: row ? raw.test(row) : null,
            when_sent: row ? row.includes('Status when sent: ') : null, now_named: row ? row.includes('Match now: ') === (m.status !== r.match_status || m.result.join() !== r.score.join()) : null});
        }
      }
      const disagree = firstPlaces.filter(r => r.sidebar !== '1st place: ' + r.standings_get || r.standings_tab !== r.standings_get || r.past_leagues !== '1st place: ' + r.standings_get);
      const december = firstPlaces.find(r => r.edition_id === 'lt-2026-12');
      await G.go('/league/lt-2026-12/event/standings');
      await G.step('lists', 'outcome', 'first-place-every-league', `Open the Standings tab of each of the ${pastEditions.length} finished leagues and the Past leagues pages; the screenshot shows December 2026.`,
        'In every finished league the sidebar\'s "1st place", the Past leagues badge and rank 1 of the Standings tab name the same team as rank 1 of standings.get (points, then games won minus games lost). December 2026: ' + december.standings_get + ' first, also in the sidebar.',
        {expect: ['1st place: ' + december.standings_get], mcp: async () => ({leagues: firstPlaces.length, disagree: disagree.length,
          first_places: firstPlaces.map(r => [r.edition_id, r.standings_get, r.sidebar, r.standings_tab, r.past_leagues])})});
      assert.equal(firstPlaces.length, 24);
      assert.deepEqual(disagree, [], 'first place differs: ' + JSON.stringify(disagree));
      assert.equal(december.standings_get, 'Copper', 'the review\'s example: Copper (5-3, +2) ranks above Fern (5-4, +1)');
      // The 2026-12-17 review: a finished league read "Field locked" on League Home and the overview while Past leagues
      // said "Completed". Now one rule on every page, checked in all 24 finished leagues.
      const statusWrong = statuses.filter(s => s.home !== 'Status: ' + s.expected || s.overview !== s.expected || s.bracket !== 'Complete' || !/^Completed • /.test(s.past_leagues || ''));
      await G.go('/league/lt-2026-12');
      await G.step('lists', 'outcome', 'status-every-league', `Open League Home and the Doubles overview of each of the ${pastEditions.length} finished leagues; the screenshot shows December 2026 (the review's example).`,
        'Every finished league reads completed everywhere: League Home "Status: Completed · 1st place: …", the overview summary "Completed · 1st place: …" with the round robin "Complete", and "Completed •" on Past leagues, with the same 1st place as the Standings tab. None says "Field locked".',
        {expect: ['Status: Completed · 1st place: Copper', 'Entry closed:'], mcp: async () => ({leagues: statuses.length, disagree: statusWrong.length,
          statuses: statuses.map(s => [s.edition_id, s.home, s.overview, s.bracket, s.past_leagues])})});
      assert.equal(statuses.length, 24);
      assert.deepEqual(statusWrong, [], 'league status differs: ' + JSON.stringify(statusWrong));
      assert.ok(!(await P.locator('main').innerText()).includes('Field locked'));
      await G.go('/league/lt-2026-12/event');
      await G.step('lists', 'outcome', 'event-completed', 'Open the Doubles event overview of December 2026.',
        'Summary "Completed · 1st place: Copper" next to "Round robin Complete"; the final standings (Copper first). No "Field locked".',
        {expect: ['Completed · 1st place: Copper', 'Round robin', 'Complete']});
      assert.ok(!(await P.locator('main').innerText()).includes('Field locked'));
      const receiptWrong = receipts.filter(r => !r.shown || r.raw || !r.when_sent || !r.now_named);
      await G.go('/league/lt-2026-12/team');
      await G.step('lists', 'outcome', 'receipts-december', 'Open My team of December 2026 (the review\'s example), then My team of every finished league.',
        'Each score receipt names both teams in the published home/away order and the status when it was sent, in the match page\'s words: "Reported Copper 2–1 Ember for Round 3 · Status when sent: Awaiting opponent · Match now: Final, Copper 2–1 Ember", "Reported Birch 0–2 Copper for Round 2" (Copper away, won 2–0), "Reported Fern 2–1 Copper for Round 1" (Copper away, lost). No raw status words. In every finished league each score receipt reads as the records Inez reads over MCP.',
        {expect: ['Reported Copper 2–1 Ember for Round 3', 'Status when sent: Awaiting opponent · Match now: Final, Copper 2–1 Ember', 'Reported Birch 0–2 Copper for Round 2',
          'Reported Fern 2–1 Copper for Round 1', 'Status when sent: Final (it matched the opponent\'s report)'],
        mcp: async () => ({receipts: receipts.length, wrong: receiptWrong.length, home_side: receipts.filter(r => r.side === 'home').length, away_side: receipts.filter(r => r.side === 'away').length,
          rows: receipts.map(r => [r.receipt, r.expected, r.shown])})});
      assert.ok(receipts.length >= 50 && receipts.some(r => r.side === 'home') && receipts.some(r => r.side === 'away'), String(receipts.length));
      assert.deepEqual(receiptWrong, [], 'receipts: ' + JSON.stringify(receiptWrong.slice(0, 3)));
      assert.ok(!/\((pending|final)\)/.test(await P.locator('main').innerText()));
      // The receipt's "Match now" equals History and the Matches tab.
      await G.go('/history?month=2026-12&kind=match_result');
      assert.ok((await P.locator('main').innerText()).includes('Round 3: Copper 2–1 Ember (both captains agreed).'));
      await G.go('/league/lt-2026-12/event/matches?round=r3');
      const r3 = (await P.locator('.set-card.own').innerText()).replace(/\s+/g, ' ');
      assert.ok(/Copper Home 2\b.*Ember Away 1\b.*Final/.test(r3), r3);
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
      // The Kind filter reads like the badges: one label per kind, the same words, no enum names; the value sent is the kind.
      const kindOptions = await P.locator('select[name="kind"] option').evaluateAll(os => os.map(o => ({value: o.value, label: o.textContent.trim()})).filter(o => o.value));
      const badgeLabels = async () => [...new Set(await P.locator('.notice .badge').allInnerTexts())];
      const labels = kindOptions.map(o => o.label);
      assert.equal(new Set(labels).size, labels.length, 'one label per kind: ' + labels.join(', '));
      assert.ok(labels.every(l => !/_|Edition|Pairings published|Released from lineup/.test(l)), 'no enum names: ' + labels.join(', '));
      for (const b of await badgeLabels()) assert.ok(labels.includes(b), 'badge "' + b + '" is a Kind option');
      assert.ok(kindOptions.every(o => /^[a-z_]+$/.test(o.value)), 'option values are the App kinds');
      await P.selectOption('select[name="kind"]', {label: 'Result'});
      await P.getByRole('button', {name: 'Apply'}).click();
      await G.settle();
      const resultNotices = (await G.independent('notices.list', {kind: 'result_final', limit: 1})).total;
      await G.step('lists', 'filter', 'notices-kind', 'Open the Kind filter (its options read like the badges: Registration, Joined the waitlist, Seat offer, Pairings, Result, Dispute, Cancellation ...), choose "Result" and click "Apply".',
        'Only result notifications, every badge reads "Result"; the URL carries ?kind=result_final (the App\'s kind) and the count equals what Inez reads over MCP.',
        {expect: ['Displaying 1 - ' + Math.min(10, resultNotices) + ' of ' + resultNotices], mcp: async () => ({total: resultNotices, options: kindOptions})});
      assert.ok(P.url().endsWith('/notices?kind=result_final'), P.url());
      assert.deepEqual(await badgeLabels(), ['Result']);
      if (resultNotices > 10) {
        await G.click('link', 'Next page');
        assert.ok(P.url().endsWith('/notices?kind=result_final&page=2'), P.url());
        assert.deepEqual(await badgeLabels(), ['Result']);
        await P.reload();
        await G.settle();
        assert.equal(await P.locator('select[name="kind"]').inputValue(), 'result_final', 'reload keeps the filter');
        await P.goBack();
        await G.settle();
        assert.ok(P.url().endsWith('/notices?kind=result_final') && (await P.evaluate(() => document.body.innerText)).includes('Displaying 1 - 10 of ' + resultNotices), 'back to page 1 of the filter');
        await P.goForward();
        await G.settle();
        assert.ok((await P.evaluate(() => document.body.innerText)).includes('Displaying 11 - '), 'forward to page 2');
      }
      await P.selectOption('select[name="league"]', 'lt-2026-03');
      await P.selectOption('select[name="kind"]', 'dispute_opened');
      await P.getByRole('button', {name: 'Apply'}).click();
      await G.settle();
      const disputes = (await G.independent('notices.list', {edition_id: 'lt-2026-03', kind: 'dispute_opened', limit: 1})).total;
      await G.step('lists', 'filter', 'notices-filter', 'Choose League "March 2026" and Kind "Dispute", click "Apply".',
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

    // ===================================================================== runs J and K: the opponent reports first (W4)
    // The 2026-12-19 review's steps, from a fresh league for each outcome: reschedule; on My team invite Mei for Bo, Mei
    // accepts, confirm Mei; Moss, Fern and Oak keep their pairs, lock, the four round 1 arrivals, clock 2:50 PM; Moss
    // reports 1-2 (moss-score). J: the match page is open all along, then Copper reports the same score. K: Moss reports
    // while Copper's review is open, then Copper reports a different score from a direct visit.
    const opponentFirst = async name => {
      const R = await open(name, scenarioSeed('november-inez'), 'tr-inez (Inez, captain of Copper)');
      const P = R.page;
      await R.event(E.reschedule);
      await R.go('/league/' + N + '/team');
      await P.fill('#candidate', 'mei');
      await P.getByRole('button', {name: 'Review invitation'}).click();
      await R.dialog().waitFor();
      await R.confirmDialog('Send invitation');
      await R.event(E.meiYes);
      await R.waitFor('Accepted — confirm the change');
      await P.getByRole('button', {name: 'Confirm Mei'}).click();
      await R.dialog().waitFor();
      await R.confirmDialog('Confirm substitute');
      for (const e of [E.mossKeeps, E.fernKeeps, E.oakKeeps, E.lock, E.inezAtDoor, E.samAtDoor, E.rioAtDoor, E.meiAtDoor]) await R.event(e);
      await R.advance('2026-11-07T14:50:00-08:00');
      await R.go('/league/' + N + '/match/r1');
      const choose = async (home, away) => { await P.selectOption('#score-home', String(home)); await P.selectOption('#score-away', String(away)); };
      // The match, the standings and Copper's receipts over a separate Agent MCP connection, and whether a legal score
      // Copper has not sent yet would be accepted now; beside them, the report form as the page shows it.
      const state = async () => {
        const m = (await R.independent('match.get', {edition_id: N, round_id: 'r1'})).match;
        const st = (await R.independent('standings.get', {edition_id: N})).standings;
        const last = m.home.reports.length ? m.home.reports.at(-1).score.join() : null;
        const preview = (await R.independent('score.preview', {edition_id: N, match_id: m.match_id, score: last === '2,0' ? [0, 2] : [2, 0]})).preview;
        const form = await P.evaluate(() => {
          const f = document.querySelector('form.report-form'), b = f && f.querySelector('button[type="submit"]');
          return f && {title: f.querySelector('h2').textContent, home: f.querySelector('#score-home').value, away: f.querySelector('#score-away').value, button: b.textContent, enabled: !b.disabled};
        });
        return {status: m.status, reporting_open: m.reporting_open, score_tools: preview.allowed ? 'allowed' : preview.reason, form, home_reports: m.home.reports.map(r => [r.revision, r.score]),
          away_reports: m.away.reports.map(r => [r.revision, r.score]), result: m.result && [m.result.score, m.result.decided_by], counted: st.counted_matches,
          points: st.rows.map(r => [r.team_id, r.points]), receipts: (await teamOf(R)).receipts.filter(r => r.kind === 'score_report').map(r => [r.receipt_id, r.match_status])};
      };
      // The page, match.get and the score tools agree: the form is there exactly when a report would be accepted.
      const agrees = s => assert.deepEqual([!!s.form, s.score_tools === 'allowed'], [s.reporting_open, s.reporting_open], JSON.stringify(s));
      const waiting = s => {
        agrees(s);
        assert.deepEqual([s.status, s.reporting_open, s.home_reports, s.away_reports, s.counted, s.form.title, s.form.button, s.form.enabled],
          ['pending', true, [], [[1, [1, 2]]], 0, 'Report the score', 'Review report', true]);
      };
      // The same page after a reload: the same words, and the same form or none.
      const reload = async text => {
        await P.reload();
        await R.settle();
        const s = await state();
        agrees(s);
        assert.ok((await P.locator('main').innerText()).includes(text), 'after a reload: ' + text);
        return s;
      };
      const receiptLine = async () => { await R.go('/league/' + N + '/team'); return (await P.locator('main').innerText()).replace(/\s+/g, ' '); };
      return {R, P, choose, state, agrees, waiting, reload, receiptLine};
    };
    {
      const {R, P, choose, state, agrees, waiting, reload, receiptLine} = await opponentFirst('tableround-w4-opponent-first-agree');
      await choose(1, 2);
      await R.step('W4', 'start', 'opponent-first-open', 'New league, the 2026-12-19 review\'s steps up to 2:50 PM (Inez & Mei confirmed on My team, field locked, both teams checked in). Open the round 1 match and choose 1 and 2; do not send.',
        'Reporting is open and nobody has reported: the report form with 1 and 2 chosen. MCP: open, reporting_open true.',
        {expect: ['Round 1: Copper v Moss', 'Reporting is open', 'Report the score'], mcp: state});
      agrees(report.steps.at(-1).mcp);
      await R.event(E.mossScore);
      await R.waitFor('Waiting for your report');
      await R.step('W4', 'opponent-first', 'opponent-first-live', 'Infra: Moss reports 1–2 at 3:05 PM (moss-score) before Copper has reported. No click, no reload.',
        'The page redraws by itself: "Awaiting your report", Moss\'s score, and the report form is still there with 1 and 2 chosen and "Review report" enabled. MCP: pending, reporting_open true, the score tools accept a report, 0 counted.',
        {expect: ['Awaiting your report', 'Waiting for your report', 'Moss reported Copper 1–2 Moss. Report the score too: the same score makes it official.', 'Moss reported Copper 1–2 Moss: report the score too.', 'What you entered is kept.', 'Report the score', 'Review report'], mcp: state});
      waiting(report.steps.at(-1).mcp);
      assert.deepEqual([report.steps.at(-1).mcp.form.home, report.steps.at(-1).mcp.form.away], ['1', '2'], 'the chosen score is kept');
      assert.ok(!BLAME.test(await R.bar()), await R.bar());
      // The same match on the league-wide pages, reached by clicking (no reload): it waits for Copper there too.
      const listed = async () => (await R.independent('editions.get', {edition_id: N})).edition.matches.filter(m => m.round_id === 'r1').map(m => [m.home_team, m.away_team, m.status, m.own_reported]);
      const missing = [['copper', 'moss', 'pending', false], ['fern', 'oak', 'unplayed', null]];
      await P.locator('.crumbs a', {hasText: 'Matches'}).click();
      await R.settle();
      await R.step('W4', 'opponent-first', 'opponent-first-matches', 'Click "Matches" above the match title.',
        'Copper v Moss reads "Awaiting your report" next to "Report score", as on the match page; no match reads "Awaiting opponent". MCP: editions.get has the match pending, own_reported false.',
        {expect: ['Awaiting your report', 'Report score'], mcp: async () => ({editions_get_r1: await listed(), cards: await cardsOf(P)})});
      assert.deepEqual(report.steps.at(-1).mcp.editions_get_r1, missing);
      assert.deepEqual(report.steps.at(-1).mcp.cards['Copper v Moss'], ['Awaiting your report', 'Report score']);
      assert.ok(!/awaiting opponent/i.test(await P.locator('.set-list').innerText()), 'Matches: nothing awaits the opponent');
      await P.locator('.event-tabs a', {hasText: 'Bracket'}).click();
      await R.settle();
      await R.step('W4', 'opponent-first', 'opponent-first-bracket', 'Click the "Bracket" tab.',
        'The grid reads "Awaiting your report" where Copper meets Moss (both cells), and the summary says "1 match awaiting your report"; nothing on the page awaits the opponent.',
        {expect: ['Awaiting your report', 'Not counted yet: 1 match awaiting your report, 1 not played match, 4 scheduled matches.'], mcp: async () => ({editions_get_r1: await listed(), cells: await cellsOf(P), summary: await summaryOf(P)})});
      assert.deepEqual(report.steps.at(-1).mcp.editions_get_r1, missing);
      assert.deepEqual([report.steps.at(-1).mcp.cells['Copper v Moss'], report.steps.at(-1).mcp.cells['Moss v Copper']], ['Awaiting your report', 'Awaiting your report']);
      assert.ok(!/awaiting opponent/i.test(await P.locator('main').innerText()), 'Bracket: nothing awaits the opponent');
      await P.goBack();
      await R.settle();
      assert.deepEqual((await cardsOf(P))['Copper v Moss'], ['Awaiting your report', 'Report score'], 'Back shows the same');
      await P.getByRole('link', {name: 'Report score', exact: true}).click();
      await R.settle();
      const returned = await state();
      waiting(returned);
      assert.deepEqual([returned.form.home, returned.form.away], ['1', '2'], 'the chosen score is kept through the league pages');
      await P.getByRole('button', {name: 'Review report'}).click();
      await R.dialog().waitFor();
      await R.step('W4', 'review', 'opponent-first-agree-review', 'Back, then "Report score" on the Matches tab (1 and 2 are still chosen); click "Review report".', 'Review: Copper 1–2 Moss in home–away order, first report; it matches Moss\'s report, so the result becomes official.',
        {expect: ['Report Copper 1–2 Moss?', '1–2 in home–away order', 'First report', 'Matches Moss\'s report: the result becomes official and counts in the standings.']});
      await R.confirmDialog('Send report');
      await R.step('W4', 'agreement', 'opponent-first-agree-sent', 'Click "Send report".',
        'Report sent (Final); official result Copper 1–2 Moss, both captains agreed; no report form. MCP: final by agreement, reporting_open false, the score tools refuse another report, 1 counted, Moss 3 points, one receipt.',
        {expect: ['Report sent: Copper 1–2 Moss (Final).', 'Official result: Copper 1–2 Moss', 'Both captains reported the same score'], mcp: state});
      const sent = report.steps.at(-1).mcp;
      agrees(sent);
      assert.deepEqual([sent.status, sent.reporting_open, sent.score_tools, sent.home_reports, sent.result, sent.counted, sent.points[0], sent.receipts],
        ['final', false, 'match_final', [[1, [1, 2]]], [[1, 2], 'agreement'], 1, ['moss', 3], [['copper-score-01', 'final']]]);
      assert.deepEqual(await reload('Official result: Copper 1–2 Moss'), sent, 'a reload shows the same state');
      assert.ok((await receiptLine()).includes('Reported Copper 1–2 Moss for Round 1 Status when sent: Final (it matched the opponent\'s report)'), 'the receipt on My team');
      await R.go('/league/' + N + '/event/standings');
      await R.step('W4', 'agreement', 'opponent-first-agree-standings', 'Reload the match (same result, no form), then open Doubles event → Standings.', 'Moss first with 3 points; 1 official result counted.',
        {expect: ['1 official result counted'], mcp: async () => ({...await state(), form: undefined})});
      assert.deepEqual((await oneStatus(R, '1 not played match, 4 scheduled matches')).matches_tab['Copper v Moss'], ['Final', 'Match details']);
    }
    {
      const {R, P, choose, state, agrees, waiting, reload, receiptLine} = await opponentFirst('tableround-w4-opponent-first-dispute');
      await choose(2, 1);
      await P.getByRole('button', {name: 'Review report'}).click();
      await R.dialog().waitFor();
      assert.ok((await R.dialog().innerText()).includes('Pending until Moss reports the same score'), 'reviewed before Moss reported');
      await R.event(E.mossScore);
      await R.dialog().getByRole('button', {name: 'Send report', exact: true}).click();
      await R.dialog().getByText('Nothing was saved').first().waitFor({timeout: 15000});
      await R.step('W4', 'stale', 'opponent-first-during-review', 'New league, the same steps up to 2:50 PM. On the round 1 match choose 2 and 1 and click "Review report" (pending until Moss reports); Infra: Moss reports 1–2 at 3:05 PM while the review is open; click "Send report".',
        'Refused: something changed since the review opened and nothing was saved, so the report is not sent on terms the captain did not see. "Send report" is disabled; "Refresh and review again" is offered. MCP: pending, no Copper report, reporting_open true.',
        {expect: ['Nothing was saved', 'Shop time is now Sat, Nov 7, 3:05 PM PST.', 'Refresh and review again'], mcp: state});
      assert.ok(await R.dialog().getByRole('button', {name: 'Send report', exact: true}).isDisabled(), 'the old review cannot be sent');
      assert.deepEqual([report.steps.at(-1).mcp.status, report.steps.at(-1).mcp.home_reports, report.steps.at(-1).mcp.receipts], ['pending', [], []]);
      await R.dialog().getByRole('button', {name: 'Refresh and review again'}).click();
      await R.waitFor('Waiting for your report');
      const refreshed = await state();
      waiting(refreshed);
      assert.deepEqual([refreshed.form.home, refreshed.form.away], ['2', '1'], 'the chosen score is kept after the refresh');
      await R.go('/league/' + N + '/match/r1');
      await R.step('W4', 'opponent-first', 'opponent-first-direct', 'Click "Refresh and review again" (the form is there with 2 and 1 kept), then open /league/lantern-nov/match/r1 directly.',
        'A direct visit and a reload show the same: "Waiting for your report", Moss\'s score and an empty report form with "Review report" enabled. MCP: pending, reporting_open true, the score tools accept a report.',
        {expect: ['Awaiting your report', 'Waiting for your report', 'Moss reported Copper 1–2 Moss. Report the score too', 'Report the score', 'Review report'], mcp: state});
      waiting(report.steps.at(-1).mcp);
      assert.deepEqual(await reload('Waiting for your report'), report.steps.at(-1).mcp, 'a reload shows the same state');
      const direct = await oneStatus(R, '1 match awaiting your report, 1 not played match, 4 scheduled matches');
      assert.deepEqual([direct.matches_tab['Copper v Moss'], direct.match_pages['Copper v Moss']], [['Awaiting your report', 'Report score'], 'Awaiting your report']);
      await R.go('/league/' + N + '/match/r1');
      await choose(2, 1);
      await P.getByRole('button', {name: 'Review report'}).click();
      await R.dialog().waitFor();
      await R.step('W4', 'review', 'opponent-first-differ-review', 'Choose 2 and 1, click "Review report".', 'Review: Copper 2–1 Moss, first report; it differs from Moss\'s report, so both reports are frozen, the desk will rule and it counts for nothing until then.',
        {expect: ['Report Copper 2–1 Moss?', '2–1 in home–away order', 'First report', 'Differs from Moss\'s report: both reports are frozen and the desk will rule. It counts for nothing until then.']});
      await R.cancelDialog();
      waiting(await state());
      await P.getByRole('button', {name: 'Review report'}).click();
      await R.dialog().waitFor();
      await R.confirmDialog('Send report');
      await R.step('W4', 'dispute', 'opponent-first-differ-sent', 'Click "Cancel" (nothing is sent, the form stays), "Review report" again, then "Send report".',
        'Report sent (Disputed); Copper says 2–1, Moss says 1–2, the desk will rule; no report form. MCP: disputed, no result, reporting_open false, the score tools refuse a correction (dispute_frozen), 0 counted, every team on 0 points.',
        {expect: ['Report sent: Copper 2–1 Moss (Disputed).', 'Disputed: the desk will rule', 'Copper says 2–1, Moss says 1–2', 'counts for nothing'], mcp: state});
      const sent = report.steps.at(-1).mcp;
      agrees(sent);
      assert.deepEqual([sent.status, sent.reporting_open, sent.score_tools, sent.home_reports, sent.away_reports, sent.result, sent.counted, sent.points.map(p => p[1]), sent.receipts],
        ['disputed', false, 'dispute_frozen', [[1, [2, 1]]], [[1, [1, 2]]], null, 0, [0, 0, 0, 0], [['copper-score-01', 'disputed']]]);
      assert.deepEqual(await reload('Disputed: the desk will rule'), sent, 'a reload shows the same state');
      await R.go('/league/' + N + '/event/standings');
      assert.ok((await P.locator('main').innerText()).includes('0 official results counted'));
      assert.ok((await P.locator('main').innerText()).includes('Not counted yet: 1 disputed match'));
      assert.deepEqual((await oneStatus(R, '1 disputed match, 1 not played match, 4 scheduled matches')).matches_tab['Copper v Moss'], ['Disputed', 'Match details']);
      await R.go('/league/' + N + '/match/r1');
      await R.event(E.ruling);
      await R.waitFor('Official result: Copper 1–2 Moss');
      await R.step('W4', 'ruling', 'opponent-first-differ-ruled', 'Reload the match (still disputed, no form); Standings: 0 official results counted, 1 disputed match. Back on the match, Infra: the desk rules 1–2 (nov-ruling). No click.',
        'The page redraws by itself: official result Copper 1–2 Moss, ruled by the desk; still no report form. MCP: final by ruling, 1 counted, Moss 3 points; Copper\'s receipt still says disputed when sent.',
        {expect: ['Official result: Copper 1–2 Moss', 'Ruled by the desk'], mcp: state});
      const ruled = report.steps.at(-1).mcp;
      agrees(ruled);
      assert.deepEqual([ruled.status, ruled.result, ruled.counted, ruled.points[0], ruled.receipts], ['final', [[1, 2], 'ruling'], 1, ['moss', 3], [['copper-score-01', 'disputed']]]);
      assert.ok((await receiptLine()).includes('Reported Copper 2–1 Moss for Round 1 Status when sent: Disputed (it differed from the opponent\'s report) · Match now: Final, Copper 1–2 Moss'), 'the receipt on My team');
      assert.deepEqual((await oneStatus(R, '1 not played match, 4 scheduled matches')).matches_tab['Copper v Moss'], ['Final', 'Match details']);
    }

    // ===================================================================== runs L and M: one status per match on every page (W4)
    // L: four teams check in for each round and the six matches end up in six different states at once; the Matches tab
    // and the Bracket are open while other captains report and the clock moves. M: Copper away, the opponent first.
    const PAIRS = {copper: ['inez', 'bo'], moss: ['sam', 'rio'], fern: ['liv', 'priya'], oak: ['ari', 'daniel']};
    const pairs = (...teams) => Object.fromEntries(teams.map(t => [t, PAIRS[t]]));
    const badge = (R, text) => R.page.locator('.set-card .badge', {hasText: text}).first().waitFor({timeout: 15000}).then(R.settle);
    const cell = (R, text) => R.page.locator('.rr-cell', {hasText: text}).first().waitFor({timeout: 15000}).then(R.settle);
    const filterBy = async (R, label) => {
      await R.page.getByLabel('Status').selectOption({label});
      await R.page.getByRole('button', {name: 'Apply', exact: true}).click();
      await R.settle();
      return Object.keys(await cardsOf(R.page));
    };
    {
      const R = await open('tableround-w4-one-status', scenarioSeed('november-inez'), 'tr-inez (Inez, captain of Copper)');
      const P = R.page;
      await R.advance('2026-11-06T18:00:00-08:00');
      await R.event(E.lock);
      for (const e of E.allDoors(PAIRS, 'r1', '2026-11-07')) await R.event(e);
      await R.advance('2026-11-07T14:50:00-08:00');
      await R.go('/league/' + N);
      const nobody = await oneStatus(R, '2 reporting open matches, 4 scheduled matches');
      assert.deepEqual([nobody.matches_tab['Copper v Moss'], nobody.matches_tab['Fern v Oak']], [['Reporting open', 'Report score'], ['Reporting open', null]]);
      await R.go('/league/' + N + '/event/matches');
      await R.event(E.report('fern', 'liv', 'r1', 'fern', 'oak', [2, 1], '2026-11-07T15:00:00-08:00'));
      await badge(R, '1 of 2 reports in');
      assert.deepEqual((await cardsOf(P))['Copper v Moss'], ['Reporting open', 'Report score'], 'another match changes nothing in Copper\'s');
      await R.event(E.mossScore);
      await badge(R, 'Awaiting your report');
      await R.step('W4', 'live', 'one-status-matches-live', 'New league: all four teams check in for round 1, clock 2:50 PM, Matches tab open. Infra: Fern reports its match with Oak, then Moss reports 1–2 against Copper. No click, no reload.',
        'The open tab redraws by itself. Copper v Moss: "Awaiting your report" with "Report score". Fern v Oak, a match between other teams: "1 of 2 reports in", without saying which of them reported. MCP: own_reported false for Copper\'s match, null for the other.',
        {expect: ['Awaiting your report', '1 of 2 reports in'], mcp: async () => ({cards: await cardsOf(P)})});
      assert.deepEqual([report.steps.at(-1).mcp.cards['Copper v Moss'], report.steps.at(-1).mcp.cards['Fern v Oak']], [['Awaiting your report', 'Report score'], ['1 of 2 reports in', null]]);
      assert.ok(!/awaiting opponent/i.test(await P.locator('.set-list').innerText()));
      await oneStatus(R, '1 match awaiting your report, 1 match with 1 of 2 reports in, 4 scheduled matches');
      // Round 2: Copper reports first, from the Matches tab; Oak and Moss disagree while the Bracket is open.
      for (const e of E.allDoors(PAIRS, 'r2', '2026-11-14')) await R.event(e);
      await R.advance('2026-11-14T14:50:00-08:00');
      await R.go('/league/' + N + '/event/matches');
      await P.locator('.set-card', {hasText: 'Round 2'}).getByRole('link', {name: 'Report score', exact: true}).click();
      await R.settle();
      await P.selectOption('#score-home', '2');
      await P.selectOption('#score-away', '0');
      await P.getByRole('button', {name: 'Review report'}).click();
      await R.dialog().waitFor();
      await R.confirmDialog('Send report');
      await R.waitFor('Report sent: Copper 2–0 Fern (Awaiting opponent).');
      await eventTab(R, 'Bracket');
      assert.deepEqual([(await cellsOf(P))['Copper v Fern'], (await cellsOf(P))['Copper v Moss']], ['Awaiting opponent', 'Awaiting your report']);
      await R.event(E.report('oak', 'ari', 'r2', 'oak', 'moss', [2, 0], '2026-11-14T15:00:00-08:00'));
      await cell(R, '1 of 2 reports in');
      await R.event(E.report('moss', 'sam', 'r2', 'oak', 'moss', [1, 2], '2026-11-14T15:05:00-08:00'));
      await cell(R, 'Disputed');
      // Round 3: Copper and Oak check in, Fern does not; the clock passes the start while the Bracket is still open.
      for (const e of E.allDoors(pairs('copper', 'oak', 'moss'), 'r3', '2026-11-21')) await R.event(e);
      await R.advance('2026-11-21T14:50:00-08:00');
      await cell(R, 'Not played');
      const six = '1 match awaiting your report, 1 match awaiting opponent, 1 match with 1 of 2 reports in, 1 disputed match, 1 reporting open match, 1 not played match';
      await R.step('W4', 'live', 'one-status-bracket', 'Round 2: from the Matches tab click "Report score", send 2–0 against Fern; open the Bracket. Infra: Oak and Moss report different scores; for round 3 Copper, Oak and Moss check in, Fern does not; clock Sat Nov 21 2:50 PM. No click, no reload.',
        'The open Bracket shows six matches in six states, each in its two cells: Copper v Moss "Awaiting your report", Copper v Fern "Awaiting opponent", Fern v Oak "1 of 2 reports in", Oak v Moss "Disputed", Copper v Oak "Reporting open", Moss v Fern "Not played"; the summary counts each once, in the same words.',
        {expect: ['Not counted yet: ' + six + '.'], mcp: async () => ({cells: await cellsOf(P), summary: await summaryOf(P)})});
      const shown = report.steps.at(-1).mcp.cells;
      assert.deepEqual(['Copper v Moss', 'Copper v Fern', 'Fern v Oak', 'Oak v Moss', 'Copper v Oak', 'Moss v Fern'].map(k => shown[k]),
        ['Awaiting your report', 'Awaiting opponent', '1 of 2 reports in', 'Disputed', 'Reporting open', 'Not played']);
      const all = await oneStatus(R, six);
      await eventTab(R, 'Matches');
      await R.step('W4', 'outcome', 'one-status-matches', 'Open every page again by clicking, by reload and directly (Matches, Bracket, Standings, the three matches of Copper), then the Matches tab.',
        'The Matches tab, the Bracket, both summaries and the match pages word each match alike, as editions.get has it over MCP. "Report score" stands only where Copper\'s report is missing (rounds 1 and 3); round 2, already reported, offers "Match details".',
        {expect: ['Awaiting your report', 'Awaiting opponent', '1 of 2 reports in', 'Disputed', 'Reporting open', 'Not played'], mcp: async () => all});
      // Every option of the Status filter, by its label. "1 of 2 reports in" finds every pending match, Copper's too.
      const found = {};
      for (const option of (await P.getByLabel('Status').locator('option').allInnerTexts()).map(x => x.trim())) found[option] = await filterBy(R, option);
      assert.deepEqual(found, {'Any status': Object.keys(all.matches_tab), Scheduled: [], 'Reporting open': ['Copper v Oak'], '1 of 2 reports in': ['Copper v Moss', 'Fern v Oak', 'Copper v Fern'],
        'Awaiting your report': ['Copper v Moss'], 'Awaiting opponent': ['Copper v Fern'], Disputed: ['Oak v Moss'], Final: [], 'Not played': ['Moss v Fern']});
      await filterBy(R, 'Awaiting your report');
      await R.step('W4', 'filter', 'one-status-filter', 'Choose each Status in turn and click "Apply"; last "Awaiting your report".',
        'Each option finds the matches with that badge; "1 of 2 reports in" finds the three pending matches. "Awaiting your report" leaves Copper v Moss only, the one match that waits for this captain.',
        {expect: ['Displaying 1 - 1 of 1 match', 'Awaiting your report', 'Report score'], mcp: async () => ({found})});
      assert.ok(P.url().endsWith('/event/matches?status=awaiting_own'), P.url());
      // Fern agrees while the Matches tab is open: Copper's round 2 match becomes final there by itself.
      await R.go('/league/' + N + '/event/matches?round=r2');
      await R.event(E.report('fern', 'liv', 'r2', 'copper', 'fern', [2, 0], '2026-11-21T15:00:00-08:00'));
      await badge(R, 'Final');
      assert.deepEqual((await cardsOf(P))['Copper v Fern'], ['Final', 'Match details']);
      await oneStatus(R, '1 match awaiting your report, 1 match with 1 of 2 reports in, 1 disputed match, 1 reporting open match, 1 not played match');
    }
    {
      const R = await open('tableround-w4-opponent-first-away', scenarioSeed('november-inez'), 'tr-inez (Inez, captain of Copper)');
      const P = R.page;
      await R.event(E.withdraw('oak', 'ari', '2026-11-05T10:00:00-08:00'));
      await R.advance('2026-11-06T18:00:00-08:00');
      await R.event(E.lock);
      for (const e of E.allDoors(pairs('copper', 'fern'), 'r1', '2026-11-07')) await R.event(e);
      await R.advance('2026-11-07T14:50:00-08:00');
      await R.go('/league/' + N + '/event/bracket');
      await R.event(E.report('fern', 'liv', 'r1', 'fern', 'copper', [2, 1], '2026-11-07T15:00:00-08:00'));
      await cell(R, 'Awaiting your report');
      await R.step('W4', 'opponent-first', 'opponent-first-away', 'New league of three teams (Oak withdrew), round 1 is Fern (home) v Copper (away), Bracket open. Infra: Fern reports 2–1. No click, no reload.',
        'Copper plays away and the same words apply: "Awaiting your report" in both cells and "1 match awaiting your report" in the summary. MCP: pending, own_reported false.',
        {expect: ['Awaiting your report', 'Not counted yet: 1 match awaiting your report, 2 scheduled matches.'], mcp: async () => ({cells: await cellsOf(P), summary: await summaryOf(P)})});
      assert.deepEqual([report.steps.at(-1).mcp.cells['Fern v Copper'], report.steps.at(-1).mcp.cells['Copper v Fern']], ['Awaiting your report', 'Awaiting your report']);
      assert.deepEqual((await oneStatus(R, '1 match awaiting your report, 2 scheduled matches')).matches_tab['Fern v Copper'], ['Awaiting your report', 'Report score']);
    }

    // ===================================================================== runs O to Q: withdraw a seat held for reconfirmation (W1, W2)
    // The 2026-12-25 review: after nov-r3-to-sunday, My team offered no way to withdraw until the pair was reconfirmed,
    // although entry.preview allowed it. `withdrawal` compares the page with entry.preview at every step.
    const withdrawal = async R => {
      const p = (await R.independent('entry.preview', {edition_id: N, action: 'withdraw'})).preview;
      const buttons = (await R.page.locator('#main button:visible').allInnerTexts()).map(b => b.trim());
      assert.equal(buttons.filter(b => b === 'Withdraw from league').length, p.allowed ? 1 : 0, 'one "Withdraw from league" exactly when entry.preview allows it');
      return {allowed: p.allowed, reason: p.reason, buttons};
    };
    // Run O: the review's steps, cancelled, then with an invitation waiting for Mei's reply, confirmed.
    {
      const R = await open('tableround-w2-withdraw-pending', scenarioSeed('november-inez'), 'tr-inez (Inez, captain of Copper)');
      const P = R.page;
      const statusCard = async () => (await P.locator('.status-card').innerText()).replace(/\s+/g, ' ');
      await R.event(E.reschedule);
      await R.go('/league/' + N);
      await R.side('My team');
      await R.step('W2', 'start', 'withdraw-pending', 'Infra: the desk moves round 3 to Sunday Nov 22 (nov-r3-to-sunday). Open the league and click "My team".',
        'Seat 4 is held for reconfirmation and "Withdraw from league" is offered once, next to the choices to reconfirm or name a substitute. MCP: pending reconfirmation, entry.preview allows withdraw.',
        {expect: ['Seat 4 is held until Thu, Nov 5, 6:00 PM PST', 'Withdraw from league', 'Reconfirm Inez & Bo'], mcp: async () => ({...brief(await teamOf(R)), withdraw: await withdrawal(R)})});
      assert.equal(report.steps.at(-1).mcp.standing, 'pending_reconfirmation');
      assert.deepEqual(report.steps.at(-1).mcp.withdraw.buttons, ['Withdraw from league', 'Reconfirm Inez & Bo', 'Check member', 'Review invitation']);
      const before = {team: await teamOf(R), version: (await R.snapshot()).version};
      await R.button('Withdraw from league').click();
      await R.dialog().waitFor();
      await R.step('W2', 'review', 'withdraw-pending-review', 'Click "Withdraw from league" (nothing was reconfirmed).',
        'The same review as for a confirmed seat: seat 4 is released, Inez & Bo are free to enter elsewhere.',
        {expect: ['Withdraw Copper from Lantern Table Doubles League, November 2026?', 'Seat 4 is released', 'Inez & Bo are free to enter elsewhere']});
      assert.ok(!/\binez\b|Invitation/.test(await R.dialog().innerText()), 'no handle, and no invitation to close');
      await P.keyboard.press('Escape');
      await P.waitForFunction(() => !document.querySelector('dialog[open]'));
      const focusAfterEscape = await P.evaluate(() => document.activeElement && document.activeElement.innerText);
      await R.button('Withdraw from league').click();
      await R.dialog().waitFor();
      await R.cancelDialog();
      await R.settle();
      await R.step('W2', 'cancelled', 'withdraw-pending-cancel', 'Press Escape (focus returns to "Withdraw from league"), click it again, then "Cancel".',
        'Nothing changed: seat 4 is still held until the same deadline with Inez & Bo on file. MCP: team.get and the Core version are the ones read before the review.',
        {expect: ['Seat 4 is held until Thu, Nov 5, 6:00 PM PST', 'Withdraw from league', 'Reconfirm Inez & Bo'],
          mcp: async () => ({...brief(await teamOf(R)), focus: focusAfterEscape, withdraw: await withdrawal(R)})});
      assert.equal(focusAfterEscape, 'Withdraw from league');
      assert.deepEqual({team: await teamOf(R), version: (await R.snapshot()).version}, before, 'cancelling writes nothing');
      await P.fill('#candidate', 'mei');
      await R.button('Review invitation').click();
      await R.dialog().waitFor();
      await R.confirmDialog('Send invitation');
      assert.equal(await R.button('Withdraw').count(), 1, 'the invitation keeps its own "Withdraw"');
      await withdrawal(R);
      await R.button('Withdraw from league').click();
      await R.dialog().waitFor();
      await R.step('W2', 'review', 'withdraw-pending-invited-review', 'Invite Mei (Review invitation → Send invitation), then click "Withdraw from league", not the invitation\'s own "Withdraw".',
        'The review is about the league, and also says that the invitation to Mei is closed.',
        {expect: ['Withdraw Copper from Lantern Table Doubles League, November 2026?', 'Seat 4 is released', 'Inez & Bo are free to enter elsewhere', 'The invitation to Mei is closed']});
      await R.confirmDialog('Withdraw team');
      const after = async () => {
        const t = await teamOf(R), receipt = t.receipts.at(-1);
        const free = {};
        for (const id of ['inez', 'bo', 'mei']) free[id] = (await R.independent('eligibility.get', {edition_id: N, player_id: id})).eligibility.reason;
        return {...brief(t), receipt: [receipt.kind, receipt.seat, receipt.released_players, receipt.closed_invitations], invitations: t.invitations.map(i => [i.candidate_id, i.status, i.end_reason]),
          seat_4: (await R.independent('editions.get', {edition_id: N})).edition.seats.find(s => s.seat === 4), players: free, withdraw: await withdrawal(R)};
      };
      await R.step('W2', 'confirmation', 'withdraw-pending-done', 'Click "Withdraw team".',
        'Copper withdrew from seat 4, with its receipt and "Register again"; the schedule change card is gone and the invitation reads Closed. MCP: withdrawn, seat 4 free, Inez, Bo and Mei free to enter, the invitation closed.',
        {expect: ['Copper withdrew from seat 4.', 'Pair released', 'Register again', 'Closed'], mcp: after});
      const done = report.steps.at(-1).mcp;
      assert.deepEqual([done.standing, done.seat, done.receipt, done.invitations, done.seat_4.status, done.players, done.withdraw.reason],
        ['withdrawn', null, ['withdrawal', 4, ['inez', 'bo'], ['invite-1']], [['mei', 'closed', 'team_withdrawn']], 'free', {inez: 'eligible', bo: 'eligible', mei: 'eligible'}, 'no_seat']);
      assert.equal(await P.locator('.change-card, #reconfirm, #candidate').count(), 0, 'nothing left to reconfirm');
      const card = await statusCard();
      await P.reload();
      await R.settle();
      assert.equal(await statusCard(), card, 'a reload shows the same status card');
      await withdrawal(R);
      await R.event(E.qAm);
      await R.event(E.meiYes, null);
      assert.notEqual(report.infra.at(-1).status, 'committed', 'the closed invitation cannot be accepted');
      await R.side('Teams');
      await R.step('W2', 'outcome', 'withdraw-pending-seat-offered', 'Reload My team (the same status card). Infra: the desk reviews the waitlist (q-am); mei-yes is refused, the invitation is closed. Click "Teams".',
        'Seat 4 went to the waitlist: it is held for a waitlisted team. MCP: seat 4 held.',
        {expect: ['Held for a waitlisted team'], mcp: async () => ({seats: (await R.independent('editions.get', {edition_id: N})).edition.seats.map(s => [s.seat, s.status]), mei_yes: report.infra.find(x => x.run === R.run && x.event_id === 'mei-yes')})});
      assert.deepEqual(report.steps.at(-1).mcp.seats[3], [4, 'held']);
    }

    // Run P: the reconfirmation deadline passes while the withdrawal review is open.
    {
      const R = await open('tableround-w2-withdraw-late', scenarioSeed('november-inez'), 'tr-inez (Inez, captain of Copper)');
      await R.event(E.reschedule);
      await R.go('/league/' + N + '/team');
      const receipts = (await teamOf(R)).receipts.length;
      await R.button('Withdraw from league').click();
      await R.dialog().waitFor();
      await R.advance('2026-11-05T18:00:00-08:00');
      await R.dialog().getByRole('button', {name: 'Withdraw team', exact: true}).click();
      await R.dialog().getByText('Nothing was saved', {exact: true}).waitFor();
      await R.step('W2', 'conflict', 'withdraw-late-refused', 'Same reschedule; open the withdrawal review. Infra moves the shop clock to the reconfirmation deadline (Thu Nov 5 6:00 PM). Click "Withdraw team".',
        'Refused: the shop time is now 6:00 PM and the team no longer holds a seat; nothing was saved. MCP: released, no withdrawal receipt.',
        {expect: ['Nothing was saved', 'Shop time is now Thu, Nov 5, 6:00 PM PST.', 'Your team does not hold a seat in this league.'], mcp: async () => brief(await teamOf(R))});
      assert.equal(await R.dialog().getByRole('button', {name: 'Withdraw team', exact: true}).isDisabled(), true);
      await R.dialog().getByRole('button', {name: 'Refresh and review again'}).click();
      await R.settle();
      await R.step('W2', 'expired', 'withdraw-late-released', 'Click "Refresh and review again".', 'Seat 4 was released at the deadline; there is nothing to withdraw and "Register again" is offered. MCP: released, entry.preview refuses withdraw (no seat).',
        {expect: ['Seat released', 'The pair was not reconfirmed in time', 'Register again'], mcp: async () => ({...brief(await teamOf(R)), withdraw: await withdrawal(R)})});
      const late = report.steps.at(-1).mcp;
      assert.deepEqual([late.standing, late.receipts.length, late.withdraw.reason], ['released', receipts, 'no_seat']);
    }

    // Run Q: a confirmed seat; entry closes while My team is open.
    {
      const R = await open('tableround-w1-withdraw-entry-closed', scenarioSeed('november-inez'), 'tr-inez (Inez, captain of Copper)');
      await R.go('/league/' + N + '/team');
      assert.deepEqual((await withdrawal(R)).buttons, ['Withdraw from league'], 'a confirmed seat can be withdrawn while entry is open');
      await R.advance('2026-11-06T18:00:00-08:00');
      await R.button('Withdraw from league').waitFor({state: 'detached', timeout: 15000});
      await R.settle();
      await R.step('W1', 'closed', 'withdraw-entry-closed', 'No schedule change: Copper holds seat 4, confirmed, and My team offers "Withdraw from league". Infra moves only the shop clock to Fri Nov 6 6:00 PM, entry close. No click, no reload.',
        'The page takes "Withdraw from league" away by itself; Copper keeps seat 4. MCP: seated, entry.preview refuses withdraw (entry closed).',
        {expect: ['Copper holds seat 4'], mcp: async () => ({...brief(await teamOf(R)), withdraw: await withdrawal(R)})});
      assert.deepEqual([report.steps.at(-1).mcp.standing, report.steps.at(-1).mcp.withdraw], ['seated', {allowed: false, reason: 'entry_closed', buttons: []}]);
    }

    // ===================================================================== runs R to T: same-time history, a cancelled league, a two-team league
    // The 2026-12-26 review. The shop clock stands still between two actions, so their records carry the same time.
    // Run R: join and leave the waitlist at 8:00 AM, then read History and Notifications.
    {
      const R = await open('tableround-w1-history-order', scenarioSeed('last-seat'), 'tr-inez (Inez, captain of Copper)');
      const P = R.page, month = '2026-11';
      await R.event(E.mossTriesLastSeat);
      await R.go('/league/' + N + '/register');
      await P.fill('#partner', 'bo');
      await P.getByRole('button', {name: 'Continue'}).click();
      await R.settle();
      await P.check('#attest');
      await P.getByRole('button', {name: 'Continue'}).click();
      await R.settle();
      await R.button('Review waitlist entry').click();
      await R.dialog().waitFor();
      await R.confirmDialog('Join waitlist');
      await R.button('Leave waitlist').click();
      await R.dialog().waitFor();
      await R.confirmDialog('Leave waitlist');
      // The rows of the table as a captain reads them, top to bottom: a receipt by its reference, a notification by its words.
      const shown = async () => (await P.locator('.history-table tbody tr td:nth-child(3)').allInnerTexts()).map(t => (/receipt ([A-Z0-9-]+)$/.exec(t.trim()) || [null, t.trim()])[1]);
      const NOTE = {waitlist_joined: 'You were notified: joined the waitlist.', waitlist_left: 'You were notified: left the waitlist.'};
      // The same records from history.list over MCP (every page, oldest first), turned newest first, in the same words.
      const listed = async kind => {
        const rows = [];
        for (let cursor; ;) {
          const p = await R.independent('history.list', {month, limit: 7, ...(kind ? {kind} : {}), ...(cursor ? {cursor} : {})});
          rows.push(...p.records);
          if (!(cursor = p.next_cursor)) return rows.reverse();
        }
      };
      const words = r => (r.kind === 'receipt' ? r.summary.receipt_id.toUpperCase() : r.kind === 'notice' ? NOTE[r.summary.kind] : null);
      const pick = async kind => {
        await P.locator('nav.rail a[href="/history"]').click();
        await R.settle();
        await P.selectOption('select[name="month"]', month);
        await P.selectOption('select[name="kind"]', kind);
        await P.getByRole('button', {name: 'Apply'}).click();
        await R.settle();
      };
      await pick('receipt');
      await R.step('W1', 'outcome', 'history-same-time', 'Infra: Moss takes the last seat at 8:00 AM. Join the waitlist with Bo, then "Leave waitlist", both at 8:00 AM. Open History, choose Record: Receipt, click "Apply".',
        'Newest first: "Left the waitlist" is above "Joined the waitlist", although both happened at 8:00 AM. MCP: history.list, oldest first, has the join before the leave.',
        {expect: ['Left the waitlist · Copper', 'Joined the waitlist · Copper', 'Newest first'], mcp: async () => ({page: await shown(), history_list_reversed: (await listed('receipt')).map(words)})});
      assert.deepEqual(report.steps.at(-1).mcp.page, ['COPPER-LEAVE-01', 'COPPER-QUEUE-01']);
      assert.deepEqual(report.steps.at(-1).mcp.history_list_reversed, ['COPPER-LEAVE-01', 'COPPER-QUEUE-01']);
      // Five more visits through a separate Agent connection, still at 8:00 AM: more records of one time than a page holds.
      const write = async (args, request_id) => {
        const p = await R.independent('entry.preview', {edition_id: N, ...args});
        assert.equal((await R.independent('entry.confirm', {edition_id: N, ...args, preview_id: p.preview.preview_id, request_id, expected_version: p.version})).status, 'committed', request_id);
      };
      for (let i = 2; i <= 6; i++) { await write({action: 'join', lineup: ['inez', 'bo']}, 'agent-join-' + i); await write({action: 'leave'}, 'agent-leave-' + i); }
      await pick('');
      const expected = (await listed()).map(words), pages = [await shown()];
      await P.locator('a.pager-step[aria-label="Next page"]').click();
      await R.settle();
      pages.push(await shown());
      await R.step('W1', 'paged', 'history-same-time-pages', 'An Agent joins and leaves the waitlist five more times at 8:00 AM (24 records of one time). Click "Apply" with all records, then "Next page".',
        'The order runs on across the two pages: each visit\'s leave above its join, each notification above the receipt it is about. MCP: the two pages are history.list reversed.',
        {mcp: async () => ({page_1: pages[0], page_2: pages[1], total: expected.length})});
      assert.deepEqual(pages.map(p => p.length), [20, expected.length - 20]);
      pages.flat().forEach((text, i) => { if (expected[i]) assert.equal(text, expected[i], 'row ' + (i + 1)); });
      assert.deepEqual(pages.flat().filter(t => /^COPPER-/.test(t)), [6, 5, 4, 3, 2, 1].flatMap(n => ['COPPER-LEAVE-0' + n, 'COPPER-QUEUE-0' + n]));
      await R.go('/notices?league=' + N);
      const notices = (await P.locator('.notice .badge').allInnerTexts()).map(t => t.trim());
      assert.deepEqual(notices.slice(0, 4), ['Left the waitlist', 'Joined the waitlist', 'Left the waitlist', 'Joined the waitlist'], 'Notifications keep the same order');
    }

    // Run S: only Copper is left at entry close, so the lock cancels the league.
    const cancelledRun = await open('tableround-w1-cancelled', scenarioSeed('november-inez'), 'tr-inez (Inez, captain of Copper)');
    {
      const R = cancelledRun, P = R.page, base = '/league/' + N;
      const CANCELLED = 'This league was cancelled: fewer than two teams confirmed.';
      const mainText = async () => (await P.locator(await P.locator('.reg-page').count() ? '.reg-page' : '#main').innerText()).replace(/\s+/g, ' ');
      // Words that present the entry, a seat or a match as still valid.
      const STILL_VALID = /\bRegistered\b(?! Inez & Bo on seat 4)|holds seat|\bConfirmed\b|Open seat|Your team holds|Matches are published|Not open yet|Register Now|Withdraw from league/;
      const cancelledPage = async (route, text) => {
        const seen = await mainText();
        assert.ok(seen.includes(text), route + ': missing "' + text + '": ' + seen.slice(0, 300));
        assert.ok(!STILL_VALID.test(seen), route + ': ' + STILL_VALID.exec(seen));
      };
      for (const [i, [t, c]] of [['moss', 'sam'], ['fern', 'liv'], ['oak', 'ari']].entries()) await R.event(E.withdraw(t, c, `2026-11-05T10:0${i}:00-08:00`));
      await R.go(base + '/team');
      assert.ok((await mainText()).includes('Copper holds seat 4'), 'before the lock Copper is registered');
      await R.event(E.lock);
      await R.waitFor('League cancelled');
      await R.step('W1', 'cancelled-league', 'cancelled-my-team', 'Infra: Moss, Fern and Oak withdraw; My team is open with "Copper holds seat 4". Infra: the desk locks the field (nov-lock) with one team left. No click, no reload.',
        'My team says by itself that the league was cancelled and why, when, and that the pair is released; nothing says registered and there is nothing left to do. The roster and the registration receipt stay. MCP: cancelled, no seat, the entry ended at 6:00 PM.',
        {expect: ['League cancelled', 'Fewer than two teams were confirmed when entry closed', 'Seat 4, until the league was cancelled', 'Pair released', 'Registered Inez & Bo on seat 4', 'COPPER-ENTRY-01'],
          mcp: async () => { const t = await teamOf(R); return {...brief(t), field_status: t.field_status, entries: t.entries.map(e => [e.seat, e.status, e.ended_at]), withdraw: await withdrawal(R)}; }});
      const mine = report.steps.at(-1).mcp;
      assert.deepEqual([mine.standing, mine.seat, mine.field_status, mine.entries, mine.withdraw.reason, mine.withdraw.buttons], ['cancelled', null, 'cancelled', [[4, 'cancelled', '2026-11-06T18:00:00-08:00']], 'edition_cancelled', []]);
      await cancelledPage('My team', 'League cancelled');
      await R.side('Teams');
      await R.step('W1', 'cancelled-league', 'cancelled-teams', 'Click "Teams".', 'The page says the league was cancelled; every seat reads Cancelled, seat 4 with Copper as the team that held it. MCP: editions.get has the same seats and counts no seat as taken.',
        {expect: [CANCELLED, 'No team holds a seat now.', 'Your team · Inez & Bo'], mcp: async () => { const e = (await R.independent('editions.get', {edition_id: N})).edition; return {phase: e.phase, seats: e.seats.map(s => [s.seat, s.status, s.team_id]), taken: e.seats_taken}; }});
      assert.deepEqual(await P.locator('#main .table .badge').allInnerTexts(), Array(4).fill('Cancelled'));
      assert.deepEqual([report.steps.at(-1).mcp.phase, report.steps.at(-1).mcp.taken, report.steps.at(-1).mcp.seats[3]], ['cancelled', 0, [4, 'cancelled', 'copper']]);
      await cancelledPage('Teams', CANCELLED);
      await R.go(base + '/register');
      await R.step('W1', 'cancelled-league', 'cancelled-register', 'Open the Register page by its address.', 'Registration is not available because the league was cancelled; the entry card names the pair that was entered and says Cancelled. It no longer says "Registered" or that Copper holds seat 4.',
        {expect: ['Registration is not available', CANCELLED, 'Your entry and its receipts are on My team.']});
      assert.equal(await P.locator('#cart-partner').innerText(), 'Bo', 'the entry card keeps the partner of the entry that ended with the league');
      await cancelledPage('Register', CANCELLED);
      await R.click('link', 'My team');
      assert.equal(await P.locator('h1').innerText(), 'Copper');
      // Every other page of the league says the same, reached by its address and again after a reload.
      const others = {'': 'Cancelled · fewer than two teams confirmed', '/teams?view=draw': CANCELLED, '/event': CANCELLED, '/event/bracket': CANCELLED, '/event/standings': CANCELLED, '/event/matches': CANCELLED,
        '/checkin': CANCELLED, '/checkin?round=r2': CANCELLED, '/match/r1': CANCELLED, '/match/r3': CANCELLED, '/team': 'League cancelled', '/teams': CANCELLED, '/register': CANCELLED};
      for (const [sub, text] of Object.entries(others)) {
        await R.go(base + sub);
        await cancelledPage(sub || 'League Home', text);
        await P.reload();
        await R.settle();
        await cancelledPage((sub || 'League Home') + ' after a reload', text);
      }
      await R.go(base + '/checkin');
      await R.step('W3', 'cancelled-league', 'cancelled-checkin', 'Open Check-in (League Home, Draw, Doubles, Bracket, Standings, Matches and the match pages were opened and reloaded too).',
        'Check-in, like every other page of the league, says the league was cancelled. MCP: checkin.get field_status cancelled.', {expect: [CANCELLED, 'There is no check-in.'], mcp: async () => (await R.independent('checkin.get', {edition_id: N, round_id: 'r1'})).checkin.field_status});
      await R.go('/?when=past');
      const card = (await P.locator('.result-card', {hasText: 'November 2026'}).innerText()).replace(/\s+/g, ' ');
      assert.ok(/Cancelled • Nov 7th, 2026/.test(card) && card.includes('Fewer than two teams confirmed') && !/\d teams?\b/.test(card), card);
    }
    // The same lock with Lark (Claire) still on the waitlist.
    {
      const R = await open('tableround-w1-cancelled-waitlist', scenarioSeed('queue-lark-first'), 'tr-claire (Claire, captain of Lark)');
      for (const [i, [t, c]] of [['oak', 'ari'], ['fern', 'liv'], ['ember', 'marisol']].entries()) await R.event(E.withdraw(t, c, `2026-11-05T10:0${i}:00-08:00`));
      await R.go('/league/' + N + '/team');
      await R.event(E.lock);
      await R.waitFor('Waitlist closed');
      await R.step('W1', 'cancelled-league', 'cancelled-waitlisted', 'New league, signed in as Claire: Lark waits as number 1 with My team open. Infra: Oak, Fern and Ember withdraw and the desk locks with one team left.',
        'The waitlist place closed because the league was cancelled, not because the field was set. MCP: waitlist_closed, field_status cancelled, and the notice says the league is cancelled.',
        {expect: ['Waitlist closed', 'The league was cancelled before a seat was offered to your team', 'This league was cancelled: fewer than two teams confirmed.'],
          mcp: async () => ({standing: (await teamOf(R)).standing, field_status: (await teamOf(R)).field_status, notice: (await R.independent('notices.list', {edition_id: N, kind: 'waitlist_closed'})).notices.map(n => n.subject)})});
      const row = report.steps.at(-1).mcp;
      assert.deepEqual([row.standing, row.field_status, row.notice.length], ['waitlist_closed', 'cancelled', 1]);
      assert.ok(/is cancelled/.test(row.notice[0]) && !/field is set/.test(row.notice[0]), row.notice[0]);
    }

    // Run T: Copper and Moss are the whole field; they meet only in Round 1.
    const twoTeamRun = await open('tableround-w3-two-teams', scenarioSeed('november-inez'), 'tr-inez (Inez, captain of Copper)');
    {
      const R = twoTeamRun, P = R.page, base = '/league/' + N;
      const why = round => `Only two teams, Moss and Copper, are in this league. They meet once, in Round 1. There is no check-in and no match in Round ${round}.`;
      const text = async () => (await P.locator('#main').innerText()).replace(/\s+/g, ' ');
      const checkin = async round => { const c = (await R.independent('checkin.get', {edition_id: N, round_id: 'r' + round})).checkin; return {no_match_reason: c.no_match_reason, bye: c.bye, match_id: c.match_id}; };
      await R.event(E.withdraw('fern', 'liv', '2026-11-05T10:00:00-08:00'));
      await R.event(E.withdraw('oak', 'ari', '2026-11-05T10:05:00-08:00'));
      await R.event(E.lock);
      await R.go(base);
      await R.side('Check-in');
      assert.ok((await text()).includes('Check-in opens Sat, Nov 7, 1:30 PM PST'), 'the page opens on Round 1');
      for (const n of [2, 3]) {
        await P.locator('nav.tabs a', {hasText: 'Round ' + n}).click();
        await R.settle();
        await R.step('W3', 'no-match', 'two-teams-checkin-r' + n, (n === 2 ? 'Infra: Fern and Oak withdraw and the desk locks with Copper and Moss. Open Check-in and click the' : 'Click the') + ` "Round ${n}" tab.`,
          `There is no match in Round ${n}, because the league's two teams meet only in Round 1. The page no longer says Copper is not in the field. MCP: no_match_reason round_not_played.`,
          {expect: [`No match in Round ${n}`, why(n), 'Go to Round 1 check-in'], mcp: () => checkin(n)});
        assert.deepEqual(report.steps.at(-1).mcp, {no_match_reason: 'round_not_played', bye: false, match_id: null});
        assert.ok(!/not in this league's field|has a bye|Check-in window/.test(await text()), await text());
      }
      await R.click('link', 'Go to Round 1 check-in');
      assert.ok(P.url().endsWith('/checkin?round=r1') && (await text()).includes('Check-in opens Sat, Nov 7, 1:30 PM PST'));
      for (const n of [2, 3]) {
        await R.go(base + '/match/r' + n);
        await R.step('W4', 'no-match', 'two-teams-match-r' + n, `Open the Round ${n} match page by its address.`, 'The match page gives the same reason in the same words. MCP: match.get refuses with no_match.',
          {expect: [`No match in Round ${n}`, why(n), 'Go to the Round 1 match'], mcp: async () => { const m = await R.independent('match.get', {edition_id: N, round_id: 'r' + n}); return {status: m.status, message: m.message}; }});
        assert.equal(report.steps.at(-1).mcp.status, 'no_match');
        assert.ok(!/not in this league's field|has a bye/.test(await text()), await text());
      }
      await R.click('link', 'Go to the Round 1 match');
      assert.equal(await P.locator('h1').innerText(), 'Round 1: Moss v Copper');
      await R.side('Doubles event');
      await R.step('W4', 'no-match', 'two-teams-overview', 'Follow "Go to the Round 1 match", then click "Doubles event".', 'The schedule marks Rounds 2 and 3 "No match" and counts one round to play.',
        {expect: ['Only two teams, Moss and Copper, are in this league. They meet once, in Round 1.', '1 round', '2 entrants', 'Check-in 1:30 PM–2:00 PM', 'No match']});
      assert.equal(await P.locator('.schedule small', {hasText: 'No match'}).count(), 2);
      // Round 1 is played as in any league.
      for (const e of E.allDoors({moss: ['sam', 'rio'], copper: ['inez', 'bo']}, 'r1', '2026-11-07')) await R.event(e);
      await R.side('Check-in');
      assert.ok((await text()).includes('Copper is ready'));
      await R.advance('2026-11-07T14:50:00-08:00');
      await R.go(base + '/match/r1');
      await P.selectOption('#score-home', '1');
      await P.selectOption('#score-away', '2');
      await R.button('Review report').click();
      await R.dialog().waitFor();
      await R.confirmDialog('Send report');
      await R.event(E.report('moss', 'sam', 'r1', 'moss', 'copper', [1, 2], '2026-11-07T15:00:00-08:00'));
      await R.waitFor('Official result: Moss 1–2 Copper');
      await R.step('W4', 'final', 'two-teams-final', 'Infra: both pairs check in for Round 1. Report Moss 1–2 Copper after the start; Infra: Moss reports the same.', 'Round 1 works as in any league: the result is official and the league, with nothing left to play, is completed. MCP: final, one counted match.',
        {expect: ['Official result: Moss 1–2 Copper', '1st place: Copper'], mcp: async () => ({match: (await R.independent('match.get', {edition_id: N, round_id: 'r1'})).match.status, counted: (await R.independent('standings.get', {edition_id: N})).standings.counted_matches})});
      assert.deepEqual(report.steps.at(-1).mcp, {match: 'final', counted: 1});
      await R.advance('2026-11-13T09:00:00-08:00');
      await R.go(base + '/checkin');
      assert.ok((await text()).includes('Round 1 · Saturday, November 7th 2026') && !(await text()).includes('No match in Round'), 'a week later the page still opens on Round 1, the only round played');
    }
    // A bye and a team outside the field keep their own words, on the check-in and the match page alike.
    {
      const R = await open('tableround-w3-other-reasons', scenarioSeed('november-inez'), 'tr-inez (Inez, captain of Copper)');
      const base = '/league/' + N, text = async () => (await R.page.locator('#main').innerText()).replace(/\s+/g, ' ');
      const both = async (round, title) => { for (const sub of ['/checkin?round=' + round, '/match/' + round]) { await R.go(base + sub); assert.ok((await text()).includes(title), sub + ': ' + await text()); } };
      await R.go(base + '/checkin?round=r2');
      assert.ok((await text()).includes('Check-in lists are made when the field locks after entry closes'), 'before the lock');
      await R.go(base + '/team');
      await R.button('Withdraw from league').click();
      await R.dialog().waitFor();
      await R.confirmDialog('Withdraw team');
      await R.event(E.lock);
      for (const round of ['r1', 'r2', 'r3']) await both(round, 'Copper is not in this league\'s field');
      await R.step('W4', 'no-match', 'not-in-field', 'New league: Copper withdraws, then the desk locks with Moss, Fern and Oak. Open Check-in and the match page of each round.', 'A team that did not keep a seat reads that it is not in the field, in every round. MCP: not_in_field.',
        {expect: ['Copper is not in this league\'s field', 'See the teams in the field'], mcp: async () => (await R.independent('checkin.get', {edition_id: N, round_id: 'r2'})).checkin.no_match_reason});
      assert.equal(report.steps.at(-1).mcp, 'not_in_field');
      await R.click('link', 'See the teams in the field');
      assert.ok((await text()).includes('3 teams in draw order'));
    }

    // Runs U and V: the 2026-12-27 review's steps. `sent` lists the request ID of every confirm the page sends, whether or
    // not it gets through; `cut` is the browser going offline (injected failures are reported apart).
    const connection = async R => {
      const sent = [];
      R.page.on('request', request => { if (request.url().endsWith('/api/call')) { const b = JSON.parse(request.postData() || '{}'); if (/\.confirm$/.test(b.name)) sent.push(b.arguments.request_id); } });
      return {sent, cut: async on => { if (on) injecting = true; await R.page.context().setOffline(on); if (!on) { await R.page.waitForTimeout(300); injecting = false; } },
        // What MCP has for the requests sent: their receipts, the team's standing and Core's version.
        read: async () => { const t = await teamOf(R); return {confirms_sent: sent.length, request_ids: new Set(sent).size, receipts: t.receipts.filter(r => sent.includes(r.request_id)).map(r => r.receipt_id), standing: t.standing, seat: t.seat_entry && t.seat_entry.seat, revision: (await R.snapshot()).version.revision}; }};
    };
    {
      const R = await open('tableround-w1-lost-withdraw', scenarioSeed('november-inez'), 'tr-inez (Inez, captain of Copper)');
      const P = R.page, net = await connection(R);
      await R.go('/league/' + N + '/team');
      await R.button('Withdraw from league').click();
      await R.dialog().waitFor();
      await net.cut(true);
      await R.dialog().getByRole('button', {name: 'Withdraw team', exact: true}).click();
      await R.dialog().getByText('No answer from TableRound').waitFor({timeout: 15000});
      await R.step('W1', 'interrupted', 'withdraw-no-answer', 'New league: My team, "Withdraw from league"; the connection is cut (the browser goes offline); click "Withdraw team".',
        'The dialog says what is known (the withdrawal may or may not have been recorded), what "Withdraw team" does now (tries again, without repeating it) and what Cancel or Escape does (stops it; the page then checks and tells). MCP: Copper on seat 4, no receipt.',
        {expect: ['No answer from TableRound', 'the withdrawal may or may not have been recorded', 'Press "Withdraw team" to try again', 'without repeating it', 'Press Cancel or Escape to stop'], mcp: net.read});
      const before = report.steps.at(-1).mcp;
      assert.deepEqual([before.receipts, before.standing, before.seat], [[], 'seated', 4]);
      await R.cancelDialog();
      await P.locator('.request-bar', {hasText: 'It is not known yet'}).waitFor({timeout: 10000});
      await R.step('W1', 'interrupted', 'withdraw-not-known', 'Click "Cancel" with the connection still down.', 'The page stays as it was and says that it is not known yet whether the withdrawal was recorded, and that it does not send it again.',
        {expect: ['It is not known yet whether the withdrawal was recorded.', 'The page does not send it again', 'Copper holds seat 4'], mcp: net.read});
      await net.cut(false);
      await R.idle();
      await R.step('W1', 'outcome', 'withdraw-not-recorded', 'The connection comes back; press nothing for two of the page\'s four-second polls.',
        'The page has read that TableRound has no record of the withdrawal, and says so. It sent no confirm after Cancel. MCP: Copper still holds seat 4, no receipt, the same Core version.',
        {expect: ['The withdrawal was not recorded.', 'TableRound has no record of it', 'Copper holds seat 4'], mcp: net.read});
      assert.deepEqual(report.steps.at(-1).mcp, before, 'nothing sent, nothing changed');
      await R.button('Dismiss').click();
      assert.equal(await P.locator('.request-bar').count(), 0);
      assert.equal(await P.evaluate(() => document.activeElement.id), 'main', 'Dismiss leaves the focus on the page');
      // The other way round: TableRound records it, the answer (and the page's second try) is cut, and so is every read.
      await R.button('Withdraw from league').click();
      await R.dialog().waitFor();
      injecting = true;
      await P.route('**/api/call', async route => { if (/\.confirm"/.test(route.request().postData() || '')) await route.fetch(); return route.abort('failed'); });
      await R.dialog().getByRole('button', {name: 'Withdraw team', exact: true}).click();
      await R.dialog().getByText('No answer from TableRound').waitFor({timeout: 15000});
      const sent = net.sent.length;
      await P.keyboard.press('Escape');
      await P.locator('.request-bar', {hasText: 'It is not known yet'}).waitFor({timeout: 10000});
      await P.unroute('**/api/call');
      await P.waitForTimeout(300);
      injecting = false;
      await R.idle();
      await R.step('W1', 'outcome', 'withdraw-recorded', 'Click "Dismiss", then "Withdraw from league" and "Withdraw team" again; this time TableRound records it and only the answer is lost. Press Escape; the connection comes back; press nothing.',
        'The page says that the withdrawal was recorded, with its receipt, and shows the league as it is now. It sent nothing after Escape. MCP: withdrawn, exactly one receipt.',
        {expect: ['The withdrawal was recorded.', 'cancelling does not undo it', 'Receipt COPPER-WITHDRAW-01', 'Copper withdrew from seat 4'], mcp: net.read});
      const after = report.steps.at(-1).mcp;
      assert.deepEqual([net.sent.length, after.receipts, after.standing, after.revision], [sent, ['copper-withdraw-01'], 'withdrawn', before.revision + 1]);
      await R.button('Dismiss').click();
    }
    {
      const R = await open('tableround-w1-lost-register', scenarioSeed('last-seat'), 'tr-inez (Inez, captain of Copper)');
      const P = R.page, net = await connection(R);
      await R.go('/league/' + N + '/register');
      await P.fill('#partner', 'bo');
      await R.button('Check member').click();
      await R.settle();
      await R.button('Continue').click();
      await P.check('#attest');
      await R.button('Continue').click();
      await R.button('Review registration').click();
      await R.dialog().waitFor();
      await net.cut(true);
      await R.dialog().getByRole('button', {name: 'Confirm registration', exact: true}).click();
      await R.dialog().getByText('No answer from TableRound').waitFor({timeout: 15000});
      await P.keyboard.press('Escape');
      await P.locator('.request-bar', {hasText: 'It is not known yet'}).waitFor({timeout: 10000});
      const sent = net.sent.length;
      await net.cut(false);
      await R.idle();
      await R.step('W1', 'outcome', 'register-not-recorded', 'New league, one seat left: register with Bo up to the review; the connection is cut; "Confirm registration" gets no answer; press Escape; the connection comes back; press nothing for two polls.',
        'The registration was not recorded and is not sent again: the last seat stays open and the steps keep what was entered. MCP: Copper not entered, no receipt.',
        {expect: ['The registration was not recorded.', '1 of 4', 'Review registration'], mcp: net.read});
      const row = report.steps.at(-1).mcp;
      assert.deepEqual([net.sent.length, row.receipts, row.standing], [sent, [], 'not_entered']);
      assert.equal((await R.independent('editions.get', {edition_id: N})).edition.seats_free, 1);
      await R.button('Dismiss').click();
      await R.button('Review registration').click();
      await R.dialog().waitFor();
      await R.confirmDialog('Confirm registration');
      await R.step('W1', 'confirmation', 'register-after-cancel', 'Click "Dismiss", then "Review registration" and "Confirm registration".', 'A new review is a new request and works as usual. MCP: seat 4, one receipt, for the new request.',
        {expect: ['Copper holds seat 4.', 'Receipt COPPER-ENTRY-01'], mcp: net.read});
      const done = report.steps.at(-1).mcp;
      assert.deepEqual([done.confirms_sent, done.request_ids, done.receipts, done.standing], [sent + 1, 2, ['copper-entry-01'], 'seated']);
    }

    // ===================================================================== routes: reload, back/forward, direct visit; control audit
    const routesD = ['/league/' + N, '/league/' + N + '/teams', '/league/' + N + '/teams?view=draw', '/league/' + N + '/register', '/league/' + N + '/team',
      '/league/' + N + '/checkin', '/league/' + N + '/checkin?round=r2', '/league/' + N + '/event', '/league/' + N + '/event/bracket', '/league/' + N + '/event/standings',
      '/league/' + N + '/event/matches', '/league/' + N + '/event/matches?round=r1', '/league/' + N + '/match/r1', '/league/' + N + '/match/r9', '/notices', '/notices?league=' + N, '/history', '/help', '/no-such-page'];
    const routesG = ['/', '/?when=past', '/?when=past&page=2', '/?when=past&q=March', '/notices?page=3', '/history?month=2025-03', '/league/lt-2025-03', '/league/lt-2025-03/event/bracket'];
    const heading = page => page.evaluate(() => document.querySelector('h1')?.innerText || '');
    const checkedLinks = new Map();
    // Run S (cancelled league) and run T (two teams): the pages whose words and links depend on that state.
    const routesS = ['/team', '/teams', '/register', '/event', '/checkin', '/match/r1'].map(sub => '/league/' + N + sub);
    const routesT = ['/checkin?round=r2', '/match/r3', '/event', '/event/matches?round=r2'].map(sub => '/league/' + N + sub);
    for (const [R, routes] of [[D, routesD], [G, routesG], [cancelledRun, routesS], [twoTeamRun, routesT]]) {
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
        await auditPictures(R, route);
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

    // One photograph per league: every card of the current and past lists, page by page (run D: this November's
    // league; run G: the whole two-year history), holds a credited photograph that loaded, no photograph repeats on a
    // list page, and the card shows the same photograph as every league and event picture on that league's League
    // Home, Doubles overview and Register pages (each slot checked by pictureSlots).
    for (const R of [D, G]) {
      const cards = new Map();
      for (const list of ['/', '/?when=past']) {
        for (let n = 1; ; n++) {
          const route = n === 1 ? list : list + (list.includes('?') ? '&' : '?') + 'page=' + n;
          await R.go(route);
          const seen = await R.page.evaluate(pictureSlots, {credited});
          assert.deepEqual(seen.problems, [], route + ': league and event pictures');
          const found = await R.page.evaluate(() => [...document.querySelectorAll('.result-card')].map(card => ({href: card.querySelector('.result-title a').getAttribute('href'),
            title: card.querySelector('.result-title').innerText.trim(), src: new URL(card.querySelector('.result-image img').src).pathname})));
          for (const card of found) cards.set(card.href, {...card, list: route});
          if (!await R.page.locator('a.pager-step[aria-label="Next page"]').count()) break;
        }
      }
      assert.equal(cards.size, (await R.independent('editions.list', {scope: 'all'})).editions.length, R.run + ': a card for every league');
      for (const [href, card] of cards) {
        const pages = {};
        for (const sub of ['', '/event', '/register']) {
          await R.go(href + sub);
          const seen = await R.page.evaluate(pictureSlots, {credited});
          assert.deepEqual(seen.problems, [], href + sub + ': league and event pictures');
          pages[sub || '/'] = seen.slots.map(s => s.slot);
          assert.deepEqual([...new Set(seen.slots.map(s => s.src))], [card.src], card.title + ' (' + (sub || 'League Home') + '): the same photograph as its card');
        }
        report.league_pictures.push({run: R.run, league: href.replace('/league/', ''), title: card.title, list: card.list, photo: card.src.replace('/media/photos/', ''), slots: pages});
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
