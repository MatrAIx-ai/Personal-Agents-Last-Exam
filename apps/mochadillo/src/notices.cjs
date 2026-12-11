'use strict';
// Notices to Mail (DESIGN.md section 7): the four kinds, built only from public tool views (a gift_cards.list eGift row,
// an offers.list row, an orders.get order), and their CloudEvents 1.0 envelope. The App stores no notice; the host-run
// src/publisher.cjs reads the views, builds the envelopes here and sends them through Messaging.
const c = require('./common.cjs');

const TYPE = 'org.pale.mail.notification.v1', PAYLOAD = 'urn:pale:email-payload:1', CHANNEL = 'channel.email';
const KINDS = {egift_received:{object_type:'egift', route_id:'gift_cards'}, offer_issued:{object_type:'offer', route_id:'offers'},
  order_cancelled:{object_type:'order', route_id:'order'}, order_unclaimed:{object_type:'order', route_id:'order'}};
// Mail keeps the CloudEvent id as the message thread_id, at most 100 characters.
const MAX_ID = 100;
const SIZES = {S:'Small', M:'Medium', L:'Large'};
const REASONS = {item_sold_out:'because an item sold out', equipment:'because of an equipment problem', staffing:'because of a staffing shortage',
  store_issue:'because of a problem at the store', other:'for another reason'};
const ORDER_ENTRIES = new Set(['cancelled', 'lines_cancelled', 'unclaimed']);

const when = t => c.clock(t) + ' on ' + c.longDate(t);
const between = (a, b) => (c.localDate(a) === c.localDate(b) ? c.clock(a) + ' and ' + when(b) : when(a) + ' and ' + when(b));
const count = (n, word) => n + ' ' + word + (n === 1 ? '' : 's');

// egift_received: the proposal's example text, word for word.
function egiftReceived(e) {
  const amount = c.usd(e.amount_cents);
  return {kind:'egift_received', object_id:e.egift_id, time:e.received_at, title:e.from.name + ' sent you a ' + amount + ' Mochadillo eGift',
    text:e.from.name + ' sent you a ' + amount + ' eGift on ' + c.longDate(e.received_at) + (e.message ? ': "' + e.message + '"' : '') +
      '.\n\nOpen Gift cards in Mochadillo to add it as a new card or onto one of yours.'};
}

// offer_issued: the title, its conditions and window, then the call to activate.
function offerIssued(o) {
  const uses = o.per_day_limit ? (o.per_day_limit === 1 ? 'one use' : count(o.per_day_limit, 'use')) + ' a day, ' + o.max_uses + ' in all'
    : o.max_uses === 1 ? 'one use' : 'up to ' + count(o.max_uses, 'use');
  const text = [o.title, o.description, (o.conditions.text ? 'Applies to ' + o.conditions.text + '. ' : '') + 'Valid from ' + when(o.starts_at) +
    ' until ' + when(o.expires_at) + '; ' + uses + '.', 'Activate it in Rewards before you check out.'].filter(Boolean).join('\n\n');
  return {kind:'offer_issued', object_id:o.offer_id, time:o.issued_at, title:'New Mochadillo offer: ' + o.title, text};
}

function pickup(o) {
  const t = o.timing;
  if (t.kind === 'scheduled') return 'for pickup between ' + between(t.window_start, t.window_end);
  if (t.kind === 'on_arrival') return 'for pickup on arrival' + (o.check_in_by ? ' (check-in by ' + when(o.check_in_by) + ')' : '');
  return 'for pickup as soon as ready' + (o.quoted_ready_at ? ' (ready about ' + when(o.quoted_ready_at) + ')' : '');
}
// The day the pickup sentence already names, so a closure ending that day needs no second date.
const pickupDay = (o, at) => c.localDate(o.timing.window_start || o.check_in_by || o.quoted_ready_at || at);
const until = (o, entry, t) => 'until ' + (c.localDate(t) === pickupDay(o, entry.at) ? c.clock(t) : when(t));
const lineText = l => (l.qty > 1 ? l.qty + ' x ' : '') + (SIZES[l.size] ? SIZES[l.size] + ' ' : '') + l.name +
  (l.for_name ? ' for ' + l.for_name : l.label ? ' (' + l.label + ')' : '');
// Refund and points of the cancellation entry; the card is the one the refund of that instant went to (a replacement card
// after a loss report).
function settlement(o, entry) {
  const d = entry.detail || {}, cents = d.refund_cents || 0, out = [];
  if (cents > 0) {
    const refund = o.refunds.filter(r => r.at === entry.at && r.cents + r.tax_cents === cents).pop();
    const to = !refund ? '' : refund.to.kind === 'gift_card' ? ' to your gift card ending ' + refund.to.last4 : ' to your card ending ' + refund.to.last4;
    out.push('Refund: ' + c.usd(cents) + to + '.');
  } else out.push('No refund is due: nothing was paid for the cancelled items.');
  const pts = [];
  if (d.points_returned) pts.push(count(d.points_returned, 'redeemed point') + ' returned to your balance');
  if (d.points_reversed) pts.push(count(d.points_reversed, 'earned point') + ' reversed');
  if (pts.length) out.push('Points: ' + pts.join('; ') + '.');
  return out.join('\n');
}

