import {el as node} from '/shared/client.js';
// Curbline's business page: book a scheduled ride, follow and change it, and settle it afterwards.
// Layout and flow follow scheduled-ride apps (where to, when, vehicle classes with upfront prices,
// confirm, trips, trip detail, receipt). Every value comes from the Agent MCP connection through the
// shared Web Host; nothing is stored in the browser. Raw IDs, cents and ISO times are never shown.

// Children may be nested lists; flatten them fully before handing them to the shared element helper.
const el = (tag, attrs, ...children) => node(tag, attrs, ...children.flat(Infinity));

// ---------- presentation catalog ----------
const OPTIONS = {
  standard: {name: 'Standard', seats: 4, bags: 3, blurb: 'Everyday rides', mark: 'S'},
  comfort: {name: 'Comfort', seats: 4, bags: 3, blurb: 'Newer cars, more legroom', mark: 'C'},
  xl: {name: 'XL', seats: 6, bags: 5, blurb: 'Room for groups and luggage', mark: 'XL'},
  wheelchair_accessible: {name: 'Wheelchair accessible', seats: 3, bags: 2, blurb: 'Ramp-equipped van, trained driver', mark: '♿'}
};
const ORDER = ['standard', 'comfort', 'xl', 'wheelchair_accessible'];
const STATUS = {scheduled: 'Reserved', driver_assigned: 'Driver assigned', driver_arrived: 'Driver has arrived', on_trip: 'On the trip',
  needs_attention: 'Needs your attention', completed: 'Completed', cancelled: 'Cancelled', rider_no_show: 'Missed pickup', lapsed: 'Expired'};
const ACTIVE = ['scheduled', 'driver_assigned', 'driver_arrived', 'on_trip', 'needs_attention'];
const ATTENTION = {large_shift: 'Your flight now lands more than 6 hours from the booked pickup.',
  no_vehicle_after_shift: 'No vehicle of this class is free at the new pickup time.', flight_cancelled: 'Your flight was cancelled.',
  airport_changed: 'Your flight now lands at a different airport. We never move a pickup to another airport.',
  driver_cancelled: 'Your driver cancelled and no replacement was found.'};
const FLIGHT = {scheduled: 'Scheduled', on_time: 'On time', delayed: 'Delayed', early: 'Early', cancelled: 'Cancelled', diverted: 'Diverted', landed: 'Landed', unknown: 'Status unknown'};
const SUPPORT = {fare_review: 'Review my fare', wait_fee_review: 'Review the waiting fee', lost_item: 'I lost an item', driver_no_show: 'My driver didn’t show up'};
const CASE = {submitted: 'Open', resolved_adjusted: 'Resolved with a refund', resolved_no_change: 'Resolved, no change'};
const LEDGER = {fare: 'Trip fare', wait_fee: 'Waiting time', toll: 'Tolls', cancellation_fee: 'Cancellation fee', no_show_fee: 'No-show fee', tip: 'Tip', adjustment: 'Refund'};
const DELIVERY = {delivered: 'Sent by email', pending_delivery: 'Waiting to send', delivery_failed: 'Email not delivered', no_recipient_channel: 'In the app only'};
const CANCEL_REASONS = ['Plans changed', 'Booked by mistake', 'Found another ride', 'Trip postponed', 'Other'];
const TZ = 'America/New_York';
const ERRORS = {
  pickup_too_soon: 'Scheduled pickups must be at least 30 minutes from now. Choose a later time.',
  pickup_too_far: 'You can schedule up to 30 days ahead. Choose an earlier date.',
  invalid_passengers: 'Check the number of riders, bags and child seats (up to 2 child seats, no more than the riders).',
  outside_service_area: 'That place is outside the Curbline service area.',
  invalid_flight: 'We couldn’t match that flight to this pickup. Check the flight number, date and arrival terminal.',
  quote_expired: 'This price has expired. Get a new price to continue.',
  quote_stale: 'Prices or availability changed since you looked. Get a new price to continue.',
  payment_declined: 'Your card was declined. Choose another payment method.',
  rider_not_found: 'That rider isn’t on your account.',
  change_token_expired: 'This change preview has expired. Preview the change again.',
  change_token_stale: 'The trip or prices changed since the preview. Preview the change again.',
  modify_not_allowed: 'This ride can’t be changed any more.',
  airport_change_requires_new_booking: 'A pickup can’t move to another airport. Book a new ride from that airport instead.',
  not_cancellable: 'This ride can no longer be cancelled.', already_cancelled: 'This ride is already cancelled.',
  tip_window_closed: 'Tips can be added within 72 hours of the ride.', expense_window_closed: 'The expense profile can be changed within 30 days of the ride.',
  case_already_open: 'You already have an open request for this ride.', not_eligible: 'That kind of request doesn’t apply to this ride.',
  invalid_amount: 'Enter a tip between $0.01 and $100.00.', person_not_found: 'That person isn’t on your account.', invalid_until: 'Sharing must end in the future.',
  share_not_found: 'That share has already ended.', no_change: 'Nothing changed.', stale_version: 'Something changed since this page loaded. Refresh to see the latest, then try again.',
  permission_denied: 'This action isn’t allowed for your account.', no_vehicle_for_requirements: 'No vehicle of this class is available then.'
};

