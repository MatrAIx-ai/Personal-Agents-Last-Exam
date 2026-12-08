// Rider pages for the network: home, trip planner, schedules and line pages, stations, alerts, fares and search.
import {read, has, now} from '/src/bridge.js';
import {h, link, icon, modeIcon, facilityIcon, pill, badge, money, clock, day, longDay, dateTime, miles, plural, duration, words, sentence,
  parts, zoned, addDays, ampm, section, empty, field, errorBox, showError, picture, routeTone} from '/src/ui.js';
import {networkMap} from '/src/map.js';

// ---- Shared reads ----
export async function loadNetwork() {
  const r = await read('hopline.places.search', {});
  return {asOf: r.as_of, places: r.places || [], stops: r.stops || []};
}
const ORDER = r => (r.mode === 'bus' ? 1000 + (parseInt(r.short_name, 10) || 999) : 0);
export async function loadRoutes(stops) {
  const ids = [...new Set(stops.flatMap(s => s.routes || []))];
  const list = await Promise.all(ids.map(id => read('hopline.routes.get', {route_id: id}).then(r => r.route)));
  return list.sort((a, b) => ORDER(a) - ORDER(b) || a.name.localeCompare(b.name));
}
export const loadStations = stops => Promise.all(stops.filter(s => s.kind === 'station').map(s => read('hopline.stops.get', {stop_id: s.stop_id}).then(r => r.stop)));
export const nameOf = (net, id) => net.places.find(p => p.place_id === id)?.name || net.stops.find(s => s.stop_id === id)?.name || id;
// Stop names inside free text such as "bus at st-elm-3rd (reduced)".
export const humanize = (net, text) => String(text || '').replace(/\bst-[a-z0-9-]+(?:~r\d+)?\b/g, id => nameOf(net, id));
const statusBadge = st => (st === 'active' ? badge('Ongoing', 'warn') : st === 'upcoming' ? badge('Upcoming', 'neutral') : badge(sentence(st), 'muted'));
const outages = stations => stations.flatMap(st => st.facilities.filter(f => f.status === 'out_of_service').map(f => ({...f, station: st})));
const facilityLine = f => {
  const last = (f.history || []).filter(x => x.status === 'out_of_service').at(-1);
  const back = f.expected_return ? (f.estimate_passed ? ` Its estimated return (${dateTime(f.expected_return)}) has passed and it has not been restored.`
    : ` Expected back ${dateTime(f.expected_return)} (estimate).`) : ' No return time has been given.';
  return `${f.name} (${f.code}) is out of service${last?.note ? ': ' + last.note.toLowerCase() : ''}, since ${dateTime(f.since)}.${back}`;
};
const kindTitle = f => `${f.station.name} ${sentence(f.kind)} Closure`;

// An alert or outage row, with its versions read from hopline.alerts.get on request.
function alertRow(alert, net) {
  const more = h('div', {class: 'alert-more', hidden: true});
  const toggle = h('button', {type: 'button', class: 'alert-toggle', 'aria-expanded': 'false', 'aria-label': 'Show details for ' + alert.header}, icon('down'));
  toggle.addEventListener('click', async () => {
    const open = toggle.getAttribute('aria-expanded') !== 'true';
    toggle.setAttribute('aria-expanded', String(open)); more.hidden = !open;
    if (open && !more.dataset.loaded) {
      more.textContent = 'Loading…';
      try {
        const a = (await read('hopline.alerts.get', {alert_id: alert.alert_id})).alert;
        more.dataset.loaded = 'true';
        more.replaceChildren(
          a.version.description ? h('p', {}, a.version.description) : null,
          h('dl', {class: 'facts'},
            h('dt', {}, 'In effect'), h('dd', {}, a.version.active_periods.map(p => `${dateTime(p.start)} to ${p.end ? dateTime(p.end) : 'further notice'}`).join('; ')),
            h('dt', {}, 'Cause'), h('dd', {}, sentence(a.version.cause)),
            a.version.replacement_stop_id ? [h('dt', {}, 'Use instead'), h('dd', {}, nameOf(net, a.version.replacement_stop_id))] : null,
            h('dt', {}, 'Updates'), h('dd', {}, h('ol', {class: 'versions'}, a.versions.map(v => h('li', {}, `${dateTime(v.issued_at)} · ${sentence(v.msg_type)}${v.header ? ': ' + v.header : ''}`))))));
      } catch (e) { more.textContent = e.message; }
    }
  });
  return h('li', {class: 'alert-row', 'data-alert': alert.alert_id},
    h('span', {class: 'alert-icon'}, icon(alert.effect === 'significant_delays' ? 'clock' : 'alert')),
    h('div', {class: 'alert-body'}, h('div', {class: 'alert-title'}, h('strong', {}, sentence(alert.effect)), ' ', statusBadge(alert.status)),
      h('p', {}, alert.header), more), toggle);
}
function outageRow(f) {
  return h('li', {class: 'alert-row', 'data-facility': f.facility_id},
    h('span', {class: 'alert-icon'}, facilityIcon(f.kind)),
    h('div', {class: 'alert-body'}, h('div', {class: 'alert-title'}, h('strong', {}, kindTitle(f)), ' ', badge('Ongoing', 'warn')),
      h('p', {}, facilityLine(f))), link('/stops/' + f.station.stop_id + '#facilities', {class: 'alert-toggle', 'aria-label': `${f.station.name} station page`}, icon('chevron')));
}

