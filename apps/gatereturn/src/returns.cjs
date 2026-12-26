'use strict';

const {accountFor, activeReturn, currentRevision, itemFor, ownerAccount} = require('./model.cjs');
const {desks, fail, isPickupWindow, pickupWindows, shippingIssue, shippingQuote} = require('./policy.cjs');

function addressView(address) {
  const {id, label, line1, city, region, postal_code, country, valid_from, expires_at} = address;
  return {id, label, line1, city, region, postal_code, country, valid_from, expires_at};
}

function collectorOptions(ctx, account) {
  const owner = ownerAccount(ctx, account.id).owner_person_id;
  return [owner, ...account.delegate_ids].map(id => ({
    id, name: ctx.binding.people.find(person => person.person_id === id).name || id,
    method: id === owner ? 'personal' : 'delegate'
  }));
}

// What is wrong with a booked return at a time while its desk holds the item, or null.
function bookingIssue(data, report, arrangement, now) {
  const item = itemFor(data, report.verified_item_id);
  if (arrangement.method !== 'shipping') {
    return Date.parse(now) >= Date.parse(arrangement.terms.pickup_window.end) ? 'pickup_window_ended' : null;
  }
  const desk = desks[currentRevision(report).desk_id];
  const address = accountFor(data, report.account_id).addresses.find(row => row.id === arrangement.terms.address.id);
  const quote = shippingQuote(desk, address, now, data.desk_editions);
  return shippingIssue(address, quote, now, item.hold_until) ||
    (Date.parse(quote.arrival_at) > Date.parse(arrangement.terms.arrival_at) ? 'shipping_quote_changed' : null);
}

function returnIssue(data, report, arrangement, now) {
  const item = itemFor(data, report.verified_item_id);
  if (item.custody !== 'desk' || Date.parse(now) >= Date.parse(item.hold_until)) return 'hold_expired';
  return bookingIssue(data, report, arrangement, now);
}

// Every problem a booked return has had by a time, oldest first, each with the moment it began. A problem lasts until
// the traveler replaces or cancels the return or the hold ends, so a return that was collected or shipped never had
// one. The list comes from the booked terms alone: it is the same whenever it is read, and what it holds stays in it.
function returnIssues(data, report, arrangement, now) {
  const item = itemFor(data, report.verified_item_id);
  if (!item || !['active', 'replaced', 'cancelled'].includes(arrangement.status)) return [];
  const {terms} = arrangement;
  const hold = Date.parse(item.hold_until);
  const last = Math.min(Date.parse(now), arrangement.ended_at ? Date.parse(arrangement.ended_at) : Infinity, hold - 1);
  // A problem can only begin when the pickup time ends, when a dispatch passes without the item (from the next
  // millisecond the quote is for the following dispatch) or when the address expires.
  const moments = [];
  if (arrangement.method === 'shipping') {
    const desk = desks[currentRevision(report).desk_id];
    const address = accountFor(data, report.account_id).addresses.find(row => row.id === terms.address.id);
    moments.push([address.expires_at, Date.parse(address.expires_at)]);
    for (let at = terms.dispatch_by; Date.parse(at) < last;) {
      const missed = Date.parse(at) + 1;
      moments.push([at, missed]);
      at = shippingQuote(desk, address, new Date(missed).toISOString(), data.desk_editions).dispatch_by;
    }
    moments.sort(([, first], [, second]) => first - second);
  } else {
    moments.push([terms.pickup_window.end, Date.parse(terms.pickup_window.end)]);
  }
  const issues = [];
  for (const [at, time] of moments) {
    const reason = time <= last ? bookingIssue(data, report, arrangement, new Date(time).toISOString()) : null;
    if (reason && reason !== issues.at(-1)?.reason) issues.push({reason, at});
  }
  return issues;
}

function options(ctx, data, report) {
  const now = ctx.virtual_now;
  const item = itemFor(data, report.verified_item_id);
  const desk = desks[currentRevision(report).desk_id];
  const account = accountFor(data, report.account_id);
  const windows = pickupWindows(desk, now, item.hold_until, data.desk_editions);
  return {
    collectors: collectorOptions(ctx, account),
    pickup_windows: windows,
    pickup_unavailable_reason: windows.length ? null : 'no_window_before_hold',
    addresses: account.addresses.map(address => {
      const quote = shippingQuote(desk, address, now, data.desk_editions);
      const reason = shippingIssue(address, quote, now, item.hold_until);
      return {address: addressView(address), quote, available: !reason, reason};
    })
  };
}

function planReturn(ctx, data, report, input) {
  const now = ctx.virtual_now;
  const revision = currentRevision(report);
  const item = itemFor(data, report.verified_item_id);
  if (report.status !== 'verified' || item?.custody !== 'desk' || Date.parse(now) >= Date.parse(item.hold_until)) {
    fail('return_unavailable', 'The verified item must still be held at its desk.');
  }
  const active = activeReturn(data, report);
  if (Boolean(active) !== (input.action !== 'arrange')) {
    fail('return_unavailable', active ? 'Replace or cancel the active arrangement.' : 'There is no active arrangement.');
  }
  const basis = {report_revision: revision.revision, item_id: item.id, active_arrangement_id: active?.id || null};
  if (input.action === 'cancel') return {basis, public_terms: {action: 'cancel', arrangement_id: active.id}};

  const account = accountFor(data, report.account_id);
  const desk = desks[revision.desk_id];
  let terms;
  if (input.method === 'shipping') {
    const address = account.addresses.find(row => row.id === input.address_id);
    if (!address) fail('return_unavailable', 'Choose a saved address.');
    const quote = shippingQuote(desk, address, now, data.desk_editions);
    const issue = shippingIssue(address, quote, now, item.hold_until);
    if (issue) fail('return_unavailable', issue);
    terms = {address: addressView(address), ...quote, hold_until: item.hold_until};
  } else {
    const collector = collectorOptions(ctx, account).find(row => row.id === input.collector_id && row.method === input.method);
    if (!collector) fail('return_unavailable', 'Choose an eligible collector for this method.');
    if (!isPickupWindow(desk, input.pickup_window, now, item.hold_until, data.desk_editions)) {
      fail('return_unavailable', 'Choose a future pickup window on a day the desk is open, within desk hours and the hold deadline.');
    }
    terms = {collector_id: collector.id, pickup_window: input.pickup_window, hold_until: item.hold_until};
  }
  return {basis, public_terms: {action: input.action, method: input.method, ...terms}, terms};
}

module.exports = {options, planReturn, returnIssue, returnIssues, addressView, collectorOptions};