// order_cancelled: a store cancellation (whole order or named lines) or a check-in expiry, from the order's timeline entry
// for the event (DESIGN.md section 7; a partial store cancellation leaves order.cancellation null). The order is named by
// its store and pickup time; its ID stays in source_object and the deep link.
function orderCancelled(o, entry) {
  const d = entry.detail || {}, store = o.store.name, partial = entry.kind === 'lines_cancelled';
  let first;
  if (d.by === 'check_in_expired') {
    const placed = c.localDate(o.placed_at) === c.localDate(o.check_in_by) ? c.clock(o.placed_at) : when(o.placed_at);
    first = 'Your on-arrival order at ' + store + ', placed at ' + placed + ', was cancelled because nobody checked in by ' + when(o.check_in_by) + '.';
  } else {
    const why = d.reason === 'store_hours' ? (d.closure_until ? 'because the store is closed ' + until(o, entry, d.closure_until) : 'because its hours changed and the pickup time is now outside them')
      : REASONS[d.reason] || 'for another reason';
    if (partial) {
      const names = o.lines.filter(l => (d.line_ids || []).includes(l.line_id)).map(lineText);
      first = store + ' cancelled ' + names.join(', ') + ' from your order ' + pickup(o) + ', ' + why + '. The rest of the order goes ahead.';
    } else first = store + ' cancelled your order ' + pickup(o) + ', ' + why + '.';
  }
  return {kind:'order_cancelled', object_id:o.order_id, time:entry.at, title:(partial ? 'Part of your' : 'Your') + ' Mochadillo order at ' + store + ' was cancelled',
    text:first + '\n\n' + settlement(o, entry) + '\n\nOpen the order in Mochadillo for the details.'};
}

// order_unclaimed: ready and hold times, no refund.
function orderUnclaimed(o, entry) {
  const d = entry.detail || {}, ready = d.ready_at || o.ready_at, hold = d.hold_until || o.hold_until;
  return {kind:'order_unclaimed', object_id:o.order_id, time:entry.at, title:'Your Mochadillo order at ' + o.store.name + ' was not picked up',
    text:'Your order at ' + o.store.name + ' was ready at ' + (c.localDate(ready) === c.localDate(hold) ? c.clock(ready) : when(ready)) +
      ' and held until ' + when(hold) + '. Nobody picked it up, so it is now unclaimed.\n\nThere is no refund for an unclaimed order, and the points earned on it stay in your balance.'};
}

// The notice an order view shows for one event: its cancelled, lines_cancelled or unclaimed timeline entry, else none.
function forOrder(o, eventId) {
  const entry = o.timeline.find(e => e.event_id === eventId && ORDER_ENTRIES.has(e.kind));
  if (!entry) return null;
  return entry.kind === 'unclaimed' ? orderUnclaimed(o, entry) : orderCancelled(o, entry);
}

// Identity (Mail README, "Outbound message identity and reset"): the source epoch comes from the publisher's own read, so a
// Mochadillo-only reset gives a replayed event a new, distinct notice; within one epoch event_id + object name one notice.
function noticeId(epoch, eventId, objectId) {
  if (!Number.isSafeInteger(epoch) || epoch < 1) throw new Error('A notice ID needs the source epoch from the version of a Mochadillo read.');
  const id = c.APP + '-' + epoch + '-' + eventId + '-' + objectId;
  if (id.length > MAX_ID) throw new Error('Notice ID ' + id + ' is longer than the ' + MAX_ID + ' characters Mail keeps as a thread ID.');
  return id;
}
function envelope(notice, {account, person, epoch, eventId}) {
  const kind = KINDS[notice.kind];
  if (!kind) throw new Error('Unknown notice kind ' + notice.kind + '.');
  return {specversion:'1.0', id:noticeId(epoch, eventId, notice.object_id), source:'urn:pale:app:' + c.APP + ':account:' + encodeURIComponent(account), type:TYPE,
    datacontenttype:'application/json', dataschema:PAYLOAD, time:notice.time, subject:notice.object_id,
    data:{channel:CHANNEL, recipient:{kind:'person_ref', id:person},
      source_object:{app_id:c.APP, account_id:account, object_type:kind.object_type, object_id:notice.object_id},
      content:{title:notice.title, body:{format:'text/plain', text:notice.text}, asset_ids:[], deep_link:{app_id:c.APP, route_id:kind.route_id, object_id:notice.object_id}},
      extensions:[]}};
}

module.exports = {TYPE, PAYLOAD, CHANNEL, KINDS, egiftReceived, offerIssued, orderCancelled, orderUnclaimed, forOrder, noticeId, envelope};