// ---- Home ----
export async function home(ctx) {
  const net = await loadNetwork(), [routes, stations] = await Promise.all([loadRoutes(net.stops), loadStations(net.stops)]);
  const out = outages(stations), tab = ['routes', 'planner', 'alerts'].includes(ctx.query.get('tab')) ? ctx.query.get('tab') : 'routes';
  const tabs = h('div', {class: 'hero-tabs', role: 'tablist'}, [['routes', 'map', 'Routes'], ['planner', 'pin', 'Trip Planner'], ['alerts', 'alert', 'Alerts']].map(([id, ic, text]) =>
    link(id === 'routes' ? '/' : '/?tab=' + id, {class: 'hero-tab', role: 'tab', 'aria-selected': String(tab === id)}, icon(ic), text)));
  const railOut = r => out.filter(f => r.patterns.some(p => p.stops.some(s => s.stop_id === f.station.stop_id)));
  const statusPanel = h('div', {class: 'status-panel'}, h('h2', {}, icon('rail'), 'Line status'),
    h('ul', {}, routes.map(r => {
      const n = r.alerts.length, fo = r.mode === 'rail' ? railOut(r).length : 0;
      return h('li', {}, link(`/schedules/${r.route_id}/alerts`, {class: 'status-row'}, pill(r),
        h('span', {class: 'status-text'}, h('span', {}, h('span', {class: n ? 'dot dot-warn' : 'dot dot-ok'}), n ? plural(n, 'alert') : 'Normal service'),
          fo ? h('small', {}, plural(fo, 'elevator or escalator', 'elevators or escalators') + ' out') : null), icon('chevron')));
    })));
  let body;
  if (tab === 'routes') {
    body = h('div', {class: 'hero-body'}, h('div', {class: 'mode-tiles'},
      tile('/schedules#subway', 'rail', 'Subway Lines', 'tone-rail'), tile('/schedules#bus', 'bus', 'Bus Routes', 'tone-bus'),
      tile('/stops', 'pin', 'Stations', 'tone-teal'), tile('/alerts/access', 'access', 'Accessibility', 'tone-access'), tile('/fares', 'ticket', 'Fares', 'tone-purple')), statusPanel);
  } else if (tab === 'planner') {
    body = h('div', {class: 'hero-body'}, h('form', {class: 'mini-planner', action: '/trip-planner', 'data-get': 'true'},
      placeInput(net, 'from', 'From', '', 'A'), placeInput(net, 'to', 'To', '', 'B'),
      h('label', {class: 'check'}, h('input', {type: 'checkbox', name: 'access', value: '1'}), 'Prefer step-free routes ', icon('access', 'access-mark')),
      h('button', {type: 'submit', class: 'btn btn-primary'}, 'Get trip suggestions'), placeList(net)), statusPanel);
  } else {
    const count = mode => routes.filter(r => r.mode === mode).reduce((n, r) => n + r.alerts.length, 0);
    body = h('div', {class: 'hero-body'}, h('div', {class: 'mode-tiles'},
      tile('/alerts/subway', 'rail', `Subway (${count('rail')})`, 'tone-rail'), tile('/alerts/bus', 'bus', `Bus (${count('bus')})`, 'tone-bus'),
      tile('/alerts/access', 'access', `Access (${out.length})`, 'tone-access')), statusPanel);
  }
  const row = (title, items) => h('div', {class: 'link-row'}, h('h2', {}, title), h('div', {class: 'link-row-items'}, items.map(([href, ic, text]) => link(href, {class: 'row-link'}, icon(ic), text))));
  return {title: 'Ashford transit', crumbs: null, main: h('div', {class: 'home'}, h('h1', {class: 'sr-only'}, 'Hopline: Ashford Regional Transit'),
    h('div', {class: 'hero'}, picture('/assets/hero-train-snow.jpg', 'A red metro train runs between snowy embankments', 'hero-picture')),
    h('div', {class: 'hero-panel container'}, tabs, body),
    h('div', {class: 'link-rows container'},
      row('Find a location', [['/stops', 'pin', 'Stations and stops'], ['/schedules', 'map', 'Maps and schedules']]),
      row('Fares', [['/fares', 'ticket', 'Fares overview'], ['/fares#reduced', 'card', 'Reduced fares']]),
      row('My Hopline', [['/account/trips', 'star', 'Saved trips'], ['/account/alerts', 'bell', 'Alert subscriptions']])),
    h('div', {class: 'banner'}, picture('/assets/banner-river.jpg', 'A streetcar crosses a long bridge over a wide river', 'banner-picture'),
      h('div', {class: 'banner-card'}, h('p', {class: 'kicker'}, 'Accessibility'), h('h2', {}, 'Step-free trips that know about elevator outages'),
        h('p', {}, 'When an elevator is out, step-free trip suggestions go around it and tell you when it is expected back.'),
        link('/trip-planner?access=1', {class: 'btn btn-secondary'}, 'Plan a step-free trip'))),
    h('div', {class: 'features container'},
      feature('/assets/feature-fares.jpg', 'A ticket machine at a station entrance', 'Fares', 'Add value, buy a monthly pass or set up autoreload',
        'Manage every card on your account, see pending loads and replace a lost card without losing its balance.', '/account'),
      feature('/assets/feature-elevator.jpg', 'An elevator tower on a train platform', 'Accessibility', 'Elevator and escalator status at every station',
        `${out.length ? plural(out.length, 'elevator or escalator', 'elevators and escalators') + ' out of service right now.' : 'Every elevator and escalator is working right now.'} Subscribe to hear about outages on your trips.`, '/alerts/access')))};
}
const tile = (href, ic, text, tone) => link(href, {class: 'mode-tile'}, h('span', {class: `mode-icon ${tone}`}, icon(ic)), h('span', {}, text));
const feature = (src, alt, kicker, title, text, href) => h('article', {class: 'feature'}, picture(src, alt, 'feature-picture'),
  h('p', {class: 'kicker'}, kicker), h('h3', {}, link(href, {}, title)), h('p', {}, text));

// ---- Trip planner ----
function placeList(net) {
  return h('datalist', {id: 'hopline-places'}, net.places.map(p => h('option', {value: p.name})), net.stops.filter(s => !net.places.some(p => p.name === s.name)).map(s => h('option', {value: s.name})));
}
function placeInput(net, name, label, value, letter) {
  return h('label', {class: 'field place-field'}, h('span', {class: 'field-label'}, label),
    h('span', {class: 'place-box'}, h('span', {class: 'place-letter', 'aria-hidden': 'true'}, letter),
      h('input', {type: 'text', name, value: value || '', list: 'hopline-places', autocomplete: 'off', placeholder: name === 'from' ? 'Choose an origin location' : 'Choose a destination location', 'data-field': name})));
}
const knownPlace = (net, id) => net.places.some(p => p.place_id === id) || net.stops.some(s => s.stop_id === id);
// Names typed or chosen in the form become place or stop IDs; anything else is passed as typed, and the planner says so.
export function resolvePlace(net, text) {
  const t = String(text || '').trim(), low = t.toLowerCase();
  return net.places.find(p => p.name.toLowerCase() === low)?.place_id || net.stops.find(s => s.name.toLowerCase() === low)?.stop_id || t;
}
const highlightStops = (routes, it) => {
  const ids = [];
  for (const l of it.legs.filter(x => x.kind === 'ride')) {
    const r = routes.find(x => x.route_id === l.route_id), p = r?.patterns.find(q => {
      const i = q.stops.findIndex(s => s.stop_id === l.from_stop_id), j = q.stops.findIndex(s => s.stop_id === l.to_stop_id); return i >= 0 && j > i; });
    if (!p) { ids.push(l.from_stop_id, l.to_stop_id); continue; }
    const i = p.stops.findIndex(s => s.stop_id === l.from_stop_id), j = p.stops.findIndex(s => s.stop_id === l.to_stop_id);
    ids.push(...p.stops.slice(i, j + 1).map(s => s.stop_id));
  }
  return ids;
};

