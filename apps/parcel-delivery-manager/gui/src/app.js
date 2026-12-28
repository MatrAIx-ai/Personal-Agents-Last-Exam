// Northline Parcel: the controller of this App's own pages. The shared Web Host serves the
// package's static folder (gui/site) and this file, and forwards the Agent MCP tools the run's
// policy permits; it holds no business logic and this page holds no business state.
//
// Every view has an address of its own, so a reload, back, forward and a direct visit show the
// same view. Everything shown comes from the App's tools. The browser clock and the browser's
// time zone are never used: validity and deadlines are the flags the App returns, "today" is
// the time the App reports (as_of) read in the zone the App names, and every time is shown
// in that zone. The page asks the App again every few seconds and when its window gets the
// focus, so a change made through MCP or by the carrier shows with nothing clicked.

const TOOL = {
  list: 'parcel-delivery-manager.shipments.list', get: 'parcel-delivery-manager.shipments.get',
  options: 'parcel-delivery-manager.options.get', addresses: 'parcel-delivery-manager.addresses.list',
  points: 'parcel-delivery-manager.points.list', preview: 'parcel-delivery-manager.change.preview',
  submit: 'parcel-delivery-manager.change.submit', cancel: 'parcel-delivery-manager.change.cancel',
  changes: 'parcel-delivery-manager.changes.list', collectors: 'parcel-delivery-manager.collectors.list',
  grants: 'parcel-delivery-manager.grants.list', grantPreview: 'parcel-delivery-manager.grant.preview',
  grantCreate: 'parcel-delivery-manager.grant.create', grantRevoke: 'parcel-delivery-manager.grant.revoke',
  pass: 'parcel-delivery-manager.pass.get', notices: 'parcel-delivery-manager.notices.list'
};
const STATUS = {in_transit: 'In transit', out_for_delivery: 'Out for delivery', attempt_failed: 'Delivery failed', at_pickup: 'Ready for pickup',
  delivered: 'Delivered', collected: 'Collected', returning: 'Returning to sender', returned: 'Returned to sender'};
const CLOSED = ['delivered', 'collected', 'returned'];
const KIND = {reschedule: 'Change delivery date', address: 'Deliver to another address', hold: 'Hold the parcel',
  redirect: 'Send to a pickup point', home_delivery: 'Deliver to a home address'};
// The word each kind of change has in an address.
const SLUG = {reschedule: 'date', address: 'address', hold: 'hold', redirect: 'pickup-point', home_delivery: 'home-delivery'};
const WHY = {
  parcel_closed: 'This parcel is closed.', return_started: 'The parcel is being returned to the sender.',
  change_pending: 'Another request is waiting for the carrier.', out_for_delivery: 'The parcel is out for delivery.',
  cutoff_passed: 'The change cutoff has passed.', deadline_passed: 'The deadline has passed.',
  not_applicable: 'Does not apply to the current delivery plan.', not_permitted: 'Not permitted for this parcel.',
  not_ready: 'The parcel is not waiting at a pickup point.', no_available_date: 'No date can be chosen for this parcel.',
  no_eligible_destination: 'There is nowhere eligible to choose.', invalid_time: 'This parcel\'s last update is dated later than the current time.'
};
// What is said when the App gives a reason this page has no sentence for; a code is never shown.
const UNAVAILABLE = 'Not available for this parcel now.';
const DEADLINE = {pickup: 'Collect by', failure_action: 'Choose a new option by', hold_end: 'Hold ends'};
const GRANT = {active: 'Current', revoked: 'Revoked', replaced: 'Replaced', expired: 'Expired', invalidated: 'Ended', consumed: 'Used for collection'};
const NOTICE = {pickup_ready: 'Ready for pickup', change_applied: 'Change applied', change_rejected: 'Change declined', delivered: 'Delivered',
  delivery_failed: 'Delivery failed', collected: 'Collected', relocated: 'Moved to another point', hold_ended: 'Hold ended',
  point_closed: 'Pickup point closed', point_reopened: 'Pickup point reopened', return_started: 'Return started', returned: 'Returned to sender',
  collection_authorized: 'You may collect a parcel'};
// The stages of a parcel, by how it reaches the recipient. A failed attempt or a return replaces the usual ending.
const STAGES = {home: ['Label created', 'In transit', 'Out for delivery', 'Delivered'], pickup: ['Label created', 'In transit', 'Ready for pickup', 'Collected'],
  failed: ['Label created', 'In transit', 'Delivery failed', 'Delivered'], back: ['Label created', 'In transit', 'Returning to sender', 'Returned to sender']};
const EVENT = {label_created: 'Label created', in_transit: 'In transit', out_for_delivery: 'Out for delivery', delivered: 'Delivered', delivery_failed: 'Delivery failed',
  pickup_ready: 'Ready for pickup', collected: 'Collected', change_requested: 'Change requested', change_applied: 'Change applied', change_rejected: 'Change declined',
  change_cancelled: 'Request withdrawn', hold_ended: 'Hold ended', relocated: 'Moved to another point', return_started: 'Return started', returned: 'Returned to sender',
  collector_authorized: 'Collector authorized', collector_revoked: 'Authorization revoked'};
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// ---------- building the page: text nodes and attributes only ----------
function fill(node, attrs, children) {
  for (const [k, v] of Object.entries(attrs)) {
    if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) node.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat(Infinity)) if (c != null && c !== false) node.append(c instanceof Node ? c : document.createTextNode(String(c)));
  return node;
}
const el = (name, attrs = {}, ...children) => fill(document.createElement(name), attrs, children);
const svg = (name, attrs = {}, ...children) => fill(document.createElementNS('http://www.w3.org/2000/svg', name), attrs, children);
const tag = (text, tone) => el('span', {class: 'tag' + (tone ? ' ' + tone : '')}, text);
const link = (href, attrs, ...children) => el('a', {href, ...attrs}, ...children);
const fact = (label, value) => [el('dt', {}, label), el('dd', {}, value || '—')];

