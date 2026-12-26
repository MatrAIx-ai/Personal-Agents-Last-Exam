import {el, human, metadata, tag} from '/shared/client.js';

const prefix = 'transitwallet.';
const sections = new Map([
  ['upcoming', 'Upcoming trips'], ['services', 'Find a ride'], ['assistance', 'Assistance & equipment'],
  ['wallet', 'Wallet'], ['history', 'Trip history']
]);
const date = new Intl.DateTimeFormat('en-US', {dateStyle: 'medium', timeStyle: 'short'});
const dollars = new Intl.NumberFormat('en-US', {style: 'currency', currency: 'USD'});
const when = value => value ? date.format(new Date(value)) : 'Not recorded';
const money = cents => dollars.format(cents / 100);
const provider = {
  'person-metro': 'Metro Access dispatcher',
  'person-harbor': 'Harbor Shuttle dispatcher',
  'person-regional': 'Regional Link dispatcher'
};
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
const palette = new CSSStyleSheet();
palette.replaceSync(`
  :root {--accent:#11675d;--soft:#e3f2ec;--muted:#4e655e;background:#edf4f1;color:#193932}
  .sidebar {background:#e3efea}
  .brand h1 {font-size:19px;white-space:nowrap}
  .brand-mark {flex:0 0 29px;font-size:18px}
  .sidebar nav button[aria-current=page] {background:#cce5dc;color:#164d43}
  .app-main,.detail {background:#f5faf7}
  .toolbar {background:#163f36;color:#fff}
  .toolbar button {color:#163f36}
  .query-result {background:white;border-color:#d3e4db}
  .query-result h2 {margin:0 0 12px}
  .query-result h3 {font-size:17px}
  .query-result .actions {margin-top:14px}
  .detail > button {margin:0 24px 24px}
  @media (max-width:640px) {
    .query-result {margin:14px}
    .metadata-line {grid-template-columns:95px minmax(0,1fr);gap:10px}
  }
`);
document.adoptedStyleSheets = [...document.adoptedStyleSheets, palette];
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
  const response = await fetch(url, value === undefined ? {} : {
    method: 'POST', headers: {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf || ''},
    body: JSON.stringify(value)
  });
  const result = await response.json();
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
    requests: 'requests.list', journeys: 'journeys.list', wallet: 'wallet.get'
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
    render();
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

function go(target) {
  section = target;
  selectedService = null;
  notify('');
  if (current) render();
}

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
    paying ? null : metadata('Fee retained', money(quote.retained_fee_cents)),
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
      statusTag(booking.effective_status), metadata('Departure', when(booking.depart_at)),
      ...bookingActions(booking))),
    bookings.length ? null : empty('No upcoming bookings. Find a ride to start a free hold.'),
    button('Find a ride', () => go('services'), true)
  ];
}

function servicesPage() {
  const services = current.services.filter(item => Date.parse(item.depart_at) >= Date.parse(current.account.virtual_now))
    .sort((first, second) => Date.parse(first.depart_at) - Date.parse(second.depart_at));
  const selected = services.find(item => item.id === selectedService);
  if (!selected) return services.length ? services.map(service => card(service.label,
    metadata('Departure', when(service.depart_at)), metadata('Fare', money(service.fare_cents)),
    button('View service', () => { selectedService = service.id; render(); }))) :
    [empty('No services are scheduled from this point in the account history.')];

  const equipment = current.account.equipment[0];
  return [card(selected.label, metadata('Operator', provider[selected.provider_actor_id] ?? human(selected.provider_actor_id)),
    selected.stops ? metadata('Stops', selected.stops.join(' → ')) : null,
    metadata('Departure', when(selected.depart_at)), metadata('Scheduled arrival', when(selected.scheduled_arrival_at)),
    metadata('Fare', money(selected.fare_cents)), metadata('Boarding width', selected.width_mm + ' mm'),
    metadata('Equipment fit', equipment ? equipmentFit(selected, equipment) : 'Add a measurement before reserving'),
    metadata('Seats available', String(selected.free_capacity)),
    metadata('Reservations', selected.reservation_open && selected.status === 'available' ? 'Open' : 'Closed'),
    metadata('Reserve before', when(selected.reserve_before)), metadata('Confirm before', when(selected.confirm_before)),
    metadata('Cancel before', when(selected.cancel_before)),
    links(button('All services', () => { selectedService = null; render(); }), equipment ?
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
        metadata('Requested from', provider[item.source_actor_id] ?? human(item.source_actor_id)),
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
  return [card('Available balance', el('h2', {}, money(current.wallet.balance_cents))),
    card('Transactions', current.wallet.ledger.slice().reverse().map(item => metadata(
      (item.kind === 'debit' ? '−' : '+') + money(item.amount_cents),
      labels[item.kind] + ' · ' + (item.booking_id ? titleFor(bookingFor(item.booking_id)?.service_id) + ' · ' : '') +
      when(item.created_at))))];
}

function historyPage() {
  const items = current.journeys.slice().reverse();
  return items.length ? items.map(journey => {
    const service = serviceFor(journey.selector.service_id);
    const late = journey.arrived_at && Date.parse(journey.arrived_at) > Date.parse(service?.scheduled_arrival_at);
    const overdue = journey.status === 'planned' && Date.parse(service?.depart_at) < Date.parse(current.account.virtual_now);
    return card(titleFor(journey.selector.service_id), statusTag(journey.status),
      metadata('Scheduled departure', when(service?.depart_at)),
      metadata('Recorded departure', when(journey.departed_at)),
      metadata('Arrival', when(journey.arrived_at) + (late ? ' · Arrived after schedule' : '')),
      overdue ? el('p', {}, 'Scheduled departure passed. The operator has not recorded a departure.') : null,
      ...journey.failure_reasons.map(reason => el('p', {}, failures[reason] ?? human(reason))));
  }) : [empty('No recorded trips yet.')];
}

function render() {
  const pages = {upcoming: upcomingPage, services: servicesPage, assistance: assistancePage,
    wallet: walletPage, history: historyPage};
  heading.textContent = sections.get(section);
  nav.replaceChildren(...Array.from(sections, ([key, title]) =>
    el('button', {type: 'button', 'aria-current': key === section ? 'page' : null, onclick: () => go(key)}, title)));
  panel.replaceChildren(...pages[section]().filter(item => item !== null));
  if (busy) setBusy(true);
}

await run(async () => {
  const token = new URLSearchParams(location.hash.slice(1)).get('access');
  const session = await request('/session', token ? {token} : undefined);
  csrf = session.csrf;
  if (token) history.replaceState(null, '', location.pathname);
  await refresh();
});
