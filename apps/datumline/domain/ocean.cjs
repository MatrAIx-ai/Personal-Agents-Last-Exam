'use strict';
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const { execFileSync } = require('node:child_process');

const NOAA_NO_DATA_MSG =
  'No data was found. This product may not be offered at this station, or there may not be any data available during the requested time period.';

function fail(code, message) {
  throw Object.assign(new Error(message), { code });
}

/* ---------- Compressed Repo & External / Hugging Face Complete Dataset Loader ---------- */
function readJsonOrGz(filePath) {
  if (fs.existsSync(filePath + '.gz')) {
    return JSON.parse(zlib.gunzipSync(fs.readFileSync(filePath + '.gz')).toString('utf8'));
  }
  if (fs.existsSync(filePath)) {
    const raw = fs.readFileSync(filePath);
    const buf = filePath.endsWith('.gz') ? zlib.gunzipSync(raw) : raw;
    return JSON.parse(buf.toString('utf8'));
  }
  return null;
}

function resolveDataDir() {
  const defaultDir = path.join(__dirname, '../data');
  if (process.env.DATUMLINE_DATA_DIR && fs.existsSync(process.env.DATUMLINE_DATA_DIR)) {
    return path.resolve(process.env.DATUMLINE_DATA_DIR);
  }
  const remoteBase =
    process.env.DATUMLINE_DATA_URL ||
    (process.env.DATUMLINE_HF_REPO
      ? `https://huggingface.co/datasets/${process.env.DATUMLINE_HF_REPO.replace(/^\/+|\/+$/g, '')}/resolve/main`
      : '');
  if (remoteBase) {
    const cacheDir = path.resolve(process.cwd(), '.artifacts/hf_dataset_cache');
    fs.mkdirSync(cacheDir, { recursive: true });
    for (const fname of ['catalog.json.gz', 'readings.json.gz', 'zips.json.gz']) {
      const dest = path.join(cacheDir, fname);
      if (!fs.existsSync(dest) || fs.statSync(dest).size === 0) {
        try {
          execFileSync(
            'curl',
            ['-fsSL', '--connect-timeout', '15', '--max-time', '180', `${remoteBase.replace(/\/+$/, '')}/${fname}`, '-o', dest],
            { stdio: 'ignore' },
          );
        } catch {
          try {
            fs.unlinkSync(dest);
          } catch {}
        }
      }
    }
    if (fs.existsSync(path.join(cacheDir, 'catalog.json.gz')) || fs.existsSync(path.join(cacheDir, 'catalog.json'))) {
      return cacheDir;
    }
  }
  return defaultDir;
}

const DATA_DIR = resolveDataDir();
const catalog =
  readJsonOrGz(path.join(DATA_DIR, 'catalog.json')) ||
  readJsonOrGz(path.join(__dirname, '../data/catalog.json')) ||
  { water_level_stations: [] };

const readingsPack =
  readJsonOrGz(path.join(DATA_DIR, 'readings.json')) ||
  readJsonOrGz(path.join(__dirname, '../data/readings.json')) ||
  null;

const zipTable =
  readJsonOrGz(path.join(DATA_DIR, 'zips.json')) ||
  readJsonOrGz(path.join(__dirname, '../data/zips.json')) ||
  {};

// Hydrate compressed series payloads onto catalog records in-memory
if (readingsPack && typeof readingsPack === 'object') {
  const hydrate = (arr, bucket) => {
    if (!Array.isArray(arr) || !bucket) return;
    for (const r of arr) {
      const extra = bucket[r.id];
      if (extra && typeof extra === 'object') Object.assign(r, extra);
    }
  };
  hydrate(catalog.tide_predictions, readingsPack.tp);
  hydrate(catalog.current_predictions, readingsPack.cp);
  hydrate(catalog.water_level_observations, readingsPack.wlo);
  hydrate(catalog.meteorological_observations, readingsPack.met);
  hydrate(catalog.sea_level_trends, readingsPack.slt);
  hydrate(catalog.tide_prediction_stations, readingsPack.tps_hc);
  hydrate(catalog.current_stations, readingsPack.cps_hc);
  if (readingsPack.static_pages && !catalog.static_pages) catalog.static_pages = readingsPack.static_pages;
}

/* ---------- Numeric, Coordinate & Time Helpers ---------- */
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

function formatLatDmm(lat) {
  if (lat == null || !Number.isFinite(Number(lat))) return 'N/A';
  const v = Number(lat);
  const hemi = v < 0 ? 'S' : 'N';
  const abs = Math.abs(v);
  let deg = Math.floor(abs);
  let min = Math.round((abs - deg) * 600) / 10;
  if (min >= 60) {
    deg += 1;
    min = 0;
  }
  return `${deg}° ${min.toFixed(1)}' ${hemi}`;
}

function formatLonDmm(lon) {
  if (lon == null || !Number.isFinite(Number(lon))) return 'N/A';
  const v = Number(lon);
  const hemi = v < 0 ? 'W' : 'E';
  const abs = Math.abs(v);
  let deg = Math.floor(abs);
  let min = Math.round((abs - deg) * 600) / 10;
  if (min >= 60) {
    deg += 1;
    min = 0;
  }
  return `${deg}° ${min.toFixed(1)}' ${hemi}`;
}

