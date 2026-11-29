import {mount, el, tag} from '/shared/client.js';

// The three v1 views of the customer portal: Repair order, Appointments, and
// Invoice & ledger. This file owns only presentation. Every value on the page
// was read through the same Agent MCP tools an Agent uses, every button calls
// one of them, and nothing is stored in the browser: the App's records are the
// single source of truth. The shared client supplies the connection, the
// version each write is checked against, and safe retries.
const APP = 'auto-repair-shop';
const T = name => APP + '.' + name;

// ---- text ---------------------------------------------------------------------
const words = value => String(value).replace(/_/g, ' ');
const plural = (n, word) => n + ' ' + word + (n === 1 ? '' : 's');
const vehicleName = v => v.year + ' ' + v.make + ' ' + v.model;
let currency = 'USD';
const money = cents => new Intl.NumberFormat('en-US', {style: 'currency', currency}).format(cents / 100);
const line = (label, ...content) => el('div', {class: 'metadata-line'}, el('span', {}, label), el('strong', {}, ...content));
const heading = text => el('h3', {}, text);
const note = text => el('p', {class: 'muted'}, text);
const tags = (...items) => el('div', {class: 'tags'}, ...items.filter(Boolean).map(item => typeof item === 'string' ? tag(item) : item));

// ---- what the page knows, all of it read from the App ----------------------------
const account = ui => ui.aux.account;
const ordersFor = (ui, vehicle) => account(ui) ? account(ui).open_orders.filter(o => o.vehicle_id === vehicle.id) : [];
const appointmentsFor = (ui, vehicle) => account(ui) ? account(ui).appointments.filter(a => a.vehicle_id === vehicle.id) : [];
const personName = (ui, person) => {
  if (person === null) return 'nobody named';
  if (person === 'account_holder') return 'the account holder';
  const found = account(ui) && account(ui).authorized_persons.find(p => p.id === person);
  return found ? found.display_name + ' (' + found.relationship + ')' : person;
};
// What a form is about to act on. The shared form asks field() for its choices.
let choice = {};

// A button that runs one business operation and then re-reads the App.
function operation(ui, label, tool, args, vehicle, primary) {
  if (!ui.has(T(tool))) return null;
  const button = el('button', {type: 'button', class: primary ? 'primary' : '', 'data-operation': tool}, label);
  button.addEventListener('click', async () => {
    try {
      await ui.perform(T(tool), args, {refreshAfter: false});
      await ui.refresh(vehicle.id);
    } catch (error) { ui.error(error); }
  });
  return button;
}
// A button that opens the App's own form for an operation.
function form(ui, label, tool, values, context, primary) {
  if (!ui.has(T(tool))) return null;
  const button = el('button', {type: 'button', class: primary ? 'primary' : '', 'data-form': tool}, label);
  button.addEventListener('click', () => { choice = context || {}; ui.action(T(tool), values); });
  return button;
}
// Part of a view that needs one more read.
function later(ui, read, render) {
  const box = el('div', {}, note('Loading…'));
  read().then(result => { if (box.isConnected) box.replaceChildren(...render(result)); }).catch(ui.error);
  return box;
}

// ---- lists ------------------------------------------------------------------------
function row(vehicle, ui) {
  const orders = ordersFor(ui, vehicle), booked = appointmentsFor(ui, vehicle).find(a => a.status === 'booked');
  let subtitle = vehicle.color + ' · ' + vehicle.plate + ' · ' + vehicle.mileage.toLocaleString('en-US') + ' miles';
  if (ui.section === 'appointments') subtitle = booked ? 'Booked for ' + booked.slot_start : 'No booked appointment';
  if (ui.section === 'ledger') subtitle = orders.map(o => o.id + ': owes ' + money(o.customer_due_cents)).join(' · ') || 'No repair order';
  if (ui.section === 'orders') subtitle = orders.map(o => o.id + ': ' + o.state + (o.status_reasons.length ? ', ' + o.status_reasons.map(words).join(', ') : '')).join(' · ') || 'No repair order';
  return ui.record(vehicle,
    el('span', {class: 'record-title'}, vehicleName(vehicle)),
    el('span', {class: 'record-subtitle'}, subtitle),
    el('span', {class: 'tags'}, ...orders.map(o => tag(words(o.state))), booked ? tag('Appointment') : null));
}
const EMPTY = {
  orders: ['No repair orders', 'A repair order opens when the shop checks a vehicle in.'],
  appointments: ['No vehicles', 'This account has no vehicle on file.'],
  ledger: ['Nothing to pay', 'An invoice appears here when a repair order is ready.']
};
function renderList(shown, ui) {
  const fragment = document.createDocumentFragment();
  for (const vehicle of shown) fragment.append(row(vehicle, ui));
  if (!shown.length) fragment.append(el('div', {class: 'empty'}, el('h3', {}, (EMPTY[ui.section] || EMPTY.orders)[0]), el('p', {}, (EMPTY[ui.section] || EMPTY.orders)[1])));
  return fragment;
}