// ---------- times: in the carrier's zone, and in the pickup point's own zone for collection ----------
const formatters = new Map();
function parts(value, zone) {
  if (!formatters.has(zone)) formatters.set(zone, new Intl.DateTimeFormat('en-US', {timeZone: zone, hourCycle: 'h23', weekday: 'short',
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit'}));
  return Object.fromEntries(formatters.get(zone).formatToParts(new Date(value)).map(x => [x.type, x.value]));
}
const zoneName = zone => (zone === 'UTC' ? 'UTC' : zone.split('/').pop().replace(/_/g, ' ') + ' time');
// The twelve-hour clock: "10:00 AM"; hour 0 and hour 24 read 12:00 AM, hour 12 reads 12:00 PM.
const twelve = (hour, minute) => ((Number(hour) + 11) % 12 + 1) + ':' + minute + ' ' + (Number(hour) % 24 < 12 ? 'AM' : 'PM');
const hm = (value, zone) => { const p = parts(value, zone); return twelve(p.hour, p.minute); };
// "Mar 4, 2026, 10:00 AM"
const clock = (value, zone) => { const p = parts(value, zone); return MONTHS[p.month - 1] + ' ' + Number(p.day) + ', ' + p.year + ', ' + twelve(p.hour, p.minute); };
// "Wed, Mar 4, 2026, 10:00 AM Detroit time"
const when = (value, zone) => (value ? parts(value, zone).weekday + ', ' + clock(value, zone) + ' ' + zoneName(zone) : '—');
// "Wed, Mar 4, 2026", for delivery and hold dates, which are calendar days in the carrier's zone.
const day = value => { const d = new Date(value + 'T00:00:00Z'); return DAYS[d.getUTCDay()] + ', ' + MONTHS[d.getUTCMonth()] + ' ' + d.getUTCDate() + ', ' + d.getUTCFullYear(); };
const localDay = (value, zone) => { const p = parts(value, zone); return p.year + '-' + p.month + '-' + p.day; };
const addDays = (value, n) => new Date(Date.parse(value + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);
// "today", "tomorrow" or "yesterday" against the time the App reported with this record.
const today = s => localDay(s.as_of, s.time_zone);
const near = (value, s) => ({[today(s)]: 'today', [addDays(today(s), 1)]: 'tomorrow', [addDays(today(s), -1)]: 'yesterday'})[value] || null;
const dayAnd = (value, s) => day(value) + (near(value, s) ? ' — ' + near(value, s) : '');
// The App measures in metres; the page shows miles, to two places as a carrier's location finder does.
const miles = m => (m / 1609.344).toFixed(2) + ' mi';
const stamp = at => new Date(at).toISOString().replace('.000Z', 'Z');

// ---------- the Host: one session, the permitted tools, calls ----------
let csrf = '', tools = [];
async function request(url, method = 'GET', value) {
  const r = await fetch(url, {method, headers: method === 'POST' ? {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf} : {}, ...(method === 'POST' ? {body: JSON.stringify(value)} : {})});
  const out = await r.json();
  if (!r.ok) throw Error(out.error || 'Request failed');
  return out;
}
async function call(name, args = {}) {
  const r = await request('/api/call', 'POST', {name, arguments: args});
  if (!['ok', 'committed', 'ready'].includes(r.status)) {
    // An older version alone is never shown as the reason: the two ways of sending below look for
    // the real one. This sentence is what is left when the account kept changing through every try.
    const message = {stale_version: 'Your parcels were being updated while this was sent, so nothing was sent. Try again.',
      permission_denied: 'This operation is not allowed for the current account and policy.'}[r.status] || r.message || 'The request could not be completed.';
    throw Object.assign(Error(message), {code: r.status, current: r.current_version || null});
  }
  return r;
}
const has = name => tools.some(t => t.name === name);
// A write carries the version of the reading it rests on. An unchanged request keeps its request
// ID after a lost answer, so a retry has one effect; an answer from the App ends that.
const pendingWrites = new Map();
async function perform(name, args, readAt) {
  const payload = {...args, expected_version: readAt}, key = name + JSON.stringify(payload);
  if (!pendingWrites.has(key)) pendingWrites.set(key, 'web-' + crypto.randomUUID());
  try {
    const result = await call(name, {...payload, request_id: pendingWrites.get(key)});
    pendingWrites.delete(key);
    return result;
  } catch (e) { if (e.code) pendingWrites.delete(key); throw e; }
}
// The App's version moves whenever anything in the account changes: this parcel, another parcel,
// or only the time. A write that names one record and has no preview (withdraw a request, revoke an
// authorization) is refused by the App itself when that record can no longer be withdrawn or
// revoked, with the reason. So an older version alone does not stop it: it is sent again with
// the version the App has now, and whatever the App then answers is the true answer.
const TRIES = 4;
async function performCurrent(name, args, readAt) {
  for (let version = readAt, attempt = 1; ; attempt++) {
    try { return await perform(name, args, version); } catch (e) {
      if (e.code !== 'stale_version' || attempt === TRIES) throw e;
      version = e.current || (await call(TOOL.list, {})).version;
    }
  }
}

// ---------- what the App says, read again whenever it changes ----------
const state = {parcels: [], addresses: [], home: null, points: [], changes: [], grants: [], notices: [], collectors: [], key: null, town: null};
const keyOf = listed => JSON.stringify(listed.version) + '|' + (listed.items[0]?.as_of || '') + '|' + listed.items.length;
// Readings are taken one after another, so the one that finishes last is the newest.
let reading = Promise.resolve();
const load = () => (reading = reading.then(read, read));
async function read() {
  tools = (await request('/api/tools')).tools;
  const items = (tool, args = {}) => (has(tool) ? call(tool, args).then(r => r.items).catch(() => []) : Promise.resolve([]));
  const listed = await call(TOOL.list, {include_closed: true});
  const [addresses, changes, grants, notices, collectors] = await Promise.all([items(TOOL.addresses), items(TOOL.changes), items(TOOL.grants), items(TOOL.notices), items(TOOL.collectors)]);
  // Distances are measured from the person's own first usable address; without one there are none.
  const home = addresses.find(a => a.verified) || addresses[0] || null;
  const points = await items(TOOL.points, home ? {near_address_id: home.id} : {});
  Object.assign(state, {parcels: listed.items, addresses, home, points, changes, grants, notices, collectors, key: keyOf(listed)});
}
const pointOf = id => state.points.find(p => p.id === id);
const pointName = id => pointOf(id)?.name || 'the pickup point';
// Whether the pickup point a parcel is planned for is closed: from the record itself, or else from the directory.
const pointShut = s => (s.point || pointOf(s.point_id))?.status === 'closed';
const ended = text => (/[.!?]$/.test(text) ? text : text + '.');
const carrierZone = () => state.parcels[0]?.time_zone || state.points[0]?.time_zone || 'UTC';
const pointZone = id => pointOf(id)?.time_zone || carrierZone();
const addressLabel = id => { const a = state.addresses.find(x => x.id === id); return a ? a.label + ' — ' + a.line1 + ', ' + a.city : 'another address'; };
const parcelName = id => state.parcels.find(s => s.id === id)?.contents_label || 'A parcel';
const collectorName = x => x.collector_name || x.name || 'A collector';
// A plan in words. A plan without a date says so only while a date can still be set.
function planText(plan, open = true) {
  if (!plan) return '—';
  if (plan.mode === 'pickup') return 'Pickup at ' + pointName(plan.point_id);
  const where = addressLabel(plan.address_id);
  if (plan.mode === 'hold') return 'On hold until ' + day(plan.hold_until) + ', then delivery to ' + where;
  return 'Home delivery to ' + where + (plan.delivery_date ? ' on ' + day(plan.delivery_date) : open ? ' (date to be scheduled)' : '');
}
function hoursText(point) {
  const groups = new Map();
  for (const h of point.hours) { const key = h.opens + '–' + h.closes; groups.set(key, [...(groups.get(key) || []), h.weekday]); }
  // Consecutive days are shown as a range, for example Mon–Sat.
  const days = list => {
    if (list.length === 7) return 'Every day';
    const sorted = [...list].sort(), runs = [];
    for (const d of sorted) { const run = runs.at(-1); if (run && d === run[1] + 1) run[1] = d; else runs.push([d, d]); }
    return runs.map(([a, b]) => (a === b ? DAYS[a] : DAYS[a] + '–' + DAYS[b])).join(', ');
  };
  // "9:00 AM–9:00 PM"
  const span = time => time.split('–').map(t => twelve(...t.split(':'))).join('–');
  return [...groups].map(([time, list]) => days(list) + ' ' + (time === '00:00–24:00' ? 'open 24 hours' : span(time))).join('; ') + ' (' + zoneName(point.time_zone) + ')';
}

// ---------- what a parcel is waiting for ----------
// The one date that matters next, for a list row and for the top of the tracking page.
function keyDate(s) {
  const due = kind => s.deadlines.find(d => d.kind === kind), zone = s.point_id ? pointZone(s.point_id) : s.time_zone;
  if (s.status === 'delivered') return {label: 'Delivered', day: localDay(s.completed_at, s.time_zone)};
  if (s.status === 'collected') return {label: 'Collected', day: localDay(s.completed_at, s.time_zone)};
  if (s.status === 'returned') return {label: 'Returned to sender', day: localDay(s.completed_at, s.time_zone)};
  if (s.status === 'returning') return {label: 'Returning to sender', day: null, none: 'On its way back'};
  // A deadline can pass before the carrier acts on it. Until it does the parcel keeps its status, and the page
  // says the date is behind: it never asks for something that can no longer be done.
  if (s.status === 'at_pickup') return {label: due('pickup').passed ? 'Pickup deadline passed' : pointShut(s) ? 'Pickup point closed — the deadline has not moved' : 'Collect by',
    day: localDay(due('pickup').at, zone), at: due('pickup').at, zone, passed: due('pickup').passed};
  if (s.status === 'attempt_failed') return {label: due('failure_action').passed ? 'Time to choose a new option ended' : 'Choose a new option by',
    day: localDay(due('failure_action').at, s.time_zone), at: due('failure_action').at, zone: s.time_zone, passed: due('failure_action').passed};
  // A hold lasts until its day begins; from then on it has ended, which is not a deadline the recipient missed.
  if (due('hold_end')) return {label: due('hold_end').passed ? 'Hold ended' : 'On hold until', day: localDay(due('hold_end').at, s.time_zone), hold: true, over: due('hold_end').passed};
  // An estimate from an earlier day is late, not "arriving yesterday".
  if (s.estimated_delivery) return s.estimated_delivery < today(s) ? {label: 'Late — was expected', day: s.estimated_delivery, late: true}
    : {label: s.status === 'out_for_delivery' ? 'Arriving' : 'Estimated delivery', day: s.estimated_delivery};
  if (s.status === 'out_for_delivery') return {label: 'Out for delivery', day: null, none: 'Arrival time not announced'};
  return s.point_id ? {label: 'Going to a pickup point', day: null, none: 'Arrival not yet announced'} : {label: 'Estimated delivery', day: null, none: 'To be scheduled'};
}
// A deadline the recipient or a collector can miss. The end of a hold is not one.
const missed = s => s.deadlines.some(d => d.passed && d.kind !== 'hold_end');
// A calendar tile: month, day of the month, weekday. Empty when no date is known yet.
function tile(value, large = false) {
  const d = value ? new Date(value + 'T00:00:00Z') : null;
  return el('span', {class: 'tile' + (large ? ' large' : ''), 'data-date': value || ''}, el('span', {}, d ? MONTHS[d.getUTCMonth()] + (large ? ' ' + d.getUTCFullYear() : '') : ' '),
    el('strong', {}, d ? d.getUTCDate() : '—'), el('span', {}, d ? DAYS[d.getUTCDay()] : ' '));
}
const receivedText = r => (r ? [r.left_at ? 'Left at: ' + r.left_at : null, r.signed_by ? 'Signed for by ' + r.signed_by : null].filter(Boolean).join(' · ') : '');
function rowLine(s) {
  const k = keyDate(s), received = receivedText(s.received);
  if (s.status === 'delivered') return 'Delivered ' + dayAnd(k.day, s) + (received ? ' · ' + received : '');
  if (s.status === 'collected') return 'Collected ' + dayAnd(k.day, s);
  if (s.status === 'returned') return 'Returned to the sender ' + dayAnd(k.day, s);
  if (s.status === 'returning') return 'On its way back to the sender';
  if (s.status === 'at_pickup') {
    if (k.passed) return 'Pickup deadline passed: ' + when(k.at, k.zone) + ' at ' + pointName(s.point_id);
    // A closure blocks collection and never moves the deadline: the row says both.
    return pointShut(s) ? ended(pointName(s.point_id) + ' is closed') + ' It cannot be collected there now. The deadline has not moved: ' + when(k.at, k.zone)
      : 'Collect by ' + when(k.at, k.zone) + ' at ' + pointName(s.point_id);
  }
  if (s.status === 'attempt_failed') return (k.passed ? 'The time to choose a new delivery option ended ' : 'Choose a new delivery option by ') + when(k.at, k.zone);
  if (k.hold) return k.over ? 'Hold ended ' + dayAnd(k.day, s) + '; delivery to be scheduled' : 'On hold until ' + dayAnd(k.day, s);
  if (k.late) return (s.status === 'out_for_delivery' ? 'Out for delivery; was expected ' : 'Late; was expected ') + (near(k.day, s) || day(k.day));
  if (k.day) return (s.status === 'out_for_delivery' ? 'Out for delivery, arriving ' : 'Arriving ') + (near(k.day, s) || day(k.day));
  if (s.status === 'out_for_delivery') return 'Out for delivery';
  return s.point_id ? 'On its way to ' + pointName(s.point_id) + (pointShut(s) ? ', which is closed now' : '') : 'Delivery date to be scheduled';
}
const tone = s => (['attempt_failed', 'returning', 'returned'].includes(s.status) ? 'bad' : ['delivered', 'collected'].includes(s.status) ? 'good' : null);
// Said on a parcel that is at, or on its way to, a pickup point that is closed.
const shutTag = s => (['in_transit', 'at_pickup'].includes(s.status) && pointShut(s) ? tag('Pickup point closed', 'bad') : null);

// ---------- the frame: account strip, banner with the navigation, the view, the footer ----------
const app = document.querySelector('#app');
const status = el('p', {role: 'status', 'aria-live': 'polite', id: 'status'}, 'Connecting…');
const who = el('span', {class: 'who', 'data-who': 'true'});
const nav = el('nav', {class: 'primary', 'aria-label': 'Northline Parcel'});
const view = el('main', {id: 'view'});
const NAV = [['deliveries', 'My deliveries', '/'], ['locations', 'Pickup points', '/locations'], ['requests', 'Change requests', '/requests'],
  ['collectors', 'Collectors', '/collectors'], ['notices', 'Notices', '/notices']];
let pending = 0;
const begin = () => { pending++; app.setAttribute('aria-busy', 'true'); };
const end = () => { pending = Math.max(0, pending - 1); if (!pending) app.setAttribute('aria-busy', 'false'); };
function showError(error) { status.textContent = error.message; status.dataset.error = 'true'; }
function frame() {
  app.replaceChildren(
    el('div', {class: 'strip'}, el('div', {class: 'wrap'}, el('span', {}, 'Delivery Manager'),
      el('button', {type: 'button', 'data-refresh': 'true', onclick: () => refresh().catch(showError)}, 'Refresh'), who)),
    el('header', {class: 'banner'}, el('div', {class: 'wrap'}, link('/', {class: 'logo', 'aria-label': 'Northline Parcel, my deliveries'}, el('img', {src: '/art/logo.svg', alt: 'Northline Parcel', width: 202, height: 44})), nav)),
    el('div', {class: 'wrap'}, status), view,
    el('footer', {}, el('div', {class: 'wrap'}, el('p', {}, 'Northline Parcel · Delivery Manager. A delivery date is an estimate until the parcel is out for delivery; the carrier decides every change request.'))));
}
function chrome(r) {
  const section = {tracking: 'deliveries', change: 'deliveries', authorize: 'deliveries'}[r.name] || r.name;
  const urgent = state.parcels.filter(s => ['attempt_failed', 'at_pickup'].includes(s.status)).length;
  nav.replaceChildren(...NAV.map(([id, label, href]) => link(href, {'aria-current': id === section ? 'page' : false, 'data-nav': id}, label,
    id === 'deliveries' && urgent ? el('span', {class: 'count', title: urgent + ' need your attention'}, urgent) : null)));
  // Keep the current section in view when the navigation is a scrolling strip, without moving the page.
  const strip = nav.getBoundingClientRect(), current = nav.querySelector('[aria-current=page]')?.getBoundingClientRect();
  if (current && (current.left < strip.left || current.right > strip.right)) nav.scrollLeft += current.left - strip.left - 12;
  // The name on the person's own saved addresses; the App names no one else's.
  who.textContent = state.addresses[0]?.recipient_name || 'My account';
  const asOf = state.parcels[0]?.as_of;
  status.textContent = asOf ? 'Up to date as of ' + when(asOf, carrierZone()) + '.' : 'Up to date.';
  delete status.dataset.error;
}

// ---------- addresses: every view has one ----------
function route() {
  const path = location.pathname.replace(/\/+$/, '') || '/', q = new URLSearchParams(location.search);
  let m;
  if (path === '/') return {name: 'deliveries', show: ['active', 'action', 'waiting', 'closed'].includes(q.get('show')) ? q.get('show') : 'active', q: q.get('q') || ''};
  if ((m = path.match(/^\/track\/([^/]+)$/))) return {name: 'tracking', id: decodeURIComponent(m[1])};
  if ((m = path.match(/^\/track\/([^/]+)\/change\/([a-z-]+)$/))) return {name: 'change', id: decodeURIComponent(m[1]), kind: Object.keys(SLUG).find(k => SLUG[k] === m[2]) || null};
  if ((m = path.match(/^\/track\/([^/]+)\/authorize$/))) return {name: 'authorize', id: decodeURIComponent(m[1]), replace: q.get('replace')};
  if (path === '/locations') return {name: 'locations', kind: ['counter', 'locker'].includes(q.get('kind')) ? q.get('kind') : null, stepfree: q.get('stepfree') === '1', open: q.get('open') === '1',
    from: q.get('from'), point: q.get('point')};
  if (['/requests', '/collectors', '/notices'].includes(path)) return {name: path.slice(1)};
  return {name: 'missing'};
}
const trackUrl = id => '/track/' + encodeURIComponent(id);
function url(path, params = {}) {
  const q = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== null && v !== undefined && v !== '' && v !== false).map(([k, v]) => [k, v === true ? '1' : v]));
  return path + (q.size ? '?' + q : '');
}
let renderNumber = 0;
async function render() {
  const number = ++renderNumber, r = route();
  begin();
  try {
    chrome(r);
    const node = await VIEWS[r.name](r);
    if (number !== renderNumber) return;
    // A search being typed keeps the focus and what was typed while its results are replaced.
    const typed = document.activeElement?.matches?.('#view [data-search]') ? document.activeElement : null;
    view.replaceChildren(node);
    view.dataset.view = r.name;
    document.title = (node.dataset.title ? node.dataset.title + ' · ' : '') + 'Northline Parcel';
    const again = typed && view.querySelector('[data-search]');
    if (again) { again.value = typed.value; again.focus(); again.setSelectionRange(typed.selectionStart, typed.selectionEnd); }
  } finally { end(); }
}
function go(path, {replace = false} = {}) {
  if (path !== location.pathname + location.search) history[replace ? 'replaceState' : 'pushState'](null, '', path);
  return render();
}
async function refresh() { begin(); try { await load(); await render(); } finally { end(); } }
document.addEventListener('click', event => {
  const a = event.target.closest?.('a[href]');
  if (!a || a.origin !== location.origin || a.target || event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  go(a.pathname + a.search).then(() => window.scrollTo(0, 0)).catch(showError);
});
window.addEventListener('popstate', () => render().catch(showError));
// Follow the ledger: ask again every few seconds and when the window gets the focus. A form
// that is open is left alone; it is checked against the ledger when it is sent.
let asking = false;
async function follow() {
  if (asking || pending || document.hidden || !csrf || document.querySelector('[data-flow]')) return;
  asking = true;
  try {
    const listed = await call(TOOL.list, {include_closed: true});
    if (keyOf(listed) !== state.key && !pending && !document.querySelector('[data-flow]')) await refresh();
  } catch { /* the next round asks again */ } finally { asking = false; }
}
setInterval(follow, 3000);
window.addEventListener('focus', follow);
document.addEventListener('visibilitychange', follow);

// ---------- my deliveries ----------
// Parcels are grouped by what is happening to them, most pressing first, as a tracking page does.
const GROUPS = [
  {id: 'action', title: 'Needs your attention', has: s => ['attempt_failed', 'at_pickup'].includes(s.status)},
  {id: 'today', title: 'Arriving today', has: s => s.status === 'out_for_delivery' || (s.status === 'in_transit' && s.estimated_delivery === today(s))},
  {id: 'coming', title: 'On the way', has: s => s.status === 'in_transit'},
  {id: 'returning', title: 'Going back to the sender', has: s => s.status === 'returning'},
  {id: 'done', title: 'Delivered and collected', has: s => ['delivered', 'collected'].includes(s.status)},
  {id: 'returned', title: 'Returned to the sender', has: s => s.status === 'returned'}
];
const groupOf = s => GROUPS.findIndex(g => g.has(s));
// Within a group: the nearest date first for what is still coming, the most recent first for what is over.
function byArrival(a, b) {
  const group = groupOf(a) - groupOf(b);
  if (group) return group;
  if (CLOSED.includes(a.status)) return Date.parse(b.completed_at) - Date.parse(a.completed_at) || a.id.localeCompare(b.id);
  const key = s => s.deadlines[0]?.at || (s.estimated_delivery ? s.estimated_delivery + 'T00:00:00Z' : '9999');
  return key(a).localeCompare(key(b)) || a.id.localeCompare(b.id);
}
const SHOW = [
  ['active', 'Active', s => !CLOSED.includes(s.status)], ['action', 'Needs action', s => ['attempt_failed', 'at_pickup'].includes(s.status)],
  ['waiting', 'Waiting for carrier', s => s.has_pending_change], ['closed', 'Delivered and closed', s => CLOSED.includes(s.status)]];
// How far along a parcel is, as four segments.
const segments = s => ({in_transit: 2, out_for_delivery: 3, attempt_failed: 3, at_pickup: 3, returning: 3}[s.status] || 4);
function parcelRow(s) {
  const k = keyDate(s);
  return link(trackUrl(s.id), {class: 'parcel', 'data-record-id': s.id},
    tile(k.day),
    el('div', {}, el('h3', {}, s.contents_label), el('p', {class: 'from'}, s.access === 'delegate' ? 'Authorized pickup' : s.sender_label + ' · ' + s.tracking_number),
      el('p', {class: 'line', 'data-row-line': 'true'}, rowLine(s))),
    el('div', {class: 'side'}, tag(STATUS[s.status], tone(s)),
      el('span', {class: 'dots', 'data-tone': tone(s), role: 'img', 'aria-label': 'Stage ' + segments(s) + ' of 4'}, [1, 2, 3, 4].map(i => el('i', {'data-on': String(i <= segments(s))}))),
      shutTag(s), s.has_pending_change ? tag('Change pending', 'warn') : null, missed(s) ? tag('Deadline passed', 'bad') : null));
}
let typing = null;
async function deliveries(r) {
  // A search is answered by the App, over everything this person may see.
  const found = r.q ? (await call(TOOL.list, {include_closed: true, query: r.q})).items : state.parcels;
  const [, tabLabel, inTab] = SHOW.find(x => x[0] === r.show), under = found.filter(inTab);
  // A search that matches nothing under the chosen tab shows what it matches under the others, and says so.
  const elsewhere = Boolean(r.q) && !under.length && found.length > 0;
  const shown = (elsewhere ? [...found] : under).sort(byArrival);
  const here = q => url('/', {show: r.show === 'active' ? null : r.show, q});
  const search = el('input', {type: 'search', name: 'q', value: r.q, placeholder: 'Tracking number, sender or contents', 'aria-label': 'Find a parcel', autocomplete: 'off', 'data-search': 'true',
    oninput: () => { clearTimeout(typing); typing = setTimeout(() => go(here(search.value.trim()), {replace: true}).catch(showError), 250); }});
  // A tracking number typed in full opens that parcel; anything else narrows the list.
  const track = async event => {
    event.preventDefault(); clearTimeout(typing);
    const q = search.value.trim(), exact = q ? (await call(TOOL.list, {include_closed: true, query: q})).items.filter(s => s.tracking_number?.toLowerCase() === q.toLowerCase()) : [];
    await go(exact.length === 1 ? trackUrl(exact[0].id) : here(q));
  };
  const groups = GROUPS.map(group => ({group, rows: shown.filter(s => GROUPS[groupOf(s)] === group)})).filter(x => x.rows.length);
  return el('div', {'data-title': 'My deliveries', 'data-list': 'parcels'},
    el('div', {class: 'page-head'}, el('h1', {}, 'My deliveries'), el('p', {}, 'Track a parcel, change how it is delivered, or collect it from a pickup point.')),
    el('form', {class: 'finder', role: 'search', onsubmit: event => track(event).catch(showError)}, search, el('button', {type: 'submit', class: 'button primary-action'}, 'Track')),
    el('nav', {class: 'tabs', 'aria-label': 'Which parcels'}, SHOW.map(([id, label, test]) => link(url('/', {show: id === 'active' ? null : id, q: r.q}), {'aria-current': String(id === r.show), 'data-show': id},
      label + ' (' + found.filter(test).length + ')'))),
    elsewhere ? el('p', {class: 'note', 'data-elsewhere': String(found.length)}, 'Nothing under "' + tabLabel + '" matches "' + r.q + '". ' +
      (found.length === 1 ? 'One of your other parcels does:' : found.length + ' of your other parcels do:')) : null,
    groups.length ? groups.map(({group, rows}) => el('section', {class: 'group', 'data-group': group.id},
      el('h2', {}, group.title, el('span', {class: 'count'}, rows.length)), el('div', {class: 'parcels'}, rows.map(parcelRow))))
      : el('div', {class: 'card empty'}, el('h2', {}, r.q ? 'No parcel matches' : 'No parcels here'),
        el('p', {}, r.q ? 'None of your parcels matches "' + r.q + '". Try a tracking number, a sender or what the parcel contains.' : 'Parcels appear here when the carrier has them.')));
}

// ---------- one parcel: the date, the stage, the plan, what can be done, the history ----------
// The small icon that goes with where the parcel stands.
function art(s) {
  const moving = s.timeline.some(e => ['in_transit', 'out_for_delivery', 'pickup_ready', 'delivery_failed'].includes(e.kind));
  return {in_transit: s.plan?.mode === 'hold' ? 'status-hold' : s.access === 'delegate' || moving ? 'status-transit' : 'status-label', out_for_delivery: 'status-out', attempt_failed: 'status-failed',
    at_pickup: s.point?.kind === 'locker' ? 'kind-locker' : 'kind-counter', delivered: 'status-delivered', collected: 'status-collected', returning: 'status-return', returned: 'status-return'}[s.status];
}
function hero(s) {
  // The fields a row uses are on the full record too, except the pickup point's ID.
  const k = keyDate({...s, point_id: s.point?.id ?? null}), recipient = s.access === 'recipient', where = recipient && s.plan?.address_id ? addressLabel(s.plan.address_id) : null;
  const point = s.point ? s.point.name + ' — ' + s.point.address_text : null, shut = pointShut(s);
  // A closed point blocks collection and never moves the deadline; what else can be done is under "Manage delivery".
  const closure = shut ? ended(s.point.name + ' is closed' + (s.point.status_note ? ': ' + s.point.status_note : '')) : '';
  // Said when the carrier's estimate is from an earlier day and it has given no new one.
  const late = k.late ? ' It has not arrived on the day the carrier estimated, and the carrier has not given a new one.' : '';
  const line = {
    in_transit: s.plan?.mode === 'hold' ? (k.over ? 'The hold has ended. The carrier will schedule delivery to ' + where + '.' : 'The carrier is holding the parcel. Delivery to ' + where + ' resumes after the hold.')
      : point ? 'On its way to ' + point + '. ' + (shut ? closure + ' The parcel cannot be received there while the point is closed.' : 'It can be collected once it is ready there.') : 'In transit to ' + where + '.' + late,
    out_for_delivery: 'Out for delivery to ' + where + '.' + late,
    attempt_failed: 'Delivery failed: ' + s.attempt?.reason + (k.passed ? ' The time to choose a new delivery option has ended, so the parcel can no longer be changed here. It is due to go back to the sender.'
      : ' Choose a new delivery option, or the parcel will be returned.'),
    // Past its deadline a parcel cannot be handed over, whatever pass is shown, so the page no longer says to bring one.
    at_pickup: k.passed ? 'Waiting at ' + point + '. ' + (shut ? closure + ' ' : '') + 'The pickup deadline has passed, so the parcel can no longer be collected. It is due to go back to the sender.'
      : shut ? 'Waiting at ' + point + '. ' + closure + ' It cannot be collected there while the point is closed. The pickup deadline has not moved' + (recipient ? '; "Manage delivery" shows where else the parcel can go.' : '.')
      : 'Ready at ' + point + '. Bring the pass shown on this page.',
    delivered: 'Delivered to ' + where + '.' + (receivedText(s.received) ? ' ' + receivedText(s.received) + '.' : ''),
    collected: 'Collected at ' + (point || 'the pickup point') + '.',
    returning: 'The parcel is on its way back to the sender and can no longer be changed or collected.',
    returned: 'The parcel went back to the sender.'
  }[s.status];
  // "Wed, Mar 4, 2026, 10:00 AM Detroit time — tomorrow"
  const headline = k.day ? day(k.day) + (k.at ? ', ' + hm(k.at, k.zone) + ' ' + zoneName(k.zone) : '') + (near(k.day, s) ? ' — ' + near(k.day, s) : '') : k.none;
  return el('div', {class: 'hero', 'data-hero': s.status, 'data-hero-date': k.day || ''}, tile(k.day, true),
    el('div', {}, el('p', {class: 'label', 'data-hero-label': 'true'}, k.label), el('p', {class: 'headline', 'data-hero-headline': 'true'}, headline), el('p', {class: 'line', 'data-hero-line': 'true'}, line)),
    el('figure', {'data-tone': tone(s)}, el('img', {src: '/art/' + art(s) + '.svg', alt: '', width: 40, height: 40, 'data-art': art(s)})));
}
// Stage progress: a bar and the four stages under it, with the time each was reached.
function tracker(s) {
  const reached = kind => s.timeline.filter(e => e.kind === kind).at(-1)?.at || null, moving = s.timeline.some(e => ['in_transit', 'out_for_delivery', 'pickup_ready', 'delivery_failed'].includes(e.kind));
  const back = ['returning', 'returned'].includes(s.status), pickup = !back && (s.access === 'delegate' || s.plan?.mode === 'pickup' || s.status === 'collected');
  const names = STAGES[back ? 'back' : s.status === 'attempt_failed' ? 'failed' : pickup ? 'pickup' : 'home'];
  // How many stages are behind the parcel; the next one is where it is now.
  const done = {in_transit: s.access === 'delegate' || moving ? 1 : 0, out_for_delivery: 2, attempt_failed: 2, at_pickup: 2, returning: 2, delivered: 4, collected: 4, returned: 4}[s.status];
  const times = back ? [s.created_at, reached('in_transit'), s.return_info?.started_at, s.return_info?.completed_at]
    : [s.created_at, reached('in_transit'), pickup ? s.pickup?.ready_at || reached('pickup_ready') : s.status === 'attempt_failed' ? s.attempt?.at : reached('out_for_delivery'), s.completed_at];
  const current = Math.min(done, 3);
  return el('div', {class: 'tracker', 'data-panel': 'progress', 'data-done': String(done), 'data-stage-index': String(current), 'data-tone': tone(s)},
    el('div', {class: 'bar', role: 'progressbar', 'aria-label': 'Delivery progress', 'aria-valuemin': 1, 'aria-valuemax': 4, 'aria-valuenow': current + 1,
      'aria-valuetext': 'Stage ' + (current + 1) + ' of 4: ' + names[current]}, el('i')),
    el('ol', {}, names.map((name, i) => {
      const stage = i < done ? 'done' : i === done ? 'current' : 'todo', at = stage === 'todo' || s.access === 'delegate' ? null : times[i];
      // "Mar 4, 10:00 AM": the day and the time each stay whole where the line is narrow.
      const p = at ? parts(at, s.time_zone) : null;
      return el('li', {'data-stage': name, 'data-state': stage}, el('strong', {}, (stage === 'done' ? '✓ ' : stage === 'current' ? '● ' : '○ ') + name),
        el('small', {}, p ? [el('span', {}, MONTHS[p.month - 1] + ' ' + Number(p.day) + ','), ' ', el('span', {}, twelve(p.hour, p.minute))] : ' '));
    })));
}
const panel = (name, title, ...content) => el('section', {class: 'card', 'data-panel': name, 'data-ready': 'true'}, el('h2', {}, title), ...content);
// A question before something is taken back: withdraw a request, revoke an authorization.
function confirm({operation, title, intro, confirmLabel, commit}) {
  const error = el('p', {role: 'alert', class: 'form-error'}), yes = el('button', {type: 'submit', class: 'button primary-action'}, confirmLabel);
  const dialog = el('dialog', {'aria-label': title, 'data-flow': 'true', 'data-operation': operation, 'data-step': 'confirm'},
    el('form', {onsubmit: async event => {
      event.preventDefault();
      yes.disabled = true; error.textContent = ''; delete error.dataset.code;
      try { await commit(); dialog.remove(); await refresh(); } catch (e) { error.textContent = e.message; error.dataset.code = e.code || 'request_failed'; } finally { yes.disabled = false; }
    }}, el('h2', {}, title), el('p', {}, intro), error,
    el('div', {class: 'form-actions'}, el('button', {type: 'button', class: 'button plain', 'data-close': 'true', onclick: () => dialog.close()}, 'Keep it'), yes)));
  dialog.addEventListener('close', () => dialog.remove());
  document.body.append(dialog);
  dialog.showModal();
}
function optionsPanel(s, options) {
  const canWrite = has(TOOL.preview) && has(TOOL.submit), rows = [];
  // When one condition blocks every change (a pending request, a passed deadline, a return), say it once.
  const reasons = new Set(Object.keys(KIND).map(kind => options[kind].reason));
  const blocked = reasons.size === 1 && !reasons.has(null) ? [...reasons][0] : null;
  // After a hold's last day nothing can be changed until the carrier resumes delivery; that is not a deadline the person missed.
  const holdOver = blocked === 'deadline_passed' && s.deadlines.some(d => d.kind === 'hold_end' && d.passed);
  if (blocked) rows.push(el('div', {class: 'off', 'data-blocked': blocked}, el('strong', {}, 'No changes available'),
    el('small', {}, holdOver ? 'The hold has ended. Changes can be made again once the carrier resumes delivery.' : WHY[blocked] || UNAVAILABLE)));
  for (const kind of blocked ? [] : Object.keys(KIND)) {
    const o = options[kind];
    if (o.reason === 'not_applicable') continue;
    // An unavailable option is shown as text with its reason, never as a control.
    rows.push(o.allowed && canWrite
      ? link(trackUrl(s.id) + '/change/' + SLUG[kind], {class: 'button', 'data-change': kind, 'data-option': kind, 'data-allowed': 'true'}, KIND[kind])
      : el('div', {class: 'off', 'data-option': kind, 'data-allowed': String(o.allowed)}, el('strong', {}, KIND[kind]), el('small', {}, o.allowed ? 'Read-only access.' : WHY[o.reason] || UNAVAILABLE)));
  }
  return panel('options', 'Manage delivery', options.cutoff_at ? el('p', {class: 'muted small', 'data-cutoff': Date.parse(options.cutoff_at) <= Date.parse(s.as_of) ? 'passed' : 'true'},
    (Date.parse(options.cutoff_at) <= Date.parse(s.as_of) ? 'Changes closed ' : 'Changes close ') + when(options.cutoff_at, options.time_zone) + '.') : null, el('div', {class: 'actions'}, rows));
}
function pendingPanel(s, readAt) {
  const change = s.pending_change;
  return panel('pending', 'Request waiting for the carrier', el('dl', {class: 'facts'}, fact('Requested', planText(change.target)), fact('Sent', when(change.created_at, s.time_zone))),
    el('p', {class: 'note warn'}, 'The current delivery plan stays in effect until the carrier applies this request.'),
    has(TOOL.cancel) ? el('div', {class: 'form-actions'}, el('button', {type: 'button', class: 'button', 'data-withdraw': change.id, onclick: () => confirm({operation: TOOL.cancel, title: 'Withdraw this request?', confirmLabel: 'Withdraw request',
      intro: 'The carrier will not act on it and the delivery plan stays as it is.', commit: () => performCurrent(TOOL.cancel, {id: change.id}, readAt)})}, 'Withdraw request')) : null);
}
function collectionPanel(s, options, pass, readAt) {
  const recipient = s.access === 'recipient', zone = s.point?.time_zone || s.time_zone;
  const grants = recipient ? state.grants.filter(g => g.shipment_id === s.id) : [], content = [], shut = pointShut(s);
  if (pass) {
    // A pass stays valid through a closure, but it cannot be used while the point is closed.
    content.push(el('div', {class: 'pass', 'data-pass': pass.id, 'data-valid': String(pass.valid_now), 'data-point-open': String(!shut)},
      el('p', {}, pass.role === 'delegate' ? 'Your pass as authorized collector' : 'Your pickup pass'), el('p', {class: 'code', 'data-pass-code': 'true'}, pass.code),
      el('p', {'data-pass-validity': 'true'}, !pass.valid_now ? 'Expired. It was valid at ' + pass.point_name + ' until ' + when(pass.expires_at, zone) + '.'
        : shut ? ended(pass.point_name + ' is closed') + ' This pass cannot be used there while the point is closed. It stays valid until ' + when(pass.expires_at, zone) + '; the pickup deadline has not moved.'
        : 'Valid at ' + pass.point_name + ' until ' + when(pass.expires_at, zone) + '.')));
  } else if (s.status === 'at_pickup') content.push(el('p', {class: 'muted'}, 'No current pass.'));
  const rows = [];
  for (const g of grants) {
    const label = g.status === 'active' && !g.valid_now ? 'Expired' : GRANT[g.status];
    rows.push(el('div', {class: 'person', 'data-grant': g.id}, el('strong', {}, collectorName(g)), tag(label, g.status === 'active' && g.valid_now ? 'good' : null),
      el('small', {}, 'until ' + when(g.expires_at, zone)),
      g.status === 'active' && has(TOOL.grantRevoke) ? el('button', {type: 'button', class: 'button plain', 'data-revoke': g.id, onclick: () => confirm({operation: TOOL.grantRevoke, title: 'Revoke this authorization?', confirmLabel: 'Revoke authorization',
        intro: collectorName(g) + ' will no longer be able to collect this parcel. Their pass stops working at once.', commit: () => performCurrent(TOOL.grantRevoke, {id: g.id}, readAt)})}, 'Revoke') : null,
      g.status === 'active' && options?.delegation.allowed && has(TOOL.grantCreate) ? link(url(trackUrl(s.id) + '/authorize', {replace: g.id}), {class: 'button plain', 'data-replace': g.id}, 'Replace') : null));
  }
  if (recipient && options) {
    const d = options.delegation, can = d.allowed && has(TOOL.grantPreview) && has(TOOL.grantCreate) && state.collectors.length > 0;
    const note = d.allowed ? (state.collectors.length ? (can ? 'Until ' + when(d.latest_expires_at, zone) + ' at the latest.' : 'Read-only access.') : 'No saved collectors.') : WHY[d.reason] || UNAVAILABLE;
    rows.push(el('div', {class: 'person', 'data-option': 'delegation', 'data-allowed': String(d.allowed)},
      can ? link(trackUrl(s.id) + '/authorize', {class: 'button', 'data-authorize': 'true'}, 'Authorize a collector') : el('strong', {}, 'Authorize a collector'), el('small', {}, note)));
  }
  return panel('collection', 'Collection', content, rows.length ? el('div', {class: 'people'}, rows) : null);
}
const lost = id => el('div', {class: 'card empty', 'data-title': 'Parcel not found', 'data-missing': id}, el('h2', {}, 'We cannot find that parcel in this account'),
  el('p', {}, 'Check the address, or go back to ', link('/', {}, 'My deliveries'), '.'));
// The parcel a page is about and the version it was read at, or nothing when this person may not see it.
async function parcel(id) {
  try { const got = await call(TOOL.get, {id}); return {s: got.shipment, readAt: got.version}; } catch (e) { if (e.code === 'not_found') return {s: null}; throw e; }
}
async function tracking(r) {
  const {s, readAt} = await parcel(r.id);
  if (!s) return lost(r.id);
  const recipient = s.access === 'recipient';
  const [options, pass] = await Promise.all([
    recipient && has(TOOL.options) ? call(TOOL.options, {id: s.id}).then(x => x.options).catch(() => null) : null,
    s.status === 'at_pickup' && has(TOOL.pass) ? call(TOOL.pass, {id: s.id}).then(x => x.pass).catch(() => null) : null]);
  const details = el('dl', {class: 'facts'},
    recipient ? fact('From', s.sender_label) : null,
    recipient ? fact('Delivery plan', planText(s.plan, ['in_transit', 'attempt_failed'].includes(s.status))) : null,
    s.point ? fact('Pickup point', s.point.name + ' — ' + s.point.address_text) : null,
    s.point ? fact('Point status', (s.point.status === 'closed' ? 'Closed' : s.point.open_now ? 'Open now' : 'Closed at this hour') + (s.point.status_note ? ' — ' + s.point.status_note : '')) : null,
    s.point ? fact('Opening hours', hoursText(s.point)) : null,
    s.deadlines.map(d => (d.kind === 'hold_end' ? fact(d.passed ? 'Hold ended' : 'Hold ends', dayAnd(localDay(d.at, s.time_zone), s))
      : fact(DEADLINE[d.kind], when(d.at, d.kind === 'pickup' && s.point ? s.point.time_zone : s.time_zone) + (d.passed ? ' — passed' : '')))),
    s.attempt ? fact('Failed attempt', s.attempt.reason) : null,
    s.return_info ? fact('Return', s.return_info.reason + (s.return_info.completed_at ? ' Completed ' + when(s.return_info.completed_at, s.time_zone) + '.' : '')) : null,
    s.received && receivedText(s.received) ? fact('Received', receivedText(s.received)) : null,
    s.completed_at ? fact('Closed', when(s.completed_at, s.time_zone)) : null);
  // Tracking history, newest first, as a table: a heading row per day, then one row per event
  // with its time, what happened and the carrier's own sentence.
  const days = new Map();
  for (const e of [...s.timeline].reverse()) { const key = localDay(e.at, s.time_zone); days.set(key, [...(days.get(key) || []), e]); }
  const plain = text => text.toLowerCase().replace(/[^a-z0-9]+/g, '');
  const history = s.timeline.length ? panel('timeline', 'Tracking history', el('p', {class: 'muted small'}, 'Newest first. Times are ' + zoneName(s.time_zone) + '.'),
    el('table', {class: 'history'}, el('thead', {}, el('tr', {}, el('th', {scope: 'col'}, 'Time'), el('th', {scope: 'col'}, 'Event'), el('th', {scope: 'col'}, 'Details'))),
      el('tbody', {}, [...days].map(([key, entries]) => [el('tr', {class: 'day', 'data-day': key}, el('th', {colspan: 3, scope: 'colgroup'}, dayAnd(key, s))),
        entries.map(e => {
          const name = EVENT[e.kind] || 'Update';
          // The carrier's sentence is left out only where it says no more than the name of the event.
          return el('tr', {class: 'event', 'data-event': e.kind}, el('td', {class: 'at'}, el('time', {}, hm(e.at, s.time_zone))), el('th', {scope: 'row'}, name), el('td', {}, plain(e.summary) === plain(name) ? '' : e.summary));
        })])))) : null;
  const side = [s.pending_change ? pendingPanel(s, readAt) : null, recipient && !CLOSED.includes(s.status) && options ? optionsPanel(s, options) : null,
    s.status === 'at_pickup' || (recipient && state.grants.some(g => g.shipment_id === s.id)) ? collectionPanel(s, options, pass, readAt) : null].filter(Boolean);
  return el('article', {'data-title': s.contents_label, 'data-parcel': s.id, 'data-status': s.status},
    el('p', {class: 'crumbs'}, link('/', {}, 'My deliveries'), ' › ', s.contents_label),
    el('div', {class: 'page-head'}, el('h1', {}, s.contents_label), el('p', {'data-tracking': 'true'}, recipient ? 'Tracking number ' + s.tracking_number : 'Authorized pickup'),
      tag(STATUS[s.status], tone(s)), shutTag(s), s.pending_change ? tag('Change pending', 'warn') : null, missed(s) ? tag('Deadline passed', 'bad') : null),
    el('section', {class: 'card'}, hero(s), tracker(s)),
    el('div', {class: 'columns'}, el('div', {}, el('section', {class: 'card', 'data-panel': 'details', 'data-ready': 'true'}, el('h2', {}, 'Delivery details'), details), history),
      side.length ? el('aside', {'aria-label': 'What you can do'}, side) : null));
}

// ---------- forms: every write is reviewed before it is sent ----------
// A field is a list of choices or a set of cards to pick one from. Dates and times are always
// offered as choices worded like the rest of the page, never typed.
function field({name, label, required = false, options, cards, value, help, emptyLabel = 'None', placeholder, missing}) {
  if (cards) {
    // One card per choice; the chosen one is marked.
    const hidden = el('input', {type: 'hidden', 'data-field': name, 'data-missing': required ? missing || 'Choose one.' : null});
    const group = el('div', {class: 'places', role: 'group', 'aria-label': label, 'data-choice': name});
    const choose = id => { hidden.value = id; for (const b of group.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.value === id)); hidden.dispatchEvent(new Event('change')); };
    for (const card of cards) group.append(el('button', {type: 'button', class: 'place', 'aria-pressed': 'false', 'data-value': card.value, onclick: () => choose(card.value)}, card.content));
    hidden.choose = choose;
    return el('div', {class: 'field'}, el('span', {}, label + (required ? ' *' : '')), help ? el('small', {}, help) : null, group, hidden);
  }
  const input = el('select', {'data-field': name, 'aria-required': required ? 'true' : null, 'data-missing': required ? missing || 'Choose one.' : null});
  // A required choice with a placeholder starts empty, so nothing is sent that the person did not pick.
  if (!required || placeholder) input.append(el('option', {value: ''}, required ? placeholder : emptyLabel));
  for (const o of options) input.append(el('option', {value: o.value}, o.label));
  if (value !== undefined && value !== null) input.value = value;
  return el('label', {class: 'field'}, el('span', {}, label + (required ? ' *' : '')), help ? el('small', {}, help) : null, input);
}
// The App checks the request and returns a confirmation, the person reviews the effect, then the confirmed request is sent.
// `preview` answers with what the App said and the version it said it at; `commit` sends with that version.
function flow({operation, title, intro, back, fields, beside, confirmLabel, preview, reviewLines, commit}) {
  const inputs = el('div', {class: 'fields'}, fields.map(field)), review = el('div', {});
  const error = el('p', {role: 'alert', class: 'form-error'});
  const submit = el('button', {type: 'submit', class: 'button primary-action'}, 'Preview');
  const edit = el('button', {type: 'button', class: 'button', 'data-edit': 'true'}, 'Edit');
  const cancel = link(back, {class: 'button plain', 'data-cancel': 'true'}, 'Cancel');
  let args = null, checked = null, working = false;
  const all = () => [...inputs.querySelectorAll('[data-field]')], controls = () => [...inputs.querySelectorAll('[data-field], [data-choice] button')];
  const fail = (message, code) => { error.textContent = message; error.dataset.code = code || 'request_failed'; };
  const form = el('form', {class: 'card flow', novalidate: true, 'aria-label': title, 'data-flow': 'true', 'data-operation': operation, 'data-step': 'edit', onsubmit: async event => {
    event.preventDefault();
    if (working) return;
    working = true; submit.disabled = true; error.textContent = ''; delete error.dataset.code;
    try {
      if (!checked) {
        const unchosen = all().find(input => input.dataset.missing && input.value === '');
        if (unchosen) return fail(unchosen.dataset.missing, 'nothing_chosen');
        args = {};
        for (const input of all()) if (input.value !== '') args[input.dataset.field] = input.value;
        const result = await preview(args);
        if (!result.allowed) return fail(result.summary, result.reason);
        checked = result;
        form.dataset.step = 'review';
        for (const control of controls()) control.disabled = true;
        show(result);
        submit.textContent = confirmLabel;
        cancel.after(edit);
      } else {
        await send();
        // The form is done: read the ledger again and go back to the parcel.
        begin();
        try { form.removeAttribute('data-flow'); await load(); await go(back); } finally { end(); }
      }
    } catch (e) { fail(e.message, e.code); } finally { working = false; submit.disabled = false; }
  }}, el('p', {class: 'intro'}, intro), inputs, review, error, el('div', {class: 'form-actions'}, cancel, submit));
  const show = result => review.replaceChildren(el('div', {class: 'review', 'data-review': 'true'}, el('h3', {}, 'Review before sending'),
    el('dl', {class: 'facts'}, (reviewLines(result) || []).map(([label, value]) => fact(label, value))), el('p', {}, result.summary)));
  const reopen = () => {
    checked = null; form.dataset.step = 'edit'; review.replaceChildren();
    for (const control of controls()) control.disabled = false;
    submit.textContent = 'Preview'; edit.remove();
  };
  // The reviewed request is sent with the version of its preview. The App's version moves whenever
  // anything in the account changes (another parcel, or only the time), so an older version alone
  // says nothing about this request. The request is then checked again. The same confirmation
  // means the parcel is as it was reviewed and the outcome is the one reviewed: it is sent with
  // the current version. Otherwise the person is told what is true: why it can no longer be
  // asked for, or that the parcel changed and the request has to be looked at again.
  async function send() {
    for (let attempt = 1; ; attempt++) {
      try { return await commit(args, checked.confirmation, checked.version); } catch (e) {
        if (e.code !== 'stale_version' || attempt === TRIES) throw e;
        const again = await preview(args);
        if (!again.allowed) { reopen(); throw Object.assign(Error(again.summary), {code: again.reason}); }
        const same = again.confirmation === checked.confirmation;
        checked = again;
        if (!same) { show(again); throw Object.assign(Error('This parcel changed after you previewed the request. Check the request again, then send it.'), {code: 'review_again'}); }
      }
    }
  }
  edit.addEventListener('click', reopen);
  return beside ? el('div', {class: 'finder-layout'}, form, beside(inputs)) : form;
}
const flowPage = (s, title, body) => el('div', {'data-title': title + ' · ' + s.contents_label, 'data-flow-page': s.id},
  el('p', {class: 'crumbs'}, link('/', {}, 'My deliveries'), ' › ', link(trackUrl(s.id), {}, s.contents_label), ' › ', title),
  el('div', {class: 'page-head'}, el('h1', {}, title), el('p', {}, s.contents_label + ' · ' + STATUS[s.status])), body);
const refused = (s, text, code) => el('div', {class: 'card', 'data-refused': code || 'true'}, el('p', {class: 'note warn'}, text), el('div', {class: 'form-actions'}, link(trackUrl(s.id), {class: 'button'}, 'Back to the parcel')));
// Every calendar day from the first to the last the App allows, worded as on the rest of the page.
function dayChoices(range, s) {
  const out = [];
  for (let d = range.earliest_date; d && d <= range.latest_date; d = addDays(d, 1)) out.push({value: d, label: dayAnd(d, s)});
  return out;
}
// The address distances are measured from: where the parcel is going, or else the person's own first usable address.
const measuredFrom = s => state.addresses.find(a => a.id === s.plan?.address_id) || state.home;

// ---------- pickup points: cards and a map ----------
const pointCard = (p, n) => [
  n ? el('span', {class: 'n'}, n) : null,
  el('span', {class: 'about'}, el('span', {class: 'top'}, el('strong', {class: 'name'}, p.name), p.distance_m === null ? null : el('span', {class: 'distance', 'data-distance': p.distance_m}, miles(p.distance_m))),
    el('span', {class: 'address'}, p.address_text),
    el('span', {class: 'tags'}, tag(p.kind === 'locker' ? 'Locker' : 'Counter'), tag(p.accessible ? 'Step-free' : 'Not step-free', p.accessible ? null : 'warn'),
      tag(p.status === 'closed' ? 'Closed' : p.open_now ? 'Open now' : 'Closed at this hour', p.status === 'closed' ? 'bad' : p.open_now ? 'good' : 'warn'), p.accepts_redirects ? null : tag('No redirects', 'warn')),
    el('span', {class: 'hours'}, hoursText(p) + (p.status_note ? ' — ' + p.status_note : ''))),
  el('img', {src: '/art/kind-' + p.kind + '.svg', alt: p.kind === 'locker' ? 'Locker' : 'Counter', width: 48, height: 48})];
// The map is a picture of a real topographic map; the pins are placed on it from the coordinates the
// App gives. How a coordinate maps onto the picture, and the credit its source asks for, are read
// once, from the file kept with the picture.
async function town() { if (!state.town) state.town = await (await fetch('/art/town.json')).json(); }
function townMap(points, {from, chosen, onPick, wide = false}) {
  const {bounds: b, width, height, town: t} = state.town;
  // The picture runs on west of the town. The pickup points page shows all of it and lays its list
  // over that part; any other page shows the town's window.
  const left = wide ? 0 : t.x, shown = wide ? width : t.width, west = b.west + left / width * (b.east - b.west);
  const at = ({lat, lon}) => [Math.round((lon - b.west) / (b.east - b.west) * width), Math.round((b.north - lat) / (b.north - b.south) * height)];
  const inside = ({lat, lon}) => lat > b.south && lat < b.north && lon > west && lon < b.east;
  const pins = points.map((p, i) => svg('g', {class: 'pin', 'data-pin': p.id, 'data-open': String(p.status === 'open'), 'data-on': String(p.id === chosen), tabindex: 0, role: 'button',
    'aria-label': (i + 1) + '. ' + p.name, transform: 'translate(' + at(p.location).join(' ') + ')', onclick: () => onPick(p.id), onkeydown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPick(p.id); } }},
    svg('title', {}, p.name), svg('circle', {r: 24}), svg('text', {y: 7}, i + 1)));
  const home = from && inside(from.location) ? svg('g', {class: 'home-pin', 'data-home': from.id, transform: 'translate(' + at(from.location).join(' ') + ')'}, svg('title', {}, from.label), svg('path', {d: 'M0 -26 L22 -6 H14 V18 H-14 V-6 H-22 Z'})) : null;
  const key = (mark, label) => el('li', {'data-key': mark}, el('i', {}), label);
  return el('figure', {class: 'map', 'data-map': 'true', 'data-wide': String(wide)},
    svg('svg', {viewBox: left + ' 0 ' + shown + ' ' + height, role: 'group', 'aria-label': 'Map with ' + points.length + ' pickup points'}, svg('image', {href: '/art/town.png', width, height}), home, pins),
    el('ul', {class: 'key', 'aria-label': 'What the marks mean'}, key('open', 'In service'), key('closed', 'Closed'), key('chosen', 'Chosen'), home ? key('home', from.label) : null),
    el('figcaption', {'data-points-note': 'true'}, from ? el('span', {}, (home ? 'The house marks ' : 'Outside this map: ') + from.label + ' (' + from.line1 + '). Distances are straight-line from there. ') : null,
      el('span', {class: 'credit', 'data-map-credit': 'true'}, state.town.credit)));
}
// Laid out as a carrier's location finder is: the map fills the page from edge to edge, the list
// of points lies over its left side and scrolls there, and the filters are a bar over its top.
async function locations(r) {
  await town();
  const from = state.addresses.find(a => a.id === r.from) || state.home;
  const listed = has(TOOL.points) ? (await call(TOOL.points, {...(from ? {near_address_id: from.id} : {}), ...(r.stepfree ? {accessible_only: true} : {})})).items : [];
  const shown = listed.filter(p => (!r.kind || p.kind === r.kind) && (!r.open || p.open_now));
  const here = extra => url('/locations', {kind: r.kind, stepfree: r.stepfree, open: r.open, from: r.from, point: r.point, ...extra});
  const chip = (label, on, to, id) => link(to, {'aria-current': String(on), 'data-filter': id}, label);
  const place = (p, i) => link(here({point: p.id === r.point ? null : p.id}), {class: 'place', 'data-point': p.id, 'data-on': String(p.id === r.point)}, pointCard(p, i + 1),
    el('span', {class: 'show'}, p.id === r.point ? 'Shown on the map' : 'Show on the map'));
  return el('div', {class: 'locator', 'data-title': 'Pickup points', 'data-list': 'points'},
    el('div', {class: 'locator-head'}, el('h1', {}, 'Pickup points'), el('p', {}, 'Counters and lockers where a parcel can wait for you. A parcel can be collected only while its point is open and before its pickup deadline.')),
    el('div', {class: 'stage'},
      el('nav', {class: 'tabs filters', 'aria-label': 'Which pickup points'}, el('span', {}, 'Show'), chip('All', !r.kind && !r.stepfree && !r.open, url('/locations', {from: r.from}), 'all'),
        chip('Counters', r.kind === 'counter', here({kind: r.kind === 'counter' ? null : 'counter', point: null}), 'counter'), chip('Lockers', r.kind === 'locker', here({kind: r.kind === 'locker' ? null : 'locker', point: null}), 'locker'),
        chip('Step-free', r.stepfree, here({stepfree: !r.stepfree, point: null}), 'stepfree'), chip('Open now', r.open, here({open: !r.open, point: null}), 'open')),
      el('div', {class: 'results'},
        state.addresses.length > 1 ? el('label', {class: 'field'}, el('span', {}, 'Distances from'), el('select', {'data-from': 'true', onchange: e => go(here({from: e.target.value, point: null})).catch(showError)},
          state.addresses.map(a => el('option', {value: a.id, selected: a.id === from?.id}, a.label + ' — ' + a.line1 + ', ' + a.city)))) : null,
        el('p', {class: 'count', 'data-count': shown.length}, shown.length + ' of ' + listed.length + ' pickup points' + (from ? ', nearest first' : '')),
        shown.length ? el('div', {class: 'places'}, shown.map(place))
          : el('div', {class: 'empty'}, el('h2', {}, 'No pickup point matches'), el('p', {}, 'Remove a filter to see more.'))),
      townMap(shown, {from, chosen: r.point, onPick: id => go(here({point: id})).catch(showError), wide: true})));
}

