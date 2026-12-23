'use strict';
// Real source data for the delivered seeds: reads the raw files collected by scripts/real-collect.cjs (kept on the
// contributor's machine, outside the repository) and writes data/real/<seed>.json, the records each seed uses, in
// Gustline's own shapes, each naming its source file (whose SHA-256 is listed once, under `sources`).
//
//   GUSTLINE_RAW=/path/to/raw node scripts/real-extract.cjs [seed]     node scripts/real-extract.cjs --parsed
//
// What a record holds is what its source gave, converted to metric units:
//   asos2/<STN>.csv, metar/<STN>.csv   NWS/FAA ASOS reports (IEM archive): the reported values, present weather and sky
//                                      codes, pressure; 6-hour extremes and 3/6-hour precipitation from the METAR remarks.
//                                      No gust when none was reported; humidity and feels-like are not stored (Gustline
//                                      computes them on read with the NWS formulas, as weather.gov does).
//   pfm/PFM<WFO>-*.txt                 the NWS office's Point Forecast Matrices: its own 3- and 6-hourly forecast
//   zfp/ZFP<WFO>-*.txt                 the office's Zone Forecast Product: its worded forecast for each zone
//   afd/AFD<WFO>-*.txt                 the office's Area Forecast Discussion, whole, as issued
//   mos/<KSTN>-GFS-*.csv               NWS GFS MOS guidance: the "Gustline model", 3-hourly values as printed
//   vtec/events/*.json, aqa/AQA*.txt   NWS watches, warnings and advisories (every product of each event) and Air
//                                      Quality Alert messages, their text as issued
// Station, office and zone names are the sources' own (NWS zone names as published).
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const {pfmIssues, zfpIssues} = require('./real-office.cjs');
const RAW = process.env.GUSTLINE_RAW || path.join(process.env.HOME || '', 'PALE-raw/gustline');
const OUT = path.join(__dirname, '..', 'data', 'real');
const COLLECTED = '2026-12-14';

// One real area per Gustline zone. `ugc` lists the NWS zone codes (NWS Sacramento renumbered its zones on 2026-04-16).
const AREAS = {
  davis: {tz: 'America/Los_Angeles', asos: 'EDU', station_name: 'University Airport', mos: 'KEDU', office: 'STO', office_name: 'National Weather Service Sacramento CA',
    pfm: 'Sacramento Intl-Sacramento CA', ugc: ['CAZ017', 'CAZ153'], aqa: null},
  sacramento: {tz: 'America/Los_Angeles', asos: 'SAC', station_name: 'Sacramento Executive Airport', mos: 'KSAC', office: 'STO', office_name: 'National Weather Service Sacramento CA',
    pfm: 'Sacramento Exec-Sacramento CA', ugc: ['CAZ017', 'CAZ154'], aqa: null},
  holloman: {tz: 'America/Denver', asos: 'HMN', station_name: 'Holloman Air Force Base', mos: 'KHMN', office: 'EPZ', office_name: 'National Weather Service El Paso Tx/Santa Teresa NM',
    pfm: 'White Sands Headquarters-Dona Ana NM', ugc: ['NMZ427'], aqa: null},
  austin: {tz: 'America/Chicago', asos: 'ATT', station_name: 'Austin City Austin Camp Mabry', mos: 'KAUS', office: 'EWX', office_name: 'National Weather Service Austin/San Antonio TX',
    pfm: 'Austin Camp Mabry-Travis TX', ugc: ['TXZ192'], aqa: null},
  dunes_in: {tz: 'America/Chicago', asos: 'GYY', station_name: 'Gary Regional Airport', mos: 'KGYY', office: 'LOT', office_name: 'National Weather Service Chicago IL',
    pfm: 'Valparaiso-Porter IN', ugc: ['INZ002'], aqa: 'AQALOT'},
  harrington: {tz: 'America/Chicago', asos: 'SBM', station_name: 'Sheboygan County Memorial Airport', mos: 'KSBM', office: 'MKX', office_name: 'National Weather Service Milwaukee/Sullivan WI',
    pfm: 'Sheboygan-Sheboygan WI', ugc: ['WIZ060'], aqa: 'AQAMKX'},
  chicago: {tz: 'America/Chicago', asos: 'MDW', station_name: 'Chicago, Chicago Midway Airport', mos: 'KMDW', office: 'LOT', office_name: 'National Weather Service Chicago IL',
    pfm: 'Chicago Midway Airport-Cook IL', ugc: ['ILZ104'], aqa: 'AQALOT'}
};
// The delivered seeds: their areas, clock and (for the packs) the end of the scenario week. History runs from 2025-01-01.
// `default` is the App's default seed, valid at the shared registry's initial time; it carries no scenario week.
const PACKS = {
  default: {areas: ['davis', 'sacramento', 'holloman', 'chicago'], clock: '2026-11-18T09:00:00-08:00', end: '2026-11-18T09:00:00-08:00', example_hours: 6},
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
const fToC = f => (f == null ? null : r1((f - 32) * 5 / 9)), ktToKph = k => (k == null ? null : r1(k * 1.852)), mphToKph = m => (m == null ? null : r1(m * 1.609344));
function render(ms, tz) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', {timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit'}).formatToParts(new Date(ms)).map(x => [x.type, x.value]));
  const local = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second), off = Math.round((local - Math.floor(ms / 1000) * 1000) / 60000);
  const a = Math.abs(off);
  return `${p.year}-${p.month}-${p.day}T${String(+p.hour % 24).padStart(2, '0')}:${p.minute}:${p.second}${off < 0 ? '-' : '+'}${String(Math.floor(a / 60)).padStart(2, '0')}:${String(a % 60).padStart(2, '0')}`;
}
const localDate = (ms, tz) => render(ms, tz).slice(0, 10), localHour = (ms, tz) => +render(ms, tz).slice(11, 13);
const files = (dir, prefix) => (fs.existsSync(path.join(RAW, dir)) ? fs.readdirSync(path.join(RAW, dir)).filter(f => f.startsWith(prefix)).sort().map(f => path.join(RAW, dir, f)) : []);
const rel = abs => path.relative(RAW, abs);
// Official texts are kept as issued.