// ---- view 1: Repair order ---------------------------------------------------------------
const DECISION_LABELS = {authorize: 'Authorize', decline: 'Decline', hold: 'Hold', revoke: 'Revoke'};
function coverageText(l) {
  if (!l.coverage.length) return 'No payer decision: yours to pay';
  return l.coverage.map(c => c.payer.name + ' ' + c.payer.reference + ': ' + c.state
    + (c.state === 'approved' ? ' ' + money(c.approved_cents) : '') + (c.reason ? ' (' + c.reason + ')' : '')).join('; ');
}
function lineBox(ui, vehicle, order, l) {
  const box = el('section', {class: 'query-result', 'data-line': l.id, 'data-state': l.state},
    heading(l.id + ' · ' + l.description),
    tags(words(l.state), words(l.kind) + (l.grade ? ', ' + l.grade : ''), l.special_order ? 'Special order' : null, l.replaced ? 'Replaced by a reissue' : null,
      l.return_parts ? 'Return replaced parts' : null),
    line('Amount', money(l.amount_cents)),
    line('Coverage', coverageText(l)),
    line('Your share', money(l.customer_share_cents) + (l.exposed_cents ? ' (' + money(l.exposed_cents) + ' depends on a pending payer decision)' : '')));
  if (l.alternative_line_ids.length) box.append(line('Alternative of', l.alternative_line_ids.join(', ') + ': only one can be authorized'));
  if (l.part) box.append(line('Part', words(l.part.status) + (l.part.status === 'received' ? '' : l.part.eta ? ', expected ' + l.part.eta : ', no arrival date')));
  if (l.open_decisions.length && order.state === 'open') {
    box.append(el('div', {class: 'actions'}, ...l.open_decisions.map(decision =>
      operation(ui, DECISION_LABELS[decision] + ' ' + l.id, 'authorization.submit', {id: l.estimate_id, decisions: [{line_id: l.id, decision}]}, vehicle, decision === 'authorize'))));
  }
  return box;
}
function orderDetail(ui, vehicle, result) {
  const {order, estimates, lines, fees, timeline} = result, out = [];
  out.push(el('div', {'data-order': order.id, 'data-state': order.state},
    tags(words(order.state), ...order.status_reasons.map(words), order.diagnostic ? 'Diagnosis visit' : null),
    line('Opened', order.opened_at + ' at ' + order.mileage.toLocaleString('en-US') + ' miles'),
    line('Concerns', order.concerns || 'None recorded'),
    line('Promised for', order.promise_time || 'No promised time yet'),
    line('Pickup', order.pickup ? (order.pickup.time || 'no time set') + ', collected by ' + personName(ui, order.pickup.person) : 'Not set'),
    order.released_at ? line('Released', order.released_at + ' to ' + personName(ui, order.released_to)) : null));
  if (fees.length) {
    out.push(heading('Fees'));
    for (const fee of fees) out.push(line(fee.description, (fee.waived ? 'Waived' : money(fee.amount_cents)) + (fee.projected ? ' (projected until the invoice)' : '')));
  }
  if (!estimates.length) out.push(note('The shop has not issued an estimate yet.'));
  for (const estimate of estimates) {
    out.push(el('section', {'data-estimate': estimate.id},
      heading('Estimate ' + estimate.id + ' · ' + estimate.kind + ' · ' + money(estimate.total_cents)),
      tags(estimate.superseded ? 'Superseded by ' + estimate.superseded_by : null, estimate.expired ? 'Expired' : null, estimate.respond_by_overdue ? 'Answer overdue' : null),
      line('Valid until', estimate.valid_until + (estimate.expired ? ': a line can no longer be authorized on it' : '')),
      estimate.respond_by ? line('Shop asks for an answer by', estimate.respond_by) : null,
      estimate.note ? line('Shop note', estimate.note) : null,
      ...lines.filter(l => l.estimate_id === estimate.id).map(l => lineBox(ui, vehicle, order, l))));
  }
  out.push(note('Authorizing a line makes you liable for whatever no payer covers. The App checks every rule again when you act; a refusal is shown above and changes nothing.'));
  if (timeline.length) {
    out.push(heading('Timeline'));
    for (const entry of timeline) out.push(el('p', {class: 'muted', 'data-timeline': entry.id}, entry.at + ' · ' + entry.text));
  }
  return out;
}
function ordersView(vehicle, ui) {
  const orders = ordersFor(ui, vehicle);
  const box = el('article', {'data-view': 'orders'}, el('span', {class: 'kicker'}, 'Repair order'), el('h2', {}, vehicleName(vehicle)));
  if (!orders.length) box.append(note('This vehicle has no repair order at the shop. A repair order opens when the shop checks the vehicle in.'));
  for (const summary of orders) {
    box.append(el('h2', {}, summary.id), later(ui, () => ui.call(T('order.get'), {id: summary.id}), result => orderDetail(ui, vehicle, result)));
  }
  return box;
}

