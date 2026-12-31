'use strict';
// The whole site at once: every control answers, the accessibility checks, no management access from the browser, every other
// seed, and what must never have happened on any page the tests opened.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {VIEWPORT, EVIDENCE, openPage} = require('../support/browser.cjs');
const {startVisitwise, allSeeds, seedFile} = require('../support/host.cjs');
const {sweep, accessibility} = require('../support/sweep.cjs');
const {kit, PORT, call, ok, fresh, newPage, holdOnProfile, bookable, intakeFor, answerIntake, coverageOn, holder, bookCard, dayCell, timeRe, localDateOf, allErrors, textOf, h1, idle, visit} = require('../support/kit.cjs');

// Log out and in through the Agent connection, for the pages that need it.
const session = async (name, args) => { const v = (await ok('household.get')).version, r = await call('session.' + name, {...args, request_id: 'gui-sweep-' + name + '-' + Date.now().toString(36), expected_version: v}); assert.equal(r.status, 'committed', JSON.stringify(r).slice(0, 300)); };
const signIn = () => session('sign_in', {email: kit.H.account.email}), signOut = () => session('sign_out', {});
const ctx = () => ({signIn, signOut, PED: kit.PED, host: kit.host, context: kit.context, newPage, ok, fresh, holdOnProfile, bookable, intakeFor, answerIntake, coverageOn, holder, bookCard, dayCell, timeRe, localDateOf, TODAY: kit.TODAY, H: () => kit.H});
let report = null;
test('control sweep: every control on every page responds, with no console error', async () => {
  report = await sweep(ctx());
  assert.equal(report.failed.length, 0, 'controls that failed: ' + JSON.stringify(report.failed, null, 1).slice(0, 4000));
});
test('accessibility: one h1 per page, labelled controls, focus visible, and a booking made with the keyboard only', async () => {
  const a = await accessibility(ctx(), report);
  assert.equal(a.failed.length, 0, 'accessibility failures: ' + JSON.stringify(a.failed, null, 1).slice(0, 4000));
});

test('the browser gets no management access: env.* through /api/call is refused (403) and changes nothing', async () => {
  const {host} = kit, p = await newPage('/'), before = (await host.infra.call('env.snapshot')).version;
  p.visitwise.allow = /status of 40[13]|Failed to load resource/;
  const result = await p.evaluate(async () => {
    const {csrf} = await (await fetch('/session')).json();
    const post = async (body, headers) => { const r = await fetch('/api/call', {method: 'POST', headers: {'Content-Type': 'application/json', ...headers}, body: JSON.stringify(body)}); return [r.status, await r.json().catch(() => null)]; };
    const out = {};
    for (const [name, args] of [['env.snapshot', {}], ['env.reset', {}], ['env.load_seed', {data: {}}], ['env.apply_event', {}], ['env.advance_time', {}]]) out[name] = await post({name, arguments: args}, {'X-Pale-CSRF': csrf});
    out['visitwise.saved.add without the CSRF header'] = await post({name: 'visitwise.saved.add', arguments: {provider_id: 'x', request_id: 'forbidden-1', expected_version: {epoch: 1, revision: 0}}}, {});
    out['visitwise.household.get (allowed)'] = await post({name: 'visitwise.household.get', arguments: {}}, {'X-Pale-CSRF': csrf});
    return out;
  });
  for (const [k, v] of Object.entries(result)) if (!/allowed/.test(k)) assert.equal(v[0], 403, k + ': ' + JSON.stringify(v));
  assert.equal(result['visitwise.household.get (allowed)'][0], 200, 'a business read still works');
  const anonContext = await kit.browser.newContext(), anon = await anonContext.newPage();
  await anon.goto(host.url + '/');
  const status = await anon.evaluate(async () => (await fetch('/api/call', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({name: 'visitwise.household.get', arguments: {}})})).status);
  await anonContext.close();
  assert.ok([401, 403].includes(status), 'no session, no business call: ' + status);
  result['visitwise.household.get with no session (new browser context)'] = [status, null];
  p.visitwise.allow = null;
  assert.deepEqual((await host.infra.call('env.snapshot')).version, before, 'nothing changed');
  fs.mkdirSync(path.join(EVIDENCE, 'control-sweep'), {recursive: true});
  fs.writeFileSync(path.join(EVIDENCE, 'control-sweep', 'denials.json'), JSON.stringify({note: 'Requests sent from a page of the Visitwise GUI with fetch(); [HTTP status, body].', run_version_before: before,
    results: Object.fromEntries(Object.entries(result).map(([k, v]) => [k, /allowed/.test(k) ? [v[0], '(the household)'] : v]))}, null, 2) + '\n');
  await p.close();
});

