'use strict';
// The condition model behind every generated trip report, alert and household hike: snow by elevation, aspect and
// date, storms, rain and mud, downed trees and trail crews, water sources running or dry, mosquitoes, ticks and
// crowds. It is calibrated so the fixture's hand-written reports hold (June 2, 2026: steep snow on both sides of
// Larkspur Pass; June 19: melted out; July 11: a storm leaves snow above 9,400 ft on the north side for a week).
const {between, addDays, month, unit, round1, dayOff, holidayWeekend} = require('./util.cjs');

// Snowline on south-facing slopes (ft above which the trail is snow-covered), by date; linear between points.
// A step (two points one day apart) is a storm that sets the snowline for the winter.
const SOUTH = [
  ['2024-11-15', 12500], ['2024-11-16', 7800], ['2024-12-10', 5400], ['2025-01-01', 4600], ['2025-02-10', 4300], ['2025-03-20', 5200],
  ['2025-04-20', 6500], ['2025-05-20', 8100], ['2025-06-15', 9300], ['2025-07-05', 10300], ['2025-07-25', 11600], ['2025-08-01', 12500],
  ['2025-10-23', 12500], ['2025-10-24', 9000], ['2025-11-05', 9800], ['2025-11-14', 9800], ['2025-11-15', 7000], ['2025-12-10', 5600],
  ['2025-12-31', 5000], ['2026-01-20', 4700], ['2026-02-20', 4500], ['2026-03-20', 5300], ['2026-04-20', 6800], ['2026-05-20', 8600],
  ['2026-06-02', 9000], ['2026-06-08', 9800], ['2026-06-25', 10800], ['2026-07-05', 11800], ['2026-07-10', 12500],
  ['2026-10-28', 12500], ['2026-10-29', 8800], ['2026-11-20', 6800], ['2026-12-20', 5200], ['2026-12-31', 5000],
];
// North-facing slopes melt this many days behind south-facing ones (2025 was the bigger snow year).
const LAG = {2024: 16, 2025: 16, 2026: 10};
// Summer and autumn storms: snow above `level` for `s` days on sunny slopes and `n` days on shaded ones.
const STORMS = [
  {date: '2025-06-05', level: 8600, s: 3, n: 7, name: 'late-season storm'},
  {date: '2025-09-21', level: 9300, s: 2, n: 6, name: 'first autumn storm'},
  {date: '2026-07-11', level: 9400, s: 2, n: 8, name: 'July storm'},
  {date: '2026-09-26', level: 9600, s: 1, n: 4, name: 'first autumn storm'},
];
// Rain at low elevations (inches), driving mud, creek levels and the open space's wet-weather closures.
const RAIN = [
  ['2025-01-04', 0.8], ['2025-01-25', 1.6], ['2025-02-03', 2.2], ['2025-02-13', 1.9], ['2025-03-12', 1.1], ['2025-03-24', 0.6], ['2025-04-09', 0.5],
  ['2025-05-06', 0.3], ['2025-10-13', 0.4], ['2025-11-13', 1.8], ['2025-11-23', 0.9], ['2025-12-20', 2.4], ['2025-12-27', 0.7],
  ['2026-01-08', 1.7], ['2026-01-22', 0.6], ['2026-02-02', 2.0], ['2026-02-16', 1.5], ['2026-03-04', 0.9], ['2026-03-21', 1.2], ['2026-04-14', 0.4],
  ['2026-06-05', 0.4], ['2026-10-20', 0.5], ['2026-11-07', 1.9], ['2026-11-21', 1.3], ['2026-12-11', 2.1], ['2026-12-23', 0.8],
];
// Windstorms and winter damage: trees down on these segments from `from` (or melt-out, if later) until `cleared`.
const BLOWDOWN = [
  {from: '2025-01-24', segs: {'seg-tamarack-pine': '2025-02-08', 'seg-gulch-switchbacks': '2025-02-12', 'seg-spruce-gulch': '2025-02-12', 'seg-ridge-spruce': '2025-02-06'}},
  {from: '2025-02-03', segs: {'seg-madrone-fork': '2025-02-20', 'seg-saddle-oaks': '2025-02-18', 'seg-hawk-ridge': '2025-02-15', 'seg-deer-coyote': '2025-02-24'}},
  {from: '2024-12-01', segs: {'seg-granite-creek': '2025-07-02', 'seg-larkspur-approach': '2025-06-24', 'seg-north-fork': '2025-07-15', 'seg-ashby-sidestream': '2025-07-10',
    'seg-ashby-ford-west': '2025-07-10', 'seg-calder-lodgepole': '2025-06-28', 'seg-spring-meadow': '2025-08-05', 'seg-pine-flat-north': '2025-05-15',
    'seg-sawmill-creek': '2025-05-20', 'seg-cascade-crossing': '2025-07-20', 'seg-copper-lakes': '2025-07-08'}},
  // Maya's June 27, 2026 report (fixture) counts three trees down on Granite Creek.
  {from: '2025-11-17', segs: {'seg-tamarack-pine': '2025-12-03', 'seg-gulch-ridge': '2025-12-05', 'seg-granite-creek': ['2026-07-07', 3], 'seg-larkspur-approach': '2026-06-12',
    'seg-north-fork': '2026-06-18', 'seg-ashby-boundary': '2026-07-02', 'seg-calder-lodgepole': '2026-06-20', 'seg-copper-lakes': '2026-06-30',
    'seg-cascade-crossing': '2026-07-14', 'seg-saddle-spring': '2026-07-25', 'seg-pine-flat-spring': '2026-05-01', 'seg-sawmill-creek': '2026-05-08',
    'seg-rim-cedar': '2026-04-10'}},
  {from: '2026-01-30', segs: {'seg-sword-fern-upper': '2026-02-14', 'seg-sword-fern-lower': '2026-02-10'}},
  {from: '2026-11-19', segs: {'seg-tamarack-pine': '2026-12-04', 'seg-spruce-gulch': '2026-12-07', 'seg-madrone-bay': '2026-11-28', 'seg-deer-coyote': '2026-11-30'}},
];
// Conditions the hand-written fixture reports record, kept by the model so generated reports agree with them.
const OVERRIDES = [
  {segs: ['seg-granite-creek'], from: '2026-06-15', to: '2026-07-03', tag: 'mud'},
  {segs: ['seg-pass-south', 'seg-pass-north'], from: '2026-05-25', to: '2026-06-06', tag: 'ice'},
];
// Seasonal springs and creeks run dry from these dates until the first big autumn rain.
const DRY = {
  high: [['2025-08-28', '2025-11-13'], ['2026-08-14', '2026-11-07']],
  low: [['2025-06-25', '2025-11-13'], ['2026-06-15', '2026-11-07']],
};