// ---- ASOS reports, with the METAR remarks ----
// METAR remark groups: 1snTTT / 2snTTT the 6-hour maximum / minimum (tenths °C), 6RRRR the 3- or 6-hour precipitation
// (hundredths of an inch; 3-hour at 03/09/15/21 UTC, 6-hour at 00/06/12/18 UTC).
function remarks(metar, at) {
  const out = {}, rmk = (metar || '').split(' RMK ')[1];
  if (!rmk) return out;
  const t = s => (s[0] === '1' ? -1 : 1) * +s.slice(1) / 10;
  for (const g of rmk.split(/\s+/)) {
    let m;
    if ((m = /^1([01]\d{3})$/.exec(g))) out.max_temp_6h_c = t(m[1]);
    else if ((m = /^2([01]\d{3})$/.exec(g))) out.min_temp_6h_c = t(m[1]);
    else if ((m = /^6(\d{4})$/.exec(g))) out[new Date(at).getUTCHours() % 6 === 0 ? 'precip_6h_mm' : 'precip_3h_mm'] = r1(+m[1] / 100 * 25.4);
  }
  return out;
}
function asos(area) {
  const file = `asos2/${area.asos}.csv`, src = source(file), lines = fs.readFileSync(path.join(RAW, file), 'utf8').trim().split('\n'), head = lines[0].split(',');
  const col = name => head.indexOf(name), out = [];
  const first = lines[1].split(','); out.lat = +first[col('lat')]; out.lon = +first[col('lon')];
  const metarFile = `metar/${area.asos}.csv`, metars = new Map();
  if (fs.existsSync(path.join(RAW, metarFile))) {
    source(metarFile);
    for (const l of fs.readFileSync(path.join(RAW, metarFile), 'utf8').trim().split('\n').slice(1)) { const i = l.indexOf(','), j = l.indexOf(',', i + 1); metars.set(l.slice(i + 1, j), l.slice(j + 1)); }
  }
  for (const line of lines.slice(1)) {
    const c = line.split(','), valid = c[col('valid')], at = Date.parse(valid.replace(' ', 'T') + ':00Z');
    const t = fToC(num(c[col('tmpf')]));
    if (t == null) continue;
    const sky = [1, 2, 3, 4].map(k => [c[col('skyc' + k)], num(c[col('skyl' + k)])]).filter(([cov]) => cov)
      .map(([cov, h]) => (['CLR', 'SKC'].includes(cov) ? cov : cov + (h == null ? '' : String(Math.round(h / 100)).padStart(3, '0')))).join(' ');
    const p01 = c[col('p01i')], gust = ktToKph(num(c[col('gust')]));
    const o = {at, temp_c: t, dew_point_c: fToC(num(c[col('dwpf')])), wind_dir_deg: num(c[col('drct')]), wind_kph: ktToKph(num(c[col('sknt')])),
      ...(gust != null ? {gust_kph: gust} : {}), visibility_km: num(c[col('vsby')]) == null ? null : r1(num(c[col('vsby')]) * 1.609344),
      precip_mm: p01 === 'T' ? 0 : num(p01) == null ? null : r1(num(p01) * 25.4), altimeter_inhg: num(c[col('alti')]), sea_level_hpa: num(c[col('mslp')]),
      sky: sky || null, weather: (c[col('wxcodes')] || '').trim() || null, ...remarks(metars.get(valid), at), src: metars.has(valid) ? {file: `${file}+${metarFile}`} : src};
    out.push(o);
  }
  return out;
}

