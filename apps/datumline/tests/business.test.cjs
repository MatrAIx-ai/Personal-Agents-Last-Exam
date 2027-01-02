'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { execFileSync } = require('node:child_process');
const app = require('../plugin.cjs');
const { wlStations } = require('../domain/ocean.cjs');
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

test('full nationwide NOAA station coverage: 302 active WL, 2,931+ historic WL, 3,502 TP, 5,860 CP bins (334 CA), and 1,760+ photos', () => {
  const { call } = createHarness();
  const wl = call('stations.search', { catalog: 'water_levels', limit: 500 });
  assert.equal(wl.total, 302, `Expected all 302 active WL stations, got ${wl.total}`);

  const hwl = call('stations.search', { catalog: 'historic_water_levels', limit: 100 });
  assert(hwl.total >= 2931, `Expected >= 2,931 historic WL stations, got ${hwl.total}`);

  const both = call('stations.search', { catalog: 'active_and_historic_wl', limit: 100 });
  assert.equal(both.total, wl.total + hwl.total, 'Active & Historic toggle combines active + historic gauges');

  const tp = call('stations.search', { catalog: 'tide_predictions', limit: 4000 });
  assert.equal(tp.total, 3502, `Expected all 3,502 nationwide TP stations, got ${tp.total}`);

  const cpAll = call('currents.search', { limit: 100 });
  assert.equal(cpAll.total, 5860, `Expected all 5,860 nationwide current bins, got ${cpAll.total}`);
  const cpCa = call('currents.search', { state: 'CA', limit: 500 });
  assert.equal(cpCa.total, 334, `Expected all 334 California current bins, got ${cpCa.total}`);
  const cpSfb = call('currents.search', { query: 'SFB1203' });
  assert.equal(cpSfb.bins.filter((b) => b.station_id === 'SFB1203').length, 3, 'All 3 depth bins of SFB1203 present');

  const activePhotoSum = wlStations.reduce((acc, s) => acc + (s.photos?.length || 0), 0);
  assert(activePhotoSum >= 1760, `Expected >= 1,760 active-station NOAA photos, got ${activePhotoSum}`);

  const sf = call('station.get', { station_id: '9414290' });
  assert.equal(sf.station.datums_mllw_ft.MHHW, 5.84);
  assert.equal(sf.station.constituents.length, 37);
  assert(sf.station.photos.length >= 5, 'San Francisco carries real multi-photo NOAA gallery');
  assert(sf.station.to_reach.includes('Golden Gate'), 'Real NOAA How to reach text present');
});

test('100% of nearby-station links resolve with 0 Unknown NOAA station errors, plus universal search (city, ZIP, lat,lon, Mid-Atlantic & Southeast)', () => {
  const { call } = createHarness();
  let totalNearbyChecked = 0;
  for (const s of wlStations) {
    for (const nb of s.nearby || []) {
      const got = call('station.get', { station_id: nb.station_id });
      assert(got.station && got.station.station_id, `Nearby link ${nb.station_id} from ${s.station_id} resolved`);
      totalNearbyChecked++;
    }
  }
  assert(totalNearbyChecked >= 2600, `Expected >= 2,600 nearby links verified, got ${totalNearbyChecked}`);

  // Region "Mid-Atlantic & Southeast"
  const midSe = call('stations.search', { catalog: 'water_levels', region: 'Mid-Atlantic & Southeast', limit: 500 });
  assert(midSe.total >= 50, `Expected >= 50 coastal gauges in Mid-Atlantic & Southeast, got ${midSe.total}`);

  // City/place, ZIP code, and lat,lon coordinate search
  const oakland = call('stations.search', { query: 'Oakland', catalog: 'all', limit: 50 });
  assert(oakland.total >= 1, 'Search for "Oakland" finds matching stations');
  const gg = call('stations.search', { query: 'Golden Gate', catalog: 'all', limit: 50 });
  assert(gg.total >= 1, 'Search for "Golden Gate" finds matching stations');
  const zip = call('stations.search', { query: '94123', catalog: 'all', limit: 25 });
  assert(zip.search_origin?.kind === 'zip' && zip.total >= 5, 'Search for ZIP 94123 finds SF Bay stations');
  const coords = call('stations.search', { query: '38,-122', catalog: 'tide_predictions', limit: 25 });
  assert(coords.search_origin?.kind === 'coords' && coords.total >= 10, 'Search for "38,-122" on Tide Predictions works');
});

