'use strict';
const { stations, extrema, hours, currents, observations } = require('../data/catalog.json');
const fail = (code, message) => {
  throw Object.assign(Error(message), { code });
};
const parse = Date.parse,
  iso = (t) => new Date(t).toISOString().replace('.000', ''),
  round = (x) => Math.round(1000 * x) / 1000;
const station = (id, type) =>
  stations.find((s) => s.station_id === id && (!type || type === s.type)) ||
  fail('station_not_found', 'Unknown ' + (type || 'coastal') + ' station ' + id);
const shift = (s, datum = 'MLLW') =>
  s[datum.toLowerCase() + '_ft'] ?? fail('datum_not_supported', datum + ' is unavailable at ' + s.station_id);
function range(x, y, max = 31) {
  const a = parse(x),
    b = parse(y);
  if (!(a >= parse('2025-01-01') && a < b && b <= parse('2027-01-01T08:00Z') && b - a <= max * 86400000))
    fail('invalid_range', 'Choose an increasing 2025–26 range up to ' + max + ' days');
  return [a, b];
}
const water = {},
  flow = {},
  history = {};
for (const s of stations) {
  const id = s.station_id;
  water[id] = new Map();
  flow[id] = [];
  history[id] = new Map();
}
for (const r of hours)
  r.values.forEach((v, i) => water[r.station_id].set(parse(r.timestamp) + i * 3600000, v));