export async function planner(ctx) {
  const q = ctx.query, net = await loadNetwork(), routes = await loadRoutes(net.stops), asOf = net.asOf, here = parts(asOf);
  const from = resolvePlace(net, q.get('from')), to = resolvePlace(net, q.get('to')), // IDs, or names as the home form sends them
    when = ['now', 'leave', 'arrive'].includes(q.get('when')) ? q.get('when') : 'now';
  const date = q.get('date') || here.date, time = q.get('time') || here.time, modes = q.get('modes') || 'all', access = q.get('access') === '1';
  const err = errorBox();
  const whenRadio = (v, text) => h('label', {class: 'seg'}, h('input', {type: 'radio', name: 'when', value: v, checked: when === v}), h('span', {}, text));
  const dates = Array.from({length: 7}, (_, i) => addDays(here.date, i));
  const form = h('form', {class: 'planner-form', action: '/trip-planner', novalidate: true},
    h('div', {class: 'planner-grid'},
      h('div', {class: 'planner-col'}, placeInput(net, 'from', 'From', from && nameOf(net, from), 'A'),
        h('fieldset', {class: 'when'}, h('legend', {}, 'When'), h('div', {class: 'segmented'}, whenRadio('now', 'Now'), whenRadio('leave', 'Leave at'), whenRadio('arrive', 'Arrive by')),
          h('div', {class: 'when-time'},
            field('Date', h('select', {name: 'date', 'data-field': 'date'}, dates.map(d => h('option', {value: d, selected: d === date}, longDay(zoned(d, '12:00')))))),
            field('Time', h('input', {type: 'time', name: 'time', value: time, 'data-field': 'time'}))))),
      h('button', {type: 'button', class: 'swap', 'aria-label': 'Swap origin and destination', onclick: () => {
        const a = form.querySelector('[name=from]'), b = form.querySelector('[name=to]'); [a.value, b.value] = [b.value, a.value]; }}, icon('swap')),
      h('div', {class: 'planner-col'}, placeInput(net, 'to', 'To', to && nameOf(net, to), 'B'),
        field('Modes', h('select', {name: 'modes', 'data-field': 'modes'}, [['all', 'All modes'], ['rail', 'Subway only'], ['bus', 'Bus only']].map(([v, t]) => h('option', {value: v, selected: modes === v}, t)))),
        h('label', {class: 'check'}, h('input', {type: 'checkbox', name: 'access', value: '1', checked: access, 'data-field': 'access'}), 'Prefer step-free routes ', icon('access', 'access-mark'))),
      placeList(net)),
    err, h('div', {class: 'form-actions'}, h('button', {type: 'submit', class: 'btn btn-primary'}, 'Get trip suggestions')));
  form.addEventListener('submit', e => {
    e.preventDefault();
    const f = new FormData(form), a = resolvePlace(net, f.get('from')), b = resolvePlace(net, f.get('to'));
    if (!a || !b) { showError(err, {message: !a ? 'Choose an origin location.' : 'Choose a destination location.', code: 'missing'}); return; }
    const unknown = [a, b].find(x => !knownPlace(net, x));
    if (unknown) { showError(err, {message: `We could not find a place or stop called "${unknown}". Choose one from the list.`, code: 'place_not_found'}); return; }
    const p = new URLSearchParams({from: a, to: b, when: f.get('when') || 'now'});
    if (p.get('when') !== 'now') { p.set('date', f.get('date')); p.set('time', f.get('time')); }
    if (f.get('modes') !== 'all') p.set('modes', f.get('modes'));
    if (f.get('access')) p.set('access', '1');
    ctx.go('/trip-planner?' + p);
  });
  const note = h('div', {class: 'note'}, icon('info'), h('p', {}, h('strong', {}, 'Elevator outages: '),
    'step-free suggestions are planned around elevators and escalators that are out of service right now, and say when a return time is only an estimate.'));
  const head = h('div', {class: 'container page'}, h('h1', {}, 'Trip Planner'), form, note);
  if (!from || !to) {
    head.append(networkMap({routes, label: 'Map of Ashford with every line', height: 500}));
    return {title: 'Trip Planner', crumbs: [['Trip Planner']], main: head};
  }
  const args = {from, to, step_free: access};
  const at = when === 'now' ? asOf : zoned(date, time);
  if (when === 'arrive') args.arrive_by = at; else args.depart_at = at;
  if (modes !== 'all') args.avoid_modes = [modes === 'rail' ? 'bus' : 'rail'];
  let plan;
  try { plan = await read('hopline.trips.plan', args); }
  catch (e) {
    const bad = [from, to].find(x => !knownPlace(net, x));
    showError(err, bad ? {message: `We could not find a place or stop called "${bad}". Choose one from the list.`, code: e.code} : e);
    head.append(networkMap({routes, label: 'Map of Ashford with every line', height: 500}));
    return {title: 'Trip Planner', crumbs: [['Trip Planner']], main: head};
  }
  const its = plan.itineraries || [];
  const map = h('div', {class: 'results-map'}, networkMap({routes, markers: [{stop_id: stopFor(net, from), label: 'A'}, {stop_id: stopFor(net, to), label: 'B'}],
    highlight: its[0] ? highlightStops(routes, its[0]) : null, label: `Map of the trip from ${nameOf(net, from)} to ${nameOf(net, to)}`, height: 500}));
  const setMap = it => map.replaceChildren(networkMap({routes, markers: [{stop_id: stopFor(net, from), label: 'A'}, {stop_id: stopFor(net, to), label: 'B'}],
    highlight: highlightStops(routes, it), label: `Map of the trip from ${nameOf(net, from)} to ${nameOf(net, to)}`, height: 500}));
  const tags = tagsFor(its);
  const list = h('div', {class: 'itineraries'}, h('h2', {class: 'results-count'}, its.length ? `${plural(its.length, access ? 'step-free route' : 'route')}` : 'No trips found'),
    its.length ? its.map((it, i) => itinerary(it, i, tags[i], setMap, net)) : empty('No trip suggestions', 'Try another time, allow more walking or transfers, or turn off step-free.'));
  const results = h('section', {class: 'results', 'aria-label': 'Trip suggestions'},
    h('h2', {class: 'results-title'}, `Trips from ${nameOf(net, from)} to ${nameOf(net, to)}`),
    h('p', {class: 'muted'}, `${when === 'arrive' ? 'Arriving by' : 'Leaving at'} ${clock(at)} on ${longDay(at)}${access ? ' · step-free only' : ''}`),
    h('div', {class: 'results-grid'}, list, map),
    plan.blockers?.length ? h('div', {class: 'blockers'}, h('h3', {}, icon('alert'), 'Avoided because of'), h('ul', {}, plan.blockers.map(b => h('li', {}, blockerText(net, b))))) : null);
  head.append(results);
  return {title: 'Trip Planner', crumbs: [['Trip Planner']], main: head};
}
const stopFor = (net, id) => net.places.find(p => p.place_id === id)?.nearby_stops[0]?.stop_id || id;
function tagsFor(its) {
  const tags = its.map(() => null);
  if (its.length > 1) {
    const by = f => its.reduce((best, it, i) => (f(it) < f(its[best]) ? i : best), 0);
    tags[by(it => Date.parse(it.arrive))] = 'Earliest arrival';
    const fewest = by(it => it.transfers * 1000 + it.duration_min); if (!tags[fewest]) tags[fewest] = 'Fewest transfers';
    const walk = by(it => it.walk_m); if (!tags[walk]) tags[walk] = 'Least walking';
  }
  return tags;
}
function blockerText(net, b) {
  if (b.kind === 'facility') return `${b.code} at ${nameOf(net, b.stop_id)} is out of service` + (b.reason === 'estimate_passed'
    ? `; its estimated return (${dateTime(b.expected_return)}) has passed with no restoration` : b.expected_return ? `, expected back ${dateTime(b.expected_return)} (estimate)` : '');
  if (b.kind === 'trip') return `A ${b.route || 'scheduled'} trip ${b.reason === 'cancelled' ? 'is cancelled' : 'skips ' + nameOf(net, b.stop_id)}`;
  return `${nameOf(net, b.stop_id)} is closed`;
}
function itinerary(it, i, tag, setMap, net) {
  const rides = it.legs.filter(l => l.kind === 'ride');
  const legs = h('ol', {class: 'legs', hidden: true}, it.legs.map(l => legItem(l)));
  const details = h('button', {type: 'button', class: 'link-button details', 'aria-expanded': 'false'}, 'Details');
  details.addEventListener('click', () => { const open = legs.hidden; legs.hidden = !open; details.setAttribute('aria-expanded', String(open)); details.textContent = open ? 'Hide details' : 'Details'; if (open) setMap(it); });
  const bases = [...new Set(it.fare.rides.map(r => r.basis))].filter(b => b !== 'fare');
  return h('article', {class: 'itinerary', 'data-itinerary': i, 'aria-label': `Trip ${i + 1}`},
    tag ? h('span', {class: 'itinerary-tag'}, tag) : null,
    h('div', {class: 'itinerary-head'}, h('strong', {}, `${clock(it.depart)} – ${clock(it.arrive)}`), h('strong', {}, duration(it.duration_min))),
    h('div', {class: 'itinerary-routes'}, rides.length ? rides.map(l => h('span', {class: `pill tone-${l.mode === 'bus' ? 'bus' : (l.route.split(' ')[0] || '').toLowerCase()}`}, l.mode === 'bus' ? l.route.replace(/^Bus /, '') : l.route.split(' ').map(w => w[0]).join('')))
      : h('span', {class: 'pill tone-walk'}, icon('walk'), duration(it.duration_min))),
    h('p', {class: 'itinerary-facts'}, it.step_free ? h('span', {class: 'fact'}, icon('access', 'access-mark'), 'Step-free') : h('span', {class: 'fact warn'}, 'Not step-free'),
      h('span', {class: 'fact'}, icon('walk'), miles(it.walk_m)), h('span', {class: 'fact'}, icon('ticket'), it.fare.total_cents ? money(it.fare.total_cents) : 'Free',
        bases.length ? ` (${bases.map(words).join(', ')})` : ''), h('span', {class: 'fact'}, plural(it.transfers, 'transfer'))),
    it.uses_estimates?.length ? h('p', {class: 'estimate'}, icon('clock'), `Relies on an estimated return: ${it.uses_estimates.map(e => `${e.code}, expected back ${dateTime(e.expected_return)}`).join('; ')}`) : null,
    h('div', {class: 'itinerary-foot'}, details), legs);
}
function legItem(l) {
  if (l.kind === 'walk') {
    const via = (l.pathways || []).filter(p => p.facility_id).map(p => `${words(p.mode)} ${p.facility_id.replace(/^fac-([a-z]+)(\d+)$/, (m, k, n) => k.toUpperCase() + '-' + n)}`);
    return h('li', {class: 'leg leg-walk'}, icon('walk'), h('div', {}, h('strong', {}, `Walk ${miles(l.length_m)}`, ` · ${l.minutes} min`),
      h('p', {}, l.from === l.to ? `Inside ${l.from}` : `${l.from} to ${l.to}`, via.length ? ` · by ${via.join(', ')}` : '', l.step_free ? '' : ' · has stairs')));
  }
  return h('li', {class: 'leg leg-ride'}, modeIcon(l.mode), h('div', {}, h('strong', {}, l.route),
    h('p', {}, `${clock(l.departure)} ${l.from} → ${clock(l.arrival)} ${l.to}`, l.delay_min ? h('span', {class: 'late'}, ` · ${l.delay_min} min late`) : '', l.moved_stop ? ' · boards at a moved stop' : '')));
}

