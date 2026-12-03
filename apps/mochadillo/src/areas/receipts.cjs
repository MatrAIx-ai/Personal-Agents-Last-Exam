'use strict';
// Area: receipts (DESIGN.md section 5 orders.receipt). The text is generated at read time from the stored order and the
// App data it names (store, menu names, offer title, card last four), never from the clock or editable card fields, so the
// same record always gives the same bytes. UTF-8 text/plain under 8 KB, as {filename, mime_type, base64, sha256}: the file
// shape files.put and mail.attachment.add accept (sha256 of the decoded bytes).
const crypto = require('node:crypto');
const c = require('../common.cjs');

const LIMIT = 8000, WIDTH = 46;
const MODES = {in_store:'In store', drive_thru:'Drive-thru', curbside:'Curbside'};
const BY = {customer:'by the customer', store:'by the store', check_in_expired:'after the check-in deadline'};
const SIZES = {S:'Small', M:'Medium', L:'Large'};
// The App's reason and issue codes in plain words.
const PLAIN = {customer_request:'cancelled by the customer', customer_change:'order changed', store_hours:'store hours changed', item_sold_out:'item sold out',
  equipment:'equipment problem', staffing:'staffing shortage', store_issue:'problem at the store', other:'other reason', check_in_expired:'no check-in by the deadline',
  report_missing:'reported missing', report_wrong_item:'reported as the wrong item', report_wrongly_made:'reported as made wrong', missing:'missing', wrong_item:'wrong item',
  wrongly_made:'made wrong'};
const row = (left, right) => left + ' '.repeat(Math.max(1, WIDTH - left.length - right.length)) + right;
const when = t => c.longDate(t) + ', ' + c.clock(t);
const words = s => PLAIN[s] || String(s).replace(/_/g, ' ');
// The reason after "Cancelled by ...", unless it only repeats who cancelled.
const why = k => (k.closure_until ? 'store closed until ' + when(k.closure_until) : k.reason === 'customer_request' || k.reason === 'check_in_expired' ? null : words(k.reason));
const because = k => (why(k) ? ' (' + why(k) + ')' : '');
const percent = bp => Math.floor(bp / 100) + '.' + String(bp % 100).padStart(2, '0') + '%';
const creditUntil = (data, id) => {const cr = c.find(data.credits, 'credit_id', id); return cr ? ' valid until ' + when(cr.expires_at) : '';};
const card = (data, to) => (to.kind === 'gift_card' ? 'gift card ending ' + c.giftCard(data, to.gift_card_id).last4 : 'stored card ending ' + (to.last4 || data.stored_card.last4));

function discountName(data, d) {
  if (d.kind === 'reward') return d.ref + '-point reward';
  if (d.kind === 'credit') return 'Replacement credit';
  if (d.kind === 'birthday') return 'Birthday reward';
  const offer = c.find(data.offers, 'offer_id', d.ref);
  return 'Offer: ' + (offer ? offer.title : d.ref);
}
function pickup(o) {
  const t = o.timing, k = o.check_in;
  if (t.kind === 'scheduled') return 'window ' + c.clock(t.window_start) + ' to ' + c.clock(t.window_end) + ', ' + c.longDate(t.window_start);
  if (t.kind === 'on_arrival') return 'on arrival' + (k ? ', checked in ' + when(k.at) + (k.spot !== null ? ' at spot ' + k.spot : '') : '');
  return 'ASAP';
}

