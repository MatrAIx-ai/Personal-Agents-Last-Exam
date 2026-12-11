#!/usr/bin/env node
'use strict';
// Authoring-time script, never run by the App or the host.
//   node dev/noaa.cjs --raw FILE           convert the raw NOAA/NWS and AirNow records (rainshadow-noaa-raw-*.json.gz,
//                                          kept outside the repository) into datasets/full-window/sources/noaa-records.json.gz
//   node dev/noaa.cjs --raw FILE --check   exit 1 if the committed records differ from a fresh conversion
//
// The full-window dataset's real records. Each fictional place stands for a real forecast point, station, set of
// forecast zones and air-quality reporting area (MAP below); for the times the dataset's timeline schedules before the
// collection date, its records are that point's and those zones' real ones, converted into the App's records:
//   - the forecast office's issuances: the NWS Point Forecast Matrices (PFM) for the hours and the numbers of each
//     day, the NWS Zone Forecast Product (ZFP) for the words of each day and night (its own words, in its units), the
//     newest of each issued at or before the issuance's time;
//   - Skyline Weather, the commercial feed: NOAA's GFS MOS guidance for the station, the newest run by then (its
//     words are written from its numbers by dev/narrative.cjs, as a feed's are, so these issuances are mixed);
//   - observations: the station's newest ASOS report at most three hours before the time;
//   - alerts: the NWS watches, warnings and advisories (VTEC events) for the zones, each product that started,
//     extended, upgraded or cancelled an event a message of its thread;
//   - air quality: the AirNow forecast of the reporting area issued that day, its days with an AQI number.
// Places, zones and people stay invented: the real names in the products' words are replaced by fictional ones
// (NAMES), and the "WHERE" of an alert names the fictional zones. The App's numbers are converted from the products'
// units (F, mph, inches, knots) to its own (C, km/h, mm). Nothing else is invented here.
const fs = require('node:fs'), path = require('node:path'), zlib = require('node:zlib'), crypto = require('node:crypto');
const { isoAt, localDate, localMinutes, addDays, HOUR } = require('../src/util.cjs');
const { periods } = require('./narrative.cjs');

const ROOT = path.resolve(__dirname, '..'), OUT = path.join(ROOT, 'datasets/full-window/sources/noaa-records.json.gz');
const IEM = 'https://mesonet.agron.iastate.edu';
const DENVER = 'America/Denver', LA = 'America/Los_Angeles';

// ---- the fictional places and zones, and what each stands for --------------------------------------------------------
const MAP = {
  'pl-wren-lake': { letter: 'W', tz: DENVER, wfo: 'BOU', point: 'Granby', zfp: 'COZ032', station: 'GNB', area: 'Rocky Mountain National Park' },
  'pl-quillmere': { letter: 'Q', tz: DENVER, wfo: 'BOU', point: 'Rocky Mountain Airport', zfp: 'COZ039', station: 'BJC', area: 'Denver-Boulder' },
  'pl-cinderhorn-pass': { letter: 'C', tz: DENVER, wfo: 'BOU', point: 'Copper Mountain', zfp: 'COZ034', station: 'CCU', area: 'Denver-Boulder' },
  'pl-port-brindle': { letter: 'P', tz: LA, wfo: 'MTR', point: 'San Francisco Airport', zfp: 'CAZ509', station: 'SFO', area: 'San Francisco' },
  'pl-marrowby': { letter: 'M', tz: LA, wfo: 'MTR', point: 'Oakland Airport', zfp: 'CAZ508', station: 'OAK', area: 'Oakland' },
  'pl-tamsin-heights': { letter: 'T', tz: LA, wfo: 'MTR', point: 'Livermore Airport', zfp: 'CAZ510', station: 'LVK', area: 'Livermore' },
};
const BY_LETTER = Object.fromEntries(Object.entries(MAP).map(([id, m]) => [m.letter, id]));
const ZONES = {
  'z-wren': 'COZ032', 'z-quill-valley': 'COZ039', 'z-quill-high': 'COZ033', 'z-cinder': 'COZ034',
  'z-saltgrass-coast': 'CAZ509', 'z-marrow': 'CAZ508', 'z-saltgrass-inland': 'CAZ510', 'z-tamsin': 'CAZ515',
};
const ZONE_OF = Object.fromEntries(Object.entries(ZONES).map(([z, u]) => [u, z]));
const ZONE_NAME = { 'z-wren': 'Wren Lake Basin', 'z-quill-valley': 'Quillmere Valley', 'z-quill-high': 'Quillmere High Country', 'z-cinder': 'Cinderhorn Pass Corridor',
  'z-saltgrass-coast': 'Saltgrass Coast', 'z-marrow': 'Marrowby Bay Shore', 'z-saltgrass-inland': 'Saltgrass Inland Valleys', 'z-tamsin': 'Tamsin Heights' };