// ---------- change the delivery ----------
async function change(r) {
  const {s} = await parcel(r.id), kind = r.kind;
  if (!s || !kind || s.access !== 'recipient' || !has(TOOL.options)) return s && kind ? lost(r.id) : s ? missing() : lost(r.id);
  const options = (await call(TOOL.options, {id: s.id})).options, o = options[kind], title = KIND[kind];
  if (!o.allowed) return flowPage(s, title, refused(s, WHY[o.reason] || 'This change is not available for this parcel.', o.reason));
  if (!has(TOOL.preview) || !has(TOOL.submit)) return flowPage(s, title, refused(s, 'This account can look at parcels but cannot change them.', 'read_only'));
  const addresses = ids => ids.map(id => ({value: id, label: addressLabel(id)}));
  const date = (name, label, range, more = {}) => ({name, label, options: dayChoices(range, s), ...more});
  const optional = range => (range.earliest_date ? [date('delivery_date', 'Delivery date', range, {emptyLabel: 'Next available delivery day'})] : []);
  let fields, beside = null;
  if (kind === 'redirect') {
    // Nearest first, measured by the App from the address the parcel is going to.
    const from = measuredFrom(s), listed = has(TOOL.points) ? (await call(TOOL.points, from ? {near_address_id: from.id} : {})).items : state.points;
    const eligible = listed.filter(p => o.point_ids.includes(p.id));
    fields = [{name: 'point_id', label: 'Pickup point', required: true, missing: 'Choose a pickup point.', cards: eligible.map((p, i) => ({value: p.id, content: pointCard(p, i + 1)})),
      help: (from ? 'Nearest first. Distances are straight-line from ' + from.label + ' (' + from.line1 + ').' : 'Points this parcel may go to.')}];
    // The map beside the cards shows the same points; a pin chooses its card.
    await town();
    const holder = el('div', {});
    beside = inputs => {
      const hidden = inputs.querySelector('[data-field=point_id]');
      const draw = () => holder.replaceChildren(townMap(eligible, {from, chosen: hidden.value, onPick: id => { if (!hidden.disabled) hidden.choose(id); }}));
      hidden.addEventListener('change', draw);
      draw();
      return holder;
    };
  } else {
    fields = {
      reschedule: () => [date('delivery_date', 'New delivery date', options.reschedule, {required: true, placeholder: 'Choose a date', missing: 'Choose a delivery date.'})],
      address: () => [{name: 'address_id', label: 'Deliver to', required: true, options: addresses(options.address.address_ids)}, ...optional(options.address)],
      hold: () => [date('hold_until', 'Hold until', options.hold, {required: true, placeholder: 'Choose a date', missing: 'Choose the day the hold ends.', help: 'Delivery resumes after the hold ends.'})],
      home_delivery: () => [{name: 'address_id', label: 'Deliver to', required: true, options: addresses(options.home_delivery.address_ids)}, ...optional(options.home_delivery)]
    }[kind]();
  }
  return flowPage(s, title, flow({
    operation: TOOL.submit, title, back: trackUrl(s.id), fields, beside, confirmLabel: 'Send request to carrier',
    intro: 'The carrier decides each request. The delivery plan changes only after the carrier applies it.',
    preview: async args => { const got = await call(TOOL.preview, {id: s.id, kind, ...args}); return {...got.preview, version: got.version}; },
    reviewLines: result => [['Current plan', planText(result.current_plan)], ['Requested', planText(result.proposed_plan)]],
    commit: (args, confirmation, version) => perform(TOOL.submit, {id: s.id, kind, ...args, confirmation}, version)
  }));
}

