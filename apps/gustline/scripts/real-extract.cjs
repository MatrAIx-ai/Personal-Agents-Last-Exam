'use strict';
// Real source data for the delivered packs: reads the raw files collected by scripts/real-collect.cjs (kept on the
// contributor's machine, outside the repository) and writes data/real/<pack>.json, the records each pack uses, in
// Gustline's own units and shapes, each with its source file and that file's SHA-256.
//
//   GUSTLINE_RAW=/path/to/raw node scripts/real-extract.cjs
//
// Sources (all U.S. government data, public domain), see contribution/dataset.json:
//   asos/<STN>.csv          NWS/FAA ASOS routine hourly observations (Iowa Environmental Mesonet archive)
//   mos/<KSTN>-GFS|NAM-*.csv  NWS GFS (MAV) and NAM (MET) Model Output Statistics (IEM archive)
//   afd/AFD<WFO>-*.txt      NWS Area Forecast Discussions (IEM AFOS archive)
//   vtec/events/*.json      NWS watches, warnings and advisories: every product of each VTEC event (IEM)
//   aqa/AQA<WFO>.txt        Air Quality Alert messages relayed by NWS offices (IEM AFOS archive)
//   airnow-hourly/HourlyData_YYYYMMDDHH.dat  EPA AirNow hourly monitor readings
//   airnow-daily/daily_data_YYYYMMDD.dat     EPA AirNow daily monitor summaries
// Place names, zone names, station and monitor names stay Gustline's own (invented); only the measurements,
// forecasts and official texts are real.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const RAW = process.env.GUSTLINE_RAW || path.join(process.env.HOME || '', 'PALE-raw/gustline');
const OUT = path.join(__dirname, '..', 'data', 'real');
const COLLECTED = '2026-12-14';

// One real area per Gustline zone: observing station, MOS station, forecast office, alert zone and monitor.
const AREAS = {
  // NWS Sacramento renumbered its zones on 2026-04-16: Southern Sacramento Valley (CAZ017) before, CAZ153/CAZ154 after.
  davis: {tz: 'America/Los_Angeles', asos: 'EDU', mos: 'KEDU', afd: 'STO', ugc: ['CAZ017', 'CAZ153'], aqa: null, monitor: '061130004'},
  holloman: {tz: 'America/Denver', asos: 'HMN', mos: 'KHMN', afd: 'EPZ', ugc: 'NMZ427', aqa: null, monitor: null},
  austin: {tz: 'America/Chicago', asos: 'ATT', mos: 'KAUS', afd: 'EWX', ugc: 'TXZ192', aqa: null, monitor: null},
  dunes_in: {tz: 'America/Chicago', asos: 'GYY', mos: 'KGYY', afd: 'LOT', ugc: 'INZ002', aqa: 'AQALOT', monitor: '181270024'},
  harrington: {tz: 'America/Chicago', asos: 'SBM', mos: 'KSBM', afd: 'MKX', ugc: 'WIZ060', aqa: 'AQAMKX', monitor: '550890009'},
  chicago: {tz: 'America/Chicago', asos: 'MDW', mos: 'KMDW', afd: 'LOT', ugc: 'ILZ104', aqa: 'AQALOT', monitor: '170310076'},
  sacramento: {tz: 'America/Los_Angeles', asos: 'SAC', mos: 'KSAC', afd: 'STO', ugc: ['CAZ017', 'CAZ154'], aqa: null, monitor: '060670010'}
};
// Each delivered pack: its areas, its clock and the end of its scenario week. History runs from 2025-01-01.
const PACKS = {
  'desert-storm': {areas: ['holloman', 'austin'], clock: '2026-09-20T18:00:00-06:00', end: '2026-09-25T12:00:00-06:00'},
  'smoke-week': {areas: ['dunes_in', 'harrington', 'chicago'], clock: '2026-07-13T06:00:00-05:00', end: '2026-07-20T22:00:00-05:00'},
  'commuter-week': {areas: ['sacramento', 'davis'], clock: '2026-12-06T18:00:00-08:00', end: '2026-12-13T12:00:00-08:00'}
};
const START = Date.parse('2025-01-01T00:00:00Z'), H = 3600e3, DAY = 24 * H;

// ---- helpers ----
const hashes = new Map();
function source(file) {
  if (!hashes.has(file)) hashes.set(file, crypto.createHash('sha256').update(fs.readFileSync(path.join(RAW, file))).digest('hex'));
  return {file, sha256: hashes.get(file)};
}
const r1 = v => Math.round(v * 10) / 10, num = s => (s === '' || s == null || isNaN(+s) ? null : +s);
const fToC = f => (f == null ? null : r1((f - 32) * 5 / 9)), ktToKph = k => (k == null ? null : r1(k * 1.852));
// An instant rendered in a zone with its offset, the App's time format.
function render(ms, tz) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', {timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit'}).formatToParts(new Date(ms)).map(x => [x.type, x.value]));
  const local = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second), off = Math.round((local - Math.floor(ms / 1000) * 1000) / 60000);
  const a = Math.abs(off);
  return `${p.year}-${p.month}-${p.day}T${String(+p.hour % 24).padStart(2, '0')}:${p.minute}:${p.second}${off < 0 ? '-' : '+'}${String(Math.floor(a / 60)).padStart(2, '0')}:${String(a % 60).padStart(2, '0')}`;
}
const localDate = (ms, tz) => render(ms, tz).slice(0, 10), localHour = (ms, tz) => +render(ms, tz).slice(11, 13);
const rh = (t, td) => (t == null || td == null ? null : Math.round(100 * Math.exp(17.625 * td / (243.04 + td)) / Math.exp(17.625 * t / (243.04 + t))));
// NWS wind chill and heat index (°C in, °C out).
function feels(tc, kph, humidity) {
  if (tc == null) return null;
  const f = tc * 9 / 5 + 32, mph = (kph || 0) / 1.609344;
  if (f <= 50 && mph > 3) return r1(((35.74 + 0.6215 * f - 35.75 * mph ** 0.16 + 0.4275 * f * mph ** 0.16) - 32) * 5 / 9);
  if (f >= 80 && humidity != null) {
    const R = humidity, hi = -42.379 + 2.04901523 * f + 10.14333127 * R - 0.22475541 * f * R - 6.83783e-3 * f * f - 5.481717e-2 * R * R + 1.22874e-3 * f * f * R + 8.5282e-4 * f * R * R - 1.99e-6 * f * f * R * R;
    return r1((hi - 32) * 5 / 9);
  }
  return tc;
}
const inRange = (ms, [a, b]) => ms >= a && ms <= b;

