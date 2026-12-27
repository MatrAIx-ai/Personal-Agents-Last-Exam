// Site pages modelled on weather.gov: the home page (local forecast search, Customize box with the saved places,
// the national hazards map and its legend), the observation history (data/obhistory), the forecast office page
// (www.weather.gov/sto), sunrise and sunset, the watches/warnings text (wwamap/wwatxtget.php), one alert's text,
// the glossary (glossary.php), NOAA Weather Radio's station listing (weather.gov/nwr) and the photo credits.
import {read, attempt, currentVersion} from '/src/bridge.js';
import {h, link, titleCase, plural, wall, stamp, monthName, addMonths, addDays, shift, localMidnight, zoneAbbr, clock, unitsOf, round, panel, failure,
  wxWords, skyWords, convertRecord, pageUnits, eventName, productTime, windWords, errorBox, showError, canvas, skyPicture, skyKind, show} from '/src/ui.js';
import {officeOf, alertsOf, searchBox, chillAndHeat, termId, pointOf, periodsOf, observedSky, drawSeries} from '/src/forecast.js';
import {hazardsMap, regionMap, zoneMiniMap} from '/src/maps.js';

const utcStamp = iso => { const d = new Date(iso), p = n => String(n).padStart(2, '0'); return `${p(d.getUTCMonth() + 1)}/${p(d.getUTCDate())}/${String(d.getUTCFullYear()).slice(2)} at ${p(d.getUTCHours())}:${p(d.getUTCMinutes())} UTC`; };
// A hazards legend: each product's colour and name, the name linking to the products of that name for your locations.
function legendList(legend, hrefOf, swatchRight = false) {
  return h('ul', {class: 'wwa-legend' + (swatchRight ? ' swatch-right' : '')}, legend.map(l => h('li', {}, swatchRight ? null : h('i', {class: 'swatch-box', 'data-color': l.color}),
    link(hrefOf(l.name), {}, l.name), swatchRight ? h('i', {class: 'swatch-box', 'data-color': l.color}) : null)));
}
// Swatch colours come from the App's reads; the Host's policy forbids style attributes, so they are set through the CSSOM.
function paintSwatches(root) { for (const i of root.querySelectorAll('[data-color]')) i.style.backgroundColor = i.dataset.color; }

// The headline of the www.weather.gov pages: the hazards in effect for the account's locations, and how many areas
// across the lower 48 states have one.
function hazardsHeadline(hz) {
  const names = new Set(hz.areas.map(a => a.name)), legend = hz.legend.filter(l => names.has(l.name)), mine = hz.areas.filter(a => a.from === 'account');
  return h('div', {class: 'headline'}, legend.length
    ? [h('h1', {}, mine.length ? `${[...new Set(mine.map(a => a.name))].join(', ')} in effect for your locations` : `${legend[0].name} and ${plural(legend.length - 1, 'other hazard')} in effect across the lower 48 states`),
      h('p', {}, `Watches, warnings and advisories of ${plural(legend.length, 'kind')} are in effect in ${plural(legend.reduce((n, l) => n + l.areas, 0), 'area')} across the lower 48 states${mine.length ? '' : '; none for your locations'}. `,
        link('/alerts', {}, 'Active alerts for your locations >'))]
    : [h('h1', {}, 'No watches, warnings or advisories in effect'), h('p', {}, link('/alerts', {}, 'Active alerts for your locations >'))]);
}

// ---- Home (www.weather.gov) ----
export async function home(ctx) {
  const [shell, hz] = await Promise.all([ctx.shell(), read('gustline.hazards.map')]);
  const version = currentVersion(), drawn = hz.areas, names = new Set(drawn.map(a => a.name));
  const legend = hz.legend.filter(l => names.has(l.name)), mine = drawn.filter(a => a.from === 'account');
  const headline = hazardsHeadline(hz);
  const created = 'Created: ' + utcStamp(hz.snapshot_at || hz.as_of);
  const map = hazardsMap({areas: drawn, created, onPick: () => ctx.go('/alerts'),
    label: `Map of watches, warnings and advisories in the lower 48 states. ${legend.map(l => `${l.name}: ${plural(l.areas, 'area')}`).join('; ') || 'None in effect.'}`});
  const note = !hz.snapshot_at ? 'No national snapshot was taken within 12 hours of Gustline’s time; the map shows only your own alerts.'
    : hz.snapshot_at !== hz.as_of ? `The map shows the national snapshot of ${stamp(hz.snapshot_at, shell.settings.time_zone)} with your own alerts as of ${stamp(hz.as_of, shell.settings.time_zone)}.` : null;
  const main = h('div', {class: 'page home'},
    h('div', {class: 'row top-row www-top'}, h('div', {class: 'www-side'}, searchBox(ctx, {example: shell.saved[0] ? shell.saved[0].place_name.replace(/ ([A-Z]{2})$/, ', $1') : 'Davis, CA'})), h('div', {class: 'col-main'}, headline)),
    h('div', {class: 'row home-body'},
      h('aside', {class: 'www-side'}, customizeBox(ctx, shell, version)),
      h('div', {class: 'col-main'},
        h('ul', {class: 'tab-links'}, h('li', {}, link('/alerts', {}, 'Active Alerts'))),
        h('figure', {class: 'hazard-map'}, map, h('figcaption', {}, h('span', {}, 'Click on the map above for detailed alerts'), note ? h('span', {class: 'small map-note'}, note) : null)),
        legendList(legend, name => '/alerts?event=' + encodeURIComponent(name)))));
  paintSwatches(main);
  return {title: 'Gustline', wideBar: true, www: true, main};
}

