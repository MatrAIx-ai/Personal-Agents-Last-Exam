// Forecast pages, modelled on forecast.weather.gov: the point forecast (MapClick.php), its Text Only and
// Printable versions, the hourly weather graph and the tabular forecast, and the office's text products on
// product.php's layout (forecast discussion, zone forecast, fire weather planning forecast, nearshore marine).
// The Host answers one call at a time, so each page reads only what it shows: the point forecast, its text and
// printable versions, the graph and the table each make one read (forecast.point), a product page one.
import {read, attempt} from '/src/bridge.js';
import {h, link, titleCase, wall, stamp, shortDay, shift, zoneAbbr, clock, unitsOf, round, otherTemp, compass, show, PROVIDERS, providerName,
  eventName, EVENT_COLORS, skyKind, skyPicture, canvas, panel, failure, latLon, wxWords, skyWords, obsKind, hazardKind, windChillF, heatIndexF, convertRecord,
  pageUnits, windIn, productTime, obStamp, validStamp, issuedBy, windWords, downloadLink} from '/src/ui.js';
import {locatorMap, zoneMiniMap} from '/src/maps.js';

// ---- Shared reads ----
export const DEFAULT = 'regional_office';
const explicitProvider = ctx => (PROVIDERS[ctx.query.get('provider')] ? ctx.query.get('provider') : null);
const earlier = (a, b) => (Date.parse(a) <= Date.parse(b) ? a : b), later = (a, b) => (Date.parse(a) >= Date.parse(b) ? a : b);
export const feet = m => Math.round(m * 3.281);
// The place with its zone, forecast office and observing station (places.get).
export async function placeOf(id) { return read('gustline.places.get', {place_id: id}); }
// The office of a place's zone, for the footer and the "Local" menu entry.
export const officeOf = pg => (pg.zone && pg.zone.office ? {place_id: pg.place.place_id, ...pg.zone.office} : null);
// The alerts that affect a place (by status, with the detail asked for), newest first; the read also tells the run's time.
export async function alertsOf(pid, extra = {}) {
  const r = await read('gustline.alerts.list', {place_id: pid, ...extra});
  return {asOf: r.as_of, place: r.place, alerts: [...r.alerts].sort((a, b) => Date.parse(b.version.issued_at) - Date.parse(a.version.issued_at))};
}
export const live = a => a.status === 'active' || a.status === 'upcoming';

// The query a page's links carry: the forecast source when it is not the office's, and a page-level unit choice.
function linkQuery(ctx, provider, extra = {}) {
  const p = new URLSearchParams();
  if (provider && provider !== DEFAULT) p.set('provider', provider);
  const unit = ctx.query.get('unit'); if (unit === 'si' || unit === 'us') p.set('unit', unit);
  for (const [k, v] of Object.entries(extra)) if (v == null) p.delete(k); else p.set(k, v);
  const s = p.toString();
  return s ? '?' + s : '';
}
const withParam = (ctx, base, key, value) => { const p = new URLSearchParams(ctx.query); if (value == null) p.delete(key); else p.set(key, value); const s = p.toString(); return base + (s ? '?' + s : ''); };

// Everything a point forecast shows, in one read (forecast.point): the place with its zone, office and station, the
// run's time, the current issuance's hours (to 72 hours) and days, its products, the latest observation and the
// alerts in effect or expected. The office's forecast is the default, as on weather.gov; a place no office forecast
// covers falls back to the model (a second read).
export async function pointOf(ctx) {
  const pid = ctx.params[0], explicit = explicitProvider(ctx);
  let r = await read('gustline.forecast.point', {place_id: pid, provider: explicit || DEFAULT});
  if (!r.forecast && !explicit && r.other_providers_available.includes('gustline')) r = await read('gustline.forecast.point', {place_id: pid, provider: 'gustline'});
  const account = r.units || 'us', units = pageUnits(ctx, account), conv = x => convertRecord(x, account, units), asOf = r.as_of, fc = r.forecast;
  const f = !fc ? {error: {message: `No forecast from ${providerName(explicit || DEFAULT)} has been issued for this place yet.`}, provider: explicit || DEFAULT, asOf, units, u: unitsOf(units), others: r.other_providers_available}
    : {provider: fc.provider, asOf, issuedAt: fc.issued_at, validFrom: fc.valid_from, validTo: fc.valid_to, products: fc.products || [],
      // Hours from the current one on, days from today on.
      hourly: fc.hourly.filter((x, i, all) => Date.parse((all[i + 1] || x).start) > Date.parse(asOf) || Date.parse(x.start) >= Date.parse(asOf)).map(conv),
      daily: fc.daily.filter(d => d.date >= asOf.slice(0, 10)).map(conv), others: r.other_providers_available, units, account, u: unitsOf(units)};
  return {pg: {place: r.place, zone: r.zone, station: r.station}, f, asOf, units, u: unitsOf(units), latest: r.latest_observation ? conv(r.latest_observation) : null,
    alerts: r.alerts, marine: !!fc && (fc.products || []).some(x => x.kind === 'marine')};
}

// Short words for some hours ("Chance Rain", "Rain Likely", "Patchy Fog"), else their sky ("Mostly Cloudy", "Clear").
const TYPE_WORDS = {rain: 'Rain', showers: 'Showers', drizzle: 'Drizzle', snow: 'Snow', thunder: 'T-storms', freezing_rain: 'Freezing Rain', sleet: 'Sleet', fog: 'Fog'};
const COVER_WORDS = {slight_chance: 'Slight Chance', chance: 'Chance', isolated: 'Isolated', scattered: 'Scattered', numerous: 'Numerous', areas: 'Areas', patchy: 'Patchy',
  widespread: 'Widespread', occasional: 'Occasional'};
const RANK = {slight_chance: 1, isolated: 1, patchy: 1, chance: 2, scattered: 2, areas: 2, likely: 3, numerous: 3, occasional: 3, definite: 4, widespread: 4};
function hoursWords(hours, night) {
  if (!hours.length) return '';
  let best = null;
  for (const p of hours) for (const w of Array.isArray(p.weather) ? p.weather : []) if (TYPE_WORDS[w.type] && (!best || (RANK[w.coverage] || 0) > (RANK[best.coverage] || 0))) best = w;
  if (best) return best.coverage === 'likely' ? `${TYPE_WORDS[best.type]} Likely` : best.coverage === 'definite' ? TYPE_WORDS[best.type] : `${COVER_WORDS[best.coverage] || ''} ${TYPE_WORDS[best.type]}`.trim();
  const cl = hours.map(p => p.cloud_pct).filter(v => typeof v === 'number');
  if (!cl.length) return '';
  const c = cl.reduce((a, b) => a + b, 0) / cl.length;
  return c < 10 ? (night ? 'Clear' : 'Sunny') : c < 30 ? (night ? 'Mostly Clear' : 'Mostly Sunny') : c < 60 ? (night ? 'Partly Cloudy' : 'Partly Sunny') : c < 85 ? 'Mostly Cloudy' : 'Cloudy';
}
// The words under a period's picture: from its hours, "A then B" when the two halves differ, as weather.gov's
// short forecasts read; without hours, the first words of the period's text.
// The office's own words come first: the tile's short words are the first sentence of the period's text, cut to
// its sky or weather ("Mostly Cloudy then Clearing"), so the tile and the detailed text agree.
const TIME_WORDS = /\b(in the (early |late )?(morning|afternoon|evening)|after midnight|overnight|early|late|this (morning|afternoon|evening))\b/gi;
function textWords(text) {
  const first = String(text || '').split(/\.(\s|$)/)[0];
  const short = part => {
    let t = part.replace(TIME_WORDS, '').replace(/,.*$/, '').replace(/^\s*becoming\s+/i, '').split(/ and | with /i)[0].trim();
    t = t.replace(/^(a )?(slight )?chance of /i, (m, a, sl) => (sl ? 'slight chance ' : 'chance ')).replace(/\s+/g, ' ');
    return titleCase(t.split(' ').slice(0, 3).join(' ').toLowerCase());
  };
  return first.split(/ then /i).map(short).filter(Boolean).slice(0, 2).join(' then ');
}
function shortWords(p) {
  if (p.issued) return textWords(p.text);
  if (p.hours.length >= 2) {
    const half = Math.ceil(p.hours.length / 2), a = hoursWords(p.hours.slice(0, half), p.night), b = hoursWords(p.hours.slice(half), p.night);
    if (a && b && a !== b) return `${a} then ${b}`;
    if (a) return a;
  }
  const first = String(p.text || '').split(/[.,;]| then | with /i)[0].trim();
  return titleCase(first.split(/\s+/).slice(0, 4).join(' ').toLowerCase());
}

// Day and night periods the way a point forecast lists them ("Today", "Tonight", "Saturday", "Saturday Night"):
// day 6 am-6 pm, night 6 pm-6 am, each with its chance of precipitation (the highest hourly chance in the
// period, to the nearest 10% as weather.gov prints it; the day's own chance beyond the hourly forecast).
const hoursOf = (a, b) => (Date.parse(b.start) - Date.parse(a.start)) / 3600e3;
export function periodsOf(f) {
  const today = f.asOf.slice(0, 10), hour = wall(f.asOf).H, out = [], off = (f.asOf.match(/([+-]\d{2}:\d{2})$/) || ['+00:00'])[0];
  const at = (date, H) => `${date}T${String(H).padStart(2, '0')}:00:00${off}`;
  const next = date => new Date(Date.parse(date + 'T12:00:00Z') + 864e5).toISOString().slice(0, 10);
  const hoursIn = (from, to) => f.hourly.filter(p => Date.parse(p.start) >= Date.parse(from) && Date.parse(p.start) < Date.parse(to));
  const pop = (hrs, fallback) => {
    const v = hrs.some(p => typeof p.precip_prob_pct === 'number') ? Math.max(...hrs.filter(p => typeof p.precip_prob_pct === 'number').map(p => p.precip_prob_pct)) : fallback;
    return typeof v === 'number' ? Math.round(v / 10) * 10 : null;
  };
  for (const d of f.daily) {
    const name = d.date === today ? null : wall(d.date).weekday;
    const dayFrom = d.date === today ? later(at(d.date, 6), f.asOf) : at(d.date, 6), nightFrom = d.date === today ? later(at(d.date, 18), f.asOf) : at(d.date, 18);
    const dayHours = hoursIn(dayFrom, at(d.date, 18)), nightHours = hoursIn(nightFrom, at(next(d.date), 6));
    if ((d.date !== today || hour < 18) && (d.day_text || dayHours.length || d.date === today)) out.push({name: name || (hour < 12 ? 'Today' : 'This Afternoon'), night: false, temp: d[f.u.high],
      text: d.day_text || '', issued: !!d.day_text, hours: dayHours, from: dayFrom, to: at(d.date, 18), pop: pop(dayHours, d.day_text ? null : d.precip_prob_pct)});
    if (d.night_text || (nightHours.length > 1 && hoursOf(nightHours[0], nightHours[nightHours.length - 1]) >= 6)) out.push({name: name ? name + ' Night' : 'Tonight', night: true, temp: d[f.u.low],
      text: d.night_text || '', issued: !!d.night_text, hours: nightHours, from: nightFrom, to: at(next(d.date), 6), pop: pop(nightHours, null)});
  }
  for (const [i, p] of out.entries()) {
    p.short = shortWords(p); if (!p.text) p.text = p.short + '.';
    // A high (day) or low (night) the text states as one number ("Lows around 43", "high near 52") is the tile's number too.
    const said = p.issued && (p.night ? /\blows?\s+(?:around|near)\s+(-?\d+)/i : /\bhighs?\s+(?:around|near)\s+(-?\d+)/i).exec(p.text);
    if (said) p.temp = +said[1];
    // The office wrote one period for a day and the night after it (".MONDAY AND MONDAY NIGHT..."): the tiles keep
    // both, and the lists print it once under that name, as issued.
    const day = out[i - 1];
    if (p.night && p.issued && day && !day.night && day.issued && day.text === p.text && day.name && day.name + ' Night' === p.name) {
      p.combined = true; day.listName = `${day.name} and ${p.name}`;
    }
  }
  return out;
}
// The periods as the detailed and text forecasts list them: a combined day-and-night period once, under its name.
export function listed(periods) {
  return periods.filter(p => !p.combined).map(p => (p.listName ? {...p, name: p.listName} : p));
}
// A period's detailed words: the office's words as issued; words made from the hours get "High near 74°F.".
const detailText = (p, u) => (p.issued || p.temp == null ? p.text : `${p.text} ${p.night ? 'Low' : 'High'} near ${show(round(p.temp), u.T)}.`);

