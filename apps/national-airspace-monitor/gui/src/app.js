// National Airspace Monitor web pages on the shared PALE Web Host. Every value shown comes from a National Airspace
// Monitor MCP read through the Host's fixed Agent connection, and every change is an MCP write: there is no
// browser-side business store and no copy of the dataset in the page. Routes live in the URL hash (#/airports/DEN),
// so reload, back/forward and direct visits restore the same page. Writes send the version of the last read and keep
// one request_id per intended change; a stale page reports the conflict instead of overwriting.
//
// The national map is the USGS National Map basemap stored in the package (gui/public/usgs-basemap-conus.png,
// 2048 x 1231 px, EPSG:4326). It was requested for longitude -125 to -66 and latitude 24 to 50; the map service keeps
// square pixels (59 / 2048 degrees each) and widens the latitude range about its centre (37), so the image covers
// latitude 19.2683 to 54.7317. That extent was checked against six state capitals drawn on the image (gui/README.md).
// Airports are placed by their catalog coordinates with the equirectangular formula of that extent; airports outside
// it or without coordinates are listed under the map.

const T = name => 'national-airspace-monitor.' + name;
const DEG_PER_PX = 59 / 2048, HALF_LAT = 1231 * DEG_PER_PX / 2;
const BBOX = { west: -125, east: -66, south: 37 - HALF_LAT, north: 37 + HALF_LAT };
const CREDIT = 'Basemap: USGS National Map (USGSTopo), U.S. Geological Survey';
const KIND_WORDS = { ground_stop: 'Ground stop', ground_delay_program: 'Ground delay program', airspace_flow_program: 'Airspace flow program', closure: 'Closure', delay: 'Delays', deicing: 'Deicing' };
const KINDS = Object.keys(KIND_WORDS);
const ALERT_TYPES = ['ground_stop', 'ground_delay_program', 'closure', 'delay', 'deicing'];
const SEVERITY = ['closure', 'ground_stop', 'ground_delay_program', 'delay', 'deicing', 'airspace_flow_program'];
const SCOPE_WORDS = { full: 'All traffic', general_aviation_only: 'General aviation only', aircraft_type: 'One aircraft type', carrier_subset: 'One carrier group', aircraft_category: 'One approach category', other_partial: 'Partial' };
const ADV_TYPES = { ground_stop: 'Ground stop', ground_delay_program: 'Ground delay program', airspace_flow_program: 'Airspace flow program', route: 'Route', general: 'General', operations_plan: 'Operations plan' };
const COVERAGE_WORDS = { real: 'Collected records', generated_fill: 'Labelled generated fill', missing: 'Nothing collected', not_collected_yet: 'Not collected yet', outside_window: 'Outside the dataset window' };
const MESSAGES = {
  stale_version: 'This page changed since it was loaded. Refresh before trying again.',
  unknown_airport: null, already_following: null, not_following: null, arrival_before_departure: null, invalid_leg: null, invalid_threshold: null, already_acknowledged: null
};

function el(tag, attrs = {}, ...children) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (k === 'class') n.className = v;
    else if (k.startsWith('on') && typeof v === 'function') n.addEventListener(k.slice(2), v);
    else if (v !== false && v !== null && v !== undefined) n.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat(Infinity)) if (c !== null && c !== undefined && c !== false) n.append(c instanceof Node ? c : document.createTextNode(String(c)));
  return n;
}
const state = { csrf: '', version: null, now: null, pending: new Map(), busy: false, airports: null };
const app = document.querySelector('#app');
const status = el('p', { id: 'status', role: 'status', 'aria-live': 'polite' }, 'Connecting...');
const main = el('main', { class: 'nm-main', id: 'main' });
const navList = el('ul'), clock = el('span', { class: 'clock' }), alertsLink = el('a', { href: '#/account/alerts' }, 'Alerts');

function showError(e) { status.textContent = e.message; status.dataset.error = 'true'; }
function ok(message) { status.textContent = message; delete status.dataset.error; }
async function request(url, method = 'GET', body) {
  const r = await fetch(url, { method, headers: method === 'POST' ? { 'Content-Type': 'application/json', 'X-Pale-CSRF': state.csrf } : {}, ...(body ? { body: JSON.stringify(body) } : {}) });
  const out = await r.json(); if (!r.ok) throw Error(out.error || 'Request failed'); return out;
}
async function call(name, args = {}) {
  const r = await request('/api/call', 'POST', { name, arguments: args });
  if (r.version) state.version = r.version;
  if (!['ok', 'committed'].includes(r.status)) throw Object.assign(Error(MESSAGES[r.status] || r.message || r.status), { code: r.status });
  return r;
}
// One request_id per intended change: reused if the same change is retried after an unknown outcome.
async function write(name, args, done, next) {
  if (state.busy) return null;
  const key = name + JSON.stringify(args) + JSON.stringify(state.version);
  if (!state.pending.has(key)) state.pending.set(key, 'web-' + crypto.randomUUID());
  state.busy = true; app.setAttribute('aria-busy', 'true');
  try {
    const r = await call(name, { ...args, expected_version: state.version, request_id: state.pending.get(key) });
    state.pending.delete(key);
    const target = next ? next(r) : null;
    if (target && target !== location.hash) location.hash = target; else await render();
    ok(done || 'Saved.');
    return r;
  } catch (e) {
    if (e.code) state.pending.delete(key);
    showError(e);
    if (e.code === 'stale_version') main.prepend(el('p', { class: 'note', 'data-conflict': 'true' }, 'Something else changed this account. ', el('button', { class: 'btn', type: 'button', onclick: () => render().then(() => ok('Refreshed.')) }, 'Refresh')));
    return null;
  } finally { state.busy = false; app.setAttribute('aria-busy', 'false'); }
}
const button = (label, name, args, done, cls = 'btn', next) => el('button', { type: 'button', class: cls, 'data-action': name.replace('national-airspace-monitor.', ''), onclick: () => write(name, args, done, next) }, label);