// compact drops per-line details and lists refunds and reports as totals, which keeps any order under the limit.
function render(data, o, compact) {
  const st = c.store(data, o.store_id), a = st.address, t = o.totals, out = [];
  out.push('MOCHADILLO RECEIPT', 'Order ' + o.order_id, st.name, a.line1 + ', ' + a.city + ', ' + a.region + ' ' + a.postal, '');
  out.push('Placed: ' + when(o.placed_at), 'Pickup: ' + MODES[o.mode] + ', ' + pickup(o));
  if (o.picked_up_at) out.push('Picked up: ' + when(o.picked_up_at));
  if (o.status === 'unclaimed') out.push('Not picked up: ready ' + when(o.ready_at) + ', held until ' + c.clock(o.hold_until) + '; not refunded');
  if (o.cancellation) {
    const k = o.cancellation;
    out.push('Cancelled ' + BY[k.by] + ': ' + when(k.at) + because(k));
  }
  out.push('');
  o.lines.forEach((l, i) => {
    out.push(row((i + 1) + '. ' + c.itemName(data, l.item_id) + (SIZES[l.size] ? ', ' + SIZES[l.size] : '') + ', x' + l.qty, c.usd(l.price_cents)));
    if (compact) return;
    if (l.options.length) out.push('   + ' + c.optionLines(data, l.options).map(x => x.name + (x.qty > 1 ? ' x' + x.qty : '')).join(', '));
    if (l.removed.length) out.push('   - without ' + l.removed.map(id => (c.find(data.menu.ingredients, 'ingredient_id', id) || {name:id}).name).join(', '));
    const who = [l.label !== null ? 'Label: ' + l.label : null, l.for_name !== null && l.for_name !== l.label ? 'For: ' + l.for_name : null].filter(Boolean);
    if (who.length) out.push('   ' + who.join(', '));
    if (l.discount) out.push(row('   ' + discountName(data, l.discount), '-' + c.usd(l.discount.cents)));
    if (l.cancelled_qty > 0) out.push('   ' + l.cancelled_qty + ' of ' + l.qty + ' cancelled' + (l.cancellation ? ' ' + BY[l.cancellation.by] + because(l.cancellation) : ''));
    if (l.refunded_cents > 0) out.push(row('   Refunded', c.usd(l.refunded_cents)));
  });
  out.push('', row('Subtotal', c.usd(t.subtotal_cents)));
  if (t.discount_cents > 0) out.push(row('Discounts', '-' + c.usd(t.discount_cents)));
  out.push(row('Tax ' + percent(o.tax_bp), c.usd(t.tax_cents)), row('Total', c.usd(t.total_cents)), 'Paid with ' + card(data, o.tender), '');
  const redeemed = o.points.redeemed.reduce((s, p) => s + p[1], 0);
  out.push('Points earned: ' + o.points.earned + (o.points.bonus ? ' + ' + o.points.bonus + ' bonus' : ''));
  if (redeemed) out.push('Points redeemed: ' + redeemed);
  if (o.points.reversed) out.push('Points reversed: ' + o.points.reversed);
  if (compact && o.refunds.length) out.push(row('Refunds (' + o.refunds.length + ')', c.usd(o.refunds.reduce((s, r) => s + r.cents + r.tax_cents, 0))));
  if (!compact) {
    for (const r of o.refunds) out.push(row('Refund ' + when(r.at), c.usd(r.cents + r.tax_cents)), '   to ' + card(data, r.to) + ' (' + words(r.reason) + ')');
  }
  for (const r of compact ? [] : o.reports) {
    out.push('Report on line ' + (o.lines.findIndex(l => l.line_id === r.line_id) + 1) + ', ' + when(r.at) + ': ' + words(r.issue) + ', ' +
      (r.resolution === 'refund' ? 'refund ' + c.usd(r.refund_cents) : 'replacement credit' + creditUntil(data, r.credit_id)));
  }
  if (compact && o.reports.length) out.push('Reports: ' + o.reports.length);
  out.push('', 'Thank you for ordering with Mochadillo.');
  return out.join('\n') + '\n';
}

function receipt(ctx, data, args) {
  const o = c.order(data, args.id);
  let text = render(data, o, false);
  if (Buffer.byteLength(text, 'utf8') > LIMIT) text = render(data, o, true);
  const bytes = Buffer.from(text, 'utf8');
  return {order_id:o.order_id, file:{filename:'mochadillo-receipt-' + o.order_id + '.txt', mime_type:'text/plain', base64:bytes.toString('base64'),
    sha256:crypto.createHash('sha256').update(bytes).digest('hex')}, text};
}

module.exports = {tools:{'orders.receipt':receipt}, events:{}};
