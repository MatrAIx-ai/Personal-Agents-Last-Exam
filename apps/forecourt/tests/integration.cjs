'use strict';
const assert = require('node:assert/strict');
const { episodes, build } = require('../data/episodes.cjs');
const { launch } = require('../examples/host.cjs');
const { createHash } = require('node:crypto');
const digest = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
async function verify(instance) {
  const infra = await instance.client('infra', 'yard', 'sandbox');
  const [agent, second] = await Promise.all([instance.client('agent'), instance.client('agent')]);
  const snapshot = () => infra.call('env.snapshot');
  const read = (name, args = {}) => agent.call('forecourt.' + name, args);
  const initial = await snapshot(),
    report = {
      node: process.version,
      run: 'yard',
      account: initial.snapshot.data.account_id,
      checks: [],
      history: [],
    };
  const trace = (step, r) =>
    report.checks.push({
      step,
      version: r.version,
      status: r.status,
      duplicate: r.duplicate || false,
      balance: r.available_balance,
      hold: r.hold,
    });
  const account = await read('account');
  assert.equal(account.available_balance, 150);
  assert.equal(
    (await agent.call('env.reset', { expected_version: account.version })).status,
    'permission_denied',
  );
  const denied = await read('reserve', {
    listing_id: 'F03',
    offer_id: 'F03-cash',
    request_id: 'no-funds',
    expected_version: account.version,
  });
  assert.equal(denied.status, 'insufficient_funds');
  trace('insufficient', denied);
  assert.deepEqual((await snapshot()).snapshot.data, initial.snapshot.data);
  const release = { hold_id: 'H2', expected_version: account.version, request_id: 'release-A' };
  const r = await read('release', release);
  assert.equal(r.available_balance, 350);
  trace('release', r);
  const b = {
    listing_id: 'F03',
    offer_id: 'F03-cash',
    expected_version: r.version,
    request_id: 'reserve-C',
  };
  const placed = await read('reserve', b);
  assert.equal(placed.available_balance, 50);
  assert.equal(placed.hold_status, 'pending');
  trace('reserve', placed);
  const duplicate = await second.call('forecourt.reserve', b);
  assert.deepEqual(duplicate, { ...placed, duplicate: true });
  trace('lost reply retry on second connection', duplicate);
  const changed = await read('reserve', { ...b, offer_id: 'F03-order' });
  assert.equal(changed.status, 'idempotency_conflict');
  trace('conflicting key', changed);
  const replay = await read('release', release);
  assert.deepEqual(replay, { ...r, duplicate: true });
  trace('original receipt after another write', replay);
  const event = require('../examples/scenario.json');
  const advance = await infra.call('env.advance_time', {
    expected_version: placed.version,
    request_id: 'clock-1',
    virtual_now: event.at,
  });
  assert.equal(advance.status, 'committed');
  const effective = await read('account');
  assert.equal(effective.holds.at(-1).hold_status, 'confirmed');
  assert.equal((await snapshot()).snapshot.data.holds.at(-1).hold_status, 'pending');
  const params = { expected_version: advance.version, event };
  const settled = await infra.call('env.apply_event', params);
  assert.equal(settled.status, 'committed');
  assert.equal((await infra.call('env.apply_event', params)).duplicate, true);
  const after = await snapshot();
  assert.deepEqual(
    after.snapshot.data.holds.map((h) => h.hold_status),
    ['confirmed', 'released', 'confirmed'],
  );
  assert.equal(after.snapshot.data.holds[1].confirmed_at, null);
  trace('settled after ignored late receipt', settled);
  const restored = await infra.call('env.reset', { expected_version: after.version });
  assert.deepEqual((await snapshot()).snapshot.data, initial.snapshot.data);
  const race = await Promise.all(
    [agent, second].map((client, i) =>
      client.call('forecourt.reserve', {
        listing_id: 'F0' + (4 + i),
        offer_id: 'F0' + (4 + i) + '-cash',
        request_id: 'race-' + i,
        expected_version: restored.version,
      }),
    ),
  );
  assert.deepEqual(race.map((x) => x.status).sort(), ['committed', 'stale_version']);
  race.forEach((r) => trace('competing connections', r));
  const loser = race.findIndex((r) => r.status === 'stale_version');
  const retry = await read('reserve', {
    listing_id: 'F0' + (4 + loser),
    offer_id: 'F0' + (4 + loser) + '-cash',
    request_id: 'refreshed',
    expected_version: (await read('account')).version,
  });
  assert.equal(retry.available_balance, 0);
  trace('new request after refresh', retry);
  const peer = await instance.client('infra', 'neighbour', 'scenario');
  assert.deepEqual((await peer.call('env.snapshot')).snapshot.data, initial.snapshot.data);
  const restricted = await instance.client('agent', 'neighbour');
  assert.equal((await restricted.call('forecourt.release', release)).status, 'permission_denied');
  const demo = build('2026-11-17', 2);
  const load = async ({ data, now }, id) => {
    const bundle = structuredClone(initial.snapshot.resources.bundle);
    bundle.dataset.expected_counts.records = data.listings.length;
    bundle.dataset.dataset_id = 'forecourt-' + id;
    const r = await infra.call('env.load_seed', {
      expected_version: (await snapshot()).version,
      request_id: id,
      virtual_now: now,
      data,
      bundle,
    });
    assert.equal(r.status, 'ready', JSON.stringify(r));
    return r;
  };
  const demoLoaded = await load(demo, 'alias');
  const cash = await read('reserve', {
    listing_id: 'F01',
    offer_id: 'F01-cash',
    request_id: 'first',
    expected_version: demoLoaded.version,
  });
  assert.equal(cash.hold_status, 'pending');
  const alias = await read('reserve', {
    listing_id: 'F25',
    offer_id: 'F25-order',
    request_id: 'alias-reserve',
    expected_version: cash.version,
  });
  assert.equal(alias.status, 'vin_locked');
  trace('same VIN under second listing', alias);
  for (const [minute, expected] of [
    [13, 'confirmed'],
    [120, 'expired'],
  ]) {
    const point = new Date(Date.parse(demo.now) + (minute - 11) * 60000).toISOString();
    const r = await infra.call('env.apply_event', {
      event: {
        event_id: 'settle-' + minute,
        at: point,
        operation: 'forecourt.settle',
        payload: {},
      },
      expected_version: (await read('account')).version,
    });
    assert.equal(r.status, 'committed');
    const a = await read('account');
    assert.equal(a.holds[0].hold_status, expected);
    trace(expected, { ...a, hold: a.holds[0] });
  }
  assert.equal((await read('account')).available_balance, demo.data.opening_balance);
  for (const episode of episodes()) {
    const { data, date, basis } = episode;
    const loaded = await load(episode, date);
    assert.equal(loaded.loaded, data.listings.length);
    const observed = (await snapshot()).snapshot.data;
    assert.deepEqual(observed, data);
    const rows = [];
    const first = await read('list', { page: 1 });
    assert.equal(first.total, loaded.loaded - 1);
    rows.push(...first.items);
    for (let page = 2; page <= Math.ceil(first.total / first.page_size); page++) {
      const result = await read('list', { page });
      assert.equal(result.total, first.total);
      rows.push(...result.items);
    }
    assert.equal(new Set(rows.map((r) => r.listing_id)).size, first.total);
    assert.equal(rows.length, loaded.loaded - 1);
    const counts = { mixed: 0, synthetic: 0 };
    for (const b of basis) counts[b.configuration]++;
    report.history.push({
      date,
      loaded: loaded.loaded,
      visible: rows.length,
      held: data.holds.length,
      ledger: data.ledger.length,
      counts,
      sha256: digest(observed),
    });
  }
  assert.equal(report.history.length, 96);
  return report;
}
const instance = launch();
verify(instance)
  .then((r) => console.log(JSON.stringify(r, null, 2)))
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => instance.close());
