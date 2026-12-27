'use strict';

// A confirmed action that gets no answer, for every action of the business pages (the 2026-12-27 review of PR #303).
// Real Chromium on the public PALE Web Host; each case has its own run, loaded through a separate Infra MCP connection,
// and is read back through a separate Agent MCP connection (the receipt of that request ID, Core's version).
//
// The matrix is every action (register, join, leave, withdraw, accept, reconfirm, invite, withdraw_invitation,
// substitute, score report), once for each way to lose the answer and each way to close the review:
//   never arrived   the browser is offline when the confirm button is pressed, as in the review's steps;
//   answer lost     TableRound records the request, then the reply is cut and the connection stays down;
//   closed by       the Cancel button, or the Escape key.
// Then the connection comes back and nothing is pressed for more than two of the page's four-second polls, the window
// gets focus, the tab is hidden and shown, other pages are opened, Back is pressed and the page is reloaded.
// Checked in every case, from the requests the page really sent and from MCP, not from the words alone:
//   - after the review was closed the page sent no confirm at all, and Core holds no receipt (never arrived) or exactly
//     the one receipt recorded before (answer lost), and no other version than that one write accounts for;
//   - while TableRound cannot be reached the page says that the outcome is not known yet, and afterwards whether the
//     action was recorded, which is what MCP says; the page shows the state MCP has;
//   - closing the review returns the focus to a control or to the page; no script error, no console error but the cut
//     requests themselves.
// The other cases: pressing the confirm button again (one receipt, one request ID), an answer lost twice, a double
// click, a plain Cancel, the next action after a cancelled one, a change by another captain in between, a request that
// arrives after the page said it was not recorded, closing the review while it is being sent, an error answer of the
// Host, Back and reload with the review still open.
// Usage: node apps/tableround/tests/lost-answer.cjs [--out DIR] [--only TEXT] [--jobs N]
//        (Playwright with Chromium; default output evidence/lost-answer)

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const {appRoot, repo, runtime, packageDigest, revision, scenarioSeed} = require('./gui-evidence.cjs');
const {chromium} = require(require.resolve('playwright', {paths: [repo, process.cwd()]}));
const {start} = require(path.join(runtime, 'web/server.cjs'));
const {Client} = require(path.join(runtime, 'client.cjs'));
const E = require('../examples/lib/events.cjs');

const registry = path.join(appRoot, 'registry.json');
const N = E.N, BASE = '/league/' + N;
const TWO_POLLS = 9000;

const option = (name, fallback) => { const i = process.argv.indexOf('--' + name); return i < 0 ? fallback : process.argv[i + 1]; };
const out = path.resolve(option('out', path.join(appRoot, 'evidence/lost-answer')));
const only = option('only', '');
const jobs = Number(option('jobs', String(Math.min(12, Math.max(2, os.cpus().length - 4)))));