// weather.gov's "Customize Your Weather.gov" box: type a "City, ST", give it a label and save it; the saved
// locations are listed with their labels, each linking to its forecast, and can be removed.
function customizeBox(ctx, shell, version) {
  const err = errorBox(), choices = h('div', {class: 'myfcst-choices', hidden: true});
  const where = h('input', {type: 'text', id: 'myfcst-location', name: 'location', placeholder: 'City, ST', autocomplete: 'off'});
  const label = h('input', {type: 'text', id: 'myfcst-label', name: 'label', placeholder: 'Home, Work, Kids’ school…', maxlength: 60, autocomplete: 'off'});
  const save = async (place, labelText, control) => {
    choices.hidden = true;
    await ctx.perform('gustline.saved_places.add', {place_id: place.place_id, label: labelText}, {version, error: err, control, done: `Saved “${labelText}” (${place.name}).`});
  };
  const form = h('form', {class: 'myfcst-form', onsubmit: async e => {
    e.preventDefault();
    err.hidden = true;
    const text = label.value.replace(/\s+/g, ' ').trim(), q = where.value.replace(/,/g, ' ').replace(/\s+/g, ' ').trim();
    if (!q) { showError(err, {message: 'Enter a city and state, such as “Davis, CA”.', code: 'input'}); where.focus(); return; }
    if (!/[\p{L}\p{N}]/u.test(text)) { showError(err, {message: 'Give the location a label with at least one letter or number.', code: 'input'}); label.focus(); return; }
    const app = document.querySelector('#app');
    app.setAttribute('aria-busy', 'true');
    const found = (await read('gustline.places.search', {query: q})).places;
    app.setAttribute('aria-busy', 'false');
    if (!found.length) { showError(err, {message: 'Sorry, the location you searched for was not found. Please try another search.', code: 'not_found'}); return; }
    if (found.length === 1) return save(found[0], text, e.submitter);
    choices.hidden = false;
    choices.replaceChildren(h('p', {}, 'Multiple locations were found. Please select one of the following:'),
      h('ul', {}, found.map(p => h('li', {}, h('button', {type: 'button', class: 'link-button', onclick: ev => save(p, text, ev.currentTarget)}, p.name), h('small', {}, ` ${p.latitude.toFixed(2)}°N ${Math.abs(p.longitude).toFixed(2)}°W`)))));
  }},
    where, h('label', {for: 'myfcst-location', class: 'myfcst-help'}, 'Enter Your City, ST'), label, h('label', {for: 'myfcst-label', class: 'myfcst-help'}, 'Label for this location'),
    h('div', {class: 'myfcst-footer'}, h('button', {type: 'submit', class: 'btn'}, 'Save Location')), err, choices);
  const list = shell.saved.length ? h('ul', {class: 'myfcst-list'}, shell.saved.map(s => {
    const rowErr = errorBox();
    return h('li', {'data-saved-place': s.saved_place_id}, h('div', {class: 'myfcst-row'}, link('/forecast/' + s.place_id, {class: 'myfcst-label'}, s.label),
      h('button', {type: 'button', class: 'btn btn-small', 'aria-label': `Remove ${s.label}`, onclick: async ev => {
        const control = ev.currentTarget;
        if (!await ctx.confirm({title: `Remove “${s.label}”?`, body: `${s.label} (${s.place_name}) will no longer be listed in your locations.`, confirm: 'Remove', danger: true})) return;
        await ctx.perform('gustline.saved_places.remove', {saved_place_id: s.saved_place_id}, {version: 'fresh', error: rowErr, control, done: `Removed “${s.label}”.`});
      }}, 'Remove')), h('small', {class: 'myfcst-place'}, s.place_name, s.saved_place_id === shell.settings.default_saved_place_id ? ' · default' : ''), rowErr);
  })) : h('p', {class: 'small'}, 'No saved locations yet.');
  return h('div', {class: 'myfcst', id: 'customize'}, h('h2', {}, 'Customize Your Gustline'), form, h('h3', {}, 'Your Locations'), list);
}