// ---- ASOS observations ----
function asos(area) {
  const file = `asos/${area.asos}.csv`, src = source(file), lines = fs.readFileSync(path.join(RAW, file), 'utf8').trim().split('\n'), head = lines[0].split(',');
  const col = name => head.indexOf(name), out = [];
  const first = lines[1].split(','); out.lat = +first[col('lat')]; out.lon = +first[col('lon')];
  for (const line of lines.slice(1)) {
    const c = line.split(','), at = Date.parse(c[col('valid')].replace(' ', 'T') + ':00Z');
    const t = fToC(num(c[col('tmpf')])), td = fToC(num(c[col('dwpf')])), wind = ktToKph(num(c[col('sknt')]));
    if (t == null) continue;
    const gust = ktToKph(num(c[col('gust')])), hum = num(c[col('relh')]) == null ? rh(t, td) : Math.round(num(c[col('relh')]));
    out.push({at, temp_c: t, dew_point_c: td, humidity_pct: hum, wind_dir_deg: num(c[col('drct')]), wind_kph: wind, gust_kph: gust == null ? wind : gust,
      visibility_km: num(c[col('vsby')]) == null ? null : r1(num(c[col('vsby')]) * 1.609344), precip_mm: num(c[col('p01i')]) == null ? 0 : r1(num(c[col('p01i')]) * 25.4),
      feels_like_c: fToC(num(c[col('feel')])) ?? feels(t, wind, hum), src});
  }
  return out;
}

// ---- AirNow hourly readings ----
function airHourly(monitor, hours) {
  const out = [];
  for (const ms of hours) {
    const d = new Date(ms), stamp = `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}${String(d.getUTCDate()).padStart(2, '0')}${String(d.getUTCHours()).padStart(2, '0')}`;
    const file = `airnow-hourly/HourlyData_${stamp}.dat`;
    if (!fs.existsSync(path.join(RAW, file))) continue;
    const rows = fs.readFileSync(path.join(RAW, file), 'latin1').split('\n').filter(l => l.includes('|' + monitor + '|')).map(l => l.split('|'));
    const val = p => { const r = rows.find(x => x[5] === p); return r ? num(r[7]) : null; };
    const pm25 = val('PM2.5'), pm10 = val('PM10'), o3 = val('OZONE');
    if (pm25 == null && o3 == null && pm10 == null) continue;
    out.push({at: ms, pm25_ugm3: pm25 == null ? null : Math.max(0, pm25), pm10_ugm3: pm10 == null ? null : Math.max(0, pm10), o3_ppb: o3 == null ? null : Math.max(0, o3), src: source(file)});
  }
  return out;
}
// Daily 24-hour PM2.5 and 8-hour ozone for a monitor, by local date (the basis of the air forecasts).
function airDaily(monitor) {
  const dir = path.join(RAW, 'airnow-daily'), out = new Map();
  for (const f of fs.readdirSync(dir).sort()) {
    const m = /daily_data_(\d{4})(\d{2})(\d{2})\.dat/.exec(f);
    if (!m) continue;
    const date = `${m[1]}-${m[2]}-${m[3]}`, rows = fs.readFileSync(path.join(dir, f), 'latin1').split('\n').filter(l => l.includes('|' + monitor + '|')).map(l => l.split('|'));
    const val = p => { const r = rows.find(x => x[3] === p); return r ? num(r[5]) : null; };
    out.set(date, {date, pm25_24h: val('PM2.5-24hr'), o3_8h: val('OZONE-8HR'), src: source('airnow-daily/' + f)});
  }
  return out;
}