// ---- the ten actions: how the page gets to the open review, the button that confirms it, what the page calls it, and
// what the page and MCP show when it was recorded and when it was not.
const team = async R => (await R.agent.call('tableround.team.get', {edition_id: N})).team;
const pending = async R => { await R.event(E.reschedule); await R.advance('2026-11-03T12:00:00-08:00'); await R.go(BASE + '/team'); };
const invite = async R => {
  await R.page.fill('#candidate', 'mei');
  await R.press('Check member');
  await R.page.getByText('is an active member and free in this league').waitFor();
  await R.press('Review invitation');
};
const invited = async R => { await pending(R); await invite(R); await R.review('Send invitation').click(); await R.closed(); };
const register = async R => {
  await R.go(BASE + '/register');
  await R.page.fill('#partner', 'bo');
  await R.press('Check member');
  await R.press('Continue');
  await R.page.check('#attest');
  await R.press('Continue');
};
const ACTIONS = {
  register: {seed: 'last-seat', noun: 'registration', confirm: 'Confirm registration', opener: 'Review registration', route: '/register',
    open: async R => { await register(R); await R.press('Review registration'); },
    recorded: {page: 'Your team holds seat 4.', standing: 'seated'}, absent: {page: 'Review registration', reloaded: '1 of 4', standing: 'not_entered'}},
  join: {seed: 'last-seat', noun: 'waitlist entry', confirm: 'Join waitlist', opener: 'Review waitlist entry', route: '/register',
    open: async R => { await R.event(E.mossTriesLastSeat); await register(R); await R.press('Review waitlist entry'); },
    recorded: {page: 'Your team is number 1 on the waitlist.', standing: 'waitlisted'}, absent: {page: 'Review waitlist entry', reloaded: 'You would be number 1', standing: 'not_entered'}},
  leave: {seed: 'queue-lark-first', noun: 'request to leave the waitlist', confirm: 'Leave waitlist', opener: 'Leave waitlist', route: '/team',
    open: async R => { await R.go(BASE + '/team'); await R.press('Leave waitlist'); },
    recorded: {page: 'Lark gave up its waitlist place', standing: 'waitlist_left'}, absent: {page: 'Lark is number 1 on the waitlist', standing: 'waitlisted'}},
  withdraw: {seed: 'november-inez', noun: 'withdrawal', confirm: 'Withdraw team', opener: 'Withdraw from league', route: '/team',
    open: async R => { await R.go(BASE + '/team'); await R.press('Withdraw from league'); },
    recorded: {page: 'Copper withdrew from seat 4', standing: 'withdrawn'}, absent: {page: 'Copper holds seat 4', standing: 'seated'}},
  accept: {seed: 'queue-lark-first', noun: 'seat acceptance', confirm: 'Accept seat', opener: 'Accept seat 2', route: '/team',
    open: async R => { await R.event(E.oakWithdraws); await R.event(E.qAm); await R.go(BASE + '/team'); await R.press('Accept seat 2'); },
    recorded: {page: 'Lark holds seat 2', standing: 'seated'}, absent: {page: 'Seat 2 is held for Lark', standing: 'offered'}},
  reconfirm: {seed: 'november-inez', noun: 'reconfirmation', confirm: 'Reconfirm pair', opener: 'Reconfirm Inez & Bo', route: '/team',
    open: async R => { await pending(R); await R.press('Reconfirm Inez & Bo'); },
    recorded: {page: 'Copper holds seat 4', standing: 'seated'}, absent: {page: 'Schedule change: confirm your lineup', standing: 'pending_reconfirmation'}},
  invite: {seed: 'november-inez', noun: 'invitation', confirm: 'Send invitation', opener: 'Review invitation', route: '/team',
    open: async R => { await pending(R); await invite(R); },
    recorded: {page: 'You have an open invitation to Mei', standing: 'pending_reconfirmation', invitations: ['awaiting_reply']},
    absent: {page: 'No invitations sent for this change.', standing: 'pending_reconfirmation', invitations: []}},
  withdraw_invitation: {seed: 'november-inez', noun: 'invitation withdrawal', confirm: 'Withdraw invitation', opener: 'Withdraw', route: '/team',
    open: async R => { await invited(R); await R.press('Withdraw'); },
    recorded: {page: 'Withdrew the invitation to Mei', standing: 'pending_reconfirmation', invitations: ['withdrawn']},
    absent: {page: 'You have an open invitation to Mei', standing: 'pending_reconfirmation', invitations: ['awaiting_reply']}},
  substitute: {seed: 'november-inez', noun: 'substitution', confirm: 'Confirm substitute', opener: 'Confirm Mei', route: '/team',
    open: async R => { await invited(R); await R.event(E.meiYes); await R.go(BASE + '/team'); await R.press('Confirm Mei'); },
    recorded: {page: 'Substitute confirmed', standing: 'seated', invitations: ['confirmed']},
    absent: {page: 'Schedule change: confirm your lineup', standing: 'pending_reconfirmation', invitations: ['accepted']}},
  report: {seed: 'november-inez', noun: 'score report', confirm: 'Send report', opener: 'Review report', route: '/match/r1',
    open: async R => {
      await R.event(E.lock);
      for (const e of E.allDoors({copper: ['inez', 'bo'], moss: ['sam', 'rio']}, 'r1', '2026-11-07')) await R.event(e);
      await R.advance('2026-11-07T14:00:00-08:00');
      await R.go(BASE + '/match/r1');
      await R.page.selectOption('#score-home', '2');
      await R.page.selectOption('#score-away', '1');
      await R.press('Review report');
    },
    recorded: {page: 'Correct your report', standing: 'seated', reports: 1}, absent: {page: 'Report the score', standing: 'seated', reports: 0}}
};

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

// The runtime's lock is a directory (runtime/core/mcp.cjs). On Windows, creating it while another process is just removing
// it fails with EPERM instead of EEXIST, and the call is refused before it has read or written anything. The test's own
// MCP calls then ask again, as the runtime does for a lock that is held, and the report counts it (lock_retries). Any
// other error still fails the case, and the requests of the page are never touched.
function askAgainWhenLocked(client, row) {
  const call = client.call.bind(client);
  client.call = async (name, args) => {
    for (let tries = 1; ; tries++) {
      const from = client.errors.length;
      try { return await call(name, args); } catch (error) {
        await sleep(50);
        if (tries === 5 || !/EPERM[^\n]*, mkdir [^\n]*\.lock/.test(client.errors.slice(from))) throw error;
        row.lock_retries = (row.lock_retries || 0) + 1;
      }
    }
  };
  return client;
}

