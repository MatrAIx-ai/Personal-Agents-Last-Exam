'use strict';
// Area: account (DESIGN.md section 5, account.get). Effective facts (points still unexpired, kitchen release, stored card
// expiry) come from the engines and the clock; nothing is stored.
const c = require('../common.cjs');
const OPEN = new Set(['placed', 'accepted', 'preparing', 'ready']);

function get(ctx, data) {
  const now = c.now(ctx), points = require('../engines/points.cjs'), cards = require('../engines/cards.cjs'), rules = require('../time-rules.cjs');
  const next = points.expiring(data, now)[0] || null;
  const open = data.orders.map(o => ({o, status:rules.orderStatus(o, now)})).filter(x => OPEN.has(x.status))
    .sort((a, b) => c.parse(b.o.placed_at) - c.parse(a.o.placed_at));
  return {account:{
    account_id:data.account_id,
    profile:{...data.profile},
    stored_card:{brand:data.stored_card.brand, last4:data.stored_card.last4, expires:data.stored_card.expires, card_state:cards.storedCardState(data, now)},
    points:{balance:points.balance(data, now).available, deficit:data.deficit, next_expiry:next && {expires_at:next.expires_at, points:next.points}},
    cart_line_count:data.cart.lines.length,
    open_orders:open.map(({o, status}) => ({order_id:o.order_id, order_status:status, store:c.storeRef(data, o.store_id), mode:o.mode, timing_kind:o.timing.kind,
      pickup_at:o.picked_up_at || o.timing.window_start || o.quoted_ready_at || null, total_cents:o.totals.total_cents})),
    pending_egifts:data.egifts.filter(e => e.status === 'pending').map(e => ({egift_id:e.egift_id, from:{...e.from}, amount_cents:e.amount_cents, message:e.message,
      received_at:e.received_at}))
  }};
}

module.exports = {tools:{'account.get':get}, events:{}};
