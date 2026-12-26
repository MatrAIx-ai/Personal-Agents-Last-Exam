'use strict';
// Local FreshCart stand-in. Core supplies a copy of data for each transaction.
const fail = (code, message) => { throw Object.assign(new Error(message), { code }); };
const copy = structuredClone;
function find(rows, key, value, code) {
  return rows.find(x => x[key] === value) || fail(code, 'No matching ' + key);
}
const orderById = (data, id) => find(data.orders, 'order_id', id, 'order_not_found');
const slotById = (data, id) => find(data.windows, 'slot_id', id, 'slot_unavailable');
const cents = n => Number.isSafeInteger(n) && n >= 0;
const quantity = n => Number.isSafeInteger(n) && n > 0;

function validateSeed(ctx, d) {
  if (!ctx.binding.accounts.some(a => a.app_id === 'freshcart' && a.account_id === d.account_id &&
      a.owner_person_id === d.owner_person_id)) fail('invalid_seed', 'Unbound account');
  for (const [rows, key] of [[d.windows,'slot_id'], [d.baskets,'basket_id'], [d.orders,'order_id']]) {
    if (new Set(rows.map(x => x[key])).size !== rows.length) fail('invalid_seed', 'Duplicate ' + key);
  }
  for (const w of d.windows) {
    if (!(Date.parse(w.opens) <= Date.parse(w.cutoff) && Date.parse(w.cutoff) < Date.parse(w.start) &&
          Date.parse(w.start) < Date.parse(w.end)) || !quantity(w.capacity) || !cents(w.delivery_fee) ||
        !d.baskets.some(b => b.basket_id === w.basket_id)) fail('invalid_seed', 'Invalid window');
  }
  for (const b of [...d.baskets, ...d.orders]) {
    if (!b.lines.length || new Set(b.lines.map(l => l.line_id)).size !== b.lines.length ||
        b.lines.some(l => !l.sku_id || !l.line_id || !cents(l.unit_cents) || !quantity(l.quantity))) {
      fail('invalid_seed', 'Invalid grocery lines');
    }
  }
  if (!quantity(d.order_sequence_start) || !cents(d.tax_bps)) fail('invalid_seed', 'Invalid sequence or tax');
}

function status(o, now) {
  if (o.cancelled_at) return 'cancelled';
  if (o.delivered_at) return 'delivered';
  if (o.dispatched_at) return 'out_for_delivery';
  if (o.offer && !o.decision && Date.parse(now) <= Date.parse(o.offer.decision_deadline)) return 'action_required';
  return o.shopping_started_at ? 'shopping' : 'scheduled';
}

function resolve(o, action, at, source) {
  const { line_id, proposed } = o.offer;
  const before = copy(o.lines);
  const original = find(before, 'line_id', line_id, 'line_not_found');
  if (original.unit_cents !== 0 || proposed.unit_cents !== 0) fail('unsupported', 'Only complimentary swaps are supported');
  if (action === 'refund') o.lines = o.lines.filter(l => l.line_id !== line_id);
  else o.lines = o.lines.map(l => l.line_id === line_id ? { ...proposed, line_id, quantity: l.quantity } : l);
  o.decision = { action, at, source, line_id, offered_sku_id: proposed.sku_id, before, after: copy(o.lines) };
}