test('coordinates formatted in degrees and decimal minutes with exact N/S and E/W signs, and unpublished sea-level trends stay null', () => {
  const { call } = createHarness();
  const sf = call('station.get', { station_id: '9414290' }).station;
  assert.equal(sf.lat_dmm, "37° 48.4' N");
  assert.equal(sf.lon_dmm, "122° 28.0' W");

  for (const eastId of ['1630000', '1820000', '1890000']) {
    const st = call('station.get', { station_id: eastId }).station;
    assert(st.lon_dmm.endsWith(' E'), `${eastId} (${st.name}) must be East longitude, got ${st.lon_dmm}`);
  }
  const pago = call('station.get', { station_id: '1770000' }).station;
  assert.equal(pago.lat_dmm, "14° 16.8' S", `Pago Pago must be 14° 16.8' S, got ${pago.lat_dmm}`);
  assert(pago.lon_dmm.endsWith(' W'));

  // Unpublished sea-level trends (Guam, Pago Pago, Redwood City) must NEVER report "0 ± 0 ft/century"
  for (const unpubId of ['1630000', '1770000', '9414523']) {
    const sl = call('sea_level_trends.get', { station_id: unpubId });
    assert.equal(sl.published, false, `${unpubId} must have published=false`);
    assert.equal(sl.trend.trend_mm_yr, null);
    assert(!sl.trend.display_rate.includes('0 ± 0'), `Unpublished trend ${unpubId} must not show 0 ± 0`);
  }

  const sfSl = call('sea_level_trends.get', { station_id: '9414290' });
  assert.equal(sfSl.published, true);
  assert(sfSl.monthly_means.length > 1000, 'San Francisco 1900-2026 monthly MSL history loaded');
  assert(sfSl.interannual_variability.length > 100, 'Interannual variability series computed');
});

test('continuous 2025-2026 6-minute water-level & hourly/6-minute weather across Core 33 (incl. San Diego June 10-11, 2025 = 480 rows)', () => {
  const { call } = createHarness();
  // San Diego 9410170 on June 10-11, 2025 (explicit @Jasonya regression check!)
  const sdJune = call('water_levels.query', {
    station_id: '9410170',
    range_start: '2025-06-10',
    range_end: '2025-06-11',
    interval: '6m',
    time_zone: 'GMT',
    datum: 'MLLW',
  });
  assert.equal(sdJune.levels.length, 480, '480 six-minute steps on San Diego June 10-11, 2025');
  assert.equal(
    sdJune.levels.filter((x) => x.observation_gap).length,
    0,
    'Zero artificial observation_gap rows on San Diego June 10-11, 2025',
  );

  const sdMetJune = call('meteorology.query', {
    station_id: '9410170',
    range_start: '2025-06-10',
    range_end: '2025-06-11',
    interval: '1h',
    time_zone: 'GMT',
  });
  assert(sdMetJune.series.length >= 46, `Expected full hourly weather (>=46 rows, not 16 3-hr rows), got ${sdMetJune.series.length}`);

  const r6 = call('water_levels.query', {
    station_id: '9414290',
    range_start: '2026-11-16',
    range_end: '2026-11-17',
    interval: '6m',
    time_zone: 'GMT',
    datum: 'MLLW',
    format: 'csv',
  });
  assert.equal(r6.levels.length, 480);
  assert.equal(r6.levels.filter((x) => x.observation_gap).length, 0);
  assert(r6.levels.every((x) => x.quality === 'preliminary'), 'Active November 2026 observations are preliminary at Nov 18 clock');
  assert(sdJune.levels.every((x) => x.quality === 'verified'), 'Completed June 2025 observations are verified');
  const boundary = call('water_levels.query', {
    station_id: '9414290',
    range_start: '2026-10-31',
    range_end: '2026-11-01',
    interval: '1h',
    time_zone: 'GMT',
  });
  assert(
    boundary.levels.some((x) => x.quality === 'verified') && boundary.levels.some((x) => x.quality === 'preliminary'),
    'Month-boundary query distinguishes Verified (Oct) and Preliminary (Nov) series simultaneously',
  );
  assert(r6.export_text.startsWith('Date Time (GMT)'));

  // Non-core active gauge returns exact NOAA missing-data message
  const nonCore = wlStations.find((s) => !s.has_core_obs);
  const ncWl = call('water_levels.query', {
    station_id: nonCore.station_id,
    range_start: '2026-11-16',
    range_end: '2026-11-17',
    interval: '6m',
  });
  assert(ncWl.meta.no_data_message && ncWl.meta.no_data_message.startsWith('No data was found.'));
});

