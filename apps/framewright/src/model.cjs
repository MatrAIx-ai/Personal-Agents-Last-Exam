'use strict';
// Seed validation and the data-relationship hooks Core calls. Reports facts about records; grants nothing.
const crypto = require('node:crypto');
const c = require('./common.cjs');
const prescriptions = require('./prescriptions.cjs');
const lenses = require('./lenses.cjs');
const {fail, parse} = c;
const NEEDS_RX = lenses.RX_NEEDS, LENSED = [...NEEDS_RX, 'non_prescription'];

function validateSeed(ctx, data) {
  c.references(ctx, data);
  const seen = new Map();
  const unique = (id, what) => {if (seen.has(id)) fail('invalid_seed', 'Duplicate ID ' + id + ' (' + what + ' and ' + seen.get(id) + ').'); seen.set(id, what);};
  for (const m of data.payment_methods) unique(m.payment_method_id, 'payment method');
  const a = data.account;
  let previous = -Infinity;
  for (const h of a.history) {
    const at = parse(h.at);
    if (!Number.isFinite(at) || at < previous || at > parse(a.updated_at)) fail('invalid_seed', 'Account: history is out of order.');
    previous = at;
  }
  const frames = new Map();
  for (const f of data.frames) {
    unique(f.frame_id, 'frame'); frames.set(f.frame_id, f);
    if ((f.rating === null) !== (f.review_count === 0)) fail('invalid_seed', 'Frame ' + f.frame_id + ': a rating needs reviews and reviews need a rating.');
    if ((f.material === null) !== (f.material_family === null)) fail('invalid_seed', 'Frame ' + f.frame_id + ': a stated material needs its filter value, and a frame with no stated material has neither.');
    if (f.material === null && f.material_note !== null) fail('invalid_seed', 'Frame ' + f.frame_id + ': a note needs a stated material.');
    if (f.rx_range.sphere_min > f.rx_range.sphere_max) fail('invalid_seed', 'Frame ' + f.frame_id + ': the prescription range is reversed.');
    // A list shows a frame by its first color, so the frame carries that color's size numbers and prices.
    const lead = f.colors[0];
    for (const k of ['lens_width_mm', 'bridge_mm', 'temple_mm', 'price_cents', 'list_price_cents']) if (f[k] !== lead[k]) fail('invalid_seed', 'Frame ' + f.frame_id + ': ' + k + ' is not that of its first color.');
    const colors = new Set();
    for (const x of f.colors) {
      if (colors.has(x.color_id)) fail('invalid_seed', 'Frame ' + f.frame_id + ' lists the color ' + x.color_id + ' twice.');
      colors.add(x.color_id);
      if (x.price_cents > x.list_price_cents) fail('invalid_seed', 'Frame ' + f.frame_id + ', color ' + x.color_id + ': the price is above the full price.');
      // A color without a stock state cannot be sold or refused: backordered carries its date, and only backordered does.
      if ((x.stock.state === 'backordered') !== (x.stock.available_on !== null)) fail('invalid_seed', 'Frame ' + f.frame_id + ', color ' + x.color_id + ': a backordered color carries its date, and only a backordered color does.');
    }
  }
  const pairs = new Set();
  for (const v of data.favorites) {
    unique(v.favorite_id, 'favorite');
    const f = frames.get(v.frame_id);
    if (!f) fail('invalid_seed', 'Favorite ' + v.favorite_id + ' names unknown frame ' + v.frame_id + '.');
    if (!f.colors.some(x => x.color_id === v.color_id)) fail('invalid_seed', 'Favorite ' + v.favorite_id + ' names a color ' + v.frame_id + ' is not made in.');
    const pair = v.frame_id + '\u0000' + v.color_id;
    if (pairs.has(pair)) fail('invalid_seed', 'Favorite ' + v.favorite_id + ' repeats a saved color.');
    pairs.add(pair);
  }
  // ---- wearers and prescriptions ----
  const wearers = new Set();
  for (const w of data.wearers) {unique(w.wearer_id, 'wearer'); wearers.add(w.wearer_id);}
  const rx = new Map();
  for (const r of data.prescriptions) {
    unique(r.prescription_id, 'prescription'); rx.set(r.prescription_id, r);
    const what = 'Prescription ' + r.prescription_id;
    if (!wearers.has(r.wearer_id)) fail('invalid_seed', what + ' names unknown wearer ' + r.wearer_id + '.');
    // A cylinder without an axis, an axis outside 1 to 180 and the other value rules, as the add operation applies them.
    try {prescriptions.checkEye('Right', r.right); prescriptions.checkEye('Left', r.left); prescriptions.checkPd(r.pd);} catch (e) {fail('invalid_seed', what + ': ' + e.message.replace(' Nothing was saved.', ''));}
    if (r.expires_on <= r.issued_on) fail('invalid_seed', what + ': the expiry date is not after the issue date.');
    if ((r.status === 'unverified') !== (r.verification === null)) fail('invalid_seed', what + ': a result is on file exactly when the prescription is no longer unverified.');
    if (r.verification && (r.status === 'mismatch') !== (r.verification.prescriber_values !== null)) fail('invalid_seed', what + ': a mismatch carries the prescriber\'s values, and only a mismatch does.');
    if (parse(r.updated_at) < parse(r.created_at)) fail('invalid_seed', what + ': updated before it was created.');
    // A document on file is its bytes: the stated size and SHA-256 are those of the bytes.
    const docs = new Set();
    for (const d of r.documents) {
      const bytes = Buffer.from(d.base64, 'base64');
      if (docs.has(d.document_id) || bytes.toString('base64') !== d.base64 || bytes.length !== d.size_bytes || crypto.createHash('sha256').update(bytes).digest('hex') !== d.sha256) fail('invalid_seed', what + ': document ' + d.document_id + ' does not match its bytes.');
      docs.add(d.document_id);
    }
  }
  // ---- the lens price list: every choice a customer can reach has exactly one price ----
  const P = data.lens_catalog.prices, count = (kind, need, type, option) => P.filter(p => p.kind === kind && p.option === option && (p.vision_need === null || p.vision_need === need) && (p.lens_type === null || p.lens_type === type)).length;
  for (const p of P) unique(p.price_id, 'lens price');
  const want = [];
  for (const need of LENSED) for (const type of Object.keys(lenses.TYPE)) {
    want.push(['lens_type', need, null, type]);
    if (NEEDS_RX.includes(need)) for (const t of Object.keys(lenses.THICKNESS)) want.push(['thickness', need, type, t]);
  }
  for (const v of Object.keys(lenses.LIGHT)) want.push(['light_treatment', null, null, v]);
  for (const v of Object.keys(lenses.ADDON)) want.push(['addon', null, null, v]);
  want.push(['protection_plan', null, null, 'plan']);
  for (const w of want) if (count(...w) !== 1) fail('invalid_seed', 'The lens price list needs exactly one price for ' + w.filter(Boolean).join(', ') + '; it has ' + count(...w) + '.');
  const steps = data.lens_catalog.thickness.map(t => t.thickness);
  if (new Set(steps).size !== steps.length || Object.keys(lenses.THICKNESS).some(t => !steps.includes(t))) fail('invalid_seed', 'The lens catalogue lists each thickness once.');
  // ---- promotions ----
  const codes = new Set();
  for (const p of data.promotions) {
    unique(p.promotion_id, 'promotion');
    if (p.code !== null) {if (codes.has(p.code.toUpperCase())) fail('invalid_seed', 'Two promotions share the code ' + p.code + '.'); codes.add(p.code.toUpperCase());}
  }
  // ---- the bag ----
  if (data.cart.promo_code !== null && !data.promotions.some(p => p.code === data.cart.promo_code)) fail('invalid_seed', 'The bag carries an unknown promotion code.');
  for (const l of data.cart.lines) {
    unique(l.line_id, 'bag line');
    const what = 'Bag line ' + l.line_id, f = frames.get(l.frame_id);
    if (!f || !f.colors.some(x => x.color_id === l.color_id)) fail('invalid_seed', what + ' names a frame or color the catalogue does not hold.');
    const L = l.lenses, need = L ? L.vision_need : null;
    if (l.prescription) {
      if ((l.prescription.kind === 'saved') !== (l.prescription.prescription_id !== null)) fail('invalid_seed', what + ': a saved prescription is named by its ID, and send-later names none.');
      if (l.prescription.kind === 'saved' && !rx.has(l.prescription.prescription_id)) fail('invalid_seed', what + ' names unknown prescription ' + l.prescription.prescription_id + '.');
      if (need !== null && !NEEDS_RX.includes(need)) fail('invalid_seed', what + ': ' + need + ' takes no prescription.');
    }
    if (L) {
      if (need === 'frame_only' && Object.entries(L).some(([k, v]) => k !== 'vision_need' && v !== null)) fail('invalid_seed', what + ': frame only takes no lens choices.');
      if (!NEEDS_RX.includes(need) && (L.thickness !== null || L.addon !== null)) fail('invalid_seed', what + ': ' + need + ' has no thickness or addon step.');
      if (L.light_treatment !== null && L.lens_type !== 'light_responsive') fail('invalid_seed', what + ': a light treatment goes with light-responsive lenses only.');
      if (L.lens_type === null && (L.thickness !== null || L.addon !== null)) fail('invalid_seed', what + ': a step is chosen before the lens type.');
    }
  }
  // ---- insurance: plans, their benefit schedules and the plans' member records ----
  const networks = new Map();
  for (const p of data.plans) {
    unique(p.plan_id, 'plan');
    const ids = p.networks.map(n => n.network_id);
    if (new Set(ids).size !== ids.length) fail('invalid_seed', 'Plan ' + p.plan_id + ' lists a network twice.');
    networks.set(p.plan_id, new Set(ids));
  }
  const known = (x, what) => {if (!networks.has(x.plan_id) || !networks.get(x.plan_id).has(x.network_id)) fail('invalid_seed', what + ' names a plan or network the store does not accept.');};
  const years = new Set();
  for (const s of data.benefit_schedules) {
    unique(s.schedule_id, 'benefit schedule'); known(s, 'Benefit schedule ' + s.schedule_id);
    const key = s.plan_id + '\u0000' + s.network_id + '\u0000' + s.plan_year;
    if (years.has(key)) fail('invalid_seed', 'Benefit schedule ' + s.schedule_id + ' repeats a plan, network and year.');
    years.add(key);
    if (new Set(s.option_copays.map(o => o.option)).size !== s.option_copays.length) fail('invalid_seed', 'Benefit schedule ' + s.schedule_id + ' lists an option twice.');
  }
  for (const m of data.members) {
    unique(m.member_id, 'plan member'); known(m, 'Plan member ' + m.member_id);
    if (m.coverage_end !== null && m.coverage_end < m.coverage_start) fail('invalid_seed', 'Plan member ' + m.member_id + ': coverage ends before it starts.');
  }
  if (data.insurance) {
    if (!networks.has(data.insurance.plan_id)) fail('invalid_seed', 'The eligibility result names an unknown plan.');
    if ((data.insurance.result === 'in_network') !== (data.insurance.benefit !== null)) fail('invalid_seed', 'An eligibility result carries a benefit exactly when it is in-network.');
  }
  for (const p of data.promotion_calendar) {unique(p.period_id, 'promotion period'); if (p.ends_on < p.starts_on) fail('invalid_seed', 'Promotion period ' + p.period_id + ' ends before it starts.');}
  for (const p of data.previews) {unique(p.preview_id, 'preview'); if (parse(p.expires_at) <= parse(p.created_at)) fail('invalid_seed', 'Preview ' + p.preview_id + ' expires before it was made.');}
  // ---- orders: every amount sums to the cent, and the status tells one story ----
  const removed = new Set(a.history.filter(h => h.action === 'prescription_removed').map(h => h.detail));
  const methods = new Set(data.payment_methods.map(m => m.payment_method_id)), orderIds = new Map(data.orders.map(o => [o.order_id, o]));
  const sums = (p, what) => {if (p.list_cents !== p.discount_cents + p.plan_paid_cents + p.price_cents) fail('invalid_seed', what + ': full price, discount, plan-paid and customer-paid do not sum to the cent.');};
  for (const o of data.orders) {
    unique(o.order_id, 'order');
    const what = 'Order ' + o.order_id;
    if (!methods.has(o.payment_method_id)) fail('invalid_seed', what + ' names an unknown payment method.');
    const lines = new Set();
    for (const l of o.lines) {
      if (lines.has(l.line_id)) fail('invalid_seed', what + ' lists the pair ' + l.line_id + ' twice.');
      lines.add(l.line_id);
      const f = frames.get(l.frame_id);
      if (!f || !f.colors.some(x => x.color_id === l.color_id)) fail('invalid_seed', what + ' is on a frame or color the catalogue does not hold.');
      if (l.prescription && l.prescription.kind === 'saved' && !rx.has(l.prescription.prescription_id) && !removed.has(l.prescription.prescription_id)) fail('invalid_seed', what + ' is on unknown prescription ' + l.prescription.prescription_id + '.');
      if (l.prescription && (l.prescription.kind === 'saved') !== (l.prescription.prescription_id !== null)) fail('invalid_seed', what + ': a saved prescription is named by its ID, and send-later names none.');
      sums(l.frame, what + ', frame of ' + l.line_id);
      if (l.lens) sums(l.lens, what + ', lenses of ' + l.line_id);
      const lens = l.lens || {list_cents:0, discount_cents:0, plan_paid_cents:0, price_cents:0};
      if (l.retail_cents !== l.frame.list_cents + lens.list_cents + l.protection_plan_cents || l.promotion_cents !== l.frame.discount_cents + lens.discount_cents || l.plan_paid_cents !== l.frame.plan_paid_cents + lens.plan_paid_cents
        || l.customer_paid_cents !== l.frame.price_cents + lens.price_cents + l.protection_plan_cents) fail('invalid_seed', what + ', pair ' + l.line_id + ': its amounts are not the sum of its parts.');
      if (l.retail_cents - l.promotion_cents - l.plan_paid_cents !== l.customer_paid_cents) fail('invalid_seed', what + ', pair ' + l.line_id + ': retail, promotion, plan-paid and customer-paid do not sum to the cent.');
    }
    for (const k of ['retail_cents', 'promotion_cents', 'plan_paid_cents', 'customer_paid_cents']) if (o[k] !== o.lines.reduce((n, l) => n + l[k], 0)) fail('invalid_seed', what + ': ' + k + ' is not the sum of its pairs.');
    const open = o.holds.filter(h => h.opened_at !== null && h.answered_at === null);
    for (const h of o.holds) {
      unique(h.hold_id, 'hold');
      if (!lines.has(h.line_id)) fail('invalid_seed', 'Hold ' + h.hold_id + ' names a pair its order does not have.');
      if ((h.answered_at !== null) !== (h.answer !== null) || (h.answer !== null && !h.answers.some(x => x.answer === h.answer)) || (h.answered_at !== null && h.opened_at === null)) fail('invalid_seed', 'Hold ' + h.hold_id + ': its answer does not fit its state.');
    }
    if (open.length > 1) fail('invalid_seed', what + ' has more than one open question.');
    if ((o.status === 'on_hold') !== (o.held_at !== null) || (o.status === 'on_hold' && (!open.length || !['placed', 'rx_verification'].includes(o.held_at)))) fail('invalid_seed', what + ': on hold means one open question and the step it was held at, placed or the prescription check.');
    if ((o.status === 'cancelled') !== (o.cancelled !== null)) fail('invalid_seed', what + ': a cancelled order carries its cancellation, and only a cancelled order does.');
    if (['shipped', 'delivered'].includes(o.status) !== (o.shipping !== null) || (o.status === 'delivered') !== (!!o.shipping && o.shipping.delivered_at !== null)) fail('invalid_seed', what + ': shipping details do not fit the status.');
    if (o.claim && !o.insurance) fail('invalid_seed', what + ' has a claim but no plan.');
    // An order that holds a part of a member's benefit: the member's record must show that part as used for that plan year.
    if (o.benefit_use) {
      const u = o.benefit_use, m = data.members.find(x => x.member_id === u.member_id), next = (u.plan_year + 1) + '-01-01';
      if (!o.insurance) fail('invalid_seed', what + ' uses a benefit but names no plan.');
      if (!m) fail('invalid_seed', what + ' uses the benefit of member ' + u.member_id + ', who is in no plan\'s records.');
      if ((u.frame_restore === null && u.lenses_restore === null) !== (u.released_at !== null)) fail('invalid_seed', what + ': released_at is set exactly when the order holds no part of the benefit.');
      for (const [part, field] of [['frame', 'frame_available_on'], ['lenses', 'lenses_available_on']])
        if (u[part + '_restore'] !== null && m[field] < next) fail('invalid_seed', what + ' holds the ' + part + ' benefit of ' + u.plan_year + ' for ' + u.member_id + ', but the plan\'s record says it is available on ' + m[field] + '.');
    }
    if (o.remake_of !== null && !orderIds.has(o.remake_of)) fail('invalid_seed', what + ' is a remake of an unknown order.');
    if (o.pricing && o.lines.some(l => !o.pricing.frames.some(f => f.frame_id === l.frame_id))) fail('invalid_seed', what + ': its prices do not cover its frames.');
    let last = -Infinity;
    for (const h of o.status_history) {const t = parse(h.at); if (t < last) fail('invalid_seed', what + ': status history is out of order.'); last = t;}
    if (o.status_history[o.status_history.length - 1].status !== o.status && !(o.status === 'on_hold')) fail('invalid_seed', what + ': the last entry of its status history is not its status.');
  }
  for (const r of data.returns) {
    unique(r.return_id, 'return');
    const what = 'Return ' + r.return_id, o = orderIds.get(r.order_id);
    if (!o || !o.lines.some(l => l.line_id === r.line_id)) fail('invalid_seed', what + ' names an order or pair that does not exist.');
    if (o.status !== 'delivered') fail('invalid_seed', what + ' is on an order that was not delivered.');
    if ((r.kind === 'remake') !== (r.prescription_id !== null)) fail('invalid_seed', what + ': a remake names its corrected prescription, and only a remake does.');
    if ((r.status === 'requested') !== (r.label === null)) fail('invalid_seed', what + ': a label is on file from the label step on.');
    if ((r.status === 'remade') !== (r.remake_order_id !== null) || (r.remake_order_id !== null && !orderIds.has(r.remake_order_id))) fail('invalid_seed', what + ': a remade return names its remake order.');
    if ((r.status === 'refunded' && r.kind !== 'refund') || (r.status === 'remade' && r.kind !== 'remake')) fail('invalid_seed', what + ': its last step does not fit its kind.');
  }
  for (const n of data.notices) unique('notice:' + n.notice_id, 'notice');
}

// Business records of this instance (dataset counts and asset ownership).
const records = data => [...data.frames, ...data.favorites, ...data.prescriptions, ...data.orders, ...data.returns];
const objects = data => [...data.frames.map(f => f.frame_id), ...data.favorites.map(v => v.favorite_id), ...data.prescriptions.map(r => r.prescription_id), ...data.orders.map(o => o.order_id), ...data.returns.map(r => r.return_id)];

module.exports = {validateSeed, records, objects, references:() => [], assetReferences:() => []};