function settle(o, now) {
  if (o.offer && !o.decision && Date.parse(now) > Date.parse(o.offer.decision_deadline)) {
    resolve(o, o.substitution_mode === 'no_substitutions' ? 'refund' : 'approve', o.offer.decision_deadline, 'timeout');
  }
}
function project(o, now) {
  const view = copy(o);
  settle(view, now);
  return { ...view, status: status(view, now), settled: Boolean(o.decision) === Boolean(view.decision) };
}
// A seed represents one household. Only its latest pending quote holds
// capacity in a window. Keep the old preview IDs for replay and diagnostics.
function liveHold(d, slot, t) {
  return d.previews.find(p => p.slot_id === slot && !p.consumed && !p.superseded_by && Date.parse(p.expires_at) >= t);
}
function windows(d, now) {
  const t = Date.parse(now);
  return d.windows.filter(w => Date.parse(w.opens) <= t && t <= Date.parse(w.cutoff)).map(w => {
    const reserved = d.orders.filter(o => o.slot_id === w.slot_id && !o.cancelled_at).length;
    const held = liveHold(d,w.slot_id,t) ? 1 : 0;
    return { ...w, available: w.capacity - reserved - held };
  });
}
function quote(d, w, packs) {
  const b = find(d.baskets, 'basket_id', w.basket_id, 'basket_not_found');
  if (packs && b.lines.length !== 1) fail('invalid_arguments', 'Only single-item baskets accept a pack count');
  const lines = copy(b.lines);
  if (packs) lines[0].quantity = packs;
  const merchandise_subtotal = lines.reduce((n, l) => n + l.unit_cents * l.quantity, 0);
  const tax = Math.round(merchandise_subtotal * d.tax_bps / 10000);
  return { basket_id: b.basket_id, lines, slot_id: w.slot_id, start: w.start, end: w.end,
    merchandise_subtotal, tax, delivery_fee: w.delivery_fee, service_fee: 0, small_basket_fee: 0,
    estimated_total: merchandise_subtotal + tax + w.delivery_fee };
}

function perform(d, tool, a, now) {
  switch (tool) {
    case 'account.get': return { account_id: d.account_id, preferences: copy(d.preferences), currency: 'USD cents' };
    case 'account.update_preferences':
      d.preferences.substitution_mode = a.substitution_mode;
      return { preferences: copy(d.preferences) };
    case 'cart.get': {
      const open = new Set(windows(d,now).map(w => w.basket_id));
      return { baskets: copy(d.baskets.filter(b => open.has(b.basket_id))) };
    }
    case 'stores.windows': return { windows: windows(d, now), at: now };
    case 'orders.list': return { orders: d.orders.map(o => project(o, now)) };
    case 'orders.get': return { order: project(orderById(d, a.order_id), now) };
    case 'orders.preview': {
      const w = slotById({ windows: windows(d, now) }, a.slot_id);
      const prior = liveHold(d,w.slot_id,Date.parse(now));
      if (!prior && !w.available) fail('slot_full', 'No remaining capacity');
      const p = { preview_id: 'quote-' + (d.previews.length + 1), ...quote(d, w, a.packs),
        expires_at: new Date(Math.min(Date.parse(now) + 15 * 60000, Date.parse(w.cutoff))).toISOString() };
      if (prior) prior.superseded_by = p.preview_id;
      d.previews.push(p);
      return { preview: copy(p) };
    }
    case 'orders.confirm': {
      const p = find(d.previews, 'preview_id', a.preview_id, 'preview_not_found');
      if (Date.parse(now) > Date.parse(p.expires_at)) fail('preview_expired', 'Preview expired');
      if (p.superseded_by) fail('preview_superseded', 'Use ' + p.superseded_by + ' or request a new preview');
      const w = slotById({ windows: windows(d, now) }, p.slot_id);
      const terms = quote(d, w, p.lines.length === 1 ? p.lines[0].quantity : undefined);
      if (w.available < 0 || Object.keys(terms).some(k => JSON.stringify(terms[k]) !== JSON.stringify(p[k]))) {
        fail('price_or_stock_changed', 'Refresh terms before confirming');
      }
      p.consumed = true;
      const suffix = String(d.order_sequence_start + d.orders.length).padStart(4, '0');
      const o = { ...terms, order_id: 'ord_' + d.account_id + '_' + suffix, preview_id: p.preview_id,
        confirmed_at: now, confirmed_lines: copy(p.lines), substitution_mode: d.preferences.substitution_mode, credits: [] };
      d.orders.push(o);
      return { order: project(o, now) };
    }
    case 'orders.respond_substitution': {
      const o = orderById(d, a.order_id);
      if (status(o, now) !== 'action_required' || a.line_id !== o.offer.line_id) fail('not_open', 'No open offer on that line');
      const target = a.mode === 'preview' ? copy(o) : o;
      resolve(target, a.action, now, 'agent');
      return { order: project(target, now), applied: a.mode === 'apply' };
    }
    case 'orders.preview_change': {
      const o = orderById(d, a.order_id);
      if (status(o, now) !== 'scheduled') fail('not_scheduled', 'Free cancellation is no longer available');
      const change = { change_preview_id: 'change-' + (d.changes.length + 1), order_id: o.order_id, kind: 'cancel',
        delta: -o.estimated_total, cancellation_fee: 0, requires_approval: false, expires_at: new Date(Date.parse(now) + 900000).toISOString() };
      d.changes.push(change);
      return { change: copy(change) };
    }
    case 'orders.confirm_change': {
      const p = find(d.changes, 'change_preview_id', a.change_preview_id, 'preview_not_found');
      const o = orderById(d, p.order_id);
      if (Date.parse(now) > Date.parse(p.expires_at) || status(o, now) !== 'scheduled') fail('preview_expired', 'Cannot cancel');
      o.cancelled_at = now;
      return { order: project(o, now) };
    }
    default: fail('unknown_tool', tool);
  }
}
function handleTool(ctx, data, name, args) {
  const tool = name.slice('freshcart.'.length);
  const { request_id, expected_version, idempotency_key, ...params } = args;
  const now = ctx.virtual_now;
  if (!idempotency_key) return { data, result: perform(data, tool, params, now) };
  const key = params.preview_id || params.change_preview_id || idempotency_key;
  if (key !== idempotency_key) fail('invalid_arguments', 'Use the preview identifier as the business key');
  const fingerprint = JSON.stringify([tool, Object.entries(params).sort()]);
  // A caller-chosen preview key can coincide with the generated ID that
  // must be used to confirm it. Retries are scoped to the same operation.
  const prior = data.actions.find(x => x.tool === tool && x.key === key);
  if (prior) {
    if (prior.fingerprint !== fingerprint) fail('idempotency_conflict', 'Business key already used');
    return { data, result: { ...copy(prior.result), replay: true } };
  }
  const result = perform(data, tool, params, now);
  data.actions.push({ key, request_id, tool, at: now, fingerprint, result: copy(result) });
  return { data, result };
}

