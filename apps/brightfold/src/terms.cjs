'use strict';

const {isDeepStrictEqual} = require('node:util');
const {instant, iso, moment} = require('./time.cjs');
const {AMENDABLE, CHOICE_FIELDS, fail, rule, find, owned, activeReservation, pickupCutoff, pricebookAt,
  earliestReturn, itemKey, windowStatus, fastestHours, standardReturn, rushApplies, servedCity} = require('./domain.cjs');

const SERVICE_FIELDS = ['service_id', 'items'];
const REASONS = {
  closed: 'was closed by BrightFold',
  past_cutoff: 'is past its booking cutoff (2 hours before it starts)',
  started: 'has already started',
  full: 'is full'
};

function normalizeItems(service, items) {
  rule(Array.isArray(items) && items.length > 0, 'Choose at least one item for ' + service.name + '.');
  const seen = new Set();
  for (const line of items) {
    rule(service.items.some(item => item.id === line.item),
      JSON.stringify(line.item) + ' is not offered by ' + service.name + '. Choose from: ' + service.items.map(i => i.id).join(', ') + '.');
    rule(!seen.has(line.item), 'List each item once; ' + JSON.stringify(line.item) + ' appears twice.');
    rule(Number.isSafeInteger(line.quantity) && line.quantity >= 1 && line.quantity <= 50, 'Each quantity must be between 1 and 50.');
    seen.add(line.item);
  }
  const position = id => service.items.findIndex(item => item.id === id);
  return items.map(line => ({item: line.item, quantity: line.quantity})).sort((a, b) => position(a.item) - position(b.item));
}

function checkCare(service, care) {
  if (!service.care_options.length) rule(care === null, service.name + ' takes no detergent selection; send care as null.');
  else rule(service.care_options.includes(care), 'Choose ' + service.care_options.join(' or ') + ' detergent for ' + service.name + '.');
}

function slotFor(data, id, leg) {
  const slot = typeof id === 'string' ? find(data.slots, id) : null;
  rule(slot && slot.kind === leg, 'Choose a valid ' + leg + ' window; ' + JSON.stringify(id) + ' is not one.');
  return slot;
}

function newWindow(data, id, leg, now) {
  const slot = slotFor(data, id, leg);
  const status = windowStatus(data, slot, now);
  rule(status === 'available', 'The ' + leg + ' window ' + slot.id + ' ' + REASONS[status] + '. Choose another window.');
  return slot;
}

// Item lines at the price book's rates, then the price book's fees: a minimum-order top-up when the
// items come to less than the minimum, the next-day rush fee when the return is earlier than the
// standard turnaround, and the pickup & delivery and service fees.
function price(data, choices, book, pickupSlot, returnSlot) {
  rule(book, 'No pricebook is in effect at this time.');
  const service = find(data.services, choices.service_id);
  const lines = choices.items.map(line => {
    const unit = book.rates[line.item];
    const label = service.items.find(i => i.id === line.item).label;
    rule(Number.isSafeInteger(unit), label + ' is not offered under the price book in effect (' + book.id + '). Choose another item.');
    return {item: line.item, label, quantity: line.quantity, unit_cents: unit, amount_cents: unit * line.quantity};
  });
  const subtotal = lines.reduce((sum, line) => sum + line.amount_cents, 0);
  const fees = [];
  const fee = (item, label, cents) => { if (cents > 0) fees.push({item, label, quantity: 1, unit_cents: cents, amount_cents: cents}); };
  if (subtotal < book.fees.minimum_order_cents) fee('minimum_order', 'Minimum order top-up', book.fees.minimum_order_cents - subtotal);
  if (rushApplies(service, pickupSlot, returnSlot)) fee('rush', 'Next-day rush', book.fees.rush_cents);
  fee('pickup_delivery', 'Pickup & delivery', book.fees.pickup_delivery_cents);
  fee('service_fee', 'Service fee', book.fees.service_cents);
  return {pricebook_id: book.id, pricebook_revision: book.revision, currency: 'USD', lines, subtotal_cents: subtotal, fees,
    total_cents: subtotal + fees.reduce((sum, line) => sum + line.amount_cents, 0)};
}