// ---- Observation history (data/obhistory/KSAC.html): the past three days, or a month (?month=YYYY-MM) ----
export async function observationsPage(ctx) {
  const pid = ctx.params[0];
  // The first read finds the station and the run's time; the second reads every report up to now, which gives both
  // the months that have records (for the month menu) and the rows shown.
  const probe = await read('gustline.observations.get', {place_id: pid, from: '2000-01-01T00:00:00Z', to: '2000-01-01T00:00:00Z'});
  const asOf = probe.as_of, all = await read('gustline.observations.get', {place_id: pid, from: '2020-01-01T00:00:00Z', to: asOf});
  const tz = probe.place.time_zone, units = pageUnits(ctx, all.units), u = unitsOf(units);
  const months = [...new Set(all.observations.map(o => o.observed_at.slice(0, 7)))].sort();
  const month = months.includes(ctx.query.get('month')) ? ctx.query.get('month') : null;
  const picked = month ? all.observations.filter(o => o.observed_at.startsWith(month)) : all.observations.filter(o => Date.parse(o.observed_at) > Date.parse(shift(asOf, -72)));
  const rows = picked.slice().reverse().map(o => convertRecord(o, all.units, units));
  const withQuery = extra => { const p = new URLSearchParams(ctx.query); for (const [k, v] of Object.entries(extra)) if (v == null) p.delete(k); else p.set(k, v); const s = p.toString(); return `/obhistory/${pid}${s ? '?' + s : ''}`; };
  const i = month ? months.indexOf(month) : months.length;
  const navForm = h('form', {class: 'month-form', action: '/obhistory/' + pid, 'data-get': 'true', 'data-autosubmit': 'true'},
    i > 0 ? link(withQuery({month: months[i - 1]}), {class: 'btn'}, '< Previous month') : null,
    h('label', {}, 'Show: ', h('select', {name: 'month'}, h('option', {value: ''}, 'Past three days'), months.slice().reverse().map(m => h('option', {value: m, selected: m === month ? true : null}, monthName(m))))),
    ctx.query.get('unit') ? h('input', {type: 'hidden', name: 'unit', value: ctx.query.get('unit')}) : null,
    month && i < months.length - 1 ? link(withQuery({month: months[i + 1]}), {class: 'btn'}, 'Next month >') : null);
  const abbrs = [...new Set((rows.length ? rows.map(o => o.observed_at) : [asOf]).map(t => zoneAbbr(t, tz)))], zoneText = abbrs.join('/').toLowerCase();
  const num = (v, digits = 0) => (typeof v === 'number' ? (digits ? v.toFixed(digits) : String(Math.round(v))) : '');
  // Temperatures to the tenth where the report gives one (53.1), whole degrees otherwise, as weather.gov prints them.
  const tenth = v => (typeof v === 'number' ? String(Math.round(v * 10) / 10) : '');
  const P = k => (u.us ? k + '_in' : k + '_mm'), pUnit = u.us ? 'in' : 'mm';
  // The altimeter as reported (30.3, not 30.30); precipitation is blank when there was none, as weather.gov prints them.
  const rain = v => (typeof v === 'number' && v > 0 ? v.toFixed(u.us ? 2 : 1) : '');
  const th = (text, attrs = {}) => h('th', attrs, text);
  const top = () => [th('Date', {rowspan: 3}), th(`Time (${zoneText})`, {rowspan: 3}), th(`Wind (${u.W})`, {rowspan: 3}), th(`Vis. (${u.V}.)`, {rowspan: 3}), th('Weather', {rowspan: 3}), th('Sky Cond.', {rowspan: 3})];
  const head = h('thead', {}, h('tr', {}, top(), th(`Temperature (º${u.T.slice(1)})`, {colspan: 4}), th('Relative Humidity', {rowspan: 3}), th(`Wind Chill (${u.T})`, {rowspan: 3}),
    th(`Heat Index (${u.T})`, {rowspan: 3}), th('Pressure', {colspan: 2, rowspan: 2}), th(`Precipitation (${pUnit})`, {colspan: 3, rowspan: 2})),
  h('tr', {}, th('Air', {rowspan: 2}), th('Dwpt', {rowspan: 2}), th('6 hour', {colspan: 2})),
  h('tr', {}, th('Max.'), th('Min.'), th('altimeter (in)'), th('sea level (mb)'), th('1 hr'), th('3 hr'), th('6 hr')));
  // The header rows again at the foot of the table, in reverse order, as weather.gov repeats them.
  const foot = h('tfoot', {}, h('tr', {}, top(), th('Air', {rowspan: 2}), th('Dwpt', {rowspan: 2}), th('Max.'), th('Min.'), th('Relative Humidity', {rowspan: 3}), th(`Wind Chill (${u.T})`, {rowspan: 3}),
    th(`Heat Index (${u.T})`, {rowspan: 3}), th('altimeter (in)', {rowspan: 2}), th('sea level (mb)', {rowspan: 2}), th('1 hr', {rowspan: 2}), th('3 hr', {rowspan: 2}), th('6 hr', {rowspan: 2})),
  h('tr', {}, th('6 hour', {colspan: 2})),
  h('tr', {}, th(`Temperature (º${u.T.slice(1)})`, {colspan: 4}), th('Pressure', {colspan: 2}), th(`Precipitation (${pUnit})`, {colspan: 3})));
  const body = h('tbody', {}, rows.map((o, n) => {
    const w = wall(o.observed_at), ch = chillAndHeat(o, u);
    return h('tr', {class: n % 2 ? 'even' : 'odd'}, h('td', {}, String(w.d).padStart(2, '0')),
      h('td', {class: 'time', title: o.corrected ? `Corrected; ${plural(o.revisions.length, 'earlier value')}` : null}, `${String(w.H).padStart(2, '0')}:${String(w.M).padStart(2, '0')}${abbrs.length > 1 ? ' ' + zoneAbbr(o.observed_at, tz) : ''}${o.corrected ? ' *' : ''}`),
      h('td', {}, windWords(o.wind_dir_deg, o[u.wind], o[u.gust])), h('td', {}, num(o[u.vis], 2)), h('td', {class: 'wx'}, wxWords(o.weather) || skyWords(o.sky, false)), h('td', {}, String(o.sky || '').replace(/\bVV (\d)/g, 'VV$1')),
      h('td', {}, tenth(o[u.temp])), h('td', {}, num(o[u.dew])), h('td', {}, tenth(o[u.us ? 'max_temp_6h_f' : 'max_temp_6h_c'])), h('td', {}, tenth(o[u.us ? 'min_temp_6h_f' : 'min_temp_6h_c'])),
      h('td', {}, typeof o.humidity_pct === 'number' ? Math.round(o.humidity_pct) + '%' : ''), h('td', {}, ch.chill == null ? '' : String(ch.chill)), h('td', {}, ch.heat == null ? '' : String(ch.heat)),
      h('td', {}, typeof o.altimeter_inhg === 'number' ? String(+o.altimeter_inhg.toFixed(2)) : ''), h('td', {}, num(o.sea_level_hpa, 1)),
      h('td', {}, rain(o[u.precip])), h('td', {}, rain(o[P('precip_3h')])), h('td', {}, rain(o[P('precip_6h')])));
  }));
  const station = all.station;
  return {title: `Observation History for ${station.name}`, place: {place_id: pid, name: probe.place.name}, main: h('div', {class: 'page obhistory'},
    h('p', {class: 'header-label'}, month ? `Weather observations for ${monthName(month)} for` : 'Weather observations for the past three days for'),
    h('h1', {class: 'station-name'}, station.name),
    navForm,
    h('div', {class: 'table-scroll'}, h('table', {class: 'obs-table'}, h('caption', {class: 'unit-switch'}, u.us ? ['Imperial (', link(withQuery({unit: 'si'}), {}, 'Metric'), ')'] : ['Metric (', link(withQuery({unit: 'us'}), {}, 'Imperial'), ')']),
      head, body, foot)),
    rows.length ? null : h('p', {class: 'notice'}, 'No observations in this period.'),
    rows.some(o => o.corrected) ? h('p', {class: 'small'}, '* corrected by the station; earlier values are kept.') : null)};
}

