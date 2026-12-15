// Forecast, past-weather, air-quality and alert pages, modelled on weather.gov's screens: the home page with
// its hazards map, the point forecast (current conditions, extended forecast with pictures, detailed
// forecast, map and "About this forecast"), the hourly weather graph, the tabular forecast, the forecast
// discussion with its versions, the observation history and the watches/warnings text. Air quality and sun
// times have no weather.gov screen of their own; they use the same panels (see evidence/README.md).
import {read, attempt, has} from '/src/bridge.js';
import {h, link, words, titleCase, plural, wall, stamp, dayStamp, shortDay, monthName, addMonths, shift, localMidnight, zoneAbbr, clock,
  unitsOf, round, otherTemp, compass, show, PROVIDERS, providerName, eventName, POLLUTANTS, AQI, AQI_ORDER, aqiName, aqiSwatch, EVENT_COLORS,
  skyKind, skyPicture, shortText, canvas, panel, failure, latLon, elevation} from '/src/ui.js';

// ---- Shared reads ----
async function placeOf(ctx) {
  const place = (await read('gustline.places.get', {place_id: ctx.params[0]})).place;
  const saved = ctx.shell.saved.find(s => s.place_id === place.place_id) || null;
  return {place, saved, label: saved ? saved.label : place.name};
}
const providerFrom = ctx => (PROVIDERS[ctx.query.get('provider')] ? ctx.query.get('provider') : 'gustline');
const earlier = (a, b) => (Date.parse(a) <= Date.parse(b) ? a : b), later = (a, b) => (Date.parse(a) >= Date.parse(b) ? a : b);

