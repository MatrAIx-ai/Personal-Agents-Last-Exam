'use strict';
const {
  NOAA_NO_DATA_MSG,
  catalog,
  wlStations,
  historicWlStations,
  tpStations,
  cpStations,
  secondaryStations,
  portsSystems,
  ofsSystems,
  newsArticles,
  staticPages,
  wlById,
  historicWlById,
  tpById,
  cpByBinId,
  cpByStationId,
  portsByCode,
  ofsByCode,
  slTrendsById,
  ewlById,
  htfById,
  fail,
  parseMs,
  round2,
  haversineKm,
  parseSearchGeo,
  matchesRegionFilter,
  getWaterStation,
  findAnyStation,
  datumShiftFt,
  convertLen,
  computeAstronomicalData,
  runInundationAnalysis,
  getStationSummaryView,
  queryWaterLevels,
  queryTidePredictions,
  queryCurrents,
  queryMeteorology,
} = require('./domain/ocean.cjs');

const DATUM_DESCRIPTIONS = {
  HAT: 'Highest Astronomical Tide',
  MHHW: 'Mean Higher-High Water',
  MHW: 'Mean High Water',
  DTL: 'Mean Diurnal Tide Level',
  MTL: 'Mean Tide Level',
  MSL: 'Mean Sea Level',
  MLW: 'Mean Low Water',
  MLLW: 'Mean Lower-Low Water',
  LAT: 'Lowest Astronomical Tide',
  NAVD88: 'North American Vertical Datum of 1988',
  STND: 'Station Datum',
  GT: 'Great Diurnal Range',
  MN: 'Mean Range of Tide',
  DHQ: 'Mean Diurnal High Water Inequality',
  DLQ: 'Mean Diurnal Low Water Inequality',
  HWI: 'Greenwich High Water Interval (in hours)',
  LWI: 'Greenwich Low Water Interval (in hours)',
};

const RANGE_KEYS = new Set(['GT', 'MN', 'DHQ', 'DLQ', 'HWI', 'LWI']);
const INTERVAL_KEYS = new Set(['HWI', 'LWI']);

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

