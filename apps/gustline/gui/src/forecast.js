// Forecast, past-weather, air-quality and alert pages, modelled on weather.gov's screens: the home page with
// its hazards map, the point forecast (current conditions, extended forecast with pictures, detailed
// forecast, map and "About this forecast"), the hourly weather graph, the tabular forecast, the forecast
// discussion with its versions, the observation history and the watches/warnings text. Air quality and sun
// times have no weather.gov screen of their own; they use the same panels (see evidence/README.md).
import {read, attempt, has} from '/src/bridge.js';
import {h, link, words, titleCase, plural, wall, stamp, dayStamp, shortDay, monthName, addMonths, shift, localMidnight, zoneAbbr, clock,
  unitsOf, round, otherTemp, compass, show, PROVIDERS, providerName, eventName, POLLUTANTS, AQI, AQI_ORDER, aqiName, aqiSwatch, EVENT_COLORS,
  skyKind, skyPicture, shortText, canvas, panel, failure, latLon, elevation, wxWords, skyWords, obsKind, hazardKind, windChillF, heatIndexF,
  convertRecord, pageUnits, windIn} from '/src/ui.js';

// ---- Shared reads ----
async function placeOf(ctx) {
  const place = (await read('gustline.places.get', {place_id: ctx.params[0]})).place;
  const saved = ctx.shell.saved.find(s => s.place_id === place.place_id) || null;
  return {place, saved, label: saved ? saved.label : place.name};
}
// The forecast a page shows unless ?provider= says otherwise: the NWS office's own (Regional Weather Office), as on
// weather.gov; a place no office forecast covers falls back to the Gustline model. Links carry ?provider= only when
// the source is not the default.
const DEFAULT = 'regional_office';
const providerFrom = ctx => (PROVIDERS[ctx.query.get('provider')] ? ctx.query.get('provider') : DEFAULT);
async function chooseProvider(ctx, place) {
  if (PROVIDERS[ctx.query.get('provider')]) return ctx.query.get('provider');
  const hist = await attempt('gustline.forecast.history', {place_id: place.place_id, kind: 'weather', provider: DEFAULT});
  return !hist.error && hist.issuances.some(i => i.status === 'current') ? DEFAULT : 'gustline';
}
const earlier = (a, b) => (Date.parse(a) <= Date.parse(b) ? a : b), later = (a, b) => (Date.parse(a) >= Date.parse(b) ? a : b);

// The query a page's links carry: the forecast source and a page-level unit choice (?unit=si / ?unit=us).
function linkQuery(ctx, provider, extra = {}) {
  const p = new URLSearchParams();
  if (provider && provider !== DEFAULT) p.set('provider', provider);
  const unit = ctx.query.get('unit'); if (unit === 'si' || unit === 'us') p.set('unit', unit);
  for (const [k, v] of Object.entries(extra)) if (v == null) p.delete(k); else p.set(k, v);
  const s = p.toString();
  return s ? '?' + s : '';
}

// The current issuance for a place and provider, with its hourly and daily periods, read as the App states them.
// `units` is the page's system; the reads come in the account's (`account`) and are converted when they differ.
async function forecastOf(place, provider, units, account = units) {
  const hist = await attempt('gustline.forecast.history', {place_id: place.place_id, kind: 'weather', provider});
  if (hist.error) return {error: hist.error};
  const current = hist.issuances.find(i => i.status === 'current');
  if (!current) return {error: {message: 'No forecast from ' + providerName(provider) + ' has been issued for this place yet.'}, asOf: hist.as_of, history: hist.issuances};
  const asOf = hist.as_of, horizon = earlier(current.valid_to, shift(current.issued_at, 72));
  const from = later(current.valid_from, asOf);
  let hourly = {periods: [], products: [], other_providers_available: []}, daily = {periods: []};
  if (Date.parse(from) <= Date.parse(horizon)) hourly = await read('gustline.forecast.get', {place_id: place.place_id, from, to: horizon, granularity: 'hourly', provider});
  const dailyTo = earlier(current.valid_to, shift(current.issued_at, 24 * 7));
  if (Date.parse(asOf) <= Date.parse(dailyTo)) daily = await read('gustline.forecast.get', {place_id: place.place_id, from: asOf, to: dailyTo, granularity: 'daily', provider});
  const conv = rows => rows.map(r => convertRecord(r, account, units));
  return {asOf, current, history: hist.issuances, hourly: conv(hourly.periods), daily: conv(daily.periods), products: hourly.products || daily.products || current.products || [],
    others: [...new Set([...(hourly.other_providers_available || []), ...(daily.other_providers_available || [])])], units, u: unitsOf(units)};
}

// Short words for a period from its hours, when the forecast gives none: the most likely weather type
// ("Chance Rain", "Rain Likely", "Patchy Fog"), else the sky ("Mostly Cloudy", "Clear").
const TYPE_WORDS = {rain: 'Rain', showers: 'Showers', drizzle: 'Drizzle', snow: 'Snow', thunder: 'T-storms', freezing_rain: 'Freezing Rain', sleet: 'Sleet', fog: 'Fog'};
const COVER_WORDS = {slight_chance: 'Slight Chance', chance: 'Chance', isolated: 'Isolated', scattered: 'Scattered', numerous: 'Numerous', areas: 'Areas Of', patchy: 'Patchy',
  widespread: 'Widespread', occasional: 'Occasional'};
function hoursText(hours, night) {
  if (!hours.length) return '';
  const rank = {slight_chance: 1, isolated: 1, patchy: 1, chance: 2, scattered: 2, areas: 2, likely: 3, numerous: 3, occasional: 3, definite: 4, widespread: 4};
  let best = null;
  for (const p of hours) for (const w of Array.isArray(p.weather) ? p.weather : []) if (TYPE_WORDS[w.type] && (!best || (rank[w.coverage] || 0) > (rank[best.coverage] || 0))) best = w;
  if (best) return (best.coverage === 'likely' ? `${TYPE_WORDS[best.type]} Likely` : best.coverage === 'definite' ? TYPE_WORDS[best.type] : `${COVER_WORDS[best.coverage] || ''} ${TYPE_WORDS[best.type]}`.trim()) + '.';
  const cl = hours.map(p => p.cloud_pct).filter(v => typeof v === 'number');
  if (!cl.length) return '';
  const c = cl.reduce((a, b) => a + b, 0) / cl.length;
  return (c < 10 ? (night ? 'Clear' : 'Sunny') : c < 30 ? (night ? 'Mostly Clear' : 'Mostly Sunny') : c < 60 ? (night ? 'Partly Cloudy' : 'Partly Sunny') : c < 85 ? 'Mostly Cloudy' : 'Cloudy') + '.';
}

// Day and night periods the way a point forecast lists them ("Today", "Tonight", "Saturday", "Saturday Night"):
// day 6 am-6 pm, night 6 pm-6 am, each with its chance of precipitation (the highest hourly chance in the period,
// to the nearest 10% as weather.gov prints it; the day's own chance beyond the hourly forecast).
function periodsOf(f) {
  const today = f.asOf.slice(0, 10), hour = wall(f.asOf).H, out = [], off = (f.asOf.match(/([+-]\d{2}:\d{2})$/) || ['+00:00'])[0];
  const at = (date, H) => `${date}T${String(H).padStart(2, '0')}:00:00${off}`;
  const next = date => new Date(Date.parse(date + 'T12:00:00Z') + 864e5).toISOString().slice(0, 10);
  const pop = (from, to, fallback) => {
    const hrs = f.hourly.filter(p => Date.parse(p.start) >= Date.parse(from) && Date.parse(p.start) < Date.parse(to) && typeof p.precip_prob_pct === 'number');
    const v = hrs.length ? Math.max(...hrs.map(p => p.precip_prob_pct)) : fallback;
    return typeof v === 'number' ? Math.round(v / 10) * 10 : null;
  };
  const hoursIn = (from, to) => f.hourly.filter(p => Date.parse(p.start) >= Date.parse(from) && Date.parse(p.start) < Date.parse(to));
  for (const d of f.daily) {
    const name = d.date === today ? null : wall(d.date).weekday;
    const dayFrom = d.date === today ? later(at(d.date, 6), f.asOf) : at(d.date, 6), nightFrom = d.date === today ? later(at(d.date, 18), f.asOf) : at(d.date, 18);
    const dayHours = hoursIn(dayFrom, at(d.date, 18)), nightHours = hoursIn(nightFrom, at(next(d.date), 6));
    // A period the forecast gives no words for takes short words from its own hours (sky cover and weather types);
    // one with neither words nor hours (the last, partly covered date) is left out, as weather.gov ends its list.
    if ((d.date !== today || hour < 18) && (d.day_text || dayHours.length || d.date === today)) out.push({name: name || (hour < 12 ? 'Today' : 'This Afternoon'), night: false, temp: d[f.u.high],
      text: d.day_text || hoursText(dayHours, false) || d.headline || '', issued: !!d.day_text, from: dayFrom, to: at(d.date, 18), pop: pop(dayFrom, at(d.date, 18), d.precip_prob_pct)});
    if (d.night_text || (nightHours.length > 1 && hoursOf(nightHours[0], nightHours[nightHours.length - 1]) >= 6)) out.push({name: name ? name + ' Night' : 'Tonight', night: true, temp: d[f.u.low], text: d.night_text || hoursText(nightHours, true), issued: !!d.night_text,
      from: nightFrom, to: at(next(d.date), 6), pop: pop(nightFrom, at(next(d.date), 6), d.precip_prob_pct)});
  }
  return out;
}

// ---- The map: the places Gustline knows, by latitude and longitude, with hazard areas shaded. Gustline has no
// zone outlines or base map, so this is a locator; clicking a place opens its forecast. ----
function placeMap(places, {focus = null, covered = new Map(), label, go, height = 330, cls = 'map'}) {
  let hits = [];
  const c = canvas(cls, label, (g, w, hh) => {
    const pts = places.length ? places : [];
    const lats = pts.map(p => p.latitude), lons = pts.map(p => p.longitude);
    const half = (a, b) => Math.max(0.35, (b - a) / 2 + 0.25);
    const mLa = (Math.min(...lats) + Math.max(...lats)) / 2, mLo = (Math.min(...lons) + Math.max(...lons)) / 2;
    const hLa = half(Math.min(...lats), Math.max(...lats)), hLo = half(Math.min(...lons), Math.max(...lons));
    const k = Math.cos(mLa * Math.PI / 180), scale = Math.min((w - 40) / (2 * hLo * k), (hh - 40) / (2 * hLa));
    const X = p => w / 2 + (p.longitude - mLo) * k * scale, Y = p => hh / 2 - (p.latitude - mLa) * scale;
    g.fillStyle = '#f2efe6'; g.fillRect(0, 0, w, hh);
    // graticule every degree
    g.strokeStyle = '#d9d4c5'; g.lineWidth = 1; g.font = '10px Arial'; g.fillStyle = '#8a8471';
    for (let la = Math.ceil(mLa - hLa - 1); la <= mLa + hLa + 1; la++) { const y = Y({latitude: la}); g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); g.fillText(la + '°N', 4, y - 3); }
    for (let lo = Math.ceil(mLo - hLo / k - 1); lo <= mLo + hLo / k + 1; lo++) { const x = X({longitude: lo}); g.beginPath(); g.moveTo(x, 0); g.lineTo(x, hh); g.stroke(); g.fillText(Math.abs(lo) + '°W', x + 3, hh - 4); }
    for (const p of pts) {
      const col = covered.get(p.place_id);
      if (col) { g.fillStyle = col + '88'; g.strokeStyle = col; g.lineWidth = 2; g.beginPath(); g.arc(X(p), Y(p), 24, 0, 2 * Math.PI); g.fill(); g.stroke(); }
    }
    hits = [];
    // Markers first, then each label at the first spot (right, left, below, above, then further down) that
    // overlaps no marker and no earlier label and stays inside the map.
    for (const p of pts) {
      const me = focus && p.place_id === focus;
      g.fillStyle = me ? '#1f7a1f' : '#205493'; g.strokeStyle = '#fff'; g.lineWidth = 1.5;
      g.beginPath(); if (me) g.rect(X(p) - 7, Y(p) - 7, 14, 14); else g.arc(X(p), Y(p), 5, 0, 2 * Math.PI); g.fill(); g.stroke();
      hits.push({p, x: X(p), y: Y(p)});
    }
    const boxes = hits.map(t => [t.x - 9, t.y - 9, t.x + 9, t.y + 9]);
    const clear = b => b[0] >= 2 && b[2] <= w - 2 && b[1] >= 2 && b[3] <= hh - 22 && !boxes.some(o => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]);
    for (const t of [...hits].sort((a, b) => (b.p.place_id === focus) - (a.p.place_id === focus) || a.y - b.y)) {
      const me = focus && t.p.place_id === focus;
      g.font = (me ? 'bold ' : '') + '12px Arial';
      const tw = g.measureText(t.p.name).width, spots = [[t.x + 11, t.y - 6], [t.x - 11 - tw, t.y - 6], [t.x - tw / 2, t.y + 10], [t.x - tw / 2, t.y - 23]];
      for (let k = 1; k < 6; k++) spots.push([t.x + 11, t.y - 6 + 14 * k], [t.x - 11 - tw, t.y - 6 + 14 * k], [t.x + 11, t.y - 6 - 14 * k]);
      const spot = spots.map(([x, y]) => [x, y, x + tw, y + 13]).find(clear) || [Math.min(Math.max(2, t.x + 11), w - 2 - tw), t.y - 6, 0, 0];
      boxes.push([spot[0], spot[1], spot[0] + tw, spot[1] + 13]);
      g.fillStyle = 'rgba(255,255,255,0.75)'; g.fillRect(spot[0] - 1, spot[1], tw + 2, 13);
      g.fillStyle = '#222'; g.fillText(t.p.name, spot[0], spot[1] + 10);
    }
    const km = 20 / 111 * scale; g.strokeStyle = '#555'; g.lineWidth = 2; g.beginPath(); g.moveTo(w - 20 - km, hh - 14); g.lineTo(w - 20, hh - 14); g.stroke();
    g.fillStyle = '#555'; g.font = '10px Arial'; g.fillText('20 km', w - 20 - km, hh - 18);
  }, {style: `height:${height}px`, tabindex: '0'});
  c.addEventListener('click', e => {
    const r = c.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    const best = hits.map(t => ({...t, d: Math.hypot(t.x - x, t.y - y)})).sort((a, b) => a.d - b.d)[0];
    if (best && best.d < 30 && go) go('/forecast/' + best.p.place_id);
  });
  return c;
}