function haversineKm(lat1, lon1, lat2, lon2) {
  const toRad = Math.PI / 180;
  const dLat = (lat2 - lat1) * toRad;
  const dLon = (lon2 - lon1) * toRad;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * toRad) * Math.cos(lat2 * toRad) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function parseSearchGeo(qRaw) {
  const q = String(qRaw || '').trim();
  if (!q) return null;
  // 5-digit US ZIP code
  const zm = q.match(/^(\d{5})(?:-\d{4})?$/);
  if (zm && zipTable[zm[1]]) {
    const [lat, lon] = zipTable[zm[1]];
    return { kind: 'zip', zip: zm[1], latitude: lat, longitude: lon, radius_km: 120 };
  }
  // lat,lon or lat lon coordinate pair (e.g. "38,-122", "37.806, -122.466")
  const cm = q.match(/^([+-]?\d{1,2}(?:\.\d+)?)\s*[,\s]\s*([+-]?\d{1,3}(?:\.\d+)?)$/);
  if (cm) {
    const lat = Number(cm[1]);
    const lon = Number(cm[2]);
    if (Math.abs(lat) <= 90 && Math.abs(lon) <= 180) {
      return { kind: 'coords', latitude: lat, longitude: lon, radius_km: 160 };
    }
  }
  return null;
}

const CARDINALS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
const degToCardinal = (deg) =>
  deg == null || !Number.isFinite(deg) ? null : CARDINALS[Math.round((((deg % 360) + 360) % 360) / 22.5) % 16];

/* ---------- O(1) Nationwide Station & Product Indexes ---------- */
const wlStations = catalog.water_level_stations || [];
const historicWlStations = catalog.historic_water_level_stations || [];
const tpStations = catalog.tide_prediction_stations || [];
const cpStations = catalog.current_stations || [];
const secondaryStations = catalog.secondary_stations || [];
const portsSystems = catalog.ports_systems || [];
const ofsSystems = catalog.ofs_systems || [];
const newsArticles = catalog.news_articles || [];
const staticPages = catalog.static_pages || {};

for (const list of [wlStations, historicWlStations, tpStations, cpStations, secondaryStations]) {
  for (const s of list) {
    if (!s.lat_dmm && s.latitude != null) s.lat_dmm = formatLatDmm(s.latitude);
    if (!s.lon_dmm && s.longitude != null) s.lon_dmm = formatLonDmm(s.longitude);
  }
}

const wlById = new Map(wlStations.map((s) => [s.station_id, s]));
const historicWlById = new Map(historicWlStations.map((s) => [s.station_id, s]));
const tpById = new Map(tpStations.map((s) => [s.station_id, s]));
const secById = new Map(secondaryStations.map((s) => [s.station_id, s]));
const cpByBinId = new Map();
const cpByStationId = new Map();
for (const c of cpStations) {
  if (!cpByBinId.has(c.bin_id)) cpByBinId.set(c.bin_id, c);
  const arr = cpByStationId.get(c.station_id) || [];
  if (!arr.some((x) => x.bin_id === c.bin_id)) arr.push(c);
  cpByStationId.set(c.station_id, arr);
}
for (const arr of cpByStationId.values()) {
  arr.sort((a, b) => (a.depth_ft ?? 9999) - (b.depth_ft ?? 9999) || String(a.bin).localeCompare(String(b.bin)));
}

const portsByCode = new Map(portsSystems.map((p) => [p.code.toLowerCase(), p]));
const ofsByCode = new Map(ofsSystems.map((o) => [o.code.toLowerCase(), o]));
const slTrendsById = new Map((catalog.sea_level_trends || []).map((r) => [r.station_id, r]));
const ewlById = new Map((catalog.extreme_water_levels || []).map((r) => [r.station_id, r]));
const htfById = new Map((catalog.high_tide_flooding || []).map((r) => [r.station_id, r]));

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
  return (
    wlById.get(id) ||
    historicWlById.get(id) ||
    secById.get(id) ||
    fail('station_not_found', 'Unknown water-level station ' + id)
  );
}

function getTideStation(id) {
  return (
    tpById.get(id) ||
    wlById.get(id) ||
    historicWlById.get(id) ||
    fail('station_not_found', 'Unknown tide station ' + id)
  );
}

function getCurrentBin(id) {
  if (cpByBinId.has(id)) return cpByBinId.get(id);
  if (cpByStationId.has(id)) return cpByStationId.get(id)[0];
  if (secById.has(id) && secById.get(id).station_type === 'currents') return secById.get(id);
  fail('station_not_found', 'Unknown current prediction station or bin ' + id);
}

