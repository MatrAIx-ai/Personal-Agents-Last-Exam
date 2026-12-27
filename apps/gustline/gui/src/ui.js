// DOM helpers, formatting, names and pictures shared by the Gustline pages. No business rules live here:
// every number shown comes from a Gustline read.

export function h(tag, attrs = {}, ...children) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === false || v == null) continue;
    if (k === 'class') n.className = v;
    else if (k === 'style') n.style.cssText = v; // the Host's CSP blocks style attributes, not the CSSOM
    else if (k.startsWith('on') && typeof v === 'function') n.addEventListener(k.slice(2), v);
    else if (k === 'value' && 'value' in n) n.value = v;
    else n.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat(Infinity)) if (c != null && c !== false) n.append(c instanceof Node ? c : document.createTextNode(String(c)));
  return n;
}
export const link = (href, attrs, ...children) => h('a', {href, ...attrs}, ...children);
export const words = s => String(s ?? '').replace(/_/g, ' ');
export const titleCase = s => words(s).replace(/\b\w/g, c => c.toUpperCase());
export const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;

// ---- Times. The App renders every time in the place's zone ("2026-10-09T09:30:00-07:00"); the page shows
// that wall-clock time with the zone's abbreviation, never the browser's zone. ----
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export function wall(text) {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(text || '');
  if (!m) return null;
  const wd = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).getUTCDay();
  return {y: +m[1], mo: +m[2], d: +m[3], H: m[4] === undefined ? 12 : +m[4], M: m[5] === undefined ? 0 : +m[5], date: `${m[1]}-${m[2]}-${m[3]}`, weekday: WEEKDAYS[wd]};
}
export function zoneAbbr(iso, tz) {
  try { return new Intl.DateTimeFormat('en-US', {timeZone: tz, timeZoneName: 'short'}).formatToParts(new Date(iso)).find(p => p.type === 'timeZoneName').value; }
  catch { return ''; }
}
export const clock = (w, lower = true) => { const ap = w.H < 12 ? 'am' : 'pm'; return `${(w.H + 11) % 12 + 1}${w.M ? ':' + String(w.M).padStart(2, '0') : ''}${lower ? ' ' + ap : ' ' + ap.toUpperCase()}`; };
// "1:00 pm PDT Oct 9, 2026"
export function stamp(iso, tz) {
  const w = wall(iso);
  return w ? `${(w.H + 11) % 12 + 1}:${String(w.M).padStart(2, '0')} ${w.H < 12 ? 'am' : 'pm'} ${zoneAbbr(iso, tz)} ${MONTHS[w.mo - 1]} ${w.d}, ${w.y}` : '—';
}
// "Oct 9, 2026"
export const dayStamp = iso => { const w = wall(iso); return w ? `${MONTHS[w.mo - 1]} ${w.d}, ${w.y}` : '—'; };
// A UTC offset ("-07:00") of a time zone at an instant.
function offsetAt(instant, tz) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', {timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit'})
    .formatToParts(new Date(instant)).map(x => [x.type, x.value]));
  return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second) - Math.floor(instant / 1000) * 1000;
}
// A wall-clock time typed in a form ("2026-10-09T07:00") as the App's time in a zone ("2026-10-09T07:00:00-07:00").
export function zonedTime(local, tz) {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(local || '');
  if (!m) return null;
  const guess = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  const off = offsetAt(guess - offsetAt(guess, tz), tz), mins = Math.round(off / 60000), a = Math.abs(mins);
  return `${local}:00${mins < 0 ? '-' : '+'}${String(Math.floor(a / 60)).padStart(2, '0')}:${String(a % 60).padStart(2, '0')}`;
}
// "7:00 am" for a wall-clock "07:00".
export const clockOf = hm => { const [H, M] = String(hm || '0:0').split(':').map(Number); return clock({H, M: M || 0}).replace(/^(\d+) /, '$1:00 '); };
// "Fri, Oct 9"
export const shortDay = iso => { const w = wall(iso); return w ? `${w.weekday.slice(0, 3)}, ${MONTHS[w.mo - 1]} ${w.d}` : '—'; };
export const monthName = ym => { const [y, m] = ym.split('-'); return `${['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][+m - 1]} ${y}`; };
export const addDays = (date, n) => new Date(Date.parse(date + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
export const addMonths = (ym, n) => { const [y, m] = ym.split('-').map(Number), t = y * 12 + (m - 1) + n; return `${Math.floor(t / 12)}-${String(t % 12 + 1).padStart(2, '0')}`; };
// An instant `hours` after an App time, rendered back with that time's own offset (good within one zone offset).
export function shift(iso, hours) {
  const off = (iso.match(/([+-]\d{2}:\d{2}|Z)$/) || ['+00:00'])[0], t = new Date(Date.parse(iso) + hours * 3600e3);
  const mins = off === 'Z' ? 0 : (off[0] === '-' ? -1 : 1) * (+off.slice(1, 3) * 60 + +off.slice(4, 6));
  return new Date(t.getTime() + mins * 60e3).toISOString().slice(0, 19) + (off === 'Z' ? '+00:00' : off);
}
// Midnight at the start of a local date, with the offset of a reference time in the same zone.
export const localMidnight = (date, ref) => `${date}T00:00:00${(ref.match(/([+-]\d{2}:\d{2})$/) || ['+00:00'])[0]}`;

// ---- Units: the App returns values in the account's units (temp_f or temp_c, ...). ----
export function unitsOf(units) {
  const us = units === 'us';
  return {us, temp: us ? 'temp_f' : 'temp_c', feels: us ? 'feels_like_f' : 'feels_like_c', dew: us ? 'dew_point_f' : 'dew_point_c',
    wind: us ? 'wind_mph' : 'wind_kph', gust: us ? 'gust_mph' : 'gust_kph', vis: us ? 'visibility_mi' : 'visibility_km', precip: us ? 'precip_in' : 'precip_mm',
    high: us ? 'high_f' : 'high_c', low: us ? 'low_f' : 'low_c', T: us ? '°F' : '°C', other: us ? '°C' : '°F', W: us ? 'mph' : 'km/h', V: us ? 'mi' : 'km', P: us ? 'in' : 'mm'};
}
export const round = v => (typeof v === 'number' ? Math.round(v) : null);
export const otherTemp = (v, us) => (typeof v !== 'number' ? null : us ? Math.round((v - 32) * 5 / 9) : Math.round(v * 9 / 5 + 32));
// Coordinates are always shown to two decimals.
export const latLon = p => `${p.latitude.toFixed(2)}°N ${Math.abs(p.longitude).toFixed(2)}°W`;
export const elevation = (p, us) => (us ? `${Math.round(p.elevation_m * 3.281)} ft` : `${p.elevation_m} m`);
const DIRS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
export const compass = deg => (typeof deg === 'number' ? DIRS[Math.round(((deg % 360) + 360) % 360 / 22.5) % 16] : '');
export const show = (v, suffix = '') => (v === null || v === undefined ? '—' : `${v}${suffix}`);

// ---- Names for API keys ----
export const PROVIDERS = {regional_office: 'NWS forecast office', gustline: 'Gustline model'};
export const providerName = p => PROVIDERS[p] || titleCase(p);
export const eventName = e => titleCase(e);
// Severity colours for alerts (used in the hazards map legend and the alert list).
export const EVENT_COLORS = {flood_watch: '#2e8b57', flood_warning: '#00ff00', severe_thunderstorm_watch: '#db7093', severe_thunderstorm_warning: '#ffa500',
  heat_advisory: '#ff7f50', excessive_heat_warning: '#c71585', wind_advisory: '#d2b48c', winter_storm_warning: '#ff69b4', red_flag_warning: '#ff1493',
  air_quality_alert: '#808080', smoke_advisory: '#f0e68c', area_closure: '#708090',
  // NWS hazard map colours
  flash_flood_warning: '#8b0000', flood_advisory: '#00ff7f', tornado_watch: '#ffff00', tornado_warning: '#ff0000', extreme_heat_warning: '#c71585',
  extreme_heat_watch: '#800000', high_wind_warning: '#daa520', high_wind_watch: '#b8860b', lake_wind_advisory: '#d2b48c', blowing_dust_advisory: '#bdb76b',
  dust_storm_warning: '#ffe4c4', winter_storm_watch: '#4682b4', winter_weather_advisory: '#7b68ee', blizzard_warning: '#ff4500', ice_storm_warning: '#8b008b',
  cold_weather_advisory: '#afeeee', extreme_cold_warning: '#0000ff', extreme_cold_watch: '#5f9ea0', freeze_warning: '#483d8b', freeze_watch: '#00ffff',
  frost_advisory: '#6495ed', fire_weather_watch: '#ffdead', dense_fog_advisory: '#708090', dense_smoke_advisory: '#f0e68c', beach_hazards_statement: '#40e0d0',
  rip_current_statement: '#40e0d0'};

// ---- Sky pictures: a licensed photograph for each kind of sky, chosen from the forecast's own words. ----
export function skyKind(text, night) {
  const t = String(text || '').toLowerCase();
  if (/thunder/.test(t)) return night ? 'night_thunder' : 'thunder';
  if (/snow|flurr|sleet/.test(t)) return 'snow';
  if (/rain|shower|drizzle|wet/.test(t)) return 'rain';
  if (/smoke|haze/.test(t)) return 'smoke';
  if (/fog|mist/.test(t)) return 'fog';
  if (night) return /mostly cloudy|cloudy|overcast/.test(t) && !/partly/.test(t) ? 'night_cloudy' : /partly/.test(t) ? 'night_partly' : 'night_clear';
  if (/mostly cloudy|^cloudy|overcast/.test(t)) return 'cloudy';
  if (/partly/.test(t)) return 'partly_sunny';
  if (/mostly sunny|mostly clear/.test(t)) return 'mostly_sunny';
  return 'sunny';
}
// Each kind has three photographs; `variant` 0–2 picks one, so neighbouring periods with the same sky differ.
export const skyPicture = (kind, alt, variant = 0) => h('img', {class: 'sky', src: `/assets/sky/${kind}${variant % 3 ? '-' + (variant % 3 + 1) : ''}.jpg`, alt, width: 86, height: 86});
// The short words under a forecast picture: the first sentence of the period's text, e.g. "Mostly Sunny".
export const shortText = text => titleCase(String(text || '').split('.')[0]);

// ---- Canvas drawing (SVG is disabled by the App's content policy). Painted once laid out, and on resize. ----
export function canvas(cls, label, draw, attrs = {}) {
  const c = h('canvas', {class: cls, role: 'img', 'aria-label': label, ...attrs});
  const paint = () => {
    const w = c.clientWidth, hh = c.clientHeight;
    if (!w || !hh) return;
    const k = devicePixelRatio || 1;
    c.width = w * k; c.height = hh * k;
    const g = c.getContext('2d'); g.scale(k, k); g.clearRect(0, 0, w, hh); draw(g, w, hh);
  };
  new ResizeObserver(paint).observe(c);
  c.repaint = paint; // for drawings whose data (map outlines, tiles) arrive after the page is shown
  return c;
}

// ---- Page parts in the weather.gov layout language ----
export const panel = (title, body, attrs = {}) => h('section', {class: 'panel', ...attrs}, title ? h('div', {class: 'panel-heading'}, title) : null, h('div', {class: 'panel-body'}, body));
export const field = (label, control, hint) => h('label', {class: 'field'}, h('span', {class: 'field-label'}, label), control, hint ? h('small', {class: 'hint'}, hint) : null);
export const errorBox = () => h('p', {class: 'form-error', role: 'alert', hidden: true});
export function showError(box, error) { box.textContent = error.message; box.hidden = false; box.dataset.code = error.code || 'error'; }
export const failure = (title, error) => h('div', {class: 'notice'}, h('strong', {}, title + ': '), error.message || String(error));

// ---- Present weather and sky reports (METAR codes) in weather.gov's words ----
const WX = {DZ: 'Drizzle', RA: 'Rain', SN: 'Snow', SG: 'Snow Grains', IC: 'Ice Crystals', PL: 'Ice Pellets', GR: 'Hail', GS: 'Small Hail', UP: 'Unknown Precip',
  BR: 'Fog/Mist', FG: 'Fog', FU: 'Smoke', VA: 'Volcanic Ash', DU: 'Dust', SA: 'Sand', HZ: 'Haze', PY: 'Spray', PO: 'Dust Whirls', SQ: 'Squalls', FC: 'Funnel Cloud', SS: 'Sandstorm', DS: 'Duststorm'};
const WX_DESC = {MI: 'Shallow', PR: 'Partial', BC: 'Patches of', DR: 'Low Drifting', BL: 'Blowing'};
function wxToken(t) {
  const m = /^(-|\+|VC)?(MI|PR|BC|DR|BL|SH|TS|FZ)?((?:[A-Z]{2})*)$/.exec(t);
  if (!m) return t;
  const [, inten, desc] = m, ph = (m[3].match(/../g) || []).map(c => WX[c] || c);
  let text;
  if (desc === 'SH') text = !ph.length || (ph.length === 1 && ph[0] === 'Rain') ? 'Showers' : ph.join(' ') + ' Showers';
  else if (desc === 'TS') text = ['Thunderstorm', ...ph].join(' ');
  else if (desc === 'FZ') text = 'Freezing ' + (ph.join(' ').replace('Fog/Mist', 'Fog') || 'Rain');
  else text = [WX_DESC[desc], ...ph].filter(Boolean).join(' ');
  if (inten === '-') text = 'Light ' + text; else if (inten === '+') text = 'Heavy ' + text; else if (inten === 'VC') text += ' in Vicinity';
  return text;
}
// "-RA BR" → "Light Rain Fog/Mist"; '' when there is no present weather.
export const wxWords = code => String(code || '').trim().split(/\s+/).filter(Boolean).map(wxToken).join(' ');
// "FEW025 BKN040" → "Mostly Cloudy" (the most covering layer); CLR/SKC → Fair (Clear at night).
export function skyWords(sky, night = false) {
  const s = String(sky || '').toUpperCase();
  if (!s.trim()) return '';
  if (/\b(OVC|VV)/.test(s)) return 'Overcast';
  if (/\bBKN/.test(s)) return 'Mostly Cloudy';
  if (/\bSCT/.test(s)) return 'Partly Cloudy';
  if (/\bFEW/.test(s)) return 'A Few Clouds';
  return night ? 'Clear' : 'Fair';
}
// The picture kind for weather.gov's observation words.
export const obsKind = (text, night) => skyKind(text === 'A Few Clouds' ? 'mostly sunny' : text === 'Fair' || text === 'Clear' ? 'sunny' : /Dust|Sand/.test(text) ? 'haze' : text, night);
// The picture for a hazard product, from its event name.
export function hazardKind(event) {
  const e = String(event || '');
  if (/fog/.test(e)) return 'fog';
  if (/smoke|air_quality/.test(e)) return 'smoke';
  if (/winter|snow|blizzard|ice|freeze|frost|cold/.test(e)) return 'snow';
  if (/flood|rain/.test(e)) return 'rain';
  if (/thunder|tornado/.test(e)) return 'thunder';
  if (/heat/.test(e)) return 'sunny';
  return 'cloudy';
}
// NWS wind chill (°F, mph); null unless temperature ≤ 50 °F and wind > 3 mph.
export function windChillF(tf, mph) {
  if (typeof tf !== 'number' || typeof mph !== 'number' || tf > 50 || mph <= 3) return null;
  const v = Math.pow(mph, 0.16);
  return 35.74 + 0.6215 * tf - 35.75 * v + 0.4275 * tf * v;
}
// NWS heat index (°F) from temperature and relative humidity; null below 80 °F.
export function heatIndexF(tf, rh) {
  if (typeof tf !== 'number' || typeof rh !== 'number' || tf < 80) return null;
  return -42.379 + 2.04901523 * tf + 10.14333127 * rh - 0.22475541 * tf * rh - 0.00683783 * tf * tf - 0.05481717 * rh * rh + 0.00122874 * tf * tf * rh + 0.00085282 * tf * rh * rh - 0.00000199 * tf * tf * rh * rh;
}
// A page-level unit override (?unit=si / ?unit=us): the reads come in the account's units, and this turns a
// record's fields into the other system (temp_f ↔ temp_c, wind_mph ↔ wind_kph, visibility_mi ↔ _km, precip_in ↔ _mm).
const TO_METRIC = [[/_f$/, '_c', v => (v - 32) * 5 / 9], [/_mph$/, '_kph', v => v * 1.609344], [/_mi$/, '_km', v => v * 1.609344], [/_in$/, '_mm', v => v * 25.4]];
const TO_US = [[/_c$/, '_f', v => v * 9 / 5 + 32], [/_kph$/, '_mph', v => v / 1.609344], [/_km$/, '_mi', v => v / 1.609344], [/_mm$/, '_in', v => v / 25.4]];
export function convertRecord(rec, from, to) {
  if (from === to || !rec || typeof rec !== 'object') return rec;
  const rules = to === 'us' ? TO_US : TO_METRIC, out = {};
  for (const [k, v] of Object.entries(rec)) {
    const r = typeof v === 'number' ? rules.find(([re]) => re.test(k)) : null;
    if (r) out[k.replace(r[0], r[1])] = Math.round(r[2](v) * 100) / 100; else out[k] = v;
  }
  return out;
}
// The page's unit system: ?unit=si / ?unit=us, else the account's (as a read reports it in `units`).
export const pageUnits = (ctx, account) => { const q = ctx.query.get('unit'); return q === 'si' ? 'metric' : q === 'us' ? 'us' : account || 'us'; };
// A wind speed in the account's unit (mph or km/h) as mph, knots, km/h or m/s.
export const windIn = (v, us, unit) => { if (typeof v !== 'number') return null; const mph = us ? v : v / 1.609344; return unit === 'kt' ? mph / 1.150779 : unit === 'kmh' ? mph * 1.609344 : unit === 'ms' ? mph * 0.44704 : mph; };
// "302 PM PDT Fri Oct 9 2026", the time line of a weather.gov text product.
export function productTime(iso, tz) {
  const w = wall(iso);
  return `${(w.H + 11) % 12 + 1}${String(w.M).padStart(2, '0')} ${w.H < 12 ? 'AM' : 'PM'} ${zoneAbbr(iso, tz)} ${w.weekday.slice(0, 3)} ${MONTHS[w.mo - 1]} ${w.d} ${w.y}`;
}
// "18 Nov 08:53 AM PST", the "Last update" of current conditions on a point forecast.
export function obStamp(iso, tz) {
  const w = wall(iso);
  return `${w.d} ${MONTHS[w.mo - 1]} ${String((w.H + 11) % 12 + 1).padStart(2, '0')}:${String(w.M).padStart(2, '0')} ${w.H < 12 ? 'AM' : 'PM'} ${zoneAbbr(iso, tz)}`;
}
// "9am PST Nov 18, 2026", the "Forecast Valid" times of a point forecast.
export const validStamp = (iso, tz) => { const w = wall(iso); return `${clock(w).replace(' ', '')} ${zoneAbbr(iso, tz)} ${MONTHS[w.mo - 1]} ${w.d}, ${w.y}`; };
// "National Weather Service Sacramento CA" → "NWS Sacramento, CA", as product pages say who issued them.
export const issuedBy = issuer => String(issuer || '').replace(/^National Weather Service\s+/, 'NWS ').replace(/ ([A-Z]{2})$/, ', $1');
// A wind as weather.gov writes it in current conditions and observation tables: "SW 12 G 24", "Calm".
export function windWords(dirDeg, speed, gust) {
  if (typeof speed !== 'number') return '';
  const s = Math.round(speed), g = typeof gust === 'number' && Math.round(gust) > s ? Math.round(gust) : null;
  if (s === 0 && !g) return 'Calm';
  return `${compass(dirDeg) || 'Vrbl'} ${s}${g ? ' G ' + g : ''}`;
}
// A file the page generates (the XML of the shown forecast hours), offered as a download link.
export function downloadLink(text, filename, type, attrs, ...children) {
  const url = URL.createObjectURL(new Blob([text], {type}));
  return h('a', {href: url, download: filename, ...attrs}, ...children);
}