// ---- weather.gov's "Local forecast by City, St" box, with its type-ahead list of matching places (each place that is
// also a saved location shows its label, so two points with one name can be told apart). One match opens its
// forecast on Go; several are listed to choose from, as weather.gov lists "Multiple locations were found". ----
async function matches(q) {
  const [found, saved] = await Promise.all([read('gustline.places.search', {query: q}), read('gustline.saved_places.list')]);
  const labels = new Map(saved.saved_places.map(x => [x.place_id, x.label]));
  return found.places.map(p => ({p, note: labels.has(p.place_id) ? labels.get(p.place_id) : `${p.latitude.toFixed(2)}°N ${Math.abs(p.longitude).toFixed(2)}°W`}));
}
export function searchBox(ctx, {example = 'Davis, CA', label = true} = {}) {
  const input = h('input', {type: 'search', id: 'inputstring', name: 'q', placeholder: 'Enter location ...', 'aria-label': 'City, St', autocomplete: 'off', role: 'combobox', 'aria-expanded': 'false', 'aria-controls': 'search-suggest'});
  const suggest = h('ul', {class: 'search-suggest', id: 'search-suggest', role: 'listbox', hidden: true});
  const result = h('div', {class: 'search-result', hidden: true, role: 'status'});
  const help = h('p', {class: 'small location-help', hidden: true}, `Type a city and state, such as “${example}”. Gustline knows the places its forecasts are made for; if several match, choose one from the list.`);
  const clean = v => v.replace(/,/g, ' ').replace(/\s+/g, ' ').trim();
  const item = ({p, note}, q) => {
    const i = p.name.toLowerCase().indexOf(q.toLowerCase());
    return h('li', {role: 'option'}, link('/forecast/' + p.place_id, {}, i < 0 ? p.name : [p.name.slice(0, i), h('mark', {}, p.name.slice(i, i + q.length)), p.name.slice(i + q.length)], h('small', {}, ' ' + note)));
  };
  let timer = null, last = '';
  input.addEventListener('input', () => {
    clearTimeout(timer);
    const q = clean(input.value);
    if (q.length < 2) { suggest.hidden = true; input.setAttribute('aria-expanded', 'false'); return; }
    timer = setTimeout(async () => {
      last = q;
      const list = await matches(q);
      if (last !== q) return;
      suggest.replaceChildren(...list.slice(0, 10).map(m => item(m, q)));
      suggest.hidden = !list.length; input.setAttribute('aria-expanded', String(!!list.length));
    }, 250);
  });
  input.addEventListener('keydown', e => { if (e.key === 'Escape') { suggest.hidden = true; input.setAttribute('aria-expanded', 'false'); } });
  const helpButton = h('button', {type: 'button', class: 'link-button small', onclick: () => { help.hidden = !help.hidden; }}, label ? 'Location Help' : 'View Location Examples');
  return h('form', {class: 'search-box', role: 'search', onsubmit: async e => {
      e.preventDefault();
      suggest.hidden = true;
      const q = clean(input.value);
      if (!q) { input.focus(); return; }
      const app = document.querySelector('#app');
      app.setAttribute('aria-busy', 'true'); // until the forecast opens or the choices are shown
      const list = await matches(q);
      if (list.length === 1) return ctx.go('/forecast/' + list[0].p.place_id);
      app.setAttribute('aria-busy', 'false');
      result.hidden = false;
      result.replaceChildren(...(list.length ? [h('p', {}, 'Multiple locations were found. Please select one of the following:'), h('ul', {}, list.map(m => item(m, q)))]
        : [h('p', {class: 'form-error'}, 'Sorry, the location you searched for was not found. Please try another search.')]));
    }},
    label ? h('label', {for: 'inputstring'}, 'Local forecast by', h('br'), '"City, St"') : null,
    h('div', {class: 'search-row'}, h('div', {class: 'search-input'}, input, suggest), h('button', {type: 'submit', class: 'btn'}, 'Go'), label ? null : helpButton),
    label ? helpButton : null, help, result);
}

// ---- Point forecast (MapClick.php) ----
// Current conditions at the station: its latest report, if it is from the last two days (point and zone pages).
function currentPanel({pg, latest, asOf, u, q, pid, office}) {
  const {station} = pg, tz = pg.place.time_zone;
  // Current conditions: the station's latest report, if it is from the last two days.
  if (latest && Date.parse(latest.observed_at) < Date.parse(shift(asOf, -48))) latest.stale = true;
  const now = latest && !latest.stale ? latest : null, sky = observedSky(now), ch = now ? chillAndHeat(now, u) : {};
  const pair = v => `${round(v)}${u.T} (${otherTemp(v, u.us)}${u.other})`;
  const stationName = station ? `${station.name}${station.code ? ` (${station.code})` : ''}` : 'No observing station';
  return panel(h('div', {}, h('b', {}, 'Current conditions at'), h('h2', {class: 'panel-title'}, stationName),
    station && typeof station.latitude === 'number' ? h('p', {class: 'panel-sub'}, h('b', {}, 'Lat: '), `${station.latitude.toFixed(5)}°N `, h('b', {}, 'Lon: '), `${Math.abs(station.longitude).toFixed(5)}°W `,
      h('b', {}, 'Elev: '), typeof station.elevation_m === 'number' ? `${(station.elevation_m * 3.28084).toFixed(1)}ft.` : '') : null),
  h('div', {class: 'current'},
    now ? h('div', {class: 'current-big'}, sky.kind ? skyPicture(sky.kind, sky.text) : null, h('div', {}, h('p', {class: 'current-sky'}, sky.text),
      h('p', {class: 'current-temp'}, show(round(now[u.temp]), u.T)), h('p', {class: 'current-other'}, show(otherTemp(now[u.temp], u.us), u.other))))
      : h('p', {class: 'current-none'}, station ? `${station.name} has not reported ${latest ? 'since ' + stamp(latest.observed_at, tz) : 'yet'}.` : 'This place has no observing station.'),
    now ? h('table', {class: 'current-table'}, h('tbody', {}, [['Humidity', show(now.humidity_pct, '%')],
      // The gust goes into the Wind Speed cell, as weather.gov writes it ("SW 12 G 24 mph").
      ['Wind Speed', now[u.wind] == null ? '—' : (w => (w === 'Calm' ? w : `${w} ${u.W}`))(windWords(now.wind_dir_deg, now[u.wind], now[u.gust]))],
      barometer(now, u) ? ['Barometer', barometer(now, u)] : null, ['Dewpoint', now[u.dew] == null ? '—' : pair(now[u.dew])],
      ['Visibility', now[u.vis] == null ? '—' : `${now[u.vis].toFixed(2)} ${u.V}`],
      ch.chill != null ? ['Wind Chill', pair(ch.chill)] : ch.heat != null ? ['Heat Index', pair(ch.heat)] : null,
      ['Last update', obStamp(now.observed_at, tz)]].filter(Boolean).map(([k, v]) => h('tr', {}, h('th', {}, k), h('td', {}, v))))) : h('div'),
    h('div', {class: 'more-info'}, h('b', {}, 'More Information:'), h('ul', {},
      office ? h('li', {class: 'wide-only'}, link('/office/' + pid, {}, 'Local Forecast Office')) : null,
      station ? h('li', {}, link('/obhistory/' + pid, {}, '3 Day History')) : null,
      h('li', {}, link(`/forecast/${pid}/graph${q}`, {}, 'Hourly Weather Forecast'))))), {id: 'current-conditions'});
}

// The station's sky in weather.gov's words, from its present weather and sky report; "NA" when it reports neither.
export function observedSky(row) {
  if (!row) return null;
  const H = wall(row.observed_at).H, night = H >= 18 || H < 6, text = wxWords(row.weather) || skyWords(row.sky, night);
  return text ? {text, kind: obsKind(text, night)} : {text: 'NA', kind: null};
}
// The barometer as weather.gov writes it: the altimeter setting in inches without trailing zeros and in millibars
// ("30.4 in (1029.46 mb)"); in the International System of Units, millibars alone.
const barometer = (o, u) => {
  if (typeof o.altimeter_inhg !== 'number') return typeof o.sea_level_hpa === 'number' ? `${o.sea_level_hpa.toFixed(1)} mb` : null;
  const mb = (o.altimeter_inhg * 33.8639).toFixed(2);
  return u.us ? `${+o.altimeter_inhg.toFixed(2)} in (${mb} mb)` : `${mb} mb`;
};
// Wind chill and heat index for a reading in either system, in that system's degrees (NWS formulas).
export function chillAndHeat(o, u) {
  const t = o[u.temp], w = o[u.wind], rh = o.humidity_pct;
  if (typeof t !== 'number') return {chill: null, heat: null};
  const tf = u.us ? t : t * 9 / 5 + 32, mph = typeof w === 'number' ? (u.us ? w : w / 1.609344) : null;
  const back = v => (v == null ? null : Math.round(u.us ? v : (v - 32) * 5 / 9));
  return {chill: back(windChillF(tf, mph)), heat: back(heatIndexF(tf, rh))};
}