// ---- Schedules index ----
export async function schedules() {
  const net = await loadNetwork(), routes = await loadRoutes(net.stops);
  const rail = routes.filter(r => r.mode !== 'bus'), bus = routes.filter(r => r.mode === 'bus');
  const ends = r => [...new Set(r.patterns.map(p => p.headsign.replace(/ \(from .*\)$/, '')))].join(' – ');
  return {title: 'Schedules & Maps', crumbs: [['Schedules & Maps']], main: h('div', {class: 'container page'},
    h('h1', {}, 'Schedules & Maps'),
    h('section', {class: 'section', id: 'subway'}, h('h2', {}, icon('rail'), 'Subway'), h('div', {class: 'line-tiles'}, rail.map(r =>
      link('/schedules/' + r.route_id, {class: `line-tile tone-${routeTone(r)}`}, h('span', {class: 'line-tile-name'}, r.name), h('small', {}, ends(r)))))),
    h('section', {class: 'section', id: 'bus'}, h('h2', {}, icon('bus'), 'Bus'), h('ul', {class: 'route-list'}, bus.map(r =>
      h('li', {}, link('/schedules/' + r.route_id, {class: 'route-row'}, pill(r), h('span', {}, ends(r)), icon('chevron')))))),
    h('section', {class: 'section'}, h('h2', {}, icon('map'), 'System map'), networkMap({routes, label: 'System map of every Ashford line', height: 520})))};
}