// ---------- let someone else collect ----------
// When an authorization may end: every full hour from the next one to the latest the App allows,
// worded in the pickup point's zone, and that latest moment itself.
function expiryChoices(options, zone) {
  const from = Date.parse(options.as_of), latest = Date.parse(options.delegation.latest_expires_at), HOUR = 3600000;
  const step = latest - from <= 72 * HOUR ? HOUR : latest - from <= 240 * HOUR ? 3 * HOUR : 6 * HOUR, out = [];
  const add = (at, note = '') => out.push({value: stamp(at), label: day(localDay(at, zone)) + ', ' + hm(at, zone) + note});
  for (let at = (Math.floor(from / step) + 1) * step; at < latest; at += step) add(at);
  add(latest, ' — latest allowed');
  return out;
}
async function authorize(r) {
  const {s} = await parcel(r.id);
  if (!s || s.access !== 'recipient' || !has(TOOL.options)) return lost(r.id);
  const options = (await call(TOOL.options, {id: s.id})).options, d = options.delegation;
  const current = state.grants.filter(g => g.shipment_id === s.id && g.status === 'active'), replace = current.find(g => g.id === r.replace) || null;
  const title = replace ? 'Replace authorization' : 'Authorize a collector';
  if (!d.allowed) return flowPage(s, title, refused(s, WHY[d.reason] || 'Nobody can be authorized for this parcel now.', d.reason));
  if (!has(TOOL.grantPreview) || !has(TOOL.grantCreate)) return flowPage(s, title, refused(s, 'This account can look at parcels but cannot authorize anyone.', 'read_only'));
  if (!state.collectors.length) return flowPage(s, title, refused(s, 'You have no saved collectors.', 'no_collectors'));
  const zone = s.point?.time_zone || s.time_zone;
  return flowPage(s, title, flow({
    operation: TOOL.grantCreate, title, back: trackUrl(s.id), confirmLabel: 'Authorize collection',
    intro: 'The collector gets their own pass for this parcel only. They cannot change the parcel or authorize anyone else.',
    fields: [
      {name: 'collector_person_id', label: 'Collector', required: true, value: replace?.collector_person_id,
        options: state.collectors.map(c => ({value: c.person_id, label: collectorName(c) + ' (' + c.relationship + ')'}))},
      {name: 'expires_at', label: 'Valid until (' + zoneName(zone) + ')', required: true, options: expiryChoices(options, zone), value: stamp(Date.parse(d.latest_expires_at)),
        help: 'No later than ' + when(d.latest_expires_at, zone) + '.'},
      ...(current.length ? [{name: 'replaces_grant_id', label: 'Replaces authorization', value: replace?.id,
        options: current.map(g => ({value: g.id, label: collectorName(g) + ', until ' + when(g.expires_at, zone)}))}] : [])
    ],
    preview: async args => { const got = await call(TOOL.grantPreview, {id: s.id, ...args}); return {...got.preview, version: got.version}; },
    reviewLines: result => [['Pickup point', pointName(result.point_id)], ['Valid until', when(result.expires_at, zone)]],
    commit: (args, confirmation, version) => perform(TOOL.grantCreate, {id: s.id, ...args, confirmation}, version)
  }));
}