// Alerts that affect a place, for every status, newest first.
async function alertsFor(placeId) {
  const r = await attempt('gustline.alerts.list', {place_id: placeId});
  return r.error ? [] : r.alerts.sort((a, b) => Date.parse(b.version.issued_at) - Date.parse(a.version.issued_at));
}
// The run's virtual time, rendered in the place's own zone.
const placeNow = async pid => (await read('gustline.alerts.list', {place_id: pid})).as_of;
const live = a => a.status === 'active' || a.status === 'upcoming';

// ---- Home (weather.gov home page) ----
export async function home(ctx) {
  const {saved, place} = ctx.shell, places = (await read('gustline.places.search', {query: ''})).places;
  const covered = new Map(), hazards = [];
  for (const p of places) for (const a of await alertsFor(p.place_id)) if (live(a)) {
    if (!covered.has(p.place_id)) covered.set(p.place_id, EVENT_COLORS[a.version.event] || '#888');
    if (!hazards.some(x => x.alert_id === a.alert_id)) hazards.push({...a, place: p});
  }
  const pl = place ? place.place_id : null;
  let headline;
  if (hazards.length) {
    const top = hazards.sort((a, b) => ['extreme', 'severe', 'moderate', 'minor'].indexOf(a.version.severity) - ['extreme', 'severe', 'moderate', 'minor'].indexOf(b.version.severity))[0];
    headline = h('div', {class: 'headline'}, h('h1', {}, link('/alerts/' + top.alert_id, {}, top.version.headline)),
      h('p', {}, top.version.instruction, ' ', link('/alerts', {}, `${plural(hazards.length, 'hazard')} in effect or expected for your places >`)));
  } else if (pl) {
    const f = await forecastOf(place, await chooseProvider(ctx, place), ctx.shell.settings.units);
    const d = f.daily && f.daily[0];
    headline = h('div', {class: 'headline'}, h('h1', {}, `No hazards in effect for your places`),
      h('p', {}, d ? `${place.label} today: ${d.day_text || d.headline} ` : '', link('/forecast/' + pl, {}, 'Read the forecast >')));
  } else headline = h('div', {class: 'headline'}, h('h1', {}, 'Welcome to Gustline'), h('p', {}, 'Save a place to see its forecast, past weather, air quality and alerts. ', link('/places', {}, 'Find a place >')));
  const events = [...new Set(hazards.map(a => a.version.event))];
  const legend = h('ul', {class: 'legend'}, [...events.map(e => h('li', {}, h('i', {style: `background:${EVENT_COLORS[e] || '#888'}`}), link('/alerts?event=' + e, {}, eventName(e)))),
    h('li', {}, h('i', {class: 'legend-none'}), 'No hazard')]);
  const quick = pl ? [['Active Alerts', '/alerts'], ['Hourly Graph', `/forecast/${pl}/graph`], ['Observations', '/obhistory/' + pl], ['Air Quality', '/air/' + pl],
    ['Forecast Discussion', `/forecast/${pl}/discussion`], ['Alert Rules', '/rules']] : [['Active Alerts', '/alerts'], ['Find a Place', '/places']];
  const collage = ['sunny', 'thunder', 'snow', 'rain', 'smoke', 'fog', 'night_partly', 'partly_sunny'];
  return {title: 'Gustline weather and air quality', main: h('div', {class: 'page home'},
    h('div', {class: 'row top-row'},
      h('div', {class: 'col-side'}, searchBox(ctx, places)),
      h('div', {class: 'col-main'}, headline)),
    h('div', {class: 'row'},
      h('aside', {class: 'col-side'}, h('div', {class: 'places-box'}, h('h2', {}, 'Your Gustline Places'),
        saved.length ? h('ul', {}, saved.map(s => h('li', {}, link('/forecast/' + s.place_id, {}, s.label), s.saved_place_id === ctx.shell.settings.default_saved_place_id ? h('small', {}, ' (default)') : null)))
          : h('p', {}, 'No saved places yet.'),
        link('/places', {class: 'btn'}, 'Manage places'))),
      h('div', {class: 'col-main'},
        h('ul', {class: 'tab-links'}, quick.map(([t, href]) => h('li', {}, link(href, {}, t)))),
        h('figure', {class: 'hazard-map'}, placeMap(places, {focus: pl, covered, go: ctx.go, height: 420,
          label: `Map of ${places.length} places. ${hazards.length ? 'Hazards: ' + hazards.map(a => eventName(a.version.event) + ' at ' + a.place.name).join('; ') : 'No hazards in effect.'}`}),
        h('figcaption', {}, 'Click a place on the map for its forecast. Positions by latitude and longitude.')), legend)),
    h('div', {class: 'promo'}, h('div', {class: 'collage'}, collage.map(k => h('img', {src: `/assets/sky/${k}.jpg`, alt: '', width: 86, height: 86}))),
      h('div', {class: 'promo-text'}, h('h2', {}, link('/rules', {}, 'Gustline alerts')), h('p', {}, 'Before, during and after the weather that matters to you: rules for forecasts, observations, air quality and official alerts at your places.'))))};
}
// weather.gov's "Local forecast by City, St" box: one matching place opens its forecast; several open the list.
function searchBox(ctx, places = []) {
  const names = places.map(p => p.name).slice(0, 2);
  const input = h('input', {type: 'search', id: 'q', name: 'q', placeholder: 'Enter location ...'});
  return h('form', {class: 'search-box', role: 'search', onsubmit: async e => {
      e.preventDefault();
      const q = input.value.trim();
      if (!q) return ctx.go('/places');
      document.querySelector('#app').setAttribute('aria-busy', 'true'); // until the next page is shown
      const found = (await read('gustline.places.search', {query: q})).places;
      ctx.go(found.length === 1 ? '/forecast/' + found[0].place_id : '/places?q=' + encodeURIComponent(q) + '#find');
    }},
    h('label', {for: 'q'}, 'Local forecast by', h('br'), '"Place name"'),
    h('div', {class: 'search-row'}, input, h('button', {type: 'submit', class: 'btn'}, 'Go')),
    h('details', {class: 'location-help'}, h('summary', {class: 'small-link'}, 'Location Help'),
      h('p', {class: 'small'}, `Type all or part of a place name${names.length ? ', such as ' + names.map(n => `“${n}”`).join(' or ') : ''}. If one place matches, its forecast opens; if several match, choose one from the list. `,
        link('/places#find', {}, 'See every place Gustline covers.'))));
}

// ---- Point forecast (forecast.weather.gov's 7-day forecast page) ----
// The latest observation's sky words and picture: from the station's own present weather and sky report when it
// gives them (weather.gov's words), otherwise from the current forecast hour's cloud cover and the observation's
// rain and visibility.
function observedSky(row, hour, place, u) {
  if (!row) return null;
  const H = wall(row.observed_at).H, night = H >= 18 || H < 6;
  if (row.weather || row.sky) {
    const text = wxWords(row.weather) || skyWords(row.sky, night);
    if (text) return {text, kind: obsKind(text, night)};
  }
  const wet = (row.precip_mm || row.precip_in || 0) > 0, cloud = hour ? hour.cloud_pct : null;
  // Low visibility in nearly saturated air is fog (weather.gov's "Fog/Mist", "Fog" under 5/8 mile); in dry air, haze or smoke.
  const lowVis = row[u.vis] != null && row[u.vis] < (u.us ? 6.2 : 10), foggy = lowVis && (row.humidity_pct ?? 0) >= 90;
  const text = wet ? 'Rain' : foggy ? (row[u.vis] < (u.us ? 0.63 : 1) ? 'Fog' : 'Fog/Mist') : lowVis ? (place.monitor_id ? 'Smoke' : 'Haze') : cloud == null ? (night ? 'Clear' : 'Fair') : cloud < 20 ? (night ? 'Clear' : 'Fair') : cloud < 45 ? 'A Few Clouds' : cloud < 75 ? 'Partly Cloudy' : cloud < 90 ? 'Mostly Cloudy' : 'Overcast';
  return {text, kind: obsKind(text, night)};
}
// "29.73 in (1007.4 mb)" from the altimeter setting and the sea-level pressure, whichever are reported.
const barometer = o => (typeof o.altimeter_inhg === 'number' && typeof o.sea_level_hpa === 'number' ? `${o.altimeter_inhg.toFixed(2)} in (${o.sea_level_hpa.toFixed(1)} mb)`
  : typeof o.altimeter_inhg === 'number' ? `${o.altimeter_inhg.toFixed(2)} in` : typeof o.sea_level_hpa === 'number' ? `${o.sea_level_hpa.toFixed(1)} mb` : null);
// Wind chill and heat index for a reading in either system, in that system's degrees (NWS formulas).
function chillAndHeat(o, u) {
  const t = o[u.temp], w = o[u.wind], rh = o.humidity_pct;
  if (typeof t !== 'number') return {chill: null, heat: null};
  const tf = u.us ? t : t * 9 / 5 + 32, mph = typeof w === 'number' ? (u.us ? w : w / 1.609344) : null;
  const back = v => (v == null ? null : Math.round(u.us ? v : (v - 32) * 5 / 9));
  return {chill: back(windChillF(tf, mph)), heat: back(heatIndexF(tf, rh))};
}