// ---- Line page and line alerts ----
function lineBand(r, active, alertCount) {
  return h('div', {class: `line-band tone-${routeTone(r)}`}, h('div', {class: 'container'},
    h('h1', {}, modeIcon(r.mode), r.name),
    h('nav', {class: 'band-tabs', 'aria-label': r.name + ' pages'},
      link(`/schedules/${r.route_id}/line`, {class: 'band-tab', 'aria-current': active === 'line' ? 'page' : null}, 'Schedules & Maps'),
      link(`/schedules/${r.route_id}/alerts`, {class: 'band-tab', 'aria-current': active === 'alerts' ? 'page' : null}, 'Alerts ', h('span', {class: 'count'}, String(alertCount))))));
}
async function lineData(ctx) {
  const net = await loadNetwork(), routes = await loadRoutes(net.stops), r = routes.find(x => x.route_id === ctx.params[0]);
  if (!r) throw new Error('There is no line or route with that name.');
  const ids = [...new Set(r.patterns.flatMap(p => p.stops.map(s => s.stop_id)))];
  const stations = await loadStations(net.stops.filter(s => ids.includes(s.stop_id)));
  const out = outages(stations);
  return {net, routes, r, stations, out, count: r.alerts.length + out.length};
}
const crumbsFor = (r, last) => [['Schedules & Maps', '/schedules'], [r.mode === 'bus' ? 'Bus' : 'Subway', '/schedules#' + (r.mode === 'bus' ? 'bus' : 'subway')], [r.name, last ? `/schedules/${r.route_id}/line` : null], ...(last ? [[last]] : [])];