async function openRun(browser, stateDir, id, seedId, row) {
  const seed = scenarioSeed(seedId);
  const run = ('lost-' + id).slice(0, 80);
  const host = await start({app: 'tableround', registry, run, stateDir, profile: 'sandbox'});
  const infra = askAgainWhenLocked(new Client('tableround', 'infra', run, stateDir, 'tableround-lost-infra', {registry}), row);
  const agent = askAgainWhenLocked(new Client('tableround', 'agent', run, stateDir, 'tableround-lost-agent', {registry}), row);
  await infra.initialize();
  await agent.initialize();
  const version = async () => (await infra.call('env.snapshot', {})).version;
  const loaded = await infra.call('env.load_seed', {expected_version: await version(), data: seed.data, binding: seed.binding, virtual_now: seed.virtual_now, request_id: run + '-load'});
  assert.equal(loaded.status, 'ready', JSON.stringify(loaded).slice(0, 300));
  const context = await browser.newContext({viewport: {width: 1280, height: 900}, locale: 'en-US', timezoneId: 'America/Los_Angeles'});
  const page = await context.newPage();
  // Every confirm the page sends, whether or not it gets through: this is what "sent again" is measured by.
  const confirms = [], errors = [];
  page.on('request', request => {
    if (!request.url().endsWith('/api/call')) return;
    const body = JSON.parse(request.postData() || '{}');
    if (/\.confirm$/.test(body.name)) confirms.push({name: body.name, request_id: body.arguments.request_id, payload: JSON.stringify(body.arguments)});
  });
  page.on('pageerror', error => errors.push('page error: ' + error.message));
  // The browser itself logs each request that was cut; any other console error is a fault of the page.
  page.on('console', m => { if (m.type() === 'error' && !/^Failed to load resource: (net::ERR_(INTERNET_DISCONNECTED|FAILED)|the server responded with a status of 502)/.test(m.text())) errors.push('console: ' + m.text()); });
  await page.goto(host.accessUrl);
  let n = 0;
  const R = {
    run, host, infra, agent, page, context, confirms, errors, version,
    async settle() { await page.waitForFunction(() => document.getElementById('app')?.getAttribute('aria-busy') === 'false', null, {timeout: 20000}); await sleep(120); },
    async go(route) { await page.goto(host.url + route); await R.settle(); },
    async press(name) { await page.getByRole('button', {name, exact: true}).first().click(); await R.settle(); },
    dialog: () => page.locator('dialog[open]'),
    review: name => page.locator('dialog[open]').getByRole('button', {name, exact: true}),
    async closed() { await page.waitForFunction(() => !document.querySelector('dialog[open]')); await R.settle(); },
    text: async () => (await page.locator('body').innerText()).replace(/\s+/g, ' '),
    async event(envelope) { const r = await infra.call('env.apply_event', {expected_version: await version(), event: envelope}); assert.equal(r.status, 'committed', envelope.event_id + ': ' + JSON.stringify(r).slice(0, 300)); },
    async advance(at) { const r = await infra.call('env.advance_time', {expected_version: await version(), virtual_now: at, request_id: run + '-clock-' + (++n)}); assert.equal(r.status, 'committed', JSON.stringify(r).slice(0, 300)); },
    // The connection. `offline`: nothing leaves the browser. `record`: a confirm reaches TableRound and is recorded, but
    // its reply is cut, and so is everything after it.
    async offline(on) { await context.setOffline(on); },
    async loseReplies() {
      await page.route('**/api/call', async route => {
        const body = JSON.parse(route.request().postData() || '{}');
        if (/\.confirm$/.test(body.name)) await route.fetch();
        return route.abort('failed');
      });
    },
    async restore() { await page.unroute('**/api/call'); await context.setOffline(false); },
    // What MCP has for the requests the page sent: the receipts that carry their request IDs.
    async receipts() { const ids = new Set(confirms.map(c => c.request_id)); return (await team(R)).receipts.filter(r => ids.has(r.request_id)); },
    check(ok, what, seen) { row.checks++; if (!ok) row.problems.push(what + (seen === undefined ? '' : ': ' + (typeof seen === 'string' ? seen : JSON.stringify(seen)).slice(0, 400))); },
    async close() { await context.close().catch(() => {}); await infra.close().catch(() => {}); await agent.close().catch(() => {}); await host.close().catch(() => {}); }
  };
  return R;
}

const bar = async R => (await R.page.locator('.request-bar').allInnerTexts()).map(t => t.replace(/\s+/g, ' ').trim());
const NOT_KNOWN = noun => `It is not known yet whether the ${noun} was recorded.`;
const RECORDED = noun => `The ${noun} was recorded.`;
const NOT_RECORDED = noun => `The ${noun} was not recorded.`;

// The state MCP has, in the terms of ACTIONS[].recorded / .absent.
async function stateOf(R, want) {
  const t = await team(R);
  const seen = {standing: t.standing};
  if (want.invitations) seen.invitations = t.invitations.map(i => i.status);
  if (want.reports !== undefined) { const m = (await R.agent.call('tableround.match.get', {edition_id: N, round_id: 'r1'})).match; seen.reports = m[m.own_side].reports.length; }
  return seen;
}
const wanted = ({page: _page, reloaded: _reloaded, ...state}) => state;