export async function pointForecast(ctx) {
  const {place, saved, label} = await placeOf(ctx), provider = await chooseProvider(ctx, place), account = ctx.shell.settings.units, units = pageUnits(ctx);
  const f = await forecastOf(place, provider, units, account), now = f.asOf || (await placeNow(place.place_id));
  const obs = place.station_id ? await attempt('gustline.observations.get', {place_id: place.place_id, from: shift(now, -24 * 4), to: now}) : null;
  // A station with no report in the last four days: find when it last reported (up to a year back).
  let lastReport = null;
  if (obs && !obs.error && !obs.observations.length) {
    const r = await attempt('gustline.observations.get', {place_id: place.place_id, from: shift(now, -24 * 365), to: now});
    if (!r.error && r.observations.length) lastReport = r.observations[r.observations.length - 1].observed_at;
  }
  const air = place.monitor_id ? await attempt('gustline.air.current', {place_id: place.place_id}) : null;
  const alerts = await alertsFor(place.place_id), places = (await read('gustline.places.search', {query: ''})).places;
  const u = unitsOf(units), pid = place.place_id, q = linkQuery(ctx, provider), qp = linkQuery(ctx, provider, {unit: null});
  const hazards = alerts.filter(live);
  const hazardBox = hazards.length ? h('div', {class: 'hazards', id: 'hazards'}, h('h2', {}, 'Hazardous Weather Conditions'),
    h('ul', {}, hazards.map(a => h('li', {}, link('/alerts/' + a.alert_id, {}, eventName(a.version.event)),
      ` ${a.status === 'upcoming' ? 'from ' + stamp(a.version.onset, place.time_zone) + ' ' : ''}until ${stamp(a.version.expires, place.time_zone)}`)))) : null;
  // Current conditions.
  const latest = obs && !obs.error && obs.observations.length ? convertRecord(obs.observations[obs.observations.length - 1], account, units) : null;
  const station = obs && !obs.error ? obs.station : null, nowSky = observedSky(latest, !f.error && f.hourly[0], place, u);
  const ch = latest ? chillAndHeat(latest, u) : {};
  const pair = v => `${round(v)}${u.T} (${otherTemp(v, u.us)}${u.other})`;
  const current = panel(h('div', {}, h('p', {class: 'panel-kicker'}, 'Current conditions at'), h('h2', {class: 'panel-title'}, station ? station.name : 'No observing station'),
    h('p', {class: 'panel-sub'}, h('b', {}, 'Lat: '), `${place.latitude.toFixed(2)}°N `, h('b', {}, 'Lon: '), `${Math.abs(place.longitude).toFixed(2)}°W `, h('b', {}, 'Elev: '), elevation(place, u.us) + '.')),
  !latest ? h('p', {}, obs && obs.error ? obs.error.message : station ? `${station.name} has not reported ${lastReport ? 'since ' + stamp(lastReport, place.time_zone) : 'in the last year'}. `
      : 'This place has no observing station; the forecast is shown below. ', station ? link('/obhistory/' + pid, {}, 'Observation history') : null) : h('div', {class: 'current'},
    h('div', {class: 'current-big'}, nowSky ? skyPicture(nowSky.kind, nowSky.text) : null, h('div', {}, h('p', {class: 'current-sky'}, nowSky ? nowSky.text : ''),
      h('p', {class: 'current-temp'}, show(round(latest[u.temp]), u.T)), h('p', {class: 'current-other'}, show(otherTemp(latest[u.temp], u.us), u.other)))),
    h('table', {class: 'current-table'}, h('tbody', {}, [['Humidity', show(latest.humidity_pct, '%')], ['Wind Speed', latest[u.wind] == null ? '—' : round(latest[u.wind]) === 0 ? 'Calm' : `${compass(latest.wind_dir_deg)} ${round(latest[u.wind])} ${u.W}`],
      // A gust is reported only when it is above the sustained wind, as weather.gov shows it.
      latest[u.gust] != null && latest[u.gust] > (latest[u.wind] ?? 0) ? ['Gusts', `${round(latest[u.gust])} ${u.W}`] : null,
      barometer(latest) ? ['Barometer', barometer(latest)] : null,
      ['Dewpoint', latest[u.dew] == null ? '—' : pair(latest[u.dew])], ['Visibility', show(latest[u.vis], ' ' + u.V)],
      ch.chill != null ? ['Wind Chill', pair(ch.chill)] : ch.heat != null ? ['Heat Index', pair(ch.heat)] : null,
      ['Last update', stamp(latest.observed_at, place.time_zone)]]
      .filter(Boolean).map(([k, v]) => h('tr', {}, h('th', {}, k), h('td', {}, v))))),
    h('div', {class: 'more-info'}, h('b', {}, 'More Information:'), h('ul', {}, h('li', {}, link('/obhistory/' + pid, {}, 'Observation History')),
      h('li', {}, link(`/forecast/${pid}/graph${q}`, {}, 'Hourly Weather Forecast')), h('li', {}, link(`/forecast/${pid}/discussion${qp}`, {}, 'Forecast Discussion')),
      place.monitor_id ? h('li', {}, link('/air/' + pid, {}, 'Air Quality')) : null))), {id: 'current-conditions'});
  // Extended forecast with pictures. A hazard in effect during some periods frames them in orange with its name on top.
  const periods = f.error ? [] : periodsOf(f), seen = new Map();
  const hazardIn = p => hazards.find(a => Date.parse(a.version.onset || a.version.issued_at) < Date.parse(p.to) && Date.parse(a.version.expires) > Date.parse(p.from));
  const items = [];
  for (const p of periods.slice(0, hazards.length ? 8 : 9)) {
    const kind = skyKind(p.text, p.night), n = seen.get(kind) || 0, hz = hazardIn(p);
    seen.set(kind, n + 1);
    const tile = h('li', {class: 'tombstone'},
      h('p', {class: 'period-name'}, p.name),
      h('div', {class: 'sky-box'}, skyPicture(kind, shortText(p.text) + (p.pop >= 20 ? `, ${p.pop}% chance of precipitation` : ''), n), p.pop >= 20 ? h('span', {class: 'pop'}, `${p.pop}%`) : null),
      h('p', {class: p.night ? 'temp temp-low' : 'temp temp-high'}, `${p.night ? 'Low' : 'High'}: ${show(round(p.temp), ' ' + u.T)}`),
      h('p', {class: 'short-desc'}, shortText(p.text)));
    const last = items[items.length - 1];
    if (hz && last && last.alert === hz.alert_id) last.tiles.push(tile);
    else items.push(hz ? {alert: hz.alert_id, event: hz.version.event, tiles: [tile]} : {tile});
  }
  const tiles = items.map(it => (it.tile ? it.tile : h('li', {class: 'hazard-group'},
    link('/alerts/' + it.alert, {class: 'hazard-group-title'}, eventName(it.event)), h('ul', {class: 'hazard-group-tiles'}, it.tiles))));
  const extended = panel(h('div', {}, h('p', {class: 'panel-kicker'}, 'Extended Forecast for'), h('h2', {class: 'panel-title'}, label + (label !== place.name ? ` (${place.name})` : ''))),
    f.error ? h('p', {}, f.error.message) : h('div', {class: 'extended'},
      hazards.length ? link('/alerts?place=' + pid, {class: 'hazard-info'}, h('span', {class: 'info-i', 'aria-hidden': 'true'}, 'i'), 'Click here for hazard details and duration') : null,
      h('ul', {class: 'tombstones' + (items.some(it => !it.tile) ? ' with-hazard' : '')}, hazards.slice(0, 1).map(a => h('li', {class: 'tombstone hazard-tile'},
        link('/alerts/' + a.alert_id, {}, h('p', {class: 'period-name'}, a.status === 'upcoming' ? `From ${clock(wall(a.version.onset))} ${shortDay(a.version.onset)}` : `NOW until ${clock(wall(a.version.expires))} ${wall(a.version.expires).weekday.slice(0, 3)}`),
          skyPicture(hazardKind(a.version.event), eventName(a.version.event)), h('span', {class: 'hazard-box'}, eventName(a.version.event))))), tiles)), {id: 'seven-day-forecast'});
  const detailed = panel('Detailed Forecast', f.error ? h('p', {}, f.error.message) : h('table', {class: 'detailed'}, h('tbody', {}, periods.map(p => h('tr', {},
    h('th', {}, p.name), h('td', {}, detailText(p, u)))))), {id: 'detailed-forecast'});
  const si = !u.us, unitLink = si ? ['U.S. Customary Units', `/forecast/${pid}${linkQuery(ctx, provider, {unit: 'us'})}`] : ['International System of Units', `/forecast/${pid}${linkQuery(ctx, provider, {unit: 'si'})}`];
  const zoneName = place.zone_name || place.name;
  const more = panel('Additional Forecasts and Information', h('div', {},
    h('p', {class: 'zone-link'}, link(`/forecast/${pid}/zone${qp}`, {}, `Zone Area Forecast for ${zoneName}`)),
    h('ul', {class: 'link-grid'}, [['Forecast Discussion', `/forecast/${pid}/discussion${qp}`], ['Hourly Weather Forecast', `/forecast/${pid}/graph${q}`], ['Air Quality', place.monitor_id ? '/air/' + pid : null],
      ['Printable Forecast', `/forecast/${pid}/print${q}`], ['Tabular Forecast', `/forecast/${pid}/tabular${q}`], unitLink,
      ['Text Only Forecast', `/forecast/${pid}/text${q}`], ['Observation History', '/obhistory/' + pid], ['Watches and Warnings', '/alerts?place=' + pid],
      ['Forecast Versions', `/forecast/${pid}/discussion${qp}#versions`], saved ? ['New Alert Rule for this place', '/rules/new?place=' + saved.saved_place_id] : null]
      .filter(x => x && x[1]).map(([t, href]) => h('li', {}, link(href, {}, t))))), {id: 'additional'});
  // Right column: map, about this forecast, air quality, sun
  const zonePlaces = places.filter(p => Math.abs(p.latitude - place.latitude) < 1.5 && Math.abs(p.longitude - place.longitude) < 2);
  const covered = new Map();
  for (const a of hazards) for (const p of zonePlaces) if (p.zone_id === place.zone_id) covered.set(p.place_id, EVENT_COLORS[a.version.event] || '#c00');
  const map = h('div', {class: 'map-box'}, h('p', {class: 'map-note'}, 'Click map to change the forecast location'),
    placeMap(zonePlaces, {focus: pid, covered, go: ctx.go, height: 330, label: `${place.name} and ${plural(zonePlaces.length - 1, 'nearby place')}`}),
    h('p', {class: 'map-legend'}, h('i', {class: 'legend-focus'}), 'Forecast point', hazards.length ? [h('i', {class: 'legend-hazard'}), 'Hazard area'] : null));
  const others = f.error ? [] : f.others;
  const providerForm = h('form', {class: 'provider-form', action: '/forecast/' + pid, 'data-get': 'true', 'data-autosubmit': 'true'},
    h('label', {for: 'provider'}, 'Forecast source: '), h('select', {id: 'provider', name: 'provider'}, Object.keys(PROVIDERS).map(k =>
      h('option', {value: k, selected: k === provider ? true : null, disabled: k !== provider && !others.includes(k) ? true : null}, providerName(k) + (k !== provider && !others.includes(k) ? ' (none issued)' : '')))),
    ctx.query.get('unit') ? h('input', {type: 'hidden', name: 'unit', value: ctx.query.get('unit')}) : null,
    h('noscript', {}, h('button', {type: 'submit'}, 'Show')));
  const about = panel('About this Forecast', h('table', {class: 'about'}, h('tbody', {},
    h('tr', {}, h('th', {}, 'Point Forecast:'), h('td', {}, place.name, h('br'), `${latLon(place)} (Elev. ${elevation(place, u.us)})`)),
    f.error ? null : h('tr', {}, h('th', {}, 'Last Update:'), h('td', {}, stamp(f.current.issued_at, place.time_zone))),
    f.error ? null : h('tr', {}, h('th', {}, 'Forecast Valid:'), h('td', {}, `${stamp(f.current.valid_from, place.time_zone)} – ${stamp(f.current.valid_to, place.time_zone)}`)),
    h('tr', {}, h('td', {colspan: 2}, providerForm)),
    h('tr', {}, h('td', {colspan: 2}, link(`/forecast/${pid}/discussion${qp}`, {}, 'Forecast Discussion')))))) ;
  const airBox = !place.monitor_id ? panel('Air Quality', h('p', {}, 'No air-quality monitor or air forecast area covers this place.'), {id: 'air-summary'}) : panel('Air Quality', !air || air.error ? h('p', {}, air ? air.error.message : '') : h('div', {class: 'air-mini'},
    h('p', {}, h('span', {class: 'aqi-number aqi-' + (air.category || 'none')}, show(air.aqi)), ' ', h('strong', {}, aqiName(air.category))),
    aqiBand(air.aqi, 'small'),
    h('p', {}, `${air.monitor.name}, ${stamp(air.observed_at, place.time_zone)}${air.stale ? ' (more than 3 hours old)' : ''}`), link('/air/' + pid, {}, 'Air quality details')), {id: 'air-summary'});
  const sun = await attempt('gustline.astro.get', {place_id: pid, date: (f.asOf || now).slice(0, 10)});
  const sunRows = [['Civil dawn', sun.civil_dawn], ['Sunrise', sun.sunrise], ['Sunset', sun.sunset], ['Civil dusk', sun.civil_dusk]]
    .map(([k, v]) => h('tr', {}, h('th', {}, k), h('td', {}, v ? `${clock(wall(v))} ${zoneAbbr(v, place.time_zone)}` : '—')));
  const sunBox = sun.error ? null : panel('Sun and Daylight', h('div', {}, h('table', {class: 'about'}, h('tbody', {}, sunRows)),
    h('p', {class: 'small'}, `${dayStamp(sun.date)}, NOAA solar equations.`)), {id: 'sun'});
  // A thumbnail of the hourly graph (temperature and chance of precipitation, the next 48 hours) linking to it.
  const P48 = f.error ? [] : f.hourly.filter(p => Date.parse(p.start) < Date.parse(f.hourly[0].start) + 48 * 3600e3);
  const graphThumb = P48.length ? panel('Hourly Weather Forecast', link(`/forecast/${pid}/graph${q}`, {class: 'graph-thumb', 'aria-label': 'Open the hourly weather graph'},
    canvas('graph thumb', `Temperature and chance of precipitation for the next ${P48.length} forecast hours.`, (g, cw, ch2) => drawSeries(g, cw, ch2, P48, [[u.temp, '#e00000'], ['precip_prob_pct', '#8b4513']], null, {compact: true}), {style: 'height:150px'}),
    h('span', {class: 'small'}, 'Temperature (red) and chance of precipitation (brown). Click for the full graph.')), {id: 'graph-thumb'}) : null;
  const left = h('div', {class: 'col-side'}, searchBox(ctx, places),
    h('p', {class: 'office'}, 'Your forecast source is', h('br'), link(`/forecast/${pid}/discussion${qp}`, {class: 'office-link'}, providerName(provider))),
    saved ? null : has('gustline.saved_places.add') ? link('/places?q=' + encodeURIComponent(place.name), {class: 'btn'}, 'Save this place') : null);
  const right = h('div', {class: 'col-main'}, h('div', {class: 'headlines'}, h('h2', {}, saved ? 'Your Places' : 'Gustline Places'),
    h('ul', {}, (ctx.shell.saved.length ? ctx.shell.saved : []).map(s => h('li', {}, link('/forecast/' + s.place_id, {class: s.place_id === pid ? 'current' : null}, s.label))))));
  return {title: `Forecast for ${label}`, main: h('div', {class: 'page point'},
    h('div', {class: 'row top-row'}, left, right), hazardBox, current, extended,
    h('div', {class: 'row'}, h('div', {class: 'col-8'}, detailed, more), h('div', {class: 'col-4'}, map, graphThumb, about, airBox, sunBox)))};
}
// A period's detailed words. The office's own words are shown as issued (they state the high or low themselves);
// words made from the hours get "High near 74°F." added, as weather.gov's do.
const detailText = (p, u) => (p.issued || p.temp == null ? p.text : `${p.text} ${p.night ? 'Low' : 'High'} near ${show(round(p.temp), u.T)}.`);