// ---- The model: GFS MOS, its 3-hourly values as printed (categories at the middle of their range) ----
const MOS_CLOUD = {CL: 3, FW: 19, SC: 50, BK: 82, OV: 97};
const MOS_VIS_KM = {1: 0.4, 2: 1.2, 3: 2.4, 4: 4, 5: 6.4, 6: 9.7, 7: 16};
function mosRuns(area) {
  const runs = new Map();
  for (const f of files('mos', `${area.mos}-GFS-`)) {
    const lines = fs.readFileSync(f, 'utf8').trim().split('\n'), head = lines[0].split(','), src = source(rel(f)), col = n => head.indexOf(n);
    for (const line of lines.slice(1)) {
      const c = line.split(','), run = c[col('runtime')], ft = Date.parse(c[col('ftime')].replace(' ', 'T') + 'Z');
      if (!run || isNaN(ft)) continue;
      if (!runs.has(run)) runs.set(run, {run, rows: [], src});
      runs.get(run).rows.push({ft, tmp: num(c[col('tmp')]), dpt: num(c[col('dpt')]), cld: MOS_CLOUD[(c[col('cld')] || '').trim()] ?? null,
        wdr: num(c[col('wdr')]), wsp: num(c[col('wsp')]), p06: num(c[col('p06')]), p12: num(c[col('p12')]), t06: num((c[col('t06')] || '').split('/')[0]), vis: num(c[col('vis')])});
    }
  }
  return [...runs.values()];
}
const runTime = run => Date.parse(run.run.replace(' ', 'T') + (run.run.length <= 16 ? ':00Z' : 'Z'));
function modelIssuance(run, area) {
  const rows = run.rows.filter(r => r.tmp != null).sort((a, b) => a.ft - b.ft).filter(r => r.ft - run.rows[0].ft <= 72 * H);
  if (rows.length < 4) return null;
  const t0 = runTime(run), pop = r => r.p06 ?? r.p12;
  const hourly = rows.map(r => ({start: render(r.ft, area.tz), temp_c: fToC(r.tmp), dew_point_c: r.dpt == null ? null : Math.min(fToC(r.dpt), fToC(r.tmp)),
    wind_dir_deg: r.wdr, wind_kph: ktToKph(r.wsp), cloud_pct: r.cld, precip_prob_pct: pop(r), thunder_prob_pct: r.t06, visibility_km: MOS_VIS_KM[r.vis] ?? null}));
  return {issuance_id: `gfs-${new Date(t0).toISOString().slice(0, 10).replace(/-/g, '')}-${new Date(t0).toISOString().slice(11, 13)}z`, provider: 'gustline',
    issued_at: render(t0 + 4 * H, area.tz), publish_at: t0 + 4 * H, valid_from: hourly[0].start, valid_to: render(rows[rows.length - 1].ft + 3 * H, area.tz),
    hourly, daily: dailyFromHours(hourly, area), products: [], src: run.src, kind: 'model'};
}
// The model's daily records: each local date's highest and lowest 3-hourly value and chance of precipitation; no words.
function dailyFromHours(hourly, area) {
  const byDate = new Map();
  for (const h of hourly) { const d = h.start.slice(0, 10); if (!byDate.has(d)) byDate.set(d, []); byDate.get(d).push(h); }
  // Only dates the run covers all day (at least six of the eight 3-hourly values); a partly covered date would show a wrong high or low.
  return [...byDate].filter(([, hs]) => hs.length >= 6).slice(0, 4).map(([date, hs]) => ({date, high_c: Math.max(...hs.map(h => h.temp_c)), low_c: Math.min(...hs.map(h => h.temp_c)),
    precip_prob_pct: Math.max(0, ...hs.map(h => h.precip_prob_pct ?? 0))}));
}

