'use strict';
const {
  catalog,
  wlStations,
  tpStations,
  cpStations,
  wlById,
  cpByStationId,
  slTrendsById,
  ewlById,
  htfById,
  fail,
  parseMs,
  round2,
  getWaterStation,
  findAnyStation,
  datumShiftFt,
  convertLen,
  getStationSummaryView,
  queryWaterLevels,
  queryTidePredictions,
  queryCurrents,
  queryMeteorology,
} = require('./domain/ocean.cjs');

const DATUM_DESCRIPTIONS = {
  MHHW: 'Mean Higher-High Water',
  MHW: 'Mean High Water',
  MTL: 'Mean Tide Level',
  MSL: 'Mean Sea Level',
  DTL: 'Mean Diurnal Tide Level',
  MLW: 'Mean Low Water',
  MLLW: 'Mean Lower-Low Water',
  NAVD88: 'North American Vertical Datum of 1988',
  STND: 'Station Datum',
  GT: 'Great Diurnal Range',
  MN: 'Mean Range of Tide',
  DHQ: 'Mean Diurnal High Water Inequality',
  DLQ: 'Mean Diurnal Low Water Inequality',
};

const RANGE_KEYS = new Set(['GT', 'MN', 'DHQ', 'DLQ']);

function validateSeed(ctx, d) {
  if (
    !ctx.binding.accounts.some(
      (x) => x.app_id === 'datumline' && x.account_id === d.account_id && x.owner_person_id === d.owner_person_id,
    )
  ) {
    fail('invalid_seed', 'Unbound account');
  }
  const favIds = new Set();
  const favStations = new Set();
  for (const f of d.favorites || []) {
    if (!f.favorite_id || favIds.has(f.favorite_id) || favStations.has(f.station_id)) {
      fail('invalid_seed', 'Duplicate or missing favorite station entry');
    }
    findAnyStation(f.station_id);
    favIds.add(f.favorite_id);
    favStations.add(f.station_id);
  }
  for (const [sid, ov] of Object.entries(d.station_overrides || {})) {
    getWaterStation(sid);
    if (!['operational', 'degraded'].includes(ov.sensor_status)) {
      fail('invalid_seed', 'Invalid station override status');
    }
  }
  const now = parseMs(ctx.virtual_now);
  for (const r of d.readings || []) {
    getWaterStation(r.station_id);
    if (!Number.isFinite(r.observed_ft) || parseMs(r.timestamp) > now) {
      fail('invalid_seed', 'Future or invalid water-level reading in seed');
    }
  }
  for (const m of d.met_readings || []) {
    getWaterStation(m.station_id);
    if (parseMs(m.timestamp) > now) {
      fail('invalid_seed', 'Future meteorological reading in seed');
    }
  }
}