function findAnyStation(id) {
  const clean = String(id || '').trim();
  if (wlById.has(clean)) return { kind: 'water_level', record: wlById.get(clean) };
  if (cpByBinId.has(clean)) return { kind: 'current', record: cpByBinId.get(clean) };
  if (cpByStationId.has(clean)) return { kind: 'current', record: cpByStationId.get(clean)[0] };
  if (tpById.has(clean)) return { kind: 'tide_prediction', record: tpById.get(clean) };
  if (historicWlById.has(clean)) return { kind: 'historic_water_level', record: historicWlById.get(clean) };
  if (secById.has(clean)) return { kind: secById.get(clean).station_type || 'secondary', record: secById.get(clean) };
  // Base ID before underscore fallback
  if (clean.includes('_')) {
    const base = clean.split('_')[0];
    if (cpByStationId.has(base)) return { kind: 'current', record: cpByStationId.get(base)[0] };
    if (wlById.has(base)) return { kind: 'water_level', record: wlById.get(base) };
    if (historicWlById.has(base)) return { kind: 'historic_water_level', record: historicWlById.get(base) };
    if (secById.has(base)) return { kind: 'secondary', record: secById.get(base) };
  }
  fail('station_not_found', 'Unknown NOAA station ' + clean);
}

function matchesRegionFilter(station, regQuery) {
  if (!regQuery) return true;
  const rq = regQuery.toLowerCase().trim();
  const reg = String(station.region || '').toLowerCase();
  const area = String(station.area || station.state_name || '').toLowerCase();
  const st = String(station.state || '').toLowerCase();
  const sub = String(station.subregion || '').toLowerCase();
  if (reg.includes(rq) || area.includes(rq) || st === rq || sub.includes(rq)) return true;
  // Composite region aliases used on NOAA Home & Map
  if (rq === 'gulf coast' || rq === 'gulf of mexico') {
    return reg === 'gulf coast' || reg === 'gulf of mexico';
  }
  if (rq.includes('mid-atlantic') || rq.includes('southeast') || rq === 'east coast') {
    if (reg === 'great lakes') return false;
    const lat = Number(station.latitude);
    const lon = Number(station.longitude);
    const isEastFl = st === 'fl' && (lat >= 28.0 ? lon >= -81.7 : lon >= -80.9);
    if (reg === 'mid-atlantic' || reg === 'southeast' || isEastFl || ['ny', 'nj', 'pa', 'de', 'md', 'dc', 'va', 'nc', 'sc', 'ga'].includes(st)) {
      if (rq === 'mid-atlantic' && !rq.includes('southeast')) return reg === 'mid-atlantic';
      if (rq === 'southeast' && !rq.includes('mid-atlantic')) return reg === 'southeast' || isEastFl;
      return true;
    }
  }
  if (rq === 'lake america' || rq === 'lake ontario') {
    return area.includes('lake ontario') || area.includes('st. lawrence');
  }
  if (rq === 'hawaii & pacific islands' || rq === 'pacific islands' || rq === 'pacific') {
    return reg === 'pacific islands' || st === 'hi' || area.includes('pacific') || area.includes('hawaii');
  }
  if (rq.includes('caribbean') || rq.includes('puerto rico') || rq.includes('bermuda')) {
    return reg.includes('caribbean') || ['pr', 'vi', 'bermuda'].includes(st) || area.includes('caribbean') || area.includes('bermuda');
  }
  if (rq === 'northeast' || rq === 'new england') {
    return reg === 'new england' || ['me', 'nh', 'ma', 'ri', 'ct'].includes(st);
  }
  return false;
}

function datumShiftFt(station, datum = 'MLLW') {
  const key = datum === 'NAVD' ? 'NAVD88' : datum.toUpperCase();
  if (key === 'MLLW') return 0;
  const map =
    station.datums_mllw_ft ||
    wlById.get(station.station_id)?.datums_mllw_ft ||
    historicWlById.get(station.station_id)?.datums_mllw_ft ||
    null;
  if (map && map[key] != null && Number.isFinite(map[key])) return map[key];
  fail('datum_not_supported', key + ' is unavailable at station ' + station.station_id);
}

const convertLen = (ft, units = 'standard') =>
  ft == null || !Number.isFinite(ft) ? null : units === 'metric' ? round3(ft * 0.3048) : round2(ft);
const convertTemp = (f, units = 'standard') =>
  f == null || !Number.isFinite(f) ? null : units === 'metric' ? round2(((f - 32) * 5) / 9) : round2(f);
const convertWind = (kn, units = 'standard') =>
  kn == null || !Number.isFinite(kn) ? null : units === 'metric' ? round2(kn * 0.514444) : round2(kn);
const convertCurrent = (kn, units = 'knots') =>
  kn == null || !Number.isFinite(kn) ? null : units === 'cm_sec' ? round2(kn * 51.4444) : round2(kn);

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
    offsetMin,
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

