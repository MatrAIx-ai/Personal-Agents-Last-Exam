'use strict';
const { session } = require('./run.cjs'),
  assert = require('node:assert/strict');
session(false, async ({ infra, agent, snap, record, save, clock }) => {
  const baseline = await snap();
  const call = (op, args) => agent.call('datumline.' + op, args);
  const station_id = '9414290';
  const discovery = async (c) => (await c.request('tools/list')).result.tools.map((t) => t.name);
  const business = await discovery(agent),
    admin = await discovery(infra);
  assert.equal(business.length, 18);
  assert(admin.includes('env.advance_time') && !business.some((n) => n.startsWith('env.')));
  record('discovery', { business, admin });
  const args = {
    request_id: 'profile-test',
    expected_version: baseline.version,
    profile_key: 'test',
    min_water_mllw_ft: -1,
    max_water_mllw_ft: 5,
  };
  const written = await call('profile.upsert', args);
  assert(written.receipt && written.version.revision === 1);
  assert((await call('profile.upsert', args)).duplicate);
  assert.equal(
    (await call('profile.upsert', { ...args, min_water_mllw_ft: 0 })).status,
    'idempotency_conflict',
  );
  assert.equal((await call('profile.upsert', { ...args, request_id: 'stale' })).status, 'stale_version');
  const after = await snap();
  assert.deepEqual(
    after.snapshot.audit.slice(-2).map((x) => x.reason),
    ['idempotency_conflict', 'stale_version'],
  );
  record('retry-and-denials', { written, audit: after.snapshot.audit });
  async function reset() {
    const s = await snap(),
      r = await infra.call('env.reset', { expected_version: s.version });
    assert.equal(r.status, 'ready');
    const { snapshot, version } = await snap();
    assert(version.epoch > s.version.epoch);
    assert.equal(snapshot.virtual_now, clock);
    assert.deepEqual(snapshot.data, baseline.snapshot.data);
    record('env.reset', { version, virtual_now: snapshot.virtual_now });
    return version;
  }
  let v = await reset();
  const query = { station_id, range_start: '2026-11-18T16:00:00Z', range_end: '2026-11-19T00:00:00Z' };
  for (const [i, t] of [clock, '2026-11-19T00:00:00Z', '2026-12-31T23:00:00Z'].entries()) {
    if (i)
      v = (
        await infra.call('env.advance_time', { virtual_now: t, expected_version: v, request_id: 'time-' + i })
      ).version;
    const r = await call('water_levels.query', query);
    assert.equal(Date.parse(r.virtual_now), Date.parse(t));
    assert(!r.levels.some((x) => Date.parse(x.timestamp) > Date.parse(clock) && x.observed_ft != null));
    record('clock-only visibility', { t, levels: r.levels });
  }
  v = await reset();
  const events = require('../fixtures/events/nov_dec_2026.json');
  let count = 0;
  for (const event of events) {
    const r = await infra.call('env.apply_event', { event, expected_version: v });
    assert.equal(r.status, 'committed', JSON.stringify([event.event_id, r]));
    v = r.version;
    count += event.payload.readings?.length || 0;
    if (
      event.payload.station_id === station_id &&
      event.payload.readings &&
      event.payload.readings[0].timestamp.startsWith('2026-11-18')
    ) {
      const levels = (await call('water_levels.query', query)).levels;
      assert(levels.some((x) => Date.parse(x.timestamp) > Date.parse(clock) && x.observed_ft != null));
      record('batch visibility', { event_id: event.event_id, levels });
    }
  }
  const end = await snap();
  assert.equal(end.snapshot.data.readings.length, count);
  record('complete event replay', {
    events: events.length,
    readings: count,
    version: v,
    clock: end.snapshot.virtual_now,
    episodes: end.snapshot.data.episodes.length,
    notices: end.snapshot.data.notices.length,
  });
  await reset();
  save('history');
  console.log('PASS', events.length, count);
}).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