// ---- view 2: Appointments --------------------------------------------------------------------
function slotList(ui, vehicle, type, slots, pick) {
  if (!slots.length) return [note('No drop-off slot of this kind is open in the next four weeks.')];
  return slots.map(slot => el('div', {class: 'metadata-line', 'data-slot': slot.id},
    el('span', {}, slot.start),
    el('strong', {}, slot.remaining > 0 ? plural(slot.remaining, 'place') + ' left ' : 'Full ', slot.remaining > 0 ? pick(slot) : null)));
}
function appointmentBox(ui, vehicle, a) {
  const box = el('section', {class: 'query-result', 'data-appointment': a.id, 'data-status': a.status},
    heading(a.id + ' · ' + words(a.status)),
    line('Drop-off slot', a.slot_start + ' (' + a.category + ')'),
    line('Concerns', a.concerns),
    line('Customer', a.stay === 'waits' ? 'waits at the shop' : 'leaves the car'),
    line('Booked at', a.booked_at));
  // The booked slot and the arrival are both shown: check-in does not compare them.
  if (a.arrived_at) box.append(line('Arrived', a.arrived_at + (a.order_id ? ', repair order ' + a.order_id : '')));
  for (const h of a.history) box.append(line('Earlier slot', (h.slot_start || h.slot_id) + ', moved at ' + h.replaced_at));
  if (a.status === 'booked') {
    if (a.slot_started) box.append(note('The slot has started: this appointment can no longer be moved or cancelled.'));
    else {
      box.append(later(ui, () => ui.call(T('slots.search'), {service_type_id: a.service_type_id}), found => {
        const open = found.slots.filter(s => s.remaining > 0 && s.id !== a.slot_id);
        return [el('div', {class: 'actions'},
          open.length ? form(ui, 'Reschedule', 'appointment.reschedule', {id: a.id, slot_id: open[0].id}, {slots: open}) : null,
          operation(ui, 'Cancel appointment', 'appointment.cancel', {id: a.id}, vehicle))];
      }));
    }
  }
  return box;
}
function bookingBox(ui, vehicle) {
  const types = ui.aux.policy ? ui.aux.policy.service_types : [];
  if (!types.length || !ui.has(T('slots.search'))) return note('Booking is not available to this account.');
  const select = el('select', {'aria-label': 'Service type', 'data-field': 'service-type'}, ...types.map(t => el('option', {value: t.id}, t.name + ' (' + t.category + ')')));
  const results = el('div', {'data-slots': vehicle.id});
  const show = el('button', {type: 'button', 'data-action': 'show-slots'}, 'Show drop-off slots');
  show.addEventListener('click', async () => {
    try {
      const type = types.find(t => t.id === select.value), found = await ui.call(T('slots.search'), {service_type_id: type.id});
      results.replaceChildren(...slotList(ui, vehicle, type, found.slots, slot =>
        form(ui, 'Book', 'appointment.book', {vehicle_id: vehicle.id, slot_id: slot.id, service_type_id: type.id, stay: 'leaves'},
          {vehicles: [vehicle], slots: [slot], types: [type]}, true)));
    } catch (error) { ui.error(error); }
  });
  return el('section', {class: 'query-result', 'data-booking': vehicle.id}, heading('Book a drop-off'),
    el('label', {class: 'field'}, el('span', {}, 'Service type'), select), el('div', {class: 'actions'}, show), results);
}
function appointmentsView(vehicle, ui) {
  const list = appointmentsFor(ui, vehicle);
  const box = el('article', {'data-view': 'appointments'}, el('span', {class: 'kicker'}, 'Appointments'), el('h2', {}, vehicleName(vehicle)));
  if (!list.length) box.append(note('No appointment for this vehicle.'));
  for (const a of list.slice().reverse()) box.append(appointmentBox(ui, vehicle, a));
  if (list.some(a => a.status === 'booked')) box.append(note('A vehicle can have one booked appointment. Reschedule or cancel it to pick another time.'));
  else box.append(bookingBox(ui, vehicle));
  return box;
}