// ---- Forecast office (www.weather.gov/sto): the local forecast search and News Headlines, the Customize box, the
// office's name, menu, the map of its warning area with the hazards in effect (its places named and clickable), the
// Text Product Selector, a grid of thumbnail links to the office's pages and the SAFETY / ADDITIONAL INFO /
// CONTACT US band. ----
// A thumbnail of one of Gustline's own pages (its title bar and lines of text), for tiles with no drawing of their own.
const pagePreview = (title, label) => canvas('tile-canvas', label, (g, w, hh) => {
  g.fillStyle = '#fff'; g.fillRect(0, 0, w, hh); g.fillStyle = '#3c4fc9'; g.fillRect(0, 0, w, 14); g.fillStyle = '#fff'; g.font = 'bold 8px Arial'; g.textAlign = 'left'; g.fillText(title, 4, 10);
  g.fillStyle = '#c8c8c8'; for (let y = 22; y < hh - 6; y += 8) g.fillRect(6, y, (w - 12) * (0.55 + ((y * 37) % 40) / 100), 3);
});
export async function officePage(ctx) {
  const pid = ctx.params[0];
  const [pt, hz, shell, all] = await Promise.all([pointOf(ctx), read('gustline.hazards.map'), ctx.shell(), read('gustline.places.search', {query: ''})]);
  const version = currentVersion(), {pg, f, latest} = pt, office = officeOf(pg), {place, zone} = pg, name = office ? office.name : place.name, tz = place.time_zone;
  const products = f.error ? [] : f.products, u = f.u;
  const PATHS = {discussion: `/forecast/${pid}/discussion`, zone_forecast: `/forecast/${pid}/zone`, fire_weather: `/forecast/${pid}/fire`, marine: '/marine/' + pid};
  const listed = products.filter(p => PATHS[p.kind]);
  const legendBox = h('div', {class: 'office-legend-list'}, h('p', {class: 'small'}, 'Loading…'));
  // The legend lists the products in effect in the office's warning area, known once the map's outlines are loaded.
  const fillLegend = inArea => {
    const legend = [...new Map(inArea.map(a => [a.name, {name: a.name, color: a.color}])).values()];
    legendBox.replaceChildren(legend.length ? legendList(legend, n => `/alerts?place=${pid}&event=${encodeURIComponent(n)}`, true) : h('p', {class: 'small'}, 'None in effect.'));
    paintSwatches(legendBox);
  };
  // Thumbnail links to the office's pages, each drawn from this page's reads or as a picture of the page.
  const periods = f.error ? [] : periodsOf(f), first = periods[0], sky = observedSky(latest), hours = f.error ? [] : f.hourly.slice(0, 24);
  const tile = (title, href, picture) => h('div', {class: 'tile'}, link(href, {class: 'tile-pic', 'aria-label': title}, picture), link(href, {class: 'tile-title'}, title));
  const miniTable = canvas('tile-canvas', `First forecast hours: ${hours.slice(0, 6).map(p => `${wall(p.start).H}h ${show(round(p[u.temp]), u.T)}`).join(', ')}.`, (g, cw, chh) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, cw, chh); g.font = '8px Arial';
    const n = Math.min(8, hours.length), cwid = (cw - 30) / Math.max(1, n), rows = [['Hr', p => String(wall(p.start).H).padStart(2, '0'), '#000'], ['T', p => show(round(p[u.temp])), '#e00'], ['Dew', p => show(round(p[u.dew])), '#080'],
      ['Wind', p => show(round(p[u.wind])), '#a0a'], ['Sky', p => show(p.cloud_pct), '#00f'], ['PoP', p => show(p.precip_prob_pct), '#8b4513'], ['RH', p => show(p.humidity_pct), '#063']];
    rows.forEach(([lab, get, col], r) => { g.fillStyle = col; g.textAlign = 'left'; g.fillText(lab, 2, 12 + r * 13); g.textAlign = 'center'; hours.slice(0, n).forEach((p, i) => g.fillText(get(p), 30 + cwid * i + cwid / 2, 12 + r * 13)); });
  });
  const tiles = h('div', {class: 'office-tiles'},
    hours.length ? tile('Hourly Weather Forecast', `/forecast/${pid}/graph`, canvas('tile-canvas', `Temperature and chance of precipitation for the next ${hours.length} forecast hours.`, (g, cw, chh) => drawSeries(g, cw, chh, hours, [[u.temp, '#e00000'], ['precip_prob_pct', '#8b4513']], null, {compact: true}))) : null,
    hours.length ? tile('Tabular Forecast', `/forecast/${pid}/tabular`, miniTable) : null,
    first ? tile('7-Day Forecast', '/forecast/' + pid, skyPicture(skyKind(first.short + ' ' + first.text, first.night), `${first.name}: ${first.short}`)) : null,
    sky && sky.kind ? tile('Current Conditions', '/forecast/' + pid + '#current-conditions', skyPicture(sky.kind, `Current conditions: ${sky.text}`, 1)) : null,
    tile('National Hazards Map', '/', hazardsMap({areas: hz.areas, created: '', onPick: () => ctx.go('/alerts'), label: 'Watches, warnings and advisories across the lower 48 states.'})),
    zone ? tile('Zone Area Forecast', `/forecast/${pid}/zone`, zoneMiniMap({place, zoneUgc: zone.ugc, label: `Forecast zone ${zone.ugc} in its state.`})) : null,
    listed.map(p => tile(p.title || titleCase(p.kind), PATHS[p.kind], pagePreview(p.title || titleCase(p.kind), `${p.title || titleCase(p.kind)} as issued by the office.`))),
    tile('Observation History', '/obhistory/' + pid, pagePreview('Observation History', 'Observation history of the station.')),
    tile('Watches, Warnings & Advisories', '/alerts?place=' + pid, pagePreview('Watches, Warnings & Advisories', 'Products in effect for the place.')),
    tile('Sunrise/Sunset', '/astro/' + pid, pagePreview('Sunrise/Sunset', 'Sunrise, sunset and twilight.')),
    tile('NOAA Weather Radio', '/nwr', pagePreview('NOAA Weather Radio', 'NOAA Weather Radio station listing.')),
    tile('Glossary', '/glossary', pagePreview('Glossary', 'The NWS glossary.')));
  const selector = h('div', {class: 'div-full product-selector'}, h('h2', {}, 'Text Product Selector (Selected product opens in current window)'),
    h('div', {class: 'selector-row'}, h('select', {'aria-label': 'Latest text products', onchange: e => { if (e.target.value) ctx.go(e.target.value); }},
      h('option', {value: ''}, 'Latest Text Products Issued'),
      listed.map(p => h('option', {value: PATHS[p.kind]}, p.title || titleCase(p.kind))),
      h('option', {value: '/alerts?place=' + pid}, 'Watches, Warnings & Advisories'))));
  const headlines = [h('h2', {class: 'news-title'}, 'News Headlines'), pt.alerts.length ? h('ul', {class: 'news-list'}, pt.alerts.map(a => h('li', {}, link('/alerts/' + a.alert_id, {}, `${eventName(a.event)} ${a.status === 'upcoming' ? 'from ' + stamp(a.onset, tz) + ' ' : ''}until ${stamp(a.expires, tz)}`))))
    : h('p', {class: 'small'}, 'No watches, warnings or advisories in effect for ' + place.name + '.')];
  // The office menu, title case with its drop-downs, as weather.gov's (only the pages Gustline has).
  const dd = (label, items) => h('li', {class: 'office-dd'}, h('button', {type: 'button', class: 'office-dd-toggle', 'aria-haspopup': 'true'}, label), h('ul', {class: 'office-dd-menu'}, items.map(([t, href]) => h('li', {}, link(href, {}, t)))));
  const officeMenu = h('ul', {class: 'office-menu'}, h('li', {}, link('/alerts?place=' + pid, {}, 'Current Hazards')), h('li', {}, link('/forecast/' + pid + '#current-conditions', {}, 'Current Conditions')),
    dd('Forecasts', [['Local Forecast', '/forecast/' + pid], ['Hourly Weather Forecast', `/forecast/${pid}/graph`], ['Tabular Forecast', `/forecast/${pid}/tabular`], ...listed.map(p => [p.title || titleCase(p.kind), PATHS[p.kind]])]),
    dd('Climate and Past Weather', [['Observation History', '/obhistory/' + pid], ['Sunrise/Sunset', '/astro/' + pid]]));
  const snap = new Date(Date.parse(hz.snapshot_at || hz.as_of)), w0 = wall(hz.snapshot_at || hz.as_of);
  const mapStamp = `${w0.weekday.slice(0, 3)}, ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][w0.mo - 1]} ${w0.d}, ${w0.y} at ${(w0.H + 11) % 12 + 1}:${String(w0.M).padStart(2, '0')}:${String(snap.getUTCSeconds()).padStart(2, '0')} ${w0.H < 12 ? 'am' : 'pm'} ${zoneAbbr(hz.snapshot_at || hz.as_of, tz)}`;
  const nearby = all.places;
  const main = h('div', {class: 'page office-page'},
    h('div', {class: 'row top-row www-top'}, h('div', {class: 'www-side'}, searchBox(ctx, {example: place.name.replace(/ ([A-Z]{2})$/, ', $1')})), h('div', {class: 'col-main'}, headlines)),
    h('div', {class: 'row office-body'},
      h('aside', {class: 'www-side'}, customizeBox(ctx, shell, version)),
      h('div', {class: 'office-main'},
        h('div', {class: 'div-full office-head'}, h('div', {}, h('h1', {class: 'page-title'}, `NWS Forecast Office ${name}`), h('p', {class: 'breadcrumb small'}, link('/', {}, 'Gustline'), ' > ', name)),
          h('div', {class: 'office-id'}, h('strong', {}, name), h('small', {}, 'Weather Forecast Office'))),
        h('div', {class: 'div-full office-nav'}, officeMenu),
        h('div', {class: 'office-map-row'}, h('figure', {class: 'office-map'}, h('figcaption', {class: 'map-caption'}, 'Click a location below for detailed forecast.'),
          regionMap({place, office: office ? office.office_id : null, areas: hz.areas, onReady: fillLegend, places: nearby, onPick: p => ctx.go('/forecast/' + p.place_id), label: `Watches, warnings and advisories in the warning area of ${name}, with Gustline's forecast points.`}),
          h('figcaption', {}, `Last Map Update: ${mapStamp}`)),
          h('div', {class: 'office-legend'}, h('p', {}, link('/alerts?place=' + pid, {}, 'Watches, Warnings & Advisories')), legendBox)),
        selector)),
    tiles,
    h('div', {class: 'office-band'}, h('div', {}, h('h2', {}, 'SAFETY'), h('ul', {}, h('li', {}, link('/alerts?place=' + pid, {}, 'Watches, Warnings & Advisories')), h('li', {}, link('/nwr', {}, 'Weather Radio')))),
      h('div', {}, h('h2', {}, 'ADDITIONAL INFO'), h('ul', {}, h('li', {}, link('/glossary', {}, 'Glossary')), h('li', {}, link('/obhistory/' + pid, {}, 'Observations')), h('li', {}, link('/credits', {}, 'Photo Credits')))),
      h('div', {}, h('h2', {}, 'CONTACT US'), h('p', {}, office ? office.full_name : name, office && office.phone ? [h('br'), office.phone] : null))));
  paintSwatches(main);
  return {title: `NWS Forecast Office ${name}`, place, office, marine: pt.marine, wideBar: true, www: true, main};
}