// ---- MOS forecasts: GFS MOS is the "Gustline model", NAM MOS the "Regional Weather Office" guidance ----
const CLOUD = {CL: 0, FW: 15, SC: 40, BK: 75, OV: 100};
const VIS_KM = {1: 0.4, 2: 1.2, 3: 2.4, 4: 4, 5: 6.4, 6: 9.7, 7: 16};
const Q06_MM = {0: 0, 1: 1.3, 2: 4.3, 3: 9.5, 4: 19, 5: 38, 6: 60};
function mosRuns(area, model) {
  const runs = new Map();
  for (const f of fs.readdirSync(path.join(RAW, 'mos')).filter(f => f.startsWith(`${area.mos}-${model}-`)).sort()) {
    const lines = fs.readFileSync(path.join(RAW, 'mos', f), 'utf8').trim().split('\n'), head = lines[0].split(','), src = source('mos/' + f);
    const col = n => head.indexOf(n);
    for (const line of lines.slice(1)) {
      const c = line.split(','), run = c[col('runtime')], ft = Date.parse(c[col('ftime')].replace(' ', 'T') + 'Z');
      if (!run || isNaN(ft)) continue;
      const key = run.length > 10 ? run : run + (c[col('ftime')] ? '' : '');
      if (!runs.has(key)) runs.set(key, {run: key, rows: [], src});
      const t06 = (c[col('t06')] || '').split('/')[0], nbs = model === 'NBS';
      runs.get(key).model = model;
      // NBS (National Blend) gives sky cover in percent, a gust forecast, visibility in tenths of a mile and
      // precipitation in inches; MAV and MET give cloud, visibility and precipitation categories.
      runs.get(key).rows.push({ft, tmp: num(c[col('tmp')]), dpt: num(c[col('dpt')]), cld: nbs ? num(c[col('sky')]) : CLOUD[(c[col('cld')] || '').trim()] ?? null,
        wdr: num(c[col('wdr')]), wsp: num(c[col('wsp')]), gst: nbs ? num(c[col('gst')]) : null, p06: num(c[col('p06')]), p12: num(c[col('p12')]),
        q06: num(c[col('q06')]), t06: num(t06) ?? (nbs ? num(c[col('t03')]) : null), vis: num(c[col('vis')]), nx: num(c[col('n_x')])});
    }
  }
  return runs;
}
// IEM's runtime column holds the date only for some files; derive the cycle from the first forecast hour.
function runTime(run) {
  const first = run.rows[0].ft, cycle = [0, 6, 12, 18].map(hh => Date.parse(run.run.slice(0, 10) + 'T00:00:00Z') + hh * H).filter(t => t < first).pop();
  return /T|\s\d\d:/.test(run.run) ? Date.parse(run.run.replace(' ', 'T') + (run.run.length <= 16 ? ':00Z' : 'Z')) : cycle;
}
// Solar elevation, for a clear-sky UV index estimate.
function uvAt(ms, lat, lon, cloud) {
  const d = new Date(ms), doy = (Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - Date.UTC(d.getUTCFullYear(), 0, 0)) / DAY;
  const decl = 23.44 * Math.sin((360 / 365) * (doy - 81) * Math.PI / 180) * Math.PI / 180, hour = d.getUTCHours() + d.getUTCMinutes() / 60 + lon / 15 - 12;
  const sinEl = Math.sin(lat * Math.PI / 180) * Math.sin(decl) + Math.cos(lat * Math.PI / 180) * Math.cos(decl) * Math.cos(hour * 15 * Math.PI / 180);
  return sinEl <= 0 ? 0 : r1(12.5 * sinEl ** 2.4 * (1 - 0.6 * (cloud || 0) / 100));
}
// One MOS run as a Gustline issuance: hourly values interpolated from the 3-hourly guidance (72 hours).
function issuanceFrom(run, area, provider, lat, lon) {
  const issuedAt = runTime(run) + 4 * H, rows = run.rows.filter(r => r.tmp != null).sort((a, b) => a.ft - b.ft);
  if (rows.length < 4) return null;
  const hourly = [], from = rows[0].ft, to = Math.min(rows[rows.length - 1].ft, from + 72 * H);
  const pop6 = t => { const r = rows.find(x => x.ft >= t && x.ft - t < 6 * H && (x.p06 != null || x.p12 != null)); return r ? (r.p06 ?? r.p12) : null; };
  const q6 = t => { const r = rows.find(x => x.ft >= t && x.ft - t < 6 * H && x.q06 != null); return r ? r.q06 : null; };
  const t6 = t => { const r = rows.find(x => x.ft >= t && x.ft - t < 6 * H && x.t06 != null); return r ? r.t06 : null; };
  for (let t = from; t <= to; t += H) {
    const i = rows.findIndex(r => r.ft >= t), b = rows[i], a = rows[Math.max(0, i - 1)], k = b.ft === a.ft ? 0 : (t - a.ft) / (b.ft - a.ft);
    const lerp = f => (a[f] == null || b[f] == null ? (b[f] ?? a[f]) : a[f] + (b[f] - a[f]) * k), near = k < 0.5 ? a : b;
    const temp = fToC(lerp('tmp')), dew = Math.min(fToC(lerp('dpt')), temp), wind = ktToKph(lerp('wsp')), hum = rh(temp, dew), cloud = near.cld ?? 50;
    const pop = pop6(t) ?? 0, q = q6(t), thunder = t6(t) ?? 0, nbs = run.model === 'NBS';
    hourly.push({start: render(t, area.tz), temp_c: temp, feels_like_c: feels(temp, wind, hum), dew_point_c: dew, precip_prob_pct: Math.round(pop),
      precip_mm: q == null ? 0 : nbs ? r1(q * 25.4 / 6) : r1(Q06_MM[q] / 6 * (pop >= 30 ? 1 : 0)), thunder_prob_pct: Math.round(thunder), wind_kph: wind == null ? 0 : wind,
      gust_kph: nbs && lerp('gst') != null ? Math.max(wind || 0, ktToKph(lerp('gst'))) : wind == null ? 0 : r1(wind * (wind > 20 ? 1.45 : 1.3)), wind_dir_deg: near.wdr ?? 0, cloud_pct: Math.round(cloud),
      visibility_km: nbs ? (near.vis == null ? 16 : Math.min(16, r1(near.vis / 10 * 1.609344))) : VIS_KM[near.vis] ?? 16, uv_index: uvAt(t, lat, lon, cloud), humidity_pct: hum});
  }
  return {issuance_id: `${run.model.toLowerCase()}-${new Date(runTime(run)).toISOString().slice(0, 10).replace(/-/g, '')}-${new Date(runTime(run)).toISOString().slice(11, 13)}z`,
    provider, issued_at: render(issuedAt, area.tz), valid_from: render(from, area.tz), valid_to: render(to, area.tz), hourly, src: run.src, run_at: runTime(run)};
}
// Daily periods for an issuance from its own hourly values and the MOS max/min, worded the way a point forecast is.
const DIRS = ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'];
const dirWord = d => DIRS[Math.round(((d % 360) + 360) % 360 / 45) % 8];
function sky(cloud, night) {
  return cloud < 15 ? (night ? 'Clear' : 'Sunny') : cloud < 35 ? (night ? 'Mostly clear' : 'Mostly sunny') : cloud < 65 ? 'Partly cloudy' : cloud < 85 ? 'Mostly cloudy' : 'Cloudy';
}
function periodText(hours, night) {
  if (!hours.length) return '';
  const pop = Math.max(...hours.map(x => x.precip_prob_pct)), thunder = Math.max(...hours.map(x => x.thunder_prob_pct)), cloud = hours.reduce((s, x) => s + x.cloud_pct, 0) / hours.length;
  const cold = Math.min(...hours.map(x => x.temp_c)) <= 0, fog = Math.min(...hours.map(x => x.visibility_km)) <= 1.2;
  const wind = hours.reduce((s, x) => s + x.wind_kph, 0) / hours.length, dir = dirWord(hours[Math.floor(hours.length / 2)].wind_dir_deg);
  const kind = cold ? 'snow' : thunder >= 20 ? 'showers and thunderstorms' : 'showers';
  let first = pop >= 70 ? (cold ? 'Snow' : thunder >= 30 ? 'Showers and thunderstorms' : 'Rain') + ' likely' : pop >= 30 ? `A chance of ${kind}` : pop >= 20 ? `A slight chance of ${kind}` : fog ? (night ? 'Areas of fog' : 'Patchy fog, then ' + sky(cloud, night).toLowerCase()) : sky(cloud, night);
  first += '.';
  const windText = wind < 8 ? 'Light and variable wind.' : `${dirWord(0) && dir[0].toUpperCase() + dir.slice(1)} wind ${Math.round(wind / 1.609344 / 5) * 5 || 5} mph.`;
  return `${first} ${windText}${pop >= 20 ? ` Chance of precipitation is ${Math.round(pop / 10) * 10}%.` : ''}`;
}
// Daily records by calendar date of the hourly window: the date's highest and lowest hourly temperature, its
// chance of precipitation, and words for its day (6 am to 6 pm) and the night that follows (6 pm to 6 am).
function dailyOf(iss, area) {
  const hours = iss.hourly.map(h => ({...h, ms: Date.parse(h.start)})), dates = [...new Set(hours.map(h => h.start.slice(0, 10)))], out = [];
  for (const date of dates) {
    const mine = hours.filter(h => h.start.startsWith(date)), day = mine.filter(h => { const hr = localHour(h.ms, area.tz); return hr >= 6 && hr < 18; });
    const night = hours.filter(h => { const hr = localHour(h.ms, area.tz); return (h.start.startsWith(date) && hr >= 18) || (localDate(h.ms - DAY, area.tz) === date && hr < 6); });
    if (mine.length < 6 && date !== dates[0]) break; // a short last date is left out; the first is always kept
    out.push({date, high_c: Math.max(...mine.map(x => x.temp_c)), low_c: Math.min(...mine.map(x => x.temp_c)), precip_prob_pct: Math.max(...mine.map(x => x.precip_prob_pct)),
      headline: periodText(day.length ? day : mine, !day.length).split('.')[0], ...(day.length ? {day_text: periodText(day, false)} : {}), ...(night.length ? {night_text: periodText(night, true)} : {})});
  }
  return out;
}