// ---- view 3: Invoice & ledger ---------------------------------------------------------------------
const ENTRY_LABELS = {invoice: 'Invoice', storage: 'Storage charge', online_payment: 'Your payment', counter_payment: 'Counter payment', deposit: 'Deposit',
  remittance: 'Payer remittance', refund: 'Refund', reversal: 'Reversal'};
function ledgerDetail(ui, vehicle, summary, ledger) {
  const t = ledger.totals, s = ledger.storage, out = [];
  out.push(el('div', {'data-ledger': ledger.order_id, 'data-basis': t.basis},
    tags(t.basis === 'invoice' ? 'Final invoice' : 'Estimate basis: no invoice yet', words(ledger.state)),
    line('Charges', money(t.charges_cents) + ' (lines ' + money(t.lines_cents) + ', fees ' + money(t.fees_cents) + ', storage posted ' + money(t.storage_posted_cents) + ')'),
    line('Storage accrued', money(t.storage_accrued_cents) + (s.ready_day ? ' · free through ' + s.free_through + ', charged from ' + s.first_charged_day + ' at ' + money(s.daily_rate_cents) + ' a day' : '')),
    line('Payers approved', money(t.payer_approved_cents) + ' · received ' + money(t.payer_received_cents) + ' · still to remit ' + money(t.payer_outstanding_cents)),
    t.shop_warranty_cents ? line('Shop warranty', money(t.shop_warranty_cents)) : null,
    line('Your share', money(t.customer_share_cents) + ' · paid ' + money(t.customer_paid_cents)),
    line('You owe now', money(t.customer_due_cents)),
    line('Outstanding balance', money(t.balance_cents) + (t.credit_cents ? ' · credit ' + money(t.credit_cents) : '')),
    line('Pickup', summary.pickup ? (summary.pickup.time || 'no time set') + ', collected by ' + personName(ui, summary.pickup.person) : 'Not set')));
  if (t.payer_outstanding_cents > 0) {
    out.push(note('Paying more than you owe now fronts money a payer has approved and not yet remitted; a later remittance then leaves a credit. Preview a payment to see the split.'));
  }
  out.push(el('div', {class: 'actions'},
    form(ui, 'Preview a payment', 'payment.preview', {id: ledger.order_id, amount_cents: t.customer_due_cents || t.balance_cents || 1}),
    t.basis === 'invoice' && t.balance_cents > 0 ? form(ui, 'Pay', 'payment.submit', {id: ledger.order_id, amount_cents: t.customer_due_cents || t.balance_cents}, {}, true) : null,
    ledger.state !== 'released' ? form(ui, 'Set pickup', 'pickup.set', {id: ledger.order_id, ...(summary.pickup ? {time: summary.pickup.time, person: summary.pickup.person} : {person: 'account_holder'})}) : null));
  out.push(heading('Charges'));
  for (const c of ledger.charges) {
    out.push(line((c.line_id ? c.line_id + ' · ' : '') + c.description, c.waived ? 'Waived' : money(c.amount_cents) + (c.covered_cents ? ' · covered ' + money(c.covered_cents) : '') + ' · your share ' + money(c.customer_share_cents)));
  }
  if (ledger.payers.length) out.push(heading('Payers'));
  for (const p of ledger.payers) out.push(line((p.name || 'Payer') + ' ' + p.reference, 'approved ' + money(p.approved_cents) + ' · received ' + money(p.received_cents) + ' · outstanding ' + money(p.outstanding_cents)));
  out.push(heading('Ledger entries'));
  if (!ledger.entries.length) out.push(note('Nothing has been posted yet.'));
  for (const e of ledger.entries) out.push(el('p', {class: 'muted', 'data-entry': e.id}, e.at + ' · ' + (ENTRY_LABELS[e.kind] || e.kind) + ' · ' + money(e.amount_cents) + (e.payer_reference ? ' · ' + e.payer_reference : '') + (e.days ? ' · ' + plural(e.days, 'day') : '')));
  return out;
}
function ledgerView(vehicle, ui) {
  const orders = ordersFor(ui, vehicle);
  const box = el('article', {'data-view': 'ledger'}, el('span', {class: 'kicker'}, 'Invoice & ledger'), el('h2', {}, vehicleName(vehicle)));
  if (!orders.length) box.append(note('This vehicle has no repair order with an invoice or a balance.'));
  for (const summary of orders) {
    box.append(el('h2', {}, summary.id), later(ui, () => ui.call(T('ledger.get'), {id: summary.id}), ledger => ledgerDetail(ui, vehicle, summary, ledger)));
  }
  return box;
}

