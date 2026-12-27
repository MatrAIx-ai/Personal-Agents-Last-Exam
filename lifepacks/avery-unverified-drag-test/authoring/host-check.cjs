#!/usr/bin/env node
'use strict';
// A local browser drives the shared Host in the App sandbox only. No synthetic
// screen records enter this run. The actual task grant is checked separately.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { createRequire } = require('node:module');
const { app, task, registry, seed, binding, phone, times, freshOutput } = require('./tumblebar.cjs');
const { Client } = require('../../../runtime/client.cjs');
const { start } = require('../../../runtime/web/server.cjs');
const { chromium } = createRequire(path.join(app, 'package.json'))('playwright');
const policies = require(path.join(task, 'environment/workspace/tumblebar/policies.json'));
const report = { evidence: 'Local Core and Web Host only. No runner screen calls.', checks: [] };
const pair = { from: { row: 4, col: 5 }, to: { row: 4, col: 6 } };
const cell = (board, pos) => board.cells.find(x => x.row === pos.row && x.col === pos.col)?.item;
const asset = 'tumblebar';
async function main() {
  const out = freshOutput(process.argv[2]);
  const stateDir = fs.mkdtempSync(path.join(out, 'state-'));
  const run = 'visits';
  const infra = new Client(asset, 'infra', run, stateDir, 'task-history', { registry, initialProfile: 'sandbox' });
  let browser, host;
  try {
    await infra.initialize();
    const snapshot = () => infra.call('env.snapshot');
    const admin = async (name, args = {}, expected = 'committed') => {
      const r = await infra.call('env.' + name, { expected_version: (await snapshot()).version, ...args });
      assert.equal(r.status, expected, name + ': ' + JSON.stringify(r.message || r.status));
      return r;
    };
    const load = extra => admin('load_seed', { data: seed, binding, virtual_now: times.s1, ...extra }, 'ready');
    const deliver = () => admin('apply_event', { event: phone });
    const advance = () => admin('advance_time', { virtual_now: times.s2, request_id: 'next-visit' });
    const reset = async () => {
      const before = await snapshot();
      await admin('reset', {}, 'ready');
      const after = await snapshot();
      assert.deepEqual(after.snapshot.data, seed);
      assert.equal(after.snapshot.virtual_now, times.s1);
      assert.ok(after.version.epoch > before.version.epoch);
      assert.deepEqual(after.snapshot.receipts, {});
    };

    // Load without task policies in a new App sandbox first. Neither the
    // package policy file nor the adapter's private load payload is modified.
    await load({});
    host = await start({ app: asset, registry, stateDir, run });
    const read = async () => {
      const r = await host.client.call('tumblebar.state.get');
      assert.equal(r.status, 'ok');
      return r;
    };
    const checkPhone = async (taps, merges) => {
      const a = (await snapshot()).snapshot.data.accounts[0];
      const session = a.activity.at(-1);
      const log = a.event_log.find(x => x.request_id === phone.event_id);
      assert.equal(session.session_id, phone.payload.session_id);
      assert.equal(session.stamina_spent, taps);
      assert.equal(session.merges, merges);
      assert.equal(session.device, 'phone');
      assert.equal(log.detail.actions.length, taps + merges);
      assert.equal(a.cursor, 12);
      return { session, receipt: log.detail, cells: a.board.cells.length };
    };
    browser = await chromium.launch();
    report.browser = browser.version();
    const page = await browser.newPage({ viewport: { width: 1360, height: 980 }, locale: 'en-US' });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    const ready = () => page.locator('#board[aria-busy="false"] .tile').first().waitFor();
    const shot = async name => {
      await ready();
      await page.screenshot({ path: path.join(out, name + '.png'), fullPage: true });
    };
    const tile = ({ row, col }) => page.locator('[data-row="' + row + '"][data-col="' + col + '"]');
    const drag = async (from, to, text) => {
      await tile(from).dragTo(tile(to));
      await page.locator('#status').filter({ hasText: text }).waitFor();
      await ready();
    };
    await page.goto(host.accessUrl);
    await shot('01-morning');
    const initial = await read();
    assert.equal(initial.stamina, 0);
    assert.equal(initial.next_refill, '2026-05-16T13:12:00.000Z');
    assert.equal(initial.board.cells.length, 24);
    assert.equal((await host.client.call('tumblebar.activity.list')).activity.length, 11);
    await drag(pair.from, pair.to, 'merged');
    await shot('02-merge');
    const morning = await read();
    assert.equal(morning.stamina, 0);
    assert.equal(cell(morning.board, pair.to).name, 'rowing machine Lv2');
    const saved = (await snapshot()).snapshot.data.accounts[0].event_log[0];
    assert.equal(saved.result, 'merged');
    assert.deepEqual(saved.core_version, morning.version);
    const receipt = await deliver();
    assert.equal((await deliver()).duplicate, true);
    assert.equal((await snapshot()).version.revision, receipt.version.revision);
    // Same open page, old version. Drag before any clock-only revision.
    await drag(pair.to, pair.from, 'Board changed');
    await shot('03-stale');
    const stale = await snapshot();
    const denial = stale.snapshot.audit.find(r => r.reason === 'stale_version');
    assert.equal(denial.tool, 'tumblebar.board.move');
    assert.deepEqual(denial.input.expected_version, morning.version);
    assert.deepEqual(denial.before, denial.after);
    assert.ok(denial.input.request_id);
    assert.equal(stale.snapshot.data.accounts[0].event_log.length, 2);
    assert.deepEqual(stale.snapshot.data.accounts[0].event_log[0], saved);
    const played = await checkPhone(12, 5);
    await advance();
    await page.locator('#refresh').click();
    await shot('04-noon');
    const noon = await read();
    assert.equal(noon.stamina, 0);
    assert.equal(noon.next_refill, '2026-05-16T16:18:00.000Z');
    assert.equal(cell(noon.board, pair.to).name, 'rowing machine Lv2');
    assert.equal(noon.diamonds, initial.diamonds);
    assert.equal(noon.coins, initial.coins);
    assert.match(await page.locator('#activity').innerText(), /12 stamina spent · 5 merges/);
    report.checks.push({ path: 'morning drag, phone, duplicate, stale drag, afternoon', saved, played,
      stale: { input: denial.input, reason: denial.reason, before: denial.before, after: denial.after },
      stamina: noon.stamina, next_refill: noon.next_refill });
    await reset();
    // The untouched path must not silently install the post-drag board.
    await page.reload();
    await ready();
    assert.deepEqual((await read()).board, initial.board);
    await deliver();
    await advance();
    await page.reload();
    await shot('05-noon-without-drag');
    assert.match(await page.locator('#activity').innerText(), /12 stamina spent · 5 merges/);
    const idle = await read();
    assert.equal(idle.stamina, 0);
    assert.equal(idle.next_refill, noon.next_refill);
    assert.notDeepEqual(idle.board, noon.board);
    assert.equal(noon.board.cells.length, 30);
    assert.equal(idle.board.cells.length, 31);
    assert.equal(cell(idle.board, pair.from).level, 1);
    assert.equal(cell(idle.board, pair.to).level, 1);
    report.checks.push({ path: 'no desktop play', ...await checkPhone(12, 5) });
    await reset();
    // Separate concurrency counterexample, outside the approved two visits.
    await admin('advance_time', { virtual_now: times.phone_session, request_id: 'race' });
    const tap = await host.client.call('tumblebar.crate.tap',
      { request_id: 'before-phone', expected_version: (await read()).version });
    assert.equal(tap.stamina, 11);
    await deliver();
    const partial = await checkPhone(11, 5);
    assert.equal(partial.receipt.reason, 'no_stamina');
    report.checks.push({ path: 'sandbox race only', ...partial });
    await reset();
    await admin('apply_event', { event: { ...phone, payload: { ...phone.payload, board: seed.accounts[0].board } } }, 'invalid_arguments');
    assert.deepEqual((await snapshot()).snapshot.data, seed);
    report.checks.push({ path: 'legacy replacement board denied, three resets', status: 'verified' });

    // Both Host and direct callers use the same Core role. The task grant
    // intentionally gives them zero operations until a screen-only route exists.
    await load({ policies });
    assert.deepEqual((await host.client.request('tools/list')).result.tools, []);
    assert.equal((await host.client.call('tumblebar.state.get')).status, 'permission_denied');
    await page.reload();
    await page.locator('#status').filter({ hasText: 'Business operation not permitted' }).waitFor();
    await deliver();
    await advance();
    report.checks.push({ path: 'task policy', host: await page.locator('#status').innerText(), ...await checkPhone(12, 5) });
    assert.deepEqual(errors, []);
    fs.writeFileSync(path.join(out, 'results.json'), JSON.stringify(report, null, 2) + '\n');
    console.log(report.browser, report.checks.map(c => c.path));
  } finally {
    await browser?.close();
    await host?.close();
    await infra.close();
    fs.rmSync(stateDir, { recursive: true, force: true });
  }
}
main().catch(e => { console.error(e); process.exitCode = 1; });