function interpolate(points, date) {
  if (date <= points[0][0]) return points[0][1];
  for (let i = 1; i < points.length; i++) {
    const [d1, v1] = points[i - 1], [d2, v2] = points[i];
    if (date <= d2) return v1 + (v2 - v1) * between(d1, date) / between(d1, d2);
  }
  return points[points.length - 1][1];
}
const aspectClass = a => ['N', 'NE', 'NW'].includes(a) ? 'north' : ['S', 'SE', 'SW'].includes(a) ? 'south' : 'mid';
// Snowline for an aspect on a date: shaded slopes keep snow longer in the melt season and hold a little more in winter.
function snowline(date, aspect) {
  const cls = aspectClass(aspect), m = month(date), lag = LAG[date.slice(0, 4)];
  let base;
  if (m >= 3 && m <= 8) base = interpolate(SOUTH, addDays(date, -(cls === 'north' ? lag : cls === 'mid' ? Math.round(lag / 2) : 0)));
  else base = interpolate(SOUTH, date) - (cls === 'north' ? 250 : cls === 'mid' ? 120 : 0);
  for (const s of STORMS) {
    const span = cls === 'north' ? s.n : cls === 'mid' ? Math.round((s.s + s.n) / 2) : s.s;
    if (date >= s.date && between(s.date, date) < span) base = Math.min(base, s.level);
  }
  return base;
}
const stormOn = (date, aspect) => STORMS.find(s => date >= s.date && between(s.date, date) < (aspectClass(aspect) === 'north' ? s.n : s.s));

