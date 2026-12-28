'use strict';
// Runs the package on the public runtime Core (not the App-only harness):
// stale versions, request_id idempotency, the three seed loads and the events
// through env.apply_event. Needs the repository checkout (runtime/ above the
// package) and skips otherwise. Run: node --test apps/ironvale/tests/runtime.test.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const { spawnSync } = require('node:child_process');
const APP_DIR = path.resolve(__dirname, '..');
let dir = APP_DIR;
while (!fs.existsSync(path.join(dir, 'runtime/prepare.cjs')) && path.dirname(dir) !== dir) dir = path.dirname(dir);
const prepareFile = path.join(dir, 'runtime/prepare.cjs');
const available = fs.existsSync(prepareFile);
spawnSync(process.execPath, [path.join(APP_DIR, 'scripts/build-history.cjs')]);

test('Core: stale version, idempotent writes, seed loads and events', { skip: !available && 'runtime not found' }, () => {
  const { prepare } = require(prepareFile);
  const p = prepare(APP_DIR);
  try {
    const m = p.model;
    let s = m.create('ironvale', 'runtime-test', 'sandbox');
    const v = () => m.version(s);
    const run = (role, name, args) => { const out = m.execute(s, role, name, args); s = out.state; return out.result; };
    const search = run('agent', 'ironvale.trains.search', { from: 'NYP', to: 'WAS', date: '2026-12-18' });
    assert.equal(search.status, 'ok');
    const t2103 = search.trains.find(t => t.train_number === 2103);
    const args = { train_key: t2103.train_key, fare_id: 'business', adults: 1, children: 0, passenger_names: ['Jordan Avery'], contact_email: 'jordan.avery@example.com', payment_method: 'evoucher', request_id: 'book-1' };
    const stale = m.execute(s, 'agent', 'ironvale.bookings.create', { ...args, expected_version: { ...v(), revision: v().revision + 5 } });
    assert.equal(stale.result.status, 'stale_version');
    assert.deepEqual(stale.state.data, s.data);
    const first = { ...args, expected_version: v() };
    const booked = run('agent', 'ironvale.bookings.create', first);
    assert.equal(booked.status, 'committed');
    const again = run('agent', 'ironvale.bookings.create', structuredClone(first));
    assert.equal(again.duplicate, true);
    assert.equal(s.data.bookings.filter(b => b.status === 'confirmed').length, 1);
    const conflict = m.execute(s, 'agent', 'ironvale.bookings.create', { ...args, fare_id: 'first', expected_version: v() });
    assert.equal(conflict.result.status, 'idempotency_conflict');
    const refused = m.execute(s, 'agent', 'ironvale.bookings.create', { ...args, request_id: 'book-2', fare_id: 'first', expected_version: v() });
    assert.equal(refused.result.status, 'insufficient_evoucher');
    assert.deepEqual(refused.state.data, s.data, 'a refused write leaves state unchanged');
    const event = JSON.parse(fs.readFileSync(path.join(APP_DIR, 'examples/scenario.json'), 'utf8'));
    assert.equal(run('infra', 'env.apply_event', { expected_version: v(), event }).status, 'committed');
    assert.equal(s.data.train_updates.length, 1);
    const zero = { event_id: 'evt-zero', at: '2026-12-02T05:00:00-05:00', operation: 'ironvale.train.cancelled', payload: { train_number: 0, service_date: '2026-12-02', reason: 'operator' } };
    const before = structuredClone(s.data);
    assert.equal(run('infra', 'env.apply_event', { expected_version: v(), event: zero }).status, 'committed');
    assert.equal(s.data.event_records.at(-1).refusal_code, 'train_number_zero');
    assert.deepEqual({ ...s.data, event_records: [] }, { ...before, event_records: [] });
    const badPayload = m.execute(s, 'infra', 'env.apply_event', { expected_version: v(), event: { ...zero, event_id: 'evt-bad', payload: { train_number: 1 } } });
    assert.notEqual(badPayload.result.status, 'committed');
    const binding = JSON.parse(fs.readFileSync(path.join(APP_DIR, 'fixtures/binding.json'), 'utf8'));
    for (const file of ['seed-family.json', 'seed-occasional.json', 'minimal.json', 'seed-commuter.json']) {
      const data = JSON.parse(fs.readFileSync(path.join(APP_DIR, 'fixtures', file), 'utf8'));
      assert.equal(run('infra', 'env.load_seed', { expected_version: v(), data, binding, request_id: 'load-' + file }).status, 'ready', file);
      assert.equal(run('agent', 'ironvale.account.get', {}).account.name, data.account.name);
    }
  } finally { p.cleanup(); }
});