// Which fields may change now. Follows the approved amendment/cutoff/closure rules.
function amendmentScope(order, pickupSlot, now) {
  rule(!['dispatched', 'delivered', 'cancelled'].includes(order.status), 'Order ' + order.id + ' is ' + order.status + ' and can no longer be changed.');
  const pickup = activeReservation(order, 'pickup');
  const required = [];
  if (activeReservation(order, 'return')?.status === 'disrupted') required.push('return_slot_id');
  if (order.status !== 'scheduled') {
    return {allowed: ['return_slot_id'], required, why: 'Your items are with BrightFold, so only the return window can change before dispatch.'};
  }
  const beforeCutoff = now < pickupCutoff(pickupSlot);
  if (pickup.status === 'disrupted') {
    required.unshift('pickup_slot_id');
    return beforeCutoff ? {allowed: AMENDABLE, required, why: ''}
      : {allowed: ['pickup_slot_id', 'return_slot_id'], required,
        why: 'BrightFold closed your pickup window, so a time-only rebooking is still available after the cutoff.'};
  }
  return beforeCutoff ? {allowed: AMENDABLE, required, why: ''}
    : {allowed: ['return_slot_id'], required, why: 'The pickup cutoff (2 hours before pickup) has passed, so only the return window can change.'};
}

function bookingTerms(data, account, now, action, order, request) {
  const old = order?.choices;
  if (order) rule(!('address_id' in request), 'The address of an existing order cannot be changed. Cancel and book again to use another address.');
  const choices = {...(old || {}), ...request};
  for (const field of CHOICE_FIELDS) rule(field in choices, 'Missing choice: ' + field + '.');
  const service = find(data.services, choices.service_id);
  rule(service, 'Unknown service ' + JSON.stringify(choices.service_id) + '. Choose from: ' + data.services.map(s => s.id).join(', ') + '.');
  choices.items = normalizeItems(service, choices.items);
  checkCare(service, choices.care);
  const address = owned(data.addresses, choices.address_id, account.id, 'address');
  if (!order) rule(servedCity(data, address.city), 'BrightFold does not serve ' + address.city + '. Choose an address in the ' + data.provider.service_area + ' service area.');
  let changes = [];
  if (order) {
    changes = AMENDABLE.filter(field => field === 'items' ? itemKey(old.items) !== itemKey(choices.items) : old[field] !== choices[field]);
    rule(changes.length, 'Choose a change before requesting an amendment quote.');
    const scope = amendmentScope(order, find(data.slots, old.pickup_slot_id), now);
    const blocked = changes.filter(field => !scope.allowed.includes(field));
    rule(!blocked.length, scope.why + ' Not allowed now: ' + blocked.join(', ') + '.');
    for (const field of scope.required) rule(changes.includes(field), 'Choose a new ' + field.replace('_slot_id', '') + ' window to replace the disrupted reservation.');
  }
  const pickupRes = order && activeReservation(order, 'pickup');
  const keepPickup = order && choices.pickup_slot_id === old.pickup_slot_id;
  const pickup = keepPickup ? slotFor(data, choices.pickup_slot_id, 'pickup') : newWindow(data, choices.pickup_slot_id, 'pickup', now);
  if (keepPickup && order.status === 'scheduled') rule(pickupRes.status === 'reserved', 'The pickup reservation is no longer valid; choose a new pickup window.');
  const keepReturn = order && choices.return_slot_id === old.return_slot_id;
  const ret = keepReturn ? slotFor(data, choices.return_slot_id, 'return') : newWindow(data, choices.return_slot_id, 'return', now);
  if (keepReturn) rule(activeReservation(order, 'return').status === 'reserved', 'The return reservation is no longer valid; choose a new return window.');
  const earliest = earliestReturn(data, service.id, pickup, order);
  rule(instant(ret.start) >= earliest, 'Return window ' + ret.id + ' starts before the earliest return time ' + moment(iso(earliest)) +
    ' (pickup end + ' + fastestHours(service) + ' h' + (service.rush ? ' with next-day rush' : '') + (order?.provider_earliest_return_at ? ', or the provider estimate' : '') +
    '). ' + (keepReturn ? 'Choose a later return window in the same change.' : 'Choose a later return window.'));
  // New bookings and item or service changes use the rates in effect now; time-only changes keep the
  // accepted price book, so only the rush fee can follow the new windows.
  const repriced = !order || changes.some(field => SERVICE_FIELDS.includes(field));
  const book = repriced ? pricebookAt(data, now) : find(data.pricebooks, order.price.pricebook_id);
  const quotedPrice = price(data, choices, book, pickup, ret);
  const basis = repriced ? 'current_rates' : isDeepStrictEqual(quotedPrice, order.price) ? 'accepted_price' : 'accepted_rates';
  const lateFee = order ? order.late_cancellation_fee_cents : pricebookAt(data, now).late_cancellation_fee_cents;
  return {
    action, account_id: account.id, order_id: order?.id || null, order_revision: order?.revision ?? null,
    choices, changes,
    service: {id: service.id, name: service.name, turnaround_hours: service.turnaround_hours, rush_turnaround_hours: service.rush?.turnaround_hours ?? null},
    address: {id: address.id, label: address.label, line1: address.line1, city: address.city, postal_code: address.postal_code},
    pickup: {slot_id: pickup.id, start: pickup.start, end: pickup.end, cutoff_at: iso(pickupCutoff(pickup))},
    return: {slot_id: ret.id, start: ret.start, end: ret.end},
    earliest_return_at: iso(earliest),
    standard_return_at: iso(Math.max(standardReturn(service, pickup), earliest)),
    rush: rushApplies(service, pickup, ret),
    price_basis: basis,
    price: quotedPrice,
    cancellation: {free_until: iso(pickupCutoff(pickup)), late_fee_cents: lateFee}
  };
}