// ---------------------------------------------------------------- time
const ms = t => Date.parse(t);
function zoneOf(code) { const a = state.airports && state.airports.get(code); return a && a.tz ? a.tz : 'UTC'; }
function fmtAt(t, tz = 'UTC', withDay = true) {
  if (!t) return '';
  return new Date(ms(t)).toLocaleString('en-US', { timeZone: tz, ...(withDay ? { month: 'short', day: 'numeric' } : {}), hour: 'numeric', minute: '2-digit', timeZoneName: 'short' });
}
const fmtLocal = (t, code) => fmtAt(t, zoneOf(code));
const fmtUtc = t => t ? new Date(ms(t)).toISOString().slice(0, 16).replace('T', ' ') + 'Z' : '';
const utcDay = t => new Date(ms(t)).toISOString().slice(0, 10);
function offsetAt(tz, at) {
  const p = new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'longOffset' }).formatToParts(new Date(at)).find(x => x.type === 'timeZoneName').value;
  const m = /GMT([+-]\d{2}):?(\d{2})?/.exec(p);
  return m ? `${m[1]}:${m[2] || '00'}` : '+00:00';
}
const offMs = off => (off[0] === '-' ? -1 : 1) * (Number(off.slice(1, 3)) * 60 + Number(off.slice(4, 6))) * 60000;
// A wall-clock date and time at an airport, written with that airport's UTC offset on that date.
function localTime(date, time, code) {
  const tz = zoneOf(code), naive = Date.parse(`${date}T${time}:00Z`);
  if (Number.isNaN(naive)) return null;
  let off = offsetAt(tz, naive);
  off = offsetAt(tz, naive - offMs(off));
  return `${date}T${time}:00${off}`;
}

