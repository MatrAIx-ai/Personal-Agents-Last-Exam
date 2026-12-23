'use strict';
// The NWS forecast office's own forecast, as it issued it: Point Forecast Matrices (PFM: 3-hourly, then 6-hourly
// values for listed points) and the Zone Forecast Product (ZFP: the worded forecast for each zone, period by period).
// Used for Gustline's "Regional Weather Office" source. Values are read from the matrix columns as printed; nothing is
// interpolated. Products are split on the SOH character of the IEM AFOS archive files.
const fs = require('node:fs');

const MON = {Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5, Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11};
const H = 3600e3;
// The UTC instant of a product from its WMO header day/hour/minute and its local time line.
function issuedOf(text) {
  const wmo = /\n[A-Z]{4}\d\d K[A-Z]{3} (\d{2})(\d{2})(\d{2})/.exec(text), when = /\n\d{3,4} [AP]M [A-Z]{3} \w{3} (\w{3}) (\d{1,2}) (\d{4})/.exec(text);
  if (!wmo || !when) return null;
  const mon = MON[when[1][0] + when[1].slice(1).toLowerCase()], y = +when[3], d = +wmo[1];
  let t = Date.UTC(y, mon, d, +wmo[2], +wmo[3]);
  if (d - +when[2] > 20) t = Date.UTC(y, mon - 1, d, +wmo[2], +wmo[3]);
  if (+when[2] - d > 20) t = Date.UTC(y, mon + 1, d, +wmo[2], +wmo[3]);
  return t;
}
const products = file => fs.readFileSync(file, 'latin1').split('\x01').map(t => t.replace(/\r/g, ''));

// ---- PFM ----
const DIR = {N: 0, NNE: 22, NE: 45, ENE: 67, E: 90, ESE: 112, SE: 135, SSE: 157, S: 180, SSW: 202, SW: 225, WSW: 247, W: 270, WNW: 292, NW: 315, NNW: 337};
// Cloud categories and the middle of each one's sky-cover range (NWS: CL < 6%, FW 6–31, SC 31–69, B1 69–81, B2 81–94, OV > 94).
const CLOUD = {CL: 3, FW: 19, SC: 50, B1: 75, B2: 88, OV: 97};
const COVER = {S: 'slight_chance', C: 'chance', L: 'likely', O: 'occasional', D: 'definite', I: 'isolated', SC: 'scattered', N: 'numerous',
  A: 'areas', P: 'patchy', W: 'widespread'};
const WEATHER_ROWS = {'Rain shwrs': 'showers', Rain: 'rain', Drizzle: 'drizzle', Snow: 'snow', Snowshwrs: 'snow', 'Snow shwrs': 'snow',
  'Frz rain': 'freezing_rain', 'Frz drzl': 'freezing_rain', Sleet: 'sleet', Tstms: 'thunder'};