function buildSearchPool(cat, data, favSet) {
  const pool = [];
  const seenIds = new Set();
  const pushUnique = (item, dedup = false) => {
    const key = `${item.catalog}:${item.station_id}`;
    if (seenIds.has(key)) return;
    if (dedup && seenIds.has(`any:${item.station_id}`)) return;
    seenIds.add(key);
    seenIds.add(`any:${item.station_id}`);
    pool.push(item);
  };

  if (cat === 'all' || cat === 'water_levels' || cat === 'active_and_historic_wl' || cat === 'ports' || cat === 'met') {
    for (const s of wlStations) {
      if (cat === 'ports' && !s.ports_code) continue;
      if (cat === 'met' && !(s.sensors || []).some((sn) => /wind|air|baro|water temp|conduct/i.test(sn.name))) continue;
      pushUnique({
        catalog: 'water_levels',
        status: 'active',
        station_id: s.station_id,
        name: s.name,
        state: s.state,
        area: s.area,
        region: s.region,
        latitude: s.latitude,
        longitude: s.longitude,
        lat_dmm: s.lat_dmm,
        lon_dmm: s.lon_dmm,
        established: s.established,
        removed: s.removed,
        tide_type: s.tide_type,
        prediction_type: s.tidal ? 'Harmonic' : 'Non-tidal',
        ports_code: s.ports_code || null,
        ports_name: s.ports_name || null,
        ofs_code: s.ofs_code || null,
        ofs_name: s.ofs_name || null,
        sensor_status: data.station_overrides?.[s.station_id]?.sensor_status || s.sensor_status,
        has_photos: (s.photos?.length || 0) > 0,
        photo_count: s.photos?.length || 0,
        photo: s.photos?.[0] || null,
        has_core_obs: !!s.has_core_obs,
        search_tags: s.search_tags || '',
        is_favorite: favSet.has(s.station_id),
      });
    }
  }

  if (cat === 'all' || cat === 'historic_water_levels' || cat === 'active_and_historic_wl') {
    for (const s of historicWlStations) {
      pushUnique(
        {
          catalog: 'historic_water_levels',
          status: 'historic',
          station_id: s.station_id,
          name: s.name,
          state: s.state,
          area: s.area,
          region: s.region,
          latitude: s.latitude,
          longitude: s.longitude,
          lat_dmm: s.lat_dmm,
          lon_dmm: s.lon_dmm,
          established: s.established || 'N/A',
          removed: s.removed || 'N/A',
          tide_type: s.tide_type || 'Historic',
          prediction_type: s.tidal ? 'Harmonic' : 'Non-tidal',
          sensor_status: 'historic',
          has_photos: (s.photos?.length || 0) > 0,
          photo_count: s.photos?.length || 0,
          photo: s.photos?.[0] || null,
          has_core_obs: false,
          search_tags: s.search_tags || '',
          is_favorite: favSet.has(s.station_id),
        },
        cat === 'all',
      );
    }
  }

  if (cat === 'all' || cat === 'tide_predictions') {
    for (const s of tpStations) {
      pushUnique(
        {
          catalog: 'tide_predictions',
          status: 'active',
          station_id: s.station_id,
          name: s.name,
          state: s.state,
          area: s.state_name || s.state,
          region: s.region,
          subregion: s.subregion || '',
          latitude: s.latitude,
          longitude: s.longitude,
          lat_dmm: s.lat_dmm,
          lon_dmm: s.lon_dmm,
          prediction_type: s.prediction_type,
          ref_station_id: s.ref_station_id,
          time_offset_high_min: s.time_offset_high_min,
          time_offset_low_min: s.time_offset_low_min,
          height_offset_high: s.height_offset_high,
          height_offset_low: s.height_offset_low,
          search_tags: s.search_tags || '',
          is_favorite: favSet.has(s.station_id),
        },
        cat === 'all',
      );
    }
  }

  if (cat === 'all' || cat === 'currents') {
    for (const c of cpStations) {
      pushUnique({
        catalog: 'currents',
        status: 'active',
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
        lat_dmm: c.lat_dmm,
        lon_dmm: c.lon_dmm,
        prediction_type: c.prediction_type,
        flood_bearing: c.flood_bearing,
        ebb_bearing: c.ebb_bearing,
        search_tags: c.search_tags || '',
        is_favorite: favSet.has(c.bin_id) || favSet.has(c.station_id),
      });
    }
  }

  if (cat === 'all' || cat === 'ports' || cat === 'met') {
    for (const s of secondaryStations) {
      if (cat === 'ports' && !s.ports_code) continue;
      if (cat === 'met' && !['met', 'physocean', 'ports'].includes(s.station_type)) continue;
      pushUnique(
        {
          catalog: s.station_type || 'secondary',
          status: s.status || 'active',
          station_id: s.station_id,
          name: s.name,
          state: s.state,
          area: s.area || s.state,
          region: s.region || '',
          latitude: s.latitude,
          longitude: s.longitude,
          lat_dmm: s.lat_dmm,
          lon_dmm: s.lon_dmm,
          ports_code: s.ports_code || null,
          ports_name: s.ports_name || null,
          search_tags: s.search_tags || '',
          is_favorite: favSet.has(s.station_id),
        },
        true,
      );
    }
  }
  return pool;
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
      const qRaw = (a.query || '').trim();
      const geo = parseSearchGeo(qRaw);
      const qTokens = geo
        ? []
        : qRaw
            .toLowerCase()
            .split(/\s+/)
            .filter(Boolean);
      const stFilter = (a.state || '').trim().toLowerCase();
      const regFilter = (a.region || '').trim();
      const predFilter = a.prediction_type || null;

      const pool = buildSearchPool(cat, data, favSet);
      let matches = [];

      for (const x of pool) {
        if (a.favorites_only && !x.is_favorite) continue;
        if (predFilter && x.prediction_type !== predFilter) continue;
        if (stFilter && ![x.state, x.area].some((v) => String(v || '').toLowerCase() === stFilter)) continue;
        if (regFilter && !matchesRegionFilter(x, regFilter)) continue;

        if (geo) {
          if (x.latitude == null || x.longitude == null) continue;
          const dist = haversineKm(geo.latitude, geo.longitude, x.latitude, x.longitude);
          if (dist <= geo.radius_km) {
            matches.push({ ...x, distance_km: round2(dist) });
          }
          continue;
        }

        if (qTokens.length) {
          const hay = [
            x.station_id,
            x.base_station_id,
            x.name,
            x.state,
            x.area,
            x.region,
            x.subregion,
            x.ports_name,
            x.ofs_name,
            x.search_tags,
          ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();
          if (!qTokens.every((tok) => hay.includes(tok))) continue;
        }
        matches.push(x);
      }

      // If a valid inland/distant ZIP or lat,lon had 0 hits within 120-160 km, return nearest 25 coastal stations
      if (geo && matches.length === 0) {
        matches = pool
          .filter((x) => x.latitude != null && x.longitude != null)
          .map((x) => ({ ...x, distance_km: round2(haversineKm(geo.latitude, geo.longitude, x.latitude, x.longitude)) }))
          .sort((u, v) => u.distance_km - v.distance_km)
          .slice(0, 25);
      } else if (geo) {
        matches.sort((u, v) => u.distance_km - v.distance_km);
      } else if (qRaw) {
        const ql = qRaw.toLowerCase();
        matches.sort((u, v) => {
          const uExact = String(u.station_id).toLowerCase() === ql || String(u.base_station_id || '').toLowerCase() === ql ? 0 : 1;
          const vExact = String(v.station_id).toLowerCase() === ql || String(v.base_station_id || '').toLowerCase() === ql ? 0 : 1;
          if (uExact !== vExact) return uExact - vExact;
          const uPre = String(u.name || '').toLowerCase().startsWith(ql) ? 0 : 1;
          const vPre = String(v.name || '').toLowerCase().startsWith(ql) ? 0 : 1;
          if (uPre !== vPre) return uPre - vPre;
          return 0;
        });
      }

      const offset = a.offset || 0;
      const limit = a.limit || 500;
      return read({
        total: matches.length,
        counts: {
          active_water_levels: wlStations.length,
          historic_water_levels: historicWlStations.length,
          total_water_levels: wlStations.length + historicWlStations.length,
          tide_predictions: tpStations.length,
          national_tide_predictions: catalog.meta?.national_tp_count || tpStations.length,
          current_bins: cpStations.length,
          national_current_bins: catalog.meta?.national_cp_bins_count || 5860,
          ports_systems: portsSystems.length,
          ofs_systems: ofsSystems.length,
        },
        search_origin: geo,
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
      const qRaw = (a.query || '').trim();
      const geo = parseSearchGeo(qRaw);
      const qTokens = geo ? [] : qRaw.toLowerCase().split(/\s+/).filter(Boolean);
      const st = (a.state || '').trim().toLowerCase();
      const reg = (a.region || '').trim();
      const sid = (a.station_id || '').trim().toLowerCase();

      const stateCounts = new Map();
      const regionCounts = new Map();
      for (const c of cpStations) {
        const sk = `${c.state}|${c.state_name}|${c.group_id}`;
        const prev = stateCounts.get(sk) || { total: 0, entries: 0 };
        prev.total += 1;
        prev.entries += c.group_occurrence_count || 1;
        stateCounts.set(sk, prev);
        regionCounts.set(c.region, (regionCounts.get(c.region) || 0) + (c.group_occurrence_count || 1));
      }
      const states = [...stateCounts.entries()]
        .map(([k, info]) => {
          const [code, state_name, group_id] = k.split('|');
          return { state: code, state_name, group_id, count: info.entries, unique_bins: info.total };
        })
        .sort((x, y) => x.state_name.localeCompare(y.state_name));
      const regions = [...regionCounts.entries()].map(([region, count]) => ({ region, count }));

      let filtered = cpStations;
      if (sid) filtered = filtered.filter((c) => c.station_id.toLowerCase() === sid || c.bin_id.toLowerCase() === sid);
      if (st) {
        filtered = filtered.filter(
          (c) =>
            c.state.toLowerCase() === st ||
            c.state_name.toLowerCase() === st ||
            String(c.group_id) === st ||
            (Array.isArray(c.group_ids) && c.group_ids.includes(st)),
        );
      }
      if (reg) filtered = filtered.filter((c) => matchesRegionFilter(c, reg));
      if (geo) {
        filtered = filtered
          .map((c) => ({ ...c, distance_km: round2(haversineKm(geo.latitude, geo.longitude, c.latitude, c.longitude)) }))
          .filter((c) => c.distance_km <= geo.radius_km)
          .sort((u, v) => u.distance_km - v.distance_km);
      } else if (qTokens.length) {
        filtered = filtered.filter((c) => {
          const hay = [c.station_id, c.bin_id, c.name, c.state, c.state_name, c.region, c.subregion, c.search_tags]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();
          return qTokens.every((t) => hay.includes(t));
        });
      }

      const historicStations = a.include_historic
        ? secondaryStations.filter((s) => s.station_type === 'historic_currents' || s.station_type === 'currents')
        : [];

      return read({
        total: filtered.length,
        regions,
        states,
        bins: filtered.slice(0, a.limit || 1000),
        historic_stations: historicStations.slice(0, a.limit || 1000),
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
      const unitLabel = units === 'metric' ? 'm' : 'ft';
      const mode = a.epoch_mode || 'present';
      const rawMap =
        mode === 'superseded' && s.superseded_mllw_ft && Object.keys(s.superseded_mllw_ft).length
          ? s.superseded_mllw_ft
          : s.datums_mllw_ft || {};

      const selectableOrder = ['MLLW', 'MHHW', 'MHW', 'MTL', 'MSL', 'DTL', 'MLW', 'STND', 'NAVD88', 'HAT', 'LAT'];
      const availableDatums = selectableOrder.filter((k) => rawMap[k] != null && Number.isFinite(rawMap[k]));
      const refDatum = (a.reference_datum || 'MLLW').toUpperCase();
      let refOff = 0;
      if (refDatum !== 'MLLW') {
        if (rawMap[refDatum] != null && Number.isFinite(rawMap[refDatum])) {
          refOff = rawMap[refDatum];
        } else {
          refOff = datumShiftFt(s, refDatum);
        }
      }

      const order = [
        'HAT',
        'MHHW',
        'MHW',
        'DTL',
        'MTL',
        'MSL',
        'MLW',
        'MLLW',
        'LAT',
        'NAVD88',
        'STND',
        'GT',
        'MN',
        'DHQ',
        'DLQ',
        'HWI',
        'LWI',
      ];
      const datums = [];
      for (const k of order) {
        if (rawMap[k] == null || !Number.isFinite(rawMap[k])) continue;
        const isRange = RANGE_KEYS.has(k);
        const isInterval = INTERVAL_KEYS.has(k);
        const val = isInterval ? round2(rawMap[k]) : convertLen(isRange ? rawMap[k] : rawMap[k] - refOff, units);
        datums.push({
          name: k,
          value: val,
          units: isInterval ? 'hr' : unitLabel,
          is_range: isRange,
          description: DATUM_DESCRIPTIONS[k] || k,
          ...(k === 'HAT' && s.datum_extremes?.hat_date ? { date: s.datum_extremes.hat_date, time: s.datum_extremes.hat_time || '' } : {}),
          ...(k === 'LAT' && s.datum_extremes?.lat_date ? { date: s.datum_extremes.lat_date, time: s.datum_extremes.lat_time || '' } : {}),
        });
      }

      const exRaw = s.datum_extremes || {};
      const fmtExtreme = (mllwFt, dateStr, timeStr) =>
        mllwFt != null && Number.isFinite(mllwFt)
          ? {
              value: convertLen(mllwFt - refOff, units),
              units: unitLabel,
              date: dateStr || 'N/A',
              time: timeStr || '',
            }
          : null;

      const extremes = {
        max_tide: fmtExtreme(exRaw.max_mllw_ft, exRaw.max_date, exRaw.max_time),
        min_tide: fmtExtreme(exRaw.min_mllw_ft, exRaw.min_date, exRaw.min_time),
        hat: fmtExtreme(rawMap.HAT ?? exRaw.hat_mllw_ft, exRaw.hat_date, exRaw.hat_time),
        lat: fmtExtreme(rawMap.LAT ?? exRaw.lat_mllw_ft, exRaw.lat_date, exRaw.lat_time),
      };

      const flood = {};
      for (const [fk, fv] of Object.entries(s.flood_mllw_ft || {})) {
        flood[fk] = fv != null ? convertLen(fv - refOff, units) : null;
      }
      return read({
        station: s,
        epoch: mode === 'superseded' ? s.superseded_epoch || s.epoch : s.epoch,
        accepted: mode === 'superseded' ? s.superseded_accepted || s.accepted_date : s.accepted_date,
        reference_datum: refDatum,
        available_datums: availableDatums.length ? availableDatums : ['MLLW'],
        datums,
        extremes,
        flood_levels: flood,
        to_reach: s.to_reach || '',
        benchmarks: s.benchmarks || [],
      });
    }

    case 'harmonics.get': {
      const found = findAnyStation(a.station_id);
      const s = wlById.get(found.record.station_id) || tpById.get(found.record.station_id) || found.record;
      const units = a.units || data.account.units || 'standard';
      const isCurrent = found.kind === 'current';
      const phaseZone = a.phase_zone || 'local';
      const constituents = (s.constituents || []).map((c) => ({
        number: c[0],
        name: c[1],
        amplitude: isCurrent ? (units === 'metric' ? round2(c[2] * 51.4444) : round2(c[2])) : convertLen(c[2], units),
        phase: phaseZone === 'GMT' ? c[3] : c[4],
        phase_gmt: c[3],
        phase_local: c[4],
        speed: c[5],
        description: c[6] || '',
      }));
      return read({
        station: s,
        units: isCurrent ? (units === 'metric' ? 'cm/sec' : 'knots') : units === 'metric' ? 'meters' : 'feet',
        phase_zone: phaseZone,
        constituents,
      });
    }

    case 'sea_level_trends.get': {
      const units = a.units || data.account.units || 'standard';
      const isMetric = units === 'metric';
      const convertTrend = (r) => {
        const isPub = r.published !== false && r.trend_mm_yr != null && Number.isFinite(r.trend_mm_yr);
        return {
          id: r.id,
          station_id: r.station_id,
          name: r.name,
          state: r.state,
          region: r.region || '',
          latitude: r.latitude,
          longitude: r.longitude,
          lat_dmm: r.lat_dmm,
          lon_dmm: r.lon_dmm,
          published: isPub,
          trend_in_decade: isPub ? r.trend_in_decade : null,
          trend_mm_yr: isPub ? r.trend_mm_yr : null,
          trend_err_mm_yr: isPub ? r.trend_err_mm_yr : null,
          start_date: r.start_date || null,
          end_date: r.end_date || null,
          change_ntde_ft: r.change_ntde_ft ?? null,
          change_por_ft: r.change_por_ft ?? null,
          display_rate: !isPub
            ? 'No sea level trend published'
            : isMetric
              ? `${r.trend_mm_yr} ± ${r.trend_err_mm_yr} mm/yr`
              : `${round2((r.trend_mm_yr / 304.8) * 100)} ± ${round2(((r.trend_err_mm_yr || 0) / 304.8) * 100)} ft/century`,
          seasonal_cycle: (r.seasonal_ft || []).map((v, idx) => ({
            month: idx + 1,
            value: convertLen(v, units),
          })),
        };
      };

      const rawRec = a.station_id ? slTrendsById.get(a.station_id) || null : null;
      const trend = rawRec ? convertTrend(rawRec) : null;
      const published = Boolean(trend && trend.published);

      // Historical monthly mean sea level series ([ym, msl_mm] -> m or ft)
      const monthlyMeans = (rawRec?.monthly_msl || []).map(([ym, mmVal]) => ({
        month: ym,
        year: Number(String(ym).slice(0, 4)) + (Number(String(ym).slice(5, 7)) - 0.5) / 12,
        msl: isMetric ? round2(mmVal / 1000) : round2(mmVal / 304.8),
      }));

      // Detrended interannual variability (12-month & 60-month running anomaly after removing linear trend)
      const interannual = [];
      if (monthlyMeans.length >= 24) {
        const y0 = monthlyMeans[0].year;
        const slopePerYr = published
          ? isMetric
            ? (rawRec.trend_mm_yr || 0) / 1000
            : (rawRec.trend_mm_yr || 0) / 304.8
          : 0;
        const meanY = monthlyMeans.reduce((acc, p) => acc + p.year, 0) / monthlyMeans.length;
        const meanV = monthlyMeans.reduce((acc, p) => acc + p.msl, 0) / monthlyMeans.length;
        const detrended = monthlyMeans.map((p) => ({
          month: p.month,
          year: round2(p.year),
          residual: round2(p.msl - (meanV + slopePerYr * (p.year - meanY))),
        }));
        for (let i = 0; i < detrended.length; i += 3) {
          const lo = Math.max(0, i - 6);
          const hi = Math.min(detrended.length, i + 6);
          const slice = detrended.slice(lo, hi);
          const avg12 = round2(slice.reduce((s, x) => s + x.residual, 0) / slice.length);
          interannual.push({
            month: detrended[i].month,
            year: detrended[i].year,
            anomaly: detrended[i].residual,
            running_1yr: avg12,
            years_since_start: round2(detrended[i].year - y0),
          });
        }
      }

      // 2022 Interagency SLR Projections (stored in inches relative to 2005 -> convert to ft or m)
      const projections = (rawRec?.projections || []).map((sc) => ({
        scenario: sc.scenario,
        points: (sc.points || []).map(([yr, inMed, inLo, inHi]) => ({
          year: yr,
          median: isMetric ? round2(inMed * 0.0254) : round2(inMed / 12),
          low: inLo != null ? (isMetric ? round2(inLo * 0.0254) : round2(inLo / 12)) : null,
          high: inHi != null ? (isMetric ? round2(inHi * 0.0254) : round2(inHi / 12)) : null,
        })),
      }));

      let list = catalog.sea_level_trends || [];
      if (a.state) list = list.filter((x) => String(x.state || '').toLowerCase() === a.state.toLowerCase());
      return read({
        published,
        trend,
        monthly_means: monthlyMeans,
        interannual_variability: interannual,
        projections,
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
      const units = a.units || data.account.units || 'standard';
      const rec = a.station_id ? htfById.get(a.station_id) || null : null;
      const stn = a.station_id && (wlById.has(a.station_id) || historicWlById.has(a.station_id)) ? getWaterStation(a.station_id) : null;

      const all = (catalog.high_tide_flooding || []).map((x) => {
        const ws = wlById.get(x.station_id);
        return {
          station_id: x.station_id,
          name: x.name,
          state: x.state,
          region: ws?.region || '',
          latitude: ws?.latitude ?? x.latitude ?? null,
          longitude: ws?.longitude ?? x.longitude ?? null,
          met_year: x.met_year,
          low_conf_days: x.low_conf,
          high_conf_days: x.high_conf,
          mid_days: Math.round(((x.low_conf || 0) + (x.high_conf || 0)) / 2),
          method: x.method,
        };
      });

      // Monthly High Tide Flooding Outlook for requested month (default 2026-11)
      const reqMonth = (a.month || '2026-11').slice(0, 7);
      const reqMoNum = Number(reqMonth.slice(5, 7)) || 11;
      const monthlyOutlooks = (catalog.high_tide_flooding || []).map((x) => {
        const ws = wlById.get(x.station_id);
        const sameMonthHist = (x.monthly_counts || []).filter((m) => m.month === reqMoNum);
        const histAvg = sameMonthHist.length
          ? round2(sameMonthHist.reduce((s, m) => s + (m.minor || 0), 0) / sameMonthHist.length)
          : round2(((x.low_conf + x.high_conf) / 2) / 12);
        const peakDates = (x.monthly_outlook_dates?.[reqMonth] || []);
        const estDays = peakDates.length || Math.max(0, Math.round(histAvg));
        return {
          station_id: x.station_id,
          name: x.name,
          state: x.state,
          region: ws?.region || '',
          latitude: ws?.latitude ?? null,
          longitude: ws?.longitude ?? null,
          month: reqMonth,
          projected_flood_days: estDays,
          likelihood: estDays >= 4 ? 'High' : estDays >= 1 ? 'Moderate' : 'Low',
          historical_month_avg: histAvg,
          likely_dates: peakDates,
          minor_threshold: ws?.flood_mllw_ft?.minor != null ? convertLen(ws.flood_mllw_ft.minor, units) : null,
        };
      });

      // Inundation Frequency & Duration summary by decade (for Coastal Inundation Dashboard Tab 3)
      const annCounts = rec?.annual_counts || [];
      const decadeBuckets = new Map();
      for (const row of annCounts) {
        const dec = `${Math.floor(row.year / 10) * 10}s`;
        const b = decadeBuckets.get(dec) || { decade: dec, years: 0, minor: 0, moderate: 0, major: 0 };
        b.years += 1;
        b.minor += row.minor || 0;
        b.moderate += row.moderate || 0;
        b.major += row.major || 0;
        decadeBuckets.set(dec, b);
      }
      const byDecade = [...decadeBuckets.values()].map((b) => ({
        decade: b.decade,
        years_sampled: b.years,
        avg_minor_days_yr: round2(b.minor / b.years),
        avg_moderate_days_yr: round2(b.moderate / b.years),
        avg_major_days_yr: round2(b.major / b.years),
        est_inundation_hours_yr: round2((b.minor * 2.4) / b.years),
      }));

      // Custom Inundation Analysis (Product 4)
      let analysis = null;
      if (stn) {
        const datum = (a.datum || 'MHHW').toUpperCase();
        let defaultThresh = units === 'metric' ? 0.45 : 1.5;
        if (stn.flood_mllw_ft?.minor != null) {
          let shift = 0;
          try {
            shift = datumShiftFt(stn, datum);
          } catch {
            shift = 0;
          }
          defaultThresh = convertLen(stn.flood_mllw_ft.minor - shift, units);
        }
        const thresh = a.threshold_value != null && Number.isFinite(a.threshold_value) ? a.threshold_value : defaultThresh;
        try {
          analysis = runInundationAnalysis(
            data,
            stn,
            datum,
            thresh,
            units,
            a.range_start || '2026-01-01',
            a.range_end || '2026-11-18',
            now,
          );
        } catch {
          analysis = null;
        }
      }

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
              flood_thresholds: stn?.flood_mllw_ft
                ? {
                    minor: stn.flood_mllw_ft.minor != null ? convertLen(stn.flood_mllw_ft.minor, units) : null,
                    moderate: stn.flood_mllw_ft.moderate != null ? convertLen(stn.flood_mllw_ft.moderate, units) : null,
                    major: stn.flood_mllw_ft.major != null ? convertLen(stn.flood_mllw_ft.major, units) : null,
                    units: units === 'metric' ? 'm MLLW' : 'ft MLLW',
                  }
                : null,
            }
          : null,
        annual_counts: annCounts,
        monthly_counts: rec?.monthly_counts || [],
        national_outlooks: all,
        monthly_outlooks: monthlyOutlooks,
        frequency_duration: {
          by_decade: byDecade,
          recent_5yr_avg_days: annCounts.slice(-5).length
            ? round2(annCounts.slice(-5).reduce((s, r) => s + (r.minor || 0), 0) / annCounts.slice(-5).length)
            : 0,
        },
        inundation_analysis: analysis,
      });
    }

    case 'products.get': {
      const units = a.units || data.account.units || 'standard';
      if (a.section === 'ports') {
        let code = (a.code || '').trim().toLowerCase();
        if (!code && a.station_id) {
          const st = wlById.get(a.station_id) || findAnyStation(a.station_id).record;
          code = String(st.ports_code || '').toLowerCase();
        }
        const sys = code ? portsByCode.get(code) || null : null;
        let stationsOut = [];
        if (sys) {
          const pFilter = (a.product_filter || 'all').toLowerCase();
          stationsOut = (sys.stations || [])
            .filter((ps) => {
              if (!pFilter || pFilter === 'all') return true;
              return Boolean(ps.products?.[pFilter]);
            })
            .map((ps) => {
              let live = null;
              if (wlById.has(ps.station_id)) {
                const sum = getStationSummaryView(data, ps.station_id, now, units);
                live = {
                  water_level: sum.latest_observations.water_level,
                  wind: sum.latest_observations.wind,
                  air_temp: sum.latest_observations.air_temp,
                  water_temp: sum.latest_observations.water_temp,
                  air_pressure: sum.latest_observations.air_pressure,
                  next_tide: sum.todays_tides.next_tide,
                };
              } else if (cpByStationId.has(ps.station_id) || cpByBinId.has(ps.station_id)) {
                try {
                  const cur = queryCurrents({ id: ps.station_id, range_hours: 48 }, now);
                  live = { next_current: cur.events.find((e) => e.utc_ms >= now) || cur.events[0] || null };
                } catch {}
              }
              return { ...ps, live };
            });
        }
        return read({
          section: 'ports',
          data: {
            total_systems: portsSystems.length,
            systems: portsSystems.map((p) => ({
              code: p.code,
              name: p.name,
              state: p.state,
              region: p.region,
              latitude: p.latitude,
              longitude: p.longitude,
              station_count: p.station_count,
              map_image: p.map_image,
            })),
            selected: sys ? { ...sys, stations: stationsOut } : null,
          },
        });
      }

      if (a.section === 'ofs') {
        let code = (a.code || '').trim().toLowerCase();
        let boundStation = null;
        if (a.station_id) {
          boundStation = wlById.get(a.station_id) || findAnyStation(a.station_id).record;
          if (!code && boundStation?.ofs_code) code = String(boundStation.ofs_code).toLowerCase();
        }
        const model = code ? ofsByCode.get(code) || null : null;
        let stationEntry = null;
        if (model && a.station_id) {
          stationEntry =
            (model.stations || []).find((x) => x.station_id === a.station_id) ||
            (model.stations || []).find((x) => x.plots?.length) ||
            null;
        }
        return read({
          section: 'ofs',
          data: {
            total_models: ofsSystems.length,
            models: ofsSystems.map((m) => ({
              code: m.code,
              upper: m.upper,
              name: m.name,
              full_name: m.full_name,
              region: m.region,
              domain_map: m.domain_map,
              station_count: m.station_count,
              parameters: m.parameters,
            })),
            covered: Boolean(model),
            selected: model,
            station: boundStation,
            station_forecast: stationEntry,
            message:
              a.station_id && !model
                ? 'This station does not fall within an active NOAA Operational Forecast System domain.'
                : null,
          },
        });
      }

      if (a.section === 'news') {
        const single = a.article_id != null ? newsArticles.find((n) => n.id === a.article_id) || null : null;
        return read({
          section: 'news',
          data: {
            featured: newsArticles[0] || null,
            articles: newsArticles,
            article: single,
          },
        });
      }

      if (a.section === 'astronomical') {
        const sid = a.station_id || '9414290';
        const st = findAnyStation(sid).record;
        const astro = computeAstronomicalData(st, a.year || 2026, a.month || 11);
        return read({
          section: 'astronomical',
          data: {
            station: st,
            ...astro,
          },
        });
      }

      if (a.section === 'inventory') {
        const st = getWaterStation(a.station_id || '9414290');
        return read({
          section: 'inventory',
          data: {
            station: st,
            established: st.established,
            removed: st.removed,
            inventory: st.inventory || [],
          },
        });
      }

      if (a.section === 'page') {
        const slug = a.slug || 'about_us';
        const pg = staticPages[slug] || {
          slug,
          title: slug.replace(/_/g, ' '),
          paragraphs: [NOAA_NO_DATA_MSG],
          sections: [],
        };
        return read({
          section: 'page',
          data: pg,
        });
      }

      fail('invalid_input', 'Unsupported products.get section ' + a.section);
    }

    case 'favorites.list': {
      const units = a.units || data.account.units || 'standard';
      const favorites = (data.favorites || []).map((f) => {
        const summary = getStationSummaryView(data, f.station_id, now, units);
        return {
          ...f,
          name: summary.station.name,
          state: summary.station.state,
          lat_dmm: summary.station.lat_dmm,
          lon_dmm: summary.station.lon_dmm,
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