function createModel(catalog) {
  const elev = new Map(catalog.junctions.map(j => [j.junction_id, j.elevation_ft]));
  const seg = new Map(catalog.segments.map(s => [s.segment_id, s]));
  const water = new Map();
  for (const w of catalog.water_sources) water.set(w.segment_id, [...(water.get(w.segment_id) ?? []), w]);
  const terrain = id => catalog.terrain[id];
  const low = s => Math.min(elev.get(s.from_junction_id), elev.get(s.to_junction_id));

  // Snow on a segment: the miles covered and the elevation the snow starts at, or null.
  function snow(id, date) {
    const s = seg.get(id), line = snowline(date, s.aspect), hi = s.high_point_ft, lo = low(s);
    if (hi <= line) return null;
    const from = Math.max(line, lo), miles = Math.max(0.1, round1(s.distance_mi * (hi - from) / Math.max(1, hi - lo)));
    return {miles: Math.min(miles, s.distance_mi), from_ft: Math.round(from / 100) * 100, deep: line < lo - 800, storm: stormOn(date, s.aspect) ?? null};
  }
  // The first snow-free day of the melt season (March to August) for a segment in a year.
  const meltCache = new Map();
  function meltOut(id, year) {
    const key = id + year;
    if (!meltCache.has(key)) {
      let d = year + '-03-01';
      while (d < year + '-09-01' && snow(id, d)) d = addDays(d, 1);
      meltCache.set(key, d);
    }
    return meltCache.get(key);
  }
  const area = id => seg.get(id).area_id;
  function rainWithin(date, daysBack, min = 0) {
    return RAIN.filter(([d, inches]) => inches >= min && d <= date && between(d, date) <= daysBack).sort((a, b) => b[1] - a[1])[0] ?? null;
  }
  function mud(id, date) {
    const s = seg.get(id), t = terrain(id), a = s.area_id, m = month(date);
    if (OVERRIDES.some(o => o.tag === 'mud' && o.segs.includes(id) && date >= o.from && date <= o.to)) return 'seeps';
    if (['beach', 'bluff', 'dune', 'granite', 'talus', 'ridge'].includes(t)) return null;
    if (a === 'area-oak-hollow') {
      const r = RAIN.filter(([d, inches]) => d <= date && between(d, date) <= Math.ceil(inches * 2.5) + 1)[0];
      return r ? 'rain' : null;
    }
    if (a === 'area-tamarack-point') {
      if (t === 'gulch' && (m >= 11 || m <= 4) && rainWithin(date, 21)) return 'winter';
      const r = RAIN.filter(([d, inches]) => d <= date && between(d, date) <= Math.ceil(inches * 1.5))[0];
      return r ? 'rain' : null;
    }
    if (snow(id, date)) return null;
    const july = STORMS.find(x => x.date === '2026-07-11');
    if (date >= july.date && between(july.date, date) <= 2 && low(s) < 7500 && ['forest', 'creek', 'meadow'].includes(t)) return 'storm';
    if (low(s) < 6600 && RAIN.some(([d]) => d <= date && between(d, date) <= 2)) return 'rain';
    if (['meadow', 'creek'].includes(t) && m >= 4 && m <= 8) {
      const out = meltOut(id, date.slice(0, 4));
      if (out > date.slice(0, 4) + '-03-01' && date >= out && between(out, date) <= 30) return 'snowmelt';
    }
    return null;
  }
  function blowdown(id, date) {
    for (const e of BLOWDOWN) {
      const [cleared, trees] = Array.isArray(e.segs[id]) ? e.segs[id] : [e.segs[id], null];
      if (!cleared || date < e.from || date >= cleared) continue;
      if (snow(id, date)) return null;
      return trees ?? 2 + Math.floor(unit(id, e.from, 'trees') * 8);
    }
    return null;
  }
  // Water at a segment: [{name, state}] with state 'high', 'flowing' or 'dry'.
  function waterOn(id, date) {
    const s = seg.get(id), out = [];
    for (const w of water.get(id) ?? []) {
      if (w.reliability === 'seasonal') {
        const spans = s.area_id === 'area-larkspur-wilderness' ? DRY.high : DRY.low;
        if (spans.some(([a, b]) => date >= a && date < b)) {out.push({name: w.name, kind: w.kind, state: 'dry'}); continue;}
      }
      const peak = s.area_id === 'area-larkspur-wilderness' && w.kind === 'creek'
        && (date.startsWith('2025') ? date >= '2025-06-01' && date <= '2025-07-20' : date >= '2026-05-25' && date <= '2026-07-10');
      const afterRain = s.area_id !== 'area-larkspur-wilderness' && w.kind === 'creek' && rainWithin(date, 3, 1.0);
      out.push({name: w.name, kind: w.kind, state: peak || afterRain ? 'high' : 'flowing'});
    }
    return out;
  }
  // Mosquitoes in the wilderness by lakes, meadows and creeks after melt-out; ticks in the open space in spring.
  function bugs(id, date) {
    const s = seg.get(id), t = terrain(id), m = month(date);
    if (s.area_id === 'area-larkspur-wilderness') {
      if (!(['meadow', 'creek'].includes(t) || (water.get(id) ?? []).some(w => w.kind === 'lake'))) return null;
      const out = meltOut(id, date.slice(0, 4)), start = addDays(out, 5) > date.slice(0, 4) + '-05-15' ? addDays(out, 5) : date.slice(0, 4) + '-05-15';
      if (date < start || date > date.slice(0, 4) + '-08-22') return null;
      return {kind: 'mosquitoes', odds: date >= date.slice(0, 4) + '-07-01' && date <= date.slice(0, 4) + '-08-05' ? 0.6 : 0.3};
    }
    if (s.area_id === 'area-oak-hollow' && ['grass', 'oak'].includes(t) && m >= 3 && m <= 5) return {kind: 'ticks', odds: 0.2};
    return null;
  }
  function crowdOdds(trailPopularity, date) {
    if (trailPopularity < 4) return 0.03;
    return dayOff(date) ? (holidayWeekend(date) ? 0.6 : 0.35) : 0.04;
  }
  const iceOn = (id, date) => OVERRIDES.some(o => o.tag === 'ice' && o.segs.includes(id) && date >= o.from && date <= o.to);
  return {snow, snowline, meltOut, mud, blowdown, waterOn, bugs, crowdOdds, iceOn, rainWithin, terrain, seg, low};
}

module.exports = {createModel, snowline, STORMS, RAIN, BLOWDOWN, DRY};