// ---- Forecast discussions ----
function discussions(office) {
  const out = [];
  for (const f of fs.readdirSync(path.join(RAW, 'afd')).filter(f => f.startsWith(`AFD${office}-`)).sort()) {
    const src = source('afd/' + f);
    for (const raw of fs.readFileSync(path.join(RAW, 'afd', f), 'latin1').split('\x01')) {
      const text = raw.replace(/\r/g, ''), wmo = /\n[A-Z]{4}\d\d K[A-Z]{3} (\d{2})(\d{2})(\d{2})\n/.exec(text), when = /\n(\d{3,4} [AP]M [A-Z]{3} \w{3} (\w{3}) (\d{1,2}) (\d{4}))\n/.exec(text);
      if (!wmo || !when) continue;
      const months = {Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5, Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11};
      let issued = Date.UTC(+when[4], months[when[2]], +wmo[1], +wmo[2], +wmo[3]);
      if (+wmo[1] - +when[3] > 20) issued = Date.UTC(+when[4], months[when[2]] - 1, +wmo[1], +wmo[2], +wmo[3]);
      if (+when[3] - +wmo[1] > 20) issued = Date.UTC(+when[4], months[when[2]] + 1, +wmo[1], +wmo[2], +wmo[3]);
      // Sections a reader of the point forecast wants: key messages, synopsis, discussion, short and long term.
      const sections = {}, re = /\n\.([A-Z][A-Z /]+?)\.\.\.([\s\S]*?)(?=\n&&|\n\.[A-Z][A-Z /]+?\.\.\.|\n\$\$)/g;
      for (let m; (m = re.exec(text));) sections[m[1].trim()] = scrub(m[2]).replace(/[ \t]+\n/g, '\n').trim();
      const pick = names => names.map(n => Object.keys(sections).find(k => k.startsWith(n))).filter(Boolean);
      const main = pick(['KEY MESSAGES', 'SYNOPSIS', 'DISCUSSION', 'SHORT TERM', 'NEAR TERM']).map(k => `.${k}...\n${sections[k]}`).join('\n\n');
      const outlook = pick(['LONG TERM', 'EXTENDED']).map(k => sections[k]).join('\n\n');
      if (!main) continue;
      // Gustline products hold at most 5,000 characters: a long discussion ends at its last whole paragraph.
      const fit = (t, n) => (t.length <= n ? t : t.slice(0, t.lastIndexOf('\n\n', n - 40) > n / 2 ? t.lastIndexOf('\n\n', n - 40) : n - 40).trim() + '\n\n(continued in the office\'s full discussion)');
      out.push({issued, discussion: fit(main, 4950), outlook: outlook ? fit(outlook, 4950) : null, header: when[1], src});
    }
  }
  return out.sort((a, b) => a.issued - b.issued);
}