function handleTool(ctx, data, name, args = {}) {
  const { expected_version, request_id, ...a } = args;
  const now = parseMs(ctx.virtual_now);
  const op = name.slice('datumline.'.length);
  const favSet = new Set((data.favorites || []).map((f) => f.station_id));

  const read = (result) => ({ data, result: { ...result, virtual_now: ctx.virtual_now } });
  const write = (objectId, payload) => ({
    data,
    result: {
      ...payload,
      receipt: {
        request_id,
        operation: name,
        at: ctx.virtual_now,
        object_id: objectId,
      },
    },
  });

  switch (op) {
    case 'stations.search': {
      const cat = a.catalog || 'all';
      const q = (a.query || '').trim().toLowerCase();
      const stFilter = (a.state || '').trim().toLowerCase();
      const regFilter = (a.region || '').trim().toLowerCase();
      const predFilter = a.prediction_type || null;

      let pool = [];
      if (cat === 'all' || cat === 'water_levels') {
        pool.push(
          ...wlStations.map((s) => ({
            catalog: 'water_levels',
            station_id: s.station_id,
            name: s.name,
            state: s.state,
            area: s.area,
            region: s.region,
            latitude: s.latitude,
            longitude: s.longitude,
            tide_type: s.tide_type,
            prediction_type: s.tidal ? 'Harmonic' : 'Non-tidal',
            sensor_status: data.station_overrides?.[s.station_id]?.sensor_status || s.sensor_status,
            has_photos: s.photos?.length > 0,
            photo: s.photos?.[0] || null,
            has_core_obs: !!s.has_core_obs,
            is_favorite: favSet.has(s.station_id),
          })),
        );
      }
      if (cat === 'all' || cat === 'tide_predictions') {
        const seen = cat === 'all' ? new Set(pool.map((x) => x.station_id)) : new Set();
        for (const s of tpStations) {
          if (seen.has(s.station_id)) continue;
          pool.push({
            catalog: 'tide_predictions',
            station_id: s.station_id,
            name: s.name,
            state: s.state,
            area: s.state_name || s.state,
            region: s.region,
            latitude: s.latitude,
            longitude: s.longitude,
            prediction_type: s.prediction_type,
            ref_station_id: s.ref_station_id,
            is_favorite: favSet.has(s.station_id),
          });
        }
      }
      if (cat === 'all' || cat === 'currents') {
        for (const c of cpStations) {
          pool.push({
            catalog: 'currents',
            station_id: c.bin_id,
            base_station_id: c.station_id,
            bin: c.bin,
            depth_ft: c.depth_ft,
            name: c.name,
            state: c.state,
            area: c.state_name,
            region: c.region,
            subregion: c.subregion,
            latitude: c.latitude,
            longitude: c.longitude,
            prediction_type: c.prediction_type,
            flood_bearing: c.flood_bearing,
            ebb_bearing: c.ebb_bearing,
            is_favorite: favSet.has(c.bin_id) || favSet.has(c.station_id),
          });
        }
      }

      const matches = pool.filter((x) => {
        if (a.favorites_only && !x.is_favorite) return false;
        if (predFilter && x.prediction_type !== predFilter) return false;
        if (stFilter && ![x.state, x.area].some((v) => String(v || '').toLowerCase() === stFilter)) return false;
        if (regFilter && !String(x.region || '').toLowerCase().includes(regFilter) && !String(x.area || '').toLowerCase().includes(regFilter)) {
          return false;
        }
        if (q) {
          const hay = [x.station_id, x.base_station_id, x.name, x.state, x.area, x.region, x.subregion]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();
          return hay.includes(q);
        }
        return true;
      });

      const offset = a.offset || 0;
      const limit = a.limit || 500;
      return read({
        total: matches.length,
        counts: {
          active_water_levels: wlStations.length,
          historic_water_levels: catalog.meta?.historic_wl_count || 2931,
          tide_predictions_3regions: tpStations.length,
          national_tide_predictions: catalog.meta?.national_tp_count || 3502,
          current_bins_3regions: cpStations.length,
          national_current_bins: catalog.meta?.national_cp_bins_count || 5860,
        },
        stations: matches.slice(offset, offset + limit),
        account: data.account,
        favorite_ids: [...favSet],
      });
    }

    case 'station.get': {
      const units = a.units || data.account.units || 'standard';
      const view = getStationSummaryView(data, a.station_id, now, units);
      return read({
        ...view,
        is_favorite: favSet.has(view.station.station_id) || (view.station.bin_id ? favSet.has(view.station.bin_id) : false),
        account: data.account,
      });
    }

    case 'water_levels.query':
      return read(
        queryWaterLevels(
          data,
          {
            ...a,
            units: a.units || data.account.units || 'standard',
            datum: a.datum || data.account.preferred_datum || 'MLLW',
          },
          now,
        ),
      );

    case 'tide_predictions.query':
      return read(
        queryTidePredictions(
          {
            ...a,
            units: a.units || data.account.units || 'standard',
            clock_format: a.clock_format || data.account.clock_format || '12h',
          },
          now,
        ),
      );

    case 'currents.search': {
      const q = (a.query || '').trim().toLowerCase();
      const st = (a.state || '').trim().toLowerCase();
      const reg = (a.region || '').trim().toLowerCase();
      const sid = (a.station_id || '').trim().toLowerCase();

      const stateCounts = new Map();
      const regionCounts = new Map();
      for (const c of cpStations) {
        const sk = `${c.state}|${c.state_name}|${c.group_id}`;
        stateCounts.set(sk, (stateCounts.get(sk) || 0) + 1);
        regionCounts.set(c.region, (regionCounts.get(c.region) || 0) + 1);
      }
      const states = [...stateCounts.entries()]
        .map(([k, count]) => {
          const [code, state_name, group_id] = k.split('|');
          return { state: code, state_name, group_id, count };
        })
        .sort((x, y) => x.state_name.localeCompare(y.state_name));
      const regions = [...regionCounts.entries()].map(([region, count]) => ({ region, count }));

      let filtered = cpStations;
      if (sid) filtered = filtered.filter((c) => c.station_id.toLowerCase() === sid || c.bin_id.toLowerCase() === sid);
      if (st) {
        filtered = filtered.filter(
          (c) => c.state.toLowerCase() === st || c.state_name.toLowerCase() === st || c.group_id === st,
        );
      }
      if (reg) filtered = filtered.filter((c) => c.region.toLowerCase().includes(reg));
      if (q) {
        filtered = filtered.filter((c) =>
          [c.station_id, c.bin_id, c.name, c.state, c.state_name, c.subregion].join(' ').toLowerCase().includes(q),
        );
      }
      return read({
        total: filtered.length,
        regions,
        states,
        bins: filtered.slice(0, a.limit || 500),
      });
    }

    case 'currents.query':
      return read(
        queryCurrents(
          {
            ...a,
            clock_format: a.clock_format || data.account.clock_format || '12h',
          },
          now,
        ),
      );

    case 'meteorology.query':
      return read(
        queryMeteorology(
          data,
          {
            ...a,
            units: a.units || data.account.units || 'standard',
          },
          now,
        ),
      );

    case 'datums.get': {
      const s = getWaterStation(a.station_id);
      const units = a.units || data.account.units || 'standard';
      const mode = a.epoch_mode || 'present';
      const rawMap = mode === 'superseded' && s.superseded_mllw_ft && Object.keys(s.superseded_mllw_ft).length
        ? s.superseded_mllw_ft
        : s.datums_mllw_ft || {};
      const refDatum = (a.reference_datum || 'MLLW').toUpperCase();
      const refOff = refDatum === 'MLLW' ? 0 : rawMap[refDatum] ?? datumShiftFt(s, refDatum);

      const order = ['MHHW', 'MHW', 'MTL', 'MSL', 'DTL', 'MLW', 'MLLW', 'NAVD88', 'STND', 'GT', 'MN', 'DHQ', 'DLQ'];
      const datums = [];
      for (const k of order) {
        if (rawMap[k] == null) continue;
        const valFt = RANGE_KEYS.has(k) ? rawMap[k] : rawMap[k] - refOff;
        datums.push({
          name: k,
          value: convertLen(valFt, units),
          units: units === 'metric' ? 'm' : 'ft',
          is_range: RANGE_KEYS.has(k),
          description: DATUM_DESCRIPTIONS[k] || k,
        });
      }
      const flood = {};
      for (const [fk, fv] of Object.entries(s.flood_mllw_ft || {})) {
        flood[fk] = fv != null ? convertLen(fv - refOff, units) : null;
      }
      return read({
        station: s,
        epoch: mode === 'superseded' ? s.superseded_epoch || s.epoch : s.epoch,
        accepted: mode === 'superseded' ? s.superseded_accepted || s.accepted_date : s.accepted_date,
        datums,
        flood_levels: flood,
        to_reach: s.to_reach || '',
        benchmarks: s.benchmarks || [],
      });
    }

    case 'harmonics.get': {
      const s = getWaterStation(a.station_id);
      const units = a.units || data.account.units || 'standard';
      const phaseZone = a.phase_zone || 'local';
      const constituents = (s.constituents || []).map((c) => ({
        number: c[0],
        name: c[1],
        amplitude: convertLen(c[2], units),
        phase: phaseZone === 'GMT' ? c[3] : c[4],
        phase_gmt: c[3],
        phase_local: c[4],
        speed: c[5],
        description: c[6],
      }));
      return read({
        station: s,
        units: units === 'metric' ? 'meters' : 'feet',
        phase_zone: phaseZone,
        constituents,
      });
    }

    case 'sea_level_trends.get': {
      const units = a.units || data.account.units || 'standard';
      const convertTrend = (r) => ({
        ...r,
        display_rate:
          units === 'metric'
            ? `${r.trend_mm_yr} ± ${r.trend_err_mm_yr} mm/yr`
            : `${round2((r.trend_mm_yr / 304.8) * 100)} ± ${round2((r.trend_err_mm_yr / 304.8) * 100)} ft/century`,
        seasonal_cycle: (r.seasonal_ft || []).map((v, idx) => ({
          month: idx + 1,
          value: convertLen(v, units),
        })),
      });
      const trend = a.station_id && slTrendsById.has(a.station_id) ? convertTrend(slTrendsById.get(a.station_id)) : null;
      let list = catalog.sea_level_trends || [];
      if (a.state) list = list.filter((x) => String(x.state || '').toLowerCase() === a.state.toLowerCase());
      return read({
        trend,
        stations: list.map(convertTrend),
      });
    }

    case 'extreme_levels.get': {
      const s = getWaterStation(a.station_id);
      const units = a.units || data.account.units || 'standard';
      const datum = (a.datum || 'MHHW').toUpperCase();
      const targetOff = datumShiftFt(s, datum);
      const mhhwOff = s.datums_mllw_ft?.MHHW ?? 0;
      const rec = ewlById.get(s.station_id) || { high_mhhw: [], low_mllw: [], top_ten_mhhw: [] };

      const high = (rec.high_mhhw || []).map((x) => ({
        return_period_yr: x[0],
        probability: x[1],
        level: convertLen(x[2] + mhhwOff - targetOff, units),
      }));
      const low = (rec.low_mllw || []).map((x) => ({
        return_period_yr: x[0],
        probability: x[1],
        level: convertLen(x[2] - targetOff, units),
      }));
      const topTen = (rec.top_ten_mhhw || []).map((x, idx) => ({
        rank: idx + 1,
        date: x.date,
        time: x.time,
        height: convertLen(x.height_mhhw_ft + mhhwOff - targetOff, units),
        datum,
        category: x.category,
        event: x.event,
      }));
      return read({
        station: s,
        high_exceedance: high,
        low_exceedance: low,
        top_ten: topTen,
      });
    }

    case 'flooding_outlook.get': {
      const rec = a.station_id ? htfById.get(a.station_id) || null : null;
      const all = (catalog.high_tide_flooding || []).map((x) => ({
        station_id: x.station_id,
        name: x.name,
        state: x.state,
        met_year: x.met_year,
        low_conf_days: x.low_conf,
        high_conf_days: x.high_conf,
        method: x.method,
      }));
      return read({
        outlook: rec
          ? {
              station_id: rec.station_id,
              name: rec.name,
              state: rec.state,
              met_year: rec.met_year,
              low_conf_days: rec.low_conf,
              high_conf_days: rec.high_conf,
              project_date: rec.project_date,
              method: rec.method,
            }
          : null,
        annual_counts: rec?.annual_counts || [],
        monthly_counts: rec?.monthly_counts || [],
        national_outlooks: all,
      });
    }

    case 'favorites.list': {
      const units = a.units || data.account.units || 'standard';
      const favorites = (data.favorites || []).map((f) => {
        const summary = getStationSummaryView(data, f.station_id, now, units);
        return {
          ...f,
          name: summary.station.name,
          state: summary.station.state,
          station_kind: summary.station.station_kind,
          next_tide: summary.todays_tides.next_tide,
          water_level: summary.latest_observations.water_level,
          wind: summary.latest_observations.wind,
          air_temp: summary.latest_observations.air_temp,
          water_temp: summary.latest_observations.water_temp,
          air_pressure: summary.latest_observations.air_pressure,
        };
      });
      return read({ favorites, account: data.account });
    }

    case 'favorite.add': {
      const found = findAnyStation(a.station_id);
      const canonicalId = found.record.bin_id || found.record.station_id;
      let existing = data.favorites.find((f) => f.station_id === canonicalId);
      if (existing) {
        if (a.note !== undefined) existing.note = a.note;
      } else {
        existing = {
          favorite_id: 'fav-' + canonicalId,
          station_id: canonicalId,
          added_at: ctx.virtual_now,
          ...(a.note ? { note: a.note } : {}),
        };
        data.favorites.push(existing);
      }
      return write(existing.favorite_id, { favorite: existing, favorites: data.favorites });
    }

    case 'favorite.remove': {
      const idx = data.favorites.findIndex((f) => f.station_id === a.station_id || f.favorite_id === a.station_id);
      if (idx === -1) fail('favorite_not_found', 'Station ' + a.station_id + ' is not in Favorite Stations');
      const [removed] = data.favorites.splice(idx, 1);
      return write(removed.favorite_id, { removed_station_id: removed.station_id, favorites: data.favorites });
    }

    case 'preferences.update': {
      for (const k of ['preferred_datum', 'units', 'time_zone_pref', 'clock_format', 'auto_refresh']) {
        if (a[k] !== undefined) data.account[k] = a[k];
      }
      return write(data.account_id, { account: data.account });
    }

    default:
      fail('not_found', 'Unknown operation ' + name);
  }
}