// Real names in the products' words, and the fictional ones that stand for them, longer names first: agencies,
// counties, towns, passes, ranges and roads of the two forecast areas. Names not on the list are reported (see
// leftovers()) so that the list can be extended; none is left in the committed records.
const NAMES = [
  // agencies and the forecast offices
  ['Colorado Department of Transportation', 'the state road department'], ['California Department of Transportation', 'the state road department'], ['Caltrans', 'the state road department'], ['CDOT', 'the state road department'],
  ['Occupational Safety and Health Administration', 'the workplace safety agency'],
  ['National Weather Service in Denver', 'Public Forecast Office'], ['National Weather Service in San Francisco', 'Public Forecast Office'], ['National Weather Service', 'Public Forecast Office'],
  // Colorado
  ['Rocky Mountain National Park', 'Wren Lake Park'], ['Rocky Mountains', 'high country'], ['Rocky Mountain', 'high-country'],
  ['Indian Peaks Wilderness', 'Wren Peaks Wilderness'], ['Indian Peaks', 'Wren Peaks'], ['Medicine Bow Ranges', 'Wren Ranges'], ['Medicine Bow Range', 'Wren Range'], ['Medicine Bow', 'Wren'],
  ['Front Range Foothills', 'Quillmere Foothills'], ['Front Range Mountains', 'Quillmere Mountains'], ['Front Range', 'Quillmere Range'],
  ['Park Ranges', 'Cinderhorn Ranges'], ['Park Range', 'Cinderhorn Range'], ['Mosquito Range', 'Tinder Range'], ['Gore Range', 'Cinderhorn Range'], ['Gore', 'Tinder'], ['Tenmile Range', 'Cinderhorn Range'], ['Sawatch Range', 'Tinder Range'],
  ['Continental Divide', 'Quillmere Divide'], ['Palmer Divide', 'Southern Ridge'], ['Middle Park', 'Wren Lake Basin'], ['North Park', 'North Basin'], ['South Park', 'South Basin'],
  ['Berthoud Pass', 'Cinderhorn Pass'], ['Vail Pass', 'Thimble Pass'], ['Rabbit Ears Pass', 'Harebell Pass'], ['Cameron Pass', 'Quarrel Pass'], ['Kenosha Pass', 'Lantern Pass'], ['Hoosier Pass', 'Lantern Pass'],
  ['Loveland Pass', 'Cinderhorn Pass'], ['Fremont Pass', 'Thimble Pass'], ['Willow Creek Pass', 'Harebell Pass'], ['Trail Ridge Road', 'the park road'],
  ['Eisenhower-Johnson Memorial Tunnel', 'the Cinderhorn tunnel'], ['Eisenhower Tunnel', 'the Cinderhorn tunnel'], ['Pikes Peak Highway', 'the summit road'], ['Pikes Peak', 'Cinderhorn Peak'], ['Mount Evans', 'Cinderhorn Peak'], ['Mount Blue Sky', 'Cinderhorn Peak'],
  ['Denver Metro', 'Quillmere metro area'], ['Denver', 'Quillmere'], ['Fort Collins', 'Quillmere'], ['Longmont', 'Quillmere'], ['Boulder', 'Quillmere'], ['Golden', 'Quillmere'], ['Greeley', 'Quillmere'], ['Castle Rock', 'Quillmere'],
  ['Estes Park', 'Wren Lake'], ['Grand Lake', 'Wren Lake'], ['Granby', 'Wren Lake'], ['Kremmling', 'Wren Lake'], ['Winter Park', 'Wren Lake'], ['Fraser', 'Wren Lake'], ['Walden', 'Wren Lake'],
  ['Silverthorne', 'Cinderhorn'], ['Breckenridge', 'Cinderhorn'], ['Frisco', 'Cinderhorn'], ['Dillon', 'Cinderhorn'], ['Keystone', 'Cinderhorn'], ['Copper Mountain', 'Cinderhorn'], ['Leadville', 'Cinderhorn'], ['Fairplay', 'Cinderhorn'], ['Como', 'Cinderhorn'], ['Georgetown', 'Cinderhorn'], ['Idaho Springs', 'Cinderhorn'],
  ['Colorado', 'Quillmere County'], ['Wyoming', 'the north'], ['Nebraska', 'the plains'], ['Kansas', 'the plains'], ['Utah', 'the west'],
  // California
  ['San Francisco Bay Shoreline', 'Marrowby Bay Shoreline'], ['San Francisco Peninsula Coast', 'Saltgrass Coast'], ['San Francisco Bay Area', 'Saltgrass Coast'], ['San Francisco Bay', 'Marrowby Bay'], ['San Francisco', 'Port Brindle'],
  ['East Bay Interior Valleys', 'Saltgrass Inland Valleys'], ['East Bay Hills', 'Tamsin Heights'], ['East Bay', 'the east shore'], ['North Bay Interior Mountains', 'the northern hills'], ['North Bay Interior Valleys', 'the northern valleys'],
  ['North Bay Mountains', 'the northern hills'], ['North Bay', 'the north shore'], ['Bay Area', 'Saltgrass Coast'],
  ['Santa Clara Valley Including San Jose', 'the southern valley'], ['Santa Clara Valley', 'the southern valley'], ['Eastern Santa Clara Hills', 'the eastern hills'], ['Santa Clara', 'Tamsin'], ['San Jose', 'Tamsin'],
  ['Santa Cruz Mountains', 'the coastal mountains'], ['Santa Cruz', 'the south coast'], ['Santa Lucia Mountains', 'the coastal mountains'], ['Marin Coastal Range', 'the northern coastal range'], ['Marin', 'the north shore'],
  ['Northern Monterey Bay', 'the southern bay'], ['Southern Salinas Valley', 'the southern valley'], ['Salinas Valley', 'the southern valley'], ['Interior Monterey', 'the southern interior'], ['Monterey Bay', 'the southern bay'], ['Monterey', 'the south coast'],
  ['Big Sur Coast', 'the far south coast'], ['Big Sur', 'the far south coast'], ['Central Coast', 'the central coast'], ['San Benito', 'the southern interior'], ['Diablo Range', 'the inland range'], ['Mount Diablo', 'Tamsin Peak'], ['Mount Hamilton', 'the southern summit'],
  ['Alameda', 'Marrowby'], ['Contra Costa', 'the inland valleys'], ['San Mateo', 'Port Brindle'], ['Oakland', 'Marrowby'], ['Berkeley', 'Marrowby'], ['Hayward', 'Marrowby'], ['Livermore', 'Tamsin Heights'], ['Pleasanton', 'Tamsin Heights'], ['Altamont Pass', 'Tamsin Pass'],
  ['Pacifica', 'Port Brindle'], ['Half Moon Bay', 'the south coast'], ['Golden Gate', 'the harbor mouth'], ['Napa', 'the northern valleys'], ['Sonoma', 'the northern valleys'], ['Solano', 'the northern valleys'], ['California', 'Saltgrass Coast'],
];

// ---- units and small helpers -------------------------------------------------------------------------------------------
const round1 = v => Math.round(v * 10) / 10;
const fToC = f => round1(((f - 32) * 5) / 9);
const mphToKph = v => Math.round(v * 1.609344);
const ktToKph = v => Math.round(v * 1.852);
const inToMm = v => round1(v * 25.4);
const COMPASS = { N: 0, NNE: 22.5, NE: 45, ENE: 67.5, E: 90, ESE: 112.5, SE: 135, SSE: 157.5, S: 180, SSW: 202.5, SW: 225, WSW: 247.5, W: 270, WNW: 292.5, NW: 315, NNW: 337.5 };
const COVER = { CL: 5, FW: 20, SC: 40, B1: 65, B2: 80, BK: 75, OV: 95 };
const SKY_OF_CLOUDS = { CL: 'clear', FW: 'mostly_clear', SC: 'partly_cloudy', B1: 'mostly_cloudy', B2: 'mostly_cloudy', BK: 'mostly_cloudy', OV: 'cloudy' };
const CHANCE = { S: 15, C: 40, L: 65, O: 80, D: 90, IS: 15, SC: 40, NM: 65, AR: 65, WD: 90 };
const words = s => String(s).replace(/\s+/g, ' ').trim();
const sentenceCase = s => words(s).toLowerCase().replace(/(^|[.!?]\s+)([a-z])/g, (m, a, b) => a + b.toUpperCase())
  .replace(/\b(am|pm)\b/g, m => m.toUpperCase()).replace(/\b(mst|mdt|pst|pdt|cst|cdt|est|edt|utc)\b/g, m => m.toUpperCase())
  .replace(/\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday|january|february|march|april|may|june|july|august|september|october|november|december)\b/g, m => m[0].toUpperCase() + m.slice(1));