// The current issuance for a place and provider, with its hourly and daily periods, read as the App states them.
async function forecastOf(place, provider, units) {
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
  return {asOf, current, history: hist.issuances, hourly: hourly.periods, daily: daily.periods, products: hourly.products || daily.products || [],
    others: [...new Set([...(hourly.other_providers_available || []), ...(daily.other_providers_available || [])])], units, u: unitsOf(units)};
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
  for (const d of f.daily) {
    const name = d.date === today ? null : wall(d.date).weekday;
    const dayFrom = d.date === today ? later(at(d.date, 6), f.asOf) : at(d.date, 6), nightFrom = d.date === today ? later(at(d.date, 18), f.asOf) : at(d.date, 18);
    // A day or night the forecast has no words for (the last, partly covered date) is left out, as weather.gov ends its list.
    if ((d.date !== today || hour < 18) && (d.day_text || d.date === today)) out.push({name: name || (hour < 12 ? 'Today' : 'This Afternoon'), night: false, temp: d[f.u.high], text: d.day_text || d.headline || '',
      from: dayFrom, to: at(d.date, 18), pop: pop(dayFrom, at(d.date, 18), d.precip_prob_pct)});
    if (d.night_text) out.push({name: name ? name + ' Night' : 'Tonight', night: true, temp: d[f.u.low], text: d.night_text,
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
    const f = await forecastOf(place, 'gustline', ctx.shell.settings.units);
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
      h('div', {class: 'col-side'}, searchBox(ctx)),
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
function searchBox(ctx) {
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
      h('p', {class: 'small'}, 'Type all or part of a place name, such as “basin” or “Dune Flats”. If one place matches, its forecast opens; if several match, choose one from the list. ',
        link('/places#find', {}, 'See every place Gustline covers.'))));
}

// ---- Point forecast (forecast.weather.gov's 7-day forecast page) ----
export async function pointForecast(ctx) {
  const {place, saved, label} = await placeOf(ctx), provider = providerFrom(ctx), units = ctx.shell.settings.units;
  const f = await forecastOf(place, provider, units), now = f.asOf || (await placeNow(place.place_id));
  const obs = place.station_id ? await attempt('gustline.observations.get', {place_id: place.place_id, from: shift(now, -24 * 4), to: now}) : null;
  // A station with no report in the last four days: find when it last reported (up to a year back).
  let lastReport = null;
  if (obs && !obs.error && !obs.observations.length) {
    const r = await attempt('gustline.observations.get', {place_id: place.place_id, from: shift(now, -24 * 365), to: now});
    if (!r.error && r.observations.length) lastReport = r.observations[r.observations.length - 1].observed_at;
  }
  const air = place.monitor_id ? await attempt('gustline.air.current', {place_id: place.place_id}) : null;
  const alerts = await alertsFor(place.place_id), places = (await read('gustline.places.search', {query: ''})).places;
  const u = unitsOf(units), pid = place.place_id, q = provider === 'gustline' ? '' : '?provider=' + provider;
  const hazards = alerts.filter(live);
  const hazardBox = hazards.length ? h('div', {class: 'hazards', id: 'hazards'}, h('h2', {}, 'Hazardous Weather Conditions'),
    h('ul', {}, hazards.map(a => h('li', {}, h('i', {style: `background:${EVENT_COLORS[a.version.event] || '#c00'}`}), link('/alerts/' + a.alert_id, {}, eventName(a.version.event)),
      ` ${a.status === 'upcoming' ? 'from ' + stamp(a.version.onset, place.time_zone) + ' ' : ''}until ${stamp(a.version.expires, place.time_zone)}`)))) : null;
  // Current conditions. The observation has no sky report, so the sky words and picture come from the current
  // forecast hour (its cloud cover and precipitation), with the observation's own rain and visibility first.
  const skyNow = (obsRow, hour) => {
    if (!obsRow) return null;
    const night = hour ? (wall(hour.start).H >= 18 || wall(hour.start).H < 6) : false, wet = (obsRow.precip_mm || obsRow.precip_in || 0) > 0;
    const cloud = hour ? hour.cloud_pct : null;
    // Low visibility in nearly saturated air is fog (weather.gov's "Fog/Mist", "Fog" under 5/8 mile); in dry air, haze or smoke.
    const lowVis = obsRow[u.vis] != null && obsRow[u.vis] < (u.us ? 6.2 : 10), foggy = lowVis && (obsRow.humidity_pct ?? 0) >= 90;
    const text = wet ? 'Rain' : foggy ? (obsRow[u.vis] < (u.us ? 0.63 : 1) ? 'Fog' : 'Fog/Mist') : lowVis ? (place.monitor_id ? 'Smoke' : 'Haze') : cloud == null ? 'Fair' : cloud < 20 ? (night ? 'Clear' : 'Fair') : cloud < 45 ? 'A Few Clouds' : cloud < 75 ? 'Partly Cloudy' : cloud < 90 ? 'Mostly Cloudy' : 'Overcast';
    return {text, kind: skyKind(text === 'A Few Clouds' ? 'mostly sunny' : text === 'Fair' || text === 'Clear' ? 'sunny' : text, night)};
  };
  const latest = obs && !obs.error && obs.observations.length ? obs.observations[obs.observations.length - 1] : null;
  const station = obs && !obs.error ? obs.station : null, nowSky = skyNow(latest, !f.error && f.hourly[0]);
  const current = panel(h('div', {}, h('p', {class: 'panel-kicker'}, 'Current conditions at'), h('h2', {class: 'panel-title'}, station ? station.name : 'No observing station'),
    h('p', {class: 'panel-sub'}, h('b', {}, 'Lat: '), `${place.latitude.toFixed(2)}°N `, h('b', {}, 'Lon: '), `${Math.abs(place.longitude).toFixed(2)}°W `, h('b', {}, 'Elev: '), elevation(place, u.us) + '.')),
  !latest ? h('p', {}, obs && obs.error ? obs.error.message : station ? `${station.name} has not reported ${lastReport ? 'since ' + stamp(lastReport, place.time_zone) : 'in the last year'}. `
      : 'This place has no observing station; the forecast is shown below. ', station ? link('/obhistory/' + pid, {}, 'Observation history') : null) : h('div', {class: 'current'},
    h('div', {class: 'current-big'}, nowSky ? skyPicture(nowSky.kind, nowSky.text) : null, h('div', {}, h('p', {class: 'current-sky'}, nowSky ? nowSky.text : ''),
      h('p', {class: 'current-temp'}, show(round(latest[u.temp]), u.T)), h('p', {class: 'current-other'}, show(otherTemp(latest[u.temp], u.us), u.other)))),
    h('table', {class: 'current-table'}, h('tbody', {}, [['Humidity', show(latest.humidity_pct, '%')], ['Wind Speed', latest[u.wind] == null ? '—' : round(latest[u.wind]) === 0 ? 'Calm' : `${compass(latest.wind_dir_deg)} ${round(latest[u.wind])} ${u.W}`],
      // A gust is reported only when it is above the sustained wind, as weather.gov shows it.
      latest[u.gust] != null && latest[u.gust] > (latest[u.wind] ?? 0) ? ['Gusts', `${round(latest[u.gust])} ${u.W}`] : null, ['Dewpoint', latest[u.dew] == null ? '—' : `${round(latest[u.dew])}${u.T} (${otherTemp(latest[u.dew], u.us)}${u.other})`],
      ['Feels like', show(round(latest[u.feels]), u.T)], ['Visibility', show(latest[u.vis], ' ' + u.V)], ['Last update', stamp(latest.observed_at, place.time_zone)]]
      .filter(Boolean).map(([k, v]) => h('tr', {}, h('th', {}, k), h('td', {}, v))))),
    h('div', {class: 'more-info'}, h('b', {}, 'More Information:'), h('ul', {}, h('li', {}, link('/obhistory/' + pid, {}, 'Observation History')),
      h('li', {}, link(`/forecast/${pid}/graph${q}`, {}, 'Hourly Weather Forecast')), h('li', {}, link(`/forecast/${pid}/discussion${q}`, {}, 'Forecast Discussion')),
      place.monitor_id ? h('li', {}, link('/air/' + pid, {}, 'Air Quality')) : null))), {id: 'current-conditions'});
  // Extended forecast with pictures
  const periods = f.error ? [] : periodsOf(f), seen = new Map();
  // The hazard in effect during a period, if any: weather.gov runs an orange band with its name across those periods.
  const hazardIn = p => hazards.find(a => Date.parse(a.version.onset || a.version.issued_at) < Date.parse(p.to) && Date.parse(a.version.expires) > Date.parse(p.from));
  const tiles = periods.slice(0, hazards.length ? 8 : 9).map(p => {
    const kind = skyKind(p.text, p.night), n = seen.get(kind) || 0, hz = hazardIn(p);
    seen.set(kind, n + 1);
    return h('li', {class: 'tombstone' + (hz ? ' in-hazard' : '')},
      h('p', {class: 'period-name'}, p.name),
      h('div', {class: 'sky-box'}, skyPicture(kind, shortText(p.text) + (p.pop >= 20 ? `, ${p.pop}% chance of precipitation` : ''), n), p.pop >= 20 ? h('span', {class: 'pop'}, `${p.pop}%`) : null),
      hz ? link('/alerts/' + hz.alert_id, {class: 'hazard-band', style: `background:${EVENT_COLORS[hz.version.event] || '#ff8c00'}`}, eventName(hz.version.event)) : null,
      h('p', {class: 'short-desc'}, shortText(p.text)),
      h('p', {class: p.night ? 'temp temp-low' : 'temp temp-high'}, `${p.night ? 'Low' : 'High'}: ${show(round(p.temp), ' ' + u.T)}`));
  });
  const extended = panel(h('div', {}, h('p', {class: 'panel-kicker'}, 'Extended Forecast for'), h('h2', {class: 'panel-title'}, label + (label !== place.name ? ` (${place.name})` : ''))),
    f.error ? h('p', {}, f.error.message) : h('div', {},
      hazards.length ? link('/alerts?place=' + pid, {class: 'hazard-bar'}, 'Click here for hazard details and duration') : null,
      h('ul', {class: 'tombstones'}, hazards.slice(0, 1).map(a => h('li', {class: 'tombstone hazard-tile'},
        link('/alerts/' + a.alert_id, {}, h('p', {class: 'period-name'}, a.status === 'upcoming' ? `From ${clock(wall(a.version.onset))} ${shortDay(a.version.onset)}` : `NOW until ${clock(wall(a.version.expires))} ${wall(a.version.expires).weekday.slice(0, 3)}`),
          h('span', {class: 'hazard-box'}, eventName(a.version.event))))), tiles)), {id: 'seven-day-forecast'});
  const detailed = panel('Detailed Forecast', f.error ? h('p', {}, f.error.message) : h('table', {class: 'detailed'}, h('tbody', {}, periods.map(p => h('tr', {},
    h('th', {}, p.name), h('td', {}, `${p.text} ${p.night ? 'Low' : 'High'} near ${show(round(p.temp), u.T)}.`))))), {id: 'detailed-forecast'});
  const more = panel('Additional Forecasts and Information', h('ul', {class: 'link-grid'}, [['Forecast Discussion', `/forecast/${pid}/discussion${q}`], ['Hourly Weather Forecast', `/forecast/${pid}/graph${q}`],
    ['Tabular Forecast', `/forecast/${pid}/tabular${q}`], ['Observation History', '/obhistory/' + pid], ['Air Quality', place.monitor_id ? '/air/' + pid : null],
    ['Watches and Warnings', '/alerts?place=' + pid], ['Forecast Versions', `/forecast/${pid}/discussion${q}#versions`], saved ? ['New Alert Rule for this place', '/rules/new?place=' + saved.saved_place_id] : null]
    .filter(x => x && x[1]).map(([t, href]) => h('li', {}, link(href, {}, t)))), {id: 'additional'});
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
    h('noscript', {}, h('button', {type: 'submit'}, 'Show')));
  const about = panel('About this Forecast', h('table', {class: 'about'}, h('tbody', {},
    h('tr', {}, h('th', {}, 'Point Forecast:'), h('td', {}, place.name, h('br'), `${latLon(place)} (Elev. ${elevation(place, u.us)})`)),
    f.error ? null : h('tr', {}, h('th', {}, 'Last Update:'), h('td', {}, stamp(f.current.issued_at, place.time_zone))),
    f.error ? null : h('tr', {}, h('th', {}, 'Forecast Valid:'), h('td', {}, `${stamp(f.current.valid_from, place.time_zone)} – ${stamp(f.current.valid_to, place.time_zone)}`)),
    h('tr', {}, h('td', {colspan: 2}, providerForm)),
    h('tr', {}, h('td', {colspan: 2}, link(`/forecast/${pid}/discussion${q}`, {}, 'Forecast Discussion')))))) ;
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
  const P48 = f.error ? [] : f.hourly.slice(0, 48);
  const graphThumb = P48.length ? panel('Hourly Weather Forecast', link(`/forecast/${pid}/graph${q}`, {class: 'graph-thumb', 'aria-label': 'Open the hourly weather graph'},
    canvas('graph thumb', `Temperature and chance of precipitation for the next ${P48.length} hours.`, (g, cw, ch) => drawSeries(g, cw, ch, P48, [[u.temp, '#e00000'], ['precip_prob_pct', '#8b4513']], null, true), {style: 'height:150px'}),
    h('span', {class: 'small'}, 'Temperature (red) and chance of precipitation (brown). Click for the full graph.')), {id: 'graph-thumb'}) : null;
  const left = h('div', {class: 'col-side'}, searchBox(ctx),
    h('p', {class: 'office'}, 'Your forecast source is', h('br'), link(`/forecast/${pid}/discussion${q}`, {class: 'office-link'}, providerName(provider))),
    saved ? null : has('gustline.saved_places.add') ? link('/places?q=' + encodeURIComponent(place.name), {class: 'btn'}, 'Save this place') : null);
  const right = h('div', {class: 'col-main'}, h('div', {class: 'headlines'}, h('h2', {}, saved ? 'Your Places' : 'Gustline Places'),
    h('ul', {}, (ctx.shell.saved.length ? ctx.shell.saved : []).map(s => h('li', {}, link('/forecast/' + s.place_id, {class: s.place_id === pid ? 'current' : null}, s.label))))));
  return {title: `Forecast for ${label}`, main: h('div', {class: 'page point'},
    h('div', {class: 'row top-row'}, left, right), hazardBox, current, extended,
    h('div', {class: 'row'}, h('div', {class: 'col-8'}, detailed, more), h('div', {class: 'col-4'}, map, graphThumb, about, airBox, sunBox)))};
}

// ---- Hourly weather graph and tabular forecast (forecast.weather.gov's FcstType=graphical / digital) ----
const ELEMENTS = [['temp', 'Temperature'], ['dew', 'Dewpoint'], ['feels', 'Feels like'], ['wind', 'Surface Wind'], ['gust', 'Gusts'],
  ['cloud', 'Sky Cover (%)'], ['pop', 'Precipitation Potential (%)'], ['rh', 'Relative Humidity (%)'], ['thunder', 'Thunder (%)'], ['qpf', 'Precipitation amount']];
function elementForm(ctx, action, f, start, shown, provider) {
  const starts = f.hourly.filter((p, i) => i % 24 === 0).map(p => p.start);
  return h('form', {class: 'element-form', action, 'data-get': 'true'},
    h('div', {class: 'element-grid'},
      h('fieldset', {}, h('legend', {}, 'Weather Elements'), ELEMENTS.slice(0, 5).map(([k, t]) => h('label', {}, h('input', {type: 'checkbox', name: 'show', value: k, checked: shown.has(k) ? true : null}), t))),
      h('fieldset', {}, h('legend', {}, 'Sky and Precipitation'), ELEMENTS.slice(5).map(([k, t]) => h('label', {}, h('input', {type: 'checkbox', name: 'show', value: k, checked: shown.has(k) ? true : null}), t))),
      h('fieldset', {}, h('legend', {}, 'Forecast Source'), h('select', {name: 'provider', 'aria-label': 'Forecast source'}, Object.keys(PROVIDERS).map(k => h('option', {value: k, selected: k === provider ? true : null,
        disabled: k !== provider && !f.others.includes(k) ? true : null}, providerName(k)))))),
    h('div', {class: 'period-row'}, h('label', {}, h('b', {}, '48-Hour Period Starting: '), h('select', {name: 'start'}, starts.map(s => h('option', {value: s, selected: s === start ? true : null}, `${clock(wall(s))} ${shortDay(s)}`)))),
      h('button', {type: 'submit', class: 'btn'}, 'Submit')));
}
function windowOf(ctx, f) {
  const requested = ctx.query.get('start'), i0 = Math.max(0, f.hourly.findIndex(p => p.start === requested));
  const slice = f.hourly.slice(i0, i0 + 48), shownList = ctx.query.getAll('show'), shown = new Set(shownList.length ? shownList : ELEMENTS.map(e => e[0]).filter(k => k !== 'qpf'));
  const nav = (dir) => { const j = i0 + dir * 48; return j >= 0 && j < f.hourly.length ? j : null; };
  return {i0, slice, shown, back: nav(-1), fwd: nav(1)};
}
function pageNav(ctx, f, w, base) {
  const q = (j) => { const p = new URLSearchParams(ctx.query); p.set('start', f.hourly[j].start); return base + '?' + p; };
  return h('div', {class: 'page-buttons'}, w.back === null ? h('button', {type: 'button', class: 'btn', disabled: true, title: 'This is the start of the current forecast'}, 'Back 2 Days')
    : link(q(w.back), {class: 'btn'}, 'Back 2 Days'), w.fwd === null ? h('button', {type: 'button', class: 'btn', disabled: true, title: 'The current forecast ends here'}, 'Forward 2 Days') : link(q(w.fwd), {class: 'btn'}, 'Forward 2 Days'));
}
function productHead(place, label, f, title) {
  return h('div', {class: 'product-head'}, h('div', {}, h('p', {}, h('b', {}, 'Point Forecast: '), label + (label !== place.name ? ` (${place.name})` : '')),
    h('p', {}, `${latLon(place)} (Elev. ${Math.round(place.elevation_m * 3.281)} ft)`)),
  f.error ? null : h('p', {class: 'last-update'}, 'Last Update: ' + stamp(f.current.issued_at, place.time_zone)), h('h1', {class: 'product-bar'}, title));
}
function moreBox(pid, q) {
  return h('div', {class: 'more-box'}, h('h2', {}, 'Additional Forecasts & Information'), h('ul', {}, [['7-Day Forecast', '/forecast/' + pid + q], ['Hourly Weather Graph', `/forecast/${pid}/graph${q}`],
    ['Tabular Forecast', `/forecast/${pid}/tabular${q}`], ['Forecast Discussion', `/forecast/${pid}/discussion${q}`], ['Watches and Warnings', '/alerts?place=' + pid]].map(([t, href]) => h('li', {}, link(href, {}, t)))));
}

export async function graphPage(ctx) {
  const {place, label} = await placeOf(ctx), provider = providerFrom(ctx), f = await forecastOf(place, provider, ctx.shell.settings.units), pid = place.place_id;
  const q = provider === 'gustline' ? '' : '?provider=' + provider;
  if (f.error) return {title: 'Hourly Weather Forecast Graph', main: h('div', {class: 'page product'}, productHead(place, label, f, 'Hourly Weather Forecast Graph'), failure('No forecast', f.error), moreBox(pid, q))};
  const w = windowOf(ctx, f), u = f.u, P = w.slice;
  const series = {temp: [u.temp, '#e00000', 'Temperature (' + u.T + ')'], dew: [u.dew, '#008000', 'Dewpoint (' + u.T + ')'], feels: [u.feels, '#0000c8', 'Feels like (' + u.T + ')'],
    wind: [u.wind, '#a000a0', 'Surface Wind (' + u.W + ')'], gust: [u.gust, '#000080', 'Gusts (' + u.W + ')'], rh: ['humidity_pct', '#006400', 'Relative Humidity (%)'],
    pop: ['precip_prob_pct', '#8b4513', 'Precipitation Potential (%)'], cloud: ['cloud_pct', '#0000ff', 'Sky Cover (%)'], thunder: ['thunder_prob_pct', '#d00000', 'Thunder (%)'],
    qpf: [u.precip, '#2e6da4', 'Precipitation (' + u.P + ')']};
  const groups = [['temp', 'dew', 'feels'], ['wind', 'gust'], ['rh', 'pop', 'cloud', 'thunder'], ['qpf']].map(g => g.filter(k => w.shown.has(k))).filter(g => g.length);
  const charts = groups.map(keys => {
    const label = keys.map(k => series[k][2]).join(', ') + `: ${P.length} hours from ${stamp(P[0].start, place.time_zone)}.`;
    return h('div', {class: 'chart'}, h('ul', {class: 'chart-key'}, keys.map(k => h('li', {style: `background:${series[k][1]}`}, series[k][2]))),
      canvas('graph', label, (g, cw, ch) => drawSeries(g, cw, ch, P, keys.map(k => series[k]), /pct|%/.test(series[keys[0]][2]) ? [0, 100] : null)));
  });
  const hidden = ELEMENTS.filter(([k]) => !w.shown.has(k)).map(([, t]) => t);
  return {title: 'Hourly Weather Forecast Graph', main: h('div', {class: 'page product'}, productHead(place, label, f, 'Hourly Weather Forecast Graph'),
    elementForm(ctx, `/forecast/${pid}/graph`, f, P[0] && P[0].start, w.shown, provider), pageNav(ctx, f, w, `/forecast/${pid}/graph`),
    h('div', {class: 'charts'}, charts.length ? charts : h('p', {class: 'notice'}, 'Choose at least one weather element and press Submit.')),
    hidden.length ? h('p', {class: 'small'}, 'Not drawn: ' + hidden.join(', ') + '.') : null,
    f.hourly.length && P.length < 48 ? h('p', {class: 'small'}, `The current ${providerName(provider)} forecast ends ${stamp(f.hourly[f.hourly.length - 1].start, place.time_zone)}.`) : null, moreBox(pid, q))};
}
// One chart panel: hour grid, shaded nights, a day label at each midnight, one line per series with values.
function drawSeries(g, w, hh, P, list, fixed, compact = false) {
  const left = compact ? 26 : 44, right = compact ? 6 : 44, top = compact ? 14 : 18, bottom = hh - (compact ? 16 : 22), n = P.length, x = i => left + (n < 2 ? 0 : i * (w - left - right) / (n - 1));
  const vals = list.flatMap(([k]) => P.map(p => p[k])).filter(v => typeof v === 'number');
  let lo = fixed ? fixed[0] : Math.floor(Math.min(...vals) / 5) * 5 - 5, hi = fixed ? fixed[1] : Math.ceil(Math.max(...vals) / 5) * 5 + 5;
  if (compact && vals.length) { lo = Math.min(0, Math.floor(Math.min(...vals) / 10) * 10); hi = Math.max(100, Math.ceil(Math.max(...vals) / 10) * 10); }
  if (!vals.length) { lo = 0; hi = 10; }
  const y = v => top + (hi - v) / (hi - lo || 1) * (bottom - top);
  g.fillStyle = '#fff'; g.fillRect(0, 0, w, hh);
  P.forEach((p, i) => { const H = wall(p.start).H; if (H >= 18 || H < 6) { g.fillStyle = '#e8e8e8'; g.fillRect(x(i) - (w - left - right) / Math.max(n - 1, 1) / 2, top, (w - left - right) / Math.max(n - 1, 1), bottom - top); } });
  g.strokeStyle = '#c8c8c8'; g.lineWidth = 1; g.font = '10px Arial'; g.fillStyle = '#333';
  const step = (hi - lo) / 5;
  for (let v = lo; v <= hi + 0.01; v += step) { g.beginPath(); g.moveTo(left, y(v)); g.lineTo(w - right, y(v)); g.stroke(); g.textAlign = 'right'; g.fillText(Math.round(v), left - 4, y(v) + 3); if (!compact) { g.textAlign = 'left'; g.fillText(Math.round(v), w - right + 4, y(v) + 3); } }
  P.forEach((p, i) => {
    const t = wall(p.start);
    if (t.H % (compact ? 12 : 3) === 0) { g.strokeStyle = '#d8d8d8'; g.beginPath(); g.moveTo(x(i), top); g.lineTo(x(i), bottom); g.stroke(); g.fillStyle = '#333'; g.textAlign = 'center'; g.fillText(clock(t).replace(' ', ''), x(i), hh - 8); }
    if (t.H === 0 || i === 0) { g.fillStyle = '#000'; g.textAlign = 'left'; g.font = 'bold 10px Arial'; g.fillText(shortDay(p.start), x(i) + 3, top - 5); g.font = '10px Arial'; }
  });
  g.strokeStyle = '#000'; g.strokeRect(left, top, w - left - right, bottom - top);
  for (const [k, color] of list) {
    g.strokeStyle = color; g.fillStyle = color; g.lineWidth = 1.6; g.beginPath(); let on = false;
    P.forEach((p, i) => { const v = p[k]; if (typeof v !== 'number') { on = false; return; } on ? g.lineTo(x(i), y(v)) : g.moveTo(x(i), y(v)); on = true; }); g.stroke();
    P.forEach((p, i) => { const v = p[k]; if (typeof v !== 'number') return; g.beginPath(); g.arc(x(i), y(v), 1.8, 0, 2 * Math.PI); g.fill();
      if (!compact && i % 3 === 1) { g.font = '10px Arial'; g.textAlign = 'center'; g.fillText(Math.round(v * 10) / 10, x(i), y(v) - 5); } });
  }
}

export async function tabularPage(ctx) {
  const {place, label} = await placeOf(ctx), provider = providerFrom(ctx), f = await forecastOf(place, provider, ctx.shell.settings.units), pid = place.place_id;
  const q = provider === 'gustline' ? '' : '?provider=' + provider;
  if (f.error) return {title: 'Tabular Forecast', main: h('div', {class: 'page product'}, productHead(place, label, f, 'Tabular Forecast'), failure('No forecast', f.error), moreBox(pid, q))};
  const w = windowOf(ctx, f), u = f.u;
  const rows = [['temp', 'Temperature (' + u.T + ')', p => round(p[u.temp]), 'c-temp'], ['dew', 'Dewpoint (' + u.T + ')', p => round(p[u.dew]), 'c-dew'],
    ['feels', 'Feels like (' + u.T + ')', p => round(p[u.feels]), 'c-feels'], ['wind', 'Surface Wind (' + u.W + ')', p => round(p[u.wind]), 'c-wind'],
    ['wind', 'Wind Dir', p => compass(p.wind_dir_deg), 'c-dir'], ['gust', 'Gust', p => round(p[u.gust]), 'c-gust'], ['cloud', 'Sky Cover (%)', p => p.cloud_pct, 'c-sky'],
    ['pop', 'Precipitation Potential (%)', p => p.precip_prob_pct, 'c-pop'], ['rh', 'Relative Humidity (%)', p => p.humidity_pct, 'c-rh'],
    ['thunder', 'Thunder (%)', p => p.thunder_prob_pct, 'c-thunder'], ['qpf', 'Precipitation (' + u.P + ')', p => p[u.precip], 'c-qpf']].filter(r => w.shown.has(r[0]));
  const tables = [];
  for (let k = 0; k < w.slice.length; k += 24) {
    const P = w.slice.slice(k, k + 24);
    tables.push(h('table', {class: 'tabular'}, h('tbody', {},
      h('tr', {class: 'element date-row'}, h('th', {}, 'Date'), P.map((p, i) => h('td', {}, i === 0 || wall(p.start).H === 0 ? `${String(wall(p.start).mo).padStart(2, '0')}/${String(wall(p.start).d).padStart(2, '0')}` : ''))),
      h('tr', {class: 'element hour-row'}, h('th', {}, `Hour (${zoneAbbr(P[0].start, place.time_zone)})`), P.map(p => h('td', {class: 'hour'}, String(wall(p.start).H).padStart(2, '0')))),
      rows.map(([, name, get, cls]) => h('tr', {class: 'element ' + cls}, h('th', {}, name), P.map(p => h('td', {}, show(get(p)))))))));
  }
  return {title: 'Tabular Forecast', main: h('div', {class: 'page product'}, productHead(place, label, f, 'Tabular Forecast'),
    elementForm(ctx, `/forecast/${pid}/tabular`, f, w.slice[0] && w.slice[0].start, w.shown, provider), pageNav(ctx, f, w, `/forecast/${pid}/tabular`),
    h('div', {class: 'tables'}, tables), moreBox(pid, q))};
}

// ---- Forecast discussion with its versions (forecast.weather.gov product.php) ----
export async function discussionPage(ctx) {
  const {place, label} = await placeOf(ctx), provider = providerFrom(ctx), pid = place.place_id;
  const hist = await attempt('gustline.forecast.history', {place_id: pid, kind: 'weather', provider});
  const list = hist.error ? [] : hist.issuances, n = Math.min(Math.max(1, +(ctx.query.get('version') || 1) || 1), Math.max(1, list.length));
  const chosen = list[n - 1], q = v => { const p = new URLSearchParams(); if (provider !== 'gustline') p.set('provider', provider); if (v > 1) p.set('version', v); const s = p.toString(); return `/forecast/${pid}/discussion${s ? '?' + s : ''}`; };
  const disc = chosen && chosen.products.find(p => p.kind === 'discussion'), outlook = chosen && chosen.products.find(p => p.kind === 'outlook');
  const versions = h('p', {class: 'versions', id: 'versions'}, 'Versions: ', list.slice(0, 40).map((_, i) => [i + 1 === n ? h('b', {}, String(i + 1)) : link(q(i + 1), {title: stamp(list[i].issued_at, place.time_zone)}, String(i + 1)), ' ']),
    list.length > 40 ? h('span', {class: 'small'}, `(the 40 most recent of ${list.length})`) : null);
  const tools = h('p', {class: 'product-tools'}, link('/forecast/' + pid + (provider === 'gustline' ? '' : '?provider=' + provider), {}, 'Forecast'), ' | ',
    n === 1 ? h('b', {}, 'Current Version') : link(q(1), {}, 'Current Version'), ' | ', n < list.length ? link(q(n + 1), {}, 'Previous Version') : h('span', {class: 'muted'}, 'Previous Version'), ' | ',
    Object.keys(PROVIDERS).filter(k => k !== provider).map(k => link(`/forecast/${pid}/discussion${k === 'gustline' ? '' : '?provider=' + k}`, {}, providerName(k) + ' discussion')));
  const body = hist.error ? failure('No discussion', hist.error) : !chosen ? h('p', {class: 'notice'}, 'No forecast has been issued for this place yet.')
    : h('pre', {class: 'product-text'}, [`Area Forecast Discussion\n${providerName(provider)}\n${afdTime(chosen.issued_at, place.time_zone)}\n\n`,
      disc ? disc.text : 'No discussion was issued with this forecast.', outlook ? '\n\n.OUTLOOK...\n' + outlook.text : '',
      `\n\nThis forecast is valid ${stamp(chosen.valid_from, place.time_zone)} to ${stamp(chosen.valid_to, place.time_zone)}${chosen.status === 'current' ? '' : ' and has been replaced by a newer one'}.\n\n$$`].join(''));
  return {title: 'Forecast Discussion', main: h('div', {class: 'page product discussion'}, h('h1', {class: 'page-title'}, 'Forecast Discussion'),
    h('p', {class: 'issued-by'}, `Issued by ${providerName(provider)} for ${label}`), tools, versions, h('hr'), h('div', {class: 'product-box'}, body))};
}

// "302 PM PDT Fri Oct 9 2026", the time line of a weather.gov text product.
function afdTime(iso, tz) {
  const w = wall(iso);
  return `${(w.H + 11) % 12 + 1}${String(w.M).padStart(2, '0')} ${w.H < 12 ? 'AM' : 'PM'} ${zoneAbbr(iso, tz)} ${w.weekday.slice(0, 3)} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][w.mo - 1]} ${w.d} ${w.y}`;
}

// ---- Observation history (forecast.weather.gov/data/obhistory) ----
export async function observationsPage(ctx) {
  const {place, label} = await placeOf(ctx), pid = place.place_id, u = unitsOf(ctx.shell.settings.units);
  const asOf = (await placeNow(place.place_id)), thisMonth = asOf.slice(0, 7);
  const month = /^\d{4}-\d{2}$/.test(ctx.query.get('month') || '') && ctx.query.get('month') <= thisMonth && ctx.query.get('month') >= '2025-01' ? ctx.query.get('month') : thisMonth;
  const from = localMidnight(month + '-01', asOf), endMonth = addMonths(month, 1);
  const to = month === thisMonth ? asOf : shift(localMidnight(endMonth + '-01', asOf), -1 / 60);
  const r = place.station_id ? await attempt('gustline.observations.get', {place_id: pid, from, to}) : {error: {message: 'This place has no observing station.'}};
  const rows = r.error ? [] : [...r.observations].reverse();
  const months = []; for (let m = '2025-01'; m <= thisMonth; m = addMonths(m, 1)) months.push(m);
  const navForm = h('form', {class: 'month-form', action: '/obhistory/' + pid, 'data-get': 'true', 'data-autosubmit': 'true'},
    month > '2025-01' ? link(`/obhistory/${pid}?month=${addMonths(month, -1)}`, {class: 'btn'}, '< Previous month') : h('button', {type: 'button', class: 'btn', disabled: true}, '< Previous month'),
    h('label', {}, ' Month: ', h('select', {name: 'month'}, months.reverse().map(m => h('option', {value: m, selected: m === month ? true : null}, monthName(m))))), ' ',
    month < thisMonth ? link(`/obhistory/${pid}?month=${addMonths(month, 1)}`, {class: 'btn'}, 'Next month >') : h('button', {type: 'button', class: 'btn', disabled: true}, 'Next month >'));
  const temps = rows.map(o => round(o[u.temp])).filter(v => typeof v === 'number');
  // The zone abbreviation of the month itself (PST in January, PDT in July; both in a month the clocks change).
  const abbrs = [...new Set((rows.length ? rows.map(o => o.observed_at) : [from, to]).map(t => zoneAbbr(t, place.time_zone)))], zoneText = abbrs.join('/');
  return {title: `Observation History for ${label}`, main: h('div', {class: 'page obhistory'},
    h('h1', {class: 'page-title'}, r.error ? 'Observation history' : `${r.station.name}`),
    h('p', {class: 'issued-by'}, `Weather observations for ${monthName(month)} · nearest station to ${label} · times are ${zoneText}`),
    navForm, r.error ? failure('No observations', r.error) : h('div', {},
      h('p', {class: 'small'}, rows.length ? `${plural(rows.length, 'observation')}; temperature ${Math.min(...temps)} to ${Math.max(...temps)} ${u.T}.` : 'No observations in this month.'),
      h('div', {class: 'table-scroll'}, h('table', {class: 'obs-table'}, h('thead', {}, h('tr', {}, ['Date', `Time (${zoneText})`, `Wind (${u.W})`, `Vis. (${u.V})`, `Air temp (${u.T})`, `Dwpt (${u.T})`, `Feels like (${u.T})`,
        'Relative humidity', `Precip. (${u.P})`].map(t => h('th', {}, t)))),
      h('tbody', {}, rows.map(o => { const w = wall(o.observed_at); return h('tr', {}, h('td', {}, String(w.d).padStart(2, '0')),
        h('td', {title: o.corrected ? `Corrected; ${plural(o.revisions.length, 'earlier value')}` : null}, `${String(w.H).padStart(2, '0')}:${String(w.M).padStart(2, '0')}${abbrs.length > 1 ? ' ' + zoneAbbr(o.observed_at, place.time_zone) : ''}${o.corrected ? ' *' : ''}`),
        h('td', {}, o[u.wind] == null ? '—' : `${compass(o.wind_dir_deg)} ${round(o[u.wind])}${o[u.gust] != null ? ' G ' + round(o[u.gust]) : ''}`), h('td', {}, show(o[u.vis])),
        h('td', {}, show(round(o[u.temp]))), h('td', {}, show(round(o[u.dew]))), h('td', {}, show(round(o[u.feels]))), h('td', {}, show(o.humidity_pct, '%')), h('td', {}, show(o[u.precip]))); })))),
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
    fc.narrative ? h('p', {}, fc.narrative) : null, h('p', {class: 'small'}, `Issued ${stamp(fc.issued_at, place.time_zone)}.`)), {id: 'air-forecast'});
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
export async function alertsPage(ctx) {
  const {saved} = ctx.shell, placeFilter = ctx.query.get('place') || '', status = ctx.query.get('status') || 'current', event = ctx.query.get('event') || '';
  const places = placeFilter ? [(await read('gustline.places.get', {place_id: placeFilter})).place] : (await Promise.all(saved.map(s => read('gustline.places.get', {place_id: s.place_id})))).map(r => r.place);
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
  return {title: 'Watches, Warnings & Advisories', main: h('div', {class: 'page alerts'}, h('h1', {class: 'page-title'}, 'Watches, Warnings & Advisories'),
    h('p', {class: 'issued-by'}, one ? [`For ${scope}`, one.name !== scope ? ` (${one.name})` : '', ' · ', link('/forecast/' + one.place_id, {}, 'Forecast')] : `For ${plural(places.length, 'saved place')}`),
    filter, event ? h('p', {}, `Only ${eventName(event)} · `, link('/alerts' + (placeFilter ? '?place=' + placeFilter : ''), {}, 'show every event')) : null, h('hr'),
    !places.length ? h('p', {}, 'Save a place to see its alerts. ', link('/places', {}, 'Find a place'))
      : shown.length ? h('ul', {class: 'alert-list'}, shown.map(a => h('li', {class: 'alert-row'}, h('i', {class: 'swatch', style: `background:${EVENT_COLORS[a.version.event] || '#888'}`}),
        h('div', {}, link('/alerts/' + a.alert_id, {class: 'alert-name'}, eventName(a.version.event)), h('span', {class: 'alert-status status-' + a.status}, STATUS[a.status]),
          h('p', {}, a.version.headline),
          h('p', {class: 'small'}, `Issued ${stamp(a.version.issued_at, tz(a))} by ${a.version.issuer} · ${a.version.onset ? 'from ' + stamp(a.version.onset, tz(a)) + ' ' : ''}until ${stamp(a.version.expires, tz(a))}${a.latest_version > 1 ? ' · ' + plural(a.latest_version, 'version') : ''}`),
          one ? null : h('p', {class: 'small'}, 'Affects ', a.places.map((p, i) => [i ? ', ' : '', link('/forecast/' + p.place_id, {}, nameOf(p))]))))))
      : h('p', {class: 'none'}, status === 'current' ? `No Active Hazardous Weather Conditions for ${scope}.` : 'No alerts match.'),
    places.length && status === 'current' && pastCount ? link(`/alerts?${placeFilter ? 'place=' + placeFilter + '&' : ''}status=past`, {class: 'small-link'}, `${plural(pastCount, 'past or cancelled alert')} for ${scope}`) : null)};
}

export async function alertPage(ctx) {
  const id = ctx.params[0], v = +(ctx.query.get('version') || 0) || undefined;
  const r = await read('gustline.alerts.get', v ? {alert_id: id, version: v} : {alert_id: id}), a = r.alert, ver = a.version;
  const places = (await read('gustline.places.search', {query: ''})).places, areas = ver.areas || {};
  const covers = p => (areas.zone_ids || []).includes(p.zone_id) || (p.air_area_id && (areas.air_area_ids || []).includes(p.air_area_id)) || (areas.place_ids || []).includes(p.place_id);
  const inside = places.filter(covers), tz = (inside[0] || ctx.shell.saved[0] && places.find(p => p.place_id === ctx.shell.saved[0].place_id) || {}).time_zone || ctx.shell.settings.time_zone;
  const near = places.filter(p => inside.some(i => Math.abs(i.latitude - p.latitude) < 1.5 && Math.abs(i.longitude - p.longitude) < 2));
  const text = [eventName(ver.event).toUpperCase(), ver.issuer, `Issued ${stamp(ver.issued_at, tz)}`, '', ver.headline.toUpperCase(), '',
    `* WHAT...${ver.headline}.`, '', `* WHERE...${inside.map(p => p.name).join(', ') || 'No Gustline place'}.`, '',
    `* WHEN...${ver.msg_type === 'cancel' ? 'Cancelled' : `From ${stamp(ver.onset, tz)} until ${stamp(ver.expires, tz)}`}.`, '',
    `* SEVERITY...${titleCase(ver.severity)}. URGENCY...${titleCase(ver.urgency)}. CERTAINTY...${titleCase(ver.certainty)}.`, '',
    ...(ver.instruction ? ['PRECAUTIONARY/PREPAREDNESS ACTIONS...', '', ver.instruction, ''] : []), a.informational ? 'This notice is informational.\n' : '', '$$'].join('\n');
  const vlink = n => link(`/alerts/${id}${n === a.latest_version ? '' : '?version=' + n}`, {}, String(n));
  return {title: eventName(ver.event), main: h('div', {class: 'page product alert'}, h('h1', {class: 'page-title'}, eventName(ver.event)),
    h('p', {class: 'issued-by'}, `Issued by ${ver.issuer}`),
    h('p', {class: 'product-tools'}, link('/alerts', {}, 'Watches & Warnings'), ' | ', h('span', {class: 'alert-status status-' + a.status}, STATUS[a.status]), ' | ',
      'Versions: ', a.chain.map(c => [c.version === ver.version ? h('b', {}, String(c.version)) : vlink(c.version), ' ']), a.chain.length > 1 ? `(${a.chain.map(c => words(c.msg_type)).join(' → ')})` : ''),
    h('hr'), h('div', {class: 'row'}, h('div', {class: 'col-8'}, h('div', {class: 'product-box'}, h('pre', {class: 'product-text'}, text)),
      panel('Version History', h('table', {class: 'versions-table'}, h('thead', {}, h('tr', {}, ['Version', 'Message', 'Issued', 'In effect', 'Headline'].map(t => h('th', {}, t)))),
        h('tbody', {}, a.chain.map(c => h('tr', {class: c.version === ver.version ? 'selected' : null}, h('td', {}, vlink(c.version)), h('td', {}, titleCase(c.msg_type)), h('td', {}, stamp(c.issued_at, tz)),
          h('td', {}, `${stamp(c.onset, tz)} – ${stamp(c.expires, tz)}`), h('td', {}, c.headline))))))),
    h('div', {class: 'col-4'}, panel('Area', h('div', {}, placeMap(near, {covered: new Map(inside.map(p => [p.place_id, EVENT_COLORS[ver.event] || '#c00'])), go: ctx.go, height: 300, cls: 'map small-map',
      label: `Area covered: ${inside.map(p => p.name).join(', ') || 'none of the known places'}.`}), h('p', {class: 'small'}, `Covers ${inside.map(p => p.name).join(', ') || 'no known place'}. Click a place for its forecast.`))))))};
}