export async function pointForecast(ctx) {
  const pid = ctx.params[0], {pg, f, asOf, units, u, latest, alerts: hazards, marine} = await pointOf(ctx);
  const {place, zone, station} = pg, tz = place.time_zone, provider = f.provider;
  const q = linkQuery(ctx, provider), qp = linkQuery(ctx, provider, {unit: null}), office = officeOf(pg);
  // Hazardous Weather Conditions: weather.gov's header band and a bulleted list, each whole line a link.
  const hazardBox = hazards.length ? h('div', {class: 'hazards', id: 'hazards'}, h('div', {class: 'hazards-head'}, h('h2', {}, 'Hazardous Weather Conditions')),
    h('ul', {}, hazards.map(a => h('li', {}, link('/alerts/' + a.alert_id, {}, `${eventName(a.event)} ${a.status === 'upcoming' ? 'from ' + hazardTime(a.onset, tz) + ' ' : ''}until ${hazardTime(a.expires, tz)}`))))) : null;
  const current = currentPanel({pg, latest, asOf, u, q, pid, office});
  // Extended forecast with pictures. A hazard in effect during some periods frames them in orange with its name on top.
  const periods = f.error ? [] : periodsOf(f), seen = new Map();
  const hazardIn = p => hazards.find(a => Date.parse(a.onset) < Date.parse(p.to) && Date.parse(a.expires) > Date.parse(p.from));
  const items = [];
  for (const p of periods.slice(0, hazards.length ? 8 : 9)) {
    const kind = skyKind(p.short + ' ' + p.text, p.night), n = seen.get(kind) || 0, hz = hazardIn(p);
    seen.set(kind, n + 1);
    const tile = h('li', {class: 'tombstone'}, h('p', {class: 'period-name'}, p.name.replace(/ Night$/, ''), / Night$/.test(p.name) ? [h('br'), 'Night'] : null),
      h('div', {class: 'sky-box'}, skyPicture(kind, `${p.name}: ${detailText(p, u)}`, n), p.pop >= 20 ? h('span', {class: 'pop'}, `${p.pop}%`) : null),
      h('p', {class: p.night ? 'temp temp-low' : 'temp temp-high'}, `${p.night ? 'Low' : 'High'}: ${show(round(p.temp), ' ' + u.T)}`),
      h('p', {class: 'short-desc'}, p.short));
    const last = items[items.length - 1];
    if (hz && last && last.alert === hz.alert_id) last.tiles.push(tile);
    else items.push(hz ? {alert: hz.alert_id, event: hz.event, tiles: [tile]} : {tile});
  }
  // A hazard's column, in the hazard's colour on the hazards map, runs from its name down behind the period names of the
  // periods it covers, as on weather.gov.
  const tiles = items.map(it => (it.tile ? it.tile : h('li', {class: 'hazard-group', 'data-hazard': EVENT_COLORS[it.event] || '#ff8c00'},
    link('/alerts/' + it.alert, {class: 'hazard-group-title'}, eventName(it.event)), h('ul', {class: 'hazard-group-tiles'}, it.tiles))));
  const extended = panel(h('div', {}, h('b', {}, 'Extended Forecast for'), h('h2', {class: 'panel-title'}, place.name)),
    f.error ? h('p', {}, f.error.message) : h('div', {class: 'extended'},
      hazards.length ? link('/alerts?place=' + pid, {class: 'hazard-info'}, h('span', {class: 'info-i', 'aria-hidden': 'true'}, 'i'), 'Click here for hazard details and duration') : null,
      h('ul', {class: 'tombstones' + (items.some(it => !it.tile) ? ' with-hazard' : '')}, hazards.slice(0, 1).map(a => h('li', {class: 'tombstone hazard-tile'},
        h('span', {class: 'now-i', 'aria-hidden': 'true'}, 'i'), link('/alerts/' + a.alert_id, {}, h('p', {class: 'period-name'}, a.status === 'upcoming' ? `From ${clock(wall(a.onset))} ${shortDay(a.onset)}` : `NOW until ${clock(wall(a.expires))} ${wall(a.expires).weekday.slice(0, 3)}`),
          skyPicture(hazardKind(a.event), eventName(a.event)), h('span', {class: 'hazard-box'}, eventName(a.event))))), tiles)), {id: 'seven-day-forecast'});
  const detailed = panel('Detailed Forecast', f.error ? h('p', {}, f.error.message) : h('div', {class: 'detailed'}, listed(periods).map((p, i) => h('div', {class: 'row-forecast ' + (i % 2 ? 'row-even' : 'row-odd')},
    h('div', {class: 'forecast-label'}, h('b', {}, p.name)), h('div', {class: 'forecast-text'}, detailText(p, u))))), {id: 'detailed-forecast'});
  // Additional Forecasts and Information, in weather.gov's blocks and order.
  const unitLink = u.us ? ['International System of Units', `/forecast/${pid}${linkQuery(ctx, provider, {unit: 'si'})}`] : ['U.S. Customary Units', `/forecast/${pid}${linkQuery(ctx, provider, {unit: 'us'})}`];
  const blocks = [[['Forecast Discussion', `/forecast/${pid}/discussion${qp}`], ['Printable Forecast', `/forecast/${pid}/print${q}`], ['Text Only Forecast', `/forecast/${pid}/text${q}`]],
    [['Hourly Weather Forecast', `/forecast/${pid}/graph${q}`], ['Tabular Forecast', `/forecast/${pid}/tabular${q}`]], [unitLink], [['Watches and Warnings', '/alerts?place=' + pid]]];
  const more = panel('Additional Forecasts and Information', h('div', {},
    zone ? h('p', {class: 'zone-link'}, link(`/forecast/${pid}/zone${qp}`, {}, `Zone Area Forecast for ${zone.name}, ${(zone.ugc || '').slice(0, 2)}`)) : null,
    h('div', {class: 'link-blocks'}, blocks.map(b => h('ul', {class: 'link-block'}, b.map(([t, href]) => h('li', {}, link(href, {}, t))))))), {id: 'additional'});
  // Right column: the locator map, About this Forecast, and the hourly graph as an additional resource.
  const map = h('div', {class: 'map-box'}, locatorMap({place, zoneUgc: zone && zone.ugc, label: `Map of ${place.name} on a USGS topographic base map${zone ? `, with the outline of forecast zone ${zone.ugc}` : ''}.`}));
  const others = f.error ? [] : f.others;
  const sourceForm = h('form', {class: 'provider-form', action: '/forecast/' + pid, 'data-get': 'true', 'data-autosubmit': 'true'},
    h('label', {for: 'provider'}, 'Forecast source: '), h('select', {id: 'provider', name: 'provider'}, Object.keys(PROVIDERS).map(k =>
      h('option', {value: k, selected: k === provider ? true : null, disabled: k !== provider && !others.includes(k) ? true : null}, providerName(k) + (k !== provider && !others.includes(k) ? ' (none issued)' : '')))),
    ctx.query.get('unit') ? h('input', {type: 'hidden', name: 'unit', value: ctx.query.get('unit')}) : null);
  const firstHours = f.error ? [] : f.hourly.filter(p => Date.parse(p.start) < Date.parse(f.hourly[0].start) + 48 * 3600e3);
  const aboutBody = h('div', {class: 'about'},
    h('div', {class: 'full-row'}, h('div', {class: 'left'}, 'Point Forecast:'), h('div', {class: 'right'}, place.name, h('br'), `${latLon(place)} (Elev. ${feet(place.elevation_m)} ft)`)),
    f.error ? null : h('div', {class: 'full-row'}, h('div', {class: 'left'}, link(`/glossary?letter=L#${termId('Last Update')}`, {}, 'Last Update'), ':'), h('div', {class: 'right'}, stamp(f.issuedAt, tz))),
    f.error || !f.hourly.length ? null : h('div', {class: 'full-row'}, h('div', {class: 'left'}, link(`/glossary?letter=F#${termId('Forecast valid for')}`, {}, 'Forecast Valid'), ':'), h('div', {class: 'right'}, `${validStamp(f.hourly[0].start, tz)}-${validStamp((f.daily.length ? f.daily[f.daily.length - 1].date + 'T18:00:00' + f.asOf.slice(19) : f.hourly[f.hourly.length - 1].start), tz)}`)),
    h('div', {class: 'full-row'}, h('div', {class: 'left'}), h('div', {class: 'right'}, link(`/forecast/${pid}/discussion${qp}`, {}, 'Forecast Discussion'))),
    firstHours.length ? h('div', {class: 'full-row'}, h('div', {class: 'left'}), h('div', {class: 'right'}, downloadLink(kml(place, periods, u), `forecast-${pid}.kml`, 'application/vnd.google-earth.kml+xml', {class: 'kml-button', title: 'Get as KML'}, 'KML'), ' ',
      downloadLink(dwml(place, f, f.hourly), `forecast-${pid}.xml`, 'application/xml', {class: 'xml-button', title: 'Get as XML'}, 'XML'))) : null,
    h('div', {class: 'full-row'}, h('div', {class: 'left'}), h('div', {class: 'right'}, sourceForm)));
  // At phone width the box folds behind a button in its header, as weather.gov's does.
  const fold = h('button', {type: 'button', class: 'about-toggle', 'aria-expanded': 'true', 'aria-label': 'Show or hide About this Forecast', onclick: () => { const open = aboutBody.hidden; aboutBody.hidden = !open; fold.setAttribute('aria-expanded', String(open)); }}, h('span', {class: 'bars', 'aria-hidden': 'true'}));
  const about = panel(h('div', {class: 'about-head'}, h('span', {}, 'ABOUT THIS FORECAST'), fold), aboutBody, {id: 'about'});
  // Additional Resources, three items as on weather.gov: the forecast zone, the hourly graph, and the days' highs,
  // lows and chances of precipitation (weather.gov's NDFD maps).
  const days = f.error ? [] : f.daily.slice(0, 7);
  const dayChart = (key, color, unit, title) => canvas('day-chart', `${title}: ${days.map(d => `${shortDay(d.date)} ${show(round(d[key]), unit)}`).join(', ')}.`, (g, cw, chh) => {
    const vals = days.map(d => d[key]).filter(v => typeof v === 'number'), max = Math.max(1, ...vals, key === 'precip_prob_pct' ? 100 : 0), min = key === 'precip_prob_pct' ? 0 : Math.min(...vals) - 5;
    const bw = (cw - 4) / Math.max(1, days.length);
    g.font = '9px Arial'; g.textAlign = 'center';
    days.forEach((d, i) => { const v = d[key]; if (typeof v !== 'number') return; const bh = (v - min) / (max - min || 1) * (chh - 26); g.fillStyle = color; g.fillRect(2 + i * bw + 2, chh - 12 - bh, bw - 4, bh);
      g.fillStyle = '#333'; g.fillText(Math.round(v) + unit, 2 + i * bw + bw / 2, chh - 14 - bh); g.fillText(wall(d.date).weekday.slice(0, 2), 2 + i * bw + bw / 2, chh - 2); });
  });
  const resources = panel('Additional Resources', h('div', {class: 'sub-items'},
    zone ? h('div', {class: 'sub-item'}, h('h4', {}, 'Forecast Zone'), link(`/forecast/${pid}/zone${qp}`, {class: 'zone-thumb', 'aria-label': 'Zone Area Forecast'},
      zoneMiniMap({place, zoneUgc: zone.ugc, label: `Forecast zone ${zone.ugc}, ${zone.name}, in its state.`})), h('p', {class: 'small'}, link(`/forecast/${pid}/zone${qp}`, {}, `${zone.ugc}: ${zone.name}`))) : null,
    h('div', {class: 'sub-item'}, h('h4', {}, 'Hourly Weather Forecast'), firstHours.length
      ? link(`/forecast/${pid}/graph${q}`, {class: 'graph-thumb', 'aria-label': 'Open the hourly weather graph'},
        canvas('graph thumb', `The hourly weather graph, scaled down: temperature and dewpoint, surface wind, humidity, sky cover and chance of precipitation for the next ${firstHours.length} forecast hours.`, (g, cw, chh) => meteogram(g, cw, chh, firstHours, u)))
      : h('p', {class: 'small'}, f.error ? f.error.message : 'The current forecast has no hours after now. ', f.error ? null : link(`/forecast/${pid}/graph${q}`, {}, 'Hourly Weather Forecast'))),
    days.length ? h('div', {class: 'sub-item'}, h('h4', {}, 'Highs and Chance of Precipitation'), h('div', {class: 'day-charts'},
      h('figure', {}, dayChart(u.high, '#e2231a', '°', 'High temperature'), h('figcaption', {}, link(`/forecast/${pid}/tabular${q}`, {}, 'High Temperature'))),
      h('figure', {}, dayChart('precip_prob_pct', '#2e8b57', '%', 'Chance of precipitation'), h('figcaption', {}, link(`/forecast/${pid}/tabular${q}`, {}, 'Chance of Precipitation'))))) : null), {id: 'resources'});
  const top = h('div', {class: 'row top-row'}, h('div', {class: 'col-side'}, searchBox(ctx, {example: place.name.replace(/ ([A-Z]{2})$/, ', $1'), label: false}),
    office ? h('div', {class: 'office'}, h('p', {}, 'Your local forecast office is'), h('h3', {}, link('/office/' + pid, {class: 'office-link'}, office.name))) : null), h('div', {class: 'col-main'}));
  const main = h('div', {class: 'page point'}, top, hazardBox, current, extended,
    h('div', {class: 'row'}, h('div', {class: 'col-8'}, detailed, more), h('div', {class: 'col-4'}, map, about, resources)));
  for (const g of main.querySelectorAll('[data-hazard]')) g.style.setProperty('--hz', g.dataset.hazard); // through the CSSOM (no inline styles)
  return {title: `Forecast for ${place.name}`, place, office, marine, main};
}