// ---------- the other views ----------
const known = id => state.parcels.some(s => s.id === id);
// A row about a parcel leads to it when this person can open it.
const about = (id, attrs, ...content) => (known(id) ? link(trackUrl(id), {class: 'row', ...attrs}, ...content) : el('div', {class: 'row', ...attrs}, ...content));
const listPage = (name, title, intro, groups, none) => el('div', {'data-title': title, 'data-list': name},
  el('div', {class: 'page-head'}, el('h1', {}, title), el('p', {}, intro)),
  groups.some(([, rows]) => rows.length) ? groups.filter(([, rows]) => rows.length).map(([heading, rows]) => el('section', {class: 'group'},
    heading ? el('h2', {}, heading, el('span', {class: 'count'}, rows.length)) : null, el('div', {class: 'rows'}, rows)))
    : el('div', {class: 'card empty'}, el('h2', {}, none[0]), el('p', {}, none[1])));
const requests = () => listPage('changes', 'Change requests', 'A request changes nothing until the carrier applies it. Choose a request to open its parcel.',
  [[null, [...state.changes].reverse().map(c => about(c.shipment_id, {'data-change-id': c.id}, el('h3', {}, planText(c.target)),
    tag({pending: 'Pending', applied: 'Applied', rejected: 'Rejected', cancelled: 'Withdrawn'}[c.status], {applied: 'good', rejected: 'bad', pending: 'warn'}[c.status]),
    el('p', {}, parcelName(c.shipment_id) + ' · requested ' + when(c.created_at, carrierZone()) + (c.reason ? ' · ' + c.reason : ''))))]],
  ['No change requests', 'Requests you send to the carrier appear here with their decisions.']);