// Splits one PFM point block into its columns: each value is the text right-aligned under that column's hour label.
function columns(lines, label) {
  const hourRow = lines.find(l => l.startsWith(label));
  if (!hourRow) return null;
  const ends = [];
  for (const m of hourRow.matchAll(/\d{2}/g)) if (m.index >= 12) ends.push(m.index + 2);
  const cell = (row, e) => (row.length >= e - 3 ? row.slice(Math.max(0, e - 3), e).trim() : '');
  return {hours: ends.map(e => +hourRow.slice(e - 2, e)), cell, ends};
}
function firstColumn(lines, c, utcHour, issued) {
  const dateRow = lines.find(l => /^Date/.test(l)) || '', localRow = lines.find(l => /^[A-Z]{3} \d+hrly/.test(l)) || '';
  const d = /(\d{1,2})\/(\d{1,2})\/(\d{2})/.exec(dateRow), localHour = +localRow.slice(c.ends[0] - 2, c.ends[0]);
  if (!d || isNaN(localHour)) { let t = Math.floor((issued - 3 * H) / H) * H; while (new Date(t).getUTCHours() !== utcHour) t += H; return t; }
  // UTC is behind local time nowhere in the United States: a UTC hour below the local hour is on the next date.
  return Date.UTC(2000 + +d[3], +d[1] - 1, +d[2] + (utcHour < localHour ? 1 : 0), utcHour);
}
// One point's forecast from a PFM product: [{at, temp_f, dew_f, rh, dir, mph, gust_mph, cloud, pop12, qpf12, chill_f, weather, max_f, min_f}].
function pfmPoint(text, pointName) {
  const at = text.indexOf('\n' + pointName);
  if (at < 0) return null;
  const block = text.slice(at, text.indexOf('$$', at) > 0 ? text.indexOf('$$', at) : undefined);
  const issued = issuedOf(text);
  if (!issued) return null;
  const sections = block.split(/\n\s*\n(?=Date)/).filter(s => /^Date|\nDate/.test(s)).map(s => s.split('\n'));
  const out = [];
  let t = null;
  for (const lines of sections) {
    const label = lines.find(l => /^UTC \d+hrly/.test(l));
    if (!label) continue;
    const c = columns(lines, 'UTC'), get = name => lines.find(l => l.startsWith(name));
    if (!c) continue;
    c.hours.forEach((hh, i) => {
      // The first column's time comes from the matrix itself: the local date printed above it (the Date row) and its
      // local and UTC hours (the matrix starts at the beginning of the local day, before the issue time). Then it steps forward.
      if (t === null) t = firstColumn(lines, c, hh, issued);
      else { let step = (hh - new Date(t).getUTCHours() + 24) % 24; if (step === 0) step = 24; t += step * H; }
      const e = c.ends[i], val = name => { const r = get(name); return r ? c.cell(r, e) : ''; }, n = s => (s === '' || isNaN(+s) ? null : +s);
      const weather = [];
      for (const [row, type] of Object.entries(WEATHER_ROWS)) {
        const r = lines.find(l => l.startsWith(row) && l.slice(row.length, 14).trim() === '');
        const code = r ? c.cell(r, e) : '';
        if (code && COVER[code]) weather.push({type, coverage: COVER[code]});
      }
      const obvis = val('Obvis');
      if (/^P?F\+?$/.test(obvis)) weather.push({type: 'fog', coverage: obvis.startsWith('P') ? 'patchy' : 'areas'});
      const clouds = val('Clouds') || val('Avg clouds');
      out.push({at: t, temp_f: n(val('Temp')), dew_f: n(val('Dewpt')), rh: n(val('RH')), dir: DIR[val('Wind dir') || val('PWind dir')] ?? null,
        mph: n(val('Wind spd')), gust_mph: n(val('Wind gust')), cloud: CLOUD[clouds] ?? null, pop12: n(val('PoP 12hr')), qpf12: n(val('QPF 12hr')),
        chill_f: n(val('Wind chill')), weather, max_f: null, min_f: null, maxmin: n(val('Min/Max') || val('Max/Min')), step: label.includes('6hrly') ? 6 : 3});
    });
  }
  return out.length ? {issued, rows: out} : null;
}
function pfmIssues(files, pointName) {
  const out = [];
  for (const f of files) for (const text of products(f)) {
    if (!text.includes('Point Forecast Matrices')) continue;
    const p = pfmPoint(text, pointName);
    if (p) out.push({...p, file: f});
  }
  return out.sort((a, b) => a.issued - b.issued);
}

// ---- ZFP ----
// The zone's segment of each ZFP: its text as issued (header lines, headlines, periods) and its periods by name.
function zfpIssues(files, ugcs, ugcList) {
  const out = [];
  for (const f of files) for (const text of products(f)) {
    if (!/Zone Forecast Product|Zone Forecasts/i.test(text)) continue;
    const issued = issuedOf(text);
    if (!issued) continue;
    for (const seg of text.split(/\n\$\$/)) {
      const header = /\n((?:[A-Z]{2}[ZC]\d{3}[->\d\sA-Z]*?)-\d{6}-)\n/.exec(seg);
      if (!header || !ugcs.some(u => ugcList(header[1]).has(u))) continue;
      const body = seg.slice(header.index + 1).split(/\n&&/)[0].trim();
      const periods = [];
      for (const m of body.matchAll(/\n\.([A-Z][A-Z ]+?)\.\.\.([\s\S]*?)(?=\n\.[A-Z][A-Z ]+?\.\.\.|$)/g)) periods.push({name: m[1].trim(), text: m[2].replace(/\s+/g, ' ').trim()});
      out.push({issued, text: body, periods, file: f});
    }
  }
  return out.sort((a, b) => a.issued - b.issued);
}
module.exports = {pfmIssues, zfpIssues, issuedOf};

if (require.main === module) {
  const [file, point] = process.argv.slice(2);
  const p = pfmIssues([file], point).at(-1);
  console.log(new Date(p.issued).toISOString(), p.rows.length);
  for (const r of p.rows.slice(0, 26)) console.log(new Date(r.at).toISOString().slice(0, 16), JSON.stringify({...r, at: undefined}));
}