// ---- Sunrise and sunset (FORECAST > Sunrise/Sunset, PAST WEATHER > Astronomical Data) for a date ----
export async function astroPage(ctx) {
  const pid = ctx.params[0], now = (await read('gustline.alerts.list', {place_id: pid, status: 'active'})).as_of;
  const date = /^\d{4}-\d{2}-\d{2}$/.test(ctx.query.get('date') || '') ? ctx.query.get('date') : now.slice(0, 10);
  const r = await attempt('gustline.astro.get', {place_id: pid, date});
  if (r.error) return {title: 'Sunrise/Sunset', place: {place_id: pid}, main: h('div', {class: 'page'}, h('h1', {class: 'page-title'}, 'Sunrise/Sunset'), failure('Not available', r.error))};
  const tz = r.place.time_zone, t = v => (v ? `${clock(wall(v))} ${zoneAbbr(v, tz)}` : '—');
  const len = r.sunrise && r.sunset ? Math.round((Date.parse(r.sunset) - Date.parse(r.sunrise)) / 60000) : null;
  return {title: `Sunrise/Sunset for ${r.place.name}`, place: r.place, main: h('div', {class: 'page astro'},
    h('h1', {class: 'page-title'}, 'Sunrise/Sunset and Twilight'), h('p', {class: 'issued-by'}, r.place.name),
    h('form', {class: 'month-form', action: '/astro/' + pid, 'data-get': 'true'}, link(`/astro/${pid}?date=${addDays(date, -1)}`, {class: 'btn'}, '< Previous day'),
      h('label', {}, 'Date: ', h('input', {type: 'date', name: 'date', value: date})), h('button', {type: 'submit', class: 'btn'}, 'Go'), link(`/astro/${pid}?date=${addDays(date, 1)}`, {class: 'btn'}, 'Next day >')),
    panel(`${wall(date).weekday}, ${monthName(date.slice(0, 7)).replace(' ', ` ${wall(date).d}, `)}`, h('table', {class: 'astro-table'}, h('tbody', {},
      [['Civil Twilight Begins', t(r.civil_dawn)], ['Sunrise', t(r.sunrise)], ['Sunset', t(r.sunset)], ['Civil Twilight Ends', t(r.civil_dusk)],
        ['Length of Day', len == null ? '—' : `${Math.floor(len / 60)} h ${len % 60} min`]].map(([k, v]) => h('tr', {}, h('th', {}, k), h('td', {}, v))))), {id: 'astro'}),
    h('p', {class: 'small'}, 'Times from the NOAA solar equations for the forecast point, in its local time.'))};
}