const collectors = () => listPage('collectors', 'Collectors', 'A collector can collect one parcel at its pickup point with their own pass, until the authorization ends.',
  [['People you can authorize', state.collectors.map(c => el('div', {class: 'row', 'data-collector': c.person_id}, el('h3', {}, collectorName(c)), tag('Saved collector'), el('p', {}, c.relationship)))],
    ['Authorizations', [...state.grants].reverse().map(g => about(g.shipment_id, {'data-grant-id': g.id}, el('h3', {}, collectorName(g) + ' — ' + parcelName(g.shipment_id)),
      tag(g.status === 'active' && !g.valid_now ? 'Expired' : GRANT[g.status], g.status === 'active' && g.valid_now ? 'good' : null),
      el('p', {}, 'At ' + pointName(g.point_id) + ' until ' + when(g.expires_at, pointZone(g.point_id)))))]],
  ['No collectors', 'Saved collectors and the authorizations you give them appear here.']);
const notices = () => listPage('notices', 'Notices', 'What the carrier has told you about the parcels you can see.',
  [[null, [...state.notices].reverse().map(n => about(n.shipment_id, {'data-notice-id': n.id}, el('h3', {}, NOTICE[n.type] || 'Notice'), el('time', {}, clock(n.at, carrierZone())), el('p', {}, n.message)))]],
  ['No notices', 'Carrier notices for your parcels appear here.']);
const missing = () => el('div', {class: 'card empty', 'data-title': 'Page not found', 'data-missing': 'page'}, el('h2', {}, 'There is no page at this address'), el('p', {}, 'Go to ', link('/', {}, 'My deliveries'), '.'));
const VIEWS = {deliveries, tracking, change, authorize, locations, requests, collectors, notices, missing};

// ---------- start ----------
(async () => {
  frame();
  try {
    const token = new URLSearchParams(location.hash.slice(1)).get('access');
    if (token) { history.replaceState(null, '', location.pathname + location.search); ({csrf} = await request('/session', 'POST', {token})); }
    else ({csrf} = await request('/session'));
    await load();
    await render();
  } catch (e) { showError(e); } finally { app.setAttribute('aria-busy', String(pending > 0)); }
})();