// ---- The office: PFM values, ZFP words, and the AFD of the same forecast cycle ----
const WEEKDAYS = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
// Which local date and part of day a ZFP period name means, relative to the product's issue date; null when it spans several.
function periodDate(name, issued, tz) {
  const today = localDate(issued, tz), next = d => new Date(Date.parse(d + 'T12:00:00Z') + DAY).toISOString().slice(0, 10);
  // "MONDAY AND MONDAY NIGHT": one period of words for the day and the night that follows it.
  const both = /^([A-Z]+) AND \1 NIGHT$/.exec(name);
  if (both) { const one = periodDate(both[1], issued, tz); return one ? {...one, both: true} : null; }
  if (/ AND | THROUGH /.test(name)) return null;
  if (/^(TODAY|THIS MORNING|THIS AFTERNOON|REST OF TODAY)$/.test(name)) return {date: today, night: false};
  // After midnight the office says REST OF TONIGHT, OVERNIGHT or LATE TONIGHT for the night already under way; TONIGHT is
  // always the coming night of the issue date.
  if (/^(TONIGHT|THIS EVENING)$/.test(name)) return {date: today, night: true};
  if (/^(OVERNIGHT|REST OF TONIGHT|LATE TONIGHT)$/.test(name)) return {date: localHour(issued, tz) < 5 ? localDate(issued - DAY, tz) : today, night: true};
  const m = /^([A-Z]+)( NIGHT)?$/.exec(name);
  if (!m || !WEEKDAYS.includes(m[1])) return null;
  let d = today;
  for (let i = 0; i < 8; i++) { if (new Date(d + 'T12:00:00Z').getUTCDay() === WEEKDAYS.indexOf(m[1])) break; d = next(d); }
  return {date: d, night: !!m[2]};
}
function discussions(office) {
  const out = [];
  for (const f of files('afd', `AFD${office}-`)) {
    for (const raw of fs.readFileSync(f, 'latin1').split('\x01')) {
      const whole = raw.replace(/\r/g, '').replace(/\x03/g, '').replace(/[ \t]+\n/g, '\n').trim();
      const text = whole.replace(/^\d{3}\s*\n/, '');
      const issued = require('./real-office.cjs').issuedOf('\n' + text);
      if (!issued || !/Area Forecast Discussion/.test(text)) continue;
      // The whole product as issued, from its sequence number and WMO heading to the forecasters' names.
      out.push({issued, text: whole.slice(0, 120000), src: rel(f)});
    }
  }
  return out.sort((a, b) => a.issued - b.issued);
}
// The office's other text products, whole and as issued: the Fire Weather Planning Forecast and the Nearshore Marine Forecast.
function officeTexts(dir, pil, match, ugcs) {
  const out = [];
  for (const f of files(dir, pil + '-')) for (const raw of fs.readFileSync(f, 'latin1').split('\x01')) {
    const whole = raw.replace(/\r/g, '').replace(/\x03/g, '').replace(/[ \t]+\n/g, '\n').trim();
    const text = whole.replace(/^\d{3}\s*\n/, '');
    if (!match.test(text)) continue;
    const issued = require('./real-office.cjs').issuedOf('\n' + text);
    if (!issued) continue;
    // The whole product as issued (every zone), as weather.gov's product page prints it.
    out.push({issued, text: whole.slice(0, 120000), src: rel(f)});
  }
  return out.sort((a, b) => a.issued - b.issued);
}
function officeIssuances(area, ugcList) {
  if (!area.pfm) return [];
  const pfms = pfmIssues(files('pfm', `PFM${area.office}-`), area.pfm), zfps = zfpIssues(files('zfp', `ZFP${area.office}-`), area.ugc, ugcList), afds = discussions(area.office);
  const fwfs = officeTexts('fwf', 'FWF' + area.office, /Fire Weather Planning Forecast/i, area.ugc);
  const marine = ['LOT', 'MKX'].includes(area.office) ? officeTexts('marine', 'NSH' + area.office, /Nearshore Marine Forecast|Nearshore Forecast/i, null) : [];
  const out = [];
  for (const p of pfms) {
    const near = (list, before, after) => list.filter(x => x.issued >= p.issued - before && x.issued <= p.issued + after).pop() || null;
    // The discussion is the office's latest before this forecast reached readers: issued in the 24 hours before it, or
    // up to 3 hours after it in the same cycle (offices write the discussion twice a day, the matrices more often).
    const zfp = near(zfps, 2 * H, 90 * 60e3), afd = near(afds, 24 * H, 3 * H), fwf = near(fwfs, 24 * H, 3 * H), nsh = near(marine, 12 * H, H);
    // PoP 12hr stands at the end of its 12-hour period: each column of that period carries it.
    const rows = p.rows.filter(r => r.temp_f != null);
    const popAt = r => { const end = p.rows.find(x => x.at >= r.at && x.at < r.at + 12 * H && x.pop12 != null); return end ? end.pop12 : null; };
    const hourly = rows.map(r => ({start: render(r.at, area.tz), temp_c: fToC(r.temp_f), dew_point_c: r.dew_f == null ? null : Math.min(fToC(r.dew_f), fToC(r.temp_f)),
      humidity_pct: r.rh, wind_dir_deg: r.dir, wind_kph: mphToKph(r.mph), ...(r.gust_mph != null ? {gust_kph: mphToKph(r.gust_mph)} : {}),
      ...(r.chill_f != null ? {feels_like_c: fToC(r.chill_f)} : {}), cloud_pct: r.cloud, precip_prob_pct: popAt(r), ...(r.weather.length ? {weather: r.weather} : {}),
      step: r.step}));
    if (hourly.length < 4) continue;
    // Daily: the office's Max (daytime) and Min (the night after, printed the next morning), and its words for the day and night.
    const days = new Map(), day = d => { if (!days.has(d)) days.set(d, {date: d}); return days.get(d); };
    for (const r of p.rows) {
      if (r.maxmin == null) continue;
      const hr = localHour(r.at, area.tz);
      if (hr >= 12) day(localDate(r.at, area.tz)).high_c = fToC(r.maxmin); else day(localDate(r.at - DAY, area.tz)).low_c = fToC(r.maxmin);
    }
    for (const per of zfp ? zfp.periods : []) {
      const pd = periodDate(per.name, zfp.issued, area.tz);
      if (!pd) continue;
      const d = day(pd.date);
      if (pd.both) { d.day_text = per.text.slice(0, 2000); d.night_text = per.text.slice(0, 2000); }
      else d[pd.night ? 'night_text' : 'day_text'] = per.text.slice(0, 2000);
      if (!pd.night || !d.headline) d.headline = per.text.split(/\.\s/)[0].replace(/\.$/, '').slice(0, 200);
    }
    for (const r of hourly) { const d = days.get(r.start.slice(0, 10)); if (d && r.precip_prob_pct != null) d.precip_prob_pct = Math.max(d.precip_prob_pct ?? 0, r.precip_prob_pct); }
    const firstDate = hourly[0].start.slice(0, 10);
    const daily = [...days.values()].filter(d => d.date >= firstDate).sort((a, b) => (a.date < b.date ? -1 : 1)).slice(0, 7);
    const products = [];
    if (afd) products.push({kind: 'discussion', title: 'Area Forecast Discussion', issued_at: render(afd.issued, area.tz), text: afd.text});
    if (zfp) products.push({kind: 'zone_forecast', title: 'Zone Forecast Product', issued_at: render(zfp.issued, area.tz), text: zfp.text.slice(0, 29000)});
    if (fwf) products.push({kind: 'fire_weather', title: 'Fire Weather Planning Forecast', issued_at: render(fwf.issued, area.tz), text: fwf.text});
    if (nsh) products.push({kind: 'marine', title: 'Nearshore Marine Forecast', issued_at: render(nsh.issued, area.tz), text: nsh.text});
    const last = p.rows[p.rows.length - 1];
    out.push({issuance_id: `pfm-${new Date(p.issued).toISOString().slice(0, 16).replace(/[-T:]/g, '')}`, provider: 'regional_office', issuer: area.office_name,
      issued_at: render(p.issued, area.tz), publish_at: Math.max(p.issued, zfp ? zfp.issued : 0, afd ? afd.issued : 0), valid_from: hourly[0].start,
      valid_to: render(last.at + last.step * H, area.tz), hourly: hourly.map(({step, ...h}) => h), daily, products,
      src: source(rel(p.file)), zfp_src: zfp ? source(rel(zfp.file)).file : null, afd_src: afd ? source(afd.src).file : null, kind: 'office'});
  }
  return out;
}