// ---- the matrix
async function cancelled(R, action, lost, how, row) {
  const A = ACTIONS[action], P = R.page;
  await A.open(R);
  await R.dialog().waitFor();
  R.confirms.length = 0;
  const before = await R.version();
  if (lost === 'never arrived') await R.offline(true); else await R.loseReplies();
  await R.review(A.confirm).click();
  await R.dialog().getByText('No answer from TableRound').waitFor({timeout: 15000});
  const words = (await R.dialog().innerText()).replace(/\s+/g, ' ');
  const sent = R.confirms.length;
  row.sent_before = sent;
  R.check(sent >= 1, 'the confirm button sent the request', sent);
  R.check(new Set(R.confirms.map(c => c.payload)).size === 1, 'one press is one request ID');
  if (how === 'Escape') await P.keyboard.press('Escape'); else await R.review('Cancel').click();
  await P.waitForFunction(() => !document.querySelector('dialog[open]'));
  const focus = await P.evaluate(() => (document.activeElement === document.body ? 'body' : document.activeElement.innerText.trim().slice(0, 40)));
  await sleep(600);
  const offlineBar = await bar(R);
  // Back again, and nothing is pressed for more than two polls.
  await R.restore();
  await sleep(TWO_POLLS);
  await R.settle();
  const late = R.confirms.length - sent;
  const was = lost === 'answer lost';
  const want = was ? A.recorded : A.absent;
  const receipts = await R.receipts(), state = await stateOf(R, want), after = await R.version();
  row.sent_after_close = late;
  row.receipts = receipts.length;
  row.mcp = state;
  R.check(late === 0, 'no confirm is sent after the review was closed', late + ' sent');
  R.check(receipts.length === (was ? 1 : 0), was ? 'exactly the one receipt recorded before the reply was lost' : 'nothing is recorded', receipts.map(r => r.receipt_id));
  R.check(after.epoch === before.epoch && after.revision === before.revision + (was ? 1 : 0), 'Core version accounts for ' + (was ? 'one write' : 'no write'), {before, after});
  assertSame(R, state, wanted(want), 'the state read over MCP');
  // The words, against that state.
  R.check(words.includes('Cancel') && words.includes('without repeating it') && words.includes(`"${A.confirm}"`), 'the dialog says what the confirm button and Cancel do now', words);
  R.check(!/request_id|tableround-web|host_error|Failed to fetch/i.test(words), 'no technical detail in the dialog', words);
  R.check(focus !== 'body', 'focus returns to the page', focus);
  if (how === 'Escape' || lost === 'never arrived') R.check(focus === A.opener, 'focus returns to the control that opened the review', focus);
  R.check(offlineBar.length === 1 && offlineBar[0].includes(NOT_KNOWN(A.noun)), 'while TableRound cannot be reached the page says the outcome is not known', offlineBar);
  const settled = await bar(R);
  row.page_says = settled.length ? settled[0].replace(/ Dismiss$/, '') : null;  // without the bar's button
  R.check(settled.length === 1 && settled[0].includes(was ? RECORDED(A.noun) : NOT_RECORDED(A.noun)), 'the page says whether it was recorded', settled);
  if (was && receipts.length) R.check(settled.length === 1 && settled[0].includes(receipts[0].receipt_id.toUpperCase()), 'with the receipt MCP has', settled);
  R.check((await R.text()).includes(want.page), 'the page shows the state MCP has (' + want.page + ')');
  // Focus, visibility, other pages, Back, a reload: none of them sends it.
  await P.evaluate(() => window.dispatchEvent(new Event('focus')));
  await sleep(400);
  await P.evaluate(() => { Object.defineProperty(document, 'hidden', {configurable: true, get: () => true}); document.dispatchEvent(new Event('visibilitychange')); });
  await sleep(200);
  await P.evaluate(() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); });
  await sleep(400);
  // Register stands alone, without the league panel: it is left by its own link.
  const alone = !await P.locator('.side-nav').count();
  const links = [...(alone ? [P.locator('.reg-back')] : []), P.locator('.side-nav a', {hasText: 'Teams'}).first(), P.locator('.rail a[href="/notices"]')];
  for (const link of links) { await link.click(); await R.settle(); }
  R.check((await bar(R)).length === 0, 'the answer goes with the page it was given on', await bar(R));
  for (let i = 0; i < links.length; i++) { await P.goBack(); await R.settle(); }
  R.check(new URL(P.url()).pathname === BASE + A.route, 'Back returns to the page', P.url());
  await P.reload();
  await R.settle();
  await sleep(4500);
  R.check(R.confirms.length === sent, 'no confirm after focus, visibility, navigation, Back or a reload', R.confirms.length - sent);
  R.check((await R.receipts()).length === (was ? 1 : 0), 'still the same receipts');
  R.check((await R.version()).revision === after.revision, 'still the same Core version');
  // The steps of Register are kept in the open page only: after a reload it starts at step 1, with the same field.
  const reloaded = want.reloaded || want.page;
  R.check((await R.text()).includes(reloaded), 'after a reload the page shows the same state (' + reloaded + ')');
}
function assertSame(R, seen, want, what) {
  let same = true;
  try { assert.deepEqual(seen, want); } catch { same = false; }
  R.check(same, what, {seen, want});
}

const CASES = [];
for (const action of Object.keys(ACTIONS)) {
  for (const lost of ['never arrived', 'answer lost']) {
    for (const how of ['Cancel', 'Escape']) {
      CASES.push({group: 'cancelled', id: [action, lost, how].join(', '), action, seed: ACTIONS[action].seed, run: (R, row) => cancelled(R, action, lost, how, row)});
    }
  }
}