// ---- Watches, warnings and advisories ----
// VTEC phenomenon.significance → Gustline event, display name and CAP severity.
const EVENTS = {
  'FA.A': ['flood_watch', 'moderate'], 'FA.W': ['flood_warning', 'severe'], 'FF.W': ['flash_flood_warning', 'severe'], 'FA.Y': ['flood_advisory', 'minor'], 'FL.A': ['flood_watch', 'moderate'], 'FL.W': ['flood_warning', 'severe'], 'FL.Y': ['flood_advisory', 'minor'], 'FF.A': ['flood_watch', 'moderate'],
  'SV.A': ['severe_thunderstorm_watch', 'moderate'], 'SV.W': ['severe_thunderstorm_warning', 'severe'], 'TO.A': ['tornado_watch', 'severe'], 'TO.W': ['tornado_warning', 'extreme'],
  'HT.Y': ['heat_advisory', 'moderate'], 'EH.W': ['excessive_heat_warning', 'severe'], 'XH.W': ['extreme_heat_warning', 'severe'], 'XH.A': ['extreme_heat_watch', 'moderate'], 'EH.A': ['extreme_heat_watch', 'moderate'],
  'WI.Y': ['wind_advisory', 'minor'], 'HW.W': ['high_wind_warning', 'severe'], 'HW.A': ['high_wind_watch', 'moderate'], 'LW.Y': ['lake_wind_advisory', 'minor'], 'DU.Y': ['blowing_dust_advisory', 'moderate'], 'DS.W': ['dust_storm_warning', 'severe'],
  'WS.W': ['winter_storm_warning', 'severe'], 'WS.A': ['winter_storm_watch', 'moderate'], 'WW.Y': ['winter_weather_advisory', 'moderate'], 'BZ.W': ['blizzard_warning', 'extreme'], 'IS.W': ['ice_storm_warning', 'severe'],
  'CW.Y': ['cold_weather_advisory', 'moderate'], 'EC.W': ['extreme_cold_warning', 'severe'], 'EC.A': ['extreme_cold_watch', 'moderate'], 'WC.Y': ['cold_weather_advisory', 'moderate'], 'WC.W': ['extreme_cold_warning', 'severe'], 'WC.A': ['extreme_cold_watch', 'moderate'],
  'FZ.W': ['freeze_warning', 'moderate'], 'FZ.A': ['freeze_watch', 'moderate'], 'FR.Y': ['frost_advisory', 'minor'],
  'FW.W': ['red_flag_warning', 'moderate'], 'FW.A': ['fire_weather_watch', 'moderate'], 'FG.Y': ['dense_fog_advisory', 'minor'], 'SM.Y': ['dense_smoke_advisory', 'minor'], 'BH.S': ['beach_hazards_statement', 'minor'],
  'RP.S': ['rip_current_statement', 'moderate'], 'AQ.Y': ['air_quality_alert', 'moderate']
};
const MON = {JAN: 0, FEB: 1, MAR: 2, APR: 3, MAY: 4, JUN: 5, JUL: 6, AUG: 7, SEP: 8, OCT: 9, NOV: 10, DEC: 11};
const vtecTime = s => (s === '000000T0000Z' ? null : Date.UTC(2000 + +s.slice(0, 2), +s.slice(2, 4) - 1, +s.slice(4, 6), +s.slice(7, 9), +s.slice(9, 11)));
// The UGC codes a segment header lists ("NMZ403-407>411-414>417-TXZ418>420-211830-").
function ugcList(header) {
  const out = new Set();
  let state = '';
  for (const part of header.replace(/\s/g, '').split('-')) {
    const m = /^([A-Z]{2}[ZC])?(\d{3})(?:>(\d{3}))?$/.exec(part);
    if (!m) continue;
    if (m[1]) state = m[1];
    for (let n = +m[2]; n <= +(m[3] || m[2]); n++) out.add(state + String(n).padStart(3, '0'));
  }
  return out;
}
// Official texts keep their words; links, phone numbers and sentences pointing to the product sites are removed.
const scrub = s => (s || '').replace(/(?:https?:\/\/|www\.)\S+/gi, '').replace(/[^.\n]*\b(?:weather|airnow)\s*\.\s*gov\b[^.\n]*\.?/gi, '')
  .replace(/(?<!\d)(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}(?!\d)/g, '').replace(/\b[\w.-]+\.(?:gov|com|org|net)\/\S*/gi, '');