// ---- Text only, printable and zone area forecasts (forecast.weather.gov's TextType=1, the printable page and the zone product) ----
async function plainForecast(ctx) {
  const {place, label} = await placeOf(ctx), provider = await chooseProvider(ctx, place), units = pageUnits(ctx);
  const f = await forecastOf(place, provider, units, ctx.shell.settings.units), hazards = (await alertsFor(place.place_id)).filter(live);
  return {place, label, provider, f, hazards, u: unitsOf(units), periods: f.error ? [] : periodsOf(f)};
}
export async function textPage(ctx) {
  const {place, label, provider, f, hazards, u, periods} = await plainForecast(ctx), pid = place.place_id;
  return {title: `Text Only Forecast for ${label}`, bare: true, main: h('div', {class: 'text-only'},
    h('p', {class: 'small'}, link(`/forecast/${pid}${linkQuery(ctx, provider)}`, {}, 'Back to the graphical forecast'), ' | ', link(`/forecast/${pid}/print${linkQuery(ctx, provider)}`, {}, 'Printable Forecast')),
    h('h1', {}, `${label}${label !== place.name ? ` (${place.name})` : ''}`),
    h('p', {}, `${latLon(place)} (Elev. ${elevation(place, u.us)})`),
    f.error ? null : h('p', {}, `Last Update: ${stamp(f.current.issued_at, place.time_zone)}`, h('br'), `Forecast Valid: ${stamp(f.current.valid_from, place.time_zone)} – ${stamp(f.current.valid_to, place.time_zone)}`),
    h('p', {}, `Forecast source: ${providerName(provider)}`),
    hazards.length ? h('div', {}, h('h2', {}, 'Hazardous Weather Conditions'), h('ul', {}, hazards.map(a => h('li', {}, link('/alerts/' + a.alert_id, {}, eventName(a.version.event)), ` until ${stamp(a.version.expires, place.time_zone)}`)))) : null,
    h('h2', {}, 'Detailed Forecast'),
    f.error ? h('p', {}, f.error.message) : periods.map(p => h('p', {class: 'text-period'}, h('b', {}, p.name + ': '), detailText(p, u))))};
}
export async function printPage(ctx) {
  const {place, label, provider, f, hazards, u, periods} = await plainForecast(ctx), pid = place.place_id, seen = new Map();
  return {title: `Printable Forecast for ${label}`, bare: true, main: h('div', {class: 'printable'},
    h('div', {class: 'print-tools'}, h('button', {type: 'button', class: 'btn btn-primary', onclick: () => window.print()}, 'Print this forecast'), ' ',
      link(`/forecast/${pid}${linkQuery(ctx, provider)}`, {class: 'btn'}, 'Back to the forecast')),
    h('h1', {}, `Printable Forecast for ${label}`),
    h('p', {}, `${place.name} · ${latLon(place)} (Elev. ${elevation(place, u.us)})`, f.error ? null : [h('br'), `Last Update: ${stamp(f.current.issued_at, place.time_zone)} · ${providerName(provider)}`]),
    hazards.length ? h('p', {class: 'print-hazards'}, h('b', {}, 'Hazards: '), hazards.map((a, i) => [i ? '; ' : '', eventName(a.version.event), ` until ${stamp(a.version.expires, place.time_zone)}`])) : null,
    f.error ? h('p', {}, f.error.message) : h('table', {class: 'print-table'}, h('tbody', {}, periods.map(p => {
      const kind = skyKind(p.text, p.night), n = seen.get(kind) || 0; seen.set(kind, n + 1);
      return h('tr', {}, h('th', {}, p.name), h('td', {class: 'print-pic'}, skyPicture(kind, shortText(p.text), n), h('span', {class: p.night ? 'temp-low' : 'temp-high'}, `${p.night ? 'Low' : 'High'}: ${show(round(p.temp), ' ' + u.T)}`)),
        h('td', {}, detailText(p, u)));
    }))))};
}
export async function zonePage(ctx) {
  const {place, label} = await placeOf(ctx), provider = await chooseProvider(ctx, place), pid = place.place_id;
  const hist = await attempt('gustline.forecast.history', {place_id: pid, kind: 'weather', provider});
  const current = hist.error ? null : hist.issuances.find(i => i.status === 'current'), product = current && (current.products || []).find(p => p.kind === 'zone_forecast');
  const zoneName = place.zone_name || place.name;
  return {title: `Zone Area Forecast for ${zoneName}`, main: h('div', {class: 'page product discussion'}, h('h1', {class: 'page-title'}, product && product.title ? product.title : `Zone Area Forecast for ${zoneName}`),
    h('p', {class: 'issued-by'}, `Issued by ${(current && current.issuer) || providerName(provider)}${product && product.issued_at ? ' · ' + stamp(product.issued_at, place.time_zone) : ''}`),
    h('p', {class: 'product-tools'}, link(`/forecast/${pid}${provider === DEFAULT ? '' : '?provider=' + provider}`, {}, 'Forecast for ' + label), ' | ', link(`/forecast/${pid}/discussion${provider === DEFAULT ? '' : '?provider=' + provider}`, {}, 'Forecast Discussion')), h('hr'),
    hist.error ? failure('No forecast', hist.error) : product ? h('div', {class: 'product-box'}, h('pre', {class: 'product-text'}, product.text))
      : h('p', {class: 'notice'}, `${providerName(provider)} has issued no zone area forecast for this place; its point forecast is on the `, link(`/forecast/${pid}${provider === DEFAULT ? '' : '?provider=' + provider}`, {}, 'forecast page'), '.'))};
}

// ---- Hourly weather graph and tabular forecast (forecast.weather.gov's FcstType=graphical / digital) ----
// The element form's two groups, as weather.gov lays them out. Periods may be hourly or 3-hourly (an office forecast).
const ELEMENTS = [['temp', 'Temperature'], ['dew', 'Dewpoint'], ['wchill', 'Wind Chill'], ['feels', 'Feels like'], ['wind', 'Surface Wind'], ['gust', 'Gusts'],
  ['cloud', 'Sky Cover (%)'], ['pop', 'Precipitation Potential (%)'], ['rh', 'Relative Humidity (%)'],
  ['rain', 'Rain'], ['tstm', 'Thunder'], ['snow', 'Snow'], ['fzra', 'Freezing Rain'], ['sleet', 'Sleet'], ['thunder', 'Thunder (%)'], ['qpf', 'Precipitation amount']];
const WEATHER_ROWS = {rain: ['rain', 'showers', 'drizzle'], tstm: ['thunder'], snow: ['snow'], fzra: ['freezing_rain'], sleet: ['sleet']};
// weather.gov's tabular abbreviations for the coverage of a weather type, and their order on the graph's scale.
const COVERAGE = {slight_chance: 'SChc', chance: 'Chc', likely: 'Lkly', definite: 'Def', occasional: 'Ocnl', isolated: 'Iso', scattered: 'Sct', numerous: 'Num',
  areas: 'Areas', patchy: 'Ptchy', widespread: 'Wide'};
const COVERAGE_LEVEL = {slight_chance: 1, isolated: 1, patchy: 1, chance: 2, scattered: 2, areas: 2, likely: 3, numerous: 3, occasional: 3, definite: 4, widespread: 4};
const coverageOf = (p, key) => { const w = (Array.isArray(p.weather) ? p.weather : []).find(x => WEATHER_ROWS[key].includes(x.type)); return w ? w.coverage : null; };
const WIND_UNITS = [['mph', 'mph'], ['kt', 'knots'], ['kmh', 'km/h']];
const windUnitOf = (ctx, u) => (WIND_UNITS.some(([k]) => k === ctx.query.get('windunit')) ? ctx.query.get('windunit') : u.us ? 'mph' : 'kmh');
const windLabel = wu => WIND_UNITS.find(([k]) => k === wu)[1];
const hoursOf = (a, b) => (Date.parse(b.start) - Date.parse(a.start)) / 3600e3;
// Wind chill in the page's degrees (NWS formula), empty when it does not apply.
function windChillOf(p, u) {
  const t = p[u.temp], w = p[u.wind];
  if (typeof t !== 'number' || typeof w !== 'number') return null;
  const v = windChillF(u.us ? t : t * 9 / 5 + 32, u.us ? w : w / 1.609344);
  return v == null ? null : u.us ? v : (v - 32) * 5 / 9;
}
// A link to the same page with one query parameter set (or removed).
const withParam = (ctx, base, key, value) => { const p = new URLSearchParams(ctx.query); if (value == null) p.delete(key); else p.set(key, value); const s = p.toString(); return base + (s ? '?' + s : ''); };

function elementForm(ctx, action, f, start, w, provider, nav, graph) {
  const hide = ctx.query.get('menu') === 'hide', wu = windUnitOf(ctx, f.u);
  const starts = []; for (const p of f.hourly) if (!starts.length || Date.parse(p.start) >= Date.parse(starts[starts.length - 1]) + 24 * 3600e3) starts.push(p.start);
  const box = ([k, t]) => h('label', {}, h('input', {type: 'checkbox', name: 'show', value: k, checked: w.shown.has(k) ? true : null}),
    k === 'wind' ? [t + ' ', h('select', {name: 'windunit', 'aria-label': 'Wind unit', class: 'unit-select'}, WIND_UNITS.map(([v, l]) => h('option', {value: v, selected: v === wu ? true : null}, l)))]
      : /^(temp|dew|wchill|feels)$/.test(k) ? `${t} (${f.u.T})` : t);
  const keep = ['unit', 'lines', 'bw', 'menu'].filter(k => ctx.query.get(k)).map(k => h('input', {type: 'hidden', name: k, value: ctx.query.get(k)}));
  const toggles = h('p', {class: 'graph-toggles small'},
    graph ? [link(withParam(ctx, action, 'lines', ctx.query.get('lines') === 'dashed' ? null : 'dashed'), {}, ctx.query.get('lines') === 'dashed' ? '[solid lines]' : '[dashes/dots]'), ' | ',
      link(withParam(ctx, action, 'bw', ctx.query.get('bw') ? null : '1'), {}, ctx.query.get('bw') ? '[color]' : '[b/w]'), ' | '] : null,
    link(withParam(ctx, action, 'menu', hide ? null : 'hide'), {}, hide ? '[show menu]' : '[hide menu]'));
  return h('div', {class: 'element-box'}, toggles, h('form', {class: 'element-form' + (hide ? ' menu-hidden' : ''), action, 'data-get': 'true'}, keep,
    hide ? [...w.shown].map(k => h('input', {type: 'hidden', name: 'show', value: k})).concat(h('input', {type: 'hidden', name: 'windunit', value: wu}))
      : h('div', {class: 'element-grid'},
        h('fieldset', {}, h('legend', {}, 'Weather Elements'), ELEMENTS.slice(0, 4).map(box), h('hr', {class: 'element-rule'}), ELEMENTS.slice(4, 9).map(box)),
        h('fieldset', {}, h('legend', {}, 'Weather/Precipitation'), ELEMENTS.slice(9).map(box)),
        h('fieldset', {}, h('legend', {}, 'Forecast Source'), h('select', {name: 'provider', 'aria-label': 'Forecast source'}, Object.keys(PROVIDERS).map(k => h('option', {value: k, selected: k === provider ? true : null,
          disabled: k !== provider && !f.others.includes(k) ? true : null}, providerName(k)))))),
    hide && provider !== DEFAULT ? h('input', {type: 'hidden', name: 'provider', value: provider}) : null,
    h('div', {class: 'period-row'}, h('label', {}, h('b', {}, '48-Hour Period Starting: '), h('select', {name: 'start'}, starts.map(s => h('option', {value: s, selected: s === start ? true : null}, `${clock(wall(s))} ${shortDay(s)}`)))),
      h('button', {type: 'submit', class: 'btn'}, 'Submit'), nav)));
}
// The 48 hours from the chosen start (by time, so hourly and 3-hourly forecasts both cover two days), and the
// periods 48 hours back and forward.
function windowOf(ctx, f) {
  const H = f.hourly, t = p => Date.parse(p.start), requested = ctx.query.get('start'), i0 = Math.max(0, H.findIndex(p => p.start === requested));
  const end = H.length ? t(H[i0]) + 48 * 3600e3 : 0, slice = H.filter((p, i) => i >= i0 && t(p) < end);
  const shownList = ctx.query.getAll('show'), shown = new Set(shownList.length ? shownList : ELEMENTS.map(e => e[0]).filter(k => k !== 'qpf'));
  const back = i0 === 0 ? null : Math.max(0, H.findIndex(p => t(p) >= t(H[i0]) - 48 * 3600e3)), fwd = H.findIndex(p => t(p) >= end);
  return {i0, slice, shown, back, fwd: fwd < 0 ? null : fwd};
}
function pageNav(ctx, f, w, base) {
  const q = (j) => { const p = new URLSearchParams(ctx.query); p.set('start', f.hourly[j].start); return base + '?' + p; };
  return h('span', {class: 'page-buttons'}, w.back === null ? h('button', {type: 'button', class: 'btn', disabled: true, title: 'This is the start of the current forecast'}, 'Back 2 Days')
    : link(q(w.back), {class: 'btn'}, 'Back 2 Days'), w.fwd === null ? h('button', {type: 'button', class: 'btn', disabled: true, title: 'The current forecast ends here'}, 'Forward 2 Days') : link(q(w.fwd), {class: 'btn'}, 'Forward 2 Days'));
}
function productHead(place, label, f, title) {
  return h('div', {class: 'product-head'}, h('div', {}, h('p', {}, h('b', {}, 'Point Forecast: '), label + (label !== place.name ? ` (${place.name})` : '')),
    h('p', {}, `${latLon(place)} (Elev. ${Math.round(place.elevation_m * 3.281)} ft)`)),
  f.error ? null : h('p', {class: 'last-update'}, 'Last Update: ' + stamp(f.current.issued_at, place.time_zone)), h('h1', {class: 'product-bar'}, title));
}
function moreBox(ctx, pid, provider, self) {
  const q = linkQuery(ctx, provider), us = unitsOf(pageUnits(ctx)).us;
  const unit = us ? ['International System of Units', withParam(ctx, self, 'unit', 'si')] : ['U.S. Customary Units', withParam(ctx, self, 'unit', 'us')];
  return h('div', {class: 'more-box'}, h('h2', {}, 'Additional Forecasts & Information'), h('ul', {}, [unit, ['Forecast Discussion', `/forecast/${pid}/discussion${linkQuery(ctx, provider, {unit: null})}`],
    ['7-Day Forecast', '/forecast/' + pid + q], self.endsWith('/graph') ? ['Tabular Forecast', `/forecast/${pid}/tabular${q}`] : ['Hourly Weather Graph', `/forecast/${pid}/graph${q}`],
    ['Watches and Warnings', '/alerts?place=' + pid]].map(([t, href]) => h('li', {}, link(href, {}, t)))));
}