// ---- Watches, warnings and advisories, as issued ----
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
// A product segment's parts as issued: the headline (between "..." marks), the body after it and the precautionary actions.
function parts(segment) {
  const seg = segment.replace(/[ \t]+\n/g, '\n');
  const h = /\n\.\.\.([^\n]+(?:\n(?!\n)[^\n]+)*?)\.\.\.\s*\n/.exec(seg);
  const headline = h ? h[1].replace(/\s*\n\s*/g, ' ').trim() : null;
  const after = h ? seg.slice(h.index + h[0].length) : seg;
  const actions = /\nPRECAUTIONARY\/PREPAREDNESS ACTIONS\.\.\.\s*\n([\s\S]*?)(?:\n&&|$)/.exec('\n' + after);
  const description = (actions ? after.slice(0, ('\n' + after).indexOf('\nPRECAUTIONARY/PREPAREDNESS ACTIONS...')) : after.split(/\n&&/)[0]).trim();
  return {headline, description: description.slice(0, 11000) || null, instruction: actions ? actions[1].trim().slice(0, 5900) || null : null};
}
// The product as weather.gov's watches and warnings page prints it for one zone: the product's header (the lines after
// its WMO and AWIPS lines, up to the first zone segment), the zone's segment as issued, "$$" and the forecaster's name.
const UGC_LINE = /\n((?:[A-Z]{2}[ZC]\d{3}[->\d\sA-Z]*?)-\d{6}-)\n/;
function productFor(text, seg) {
  let body = text.replace(/^\s*\d{3}\s*\n/, '');
  body = body.replace(/^[A-Z]{4}\d\d K[A-Z]{3} \d{6}[^\n]*\n/, '').replace(/^[A-Z0-9]{4,6}[ \t]*\n/, '').replace(/^\s*\n/, '');
  const first = UGC_LINE.exec('\n' + body), header = first ? body.slice(0, first.index).trim() : '';
  const h = UGC_LINE.exec(seg), segment = (h ? seg.slice(h.index + 1) : seg).replace(/[ \t]+\n/g, '\n').trim();
  const tail = text.slice(text.lastIndexOf('$$') + 2).trim(), initials = tail && tail.length <= 60 && !UGC_LINE.test('\n' + tail + '\n') ? tail : '';
  return [header, segment, '$$', initials].filter(Boolean).join('\n\n');
}
// NWS zone names as published (the zone list of every collected VTEC event).
let zoneNameMap = null;
function nameMap() {
  if (!zoneNameMap) {
    zoneNameMap = new Map();
    const dir = path.join(RAW, 'vtec', 'events');
    for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.json')).sort()) {
      try { for (const u of JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')).ugcs || []) if (u.name) zoneNameMap.set(u.ugc, u.name); } catch {}
    }
  }
  return zoneNameMap;
}
const zoneNames = area => area.ugc.map(u => ({ugc: u, name: nameMap().get(u) || null}));
// The areas a segment covers, as published: the NWS names of the zones its UGC line lists ("Carquinez Strait and Delta; ...").
function areaDesc(seg, names = new Map()) {
  const h = UGC_LINE.exec(seg);
  if (!h) return null;
  const list = [...ugcList(h[1])].map(u => names.get(u) || nameMap().get(u)).filter(Boolean);
  return list.length ? list.join('; ').slice(0, 1000) : null;
}
const officeLine = text => (/\n((?:Relayed by )?National Weather Service [^\n]+)\n/.exec(text) || [])[1] || null;
function issuedFrom(text, seg) {
  const wmo = /\n[A-Z]{4}\d\d K[A-Z]{3} (\d{6})/.exec(text);
  const line = /\n(\d{3,4}) ([AP]M) ([A-Z]{3}) \w{3} (\w{3}) (\d{1,2}) (\d{4})\n/.exec(seg) || /\n(\d{3,4}) ([AP]M) ([A-Z]{3}) \w{3} (\w{3}) (\d{1,2}) (\d{4})\n/.exec(text);
  if (!wmo || !line) return null;
  const day = +wmo[1].slice(0, 2), hh = +wmo[1].slice(2, 4), mm = +wmo[1].slice(4, 6), mon = MON[line[4].toUpperCase()];
  let t = Date.UTC(+line[6], mon, day, hh, mm);
  if (day - +line[5] > 20) t = Date.UTC(+line[6], mon - 1, day, hh, mm);
  if (+line[5] - day > 20) t = Date.UTC(+line[6], mon + 1, day, hh, mm);
  return t;
}
function vtecAlerts(area) {
  const out = [], dir = path.join(RAW, 'vtec', 'events');
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.json')).sort()) {
    let ev;
    try { ev = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); } catch { continue; }
    const key = `${ev.phenomena}.${ev.significance}`;
    if (!ev.event_exists || !EVENTS[key]) continue;
    const evNames = new Map((ev.ugcs || []).map(u => [u.ugc, u.name])), src = source('vtec/events/' + f), products = [ev.report, ...(ev.svs || [])].filter(p => p && typeof p.text === 'string').map(p => p.text.replace(/\r/g, ''));
    const versions = [];
    for (const text of products) {
      for (const seg of text.split(/\n\$\$/)) {
        const header = /\n((?:[A-Z]{2}[ZC]\d{3}[->\d\sA-Z]*?)-\d{6}-)\n/.exec(seg);
        if (!header || !area.ugc.some(u => ugcList(header[1]).has(u))) continue;
        const vt = new RegExp(`/O\\.([A-Z]{3})\\.K${ev.wfo}\\.${ev.phenomena}\\.${ev.significance}\\.${String(ev.etn).padStart(4, '0')}\\.(\\d{6}T\\d{4}Z)-(\\d{6}T\\d{4}Z)/`).exec(seg);
        const issued = issuedFrom(text, seg);
        if (!vt || !issued) continue;
        versions.push({action: vt[1], issued, begin: vtecTime(vt[2]), end: vtecTime(vt[3]), issuer: officeLine(text) || area.office_name, ...parts(seg),
          area_desc: areaDesc(seg, evNames), text: productFor(text, seg).slice(0, 30000)});
      }
    }
    versions.sort((a, b) => a.issued - b.issued);
    // Every product of the event that names the zone is a version; routine re-sends at the same minute are one.
    const kept = versions.filter((v, i) => v.action !== 'ROU' && !(i > 0 && v.issued === versions[i - 1].issued));
    if (!kept.length || kept[0].issued < START) continue;
    const first = kept.findIndex(v => ['NEW', 'EXA', 'EXB'].includes(v.action));
    const chain = kept.slice(first < 0 ? 0 : first), ended = chain.findIndex(v => ['CAN', 'UPG'].includes(v.action));
    out.push({alert_id: `al-${ev.wfo.toLowerCase()}-${ev.year}-${ev.phenomena.toLowerCase()}${ev.significance.toLowerCase()}-${ev.etn}`, event: EVENTS[key][0], severity: EVENTS[key][1],
      significance: ev.significance, versions: ended >= 0 ? chain.slice(0, ended + 1) : chain, src});
  }
  return out;
}
function aqaAlerts(area) {
  if (!area.aqa) return [];
  const file = `aqa/${area.aqa}.txt`, src = source(file), msgs = [];
  for (const raw of fs.readFileSync(path.join(RAW, file), 'latin1').split('\x01')) {
    const text = raw.replace(/\r/g, '');
    for (const seg of text.split(/\n\$\$/)) {
      const header = /\n((?:[A-Z]{2}[ZC]\d{3}[->\d\sA-Z]*?)-\d{6}-)\n/.exec(seg);
      if (!header || !area.ugc.some(u => ugcList(header[1]).has(u))) continue;
      const issued = issuedFrom(text, seg);
      if (!issued) continue;
      const p = parts(seg), headline = p.headline || 'AIR QUALITY ALERT';
      const until = /UNTIL (MIDNIGHT|NOON|\d{1,2}(?::\d\d)? ?[AP]M) ([A-Z]{3})(?: (TONIGHT|TOMORROW|[A-Z]+DAY))?/i.exec(headline);
      const localMid = Date.parse(render(issued, area.tz).slice(0, 10) + 'T00:00:00' + render(issued, area.tz).slice(19)) + DAY;
      const expires = until && /TOMORROW|[A-Z]+DAY/i.test(until[3] || '') && !/TONIGHT/i.test(until[3] || '') ? localMid + DAY : localMid;
      msgs.push({issued, expires, headline, description: p.description, instruction: p.instruction, issuer: officeLine(text) || area.office_name, src,
        area_desc: areaDesc(seg), text: productFor(text, seg).slice(0, 30000)});
    }
  }
  msgs.sort((a, b) => a.issued - b.issued);
  const out = [];
  for (const m of msgs) {
    const cur = out[out.length - 1], last = cur && cur.versions[cur.versions.length - 1], v = {issued: m.issued, end: m.expires, headline: m.headline, description: m.description, instruction: m.instruction, issuer: m.issuer, area_desc: m.area_desc, text: m.text};
    if (cur && m.issued - last.end <= 12 * H) cur.versions.push({action: 'EXT', begin: cur.versions[0].begin, ...v});
    else out.push({alert_id: `aq-${area.aqa.slice(3).toLowerCase()}-${new Date(m.issued).toISOString().slice(0, 10).replace(/-/g, '')}`, event: 'air_quality_alert', severity: 'moderate', significance: 'Y',
      versions: [{action: 'NEW', begin: m.issued, ...v}], src: m.src});
  }
  return out;
}