// ---- pressing the confirm button again instead: the same request, finished once
async function again(R, action, lost, row) {
  const A = ACTIONS[action];
  await A.open(R);
  await R.dialog().waitFor();
  R.confirms.length = 0;
  const before = await R.version();
  if (lost === 'never arrived') await R.offline(true); else await R.loseReplies();
  await R.review(A.confirm).click();
  await R.dialog().getByText('No answer from TableRound').waitFor({timeout: 15000});
  const sent = R.confirms.length;
  await R.restore();
  // With the review still open the page sends nothing by itself either: only the button does.
  await sleep(5000);
  R.check(R.confirms.length === sent, 'an open review sends nothing by itself', R.confirms.length - sent);
  await R.review(A.confirm).click();
  await R.closed();
  const was = lost === 'answer lost', text = await R.text(), receipts = await R.receipts();
  row.sent = R.confirms.length;
  row.receipts = receipts.length;
  row.mcp = await stateOf(R, A.recorded);
  R.check(R.confirms.length === sent + 1, 'one press, one request', R.confirms.length - sent);
  R.check(new Set(R.confirms.map(c => c.payload)).size === 1, 'every try is the same request: arguments, preview, version and request ID');
  R.check(receipts.length === 1 && (await R.version()).revision === before.revision + 1, 'recorded once', {receipts: receipts.map(r => r.receipt_id), before, after: await R.version()});
  assertSame(R, row.mcp, wanted(A.recorded), 'the state read over MCP');
  R.check(receipts.length === 1 && text.includes('Receipt ' + receipts[0].receipt_id.toUpperCase()), 'the page confirms it with that receipt');
  R.check(text.includes('already recorded, not repeated') === was, was ? 'and says it was already recorded' : 'as a first recording');
  R.check((await bar(R)).length === 0, 'nothing about a cancelled action', await bar(R));
}
for (const action of Object.keys(ACTIONS)) {
  for (const lost of ['never arrived', 'answer lost']) CASES.push({group: 'pressed again', id: `${action}, ${lost}, pressed again`, action, seed: ACTIONS[action].seed, run: (R, row) => again(R, action, lost, row)});
}

// ---- a plain Cancel and Escape send nothing and say nothing; then a double click records once
async function plain(R, action, row) {
  const A = ACTIONS[action], P = R.page;
  await A.open(R);
  await R.dialog().waitFor();
  R.confirms.length = 0;
  const before = await R.version();
  await R.review('Cancel').click();
  await R.closed();
  await R.press(A.opener);
  await R.dialog().waitFor();
  await P.keyboard.press('Escape');
  await R.closed();
  await sleep(4500);
  R.check(R.confirms.length === 0 && (await R.version()).revision === before.revision, 'Cancel and Escape send nothing', R.confirms.length);
  R.check((await bar(R)).length === 0, 'and the page has nothing to say about it', await bar(R));
  await R.press(A.opener);
  await R.dialog().waitFor();
  await R.review(A.confirm).dblclick();
  await R.closed();
  await sleep(4500);
  const receipts = await R.receipts();
  row.sent = R.confirms.length;
  row.receipts = receipts.length;
  row.mcp = await stateOf(R, A.recorded);
  R.check(R.confirms.length === 1 && receipts.length === 1 && (await R.version()).revision === before.revision + 1, 'a double click is one request and one receipt', {sent: R.confirms.length, receipts: receipts.length});
  assertSame(R, row.mcp, wanted(A.recorded), 'the state read over MCP');
}
for (const action of Object.keys(ACTIONS)) CASES.push({group: 'answered', id: action + ', cancelled, then double-clicked', action, seed: ACTIONS[action].seed, run: (R, row) => plain(R, action, row)});

// ---- single cases
const single = (id, action, run) => CASES.push({group: 'single', id, action, seed: ACTIONS[action].seed, run});
// Opens the review of an action, cuts the connection and presses the confirm button.
async function unanswered(R, action, lost = 'never arrived') {
  await ACTIONS[action].open(R);
  await R.dialog().waitFor();
  R.confirms.length = 0;
  if (lost === 'never arrived') await R.offline(true); else await R.loseReplies();
  await R.review(ACTIONS[action].confirm).click();
  await R.dialog().getByText('No answer from TableRound').waitFor({timeout: 15000});
}
const cancel = async R => { await R.review('Cancel').click(); await R.page.waitForFunction(() => !document.querySelector('dialog[open]')); };
const says = async (R, text) => { await R.page.locator('.request-bar', {hasText: new RegExp(text.replace(/[.]/g, '\\.'))}).waitFor({timeout: 12000}).catch(() => {}); await R.settle(); const seen = await bar(R); R.check(seen.length === 1 && seen[0].includes(text), 'the page says "' + text + '"', seen); };
const finish = async (R, row, {receipts, standing}) => {
  const found = await R.receipts(), t = await team(R);
  row.receipts = found.length;
  row.mcp = {standing: t.standing};
  R.check(found.length === receipts && t.standing === standing, `MCP: ${receipts} receipt(s), ${standing}`, {receipts: found.map(r => r.receipt_id), standing: t.standing});
};

single('an answer lost twice, then cancelled', 'withdraw', async (R, row) => {
  await unanswered(R, 'withdraw');
  await R.review('Withdraw team').click();
  await sleep(500);
  await R.dialog().getByText('No answer from TableRound').waitFor();
  const sent = R.confirms.length;
  R.check(new Set(R.confirms.map(c => c.payload)).size === 1, 'both presses are the same request');
  await cancel(R);
  await R.restore();
  await sleep(TWO_POLLS);
  row.sent_after_close = R.confirms.length - sent;
  R.check(row.sent_after_close === 0, 'nothing is sent after Cancel', row.sent_after_close);
  await says(R, NOT_RECORDED('withdrawal'));
  await finish(R, row, {receipts: 0, standing: 'seated'});
});