// ---- Watches, warnings and advisories (wwamap/wwatxtget.php): each product in effect printed as issued ----
// A product as issued when the App has its text; otherwise one built from the version's fields in the same layout.
function alertText(a, ver, tz) {
  if (ver.text) return ver.text;
  const head = ['URGENT - WEATHER MESSAGE', ver.issuer, productTime(ver.issued_at, tz), '', ver.area_desc ? ver.area_desc.replace(/; /g, '-') + '-' : null, productTime(ver.issued_at, tz), '',
    `...${String(ver.headline || eventName(ver.event)).toUpperCase().replace(/^\.+|\.+$/g, '')}...`, ''].filter(x => x !== null);
  const body = ver.description ? [String(ver.description).trim(), ''] : [`* WHAT...${eventName(ver.event)}.`, '', `* WHEN...${ver.msg_type === 'cancel' ? 'Cancelled' : `From ${stamp(ver.onset, tz)} until ${stamp(ver.expires, tz)}`}.`, ''];
  const actions = ver.instruction ? ['PRECAUTIONARY/PREPAREDNESS ACTIONS...', '', ver.instruction, '', '&&', ''] : [];
  return [...head, ...body, ...actions, '$$'].join('\n');
}
const STATUS = {active: 'in effect', upcoming: 'expected', expired: 'expired', cancelled: 'cancelled'};
export async function alertsPage(ctx) {
  const one = ctx.query.get('place'), past = ctx.query.get('past') === '1';
  let places;
  if (one) places = [{place_id: one}];
  else {
    // One read per forecast zone of the saved places (two places in one zone have the same alerts).
    const [saved, found] = await Promise.all([read('gustline.saved_places.list'), read('gustline.places.search', {query: ''})]);
    const all = found.places, byZone = new Map();
    for (const s of saved.saved_places) { const p = all.find(x => x.place_id === s.place_id); if (p && !byZone.has(p.zone_id)) byZone.set(p.zone_id, p); }
    places = [...byZone.values()];
  }
  // In effect or expected: the latest version of each product with its text; past ones: headlines only.
  const args = past ? {status: ['expired', 'cancelled'], detail: 'headlines'} : {status: ['active', 'upcoming'], detail: 'latest'};
  const lists = await Promise.all(places.map(p => alertsOf(p.place_id, args)));
  const byId = new Map(), tzOf = new Map();
  for (const l of lists) for (const a of l.alerts) if (!byId.has(a.alert_id)) { byId.set(a.alert_id, a); tzOf.set(a.alert_id, l.place.time_zone); }
  const alerts = [...byId.values()], q = one ? 'place=' + encodeURIComponent(one) : '';
  // The menus' place: the one asked for, else the first saved one's.
  if (past) return {title: 'Past Watches, Warnings & Advisories', place: one ? {place_id: one} : places[0], main: h('div', {class: 'page wwa'},
    h('h1', {class: 'page-title'}, 'Past Watches, Warnings & Advisories'), h('p', {class: 'product-tools'}, link('/alerts' + (q ? '?' + q : ''), {}, 'Products in effect')),
    alerts.length ? h('ul', {class: 'past-list'}, alerts.map(a => h('li', {}, link('/alerts/' + a.alert_id, {}, eventName(a.version.event)), ` ${STATUS[a.status]}, issued ${stamp(a.version.issued_at, tzOf.get(a.alert_id))}`)))
      : h('p', {class: 'none'}, 'No past products.'))};
  // showsigwx's layout: how many products for which place, then each product's name and its text in a grey box, up to
  // the "$$" that ends the segment. ?event= keeps one product name (the hazards map legend links here).
  const event = ctx.query.get('event'), shown = alerts.filter(a => !event || eventName(a.version.event) === event);
  const names = [...new Set(lists.map(l => l.place.name))].join(', ');
  const segment = text => { const i = text.indexOf('$$'); return i < 0 ? text : text.slice(0, i + 2); };
  const products = shown.map(a => h('section', {class: 'wwa-product'}, h('h3', {class: 'product-name'}, link('/alerts/' + a.alert_id, {}, eventName(a.version.event))),
    h('div', {class: 'product-box'}, h('pre', {class: 'product-text', 'data-alert-id': a.alert_id}, segment(alertText(a, a.version, tzOf.get(a.alert_id)))))));
  return {title: 'Watches, Warnings & Advisories', place: one ? {place_id: one} : places[0], main: h('div', {class: 'page wwa'},
    h('h1', {class: 'page-title'}, 'Watches, Warnings & Advisories'), h('hr'),
    h('p', {class: 'issued-for'}, h('b', {}, `${plural(shown.length, 'product')} issued by NWS for: ${names || 'your locations'}`), event ? [' (', event, ' only; ', link('/alerts' + (q ? '?' + q : ''), {}, 'every product'), ')'] : null), h('hr'),
    products.length ? products : h('p', {class: 'none'}, event ? `There is no ${event} in effect for your locations.` : 'There are no active watches, warnings or advisories.'),
    h('p', {class: 'past-link'}, link('/alerts?' + (q ? q + '&' : '') + 'past=1', {}, 'Past products')))};
}

