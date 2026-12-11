'use strict';
// One order end to end through the App's handlers: the cart (cart.add_from / add_line / update_line), checkout.preview,
// orders.place with the quote token, then the store's events and Maren's follow-ups for the planned outcome (picked up,
// cancelled by her or the store, a store line cancellation, unclaimed, check-in expired, a report, a change).
const c = require('../../src/common.cjs');
const {MIN, HOUR} = require('./engine.cjs');

const MODES_ON_ARRIVAL = new Set(['in_store', 'drive_thru', 'curbside']);

function createOrders(ctx) {
  const {E, data, points, rng, stats} = ctx;
  const storeOf = id => data.stores.find(s => s.store_id === id);
  const itemOf = id => data.menu.items.find(i => i.item_id === id);
  const placed = new Map();

  function lineArgs(l) {
    return {item_id:l.item_id, size:l.size, options:l.options.map(x => ({option_id:x.option_id, qty:x.qty})), removed:l.removed.slice(), qty:l.qty, label:l.label,
      for_name:l.for_name, person_ref:l.person_ref};
  }
  // spec: {key, at, store, mode, timing:{kind, window?}, from?, patches?, lines?, tender:'auto'|'stored'|'gift'|card ID, giftShare, rewards:'auto'|'none'|'max'|'forbid',
  //   offers:'auto'|'none'|'line_only', credits:'auto'|'none', birthday:index|null, outcome:{...}, buildMin}
  function order(spec) {
    const t0 = spec.at - (spec.buildMin || 2) * MIN;
    E.push(t0, 'build ' + spec.key, t => build(spec, t));
    stats.planned_orders++;
    return spec;
  }
  function build(spec, t) {
    if (data.cart.lines.length) throw new Error('The cart is not empty when ' + spec.key + ' starts: ' + data.cart.lines.map(l => l.line_id).join(', '));
    let s = 0;
    const next = () => t + (s++) * 15e3;
    if (spec.from) {
      const from = spec.resolveFrom ? ctx.meta.saved[spec.from] : spec.from;
      if (!from) throw new Error('Order ' + spec.key + ' needs saved order ' + spec.from + ', which does not exist yet');
      const r = E.tool('cart.add_from', {id:from}, next());
      spec.skipped = r.skipped;
    }
    for (const p of spec.patches || []) {
      const l = data.cart.lines[p.index];
      if (l) E.tool('cart.update_line', {id:l.line_id, patch:p.patch}, next());
    }
    for (const l of typeof spec.linesAt === 'function' ? spec.linesAt(t) : spec.lines || []) E.tool('cart.add_line', lineArgs(l), next());
    E.push(spec.at, 'place ' + spec.key, tt => place(spec, tt));
  }

  function previewArgs(spec, extra) {
    const timing = spec.timing.kind === 'scheduled' ? {kind:'scheduled', window_start:c.iso(spec.timing.window)} : {kind:spec.timing.kind};
    return {store_id:spec.store, mode:spec.mode, timing, ...extra};
  }
  function place(spec, t) {
    const base = previewArgs(spec, {tender:{kind:'stored_card'}});
    const q0 = E.read('checkout.preview', base, t);
    const blocking = q0.issues.filter(i => !['card_expired', 'payment_declined'].includes(i.code));
    if (blocking.length) throw new Error('Order ' + spec.key + ' cannot be placed: ' + JSON.stringify(blocking));
    const lines = q0.quote.lines.map((l, i) => ({...l, category:itemOf(l.item_id).category, cart:data.cart.lines[i]}));
    const discounts = {};
    if (spec.birthday !== undefined && spec.birthday !== null) discounts.birthday = {line_id:lines[spec.birthday].line_id};
    const taken = new Set(discounts.birthday ? [discounts.birthday.line_id] : []);
    const credits = spec.credits === 'none' ? [] : points.creditsFor(lines.filter(l => !taken.has(l.line_id)), t);
    for (const x of credits) taken.add(x.line_id);
    if (credits.length) discounts.credits = credits;
    const rewards = points.rewardsFor(spec, lines.filter(l => !taken.has(l.line_id)), t);
    for (const x of rewards) taken.add(x.line_id);
    if (rewards.length) discounts.rewards = rewards;
    const offer = spec.offers === 'none' ? null : points.offerFor(spec, lines, [...taken], t);
    if (offer) discounts.offers = [offer];
    let q1 = E.read('checkout.preview', {...base, ...discounts}, t);
    if (!q1.ok) throw new Error('Order ' + spec.key + ' discounts refused: ' + JSON.stringify(q1.issues) + ' with ' + JSON.stringify(discounts));
    const total = q1.quote.totals.total_cents;
    const tender = chooseTender(spec, total, t);
    const args = {...base, ...discounts, tender};
    const q2 = tender.kind === 'stored_card' ? q1 : E.read('checkout.preview', args, t);
    if (!q2.ok) throw new Error('Order ' + spec.key + ' tender refused: ' + JSON.stringify(q2.issues));
    const r = E.tool('orders.place', {...args, quote_token:q2.quote_token}, t);
    const o = data.orders.find(x => x.order_id === r.order.order_id);
    spec.order_id = o.order_id;
    placed.set(spec.key, o.order_id);
    stats.orders++;
    stats.lines += o.lines.length;
    if (o.lines.filter(l => l.label !== null).length >= 3) stats.office_runs++;
    if (spec.after) spec.after(o, t);
    followUps(spec, o, t);
  }
  function chooseTender(spec, total, t) {
    if (spec.tender === 'stored') return {kind:'stored_card'};
    const id = spec.tender && spec.tender.startsWith('gc-') ? spec.tender : ctx.cards.personal(t);
    const card = id && data.gift_cards.find(g => g.gift_card_id === id);
    const r = rng('tender|' + spec.key);
    const want = spec.tender === 'gift' || (spec.tender && spec.tender.startsWith('gc-')) || r.chance(spec.giftShare === undefined ? 0.6 : spec.giftShare);
    if (want && card && card.status === 'active' && card.balance_cents >= total) return {kind:'gift_card', gift_card_id:card.gift_card_id};
    if (spec.tender && spec.tender.startsWith('gc-') && spec.strictTender) throw new Error('Order ' + spec.key + ' needs ' + spec.tender + ' with ' + total + ' cents');
    return {kind:'stored_card'};
  }

  // ---- follow-ups ----------------------------------------------------------------------------------------------------
  const evt = (t, label, op, payload) => E.push(t, label, at => E.event(op, payload, at));
  function readyPickup(o, readyAt, pickAt, key, extra = {}) {
    evt(readyAt, 'ready ' + key, 'order.progress', {order_id:o.order_id, kind:'ready'});
    if (pickAt !== null) evt(pickAt, 'picked ' + key, 'order.progress', {order_id:o.order_id, kind:'picked_up'});
  }
  function followUps(spec, o, t) {
    const r = rng('follow|' + spec.key), st = storeOf(o.store_id), out = spec.outcome || {kind:'picked_up'}, kind = o.timing.kind;
    const lead = st.lead_min * MIN;
    if (out.kind === 'customer_cancel') {
      const at = out.at || (kind === 'scheduled' ? Math.min(t + r.int(5, 40) * MIN, c.parse(o.release_at) - 5 * MIN) : t + r.int(1, 3) * MIN);
      E.push(at, 'cancel ' + spec.key, tt => E.tool('orders.cancel', {id:o.order_id}, tt));
      stats.outcomes.customer_cancel++;
      return;
    }
    if (out.kind === 'store_cancel') {
      evt(out.at || t + r.int(2, 6) * MIN, 'store-cancel ' + spec.key, 'order.cancelled_by_store', {order_id:o.order_id, reason:out.reason});
      stats.outcomes.store_cancel++;
      return;
    }
    if (out.kind === 'closure') { stats.outcomes.closure_planned++; return; }
    if (out.kind === 'check_in_expired') {
      evt(c.parse(o.check_in_by) + r.int(1, 25) * MIN, 'expire ' + spec.key, 'order.timeout', {order_id:o.order_id, kind:'check_in_expired'});
      stats.outcomes.check_in_expired++;
      return;
    }
    let readyAt, cursor = t;
    if (kind === 'on_arrival') {
      const arrive = out.arriveAt || t + r.int(8, 30) * MIN;
      const mode = out.checkInMode || o.mode;
      const args = {id:o.order_id, mode};
      if (mode === 'curbside') args.spot = r.int(1, st.curbside_spots);
      E.push(arrive, 'check-in ' + spec.key, tt => E.event('user.acted', {operation:'mochadillo.orders.check_in', args}, tt));
      readyAt = arrive + lead + r.int(-1, 3) * MIN;
      cursor = arrive;
    } else if (kind === 'scheduled') {
      const ws = c.parse(o.timing.window_start);
      if (out.kind === 'change') scheduleChange(spec, o, t, r, out);
      const windowStart = out.kind === 'change' && out.moveTo ? out.moveTo : ws;
      readyAt = windowStart + r.int(-4, 1) * MIN;
      if (readyAt <= windowStart - st.lead_min * MIN + MIN) readyAt = windowStart - st.lead_min * MIN + 2 * MIN;
      if (c.parse(o.release_at) - t < 2 * HOUR && r.chance(0.25)) evt(t + r.int(1, 4) * MIN, 'accept ' + spec.key, 'order.progress', {order_id:o.order_id, kind:'accepted'});
    } else {
      if (r.chance(0.4)) evt(t + r.int(1, 2) * MIN, 'accept ' + spec.key, 'order.progress', {order_id:o.order_id, kind:'accepted'});
      if (r.chance(0.12)) evt(t + 3 * MIN, 'prep ' + spec.key, 'order.progress', {order_id:o.order_id, kind:'preparing'});
      readyAt = t + lead + r.int(-2, 4) * MIN;
      if (readyAt < t + 4 * MIN) readyAt = t + 4 * MIN;
      if (r.chance(0.06)) {
        const delayed = readyAt + r.int(4, 9) * MIN;
        evt(t + 4 * MIN + 30e3, 'delay ' + spec.key, 'order.progress', {order_id:o.order_id, kind:'delayed', quoted_ready_at:c.iso(delayed)});
        readyAt = delayed;
      }
    }
    if (out.kind === 'store_lines') {
      const ln = o.lines[out.line === undefined ? o.lines.length - 1 : out.line], ref = out.ref || ln.item_id, at = cursor + r.int(2, 4) * MIN;
      const avail = ref.startsWith('itm-') ? {item_id:ref} : {option_id:ref};
      evt(at, 'sold-out ' + spec.key, 'store.availability_changed', {store_id:o.store_id, ...avail, available:false});
      evt(at + 30e3, 'line-cancel ' + spec.key, 'order.cancelled_by_store', {order_id:o.order_id, line_ids:[ln.line_id], reason:'item_sold_out'});
      evt(at + r.int(90, 300) * MIN, 'back ' + spec.key, 'store.availability_changed', {store_id:o.store_id, ...avail, available:true});
      stats.outcomes.store_lines++;
    }
    if (out.kind === 'unclaimed') {
      evt(readyAt, 'ready ' + spec.key, 'order.progress', {order_id:o.order_id, kind:'ready'});
      evt(readyAt + st.hold_min * MIN + r.int(2, 40) * MIN, 'unclaimed ' + spec.key, 'order.timeout', {order_id:o.order_id, kind:'unclaimed'});
      stats.outcomes.unclaimed++;
      return;
    }
    if (spec.exact) readyAt = c.atLocal(c.localDate(t), spec.exact.ready);
    const pickAt = spec.exact ? c.atLocal(c.localDate(t), spec.exact.picked) : readyAt + r.int(1, kind === 'scheduled' ? 6 : 8) * MIN;
    if (kind !== 'on_arrival' && o.mode === 'curbside' && r.chance(0.8)) {
      const arrive = readyAt - r.int(0, 2) * MIN;
      const args = {id:o.order_id, mode:'curbside', spot:r.int(1, st.curbside_spots)};
      E.push(Math.max(arrive, t + 60e3), 'curb ' + spec.key, tt => E.event('user.acted', {operation:'mochadillo.orders.check_in', args}, tt));
    }
    readyPickup(o, readyAt, pickAt, spec.key);
    if (out.kind === 'report') {
      const at = out.reportAt || pickAt + r.int(25, 600) * MIN;
      E.push(at, 'report ' + spec.key, tt => report(spec, o, out, tt));
    }
  }
  function scheduleChange(spec, o, t, r, out) {
    const at = Math.min(t + r.int(10, 60) * MIN, c.parse(o.release_at) - 10 * MIN);
    const patch = {};
    if (out.moveTo) patch.window_start = c.iso(out.moveTo);
    if (out.removeLine !== undefined) patch.lines = [{line_id:o.lines[out.removeLine].line_id, remove:true}];
    if (out.mode) patch.mode = out.mode;
    E.push(at, 'change ' + spec.key, tt => E.tool('orders.change', {id:o.order_id, patch}, tt));
    stats.outcomes.change++;
  }
  function report(spec, o, out, t) {
    const open = l => l.cancelled_qty < l.qty;
    const ln = out.line !== undefined ? o.lines[out.line]
      : o.lines.find(l => open(l) && (out.resolution === 'credit' || !l.discount || l.discount.kind === 'offer')) || o.lines[0];
    if (out.resolution === 'refund' && ln.discount && ln.discount.kind !== 'offer') throw new Error('Report on ' + o.order_id + ': line ' + ln.line_id + ' was paid by a ' + ln.discount.kind);
    const rid = c.peekId(data, 'rpt');
    const note = ctx.text('report:' + rid + ':note', {record_id:rid, field:'note', kind:'report_note', words:[15, 32], max_chars:400,
      about:'What Maren wrote when she reported this line of the order.', facts:{issue:out.issue, item:itemOf(ln.item_id).name, size:ln.size,
        options:ln.options.map(x => data.menu.options.find(op => op.option_id === x.option_id).name), for:ln.for_name || ln.label || 'Maren', resolution:out.resolution}},
    rr => ctx.reportNote(rr, out.issue, itemOf(ln.item_id).name, ln));
    E.tool('orders.report_issue', {id:o.order_id, line_id:ln.line_id, issue:out.issue, resolution:out.resolution, note}, t);
    stats.outcomes['report_' + out.resolution]++;
  }
  return {order, placed, lineArgs};
}

module.exports = {createOrders, MODES_ON_ARRIVAL};