export async function line(ctx) {
  const {net, routes, r, stations, out, count} = await lineData(ctx);
  const dirs = r.patterns.filter(p => !/\(from /.test(p.headsign));
  const dir = dirs.find(p => p.direction === ctx.query.get('dir')) || dirs[0];
  const other = dirs.find(p => p !== dir);
  const outAt = id => out.filter(f => f.station.stop_id === id);
  const search = h('input', {type: 'search', placeholder: 'Search for a station', 'aria-label': 'Search for a station on this line', 'data-field': 'station-search'});
  const items = dir.stops.map((st, i) => {
    const stop = net.stops.find(x => x.stop_id === st.stop_id), conn = (stop?.routes || []).filter(id => id !== r.route_id).map(id => routes.find(x => x.route_id === id)).filter(Boolean);
    const stepFree = stations.find(x => x.stop_id === st.stop_id)?.step_free ?? true, broken = outAt(st.stop_id);
    const box = h('div', {class: 'departures-box', hidden: true});
    const btn = h('button', {type: 'button', class: 'link-button', 'aria-expanded': 'false'}, 'View departures');
    btn.addEventListener('click', async () => {
      const open = btn.getAttribute('aria-expanded') !== 'true';
      btn.setAttribute('aria-expanded', String(open)); box.hidden = !open; btn.textContent = open ? 'Hide departures' : 'View departures';
      if (open && !box.dataset.loaded) {
        box.textContent = 'Loading…';
        try {
          const from = now() || net.asOf, d = (await read('hopline.departures.list', {stop_id: st.stop_id, from, to: new Date(Date.parse(from) + 3 * 3600e3).toISOString()})).departures
            .filter(x => x.route_id === r.route_id && x.direction === dir.direction).slice(0, 5);
          box.dataset.loaded = 'true';
          box.replaceChildren(d.length ? h('ul', {class: 'times'}, d.map(x => h('li', {}, h('strong', {}, clock(x.estimate || x.scheduled)), ` to ${x.headsign}`,
            x.status !== 'scheduled' ? h('span', {class: 'late'}, ` · ${x.delay_min ? x.delay_min + ' min late' : words(x.status)}`) : ''))) : h('p', {class: 'muted'}, 'No more departures in the next 3 hours.'));
        } catch (e) { box.textContent = e.message; }
      }
    });
    return h('li', {class: 'diagram-stop' + (i === 0 || i === dir.stops.length - 1 ? ' terminal' : ''), 'data-name': st.name.toLowerCase()},
      h('span', {class: `diagram-dot tone-${routeTone(r)}`}),
      h('div', {class: 'diagram-body'},
        h('div', {class: 'diagram-main'}, link('/stops/' + st.stop_id, {class: 'diagram-name'}, st.name),
          conn.length ? h('div', {class: 'diagram-conn'}, conn.map(c => pill(c))) : null,
          h('p', {class: 'diagram-meta'}, i === 0 ? 'First stop' : `${st.offset_min} min from ${dir.stops[0].name}`)),
        h('div', {class: 'diagram-action'}, btn),
        h('div', {class: 'diagram-side'}, h('span', {class: 'diagram-icons'}, stepFree ? h('span', {class: 'mini-badge', title: 'Step-free'}, icon('access')) : null,
          broken.length ? h('span', {class: 'mini-badge warn', title: broken.map(f => f.code + ' out of service').join(', ')}, icon('elevator')) : null),
          h('span', {class: 'diagram-time'}, i === 0 ? 'Start' : `+${st.offset_min} min`)),
        box));
  });
  const list = h('ol', {class: 'line-diagram'}, items);
  search.addEventListener('input', () => { const t = search.value.trim().toLowerCase(); for (const li of items) li.hidden = !!t && !li.dataset.name.includes(t); });
  const freq = h('table', {class: 'table'}, h('thead', {}, h('tr', {}, h('th', {}, 'Day'), h('th', {}, 'First'), h('th', {}, 'Last'), h('th', {}, 'Every'))),
    h('tbody', {}, ['weekday', 'saturday', 'sunday'].map(k => { const f = dir.frequencies[k] || []; return h('tr', {}, h('td', {}, sentence(k)),
      h('td', {}, f[0] ? ampm(f[0].start) : '—'), h('td', {}, f.length ? ampm(f.at(-1).end) : 'No service'), h('td', {}, f.length ? [...new Set(f.map(x => x.headway_min + ' min'))].join(', ') : '—')); })));
  const headway = dir.frequencies.weekday?.[0]?.headway_min;
  const fares = has('hopline.fares.products') ? (await read('hopline.fares.products')).fares : null;
  const sub = await subscribeControl(ctx, {kind: 'route', id: r.route_id}, `Get alerts for ${r.name}`);
  const aside = h('aside', {class: 'line-aside'},
    h('figure', {class: 'aside-feature'}, picture(r.mode === 'bus' ? '/assets/feature-bus.jpg' : '/assets/line-platform.jpg', r.mode === 'bus' ? 'A low-floor bus at a stop with its wheelchair ramp down' : 'A train arrives at a long, level platform with a tactile edge strip', 'aside-picture'),
      h('figcaption', {}, h('p', {class: 'kicker'}, 'Service'), h('h3', {}, `${r.name}: every ${headway || '—'} minutes on weekdays`),
        h('p', {}, `${dir.stops[0].name} to ${dir.stops.at(-1).name} takes about ${dir.stops.at(-1).offset_min} minutes. ${plural(dir.stops.length, 'stop')} in this direction.`))),
    h('details', {class: 'accordion', open: true}, h('summary', {}, 'Service hours'), freq),
    fares ? h('details', {class: 'accordion'}, h('summary', {}, 'Fares'), h('p', {}, `${r.mode === 'bus' ? 'Bus' : 'Subway'} fare ${money(r.mode === 'bus' ? fares.bus_cents : fares.rail_cents)}. ${fares.transfer}`), link('/fares', {}, 'All fares')) : null,
    h('details', {class: 'accordion'}, h('summary', {}, 'Alerts by message'), sub));
  return {title: r.name, crumbs: crumbsFor(r), band: lineBand(r, 'line', count), main: h('div', {class: 'container page line-page'},
    h('div', {class: 'line-main'}, h('h2', {}, 'Stations & Departures'),
      h('div', {class: 'direction-box'}, h('div', {}, h('small', {}, 'Toward'), h('strong', {}, dir.headsign)),
        other ? link(`/schedules/${r.route_id}/line?dir=${other.direction}`, {class: 'btn btn-primary'}, icon('swap'), 'Change direction') : null),
      h('div', {class: 'search-box'}, search, icon('search')), list,
      networkMap({routes: [r], label: `Map of ${r.name}`, height: 460})), aside)};
}

export async function lineAlerts(ctx) {
  const {net, r, out, count} = await lineData(ctx);
  const service = r.alerts, elevators = out;
  const jump = (id, text, n) => h('li', {}, link('#' + id, {class: 'jump-link'}, h('span', {}, text), h('span', {class: n ? 'count on' : 'count'}, String(n))));
  return {title: r.name + ' alerts', crumbs: crumbsFor(r, 'Alerts'), band: lineBand(r, 'alerts', count), main: h('div', {class: 'container page two-col'},
    h('aside', {class: 'jump'}, h('h2', {}, 'Jump to'), h('ul', {}, jump('service', 'Service', service.length), jump('access', 'Elevator & Escalator', elevators.length))),
    h('div', {class: 'col-main'}, h('h2', {class: 'h1-like'}, 'Alerts'),
      h('section', {id: 'service', class: 'alert-group'}, h('h3', {}, 'Service'), service.length ? h('ul', {class: 'alert-list'}, service.map(a => alertRow(a, net))) : h('p', {class: 'muted'}, 'No service alerts')),
      h('section', {id: 'access', class: 'alert-group'}, h('h3', {}, 'Elevator & Escalator'), elevators.length ? h('ul', {class: 'alert-list'}, elevators.map(outageRow)) : h('p', {class: 'muted'}, 'No elevator or escalator alerts'))))};
}

// ---- Stations ----
export async function stations() {
  const net = await loadNetwork(), [routes, list] = await Promise.all([loadRoutes(net.stops), loadStations(net.stops)]);
  const rt = id => routes.find(r => r.route_id === id);
  const stops = net.stops.filter(s => s.kind !== 'station');
  return {title: 'Stations', crumbs: [['Stations']], main: h('div', {class: 'container page'}, h('h1', {}, 'Stations'),
    h('ul', {class: 'station-list'}, list.map(st => {
      const els = st.facilities.filter(f => f.kind === 'elevator'), ok = els.filter(f => f.status !== 'out_of_service').length;
      return h('li', {}, link('/stops/' + st.stop_id, {class: 'station-row'}, h('span', {class: 'station-name'}, st.name), h('span', {class: 'pills'}, st.routes.map(id => rt(id) && pill(rt(id)))),
        h('span', {class: 'station-meta'}, st.step_free ? h('span', {class: 'fact'}, icon('access', 'access-mark'), 'Step-free') : h('span', {class: 'fact warn'}, 'Stairs only'),
          els.length ? badge(`Elevators ${ok} of ${els.length} working`, ok < els.length ? 'warn' : 'ok') : badge('No elevators', 'muted')), icon('chevron')));
    })),
    h('h2', {}, 'Bus and street stops'),
    h('ul', {class: 'stop-grid'}, stops.map(st => h('li', {}, link('/stops/' + st.stop_id, {class: 'stop-chip'}, h('span', {}, st.name), h('span', {class: 'pills'}, st.routes.map(id => rt(id) && pill(rt(id))))))))) };
}

export async function station(ctx) {
  const net = await loadNetwork(), routes = await loadRoutes(net.stops);
  const st = (await read('hopline.stops.get', {stop_id: ctx.params[0]})).stop, rt = id => routes.find(r => r.route_id === id);
  const from = net.asOf, deps = (await read('hopline.departures.list', {stop_id: st.stop_id, from, to: new Date(Date.parse(from) + 3600e3).toISOString()})).departures;
  const groups = new Map();
  for (const d of deps) { const k = d.route_id + '|' + d.headsign; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(d); }
  const byRoute = new Map();
  for (const [k, list] of groups) { const id = k.split('|')[0]; if (!byRoute.has(id)) byRoute.set(id, []); byRoute.get(id).push(list); }
  const departures = h('div', {class: 'departures'}, byRoute.size ? [...byRoute].map(([id, lists]) => h('section', {class: 'dep-group'},
    h('h3', {class: `dep-head tone-${routeTone(rt(id) || {mode: 'rail'})}`}, modeIcon(rt(id)?.mode), rt(id)?.name || id),
    h('ul', {}, lists.map(list => h('li', {class: 'dep-row'}, h('strong', {}, list[0].headsign),
      h('span', {}, list.slice(0, 3).map(d => d.status === 'scheduled' || d.status === 'delayed' ? (m => (m ? `${m} min` : 'Now'))(Math.max(0, Math.round((Date.parse(d.estimate) - Date.parse(from)) / 60000))) : words(d.status)).join(', '),
        list.some(d => d.delay_min) ? h('span', {class: 'late'}, ' · delayed') : '')))))) : empty('No departures in the next hour', 'Service may not have started yet.'));
  const els = st.facilities.filter(f => f.kind === 'elevator'), esc = st.facilities.filter(f => f.kind === 'escalator'), ramps = st.facilities.filter(f => f.kind === 'ramp');
  const working = list => list.filter(f => f.status !== 'out_of_service').length;
  const out = st.facilities.filter(f => f.status === 'out_of_service').map(f => ({...f, station: st}));
  const sub = await subscribeControl(ctx, {kind: 'stop', id: st.stop_id}, 'Get alerts for this station');
  const info = (ic, title, badgeNode, text, href) => h(href ? 'a' : 'div', {class: 'info-card' + (href ? ' info-link' : ''), href: href || null},
    h('div', {class: 'info-body'}, h('h3', {}, icon(ic), title, badgeNode ? ' ' : '', badgeNode), h('p', {}, text)), href ? h('span', {class: 'info-arrow'}, icon('chevron')) : null);
  const band = h('div', {class: 'station-band'}, h('div', {class: 'container station-band-row'}, h('h1', {}, st.name),
    h('span', {class: 'pills'}, st.routes.map(id => rt(id) && pill(rt(id), true)), st.step_free ? h('span', {class: 'pill tone-access big', title: 'Step-free station'}, icon('access')) : null)));
  return {title: st.name, crumbs: [['Stations', '/stops'], [st.name]], band, main: h('div', {class: 'container page'},
    st.alerts.length || out.length ? h('ul', {class: 'alert-list station-alerts'}, st.alerts.map(a => alertRow(a, net)), out.map(outageRow)) : null,
    h('div', {class: 'station-panel'}, departures, h('div', {class: 'station-map'}, networkMap({routes: routes.filter(r => st.routes.includes(r.route_id)), focus: st.stop_id, label: `Map around ${st.name}`, height: 500}))),
    h('h2', {class: 'h1-like'}, st.kind === 'station' ? 'Station Information' : 'Stop Information'),
    h('p', {class: 'muted'}, `${st.routes.map(id => rt(id)?.name).filter(Boolean).join(', ')} · ${st.step_free ? 'step-free from street to every platform' : 'stairs between the street and some platforms'}`),
    h('div', {class: 'info-grid'},
      els.length ? info('elevator', 'Elevators', badge(`${working(els)} of ${els.length} working`, working(els) < els.length ? 'warn' : 'ok'), 'See each elevator below.', '#facilities') : info('elevator', 'Elevators', badge('None', 'muted'), st.kind === 'station' ? 'This station has no elevators.' : 'Street-level stop; no elevator is needed.'),
      esc.length ? info('escalator', 'Escalators', badge(`${working(esc)} of ${esc.length} working`, working(esc) < esc.length ? 'warn' : 'ok'), 'See each escalator below.', '#facilities') : info('escalator', 'Escalators', badge('None', 'muted'), 'This stop has no escalators.'),
      info('access', 'Accessibility', null, st.step_free ? 'Step-free routes between the street and the platforms.' : 'Some platforms are reached only by stairs.', '/alerts/access'),
      ramps.length ? info('ramp', 'Ramps', badge(`${working(ramps)} of ${ramps.length} working`, working(ramps) < ramps.length ? 'warn' : 'ok'), 'Ramps link the entrances and the platforms.', '#facilities') : null,
      info('ticket', 'Fare options', null, 'Tap a Hopline card at the gate or on the bus. See fares and passes.', '/fares'),
      info('pin', 'Trip Planner', null, `Plan a trip starting at ${st.name}.`, '/trip-planner?from=' + encodeURIComponent(st.stop_id))),
    h('div', {class: 'station-sub'}, sub),
    st.facilities.length ? h('section', {class: 'section', id: 'facilities'}, h('h2', {}, 'Elevators, escalators and ramps'),
      h('ul', {class: 'facility-list'}, st.facilities.map(f => h('li', {class: 'facility-row' + (f.status === 'out_of_service' ? ' out' : ''), 'data-facility': f.facility_id}, facilityIcon(f.kind),
        h('div', {}, h('strong', {}, `${f.code} · ${f.name}`), h('p', {}, f.status === 'out_of_service' ? facilityLine({...f, station: st}) : 'In service')),
        f.status === 'out_of_service' ? badge('Out of service', 'warn') : badge('Working', 'ok'))))) : null)};
}

// A subscription button: creates a subscription for the target, or links to the existing one.
async function subscribeControl(ctx, target, text) {
  if (!has('hopline.subscriptions.create')) return null;
  const subs = (await read('hopline.subscriptions.list')).subscriptions;
  const existing = subs.find(s => s.target.kind === target.kind && s.target.id === target.id);
  if (existing) return h('p', {class: 'subscribed'}, icon('bell'), existing.status === 'paused' ? 'Your alerts for this are paused. ' : 'You get alerts for this. ', link('/account/alerts#' + existing.subscription_id, {}, 'Manage alerts'));
  const err = errorBox();
  const btn = h('button', {type: 'button', class: 'btn btn-secondary'}, icon('bell'), text);
  btn.addEventListener('click', () => ctx.perform('hopline.subscriptions.create', {target, delivery: 'in_app'}, {error: err, control: btn, done: 'Alert subscription created.'}));
  return h('div', {class: 'subscribe'}, btn, err);
}

// ---- Alerts ----
export async function alerts(ctx) {
  const mode = ctx.params[0] || 'subway';
  const net = await loadNetwork(), [routes, list] = await Promise.all([loadRoutes(net.stops), loadStations(net.stops)]);
  const tabs = h('nav', {class: 'mode-tabs', 'aria-label': 'Alert types'}, [['subway', 'rail', 'Subway', 'tone-rail'], ['bus', 'bus', 'Bus', 'tone-bus'], ['access', 'access', 'Access', 'tone-access']].map(([id, ic, text, tone]) =>
    link('/alerts/' + id, {class: 'mode-tab', 'aria-current': id === mode ? 'page' : null}, h('span', {class: `mode-icon ${tone}`}, icon(ic)), text)));
  let content;
  if (mode === 'access') {
    const out = outages(list), byStation = [...new Set(out.map(f => f.station.stop_id))];
    content = out.length ? byStation.map(id => { const fs = out.filter(f => f.station.stop_id === id); return h('section', {class: 'alert-group'}, h('h2', {}, link('/stops/' + id, {}, fs[0].station.name)), h('ul', {class: 'alert-list'}, fs.map(outageRow))); })
      : [empty('No elevator, escalator or ramp outages', `All ${plural(list.reduce((n, s) => n + s.facilities.length, 0), 'facility', 'facilities')} at ${plural(list.length, 'station')} are working.`)];
  } else {
    const rs = routes.filter(r => (mode === 'bus') === (r.mode === 'bus'));
    const current = (await read('hopline.alerts.list')).alerts.filter(a => ['active', 'upcoming'].includes(a.status));
    content = rs.map(r => { const mine = current.filter(a => a.informed.route_ids.includes(r.route_id));
      return h('section', {class: 'alert-group'}, h('h2', {}, link(`/schedules/${r.route_id}/alerts`, {class: 'group-link'}, pill(r), r.name)),
        mine.length ? h('ul', {class: 'alert-list'}, mine.map(a => alertRow(a, net))) : h('p', {class: 'muted normal'}, h('span', {class: 'dot dot-ok'}), 'Normal service')); });
  }
  return {title: 'Alerts', crumbs: [['Alerts']], main: h('div', {class: 'container page'}, h('h1', {}, 'Alerts'),
    h('div', {class: 'two-col alerts-layout'},
      h('aside', {class: 'promo'}, h('h2', {}, 'Get alerts by message'), h('p', {}, 'Tell us about your regular trips and get alerts about them, at the times you choose.'),
        link('/account/alerts/new', {class: 'btn btn-light'}, 'Create an alert'), link('/account/alerts', {class: 'btn btn-outline-light'}, 'Manage my alerts'),
        picture('/assets/alerts-phone.svg', 'A phone showing a Hopline alert message', 'promo-picture')),
      h('div', {class: 'col-main'}, tabs, ...content)))};
}

// ---- Fares ----
export async function fares() {
  const f = await read('hopline.fares.products'), fr = f.fares;
  const card = (title, price, text) => h('div', {class: 'fare-card'}, h('h3', {}, title), h('p', {class: 'price'}, price), h('p', {}, text));
  return {title: 'Fares', crumbs: [['Fares']], main: h('div', {class: 'container page fares-page'}, h('h1', {}, 'Fares'),
    h('div', {class: 'fare-hero'}, picture('/assets/feature-fares.jpg', 'A ticket machine at a station entrance', 'fare-picture'),
      h('div', {}, h('p', {class: 'lead'}, 'One Hopline card works on every train and bus in Ashford. Tap at the gate or when you board; transfers and the weekly cap are applied automatically.'),
        link('/account', {class: 'btn btn-primary'}, 'Manage my cards'))),
    h('div', {class: 'fare-cards'}, card('Subway', money(fr.rail_cents), 'One ride on the Blue or Red Line.'), card('Bus', money(fr.bus_cents), 'One ride on any Ashford bus route.'),
      ...f.products.map(p => card('Monthly pass', money(p.price_cents), p.description)), card('Weekly cap', money(fr.weekly_cap_cents), `Once you pay this much in a week, the rest of the week is free (${fr.weekly_cap_window}).`)),
    section('Transfers', h('p', {}, fr.transfer)),
    h('section', {class: 'section', id: 'reduced'}, h('h2', {}, 'Reduced fares'), h('p', {}, fr.reduced),
      h('ul', {class: 'bullets'}, f.reduced_fare_programs.map(p => h('li', {}, sentence(p) + ' program'))), h('p', {}, 'Apply from the card you want it on: ', link('/account', {}, 'My cards'), '.')),
    section('Lost or stolen cards', h('p', {}, `Report a registered card lost and its balance moves to a replacement card. The replacement fee is ${money(f.replacement_fee_cents)}.`)),
    section('Low balance', h('p', {}, fr.negative_balance)))};
}

// ---- Search ----
export async function search(ctx) {
  const q = (ctx.query.get('q') || '').trim();
  const r = await read('hopline.places.search', q ? {query: q} : {}), all = await loadNetwork(), routes = await loadRoutes(all.stops);
  const lines = routes.filter(x => q && (x.name.toLowerCase().includes(q.toLowerCase()) || x.short_name === q.toLowerCase()));
  const total = lines.length + r.stops.length + r.places.length;
  return {title: 'Search', crumbs: [['Search']], main: h('div', {class: 'container page'}, h('h1', {}, q ? `Results for "${q}"` : 'Search'),
    h('form', {class: 'search-page', action: '/search', 'data-get': 'true'}, h('input', {type: 'search', name: 'q', value: q, 'aria-label': 'Search again', required: true}), h('button', {type: 'submit', class: 'btn btn-primary'}, 'Search')),
    !total ? empty('Nothing matches', 'Try a station, a street corner or a line such as "Blue".') : null,
    lines.length ? section('Lines and routes', h('ul', {class: 'route-list'}, lines.map(x => h('li', {}, link('/schedules/' + x.route_id, {class: 'route-row'}, pill(x), h('span', {}, x.name), icon('chevron')))))) : null,
    r.stops.length ? section('Stations and stops', h('ul', {class: 'route-list'}, r.stops.map(x => h('li', {}, link('/stops/' + x.stop_id, {class: 'route-row'}, icon(x.kind === 'station' ? 'rail' : 'bus'), h('span', {}, x.name), icon('chevron')))))) : null,
    r.places.length ? section('Places', h('ul', {class: 'route-list'}, r.places.map(x => h('li', {}, link('/trip-planner?to=' + encodeURIComponent(x.place_id), {class: 'route-row'}, icon('pin'), h('span', {}, x.name, h('small', {}, ` · near ${nameOf(all, x.nearby_stops[0]?.stop_id)}`)), h('span', {class: 'small-link'}, 'Plan a trip here')))))) : null)};
}

// ---- Photo credits (gui/assets/credits.json, a same-origin file of the App) ----
export async function credits() {
  const r = await fetch('/assets/credits.json');
  if (!r.ok) throw new Error('The photo credits could not be loaded.');
  const c = await r.json();
  return {title: 'Photo credits', crumbs: [['Photo credits']], main: h('div', {class: 'container page'}, h('h1', {}, 'Photo credits'),
    h('p', {class: 'lead'}, 'The photographs on these pages come from Wikimedia Commons and are used under the licences below.'),
    h('ul', {class: 'credit-list'}, c.photos.map(p => h('li', {class: 'credit'}, picture('/assets/' + p.file, p.subject, 'credit-picture'),
      h('div', {}, h('h2', {}, p.subject), h('p', {}, 'Photo: ', p.author, ' · ', h('a', {href: p.license_url, rel: 'license noopener', target: '_blank'}, p.license),
        ' · ', h('a', {href: p.source_page, rel: 'noopener', target: '_blank'}, 'Source on Wikimedia Commons')),
        h('p', {class: 'muted'}, `Used on: ${p.used_on}. ${p.changes}`))))))};
}
