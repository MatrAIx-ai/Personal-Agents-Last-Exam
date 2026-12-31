'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const app = require('../plugin.cjs');
const seed = require('../fixtures/minimal.json');
const binding = require('../fixtures/binding.json');
const clock = require('../fixtures/clock.json').initial_time;
const toolsSpec = require('../tools.json');

const exercised = new Set();

function createHarness() {
  const data = structuredClone(seed);
  const ctx = { binding, virtual_now: clock };
  app.validateSeed(ctx, data);
  let seq = 0;

  function call(op, args = {}) {
    const name = 'datumline.' + op;
    const spec = toolsSpec.find((t) => t.name === name);
    assert(spec, 'Tool declared in tools.json: ' + name);
    exercised.add(name);
    const snapBefore = JSON.stringify(data);
    const request_id = 'req-' + ++seq;
    try {
      const { result } = app.handleTool(ctx, data, name, {
        ...args,
        ...(spec.read_only ? {} : { request_id, expected_version: { epoch: 1, revision: seq } }),
      });
      if (spec.read_only) {
        assert.equal(JSON.stringify(data), snapBefore, name + ' must not mutate state on read');
      } else {
        assert.equal(result.receipt.request_id, request_id);
      }
      return result;
    } catch (err) {
      assert.equal(JSON.stringify(data), snapBefore, 'Failed operation must roll back cleanly');
      throw err;
    }
  }

  function emit(op, payload, at = clock) {
    ctx.virtual_now = at;
    app.applyEvent(ctx, data, {
      event_id: 'evt-' + ++seq,
      operation: 'datumline.' + op,
      at,
      payload,
    });
  }

  return { ctx, data, call, emit };
}

test('nationwide active water-level gauges, 3-region tide & current catalogs, and real station photos', () => {
  const { call } = createHarness();
  const wl = call('stations.search', { catalog: 'water_levels', limit: 500 });
  assert(wl.total >= 290, `Expected ~302 active WL stations, got ${wl.total}`);
  const tp = call('stations.search', { catalog: 'tide_predictions', limit: 2000 });
  assert(tp.total >= 500, `Expected hundreds of 3-region TP stations, got ${tp.total}`);
  const cp = call('currents.search', { query: 'SFB1203' });
  assert.equal(cp.bins.filter((b) => b.station_id === 'SFB1203').length, 3, 'All 3 depth bins of SFB1203 present');

  const sf = call('station.get', { station_id: '9414290' });
  assert.equal(sf.station.datums_mllw_ft.MHHW, 5.84);
  assert.equal(sf.station.constituents.length, 37);
  assert(sf.station.photos.length >= 5, 'San Francisco carries real multi-photo NOAA gallery');
  assert(sf.station.to_reach.includes('Golden Gate'), 'Real NOAA How to reach text present');
  assert(sf.station.sensors.length >= 5, 'Full DCP sensor table loaded');
  assert(sf.todays_tides.next_tide && sf.latest_observations.has_observations);
});

test('continuous 6-minute water-level curve without artificial sampling gaps, datum conversions & exports', () => {
  const { call } = createHarness();
  const r6 = call('water_levels.query', {
    station_id: '9414290',
    range_start: '2026-11-16',
    range_end: '2026-11-17',
    interval: '6m',
    time_zone: 'GMT',
    datum: 'MLLW',
    format: 'csv',
  });
  assert.equal(r6.levels.length, 480, '480 six-minute steps over 2 days');
  const gaps = r6.levels.filter((x) => x.observation_gap).length;
  assert.equal(gaps, 0, `Expected 0 artificial observation_gap rows on 6-min view, got ${gaps}`);
  assert(r6.export_text.startsWith('Date Time (GMT)'));

  const r1h = call('water_levels.query', {
    station_id: '9414290',
    range_start: '2026-11-16',
    range_end: '2026-11-17',
    interval: '1h',
    datum: 'MHHW',
    units: 'metric',
  });
  assert.equal(r1h.levels.length, 48, '48 hourly steps over 2 days');

  for (const interval of ['hilo', 'daily', 'monthly']) {
    const res = call('water_levels.query', {
      station_id: '9414290',
      range_start: '2026-10-01',
      range_end: '2026-11-17',
      interval,
    });
    assert(res.levels.length > 0, `Non-empty ${interval} water-level view`);
  }

  // Future window strictly hides observations > virtual_now
  const fut = call('water_levels.query', {
    station_id: '9414290',
    range_start: '2026-11-18',
    range_end: '2026-11-19',
    interval: '1h',
    time_zone: 'GMT',
  });
  assert(!fut.levels.some((x) => x.utc_ms > Date.parse(clock) && x.observed != null));
});