single('still no connection for a while, on another page', 'withdraw', async (R, row) => {
  await unanswered(R, 'withdraw', 'answer lost');
  const sent = R.confirms.length;
  await cancel(R);
  await sleep(TWO_POLLS);
  await says(R, NOT_KNOWN('withdrawal'));
  R.check(await R.page.locator('.request-bar button').count() === 0, 'an outcome that is not known cannot be dismissed');
  await R.page.locator('.side-nav a', {hasText: 'Teams'}).first().click();
  await R.settle();
  R.check((await R.text()).includes('TableRound is unavailable'), 'other pages say that TableRound cannot be reached');
  await says(R, NOT_KNOWN('withdrawal'));
  await R.restore();
  await says(R, RECORDED('withdrawal'));
  await R.settle();
  await R.page.getByText('Displaying 1 - 4 of 4 seats').waitFor({timeout: 12000});
  R.check((await bar(R))[0].includes('Your receipts are on My team.'), 'with the way to the receipt', await bar(R));
  await R.page.locator('.request-bar a', {hasText: 'My team'}).click();
  await R.settle();
  R.check((await R.text()).includes('Copper withdrew from seat 4') && (await bar(R)).length === 0, 'My team shows it');
  row.sent_after_close = R.confirms.length - sent;
  R.check(row.sent_after_close === 0, 'nothing is sent after Cancel', row.sent_after_close);
  await finish(R, row, {receipts: 1, standing: 'withdrawn'});
});

single('the same action again after a cancelled one', 'withdraw', async (R, row) => {
  await unanswered(R, 'withdraw');
  await cancel(R);
  await R.restore();
  await says(R, NOT_RECORDED('withdrawal'));
  const first = R.confirms[0].request_id;
  R.confirms.length = 0;
  await R.press('Withdraw from league');
  await R.dialog().waitFor();
  await R.review('Withdraw team').click();
  await R.closed();
  R.check(R.confirms.length === 1 && R.confirms[0].request_id !== first, 'a new review is a new request', R.confirms.length);
  R.check((await R.text()).includes('Copper withdrew from seat 4.') && !(await R.text()).includes('already recorded'), 'it is confirmed as usual');
  R.check((await bar(R)).length === 0, 'the earlier answer is gone', await bar(R));
  await finish(R, row, {receipts: 1, standing: 'withdrawn'});
  R.check((await team(R)).receipts.every(r => r.request_id !== first), 'the cancelled request has no receipt');
});

single('another action after a cancelled one', 'invite', async (R, row) => {
  await unanswered(R, 'invite');
  await cancel(R);
  await R.restore();
  await says(R, NOT_RECORDED('invitation'));
  R.check(await R.page.inputValue('#candidate') === 'mei', 'what was entered for the cancelled action is kept');
  R.confirms.length = 0;
  await R.press('Reconfirm Inez & Bo');
  await R.dialog().waitFor();
  await R.review('Reconfirm pair').click();
  await R.closed();
  R.check(R.confirms.length === 1 && R.confirms[0].name === 'tableround.roster.confirm' && JSON.parse(R.confirms[0].payload).action === 'reconfirm', 'only the new action is sent', R.confirms.map(c => c.payload));
  await sleep(4500);
  await finish(R, row, {receipts: 1, standing: 'seated'});
  R.check((await team(R)).invitations.length === 0, 'and no invitation');
});

// Another captain's change moves Core's version; it must be taken neither for this request nor against it.
for (const [lost, was] of [['never arrived', false], ['answer lost', true]]) {
  single(`a change by another captain in between, ${lost}`, 'withdraw', async (R, row) => {
    await unanswered(R, 'withdraw', lost);
    await cancel(R);
    await sleep(300);
    await R.event(E.withdraw('fern', 'liv', '2026-11-05T10:00:00-08:00'));
    await R.restore();
    await says(R, was ? RECORDED('withdrawal') : NOT_RECORDED('withdrawal'));
    await finish(R, row, {receipts: was ? 1 : 0, standing: was ? 'withdrawn' : 'seated'});
  });
}

single('refused when pressed again: the league changed', 'withdraw', async (R, row) => {
  await unanswered(R, 'withdraw');
  await R.event(E.withdraw('fern', 'liv', '2026-11-05T10:00:00-08:00'));
  await R.restore();
  await R.review('Withdraw team').click();
  await R.dialog().getByText('Nothing was saved').first().waitFor({timeout: 15000});
  R.check(await R.review('Withdraw team').isDisabled(), 'the old review cannot be confirmed again (stale_version)');
  const sent = R.confirms.length;
  await cancel(R);
  await sleep(4500);
  R.check((await bar(R)).length === 0, 'a refusal is an answer: nothing is left to check', await bar(R));
  row.sent_after_close = R.confirms.length - sent;
  R.check(row.sent_after_close === 0, 'nothing is sent after Cancel', row.sent_after_close);
  await finish(R, row, {receipts: 0, standing: 'seated'});
});

single('refused: the terms do not match the review', 'withdraw', async (R, row) => {
  await ACTIONS.withdraw.open(R);
  await R.dialog().waitFor();
  R.confirms.length = 0;
  await R.page.route('**/api/call', route => {
    const body = JSON.parse(route.request().postData() || '{}');
    if (!/\.confirm$/.test(body.name)) return route.continue();
    body.arguments.preview_id = 'pv-' + '0'.repeat(32);
    return route.continue({postData: JSON.stringify(body)});
  });
  await R.review('Withdraw team').click();
  await R.dialog().getByText('Nothing was saved').first().waitFor({timeout: 15000});
  await R.restore();
  R.check(await R.review('Withdraw team').isDisabled() && R.confirms.length === 1, 'preview_mismatch is final and is not sent again', R.confirms.length);
  await R.review('Refresh and review again').click();
  await R.closed();
  R.check((await bar(R)).length === 0 && await R.dialog().count() === 0, 'the page is read again');
  await R.press('Withdraw from league');
  await R.review('Withdraw team').click();
  await R.closed();
  await finish(R, row, {receipts: 1, standing: 'withdrawn'});
});