function cancellationFee(data, order, now) {
  const pickupRes = activeReservation(order, 'pickup');
  const cutoff = pickupCutoff(find(data.slots, pickupRes.slot_id));
  const basis = pickupRes.status === 'disrupted' ? 'provider_closed_pickup' : now < cutoff ? 'before_cutoff' : 'after_cutoff';
  return {cutoff, basis, fee: basis === 'after_cutoff' ? order.late_cancellation_fee_cents : 0};
}

function cancellationTerms(data, account, now, order, request) {
  rule(!Object.keys(request).length, 'A cancellation quote takes no choices.');
  rule(order.status === 'scheduled', 'Order ' + order.id + ' is ' + order.status + '; cancellation is only available before pickup.');
  const {cutoff, basis} = cancellationFee(data, order, now);
  return {
    action: 'cancel', account_id: account.id, order_id: order.id, order_revision: order.revision,
    fee_cents: basis === 'after_cutoff' ? order.late_cancellation_fee_cents : 0, fee_basis: basis,
    cutoff_at: iso(cutoff),
    releases: order.reservations.filter(r => r.status === 'reserved').map(r => r.id),
    accepted_total_cents: order.price.total_cents
  };
}

function termsFor(data, account, now, action, orderId, request) {
  if (action === 'create') {
    rule(orderId === null || orderId === undefined, 'A new booking quote cannot target an existing order.');
    return bookingTerms(data, account, now, action, null, request);
  }
  const order = owned(data.orders, orderId, account.id, 'order');
  return action === 'cancel' ? cancellationTerms(data, account, now, order, request) : bookingTerms(data, account, now, action, order, request);
}

// What the customer may do with an order right now (same rules as quoting).
function orderOptions(data, order, now) {
  const out = {can_change: false, changeable: [], must_replace: [], note: '', can_cancel: false, cancellation_fee_cents: null, fee_basis: null};
  try {
    const scope = amendmentScope(order, find(data.slots, order.choices.pickup_slot_id), now);
    Object.assign(out, {can_change: true, changeable: scope.allowed, must_replace: scope.required, note: scope.why});
  } catch (error) {
    out.note = error.message;
  }
  if (order.status === 'scheduled') {
    const {fee, basis} = cancellationFee(data, order, now);
    Object.assign(out, {can_cancel: true, cancellation_fee_cents: fee, fee_basis: basis});
  }
  return out;
}

module.exports = {termsFor, orderOptions};
