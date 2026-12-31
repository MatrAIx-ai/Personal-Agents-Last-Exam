'use strict';
const catalog = require('../data/catalog.json');

function fail(code, message) {
  throw Object.assign(new Error(message), { code });
}

const parseMs = (s) => {
  if (typeof s === 'number') return s;
  if (!s || typeof s !== 'string') return NaN;
  const trimmed = s.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return Date.parse(trimmed + 'T00:00:00Z');
  if (/^\d{4}\/\d{2}\/\d{2}$/.test(trimmed)) return Date.parse(trimmed.replace(/\//g, '-') + 'T00:00:00Z');
  return Date.parse(trimmed);
};

const isoUtc = (ms) => new Date(ms).toISOString().replace('.000', '');
const round2 = (x) => Math.round(x * 100) / 100;
const round3 = (x) => Math.round(x * 1000) / 1000;

const CARDINALS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
const degToCardinal = (deg) => (deg == null || !Number.isFinite(deg) ? null : CARDINALS[Math.round((((deg % 360) + 360) % 360) / 22.5) % 16]);

// Build O(1) lookup tables
const wlStations = catalog.water_level_stations || [];
const tpStations = catalog.tide_prediction_stations || [];
const cpStations = catalog.current_stations || [];

const wlById = new Map(wlStations.map((s) => [s.station_id, s]));
const tpById = new Map(tpStations.map((s) => [s.station_id, s]));
const cpByBinId = new Map(cpStations.map((s) => [s.bin_id, s]));
const cpByStationId = new Map();
for (const c of cpStations) {
  const arr = cpByStationId.get(c.station_id) || [];
  arr.push(c);
  cpByStationId.set(c.station_id, arr);
}
for (const arr of cpByStationId.values()) {
  arr.sort((a, b) => (a.depth_ft ?? 9999) - (b.depth_ft ?? 9999) || String(b.bin).localeCompare(String(a.bin)));
}

const slTrendsById = new Map((catalog.sea_level_trends || []).map((r) => [r.station_id, r]));
const ewlById = new Map((catalog.extreme_water_levels || []).map((r) => [r.station_id, r]));
const htfById = new Map((catalog.high_tide_flooding || []).map((r) => [r.station_id, r]));

// Group monthly/daily records by station_id
const tpRawByStation = new Map();
for (const r of catalog.tide_predictions || []) {
  let list = tpRawByStation.get(r.station_id);
  if (!list) {
    list = [];
    tpRawByStation.set(r.station_id, list);
  }
  list.push(r);
}

const cpRawByBin = new Map();
for (const r of catalog.current_predictions || []) {
  let list = cpRawByBin.get(r.station_id);
  if (!list) {
    list = [];
    cpRawByBin.set(r.station_id, list);
  }
  list.push(r);
}

const wlObsRawByStation = new Map();
for (const r of catalog.water_level_observations || []) {
  let list = wlObsRawByStation.get(r.station_id);
  if (!list) {
    list = [];
    wlObsRawByStation.set(r.station_id, list);
  }
  list.push(r);
}

const metObsRawByStation = new Map();
for (const r of catalog.meteorological_observations || []) {
  let list = metObsRawByStation.get(r.station_id);
  if (!list) {
    list = [];
    metObsRawByStation.set(r.station_id, list);
  }
  list.push(r);
}

function getWaterStation(id) {
  return wlById.get(id) || fail('station_not_found', 'Unknown water-level station ' + id);
}

function getTideStation(id) {
  return tpById.get(id) || wlById.get(id) || fail('station_not_found', 'Unknown tide station ' + id);
}

function getCurrentBin(id) {
  if (cpByBinId.has(id)) return cpByBinId.get(id);
  if (cpByStationId.has(id)) return cpByStationId.get(id)[0];
  fail('station_not_found', 'Unknown current prediction station or bin ' + id);
}

function findAnyStation(id) {
  if (wlById.has(id)) return { kind: 'water_level', record: wlById.get(id) };
  if (tpById.has(id)) return { kind: 'tide_prediction', record: tpById.get(id) };
  if (cpByBinId.has(id)) return { kind: 'current', record: cpByBinId.get(id) };
  if (cpByStationId.has(id)) return { kind: 'current', record: cpByStationId.get(id)[0] };
  fail('station_not_found', 'Unknown NOAA station ' + id);
}

function datumShiftFt(station, datum = 'MLLW') {
  const key = datum === 'NAVD' ? 'NAVD88' : datum.toUpperCase();
  if (key === 'MLLW') return 0;
  const map = station.datums_mllw_ft || (wlById.get(station.station_id)?.datums_mllw_ft) || null;
  if (map && map[key] != null && Number.isFinite(map[key])) return map[key];
  fail('datum_not_supported', key + ' is unavailable at station ' + station.station_id);
}

function convertLen(ft, units = 'standard') {
  if (ft == null || !Number.isFinite(ft)) return null;
  return units === 'metric' ? round3(ft * 0.3048) : round2(ft);
}

function convertTemp(f, units = 'standard') {
  if (f == null || !Number.isFinite(f)) return null;
  return units === 'metric' ? round2(((f - 32) * 5) / 9) : round2(f);
}

function convertWind(kn, units = 'standard') {
  if (kn == null || !Number.isFinite(kn)) return null;
  return units === 'metric' ? round2(kn * 0.514444) : round2(kn);
}

function convertCurrent(kn, units = 'knots') {
  if (kn == null || !Number.isFinite(kn)) return null;
  return units === 'cm_sec' ? round2(kn * 51.4444) : round2(kn);
}

const dtfCache = new Map();
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function getZoneParts(utcMs, station, timeZone = 'LST_LDT') {
  let localMs = utcMs;
  let zoneLabel = 'GMT';
  let offsetMin = 0;
  if (timeZone === 'GMT' || timeZone === 'UTC') {
    zoneLabel = 'GMT';
    offsetMin = 0;
  } else if (timeZone === 'LST' || !station.observe_dst || !station.time_zone) {
    offsetMin = Math.round((station.tz_offset ?? -8) * 60);
    localMs = utcMs + offsetMin * 60000;
    zoneLabel = station.tz_abbr || 'LST';
  } else {
    const tz = station.time_zone;
    let fmt = dtfCache.get(tz);
    if (!fmt) {
      fmt = new Intl.DateTimeFormat('en-CA', {
        timeZone: tz,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hourCycle: 'h23',
      });
      dtfCache.set(tz, fmt);
    }
    const p = {};
    for (const part of fmt.formatToParts(utcMs)) p[part.type] = part.value;
    const asUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
    offsetMin = Math.round((asUtc - utcMs) / 60000);
    localMs = asUtc;
    zoneLabel = 'LST/LDT';
  }
  const d = new Date(localMs);
  const yyyy = d.getUTCFullYear();
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  const HH = d.getUTCHours();
  const MM = String(d.getUTCMinutes()).padStart(2, '0');
  const time24 = String(HH).padStart(2, '0') + ':' + MM;
  const ampm = HH >= 12 ? 'PM' : 'AM';
  const h12 = HH % 12 || 12;
  const time12 = String(h12).padStart(2, '0') + ':' + MM + ' ' + ampm;
  const sign = offsetMin < 0 ? '-' : '+';
  const absM = Math.abs(offsetMin);
  const offStr =
    offsetMin === 0
      ? 'Z'
      : sign + String(Math.floor(absM / 60)).padStart(2, '0') + ':' + String(absM % 60).padStart(2, '0');
  return {
    date: `${yyyy}-${mm}-${dd}`,
    slashDate: `${yyyy}/${mm}/${dd}`,
    day: DAYS[d.getUTCDay()],
    time24,
    time12,
    iso: `${yyyy}-${mm}-${dd}T${time24}:00${offStr}`,
    zoneLabel,
    year: yyyy,
    month: +mm,
    dayNum: +dd,
  };
}

function parseRangeInZone(startStr, endStr, station, timeZone = 'GMT', maxDays = 366) {
  const parseBound = (s, isEnd) => {
    const trimmed = String(s || '').trim().replace(/\//g, '-');
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      const baseUtc = Date.parse(trimmed + (isEnd ? 'T23:59:00Z' : 'T00:00:00Z'));
      if (timeZone === 'GMT' || timeZone === 'UTC') return baseUtc;
      const offHr = station.tz_offset ?? -8;
      if (timeZone === 'LST' || !station.observe_dst || !station.time_zone) {
        return baseUtc - offHr * 3600000;
      }
      // Two-pass exact IANA wall-time inversion
      const guess = baseUtc - offHr * 3600000;
      const p = getZoneParts(guess, station, 'LST_LDT');
      const gotAsUtc = Date.parse(`${p.date}T${p.time24}:00Z`);
      return guess + (baseUtc - gotAsUtc);
    }
    return Date.parse(trimmed);
  };
  const a = parseBound(startStr, false);
  const b = parseBound(endStr, true);
  if (!Number.isFinite(a) || !Number.isFinite(b) || a > b) {
    fail('invalid_range', 'Supply valid increasing dates within 2025-2026.');
  }
  if (a < Date.parse('2024-12-30T00:00:00Z') || b > Date.parse('2027-01-03T00:00:00Z')) {
    fail('invalid_range', 'Requested dates fall outside the 2025-2026 archive window.');
  }
  if (b - a > maxDays * 86400000) {
    fail('invalid_range', `Maximum range for this interval is ${maxDays} days.`);
  }
  return [a, b];
}

// Unpack & cache harmonic tide series per station
const tideSeriesCache = new Map();

function buildHarmonicTideSeries(stationId) {
  if (tideSeriesCache.has(stationId)) return tideSeriesCache.get(stationId);
  const recs = tpRawByStation.get(stationId) || [];
  if (!recs.length) {
    // Fallback: synthesize from 37 harmonic constituents if present on active gauge
    const wl = wlById.get(stationId);
    if (wl && wl.constituents && wl.constituents.length) {
      const built = synthesizeFromConstituents(wl);
      tideSeriesCache.set(stationId, built);
      return built;
    }
    return null;
  }
  const hilo = [];
  const hourlyMap = new Map();
  for (const r of recs) {
    const mStart = Date.parse(r.timestamp);
    if (Array.isArray(r.hilo)) {
      for (const item of r.hilo) {
        const t = mStart + item[0] * 60000;
        hilo.push({ t, h: item[1] / 100, type: item[2] ? 'H' : 'L' });
      }
    }
    if (Array.isArray(r.hourly)) {
      for (let i = 0; i < r.hourly.length; i++) {
        if (r.hourly[i] != null) hourlyMap.set(mStart + i * 3600000, r.hourly[i] / 100);
      }
    }
  }
  hilo.sort((a, b) => a.t - b.t);
  // Deduplicate boundary turns
  const dedupHilo = [];
  for (const x of hilo) {
    if (!dedupHilo.length || x.t > dedupHilo.at(-1).t) dedupHilo.push(x);
  }
  for (const x of dedupHilo) {
    if (!hourlyMap.has(x.t)) hourlyMap.set(x.t, x.h);
  }
  const knots = [...hourlyMap.entries()].sort((a, b) => a[0] - b[0]);
  const res = { hilo: dedupHilo, knots, hasHourly: hourlyMap.size > dedupHilo.length + 24 };
  tideSeriesCache.set(stationId, res);
  return res;
}

function synthesizeFromConstituents(wl) {
  // Deterministic constituent synthesis anchored around MSL for stations without pre-tabulated TP rows
  const msl = wl.datums_mllw_ft?.MSL ?? 0;
  const epoch0 = Date.UTC(2025, 0, 1, 0, 0, 0);
  const terms = wl.constituents
    .filter((c) => c[2] > 0.005)
    .map((c) => ({ amp: c[2], phaseRad: (c[3] * Math.PI) / 180, speedRadHr: (c[5] * Math.PI) / 180 }));
  const evalAt = (t) => {
    const hrs = (t - epoch0) / 3600000;
    let sum = msl;
    for (const term of terms) sum += term.amp * Math.cos(term.speedRadHr * hrs - term.phaseRad);
    return round2(sum);
  };
  const knots = [];
  const hilo = [];
  const start = Date.UTC(2024, 11, 31, 0),
    end = Date.UTC(2027, 0, 2, 0);
  for (let t = start; t <= end; t += 3600000) knots.push([t, evalAt(t)]);
  for (let i = 1; i < knots.length - 1; i++) {
    const y0 = knots[i - 1][1],
      y1 = knots[i][1],
      y2 = knots[i + 1][1];
    if ((y1 >= y0 && y1 > y2) || (y1 <= y0 && y1 < y2)) {
      const denom = y0 - 2 * y1 + y2;
      const frac = denom !== 0 ? Math.max(-0.5, Math.min(0.5, (0.5 * (y0 - y2)) / denom)) : 0;
      const peakT = Math.round((knots[i][0] + frac * 3600000) / 60000) * 60000;
      const peakH = evalAt(peakT);
      hilo.push({ t: peakT, h: peakH, type: y1 >= y0 ? 'H' : 'L' });
    }
  }
  return { hilo, knots, hasHourly: true };
}

function getResolvedTideSeries(stationId) {
  if (tideSeriesCache.has('resolved:' + stationId)) return tideSeriesCache.get('resolved:' + stationId);
  const direct = buildHarmonicTideSeries(stationId);
  if (direct) {
    tideSeriesCache.set('resolved:' + stationId, direct);
    return direct;
  }
  const tp = tpById.get(stationId);
  if (tp && tp.ref_station_id && tp.ref_station_id !== stationId) {
    const refSeries = buildHarmonicTideSeries(tp.ref_station_id);
    if (refSeries) {
      const isRatio = tp.height_adjusted_type !== 'F';
      const hiOffMin = tp.time_offset_high_min || 0;
      const loOffMin = tp.time_offset_low_min || 0;
      const hiAdj = tp.height_offset_high ?? 1;
      const loAdj = tp.height_offset_low ?? 1;
      const hilo = refSeries.hilo
        .map((x) => {
          const isH = x.type === 'H';
          const t = x.t + (isH ? hiOffMin : loOffMin) * 60000;
          const adj = isH ? hiAdj : loAdj;
          const h = round2(isRatio ? x.h * adj : x.h + adj);
          return { t, h, type: x.type };
        })
        .sort((a, b) => a.t - b.t);
      const sub = { hilo, knots: [], hasHourly: false };
      tideSeriesCache.set('resolved:' + stationId, sub);
      return sub;
    }
  }
  return { hilo: [], knots: [], hasHourly: false };
}

function lowerBound(arr, t, getT) {
  let lo = 0,
    hi = arr.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (getT(arr[mid]) < t) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

function evalTideMllwAt(series, t) {
  if (!series) return null;
  if (series.hasHourly && series.knots.length >= 2) {
    const knots = series.knots;
    const i = lowerBound(knots, t, (x) => x[0]);
    if (i < knots.length && knots[i][0] === t) return knots[i][1];
    if (i === 0) return knots[0][1];
    if (i >= knots.length) return knots.at(-1)[1];
    // Smooth cosine/cubic blend between dense hourly+hilo knots
    const [t1, y1] = knots[i - 1];
    const [t2, y2] = knots[i];
    const u = (t - t1) / (t2 - t1);
    const [t0, y0] = knots[Math.max(0, i - 2)];
    const [t3, y3] = knots[Math.min(knots.length - 1, i + 1)];
    const s1 = (y2 - y1) / (t2 - t1);
    const m1 = i > 1 ? 0.5 * ((y1 - y0) / (t1 - t0) + s1) : s1;
    const m2 = i + 1 < knots.length ? 0.5 * (s1 + (y3 - y2) / (t3 - t2)) : s1;
    // Monotone clamp so extrema never overshoot
    const clampSlope = (m) => (s1 === 0 ? 0 : Math.sign(m) !== Math.sign(s1) ? 0 : Math.sign(s1) * Math.min(Math.abs(m), 3 * Math.abs(s1)));
    const d1 = clampSlope(m1) * (t2 - t1);
    const d2 = clampSlope(m2) * (t2 - t1);
    const u2 = u * u,
      u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * y1 + (u3 - 2 * u2 + u) * d1 + (-2 * u3 + 3 * u2) * y2 + (u3 - u2) * d2;
  }
  const hilo = series.hilo;
  if (!hilo.length) return null;
  const i = lowerBound(hilo, t, (x) => x.t);
  if (i < hilo.length && hilo[i].t === t) return hilo[i].h;
  if (i === 0) return hilo[0].h;
  if (i >= hilo.length) return hilo.at(-1).h;
  const a = hilo[i - 1],
    b = hilo[i];
  const frac = (t - a.t) / Math.max(60000, b.t - a.t);
  return 0.5 * (a.h + b.h) + 0.5 * (a.h - b.h) * Math.cos(Math.PI * frac);
}

// Unpack & cache water-level observations per station
const wlObsCache = new Map();

function getPackedWaterObs(stationId) {
  if (wlObsCache.has(stationId)) return wlObsCache.get(stationId);
  const recs = wlObsRawByStation.get(stationId) || [];
  const points = new Map();
  const hilo = [];
  const monthly = [];
  for (const r of recs) {
    const startMs = Date.parse(r.timestamp);
    const stepMs = (r.step_min || 60) * 60000;
    const q = r.quality || 'verified';
    if (Array.isArray(r.values)) {
      for (let i = 0; i < r.values.length; i++) {
        const v = r.values[i];
        if (v != null) {
          const t = startMs + i * stepMs;
          // 6-minute records override hourly records on overlap
          if (!points.has(t) || r.step_min === 6) {
            points.set(t, { observed_ft: v / 100, quality: q, step_min: r.step_min || 60 });
          }
        }
      }
    }
    if (Array.isArray(r.hilo)) {
      for (const h of r.hilo) {
        hilo.push({ t: startMs + h[0] * 60000, observed_ft: h[1] / 100, type: h[2] || 'H', quality: q });
      }
    }
    if (r.monthly_summary) {
      monthly.push({ timestamp: r.timestamp, ...r.monthly_summary });
    }
  }
  const sortedTimes = [...points.keys()].sort((a, b) => a - b);
  hilo.sort((a, b) => a.t - b.t);
  monthly.sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp));
  const out = { points, sortedTimes, hilo, monthly };
  wlObsCache.set(stationId, out);
  return out;
}

function getMergedWaterObs(stateData, stationId, nowMs) {
  const base = getPackedWaterObs(stationId);
  const extra = (stateData?.readings || []).filter((r) => r.station_id === stationId && Date.parse(r.timestamp) <= nowMs);
  if (!extra.length) return base;
  const points = new Map(base.points);
  for (const r of extra) {
    const t = Date.parse(r.timestamp);
    points.set(t, { observed_ft: r.observed_ft, quality: r.quality || 'preliminary', step_min: 6 });
  }
  const sortedTimes = [...points.keys()].sort((a, b) => a - b);
  return { points, sortedTimes, hilo: base.hilo, monthly: base.monthly };
}

// Unpack & cache meteorological observations per station
const metObsCache = new Map();

function getPackedMetObs(stationId) {
  if (metObsCache.has(stationId)) return metObsCache.get(stationId);
  const recs = metObsRawByStation.get(stationId) || [];
  const points = new Map();
  for (const r of recs) {
    const startMs = Date.parse(r.timestamp);
    const stepMs = (r.step_min || 60) * 60000;
    const ensure = (idx) => {
      const t = startMs + idx * stepMs;
      let obj = points.get(t);
      if (!obj) {
        obj = {
          t,
          wind_speed_kn: null,
          wind_dir_deg: null,
          wind_dir_cardinal: null,
          wind_gust_kn: null,
          air_temp_f: null,
          water_temp_f: null,
          air_pressure_mb: null,
          conductivity_ms: null,
          step_min: r.step_min || 60,
        };
        points.set(t, obj);
      }
      return obj;
    };
    if (Array.isArray(r.wind)) {
      for (const w of r.wind) {
        const obj = ensure(w[0]);
        obj.wind_speed_kn = w[1] != null ? w[1] / 10 : null;
        obj.wind_dir_deg = w[2];
        obj.wind_dir_cardinal = degToCardinal(w[2]);
        obj.wind_gust_kn = w[3] != null ? w[3] / 10 : null;
      }
    }
    for (const [field, outKey, scale] of [
      ['air_temp', 'air_temp_f', 10],
      ['water_temp', 'water_temp_f', 10],
      ['air_pressure', 'air_pressure_mb', 10],
      ['conductivity', 'conductivity_ms', 100],
    ]) {
      const arr = r[field];
      if (Array.isArray(arr)) {
        for (let i = 0; i < arr.length; i++) {
          if (arr[i] != null) ensure(i)[outKey] = arr[i] / scale;
        }
      }
    }
  }
  const sorted = [...points.values()].sort((a, b) => a.t - b.t);
  const out = { points, sorted };
  metObsCache.set(stationId, out);
  return out;
}

function getMergedMetObs(stateData, stationId, nowMs) {
  const base = getPackedMetObs(stationId);
  const extra = (stateData?.met_readings || []).filter((r) => r.station_id === stationId && Date.parse(r.timestamp) <= nowMs);
  if (!extra.length) return base;
  const points = new Map(base.points);
  for (const r of extra) {
    const t = Date.parse(r.timestamp);
    const prev = points.get(t) || { t };
    points.set(t, {
      ...prev,
      ...r,
      t,
      wind_dir_cardinal: r.wind_dir_cardinal || degToCardinal(r.wind_dir_deg) || prev.wind_dir_cardinal || null,
    });
  }
  return { points, sorted: [...points.values()].sort((a, b) => a.t - b.t) };
}

// Current predictions unpacking & subordinate resolution
const currentSeriesCache = new Map();

function buildHarmonicCurrentSeries(binId) {
  if (currentSeriesCache.has(binId)) return currentSeriesCache.get(binId);
  const recs = cpRawByBin.get(binId) || [];
  if (!recs.length) return null;
  const turns = [];
  for (const r of recs) {
    const mStart = Date.parse(r.timestamp);
    for (const item of r.turns || []) {
      const t = mStart + item[0] * 60000;
      const v = item[1] / 100;
      const type = v > 0 ? 'flood' : v < 0 ? 'ebb' : 'slack';
      turns.push({ t, v, type });
    }
  }
  turns.sort((a, b) => a.t - b.t);
  const dedup = [];
  for (const x of turns) {
    if (!dedup.length || x.t > dedup.at(-1).t) dedup.push(x);
  }
  currentSeriesCache.set(binId, dedup);
  return dedup;
}

function getResolvedCurrentSeries(binRecord) {
  const key = 'resolved:' + binRecord.bin_id;
  if (currentSeriesCache.has(key)) return currentSeriesCache.get(key);
  if (binRecord.prediction_type === 'Weak') {
    currentSeriesCache.set(key, []);
    return [];
  }
  let direct = buildHarmonicCurrentSeries(binRecord.bin_id);
  if (direct) {
    currentSeriesCache.set(key, direct);
    return direct;
  }
  if (binRecord.ref_bin_id && binRecord.ref_bin_id !== binRecord.bin_id) {
    const refTurns = buildHarmonicCurrentSeries(binRecord.ref_bin_id);
    if (refTurns) {
      const mfcMin = binRecord.mfc_min || 0;
      const mecMin = binRecord.mec_min || 0;
      const sbfMin = binRecord.sbf_min || 0;
      const sbeMin = binRecord.sbe_min || 0;
      const mfcRatio = binRecord.mfc_ratio ?? 1;
      const mecRatio = binRecord.mec_ratio ?? 1;
      const out = refTurns
        .map((x, idx) => {
          if (x.type === 'flood') {
            return { t: x.t + mfcMin * 60000, v: round2(x.v * mfcRatio), type: 'flood' };
          }
          if (x.type === 'ebb') {
            return { t: x.t + mecMin * 60000, v: round2(x.v * mecRatio), type: 'ebb' };
          }
          // Slack: inspect next non-slack turn to distinguish slack-before-flood vs slack-before-ebb
          let nextNonSlack = null;
          for (let j = idx + 1; j < Math.min(refTurns.length, idx + 4); j++) {
            if (refTurns[j].type !== 'slack') {
              nextNonSlack = refTurns[j];
              break;
            }
          }
          const off = nextNonSlack?.type === 'ebb' ? sbeMin : sbfMin;
          return { t: x.t + off * 60000, v: 0, type: 'slack' };
        })
        .sort((a, b) => a.t - b.t);
      currentSeriesCache.set(key, out);
      return out;
    }
  }
  currentSeriesCache.set(key, []);
  return [];
}

function evalCurrentKnotsAt(turns, t) {
  if (!turns || !turns.length) return 0;
  const i = lowerBound(turns, t, (x) => x.t);
  if (i < turns.length && turns[i].t === t) return turns[i].v;
  if (i === 0) return turns[0].v;
  if (i >= turns.length) return turns.at(-1).v;
  const a = turns[i - 1],
    b = turns[i];
  const u = (t - a.t) / Math.max(60000, b.t - a.t);
  if (a.type === 'slack' && b.type !== 'slack') {
    return b.v * Math.sin(0.5 * Math.PI * u);
  }
  if (a.type !== 'slack' && b.type === 'slack') {
    return a.v * Math.cos(0.5 * Math.PI * u);
  }
  return 0.5 * (a.v + b.v) + 0.5 * (a.v - b.v) * Math.cos(Math.PI * u);
}

// Query Functions
function getStationSummaryView(stateData, stationId, nowMs, units = 'standard') {
  const found = findAnyStation(stationId);
  const s = found.record;
  const override = stateData?.station_overrides?.[s.station_id] || null;
  const stationOut = {
    ...s,
    station_kind: found.kind,
    sensor_status: override?.sensor_status || s.sensor_status || 'operational',
    active_notice: override?.notice || null,
  };

  // Today's tides in station local time
  const todayLocal = getZoneParts(nowMs, s, 'LST_LDT').date;
  let todaysTides = { date: todayLocal, turns: [], next_tide: null, current_height: null, unit: units === 'metric' ? 'm' : 'ft' };
  if (found.kind !== 'current') {
    const series = getResolvedTideSeries(s.station_id);
    if (series && series.hilo.length) {
      const [dayStart, dayEnd] = parseRangeInZone(todayLocal, todayLocal, s, 'LST_LDT', 3);
      const turns = series.hilo
        .filter((x) => x.t >= dayStart - 3600000 && x.t <= dayEnd + 21600000)
        .map((x) => {
          const zp = getZoneParts(x.t, s, 'LST_LDT');
          return {
            utc_ms: x.t,
            date: zp.date,
            time: zp.time12,
            time24: zp.time24,
            type: x.type === 'H' ? 'high' : 'low',
            code: x.type,
            height: convertLen(x.h, units),
          };
        });
      todaysTides.turns = turns.filter((x) => x.date === todayLocal);
      todaysTides.next_tide = turns.find((x) => x.utc_ms >= nowMs) || turns.at(-1) || null;
      const curH = evalTideMllwAt(series, nowMs);
      todaysTides.current_height = curH != null ? convertLen(curH, units) : null;
    }
  }

  // Latest observations (<= nowMs) across last 36 hours for Station Home 4-plot dashboard
  let latestObs = {
    has_observations: false,
    units,
    water_level: null,
    wind: null,
    air_temp: null,
    water_temp: null,
    air_pressure: null,
    series_36h: { water: [], met: [] },
  };
  if (wlById.has(s.station_id)) {
    const wlObs = getMergedWaterObs(stateData, s.station_id, nowMs);
    const metObs = getMergedMetObs(stateData, s.station_id, nowMs);
    const winStart = nowMs - 36 * 3600000;
    const series = getResolvedTideSeries(s.station_id);
    const waterRows = [];
    const idx0 = lowerBound(wlObs.sortedTimes, winStart, (t) => t);
    for (let i = idx0; i < wlObs.sortedTimes.length; i++) {
      const t = wlObs.sortedTimes[i];
      if (t > nowMs) break;
      const rec = wlObs.points.get(t);
      const pred = evalTideMllwAt(series, t);
      const zp = getZoneParts(t, s, 'LST_LDT');
      waterRows.push({
        timestamp: zp.iso,
        label: `${zp.date.slice(5)} ${zp.time24}`,
        observed: convertLen(rec.observed_ft, units),
        predicted: pred != null ? convertLen(pred, units) : null,
        quality: rec.quality,
      });
    }
    if (waterRows.length) {
      latestObs.has_observations = true;
      latestObs.water_level = waterRows.at(-1);
      latestObs.series_36h.water = waterRows.filter((_, i) => waterRows.length <= 180 || i % 2 === 0 || i === waterRows.length - 1);
    }
    const metRows = [];
    const mIdx0 = lowerBound(metObs.sorted, winStart, (x) => x.t);
    for (let i = mIdx0; i < metObs.sorted.length; i++) {
      const m = metObs.sorted[i];
      if (m.t > nowMs) break;
      const zp = getZoneParts(m.t, s, 'LST_LDT');
      const row = {
        timestamp: zp.iso,
        label: `${zp.date.slice(5)} ${zp.time24}`,
        wind_speed: convertWind(m.wind_speed_kn, units),
        wind_gust: convertWind(m.wind_gust_kn, units),
        wind_dir_deg: m.wind_dir_deg,
        wind_dir: m.wind_dir_cardinal,
        air_temp: convertTemp(m.air_temp_f, units),
        water_temp: convertTemp(m.water_temp_f, units),
        air_pressure: m.air_pressure_mb != null ? round2(m.air_pressure_mb) : null,
      };
      metRows.push(row);
      if (row.wind_speed != null) latestObs.wind = row;
      if (row.air_temp != null) latestObs.air_temp = row;
      if (row.water_temp != null) latestObs.water_temp = row;
      if (row.air_pressure != null) latestObs.air_pressure = row;
    }
    if (metRows.length) {
      latestObs.has_observations = true;
      latestObs.series_36h.met = metRows.filter((_, i) => metRows.length <= 180 || i % 2 === 0 || i === metRows.length - 1);
    }
  }
  return { station: stationOut, todays_tides: todaysTides, latest_observations: latestObs };
}

function queryWaterLevels(stateData, args, nowMs) {
  const s = getWaterStation(args.station_id);
  const datum = (args.datum || 'MLLW').toUpperCase();
  const offFt = datumShiftFt(s, datum);
  const units = args.units || 'standard';
  const tz = args.time_zone || 'GMT';
  const interval = args.interval || '6m';
  const maxDays = interval === '6m' ? 31 : interval === '1h' || interval === 'hilo' ? 366 : 731;
  const [l, r] = parseRangeInZone(args.range_start, args.range_end, s, tz, maxDays);

  const wlObs = getMergedWaterObs(stateData, s.station_id, nowMs);
  const tideSeries = getResolvedTideSeries(s.station_id);
  const unitLabel = units === 'metric' ? 'm' : 'ft';

  let levels = [];
  if (interval === 'monthly') {
    for (const m of wlObs.monthly) {
      const t = Date.parse(m.timestamp);
      if (t >= l - 31 * 86400000 && t <= r && t <= nowMs) {
        const zp = getZoneParts(t, s, 'GMT');
        levels.push({
          timestamp: `${zp.year}-${String(zp.month).padStart(2, '0')}`,
          highest: convertLen(m.highest != null ? m.highest - offFt : null, units),
          mhhw: convertLen(m.MHHW != null ? m.MHHW - offFt : null, units),
          msl: convertLen(m.MSL != null ? m.MSL - offFt : null, units),
          mllw: convertLen(m.MLLW != null ? m.MLLW - offFt : null, units),
          lowest: convertLen(m.lowest != null ? m.lowest - offFt : null, units),
          observed: convertLen(m.MSL != null ? m.MSL - offFt : null, units),
          predicted: null,
          residual: null,
          quality: 'verified',
        });
      }
    }
  } else if (interval === 'daily') {
    // Aggregate daily mean / high / low from observations <= min(r, nowMs)
    const byDay = new Map();
    const idx0 = lowerBound(wlObs.sortedTimes, l, (t) => t);
    for (let i = idx0; i < wlObs.sortedTimes.length; i++) {
      const t = wlObs.sortedTimes[i];
      if (t > r || t > nowMs) break;
      const zp = getZoneParts(t, s, tz);
      const val = wlObs.points.get(t).observed_ft - offFt;
      let agg = byDay.get(zp.date);
      if (!agg) {
        agg = { sum: 0, n: 0, hi: -Infinity, lo: Infinity };
        byDay.set(zp.date, agg);
      }
      agg.sum += val;
      agg.n++;
      if (val > agg.hi) agg.hi = val;
      if (val < agg.lo) agg.lo = val;
    }
    for (const [day, agg] of byDay.entries()) {
      const meanFt = agg.sum / agg.n;
      const midT = Date.parse(day + 'T12:00:00Z');
      const predMllw = evalTideMllwAt(tideSeries, midT);
      const predShift = predMllw != null ? predMllw - offFt : null;
      levels.push({
        timestamp: day,
        observed: convertLen(meanFt, units),
        daily_high: convertLen(agg.hi, units),
        daily_low: convertLen(agg.lo, units),
        predicted: predShift != null ? convertLen(predShift, units) : null,
        residual: predShift != null ? convertLen(meanFt - predShift, units) : null,
        quality: 'verified',
      });
    }
  } else if (interval === 'hilo') {
    const obsHilo = wlObs.hilo.filter((x) => x.t >= l && x.t <= r && x.t <= nowMs);
    for (const h of obsHilo) {
      const zp = getZoneParts(h.t, s, tz);
      const predMllw = evalTideMllwAt(tideSeries, h.t);
      const obsShift = h.observed_ft - offFt;
      const predShift = predMllw != null ? predMllw - offFt : null;
      levels.push({
        timestamp: `${zp.date} ${zp.time24}`,
        iso: zp.iso,
        type: h.type,
        observed: convertLen(obsShift, units),
        predicted: predShift != null ? convertLen(predShift, units) : null,
        residual: predShift != null ? convertLen(h.observed_ft - predMllw, units) : null,
        quality: h.quality,
      });
    }
  } else {
    const stepMs = (interval === '1h' ? 60 : 6) * 60000;
    const startSnap = Math.ceil(l / stepMs) * stepMs;
    for (let t = startSnap; t <= r; t += stepMs) {
      const zp = getZoneParts(t, s, tz);
      const predMllw = evalTideMllwAt(tideSeries, t);
      const predShift = predMllw != null ? predMllw - offFt : null;
      const obsRec = t <= nowMs ? wlObs.points.get(t) : null;
      levels.push({
        timestamp: `${zp.date} ${zp.time24}`,
        iso: zp.iso,
        utc_ms: t,
        predicted: predShift != null ? convertLen(predShift, units) : null,
        observed: obsRec ? convertLen(obsRec.observed_ft - offFt, units) : null,
        residual: obsRec && predMllw != null ? convertLen(obsRec.observed_ft - predMllw, units) : null,
        quality: obsRec ? obsRec.quality : t <= nowMs ? 'missing' : 'forecast',
        ...(obsRec ? {} : t <= nowMs ? { observation_gap: true } : {}),
      });
    }
  }

  const extrema = (tideSeries?.hilo || [])
    .filter((x) => x.t >= l && x.t <= r)
    .map((x) => {
      const zp = getZoneParts(x.t, s, tz);
      return {
        timestamp: `${zp.date} ${zp.time24}`,
        iso: zp.iso,
        type: x.type,
        height: convertLen(x.h - offFt, units),
      };
    });

  let exportText = null;
  if (args.format === 'csv') {
    const lines = [`Date Time (${tz}), Water Level (${unitLabel} ${datum}), Prediction (${unitLabel} ${datum}), Residual (${unitLabel}), Quality`];
    for (const row of levels) {
      lines.push(`${row.timestamp},${row.observed ?? ''},${row.predicted ?? ''},${row.residual ?? ''},${row.quality ?? ''}`);
    }
    exportText = lines.join('\n') + '\n';
  } else if (args.format === 'txt') {
    const lines = [
      `# NOAA/NOS/CO-OPS Water Level Data`,
      `# Station: ${s.station_id} ${s.name}, ${s.state} | Datum: ${datum} | Units: ${unitLabel} | Zone: ${tz} | Interval: ${interval}`,
      `Date Time\tObserved\tPredicted\tResidual\tQuality`,
    ];
    for (const row of levels) {
      lines.push(`${row.timestamp}\t${row.observed ?? '-'}\t${row.predicted ?? '-'}\t${row.residual ?? '-'}\t${row.quality ?? '-'}`);
    }
    exportText = lines.join('\n') + '\n';
  } else if (args.format === 'xml') {
    const items = levels
      .map(
        (row) =>
          `  <wl t="${row.timestamp}" v="${row.observed ?? ''}" p="${row.predicted ?? ''}" r="${row.residual ?? ''}" q="${row.quality ?? ''}"/>`,
      )
      .join('\n');
    exportText = `<?xml version="1.0" encoding="UTF-8"?>\n<data station="${s.station_id}" datum="${datum}" units="${unitLabel}" timezone="${tz}">\n${items}\n</data>\n`;
  }

  return {
    station: s,
    meta: { datum, units, unit_label: unitLabel, time_zone: tz, interval, count: levels.length },
    levels,
    extrema,
    export_text: exportText,
  };
}

function queryTidePredictions(args, nowMs) {
  const s = getTideStation(args.station_id);
  const datum = (args.datum || 'MLLW').toUpperCase();
  const offFt = datumShiftFt(s, datum);
  const units = args.units || 'standard';
  const unitLabel = units === 'metric' ? 'm' : 'ft';
  const tz = args.time_zone || 'LST_LDT';
  const clockFmt = args.clock_format || '12h';
  const interval = args.interval || 'hilo';
  const viewMode = args.view_mode || 'daily';

  const nowZp = getZoneParts(nowMs, s, tz);
  let startStr = args.range_start || nowZp.date;
  let endStr = args.range_end;
  if (viewMode === 'annual') {
    const yr = String(startStr).slice(0, 4);
    startStr = `${yr}-01-01`;
    endStr = `${yr}-12-31`;
  } else if (viewMode === 'calendar') {
    const ym = String(startStr).slice(0, 7);
    const [yy, mm] = ym.split('-').map(Number);
    const lastDay = new Date(Date.UTC(yy, mm, 0)).getUTCDate();
    startStr = `${ym}-01`;
    endStr = `${ym}-${String(lastDay).padStart(2, '0')}`;
  } else if (!endStr) {
    const d0 = parseMs(startStr);
    endStr = new Date(d0 + 86400000).toISOString().slice(0, 10);
  }
  const maxDays = viewMode === 'annual' ? 367 : 31;
  const [l, r] = parseRangeInZone(startStr, endStr, s, tz, maxDays);

  const series = getResolvedTideSeries(s.station_id);
  const allExtrema = (series?.hilo || [])
    .filter((x) => x.t >= l && x.t <= r)
    .map((x) => {
      const zp = getZoneParts(x.t, s, tz);
      const val = convertLen(x.h - offFt, units);
      return {
        utc_ms: x.t,
        date: zp.slashDate,
        iso_date: zp.date,
        day: zp.day,
        time: clockFmt === '24h' ? zp.time24 : zp.time12,
        time24: zp.time24,
        predicted: val,
        type: x.type,
      };
    });

  let predictions = [];
  if (interval === 'hilo') {
    predictions = allExtrema;
  } else if (interval === 'high' || interval === 'low') {
    const want = interval === 'high' ? 'H' : 'L';
    predictions = allExtrema.filter((x) => x.type === want);
  } else {
    const stepMin = { '6m': 6, '15m': 15, '30m': 30, '1h': 60 }[interval] || 60;
    const stepMs = stepMin * 60000;
    const startSnap = Math.ceil(l / stepMs) * stepMs;
    const turnLookup = new Map(allExtrema.map((x) => [Math.round(x.utc_ms / stepMs) * stepMs, x.type]));
    for (let t = startSnap; t <= r; t += stepMs) {
      const hMllw = evalTideMllwAt(series, t);
      if (hMllw == null) continue;
      const zp = getZoneParts(t, s, tz);
      predictions.push({
        utc_ms: t,
        date: zp.slashDate,
        iso_date: zp.date,
        day: zp.day,
        time: clockFmt === '24h' ? zp.time24 : zp.time12,
        time24: zp.time24,
        predicted: convertLen(hMllw - offFt, units),
        type: turnLookup.get(t) || '',
      });
    }
  }

  if (args.threshold_value != null && Number.isFinite(args.threshold_value)) {
    const dir = args.threshold_direction || 'gte';
    const tv = args.threshold_value;
    predictions = predictions.filter((p) => (dir === 'lte' ? p.predicted <= tv : p.predicted >= tv));
  }

  const byDate = new Map();
  for (const e of allExtrema) {
    let arr = byDate.get(e.iso_date);
    if (!arr) {
      arr = [];
      byDate.set(e.iso_date, arr);
    }
    arr.push(e);
  }
  const calendarDays = [...byDate.entries()].map(([iso_date, turns]) => ({
    date: iso_date,
    day_num: +iso_date.slice(8, 10),
    weekday: turns[0]?.day || '',
    turns,
  }));

  let exportText = null;
  if (args.format === 'txt') {
    const lines = [
      `NOAA/NOS/CO-OPS`,
      `Tide Predictions at ${s.station_id}, ${s.name} ${s.state || ''}`,
      `From ${startStr} to ${endStr}`,
      `Units: ${units === 'metric' ? 'Meters' : 'Feet'} | Timezone: ${tz} | Datum: ${datum} | Interval: ${interval}`,
      ``,
      `Date      \tDay\tTime    \tPred\tHigh/Low`,
    ];
    for (const p of predictions) {
      lines.push(`${p.date}\t${p.day}\t${p.time}\t${p.predicted}\t${p.type}`);
    }
    exportText = lines.join('\n') + '\n';
  } else if (args.format === 'xml') {
    const items = predictions
      .map((p) => `  <pr t="${p.iso_date} ${p.time24}" v="${p.predicted}" type="${p.type}"/>`)
      .join('\n');
    exportText = `<?xml version="1.0" encoding="UTF-8"?>\n<data station="${s.station_id}" datum="${datum}" units="${unitLabel}" timezone="${tz}" interval="${interval}">\n${items}\n</data>\n`;
  }

  return {
    station: s,
    meta: {
      datum,
      units,
      unit_label: unitLabel,
      time_zone: tz,
      clock_format: clockFmt,
      interval,
      view_mode: viewMode,
      range_start: startStr,
      range_end: endStr,
      threshold_direction: args.threshold_direction || null,
      threshold_value: args.threshold_value ?? null,
      count: predictions.length,
    },
    predictions,
    extrema: allExtrema,
    calendar_days: calendarDays,
    export_text: exportText,
  };
}

function queryCurrents(args, nowMs) {
  const bin = getCurrentBin(args.id);
  const siblings = cpByStationId.get(bin.station_id) || [bin];
  const tz = args.time_zone || 'LST_LDT';
  const units = args.units || 'knots';
  const unitLabel = units === 'cm_sec' ? 'cm/sec' : 'knots';
  const clockFmt = args.clock_format || '12h';
  const interval = args.interval || 'max_slack';
  const rangeHours = args.annual_year ? 24 * 365 : args.range_hours || 48;

  const nowZp = getZoneParts(nowMs, bin, tz);
  const beginStr = args.annual_year ? `${args.annual_year}-01-01` : args.begin_date || nowZp.date;
  const [l] = parseRangeInZone(beginStr, beginStr, bin, tz, 367);
  const r = args.annual_year ? Date.parse(`${args.annual_year}-12-31T23:59:00Z`) : l + rangeHours * 3600000;

  const turns = getResolvedCurrentSeries(bin);
  const events = turns
    .filter((x) => x.t >= l && x.t <= r)
    .map((x) => {
      const zp = getZoneParts(x.t, bin, tz);
      const spd = x.type === 'slack' ? 0 : convertCurrent(x.v, units);
      return {
        utc_ms: x.t,
        date: zp.date,
        time: clockFmt === '24h' ? zp.time24 : zp.time12,
        time24: zp.time24,
        timestamp: `${zp.date} ${clockFmt === '24h' ? zp.time24 : zp.time12}`,
        event: x.type,
        speed: spd,
        direction_deg: x.type === 'flood' ? bin.flood_bearing : x.type === 'ebb' ? bin.ebb_bearing : null,
      };
    });

  // Smooth curve for plotting (up to 7 days)
  const curveEnd = Math.min(r, l + 7 * 86400000);
  const curveStep = curveEnd - l <= 48 * 3600000 ? 15 * 60000 : 30 * 60000;
  const curve = [];
  if (bin.prediction_type !== 'Weak' && turns.length) {
    for (let t = l; t <= curveEnd; t += curveStep) {
      const zp = getZoneParts(t, bin, tz);
      const v = evalCurrentKnotsAt(turns, t);
      curve.push({
        utc_ms: t,
        timestamp: `${zp.date} ${zp.time24}`,
        speed: convertCurrent(v, units),
      });
    }
  }

  let rows = events;
  if (interval !== 'max_slack' && bin.prediction_type !== 'Weak' && turns.length) {
    const stepMin = { '6m': 6, '30m': 30, '60m': 60 }[interval] || 60;
    const stepMs = stepMin * 60000;
    rows = [];
    for (let t = l; t <= Math.min(r, l + 31 * 86400000); t += stepMs) {
      const zp = getZoneParts(t, bin, tz);
      const v = evalCurrentKnotsAt(turns, t);
      const spd = convertCurrent(v, units);
      const ev = Math.abs(v) < 0.05 ? 'slack' : v > 0 ? 'flood' : 'ebb';
      rows.push({
        utc_ms: t,
        date: zp.date,
        time: clockFmt === '24h' ? zp.time24 : zp.time12,
        time24: zp.time24,
        timestamp: `${zp.date} ${clockFmt === '24h' ? zp.time24 : zp.time12}`,
        event: ev,
        speed: spd,
        direction_deg: ev === 'flood' ? bin.flood_bearing : ev === 'ebb' ? bin.ebb_bearing : null,
      });
    }
  }

  if (args.threshold_value != null && Number.isFinite(args.threshold_value)) {
    const dir = args.threshold_direction || 'lte';
    const tv = args.threshold_value;
    rows = rows.filter((row) => (dir === 'lte' ? Math.abs(row.speed) <= tv : Math.abs(row.speed) >= tv));
  }

  let exportText = null;
  if (args.format === 'csv') {
    const lines = [`Time (${tz}),Event,Speed (${unitLabel}),Direction (deg T)`];
    for (const row of rows) {
      lines.push(`${row.timestamp},${row.event},${row.event === 'slack' && interval === 'max_slack' ? '-' : row.speed},${row.direction_deg ?? ''}`);
    }
    exportText = lines.join('\n') + '\n';
  } else if (args.format === 'txt') {
    const lines = [
      `# NOAA/NOS/CO-OPS Current Predictions`,
      `# Station: ${bin.name} (${bin.station_id}) Bin ${bin.bin} Depth ${bin.depth_ft ?? 'N/A'} ft`,
      `# Mean Flood Dir: ${bin.flood_bearing ?? 'N/A'} deg (T) | Mean Ebb Dir: ${bin.ebb_bearing ?? 'N/A'} deg (T)`,
      `Time (${tz})\tEvent\tSpeed (${unitLabel})\tDir (T)`,
    ];
    for (const row of rows) {
      lines.push(`${row.timestamp}\t${row.event}\t${row.event === 'slack' && interval === 'max_slack' ? '-' : row.speed}\t${row.direction_deg ?? '-'}`);
    }
    exportText = lines.join('\n') + '\n';
  } else if (args.format === 'xml') {
    const items = rows
      .map((row) => `  <cp Time="${row.date} ${row.time24}" Type="${row.event}" Velocity_Major="${row.speed}" Dir="${row.direction_deg ?? ''}"/>`)
      .join('\n');
    exportText = `<?xml version="1.0" encoding="UTF-8"?>\n<current_predictions station="${bin.station_id}" bin="${bin.bin}" units="${unitLabel}" timezone="${tz}">\n${items}\n</current_predictions>\n`;
  }

  return {
    bin,
    sibling_bins: siblings,
    meta: {
      begin_date: beginStr,
      range_hours: rangeHours,
      interval,
      units,
      unit_label: unitLabel,
      time_zone: tz,
      clock_format: clockFmt,
      count: rows.length,
    },
    events,
    curve,
    rows,
    export_text: exportText,
  };
}

function queryMeteorology(stateData, args, nowMs) {
  const s = getWaterStation(args.station_id);
  const units = args.units || 'standard';
  const tz = args.time_zone || 'GMT';
  const interval = args.interval || '6m';
  const maxDays = interval === '6m' ? 31 : 366;
  const [l, r] = parseRangeInZone(args.range_start, args.range_end, s, tz, maxDays);

  const metObs = getMergedMetObs(stateData, s.station_id, nowMs);
  const series = [];
  const idx0 = lowerBound(metObs.sorted, l, (x) => x.t);
  for (let i = idx0; i < metObs.sorted.length; i++) {
    const m = metObs.sorted[i];
    if (m.t > r || m.t > nowMs) break;
    if (interval === '1h' && new Date(m.t).getUTCMinutes() !== 0) continue;
    const zp = getZoneParts(m.t, s, tz);
    series.push({
      timestamp: `${zp.date} ${zp.time24}`,
      iso: zp.iso,
      wind_speed: convertWind(m.wind_speed_kn, units),
      wind_gust: convertWind(m.wind_gust_kn, units),
      wind_dir_deg: m.wind_dir_deg,
      wind_dir: m.wind_dir_cardinal,
      air_temp: convertTemp(m.air_temp_f, units),
      water_temp: convertTemp(m.water_temp_f, units),
      air_pressure: m.air_pressure_mb != null ? round2(m.air_pressure_mb) : null,
      conductivity: m.conductivity_ms != null ? round2(m.conductivity_ms) : null,
    });
  }

  const latest = {
    wind: [...series].reverse().find((x) => x.wind_speed != null) || null,
    air_temp: [...series].reverse().find((x) => x.air_temp != null) || null,
    water_temp: [...series].reverse().find((x) => x.water_temp != null) || null,
    air_pressure: [...series].reverse().find((x) => x.air_pressure != null) || null,
    conductivity: [...series].reverse().find((x) => x.conductivity != null) || null,
  };

  let exportText = null;
  const windU = units === 'metric' ? 'm/s' : 'kn';
  const tempU = units === 'metric' ? 'C' : 'F';
  if (args.format === 'csv') {
    const lines = [`Date Time (${tz}),Wind Speed (${windU}),Wind Gust (${windU}),Wind Dir,Air Temp (${tempU}),Water Temp (${tempU}),Barometric Pressure (mb),Conductivity (mS/cm)`];
    for (const row of series) {
      lines.push(`${row.timestamp},${row.wind_speed ?? ''},${row.wind_gust ?? ''},${row.wind_dir ?? ''},${row.air_temp ?? ''},${row.water_temp ?? ''},${row.air_pressure ?? ''},${row.conductivity ?? ''}`);
    }
    exportText = lines.join('\n') + '\n';
  } else if (args.format === 'txt') {
    const lines = [
      `# NOAA/NOS/CO-OPS Meteorological & Oceanographic Observations - ${s.station_id} ${s.name}`,
      `Date Time (${tz})\tWind (${windU})\tGust\tDir\tAir (${tempU})\tWater (${tempU})\tPress (mb)\tCond (mS/cm)`,
    ];
    for (const row of series) {
      lines.push(`${row.timestamp}\t${row.wind_speed ?? '-'}\t${row.wind_gust ?? '-'}\t${row.wind_dir ?? '-'}\t${row.air_temp ?? '-'}\t${row.water_temp ?? '-'}\t${row.air_pressure ?? '-'}\t${row.conductivity ?? '-'}`);
    }
    exportText = lines.join('\n') + '\n';
  }

  return {
    station: s,
    meta: { units, wind_unit: windU, temp_unit: tempU, pressure_unit: 'mb', time_zone: tz, interval, count: series.length },
    latest,
    series,
    export_text: exportText,
  };
}

module.exports = {
  catalog,
  wlStations,
  tpStations,
  cpStations,
  wlById,
  tpById,
  cpByBinId,
  cpByStationId,
  slTrendsById,
  ewlById,
  htfById,
  fail,
  parseMs,
  isoUtc,
  round2,
  round3,
  degToCardinal,
  getWaterStation,
  getTideStation,
  getCurrentBin,
  findAnyStation,
  datumShiftFt,
  convertLen,
  convertTemp,
  convertWind,
  convertCurrent,
  getStationSummaryView,
  queryWaterLevels,
  queryTidePredictions,
  queryCurrents,
  queryMeteorology,
};