export async function graphPage(ctx) {
  const {place, label} = await placeOf(ctx), provider = await chooseProvider(ctx, place), f = await forecastOf(place, provider, pageUnits(ctx), ctx.shell.settings.units), pid = place.place_id;
  const base = `/forecast/${pid}/graph`;
  if (f.error) return {title: 'Hourly Weather Forecast Graph', main: h('div', {class: 'page product'}, productHead(place, label, f, 'Hourly Weather Forecast Graph'), failure('No forecast', f.error), moreBox(ctx, pid, provider, base))};
  const w = windowOf(ctx, f), u = f.u, wu = windUnitOf(ctx, u), bw = !!ctx.query.get('bw'), dashed = ctx.query.get('lines') === 'dashed';
  // Wind and gusts in the chosen unit, and the wind chill, as plotted values.
  const P = w.slice.map(p => ({...p, _wind: windIn(p[u.wind], u.us, wu), _gust: windIn(p[u.gust], u.us, wu), _wchill: windChillOf(p, u)}));
  const series = {temp: [u.temp, '#e00000', 'Temperature (' + u.T + ')'], dew: [u.dew, '#008000', 'Dewpoint (' + u.T + ')'], wchill: ['_wchill', '#0000c8', 'Wind Chill (' + u.T + ')'],
    feels: [u.feels, '#a05a00', 'Feels like (' + u.T + ')'], wind: ['_wind', '#a000a0', `Surface Wind (${windLabel(wu)})`], gust: ['_gust', '#000080', `Gusts (${windLabel(wu)})`],
    rh: ['humidity_pct', '#006400', 'Relative Humidity (%)'], pop: ['precip_prob_pct', '#8b4513', 'Precipitation Potential (%)'], cloud: ['cloud_pct', '#0000ff', 'Sky Cover (%)'],
    thunder: ['thunder_prob_pct', '#d00000', 'Thunder (%)'], qpf: [u.precip, '#2e6da4', 'Precipitation (' + u.P + ')']};
  const GREYS = ['#000', '#555', '#888', '#aaa'];
  const groups = [['temp', 'dew', 'wchill', 'feels'], ['wind', 'gust'], ['rh', 'pop', 'cloud', 'thunder'], ['qpf']].map(g => g.filter(k => w.shown.has(k))).filter(g => g.length);
  const charts = groups.map(keys => {
    const list = keys.map((k, i) => [series[k][0], bw ? GREYS[i] : series[k][1], series[k][2]]);
    const windChart = keys[0] === 'wind' || keys[0] === 'gust';
    const desc = keys.map(k => series[k][2]).join(', ') + `: ${P.length} forecast periods from ${stamp(P[0].start, place.time_zone)}.` + (windChart && w.shown.has('wind') ? ' Wind barbs every 3 hours under the chart.' : '');
    return h('div', {class: 'chart'}, h('ul', {class: 'chart-key'}, list.map(([, c, t]) => h('li', {style: `background:${c}`}, t))),
      canvas('graph' + (windChart && w.shown.has('wind') ? ' graph-wind' : ''), desc, (g, cw, ch) => drawSeries(g, cw, ch, P, list, /%/.test(series[keys[0]][2]) ? [0, 100] : null,
        {dashed, bw, floor0: windChart || keys[0] === 'qpf', barbs: windChart && w.shown.has('wind') ? {dir: p => p.wind_dir_deg, kt: p => windIn(p[u.wind], u.us, 'kt')} : null})));
  });
  // Weather types (rain, thunder, snow, freezing rain, sleet) by coverage, one panel each, as weather.gov draws them.
  const typed = f.hourly.some(p => Array.isArray(p.weather));
  const wxCharts = Object.keys(WEATHER_ROWS).filter(k => w.shown.has(k)).map(k => {
    const name = ELEMENTS.find(e => e[0] === k)[1], color = bw ? '#444' : {rain: '#008000', tstm: '#d00000', snow: '#0089c8', fzra: '#c070c0', sleet: '#e06000'}[k];
    const marks = P.map(p => coverageOf(p, k)).filter(Boolean);
    return h('div', {class: 'chart'}, h('ul', {class: 'chart-key'}, h('li', {style: `background:${color}`}, name)),
      canvas('graph graph-weather', `${name}: ${marks.length ? marks.map(c => COVERAGE[c]).join(', ') : 'none forecast'} in these 48 hours.`, (g, cw, ch) => drawCoverage(g, cw, ch, P, k, color, bw)));
  });
  const hidden = ELEMENTS.filter(([k]) => !w.shown.has(k)).map(([, t]) => t);
  return {title: 'Hourly Weather Forecast Graph', main: h('div', {class: 'page product'}, productHead(place, label, f, 'Hourly Weather Forecast Graph'),
    elementForm(ctx, base, f, P[0] && P[0].start, w, provider, pageNav(ctx, f, w, base), true),
    h('div', {class: 'charts'}, charts.length || wxCharts.length ? [charts, typed ? wxCharts : null] : h('p', {class: 'notice'}, 'Choose at least one weather element and press Submit.')),
    !typed && wxCharts.length ? h('p', {class: 'small charts-note'}, `This ${providerName(provider)} forecast gives no precipitation types, so Rain, Thunder, Snow, Freezing Rain and Sleet are not drawn.`) : null,
    hidden.length ? h('p', {class: 'small charts-note'}, 'Not drawn: ' + hidden.join(', ') + '.') : null,
    f.hourly.length && w.fwd === null ? h('p', {class: 'small charts-note'}, `The current ${providerName(provider)} forecast ends ${stamp(f.hourly[f.hourly.length - 1].start, place.time_zone)}.`) : null, moreBox(ctx, pid, provider, base))};
}

// The chart frame shared by the series and weather panels: x by time, nights shaded, hour labels, a day label at each midnight.
function frame(g, w, hh, P, {left, right, top, bottom, compact = false, bw = false}) {
  const n = P.length, t0 = Date.parse(P[0].start), span = Math.max(Date.parse(P[n - 1].start) - t0, 1), W = w - left - right;
  const x = i => left + (n < 2 ? 0 : (Date.parse(P[i].start) - t0) / span * W), step = n < 2 ? 1 : hoursOf(P[0], P[1]), slot = n < 2 ? W : W / ((n - 1) * 1) ;
  g.fillStyle = '#fff'; g.fillRect(0, 0, w, hh);
  P.forEach((p, i) => { const H = wall(p.start).H; if (H >= 18 || H < 6) { g.fillStyle = bw ? '#efefef' : '#e8e8e8'; g.fillRect(Math.max(left, x(i) - slot / 2), top, Math.min(slot, w - right - Math.max(left, x(i) - slot / 2)), bottom - top); } });
  g.font = '10px Arial';
  // An hour label every 3 hours, or every 6, 12 or 24 when the chart is too narrow for that.
  const pxPerHour = W / Math.max(span / 3600e3, 1), every = [3, 6, 12, 24].find(k => k * pxPerHour >= 34) || 24;
  P.forEach((p, i) => {
    const t = wall(p.start), labelled = compact ? t.H % 12 === 0 : step >= 3 ? i % Math.max(1, Math.round(every / step)) === 0 : t.H % every === 0;
    if (labelled) { g.strokeStyle = '#d8d8d8'; g.lineWidth = 1; g.beginPath(); g.moveTo(x(i), top); g.lineTo(x(i), bottom); g.stroke(); g.fillStyle = '#333'; g.textAlign = 'center'; g.fillText(clock(t).replace(' ', ''), x(i), hh - 8); }
    if (i === 0 || P[i - 1].start.slice(0, 10) !== p.start.slice(0, 10)) { g.fillStyle = '#000'; g.textAlign = 'left'; g.font = 'bold 10px Arial'; g.fillText(shortDay(p.start), x(i) + 3, top - 5); g.font = '10px Arial'; }
  });
  return {x, step};
}
// One chart panel: one line per series with whole-number values; the wind chart starts at 0 and carries wind barbs.
function drawSeries(g, w, hh, P, list, fixed, opt = {}) {
  const compact = !!opt.compact, barbH = opt.barbs ? 40 : 0;
  const left = compact ? 26 : 44, right = compact ? 6 : 44, top = compact ? 14 : 18, bottom = hh - (compact ? 16 : 22) - barbH;
  const vals = list.flatMap(([k]) => P.map(p => p[k])).filter(v => typeof v === 'number');
  let lo = fixed ? fixed[0] : Math.floor(Math.min(...vals) / 5) * 5 - 5, hi = fixed ? fixed[1] : Math.ceil(Math.max(...vals) / 5) * 5 + 5;
  if (compact && vals.length) { lo = Math.min(0, Math.floor(Math.min(...vals) / 10) * 10); hi = Math.max(100, Math.ceil(Math.max(...vals) / 10) * 10); }
  if (!vals.length) { lo = 0; hi = 10; }
  if (opt.floor0) lo = Math.max(0, lo);
  // A round step (1, 2, 5, 10, 20, 25 or 50) with at most six intervals, the axis on whole multiples of it.
  let ystep = (hi - lo) / 5;
  if (!fixed && !compact) { ystep = [1, 2, 5, 10, 20, 25, 50, 100].find(st => (Math.ceil(hi / st) - Math.floor(lo / st)) <= 6) || 100; lo = Math.floor(lo / ystep) * ystep; hi = Math.ceil(hi / ystep) * ystep; if (opt.floor0) lo = Math.max(0, lo); }
  const y = v => top + (hi - v) / (hi - lo || 1) * (bottom - top);
  const {x, step} = frame(g, w, hh, P, {left, right, top, bottom: hh - (compact ? 16 : 22), compact, bw: opt.bw});
  g.strokeStyle = '#c8c8c8'; g.lineWidth = 1; g.fillStyle = '#333';
  for (let v = lo; v <= hi + 0.01; v += ystep) { g.strokeStyle = '#c8c8c8'; g.beginPath(); g.moveTo(left, y(v)); g.lineTo(w - right, y(v)); g.stroke(); g.fillStyle = '#333'; g.textAlign = 'right'; g.fillText(Math.round(v), left - 4, y(v) + 3); if (!compact) { g.textAlign = 'left'; g.fillText(Math.round(v), w - right + 4, y(v) + 3); } }
  g.strokeStyle = '#000'; g.lineWidth = 1; g.strokeRect(left, top, w - left - right, hh - (compact ? 16 : 22) - top);
  const DASHES = [[], [6, 4], [2, 3], [8, 3, 2, 3]], every = step >= 3 ? 1 : 3;
  list.forEach(([k, color], si) => {
    g.strokeStyle = color; g.fillStyle = color; g.lineWidth = 1.6; g.setLineDash(opt.dashed ? DASHES[si % 4] : []); g.beginPath(); let on = false;
    P.forEach((p, i) => { const v = p[k]; if (typeof v !== 'number') { on = false; return; } on ? g.lineTo(x(i), y(v)) : g.moveTo(x(i), y(v)); on = true; }); g.stroke();
    g.setLineDash([]);
    P.forEach((p, i) => { const v = p[k]; if (typeof v !== 'number') return; g.beginPath(); g.arc(x(i), y(v), 1.8, 0, 2 * Math.PI); g.fill();
      if (!compact && i % every === (every === 3 ? 1 : 0)) { g.font = '10px Arial'; g.textAlign = 'center'; g.fillText(Math.round(v), x(i), y(v) - 5); } });
  });
  if (opt.barbs) P.forEach((p, i) => { if (step >= 3 || wall(p.start).H % 3 === 0) windBarb(g, x(i), bottom + barbH / 2 + 2, opt.barbs.dir(p), opt.barbs.kt(p), opt.bw ? '#000' : '#333'); });
}
// A wind barb at (cx, cy): the shaft points toward where the wind comes from; at its far end, a pennant per
// 50 knots, a full barb per 10 and a half barb for 5 (speed to the nearest 5 knots); a circle when calm.
function windBarb(g, cx, cy, dir, kt, color) {
  if (typeof kt !== 'number') return;
  g.strokeStyle = color; g.fillStyle = color; g.lineWidth = 1.2;
  let v = Math.round(kt / 5) * 5;
  if (v === 0 || typeof dir !== 'number') { g.beginPath(); g.arc(cx, cy, 3, 0, 2 * Math.PI); g.stroke(); return; }
  const a = dir * Math.PI / 180, sx = Math.sin(a), sy = -Math.cos(a), px = Math.cos(a), py = Math.sin(a), L = 17, B = 8;
  const tipX = cx + sx * L, tipY = cy + sy * L;
  g.beginPath(); g.moveTo(cx, cy); g.lineTo(tipX, tipY); g.stroke();
  let d = 0; const at = k => [tipX - sx * k, tipY - sy * k];
  while (v >= 50) { const [ax, ay] = at(d), [bx, by] = at(d + 4); g.beginPath(); g.moveTo(ax, ay); g.lineTo(ax + px * B, ay + py * B); g.lineTo(bx, by); g.closePath(); g.fill(); d += 5; v -= 50; }
  while (v >= 10) { const [ax, ay] = at(d); g.beginPath(); g.moveTo(ax, ay); g.lineTo(ax + px * B + sx * 2, ay + py * B + sy * 2); g.stroke(); d += 3; v -= 10; }
  if (v >= 5) { const [ax, ay] = at(d === 0 ? 3 : d); g.beginPath(); g.moveTo(ax, ay); g.lineTo(ax + px * B / 2 + sx, ay + py * B / 2 + sy); g.stroke(); }
}
// A weather-type panel: the coverage at each period on weather.gov's SChc / Chc / Lkly / Ocnl scale.
function drawCoverage(g, w, hh, P, key, color, bw) {
  const left = 44, right = 44, top = 18, bottom = hh - 22, levels = ['', 'SChc', 'Chc', 'Lkly', 'Ocnl'];
  const {x} = frame(g, w, hh, P, {left, right, top, bottom, bw});
  const y = lv => bottom - lv * (bottom - top) / 5;
  g.font = '10px Arial';
  for (let lv = 1; lv <= 4; lv++) { g.strokeStyle = '#ddd'; g.beginPath(); g.moveTo(left, y(lv)); g.lineTo(w - right, y(lv)); g.stroke(); g.fillStyle = '#333'; g.textAlign = 'right'; g.fillText(levels[lv], left - 4, y(lv) + 3); g.textAlign = 'left'; g.fillText(levels[lv], w - right + 4, y(lv) + 3); }
  g.strokeStyle = '#000'; g.strokeRect(left, top, w - left - right, bottom - top);
  g.fillStyle = color;
  P.forEach((p, i) => { const c = coverageOf(p, key); if (!c) return; const lv = COVERAGE_LEVEL[c] || 1; g.fillRect(x(i) - 2, y(lv), 4, bottom - y(lv)); g.textAlign = 'center'; g.fillText(COVERAGE[c], x(i), y(lv) - 3); });
}