// ---- Per seed ----
function extract(name, pack) {
  const clock = Date.parse(pack.clock), end = Date.parse(pack.end) + (pack.example_hours || 0) * H, out = {pack: name, clock: pack.clock, end: pack.end, collected: COLLECTED, areas: {}};
  for (const key of pack.areas) {
    const area = AREAS[key], all = asos(area);
    // Reports: the routine one nearest 3 pm local each day of the history; every report (specials too) from four
    // days before the clock to the end of the scenario week.
    const daily = new Map();
    for (const o of all) {
      if (o.at < START || o.at > clock - 4 * DAY) continue;
      const date = localDate(o.at, area.tz), score = Math.abs(localHour(o.at, area.tz) + new Date(o.at).getUTCMinutes() / 60 - 15);
      if (score > 1.2) continue;
      if (!daily.has(date) || score < daily.get(date).score) daily.set(date, {...o, score});
    }
    const obs = [...daily.values(), ...all.filter(o => o.at > clock - 4 * DAY && o.at <= end)].sort((a, b) => a.at - b.at)
      .map(({score, ...o}) => ({...o, observed_at: render(o.at, area.tz)}));
    // Forecasts: every run or issuance from three days before the clock to the end; one a day (the afternoon one)
    // in the 30 days before that, which past rules read.
    const inWindow = (t, perDay) => (t >= clock - 3 * DAY && t <= end) || (t >= clock - 33 * DAY && t < clock - 3 * DAY && perDay);
    const model = mosRuns(area).filter(r => r.rows.length && inWindow(runTime(r) + 4 * H, new Date(runTime(r)).getUTCHours() === 12)).map(r => modelIssuance(r, area)).filter(Boolean);
    const office = officeIssuances(area, ugcList).filter(i => { const t = i.publish_at, hr = localHour(t, area.tz); return inWindow(t, hr >= 12 && hr < 18); });
    // One office issuance per afternoon in the past window: the first of the day's afternoon issuances.
    // Some offices reissue the point matrices every hour between forecast cycles: an issuance is kept only when it comes
    // with a new zone forecast or discussion (a new cycle or a forecaster's update).
    const cycles = new Set(), officeCycles = office.filter(i => { const k = i.products.filter(p => ['discussion', 'zone_forecast'].includes(p.kind)).map(p => p.kind + p.issued_at).join('|'); if (cycles.has(k)) return false; cycles.add(k); return true; });
    const seenDay = new Set(), officeKept = officeCycles.filter(i => { if (i.publish_at >= clock - 3 * DAY) return true; const d = localDate(i.publish_at, area.tz); if (seenDay.has(d)) return false; seenDay.add(d); return true; });
    const alerts = [...vtecAlerts(area), ...aqaAlerts(area)].filter(a => a.versions[0].issued <= end).map(a => ({...a,
      versions: a.versions.filter(v => v.issued <= end).map(v => ({...v, issued_at: render(v.issued, area.tz), onset: render(v.begin ?? v.issued, area.tz), expires: render(v.end ?? v.issued + 6 * H, area.tz)}))}));
    out.areas[key] = {...area, lat: all.lat, lon: all.lon, observations: obs, zones: zoneNames(area), forecasts: [...model, ...officeKept].map(f => ({...f, publish_at: render(f.publish_at, area.tz)})), alerts};
    console.log(`${name}/${key}: ${obs.length} observations, ${model.length} model runs, ${officeKept.length} office issuances (${officeKept.filter(f => f.products.some(p => p.kind === 'discussion')).length} with a discussion), ${alerts.length} alerts`);
  }
  return out;
}

