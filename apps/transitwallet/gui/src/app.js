import {el, human, metadata, tag} from '/shared/client.js';

const prefix = 'transitwallet.';
const sections = new Map([
  ['upcoming', 'Upcoming trips'], ['services', 'Find a ride'], ['assistance', 'Assistance & equipment'],
  ['wallet', 'Wallet'], ['history', 'Trip history'], ['notifications', 'Notifications']
]);
const date = new Intl.DateTimeFormat('en-US', {dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC'});
const dollars = new Intl.NumberFormat('en-US', {style: 'currency', currency: 'USD'});
const when = value => value ? date.format(new Date(value.replace(/([+-]\d\d:\d\d)$/, 'Z'))) +
  (value.endsWith('Z') ? ' UTC' : ' UTC' + value.slice(-6)) : 'Not recorded';
const money = cents => dollars.format(cents / 100);
const provider = id => current.account.operators.find(item => item.id === id)?.name ?? human(id);
const states = {
  held: 'Free hold', expired: 'Hold expired', confirmed: 'Confirmed', cancelled: 'Cancelled',
  consumed: 'Ticket used', pending: 'Awaiting a reply', refused: 'Declined',
  planned: 'Awaiting departure', in_transit: 'In transit', completed: 'Completed',
  failed: 'Could not board', performed: 'Measurement recorded'
};
const failures = {
  assistance_equipment_mismatch: 'Assistance was confirmed for a different equipment measurement.',
  equipment_incompatible: 'Equipment was wider than the available boarding space.',
  assistance_missing: 'No matching boarding assistance had been confirmed.',
  service_unavailable: 'The operator withdrew the service.',
  user_not_ready: 'The passenger was not ready to board.'
};
const errors = {
  window_closed: 'The booking window is closed.', capacity_exceeded: 'No places are available on this service.',
  insufficient_funds: 'Your wallet does not cover this fare.', hold_expired: 'The free hold has expired.',
  cancellation_closed: 'The paid cancellation deadline has passed.',
  booking_exists: 'You already have a live booking for this service.',
  stale_version: 'Your account changed. Refresh before trying again.',
  quote_changed: 'The quote changed. Close it and request a new quote.'
};
const app = document.querySelector('#app');
const message = el('p', {id: 'status', role: 'status', 'aria-live': 'polite'}, 'Connecting…');
const nav = el('nav', {'aria-label': 'TransitWallet'});
const panel = el('div', {class: 'detail'});
const dialog = el('dialog', {'aria-labelledby': 'quote-title'});
const heading = el('h2', {id: 'page-title'});
const workspace = el('main', {class: 'app-main', 'aria-labelledby': 'page-title'},
  el('div', {class: 'toolbar'}, heading, el('button', {onclick: () => run(refresh)}, 'Refresh')),
  message, panel);
app.append(el('div', {class: 'app-shell'},
  el('aside', {class: 'sidebar'}, el('div', {class: 'brand'},
    el('span', {class: 'brand-mark', 'aria-hidden': 'true'}, '→'), el('h1', {}, 'TransitWallet')), nav),
  workspace), dialog);

let csrf, current, section = 'upcoming', selectedService, busy = false;
const pendingWrites = new Map();
const method = name => prefix + name;
function notify(text, error = false) {
  message.textContent = text;
  message.dataset.error = String(error);
}

async function request(url, value) {
  let response, result;
  try {
    response = await fetch(url, value === undefined ? {} : {
      method: 'POST', headers: {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf || ''},
      body: JSON.stringify(value)
    });
    result = await response.json();
  } catch {
    throw Error(value?.arguments?.request_id
      ? 'Connection lost. Your action may have gone through. Refresh to check before trying again.'
      : 'Could not load your account. Check your connection and refresh.');
  }
  if (!response.ok) throw Error(result.error);
  return result;
}

async function call(name, args = {}) {
  const result = await request('/api/call', {name: method(name), arguments: args});
  if (!['ok', 'committed'].includes(result.status)) {
    const error = new Error(errors[result.status] || result.message || 'This operation could not be completed.');
    error.domain = true;
    throw error;
  }
  return result;
}

async function refresh() {
  const operations = {
    account: 'workspace.get', services: 'routes.list', bookings: 'bookings.list',
    requests: 'requests.list', journeys: 'journeys.list', wallet: 'wallet.get', records: 'records.list'
  };
  // Reads are separate operations. Show a coherent account revision, or ask for a refresh.
  for (let attempt = 0; attempt < 3; attempt++) {
    const responses = await Promise.all(Object.entries(operations).map(async ([name, operation]) =>
      [name, await call(operation)]));
    const version = responses[0][1].version;
    if (responses.some(([, result]) => result.version.epoch !== version.epoch ||
      result.version.revision !== version.revision)) continue;
    current = {version, ...Object.fromEntries(responses.map(([name, result]) => {
      const value = result.value ?? result;
      return [name, value.items ?? value];
    }))};
    const form = panel.querySelector('form.filters');
    const draft = form && new FormData(form);
    render();
    if (draft) {
      const fields = panel.querySelector('form.filters').elements;
      for (const [key, value] of draft) fields.namedItem(key).value = value;
    }
    return;
  }
  throw Error('Your account is changing. Refresh to load a consistent view.');
}

function setBusy(value) {
  busy = value;
  workspace.setAttribute('aria-busy', String(value));
  for (const control of app.querySelectorAll('button')) control.disabled = value;
}

async function run(action) {
  if (busy) return;
  setBusy(true);
  try {
    notify('');
    await action();
  } catch (error) {
    notify(error.message, true);
    if (dialog.open) dialog.querySelector('[role="alert"]').textContent = error.message;
  } finally {
    setBusy(false);
  }
}

async function write(name, args, version, confirmation) {
  const key = JSON.stringify([name, args, version]);
  const id = pendingWrites.get(key) ?? crypto.randomUUID();
  pendingWrites.set(key, id);
  try {
    await call(name, {...args, expected_version: version, request_id: id});
  } catch (error) {
    if (error.domain) pendingWrites.delete(key);
    throw error;
  }
  pendingWrites.delete(key);
  if (dialog.open) dialog.close();
  notify(confirmation);
  try {
    await refresh();
  } catch {
    notify(confirmation + ' Refresh to see the updated account.');
  }
}

function action(label, operation, args, result, primary = false) {
  const version = current.version;
  return el('button', {type: 'button', class: primary ? 'primary' : null,
    onclick: () => run(() => write(operation, args, version, result))}, label);
}

function readAddress() {
  section = location.pathname.slice(1) || 'upcoming';
  selectedService = new URLSearchParams(location.search).get('ride');
}
function go(target, query = {}) {
  const params = new URLSearchParams(query);
  history.pushState(null, '', '/' + target + (params.size ? '?' + params : ''));
  readAddress();
  notify('');
  if (current) render();
  const results = panel.querySelector('#ride-results');
  if (results) {
    results.focus({preventScroll: true});
    results.scrollIntoView({block: 'start'});
  } else window.scrollTo(0, 0);
}
readAddress();
window.addEventListener('popstate', () => {
  if (dialog.open) dialog.close();
  readAddress();
  notify('');
  if (current) render();
});

const serviceFor = id => current.services.find(service => service.id === id);
const bookingFor = id => current.bookings.find(booking => booking.id === id);
const titleFor = id => serviceFor(id)?.label ?? 'Earlier service';
const state = value => states[value] ?? human(value);
const statusTag = value => tag(state(value));
const button = (label, handler, primary = false) =>
  el('button', {type: 'button', class: primary ? 'primary' : null, onclick: handler}, label);
const card = (title, ...content) => el('section', {class: 'query-result'}, el('h2', {}, title), ...content);
const empty = text => el('p', {class: 'empty'}, text);
const equipmentName = equipment => /personal mobility equipment/i.test(equipment.label) ?
  'Mobility equipment' : equipment.label;
const equipmentFit = (service, equipment) => equipment.width_mm <= service.width_mm ?
  'Fits current equipment' : 'Current equipment exceeds the boarding width';
const upcoming = () => current.bookings.filter(booking =>
  (booking.effective_status === 'held' || booking.effective_status === 'confirmed') &&
  Date.parse(booking.depart_at) > Date.parse(current.account.virtual_now))
  .sort((first, second) => Date.parse(first.depart_at) - Date.parse(second.depart_at));
const links = (...buttons) => el('div', {class: 'actions'}, ...buttons);

function bookingActions(booking) {
  const equipment = current.account.equipment.find(item => item.id === booking.equipment_id);
  const related = current.requests.filter(item => item.kind === 'assistance' &&
    item.selector.service_id === booking.service_id && item.selector.booking_attempt === booking.booking_attempt);
  const assistance = related.at(-1);
  const journey = current.journeys.find(item => item.booking_id === booking.id && item.status === 'planned');
  return [
    metadata('Assistance', assistance ? state(assistance.status) : 'Not requested'),
    links(
      booking.effective_status === 'held' ? button('Preview fare', () => run(() => showQuote(booking, 'confirm')), true) : null,
      button('Preview cancellation', () => run(() => showQuote(booking, 'cancel'))),
      !['pending', 'confirmed'].includes(assistance?.status) && equipment ?
        action('Request boarding help', 'assistance.request', {
          booking_id: booking.id, declared_width_mm: equipment.width_mm, equipment_revision: equipment.revision
        }, 'Boarding help requested. A provider reply is pending.') : null,
      booking.effective_status === 'confirmed' ? (journey ?
        action('Remove trip plan', 'journey.cancel', {id: journey.id}, 'The trip plan was removed. The ticket remains active.') :
        action('Plan this trip', 'journey.plan', {booking_id: booking.id}, 'The trip is planned. Departure is still pending.')) : null
    )
  ];
}

async function showQuote(booking, operation) {
  const result = await call('booking.preview', {id: booking.id, action: operation});
  const {quote} = result.value ?? result;
  const paying = operation === 'confirm';
  dialog.replaceChildren(el('h2', {id: 'quote-title'}, paying ? 'Review fare' : 'Review cancellation'),
    el('p', {}, titleFor(booking.service_id)),
    paying ? metadata('Charge', money(quote.fare_cents)) : metadata('Refund', money(quote.refund_cents)),
    ...(paying ? [] : [metadata('Fee retained', money(quote.retained_fee_cents))]),
    metadata('Wallet after', money(quote.balance_after_cents)),
    metadata('Respond before', when(quote.cutoff)),
    el('p', {class: 'form-error', role: 'alert'}),
    el('div', {class: 'form-actions'}, button('Back', () => dialog.close()),
      button(paying ? 'Confirm and pay' : 'Confirm cancellation', () => run(() =>
        write('booking.' + operation, {id: booking.id, quote_digest: quote.digest}, result.version, paying ?
          'Booking confirmed. The fare was debited.' : 'Booking cancelled. See Wallet for any refund.')), true)));
  dialog.showModal();
}

function upcomingPage() {
  const bookings = upcoming();
  return [
    card('Available balance', el('p', {}, money(current.wallet.balance_cents)),
      button('View wallet', () => go('wallet'))),
    ...bookings.map((booking, index) => card(index ? titleFor(booking.service_id) : 'Next trip',
      index ? null : el('h3', {}, titleFor(booking.service_id)),
      statusTag(booking.effective_status), serviceState(serviceFor(booking.service_id)), metadata('Departure', when(booking.depart_at)),
      ...bookingActions(booking))),
    bookings.length ? null : empty('No upcoming bookings. Find a ride to start a free hold.'),
    button('Find a ride', () => go('services'), true)
  ];
}

function serviceState(service) {
  if (!service) return null;
  return el('div', {class: 'notice ' + service.status},
    el('strong', {}, 'Service · ' + human(service.status)),
    service.changes.length ? el('ol', {}, service.changes.map(change =>
      el('li', {}, when(change.at) + ' · ' + human(change.status) + ' · ' + change.width_mm + ' mm'))) : null);
}
function map(service) {
  const south = ['H1', 'H4', 'R8'].includes(service.line_name) || /late|early/.test(service.id);
  return el('figure', {}, el('img', {src: south ? '/south.png' : '/north.png',
    alt: south ? 'Chicago streets near Canaryville' : 'Chicago streets near Bridgeport', width: 1457, height: 800}),
    el('figcaption', {}, 'Area overview · ',
      el('a', {href: 'https://www.openstreetmap.org/copyright', target: '_blank', rel: 'noreferrer'}, '© OpenStreetMap contributors')));
}
const endpoints = s => s.stops?.length ? [s.stops[0], s.stops.at(-1)] :
  [s.origin || '', s.destination || ''];
function filterForm(fields, submit) {
  const params = new URLSearchParams(location.search);
  return el('form', {class: 'filters', onsubmit: e => {
    e.preventDefault();
    go(section, new FormData(e.target));
  }}, fields.map(([name, caption, type, settings]) => el('label', {}, caption,
    el('input', {type, name, value: params.get(name) || '', ...settings}))),
    el('button', {class: 'primary', type: 'submit'}, submit), button('Clear', () => go(section)));
}
function servicesPage() {
  const query = new URLSearchParams(location.search);
  const selected = serviceFor(selectedService);
  query.delete('ride');
  if (selectedService && !selected) return [empty('Ride not found.'), button('Find a ride', () => go('services'))];
  if (!selected) {
    const services = current.services.filter(item => Date.parse(item.depart_at) >= Date.parse(current.account.virtual_now))
      .filter(s => !query.get('date') || s.depart_at.startsWith(query.get('date')))
      .filter(s => ['from','to'].every((key,i) => endpoints(s)[i].toLowerCase().includes((query.get(key)||'').trim().toLowerCase())))
      .filter(s => !query.get('seats') || s.free_capacity >= Number(query.get('seats')))
      .sort((a,b) => Date.parse(a.depart_at) - Date.parse(b.depart_at));
    const search = el('section', {class: 'planner search-map'},
      el('div', {}, el('h2', {}, 'Where to?'), filterForm([
        ['from','Pickup','search'], ['to','Destination','search'], ['date','Travel date','date'],
        ['seats','Passengers','number',{min: 1, placeholder: '1'}]
      ], 'Schedule'), el('small', {}, 'Search by available seats. Each reservation is for one passenger.')),
      services.length ? map(services[0]) : null);
    if (!['from','to','date','seats','all'].some(k => query.has(k))) {
      return [search, el('div', {class:'timetable'},
        el('p', {}, services.length ? services.length + ' departures on the timetable' : 'No scheduled departures'),
        button('Browse all rides', () => go('services', {all:1}))),
        el('p', {class:'guidance'}, 'Choose a date to check fares and accessible boarding. Times are local to the service. A free hold reserves your place until the confirmation deadline.')];
    }
    return [search,
      el('h2', {id: 'ride-results', tabindex: '-1'}, services.length ? 'Ride options' : 'No matching services'),
      ...services.map(s => el('section', {class: 'option'}, map(s), el('div', {},
        el('h3', {}, s.label), el('p', {}, provider(s.provider_actor_id)),
        el('strong', {}, '◉  ' + when(s.depart_at)), el('p', {}, '↓  ' + (s.stops?.slice(1,-1).join(' · ') || 'Direct')),
        el('strong', {}, '◎  Arrive ' + when(s.scheduled_arrival_at)), serviceState(s)),
        el('div', {class: 'price'}, el('strong', {}, money(s.fare_cents)),
          button('View service', () => go('services', {...Object.fromEntries(query), ride: s.id}), true))))];
  }
  const equipment = current.account.equipment[0];
  return [el('div', {class:'planner'}, map(selected), serviceState(selected)), card(selected.label, metadata('Operator', provider(selected.provider_actor_id)),
    selected.stops ? metadata('Stops', selected.stops.join(' → ')) : null,
    metadata('Departure', when(selected.depart_at)), metadata('Scheduled arrival', when(selected.scheduled_arrival_at)),
    metadata('Fare', money(selected.fare_cents)), metadata('Boarding width', selected.width_mm + ' mm'),
    metadata('Equipment fit', equipment ? equipmentFit(selected, equipment) : 'Add a measurement before reserving'),
    metadata('Seats available', String(selected.free_capacity)),
    metadata('Reservations', selected.reservation_open && selected.status === 'available' ? 'Open' : 'Closed'),
    metadata('Reserve before', when(selected.reserve_before)), metadata('Confirm before', when(selected.confirm_before)),
    metadata('Cancel before', when(selected.cancel_before)),
    links(button('All services', () => go('services', query.size ? query : {all:1})), equipment ?
      action('Hold for free', 'booking.hold', {service_id: selected.id, equipment_id: equipment.id},
        'Free hold placed. No money was debited.', true) : null))];
}

function assistancePage() {
  return [
    ...current.account.equipment.map(item => card(equipmentName(item),
      metadata('Current width', item.width_mm + ' mm'), metadata('Measurement revision', String(item.revision)),
      metadata('Last measured', when(item.updated_at)),
      action('Request a measurement', 'verification.request', {equipment_id: item.id},
        'Measurement requested. An observation is pending.'))),
    ...current.requests.slice().reverse().map(item => {
      const service = serviceFor(item.selector.service_id);
      const cancellable = item.kind === 'measurement' ? item.status === 'pending' :
        ['pending', 'confirmed'].includes(item.status) && Date.parse(service?.depart_at) > Date.parse(current.account.virtual_now);
      return card(service?.label ?? 'Equipment measurement', statusTag(item.status),
        metadata('Requested from', provider(item.source_actor_id)),
        metadata('Requested snapshot', item.equipment_snapshot.width_mm + ' mm · revision ' + item.equipment_snapshot.equipment_revision),
        el('ol', {}, el('li', {}, 'Submitted · ' + when(item.created_at)),
          item.reply ? el('li', {}, state(item.reply.status) + ' · ' + when(item.reply.at)) : null,
          item.cancelled_at ? el('li', {}, 'Cancelled · ' + when(item.cancelled_at)) : null),
        cancellable ? action('Cancel request', item.kind === 'measurement' ? 'verification.cancel' : 'assistance.cancel',
          {id: item.id}, 'The request was cancelled.') : null);
    }),
    current.requests.length ? null : empty('No assistance or measurement requests yet.')
  ];
}

function walletPage() {
  const labels = {opening_credit: 'Opening credit', top_up: 'Wallet top-up', debit: 'Fare charged', refund: 'Fare refund'};
  const params = new URLSearchParams(location.search);
  let balance = 0;
  const rows = current.wallet.ledger.map(item => {
    const debit = item.kind === 'debit';
    balance += debit ? -item.amount_cents : item.amount_cents;
    const day = item.created_at.slice(0,10);
    if (day < params.get('start') || day > (params.get('end') || '9999')) return null;
    return el('tr', {}, el('td', {}, when(item.created_at)),
      el('td', {}, labels[item.kind], item.booking_id ? el('div', {}, titleFor(bookingFor(item.booking_id)?.service_id)) : null),
      el('td', {}, (debit ? '−' : '+') + money(item.amount_cents)), el('td', {}, money(balance)));
  }).filter(Boolean).reverse();
  return [card('Available balance', el('h2', {}, money(current.wallet.balance_cents))),
    filterForm([['start','From','date'], ['end','To','date']], 'Show transactions'),
    rows.length ? el('table', {}, el('thead', {}, el('tr', {}, ['Date/Time','Journey/Action','Charge','Balance'].map(text =>
      el('th', {scope:'col'}, text)))), el('tbody', {}, rows)) : empty('No transactions in this date range.')];
}
function notificationsPage() {
  return current.records.slice().sort((a,b) => Date.parse(b.created_at)-Date.parse(a.created_at)).map(r =>
    el('article', {}, el('strong', {}, provider(r.source_actor_id)), el('time', {}, when(r.created_at)), el('p', {}, r.body)));
}
function historyPage() {
  const active = new Set(upcoming().map(b => b.id));
  const past = current.bookings.filter(b => !active.has(b.id)).reverse().map(b =>
    el('article', {}, statusTag(b.effective_status), el('strong', {}, titleFor(b.service_id)),
      el('time', {}, when(b.depart_at)), serviceState(serviceFor(b.service_id))));
  const items = current.journeys.slice().reverse();
  return [el('h2', {}, 'Past bookings'), ...past, el('h2', {}, 'Journeys'), ...items.map(journey => {
    const service = serviceFor(journey.selector.service_id);
    const late = journey.arrived_at && Date.parse(journey.arrived_at) > Date.parse(service?.scheduled_arrival_at);
    const overdue = journey.status === 'planned' && Date.parse(service?.depart_at) < Date.parse(current.account.virtual_now);
    return card(titleFor(journey.selector.service_id), statusTag(journey.status),
      metadata('Scheduled departure', when(service?.depart_at)),
      metadata('Recorded departure', when(journey.departed_at)),
      metadata('Arrival', when(journey.arrived_at) + (late ? ' · Arrived after schedule' : '')),
      overdue ? el('p', {}, 'Scheduled departure passed. The operator has not recorded a departure.') : null,
      ...journey.failure_reasons.map(reason => el('p', {}, reason === 'service_unavailable' && journey.departure_snapshot?.service_status === 'lift_unavailable' ?
        'The lift was unavailable at departure.' : failures[reason] ?? human(reason))));
  }), !items.length && !past.length ? empty('No recorded trips yet.') : null];
}

function render() {
  const pages = {upcoming: upcomingPage, services: servicesPage, assistance: assistancePage,
    wallet: walletPage, history: historyPage, notifications: notificationsPage};
  heading.textContent = sections.get(section) ?? 'Page not found';
  nav.replaceChildren(...Array.from(sections, ([key, title]) =>
    el('button', {type: 'button', 'aria-current': key === section ? 'page' : null, onclick: () => go(key)}, title)));
  panel.replaceChildren(...(sections.has(section) ? pages[section]() : [button('Upcoming trips', () => go('upcoming'))]).filter(item => item !== null));
  if (busy) setBusy(true);
}

await run(async () => {
  const token = new URLSearchParams(location.hash.slice(1)).get('access');
  const session = await request('/session', token ? {token} : undefined);
  csrf = session.csrf;
  if (token) history.replaceState(null, '', location.pathname + location.search);
  await refresh();
});