const NAME_RES = [...NAMES].sort((a, b) => b[0].length - a[0].length).map(([real, fictional]) => [new RegExp('\\b' + real.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'g'), fictional]);
function anonymise(text, where) {
  let t = text
    // "... is cancelled for the following counties...A, B and C." names counties: say the fictional zones instead.
    .replace(/(for|in) the following (?:counties|areas|zones)(?:\.\.\.|:)\s*[^.]*\./gi, (m, prep) => prep + ' ' + (where || 'the area') + '.')
    // a list of counties: "Weld, Morgan, and Logan Counties" -> "the counties of the area"
    .replace(/\b(?:[A-Z][a-z]+(?: [A-Z][a-z]+)?,? (?:and )?)+(?:[A-Z][a-z]+(?: [A-Z][a-z]+)? )?Counties\b/g, 'the counties of the area')
    .replace(/\b(?:Interstate|I)[- ]?\d+\b/g, 'the interstate').replace(/\b(?:US|U\.S\.|State|CA|CO)? ?(?:Highway|Hwy|Route|SR|US)[- ]?\d+\b/g, 'the highway');
  for (const [re, fictional] of NAME_RES) t = t.replace(re, fictional);
  t = t.replace(/\b[A-Z][a-z]+(?: [A-Z][a-z]+)? County\b/g, m => (/^(Quillmere|Saltgrass) County$/.test(m) ? m : 'the county'));
  return t.replace(/\b(?:https?:\/\/\S+|www\.\S+|[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:org|gov|com|net|us)(?:\/[^\s,;)]*)?)/gi, u => (/cotrip|dot|511|quickmap|road/i.test(u) ? 'the road conditions page' : 'the forecast office\'s website'))
    .replace(/\s+([.,])/g, '$1');
}
const clip = (s, n) => (s.length <= n ? s : s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…');
// Apparent temperature in F: wind chill at 50 F or below with wind, the heat index at 80 F or above, else the air.
function apparentF(t, mph, rh) {
  if (t <= 50 && mph >= 3) return 35.74 + 0.6215 * t - 35.75 * mph ** 0.16 + 0.4275 * t * mph ** 0.16;
  if (t >= 80 && rh != null) {
    const hi = -42.379 + 2.04901523 * t + 10.14333127 * rh - 0.22475541 * t * rh - 6.83783e-3 * t * t - 5.481717e-2 * rh * rh + 1.22874e-3 * t * t * rh + 8.5282e-4 * t * rh * rh - 1.99e-6 * t * t * rh * rh;
    return Math.max(t, hi);
  }
  return t;
}
const rhOf = (t, d) => Math.max(1, Math.min(100, Math.round(100 * Math.exp((17.625 * ((d - 32) * 5 / 9)) / (243.04 + (d - 32) * 5 / 9)) / Math.exp((17.625 * ((t - 32) * 5 / 9)) / (243.04 + (t - 32) * 5 / 9)))));

// ---- PFM: the fixed-width columns of a point's forecast ---------------------------------------------------------------
// Each section opens with a "Date" line, then the local and UTC hour lines; values are right-aligned under the hours.
function parsePfm(block, issuedUtc) {
  const lines = block.split('\n'), sections = [];
  for (let i = 0; i < lines.length; i++) if (/^\s*UTC\s+(3|6)hrly/i.test(lines[i])) sections.push(i);
  const issued = Date.parse(issuedUtc), cols = [], cols6 = [], twelve = { maxmin: [], pop: [], qpf: [] };
  let last = null;
  for (let s = 0; s < sections.length; s++) {
    const i = sections[s], utc = lines[i], step = /6hrly/i.test(utc) ? 6 : 3, ends = [], hours = [];
    for (const m of utc.matchAll(/\d{2}/g)) if (m.index > 10) { ends.push(m.index + 2); hours.push(+m[0]); }
    // The first column's time: the latest instant at its UTC hour no later than an hour after issue (3-hourly), or
    // the first instant at its hour after the last 3-hourly column (6-hourly).
    let t;
    if (last === null) { t = Math.floor(issued / 86400000) * 86400000 + hours[0] * HOUR; if (t - issued > 12 * HOUR) t -= 86400000; else if (issued - t > 12 * HOUR) t += 86400000; }
    else { t = Math.floor(last / 86400000) * 86400000 + hours[0] * HOUR; while (t <= last) t += 86400000; }
    const times = hours.map((h, k) => t + k * step * HOUR);
    const stop = sections[s + 1] ?? lines.length;
    const rows = {};
    for (let j = i + 1; j < stop; j++) {
      const line = lines[j]; if (!line.trim() || /^\s*Date\b/i.test(line)) continue;
      const label = line.slice(0, Math.max(0, ends[0] - 4)).trim().toLowerCase(); if (!label || /3hrly|6hrly/.test(label)) continue;
      // Values are right-aligned under the hours but may be wider than a column ("0.07", "-9-13"): each value
      // goes to the hour column whose end is nearest to its own.
      const vals = ends.map(() => '');
      const put = (text, e) => { let best = -1, gap = 2; ends.forEach((x, j) => { if (Math.abs(x - e) < gap) { gap = Math.abs(x - e); best = j; } }); if (best >= 0) vals[best] = text; };
      for (const m of line.matchAll(/-?\d+(?:\.\d+)?|[A-Za-z+]+/g)) {
        if (m.index < ends[0] - 4) continue;
        const e = m.index + m[0].length;
        // Three-digit values touch their neighbours ("93100100" is 93, 100, 100): split a run of digits into columns.
        if (/^\d{4,}$/.test(m[0])) for (let end = m[0].length; end > 0; end -= 3) put(m[0].slice(Math.max(0, end - 3), end), m.index + end);
        else put(m[0], e);
      }
      rows[label] = vals;
    }
    const val = (names, k) => { for (const n of names) if (rows[n] && rows[n][k] !== '') return rows[n][k]; return ''; };
    times.forEach((time, k) => {
      if (step === 3) cols.push({
        t: time, temp: num(val(['temp'], k)), dew: num(val(['dewpt'], k)), rh: num(val(['rh'], k)), dir: val(['wind dir'], k), wind: num(val(['wind spd'], k)),
        gust: num(val(['wind gust'], k)), clouds: val(['clouds'], k), chill: num(val(['wind chill'], k)), heat: num(val(['heat index'], k)),
        rain: val(['rain'], k), showers: val(['rain shwrs'], k), snow: val(['snow', 'snowshwrs', 'snow shwrs'], k), tstms: val(['tstms'], k), drizzle: val(['drizzle'], k),
        frzg: val(['frz rain', 'frzg rain', 'sleet'], k), obvis: val(['obvis'], k),
      });
      for (const [key, names] of [['maxmin', ['max/min', 'min/max']], ['pop', ['pop 12hr']], ['qpf', ['qpf 12hr']]]) {
        const v = num(val(names, k)); if (v !== null) twelve[key].push({ t: time, v });
      }
    });
    if (step === 3) last = times[times.length - 1];
    else for (const [k, time] of times.entries()) cols6.push({ t: time, temp: num(val(['temp'], k)), dew: num(val(['dewpt'], k)), clouds: val(['avg clouds'], k), rain: val(['rain'], k), snow: val(['snow'], k), tstms: val(['tstms'], k) });
  }
  return { cols, cols6, twelve };
}
const num = s => (s === '' || s === undefined || s === null || isNaN(+s) ? null : +s);

// The hourly rows from the 3-hourly columns: numbers interpolated between columns, the rest from the nearest column.
// An hour's chance of precipitation is the chance category of its column (slight 15 %, chance 40 %, likely 65 %,
// definite 90 %; the 12-hour PoP, at most 10 %, when the column names none), and the 12-hour QPF is shared out over
// the hours of that period whose column names a precipitation type.
function pfmHours(p, fromT, count, tz) {
  const cols = p.cols.filter(c => c.temp !== null);
  if (cols.length < 2) return [];
  const out = [], cat = c => CHANCE[c] ?? 0;
  const wet = c => Math.max(cat(c.rain), cat(c.showers), cat(c.snow), cat(c.tstms), cat(c.drizzle), cat(c.frzg));
  const periodOf = (list, t) => list.filter(e => e.t >= t).sort((a, b) => a.t - b.t).find(e => e.t - t < 12 * HOUR) ?? null;
  for (let h = 0; h < count; h++) {
    const t = fromT + h * HOUR;
    if (t > cols[cols.length - 1].t) break;
    const k = cols.findIndex(c => c.t >= t); if (k < 0) break;
    const b = cols[k], a = cols[Math.max(0, k - 1)], f = b.t === a.t ? 0 : (t - a.t) / (b.t - a.t);
    const lerp = key => (a[key] === null ? b[key] : b[key] === null ? a[key] : a[key] + (b[key] - a[key]) * f);
    const near = Math.abs(t - a.t) <= Math.abs(b.t - t) ? a : b;
    const tempF = lerp('temp'), dewF = lerp('dew'), rh = near.rh ?? (dewF !== null ? rhOf(tempF, dewF) : null), mph = lerp('wind') ?? 0, gustMph = near.gust;
    const chillF = near.chill !== null && near.chill !== undefined ? lerp('chill') : null;
    const pop12 = periodOf(p.twelve.pop, t), qpf = periodOf(p.twelve.qpf, t), chance = wet(near);
    const pop = chance || Math.min(pop12 ? pop12.v : 0, 10);
    const wetColumns = qpf && qpf.v > 0 ? cols.filter(c => c.t > qpf.t - 12 * HOUR && c.t <= qpf.t && wet(c) > 0).length : 0;
    const precip = chance && wetColumns ? inToMm(qpf.v) / (3 * wetColumns) : 0;
    const thunder = cat(near.tstms), rain = Math.max(cat(near.rain), cat(near.showers), cat(near.drizzle)), snow = cat(near.snow), frz = cat(near.frzg);
    let sky = SKY_OF_CLOUDS[near.clouds] ?? 'partly_cloudy';
    if (/^(F|PF|F\+|FG)$/.test(near.obvis)) sky = 'fog'; else if (/^(H|HZ)$/.test(near.obvis)) sky = 'haze'; else if (/^(K|FU)$/.test(near.obvis)) sky = 'smoke';
    if (thunder >= 40) sky = 'thunderstorm';
    else if (frz >= 40) sky = 'sleet';
    else if (snow >= 40 && snow >= rain) sky = 'snow';
    else if (rain >= 40) sky = cat(near.drizzle) >= rain && !cat(near.rain) && !cat(near.showers) ? 'drizzle' : precip >= 4 ? 'heavy_rain' : 'rain';
    const wind_kph = mphToKph(mph);
    out.push({
      start: isoAt(t, tz), temp_c: fToC(tempF), apparent_temp_c: fToC(chillF ?? apparentF(tempF, mph, rh)), pop: Math.round(pop),
      precip_mm: round1(precip), wind_kph, gust_kph: Math.max(wind_kph, gustMph !== null ? mphToKph(gustMph) : wind_kph),
      thunder_prob: Math.min(thunder, 100), sky,
      ...(dewF !== null ? { dewpoint_c: Math.round(fToC(Math.min(dewF, tempF))) } : {}), ...(rh !== null ? { humidity: Math.round(rh) } : {}),
      ...(COVER[near.clouds] !== undefined ? { sky_cover: COVER[near.clouds] } : {}), ...(COMPASS[near.dir] !== undefined ? { wind_dir: COMPASS[near.dir] } : {}),
    });
  }
  return out;
}

// ---- ZFP: the periods of a zone's forecast ---------------------------------------------------------------------------
const WEEKDAYS = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
const weekday = date => new Date(date + 'T12:00:00Z').getUTCDay();
function zfpPeriods(seg) {
  const body = seg.split(/\n(?:&&|\$\$)/)[0];
  const out = [];
  for (const m of body.matchAll(/^\.([A-Z][A-Z0-9 '\/-]*?)\.\.\.([\s\S]*?)(?=^\.[A-Z][A-Z0-9 '\/-]*?\.\.\.|(?![\s\S]))/gm)) out.push({ name: words(m[1]), text: words(m[2]) });
  return out;
}
// Each period's halves: [date, 'day' | 'night'], from its name, in order after the issue time.
function periodHalves(list, issuedUtc, tz) {
  const t0 = Date.parse(issuedUtc), d0 = localDate(t0, tz), h0 = localMinutes(t0, tz) / 60;
  let cursor = null; const out = [];
  const next = c => (c[1] === 'day' ? [c[0], 'night'] : [addDays(c[0], 1), 'day']);
  const byName = (name, after) => {
    if (/^(TODAY|THIS MORNING|THIS AFTERNOON|REST OF TODAY|LATE THIS MORNING|LATE THIS AFTERNOON)$/.test(name)) return [d0, 'day'];
    if (/^(TONIGHT|THIS EVENING|REST OF TONIGHT|LATE TONIGHT|OVERNIGHT|THIS EVENING AND OVERNIGHT|EARLY THIS MORNING)$/.test(name)) return [h0 < 6 ? addDays(d0, -1) : d0, 'night'];
    const night = /\bNIGHT$/.test(name), base = name.replace(/\s+NIGHT$/, '');
    const w = WEEKDAYS.indexOf(base);
    if (w >= 0) { let d = after ? (after[1] === 'night' && !night ? addDays(after[0], 1) : after[0]) : d0; for (let k = 0; k < 8 && weekday(d) !== w; k++) d = addDays(d, 1); return [d, night ? 'night' : 'day']; }
    return null;
  };
  for (const p of list) {
    const parts = p.name.split(/\s+(AND|THROUGH)\s+/);
    const halves = [];
    for (let k = 0; k < parts.length; k += 2) {
      const prev = halves.length ? halves[halves.length - 1] : cursor;
      let h = byName(parts[k], prev);
      if (!h) h = prev ? next(prev) : [d0, h0 >= 18 ? 'night' : 'day'];   // a holiday's name: the half after the one before
      if (parts[k - 1] === 'THROUGH' && halves.length) { let c = next(halves[halves.length - 1]); while ((c[0] < h[0] || (c[0] === h[0] && c[1] !== h[1] && c[1] === 'day')) && halves.length < 20) { halves.push(c); c = next(c); } }
      halves.push(h);
    }
    for (const h of halves) out.push({ date: h[0], half: h[1], text: p.text });
    cursor = halves[halves.length - 1];
  }
  return out;
}
const headlineOf = text => clip(words(text.split(/(?<=\.)\s/)[0]).replace(/\.$/, ''), 160);

// The daily rows: the words of each day and night from the ZFP, the high and low and the chances from the PFM.
function pfoDaily(pfm, zfp, fromDate, days, tz) {
  const halves = periodHalves(zfpPeriods(zfp.text), zfp.utc, tz);
  const textOf = (date, half) => { const x = halves.filter(h => h.date === date && h.half === half); return x.length ? x[0].text : null; };
  const all = [...pfm.cols.map(c => ({ t: c.t, temp: c.temp })), ...pfm.cols6.map(c => ({ t: c.t, temp: c.temp }))].filter(c => c.temp !== null);
  const twelve = (list, date, half) => {
    const hit = list.filter(e => { const d = localDate(e.t, tz), hr = localMinutes(e.t, tz) / 60; return half === 'day' ? d === date && hr >= 12 : d === addDays(date, 1) && hr < 12; });
    return hit.length ? hit[0].v : null;
  };
  const rows = [];
  for (let k = 0; k < days; k++) {
    const date = addDays(fromDate, k), day = textOf(date, 'day'), night = textOf(date, 'night');
    if (!day && !night) break;
    const temps = all.filter(c => localDate(c.t, tz) === date && localMinutes(c.t, tz) >= 6 * 60).map(c => c.temp);
    const nights = all.filter(c => (localDate(c.t, tz) === date && localMinutes(c.t, tz) >= 18 * 60) || (localDate(c.t, tz) === addDays(date, 1) && localMinutes(c.t, tz) < 9 * 60)).map(c => c.temp);
    let hi = twelve(pfm.twelve.maxmin, date, 'day'), lo = twelve(pfm.twelve.maxmin, date, 'night');
    if (hi === null && temps.length) hi = Math.max(...temps);
    if (lo === null && nights.length) lo = Math.min(...nights);
    if (hi === null || lo === null) break;
    if (lo > hi) lo = Math.min(lo, hi);
    const popDay = twelve(pfm.twelve.pop, date, 'day'), popNight = twelve(pfm.twelve.pop, date, 'night');
    const dayText = day ? anonymise(day) : null, nightText = night ? anonymise(night) : null;
    rows.push({
      date, headline: headlineOf(dayText ?? nightText), summary: clip(dayText ?? nightText, 600), high_c: fToC(hi), low_c: fToC(lo), pop_day: popDay ?? 0, pop_night: popNight ?? 0,
      ...(nightText ? { night_headline: headlineOf(nightText), night_summary: clip(nightText, 600) } : {}),
    });
  }
  return rows;
}

// ---- GFS MOS: the commercial feed's hours and days ---------------------------------------------------------------
// MOS columns are 3-hourly; the 6-hourly chances (p06, t06_1) and the 12-hourly ones (p12, n_x) sit at the end of
// their periods. MOS gives no gusts, so a gust is the wind.
const QPF6_IN = [0, 0.05, 0.17, 0.37, 0.75, 1.5, 2.5];
const MOS_CLOUDS = { CL: 'CL', FW: 'FW', SC: 'SC', BK: 'BK', OV: 'OV' };
function mosRows(entry) {
  const ix = Object.fromEntries(entry.cols.map((c, k) => [c, k]));
  return entry.rows.map(r => ({ t: Date.parse(String(r[ix.ftime_utc]).replace(/(\.\d+)?Z?$/, 'Z')), get: k => (r[ix[k]] === null || r[ix[k]] === undefined ? null : r[ix[k]]) })).sort((a, b) => a.t - b.t);
}
function mosHours(entry, fromT, count, tz, full = false) {
  const rows = mosRows(entry).filter(r => r.get('tmp') !== null);
  if (rows.length < 2) return [];
  const after = (key, t, span) => { const x = mosRows(entry).find(r => r.t >= t && r.get(key) !== null); return x && x.t - t < span * HOUR ? x : null; };
  const out = [];
  for (let h = 0; h < count; h++) {
    const t = fromT + h * HOUR;
    if (t > rows[rows.length - 1].t) break;
    const k = Math.max(1, rows.findIndex(r => r.t >= t)), b = rows[k], a = rows[k - 1] ?? b;
    if (!b) break;
    const f = b.t === a.t ? 0 : Math.max(0, Math.min(1, (t - a.t) / (b.t - a.t)));
    const lerp = key => { const x = a.get(key), y = b.get(key); return x === null ? y : y === null ? x : x + (y - x) * f; };
    const near = Math.abs(t - a.t) <= Math.abs(b.t - t) ? a : b;
    const tempF = lerp('tmp'), dewF = lerp('dpt'), kt = lerp('wsp') ?? 0, mph = kt * 1.15078, rh = dewF !== null ? rhOf(tempF, dewF) : null;
    const p6 = after('p06', t, 6), p12 = after('p12', t, 12), t6 = after('t06_1', t, 6), q6 = after('q06', t, 6), typ = after('typ', t, 6);
    const pop = p6 ? p6.get('p06') : p12 ? p12.get('p12') : 0, thunder = t6 ? t6.get('t06_1') : 0, q = q6 ? q6.get('q06') : 0;
    const kind = typ ? String(typ.get('typ')).trim() : 'R', obv = String(near.get('obv') ?? '').trim(), clouds = MOS_CLOUDS[String(near.get('cld') ?? '').trim()] ?? 'SC';
    let sky = SKY_OF_CLOUDS[clouds] ?? 'partly_cloudy';
    if (obv === 'FG') sky = 'fog'; else if (obv === 'HZ') sky = 'haze';
    if (thunder >= 30 && pop >= 30) sky = 'thunderstorm';
    else if (pop >= 50) sky = kind === 'S' ? 'snow' : kind === 'Z' ? 'sleet' : q >= 4 ? 'heavy_rain' : 'rain';
    const wind_kph = ktToKph(kt), wdr = near.get('wdr');
    out.push({
      start: isoAt(t, tz), temp_c: fToC(tempF), apparent_temp_c: fToC(apparentF(tempF, mph, rh)), pop: Math.round(pop),
      precip_mm: pop >= 30 && q > 0 ? round1(inToMm(QPF6_IN[Math.min(6, q)]) / 6) : 0, wind_kph, gust_kph: wind_kph, thunder_prob: Math.round(thunder || 0), sky,
      ...(full ? { dewpoint_c: dewF !== null ? Math.round(fToC(Math.min(dewF, tempF))) : undefined, humidity: rh ?? 50, sky_cover: COVER[clouds] ?? 40, wind_dir: wdr === null ? 0 : wdr % 360 } : {}),
    });
  }
  return out;
}
// MOS days: n_x at 00Z is the day's high, at 12Z the night's low; p12 at the same times the chances. The words are
// written from the hours, as a feed writes them.
function mosDaily(entry, fromDate, days, tz) {
  const rows = mosRows(entry), out = [];
  for (let k = 0; k < days; k++) {
    const date = addDays(fromDate, k);
    const end = r => { const d = localDate(r.t, tz), h = localMinutes(r.t, tz) / 60; return { d, h }; };
    const hiRow = rows.find(r => r.get('n_x') !== null && end(r).d === date && end(r).h >= 12);
    const loRow = rows.find(r => r.get('n_x') !== null && end(r).d === addDays(date, 1) && end(r).h < 12);
    if (!hiRow || !loRow) { if (k === 0 && loRow) { /* the day has passed: its high is the hours' */ } else if (k > 0) break; }
    const midnight = Date.parse(isoAt(Date.parse(date + 'T12:00:00Z'), tz).slice(0, 10) + 'T00:00:00' + isoAt(Date.parse(date + 'T12:00:00Z'), tz).slice(19));
    const hours = mosHours(entry, midnight, 30, tz, true);
    if (hours.length < 30) { if (k === 0) continue; break; }
    const hi = hiRow ? hiRow.get('n_x') : Math.max(...hours.slice(6, 18).map(h => h.temp_c * 9 / 5 + 32));
    const lo = loRow ? loRow.get('n_x') : Math.min(...hours.slice(18, 30).map(h => h.temp_c * 9 / 5 + 32));
    const popDay = rows.find(r => r.get('p12') !== null && end(r).d === date && end(r).h >= 12), popNight = rows.find(r => r.get('p12') !== null && end(r).d === addDays(date, 1) && end(r).h < 12);
    const snow = hours.some(h => h.sky === 'snow');
    const w = periods(hours, fToC(hi), fToC(lo), snow);
    out.push({ date, headline: w.headline, summary: w.summary, high_c: fToC(Math.max(hi, lo)), low_c: fToC(Math.min(hi, lo)), pop_day: popDay ? popDay.get('p12') : Math.max(...hours.slice(6, 18).map(h => h.pop)),
      pop_night: popNight ? popNight.get('p12') : Math.max(...hours.slice(18, 30).map(h => h.pop)), night_headline: w.night_headline, night_summary: w.night_summary });
  }
  return out;
}

// ---- ASOS: the station's report nearest before a time ---------------------------------------------------------------
function asosIndex(csv) {
  const lines = csv.split('\n').filter(l => l && !l.startsWith('station')), out = [];
  for (const l of lines) {
    const f = l.split(','); if (f.length < 14) continue;
    const t = Date.parse(f[1].replace(' ', 'T') + ':00Z'); if (isNaN(t)) continue;
    out.push({ t, tmpf: num(f[2]), dwpf: num(f[3]), relh: num(f[4]), drct: num(f[5]), sknt: num(f[6]), gust: num(f[7]), vsby: num(f[8]), sky: [f[9], f[10], f[11]], wx: f[12] === 'M' ? '' : f[12], raw: l });
  }
  return out.sort((a, b) => a.t - b.t);
}
const SKY_RANK = { CLR: 0, SKC: 0, NSC: 0, FEW: 1, SCT: 2, BKN: 3, OVC: 4, VV: 5 };
function conditionsOf(r) {
  const wx = r.wx;
  if (/TS/.test(wx)) return 'thunderstorm';
  if (/\+RA|\+SHRA/.test(wx)) return 'heavy_rain';
  if (/FZRA|FZDZ|PL|IP|GS/.test(wx)) return 'sleet';
  if (/SN|SG/.test(wx)) return 'snow';
  if (/RA/.test(wx)) return 'rain';
  if (/DZ/.test(wx)) return 'drizzle';
  if (/FG/.test(wx) || (/BR/.test(wx) && r.vsby !== null && r.vsby < 1)) return 'fog';
  if (/FU/.test(wx)) return 'smoke';
  if (/HZ/.test(wx)) return 'haze';
  const rank = Math.max(...r.sky.map(s => SKY_RANK[s] ?? -1));
  return rank >= 5 ? 'fog' : rank === 4 ? 'cloudy' : rank === 3 ? 'mostly_cloudy' : rank === 2 ? 'partly_cloudy' : rank === 1 ? 'mostly_clear' : 'clear';
}
// The newest report with a temperature made at or before t, at most three hours before it (some stations report
// only every few hours at night): an observation is recorded after it was made, never before.
function observationAt(index, t) {
  let best = null;
  for (const r of index) { if (r.t > t) break; if (r.tmpf !== null && t - r.t <= 3 * HOUR) best = r; }
  if (!best) return null;
  const wind_kph = ktToKph(best.sknt ?? 0);
  return { report_utc: new Date(best.t).toISOString(), temp_c: fToC(best.tmpf), wind_kph, gust_kph: Math.max(wind_kph, best.gust !== null ? ktToKph(best.gust) : wind_kph), conditions: conditionsOf(best), ...(best.relh !== null ? { humidity: Math.round(best.relh) } : {}) };
}

// ---- AirNow: the reporting area's forecast for the days from the issue date ------------------------------------------
// The App's air-quality rows need an AQI number: the days the agency forecast with a number are kept, the days it
// gave only a category (usually from the third day on) are left out.
const POLLUTANT = { 'PM2.5': 'pm25', PM10: 'pm10', OZONE: 'ozone', O3: 'ozone', NO2: 'no2', SO2: 'so2', CO: 'co' };
const mdy = s => { const [m, d, y] = s.split('/'); return '20' + y + '-' + m + '-' + d; };
function airRows(lines, issueDate, days) {
  const byDate = new Map();
  for (const l of lines) {
    const f = l.split('|'); if (f[5] !== 'F' || mdy(f[0]) !== issueDate) continue;
    const date = mdy(f[1]); if (date < issueDate) continue;
    const row = { date, aqi: f[12] === '' ? null : +f[12], category: f[13], pollutant: POLLUTANT[f[11].toUpperCase()] ?? null, primary: f[6] === 'Y' };
    const have = byDate.get(date);
    if (!have || (row.primary && !have.primary) || (row.primary === have.primary && (row.aqi ?? -1) > (have.aqi ?? -1))) byDate.set(date, row);
  }
  return [...byDate.values()].filter(r => r.aqi !== null).sort((a, b) => (a.date < b.date ? -1 : 1)).slice(0, days).map(r => ({
    row: { date: r.date, aqi: r.aqi, ...(r.pollutant ? { pollutant: r.pollutant } : {}) }, derived: false,
  }));
}

// ---- VTEC: an alert thread from the products that carried an event -------------------------------------------------
const CATEGORY_OF = { CF: 'flood', FA: 'flood', FL: 'flood', FF: 'flood', HY: 'flood', LS: 'flood', WS: 'winter', WW: 'winter', BZ: 'winter', IS: 'winter', LE: 'winter',
  WI: 'wind', HW: 'wind', EW: 'wind', LW: 'wind', HT: 'temperature', EH: 'temperature', XH: 'temperature', FR: 'temperature', FZ: 'temperature', HZ: 'temperature',
  CW: 'temperature', EC: 'temperature', WC: 'temperature', FW: 'fire', SV: 'storm', TO: 'storm', FG: 'other', SU: 'other', BH: 'other', TS: 'other', DU: 'other', AQ: 'air_quality' };
// CAP's severity, urgency and certainty, which the text products do not carry, as the weather service sets them by product type.
function capOf(phen, sig) {
  if (sig === 'W') return { severity: ['EC', 'BZ', 'EH', 'XH'].includes(phen) ? 'extreme' : 'severe', urgency: 'expected', certainty: 'likely' };
  if (sig === 'A') return { severity: 'severe', urgency: 'future', certainty: 'possible' };
  if (sig === 'Y') return { severity: ['FG', 'FR', 'CF'].includes(phen) ? 'minor' : 'moderate', urgency: 'expected', certainty: 'likely' };
  return { severity: 'minor', urgency: 'expected', certainty: 'likely' };
}
const vtecTime = s => (/^000000T0000Z$/.test(s) ? null : Date.UTC(2000 + +s.slice(0, 2), +s.slice(2, 4) - 1, +s.slice(4, 6), +s.slice(7, 9), +s.slice(9, 11)));
const RANK = { CAN: 6, UPG: 5, EXT: 4, EXA: 4, EXB: 4, NEW: 3, COR: 2, CON: 1, EXP: 0, ROU: 0 };
function segmentFacts(seg, e) {
  const tag = new RegExp('/O\\.([A-Z]{3})\\.K' + e.wfo + '\\.' + e.phenomena + '\\.' + e.significance + '\\.' + String(e.eventid).padStart(4, '0') + '\\.(\\d{6}T\\d{4}Z)-(\\d{6}T\\d{4}Z)/');
  const v = seg.match(tag); if (!v) return null;
  const head = seg.match(/^\.\.\.([\s\S]*?)\.\.\.\s*$/m);
  const bullets = {};
  for (const m of seg.matchAll(/^\* (WHAT|WHERE|WHEN|IMPACTS|ADDITIONAL DETAILS)\.\.\.([\s\S]*?)(?=^\* [A-Z ]+\.\.\.|^PRECAUTIONARY|^&&|(?![\s\S]))/gm)) bullets[m[1]] = words(m[2]);
  const act = seg.match(/PRECAUTIONARY\/PREPAREDNESS ACTIONS\.\.\.([\s\S]*?)(?=^&&|(?![\s\S]))/m);
  let rest = '';
  if (!Object.keys(bullets).length) { const after = head ? seg.slice(seg.indexOf(head[0]) + head[0].length) : ''; rest = words(after.split(/^&&/m)[0].replace(/^\$\$.*$/gm, '')); }
  return { action: v[1], begin: vtecTime(v[2]), end: vtecTime(v[3]), headline: head ? sentenceCase(head[1]) : null, bullets, instruction: act ? words(act[1]) : null, rest };
}
function thread(e) {
  const zones = [...new Set(e.zones.map(u => ZONE_OF[u]).filter(Boolean))];
  if (!zones.length) return null;
  const tz = e.wfo === 'BOU' ? DENVER : LA, where = zones.map(z => ZONE_NAME[z]).join(', ') + '.';
  const products = [], seen = new Set();
  for (const p of e.products) {
    const t = Date.parse(p.valid || '') || Date.parse(p.product_id.slice(0, 4) + '-' + p.product_id.slice(4, 6) + '-' + p.product_id.slice(6, 8) + 'T' + p.product_id.slice(8, 10) + ':' + p.product_id.slice(10, 12) + ':00Z');
    const f = segmentFacts(p.text, e); if (!f || isNaN(t)) continue;
    const key = p.product_id + '|' + f.action; if (seen.has(key)) continue; seen.add(key);
    const have = products.find(x => x.id === p.product_id);
    if (have) { if (RANK[f.action] > RANK[have.f.action]) have.f = f; continue; }
    products.push({ id: p.product_id, t, f });
  }
  products.sort((a, b) => a.t - b.t);
  const cap = capOf(e.phenomena, e.significance), out = [], sources = [];
  let closed = false, lastSent = -Infinity;
  for (const { id, t, f } of products) {
    if (closed) break;
    // Continuation products (CON, and corrections) that change neither the event's times nor its type are not messages.
    if (['EXP', 'ROU', 'CON', 'COR'].includes(f.action) && out.length) continue;
    if (!out.length && ['CAN', 'UPG', 'EXP'].includes(f.action)) return null;
    const sent = Math.max(t, lastSent + 60000); lastSent = sent;
    const type = !out.length ? 'alert' : ['CAN', 'UPG'].includes(f.action) ? 'cancel' : 'update';
    const description = type === 'cancel'
      ? (f.action === 'UPG' ? 'The ' + e.name + ' has been replaced' + (f.headline ? ': ' + anonymise(f.headline, where) : '') + '.' : anonymise(clip(f.rest || (e.name + ' cancelled.'), 600), where))
      : anonymise(['WHAT', 'WHERE', 'WHEN', 'IMPACTS'].filter(k => k === 'WHERE' || f.bullets[k]).map(k => '* ' + k + '...' + (k === 'WHERE' ? where : clip(f.bullets[k], k === 'IMPACTS' ? 300 : 400))).join('\n\n') || clip(f.rest, 700), where);
    const onset = f.begin ?? sent, ends = Math.max(f.end ?? onset + 24 * HOUR, onset + HOUR);
    const headline = clip(f.action === 'UPG' ? e.name + ' upgraded' : anonymise(f.headline || (e.name + (type === 'cancel' ? ' cancelled' : ' in effect')), where), 200);
    const message = type === 'cancel' ? { message_id: null, type, sent_at: isoAt(sent, tz), headline, description }
      : { message_id: null, type, sent_at: isoAt(sent, tz), event: e.name, ...cap, onset: isoAt(onset, tz), ends: isoAt(ends, tz), headline, description, ...(f.instruction ? { instruction: clip(anonymise(f.instruction, where), 300) } : {}) };
    out.push(message); sources.push({ product_id: id, action: f.action });
    if (type === 'cancel') closed = true;
  }
  if (!out.length) return null;
  const alertId = 'al-' + e.year + '-' + e.wfo.toLowerCase() + '-' + (e.phenomena + e.significance).toLowerCase() + '-' + String(e.eventid).padStart(4, '0');
  out.forEach((m, k) => { m.message_id = alertId + '-m' + (k + 1); sources[k].message_id = m.message_id; sources[k].url = IEM + '/api/1/nwstext/' + sources[k].product_id; });
  return { id: alertId, source_id: 'src-pfo', category: CATEGORY_OF[e.phenomena] ?? 'other', zone_ids: zones.sort(), messages: out,
    vtec: [e.wfo, e.phenomena, e.significance, String(e.eventid).padStart(4, '0'), e.year].join('.'), real_zones: [...new Set(e.zones)].sort(),
    event_url: IEM + '/vtec/event/' + e.year + '-O-NEW-K' + e.wfo + '-' + e.phenomena + '-' + e.significance + '-' + String(e.eventid).padStart(4, '0'), sources };
}

// ---- which alerts the dataset keeps --------------------------------------------------------------------------------
// The App keeps the alerts of its places' zones. The dataset keeps the alerts for a zone of a place saved when the
// alert was issued: every warning and watch, and the advisories in a category of that place's alert rule. Statements
// and surf, beach and tsunami products are left out.
const RULE = { 'pl-marrowby': ['flood', 'storm', 'wind', 'temperature', 'air_quality'], 'pl-cinderhorn-pass': ['winter', 'wind'],
  'pl-wren-lake': ['flood', 'storm', 'winter', 'wind', 'temperature', 'fire', 'air_quality', 'other'], 'pl-port-brindle': ['flood', 'storm', 'wind', 'temperature', 'other'] };
const SAVED = [['pl-marrowby', '2025-01-01', '9999'], ['pl-cinderhorn-pass', '2025-01-01', '9999'], ['pl-wren-lake', '2025-05-17', '2025-10-26'],
  ['pl-wren-lake', '2026-05-09', '2026-10-18'], ['pl-wren-lake', '2026-11-10', '9999'], ['pl-port-brindle', '2025-07-02', '2025-07-07']];
const PLACE_ZONES = { 'pl-wren-lake': ['z-wren'], 'pl-quillmere': ['z-quill-valley'], 'pl-cinderhorn-pass': ['z-quill-high', 'z-cinder'], 'pl-port-brindle': ['z-saltgrass-coast'],
  'pl-marrowby': ['z-saltgrass-coast', 'z-marrow'], 'pl-tamsin-heights': ['z-tamsin', 'z-saltgrass-inland'] };
function keep(a) {
  const [, phen, sig] = a.vtec.split('.'), date = a.messages[0].sent_at.slice(0, 10);
  if (sig === 'S' || ['SU', 'BH', 'TS', 'RP', 'HS'].includes(phen)) return false;
  return SAVED.some(([p, from, to]) => date >= from && date <= to && (sig !== 'Y' || RULE[p].includes(a.category)) && PLACE_ZONES[p].some(z => a.zone_ids.includes(z)));
}

// ---- the conversion ------------------------------------------------------------------------------------------------
// The three detailed days keep the fixture's 48 hours and 7 days; every other issuance the archive's 24 hours and 5 days.
const RECENT = Date.parse('2026-11-01T00:00:00Z');
const core = ({ dewpoint_c, humidity, sky_cover, wind_dir, ...rest }) => rest;
const detailed = t => t >= Date.parse('2026-11-19T00:00:00Z') && t < Date.parse('2026-11-21T04:00:00Z');
function convert(raw, rawInfo) {
  const S = raw.schedule, forecasts = {}, guidance = {}, observations = {}, air = {}, problems = [];
  const pfmOf = new Map(raw.pfm.map(p => [p.product_id + '|' + p.point, p])), zfps = raw.zfp;
  // For each scheduled time, the newest product at or before it (the collector kept exactly those).
  const newest = (list, t, pred) => list.filter(x => pred(x) && Date.parse(x.utc) <= t).sort((a, b) => Date.parse(b.utc) - Date.parse(a.utc))[0] ?? null;
  for (const [letter, when] of S.pfo) {
    const placeId = BY_LETTER[letter], m = MAP[placeId], t = Date.parse(when + ':00Z'), key = placeId + '|' + new Date(t).toISOString();
    const pfm = newest(raw.pfm, t, x => x.point === m.point), zfp = newest(zfps, t, x => x.zone === m.zfp);
    if (!pfm || !zfp) { problems.push('no products for ' + key); continue; }
    const p = parsePfm(pfm.text, pfm.utc), first = Math.ceil(t / HOUR) * HOUR, [h, d] = detailed(t) ? [48, 7] : [24, 5];
    // Issuances before November 2026 keep the core hourly fields: the seed must fit in one MCP message.
    const hourly = pfmHours(p, first, h, m.tz).map(r => (t >= RECENT ? r : core(r))), daily = pfoDaily(p, zfp, localDate(t, m.tz), d, m.tz);
    if (!hourly.length || !daily.length) { problems.push('empty rows for ' + key + ' (' + hourly.length + ' h, ' + daily.length + ' d)'); continue; }
    forecasts[key] = { pfm: pfm.product_id, zfp: zfp.product_id, urls: [IEM + '/api/1/nwstext/' + pfm.product_id, IEM + '/api/1/nwstext/' + zfp.product_id], hourly, daily };
  }
  for (const entry of raw.mos) {
    const placeId = BY_LETTER[entry.place], m = MAP[placeId], t = Date.parse(entry.at), key = placeId + '|' + new Date(t).toISOString();
    const [h, d] = detailed(t) ? [48, 7] : [24, 5], hourly = mosHours(entry, Math.ceil(t / HOUR) * HOUR, h, m.tz), daily = mosDaily(entry, localDate(t, m.tz), d, m.tz);
    if (!hourly.length || !daily.length) { problems.push('empty guidance for ' + key); continue; }
    guidance[key] = { station: entry.station, runtime: entry.runtime, urls: [IEM + '/api/1/mos.json?station=' + entry.station + '&model=GFS&runtime=' + entry.runtime], hourly, daily };
  }
  const asos = Object.fromEntries(Object.entries(raw.asos).map(([st, csv]) => [st, asosIndex(csv)]));
  for (const [letter, when] of S.obs) {
    const placeId = BY_LETTER[letter], m = MAP[placeId], t = Date.parse(when + ':00Z'), key = placeId + '|' + new Date(t).toISOString();
    const o = observationAt(asos[m.station] ?? [], t);
    if (!o) { problems.push('no report near ' + key); continue; }
    observations[key] = { station: 'K' + m.station, ...o, urls: [IEM + '/cgi-bin/request/asos.py?station=' + m.station + '&data=all&tz=Etc/UTC&format=onlycomma&year1=' + o.report_utc.slice(0, 4) + '&month1=' + +o.report_utc.slice(5, 7) + '&day1=' + +o.report_utc.slice(8, 10) + '&year2=' + o.report_utc.slice(0, 4) + '&month2=' + +o.report_utc.slice(5, 7) + '&day2=' + +o.report_utc.slice(8, 10)] };
  }
  const airByKey = new Map(raw.airnow.map(x => [x.date + '|' + x.area, x]));
  for (const [letter, date] of S.aq) {
    const placeId = BY_LETTER[letter], m = MAP[placeId], x = airByKey.get(date + '|' + m.area), key = placeId + '|' + date;
    const rows = x ? airRows(x.lines, date, 7) : [];
    const forecasts = x ? x.lines.filter(l => { const f = l.split('|'); return f[5] === 'F' && mdy(f[0]) === date; }).length : 0;
    if (!rows.length) { problems.push((forecasts ? 'only categories, no AQI, in the air-quality forecast for ' : 'no air-quality forecast for ') + key + ' (' + m.area + ')'); continue; }
    air[key] = { area: m.area, urls: [x.url], rows: rows.map(r => r.row), derived: rows.filter(r => r.derived).map(r => r.row.date) };
  }
  const threads = raw.vtec.map(thread).filter(Boolean).sort((a, b) => (a.messages[0].sent_at < b.messages[0].sent_at ? -1 : 1));
  const alerts = threads.filter(keep);
  return {
    schema: 'rainshadow.noaa-records.v1', collected_at: raw.collected_at, raw: rawInfo,
    mapping: { places: Object.fromEntries(Object.entries(MAP).map(([id, m]) => [id, { forecast_point: m.point + ' (NWS ' + m.wfo + ' Point Forecast Matrices)', zone_forecast: m.zfp, station: 'K' + m.station, air_quality_area: m.area }])), zones: ZONES },
    names: NAMES, forecasts, guidance, observations, air, alerts,
    counts: { forecasts: Object.keys(forecasts).length, guidance: Object.keys(guidance).length, observations: Object.keys(observations).length, air: Object.keys(air).length, alerts: alerts.length, alert_messages: alerts.reduce((n, a) => n + a.messages.length, 0), alert_events: raw.vtec.length, threads: threads.length },
    problems: [...problems, ...leftovers({ forecasts, alerts })],
  };
}

// Capitalised words left in the converted words that are neither the fictional names nor ordinary words: a real
// name the list above does not cover yet. Reported as problems; the committed records have none.
const ALLOWED = new Set(('Wren Lake Basin Quillmere Valley High Country Cinderhorn Pass Corridor Saltgrass Coast Marrowby Bay Shore Inland Valleys Tamsin Heights Port Brindle '
  + 'Public Forecast Office County Range Ranges Peak Peaks Wilderness Foothills Mountains Divide Southern Ridge North South Basin Thimble Harebell Quarrel Lantern Tinder Shoreline Park '
  + 'Until Up Gusty Damaging West East Conditions Roads Southwest Southeast Northwest Northeast Minor Moderate Major Sub Highway Numerous Dangerously Significant Slick Car Daytime Southerly '
  + 'Consider Hypothermia Through Wet Considerable Prolonged Prepare Now Near Rainfall Periods Approaches Dangerous Flash Flooding Waves Hazards Beach Statement '
  + 'Rising Hydration Drink Wear Try Beat Cooler Colder Ensure You Warnings Cover Mild However Creeks Heaviest Anyone Everyone Warmer Extensive Lingering Strongest More Frostbite While '
  + 'Accumulating Therefore Highest There Correction Hottest Sneaker Even Many Unsheltered Sensitive Nighttime First Mid Damage Criteria Thus Still Fasten Lighter Despite Marine Better').split(' '));
const COMMON = /^(The|This|That|These|Those|It|Its|A|An|In|On|At|Of|For|To|From|With|And|Or|But|Be|Is|Are|Was|If|Do|Don't|Use|Stay|Avoid|Make|Take|Keep|Check|Monitor|Travel|Expect|Plan|Secure|Remember|Never|Visit|Call|Slow|Please|Turn|Allow|Drive|People|Persons|Additional|Details|What|Where|When|Impacts|Snow|Rain|Highs?|Lows?|Winds?|Chance|Sunny|Mostly|Partly|Cloudy|Clear|Patchy|Areas|Scattered|Isolated|Showers?|Freezing|Dense|Fog|Gusts?|Light|Heavy|Total|Blowing|Strong|Very|Locally|Temperatures?|Frost|Hard|Cold|Hot|Extreme|Excessive|Flood|Coastal|High|Low|Sea|Weather|Watch|Warning|Advisory|Winter|Storm|Fire|Red|Flag|Heat|Freeze|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|January|February|March|April|May|June|July|August|September|October|November|December|Today|Tonight|Night|Afternoon|Evening|Morning|Overnight|Breezy|Windy|Smoke|Haze|Drizzle|Thunderstorms?|Slight|Likely|Occasional|Widespread|Snowfall|Accumulations?|Little|No|New|Around|Mainly|Becoming|Then|Not|Some|Any|All|Most|Much|Few|Several|Hot|Warm|Cool|Dry|Humid|Air|Quality|Wind|Chill|Ice|Sleet|Hail|Lightning|Power|Outages?|Trees|Tree|Limbs|Visibility|Visibilities|Travel|Plan|Those|Outdoor|Burning|Outdoors|Take|Children|Pets|Water|Tides?|Tidal|King|Rip|Currents?|Surf|Large|Elevated|Brief|Remain|Continue|Additional|Specific|Isolated|Tonight)$/;
function leftovers({ forecasts, alerts }) {
  const texts = [];
  for (const f of Object.values(forecasts)) for (const d of f.daily) texts.push(d.headline, d.summary, d.night_headline || '', d.night_summary || '');
  for (const a of alerts) for (const m of a.messages) texts.push(m.headline, m.description, m.instruction || '');
  const found = new Map();
  for (const t of texts) for (const m of t.matchAll(/\b[A-Z][a-z]+\b/g)) { const w = m[0]; if (!ALLOWED.has(w) && !COMMON.test(w)) found.set(w, (found.get(w) || 0) + 1); }
  return [...found].sort((a, b) => b[1] - a[1]).map(([w, n]) => 'word left in the texts: ' + w + ' (' + n + ')');
}

function main() {
  const args = process.argv.slice(2), file = args[args.indexOf('--raw') + 1];
  if (!args.includes('--raw') || !file) { console.error('usage: node dev/noaa.cjs --raw rainshadow-noaa-raw-*.json.gz [--check]'); process.exit(2); }
  const bytes = fs.readFileSync(file), raw = JSON.parse(zlib.gunzipSync(bytes).toString('utf8'));
  const info = { file: path.basename(file), bytes: bytes.length, sha256: crypto.createHash('sha256').update(bytes).digest('hex'), collected_at: raw.collected_at, sources: raw.sources };
  const records = convert(raw, info), text = JSON.stringify(records) + '\n';
  if (args.includes('--check')) {
    if (!fs.existsSync(OUT) || zlib.gunzipSync(fs.readFileSync(OUT)).toString('utf8') !== text) { console.error(path.relative(ROOT, OUT) + ' differs from a fresh conversion.'); process.exit(1); }
    console.log(path.relative(ROOT, OUT) + ' matches a fresh conversion of ' + info.file + '.'); return;
  }
  fs.mkdirSync(path.dirname(OUT), { recursive: true }); fs.writeFileSync(OUT, zlib.gzipSync(text, { level: 9 }));
  console.log('Wrote ' + path.relative(ROOT, OUT) + ' (' + text.length + ' bytes of JSON): ' + JSON.stringify(records.counts) + (records.problems.length ? '; ' + records.problems.length + ' problems: ' + records.problems.join('; ') : ''));
}
if (require.main === module) main();
module.exports = { MAP, ZONES, convert, parsePfm, pfmHours, zfpPeriods, periodHalves, thread, airRows, observationAt, asosIndex };
