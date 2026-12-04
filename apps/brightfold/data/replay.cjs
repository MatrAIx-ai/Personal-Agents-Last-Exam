'use strict';

// Deterministic history builder. Every record in a fixture or the evaluation seed
// is produced by the App's own handlers (quote → confirm) and provider events, in
// chronological order, so cross-record consistency is enforced by the business code.
// A cutoff ("until") produces the state a Task would load at that instant plus the
// later provider events that can be staged through env.apply_event.

const {handleTool, applyEvent, validateSeed} = require('../plugin.cjs');
const {instant, iso, localStamp, MINUTE} = require('../src/time.cjs');

const SERVICES = [
  {id: 'wash_fold', name: 'Wash & Fold', description: 'Everyday laundry washed, dried and folded. Priced per bag (up to 20 lb).',
    turnaround_hours: 24, care_options: ['standard', 'fragrance_free'], items: [{id: 'bag', label: 'Laundry bag', unit: 'bag'}]},
  {id: 'dry_clean', name: 'Dry Cleaning', description: 'Professionally cleaned, pressed and returned on hangers. Priced per garment; no detergent selection.',
    turnaround_hours: 48, care_options: [], items: [
      {id: 'shirt', label: 'Shirt', unit: 'garment'}, {id: 'trousers', label: 'Trousers', unit: 'garment'},
      {id: 'jacket', label: 'Jacket', unit: 'garment'}, {id: 'dress', label: 'Dress', unit: 'garment'},
      {id: 'skirt', label: 'Skirt', unit: 'garment'}, {id: 'coat', label: 'Coat', unit: 'garment'}]}
];
const PROVIDER = {name: 'BrightFold', time_zone: 'America/Los_Angeles', service_area: 'Alder Bay (fictional)', currency: 'USD'};
const BOOK_2024 = {id: 'pb-2024-12', revision: 1, effective_at: '2024-12-01T00:00:00-08:00', currency: 'USD', late_cancellation_fee_cents: 500,
  rates: {bag: 1800, shirt: 900, trousers: 1150, jacket: 1700, dress: 1550, skirt: 1000, coat: 2400}};

function bindingFor(accounts, accountId) {
  const account = accounts.find(a => a.id === accountId);
  return {people: [{person_id: 'person-' + accountId.replace(/^acct-/, ''), name: account.name}],
    accounts: [{app_id: 'brightfold', account_id: accountId, owner_person_id: 'person-' + accountId.replace(/^acct-/, '')}], objects: {}};
}

function slot(kind, date, startHour, capacity = 2, idStyle = 'short') {
  const token = idStyle === 'short' ? date.slice(5).replace('-', '') : date.replaceAll('-', '');
  return {id: kind + '-' + token + '-' + String(startHour).padStart(2, '0') + '00', kind, start: localStamp(date, startHour),
    end: localStamp(date, startHour + 2), capacity, closed: false, closure: null};
}

// actions: [{at, type, ...}] sorted by at. Types:
//   book {order, choices, as?, confirm_after?}  quote {choices, as?}  amend {order, choices, confirm_after?}
//   cancel {order, confirm_after?}  event {operation, order?, payload}
function replay({base, accountId, actions, until = null, check = true}) {
  const data = structuredClone(base);
  const refs = {};
  const staged = [];
  const deferred = [];
  const blocked = new Set();
  let eventSeq = 0;
  const later = at => until !== null && instant(at) > until;
  const sorted = [...actions].sort((a, b) => instant(a.at) - instant(b.at));

  function customer(action, name, args, at) {
    const as = action.as || accountId;
    data.account_id = as;
    try {
      return handleTool({binding: bindingFor(data.accounts, as), virtual_now: at, role: 'agent'}, data, 'brightfold.' + name, args).result;
    } finally {
      data.account_id = accountId;
    }
  }

  for (const action of sorted) {
    if (action.type === 'event') {
      const eventId = action.event_id || 'evt-' + String(++eventSeq).padStart(4, '0');
      const payload = {...action.payload};
      if (action.order) payload.order_id = refs[action.order];
      const event = {event_id: eventId, at: action.at, operation: 'brightfold.' + action.operation, payload};
      if (later(action.at)) {
        if (action.order && (!payload.order_id || blocked.has(action.order))) deferred.push({reason: 'depends on a later customer action', event});
        else staged.push(event);
        continue;
      }
      if (action.order && !payload.order_id) throw new Error('Event references unbooked order ' + action.order);
      applyEvent({binding: bindingFor(data.accounts, accountId), virtual_now: action.at, role: 'infra'}, data, event);
      continue;
    }
    const confirmAt = iso(instant(action.at) + (action.confirm_after ?? 3) * MINUTE);
    if (later(action.at)) {
      if (action.order) blocked.add(action.order);
      deferred.push({reason: 'customer action after the cutoff', action: {...action}});
      continue;
    }
    const quoteArgs = action.type === 'book' || action.type === 'quote' ? {action: 'create', choices: action.choices}
      : action.type === 'amend' ? {action: 'update', order_id: refs[action.order], choices: action.choices}
        : {action: 'cancel', order_id: refs[action.order]};
    const quote = customer(action, 'quotes.create', quoteArgs, action.at).quote;
    if (action.type === 'quote') continue;
    if (later(confirmAt)) {
      if (action.order) blocked.add(action.order);
      deferred.push({reason: 'confirmation after the cutoff', action: {...action}, quote_id: quote.id});
      continue;
    }
    const tool = {book: 'orders.create', amend: 'orders.update', cancel: 'orders.cancel'}[action.type];
    const order = customer(action, tool, {quote_id: quote.id}, confirmAt).order;
    if (action.type === 'book') refs[action.order] = order.id;
  }
  if (until !== null) data.pricebooks = data.pricebooks.filter(book => instant(book.effective_at) <= until);
  if (check) {
    const clock = until !== null ? iso(until) : sorted.reduce((max, a) => Math.max(max, instant(a.at) + 10 * MINUTE), 0);
    validateSeed({binding: bindingFor(data.accounts, accountId), virtual_now: typeof clock === 'string' ? clock : iso(clock)}, data);
  }
  return {data, refs, staged, deferred};
}

module.exports = {replay, slot, bindingFor, SERVICES, PROVIDER, BOOK_2024};