export async function alertPage(ctx) {
  const id = ctx.params[0], v = +(ctx.query.get('version') || 0) || undefined;
  const r = await read('gustline.alerts.get', v ? {alert_id: id, version: v} : {alert_id: id}), a = r.alert, ver = a.version;
  const tz = (await ctx.shell()).settings.time_zone;
  const vlink = n => link(`/alerts/${id}${n === a.latest_version ? '' : '?version=' + n}`, {}, String(n));
  return {title: eventName(ver.event), main: h('div', {class: 'page wwa alert'},
    h('h1', {class: 'page-title'}, 'Watches, Warnings & Advisories'),
    h('p', {class: 'product-tools'}, link('/alerts', {}, 'All products in effect'), ' | Versions: ', a.chain.map(c => [c.version === ver.version ? h('b', {}, String(c.version)) : vlink(c.version), ' ']),
      a.chain.length > 1 ? h('span', {class: 'small'}, `(${a.chain.map(c => titleCase(c.msg_type)).join(', ')})`) : null),
    h('h3', {}, eventName(ver.event)), h('hr'), h('pre', {class: 'product-text'}, alertText(a, ver, tz)), h('hr'),
    h('p', {class: 'small'}, `Version ${ver.version} of ${a.latest_version} (${titleCase(ver.msg_type)}); this product is ${STATUS[a.status]}.`))};
}

// A glossary definition as weather.gov prints it, from the term's blocks: paragraphs with bold runs and line breaks,
// bulleted lists and tables (the first row the header). Text nodes only; the plain definition when there are no blocks.
const runs = list => list.map(r => { const parts = String(r.text).split('\n').flatMap((x, i) => (i ? [h('br'), x] : [x])); return r.b ? h('b', {}, parts) : parts; });
function definition(t) {
  if (!Array.isArray(t.blocks) || !t.blocks.length) return h('span', {class: 'plain-def'}, t.definition);
  return t.blocks.map(b => (b.text ? h('div', {class: 'def-text'}, runs(b.text))
    : b.list ? h('ul', {class: 'def-list'}, b.list.map(item => h('li', {}, runs(item))))
    : b.table ? h('table', {class: 'def-table'}, h('tbody', {}, b.table.map((row, i) => h('tr', {}, row.map(cell => h(i ? 'td' : 'th', {}, String(cell)))))))
    : null));
}
// ---- Glossary (glossary.php): a bare page, as weather.gov's is: search, browse by letter, the terms of a letter
// or a search with their definitions ----
export async function glossaryPage(ctx) {
  const query = (ctx.query.get('query') || '').trim(), raw = ctx.query.get('letter'), letter = raw ? raw.toUpperCase() : null;
  const r = await read('gustline.glossary.list', query ? {query} : {letter: letter || 'A'});
  const results = query || letter;
  const index = [h('form', {class: 'glossary-search', action: '/glossary', 'data-get': 'true', role: 'search'}, h('label', {for: 'glossary-q'}, 'Search: '), h('input', {type: 'text', id: 'glossary-q', name: 'query', value: query}), ' ', h('button', {type: 'submit'}, 'Search')),
    h('p', {class: 'letters'}, 'Browse by letter: ', r.letters.map(l => [!query && l === letter ? h('b', {}, l) : link('/glossary?letter=' + encodeURIComponent(l), {}, l), ' ']))];
  // As on glossary.php: the results first, then the introduction, the search box and the letters.
  return {title: 'Glossary', bare: 'full', main: h('div', {class: 'glossary'},
    results ? h('p', {}, query ? ['Here are the results for ', h('b', {}, query), ` (${r.total})`] : ['Here are the results for the letter ', h('b', {}, letter.toLowerCase())]) : null,
    results ? (r.terms.length ? h('dl', {class: 'terms'}, r.terms.map(t => h('div', {class: 'term'}, h('dt', {id: termId(t.term)}, t.term), h('dd', {}, definition(t))))) : h('p', {}, 'No terms found.')) : null,
    results && r.total > r.terms.length ? h('p', {}, `The first ${r.terms.length} of ${r.total} terms are shown.`) : null,
    results ? h('br') : [h('h2', {}, 'National Weather Service Glossary'),
      h('p', {}, 'This glossary contains information on more than 3,000 terms, phrases and abbreviations used by the NWS. Many of these terms and abbreviations are used by NWS forecasters to communicate between each other and have been in use for many years.')],
    h('p', {}, 'You can either type in the word you are looking for in the box below or browse by letter.'),
    index)};
}