// ---------- formatting ----------
const money = c => (c < 0 ? '−' : '') + '$' + (Math.abs(c) / 100).toFixed(2);
const fmt = (iso, o) => new Intl.DateTimeFormat('en-US', {timeZone: TZ, ...o}).format(new Date(iso));
const when = iso => iso ? fmt(iso, {weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'}) : '—';
const clock = iso => iso ? fmt(iso, {hour: 'numeric', minute: '2-digit'}) : '—';
const day = iso => fmt(iso, {weekday: 'long', month: 'long', day: 'numeric'});
const monthKey = iso => fmt(iso, {month: 'long', year: 'numeric'});
const person = id => String(id || '').replace(/^person-/, '').replace(/[-_]/g, ' ').replace(/\b\w/g, c => c.toUpperCase()) || 'Someone';
const minutesBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 60000);
function wall(iso) { // local date and HH:MM in the service time zone
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'}).formatToParts(new Date(iso)).map(x => [x.type, x.value]));
  return {date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}`};
}
function isoAt(date, time) { // a wall time in the service zone, as RFC 3339 with its offset
  const offsetAt = t => { const n = new Intl.DateTimeFormat('en-US', {timeZone: TZ, timeZoneName: 'longOffset'}).formatToParts(new Date(t)).find(x => x.type === 'timeZoneName').value; return n === 'GMT' ? '+00:00' : n.slice(3); };
  let off = offsetAt(Date.parse(`${date}T${time}:00Z`));
  off = offsetAt(Date.parse(`${date}T${time}:00${off}`));
  return `${date}T${time}:00${off}`;
}
const plusMinutes = (iso, m) => new Date(Date.parse(iso) + m * 60000).toISOString();

// ---------- connection (shared Host session, versioned writes) ----------
let csrf = '', tools = new Set(), version = null;
const pending = new Map();
async function request(url, method = 'GET', value) {
  const r = await fetch(url, {method, headers: method === 'POST' ? {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf} : {}, ...(method === 'POST' ? {body: JSON.stringify(value)} : {})});
  const out = await r.json();
  if (!r.ok) throw Error(out.error || 'Request failed');
  return out;
}
async function call(name, args = {}) {
  const r = await request('/api/call', 'POST', {name, arguments: args});
  if (r.version) version = r.version;
  if (!['ok', 'committed', 'ready'].includes(r.status)) throw Object.assign(Error(ERRORS[r.status] || r.message || 'Something went wrong.'), {code: r.status});
  return r;
}
// A write carries the version last read. An identical retry reuses its request ID, so a lost response
// never books, cancels or tips twice.
async function write(name, args) {
  const payload = {...args, expected_version: version};
  const key = name + JSON.stringify(payload);
  if (!pending.has(key)) pending.set(key, 'web-' + crypto.randomUUID());
  const r = await call(name, {...payload, request_id: pending.get(key)});
  pending.delete(key);
  return r;
}

// ---------- state ----------
const S = {tab: 'ride', step: 'where', places: [], methods: [], bookings: [], asOf: null, notifications: [], people: [],
  form: null, quotes: null, choice: null, booked: null, trip: null, tripTab: 'upcoming', flash: null};
const placeOf = id => S.places.find(p => p.place_id === id);
const placeName = id => placeOf(id)?.name || 'Unknown place';
const placeLine = id => { const p = placeOf(id); return !p ? '' : p.kind === 'airport_terminal' ? p.airport_name : p.address || ''; };
const methodLine = m => m ? `${m.label} · ${m.brand} ••${m.last4}` : 'Card';

async function load() {
  const discovered = await request('/api/tools');
  tools = new Set(discovered.tools.map(t => t.name));
  const [places, methods, list, notes] = await Promise.all([call('curbline.places.search', {}), call('curbline.payment_methods.list'),
    call('curbline.bookings.list', {}), call('curbline.notifications.list', {})]);
  S.places = places.places; S.methods = methods.payment_methods; S.bookings = list.bookings; S.asOf = list.as_of; S.notifications = notes.notifications;
  const riders = new Map();
  for (const b of S.bookings) riders.set(b.rider_person_id, (riders.get(b.rider_person_id) || 0) + 1);
  for (const n of S.notifications) if (!riders.has(n.recipient_person_id)) riders.set(n.recipient_person_id, 0);
  S.people = [...riders.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => id);
  if (!S.form) S.form = blankForm();
}
function blankForm() {
  const start = new Date(Math.ceil((Date.parse(S.asOf) + 75 * 60000) / 300000) * 300000).toISOString(), w = wall(start);
  return {pickup: null, dropoff: null, date: w.date, time: w.time, passengers: 1, bags: 0, child_seats: 0, rider: S.people[0] || null,
    trackFlight: false, flightCode: '', buffer: 20, method: S.methods.find(m => !m.declines)?.payment_method_id || S.methods[0]?.payment_method_id, notes: ''};
}

// ---------- shell ----------
const root = document.querySelector('#app');
const status = el('p', {role: 'status', 'aria-live': 'polite', id: 'status', class: 'cb-status'});
function setStatus(text, error = false) { status.textContent = text || ''; if (error) status.dataset.error = 'true'; else delete status.dataset.error; }
let busy = false;
async function act(fn) {
  if (busy) return;
  busy = true; root.setAttribute('aria-busy', 'true'); setStatus('Working…');
  try { await fn(); setStatus(''); } catch (e) { setStatus(''); if (!S.flash?.error) S.flash = {error: e.message, code: e.code}; render(); } finally { busy = false; root.setAttribute('aria-busy', 'false'); }
}
function go(tab) {
  if (tab === 'ride' && S.step === 'booked') { S.form = blankForm(); S.quotes = null; S.choice = null; S.booked = null; S.step = 'where'; } // a finished booking starts afresh
  S.tab = tab; S.flash = null; setStatus(''); render(); window.scrollTo(0, 0);
}

function shell(content) {
  const nav = [['ride', 'Ride', '▸'], ['trips', 'Trips', '▤'], ['activity', 'Activity', '✉']];
  const tab = ([id, label, sym]) => el('button', {type: 'button', class: 'cb-tab', 'aria-current': S.tab === id ? 'page' : false, onclick: () => go(id)}, el('span', {class: 'cb-tab-sym', 'aria-hidden': 'true'}, sym), el('span', {}, label));
  return el('div', {class: 'cb-shell'},
    el('header', {class: 'cb-top'}, el('div', {class: 'cb-brand'}, el('span', {class: 'cb-logo', 'aria-hidden': 'true'}, 'C'), el('strong', {}, 'Curbline')),
      el('nav', {class: 'cb-nav', 'aria-label': 'Main'}, nav.map(tab)),
      el('button', {type: 'button', class: 'cb-refresh', onclick: () => act(async () => { await load(); if (S.trip) await openTrip(S.trip.booking.booking_id, false); render(); })}, 'Refresh')),
    status, el('main', {class: 'cb-main'}, content),
    el('nav', {class: 'cb-bottom', 'aria-label': 'Main'}, nav.map(tab)));
}

function render() {
  const view = S.tab === 'ride' ? rideView() : S.tab === 'trips' ? (S.trip ? tripView() : tripsView()) : activityView();
  root.replaceChildren(shell(view));
}

// ---------- ride: where and when ----------
function placePicker(label, key, hint) {
  const f = S.form, chosen = f[key] ? placeOf(f[key]) : null;
  const input = el('input', {type: 'search', class: 'cb-place-input', placeholder: hint, 'aria-label': label, value: chosen ? chosen.name : '', autocomplete: 'off', 'data-field': key});
  const list = el('div', {class: 'cb-suggest', role: 'listbox', 'aria-label': label + ' suggestions'});
  const show = async () => {
    const q = input.value.trim();
    let found = S.places;
    if (q) { try { found = (await call('curbline.places.search', {query: q})).places; } catch (e) { found = []; } }
    list.replaceChildren(...found.slice(0, 7).map(p => el('button', {type: 'button', role: 'option', class: 'cb-suggestion', onclick: () => { f[key] = p.place_id; if (key === 'pickup' && p.kind !== 'airport_terminal') f.trackFlight = false; S.flash = null; render(); }},
      el('span', {class: 'cb-pin ' + (p.kind === 'airport_terminal' ? 'air' : ''), 'aria-hidden': 'true'}, p.kind === 'airport_terminal' ? '✈' : '●'),
      el('span', {}, el('strong', {}, p.name), el('small', {}, p.kind === 'airport_terminal' ? p.airport_name : p.address || 'Outside the service area')))));
    if (!found.length) list.append(el('p', {class: 'cb-muted cb-pad'}, 'No places match.'));
  };
  input.addEventListener('focus', show); input.addEventListener('input', () => { f[key] = null; show(); });
  return el('div', {class: 'cb-place'}, el('span', {class: 'cb-dot ' + key, 'aria-hidden': 'true'}), el('div', {class: 'cb-place-body'}, el('label', {class: 'cb-label'}, label), input, list));
}
// Places this account rides to most, as one-tap shortcuts (fills the pickup first, then the drop-off).
function recentPlaces() {
  const f = S.form, count = new Map();
  for (const b of S.bookings) for (const id of [b.pickup_place_id, b.dropoff_place_id]) count.set(id, (count.get(id) || 0) + 1);
  const top = [...count.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => id).filter(id => placeOf(id) && id !== f.pickup && id !== f.dropoff).slice(0, 4);
  if (!top.length || (f.pickup && f.dropoff)) return null;
  return el('div', {class: 'cb-recent'}, el('span', {class: 'cb-label'}, f.pickup ? 'Recent destinations' : 'Recent places'),
    el('div', {class: 'cb-chips'}, top.map(id => el('button', {type: 'button', class: 'cb-chip', onclick: () => { if (f.pickup) f.dropoff = id; else f.pickup = id; S.flash = null; render(); }},
      el('span', {class: 'cb-pin ' + (placeOf(id).kind === 'airport_terminal' ? 'air' : ''), 'aria-hidden': 'true'}, placeOf(id).kind === 'airport_terminal' ? '✈' : '↺'),
      el('span', {}, el('strong', {}, placeOf(id).name), el('small', {}, placeLine(id)))))));
}
function stepper(label, key, min, max, help) {
  const f = S.form;
  const set = v => { f[key] = Math.max(min, Math.min(max, v)); render(); };
  return el('div', {class: 'cb-stepper'}, el('span', {}, el('strong', {}, label), help ? el('small', {}, help) : null),
    el('div', {class: 'cb-stepper-ctl'}, el('button', {type: 'button', 'aria-label': 'Fewer ' + label.toLowerCase(), disabled: f[key] <= min, onclick: () => set(f[key] - 1)}, '−'),
      el('output', {'data-field': key}, String(f[key])), el('button', {type: 'button', 'aria-label': 'More ' + label.toLowerCase(), disabled: f[key] >= max, onclick: () => set(f[key] + 1)}, '+')));
}
function banner() {
  if (!S.flash?.error) return null;
  return el('div', {class: 'cb-banner', role: 'alert'}, el('strong', {}, 'We couldn’t do that'), el('p', {}, S.flash.error),
    S.flash.retry ? el('button', {type: 'button', class: 'cb-link', onclick: S.flash.retry}, S.flash.retryLabel || 'Try again') : null);
}
function request_() {
  const f = S.form, flight = f.trackFlight ? parseFlight(f.flightCode, f.date) : null;
  return {pickup_place_id: f.pickup, dropoff_place_id: f.dropoff, pickup_at: isoAt(f.date, f.time), passengers: f.passengers, bags: f.bags, child_seats: f.child_seats,
    ...(flight ? {flight, pickup_buffer_min: f.buffer} : {})};
}
function parseFlight(code, date) {
  const m = /^\s*([A-Za-z0-9]{2})\s*-?\s*(\d{1,4})\s*$/.exec(code || '');
  if (!m) throw Object.assign(Error('Enter the flight as airline code and number, for example NB 442.'), {code: 'invalid_flight'});
  return {carrier: m[1].toUpperCase(), number: m[2], local_date: date};
}

function rideView() {
  if (S.step === 'options' && S.quotes) return optionsView();
  if (S.step === 'confirm' && S.choice) return confirmView();
  if (S.step === 'booked' && S.booked) return bookedView();
  const f = S.form, pickup = f.pickup ? placeOf(f.pickup) : null, airport = pickup?.kind === 'airport_terminal';
  const upcoming = S.bookings.filter(b => ACTIVE.includes(b.status)).sort((a, b) => Date.parse(a.pickup_at) - Date.parse(b.pickup_at));
  const panel = el('section', {class: 'cb-card cb-book', 'aria-label': 'Schedule a ride'},
    el('h1', {class: 'cb-title'}, 'Where to?'),
    el('p', {class: 'cb-sub'}, 'Schedule a ride up to 30 days ahead. Your price is locked when you book.'),
    banner(),
    el('div', {class: 'cb-route'}, placePicker('Pickup', 'pickup', 'Pickup location'), placePicker('Drop-off', 'dropoff', 'Where are you going?')),
    recentPlaces(),
    el('div', {class: 'cb-when'}, el('label', {class: 'cb-field'}, el('span', {class: 'cb-label'}, 'Date'),
      el('input', {type: 'date', value: f.date, 'data-field': 'date', onchange: e => { f.date = e.target.value; }})),
      el('label', {class: 'cb-field'}, el('span', {class: 'cb-label'}, 'Pickup time'),
        el('input', {type: 'time', step: 300, value: f.time, 'data-field': 'time', onchange: e => { f.time = e.target.value; }}))),
    airport ? el('div', {class: 'cb-flight'},
      el('label', {class: 'cb-check'}, el('input', {type: 'checkbox', checked: f.trackFlight ? '' : false, 'data-field': 'trackFlight', onchange: e => { f.trackFlight = e.target.checked; render(); }}),
        el('span', {}, el('strong', {}, 'I’m arriving on a flight'), el('small', {}, 'We watch your flight and move the pickup if it lands early or late at this airport.'))),
      f.trackFlight ? el('div', {class: 'cb-when'},
        el('label', {class: 'cb-field'}, el('span', {class: 'cb-label'}, 'Flight number'), el('input', {type: 'text', placeholder: 'e.g. NB 442', value: f.flightCode, 'data-field': 'flightCode', oninput: e => { f.flightCode = e.target.value; }})),
        el('label', {class: 'cb-field'}, el('span', {class: 'cb-label'}, 'Pick me up'), el('select', {'data-field': 'buffer', onchange: e => { f.buffer = +e.target.value; }},
          [0, 10, 20, 30, 45, 60, 90].map(m => el('option', {value: m, selected: f.buffer === m ? '' : false}, m ? `${m} min after landing` : 'When the flight lands'))))) : null,
      f.trackFlight ? el('p', {class: 'cb-note'}, 'Set the pickup time to the scheduled arrival plus your wait. It adjusts automatically to the flight’s arrival time.') : null) : null,
    el('div', {class: 'cb-riders'},
      el('label', {class: 'cb-field'}, el('span', {class: 'cb-label'}, 'Who’s riding?'), el('select', {'data-field': 'rider', onchange: e => { f.rider = e.target.value; }},
        S.people.map(id => el('option', {value: id, selected: f.rider === id ? '' : false}, person(id))))),
      stepper('Riders', 'passengers', 1, 6), stepper('Bags', 'bags', 0, 5), stepper('Child seats', 'child_seats', 0, 2, 'Booster or car seat')),
    el('button', {type: 'button', class: 'cb-primary cb-wide', disabled: !(f.pickup && f.dropoff) ? '' : false, onclick: () => act(seePrices)}, 'See prices'));
  const side = el('section', {class: 'cb-card cb-side', 'aria-label': 'Upcoming rides'}, el('h2', {class: 'cb-h2'}, 'Upcoming'),
    upcoming.length ? upcoming.slice(0, 4).map(tripRow) : el('div', {class: 'cb-empty'}, el('strong', {}, 'No upcoming rides'), el('p', {}, 'Rides you schedule appear here.')),
    upcoming.length > 4 ? el('button', {type: 'button', class: 'cb-link', onclick: () => { S.tripTab = 'upcoming'; go('trips'); }}, 'See all upcoming rides') : null,
    el('div', {class: 'cb-promise'}, el('strong', {}, 'Scheduled ride promise'),
      el('ul', {}, el('li', {}, 'Upfront price, locked when you book'), el('li', {}, 'Free cancellation up to 60 minutes before pickup'),
        el('li', {}, 'Flights are tracked; airport pickups wait 60 minutes after landing at no charge'))));
  return el('div', {class: 'cb-grid'}, panel, side);
}

async function seePrices() {
  S.flash = null;
  const base = request_();
  const results = await Promise.all(ORDER.map(option => call('curbline.rides.quote', {...base, option}).then(r => r.quote).catch(e => ({error: e}))));
  const failed = results.find(r => r.error && r.error.code !== 'no_vehicle_for_requirements');
  if (results.every(r => r.error)) throw failed.error;
  S.quotes = {request: base, at: S.asOf, items: ORDER.map((option, i) => ({option, ...results[i]}))};
  S.choice = S.quotes.items.find(q => q.available && q.option === (S.choice?.option || 'standard')) || S.quotes.items.find(q => q.available) || null;
  S.step = 'options'; render();
}

// ---------- ride: vehicle classes ----------
function breakdown(b, km, min) {
  const rows = [['Base fare', b.base_cents], [`Distance (${km} km)`, b.distance_cents], [`Time (${min} min)`, b.time_cents]];
  if (b.surge_cents) rows.push([`Busy-time pricing (×${b.multiplier})`, b.surge_cents]);
  rows.push(['Booking fee', b.booking_fee_cents]);
  if (b.airport_fee_cents) rows.push(['Airport fee', b.airport_fee_cents]);
  return el('dl', {class: 'cb-breakdown'}, rows.map(([k, v]) => [el('dt', {}, k), el('dd', {}, money(v))]));
}
function optionsView() {
  const q = S.quotes, r = q.request;
  const items = q.items.map(item => {
    const o = OPTIONS[item.option], chosen = S.choice?.option === item.option;
    const fits = r.passengers <= o.seats && r.bags <= o.bags && !(r.child_seats && item.option === 'wheelchair_accessible');
    const meta = el('small', {}, `${o.seats} seats · ${o.bags} bags · ${o.blurb}`);
    if (!item.available) {
      const alt = (item.alternatives || []).filter(a => a.option === item.option);
      return el('div', {class: 'cb-option unavailable', 'data-option': item.option}, el('span', {class: 'cb-car', 'aria-hidden': 'true'}, o.mark),
        el('span', {class: 'cb-option-main'}, el('strong', {}, o.name), meta, el('em', {}, item.error?.message || (fits ? 'No vehicle available at this time' : 'Doesn’t fit your riders, bags or seats')),
          alt.map(a => el('button', {type: 'button', class: 'cb-link', onclick: () => { const w = wall(a.pickup_at); S.form.date = w.date; S.form.time = w.time; act(seePrices); }}, `Available at ${when(a.pickup_at)} · ${money(a.fare_cents)}`))),
        el('span', {class: 'cb-price muted'}, '—'));
    }
    return el('button', {type: 'button', class: 'cb-option', 'aria-pressed': chosen ? 'true' : 'false', 'data-option': item.option, onclick: () => { S.choice = item; render(); }},
      el('span', {class: 'cb-car', 'aria-hidden': 'true'}, o.mark), el('span', {class: 'cb-option-main'}, el('strong', {}, o.name), meta),
      el('span', {class: 'cb-price'}, money(item.fare_cents)));
  });
  const c = S.choice;
  const warnings = (c?.warnings || []).map(w => el('p', {class: 'cb-note warn'}, w === 'pickup_before_estimated_arrival' ? 'This pickup is earlier than the flight’s estimated arrival.' : w === 'flight_cancelled' ? 'This flight is currently cancelled.' : w));
  return el('div', {class: 'cb-grid'},
    el('section', {class: 'cb-card cb-book', 'aria-label': 'Choose a ride'},
      el('button', {type: 'button', class: 'cb-back', onclick: () => { S.step = 'where'; S.flash = null; render(); }}, '← Edit trip'),
      el('h1', {class: 'cb-title'}, 'Choose a ride'), summaryLine(r), banner(), el('div', {class: 'cb-options'}, items),
      c ? el('button', {type: 'button', class: 'cb-primary cb-wide', onclick: () => { S.step = 'confirm'; S.flash = null; render(); }}, `Choose ${OPTIONS[c.option].name} · ${money(c.fare_cents)}`) : el('p', {class: 'cb-muted'}, 'No vehicle class is available for this trip. Try another time.')),
    c ? el('section', {class: 'cb-card cb-side', 'aria-label': 'Price details'}, el('h2', {class: 'cb-h2'}, `${OPTIONS[c.option].name} price`),
      el('p', {class: 'cb-big'}, money(c.fare_cents)), breakdown(c.breakdown, c.distance_km, c.duration_min),
      el('p', {class: 'cb-note'}, `Price held until ${clock(c.expires_at)}. After that you’ll need a new price.`), warnings) : null);
}
function summaryLine(r) {
  return el('div', {class: 'cb-summary'}, el('div', {class: 'cb-summary-route'},
    el('span', {}, el('span', {class: 'cb-dot pickup', 'aria-hidden': 'true'}), placeName(r.pickup_place_id)), el('span', {}, el('span', {class: 'cb-dot dropoff', 'aria-hidden': 'true'}), placeName(r.dropoff_place_id))),
    el('small', {}, `${when(r.pickup_at)} · ${r.passengers} rider${r.passengers > 1 ? 's' : ''}${r.bags ? ` · ${r.bags} bag${r.bags > 1 ? 's' : ''}` : ''}${r.child_seats ? ` · ${r.child_seats} child seat${r.child_seats > 1 ? 's' : ''}` : ''}${r.flight ? ` · flight ${r.flight.carrier} ${r.flight.number}` : ''}`));
}

// ---------- ride: confirm ----------
function rules(pickupAt, airport) {
  return el('div', {class: 'cb-rules'}, el('h3', {}, 'Cancellation and waiting'), el('ul', {},
    el('li', {}, `Free cancellation until ${when(plusMinutes(pickupAt, -60))}. After that, a $10.00 cancellation fee.`),
    el('li', {}, airport ? 'Your driver waits at no charge until 60 minutes after your flight lands, then $0.50 per minute.' : 'Your driver waits 5 minutes at no charge after arriving, then $0.50 per minute.'),
    el('li', {}, 'If you don’t show up after the free wait, a $10.00 no-show fee applies.')));
}
function confirmView() {
  const c = S.choice, r = S.quotes.request, f = S.form, o = OPTIONS[c.option], airport = placeOf(r.pickup_place_id)?.kind === 'airport_terminal';
  return el('div', {class: 'cb-grid'},
    el('section', {class: 'cb-card cb-book', 'aria-label': 'Confirm your ride'},
      el('button', {type: 'button', class: 'cb-back', onclick: () => { S.step = 'options'; S.flash = null; render(); }}, '← Choose another ride'),
      el('h1', {class: 'cb-title'}, 'Confirm your ride'), banner(),
      el('div', {class: 'cb-confirm-head'}, el('span', {class: 'cb-car', 'aria-hidden': 'true'}, o.mark), el('span', {}, el('strong', {}, o.name), el('small', {}, `Pickup ${when(c.pickup_at)}`)), el('span', {class: 'cb-price'}, money(c.fare_cents))),
      summaryLine(r),
      el('div', {class: 'cb-kv'}, el('span', {}, 'Rider'), el('strong', {}, person(f.rider))),
      el('label', {class: 'cb-field'}, el('span', {class: 'cb-label'}, 'Payment'), el('select', {'data-field': 'payment', onchange: e => { f.method = e.target.value; }},
        S.methods.map(m => el('option', {value: m.payment_method_id, selected: f.method === m.payment_method_id ? '' : false}, `${methodLine(m)} · ${m.profile === 'business' ? 'Work' : 'Personal'}`)))),
      el('label', {class: 'cb-field'}, el('span', {class: 'cb-label'}, 'Note for the driver (optional)'), el('textarea', {rows: 2, maxlength: 500, 'data-field': 'notes', placeholder: 'Gate code, where to wait, extra help needed…', oninput: e => { f.notes = e.target.value; }}, f.notes)),
      rules(c.pickup_at, airport && !!r.flight),
      el('p', {class: 'cb-note'}, `This price is held until ${clock(c.expires_at)}.`),
      el('button', {type: 'button', class: 'cb-primary cb-wide', onclick: () => act(reserve)}, `Reserve ${o.name} · ${money(c.fare_cents)}`)),
    el('section', {class: 'cb-card cb-side'}, el('h2', {class: 'cb-h2'}, 'Price details'), breakdown(c.breakdown, c.distance_km, c.duration_min)));
}
async function reserve() {
  const f = S.form;
  try {
    const r = await write('curbline.bookings.create', {quote_token: S.choice.quote_token, payment_method_id: f.method, rider_person_id: f.rider, ...(f.notes.trim() ? {notes: f.notes.trim()} : {})});
    S.booked = r; S.step = 'booked'; S.flash = null;
    await load(); render();
  } catch (e) {
    if (['quote_expired', 'quote_stale'].includes(e.code)) S.flash = {error: e.message, retry: () => act(async () => { await seePrices(); S.step = 'confirm'; render(); }), retryLabel: 'Get a new price'};
    else S.flash = {error: e.message};
    render(); throw e;
  }
}
function bookedView() {
  const b = S.booked;
  return el('section', {class: 'cb-card cb-done', 'aria-label': 'Ride booked'},
    banner(), el('div', {class: 'cb-check-mark', 'aria-hidden': 'true'}, '✓'), el('h1', {class: 'cb-title'}, 'You’re booked'),
    el('p', {class: 'cb-sub'}, `${placeName(S.quotes.request.pickup_place_id)} to ${placeName(S.quotes.request.dropoff_place_id)}`),
    el('p', {class: 'cb-big'}, when(b.pickup_at)), el('p', {}, `${money(b.fare_cents)} is held on your card until the ride is complete.`),
    b.overlaps_with.length ? el('p', {class: 'cb-note warn'}, 'Heads up: this rider has another ride at about the same time.') : null,
    el('div', {class: 'cb-row-actions'}, el('button', {type: 'button', class: 'cb-primary', onclick: () => act(async () => { S.tab = 'trips'; await openTrip(b.booking_id); })}, 'View trip'),
      el('button', {type: 'button', onclick: () => { S.form = blankForm(); S.quotes = null; S.choice = null; S.booked = null; S.step = 'where'; render(); }}, 'Book another ride')));
}

// ---------- trips ----------
function tripRow(b) {
  return el('button', {type: 'button', class: 'cb-trip', 'data-trip': b.booking_id, onclick: () => act(async () => { S.tab = 'trips'; await openTrip(b.booking_id); })},
    el('span', {class: 'cb-trip-date'}, el('strong', {}, fmt(b.pickup_at, {month: 'short', day: 'numeric'})), el('small', {}, clock(b.pickup_at))),
    el('span', {class: 'cb-trip-main'}, el('strong', {}, `${placeName(b.pickup_place_id)} → ${placeName(b.dropoff_place_id)}`),
      el('small', {}, `${OPTIONS[b.option].name}${b.rider_person_id !== S.people[0] ? ' · for ' + person(b.rider_person_id) : ''}${b.flight ? ` · flight ${b.flight.carrier} ${b.flight.number}` : ''}`)),
    el('span', {class: 'cb-trip-end'}, el('span', {class: 'cb-pill ' + b.status}, STATUS[b.status]), el('small', {}, money(b.fare_cents))));
}
function tripsView() {
  const upcoming = S.bookings.filter(b => ACTIVE.includes(b.status)).sort((a, b) => Date.parse(a.pickup_at) - Date.parse(b.pickup_at));
  const past = S.bookings.filter(b => !ACTIVE.includes(b.status)).sort((a, b) => Date.parse(b.pickup_at) - Date.parse(a.pickup_at));
  const shown = S.tripTab === 'upcoming' ? upcoming : past, groups = [];
  for (const b of shown) { const k = monthKey(b.pickup_at); if (!groups.length || groups[groups.length - 1][0] !== k) groups.push([k, []]); groups[groups.length - 1][1].push(b); }
  const tab = (id, label, n) => el('button', {type: 'button', role: 'tab', class: 'cb-seg', 'aria-selected': S.tripTab === id ? 'true' : 'false', onclick: () => { S.tripTab = id; render(); }}, `${label} (${n})`);
  return el('section', {class: 'cb-card cb-list', 'aria-label': 'Your trips'}, el('h1', {class: 'cb-title'}, 'Trips'), banner(),
    el('div', {class: 'cb-segs', role: 'tablist'}, tab('upcoming', 'Upcoming', upcoming.length), tab('past', 'Past', past.length)),
    shown.length ? groups.map(([k, list]) => el('div', {class: 'cb-group'}, el('h3', {class: 'cb-group-title'}, k), list.map(tripRow)))
      : el('div', {class: 'cb-empty'}, el('strong', {}, S.tripTab === 'upcoming' ? 'No upcoming rides' : 'No past rides yet'),
        el('p', {}, S.tripTab === 'upcoming' ? 'Plan ahead: schedule a ride up to 30 days in advance.' : 'Completed and cancelled rides appear here.'),
        S.tripTab === 'upcoming' ? el('button', {type: 'button', class: 'cb-primary', onclick: () => go('ride')}, 'Schedule a ride') : null));
}

async function openTrip(id, rerender = true) {
  const [b, shares, cases, notes] = await Promise.all([call('curbline.bookings.get', {booking_id: id}), call('curbline.shares.list', {booking_id: id}),
    call('curbline.support.list', {booking_id: id}), call('curbline.notifications.list', {booking_id: id})]);
  const booking = b.booking;
  const receipt = ['completed', 'cancelled', 'rider_no_show', 'lapsed'].includes(booking.status) ? (await call('curbline.receipts.get', {booking_id: id})).receipt : null;
  if (booking.flight?.arrival_place_id && !placeOf(booking.flight.arrival_place_id)) S.places.push((await call('curbline.places.get', {place_id: booking.flight.arrival_place_id})).place);
  S.trip = {booking, shares: shares.shares, cases: cases.cases, notes: notes.notifications, receipt, asOf: b.as_of, panel: null};
  S.flash = null;
  if (rerender) { render(); window.scrollTo(0, 0); }
}
async function afterWrite(id) { await load(); await openTrip(id); }

const STEP_LABEL = {created: 'Ride booked', driver_assigned: 'Driver assigned', driver_arrived: 'Driver arrived', trip_started: 'Trip started', trip_completed: 'Trip completed',
  cancelled: 'Ride cancelled', rider_no_show: 'Marked as no-show', pickup_shifted: 'Pickup moved for your flight', needs_attention: 'Needs your attention', attention_updated: 'Needs your attention',
  adjustment_confirmed: 'New pickup time confirmed', changed: 'Ride changed', flight_set: 'Flight linked', flight_cleared: 'Flight unlinked', driver_cancelled: 'Driver cancelled', eta_updated: 'Arrival time updated',
  flight_landed: 'Flight landed', tipped: 'Tip added', expense_set: 'Expense details updated', share_created: 'Trip shared', share_revoked: 'Sharing stopped', support_opened: 'Help request sent',
  support_resolved: 'Help request resolved', refund_settled: 'Refund returned to your card', lapsed: 'Ride expired'};
function timeline(b) {
  const steps = ['scheduled', 'driver_assigned', 'driver_arrived', 'on_trip', 'completed'];
  const reached = new Set(b.history.map(h => h.to).filter(Boolean));
  const final = ['cancelled', 'rider_no_show', 'lapsed'].includes(b.status);
  const at = s => b.history.filter(h => h.to === s).slice(-1)[0]?.at;
  const bar = el('ol', {class: 'cb-steps'}, steps.map(s => el('li', {class: (reached.has(s) || b.status === s ? 'done' : '') + (b.status === s ? ' current' : '')},
    el('span', {class: 'cb-step-dot', 'aria-hidden': 'true'}), el('strong', {}, {scheduled: 'Booked', driver_assigned: 'Driver assigned', driver_arrived: 'Driver arrived', on_trip: 'On trip', completed: 'Completed'}[s]),
    el('small', {}, at(s) ? clock(at(s)) : ''))));
  const log = el('details', {class: 'cb-history'}, el('summary', {}, 'Trip activity'), el('ul', {}, b.history.filter(h => STEP_LABEL[h.action]).map(h =>
    el('li', {}, el('time', {}, when(h.at)), el('span', {}, STEP_LABEL[h.action] + (h.action === 'pickup_shifted' ? ` to ${clock(h.details.pickup_at)}` : h.action === 'cancelled' && h.details.reason ? ` — “${h.details.reason}”` : h.action === 'tipped' ? ` (${money(h.details.amount_cents)})` : ''))))));
  return el('div', {}, final ? el('p', {class: 'cb-pill big ' + b.status}, STATUS[b.status]) : bar, log);
}
function tripView() {
  const t = S.trip, b = t.booking, p = b.policy, active = ACTIVE.includes(b.status), canChange = ['scheduled', 'needs_attention'].includes(b.status);
  const head = el('div', {class: 'cb-trip-head'}, el('button', {type: 'button', class: 'cb-back', onclick: () => { S.trip = null; S.flash = null; render(); }}, '← All trips'),
    el('h1', {class: 'cb-title'}, day(b.pickup_at)), el('p', {class: 'cb-sub'}, `${clock(b.pickup_at)} pickup · ${OPTIONS[b.option].name} · ${STATUS[b.status]}`));
  const route = el('div', {class: 'cb-card cb-section'}, el('div', {class: 'cb-route-static'},
    el('div', {}, el('span', {class: 'cb-dot pickup', 'aria-hidden': 'true'}), el('span', {}, el('strong', {}, placeName(b.pickup_place_id)), el('small', {}, b.pickup_point && b.pickup_point !== placeName(b.pickup_place_id) ? 'Meet at ' + b.pickup_point : placeLine(b.pickup_place_id)))),
    el('div', {}, el('span', {class: 'cb-dot dropoff', 'aria-hidden': 'true'}), el('span', {}, el('strong', {}, placeName(b.dropoff_place_id)), el('small', {}, placeLine(b.dropoff_place_id))))),
    el('div', {class: 'cb-facts'}, fact('Rider', person(b.rider_person_id)), fact('Riders', `${b.passengers}${b.bags ? ` · ${b.bags} bag${b.bags > 1 ? 's' : ''}` : ''}${b.child_seats ? ` · ${b.child_seats} child seat${b.child_seats > 1 ? 's' : ''}` : ''}`),
      fact('Payment', methodLine(b.payment_method)), fact('Price', money(b.fare.fare_cents)), b.notes ? fact('Note', b.notes) : null,
      b.anchor_pickup_at !== b.pickup_at ? fact('Originally booked for', when(b.anchor_pickup_at)) : null));
  const driver = b.driver ? el('div', {class: 'cb-card cb-section cb-driver'}, el('span', {class: 'cb-avatar', 'aria-hidden': 'true'}, b.driver.first_name[0]),
    el('span', {}, el('strong', {}, b.driver.first_name), el('small', {}, `${b.vehicle.color[0].toUpperCase() + b.vehicle.color.slice(1)} ${b.vehicle.make_model}`)),
    el('span', {class: 'cb-plate'}, b.vehicle.plate),
    active && b.eta ? el('span', {class: 'cb-eta'}, b.status === 'driver_arrived' ? `Arrived ${clock(b.arrived_at)}` : `Arriving about ${clock(b.eta)}`) : null,
    b.status === 'driver_arrived' && p.free_wait_end ? el('small', {class: 'cb-wait'}, `Free waiting until ${clock(p.free_wait_end)}, then $0.50/min`) : null) : null;
  const f = b.flight;
  const flight = f ? el('div', {class: 'cb-card cb-section cb-flightcard'}, el('span', {class: 'cb-pin air', 'aria-hidden': 'true'}, '✈'),
    el('span', {}, el('strong', {}, `Flight ${f.carrier} ${f.number} · ${FLIGHT[f.status] || f.status}`),
      el('small', {}, f.landed_at ? `Landed ${clock(f.landed_at)} at ${placeName(f.arrival_place_id)}` : f.estimated_arrival ? `Arriving ${clock(f.estimated_arrival)}${f.scheduled_arrival !== f.estimated_arrival ? ` (scheduled ${clock(f.scheduled_arrival)})` : ''} at ${placeName(f.arrival_place_id)}` : 'Arrival time not yet known'),
      b.flight_tracking ? el('small', {}, `Pickup ${b.pickup_buffer_min ? b.pickup_buffer_min + ' min after landing' : 'when the flight lands'}; it moves with the flight at this airport.`) : null)) : null;
  const attention = b.status === 'needs_attention' && b.attention ? el('div', {class: 'cb-card cb-section cb-attention', role: 'alert'},
    el('strong', {}, 'Your pickup needs attention'), el('p', {}, ATTENTION[b.attention.reason] || 'Please review this ride.'),
    b.attention.proposed_pickup_at ? el('p', {}, `Suggested pickup: ${when(b.attention.proposed_pickup_at)}.`) : null,
    p.lapse_at ? el('p', {class: 'cb-muted'}, `If you do nothing, this ride expires at ${clock(p.lapse_at)}. Cancelling now is free.`) : null,
    el('div', {class: 'cb-row-actions'}, b.attention.reason === 'large_shift' && tools.has('curbline.bookings.confirm_adjustment') ? el('button', {type: 'button', class: 'cb-primary',
      onclick: () => act(async () => { await write('curbline.bookings.confirm_adjustment', {booking_id: b.booking_id}); await afterWrite(b.booking_id); })}, `Confirm ${clock(b.attention.proposed_pickup_at)} pickup`) : null)) : null;
  const actions = el('div', {class: 'cb-row-actions cb-trip-actions'},
    canChange ? el('button', {type: 'button', onclick: () => { t.panel = 'change'; render(); }}, 'Change pickup') : null,
    canChange && placeOf(b.pickup_place_id)?.kind === 'airport_terminal' ? el('button', {type: 'button', onclick: () => { t.panel = 'flight'; render(); }}, b.flight_tracking ? 'Change flight' : 'Add flight') : null,
    active && b.status !== 'on_trip' ? el('button', {type: 'button', onclick: () => { t.panel = 'share'; render(); }}, 'Share trip status') : null,
    p.cancellable ? el('button', {type: 'button', class: 'cb-danger', onclick: () => act(async () => { t.cancelPreview = await call('curbline.bookings.preview_cancel', {booking_id: b.booking_id}); t.panel = 'cancel'; render(); })}, 'Cancel ride') : null);
  return el('div', {class: 'cb-trip-page'}, head, banner(), el('div', {class: 'cb-grid'},
    el('div', {class: 'cb-col'}, attention, el('div', {class: 'cb-card cb-section'}, timeline(b)), driver, flight, route, actions, panel(t)),
    el('div', {class: 'cb-col'}, t.receipt ? receiptCard(t) : priceCard(b), sharesCard(t), t.receipt ? afterRide(t) : null, messagesCard(t))));
}
const fact = (k, v) => el('div', {class: 'cb-kv'}, el('span', {}, k), el('strong', {}, v));
function priceCard(b) {
  return el('div', {class: 'cb-card cb-section'}, el('h2', {class: 'cb-h2'}, 'Upfront price'), el('p', {class: 'cb-big'}, money(b.fare.fare_cents)),
    breakdown(b.fare.breakdown, b.fare.distance_km, b.fare.minutes), b.policy.free_until ? el('p', {class: 'cb-note'}, `Free cancellation until ${when(b.policy.free_until)}.`) : null,
    b.policy.cancel_fee_cents ? el('p', {class: 'cb-note warn'}, `Cancelling now costs ${money(b.policy.cancel_fee_cents)}.`) : null);
}

// ---------- trip panels: change, flight, share, cancel ----------
function panel(t) {
  const b = t.booking, close = () => { t.panel = null; t.changePreview = null; S.flash = null; render(); };
  const frame = (title, ...body) => el('section', {class: 'cb-card cb-section cb-panel', 'aria-label': title}, el('div', {class: 'cb-panel-head'}, el('h2', {class: 'cb-h2'}, title), el('button', {type: 'button', class: 'cb-link', onclick: close}, 'Close')), ...body);
  if (t.panel === 'change') {
    const w = wall(b.pickup_at), c = t.change || (t.change = {date: w.date, time: w.time, passengers: b.passengers, bags: b.bags, option: b.option});
    const preview = t.changePreview;
    return frame('Change pickup',
      el('div', {class: 'cb-when'}, el('label', {class: 'cb-field'}, el('span', {class: 'cb-label'}, 'Date'), el('input', {type: 'date', value: c.date, onchange: e => { c.date = e.target.value; t.changePreview = null; }})),
        el('label', {class: 'cb-field'}, el('span', {class: 'cb-label'}, 'Pickup time'), el('input', {type: 'time', step: 300, value: c.time, onchange: e => { c.time = e.target.value; t.changePreview = null; }}))),
      el('div', {class: 'cb-when'}, el('label', {class: 'cb-field'}, el('span', {class: 'cb-label'}, 'Ride'), el('select', {onchange: e => { c.option = e.target.value; t.changePreview = null; }}, ORDER.map(o => el('option', {value: o, selected: c.option === o ? '' : false}, OPTIONS[o].name)))),
        el('label', {class: 'cb-field'}, el('span', {class: 'cb-label'}, 'Riders'), el('input', {type: 'number', min: 1, max: 6, value: c.passengers, onchange: e => { c.passengers = +e.target.value; t.changePreview = null; }})),
        el('label', {class: 'cb-field'}, el('span', {class: 'cb-label'}, 'Bags'), el('input', {type: 'number', min: 0, max: 5, value: c.bags, onchange: e => { c.bags = +e.target.value; t.changePreview = null; }}))),
      preview ? el('div', {class: 'cb-preview'}, preview.available
        ? [el('p', {}, el('strong', {}, `New pickup ${when(preview.pickup_at)}`), ` · ${OPTIONS[preview.option].name} · ${money(preview.fare_cents)}`),
          el('p', {class: 'cb-muted'}, preview.fare_difference_cents === 0 ? 'Same price as now.' : `${preview.fare_difference_cents > 0 ? 'Costs' : 'Saves'} ${money(Math.abs(preview.fare_difference_cents))} compared with now. Held until ${clock(preview.expires_at)}.`)]
        : [el('p', {}, ERRORS.no_vehicle_for_requirements), (preview.alternatives || []).map(a => el('p', {class: 'cb-muted'}, `${OPTIONS[a.option].name} at ${when(a.pickup_at)} · ${money(a.fare_cents)}`))]) : null,
      el('div', {class: 'cb-row-actions'},
        el('button', {type: 'button', onclick: () => act(async () => {
          const changes = {};
          const at = isoAt(c.date, c.time);
          if (Date.parse(at) !== Date.parse(b.pickup_at)) changes.pickup_at = at;
          for (const k of ['option', 'passengers', 'bags']) if (c[k] !== b[k]) changes[k] = c[k];
          t.changePreview = await call('curbline.bookings.preview_change', {booking_id: b.booking_id, changes}); render();
        })}, 'Preview change'),
        preview?.available ? el('button', {type: 'button', class: 'cb-primary', onclick: () => act(async () => {
          await write('curbline.bookings.update', {booking_id: b.booking_id, change_token: preview.change_token}); t.change = null; await afterWrite(b.booking_id);
        })}, 'Confirm change') : null));
  }
  if (t.panel === 'flight') {
    const fl = t.flightForm || (t.flightForm = {code: b.flight ? `${b.flight.carrier} ${b.flight.number}` : '', date: b.flight?.local_date || wall(b.pickup_at).date, buffer: b.pickup_buffer_min ?? 20});
    return frame(b.flight_tracking ? 'Change flight' : 'Add your flight', el('p', {class: 'cb-muted'}, 'We’ll move the pickup when your flight’s arrival time changes, at this airport only.'),
      el('div', {class: 'cb-when'}, el('label', {class: 'cb-field'}, el('span', {class: 'cb-label'}, 'Flight number'), el('input', {type: 'text', value: fl.code, placeholder: 'e.g. NB 442', oninput: e => { fl.code = e.target.value; }})),
        el('label', {class: 'cb-field'}, el('span', {class: 'cb-label'}, 'Arrival date'), el('input', {type: 'date', value: fl.date, onchange: e => { fl.date = e.target.value; }})),
        el('label', {class: 'cb-field'}, el('span', {class: 'cb-label'}, 'Pick me up'), el('select', {onchange: e => { fl.buffer = +e.target.value; }}, [0, 10, 20, 30, 45, 60, 90].map(m => el('option', {value: m, selected: fl.buffer === m ? '' : false}, m ? `${m} min after landing` : 'At landing'))))),
      el('div', {class: 'cb-row-actions'},
        el('button', {type: 'button', class: 'cb-primary', onclick: () => act(async () => { await write('curbline.bookings.set_flight', {booking_id: b.booking_id, flight: parseFlight(fl.code, fl.date), pickup_buffer_min: fl.buffer}); t.flightForm = null; await afterWrite(b.booking_id); })}, 'Save flight'),
        b.flight_tracking ? el('button', {type: 'button', onclick: () => act(async () => { await write('curbline.bookings.set_flight', {booking_id: b.booking_id, flight: null}); t.flightForm = null; await afterWrite(b.booking_id); })}, 'Stop tracking') : null));
  }
  if (t.panel === 'share') {
    const others = S.people.filter(id => id !== b.rider_person_id), sh = t.shareForm || (t.shareForm = {person: others[0] || S.people[0], scope: 'status', hours: 3});
    return frame('Share trip status', el('p', {class: 'cb-muted'}, 'They’ll get updates when a driver is assigned, arrives and the ride ends. They never see the price or payment.'),
      el('label', {class: 'cb-field'}, el('span', {class: 'cb-label'}, 'Share with'), el('select', {onchange: e => { sh.person = e.target.value; }}, S.people.map(id => el('option', {value: id, selected: sh.person === id ? '' : false}, person(id))))),
      el('fieldset', {class: 'cb-radios'}, el('legend', {}, 'What they see'),
        [['status', 'Ride status only'], ['status_and_eta', 'Status, car and arrival time']].map(([v, label]) => el('label', {class: 'cb-check'}, el('input', {type: 'radio', name: 'scope', value: v, checked: sh.scope === v ? '' : false, onchange: () => { sh.scope = v; }}), el('span', {}, label)))),
      el('label', {class: 'cb-field'}, el('span', {class: 'cb-label'}, 'Stop sharing'), el('select', {onchange: e => { sh.hours = +e.target.value; }}, [1, 3, 6, 24].map(h => el('option', {value: h, selected: sh.hours === h ? '' : false}, `${h} hour${h > 1 ? 's' : ''} after pickup`)))),
      el('button', {type: 'button', class: 'cb-primary', onclick: () => act(async () => { await write('curbline.shares.create', {booking_id: b.booking_id, person_id: sh.person, scope: sh.scope, until: plusMinutes(b.pickup_at, sh.hours * 60)}); t.shareForm = null; await afterWrite(b.booking_id); })}, 'Start sharing'));
  }
  if (t.panel === 'cancel') {
    const pv = t.cancelPreview, cf = t.cancelForm || (t.cancelForm = {reason: CANCEL_REASONS[0]});
    return frame('Cancel this ride?', el('p', {class: pv.fee_cents ? 'cb-note warn' : 'cb-note'}, pv.fee_cents ? `A ${money(pv.fee_cents)} fee applies${pv.reason === 'driver_arrived' ? ' because your driver has already arrived' : ' because it’s less than 60 minutes before pickup'}.` : pv.reason === 'needs_attention_free' ? 'Cancelling is free while this ride needs your attention.' : `Cancelling is free${pv.free_until ? ` until ${when(pv.free_until)}` : ''}.`),
      el('label', {class: 'cb-field'}, el('span', {class: 'cb-label'}, 'Reason'), el('select', {onchange: e => { cf.reason = e.target.value; }}, CANCEL_REASONS.map(r => el('option', {value: r, selected: cf.reason === r ? '' : false}, r)))),
      el('div', {class: 'cb-row-actions'}, el('button', {type: 'button', class: 'cb-danger solid', onclick: () => act(async () => { await write('curbline.bookings.cancel', {booking_id: b.booking_id, reason: cf.reason}); t.cancelForm = null; await afterWrite(b.booking_id); })}, pv.fee_cents ? `Cancel and pay ${money(pv.fee_cents)}` : 'Cancel ride'),
        el('button', {type: 'button', onclick: close}, 'Keep ride')));
  }
  return null;
}
function sharesCard(t) {
  if (!t.shares.length) return null;
  return el('div', {class: 'cb-card cb-section'}, el('h2', {class: 'cb-h2'}, 'Shared with'), t.shares.map(s => el('div', {class: 'cb-share'},
    el('span', {class: 'cb-avatar small', 'aria-hidden': 'true'}, person(s.person_id)[0]),
    el('span', {}, el('strong', {}, person(s.person_id)), el('small', {}, `${s.scope === 'status' ? 'Ride status' : 'Status, car and arrival time'} · ${s.status === 'active' ? 'until ' + when(s.until) : s.status === 'revoked' ? 'stopped ' + when(s.ended_at) : 'ended ' + when(s.ended_at)}`)),
    s.status === 'active' ? el('button', {type: 'button', class: 'cb-link', onclick: () => act(async () => { await write('curbline.shares.revoke', {share_id: s.share_id}); await afterWrite(t.booking.booking_id); })}, 'Stop') : null)));
}

// ---------- receipt and after the ride ----------
function receiptCard(t) {
  const r = t.receipt, b = t.booking;
  const lines = r.entries.filter(e => !(e.type === 'hold' && e.status !== 'captured')).map(e => {
    const label = e.type === 'refund' ? (e.status === 'refunded' ? 'Refund' : 'Refund (on its way)') : LEDGER[e.kind];
    return el('div', {class: 'cb-kv' + (e.type === 'refund' ? ' refund' : '')}, el('span', {}, label), el('strong', {}, (e.type === 'refund' ? '−' : '') + money(e.amount_cents)));
  });
  return el('div', {class: 'cb-card cb-section cb-receipt'}, el('h2', {class: 'cb-h2'}, 'Receipt'),
    b.trip ? el('p', {class: 'cb-muted'}, `${b.trip.distance_km} km · ${b.trip.duration_min} min · ${clock(b.started_at)}–${clock(b.completed_at)}`) : null,
    lines.length ? lines : el('p', {class: 'cb-muted'}, 'Nothing was charged for this ride.'),
    el('div', {class: 'cb-kv total'}, el('span', {}, 'Total'), el('strong', {}, money(r.net_cents))),
    r.refund_pending_cents ? el('p', {class: 'cb-note'}, `${money(r.refund_pending_cents)} is on its way back to your card.`) : null,
    el('p', {class: 'cb-muted'}, `Charged to ${methodLine(r.payment_method)} · ${r.expense.profile === 'business' ? 'Work' : 'Personal'}${r.expense.memo ? ' · ' + r.expense.memo : ''}`),
    b.status === 'completed' ? el('details', {class: 'cb-history'}, el('summary', {}, 'How the fare was calculated'), breakdown(b.fare.breakdown, b.fare.distance_km, b.fare.minutes)) : null);
}
function afterRide(t) {
  const b = t.booking, p = b.policy, now = Date.parse(t.asOf), out = [];
  const tipped = t.receipt.entries.some(e => e.kind === 'tip');
  if (b.status === 'completed' && !tipped && p.tip_until && now <= Date.parse(p.tip_until) && tools.has('curbline.trips.tip')) {
    const total = b.fare.fare_cents, tip = t.tip || (t.tip = {custom: ''});
    out.push(el('div', {class: 'cb-card cb-section'}, el('h2', {class: 'cb-h2'}, `Add a tip for ${b.driver?.first_name || 'your driver'}`),
      el('p', {class: 'cb-muted'}, `You can tip until ${when(p.tip_until)}. 100% goes to your driver.`),
      el('div', {class: 'cb-tips'}, [15, 18, 20, 25].map(pct => el('button', {type: 'button', class: 'cb-tip', onclick: () => act(async () => { await write('curbline.trips.tip', {booking_id: b.booking_id, amount_cents: Math.round(total * pct / 100)}); await afterWrite(b.booking_id); })},
        el('strong', {}, pct + '%'), el('small', {}, money(Math.round(total * pct / 100)))))),
      el('div', {class: 'cb-inline'}, el('input', {type: 'number', min: 0.01, max: 100, step: 0.01, placeholder: 'Other amount ($)', 'aria-label': 'Other tip amount in dollars', value: tip.custom, oninput: e => { tip.custom = e.target.value; }}),
        el('button', {type: 'button', onclick: () => act(async () => { await write('curbline.trips.tip', {booking_id: b.booking_id, amount_cents: Math.round(parseFloat(tip.custom) * 100)}); await afterWrite(b.booking_id); })}, 'Add tip'))));
  }
  if (b.status === 'completed' && p.expense_until && now <= Date.parse(p.expense_until)) {
    const ex = t.expense || (t.expense = {profile: b.expense.profile, memo: b.expense.memo || ''});
    out.push(el('div', {class: 'cb-card cb-section'}, el('h2', {class: 'cb-h2'}, 'Expense details'),
      el('div', {class: 'cb-segs'}, ['personal', 'business'].map(v => el('button', {type: 'button', class: 'cb-seg', 'aria-selected': ex.profile === v ? 'true' : 'false', onclick: () => { ex.profile = v; render(); }}, v === 'business' ? 'Work' : 'Personal'))),
      el('label', {class: 'cb-field'}, el('span', {class: 'cb-label'}, 'Expense memo'), el('input', {type: 'text', maxlength: 200, value: ex.memo, placeholder: 'e.g. Client visit', oninput: e => { ex.memo = e.target.value; }})),
      el('button', {type: 'button', onclick: () => act(async () => { await write('curbline.trips.set_expense', {booking_id: b.booking_id, profile: ex.profile, ...(ex.memo.trim() ? {memo: ex.memo.trim()} : {})}); t.expense = null; await afterWrite(b.booking_id); })}, 'Save expense details')));
  }
  const help = t.help || (t.help = {reason: b.status === 'completed' ? 'fare_review' : 'driver_no_show', note: ''});
  const send = el('button', {type: 'button', disabled: help.note.trim() ? false : '', onclick: () => act(async () => { await write('curbline.support.open', {booking_id: b.booking_id, reason: help.reason, note: help.note.trim()}); t.help = null; await afterWrite(b.booking_id); })}, 'Send request');
  out.push(el('div', {class: 'cb-card cb-section'}, el('h2', {class: 'cb-h2'}, 'Help with this ride'),
    t.cases.map(c => el('div', {class: 'cb-case'}, el('strong', {}, SUPPORT[c.reason]), el('small', {}, `${CASE[c.status]} · sent ${when(c.created_at)}`),
      c.resolution_note ? el('p', {}, c.resolution_note) : null, c.adjustment_cents ? el('p', {class: 'cb-muted'}, `Refund ${money(-c.adjustment_cents)}`) : null)),
    t.cases.some(c => c.status === 'submitted') ? el('p', {class: 'cb-muted'}, 'We’re looking into your request.') : [
      el('label', {class: 'cb-field'}, el('span', {class: 'cb-label'}, 'What went wrong?'), el('select', {onchange: e => { help.reason = e.target.value; }}, Object.entries(SUPPORT).map(([v, label]) => el('option', {value: v, selected: help.reason === v ? '' : false}, label)))),
      el('label', {class: 'cb-field'}, el('span', {class: 'cb-label'}, 'Tell us more'), el('textarea', {rows: 3, maxlength: 1000, placeholder: 'What happened?', oninput: e => { help.note = e.target.value; send.disabled = !help.note.trim(); }}, help.note)),
      send]));
  return out;
}

// ---------- messages ----------
// App notification text is shown as plain text, with internal references replaced by words.
const readable = text => String(text || '')
  .replace(/\b([Yy]our) (pickup|ride|booking) bk-\d+/g, '$1 $2').replace(/\b(?:Booking|Ride) bk-\d+/g, 'Your ride')
  .replace(/\b(booking|ride|pickup) bk-\d+/g, 'your $1').replace(/\bbk-\d+\b/g, 'your ride')
  .replace(/\b(wheelchair_accessible|standard|comfort|xl)\b/g, o => OPTIONS[o].name).replace(/\bpassenger\(s\)/g, 'rider(s)');
function message(n) {
  return el('article', {class: 'cb-message'}, el('div', {class: 'cb-message-top'}, el('strong', {}, readable(n.title)), el('time', {}, when(n.created_at))),
    el('p', {}, readable(n.body)), el('small', {}, `To ${person(n.recipient_person_id)}${n.recipient_role !== 'booker' ? ` (${n.recipient_role === 'rider' ? 'rider' : 'following the ride'})` : ''} · ${DELIVERY[n.status]}`));
}
function messagesCard(t) {
  if (!t.notes.length) return null;
  return el('div', {class: 'cb-card cb-section'}, el('h2', {class: 'cb-h2'}, 'Messages about this ride'), [...t.notes].reverse().map(message));
}
function activityView() {
  const list = [...S.notifications].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
  return el('section', {class: 'cb-card cb-list', 'aria-label': 'Activity'}, el('h1', {class: 'cb-title'}, 'Activity'), banner(),
    el('p', {class: 'cb-sub'}, 'Messages sent about your rides in the last 30 days.'),
    list.length ? list.map(n => el('button', {type: 'button', class: 'cb-message-row', onclick: () => act(async () => { S.tab = 'trips'; await openTrip(n.booking_id); })}, message(n)))
      : el('div', {class: 'cb-empty'}, el('strong', {}, 'No messages yet'), el('p', {}, 'Booking confirmations, driver updates and receipts appear here.')));
}

// ---------- styles (constructed stylesheet; the Host's CSP allows no inline style) ----------
const css = `
body[data-app=curbline]{--cb-ink:#14181f;--cb-muted:#667085;--cb-line:#e6e8ec;--cb-bg:#f4f5f7;--cb-accent:#0b6e4f;--cb-accent-soft:#e7f4ee;--cb-warn:#a15c07;--cb-warn-soft:#fff6e5;--cb-danger:#b42318;background:var(--cb-bg);color:var(--cb-ink);font-size:15px}
body[data-app=curbline] button{border-radius:10px}
.cb-shell{min-height:100vh;display:flex;flex-direction:column}
.cb-top{position:sticky;top:0;z-index:5;display:flex;align-items:center;gap:24px;padding:12px 32px;background:#111418;color:#fff}
.cb-brand{display:flex;align-items:center;gap:10px;font-size:19px;letter-spacing:-.02em}
.cb-logo{display:grid;place-items:center;width:30px;height:30px;border-radius:8px;background:var(--cb-accent);font-weight:800}
.cb-nav{display:flex;gap:6px}.cb-tab{display:flex;gap:7px;align-items:center;background:transparent!important;border:0!important;color:#c9ced6!important;padding:8px 14px!important;border-radius:999px!important}
.cb-tab[aria-current=page]{background:#2a2f37!important;color:#fff!important;font-weight:600}.cb-tab-sym{font-size:13px}
.cb-refresh{margin-left:auto;background:transparent!important;color:#c9ced6!important;border-color:#3a404a!important}
.cb-status{min-height:0;margin:0;padding:0 32px;font-size:13px}.cb-status:empty{display:none}.cb-status[data-error=true]{padding:8px 32px;background:#fef3f2;color:var(--cb-danger)}
.cb-main{flex:1;width:100%;max-width:1160px;margin:0 auto;padding:28px 24px 96px}
.cb-bottom{display:none}
.cb-grid{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,.85fr);gap:22px;align-items:start}
.cb-col{display:grid;gap:16px;min-width:0}
.cb-card{background:#fff;border:1px solid var(--cb-line);border-radius:16px;padding:26px;min-width:0}
.cb-section{padding:20px 22px}
.cb-title{font-size:30px;font-weight:750;letter-spacing:-.035em;line-height:1.15;margin-bottom:6px}
.cb-sub{color:var(--cb-muted);margin-bottom:18px}.cb-h2{font-size:17px;font-weight:700;letter-spacing:-.01em;margin-bottom:12px}
.cb-big{font-size:28px;font-weight:750;letter-spacing:-.03em;margin:4px 0 12px}
.cb-muted,.cb-card small{color:var(--cb-muted)}.cb-pad{padding:10px 14px}
.cb-label{display:block;font-size:12px;font-weight:600;color:var(--cb-muted);margin-bottom:5px;text-transform:none}
.cb-field{display:block;margin:12px 0}
.cb-route{position:relative;border:1px solid var(--cb-line);border-radius:14px;background:#fafbfc}
.cb-place{display:flex;gap:12px;padding:10px 14px;position:relative}.cb-place+.cb-place{border-top:1px solid var(--cb-line)}
.cb-place-body{flex:1;min-width:0;position:relative}.cb-place-input{border:0!important;background:transparent!important;padding:2px 0!important;font-size:16px!important;font-weight:600}
.cb-dot{display:inline-block;width:10px;height:10px;border-radius:50%;background:var(--cb-ink);flex-shrink:0;margin-top:22px}.cb-dot.dropoff{border-radius:2px;background:var(--cb-accent)}
.cb-suggest{display:none;position:absolute;left:-24px;right:-14px;top:100%;z-index:4;background:#fff;border:1px solid var(--cb-line);border-radius:12px;box-shadow:0 14px 34px #10182822;max-height:320px;overflow:auto}
.cb-place-body:focus-within .cb-suggest{display:block}
.cb-suggestion{display:flex!important;gap:12px;align-items:center;width:100%;text-align:left;border:0!important;border-radius:0!important;padding:11px 14px!important;background:#fff}
.cb-suggestion:hover{background:var(--cb-accent-soft)!important}.cb-suggestion strong{display:block;font-size:14px}
.cb-pin{display:grid;place-items:center;width:30px;height:30px;border-radius:50%;background:#eef0f3;font-size:10px;flex-shrink:0}.cb-pin.air{font-size:15px;background:#e8f1fb;color:#1d5fa8}
.cb-recent{margin:14px 0 4px}.cb-chips{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:8px}
.cb-chip{display:flex!important;gap:10px;align-items:center;text-align:left;padding:8px 10px!important;border-radius:12px!important;background:#fafbfc}.cb-chip strong{display:block;font-size:13.5px}.cb-chip small{display:block;font-size:12px}
.cb-when{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:12px}.cb-when .cb-field{margin-bottom:0}
.cb-flight{margin-top:14px;padding:14px;border-radius:12px;background:#f3f7fc;border:1px solid #dbe7f5}
.cb-check{display:flex;gap:10px;align-items:flex-start;cursor:pointer}.cb-check input{width:18px;height:18px;margin-top:3px;accent-color:var(--cb-accent);flex-shrink:0}.cb-check strong{display:block}
.cb-riders{margin:8px 0 18px}.cb-stepper{display:flex;align-items:center;justify-content:space-between;padding:10px 0;border-bottom:1px solid var(--cb-line)}
.cb-stepper-ctl{display:flex;align-items:center;gap:12px}.cb-stepper-ctl button{width:34px;height:34px;padding:0!important;border-radius:50%!important;font-size:18px}.cb-stepper-ctl output{min-width:18px;text-align:center;font-weight:700}
.cb-primary{background:var(--cb-ink)!important;color:#fff!important;border-color:var(--cb-ink)!important;font-weight:650;padding:12px 18px!important}
.cb-primary:hover{filter:brightness(1.25)}.cb-wide{width:100%;margin-top:14px;font-size:16px;padding:15px!important}
.cb-link{border:0!important;background:transparent!important;color:var(--cb-accent)!important;padding:4px 0!important;font-weight:600;text-align:left}
.cb-back{border:0!important;background:transparent!important;padding:0!important;color:var(--cb-muted)!important;margin-bottom:10px;font-weight:600}
.cb-danger{color:var(--cb-danger)!important;border-color:#f2c6c2!important}.cb-danger.solid{background:var(--cb-danger)!important;color:#fff!important}
.cb-note{font-size:13px;padding:10px 12px;border-radius:10px;background:var(--cb-accent-soft);color:#14513b;margin:10px 0}.cb-note.warn{background:var(--cb-warn-soft);color:var(--cb-warn)}
.cb-banner{border:1px solid #f4c7c3;background:#fef3f2;color:#7a271a;border-radius:12px;padding:12px 14px;margin:0 0 16px}.cb-banner p{margin-top:3px}
.cb-options{display:grid;gap:8px;margin:12px 0}
.cb-option{display:flex!important;align-items:center;gap:14px;width:100%;text-align:left;padding:14px!important;border:2px solid var(--cb-line)!important;border-radius:14px!important;background:#fff}
.cb-option[aria-pressed=true]{border-color:var(--cb-ink)!important;background:#fafafa}.cb-option.unavailable{opacity:.62;border-style:dashed!important}
.cb-option-main{flex:1;min-width:0}.cb-option-main strong{display:block;font-size:16px}.cb-option-main em{display:block;font-style:normal;font-size:13px;color:var(--cb-warn);margin-top:3px}
.cb-car{display:grid;place-items:center;width:52px;height:38px;border-radius:10px;background:#eef1f4;font-weight:800;font-size:15px;flex-shrink:0}
.cb-price{font-size:17px;font-weight:750;white-space:nowrap}
.cb-breakdown{display:grid;grid-template-columns:1fr auto;gap:8px 16px;margin:6px 0 10px;font-size:14px}.cb-breakdown dt{color:var(--cb-muted)}.cb-breakdown dd{margin:0;text-align:right;font-variant-numeric:tabular-nums}
.cb-summary{padding:12px 14px;border-radius:12px;background:#f7f8fa;margin:6px 0 10px}.cb-summary-route{display:grid;gap:4px;font-weight:600}.cb-summary-route>span{display:flex;gap:10px;align-items:center}.cb-summary-route .cb-dot{margin:0}
.cb-confirm-head{display:flex;align-items:center;gap:14px;margin:8px 0}.cb-confirm-head>span:nth-child(2){flex:1}.cb-confirm-head strong{display:block;font-size:17px}
.cb-kv{display:flex;justify-content:space-between;gap:16px;padding:9px 0;border-bottom:1px solid #f0f1f3;font-size:14px}.cb-kv>span{color:var(--cb-muted)}.cb-kv strong{text-align:right;font-weight:600}
.cb-kv.total{border-bottom:0;border-top:2px solid var(--cb-ink);margin-top:6px;font-size:16px}.cb-kv.total strong{font-weight:800}.cb-kv.refund strong{color:var(--cb-accent)}
.cb-rules{margin:14px 0;padding:14px 16px;border:1px solid var(--cb-line);border-radius:12px}.cb-rules h3{font-size:14px;margin-bottom:6px}.cb-rules ul,.cb-promise ul{margin:0;padding-left:18px;color:#3d4451;font-size:14px;display:grid;gap:4px}
.cb-promise{margin-top:18px;padding:16px;border-radius:12px;background:#f3f7f5}.cb-promise strong{display:block;margin-bottom:6px}
.cb-done{max-width:560px;margin:20px auto;text-align:center}.cb-check-mark{width:64px;height:64px;margin:0 auto 14px;border-radius:50%;display:grid;place-items:center;background:var(--cb-accent);color:#fff;font-size:32px;font-weight:800}
.cb-row-actions{display:flex;gap:10px;flex-wrap:wrap;margin-top:12px}.cb-done .cb-row-actions{justify-content:center}
.cb-list{max-width:820px;margin:0 auto}
.cb-segs{display:inline-flex;background:#eef0f3;border-radius:999px;padding:4px;margin:6px 0 14px}.cb-seg{border:0!important;background:transparent!important;border-radius:999px!important;padding:8px 18px!important;font-weight:600;color:var(--cb-muted)}
.cb-seg[aria-selected=true]{background:#fff!important;color:var(--cb-ink);box-shadow:0 1px 3px #0001}
.cb-group-title{font-size:13px;color:var(--cb-muted);margin:16px 0 4px;text-transform:uppercase;letter-spacing:.06em}
.cb-trip{display:flex!important;align-items:center;gap:16px;width:100%;text-align:left;border:0!important;border-bottom:1px solid var(--cb-line)!important;border-radius:0!important;padding:14px 4px!important;background:transparent}
.cb-trip:hover{background:#fafbfc!important}.cb-trip-date{width:62px;flex-shrink:0}.cb-trip-date strong{display:block}.cb-trip-main{flex:1;min-width:0}.cb-trip-main strong{display:block;font-size:14.5px}
.cb-trip-end{text-align:right;flex-shrink:0}
.cb-pill{display:inline-block;font-size:12px;font-weight:650;border-radius:999px;padding:3px 10px;background:#eef0f3;color:#3d4451;white-space:nowrap}
.cb-pill.scheduled,.cb-pill.driver_assigned,.cb-pill.driver_arrived,.cb-pill.on_trip{background:var(--cb-accent-soft);color:#14513b}.cb-pill.needs_attention{background:var(--cb-warn-soft);color:var(--cb-warn)}
.cb-pill.cancelled,.cb-pill.rider_no_show,.cb-pill.lapsed{background:#f4f4f5;color:#71717a}.cb-pill.big{font-size:15px;padding:8px 16px}
.cb-empty{text-align:center;padding:34px 12px;color:var(--cb-muted)}.cb-empty strong{display:block;color:var(--cb-ink);font-size:17px;margin-bottom:4px}.cb-empty .cb-primary{margin-top:14px}
.cb-side .cb-trip-date{width:56px}
.cb-steps{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(5,1fr);position:relative}
.cb-steps li{text-align:center;position:relative;font-size:12px;color:var(--cb-muted)}.cb-steps li strong{display:block;font-weight:600;margin-top:6px}
.cb-steps li::before{content:"";position:absolute;top:8px;left:-50%;right:50%;height:3px;background:var(--cb-line)}.cb-steps li:first-child::before{display:none}
.cb-steps li.done::before{background:var(--cb-accent)}.cb-step-dot{position:relative;z-index:1;display:block;width:18px;height:18px;margin:0 auto;border-radius:50%;background:#fff;border:3px solid var(--cb-line)}
.cb-steps li.done .cb-step-dot{background:var(--cb-accent);border-color:var(--cb-accent)}.cb-steps li.done{color:var(--cb-ink)}.cb-steps li.current .cb-step-dot{box-shadow:0 0 0 5px var(--cb-accent-soft)}
.cb-history{margin-top:14px;font-size:13px}.cb-history summary{cursor:pointer;font-weight:600;color:var(--cb-muted)}.cb-history ul{list-style:none;padding:0;margin:8px 0 0;display:grid;gap:6px}
.cb-history li{display:grid;grid-template-columns:170px 1fr;gap:10px}.cb-history time{color:var(--cb-muted)}
.cb-trip-head{margin-bottom:16px}
.cb-route-static{display:grid;gap:12px;margin-bottom:10px}.cb-route-static>div{display:flex;gap:12px;align-items:flex-start}.cb-route-static .cb-dot{margin-top:6px}.cb-route-static strong{display:block}
.cb-facts{border-top:1px solid var(--cb-line);padding-top:4px}
.cb-driver{display:grid;grid-template-columns:auto 1fr auto;gap:4px 14px;align-items:center}.cb-driver strong{display:block;font-size:16px}
.cb-avatar{display:grid;place-items:center;width:46px;height:46px;border-radius:50%;background:#e9ecef;font-weight:750;font-size:18px}.cb-avatar.small{width:34px;height:34px;font-size:14px}
.cb-plate{font-family:ui-monospace,Menlo,monospace;font-weight:700;padding:4px 10px;border:2px solid var(--cb-ink);border-radius:6px;letter-spacing:.06em}
.cb-eta,.cb-wait{grid-column:1/-1;font-weight:600}.cb-eta{color:var(--cb-accent)}
.cb-flightcard{display:flex;gap:14px;align-items:flex-start}.cb-flightcard strong,.cb-flightcard small{display:block}
.cb-attention{border-color:#f5d39b;background:var(--cb-warn-soft)}.cb-attention p{margin-top:6px}
.cb-trip-actions button{padding:10px 14px!important}
.cb-panel{border:2px solid var(--cb-ink)}.cb-panel-head{display:flex;justify-content:space-between;align-items:center}.cb-preview{margin:12px 0;padding:12px;border-radius:10px;background:#f7f8fa}
.cb-radios{display:grid;gap:8px;margin:10px 0}
.cb-share{display:flex;gap:12px;align-items:center;padding:8px 0}.cb-share>span:nth-child(2){flex:1}.cb-share strong{display:block}
.cb-tips{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:10px 0}.cb-tip{display:grid!important;padding:10px 4px!important}.cb-tip strong{font-size:16px}
.cb-inline{display:flex;gap:8px}.cb-inline input{flex:1}
.cb-case{padding:10px 12px;border-radius:10px;background:#f7f8fa;margin-bottom:10px}.cb-case strong,.cb-case small{display:block}.cb-case p{margin-top:6px;font-size:14px}
.cb-message{padding:12px 0;border-bottom:1px solid #f0f1f3}.cb-message-top{display:flex;justify-content:space-between;gap:12px}.cb-message-top time{font-size:12px;color:var(--cb-muted);white-space:nowrap}
.cb-message p{margin:4px 0;font-size:14px;color:#3d4451;white-space:pre-wrap}
.cb-message-row{display:block!important;width:100%;text-align:left;border:0!important;border-radius:0!important;background:transparent;padding:0 4px!important}.cb-message-row:hover{background:#fafbfc!important}
#app[aria-busy=true] .cb-main{opacity:.65;transition:opacity .2s}
@media(max-width:860px){
 .cb-top{padding:12px 16px}.cb-top .cb-nav{display:none}.cb-main{padding:16px 12px 92px}
 .cb-grid{grid-template-columns:minmax(0,1fr)}.cb-card{padding:18px;border-radius:14px}.cb-title{font-size:26px}
 .cb-bottom{display:flex;justify-content:space-around;position:fixed;left:0;right:0;bottom:0;z-index:6;background:#fff;border-top:1px solid var(--cb-line);padding:6px 0 10px}
 .cb-bottom .cb-tab{flex-direction:column;gap:2px;color:var(--cb-muted)!important;font-size:12px;padding:6px 14px!important}.cb-bottom .cb-tab[aria-current=page]{background:transparent!important;color:var(--cb-ink)!important}
 .cb-bottom .cb-tab-sym{font-size:18px}.cb-status{padding:0 16px}.cb-history li{grid-template-columns:1fr}.cb-steps li strong{font-size:11px}
 .cb-trip-date{width:52px}.cb-tips{grid-template-columns:repeat(2,1fr)}
}`;
const sheet = new CSSStyleSheet();
sheet.replaceSync(css);
document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];

// ---------- start ----------
document.title = 'Curbline · PALE';
document.body.dataset.app = 'curbline';
(async () => {
  root.replaceChildren(el('p', {class: 'cb-pad'}, 'Connecting…'));
  try {
    const token = new URLSearchParams(location.hash.slice(1)).get('access');
    if (token) { history.replaceState(null, '', location.pathname); ({csrf} = await request('/session', 'POST', {token})); }
    else ({csrf} = await request('/session'));
    await load();
    root.setAttribute('aria-busy', 'false');
    render();
  } catch (e) { root.replaceChildren(el('div', {class: 'cb-card cb-done'}, el('h1', {class: 'cb-title'}, 'Can’t connect'), el('p', {}, e.message))); }
})();