test('subordinate station rejects unsurveyed NAVD88 datum and applies tidepredoffsets cleanly', () => {
  const { call } = createHarness();
  assert.throws(
    () =>
      call('tide_predictions.query', {
        station_id: '9414792',
        range_start: '2026-11-18',
        range_end: '2026-11-19',
        datum: 'NAVD88',
      }),
    { code: 'datum_not_supported' },
  );

  const sub = call('tide_predictions.query', {
    station_id: '9414792',
    range_start: '2026-11-18',
    range_end: '2026-11-19',
    interval: 'hilo',
  });
  assert(sub.predictions.length >= 6 && sub.station.prediction_type === 'Subordinate');
});

test('tide predictions interval control changes row counts across H/L, 1h, 30m, 15m, 6m, calendar & annual', () => {
  const { call } = createHarness();
  const base = { station_id: '9414290', range_start: '2026-11-18', range_end: '2026-11-19', time_zone: 'GMT' };
  const hilo = call('tide_predictions.query', { ...base, interval: 'hilo' });
  const h1 = call('tide_predictions.query', { ...base, interval: '1h' });
  const m30 = call('tide_predictions.query', { ...base, interval: '30m' });
  const m15 = call('tide_predictions.query', { ...base, interval: '15m' });
  const m6 = call('tide_predictions.query', { ...base, interval: '6m', clock_format: '24h', format: 'txt' });

  assert(hilo.predictions.length >= 6 && hilo.predictions.length <= 10);
  assert.equal(h1.predictions.length, 48);
  assert.equal(m30.predictions.length, 96);
  assert.equal(m15.predictions.length, 192);
  assert.equal(m6.predictions.length, 480);
  assert(m6.export_text.includes('NOAA/NOS/CO-OPS'));

  const filtered = call('tide_predictions.query', {
    ...base,
    interval: 'hilo',
    threshold_direction: 'gte',
    threshold_value: 5.0,
  });
  assert(filtered.predictions.every((p) => p.predicted >= 5.0));

  const cal = call('tide_predictions.query', { station_id: '9414290', range_start: '2026-11-01', view_mode: 'calendar' });
  assert.equal(cal.calendar_days.length, 30);

  const ann = call('tide_predictions.query', { station_id: '9414290', range_start: '2026-01-01', view_mode: 'annual', format: 'xml' });
  assert(ann.predictions.length > 1300 && ann.export_text.includes('<data station="9414290"'));
});

test('multi-bin current predictions across SFB1203 bins, intervals, cm/sec conversion & exports', () => {
  const { call } = createHarness();
  const b18 = call('currents.query', { id: 'SFB1203_18', begin_date: '2026-11-18', range_hours: 48, format: 'csv' });
  const b5 = call('currents.query', { id: 'SFB1203_5', begin_date: '2026-11-18', range_hours: 48 });
  assert.equal(b18.sibling_bins.length, 3);
  assert.equal(b18.bin.depth_ft, 30);
  assert.equal(b5.bin.depth_ft, 200);
  assert(b18.events.some((e) => e.event === 'flood' && e.speed > 0));
  assert(b18.events.some((e) => e.event === 'ebb' && e.speed < 0));
  assert(b18.events.some((e) => e.event === 'slack' && e.speed === 0));
  assert(b18.export_text.includes('Speed (knots)'));

  const c6m = call('currents.query', {
    id: 'SFB1203_18',
    begin_date: '2026-11-18',
    range_hours: 48,
    interval: '6m',
    units: 'cm_sec',
    format: 'xml',
  });
  assert(c6m.rows.length >= 480 && c6m.export_text.includes('cm/sec'));
});