// A request held up on the way: it arrives after the page has read that there is no record of it.
single('arrives after the page said it was not recorded', 'withdraw', async (R, row) => {
  await ACTIONS.withdraw.open(R);
  await R.dialog().waitFor();
  R.confirms.length = 0;
  let held = null;
  await R.page.route('**/api/call', route => {
    const body = JSON.parse(route.request().postData() || '{}');
    if (/\.confirm$/.test(body.name)) held = body.arguments;
    return route.abort('failed');
  });
  await R.review('Withdraw team').click();
  await R.dialog().getByText('No answer from TableRound').waitFor({timeout: 15000});
  const sent = R.confirms.length;
  await cancel(R);
  await R.restore();
  await says(R, NOT_RECORDED('withdrawal'));
  // Delivered now, by the test, exactly as the page had sent it.
  const late = await R.agent.call('tableround.entry.confirm', held);
  R.check(late.status === 'committed', 'the delayed request is recorded', late.status);
  await says(R, RECORDED('withdrawal'));
  await R.page.getByText('Copper withdrew from seat 4').first().waitFor({timeout: 12000});
  row.sent_after_close = R.confirms.length - sent;
  R.check(row.sent_after_close === 0, 'nothing is sent after Cancel', row.sent_after_close);
  await finish(R, row, {receipts: 1, standing: 'withdrawn'});
});

// While the request is on its way: neither Escape nor Cancel closes the review. If the browser closes it all the same,
// that is a Cancel: the second try is not made.
for (const answered of [false, true]) {
  single('closed by the browser while it is being sent, then ' + (answered ? 'answered' : 'cut'), 'withdraw', async (R, row) => {
    await ACTIONS.withdraw.open(R);
    await R.dialog().waitFor();
    R.confirms.length = 0;
    let release;
    const held = new Promise(resolve => { release = resolve; });
    await R.page.route('**/api/call', async route => {
      const body = JSON.parse(route.request().postData() || '{}');
      if (/\.confirm$/.test(body.name)) { await held; return answered ? route.continue() : route.abort('failed'); }
      return route.continue();
    });
    await R.review('Withdraw team').click();
    await R.dialog().getByText('Sending').waitFor();
    for (let i = 0; i < 3; i++) await R.page.keyboard.press('Escape');
    await sleep(200);
    R.check(await R.dialog().count() === 1 && await R.review('Cancel').isDisabled(), 'Escape and Cancel wait for the answer');
    await R.page.evaluate(() => document.querySelector('dialog[open]').close());
    await sleep(200);
    release();
    if (answered) await R.page.getByText('Copper withdrew from seat 4.').first().waitFor({timeout: 12000});
    else await says(R, NOT_RECORDED('withdrawal'));
    await sleep(TWO_POLLS);
    R.check(R.confirms.length === 1, 'sent once, no second try', R.confirms.length);
    R.check(!answered || (await bar(R)).length === 0, 'an answer that came is shown as usual', await bar(R));
    R.check(await R.page.locator('dialog').count() === 0, 'the review is gone');
    await finish(R, row, {receipts: answered ? 1 : 0, standing: answered ? 'withdrawn' : 'seated'});
  });
}

single('the shop\'s server answers with an error after recording it', 'register', async (R, row) => {
  await ACTIONS.register.open(R);
  await R.dialog().waitFor();
  R.confirms.length = 0;
  await R.page.route('**/api/call', async route => {
    const body = JSON.parse(route.request().postData() || '{}');
    if (!/\.confirm$/.test(body.name)) return route.continue();
    await route.fetch();
    return route.fulfill({status: 502, contentType: 'application/json', body: '{"error":"upstream closed"}'});
  });
  await R.review('Confirm registration').click();
  await R.dialog().getByText('No answer from TableRound').waitFor({timeout: 15000});
  const words = await R.dialog().innerText();
  R.check(words.includes('the shop\'s server answered 502') && words.includes('may or may not have been recorded') && !words.includes('upstream'), 'the dialog says what is known', words);
  const sent = R.confirms.length;
  await cancel(R);
  await says(R, RECORDED('registration'));
  R.check((await R.text()).includes('Your team holds seat 4.') && await R.page.locator('#partner').count() === 0, 'Register shows the entry, not the form');
  await sleep(TWO_POLLS);
  row.sent_after_close = R.confirms.length - sent;
  R.check(row.sent_after_close === 0, 'nothing is sent after Cancel', row.sent_after_close);
  await finish(R, row, {receipts: 1, standing: 'seated'});
});

for (const how of ['Back', 'a reload']) {
  single(how + ' with the unanswered review still open', 'withdraw', async (R, row) => {
    await R.go(BASE + '/teams');
    await unanswered(R, 'withdraw');
    const sent = R.confirms.length;
    await R.restore();
    if (how === 'Back') await R.page.goBack(); else await R.page.reload();
    await R.settle();
    await sleep(TWO_POLLS);
    if (await R.dialog().count()) { await cancel(R); await says(R, NOT_RECORDED('withdrawal')); }
    row.sent_after_close = R.confirms.length - sent;
    R.check(row.sent_after_close === 0, 'nothing is sent', row.sent_after_close);
    await finish(R, row, {receipts: 0, standing: 'seated'});
  });
}