const tidy = s => scrub(s).replace(/\s*\n\s*/g, ' ').replace(/\s+/g, ' ').trim();
function headlineOf(segment) {
  const m = /\n\.\.\.([^\n]+(?:\n(?!\n)[^\n]+)*?)\.\.\.\s*\n/.exec(segment);
  return m ? tidy(m[1]) : null;
}
// The first sentences of a text, up to about `n` characters, ending at a sentence.
const sentences = (t, n) => { if (!t || t.length <= n) return t; const cut = t.slice(0, n), end = cut.lastIndexOf('. '); return end > n / 3 ? cut.slice(0, end + 1) : cut.replace(/\s+\S*$/, '') + '…'; };
function instructionOf(segment) {
  const m = /PRECAUTIONARY\/PREPAREDNESS ACTIONS\.\.\.\s*\n([\s\S]*?)(?:\n&&|\n\$\$)/.exec(segment);
  if (m) return sentences(tidy(m[1]), 320);
  const w = /\* WHAT\.\.\.([\s\S]*?)(?=\n\n|\n\*)/.exec(segment);
  return w ? sentences(tidy(w[1]), 320) : null;
}
function vtecAlerts(area) {
  const out = [], dir = path.join(RAW, 'vtec', 'events');
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.json')).sort()) {
    let ev;
    try { ev = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); } catch { continue; }
    const key = `${ev.phenomena}.${ev.significance}`;
    if (!ev.event_exists || !EVENTS[key]) continue;
    const src = source('vtec/events/' + f), products = [ev.report, ...(ev.svs || [])].filter(p => p && typeof p.text === 'string').map(p => p.text);
    const versions = [];
    for (const text of products) {
      const wmo = /\n[A-Z]{4}\d\d K[A-Z]{3} (\d{6})\n/.exec(text);
      const segments = text.split(/\n\$\$/);
      for (const seg of segments) {
        const header = /\n((?:[A-Z]{2}[ZC]\d{3}[->\d\sA-Z]*?)-\d{6}-)\n/.exec(seg);
        if (!header || ![].concat(area.ugc).some(u => ugcList(header[1]).has(u))) continue;
        const vt = new RegExp(`/O\\.([A-Z]{3})\\.K${ev.wfo}\\.${ev.phenomena}\\.${ev.significance}\\.${String(ev.etn).padStart(4, '0')}\\.(\\d{6}T\\d{4}Z)-(\\d{6}T\\d{4}Z)/`).exec(seg);
        if (!vt) continue;
        const issuedLine = /\n(\d{3,4}) ([AP]M) ([A-Z]{3}) \w{3} (\w{3}) (\d{1,2}) (\d{4})\n/.exec(seg) || /\n(\d{3,4}) ([AP]M) ([A-Z]{3}) \w{3} (\w{3}) (\d{1,2}) (\d{4})\n/.exec(text);
        if (!issuedLine || !wmo) continue;
        const day = +wmo[1].slice(0, 2), hh = +wmo[1].slice(2, 4), mm = +wmo[1].slice(4, 6), mon = MON[issuedLine[4].toUpperCase()];
        let issued = Date.UTC(+issuedLine[6], mon, day, hh, mm);
        if (day - +issuedLine[5] > 20) issued = Date.UTC(+issuedLine[6], mon - 1, day, hh, mm);
        if (+issuedLine[5] - day > 20) issued = Date.UTC(+issuedLine[6], mon + 1, day, hh, mm);
        versions.push({action: vt[1], issued, begin: vtecTime(vt[2]), end: vtecTime(vt[3]), headline: headlineOf(seg), instruction: instructionOf(seg)});
      }
    }
    versions.sort((a, b) => a.issued - b.issued);
    const kept = versions.filter((v, i) => v.action !== 'EXP' && v.action !== 'ROU' && !(i > 0 && v.issued === versions[i - 1].issued));
    if (!kept.length || kept[0].issued < START) continue;
    const first = kept.findIndex(v => ['NEW', 'EXA', 'EXB'].includes(v.action));
    const chain = kept.slice(first < 0 ? 0 : first);
    const ended0 = chain.findIndex(v => ['CAN', 'UPG'].includes(v.action));
    // A continuation (CON) that changes nothing (same times) restates the alert; only products that change it are kept.
    const changing = (ended0 >= 0 ? chain.slice(0, ended0 + 1) : chain).filter((v, i, all) => {
      if (i === 0 || v.action !== 'CON') return true;
      const prev = all.slice(0, i).reverse().find(x => x.action !== 'CON') || all[0];
      return v.begin !== prev.begin || v.end !== prev.end;
    });
    chain.splice(0, chain.length, ...changing);
    const ended = chain.findIndex(v => ['CAN', 'UPG'].includes(v.action));
    out.push({alert_id: `al-${ev.wfo.toLowerCase()}-${ev.year}-${ev.phenomena.toLowerCase()}${ev.significance.toLowerCase()}-${ev.etn}`, wfo: ev.wfo, event: EVENTS[key][0], severity: EVENTS[key][1],
      significance: ev.significance, versions: ended >= 0 ? chain.slice(0, ended + 1) : chain, src});
  }
  return out;
}
// Air Quality Alert messages: each day's message for the zone; consecutive days form one alert with updates.
function aqaAlerts(area) {
  if (!area.aqa) return [];
  const file = `aqa/${area.aqa}.txt`, src = source(file), msgs = [];
  for (const raw of fs.readFileSync(path.join(RAW, file), 'latin1').split('\x01')) {
    const text = raw.replace(/\r/g, ''), wmo = /\n[A-Z]{4}\d\d K[A-Z]{3} (\d{6})\n/.exec(text), when = /\n(\d{3,4}) ([AP]M) ([A-Z]{3}) \w{3} (\w{3}) (\d{1,2}) (\d{4})\n/.exec(text);
    if (!wmo || !when) continue;
    for (const seg of text.split(/\n\$\$/)) {
      const header = /\n((?:[A-Z]{2}[ZC]\d{3}[->\d\sA-Z]*?)-\d{6}-)\n/.exec(seg);
      if (!header || ![].concat(area.ugc).some(u => ugcList(header[1]).has(u))) continue;
      const day = +wmo[1].slice(0, 2), mon = MON[when[4].toUpperCase()];
      let issued = Date.UTC(+when[6], mon, day, +wmo[1].slice(2, 4), +wmo[1].slice(4, 6));
      if (+when[5] - day > 20) issued = Date.UTC(+when[6], mon + 1, day, +wmo[1].slice(2, 4), +wmo[1].slice(4, 6));
      if (day - +when[5] > 20) issued = Date.UTC(+when[6], mon - 1, day, +wmo[1].slice(2, 4), +wmo[1].slice(4, 6));
      const headline = headlineOf(seg) || 'Air Quality Alert';
      const body = sentences(tidy((seg.split(headline.split(' ')[0]).slice(-1)[0] || '').split('\n\n').slice(1, 3).join(' ')), 320);
      const until = /UNTIL (MIDNIGHT|NOON|\d{1,2}(?::\d\d)? ?[AP]M) ([A-Z]{3})(?: (TONIGHT|TOMORROW|[A-Z]+DAY))?/i.exec(headline);
      // The alert lasts to the time its headline names (midnight local of the message's day by default).
      const localMid = Date.parse(render(issued, area.tz).slice(0, 10) + 'T00:00:00' + render(issued, area.tz).slice(19)) + DAY;
      const expires = until && /TOMORROW|[A-Z]+DAY/i.test(until[3] || '') && !/TONIGHT/i.test(until[3] || '') ? localMid + DAY : localMid;
      msgs.push({issued, expires, headline, instruction: body, src});
    }
  }
  msgs.sort((a, b) => a.issued - b.issued);
  const out = [];
  for (const m of msgs) {
    const cur = out[out.length - 1], last = cur && cur.versions[cur.versions.length - 1];
    if (cur && m.issued - last.end <= 12 * H) cur.versions.push({action: 'EXT', issued: m.issued, begin: cur.versions[0].begin, end: m.expires, headline: m.headline, instruction: m.instruction});
    else out.push({alert_id: `aq-${area.aqa.slice(3).toLowerCase()}-${new Date(m.issued).toISOString().slice(0, 10).replace(/-/g, '')}`, wfo: area.aqa.slice(3), event: 'air_quality_alert', severity: 'moderate', significance: 'Y',
      versions: [{action: 'NEW', issued: m.issued, begin: m.issued, end: m.expires, headline: m.headline, instruction: m.instruction}], src: m.src});
  }
  return out;
}