/* ---------- Schureman Equilibrium Arguments (2025-01-01 00:00 GMT) + Constituent Synthesis ---------- */
// Fundamental Doodson astronomical longitudes at 2025-01-01 00:00 UTC (degrees)
function astroV0_2025() {
  // J2000 days to 2025-01-01 00:00 UT = 9131.5 -> Julian centuries T = 0.2500068446
  const T = 9131.5 / 36525;
  const mod = (x) => ((x % 360) + 360) % 360;
  const s = mod(218.3164477 + 481267.88123421 * T); // Moon mean longitude
  const h = mod(280.4664567 + 36000.76982779 * T); // Sun mean longitude
  const p = mod(83.3532465 + 4069.0137287 * T); // Lunar perigee
  const N = mod(125.04452 - 1934.136261 * T); // Lunar ascending node (2025 ~ 358.8 deg -> near nodal max!)
  const p1 = mod(282.937348 + 1.7195366 * T); // Solar perigee
  const Nr = (N * Math.PI) / 180;
  const cosN = Math.cos(Nr),
    sinN = Math.sin(Nr);
  // Schureman nodal factors f & u around N
  const fM2 = 1.0004 - 0.0373 * cosN;
  const uM2 = -2.14 * sinN;
  const fK1 = Math.sqrt(1 + 0.233 * cosN);
  const uK1 = -8.86 * sinN;
  const fO1 = 1.0089 + 0.1871 * cosN;
  const uO1 = 10.8 * sinN;
  return {
    M2: [mod(2 * h - 2 * s) + uM2, fM2],
    S2: [0, 1.0],
    N2: [mod(2 * h - 3 * s + p) + uM2, fM2],
    K1: [mod(h + 90) + uK1, fK1],
    O1: [mod(h - 2 * s - 90) + uO1, fO1],
    P1: [mod(270 - h), 1.0],
    Q1: [mod(h - 3 * s + p - 90) + uO1, fO1],
    K2: [mod(2 * h) - 17.74 * sinN, Math.sqrt(1 + 0.64 * cosN)],
    M4: [2 * (mod(2 * h - 2 * s) + uM2), fM2 * fM2],
    M6: [3 * (mod(2 * h - 2 * s) + uM2), fM2 ** 3],
    MS4: [mod(2 * h - 2 * s) + uM2, fM2],
    MN4: [mod(4 * h - 5 * s + p) + 2 * uM2, fM2 * fM2],
    MK3: [mod(3 * h - 2 * s + 90) + uM2 + uK1, fM2 * fK1],
    '2MK3': [mod(3 * h - 4 * s - 90) + 2 * uM2 - uK1, fM2 * fM2 * fK1],
    NU2: [mod(2 * h - 3 * s + 4 * h - p), fM2],
    MU2: [mod(4 * h - 4 * s) + uM2, fM2],
    '2N2': [mod(2 * h - 4 * s + 2 * p) + uM2, fM2],
    L2: [mod(2 * h - s - p + 180) + uM2, fM2],
    T2: [mod(2 * h - h + p1), 1.0],
    J1: [mod(h + s - p + 90) + uK1, fK1],
    OO1: [mod(h + 2 * s + 90), 1.0],
    SA: [mod(h - p1), 1.0],
    SSA: [mod(2 * h), 1.0],
  };
}
const V0_2025 = astroV0_2025();

const tideSeriesCache = new Map();

function synthesizeTideFromConstituents(stn) {
  const msl = stn.datums_mllw_ft?.MSL ?? stn.msl_mllw_ft ?? 0;
  const epoch0 = Date.UTC(2025, 0, 1, 0, 0, 0);
  const terms = (stn.constituents || [])
    .filter((c) => c[2] > 0.004)
    .map((c) => {
      const name = String(c[1] || '').toUpperCase();
      const [v0u, f] = V0_2025[name] || [0, 1.0];
      return {
        amp: c[2] * f,
        phaseRad: ((c[3] - v0u) * Math.PI) / 180,
        speedRadHr: (c[5] * Math.PI) / 180,
      };
    });
  if (!terms.length) return null;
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
      hilo.push({ t: peakT, h: evalAt(peakT), type: y1 >= y0 ? 'H' : 'L' });
    }
  }
  return { hilo, knots, hasHourly: true };
}

function buildHarmonicTideSeries(stationId) {
  if (tideSeriesCache.has(stationId)) return tideSeriesCache.get(stationId);
  const recs = tpRawByStation.get(stationId) || [];
  if (!recs.length) {
    const stn = wlById.get(stationId) || tpById.get(stationId);
    if (stn && stn.constituents && stn.constituents.length) {
      const built = synthesizeTideFromConstituents(stn);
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
        hilo.push({ t: mStart + item[0] * 60000, h: item[1] / 100, type: item[2] ? 'H' : 'L' });
      }
    }
    if (Array.isArray(r.hourly)) {
      for (let i = 0; i < r.hourly.length; i++) {
        if (r.hourly[i] != null) hourlyMap.set(mStart + i * 3600000, r.hourly[i] / 100);
      }
    }
  }
  hilo.sort((a, b) => a.t - b.t);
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
          return { t, h: round2(isRatio ? x.h * adj : x.h + adj), type: x.type };
        })
        .sort((a, b) => a.t - b.t);
      const sub = { hilo, knots: [], hasHourly: false };
      tideSeriesCache.set('resolved:' + stationId, sub);
      return sub;
    }
  }
  return { hilo: [], knots: [], hasHourly: false };
}