export async function tabularPage(ctx) {
  const {place, label} = await placeOf(ctx), provider = await chooseProvider(ctx, place), f = await forecastOf(place, provider, pageUnits(ctx), ctx.shell.settings.units), pid = place.place_id;
  const base = `/forecast/${pid}/tabular`;
  if (f.error) return {title: 'Tabular Forecast', main: h('div', {class: 'page product'}, productHead(place, label, f, 'Tabular Forecast'), failure('No forecast', f.error), moreBox(ctx, pid, provider, base))};
  const w = windowOf(ctx, f), u = f.u, wu = windUnitOf(ctx, u), wind = v => round(windIn(v, u.us, wu));
  const cov = key => p => { const c = coverageOf(p, key); return c ? COVERAGE[c] : ''; };
  // Gust, wind chill and the weather types are empty unless the forecast gives them for that period, as weather.gov prints them.
  const rows = [['temp', 'Temperature (' + u.T + ')', p => show(round(p[u.temp])), 'c-temp'], ['dew', 'Dewpoint (' + u.T + ')', p => show(round(p[u.dew])), 'c-dew'],
    ['wchill', 'Wind Chill (' + u.T + ')', p => { const v = windChillOf(p, u); return v == null ? '' : round(v); }, 'c-wchill'],
    ['feels', 'Feels like (' + u.T + ')', p => show(round(p[u.feels])), 'c-feels'], ['wind', `Surface Wind (${windLabel(wu)})`, p => show(wind(p[u.wind])), 'c-wind'],
    ['wind', 'Wind Dir', p => compass(p.wind_dir_deg), 'c-dir'], ['gust', 'Gust', p => (typeof p[u.gust] === 'number' ? wind(p[u.gust]) : ''), 'c-gust'], ['cloud', 'Sky Cover (%)', p => show(p.cloud_pct), 'c-sky'],
    ['pop', 'Precipitation Potential (%)', p => show(p.precip_prob_pct), 'c-pop'], ['rh', 'Relative Humidity (%)', p => show(p.humidity_pct), 'c-rh'],
    ['rain', 'Rain', cov('rain'), 'c-rain'], ['tstm', 'Thunder', cov('tstm'), 'c-thunder'], ['snow', 'Snow', cov('snow'), 'c-snow'], ['fzra', 'Freezing Rain', cov('fzra'), 'c-fzra'], ['sleet', 'Sleet', cov('sleet'), 'c-sleet'],
    ['thunder', 'Thunder (%)', p => show(p.thunder_prob_pct), 'c-thunder'], ['qpf', 'Precipitation (' + u.P + ')', p => show(p[u.precip]), 'c-qpf']].filter(r => w.shown.has(r[0]));
  const tables = [];
  for (let k = 0; k < w.slice.length; k += 24) {
    const P = w.slice.slice(k, k + 24);
    tables.push(h('table', {class: 'tabular'}, h('tbody', {},
      h('tr', {class: 'element date-row'}, h('th', {}, 'Date'), P.map((p, i) => h('td', {}, i === 0 || P[i - 1].start.slice(0, 10) !== p.start.slice(0, 10) ? `${String(wall(p.start).mo).padStart(2, '0')}/${String(wall(p.start).d).padStart(2, '0')}` : ''))),
      h('tr', {class: 'element hour-row'}, h('th', {}, `Hour (${zoneAbbr(P[0].start, place.time_zone)})`), P.map(p => h('td', {class: 'hour'}, String(wall(p.start).H).padStart(2, '0')))),
      rows.map(([key, name, get, cls]) => h('tr', {class: 'element ' + cls, 'data-row': key + (name === 'Wind Dir' ? '-dir' : '')}, h('th', {}, name), P.map(p => h('td', {}, get(p))))))));
  }
  return {title: 'Tabular Forecast', main: h('div', {class: 'page product'}, productHead(place, label, f, 'Tabular Forecast'),
    elementForm(ctx, base, f, w.slice[0] && w.slice[0].start, w, provider, pageNav(ctx, f, w, base), false),
    h('div', {class: 'tables'}, tables), moreBox(ctx, pid, provider, base))};
}

// ---- Forecast discussion with its versions (forecast.weather.gov product.php) ----
// A product that already starts with its WMO heading ("FXUS66 KSTO 101033", optionally after a sequence number) is printed as issued.
const asIssued = text => /^\s*(\d{3}\s*\n)?[A-Z]{4}\d{2} [A-Z]{4} \d{6}/.test(String(text || ''));
export async function discussionPage(ctx) {
  const {place, label} = await placeOf(ctx), provider = await chooseProvider(ctx, place), pid = place.place_id;
  const hist = await attempt('gustline.forecast.history', {place_id: pid, kind: 'weather', provider});
  const list = hist.error ? [] : hist.issuances, n = Math.min(Math.max(1, +(ctx.query.get('version') || 1) || 1), Math.max(1, list.length));
  const chosen = list[n - 1], q = (v, extra = {}) => { const p = new URLSearchParams(); if (provider !== DEFAULT) p.set('provider', provider); if (v > 1) p.set('version', v);
    for (const [k, x] of Object.entries(extra)) p.set(k, x); const s = p.toString(); return `/forecast/${pid}/discussion${s ? '?' + s : ''}`; };
  const disc = chosen && chosen.products.find(p => p.kind === 'discussion'), outlook = chosen && chosen.products.find(p => p.kind === 'outlook');
  const issuer = (chosen && (chosen.issuer || (disc && disc.issuer))) || providerName(provider);
  let text = null;
  if (chosen) {
    if (disc && asIssued(disc.text)) text = disc.text + (outlook ? '\n\n' + outlook.text : '');
    else text = [`Area Forecast Discussion\n${issuer}\n${afdTime((disc && disc.issued_at) || chosen.issued_at, place.time_zone)}\n\n`,
      disc ? disc.text : 'No discussion was issued with this forecast.', outlook ? '\n\n.OUTLOOK...\n' + outlook.text : '',
      `\n\nThis forecast is valid ${stamp(chosen.valid_from, place.time_zone)} to ${stamp(chosen.valid_to, place.time_zone)}${chosen.status === 'current' ? '' : ' and has been replaced by a newer one'}.\n\n$$`].join('');
  }
  // "Text Only": the product alone on a white page.
  if (ctx.query.get('format') === 'text') return {title: 'Forecast Discussion', bare: true, main: h('pre', {class: 'product-text plain'}, text || 'No forecast has been issued for this place yet.')};
  const listing = ctx.query.get('list') === '1';
  const versions = h('p', {class: 'versions', id: 'versions'}, 'Versions: ', list.slice(0, 40).map((_, i) => [i + 1 === n && !listing ? h('b', {}, String(i + 1)) : link(q(i + 1), {title: stamp(list[i].issued_at, place.time_zone)}, String(i + 1)), ' ']),
    list.length > 40 ? h('span', {class: 'small'}, `(the 40 most recent of ${list.length})`) : null);
  const tools = h('p', {class: 'product-tools'}, link('/forecast/' + pid + (provider === DEFAULT ? '' : '?provider=' + provider), {}, 'Forecast'), ' | ',
    n === 1 && !listing ? h('b', {}, 'Current Version') : link(q(1), {}, 'Current Version'), ' | ', n < list.length ? link(q(n + 1), {}, 'Previous Version') : h('span', {class: 'muted'}, 'Previous Version'), ' | ',
    link(q(n, {format: 'text'}), {}, 'Text Only'), ' | ', h('button', {type: 'button', class: 'link-button', onclick: () => window.print()}, 'Print'), ' | ',
    listing ? h('b', {}, 'Product List') : link(q(1, {list: '1'}), {}, 'Product List'), ' | ',
    Object.keys(PROVIDERS).filter(k => k !== provider).map(k => link(`/forecast/${pid}/discussion${k === DEFAULT ? '' : '?provider=' + k}`, {}, providerName(k) + ' discussion')));
  const productList = h('table', {class: 'versions-table product-list'}, h('thead', {}, h('tr', {}, ['Version', 'Issued', 'Valid', 'Status'].map(t => h('th', {}, t)))),
    h('tbody', {}, list.map((iss, i) => h('tr', {}, h('td', {}, link(q(i + 1), {}, String(i + 1))), h('td', {}, stamp((iss.products.find(p => p.kind === 'discussion') || {}).issued_at || iss.issued_at, place.time_zone)),
      h('td', {}, `${stamp(iss.valid_from, place.time_zone)} – ${stamp(iss.valid_to, place.time_zone)}`), h('td', {}, iss.status === 'current' ? 'Current' : 'Replaced')))));
  const body = hist.error ? failure('No discussion', hist.error) : !chosen ? h('p', {class: 'notice'}, 'No forecast has been issued for this place yet.')
    : listing ? productList : h('div', {}, asIssued(disc && disc.text) && chosen.status !== 'current' ? h('p', {class: 'small'}, 'This version has been replaced by a newer one.') : null, h('pre', {class: 'product-text'}, text));
  return {title: 'Forecast Discussion', main: h('div', {class: 'page product discussion'}, h('h1', {class: 'page-title'}, 'Area Forecast Discussion'),
    h('p', {class: 'issued-by'}, `Issued by ${issuer} for ${label}`), tools, versions, h('hr'), h('div', {class: 'product-box'}, body))};
}

// "302 PM PDT Fri Oct 9 2026", the time line of a weather.gov text product.
function afdTime(iso, tz) {
  const w = wall(iso);
  return `${(w.H + 11) % 12 + 1}${String(w.M).padStart(2, '0')} ${w.H < 12 ? 'AM' : 'PM'} ${zoneAbbr(iso, tz)} ${w.weekday.slice(0, 3)} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][w.mo - 1]} ${w.d} ${w.y}`;
}