test('nationwide harmonic & subordinate tide predictions across NY, WA, AK, HI, CA & intervals', () => {
  const { call } = createHarness();
  for (const sid of ['9414290', '8518750', '9447130', '9455920', '1612340', '9414792']) {
    const res = call('tide_predictions.query', {
      station_id: sid,
      range_start: '2026-11-18',
      range_end: '2026-11-19',
      interval: 'hilo',
    });
    assert(res.predictions.length >= 4, `Expected valid H/L tide predictions for ${sid}, got ${res.predictions.length}`);
  }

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

  const base = { station_id: '9414290', range_start: '2026-11-18', range_end: '2026-11-19', time_zone: 'GMT' };
  assert.equal(call('tide_predictions.query', { ...base, interval: '1h' }).predictions.length, 48);
  assert.equal(call('tide_predictions.query', { ...base, interval: '30m' }).predictions.length, 96);
  assert.equal(call('tide_predictions.query', { ...base, interval: '15m' }).predictions.length, 192);
  assert.equal(call('tide_predictions.query', { ...base, interval: '6m', format: 'txt' }).predictions.length, 480);
  assert.equal(call('tide_predictions.query', { station_id: '9414290', range_start: '2026-11-01', view_mode: 'calendar' }).calendar_days.length, 30);
});

test('multi-bin current predictions across SFB1203 and non-3-region bins (e.g. NY/WA/AK)', () => {
  const { call } = createHarness();
  const b18 = call('currents.query', { id: 'SFB1203_18', begin_date: '2026-11-18', range_hours: 48, format: 'csv' });
  assert.equal(b18.sibling_bins.length, 3);
  assert(b18.events.some((e) => e.event === 'flood' && e.speed > 0));
  assert(b18.events.some((e) => e.event === 'ebb' && e.speed < 0));

  const nyBins = call('currents.search', { state: 'NY', limit: 20 }).bins;
  const nyHarmonic = nyBins.find((b) => b.prediction_type !== 'Weak');
  const nyPred = call('currents.query', { id: nyHarmonic.bin_id, begin_date: '2026-11-18', range_hours: 48 });
  assert(nyPred.events.length >= 4, `Expected valid current events for NY bin ${nyHarmonic.bin_id}`);
});