// "December 10, 12:00 PM PST", the time of a hazard on a point forecast.
const MONTHS_FULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
function hazardTime(iso, tz) { const w = wall(iso); return `${MONTHS_FULL[w.mo - 1]} ${w.d}, ${String((w.H + 11) % 12 + 1)}:${String(w.M).padStart(2, '0')} ${w.H < 12 ? 'AM' : 'PM'} ${zoneAbbr(iso, tz)}`; }
// The hourly graph's three upper panels drawn small, for the "Hourly Weather Forecast" thumbnail.
function meteogram(g, w, hh, P, u) {
  const third = hh / 3, panels = [[[u.temp, '#e00000'], [u.dew, '#008000']], [[u.wind, '#a000a0'], [u.gust, '#000080']], [['humidity_pct', '#006400'], ['precip_prob_pct', '#8b4513'], ['cloud_pct', '#0000ff']]];
  panels.forEach((list, i) => { g.save(); g.translate(0, i * third); drawSeries(g, w, third, P, list, i === 2 ? [0, 100] : null, {compact: true, thin: true, floor0: i === 1}); g.restore(); });
}
// The periods as KML (a placemark at the point with each period's words), like weather.gov's "Get as KML".
function kml(place, periods, u) {
  const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
  return `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>${esc(place.name)}</name><Placemark><name>${esc(place.name)}</name>
<description>${esc(listed(periods).map(p => `${p.name}: ${detailText(p, u)}`).join('\n'))}</description>
<Point><coordinates>${place.longitude.toFixed(4)},${place.latitude.toFixed(4)},0</coordinates></Point></Placemark></Document></kml>
`;
}
// The shown forecast hours as XML in the layout of the NWS Digital Weather Markup Language (time layout and
// parameters per element), generated in the page from the hours it shows.
function dwml(place, f, rows) {
  const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
  const u = f.u, values = (key, conv = v => Math.round(v)) => rows.map(p => (typeof p[key] === 'number' ? `<value>${conv(p[key])}</value>` : '<value xsi:nil="true"/>')).join('');
  const layout = 'k-p1h-n' + rows.length + '-1', T = u.us ? 'Fahrenheit' : 'Celsius', W = u.us ? 'miles/hour' : 'kilometers/hour';
  const weather = rows.map(p => { const w = Array.isArray(p.weather) ? p.weather : []; return w.length ? `<weather-conditions>${w.map(x => `<value coverage="${esc(x.coverage)}" weather-type="${esc(x.type)}"/>`).join('')}</weather-conditions>` : '<weather-conditions/>'; }).join('');
  return `<?xml version="1.0" encoding="UTF-8"?>
<dwml version="1.0" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
<head><product concise-name="tabular-digital" operational-mode="official"><title>Gustline Forecast: ${esc(place.name)}</title><creation-date refresh-frequency="PT1H">${esc(f.issuedAt)}</creation-date></product>
<source><production-center>${esc(providerName(f.provider))}</production-center></source></head>
<data><location><location-key>point1</location-key><point latitude="${place.latitude.toFixed(2)}" longitude="${place.longitude.toFixed(2)}"/><area-description>${esc(place.name)}</area-description></location>
<time-layout time-coordinate="local" summarization="none"><layout-key>${layout}</layout-key>${rows.map(p => `<start-valid-time>${esc(p.start)}</start-valid-time>`).join('')}</time-layout>
<parameters applicable-location="point1">
<temperature type="hourly" units="${T}" time-layout="${layout}"><name>Temperature</name>${values(u.temp)}</temperature>
<temperature type="dew point" units="${T}" time-layout="${layout}"><name>Dew Point Temperature</name>${values(u.dew)}</temperature>
<wind-speed type="sustained" units="${W}" time-layout="${layout}"><name>Wind Speed</name>${values(u.wind)}</wind-speed>
<wind-speed type="gust" units="${W}" time-layout="${layout}"><name>Wind Speed Gust</name>${values(u.gust)}</wind-speed>
<direction type="wind" units="degrees true" time-layout="${layout}"><name>Wind Direction</name>${values('wind_dir_deg')}</direction>
<cloud-amount type="total" units="percent" time-layout="${layout}"><name>Total Cloud Cover</name>${values('cloud_pct')}</cloud-amount>
<probability-of-precipitation type="floating" units="percent" time-layout="${layout}"><name>Probability of Precipitation</name>${values('precip_prob_pct')}</probability-of-precipitation>
<humidity type="relative" units="percent" time-layout="${layout}"><name>Relative Humidity</name>${values('humidity_pct')}</humidity>
<weather time-layout="${layout}"><name>Weather Type, Coverage, and Intensity</name>${weather}</weather>
</parameters></data></dwml>
`;
}

// ---- Zone Area Forecast (MapClick.php?zoneid=CAZ154): the zone's periods from the office's Zone Forecast Product, in
// the point forecast's frame (hazards, current conditions, detailed forecast, map). `?view=product` shows the
// product itself on product.php's layout. ----
// The periods of a zone's segment of the product: ".TODAY...words" up to the next period, "&&" or "$$".
export function zonePeriods(text) {
  const out = [], re = /^\.([A-Z][A-Z0-9 ]*?)\.\.\.([\s\S]*?)(?=^\.[A-Z][A-Z0-9 ]*?\.\.\.|^\$\$|^&&|(?![\s\S]))/gm;
  for (const m of String(text || '').matchAll(re)) out.push({name: titleCase(m[1].toLowerCase()), text: m[2].replace(/\s+/g, ' ').trim()});
  return out.filter(p => p.text);
}
export async function zonePage(ctx) {
  if (ctx.query.get('view') === 'product') return productPage(ctx, 'zone_forecast');
  const pid = ctx.params[0], [pt, hist] = await Promise.all([pointOf(ctx), attempt('gustline.forecast.history', {place_id: ctx.params[0], provider: DEFAULT})]);
  const {pg, f, latest, alerts: hazards, marine, u, asOf} = pt, {place, zone} = pg, tz = place.time_zone, office = officeOf(pg), q = linkQuery(ctx, f.provider), qp = linkQuery(ctx, f.provider, {unit: null});
  const cur = hist.error ? null : hist.issuances.find(i => i.status === 'current'), product = cur && cur.products.find(x => x.kind === 'zone_forecast');
  const periods = product ? zonePeriods(product.text) : [], heads = product ? (String(product.text).match(/^\.\.\..+\.\.\.$/gm) || []) : [];
  const zoneTitle = zone ? `${zone.name}, ${(zone.ugc || '').slice(0, 2)}` : place.name;
  const hazardBox = hazards.length ? h('div', {class: 'hazards', id: 'hazards'}, h('div', {class: 'hazards-head'}, h('h2', {}, 'Hazardous Weather Conditions')),
    h('ul', {}, hazards.map(a => h('li', {}, link('/alerts/' + a.alert_id, {}, `${eventName(a.event)} ${a.status === 'upcoming' ? 'from ' + hazardTime(a.onset, tz) + ' ' : ''}until ${hazardTime(a.expires, tz)}`))))) : null;
  const detailed = panel(h('div', {}, h('b', {}, 'Detailed Forecast for'), h('h2', {class: 'panel-title'}, zoneTitle)), !product ? h('p', {}, 'The office has issued no zone forecast for this zone.')
    : h('div', {}, heads.length ? h('div', {class: 'zone-heads'}, heads.map(x => h('p', {}, x))) : null,
      h('div', {class: 'detailed'}, periods.map((p, i) => h('div', {class: 'row-forecast ' + (i % 2 ? 'row-even' : 'row-odd')}, h('div', {class: 'forecast-label'}, h('b', {}, p.name)), h('div', {class: 'forecast-text'}, p.text))))), {id: 'detailed-forecast'});
  const more = panel('Additional Forecasts and Information', h('ul', {class: 'link-block'}, [['Point Forecast for ' + place.name, '/forecast/' + pid + q], ['Zone Forecast Product as issued', `/forecast/${pid}/zone?view=product`],
    ['Forecast Discussion', `/forecast/${pid}/discussion${qp}`], ['Watches and Warnings', '/alerts?place=' + pid]].map(([t, href]) => h('li', {}, link(href, {}, t)))), {id: 'additional'});
  const about = panel(h('div', {class: 'about-head'}, h('span', {}, 'ABOUT THIS FORECAST')), h('div', {class: 'about'},
    h('div', {class: 'full-row'}, h('div', {class: 'left'}, 'Zone:'), h('div', {class: 'right'}, zone ? `${zone.ugc}: ${zone.name}` : '—')),
    product ? h('div', {class: 'full-row'}, h('div', {class: 'left'}, 'Last Update:'), h('div', {class: 'right'}, stamp(product.issued_at || cur.issued_at, tz))) : null,
    office ? h('div', {class: 'full-row'}, h('div', {class: 'left'}, 'Issued by:'), h('div', {class: 'right'}, link('/office/' + pid, {}, office.full_name))) : null), {id: 'about'});
  const top = h('div', {class: 'row top-row'}, h('div', {class: 'col-side'}, searchBox(ctx, {example: place.name.replace(/ ([A-Z]{2})$/, ', $1'), label: false}),
    office ? h('div', {class: 'office'}, h('p', {}, 'Your local forecast office is'), h('h3', {}, link('/office/' + pid, {class: 'office-link'}, office.name))) : null), h('div', {class: 'col-main'}));
  return {title: `Zone Area Forecast for ${zoneTitle}`, place, office, marine, main: h('div', {class: 'page point zone-page'}, top, hazardBox, currentPanel({pg, latest, asOf, u, q, pid, office}),
    h('div', {class: 'row'}, h('div', {class: 'col-8'}, detailed, more), h('div', {class: 'col-4'}, h('div', {class: 'map-box'}, locatorMap({place, zoneUgc: zone && zone.ugc, label: `Map of forecast zone ${zone ? zone.ugc : ''} around ${place.name}.`})), about)))};
}