// ---- Observation history (forecast.weather.gov/data/obhistory) ----
export async function observationsPage(ctx) {
  const {place, label} = await placeOf(ctx), pid = place.place_id, account = ctx.shell.settings.units, units = pageUnits(ctx), u = unitsOf(units);
  const asOf = (await placeNow(place.place_id)), thisMonth = asOf.slice(0, 7);
  const month = /^\d{4}-\d{2}$/.test(ctx.query.get('month') || '') && ctx.query.get('month') <= thisMonth && ctx.query.get('month') >= '2025-01' ? ctx.query.get('month') : thisMonth;
  const from = localMidnight(month + '-01', asOf), endMonth = addMonths(month, 1);
  const to = month === thisMonth ? asOf : shift(localMidnight(endMonth + '-01', asOf), -1 / 60);
  const r = place.station_id ? await attempt('gustline.observations.get', {place_id: pid, from, to}) : {error: {message: 'This place has no observing station.'}};
  const rows = r.error ? [] : [...r.observations].reverse().map(o => convertRecord(o, account, units));
  const months = []; for (let m = '2025-01'; m <= thisMonth; m = addMonths(m, 1)) months.push(m);
  const withUnit = extra => { const p = new URLSearchParams(ctx.query); for (const [k, v] of Object.entries(extra)) if (v == null) p.delete(k); else p.set(k, v); const s = p.toString(); return `/obhistory/${pid}${s ? '?' + s : ''}`; };
  const navForm = h('form', {class: 'month-form', action: '/obhistory/' + pid, 'data-get': 'true', 'data-autosubmit': 'true'},
    month > '2025-01' ? link(withUnit({month: addMonths(month, -1)}), {class: 'btn'}, '< Previous month') : h('button', {type: 'button', class: 'btn', disabled: true}, '< Previous month'),
    h('label', {}, ' Month: ', h('select', {name: 'month'}, months.reverse().map(m => h('option', {value: m, selected: m === month ? true : null}, monthName(m))))), ' ',
    ctx.query.get('unit') ? h('input', {type: 'hidden', name: 'unit', value: ctx.query.get('unit')}) : null,
    month < thisMonth ? link(withUnit({month: addMonths(month, 1)}), {class: 'btn'}, 'Next month >') : h('button', {type: 'button', class: 'btn', disabled: true}, 'Next month >'));
  const temps = rows.map(o => round(o[u.temp])).filter(v => typeof v === 'number');
  // The zone abbreviation of the month itself (PST in January, PDT in July; both in a month the clocks change).
  const abbrs = [...new Set((rows.length ? rows.map(o => o.observed_at) : [from, to]).map(t => zoneAbbr(t, place.time_zone)))], zoneText = abbrs.join('/');
  const num = (v, digits = 0) => (typeof v === 'number' ? (digits ? v.toFixed(digits) : String(Math.round(v))) : '');
  // Whole degrees, as weather.gov prints its observation tables.
  const tempOf = v => (typeof v === 'number' ? String(Math.round(v)) : '');
  const sfx = u.us ? ['_in', 'in'] : ['_mm', 'mm'], P = k => (u.us ? k + '_in' : k + '_mm');
  // weather.gov's columns, two header rows; an absent value is an empty cell.
  const th = (text, attrs = {}) => h('th', attrs, text);
  const head = h('thead', {}, h('tr', {}, th('Date', {rowspan: 3}), th(`Time (${zoneText.toLowerCase()})`, {rowspan: 3}), th(`Wind (${u.W})`, {rowspan: 3}), th(`Vis. (${u.V})`, {rowspan: 3}),
    th('Weather', {rowspan: 3}), th('Sky Cond.', {rowspan: 3}), th(`Temperature (${u.T})`, {colspan: 4}), th('Relative Humidity', {rowspan: 3}), th(`Wind Chill (${u.T})`, {rowspan: 3}),
    th(`Heat Index (${u.T})`, {rowspan: 3}), th('Pressure', {colspan: 2, rowspan: 2}), th(`Precipitation (${sfx[1]})`, {colspan: 3, rowspan: 2})),
  h('tr', {}, th('Air', {rowspan: 2}), th('Dwpt', {rowspan: 2}), th('6 hour', {colspan: 2})),
  h('tr', {}, th('Max.'), th('Min.'), th('altimeter (in)'), th('sea level (mb)'), th('1 hr'), th('3 hr'), th('6 hr')));
  const windCell = o => {
    if (o[u.wind] == null) return '';
    if (round(o[u.wind]) === 0 && !(o[u.gust] > 0)) return 'Calm';
    return `${compass(o.wind_dir_deg)} ${round(o[u.wind])}${typeof o[u.gust] === 'number' && o[u.gust] > 0 ? ' G ' + round(o[u.gust]) : ''}`;
  };
  const body = h('tbody', {}, rows.map(o => {
    const w = wall(o.observed_at), night = w.H >= 18 || w.H < 6, ch = chillAndHeat(o, u);
    return h('tr', {}, h('td', {}, String(w.d).padStart(2, '0')),
      h('td', {title: o.corrected ? `Corrected; ${plural(o.revisions.length, 'earlier value')}` : null}, `${String(w.H).padStart(2, '0')}:${String(w.M).padStart(2, '0')}${abbrs.length > 1 ? ' ' + zoneAbbr(o.observed_at, place.time_zone) : ''}${o.corrected ? ' *' : ''}`),
      h('td', {}, windCell(o)), h('td', {}, num(o[u.vis], 2)), h('td', {class: 'wx'}, wxWords(o.weather) || skyWords(o.sky, night)), h('td', {}, o.sky || ''),
      h('td', {}, tempOf(o[u.temp])), h('td', {}, tempOf(o[u.dew])), h('td', {}, tempOf(o[u.us ? 'max_temp_6h_f' : 'max_temp_6h_c'])), h('td', {}, tempOf(o[u.us ? 'min_temp_6h_f' : 'min_temp_6h_c'])),
      h('td', {}, typeof o.humidity_pct === 'number' ? Math.round(o.humidity_pct) + '%' : ''), h('td', {}, ch.chill == null ? '' : String(ch.chill)), h('td', {}, ch.heat == null ? '' : String(ch.heat)),
      h('td', {}, num(o.altimeter_inhg, 2)), h('td', {}, num(o.sea_level_hpa, 1)),
      h('td', {}, num(o[u.precip], u.us ? 2 : 1)), h('td', {}, num(o[P('precip_3h')], u.us ? 2 : 1)), h('td', {}, num(o[P('precip_6h')], u.us ? 2 : 1)));
  }));
  return {title: `Observation History for ${label}`, main: h('div', {class: 'page obhistory'},
    h('p', {class: 'ob-kicker'}, `Weather observations for ${monthName(month)} for`),
    h('h1', {class: 'page-title'}, r.error ? 'Observation history' : `${r.station.name}`),
    h('p', {class: 'issued-by'}, `Nearest station to ${label} · times are ${zoneText}`),
    h('p', {class: 'unit-switch small'}, u.us ? ['Imperial (', link(withUnit({unit: 'si'}), {}, 'Metric'), ')'] : ['Metric (', link(withUnit({unit: 'us'}), {}, 'Imperial'), ')']),
    navForm, r.error ? failure('No observations', r.error) : h('div', {},
      h('p', {class: 'small'}, rows.length ? `${plural(rows.length, 'observation')}; temperature ${Math.min(...temps)} to ${Math.max(...temps)} ${u.T}.` : 'No observations in this month.'),
      h('div', {class: 'table-scroll'}, h('table', {class: 'obs-table'}, head, body)),
      rows.some(o => o.corrected) ? h('p', {class: 'small'}, '* corrected by the station; earlier values are kept.') : null),
    h('p', {class: 'small'}, link('/forecast/' + pid, {}, 'Back to the forecast for ' + label)))};
}

// ---- Air quality: weather.gov has no AQI page of its own; this uses its panels (see evidence/README.md). ----
function aqiBand(aqi, size = '') {
  const label = typeof aqi === 'number' ? `AQI ${aqi} on the scale from 0 to 500` : 'No AQI';
  return canvas('aqi-band ' + size, label, (g, w, hh) => {
    const stops = [[0, 50, '#00e400'], [51, 100, '#ffff00'], [101, 150, '#ff7e00'], [151, 200, '#ff0000'], [201, 300, '#8f3f97'], [301, 500, '#7e0023']];
    const x = v => (v <= 300 ? v / 300 * 0.84 : 0.84 + (v - 300) / 200 * 0.16) * (w - 2) + 1, bar = hh - (size ? 8 : 22);
    for (const [a, b, c] of stops) { g.fillStyle = c; g.fillRect(x(a), 6, x(b + 1) - x(a), bar - 6); }
    g.strokeStyle = '#555'; g.strokeRect(1, 6, w - 2, bar - 6);
    if (!size) { g.fillStyle = '#333'; g.font = '11px Arial'; g.textAlign = 'center'; for (const v of [0, 50, 100, 150, 200, 300, 500]) g.fillText(v, Math.min(w - 12, Math.max(8, x(v))), hh - 6); }
    if (typeof aqi === 'number') { const px = x(Math.min(500, aqi)); g.fillStyle = '#000'; g.beginPath(); g.moveTo(px, bar + 1); g.lineTo(px - 6, bar + 9); g.lineTo(px + 6, bar + 9); g.fill();
      g.beginPath(); g.moveTo(px - 6, 0); g.lineTo(px + 6, 0); g.lineTo(px, 7); g.fill(); g.fillRect(px - 1, 6, 2, bar - 6); }
  }, {style: size ? 'height:22px' : 'height:46px'});
}
export async function airPage(ctx) {
  const {place, label} = await placeOf(ctx), pid = place.place_id;
  const asOf = (await placeNow(place.place_id)), thisMonth = asOf.slice(0, 7);
  const month = /^\d{4}-\d{2}$/.test(ctx.query.get('month') || '') && ctx.query.get('month') <= thisMonth && ctx.query.get('month') >= '2025-01' ? ctx.query.get('month') : thisMonth;
  if (!place.monitor_id && !place.air_area_id) return {title: 'Air Quality', main: h('div', {class: 'page'}, h('h1', {class: 'page-title'}, `Air Quality for ${label}`),
    h('p', {class: 'notice'}, 'This place has no air-quality monitor or forecast area.'), link('/forecast/' + pid, {}, 'Back to the forecast'))};
  const cur = place.monitor_id ? await attempt('gustline.air.current', {place_id: pid}) : null;
  const fc = place.air_area_id ? await attempt('gustline.air.forecast', {place_id: pid, from_date: asOf.slice(0, 10), to_date: shift(asOf, 24 * 6).slice(0, 10)}) : null;
  const from = localMidnight(month + '-01', asOf), to = month === thisMonth ? asOf : shift(localMidnight(addMonths(month, 1) + '-01', asOf), -1 / 60);
  const hist = place.monitor_id ? await attempt('gustline.air.observations', {place_id: pid, from, to}) : null;
  const current = panel(h('div', {}, h('p', {class: 'panel-kicker'}, 'Current air quality at'), h('h2', {class: 'panel-title'}, cur && !cur.error ? cur.monitor.name : 'No monitor'),
    cur && !cur.error && cur.monitor.air_area_name ? h('p', {class: 'panel-sub'}, cur.monitor.air_area_name) : null),
  !cur ? h('p', {}, 'This place has no air-quality monitor.') : cur.error ? failure('No reading', cur.error) : h('div', {},
    h('div', {class: 'current air-current'}, h('div', {class: 'current-big'}, h('div', {class: 'aqi-now'}, h('p', {class: 'current-sky'}, 'Air Quality Index'),
      h('p', {class: 'current-temp aqi-number aqi-' + (cur.category || 'none')}, show(cur.aqi)), h('p', {class: 'aqi-cat'}, aqiName(cur.category)),
      h('p', {class: 'small'}, cur.dominant_pollutant ? `Main pollutant: ${POLLUTANTS[cur.dominant_pollutant]}` : ''))),
    h('div', {class: 'gauge-box'}, aqiBand(cur.aqi), h('div', {class: 'table-scroll'}, h('table', {class: 'pollutants'}, h('thead', {}, h('tr', {}, ['Pollutant', 'Concentration', 'Averaging', 'AQI', 'Category'].map(t => h('th', {}, t)))),
      h('tbody', {}, Object.entries(cur.pollutants).map(([k, p]) => h('tr', {}, h('th', {}, POLLUTANTS[k]), h('td', {}, `${p.concentration} ${p.unit === 'ug/m3' ? 'µg/m³' : p.unit}`),
        h('td', {}, p.averaging === 'hourly' ? '1-hour' : '8-hour mean'), h('td', {class: 'aqi-cell aqi-' + aqiCat(p.aqi)}, p.aqi), h('td', {}, aqiName(aqiCat(p.aqi))))),
      cur.not_provided.map(k => h('tr', {class: 'muted'}, h('th', {}, POLLUTANTS[k]), h('td', {colspan: 4}, k === 'o3' ? 'Not enough hourly readings for an 8-hour mean' : 'Not reported')))))))),
    h('p', {class: 'small'}, `Observed ${stamp(cur.observed_at, place.time_zone)}${cur.stale ? ' · more than 3 hours old' : ''} · ${cur.basis} Categories follow the U.S. EPA AQI breakpoints (2024 revision).`)), {id: 'air-now'});
  const forecast = panel('Air Quality Forecast' + (fc && !fc.error && fc.air_area_name ? ` for ${fc.air_area_name}` : ''), !fc ? h('p', {}, 'No air-quality forecast area.') : fc.error ? failure('No forecast', fc.error)
    : h('div', {}, h('ul', {class: 'air-days'}, fc.days.map(d => h('li', {class: 'air-day'}, h('p', {class: 'period-name'}, wall(d.date).weekday), h('p', {class: 'small'}, dayStamp(d.date)),
      h('div', {class: 'air-tile aqi-' + d.aqi_category}, aqiName(d.aqi_category)), h('p', {class: 'small'}, d.dominant_pollutant ? POLLUTANTS[d.dominant_pollutant] : '')))),
    fc.narrative ? h('p', {}, fc.narrative) : null, h('p', {class: 'small air-basis'}, fc.basis ? fc.basis : `Issued ${stamp(fc.issued_at, place.time_zone)}.`)), {id: 'air-forecast'});
  const months = []; for (let m = '2025-01'; m <= thisMonth; m = addMonths(m, 1)) months.push(m);
  const rows = hist && !hist.error ? hist.observations : [];
  const history = panel(`Air Quality History · ${monthName(month)}`, !hist ? h('p', {}, 'No monitor.') : hist.error ? failure('No history', hist.error) : h('div', {},
    h('form', {class: 'month-form', action: '/air/' + pid, 'data-get': 'true', 'data-autosubmit': 'true', 'data-hash': 'history'},
      month > '2025-01' ? link(`/air/${pid}?month=${addMonths(month, -1)}#history`, {class: 'btn'}, '< Previous month') : h('button', {type: 'button', class: 'btn', disabled: true}, '< Previous month'),
      h('label', {}, ' Month: ', h('select', {name: 'month'}, [...months].reverse().map(m => h('option', {value: m, selected: m === month ? true : null}, monthName(m))))), ' ',
      month < thisMonth ? link(`/air/${pid}?month=${addMonths(month, 1)}#history`, {class: 'btn'}, 'Next month >') : h('button', {type: 'button', class: 'btn', disabled: true}, 'Next month >')),
    rows.length ? canvas('aqi-chart', `Highest AQI each day in ${monthName(month)}: ${rows.length} readings, highest ${Math.max(...rows.map(o => o.aqi ?? 0))}.`, (g, w, hh) => {
      const byDay = new Map(); for (const o of rows) { const d = o.observed_at.slice(0, 10); if (!byDay.has(d) || (o.aqi ?? 0) > (byDay.get(d).aqi ?? 0)) byDay.set(d, o); }
      const days = [...byDay.values()], max = Math.max(100, ...days.map(o => o.aqi ?? 0)), bw = (w - 50) / days.length, y = v => hh - 20 - v / max * (hh - 34);
      g.font = '10px Arial'; g.fillStyle = '#333'; g.strokeStyle = '#ddd';
      for (const v of [0, 50, 100, 150, 200, 300].filter(v => v <= max)) { g.beginPath(); g.moveTo(40, y(v)); g.lineTo(w, y(v)); g.stroke(); g.textAlign = 'right'; g.fillText(v, 36, y(v) + 3); }
      days.forEach((o, i) => { g.fillStyle = (AQI[o.category] || ['', '#bbb'])[1]; g.fillRect(44 + i * bw, y(o.aqi ?? 0), Math.max(1, bw - 2), y(0) - y(o.aqi ?? 0));
        g.fillStyle = '#333'; g.textAlign = 'center'; if (i % Math.ceil(days.length / 16) === 0) g.fillText(wall(o.observed_at).d, 44 + i * bw + bw / 2, hh - 6); });
    }, {style: 'height:180px'}) : null,
    h('div', {class: 'table-scroll'}, h('table', {class: 'obs-table'}, h('thead', {}, h('tr', {}, ['Date', `Time (${zoneAbbr(to, place.time_zone)})`, 'AQI', 'Category', 'Main pollutant', 'PM2.5 (µg/m³)', 'PM10 (µg/m³)', 'Ozone (ppb)'].map(t => h('th', {}, t)))),
      h('tbody', {}, [...rows].reverse().map(o => { const w = wall(o.observed_at); return h('tr', {}, h('td', {}, shortDay(o.observed_at)), h('td', {}, `${String(w.H).padStart(2, '0')}:${String(w.M).padStart(2, '0')}`),
        h('td', {class: 'aqi-cell aqi-' + (o.category || 'none')}, show(o.aqi)), h('td', {}, aqiName(o.category)), h('td', {}, o.dominant_pollutant ? POLLUTANTS[o.dominant_pollutant] : '—'),
        h('td', {}, show(o.concentrations.pm25_ugm3)), h('td', {}, show(o.concentrations.pm10_ugm3)), h('td', {}, show(o.concentrations.o3_ppb))); })))),
    rows.length ? null : h('p', {}, 'No readings in this month.')), {id: 'history'});
  const scale = panel('Air Quality Index Categories', h('table', {class: 'aqi-scale'}, h('tbody', {}, AQI_ORDER.map((k, i) => h('tr', {}, h('td', {class: 'aqi-cell aqi-' + k}, ['0–50', '51–100', '101–150', '151–200', '201–300', '301–500'][i]), h('td', {}, aqiName(k)))))));
  return {title: `Air Quality for ${label}`, main: h('div', {class: 'page air'}, h('h1', {class: 'page-title'}, `Air Quality for ${label}`),
    h('p', {class: 'issued-by'}, `${place.name} · `, link('/forecast/' + pid, {}, 'Weather forecast'), ' · ', link('/rules/new' + (ctx.shell.saved.find(s => s.place_id === pid) ? '?place=' + ctx.shell.saved.find(s => s.place_id === pid).saved_place_id : ''), {}, 'Air quality alert rule')),
    current, h('div', {class: 'row'}, h('div', {class: 'col-8'}, forecast), h('div', {class: 'col-4'}, scale)), history)};
}
const aqiCat = v => (typeof v !== 'number' ? 'none' : v <= 50 ? 'good' : v <= 100 ? 'moderate' : v <= 150 ? 'unhealthy_for_sensitive_groups' : v <= 200 ? 'unhealthy' : v <= 300 ? 'very_unhealthy' : 'hazardous');