// ---- NOAA Weather Radio (weather.gov/nwr): the station listing (frequencies and states), a state's transmitters in
// weather.gov's sortable five-column table, and one transmitter with the counties it serves (nwr/sites) ----
const STATE_NAMES = {CA: 'California', IL: 'Illinois', NM: 'New Mexico'};
// A table whose column headers sort its rows (text or numbers), as weather.gov's station table does.
function sortableTable(cls, columns, rows) {
  const body = h('tbody', {}, rows.map(r => r.el));
  const heads = columns.map((c, i) => {
    const b = h('button', {type: 'button', class: 'sort-head', 'aria-label': `Sort by ${c}`}, c, h('span', {class: 'sort-arrow', 'aria-hidden': 'true'}, ' ↕'));
    b.addEventListener('click', () => {
      const down = b.dataset.dir !== 'asc';
      for (const x of heads) { delete x.firstChild.dataset.dir; x.firstChild.lastChild.textContent = ' ↕'; }
      b.dataset.dir = down ? 'asc' : 'desc'; b.lastChild.textContent = down ? ' ▲' : ' ▼';
      const key = r => r.keys[i], num = rows.every(r => !isNaN(parseFloat(key(r))));
      const sorted = [...rows].sort((x, y) => (num ? parseFloat(key(x)) - parseFloat(key(y)) : String(key(x)).localeCompare(String(key(y)))) * (down ? 1 : -1));
      body.replaceChildren(...sorted.map(r => r.el));
    });
    return h('th', {'aria-sort': 'none'}, b);
  });
  return h('table', {class: cls}, h('thead', {}, h('tr', {}, heads)), body);
}
export async function radioPage(ctx) {
  const state = (ctx.query.get('state') || '').toUpperCase(), site = (ctx.query.get('site') || '').toUpperCase();
  const [shell, r, hz] = await Promise.all([ctx.shell(), read('gustline.radio.stations', /^[A-Z]{2}$/.test(state) ? {state} : {}), read('gustline.hazards.map')]);
  const list = r.transmitters, freqs = [...new Set(list.map(t => t.frequency_mhz))].sort(), sname = s => STATE_NAMES[s] || s;
  const tx = site ? list.find(t => t.call_sign === site) : null, place = shell.place;
  const wfo = t => String(t.wfo || '').replace('|', ' ');
  let body, title, crumb;
  if (tx) {
    // One transmitter: its details and the counties it serves; a county listed in parts (different SAME codes) is one row per part.
    title = `${tx.call_sign} ${tx.site_name}`; crumb = [link('/nwr?state=' + tx.state, {}, `NWR ${sname(tx.state)} Stations`), ' > ', tx.call_sign];
    body = [h('h2', {}, 'Transmitter Status'), h('table', {class: 'nwr-site'}, h('tbody', {}, [['Call Sign', tx.call_sign], ['Site Name', tx.site_name], ['Site Location', tx.site_location || '—'], ['Frequency', tx.frequency_mhz + ' MHz'],
        ['Power', tx.power_w ? tx.power_w + ' W' : '—'], ['Status', tx.status], ['WFO', wfo(tx)], ['Latitude / Longitude', `${(+tx.lat).toFixed(4)}, ${(+tx.lon).toFixed(4)}`]].map(([k, v]) => h('tr', {}, h('th', {}, k), h('td', {}, v))))),
      h('h2', {}, 'Counties Served'), h('div', {class: 'table-scroll'}, h('table', {class: 'nwr-table nwr-counties'}, h('thead', {}, h('tr', {}, ['County', 'State', 'SAME Code', 'Part of County'].map(c => h('th', {}, c)))),
        h('tbody', {}, (tx.counties || []).map(c => h('tr', {}, h('td', {}, c.county), h('td', {}, c.st), h('td', {}, c.same), h('td', {}, titleCase(String(c.remarks || '').trim().toLowerCase()) || 'All'))))))];
  } else if (state) {
    title = `NWR ${sname(state)} Station Listing`; crumb = ['NWR Stations'];
    const rows = list.map(t => ({keys: [t.call_sign, t.site_name, t.frequency_mhz, t.status, wfo(t)],
      el: h('tr', {}, h('td', {}, link(`/nwr?state=${state}&site=${t.call_sign}`, {}, t.call_sign)), h('td', {}, t.site_name), h('td', {}, t.frequency_mhz), h('td', {class: 'status-' + String(t.status).toLowerCase().replace(/\s+/g, '-')}, t.status), h('td', {}, wfo(t)))}));
    body = [h('table', {class: 'nwr-status'}, h('tbody', {}, h('tr', {}, h('td', {class: 'status-degraded'}, 'Degraded'), h('td', {}, 'Indicates transmitter is experiencing a temporary degradation of service.')),
        h('tr', {}, h('td', {class: 'status-out-of-service'}, 'Out Of Service'), h('td', {}, 'Indicates transmitter is temporarily out of service.')))),
      h('p', {class: 'centered'}, link('/nwr', {}, 'State Selection for Station Listing')),
      r.current_on ? h('p', {class: 'centered small nwr-modified'}, 'This information was current on: ', new Date(r.current_on).toUTCString()) : null,
      h('div', {class: 'table-scroll'}, sortableTable('nwr-table', ['CALLSIGN', 'SITE NAME', 'FREQUENCY', 'STATUS', 'WFO'], rows))];
  } else {
    title = 'NWR Station Listing'; crumb = ['NWR Station Listing'];
    body = [h('h2', {}, 'Frequencies'), h('ul', {class: 'freqs'}, freqs.map(f => h('li', {}, f, h('br'), 'MHz'))),
      h('h2', {}, 'U.S. States'), h('ul', {class: 'states'}, r.states.map(s => h('li', {}, link('/nwr?state=' + s, {}, sname(s)))))];
  }
  return {title, wideBar: true, www: true, main: h('div', {class: 'page nwr'},
    h('div', {class: 'row top-row www-top'}, h('div', {class: 'www-side'}, searchBox(ctx, {example: place ? place.place_name.replace(/ ([A-Z]{2})$/, ', $1') : 'Davis, CA'})),
      h('div', {class: 'col-main'}, hazardsHeadline(hz))),
    h('div', {class: 'office-head nwr-head'}, h('div', {}, h('h1', {class: 'page-title'}, title), h('p', {class: 'breadcrumb small'}, link('/', {}, 'Gustline'), ' > ', link('/nwr', {}, 'NOAA Weather Radio'), ' > ', crumb)),
      h('div', {class: 'office-id'}, h('strong', {}, 'NOAA Weather Radio'), h('small', {}, 'National Program'))),
    h('ul', {class: 'nwr-menu'}, h('li', {}, link('/nwr', {}, 'Home'))),
    h('div', {class: 'nwr-banner'}, tx ? `${tx.call_sign} ${tx.site_name}` : state ? `${sname(state)} Station Listing` : 'Nationwide Station Listing Using Broadcast Frequencies'),
    h('div', {class: 'nwr-body'},
      h('div', {class: 'nwr-side'}, h('p', {}, link('/nwr', {class: 'side-button'}, 'State Selection')), r.states.map(s => h('p', {}, link('/nwr?state=' + s, {class: 'side-button'}, sname(s))))),
      h('div', {class: 'nwr-main'}, body)))};
}

export async function creditsPage(ctx) {
  const [, credits] = await Promise.all([ctx.shell(), fetch('/assets/credits.json').then(r => r.json())]);
  return {title: 'Photo credits', main: h('div', {class: 'page'}, h('h1', {class: 'page-title'}, 'Photo credits'),
    h('p', {}, 'The forecast pictures are photographs from Wikimedia Commons, used under the licences below. Each was cropped to a square and resized.'),
    h('div', {class: 'table-scroll'}, h('table', {class: 'list-table'}, h('thead', {}, h('tr', {}, ['Picture', 'Shows', 'Photograph', 'Author', 'Licence'].map(t => h('th', {}, t)))),
      h('tbody', {}, credits.map(c => h('tr', {}, h('td', {}, h('img', {src: '/' + c.file, alt: '', width: 43, height: 43})), h('td', {}, titleCase(c.shows)),
        h('td', {}, h('a', {href: c.source, rel: 'noopener', target: '_blank'}, c.title)), h('td', {}, c.author),
        h('td', {}, c.license_url ? h('a', {href: c.license_url, rel: 'noopener', target: '_blank'}, c.license) : c.license)))))))};
}