// ---- Text Only and Printable forecasts (MapClick.php TextType=1 and 2): the periods' words, in the site's frame ----
async function plainForecast(ctx) {
  const {pg, f, alerts, marine} = await pointOf(ctx);
  return {pg, f, marine, hazards: alerts, periods: f.error ? [] : periodsOf(f), u: f.u};
}
function plainHead(pg, f, textOnly, extra = null) {
  const {place, zone} = pg, nws = zone && zone.office && f.provider === DEFAULT;
  return h('div', {class: 'plain-head'}, h('p', {class: 'plain-title'}, `7-Day Forecast ${latLon(place)}${textOnly ? ' (Text-Only)' : ''}`),
    h('table', {class: 'plain-meta'}, h('tbody', {}, h('tr', {}, h('td', {}, h('b', {}, `${nws ? 'NWS' : 'Gustline'} Forecast for: `), place.name, h('br'),
      `Issued by: ${nws ? zone.office.full_name.replace(/ ([A-Z]{2})$/, ', $1') : providerName(f.provider)}`, h('br'),
      f.error ? null : [h('b', {}, 'Last Update: '), stamp(f.issuedAt, place.time_zone)]), extra ? h('td', {class: 'plain-extra'}, extra) : null))), h('hr'));
}
// The end of both pages: the place, its point and its forecast office, as weather.gov ends them.
function plainFoot(pg, ctx, f) {
  const {place} = pg, office = officeOf(pg);
  return [h('hr'), h('p', {class: 'plain-foot'}, place.name, h('br'), `${latLon(place)} (Elev. ${feet(place.elevation_m)} ft)`, h('br'),
    office ? ['Visit your local NWS office at: ', link('/office/' + place.place_id, {}, office.full_name)] : link(`/forecast/${place.place_id}${linkQuery(ctx, f.provider)}`, {}, 'Forecast for ' + place.name))];
}
export async function textPage(ctx) {
  const {pg, f, hazards, periods, u, marine} = await plainForecast(ctx), tz = pg.place.time_zone;
  return {title: `Text Only Forecast for ${pg.place.name}`, place: pg.place, office: officeOf(pg), marine, main: h('div', {class: 'page plain text-only'}, plainHead(pg, f, true),
    hazards.length ? h('div', {class: 'hazards'}, h('div', {class: 'hazards-head'}, h('h2', {}, 'Hazardous Weather Conditions')), h('ul', {}, hazards.map(a => h('li', {}, link('/alerts/' + a.alert_id, {}, `${eventName(a.event)} until ${hazardTime(a.expires, tz)}`))))) : null,
    f.error ? h('p', {}, f.error.message) : h('div', {class: 'text-periods'}, listed(periods).map(p => h('p', {class: 'text-period'}, h('b', {}, p.name + ': '), detailText(p, u)))),
    plainFoot(pg, ctx, f))};
}
export async function printPage(ctx) {
  const {pg, f, periods, u, marine} = await plainForecast(ctx), seen = new Map();
  const print = h('button', {type: 'button', class: 'link-button print-button', onclick: () => window.print()}, h('span', {class: 'print-icon', 'aria-hidden': 'true'}), 'Print');
  return {title: `Printable Forecast for ${pg.place.name}`, place: pg.place, office: officeOf(pg), marine, main: h('div', {class: 'page plain printable'}, plainHead(pg, f, false, print),
    f.error ? h('p', {}, f.error.message) : [h('ul', {class: 'tombstones print-tiles'}, periods.slice(0, 9).map(p => {
      const kind = skyKind(p.short + ' ' + p.text, p.night), n = seen.get(kind) || 0; seen.set(kind, n + 1);
      return h('li', {class: 'tombstone'}, h('p', {class: 'period-name'}, p.name), skyPicture(kind, `${p.name}: ${detailText(p, u)}`, n),
        h('p', {class: 'temp'}, `${p.night ? 'Low' : 'High'}: ${show(round(p.temp), ' ' + u.T)}`), h('p', {class: 'short-desc'}, p.short));
    })), h('div', {class: 'text-periods'}, listed(periods).map(p => h('p', {class: 'text-period'}, h('b', {}, p.name + ': '), detailText(p, u))))],
    plainFoot(pg, ctx, f))};
}

// ---- Hourly weather graph and tabular forecast (FcstType=graphical / digital) ----
// weather.gov's element form: Weather Elements and Weather/Precipitation. Its Fire Weather group (mixing height,
// transport wind) comes from NDFD grids Gustline does not have, so it is left out (gui/README.md).
const ELEMENTS = [['temp', 'Temperature'], ['dew', 'Dewpoint'], ['wchill', 'Wind Chill'], ['wind', 'Surface Wind'], ['cloud', 'Sky Cover (%)'], ['pop', 'Precipitation Potential (%)'],
  ['rh', 'Relative Humidity (%)'], ['rain', 'Rain'], ['tstm', 'Thunder'], ['snow', 'Snow'], ['fzra', 'Freezing Rain'], ['sleet', 'Sleet'], ['fog', 'Fog']];
const DEFAULT_SHOWN = ELEMENTS.map(e => e[0]).filter(k => k !== 'fog');
const WEATHER_ROWS = {rain: ['rain', 'showers', 'drizzle'], tstm: ['thunder'], snow: ['snow'], fzra: ['freezing_rain'], sleet: ['sleet'], fog: ['fog']};
// weather.gov's tabular abbreviations for the coverage of a weather type, and their order on the graph's scale.
const COVERAGE = {slight_chance: 'SChc', chance: 'Chc', likely: 'Lkly', definite: 'Def', occasional: 'Ocnl', isolated: 'Iso', scattered: 'Sct', numerous: 'Num',
  areas: 'Areas', patchy: 'Ptchy', widespread: 'Wide'};
const coverageOf = (p, key) => { const w = (Array.isArray(p.weather) ? p.weather : []).find(x => WEATHER_ROWS[key].includes(x.type)); return w ? w.coverage : null; };
const WIND_UNITS = [['kt', 'kt'], ['mph', 'mph'], ['kmh', 'km/h'], ['ms', 'm/s']];
const windUnitOf = (ctx, u) => (WIND_UNITS.some(([k]) => k === ctx.query.get('windunit')) ? ctx.query.get('windunit') : u.us ? 'mph' : 'kmh');
const windLabel = wu => WIND_UNITS.find(([k]) => k === wu)[1];
function windChillOf(p, u) {
  const t = p[u.temp], w = p[u.wind];
  if (typeof t !== 'number' || typeof w !== 'number') return null;
  const v = windChillF(u.us ? t : t * 9 / 5 + 32, u.us ? w : w / 1.609344);
  return v == null ? null : u.us ? v : (v - 32) * 5 / 9;
}