function evalTideMllwAt(series, t) {
  if (!series) return null;
  if (series.hasHourly && series.knots.length >= 2) {
    const knots = series.knots;
    const i = lowerBound(knots, t, (x) => x[0]);
    if (i < knots.length && knots[i][0] === t) return knots[i][1];
    if (i === 0) return knots[0][1];
    if (i >= knots.length) return knots.at(-1)[1];
    const [t1, y1] = knots[i - 1];
    const [t2, y2] = knots[i];
    const u = (t - t1) / (t2 - t1);
    const [t0, y0] = knots[Math.max(0, i - 2)];
    const [t3, y3] = knots[Math.min(knots.length - 1, i + 1)];
    const s1 = (y2 - y1) / (t2 - t1);
    const m1 = i > 1 ? 0.5 * ((y1 - y0) / (t1 - t0) + s1) : s1;
    const m2 = i + 1 < knots.length ? 0.5 * (s1 + (y3 - y2) / (t3 - t2)) : s1;
    const clampSlope = (m) =>
      s1 === 0 ? 0 : Math.sign(m) !== Math.sign(s1) ? 0 : Math.sign(s1) * Math.min(Math.abs(m), 3 * Math.abs(s1));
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

/* ---------- Water-Level & Meteorological Observations ---------- */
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

const metObsCache = new Map();

function getPackedMetObs(stationId) {
  if (metObsCache.has(stationId)) return metObsCache.get(stationId);
  const recs = metObsRawByStation.get(stationId) || [];
  const points = new Map();
  // Sort so 60-min records load first and 6-min records overwrite/refine overlapping timestamps
  const ordered = [...recs].sort((a, b) => (b.step_min || 60) - (a.step_min || 60));
  for (const r of ordered) {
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
      } else if (r.step_min === 6) {
        obj.step_min = 6;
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

/* ---------- Tidal Current Series & Harmonic Constituent Synthesis ---------- */
const currentSeriesCache = new Map();

function synthesizeCurrentTurnsForRange(binRec, startMs, endMs) {
  if (!binRec?.constituents?.length) return [];
  const epoch0 = Date.UTC(2025, 0, 1, 0, 0, 0);
  // Current constituents in harcon.json are major-axis knots (converted in build_catalog.py)
  const terms = binRec.constituents
    .filter((c) => c[2] > 0.01)
    .map((c) => {
      const name = String(c[1] || '').toUpperCase();
      const [v0u, f] = V0_2025[name] || [0, 1.0];
      return {
        amp: c[2] * f,
        phaseRad: ((c[3] - v0u) * Math.PI) / 180,
        speedRadHr: (c[5] * Math.PI) / 180,
      };
    });
  if (!terms.length) return [];
  const evalV = (t) => {
    const hrs = (t - epoch0) / 3600000;
    let sum = binRec.permanent_kn || 0;
    for (const term of terms) sum += term.amp * Math.cos(term.speedRadHr * hrs - term.phaseRad);
    return sum;
  };
  const padStart = startMs - 18 * 3600000;
  const padEnd = endMs + 18 * 3600000;
  const step = 15 * 60000;
  const samples = [];
  for (let t = padStart; t <= padEnd; t += step) samples.push([t, evalV(t)]);
  const turns = [];
  for (let i = 1; i < samples.length - 1; i++) {
    const [t0, v0] = samples[i - 1];
    const [t1, v1] = samples[i];
    const [t2, v2] = samples[i + 1];
    // Zero crossing (slack) between t0 and t1
    if ((v0 <= 0 && v1 > 0) || (v0 >= 0 && v1 < 0)) {
      const frac = Math.abs(v0) / Math.max(1e-6, Math.abs(v0) + Math.abs(v1));
      const ts = Math.round((t0 + frac * step) / 60000) * 60000;
      if (Math.abs(evalV(ts + 30 * 60000)) > 0.06) turns.push({ t: ts, v: 0, type: 'slack' });
    }
    // Flood peak or Ebb peak near t1
    if (v1 > 0.08 && v1 >= v0 && v1 > v2) {
      const denom = v0 - 2 * v1 + v2;
      const frac = denom !== 0 ? Math.max(-0.5, Math.min(0.5, (0.5 * (v0 - v2)) / denom)) : 0;
      const tp = Math.round((t1 + frac * step) / 60000) * 60000;
      turns.push({ t: tp, v: round2(evalV(tp)), type: 'flood' });
    } else if (v1 < -0.08 && v1 <= v0 && v1 < v2) {
      const denom = v0 - 2 * v1 + v2;
      const frac = denom !== 0 ? Math.max(-0.5, Math.min(0.5, (0.5 * (v0 - v2)) / denom)) : 0;
      const tp = Math.round((t1 + frac * step) / 60000) * 60000;
      turns.push({ t: tp, v: round2(evalV(tp)), type: 'ebb' });
    }
  }
  turns.sort((a, b) => a.t - b.t);
  return turns;
}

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

function getResolvedCurrentSeries(binRecord, rangeStartMs, rangeEndMs) {
  if (binRecord.prediction_type === 'Weak') return [];
  const key = 'resolved:' + binRecord.bin_id;
  if (currentSeriesCache.has(key)) return currentSeriesCache.get(key);

  const direct = buildHarmonicCurrentSeries(binRecord.bin_id);
  if (direct) {
    currentSeriesCache.set(key, direct);
    return direct;
  }
  if (binRecord.constituents?.length && rangeStartMs != null && rangeEndMs != null) {
    return synthesizeCurrentTurnsForRange(binRecord, rangeStartMs, rangeEndMs);
  }
  if (binRecord.ref_bin_id && binRecord.ref_bin_id !== binRecord.bin_id) {
    let refTurns = buildHarmonicCurrentSeries(binRecord.ref_bin_id);
    if (!refTurns && cpByBinId.get(binRecord.ref_bin_id)?.constituents?.length && rangeStartMs != null) {
      refTurns = synthesizeCurrentTurnsForRange(cpByBinId.get(binRecord.ref_bin_id), rangeStartMs, rangeEndMs);
    }
    if (refTurns && refTurns.length) {
      const mfcMin = binRecord.mfc_min || 0;
      const mecMin = binRecord.mec_min || 0;
      const sbfMin = binRecord.sbf_min || 0;
      const sbeMin = binRecord.sbe_min || 0;
      const mfcRatio = binRecord.mfc_ratio ?? 1;
      const mecRatio = binRecord.mec_ratio ?? 1;
      const out = refTurns
        .map((x, idx) => {
          if (x.type === 'flood') return { t: x.t + mfcMin * 60000, v: round2(x.v * mfcRatio), type: 'flood' };
          if (x.type === 'ebb') return { t: x.t + mecMin * 60000, v: round2(x.v * mecRatio), type: 'ebb' };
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
      if (cpRawByBin.has(binRecord.ref_bin_id)) currentSeriesCache.set(key, out);
      return out;
    }
  }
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
  if (a.type === 'slack' && b.type !== 'slack') return b.v * Math.sin(0.5 * Math.PI * u);
  if (a.type !== 'slack' && b.type === 'slack') return a.v * Math.cos(0.5 * Math.PI * u);
  return 0.5 * (a.v + b.v) + 0.5 * (a.v - b.v) * Math.cos(Math.PI * u);
}

/* ---------- Solar & Lunar Ephemeris (Astronomical Data Page) ---------- */
function computeAstronomicalData(station, year = 2026, month = 11) {
  const lat = Number(station.latitude || 37.8063);
  const lon = Number(station.longitude || -122.4659);
  const toRad = Math.PI / 180;
  const toDeg = 180 / Math.PI;
  const nDays = new Date(Date.UTC(year, month, 0)).getUTCDate();

  const sunEvent = (utcMidnight, zenithDeg, isRise) => {
    const doy = Math.floor((utcMidnight - Date.UTC(year, 0, 0)) / 86400000);
    const lngHour = lon / 15;
    const t = doy + ((isRise ? 6 : 18) - lngHour) / 24;
    const M = 0.9856 * t - 3.289;
    let L = M + 1.916 * Math.sin(M * toRad) + 0.02 * Math.sin(2 * M * toRad) + 282.634;
    L = ((L % 360) + 360) % 360;
    let RA = Math.atan(0.91764 * Math.tan(L * toRad)) * toDeg;
    RA = ((RA % 360) + 360) % 360;
    RA = (RA + Math.floor(L / 90) * 90 - Math.floor(RA / 90) * 90) / 15;
    const sinDec = 0.39782 * Math.sin(L * toRad);
    const cosDec = Math.cos(Math.asin(sinDec));
    const cosH = (Math.cos(zenithDeg * toRad) - sinDec * Math.sin(lat * toRad)) / (cosDec * Math.cos(lat * toRad));
    if (cosH > 1 || cosH < -1) return null;
    const H = (isRise ? 360 - Math.acos(cosH) * toDeg : Math.acos(cosH) * toDeg) / 15;
    const Tlocal = H + RA - 0.06571 * t - 6.622;
    const UT = (((Tlocal - lngHour) % 24) + 24) % 24;
    let ms = utcMidnight + Math.round(UT * 3600000);
    // Adjust date wrap across UTC midnight
    if (lon < 0 && UT < 12 && !isRise) ms += 86400000;
    if (lon > 0 && UT > 12 && isRise) ms -= 86400000;
    return getZoneParts(ms, station, 'LST_LDT').time12;
  };

  // Synodic lunar phase & approximate daily moonrise/moonset
  const NEW_MOON_REF = Date.UTC(2025, 0, 29, 12, 36, 0); // Exact Jan 29, 2025 New Moon
  const SYNODIC_MS = 29.530588853 * 86400000;
  const phaseAge = (ms) => ((((ms - NEW_MOON_REF) % SYNODIC_MS) + SYNODIC_MS) % SYNODIC_MS) / SYNODIC_MS;

  const days = [];
  for (let d = 1; d <= nDays; d++) {
    const midUtc = Date.UTC(year, month - 1, d, 12, 0, 0);
    const day0 = Date.UTC(year, month - 1, d, 0, 0, 0);
    const age = phaseAge(midUtc); // 0=New, 0.25=First Q, 0.5=Full, 0.75=Last Q
    const illum = Math.round(50 * (1 - Math.cos(2 * Math.PI * age)));
    // Moon transits ~ age * 24h after local noon
    const offMin = getZoneParts(midUtc, station, 'LST_LDT').offsetMin;
    const localNoonUtc = day0 + 12 * 3600000 - offMin * 60000;
    const mRiseMs = localNoonUtc + ((age * 24 - 6.1 + 24) % 24 - 12) * 3600000;
    const mSetMs = localNoonUtc + ((age * 24 + 6.1) % 24 - 12) * 3600000;
    days.push({
      date: `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
      civil_twilight_begin: sunEvent(day0, 96, true) || '—',
      sunrise: sunEvent(day0, 90.833, true) || '—',
      sunset: sunEvent(day0, 90.833, false) || '—',
      civil_twilight_end: sunEvent(day0, 96, false) || '—',
      moonrise: getZoneParts(mRiseMs, station, 'LST_LDT').time12,
      moonset: getZoneParts(mSetMs, station, 'LST_LDT').time12,
      illumination_pct: illum,
    });
  }

  // Exact primary moon phases falling in this month
  const phases = [];
  const mStart = Date.UTC(year, month - 1, 1, 0, 0, 0) - 2 * 86400000;
  const mEnd = Date.UTC(year, month, 1, 0, 0, 0) + 2 * 86400000;
  const k0 = Math.floor((mStart - NEW_MOON_REF) / SYNODIC_MS) - 1;
  const labels = ['New Moon', 'First Quarter', 'Full Moon', 'Last Quarter'];
  for (let k = k0; k <= k0 + 3; k++) {
    for (let q = 0; q < 4; q++) {
      const t = Math.round(NEW_MOON_REF + (k + q * 0.25) * SYNODIC_MS);
      if (t >= mStart && t <= mEnd) {
        const zp = getZoneParts(t, station, 'LST_LDT');
        if (zp.year === year && zp.month === month) {
          phases.push({ phase: labels[q], date: zp.date, time: zp.time12 });
        }
      }
    }
  }
  return { year, month, days, phases };
}

/* ---------- Core Domain Queries ---------- */
function effectiveObsQuality(rawQuality, t, nowMs) {
  if (rawQuality === 'synthetic' || rawQuality === 'preliminary') return rawQuality;
  const nd = new Date(nowMs);
  const activeMonthStart = Date.UTC(nd.getUTCFullYear(), nd.getUTCMonth(), 1);
  return t >= activeMonthStart ? 'preliminary' : rawQuality || 'verified';
}

function getStationSummaryView(stateData, stationId, nowMs, units = 'standard') {
  const found = findAnyStation(stationId);
  const s = found.record;
  const override = stateData?.station_overrides?.[s.station_id] || null;
  const stationOut = {
    ...s,
    lat_dmm: s.lat_dmm || formatLatDmm(s.latitude),
    lon_dmm: s.lon_dmm || formatLonDmm(s.longitude),
    station_kind: found.kind,
    sensor_status: override?.sensor_status || s.sensor_status || (found.kind === 'historic_water_level' ? 'historic' : 'operational'),
    active_notice: override?.notice || null,
  };

  const todayLocal = getZoneParts(nowMs, s, 'LST_LDT').date;
  let todaysTides = {
    date: todayLocal,
    turns: [],
    next_tide: null,
    current_height: null,
    unit: units === 'metric' ? 'm' : 'ft',
  };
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

  let latestObs = {
    has_observations: false,
    no_data_message: NOAA_NO_DATA_MSG,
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
        utc_ms: t,
        timestamp: zp.iso,
        label: `${zp.date.slice(5)} ${zp.time24}`,
        observed: convertLen(rec.observed_ft, units),
        predicted: pred != null ? convertLen(pred, units) : null,
        quality: effectiveObsQuality(rec.quality, t, nowMs),
      });
    }
    if (waterRows.length) {
      latestObs.has_observations = true;
      latestObs.no_data_message = null;
      latestObs.water_level = waterRows.at(-1);
      latestObs.series_36h.water = waterRows.filter((_, i) => waterRows.length <= 200 || i % 2 === 0 || i === waterRows.length - 1);
    }
    const metRows = [];
    const mIdx0 = lowerBound(metObs.sorted, winStart, (x) => x.t);
    for (let i = mIdx0; i < metObs.sorted.length; i++) {
      const m = metObs.sorted[i];
      if (m.t > nowMs) break;
      const zp = getZoneParts(m.t, s, 'LST_LDT');
      const row = {
        utc_ms: m.t,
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
      latestObs.no_data_message = null;
      latestObs.series_36h.met = metRows.filter((_, i) => metRows.length <= 200 || i % 2 === 0 || i === metRows.length - 1);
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
  const hasAnyObsForStation = wlObs.sortedTimes.length > 0 || wlObs.monthly.length > 0 || wlObs.hilo.length > 0;

  let levels = [];
  if (!hasAnyObsForStation) {
    levels = [];
  } else if (interval === 'monthly') {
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
        utc_ms: h.t,
        type: h.type,
        observed: convertLen(obsShift, units),
        predicted: predShift != null ? convertLen(predShift, units) : null,
        residual: predShift != null ? convertLen(h.observed_ft - predMllw, units) : null,
        quality: effectiveObsQuality(h.quality, h.t, nowMs),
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
        quality: obsRec ? effectiveObsQuality(obsRec.quality, t, nowMs) : t <= nowMs ? 'missing' : 'forecast',
        ...(obsRec ? {} : t <= nowMs ? { observation_gap: true } : {}),
      });
    }
  }

  const hasObservedInWindow = levels.some((x) => x.observed != null);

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
      .map((row) => `  <wl t="${row.timestamp}" v="${row.observed ?? ''}" p="${row.predicted ?? ''}" r="${row.residual ?? ''}" q="${row.quality ?? ''}"/>`)
      .join('\n');
    exportText = `<?xml version="1.0" encoding="UTF-8"?>\n<data station="${s.station_id}" datum="${datum}" units="${unitLabel}" timezone="${tz}">\n${items}\n</data>\n`;
  }

  return {
    station: s,
    meta: {
      datum,
      units,
      unit_label: unitLabel,
      time_zone: tz,
      interval,
      count: levels.length,
      has_observed: hasObservedInWindow,
      no_data_message: hasAnyObsForStation && (hasObservedInWindow || l > nowMs) ? null : NOAA_NO_DATA_MSG,
    },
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
      return {
        utc_ms: x.t,
        date: zp.slashDate,
        iso_date: zp.date,
        day: zp.day,
        time: clockFmt === '24h' ? zp.time24 : zp.time12,
        time24: zp.time24,
        predicted: convertLen(x.h - offFt, units),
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
      no_data_message: predictions.length ? null : NOAA_NO_DATA_MSG,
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

  const turns = getResolvedCurrentSeries(bin, l, r);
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
      no_data_message:
        bin.prediction_type === 'Weak'
          ? 'Currents at this location are weak and variable; discrete flood/ebb predictions are not published by NOAA CO-OPS.'
          : rows.length
            ? null
            : NOAA_NO_DATA_MSG,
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
      utc_ms: m.t,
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
    meta: {
      units,
      wind_unit: windU,
      temp_unit: tempU,
      pressure_unit: 'mb',
      time_zone: tz,
      interval,
      count: series.length,
      no_data_message: series.length ? null : NOAA_NO_DATA_MSG,
    },
    latest,
    series,
    export_text: exportText,
  };
}

function runInundationAnalysis(stateData, station, datum, thresholdUserUnits, units, rangeStart, rangeEnd, nowMs) {
  const offFt = datumShiftFt(station, datum);
  const threshMllwFt = (units === 'metric' ? thresholdUserUnits / 0.3048 : thresholdUserUnits) + offFt;
  const [l, r] = parseRangeInZone(rangeStart || '2026-10-01', rangeEnd || '2026-11-18', station, 'LST_LDT', 366);
  const wlObs = getMergedWaterObs(stateData, station.station_id, nowMs);
  const tideSeries = getResolvedTideSeries(station.station_id);
  if (!wlObs.sortedTimes.length) {
    return { events: [], total_events: 0, total_hours: 0, max_peak: null, no_data_message: NOAA_NO_DATA_MSG };
  }
  const idx0 = lowerBound(wlObs.sortedTimes, l, (t) => t);
  const events = [];
  let active = null;
  for (let i = idx0; i < wlObs.sortedTimes.length; i++) {
    const t = wlObs.sortedTimes[i];
    if (t > r || t > nowMs) break;
    const rec = wlObs.points.get(t);
    const stepHr = (rec.step_min || 6) / 60;
    if (rec.observed_ft >= threshMllwFt) {
      if (!active || t - active.endMs > 3 * 3600000) {
        if (active) events.push(active);
        active = { startMs: t, endMs: t, peakMs: t, peakFt: rec.observed_ft, hours: stepHr };
      } else {
        active.endMs = t;
        active.hours += stepHr;
        if (rec.observed_ft > active.peakFt) {
          active.peakFt = rec.observed_ft;
          active.peakMs = t;
        }
      }
    }
  }
  if (active) events.push(active);
  const formatted = events.map((ev, idx) => {
    const zpPeak = getZoneParts(ev.peakMs, station, 'LST_LDT');
    const zpStart = getZoneParts(ev.startMs, station, 'LST_LDT');
    const predAtPeak = evalTideMllwAt(tideSeries, ev.peakMs);
    return {
      event_num: idx + 1,
      start_time: `${zpStart.date} ${zpStart.time24}`,
      peak_time: `${zpPeak.date} ${zpPeak.time24}`,
      peak_level: convertLen(ev.peakFt - offFt, units),
      above_threshold: convertLen(ev.peakFt - threshMllwFt, units),
      predicted_at_peak: predAtPeak != null ? convertLen(predAtPeak - offFt, units) : null,
      duration_hours: round2(ev.hours),
    };
  });
  return {
    datum,
    threshold: round2(thresholdUserUnits),
    units: units === 'metric' ? 'm' : 'ft',
    range_start: rangeStart || '2026-10-01',
    range_end: rangeEnd || '2026-11-18',
    total_events: formatted.length,
    total_hours: round2(formatted.reduce((a, x) => a + x.duration_hours, 0)),
    max_peak: formatted.length ? Math.max(...formatted.map((x) => x.peak_level)) : null,
    events: formatted.reverse(),
    no_data_message: null,
  };
}

module.exports = {
  NOAA_NO_DATA_MSG,
  DATA_DIR,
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
  secById,
  cpByBinId,
  cpByStationId,
  portsByCode,
  ofsByCode,
  slTrendsById,
  ewlById,
  htfById,
  fail,
  parseMs,
  isoUtc,
  round2,
  round3,
  formatLatDmm,
  formatLonDmm,
  haversineKm,
  parseSearchGeo,
  matchesRegionFilter,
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
  getZoneParts,
  getMergedWaterObs,
  computeAstronomicalData,
  runInundationAnalysis,
  getStationSummaryView,
  queryWaterLevels,
  queryTidePredictions,
  queryCurrents,
  queryMeteorology,
};