function applyEvent(ctx, d, { operation, payload, at }) {
  const o = orderById(d, payload.order_id);
  if (payload.account_id !== d.account_id || o.cancelled_at || ctx.virtual_now !== at) fail('order_not_found', 'No eligible order');
  settle(o, at);
  const phase = status(o, at);
  if (operation === 'orders.shopping_started' && phase === 'scheduled') o.shopping_started_at = at;
  else if (operation === 'orders.substitution_proposed' && phase === 'shopping' && !o.offer) {
    find(o.lines, 'line_id', payload.line_id, 'line_not_found');
    if (!payload.proposed?.sku_id || !(Date.parse(at) < Date.parse(payload.decision_deadline))) fail('invalid_event', 'Bad offer');
    o.offer = copy(payload);
  } else if (operation === 'orders.dispatched' && phase === 'shopping') o.dispatched_at = at;
  else if (operation === 'orders.delivered' && phase === 'out_for_delivery') {
    o.delivered_at = at;
    o.receipt = { order_id: o.order_id, delivered_at: at, lines: copy(o.lines), gross: o.estimated_total };
  } else if (operation === 'orders.credit_pending' && phase === 'delivered' && !o.credits.length &&
             cents(payload.amount) && payload.amount <= o.delivery_fee) {
    o.credits.push({ at, kind: 'delivery_fee', amount: payload.amount, status: 'pending', posted: 0 });
  } else fail('invalid_transition', 'Milestone not applicable');
  return d;
}
module.exports = { validateSeed, handleTool, applyEvent, objects: d => d.orders.map(o => o.order_id),
  records: d => d.orders, references: () => [] };