// Every record collected, one JSON line each, for the env-real-data collection statistics (collect_stats.py).
function writeParsed() {
  const out = fs.openSync(path.join(RAW, 'parsed.jsonl'), 'w'), line = x => fs.writeSync(out, JSON.stringify({collected_at: COLLECTED, ...x}) + '\n');
  const stations = new Set(Object.values(AREAS).map(a => a.asos));
  for (const st of stations) {
    const page = `asos2/${st}.csv`;
    for (const l of fs.readFileSync(path.join(RAW, page), 'utf8').trim().split('\n').slice(1)) line({kind: 'observations', source_id: 'nws-asos', page, date: l.split(',')[1].replace(' ', 'T') + ':00Z', fields: {station: 'K' + st}});
  }
  for (const a of new Set(Object.values(AREAS).map(x => x.mos))) for (const f of files('mos', `${a}-GFS-`)) {
    for (const r of new Set(fs.readFileSync(f, 'utf8').trim().split('\n').slice(1).map(l => l.split(',')[0]).filter(Boolean))) line({kind: 'issuances', source_id: 'nws-mos-gfs', page: rel(f), date: r.replace(' ', 'T') + 'Z', fields: {station: a}});
  }
  for (const a of Object.values(AREAS).filter(x => x.pfm)) for (const p of pfmIssues(files('pfm', `PFM${a.office}-`), a.pfm)) line({kind: 'issuances', source_id: 'nws-pfm', page: rel(p.file), date: new Date(p.issued).toISOString(), fields: {station: a.mos}});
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

// Each distinct product text once per file: forecasts' products and alert versions name it by text_ref (the same
// office product comes with many issuances). scripts/real-packs.cjs puts the texts back when it reads the file.
function shareTexts(data) {
  const texts = new Map(), ref = t => { const id = crypto.createHash('sha256').update(t).digest('hex').slice(0, 20); texts.set(id, t); return id; };
  for (const area of Object.values(data.areas)) {
    for (const f of area.forecasts) for (const pr of f.products || []) if (typeof pr.text === 'string') { pr.text_ref = ref(pr.text); delete pr.text; }
    for (const a of area.alerts) for (const v of a.versions) if (typeof v.text === 'string') { v.text_ref = ref(v.text); delete v.text; }
  }
  data.texts = Object.fromEntries([...texts].sort(([a], [b]) => (a < b ? -1 : 1)));
  return data;
}
if (require.main === module && process.argv[2] === '--share-texts') {
  for (const f of fs.readdirSync(OUT).filter(f => f.endsWith('.json'))) {
    const data = JSON.parse(fs.readFileSync(path.join(OUT, f), 'utf8'));
    if (data.texts) continue;
    const {sources, ...rest} = data, out = {...shareTexts(rest), sources};
    fs.writeFileSync(path.join(OUT, f), JSON.stringify(out) + '\n');
    console.log(f, (fs.statSync(path.join(OUT, f)).size / 1048576).toFixed(1) + ' MB');
  }
  process.exit(0);
}
if (require.main === module && process.argv[2] === '--parsed') { writeParsed(); process.exit(0); }
if (require.main === module) {
  fs.mkdirSync(OUT, {recursive: true});
  const only = process.argv[2];
  for (const [name, pack] of Object.entries(PACKS)) {
    if (only && only !== name) continue;
    const data = shareTexts(extract(name, pack));
    data.sources = Object.fromEntries([...hashes].sort());
    const json = JSON.stringify(data, (k, v) => (['at', 'issued', 'begin', 'end', 'run_at'].includes(k) && typeof v === 'number' ? undefined
      : k === 'src' && v && typeof v === 'object' ? v.file : v));
    hashes.clear();
    fs.writeFileSync(path.join(OUT, name + '.json'), json + '\n');
    console.log(`${name}: ${(json.length / 1024).toFixed(0)} KB`);
  }
}
module.exports = {AREAS, PACKS, EVENTS, ugcList};