// The graph and the tabular forecast read the same one call as the point forecast (its hours and the place).
async function hourlyOf(ctx) { return pointOf(ctx); }
// The 48 hours from the chosen start (by time, so hourly and 3-hourly forecasts both cover two days), and the
// periods 48 hours back and forward.
function windowOf(ctx, f) {
  const H = f.hourly, t = p => Date.parse(p.start), requested = ctx.query.get('start'), i0 = Math.max(0, H.findIndex(p => p.start === requested));
  const end = H.length ? t(H[i0]) + 48 * 3600e3 : 0, slice = H.filter((p, i) => i >= i0 && t(p) < end);
  const shownList = ctx.query.getAll('show'), shown = new Set(shownList.length ? shownList : DEFAULT_SHOWN);
  const back = i0 === 0 ? null : Math.max(0, H.findIndex(p => t(p) >= t(H[i0]) - 48 * 3600e3)), fwd = H.findIndex(p => t(p) >= end);
  return {i0, slice, shown, back, fwd: fwd < 0 ? null : fwd};
}
function elementForm(ctx, action, f, w, xml, graph) {
  const hide = ctx.query.get('menu') === 'hide', wu = windUnitOf(ctx, f.u), start = w.slice[0] && w.slice[0].start;
  // Every forecast time can start the 48 hours, written as weather.gov writes them ("11am Wed, Dec 23 2026").
  const starts = f.hourly.map(p => p.start);
  const box = ([k, t]) => h('label', {}, h('input', {type: 'checkbox', name: 'show', value: k, checked: w.shown.has(k) ? true : null}),
    k === 'wind' ? [t + ' ', h('select', {name: 'windunit', 'aria-label': 'Wind unit', class: 'unit-select'}, WIND_UNITS.map(([v, l]) => h('option', {value: v, selected: v === wu ? true : null}, l)))]
      : /^(temp|dew|wchill)$/.test(k) ? `${t} (${f.u.T})` : t);
  const keep = ['unit', 'lines', 'bw', 'menu'].concat(hide ? ['provider'] : []).filter(k => ctx.query.get(k)).map(k => h('input', {type: 'hidden', name: k, value: ctx.query.get(k)}));
  const toggles = h('p', {class: 'graph-toggles small'},
    graph ? [link(withParam(ctx, action, 'lines', ctx.query.get('lines') === 'dashed' ? null : 'dashed'), {}, ctx.query.get('lines') === 'dashed' ? '[solid lines]' : '[dashes/dots]'), ' | ',
      link(withParam(ctx, action, 'bw', ctx.query.get('bw') ? null : '1'), {}, ctx.query.get('bw') ? '[color]' : '[b/w]'), ' | '] : null,
    link(withParam(ctx, action, 'menu', hide ? null : 'hide'), {}, hide ? '[show menu]' : '[hide menu]'), ' ', xml);
  const nav = (j, text) => { if (j === null) return h('button', {type: 'button', class: 'btn', disabled: true}, text); const p = new URLSearchParams(ctx.query); p.set('start', f.hourly[j].start); return link(action + '?' + p, {class: 'btn'}, text); };
  return h('div', {class: 'element-box'}, toggles, h('form', {class: 'element-form' + (hide ? ' menu-hidden' : ''), action, 'data-get': 'true'}, keep,
    hide ? [...w.shown].map(k => h('input', {type: 'hidden', name: 'show', value: k})).concat(h('input', {type: 'hidden', name: 'windunit', value: wu}))
      : h('div', {class: 'element-grid'},
        h('fieldset', {}, h('legend', {}, 'Weather Elements'), ELEMENTS.slice(0, 3).map(box), h('hr', {class: 'element-rule'}), ELEMENTS.slice(3, 7).map(box)),
        h('fieldset', {}, h('legend', {}, 'Weather/Precipitation'), ELEMENTS.slice(7).map(box)),
        // Where weather.gov's third box holds Fire Weather elements (NDFD grids Gustline does not have), Gustline's holds
        // the forecast source.
        h('fieldset', {}, h('legend', {}, 'Forecast Source'), Object.keys(PROVIDERS).map(k => h('label', {}, h('input', {type: 'radio', name: 'provider', value: k,
          checked: k === f.provider ? true : null, disabled: k !== f.provider && !(f.others || []).includes(k) ? true : null}), providerName(k))))),
    h('div', {class: 'period-row'}, h('label', {}, h('b', {}, '48-Hour Period Starting: '), h('select', {name: 'start'}, starts.map(s => h('option', {value: s, selected: s === start ? true : null}, `${clock(wall(s)).replace(' ', '')} ${shortDay(s)} ${wall(s).y}`)))),
      h('button', {type: 'submit', class: 'btn'}, 'Submit'), h('span', {class: 'page-buttons'}, nav(w.back, 'Back 2 Days'), nav(w.fwd, 'Forward 2 Days')))));
}
function productHead(pg, f, title) {
  const {place} = pg;
  return h('div', {class: 'product-head'}, h('div', {}, h('p', {}, h('b', {}, 'Point Forecast: '), place.name), h('p', {}, `${latLon(place).replace(/°/g, '')} (Elev. ${feet(place.elevation_m)} ft)`)),
    f.error ? null : h('p', {class: 'last-update'}, 'Last Update: ' + stamp(f.issuedAt, place.time_zone)), h('h1', {class: 'product-bar'}, title));
}
function moreBox(ctx, pid, f, self) {
  const q = linkQuery(ctx, f.provider), us = f.u ? f.u.us : true;
  const unit = us ? ['International System of Units', withParam(ctx, self, 'unit', 'si')] : ['U.S. Customary Units', withParam(ctx, self, 'unit', 'us')];
  return h('div', {class: 'more-box'}, h('h2', {}, 'Additional Forecasts & Information'), h('ul', {}, [unit, ['Forecast Discussion', `/forecast/${pid}/discussion${linkQuery(ctx, f.provider, {unit: null})}`],
    ['7-Day Forecast', '/forecast/' + pid + q], self.endsWith('/graph') ? ['Tabular Forecast', `/forecast/${pid}/tabular${q}`] : ['Hourly Weather Graph', `/forecast/${pid}/graph${q}`],
    ['Watches and Warnings', '/alerts?place=' + pid]].map(([t, href]) => h('li', {}, link(href, {}, t)))));
}

export async function graphPage(ctx) {
  const pt = await hourlyOf(ctx), {pg, f} = pt, pid = pg.place.place_id, base = `/forecast/${pid}/graph`, tz = pg.place.time_zone;
  const frameView = main => ({title: 'Hourly Weather Forecast Graph', place: pg.place, office: officeOf(pg), marine: pt.marine, main});
  if (f.error) return frameView(h('div', {class: 'page product'}, productHead(pg, f, 'Hourly Weather Forecast Graph'), failure('No forecast', f.error), moreBox(ctx, pid, f, base)));
  if (!f.hourly.length) return frameView(h('div', {class: 'page product'}, productHead(pg, f, 'Hourly Weather Forecast Graph'), h('p', {class: 'notice'}, `The current forecast, issued ${stamp(f.issuedAt, tz)}, has no hours after now.`), moreBox(ctx, pid, f, base)));
  const w = windowOf(ctx, f), u = f.u, wu = windUnitOf(ctx, u), bw = !!ctx.query.get('bw'), dashed = ctx.query.get('lines') === 'dashed';
  const P = w.slice.map(p => ({...p, _wind: windIn(p[u.wind], u.us, wu), _gust: windIn(p[u.gust], u.us, wu), _wchill: windChillOf(p, u)}));
  const series = {temp: [u.temp, '#e00000', `Temperature (${u.T})`], dew: [u.dew, '#008000', `Dewpoint (${u.T})`], wchill: ['_wchill', '#0000c8', `Wind Chill (${u.T})`],
    wind: ['_wind', '#a000a0', `Surface Wind (${windLabel(wu)})`], gust: ['_gust', '#000080', `Gusts (${windLabel(wu)})`],
    rh: ['humidity_pct', '#006400', 'Relative Humidity (%)'], pop: ['precip_prob_pct', '#8b4513', 'Precipitation Potential (%)'], cloud: ['cloud_pct', '#0000ff', 'Sky Cover (%)']};
  const GREYS = ['#000', '#555', '#888', '#aaa'];
  // weather.gov's panels, top to bottom, drawn as one image: temperatures; surface wind with its gusts and barbs;
  // humidity, precipitation potential and sky cover; then one strip per weather type.
  const groups = [['wchill', 'dew', 'temp'].filter(k => w.shown.has(k)), w.shown.has('wind') ? ['gust', 'wind'] : [], ['rh', 'pop', 'cloud'].filter(k => w.shown.has(k))].filter(g => g.length);
  const wx = Object.keys(WEATHER_ROWS).filter(k => w.shown.has(k));
  const panels = [...groups.map(keys => ({keys, height: keys[0] === 'gust' ? 150 : 140})), ...wx.map(k => ({wx: k, height: 90}))];
  const WX_COLORS = {rain: '#008000', tstm: '#d00000', snow: '#0089c8', fzra: '#c070c0', sleet: '#e06000', fog: '#808080'};
  const total = panels.reduce((s, p) => s + p.height, 0);
  const describe = panels.map(p => (p.keys ? p.keys.map(k => series[k][2]).join(', ') : ELEMENTS.find(e => e[0] === p.wx)[1] + ': ' + (P.map(x => coverageOf(x, p.wx)).filter(Boolean).map(c => COVERAGE[c]).join(', ') || 'none'))).join('; ');
  const chart = panels.length ? canvas('graph-image', `Hourly weather graph, ${P.length} forecast periods from ${stamp(P[0].start, tz)}. ${describe}.`, (g, cw) => {
    let y = 0;
    for (const p of panels) {
      g.save(); g.translate(0, y);
      if (p.keys) {
        const list = p.keys.map((k, i) => [series[k][0], bw ? GREYS[i] : series[k][1], series[k][2]]), windChart = p.keys[0] === 'gust';
        drawSeries(g, cw, p.height, P, list, /%/.test(series[p.keys[0]][2]) ? [0, 100] : null, {dashed, bw, floor0: windChart, keys: list, degrees: p.keys.includes('temp') || p.keys.includes('dew'), barbs: windChart ? {dir: x => x.wind_dir_deg, kt: x => windIn(x[u.wind], u.us, 'kt')} : null});
      } else drawCoverage(g, cw, p.height, P, p.wx, bw ? '#444' : WX_COLORS[p.wx], ELEMENTS.find(e => e[0] === p.wx)[1]);
      g.restore(); y += p.height;
    }
  }, {'data-panels': panels.map(p => p.keys ? p.keys.join('+') : p.wx).join(' ')}) : null;
  if (chart) chart.style.height = total + 'px';
  const xml = downloadLink(dwml(pg.place, f, w.slice), `forecast-${pid}.xml`, 'application/xml', {class: 'xml-button', title: 'Get as XML'}, 'XML');
  return frameView(h('div', {class: 'page product'}, productHead(pg, f, 'Hourly Weather Forecast Graph'),
    elementForm(ctx, base, f, w, xml, true),
    h('div', {class: 'charts'}, chart || h('p', {class: 'notice'}, 'Choose at least one weather element and press Submit.')),
    f.hourly.length && w.fwd === null ? h('p', {class: 'small charts-note'}, `The current forecast ends ${stamp(f.hourly[f.hourly.length - 1].start, tz)}.`) : null, moreBox(ctx, pid, f, base)));
}