for (const r of extrema) water[r.station_id].set(parse(r.timestamp), r.height_ft);
for (const r of currents) flow[r.station_id].push([parse(r.timestamp), r.velocity_knots]);
for (const r of observations) history[r.station_id].set(parse(r.timestamp), r);
for (const id in water) water[id] = Array.from(water[id]).sort((a, b) => a[0] - b[0]);
function lower(series, t) {
  let i = 0,
    j = series.length;
  while (i < j) {
    const k = (i + j) >> 1;
    if (series[k][0] < t) i = k + 1;
    else j = k;
  }
  return i;
}
function interpolate(series, t) {
  const i = lower(series, t);
  if (series[i]?.[0] === t) return series[i][1];
  if (!i || i === series.length) fail('prediction_gap', 'No bracketing predictions at ' + iso(t));
  const [a, x] = series[i - 1],
    [b, y] = series[i];
  return x + ((t - a) / (b - a)) * (y - x);
}
// NOAA fractional year, equation of time and solar declination in radians.
function daylight(t, s) {
  const d = new Date(t),
    year = d.getUTCFullYear(),
    start = Date.UTC(year, 0),
    rad = Math.PI / 180,
    lat = s.latitude * rad;
  const g = (2 * Math.PI * (t - start - 43200000)) / (Date.UTC(year + 1, 0) - start),
    { sin, cos } = Math;
  const eq =
    229.18 *
    (0.000075 + 0.001868 * cos(g) - 0.032077 * sin(g) - 0.014615 * cos(2 * g) - 0.040849 * sin(2 * g));
  const dec =
    0.006918 -
    0.399912 * cos(g) +
    0.070257 * sin(g) -
    0.006758 * cos(2 * g) +
    0.000907 * sin(2 * g) -
    0.002697 * cos(3 * g) +
    0.00148 * sin(3 * g);
  const h = (((t % 86400000) / 60000 + eq + 4 * s.longitude) / 4 - 180) * rad;
  return sin(lat) * sin(dec) + cos(lat) * cos(dec) * cos(h) >= cos(96 * rad);
}
function model(data, id, now) {
  const s = station(id, 'gauge'),
    live = sensor(data, id) === 'operational';
  const forecasts = data.forecasts
    .filter((f) => f.station_id === id && parse(f.issued_at) <= now)
    .sort((a, b) => parse(a.issued_at) - parse(b.issued_at));
  const latest = forecasts.slice().reverse();
  const readings = new Map(
    data.readings
      .filter((r) => r.station_id === id && parse(r.timestamp) <= now)
      .map((r) => [parse(r.timestamp), r]),
  );
  function at(t) {
    const harmonic = interpolate(water[id], t);
    const r = t <= now && (readings.get(t) || history[id].get(t));
    const f = latest.find((f) => parse(f.valid_from) <= t && t <= parse(f.valid_until));
    return {
      harmonic,
      reading: r || null,
      offset: f?.offset_ft ?? 0,
      effective: r ? r.observed_ft : harmonic + (f?.offset_ft ?? 0),
    };
  }
  return { s, at, forecasts, readings, live };
}
function sensor(data, id) {
  return data.sensors[id] || station(id).sensor_status;
}
function bounds(p) {
  if (!(
    Number.isFinite(p.min_water_mllw_ft) &&
    Number.isFinite(p.max_water_mllw_ft) &&
    p.min_water_mllw_ft < p.max_water_mllw_ft
  ))
    fail('impossible_clearance_bounds', 'Minimum water must be below maximum water.');
  if (p.current_station_id) station(p.current_station_id, 'current');
  if (Boolean(p.current_station_id) != (p.max_current_knots != null) || p.max_current_knots < 0)
    fail('invalid_arguments', 'Pair the meter with a nonnegative speed limit.');
  return p;
}
// Intersect piecewise-linear level and signed current constraints. Isolate discontinuities
// at observations and forecast edges, bisect civil twilight to one second.
function solve(data, id, p, start, end, now, allow = false, verify = false) {
  bounds(p);
  const [a, b] = range(start, end),
    { s, live, at, forecasts, readings } = model(data, id, now);
  if (!live && p.require_live_anomaly_check && !allow)
    fail('live_gauge_unavailable', 'Live residual required. Choose another gauge or allow harmonic-only.');
  const meter = p.current_station_id && flow[p.current_station_id],
    limit = p.max_current_knots;
  const knots = new Set([a, b]);
  const add = (t) => {
    if (t > a && t < b) knots.add(t);
  };
  for (const series of [water[id], meter || []])
    for (let i = lower(series, a); i < series.length && series[i][0] < b; i++) add(series[i][0]);
  const edge = (t) => {
    add(t - 1000);
    add(t);
    add(t + 1000);
  };
  for (const f of forecasts) {
    edge(parse(f.valid_from));
    edge(parse(f.valid_until));
  }
  if (a <= now)
    for (const rows of [history[id], readings])
      for (const t of rows.keys()) if (a <= t && t <= b && t <= now) edge(t);
  if (p.daylight_only)
    for (let l = a; l < b; l += 1800000) {
      let lo = l,
        hi = Math.min(l + 1800000, b),
        v = daylight(lo, s);
      if (v === daylight(hi, s)) continue;
      while (hi - lo > 1000) {
        const mid = lo + Math.floor((hi - lo) / 2000) * 1000;
        if (daylight(mid, s) === v) lo = mid;
        else hi = mid;
      }
      add(lo);
      add(hi);
    }
  function margins(t) {
    const x = at(t),
      h = !live && allow ? x.harmonic : x.effective,
      v = meter ? interpolate(meter, t) : 0;
    return [
      h - p.min_water_mllw_ft,
      p.max_water_mllw_ft - h,
      ...(meter ? [limit - v, limit + v] : []),
      ...(p.daylight_only ? [daylight(t, s) ? 1 : -1] : []),
    ];
  }
  const sorted = [...knots].sort((x, y) => x - y),
    windows = [];
  let left = a,
    previous = margins(a);
  for (const right of sorted) {
    const next = margins(right);
    let lo = left,
      hi = right;
    for (let k = 0; k < next.length; k++) {
      const x = previous[k],
        y = next[k];
      if (verify && y < -1e-8) {
        const kind = [
          'min_water_violated',
          'max_water_exceeded',
          ...(meter ? ['current_exceeded', 'current_exceeded'] : []),
          'outside_daylight',
        ][k];
        fail(
          'window_clearance_violated',
          kind +
            ' at ' +
            iso(right) +
            ' deficit ' +
            round(-y) +
            (k < 2 ? ' ft' : kind === 'current_exceeded' ? ' knots' : ' (civil twilight)'),
        );
      }
      if (x < 0 && y < 0) {
        hi = lo - 1;
        break;
      }
      const cross = left + ((right - left) * x) / (x - y);
      if (x < 0) lo = Math.max(lo, Math.ceil(cross / 1000) * 1000);
      if (y < 0) hi = Math.min(hi, Math.floor(cross / 1000) * 1000);
    }
    if (lo <= hi) {
      const last = windows.at(-1),
        m = margins(lo),
        n = margins(hi);
      if (last && last.end >= lo) {
        last.end = hi;
        last.min = Math.min(last.min, m[0], n[0]);
        last.max = Math.min(last.max, m[1], n[1]);
      } else windows.push({ start: lo, end: hi, min: Math.min(m[0], n[0]), max: Math.min(m[1], n[1]) });
    }
    previous = next;
    left = right;
  }
  const duration = (p.min_duration_minutes || 1) * 60000;
  if (verify && b - a < duration)
    fail(
      'window_clearance_violated',
      'Duration deficit ' + (duration - b + a) / 60000 + ' minutes at ' + iso(a),
    );
  return windows
    .filter((w) => w.end - w.start >= duration)
    .map((w) => ({
      planned_start: iso(w.start),
      planned_end: iso(w.end),
      min_margin_ft: round(w.min),
      max_margin_ft: round(w.max),
      confidence: live ? 'operational' : 'degraded_harmonic_only',
    }));
}
function clock(s, zone) {
  if (!zone || zone === 'UTC') return iso;
  if (zone !== 'local' && zone !== s.time_zone) fail('invalid_arguments', 'Use UTC or station local time');
  const fmt = new Intl.DateTimeFormat('sv-SE', {
    timeZone: s.time_zone,
    dateStyle: 'short',
    timeStyle: 'medium',
  });
  return (t) => {
    const str = fmt.format(t).replace(' ', 'T'),
      h = Math.round((parse(str + 'Z') - t) / 3600000);
    return str + (h < 0 ? '-' : '+') + String(Math.abs(h)).padStart(2, '0') + ':00';
  };
}
function query(data, a, now, current) {
  const id = a.station_id,
    s = station(id, current ? 'current' : 'gauge'),
    [l, r] = range(a.range_start, a.range_end),
    fmt = clock(s, a.time_zone);
  function select(rows) {
    return rows
      .filter((x) => x.station_id === id && parse(x.timestamp) >= l && parse(x.timestamp) <= r)
      .map((x) => ({ ...x, timestamp: fmt(parse(x.timestamp)) }));
  }
  if (current) {
    const events = select(currents).map((x) => ({
      ...x,
      bearing: x.type === 'ebb' ? s.ebb_bearing : x.type === 'flood' ? s.flood_bearing : null,
    }));
    const cuts = [l, ...events.map((e) => parse(e.timestamp)).filter((t) => t > l && t < r), r];
    return {
      events,
      intervals: cuts
        .slice(1)
        .map((t, i) => ({
          from: fmt(cuts[i]),
          to: fmt(t),
          start_knots: round(interpolate(flow[id], cuts[i])),
          end_knots: round(interpolate(flow[id], t)),
        })),
    };
  }
  const off = shift(s, a.datum),
    { at, readings, forecasts } = model(data, id, now),
    times = new Set();
  for (let t = l; t <= r; t += (a.interval_minutes || 60) * 60000) times.add(t);
  for (const rows of [history[id], readings])
    for (const t of rows.keys()) if (t >= l && t <= r && t <= now) times.add(t);
  const levels = [...times]
    .sort((x, y) => x - y)
    .map((t) => {
      const { harmonic, offset, reading, effective } = at(t);
      return {
        timestamp: fmt(t),
        predicted_ft: round(harmonic - off),
        effective_ft: round(effective - off),
        anomaly_offset_ft: offset,
        ...(reading
          ? {
              observed_ft: round(reading.observed_ft - off),
              quality: reading.quality,
              residual_ft: round(reading.observed_ft - harmonic),
            }
          : t <= now
            ? { observation_gap: true }
            : {}),
      };
    });
  return {
    levels,
    forecasts: forecasts.filter((f) => parse(f.valid_from) <= r && parse(f.valid_until) >= l),
    extrema: select(extrema).map((x) => ({ ...x, height_ft: round(x.height_ft - off) })),
  };
}
module.exports = {
  solve,
  query,
  sensor,
  station,
  stations,
  shift,
  model,
  bounds,
  range,
  fail,
  daylight,
  parse,
  iso,
  round,
  currents,
};
