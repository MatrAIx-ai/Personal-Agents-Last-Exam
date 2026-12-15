'use strict';
const test = require('node:test'),
  assert = require('node:assert/strict');
const app = require('../plugin.cjs'),
  o = require('../domain/ocean.cjs'),
  seed = require('../fixtures/minimal.json');
const clock = require('../fixtures/clock.json').initial_time,
  station_id = '9414290',
  profile_id = 'profile-1';
const range_start = '2026-11-20T00:00:00Z',
  range_end = '2026-11-20T23:59:00Z',
  period = { station_id, range_start, range_end };
const watch = {
  watch_key: 'swell',
  metric: 'anomaly_ft',
  comparator: 'gte',
  threshold_value: 1,
  station_id,
  window_start: clock,
  window_end: range_end,
};
const surge = {
  station_id,
  issued_at: clock,
  valid_from: range_start,
  valid_until: range_end,
  offset_ft: 1.65,
};
const used = new Set();
function run() {
  const data = structuredClone(seed),
    ctx = { binding: require('../fixtures/binding.json'), virtual_now: clock };
  app.validateSeed(ctx, data);
  let index = 0;
  function tool(op, args = {}) {
    const name = 'datumline.' + op,
      t = require('../tools.json').find((t) => t.name === name);
    used.add(name);
    const before = JSON.stringify(data),
      request_id = 'test-' + ++index;
    try {
      const { result } = app.handleTool(ctx, data, name, { ...args, request_id });
      if (t.read_only) assert.equal(JSON.stringify(data), before);
      else assert.equal(result.receipt.request_id, request_id);
      return result;
    } catch (e) {
      assert.equal(JSON.stringify(data), before);
      throw e;
    }
  }
  const event = (op, payload, at = clock) => {
    ctx.virtual_now = at;
    app.applyEvent(ctx, data, { operation: 'datumline.' + op, at, payload, event_id: 'e-' + ++index });
  };
  function schedule() {
    const w = tool('windows.compute', { ...period, profile_id }).windows[0];
    return tool('plan.create', {
      station_id,
      profile_id,
      planned_start: w.planned_start,
      planned_end: w.planned_end,
    }).plan;
  }
  return { ctx, data, tool, event, schedule };
}
test('11 stations, 37 constituents and MHHW anchor', () => {
  const { tool } = run();
  assert.equal(tool('stations.search').stations.length, 11);
  const s = tool('station.get', { station_id }).station;
  assert.equal(s.mhhw_ft, 5.84);
  assert.equal(s.constituents.length, 37);
});
test('verified observation, local time, all offsets and exact high', () => {
  const { tool } = run();
  for (const datum of ['MLLW', 'MHHW', 'MSL', 'NAVD88']) {
    const s = o.station(station_id);
    const r = tool('water_levels.query', {
      ...period,
      range_start: '2026-11-15T08:00:00Z',
      range_end: '2026-11-26T08:00:00Z',
      time_zone: 'local',
      datum,
    });
    assert.equal(r.levels[0].timestamp, '2026-11-15T00:00:00-08:00');
    assert.equal(r.levels[0].observed_ft, o.round(2.97 - o.shift(s, datum)));
    assert(
      r.extrema.some(
        (x) =>
          x.timestamp === '2026-11-25T10:49:00-08:00' && x.height_ft === o.round(7.029 - o.shift(s, datum)),
      ),
    );
    assert(!r.levels.some((x) => Date.parse(x.timestamp) > Date.parse(clock) && 'observed_ft' in x));
  }
});
test('subordinate missing geodetic datum and missing observation', () => {
  const { tool } = run(),
    q = { ...period, station_id: '9414792', range_start: '2026-11-18T00:00:00Z' };
  assert.throws(() => tool('water_levels.query', { ...q, datum: 'NAVD88' }), { code: 'datum_not_supported' });
  assert(tool('water_levels.query', q).levels[0].observation_gap);
});
test('current bearings and signed velocities', () => {
  const { tool } = run(),
    r = tool('currents.query', { ...period, station_id: 'SFB1203' });
  assert(r.events.some((x) => x.type === 'ebb' && x.velocity_knots < 0 && x.bearing === 257));
  assert(r.events.some((x) => x.type === 'slack'));
  assert.equal(r.intervals.length, r.events.length + 1);
});
test('bounds and active profile natural key', () => {
  const { tool } = run(),
    p = { profile_key: 'new', min_water_mllw_ft: 2, max_water_mllw_ft: 2 };
  assert.throws(() => tool('profile.upsert', p), { code: 'impossible_clearance_bounds' });
  p.max_water_mllw_ft = 5;
  assert.equal(
    tool('profile.upsert', p).profile.profile_id,
    tool('profile.upsert', { ...p, label: 'Bar' }).profile.profile_id,
  );
  assert.equal(tool('profiles.list').profiles.length, 4);
});
test('solar twilight and two-sided slack-water intersections', () => {
  const { tool } = run(),
    s = o.station(station_id);
  assert(o.daylight(Date.parse('2026-11-20T20:00Z'), s));
  assert(!o.daylight(Date.parse('2026-11-20T08:00Z'), s));
  const wins = tool('windows.compute', { ...period, profile_id: 'profile-2' }).windows;
  assert(wins.length);
  for (const { planned_start, planned_end } of wins) {
    assert(o.daylight(Date.parse(planned_start), s) && o.daylight(Date.parse(planned_end), s));
    tool('plan.create', { station_id, profile_id: 'profile-2', planned_start, planned_end });
  }
  assert.throws(
    () =>
      tool('plan.create', {
        station_id,
        profile_id: 'profile-2',
        planned_start: range_start,
        planned_end: range_end,
      }),
    { code: 'window_clearance_violated' },
  );
});
test('surge breaches frozen snapshot after archival, creates notice and recovers on downgrade', () => {
  const { tool, event, schedule } = run(),
    p = schedule();
  tool('profile.archive', { profile_id });
  assert.throws(() => tool('plan.create', { ...p }), { code: 'profile_archived' });
  event('anomaly.forecast_issued', surge);
  assert.equal(p.breach_kind, 'max_water_exceeded');
  assert.equal(p.profile_snapshot.status, 'active');
  assert(tool('notices.list').notices.some((x) => x.subject === p.plan_id));
  event('anomaly.forecast_issued', { ...surge, offset_ft: 0 });
  assert.equal(tool('plan.update', { plan_id: p.plan_id }).plan.status, 'revalidated');
});
test('live outage, explicit fallback and restore', () => {
  const { tool, event, schedule } = run(),
    { plan_id } = schedule();
  event('station.sensor_outage', { station_id, sensor_status: 'degraded_harmonic_only' });
  assert.throws(() => tool('plan.update', { plan_id }), { code: 'live_gauge_unavailable' });
  assert.equal(tool('plan.update', { plan_id, allow_harmonic_only: true }).plan.status, 'revalidated');
  event('station.sensor_outage', { station_id, sensor_status: 'operational' });
  assert.equal(tool('plan.update', { plan_id, allow_harmonic_only: false }).plan.confidence, 'operational');
});
test('pause is not retroactive, material revision withdraws open only', () => {
  const { tool, event } = run();
  const save = (patch) => tool('watch.upsert', { ...watch, ...patch }).watch;
  const w = save({ status: 'paused' });
  const alerts = () => tool('watches.list').episodes.filter((x) => x.watch_id === w.watch_id);
  event('anomaly.forecast_issued', surge);
  save({ status: 'active' });
  assert.equal(alerts().length, 0);
  event('anomaly.forecast_issued', surge);
  save({ label: 'Swell' });
  assert.equal(w.watch_revision, 1);
  save({ threshold_value: 1.1 });
  assert.equal(alerts()[0].status, 'withdrawn');
  event('anomaly.forecast_issued', surge);
  tool('alert.acknowledge', { episode_id: alerts()[1].episode_id });
  save({ threshold_value: 1.2 });
  assert.equal(alerts()[1].status, 'acknowledged');
  assert.equal(w.history.length, 3);
});
test('batch enforces clock, residual and observation breach', () => {
  const { tool, schedule, event } = run(),
    p = schedule(),
    timestamp = p.planned_start;
  const payload = {
    station_id,
    datum: 'MLLW',
    readings: [{ timestamp, observed_ft: 9, quality: 'preliminary' }],
  };
  assert.throws(() => event('gauge.observation_batch', payload), { code: 'invalid_event' });
  event('gauge.observation_batch', payload, timestamp);
  assert.equal(p.status, 'flagged_unsafe');
  const x = tool('water_levels.query', period).levels.find((x) => x.timestamp === timestamp);
  assert.equal(x.residual_ft, o.round(9 - x.predicted_ft));
});
test('revision chain and expiry are read-only', () => {
  const { ctx, tool, event } = run();
  const adv = {
    advisory_id: 'test',
    station_ids: [station_id],
    effective_from: clock,
    effective_until: range_end,
    status: 'active',
  };
  for (const revision of [1, 2]) event('advisory.upserted', { ...adv, revision });
  const list = () => tool('advisories.list', { station_id }).advisories;
  assert.equal(list()[1].status, 'superseded');
  ctx.virtual_now = '2026-12-01T00:00:00Z';
  assert.equal(list()[0].status, 'expired');
});
test('ICS exact fields, reschedule and terminal cancellation', () => {
  const { tool, schedule } = run(),
    { plan_id } = schedule();
  const text = () => tool('plan.export_ics', { plan_id }).ics;
  assert.deepEqual(
    text()
      .split('BEGIN:VEVENT\r\n')[1]
      .split('END:VEVENT')[0]
      .trim()
      .split('\r\n')
      .map((x) => x.split(':')[0]),
    'UID DTSTAMP DTSTART DTEND SUMMARY LOCATION SEQUENCE STATUS'.split(' '),
  );
  tool('plan.update', {
    plan_id,
    planned_start: '2026-11-20T17:00:00Z',
    planned_end: '2026-11-20T18:00:00Z',
  });
  assert(text().includes('SEQUENCE:1\r\n'));
  tool('plan.cancel', { plan_id });
  for (const op of ['plan.update', 'plan.cancel'])
    assert.throws(() => tool(op, { plan_id }), { code: 'plan_already_terminal' });
});
test('elapsed completion never writes and blocks both mutations', () => {
  const { ctx, tool, schedule } = run(),
    p = schedule();
  ctx.virtual_now = p.planned_end;
  assert.equal(tool('plans.list').plans.at(-1).status, 'completed');
  assert.equal(p.status, 'scheduled');
  for (const op of ['plan.update', 'plan.cancel'])
    assert.throws(() => tool(op, { plan_id: p.plan_id }), { code: 'plan_already_terminal' });
});
test('all business contracts exercised, app-instance reset declared', () => {
  assert.equal(used.size, 18);
  assert.equal(require('../contribution/contribution.json').state.reset_scope, 'app_instance');
});