function applyEvent(ctx, d, event) {
  const { operation, at, payload: p } = event;
  const now = parseMs(at);
  getWaterStation(p.station_id);

  switch (operation) {
    case 'datumline.gauge.observation_batch': {
      if (p.datum !== 'MLLW' || !Array.isArray(p.readings) || !p.readings.length) {
        fail('invalid_event', 'Supply MLLW water-level readings');
      }
      const seen = new Set();
      for (const r of p.readings) {
        const t = parseMs(r.timestamp);
        if (!Number.isFinite(t) || t > now || t < Date.parse('2025-01-01T00:00:00Z') || !Number.isFinite(r.observed_ft) || seen.has(t)) {
          fail('invalid_event', 'Duplicate, future, or invalid reading timestamp');
        }
        seen.add(t);
      }
      d.readings = d.readings
        .filter((r) => r.station_id !== p.station_id || !seen.has(parseMs(r.timestamp)))
        .concat(p.readings.map((r) => ({ ...r, station_id: p.station_id })));
      break;
    }

    case 'datumline.met.observation_batch': {
      if (!Array.isArray(p.readings) || !p.readings.length) {
        fail('invalid_event', 'Supply meteorological readings');
      }
      const seen = new Set();
      for (const r of p.readings) {
        const t = parseMs(r.timestamp);
        if (!Number.isFinite(t) || t > now || t < Date.parse('2025-01-01T00:00:00Z') || seen.has(t)) {
          fail('invalid_event', 'Duplicate, future, or invalid meteorological timestamp');
        }
        seen.add(t);
      }
      d.met_readings = d.met_readings
        .filter((r) => r.station_id !== p.station_id || !seen.has(parseMs(r.timestamp)))
        .concat(p.readings.map((r) => ({ ...r, station_id: p.station_id })));
      break;
    }

    case 'datumline.station.status_updated': {
      if (!['operational', 'degraded'].includes(p.sensor_status)) {
        fail('invalid_event', 'Invalid sensor_status');
      }
      d.station_overrides[p.station_id] = {
        sensor_status: p.sensor_status,
        ...(p.notice ? { notice: p.notice } : {}),
        updated_at: at,
      };
      break;
    }

    default:
      fail('invalid_event', 'Unknown event operation ' + operation);
  }
  return d;
}

module.exports = {
  validateSeed,
  handleTool,
  applyEvent,
  objects: () => wlStations.map((s) => s.station_id),
  records: () => wlStations,
  references: () => [],
  assetReferences: () => [],
};