const VIEWS = {orders: ordersView, appointments: appointmentsView, ledger: ledgerView};

// Choices for the fields of the App's own forms, from records already read.
function field(name, ui) {
  const a = account(ui) || {payment_methods: [], authorized_persons: [], vehicles: []};
  if (name === 'slot_id' && choice.slots) return {options: choice.slots.map(s => ({value: s.id, label: s.start + (s.remaining !== undefined ? ' · ' + plural(s.remaining, 'place') + ' left' : '')}))};
  if (name === 'vehicle_id') return {options: (choice.vehicles || a.vehicles).map(v => ({value: v.id, label: vehicleName(v)}))};
  if (name === 'service_type_id' && choice.types) return {options: choice.types.map(t => ({value: t.id, label: t.name}))};
  if (name === 'payment_method_id') return {options: a.payment_methods.map(m => ({value: m.id, label: m.label}))};
  if (name === 'person') {
    return {emptyLabel: 'Nobody named', options: [{value: 'account_holder', label: 'The account holder'},
      ...a.authorized_persons.map(p => ({value: p.id, label: p.display_name + ' (' + p.relationship + ')'}))],
    help: 'An authorized person can collect the vehicle only while the pickup names them.'};
  }
  if (name === 'amount_cents') return {help: 'In cents: 4500 is ' + money(4500) + '.'};
  if (name === 'time') return {help: 'Inside the shop\'s business hours. Leave empty for no time.'};
  return {};
}

export const config = {
  id: APP,
  title: 'Auto Repair Shop',
  description: 'Repair orders, appointments, and the invoice and ledger of one customer account at one shop.',
  symbol: '⚙',
  searchLabel: 'Search vehicles',
  list: T('account.get'), collection: 'vehicles', listArgs: {},
  get: T('vehicle.history'), item: 'vehicle',
  heading: vehicleName,
  subtitle: vehicle => vehicle.plate,
  initialSection: 'orders',
  // Operations are offered where they apply, as buttons in the views; these are their forms.
  actions: [
    {tool: T('appointment.book'), label: 'Book appointment', submit: 'Book', hidden: true, success: 'Appointment booked.'},
    {tool: T('appointment.reschedule'), label: 'Reschedule appointment', submit: 'Move', hidden: true, success: 'Appointment moved.'},
    {tool: T('payment.preview'), label: 'Preview a payment', submit: 'Preview', hidden: true, success: 'Preview shown below. Nothing was stored.'},
    {tool: T('payment.submit'), label: 'Pay', submit: 'Pay', hidden: true, success: 'Payment recorded.'},
    {tool: T('pickup.set'), label: 'Set pickup', submit: 'Save pickup', hidden: true, success: 'Pickup saved.'}
  ],
  labels: {vehicle_id: 'Vehicle', slot_id: 'Drop-off slot', service_type_id: 'Service', concerns: 'What should the shop look at?', stay: 'Will you wait or leave the car?',
    amount_cents: 'Amount (cents)', payment_method_id: 'Payment method', time: 'Pickup time', person: 'Who collects the vehicle'},
  field,
  // The account, with its open orders and appointments, and the shop policy, re-read with every refresh.
  load: async ui => {
    const read = (name, args = {}) => ui.has(T(name)) ? ui.call(T(name), args) : Promise.resolve(null);
    const [acct, policy] = await Promise.all([read('account.get'), read('policy.get')]);
    if (acct) currency = acct.shop.currency;
    return {account: acct, policy};
  },
  sections: ui => [
    {id: 'orders', label: 'Repair order', symbol: '▤', filter: vehicle => ordersFor(ui, vehicle).length > 0},
    {id: 'appointments', label: 'Appointments', symbol: '▦'},
    {id: 'ledger', label: 'Invoice & ledger', symbol: '≡', filter: vehicle => ordersFor(ui, vehicle).length > 0}
  ],
  renderList,
  view: (vehicle, ui) => (VIEWS[ui.section] || ordersView)(vehicle, ui),
  emptyView: () => el('div', {class: 'empty'}, el('h3', {}, 'Nothing selected'), el('p', {}, 'Choose a vehicle from the list.'))
};

mount(config);