single('keyboard only, then dismissed; the page still refreshes by itself', 'withdraw', async (R, row) => {
  const P = R.page, active = () => P.evaluate(() => document.activeElement.id || document.activeElement.innerText.trim());
  await R.go(BASE + '/team');
  await P.getByRole('button', {name: 'Withdraw from league'}).focus();
  await P.keyboard.press('Enter');
  await R.dialog().waitFor();
  R.check(await active() === 'dialog-title', 'the review opens on its heading', await active());
  await R.offline(true);
  R.confirms.length = 0;
  await P.keyboard.press('Tab');
  await P.keyboard.press('Tab');
  await P.keyboard.press('Enter');
  await R.dialog().getByText('No answer from TableRound').waitFor({timeout: 15000});
  R.check(await active() === 'dialog-title', 'after the lost answer the focus is on the heading, not on the confirm button', await active());
  const sent = R.confirms.length;
  await P.keyboard.press('Enter');
  R.check(R.confirms.length === sent, 'Enter there sends nothing');
  await P.keyboard.press('Tab');
  R.check(await active() === 'Cancel', 'Tab reaches Cancel first', await active());
  await P.keyboard.press('Enter');
  await R.closed();
  R.check(await active() === 'Withdraw from league', 'the focus returns to the opener', await active());
  await R.restore();
  await says(R, NOT_RECORDED('withdrawal'));
  R.check(await active() === 'Withdraw from league', 'and stays there when the answer comes', await active());
  await P.locator('.request-bar').getByRole('button', {name: 'Dismiss'}).focus();
  await P.keyboard.press('Enter');
  R.check((await bar(R)).length === 0 && await active() === 'main', 'Dismiss takes the answer away', await active());
  await R.event(E.withdraw('fern', 'liv', '2026-11-05T10:00:00-08:00'));
  await R.advance('2026-11-06T18:00:00-08:00');
  await P.getByText('Withdraw from league').waitFor({state: 'detached', timeout: 12000});
  R.check((await bar(R)).length === 0, 'the page refreshes by itself as before; the dismissed answer stays away', await bar(R));
  row.sent_after_close = R.confirms.length - sent;
  await finish(R, row, {receipts: 0, standing: 'seated'});
});

async function main() {
  fs.mkdirSync(out, {recursive: true});
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tableround-lost-'));
  const browser = await chromium.launch();
  const report = {schema: 'tableround.lost-answer.v1', passed: false, captured_at: new Date().toISOString(), app_version: require('../app.json').version,
    revision: revision(), package: packageDigest(), runtime_version: require(path.join(runtime, 'package.json')).version, host: 'runtime/web/server.cjs',
    browser: 'Chromium ' + browser.version(), node: process.version, os: process.platform, idle_ms: TWO_POLLS, cases: []};
  const queue = CASES.filter(c => c.id.includes(only) || c.group.includes(only)).map((c, i) => ({c, i}));
  report.cases = queue.map(({c}) => ({group: c.group, case: c.id, action: c.action || null, seed: c.seed, checks: 0, problems: []}));
  try {
    await Promise.all(Array.from({length: Math.min(jobs, queue.length)}, async () => {
      for (let job = queue.shift(); job; job = queue.shift()) {
        const row = report.cases[job.i];
        let R = null;
        try {
          R = await openRun(browser, stateDir, String(job.i + 1).padStart(2, '0') + '-' + job.c.id.toLowerCase().replace(/[^a-z0-9]+/g, '-'), job.c.seed, row);
          await job.c.run(R, row);
          R.check(R.errors.length === 0, 'no script error and no console error', R.errors);
        } catch (error) {
          row.problems.push('stopped: ' + String(error.message).split('\n')[0].slice(0, 400));
        } finally { if (R) await R.close(); }
        console.log((row.problems.length ? 'FAIL ' : 'ok   ') + row.case + ' (' + row.checks + ' checks)' + row.problems.map(p => '\n       - ' + p).join(''));
      }
    }));
    const failed = report.cases.filter(c => c.problems.length);
    report.summary = {cases: report.cases.length, passed: report.cases.length - failed.length, failed: failed.length, checks: report.cases.reduce((n, c) => n + c.checks, 0),
      confirms_after_close: report.cases.reduce((n, c) => n + (c.sent_after_close || 0), 0), lock_retries: report.cases.reduce((n, c) => n + (c.lock_retries || 0), 0)};
    report.passed = failed.length === 0 && report.cases.length > 0;
  } finally {
    await browser.close();
    fs.writeFileSync(path.join(out, 'lost-answer.json'), JSON.stringify(report, null, 2) + '\n');
    fs.rmSync(stateDir, {recursive: true, force: true, maxRetries: 5});
  }
  console.log(`TableRound lost answers: ${report.summary.passed} of ${report.summary.cases} cases passed, ${report.summary.checks} checks, ${report.summary.confirms_after_close} confirms sent after a review was closed; ${report.summary.lock_retries} MCP calls of the test asked again for the lock; passed ${report.passed}`);
  if (!report.passed) process.exitCode = 1;
}

if (require.main === module) main().catch(error => { console.error(error); process.exitCode = 1; });