test('every seed: each file in seeds/ the App can load, and an account of each city, opens on its own Host with its own people, home city, visits and messages', async t => {
  const names = allSeeds().filter(n => n !== kit.host.seed);
  if (!names.length) { t.diagnostic('no seed in seeds/ besides the one this suite runs on (' + kit.host.seed + ')'); return; }
  for (const name of names) {
    assert.ok(fs.statSync(seedFile(name).file).size <= 2 * 1024 * 1024, name + ': at most 2 MiB, the env.load_seed cap');
    const other = await startVisitwise({seed: name, port: PORT + 3}), context = await kit.browser.newContext({viewport: VIEWPORT});
    try {
      const get = async (tool, args = {}) => { const r = await other.agent.call('visitwise.' + tool, args); assert.equal(r.status, 'ok', name + ' ' + tool + ': ' + JSON.stringify(r).slice(0, 300)); return r; };
      const p = await openPage(context), H = await get('household.get');
      kit.pages.push(p);
      await p.goto(other.accessUrl);
      await idle(p);
      assert.equal(await p.getByRole('heading', {level: 1}).count(), 1, name + ': the home page');
      const near = await get('search', {zip: H.home_zip});
      assert.ok(near.total > 0, name + ': someone near home');
      await visit(p, other.url, '/search');
      assert.equal(parseInt((await h1(p)).replace(/,/g, ''), 10), near.total, name + ': a search near home');
      if (H.session.signed_in) {
        const up = await get('appointments.list', {when: 'upcoming'});
        await visit(p, other.url, '/appointments');
        assert.equal(await p.locator('.ap-row').count(), up.appointments.length, name + ': its visits');
        // Past visits: a few of each person at first, and all of them after "Show earlier visits".
        const past = (await get('appointments.list', {when: 'past'})).appointments, rows = p.locator('.ap-row'), more = p.locator('.ap-more');
        await visit(p, other.url, '/appointments?tab=past');
        const each = Object.values(past.reduce((m, a) => ({...m, [a.patient.id]: (m[a.patient.id] || 0) + 1}), {}));
        assert.equal(await rows.count(), each.reduce((n, k) => n + Math.min(k, 6), 0), name + ': the latest visits of each person');
        for (let i = 0; i < 40 && await more.count(); i++) await more.first().click();
        assert.deepEqual((await rows.evaluateAll(els => els.map(e => e.dataset.id))).sort(), past.map(a => a.id).sort(), name + ': every past visit');
        const notes = await get('notices.list');
        await visit(p, other.url, '/messages');
        assert.equal(await p.locator('.msg-row').count(), Math.min(20, notes.notices.length), name + ': its messages');
      }
      t.diagnostic(name + ': ' + H.metro.name + ', ' + H.patients.length + ' people, ' + near.total + ' near home');
    } finally { await context.close(); await other.close(); }
  }
});

test('no console errors on any page the tests opened, except the expected ones', () => { assert.deepEqual(allErrors(), []); });
test('no page or dialog the tests opened showed the text “null”, “undefined” or “NaN”', () => { assert.deepEqual(kit.pages.flatMap(p => p.visitwise.strays), []); });