test('real PORTS (43 programs, SF Bay = 24 stations), real OFS (16 models, strict coverage), real News, Datums HAT/LAT/Max/Min, Flooding & Astronomical', () => {
  const { call } = createHarness();
  const ports = call('products.get', { section: 'ports', code: 'sf' });
  assert.equal(ports.data.total_systems, 43);
  assert.equal(ports.data.selected.name, 'San Francisco Bay PORTS');
  assert.equal(ports.data.selected.stations.length, 24, 'SF Bay PORTS has its exact 24 real stations');
  assert(!ports.data.selected.stations.some((s) => /San Diego|Los Angeles/i.test(s.name)));

  const ofsSf = call('products.get', { section: 'ofs', station_id: '9414290' });
  assert.equal(ofsSf.data.total_models, 16);
  assert.equal(ofsSf.data.covered, true);
  assert.equal(ofsSf.data.selected.upper, 'SFBOFS');

  // Honolulu 1612340 has no NOAA OFS model -> covered must be false!
  const ofsHi = call('products.get', { section: 'ofs', station_id: '1612340' });
  assert.equal(ofsHi.data.covered, false);

  const news = call('products.get', { section: 'news' });
  assert(news.data.articles.length >= 15);
  assert(news.data.featured.timestamp <= '2026-11-19');

  const astro = call('products.get', { section: 'astronomical', station_id: '9414290', year: 2026, month: 11 });
  assert.equal(astro.data.days.length, 30);
  assert(astro.data.phases.length >= 3);

  const inv = call('products.get', { section: 'inventory', station_id: '9414290' });
  assert(inv.data.inventory.length >= 5);

  const dat = call('datums.get', { station_id: '9414290', reference_datum: 'MSL' });
  assert(dat.datums.some((d) => d.name === 'HAT'));
  assert(dat.datums.some((d) => d.name === 'LAT'));
  assert(dat.extremes.max_tide && dat.extremes.max_tide.date);
  assert(dat.extremes.min_tide && dat.extremes.min_tide.date);

  const hc = call('harmonics.get', { station_id: '9414290', units: 'metric', phase_zone: 'GMT' });
  assert.equal(hc.constituents.length, 37);

  const ewl = call('extreme_levels.get', { station_id: '9414290', datum: 'MHHW' });
  assert(ewl.high_exceedance.length > 0 && ewl.top_ten.length > 0);

  const htf = call('flooding_outlook.get', {
    station_id: '9414290',
    datum: 'MHHW',
    threshold_value: 0.5,
    range_start: '2026-10-01',
    range_end: '2026-11-18',
    month: '2026-11',
  });
  assert(htf.outlook && htf.monthly_outlooks.length >= 100 && htf.inundation_analysis);
});

test('favorites, preferences, Infra events, and external DATUMLINE_DATA_DIR gzipped dataset loader', () => {
  const { call, emit } = createHarness();
  const initialFavs = call('favorites.list').favorites.length;
  call('favorite.add', { station_id: '9414290', note: 'Primary Bay gate gauge' });
  assert.equal(call('favorites.list').favorites.length, initialFavs + 1);
  call('favorite.remove', { station_id: '9414290' });
  assert.equal(call('favorites.list').favorites.length, initialFavs);

  const pref = call('preferences.update', { units: 'metric', clock_format: '24h', auto_refresh: false });
  assert.equal(pref.account.units, 'metric');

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
      readings: [{ timestamp: '2026-11-18T18:00:00Z', wind_speed_kn: 14.5, wind_dir_deg: 290, air_temp_f: 58.2, air_pressure_mb: 1016.8 }],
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

  // Verify external / Hugging Face DATUMLINE_DATA_DIR gzipped loader if .artifacts/full_dataset exists
  const fullDir = path.resolve(__dirname, '../../../.artifacts/full_dataset');
  if (fs.existsSync(path.join(fullDir, 'catalog.json.gz'))) {
    const out = execFileSync(
      process.execPath,
      [
        '-e',
        'const o = require("./apps/datumline/domain/ocean.cjs"); console.log(JSON.stringify({wl:o.wlStations.length,tp:o.tpStations.length,cp:o.cpStations.length}));',
      ],
      { cwd: path.resolve(__dirname, '../../..'), env: { ...process.env, DATUMLINE_DATA_DIR: fullDir } },
    ).toString();
    const parsed = JSON.parse(out.trim());
    assert.equal(parsed.wl, 302);
    assert.equal(parsed.tp, 3502);
    assert.equal(parsed.cp, 5860);
  }
});

test('all 17 MCP tool contracts exercised and app_instance reset_scope declared', () => {
  assert.equal(exercised.size, 17);
  assert.equal(require('../contribution/contribution.json').state.reset_scope, 'app_instance');
  assert.deepEqual(require('../contribution/contribution.json').messaging.publishes, []);
});