test('meteorology, datums, harmonics, sea-level trends, extreme water levels & high-tide flooding outlooks', () => {
  const { call } = createHarness();
  const met = call('meteorology.query', {
    station_id: '9414290',
    range_start: '2026-11-17',
    range_end: '2026-11-18',
    interval: '6m',
    format: 'csv',
  });
  assert(met.series.length > 100 && met.export_text.includes('Wind Speed'));

  const dat = call('datums.get', { station_id: '9414290', epoch_mode: 'present' });
  const sup = call('datums.get', { station_id: '9414290', epoch_mode: 'superseded' });
  assert(dat.datums.some((d) => d.name === 'MHHW' && d.value === 5.84));
  assert(sup.datums.length > 5 && dat.benchmarks.length > 0);

  const hc = call('harmonics.get', { station_id: '9414290', units: 'metric', phase_zone: 'GMT' });
  assert.equal(hc.constituents.length, 37);
  assert.equal(hc.constituents[0].name, 'M2');

  const slt = call('sea_level_trends.get', { station_id: '9414290' });
  assert(slt.trend && slt.stations.length >= 140);

  const ewl = call('extreme_levels.get', { station_id: '9414290', datum: 'MHHW' });
  assert(ewl.high_exceedance.length > 0 && ewl.top_ten.length > 0);

  const htf = call('flooding_outlook.get', { station_id: '9414290' });
  assert(htf.outlook && htf.national_outlooks.length >= 100 && htf.annual_counts.length > 10);
});

test('favorites, display preferences, and all 3 Infra event handlers', () => {
  const { call, emit } = createHarness();
  const initialFavs = call('favorites.list').favorites.length;
  call('favorite.add', { station_id: '9414290', note: 'Primary Bay gate gauge' });
  assert.equal(call('favorites.list').favorites.length, initialFavs + 1);
  assert.equal(call('station.get', { station_id: '9414290' }).is_favorite, true);

  call('favorite.remove', { station_id: '9414290' });
  assert.equal(call('favorites.list').favorites.length, initialFavs);
  assert.throws(() => call('favorite.remove', { station_id: '9414290' }), { code: 'favorite_not_found' });

  const pref = call('preferences.update', { units: 'metric', clock_format: '24h', auto_refresh: false });
  assert.equal(pref.account.units, 'metric');
  assert.equal(pref.account.auto_refresh, false);

  // Reject future reading in gauge.observation_batch
  assert.throws(
    () =>
      emit(
        'gauge.observation_batch',
        {
          station_id: '9414290',
          datum: 'MLLW',
          readings: [{ timestamp: '2026-11-19T00:00:00Z', observed_ft: 6.12, quality: 'preliminary' }],
        },
        clock,
      ),
    { code: 'invalid_event' },
  );

  // Commit valid post-clock gauge, met, and status events
  emit(
    'gauge.observation_batch',
    {
      station_id: '9414290',
      datum: 'MLLW',
      readings: [{ timestamp: '2026-11-18T18:00:00Z', observed_ft: 6.12, quality: 'preliminary' }],
    },
    '2026-11-18T18:00:00Z',
  );
  emit(
    'met.observation_batch',
    {
      station_id: '9414290',
      readings: [{ timestamp: '2026-11-18T18:00:00Z', wind_speed_kn: 14.5, wind_dir_deg: 290, air_temp_f: 58.2, air_pressure_mb: 1016.8, quality: 'preliminary' }],
    },
    '2026-11-18T18:00:00Z',
  );
  emit(
    'station.status_updated',
    {
      station_id: '9414290',
      sensor_status: 'degraded',
      notice: 'Scheduled acoustic leveling check',
    },
    '2026-11-18T18:05:00Z',
  );

  const after = call('station.get', { station_id: '9414290', units: 'standard' });
  assert.equal(after.station.sensor_status, 'degraded');
  assert.equal(after.latest_observations.water_level.observed, 6.12);
});

test('all 16 MCP tool contracts exercised and app_instance reset_scope declared', () => {
  assert.equal(exercised.size, 16);
  assert.equal(require('../contribution/contribution.json').state.reset_scope, 'app_instance');
  assert.deepEqual(require('../contribution/contribution.json').messaging.publishes, []);
});