// ---- Per pack ----
function extract(name, pack) {
  const clock = Date.parse(pack.clock), end = Date.parse(pack.end), out = {pack: name, clock: pack.clock, end: pack.end, collected: COLLECTED, areas: {}};
  for (const key of pack.areas) {
    const area = AREAS[key], all = asos(area), lat = all.lat, lon = all.lon;
    // Observations: the routine report nearest 3 pm local each day of the history, every report from four days
    // before the clock to the end of the scenario week.
    const daily = new Map();
    for (const o of all) {
      if (o.at < START || o.at > end) continue;
      const hr = localHour(o.at, area.tz), date = localDate(o.at, area.tz), score = Math.abs(hr + new Date(o.at).getUTCMinutes() / 60 - 15);
      if (score > 1.2) continue;
      if (!daily.has(date) || score < daily.get(date).score) daily.set(date, {...o, score});
    }
    const recent = all.filter(o => o.at > clock - 4 * DAY && o.at <= end);
    const obs = [...new Map([...daily.values()].filter(o => o.at <= clock - 4 * DAY).map(o => [o.at, o])).values(), ...recent].sort((a, b) => a.at - b.at)
      .map(({score, ...o}) => ({...o, observed_at: render(o.at, area.tz)}));
    // Air readings: 21 UTC each day (2 pm Pacific, 3 pm Mountain, 4 pm Central), every hour of the scenario week.
    let air = [], airDays = [];
    if (area.monitor) {
      const hours = [];
      for (let t = Date.parse('2025-01-01T21:00:00Z'); t <= end; t += DAY) if (t <= clock - 4 * DAY) hours.push(t);
      for (let t = Math.ceil((clock - 4 * DAY) / H) * H; t <= end; t += H) hours.push(t);
      air = airHourly(area.monitor, hours).map(a => ({...a, observed_at: render(a.at, area.tz)}));
      airDays = [...airDaily(area.monitor).values()].filter(d => Date.parse(d.date + 'T12:00:00Z') <= end + DAY);
    }
    // Forecasts: every 00/12 UTC run from three days before the clock to the end; the 12 UTC run each day of the
    // 30 days before that (what past rules read).
    const forecasts = [];
    // The Regional Weather Office's guidance is NAM MOS until the NAM was retired (last run 2026-11-03), then NBS.
    const nam = [...mosRuns(area, 'NAM').values()], lastNam = Math.max(0, ...nam.filter(r => r.rows.length).map(runTime));
    const sets = [['gustline', [...mosRuns(area, 'GFS').values()]], ['regional_office', [...nam, ...[...mosRuns(area, 'NBS').values()].filter(r => r.rows.length && runTime(r) > lastNam)]]];
    for (const [provider, runs] of sets) {
      for (const run of runs) {
        if (!run.rows.length) continue;
        const t = runTime(run), hh = new Date(t).getUTCHours();
        const near = t >= clock - 3 * DAY - 4 * H && t + 4 * H <= end && (hh === 0 || hh === 12);
        const past = t >= clock - 33 * DAY && t < clock - 3 * DAY && hh === 12;
        if (!near && !past) continue;
        const iss = issuanceFrom(run, area, provider, lat, lon);
        if (iss) iss.model = run.model;
        if (iss && Date.parse(iss.issued_at) <= end) forecasts.push({...iss, daily: dailyOf(iss, area)});
      }
    }
    // Discussions: the office's latest discussion before each Regional Weather Office issuance.
    const afds = discussions(area.afd);
    for (const f of forecasts) {
      if (f.provider !== 'regional_office') continue;
      const d = afds.filter(a => a.issued <= Date.parse(f.issued_at)).pop();
      if (d && Date.parse(f.issued_at) - d.issued < 30 * H) f.afd = {issued: render(d.issued, area.tz), header: d.header, discussion: d.discussion, outlook: d.outlook, src: d.src};
    }
    const alerts = [...vtecAlerts(area), ...aqaAlerts(area)].filter(a => a.versions[0].issued <= end).map(a => ({...a,
      versions: a.versions.filter(v => v.issued <= end).map(v => ({...v, issued_at: render(v.issued, area.tz), onset: render(v.begin ?? v.issued, area.tz), expires: render(v.end ?? v.issued + 6 * H, area.tz)}))}));
    // Hourly forecast values column by column (history.cjs expands them): 72 rows of 14 fields each otherwise.
    for (const f of forecasts) {
      const cols = Object.keys(f.hourly[0]).filter(k => k !== 'start');
      f.hourly = {start: f.hourly[0].start, hours: f.hourly.length, ...Object.fromEntries(cols.map(c => [c, f.hourly.map(x => x[c])]))};
    }
    out.areas[key] = {...area, observations: obs, air, air_days: airDays, forecasts, alerts};
    console.log(`${name}/${key}: ${obs.length} observations, ${air.length} air readings, ${airDays.length} air days, ${forecasts.length} forecasts (${forecasts.filter(f => f.afd).length} with a discussion), ${alerts.length} alerts`);
  }
  return out;
}