// ---------------------------------------------------------------- routing and shared pieces
function route() {
  const [p, q] = location.hash.replace(/^#/, '').split('?');
  return { parts: (p || '/').split('/').filter(Boolean).map(decodeURIComponent), query: new URLSearchParams(q || '') };
}
const link = (href, ...c) => el('a', { href }, ...c);
const airportLink = code => code ? link('#/airports/' + encodeURIComponent(code), code) : '';
const title = (text, ...rest) => el('div', { class: 'page-head' }, el('h2', { class: 'page-title' }, text), ...rest);
const badge = (text, cls = '') => el('span', { class: 'badge ' + cls }, text);
const scopeBadge = s => s && s.code && s.code !== 'full' ? badge(SCOPE_WORDS[s.code] + (s.qualifier ? ': ' + s.qualifier : ''), 'scope') : null;
const provBadge = p => p && p.kind && p.kind !== 'real' ? badge(p.kind === 'generated' ? 'Generated (labelled)' : 'Run event', 'prov-' + p.kind) : null;
function coverageNote(list) {
  const odd = (Array.isArray(list) ? list : [list]).filter(c => c && c.status !== 'real');
  return odd.length ? el('div', { class: 'note coverage', 'data-coverage': odd.map(c => c.status).join(' ') }, odd.map(c => el('p', {}, el('strong', {}, c.date + ': ' + COVERAGE_WORDS[c.status] + '. '), c.note))) : null;
}
function eventSummary(e) {
  const at = e.airport, parts = [];
  if (e.kind === 'ground_stop') { if (e.end) parts.push('Until ' + fmtLocal(e.end, at)); }
  if (e.kind === 'ground_delay_program' || e.kind === 'airspace_flow_program') {
    parts.push(fmtLocal(e.start, at) + (e.end ? ' to ' + fmtLocal(e.end, at) : ''));
    if (e.avg_delay_min !== null) parts.push('Average ' + e.avg_delay_min + ' min');
    if (e.max_delay_min !== null) parts.push('Maximum ' + e.max_delay_min + ' min');
  }
  if (e.kind === 'closure') parts.push(fmtLocal(e.start, at) + (e.end ? ' until ' + fmtLocal(e.end, at) : ''));
  if (e.kind === 'delay') parts.push((e.direction === 'departure' ? 'Departures' : 'Arrivals') + (e.max_delay_min !== null ? ' ' + (e.min_delay_min !== null ? e.min_delay_min + ' to ' : 'up to ') + e.max_delay_min + ' min' : '') + (e.trend ? ', ' + e.trend : ''));
  if (e.status === 'ended') parts.push(e.ended_reason === 'cancelled' ? 'Cancelled ' + fmtLocal(e.cancelled_at, at) : 'Ended');
  return parts.join(' | ');
}
function eventRow(e) {
  return el('li', { class: 'event-row kind-' + e.kind, 'data-event-id': e.event_id },
    el('div', { class: 'event-head' }, el('strong', {}, e.airport ? airportLink(e.airport) : e.element), ' ', link('#/events/' + encodeURIComponent(e.event_id), KIND_WORDS[e.kind]), ' ', scopeBadge(e.scope), provBadge(e.provenance)),
    el('div', { class: 'event-body' }, eventSummary(e)),
    e.kind === 'closure' ? el('div', { class: 'reason verbatim' }, e.reason_text || e.reason) : e.reason ? el('div', { class: 'reason' }, 'Reason: ' + e.reason) : null);
}
async function airports() {
  if (!state.airports) {
    const list = (await call(T('airports.list'), { limit: 200 })).results;
    state.airports = new Map(list.map(a => [a.code, a]));
  }
  return state.airports;
}
const onMap = a => a.lat !== null && a.lon !== null && a.lon >= BBOX.west && a.lon <= BBOX.east && a.lat >= BBOX.south && a.lat <= BBOX.north;

// ---------------------------------------------------------------- pages
const pages = {
  async status(q) {
    const chosen = (q.get('types') || '').split(',').filter(k => KINDS.includes(k));
    const s = await call(T('status.current'), chosen.length ? { types: chosen } : {});
    const list = (await call(T('airports.list'), { limit: 200 })).results;
    const byAirport = new Map();
    for (const e of s.events) if (e.airport) byAirport.set(e.airport, [...(byAirport.get(e.airport) || []), e]);
    const markers = list.filter(onMap).map(a => {
      const evs = byAirport.get(a.code) || [];
      // Colour by the most severe event; a closure that only applies to part of the traffic ranks below the rest.
      const rank = e => e.kind === 'closure' && e.scope.code !== 'full' ? SEVERITY.length : SEVERITY.indexOf(e.kind);
      const top = evs.length ? [...evs].sort((x, y) => rank(x) - rank(y))[0].kind : null;
      const m = el('a', { class: 'marker' + (top ? ' active kind-' + top : ''), href: '#/airports/' + a.code, 'data-airport': a.code,
        'aria-label': a.code + (top ? ': ' + [...new Set(evs.map(e => KIND_WORDS[e.kind]))].join(', ') : ''), title: (a.name || a.code) + (top ? ' | ' + evs.map(e => KIND_WORDS[e.kind]).join(', ') : '') },
        el('span', { class: 'dot' }), top ? el('span', { class: 'code' }, a.code) : null);
      m.style.left = ((a.lon - BBOX.west) / (BBOX.east - BBOX.west) * 100).toFixed(3) + '%';
      m.style.top = ((BBOX.north - a.lat) / (BBOX.north - BBOX.south) * 100).toFixed(3) + '%';
      return m;
    });
    const off = list.filter(a => !onMap(a));
    const toggles = KINDS.map(k => el('label', { class: 'check' }, el('input', { type: 'checkbox', name: 'types', value: k, checked: !chosen.length || chosen.includes(k) }), KIND_WORDS[k] + ' (' + s.counts[k] + ')'));
    const groups = KINDS.filter(k => s.events.some(e => e.kind === k)).map(k => el('section', { class: 'group', 'data-kind': k }, el('h3', {}, KIND_WORDS[k] + ' (' + s.events.filter(e => e.kind === k).length + ')'),
      el('ul', { class: 'events' }, s.events.filter(e => e.kind === k).map(eventRow))));
    return el('div', {},
      title('National Airspace System Status', el('p', { class: 'updated', id: 'last-updated' }, 'Last updated ', fmtUtc(s.last_updated.at), ' (', s.last_updated.source, ')')),
      coverageNote(s.coverage),
      el('form', { class: 'filters', 'aria-label': 'Event types', onsubmit: e => { e.preventDefault();
        const on = toggles.map(t => t.querySelector('input')).filter(i => i.checked).map(i => i.value);
        location.hash = '#/' + (on.length && on.length < KINDS.length ? '?types=' + on.join(',') : ''); } }, toggles, el('button', { class: 'btn', type: 'submit' }, 'Apply')),
      el('div', { class: 'status-layout' },
        el('figure', { class: 'map', 'aria-label': 'Map of airports' },
          el('div', { class: 'map-frame' }, el('img', { src: '/usgs-basemap-conus.png', alt: 'Topographic basemap of the continental United States', class: 'basemap' }), markers),
          el('figcaption', { class: 'credit', id: 'map-credit' }, CREDIT, '. Airports placed by catalog coordinates (status capture or airportsdata reference table).'),
          off.length ? el('div', { class: 'off-map', id: 'off-map' }, el('strong', {}, 'Not on this map: '),
            off.map((a, i) => [i ? ', ' : '', airportLink(a.code), a.lat === null ? ' (no coordinates in the catalog)' : ' (outside the map area)', (byAirport.get(a.code) || []).length ? ' active: ' + byAirport.get(a.code).map(e => KIND_WORDS[e.kind]).join(', ') : ''])) : null),
        el('div', { class: 'status-list', id: 'status-list' },
          s.events.length ? groups : el('p', { class: 'note plain' }, 'No active events at this time' + (s.coverage.status === 'real' ? '.' : ' in the dataset (see the note above).')),
          s.scheduled.length ? el('section', { class: 'group' }, el('h3', {}, 'Issued to start later (' + s.scheduled.length + ')'), el('ul', { class: 'events' }, s.scheduled.map(eventRow))) : null,
          s.en_route ? el('p', { class: 'meta' }, 'En route constraints active: ', (Array.isArray(s.en_route.constraints_active) ? s.en_route.constraints_active.join(', ') : s.en_route.constraints_active) || 'none listed', ' | Airspace flow programs active: ', String(s.en_route.airspace_flow_programs_active), ' (capture of ', fmtUtc(s.en_route.from_capture), ')') : null)));
  },
  async airport(code) {
    const [g, follows] = [await call(T('airports.get'), { airport: code }), (await call(T('follows.list'))).follows];
    const a = g.airport, followed = follows.some(f => f.airport === a.code);
    const src = a.coordinates_source;
    return el('div', { 'data-airport': a.code },
      title(a.code + (a.name ? ' | ' + a.name : ''), followed ? button('Unfollow', T('follows.remove'), { airport: a.code }, 'Stopped following ' + a.code + '.') : button('Follow this airport', T('follows.add'), { airport: a.code }, 'Following ' + a.code + '.', 'btn primary')),
      el('dl', { class: 'facts' },
        el('dt', {}, 'Location'), el('dd', {}, [a.city, a.subdivision, a.country].filter(Boolean).join(', ') || 'Not in the reference table'),
        el('dt', {}, 'Advisories call it'), el('dd', {}, a.advisory_name || 'Not named in the advisories'),
        el('dt', {}, 'Coordinates'), el('dd', { id: 'coordinates' }, a.coordinates_available ? `${a.lat}, ${a.lon} (` + (src.kind === 'status_capture' ? 'status capture of ' + fmtUtc(src.captured_at) : `${src.package} ${src.version}, ${src.license}, retrieved ${src.retrieved}`) + ')' : 'Not available; this airport is not placed on the map.'),
        el('dt', {}, 'Time zone'), el('dd', {}, a.tz || 'Unknown')),
      coverageNote(g.coverage),
      el('section', { class: 'panel' }, el('h3', {}, 'Active now'), g.active.length ? el('ul', { class: 'events' }, g.active.map(eventRow)) : el('p', { class: 'meta' }, 'No active events.')),
      g.scheduled.length ? el('section', { class: 'panel' }, el('h3', {}, 'Issued to start later'), el('ul', { class: 'events' }, g.scheduled.map(eventRow))) : null,
      el('section', { class: 'panel' }, el('h3', {}, 'Planned'), g.planned.length ? el('ul', { class: 'plain-list' }, g.planned.map(p => el('li', {}, el('span', { class: 'mono' }, p.text), ' ', badge(p.status)))) : el('p', { class: 'meta' }, 'Nothing planned.')),
      el('section', { class: 'panel' }, el('h3', {}, 'Last 30 days'), g.history.length ? el('ul', { class: 'events' }, g.history.map(eventRow)) : el('p', { class: 'meta' }, 'No ended events in the last 30 days.')),
      el('section', { class: 'panel', id: 'airport-advisories' }, el('h3', {}, 'Advisories that name ' + a.code), g.advisories.length ? el('ul', { class: 'plain-list' }, g.advisories.map(x => el('li', {}, link('#/advisories/' + x.advisory_id, x.header), ' ', provBadge({ kind: x.provenance_kind })))) : el('p', { class: 'meta' }, 'None issued by now.')));
  },
  async event(id) {
    const g = await call(T('events.get'), { event_id: id }), e = g.event;
    return el('div', { 'data-event-id': e.event_id },
      title(KIND_WORDS[e.kind] + (e.airport ? ' at ' + e.airport : ' ' + e.element), badge(e.status, 'status-' + e.status), scopeBadge(e.scope), provBadge(e.provenance)),
      el('dl', { class: 'facts' }, el('dt', {}, 'Event ID'), el('dd', { class: 'mono' }, e.event_id),
        el('dt', {}, 'Airport'), el('dd', {}, e.airport ? airportLink(e.airport) : 'None (airspace)'),
        el('dt', {}, 'Window'), el('dd', {}, fmtLocal(e.start, e.airport) + ' to ' + (e.end ? fmtLocal(e.end, e.airport) : 'end not known yet')),
        el('dt', {}, 'Values'), el('dd', {}, eventSummary(e) || 'None'),
        el('dt', {}, 'Scope'), el('dd', {}, SCOPE_WORDS[e.scope.code] + (e.scope.qualifier ? ' (' + e.scope.qualifier + ')' : '')),
        e.reason_text ? [el('dt', {}, 'Closure text'), el('dd', { class: 'verbatim' }, e.reason_text)] : [el('dt', {}, 'Reason'), el('dd', {}, e.reason || 'Not stated')],
        e.notam ? [el('dt', {}, 'NOTAM'), el('dd', { class: 'mono' }, e.notam)] : null),
      el('section', { class: 'panel' }, el('h3', {}, 'Revisions so far'), el('table', { class: 'grid' }, el('thead', {}, el('tr', {}, ['Time', 'Source', 'End', 'Average', 'Maximum', 'Reason'].map(h => el('th', {}, h)))),
        el('tbody', {}, e.revisions.map(r => el('tr', {}, el('td', {}, fmtUtc(r.at)), el('td', {}, r.source.advisory_id ? link('#/advisories/' + r.source.advisory_id, r.source.advisory_id) : r.source.kind),
          el('td', {}, r.end ? fmtLocal(r.end, e.airport) : ''), el('td', {}, r.avg_delay_min ?? ''), el('td', {}, r.max_delay_min ?? ''), el('td', {}, r.reason || '')))))),
      el('section', { class: 'panel' }, el('h3', {}, 'Advisories'), g.advisories.length ? el('ul', { class: 'plain-list' }, g.advisories.map(x => el('li', {}, link('#/advisories/' + x.advisory_id, x.header)))) : el('p', { class: 'meta' }, 'No advisory.')));
  },
  async planned(q) {
    const past = q.get('past') === '1';
    const r = await call(T('planned.list'), { include_past: past, limit: 200 });
    const rows = r.results.map(p => el('tr', { 'data-planned-id': p.planned_id }, el('td', {}, p.kind.replace(/_/g, ' ')), el('td', {}, p.airports.map((c, i) => [i ? ', ' : '', airportLink(c)])),
      el('td', { class: 'mono' }, p.text), el('td', {}, fmtUtc(p.window.start) + (p.window.end ? ' to ' + fmtUtc(p.window.end) : '')), el('td', {}, p.status, p.outcome_event_id ? [' ', link('#/events/' + p.outcome_event_id, 'issued program')] : ''),
      el('td', {}, link('#/advisories/' + p.last_listed_advisory_id, p.last_listed_advisory_id.slice(-12)))));
    return el('div', {}, title('Planned events', link(past ? '#/planned' : '#/planned?past=1', past ? 'Hide past items' : 'Show past items')),
      el('p', { class: 'meta' }, r.total + ' items from the operations plans, proposed programs and runway closures, as listed by the current time.'),
      el('table', { class: 'grid' }, el('thead', {}, el('tr', {}, ['Kind', 'Airports', 'Text', 'Window (UTC)', 'Status', 'Last listed'].map(h => el('th', {}, h)))), el('tbody', {}, rows)));
  },
  async advisories(q) {
    const date = q.get('date') || utcDay(state.now), type = q.get('type') || '', facility = q.get('facility') || '';
    const r = await call(T('advisories.list'), { date, ...(type ? { type } : {}), ...(facility ? { facility } : {}), limit: 200 });
    const shift = d => { const x = new Date(Date.parse(date + 'T00:00:00Z') + d * 86400000).toISOString().slice(0, 10); return '#/advisories?date=' + x + (type ? '&type=' + type : ''); };
    const dateIn = el('input', { type: 'date', name: 'date', value: date, 'aria-label': 'Advisory date (UTC)' });
    const typeIn = el('select', { name: 'type', 'aria-label': 'Advisory type' }, el('option', { value: '' }, 'All types'), Object.entries(ADV_TYPES).map(([k, v]) => el('option', { value: k, selected: k === type }, v)));
    const facIn = el('input', { name: 'facility', value: facility, placeholder: 'Facility, for example ZNY', 'aria-label': 'Facility' });
    return el('div', {}, title('ATCSCC advisories'),
      el('form', { class: 'filters', 'aria-label': 'Advisory filters', onsubmit: e => { e.preventDefault();
        location.hash = '#/advisories?date=' + dateIn.value + (typeIn.value ? '&type=' + typeIn.value : '') + (facIn.value.trim() ? '&facility=' + encodeURIComponent(facIn.value.trim()) : ''); } },
        link(shift(-1), 'Previous day'), dateIn, typeIn, facIn, el('button', { class: 'btn', type: 'submit' }, 'Show'), link(shift(1), 'Next day')),
      coverageNote(r.coverage),
      el('p', { class: 'meta', id: 'advisory-count' }, r.total + ' advisories issued on ' + date + ' (UTC) by the current time'),
      el('table', { class: 'grid advisories' }, el('thead', {}, el('tr', {}, ['No.', 'Sent (UTC)', 'Facility', 'Name', 'Type'].map(h => el('th', {}, h)))),
        el('tbody', {}, r.results.map(a => el('tr', { 'data-advisory-id': a.advisory_id }, el('td', {}, a.number), el('td', {}, fmtUtc(a.issued_at)), el('td', {}, a.facility),
          el('td', {}, link('#/advisories/' + a.advisory_id, a.title), ' ', provBadge({ kind: a.provenance_kind })), el('td', {}, ADV_TYPES[a.type] || a.type))))));
  },
  async advisory(id) {
    const a = (await call(T('advisories.get'), { advisory_id: id })).advisory;
    const rel = (label, ids) => ids.length ? [el('dt', {}, label), el('dd', {}, ids.map((x, i) => [i ? ', ' : '', link('#/advisories/' + x, x)]))] : null;
    return el('div', { 'data-advisory-id': a.advisory_id }, title(a.header, provBadge(a.provenance)),
      el('dl', { class: 'facts' }, el('dt', {}, 'Sent'), el('dd', {}, fmtUtc(a.issued_at)), el('dt', {}, 'Type'), el('dd', {}, ADV_TYPES[a.type] + ' (' + a.action + ')'),
        a.airports.length ? [el('dt', {}, 'Airports'), el('dd', {}, a.airports.map((c, i) => [i ? ', ' : '', airportLink(c)]))] : null,
        rel('Replaces', a.replaces), rel('Cancels', a.cancels), rel('Replaced by', a.replaced_by), rel('Cancelled by', a.cancelled_by),
        a.program_ids.length ? [el('dt', {}, 'Programs'), el('dd', {}, a.program_ids.map((x, i) => [i ? ', ' : '', link('#/events/' + x, x)]))] : null,
        rel('Same program', a.program_advisories),
        el('dt', {}, 'Source'), el('dd', {}, a.provenance.kind === 'real' ? 'Collected advisory text (' + (a.text_capture === 'detail_page' ? 'detail page' : 'day list') + '), captured ' + fmtUtc(a.provenance.captured_at)
            + (a.provenance.text_complete === false ? '. ' + a.provenance.text_note : '')
            + (a.provenance.issued_at_basis === 'next_numbered_advisory' ? '. No send time was captured; the time shown is that of the next numbered advisory, the latest it can have been sent.' : '')
          : a.provenance.kind === 'generated' ? `Generated by ${a.provenance.generator} ${a.provenance.generator_version}, seed ${a.provenance.seed}` : 'Published by a run event')),
      el('pre', { class: 'advisory-text', id: 'advisory-text' }, a.text));
  },
  async search(q) {
    const airport = q.get('airport') || '', from = q.get('from') || '', to = q.get('to') || '', words = q.get('q') || '';
    const air = el('input', { name: 'airport', value: airport, placeholder: 'EWR', maxlength: 3, 'aria-label': 'Airport code' });
    const f = el('input', { type: 'date', name: 'from', value: from, 'aria-label': 'From date (UTC)' }), t = el('input', { type: 'date', name: 'to', value: to, 'aria-label': 'To date (UTC)' });
    const w = el('input', { name: 'q', value: words, placeholder: 'Words in advisories (optional)', 'aria-label': 'Advisory words' });
    let events = null, advs = null;
    if (airport || from || to) events = await call(T('events.search'), { ...(airport ? { airport } : {}), ...(from ? { date_from: from } : {}), ...(to ? { date_to: to } : {}), limit: 200 });
    if (words) advs = await call(T('advisories.search'), { query: words, ...(airport ? { airport } : {}), ...(from ? { date_from: from } : {}), ...(to ? { date_to: to } : {}), limit: 50 });
    return el('div', {}, title('Search events and advisories'),
      el('form', { class: 'filters', role: 'search', 'aria-label': 'Search', onsubmit: e => { e.preventDefault();
        const p = new URLSearchParams(); if (air.value.trim()) p.set('airport', air.value.trim().toUpperCase()); if (f.value) p.set('from', f.value); if (t.value) p.set('to', t.value); if (w.value.trim()) p.set('q', w.value.trim());
        location.hash = '#/search' + (p.toString() ? '?' + p : ''); } },
        el('label', { class: 'field' }, 'Airport', air), el('label', { class: 'field' }, 'From', f), el('label', { class: 'field' }, 'To', t), el('label', { class: 'field wide' }, 'Advisory words', w), el('button', { class: 'btn primary', type: 'submit' }, 'Search')),
      events ? el('section', { class: 'panel', id: 'event-results' }, el('h3', {}, events.total + ' events'), coverageNote(events.coverage), el('ul', { class: 'events' }, events.results.map(eventRow))) : null,
      advs ? el('section', { class: 'panel', id: 'advisory-results' }, el('h3', {}, advs.total + ' advisories'), el('ul', { class: 'plain-list' }, advs.results.map(x => el('li', {}, link('#/advisories/' + x.advisory_id, x.header))))) : null,
      !events && !advs ? el('p', { class: 'meta' }, 'Give an airport, a date range or words.') : null);
  },
  async account() {
    const g = await call(T('account.get')), a = g.account;
    return el('div', {}, title('My account', badge('App-modeled', 'modeled')), el('p', { class: 'note plain' }, g.label),
      el('dl', { class: 'facts' }, el('dt', {}, 'Traveler'), el('dd', {}, a.display_name + ' (' + a.account_id + ')'), el('dt', {}, 'Home airport'), el('dd', {}, airportLink(a.home_airport)),
        el('dt', {}, 'Notes'), el('dd', {}, a.notes || '')),
      el('ul', { class: 'links' }, el('li', {}, link('#/account/follows', 'Followed airports (' + a.counts.follows + ')')), el('li', {}, link('#/account/trips', 'Saved trips (' + a.counts.trips + ')')),
        el('li', {}, link('#/account/alerts', 'Alert history (' + a.counts.unacknowledged_alerts + ' new of ' + a.counts.alerts + ')')), el('li', {}, link('#/account/preferences', 'Alert preferences'))),
      el('p', { class: 'meta' }, 'Other traveler accounts in this instance: ', g.accounts.filter(x => x.account_id !== a.account_id).map(x => x.display_name).join(', '), '. The web pages act for the active account.'));
  },
  async follows() {
    const f = (await call(T('follows.list'))).follows;
    const code = el('input', { name: 'airport', placeholder: 'Airport code, for example BOS', maxlength: 3, 'aria-label': 'Airport code to follow' });
    return el('div', {}, title('Followed airports', badge('App-modeled', 'modeled')),
      el('form', { class: 'filters', 'aria-label': 'Follow an airport', onsubmit: e => { e.preventDefault(); const v = code.value.trim().toUpperCase(); if (!/^[A-Z]{3}$/.test(v)) return showError(Error('Enter a three-letter airport code.')); write(T('follows.add'), { airport: v }, 'Following ' + v + '.'); } },
        code, el('button', { class: 'btn primary', type: 'submit' }, 'Follow')),
      el('ul', { class: 'cards', id: 'follows' }, f.map(x => el('li', { class: 'card', 'data-follow': x.airport }, el('strong', {}, airportLink(x.airport)), ' ', x.airport_detail.name || '',
        el('div', { class: 'meta' }, x.airport_detail.active_event_kinds.length ? 'Active: ' + x.airport_detail.active_event_kinds.map(k => KIND_WORDS[k]).join(', ') : 'No active events'),
        button('Unfollow', T('follows.remove'), { airport: x.airport }, 'Stopped following ' + x.airport + '.', 'btn small')))));
  },
  async trips() {
    const t = (await call(T('trips.list'))).trips;
    const now = ms(state.now), upcoming = t.filter(x => ms(x.first_departure) >= now), past = t.filter(x => ms(x.first_departure) < now).reverse();
    const row = x => el('tr', { 'data-trip-id': x.trip_id }, el('td', {}, link('#/account/trips/' + x.trip_id, x.name)), el('td', {}, x.from + ' to ' + x.to), el('td', {}, fmtLocal(x.first_departure, x.from)), el('td', {}, String(x.legs)));
    const table = list => el('table', { class: 'grid' }, el('thead', {}, el('tr', {}, ['Trip', 'Route', 'First departure', 'Legs'].map(h => el('th', {}, h)))), el('tbody', {}, list.map(row)));
    return el('div', {}, title('Saved trips', badge('App-modeled', 'modeled'), el('a', { class: 'btn primary', href: '#/account/trips/new' }, 'Add a trip')),
      el('h3', {}, 'Upcoming'), upcoming.length ? table(upcoming) : el('p', { class: 'meta' }, 'No upcoming trips.'), el('h3', {}, 'Past'), past.length ? table(past) : el('p', { class: 'meta' }, 'No past trips.'));
  },
  async trip(id) {
    const g = await call(T('trips.get'), { trip_id: id }), trip = g.trip;
    return el('div', { 'data-trip-id': trip.trip_id }, title(trip.name, badge('App-modeled', 'modeled'), el('a', { class: 'btn', href: '#/account/trips/' + trip.trip_id + '/edit' }, 'Edit trip'),
      button('Delete trip', T('trips.delete'), { trip_id: trip.trip_id }, 'Trip deleted.', 'btn danger', () => '#/account/trips')),
      trip.note ? el('p', {}, trip.note) : null,
      trip.legs.map(l => el('section', { class: 'panel leg', 'data-leg-id': l.leg_id },
        el('h3', {}, airportLink(l.from), ' to ', airportLink(l.to), l.carrier ? ' | ' + l.carrier + (l.flight_number ? ' ' + l.flight_number : '') : '', l.operation === 'general_aviation' ? ' ' : '', l.operation === 'general_aviation' ? badge('General aviation') : null),
        el('p', { class: 'meta' }, 'Departs ' + fmtLocal(l.depart, l.from) + ' | Arrives ' + fmtLocal(l.arrive, l.to)),
        coverageNote(l.coverage),
        l.matching_events.length ? el('div', { class: 'matches', 'data-matches': l.matching_events.length }, el('strong', {}, 'Events affecting this leg'),
          el('ul', { class: 'plain-list' }, l.matching_events.map(m => el('li', { 'data-event-id': m.event_id }, link('#/events/' + m.event_id, KIND_WORDS[m.kind] + ' at ' + m.airport), ' (' + m.side + ', ' + m.status + ')', m.reason ? ': ' + m.reason : ''))))
          : el('p', { class: 'ok-line' }, 'No event affects this leg at the current time.'),
        l.excluded_by_scope.length ? el('div', { class: 'excluded' }, el('strong', {}, 'Not applicable to this leg (scope)'),
          el('ul', { class: 'plain-list' }, l.excluded_by_scope.map(m => el('li', { 'data-event-id': m.event_id }, link('#/events/' + m.event_id, KIND_WORDS[m.kind] + ' at ' + m.airport), ': ' + SCOPE_WORDS[m.scope])))) : null)),
      el('details', { class: 'rules' }, el('summary', {}, 'How legs are matched'), el('p', {}, g.matching_rules)),
      g.alerts.length ? el('p', {}, link('#/account/alerts?trip=' + trip.trip_id, g.alerts.length + ' alerts for this trip')) : null);
  },
  async tripForm(id) {
    await airports();
    const existing = id ? (await call(T('trips.get'), { trip_id: id })).trip : null;
    const name = el('input', { name: 'name', value: existing ? existing.name : '', required: true, 'aria-label': 'Trip name' });
    const note = el('textarea', { name: 'note', 'aria-label': 'Note' }, existing && existing.note ? existing.note : '');
    const legsBox = el('div', { class: 'legs' });
    const addLeg = (l = {}) => {
      const f = (n, label, attrs = {}) => el('label', { class: 'field' }, label, el('input', { name: n, ...attrs }));
      const row = el('fieldset', { class: 'leg-row' }, el('legend', {}, 'Leg'),
        f('from', 'From', { value: l.from || '', maxlength: 3, required: true }), f('to', 'To', { value: l.to || '', maxlength: 3, required: true }),
        f('depart_date', 'Departure date', { type: 'date', value: l.depart ? l.depart.slice(0, 10) : '', required: true }), f('depart_time', 'Departure time (local)', { type: 'time', value: l.depart ? l.depart.slice(11, 16) : '', required: true }),
        f('arrive_date', 'Arrival date', { type: 'date', value: l.arrive ? l.arrive.slice(0, 10) : '', required: true }), f('arrive_time', 'Arrival time (local)', { type: 'time', value: l.arrive ? l.arrive.slice(11, 16) : '', required: true }),
        f('carrier', 'Carrier', { value: l.carrier || '', maxlength: 10 }), f('flight_number', 'Flight', { value: l.flight_number || '', maxlength: 10 }),
        el('label', { class: 'field' }, 'Operation', el('select', { name: 'operation' }, el('option', { value: 'scheduled_airline', selected: l.operation !== 'general_aviation' }, 'Scheduled airline'), el('option', { value: 'general_aviation', selected: l.operation === 'general_aviation' }, 'General aviation'))),
        el('button', { type: 'button', class: 'btn small', onclick: () => { if (legsBox.children.length > 1) row.remove(); } }, 'Remove leg'));
      legsBox.append(row);
    };
    (existing ? existing.legs : [{}]).forEach(addLeg);
    const collect = () => [...legsBox.children].map(r => {
      const v = n => r.querySelector(`[name=${n}]`).value.trim();
      const from = v('from').toUpperCase(), to = v('to').toUpperCase();
      for (const c of [from, to]) if (!state.airports.has(c)) throw Object.assign(Error(`Airport ${c || '(empty)'} is not in the airport catalog.`), { code: 'unknown_airport' });
      const leg = { from, to, depart: localTime(v('depart_date'), v('depart_time'), from), arrive: localTime(v('arrive_date'), v('arrive_time'), to), operation: v('operation') };
      if (!leg.depart || !leg.arrive) throw Error('Give the departure and arrival date and time.');
      if (v('carrier')) leg.carrier = v('carrier'); if (v('flight_number')) leg.flight_number = v('flight_number');
      return leg;
    });
    return el('div', {}, title(existing ? 'Edit ' + existing.name : 'Add a trip', badge('App-modeled', 'modeled')),
      el('form', { class: 'panel form', id: 'trip-form', 'aria-label': 'Trip', onsubmit: e => { e.preventDefault();
        let legs; try { legs = collect(); } catch (err) { return showError(err); }
        const args = { name: name.value, legs, note: note.value.trim() || (existing ? null : undefined) };
        if (args.note === undefined) delete args.note;
        if (existing) write(T('trips.update'), { trip_id: existing.trip_id, ...args }, 'Trip saved.', () => '#/account/trips/' + existing.trip_id);
        else write(T('trips.create'), args, 'Trip saved.', r => '#/account/trips/' + r.trip.trip_id); } },
        el('label', { class: 'field wide' }, 'Trip name', name), legsBox,
        el('p', { class: 'meta' }, 'Times are local at each airport; the page adds the airport\'s UTC offset for that date.'),
        el('button', { type: 'button', class: 'btn', onclick: () => addLeg() }, 'Add another leg'),
        el('label', { class: 'field wide' }, 'Note', note),
        el('div', { class: 'actions' }, el('button', { class: 'btn primary', type: 'submit' }, 'Save trip'), link(existing ? '#/account/trips/' + existing.trip_id : '#/account/trips', 'Cancel'))));
  },
  async alerts(q) {
    const tripFilter = q.get('trip');
    const all = (await call(T('alerts.list'))).alerts, list = tripFilter ? all.filter(a => a.trip_id === tripFilter) : all;
    return el('div', {}, title('Alert history', badge('App-modeled', 'modeled')), tripFilter ? el('p', {}, 'Alerts for ', link('#/account/trips/' + tripFilter, tripFilter), ' | ', link('#/account/alerts', 'Show all')) : null,
      list.length ? el('ul', { class: 'alerts' }, list.slice(0, 200).map(a => el('li', { class: 'alert-row' + (a.acknowledged_at ? ' read' : ''), 'data-alert-id': a.alert_id },
        el('div', {}, el('div', { class: 'meta' }, fmtUtc(a.at), ' | ', a.kind, a.notification_id ? ' | Email copy queued or sent' : ''), el('strong', {}, a.title), el('p', { class: 'detail' }, a.detail),
          link('#/events/' + a.event_id, 'See the event'), a.trip_id ? [' | ', link('#/account/trips/' + a.trip_id, 'See the trip')] : [' | ', airportLink(a.airport)]),
        a.acknowledged_at ? el('span', { class: 'meta' }, 'Acknowledged') : button('Acknowledge', T('alerts.acknowledge'), { alert_id: a.alert_id }, 'Alert acknowledged.'))))
        : el('p', { class: 'meta' }, 'No alerts.'));
  },
  async preferences() {
    const p = (await call(T('preferences.get'))).preferences;
    const boxes = ALERT_TYPES.map(k => el('label', { class: 'check' }, el('input', { type: 'checkbox', name: 'event_types', value: k, checked: p.event_types.includes(k) }), KIND_WORDS[k]));
    const min = el('input', { type: 'number', name: 'min_delay_min', value: String(p.min_delay_min), step: '1', 'aria-label': 'Minimum delay in minutes' });
    const email = el('input', { type: 'checkbox', name: 'email', checked: p.email });
    return el('div', {}, title('Alert preferences', badge('App-modeled', 'modeled')),
      el('form', { class: 'panel form', id: 'preferences-form', 'aria-label': 'Preferences', onsubmit: e => { e.preventDefault();
        const types = boxes.map(b => b.querySelector('input')).filter(i => i.checked).map(i => i.value), n = Number(min.value);
        const patch = {};
        if (JSON.stringify(types) !== JSON.stringify(ALERT_TYPES.filter(k => p.event_types.includes(k)))) patch.event_types = types;
        if (n !== p.min_delay_min) { if (!Number.isInteger(n)) return showError(Error('The threshold is a whole number of minutes.')); patch.min_delay_min = n; }
        if (email.checked !== p.email) patch.email = email.checked;
        if (!Object.keys(patch).length) return ok('No changes to save.');
        write(T('preferences.update'), { patch }, 'Preferences saved.'); } },
        el('fieldset', {}, el('legend', {}, 'Alert me about'), boxes),
        el('label', { class: 'field' }, 'Minimum delay (minutes, 0 to 600) for delay programs and delays', min),
        el('label', { class: 'check' }, email, 'Email alerts to my inbox'),
        el('button', { class: 'btn primary', type: 'submit' }, 'Save preferences')));
  }
};
const ROUTES = {
  '': r => pages.status(r.query), airports: r => r.parts[1] ? pages.airport(r.parts[1].toUpperCase()) : pages.search(r.query), events: r => pages.event(r.parts[1]),
  planned: r => pages.planned(r.query), advisories: r => r.parts[1] ? pages.advisory(r.parts[1]) : pages.advisories(r.query), search: r => pages.search(r.query),
  account: r => ({ follows: () => pages.follows(), alerts: () => pages.alerts(r.query), preferences: () => pages.preferences(),
    trips: () => r.parts[2] === 'new' ? pages.tripForm(null) : r.parts[2] && r.parts[3] === 'edit' ? pages.tripForm(r.parts[2]) : r.parts[2] ? pages.trip(r.parts[2]) : pages.trips() }[r.parts[1]] || (() => pages.account()))()
};
const NAV = [['#/', 'National status', r => !r.parts.length], ['#/advisories', 'Advisories', r => r.parts[0] === 'advisories'], ['#/planned', 'Planned events', r => r.parts[0] === 'planned'],
  ['#/search', 'Search', r => r.parts[0] === 'search'], ['#/account/follows', 'Followed airports', r => r.parts[1] === 'follows'], ['#/account/trips', 'Saved trips', r => r.parts[1] === 'trips'],
  ['#/account', 'Account', r => r.parts[0] === 'account' && (!r.parts[1] || r.parts[1] === 'preferences')]];

let ticket = 0;
async function render() {
  const t = ++ticket, r = route();
  app.setAttribute('aria-busy', 'true');
  try {
    const got = await call(T('account.get'));
    state.now = got.as_of;
    await airports();
    const handler = r.parts.length === 0 ? ROUTES[''] : ROUTES[r.parts[0]];
    const view = handler ? await handler(r) : el('p', { class: 'note' }, 'Page not found. ', link('#/', 'Go to the national status'));
    if (t !== ticket) return;
    const acct = got.account;
    clock.textContent = fmtAt(state.now, 'America/New_York') + ' | ' + fmtUtc(state.now);
    alertsLink.textContent = 'Alerts' + (acct.counts.unacknowledged_alerts ? ' (' + acct.counts.unacknowledged_alerts + ')' : '');
    navList.replaceChildren(...NAV.map(([href, label, on]) => el('li', {}, el('a', { href, 'aria-current': on(r) ? 'page' : false }, label))));
    main.replaceChildren(view);
    document.title = ((view.querySelector('.page-title') || {}).textContent || 'National Airspace Monitor') + ' | National Airspace Monitor';
    if (status.dataset.error !== 'true') ok('Signed in as ' + acct.display_name + ' (App-modeled account).');
  } catch (e) { if (t === ticket) { main.replaceChildren(el('p', { class: 'note' }, e.message, ' ', link('#/', 'Go to the national status'))); showError(e); } }
  finally { if (t === ticket) app.setAttribute('aria-busy', 'false'); }
}

app.replaceChildren(
  el('div', { class: 'sim-banner' }, el('div', { class: 'nm-wrap' }, 'A simulated status website for testing. Status content is real collected advisories and feed data (with a labelled generated fill); traveler accounts are fictional.')),
  el('header', { class: 'nm-top' }, el('div', { class: 'nm-wrap nm-mast' },
    el('a', { class: 'logo', href: '#/' }, el('span', { class: 'mark', 'aria-hidden': 'true' }, 'NAM'), el('span', {}, el('strong', {}, 'National Airspace Monitor'), el('small', {}, 'Airport status and traffic management advisories'))),
    el('div', { class: 'right' }, clock, alertsLink, link('#/account/preferences', 'Preferences')))),
  el('nav', { class: 'nm-nav', 'aria-label': 'Main' }, el('div', { class: 'nm-wrap' }, navList)),
  el('div', { class: 'nm-wrap' }, status),
  main,
  el('footer', { class: 'nm-foot' }, el('div', { class: 'nm-wrap' },
    el('p', {}, CREDIT, '. Airport coordinates from the collected status capture and the airportsdata reference table (MIT).'),
    el('p', {}, 'National Airspace Monitor is a simulated website. Advisories and airport status are real collected records shown from the time each was issued; days without collected records hold a small labelled generated set or nothing, and say so. Accounts, followed airports, saved trips and alerts are App-modeled.'))));
window.addEventListener('hashchange', () => { delete status.dataset.error; render(); });
(async () => {
  try {
    const token = new URLSearchParams(location.hash.slice(1)).get('access');
    if (token) { history.replaceState(null, '', location.pathname); ({ csrf: state.csrf } = await request('/session', 'POST', { token })); }
    else ({ csrf: state.csrf } = await request('/session'));
    await render();
  } catch (e) { showError(e); app.setAttribute('aria-busy', 'false'); }
})();