// The chart frame shared by the panels: x by time, nights shaded, hour labels, the date at each midnight.
function frame(g, w, hh, P, {left, right, top, bottom, compact = false, bw = false, keysW = 0}) {
  const n = P.length, t0 = Date.parse(P[0].start), span = Math.max(Date.parse(P[n - 1].start) - t0, 1), W = w - left - right;
  const x = i => left + (n < 2 ? 0 : (Date.parse(P[i].start) - t0) / span * W), step = n < 2 ? 1 : hoursOf(P[0], P[1]), slot = n < 2 ? W : W / (n - 1);
  g.fillStyle = '#fff'; g.fillRect(0, 0, w, hh);
  P.forEach((p, i) => { const H = wall(p.start).H; if (H >= 18 || H < 6) { g.fillStyle = bw ? '#efefef' : '#e3e3e3'; const x0 = Math.max(left, x(i) - slot / 2); g.fillRect(x0, top, Math.min(slot, w - right - x0), bottom - top); } });
  g.font = '10px Arial';
  const pxPerHour = W / Math.max(span / 3600e3, 1), every = [3, 6, 12, 24].find(k => k * pxPerHour >= 34) || 24;
  P.forEach((p, i) => {
    const t = wall(p.start), labelled = compact ? t.H % 12 === 0 : step >= 3 ? i % Math.max(1, Math.round(every / step)) === 0 : t.H % every === 0;
    if (labelled) { g.strokeStyle = '#d0d0d0'; g.lineWidth = 1; g.beginPath(); g.moveTo(x(i), top); g.lineTo(x(i), bottom); g.stroke(); g.fillStyle = '#333'; g.textAlign = 'center'; g.font = 'italic 10px Arial'; g.fillText(clock(t).replace(' ', ''), x(i), hh - 6); g.font = '10px Arial'; }
    if (!compact && i > 0 && P[i - 1].start.slice(0, 10) !== p.start.slice(0, 10)) {
      // The date at midnight, inside the plot; where the legend boxes are, it sits to the left of midnight instead.
      const label = `${shortDay(p.start)} ${wall(p.start).y}`, tw = g.measureText(label).width;
      const after = x(i) + 3 + tw <= w - right - keysW - 4, lx = after ? x(i) + 3 : x(i) - 3 - tw;
      g.fillStyle = '#000'; g.textAlign = 'left'; if (lx >= left + 2) g.fillText(label, lx, 11);
    }
  });
  return {x, step};
}
// The legend boxes at a panel's top right, white words on each series' colour, as weather.gov draws them.
const keysWidth = (g, keys) => { g.font = 'bold 9px Arial'; return keys.reduce((s, [, , text]) => s + g.measureText(text).width + 10, 0); };
function keysOf(g, w, right, keys) {
  g.font = 'bold 9px Arial'; let xr = w - right;
  for (const [, color, text] of [...keys].reverse()) { const tw = g.measureText(text).width + 8; g.fillStyle = color; g.fillRect(xr - tw, 1, tw, 12); g.fillStyle = '#fff'; g.textAlign = 'left'; g.fillText(text, xr - tw + 4, 10); xr -= tw + 2; }
}
// One panel: a line per series with values; the wind panel starts at 0 and carries wind barbs.
export function drawSeries(g, w, hh, P, list, fixed, opt = {}) {
  const compact = !!opt.compact, barbH = opt.barbs ? 26 : 0;
  const left = compact ? 26 : 34, right = compact ? 6 : 34, top = compact ? 8 : 26, bottom = hh - (compact ? 16 : 18);
  const vals = list.flatMap(([k]) => P.map(p => p[k])).filter(v => typeof v === 'number');
  let lo = fixed ? fixed[0] : Math.floor(Math.min(...vals) / 10) * 10, hi = fixed ? fixed[1] : Math.ceil(Math.max(...vals) / 10) * 10 + 10;
  if (compact && vals.length) { lo = Math.min(0, Math.floor(Math.min(...vals) / 10) * 10); hi = Math.max(100, Math.ceil(Math.max(...vals) / 10) * 10); }
  if (!vals.length) { lo = 0; hi = 10; }
  if (opt.floor0) lo = 0;
  let ystep = (hi - lo) / (opt.thin ? 2 : 5);
  if (!fixed && !compact) { ystep = [5, 10, 20, 25, 50, 100].find(st => (Math.ceil(hi / st) - Math.floor(lo / st)) <= 5) || 100; lo = Math.floor(lo / ystep) * ystep; hi = Math.ceil(hi / ystep) * ystep; if (opt.floor0) lo = 0; }
  const plotBottom = bottom - barbH, y = v => top + (hi - v) / (hi - lo || 1) * (plotBottom - top);
  const {x, step} = frame(g, w, hh, P, {left, right, top, bottom, compact, bw: opt.bw, keysW: opt.keys ? keysWidth(g, opt.keys) : 0});
  g.font = '10px Arial';
  const sfx = fixed ? '%' : opt.degrees ? '°' : '';
  for (let v = lo; v <= hi + 0.01; v += ystep) { g.strokeStyle = '#d0d0d0'; g.beginPath(); g.moveTo(left, y(v)); g.lineTo(w - right, y(v)); g.stroke(); g.fillStyle = '#333'; g.textAlign = 'right'; const lab = Math.round(v) + sfx; g.fillText(lab, left - 3, y(v) + 3); if (!compact) { g.textAlign = 'left'; g.fillText(lab, w - right + 3, y(v) + 3); } }
  g.strokeStyle = '#000'; g.lineWidth = 1; g.strokeRect(left + 0.5, 0.5, w - left - right - 1, bottom);
  const DASHES = [[], [6, 4], [2, 3], [8, 3, 2, 3]], every = step >= 3 ? 1 : 3;
  list.forEach(([k, color], si) => {
    g.strokeStyle = color; g.fillStyle = color; g.lineWidth = 1.4; g.setLineDash(opt.dashed ? DASHES[si % 4] : []); g.beginPath(); let on = false;
    P.forEach((p, i) => { const v = p[k]; if (typeof v !== 'number') { on = false; return; } if (on) g.lineTo(x(i), y(v)); else g.moveTo(x(i), y(v)); on = true; }); g.stroke();
    g.setLineDash([]);
    P.forEach((p, i) => { const v = p[k]; if (typeof v !== 'number') return; g.beginPath(); g.arc(x(i), y(v), 1.7, 0, 2 * Math.PI); g.fill();
      if (!compact && i % every === (every === 3 ? 1 : 0)) { g.font = '9px Arial'; g.textAlign = 'center'; g.fillText(Math.round(v) + sfx, x(i), y(v) - 4); } });
  });
  if (opt.barbs) P.forEach((p, i) => { if (step >= 3 || wall(p.start).H % 3 === 0) windBarb(g, x(i), plotBottom + barbH / 2 + 2, opt.barbs.dir(p), opt.barbs.kt(p), opt.bw ? '#000' : '#333'); });
  if (opt.keys) keysOf(g, w, right, opt.keys);
}
// A wind barb at (cx, cy): the shaft points toward where the wind comes from; a pennant per 50 knots, a full barb
// per 10 and a half barb for 5 (to the nearest 5 knots); a circle when calm.
function windBarb(g, cx, cy, dir, kt, color) {
  if (typeof kt !== 'number') return;
  g.strokeStyle = color; g.fillStyle = color; g.lineWidth = 1.1;
  let v = Math.round(kt / 5) * 5;
  if (v === 0 || typeof dir !== 'number') { g.beginPath(); g.arc(cx, cy, 3, 0, 2 * Math.PI); g.stroke(); return; }
  const a = dir * Math.PI / 180, sx = Math.sin(a), sy = -Math.cos(a), px = Math.cos(a), py = Math.sin(a), L = 12, B = 6;
  const tipX = cx + sx * L, tipY = cy + sy * L;
  g.beginPath(); g.moveTo(cx, cy); g.lineTo(tipX, tipY); g.stroke();
  let d = 0; const at = k => [tipX - sx * k, tipY - sy * k];
  while (v >= 50) { const [ax, ay] = at(d), [bx, by] = at(d + 4); g.beginPath(); g.moveTo(ax, ay); g.lineTo(ax + px * B, ay + py * B); g.lineTo(bx, by); g.closePath(); g.fill(); d += 5; v -= 50; }
  while (v >= 10) { const [ax, ay] = at(d); g.beginPath(); g.moveTo(ax, ay); g.lineTo(ax + px * B + sx * 2, ay + py * B + sy * 2); g.stroke(); d += 3; v -= 10; }
  if (v >= 5) { const [ax, ay] = at(d === 0 ? 3 : d); g.beginPath(); g.moveTo(ax, ay); g.lineTo(ax + px * B / 2 + sx, ay + py * B / 2 + sy); g.stroke(); }
}
// A weather-type strip: the coverage at each period as a bar on weather.gov's SChc / Chc / Lkly / Ocnl scale.
function drawCoverage(g, w, hh, P, key, color, name) {
  const left = 34, right = 34, top = 16, bottom = hh - 18, levels = ['', 'SChc', 'Chc', 'Lkly', 'Ocnl'], LEVEL = {slight_chance: 1, isolated: 1, patchy: 1, chance: 2, scattered: 2, areas: 2, likely: 3, numerous: 3, occasional: 4, definite: 4, widespread: 4};
  const {x} = frame(g, w, hh, P, {left, right, top, bottom, keysW: keysWidth(g, [[null, color, name]])});
  const y = lv => bottom - lv * (bottom - top) / 4.4;
  g.font = 'italic 9px Arial';
  for (let lv = 1; lv <= 4; lv++) { g.strokeStyle = '#ddd'; g.beginPath(); g.moveTo(left, y(lv)); g.lineTo(w - right, y(lv)); g.stroke(); g.fillStyle = '#333'; g.textAlign = 'left'; g.fillText(levels[lv], 2, y(lv) + 3); g.fillText(levels[lv], w - right + 3, y(lv) + 3); }
  g.strokeStyle = '#000'; g.strokeRect(left + 0.5, 0.5, w - left - right - 1, bottom);
  const bar = Math.max(3, Math.min(12, (w - left - right) / Math.max(P.length, 1) * 0.6));
  g.fillStyle = color;
  P.forEach((p, i) => { const c = coverageOf(p, key); if (!c) return; const lv = LEVEL[c] || 1; g.fillRect(x(i) - bar / 2, y(lv), bar, bottom - y(lv)); });
  keysOf(g, w, right, [[null, color, name]]);
}