// Every record collected, one JSON line each, for the env-real-data collection statistics (collect_stats.py).
function writeParsed() {
  const out = fs.openSync(path.join(RAW, 'parsed.jsonl'), 'w'), line = x => fs.writeSync(out, JSON.stringify({collected_at: COLLECTED, ...x}) + '\n');
  const stations = new Set(Object.values(AREAS).map(a => a.asos)), mosSt = new Set(Object.values(AREAS).map(a => a.mos)), monitors = new Set(Object.values(AREAS).map(a => a.monitor).filter(Boolean));
  for (const st of stations) {
    const page = `asos/${st}.csv`;
    for (const l of fs.readFileSync(path.join(RAW, page), 'utf8').trim().split('\n').slice(1)) line({kind: 'observations', source_id: 'nws-asos', page, date: l.split(',')[1].replace(' ', 'T') + ':00Z', fields: {station: 'K' + st}});
  }
  for (const f of fs.readdirSync(path.join(RAW, 'mos')).sort()) {
    const [st, model] = f.split('-');
    if (!mosSt.has(st)) continue;
    const runs = new Set(fs.readFileSync(path.join(RAW, 'mos', f), 'utf8').trim().split('\n').slice(1).map(l => l.split(',')[0]).filter(Boolean));
    for (const r of runs) line({kind: 'issuances', source_id: model === 'GFS' ? 'nws-mos-gfs' : model === 'NBS' ? 'nws-nbm' : 'nws-mos-nam', page: 'mos/' + f, date: r.length > 10 ? r.replace(' ', 'T') + 'Z' : r, fields: {station: st}});
  }
  for (const f of fs.readdirSync(path.join(RAW, 'airnow-hourly')).sort()) {
    const page = 'airnow-hourly/' + f, rows = fs.readFileSync(path.join(RAW, page), 'latin1').split('\n');
    const m = /(\d{4})(\d{2})(\d{2})(\d{2})/.exec(f);
    for (const mon of monitors) if (rows.some(r => r.includes('|' + mon + '|'))) line({kind: 'air_observations', source_id: 'epa-airnow-hourly', page, date: `${m[1]}-${m[2]}-${m[3]}T${m[4]}:00:00Z`, fields: {aqsid: mon}});
  }
  for (const f of fs.readdirSync(path.join(RAW, 'airnow-daily')).sort()) {
    const page = 'airnow-daily/' + f, text = fs.readFileSync(path.join(RAW, page), 'latin1'), m = /(\d{4})(\d{2})(\d{2})/.exec(f);
    for (const mon of monitors) if (text.includes('|' + mon + '|')) line({kind: 'air_issuances', source_id: 'epa-airnow-daily', page, date: `${m[1]}-${m[2]}-${m[3]}`, fields: {aqsid: mon}});
  }
  for (const f of fs.readdirSync(path.join(RAW, 'vtec', 'events')).filter(f => f.endsWith('.json')).sort()) {
    let ev;
    try { ev = JSON.parse(fs.readFileSync(path.join(RAW, 'vtec', 'events', f), 'utf8')); } catch { continue; }
    if (ev.event_exists) line({kind: 'alerts', source_id: 'nws-vtec', page: 'vtec/events/' + f, date: ev.utc_issue, fields: {office: 'K' + ev.wfo}});
  }
  for (const f of fs.readdirSync(path.join(RAW, 'aqa')).sort()) {
    for (const raw of fs.readFileSync(path.join(RAW, 'aqa', f), 'latin1').split('\x01')) if (/Air Quality Alert/.test(raw)) line({kind: 'alerts', source_id: 'nws-aqa', page: 'aqa/' + f, date: null, fields: {office: 'K' + f.slice(3, 6)}});
  }
  fs.closeSync(out);
}

if (require.main === module && process.argv[2] === '--parsed') { writeParsed(); process.exit(0); }
if (require.main === module) {
  fs.mkdirSync(OUT, {recursive: true});
  const only = process.argv[2];
  for (const [name, pack] of Object.entries(PACKS)) {
    if (only && only !== name) continue;
    const data = extract(name, pack);
    // Times as numbers are only for this script; the file keeps the App's time strings.
    // Each record names its raw file; the file's SHA-256 is listed once, under `sources`.
    data.sources = Object.fromEntries([...hashes].sort());
    const json = JSON.stringify(data, (k, v) => (['at', 'issued', 'begin', 'end', 'run_at'].includes(k) && typeof v === 'number' ? undefined
      : k === 'src' && v && typeof v === 'object' ? v.file : v));
    hashes.clear();
    fs.writeFileSync(path.join(OUT, name + '.json'), json + '\n');
    console.log(`${name}: ${(json.length / 1024).toFixed(0)} KB`);
  }
}
module.exports = {AREAS, PACKS, EVENTS};