// ---- Watches, warnings and advisories for your places (forecast.weather.gov showsigwx) ----
const STATUS = {active: 'In effect', upcoming: 'Expected', expired: 'Expired', cancelled: 'Cancelled'};
// An alert's text as weather.gov prints a product: as issued when the version carries its body (`description`),
// otherwise built from the version's fields in the same layout.
function alertText(a, ver, tz, inside) {
  const head = [eventName(ver.event).toUpperCase(), ver.issuer, afdTime(ver.issued_at, tz), '', `...${String(ver.headline || '').toUpperCase().replace(/^\.+|\.+$/g, '')}...`, ''];
  const actions = ver.instruction ? ['PRECAUTIONARY/PREPAREDNESS ACTIONS...', '', ver.instruction, '', '&&', ''] : [];
  if (ver.description) return [...head, String(ver.description).trim(), '', ...actions, '$$'].join('\n');
  return [...head, `* WHAT...${ver.headline}.`, '', `* WHERE...${inside.map(p => p.name).join(', ') || 'No Gustline place'}.`, '',
    `* WHEN...${ver.msg_type === 'cancel' ? 'Cancelled' : `From ${stamp(ver.onset, tz)} until ${stamp(ver.expires, tz)}`}.`, '',
    `* SEVERITY...${titleCase(ver.severity)}. URGENCY...${titleCase(ver.urgency)}. CERTAINTY...${titleCase(ver.certainty)}.`, '',
    ...actions, ...(a.informational ? ['This notice is informational.', ''] : []), '$$'].join('\n');
}
const coversPlace = (ver, p) => { const areas = ver.areas || {}; return (areas.zone_ids || []).includes(p.zone_id) || (p.air_area_id && (areas.air_area_ids || []).includes(p.air_area_id)) || (areas.place_ids || []).includes(p.place_id); };

export async function alertsPage(ctx) {
  const {saved} = ctx.shell, placeFilter = ctx.query.get('place') || '', status = ctx.query.get('status') || 'current', event = ctx.query.get('event') || '';
  const places = placeFilter ? [(await read('gustline.places.get', {place_id: placeFilter})).place] : (await Promise.all(saved.map(s => read('gustline.places.get', {place_id: s.place_id})))).map(r => r.place);
  const all_places = (await read('gustline.places.search', {query: ''})).places;
  const nameOf = p => (saved.find(s => s.place_id === p.place_id) || {}).label || p.name;
  // Each alert once, with the places it affects (weather.gov lists the products in effect for a point, one after another).
  const byId = new Map();
  for (const p of places) for (const a of await alertsFor(p.place_id)) {
    if (!byId.has(a.alert_id)) byId.set(a.alert_id, {...a, places: []});
    byId.get(a.alert_id).places.push(p);
  }
  const all = [...byId.values()], match = a => (status === 'current' ? live(a) : status === 'past' ? !live(a) : status === 'all' ? true : a.status === status) && (!event || a.version.event === event);
  const shown = all.filter(match), pastCount = all.filter(a => !live(a)).length;
  const one = placeFilter ? places[0] : null, scope = one ? nameOf(one) : 'your places';
  const options = [h('option', {value: ''}, 'All your places'), ...saved.map(s => h('option', {value: s.place_id, selected: s.place_id === placeFilter ? true : null}, s.label))];
  if (one && !saved.some(s => s.place_id === one.place_id)) options.push(h('option', {value: one.place_id, selected: true}, one.name));
  const filter = h('form', {class: 'filter-form', action: '/alerts', 'data-get': 'true', 'data-autosubmit': 'true'},
    h('label', {}, 'Place: ', h('select', {name: 'place'}, options)),
    h('label', {}, ' Show: ', h('select', {name: 'status'}, [['current', 'In effect or expected'], ['past', 'Past (expired or cancelled)'], ['all', 'All'], ['active', 'In effect'], ['upcoming', 'Expected'], ['expired', 'Expired'], ['cancelled', 'Cancelled']]
      .map(([v, t]) => h('option', {value: v, selected: v === status ? true : null}, t)))),
    event ? h('input', {type: 'hidden', name: 'event', value: event}) : null, h('noscript', {}, h('button', {type: 'submit'}, 'Show')));
  const tz = a => a.places[0].time_zone;
  const issuers = [...new Set(shown.map(a => a.version.issuer))];
  const products = shown.map(a => h('article', {class: 'alert-row alert-product', 'data-alert-id': a.alert_id},
    h('h2', {class: 'product-name'}, link('/alerts/' + a.alert_id, {class: 'alert-name'}, eventName(a.version.event)), h('span', {class: 'alert-status status-' + a.status}, STATUS[a.status])),
    h('p', {class: 'small'}, `${a.version.issuer} · ${a.version.onset ? 'from ' + stamp(a.version.onset, tz(a)) + ' ' : ''}until ${stamp(a.version.expires, tz(a))}${a.latest_version > 1 ? ' · ' + plural(a.latest_version, 'version') : ''}`,
      one ? null : [' · Affects ', a.places.map((p, i) => [i ? ', ' : '', link('/forecast/' + p.place_id, {}, nameOf(p))])]),
    h('div', {class: 'product-box'}, h('pre', {class: 'product-text'}, alertText(a, a.version, tz(a), all_places.filter(p => coversPlace(a.version, p))))),
    h('p', {class: 'small'}, link('/alerts/' + a.alert_id, {}, 'This product on its own page, with its versions and area'))));
  return {title: 'Watches, Warnings & Advisories', main: h('div', {class: 'page alerts'}, h('h1', {class: 'page-title'}, 'Watches, Warnings & Advisories'), h('hr'),
    filter, event ? h('p', {}, `Only ${eventName(event)} · `, link('/alerts' + (placeFilter ? '?place=' + placeFilter : ''), {}, 'show every event')) : null,
    h('p', {class: 'issued-by small'}, !places.length ? '' : `${plural(shown.length, 'product')} ${issuers.length ? 'issued by ' + issuers.join(', ') + ' ' : ''}for: ${one ? scope + (one.name !== scope ? ` (${one.name})` : '') : plural(places.length, 'saved place')}`,
      one ? [' · ', link('/forecast/' + one.place_id, {}, 'Forecast')] : null), h('hr'),
    !places.length ? h('p', {}, 'Save a place to see its alerts. ', link('/places', {}, 'Find a place'))
      : shown.length ? h('div', {class: 'alert-list'}, products)
      : h('p', {class: 'none'}, status === 'current' ? `No Active Hazardous Weather Conditions for ${scope}.` : 'No alerts match.'),
    places.length && status === 'current' && pastCount ? link(`/alerts?${placeFilter ? 'place=' + placeFilter + '&' : ''}status=past`, {class: 'small-link'}, `${plural(pastCount, 'past or cancelled alert')} for ${scope}`) : null)};
}

export async function alertPage(ctx) {
  const id = ctx.params[0], v = +(ctx.query.get('version') || 0) || undefined;
  const r = await read('gustline.alerts.get', v ? {alert_id: id, version: v} : {alert_id: id}), a = r.alert, ver = a.version;
  const places = (await read('gustline.places.search', {query: ''})).places;
  const inside = places.filter(p => coversPlace(ver, p)), tz = (inside[0] || ctx.shell.saved[0] && places.find(p => p.place_id === ctx.shell.saved[0].place_id) || {}).time_zone || ctx.shell.settings.time_zone;
  const near = places.filter(p => inside.some(i => Math.abs(i.latitude - p.latitude) < 1.5 && Math.abs(i.longitude - p.longitude) < 2));
  const vlink = n => link(`/alerts/${id}${n === a.latest_version ? '' : '?version=' + n}`, {}, String(n));
  return {title: eventName(ver.event), main: h('div', {class: 'page alert'}, h('h1', {class: 'page-title'}, eventName(ver.event)),
    h('p', {class: 'issued-by'}, `Issued by ${ver.issuer}`),
    h('p', {class: 'product-tools'}, link('/alerts', {}, 'Watches & Warnings'), ' | ', h('span', {class: 'alert-status status-' + a.status}, STATUS[a.status]), ' | ',
      'Versions: ', a.chain.map(c => [c.version === ver.version ? h('b', {}, String(c.version)) : vlink(c.version), ' ']), a.chain.length > 1 ? `(${a.chain.map(c => words(c.msg_type)).join(' → ')})` : ''),
    h('hr'), h('div', {class: 'product-box'}, h('pre', {class: 'product-text'}, alertText(a, ver, tz, inside))),
    h('div', {class: 'row alert-below'}, h('div', {class: 'col-8'},
      panel('Version History', h('div', {class: 'table-scroll'}, h('table', {class: 'versions-table'}, h('thead', {}, h('tr', {}, ['Version', 'Message', 'Issued', 'In effect', 'Headline'].map(t => h('th', {}, t)))),
        h('tbody', {}, a.chain.map(c => h('tr', {class: c.version === ver.version ? 'selected' : null}, h('td', {}, vlink(c.version)), h('td', {}, titleCase(c.msg_type)), h('td', {}, stamp(c.issued_at, tz)),
          h('td', {}, `${stamp(c.onset, tz)} – ${stamp(c.expires, tz)}`), h('td', {}, c.headline)))))))),
    h('div', {class: 'col-4'}, panel('Area', h('div', {}, placeMap(near, {covered: new Map(inside.map(p => [p.place_id, EVENT_COLORS[ver.event] || '#c00'])), go: ctx.go, height: 300, cls: 'map small-map',
      label: `Area covered: ${inside.map(p => p.name).join(', ') || 'none of the known places'}.`}), h('p', {class: 'small'}, `Covers ${inside.map(p => p.name).join(', ') || 'no known place'}. Click a place for its forecast.`))))))};
}