export async function tabularPage(ctx) {
  const pt = await hourlyOf(ctx), {pg, f} = pt, pid = pg.place.place_id, base = `/forecast/${pid}/tabular`, tz = pg.place.time_zone;
  const frameView = main => ({title: 'Tabular Forecast', place: pg.place, office: officeOf(pg), marine: pt.marine, main});
  if (f.error) return frameView(h('div', {class: 'page product'}, productHead(pg, f, 'Tabular Forecast'), failure('No forecast', f.error), moreBox(ctx, pid, f, base)));
  if (!f.hourly.length) return frameView(h('div', {class: 'page product'}, productHead(pg, f, 'Tabular Forecast'), h('p', {class: 'notice'}, `The current forecast, issued ${stamp(f.issuedAt, tz)}, has no hours after now.`), moreBox(ctx, pid, f, base)));
  const w = windowOf(ctx, f), u = f.u, wu = windUnitOf(ctx, u), wind = v => round(windIn(v, u.us, wu));
  // A weather type not forecast for an hour prints "--", as weather.gov's table does; an absent gust or wind chill is empty.
  const cov = key => p => { const c = coverageOf(p, key); return c ? COVERAGE[c] : '--'; };
  const rows = [['temp', `Temperature (${u.T})`, p => show(round(p[u.temp])), 'c-temp'], ['dew', `Dewpoint (${u.T})`, p => show(round(p[u.dew])), 'c-dew'],
    ['wchill', `Wind Chill (${u.T})`, p => { const v = windChillOf(p, u); return v == null ? '' : round(v); }, 'c-wchill'],
    ['wind', `Surface Wind (${windLabel(wu)})`, p => show(wind(p[u.wind])), 'c-wind'], ['wind', 'Wind Dir', p => compass(p.wind_dir_deg), 'c-dir'],
    ['wind', 'Gust', p => (typeof p[u.gust] === 'number' && p[u.gust] > (p[u.wind] || 0) ? wind(p[u.gust]) : ''), 'c-gust'], ['cloud', 'Sky Cover (%)', p => show(p.cloud_pct), 'c-sky'],
    ['pop', 'Precipitation Potential (%)', p => show(p.precip_prob_pct), 'c-pop'], ['rh', 'Relative Humidity (%)', p => show(p.humidity_pct), 'c-rh'],
    ['rain', 'Rain', cov('rain'), 'c-rain'], ['tstm', 'Thunder', cov('tstm'), 'c-thunder'], ['snow', 'Snow', cov('snow'), 'c-snow'], ['fzra', 'Freezing Rain', cov('fzra'), 'c-fzra'],
    ['sleet', 'Sleet', cov('sleet'), 'c-sleet'], ['fog', 'Fog', cov('fog'), 'c-fog']].filter(r => w.shown.has(r[0]));
  // weather.gov's two 24-hour tables, one column per hour. A forecast given every three hours (the office's) fills the
  // hours it gives; the hours between stay empty, as weather.gov leaves an hour with no value.
  const t0 = Date.parse(w.slice[0].start), byTime = new Map(w.slice.map(p => [Date.parse(p.start), p]));
  const slots = Array.from({length: 48}, (_, k) => ({at: shift(w.slice[0].start, k), p: byTime.get(t0 + k * 3600e3) || null}));
  const tables = [0, 24].map(k => {
    const S = slots.slice(k, k + 24);
    return h('table', {class: 'tabular'}, h('tbody', {},
      h('tr', {class: 'trow date-row'}, h('th', {}, 'Date'), S.map((s, i) => h('td', {}, i === 0 || S[i - 1].at.slice(0, 10) !== s.at.slice(0, 10) ? `${String(wall(s.at).mo).padStart(2, '0')}/${String(wall(s.at).d).padStart(2, '0')}` : ''))),
      h('tr', {class: 'trow hour-row'}, h('th', {}, `Hour (${zoneAbbr(S[0].at, tz)})`), S.map(s => h('td', {class: 'hour'}, String(wall(s.at).H).padStart(2, '0')))),
      rows.map(([key, name, get, cls]) => h('tr', {class: 'trow ' + cls, 'data-row': key + (name === 'Wind Dir' ? '-dir' : name === 'Gust' ? '-gust' : '')}, h('th', {}, name), S.map(s => h('td', {}, s.p ? get(s.p) : ''))))));
  });
  const xml = downloadLink(dwml(pg.place, f, w.slice), `forecast-${pid}.xml`, 'application/xml', {class: 'xml-button', title: 'Get as XML'}, 'XML');
  return frameView(h('div', {class: 'page product'}, productHead(pg, f, 'Tabular Forecast'), elementForm(ctx, base, f, w, xml, false), h('div', {class: 'tables'}, tables), moreBox(ctx, pid, f, base)));
}

// ---- The office's text products (product.php): versions, Text Only, Print, Product List and Glossary On ----
// product.php's own titles for the products.
const KIND = {discussion: ['Area Forecast Discussion', 'discussion', 'AFD'], zone_forecast: ['Zone Forecast Product', 'zone', 'ZFP'], fire_weather: ['Routine Fire Wx Fcst (With/Without 6-10 Day Outlook)', 'fire', 'FWF'],
  marine: ['Nearshore Marine Forecast', 'marine', 'NSH']};
const asIssued = text => /^\s*(\d{3}\s*\n)?[A-Z]{4}\d{2} [A-Z]{4} \d{6}/.test(String(text || ''));
export async function productPage(ctx, kind) {
  const pid = ctx.params[0], [title, slug] = KIND[kind];
  let provider = explicitProvider(ctx) || DEFAULT, hist = await attempt('gustline.forecast.history', {place_id: pid, provider});
  // A place no office forecast covers shows the model's discussion, as its point forecast shows the model's forecast.
  if (kind === 'discussion' && !explicitProvider(ctx) && !hist.error && !hist.issuances.length) { provider = 'gustline'; hist = await attempt('gustline.forecast.history', {place_id: pid, provider}); }
  const tz = hist.place ? hist.place.time_zone : 'UTC';
  // Versions: each distinct issue of the product, newest first (several forecast issuances may carry the same one).
  const versions = [];
  for (const iss of hist.error ? [] : hist.issuances) {
    const prods = iss.products.filter(p => p.kind === kind || (kind === 'discussion' && p.kind === 'outlook' && !iss.products.some(x => x.kind === 'discussion')));
    const p = prods.find(x => x.kind === kind) || prods[0];
    if (!p) continue;
    const key = p.text_id || iss.issuance_id; // the same archived text carried by several issuances is one version
    if (!versions.some(v => v.key === key)) versions.push({key, product: p, outlook: iss.products.find(x => x.kind === 'outlook' && kind === 'discussion' && x !== p), issuance: iss});
  }
  const n = Math.min(Math.max(1, +(ctx.query.get('version') || 1) || 1), Math.max(1, versions.length)), chosen = versions[n - 1];
  const base = kind === 'marine' ? '/marine/' + pid : `/forecast/${pid}/${slug}`, zoneView = kind === 'zone_forecast' ? 'view=product' : null;
  const q = (v, extra = {}) => { const p = new URLSearchParams(); if (zoneView) p.set('view', 'product'); if (provider !== DEFAULT) p.set('provider', provider); if (v > 1) p.set('version', v); if (ctx.query.get('glossary') === '1' && !('glossary' in extra)) p.set('glossary', '1');
    for (const [k, x] of Object.entries(extra)) if (x != null) p.set(k, x); const s = p.toString(); return base + (s ? '?' + s : ''); };
  const issuer = chosen ? chosen.issuance.issuer || providerName(provider) : providerName(provider);
  let text = null;
  if (chosen) {
    const p = chosen.product;
    text = asIssued(p.text) || kind !== 'discussion' ? p.text + (chosen.outlook ? '\n\n' + chosen.outlook.text : '')
      : [`${title}\n${issuer}\n${productTime(p.issued_at || chosen.issuance.issued_at, tz)}\n\n`, p.text, chosen.outlook ? '\n\n.OUTLOOK...\n' + chosen.outlook.text : '', '\n\n$$'].join('');
  }
  const marine = !hist.error && hist.issuances.some(i => i.status === 'current' && i.products.some(p => p.kind === 'marine'));
  const frameView = main => ({title, place: {place_id: pid, name: hist.place ? hist.place.name : pid}, marine, main});
  if (ctx.query.get('format') === 'text') return {title, bare: true, main: h('pre', {class: 'product-text plain'}, text || `No ${title} has been issued for this place yet.`)};
  const listing = ctx.query.get('list') === '1', glossary = ctx.query.get('glossary') === '1' && !!text;
  const tools = h('p', {class: 'product-tools'}, link('/office/' + pid, {}, 'Home'), ' | ',
    n === 1 && !listing ? h('b', {}, 'Current Version') : link(q(1, {list: null}), {}, 'Current Version'), ' | ',
    n < versions.length ? link(q(n + 1), {}, 'Previous Version') : h('span', {class: 'muted'}, 'Previous Version'), ' | ',
    link(q(n, {format: 'text', glossary: null}), {}, 'Text Only'), ' | ', h('button', {type: 'button', class: 'link-button', onclick: () => window.print()}, 'Print'), ' | ',
    listing ? h('b', {}, 'Product List') : link(q(1, {list: '1'}), {}, 'Product List'), ' | ',
    link(glossary ? (() => { const p = new URLSearchParams(ctx.query); p.delete('glossary'); const s = p.toString(); return base + (s ? '?' + s : ''); })() : q(n, {glossary: '1'}), {}, glossary ? 'Glossary Off' : 'Glossary On'));
  const versionLine = h('p', {class: 'versions', id: 'versions'}, 'Versions: ', versions.slice(0, 50).map((v, i) => [i + 1 === n && !listing ? h('b', {}, String(i + 1)) : link(q(i + 1, {list: null}), {title: stamp(v.product.issued_at || v.issuance.issued_at, tz)}, String(i + 1)), ' ']));
  const productList = h('table', {class: 'versions-table product-list'}, h('thead', {}, h('tr', {}, ['Version', 'Issued'].map(t => h('th', {}, t)))),
    h('tbody', {}, versions.map((v, i) => h('tr', {}, h('td', {}, link(q(i + 1, {list: null}), {}, String(i + 1))), h('td', {}, stamp(v.product.issued_at || v.issuance.issued_at, tz))))));
  const pre = h('pre', {class: 'product-text'}, text || '');
  const body = hist.error ? failure(`No ${title}`, hist.error) : !chosen ? h('p', {class: 'notice'}, `${providerName(provider)} has issued no ${title} for this place.`) : listing ? productList : pre;
  // Glossary On: every occurrence of an NWS glossary term in the text links to its definition, as weather.gov's
  // Glossary On does. The whole glossary is one read (letter "all"), made after the text is shown.
  const after = glossary && !listing ? async (_, current) => {
    pre.classList.add('glossary-loading');
    const r = await attempt('gustline.glossary.list', {letter: 'all'});
    if (!current()) return;
    if (!r.error) linkGlossary(pre, text, r.terms.filter(t => /^[A-Za-z][A-Za-z -]*[A-Za-z]$/.test(t.term)).map(t => ({term: t.term, letter: t.term[0].toUpperCase()})));
    pre.classList.remove('glossary-loading');
  } : null;
  return {...frameView(h('div', {class: 'page product-page'}, h('h1', {class: 'page-title'}, title), h('p', {class: 'issued-by'}, `Issued by ${issuedBy(issuer)}`), tools, versionLine, h('hr', {class: 'product-rule'}),
    h('div', {class: 'product-box'}, body))), after};
}
// Wraps each glossary term found in the text (whole words, longest first, case-insensitive) in a link to its definition.
export const termId = term => 'term-' + term.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
function linkGlossary(pre, text, terms) {
  const sorted = [...new Map(terms.map(t => [t.term.toLowerCase(), t])).values()].sort((a, b) => b.term.length - a.term.length);
  if (!sorted.length) return;
  // Short terms (abbreviations such as "TAF" or "ft") link only where the text writes them exactly as the glossary does.
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), re = new RegExp(`\\b(${sorted.map(t => esc(t.term)).join('|')})\\b`, 'gi');
  const byLower = new Map(sorted.map(t => [t.term.toLowerCase(), t])), parts = [];
  let last = 0;
  for (const m of text.matchAll(re)) {
    const t = byLower.get(m[0].toLowerCase());
    if (!t || (t.term.length <= 3 && m[0] !== t.term)) continue;
    parts.push(text.slice(last, m.index), link(`/glossary?letter=${t.letter}#${termId(t.term)}`, {class: 'glossary-term'}, m[0]));
    last = m.index + m[0].length;
  }
  parts.push(text.slice(last));
  pre.replaceChildren(...parts);
}
