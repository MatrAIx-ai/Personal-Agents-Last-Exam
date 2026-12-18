'use strict';

const {moment, windowLabel} = require('./time.cjs');
const {find, nextId} = require('./domain.cjs');

const money = cents => '$' + (cents / 100).toFixed(2);
const items = lines => lines.map(line => line.quantity + ' × ' + line.label).join(', ');
const STEP_TEXT = {
  picked_up: ['Laundry collected', 'Your driver collected your items. They are on the way to the BrightFold studio.'],
  cleaning: ['Cleaning in progress', 'Your items are being cleaned according to your selected care.'],
  ready: ['Order ready', 'Cleaning is finished and your items are packed for return.'],
  dispatched: ['Out for delivery', 'Your items left the studio for your confirmed return window.']
};

function describe(data, order, entry) {
  const slot = id => windowLabel(find(data.slots, id));
  switch (entry.type) {
    case 'booked':
      return ['Booking confirmed', items(order.price.lines) + ' · ' + money(order.price.total_cents) + '. Pickup ' +
        slot(order.choices.pickup_slot_id) + '; return ' + slot(order.choices.return_slot_id) + '.'];
    case 'amended': {
      const parts = [];
      if (entry.changes.includes('pickup_slot_id')) parts.push('pickup moved to ' + slot(order.choices.pickup_slot_id));
      if (entry.changes.includes('return_slot_id')) parts.push('return moved to ' + slot(order.choices.return_slot_id));
      if (entry.changes.includes('care')) parts.push('care changed to ' + String(order.choices.care).replace('_', '-'));
      if (entry.changes.some(c => c === 'items' || c === 'service_id')) parts.push('items now ' + items(order.price.lines));
      const rush = order.price.fees.some(f => f.item === 'rush');
      const priceText = entry.price_basis === 'accepted_price' ? 'Price unchanged at ' + money(order.price.total_cents) + '.'
        : entry.price_basis === 'accepted_rates' ? 'Same rates; ' + (rush ? 'the next-day rush fee now applies' : 'the next-day rush fee no longer applies') +
          ', so the total is ' + money(order.price.total_cents) + ' (was ' + money(entry.previous_total_cents) + ').'
          : 'New price ' + money(order.price.total_cents) + ' at current rates (was ' + money(entry.previous_total_cents) + ').';
      return ['Order updated', parts.join('; ').replace(/^./, c => c.toUpperCase()) + '. ' + priceText];
    }
    case 'cancelled':
      return ['Order cancelled', entry.fee_cents ? 'A late cancellation fee of ' + money(entry.fee_cents) + ' applies (cancelled after the pickup cutoff).'
        : entry.fee_basis === 'provider_closed_pickup' ? 'No fee: BrightFold closed your pickup window.' : 'No fee: cancelled before the pickup cutoff.'];
    case 'delivered':
      return ['Delivered', 'Your items were returned. Simulated invoice ' + entry.invoice_id + ' totals ' + money(order.price.total_cents) + '.'];
    case 'delayed':
      return ['Return delayed', 'Your items need more time (' + entry.reason.replaceAll('_', ' ') + '). Earliest return is now ' + moment(entry.earliest_return_at) + '.' +
        (entry.disrupted_reservation_id ? ' Your ' + slot(entry.slot_id) + ' return window was released. Choose a new return window before delivery.' : ' Your return window still works.')];
    case 'window_closed':
      return [(entry.leg === 'pickup' ? 'Pickup' : 'Return') + ' window closed', 'BrightFold closed ' + slot(entry.slot_id) + ' (' + entry.reason.replaceAll('_', ' ') + '). ' +
        (entry.leg === 'pickup' ? 'Choose a new pickup window or cancel free of charge, even after the usual cutoff.' : 'Choose a new return window before delivery.')];
    default:
      return STEP_TEXT[entry.type];
  }
}

// Append a history entry and its customer notice in the same App transaction.
function record(data, order, at, type, details = {}) {
  const entry = {id: order.id + '-h' + (order.history.length + 1), at, type, ...structuredClone(details)};
  order.history.push(entry);
  order.revision = order.history.length;
  const [title, body] = describe(data, order, entry);
  data.notices.push({id: nextId(data.notices, 'notice'), account_id: order.account_id, order_id: order.id,
    history_id: entry.id, at, type, title, body});
  return entry;
}

module.exports = {record, describe, money};
