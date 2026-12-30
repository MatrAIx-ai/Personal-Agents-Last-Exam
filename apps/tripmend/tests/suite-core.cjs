'use strict';
// Core's contract as the App sees it: stale versions, request replay, rollback,
// reset to the loaded baseline, read-only reads, the time source and the Agent's
// lack of Infra operations. tests/runtime.integration.cjs repeats the main ones
// against the real Core.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const plugin = require('../plugin.cjs');
const {fixture, rejects, file, EXAMPLES, beforeTrip, TRIP, buyTrip} = require('./support.cjs');
const tools = require('../tools.json');

test('core: a write with a stale expected_version changes nothing', () => {
  const f = fixture(), seen = f.version;
  f.call('tripmend.claim.document.add', {id:'cl-3', files:[{kind:'receipt', file:file('itemized.pdf')}]});
  rejects(f, () => f.call('tripmend.claim.withdraw', {id:'cl-2', expected_version:seen}), 'stale_version');
  // A clock advance also invalidates what was read before it.
  const read = f.version;
  f.at('2027-03-13T09:00:00-05:00');
  rejects(f, () => f.call('tripmend.claim.withdraw', {id:'cl-2', expected_version:read}), 'stale_version');
  assert.equal(f.call('tripmend.claim.withdraw', {id:'cl-2', expected_version:f.version}).claim_status, 'withdrawn');
});

test('core: a repeated request_id returns the first result and writes once; changed arguments conflict', () => {
  const f = beforeTrip(), args = {...TRIP, confirm_premium_cents:40320, request_id:'buy-1', expected_version:f.version};
  const first = f.call('tripmend.policy.purchase', args), after = [f.data, f.version];
  const again = f.call('tripmend.policy.purchase', args);
  assert.deepEqual(again, {...first, duplicate:true});
  assert.deepEqual([f.data, f.version], after);
  assert.equal(f.data.policies.filter(p => p.id === 'pol-3').length, 1);
  rejects(f, () => f.call('tripmend.policy.purchase', {...args, addon:false, confirm_premium_cents:28800}), 'idempotency_conflict');
  // A replay produces the same IDs, because they come from counters in the state.
  const g = beforeTrip();
  assert.deepEqual(g.call('tripmend.policy.purchase', {...args, expected_version:g.version}), first);
});

test('core: a failed write or event changes no data, no file, no counter and no clock', () => {
  const f = beforeTrip();
  rejects(f, () => buyTrip(f, {confirm_premium_cents:40000}), 'premium_mismatch');
  assert.equal(f.data.counters.pol, 2);
  buyTrip(f);
  const clock = f.now;
  rejects(f, () => f.event({...EXAMPLES['evt-dr-1'], payload:{...EXAMPLES['evt-dr-1'].payload, starts_at:'2027-03-15T08:00:00-04:00',
    ends_at:'2027-03-15T09:00:00-04:00'}}), 'outside_coverage');
  assert.equal(f.now, clock);
  const bad = {...file('schedule.pdf'), sha256:'a'.repeat(64)};
  rejects(f, () => f.event({...EXAMPLES['evt-di-3'], payload:{trip:EXAMPLES['evt-di-3'].payload.trip, files:[EXAMPLES['evt-di-3'].payload.files[0], bad]}}), 'invalid_attachment');
  assert.deepEqual([f.blobs, f.now], [{}, clock]);
});

test('core: reset restores the loaded baseline, including documents and the clock', () => {
  const f = fixture(), baseline = [f.data, f.blobs, f.now];
  f.call('tripmend.claim.document.add', {id:'cl-3', files:[{kind:'receipt', file:file('itemized.pdf')}]});
  f.event(EXAMPLES['evt-ir-1']);
  f.at('2027-03-20T09:00:00-04:00');
  assert.notDeepEqual([f.data, f.blobs, f.now], baseline);
  f.reset();
  assert.deepEqual([f.data, f.blobs, f.now, f.version], [...baseline, {epoch:2, revision:0}]);
  // A seed loaded later becomes the new baseline.
  const g = beforeTrip(), loaded = g.data;
  g.load(loaded, '2027-01-20T09:00:00-05:00');
  buyTrip(g);
  g.event(EXAMPLES['evt-di-3']);
  assert.equal(Object.keys(g.blobs).length, 1);
  g.reset();
  assert.deepEqual([g.data, g.blobs, g.now], [loaded, {}, '2027-01-20T09:00:00-05:00']);
});

test('core: every read tool leaves the data unchanged', () => {
  const f = beforeTrip();
  buyTrip(f);
  f.event(EXAMPLES['evt-di-3']);
  const before = [f.data, f.blobs, f.version];
  const reads = {'tripmend.account.get':{}, 'tripmend.rules.get':{}, 'tripmend.quote.price':{...TRIP, departure_date:'2027-04-05', return_date:'2027-04-09'},
    'tripmend.policies.list':{}, 'tripmend.policy.get':{id:'pol-3'}, 'tripmend.policy.document.get':{id:'pol-3', document_id:'pd-1'},
    'tripmend.known_events.list':{}, 'tripmend.claims.list':{}, 'tripmend.claim.get':{id:'cl-1'}, 'tripmend.outbound':{}};
  for (const [name, args] of Object.entries(reads)) f.call(name, args);
  assert.deepEqual(Object.keys(reads).length + 1, tools.filter(t => t.read_only).length, 'claim.document.get is checked in its own suite');
  assert.deepEqual([f.data, f.blobs, f.version], before);
});

test('core: business time comes only from ctx.virtual_now and event times', () => {
  for (const name of fs.readdirSync(path.join(__dirname, '../src'))) {
    const source = fs.readFileSync(path.join(__dirname, '../src', name), 'utf8');
    assert.doesNotMatch(source, /Date\.now\(|new Date\(\)/, name);
  }
  // The same call at two virtual times gives two answers, with nothing else changed.
  const f = beforeTrip('2027-01-24T23:59:59-05:00'), g = beforeTrip('2027-01-25T00:00:00-05:00');
  assert.deepEqual([f.call('tripmend.quote.price', TRIP).total_cents, g.call('tripmend.quote.price', TRIP).total_cents], [40320, 28800]);
});

test('core: the Agent tool list holds no Infra operation, and the App refuses one by name', () => {
  const policies = require('../fixtures/policies.json');
  assert.ok(tools.every(t => !t.name.startsWith('env.')));
  assert.ok([...policies.scenario.allow, ...policies.sandbox.allow].every(name => !name.startsWith('env.')));
  const f = fixture();
  assert.throws(() => plugin.handleTool(f.ctx, f.data, 'env.reset', {expected_version:f.version, request_id:'r'}), e => e.code === 'unknown_tool');
});

test('core: optional diagnostics never change results and carry no note text or file bytes', () => {
  const run = f => {
    f.event(EXAMPLES['evt-ir-1']);
    f.call('tripmend.claim.document.add', {id:'cl-2', files:[{kind:'receipt', file:file('itemized.pdf')}]});
    f.call('tripmend.claim.respond', {id:'cl-2', note:'Private note about the hotel.'});
    return [f.data, f.blobs];
  };
  const on = fixture(), off = fixture({logging:false}), broken = fixture({logging:() => { throw new Error('logger offline'); }});
  assert.deepEqual(run(on), run(off));
  assert.deepEqual(run(broken), [off.data, off.blobs]);
  assert.ok(on.logs.length && !off.logs.length);
  const logged = JSON.stringify(on.logs);
  assert.ok(!logged.includes('Private note') && !logged.includes(file('itemized.pdf').base64));
});
