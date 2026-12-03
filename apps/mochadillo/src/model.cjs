'use strict';
// validateSeed (DESIGN.md section 3) and the record hooks Core calls. Core re-runs validateSeed at the stored clock on
// every request, so each rule must hold at any clock after the last commit: apart from rule 7 (activity instants not after
// the clock) nothing is compared with ctx.virtual_now, and transitions that are due but not yet stored are accepted.
// One pass per collection with maps, so the check stays linear in the seed size.
const c = require('./common.cjs');
const {zone} = c;

const bad = message => c.fail('invalid_seed', message);
const ms = value => Date.parse(value);
const SEQUENCED = /^([a-z]+)-([0-9]+)$/;
const ADJUSTMENT = /^adj-[0-9]{4,}$/;
const BIRTHDAY_REF = /^birthday-[0-9]{4}$/;
const OPEN_STATUSES = new Set(['placed', 'accepted', 'preparing']);
const CAPPED_TXNS = new Set(['reload', 'auto_reload', 'transfer_in', 'egift']);
const OFFER_VALUE = {amount_off:'amount_cents', percent_off:'percent', fixed_price:'price_cents', bonus_points:'points'};

// Account record lists (dataset counts, duplicate-record check, loaded count), fixed here once.
const RECORD_LISTS = [['orders', 'order_id'], ['credits', 'credit_id'], ['lots', 'lot_id'], ['ledger', 'entry_id'], ['offers', 'offer_id'],
  ['gift_cards', 'gift_card_id'], ['card_txns', 'txn_id'], ['egifts', 'egift_id'], ['purchases', 'purchase_id'], ['saved', 'saved_id']];
const records = data => RECORD_LISTS.flatMap(([list]) => data[list]);
const objects = data => RECORD_LISTS.flatMap(([list, key]) => data[list].map(r => r[key]));

// Rule 1: one global ID space for every record, nested ones included; returns kind maps for the other rules.
function index(data) {
  const all = new Map();
  const add = (id, kind) => {
    if (all.has(id)) bad('Duplicate ID ' + id + ' (' + all.get(id) + ' and ' + kind + ').');
    all.set(id, kind);
  };
  const map = (list, key, kind) => {
    const m = new Map();
    for (const r of list) {add(r[key], kind); m.set(r[key], r);}
    return m;
  };
  const ix = {all};
  ix.stores = map(data.stores, 'store_id', 'store');
  ix.calendar = map(data.calendar, 'entry_id', 'calendar entry');
  ix.closures = map(data.closures, 'closure_id', 'closure');
  ix.items = map(data.menu.items, 'item_id', 'menu item');
  ix.options = map(data.menu.options, 'option_id', 'option');
  ix.ingredients = map(data.menu.ingredients, 'ingredient_id', 'ingredient');
  ix.seasons = map(data.menu.seasons, 'season_id', 'season');
  ix.priceLists = map(data.menu.price_lists, 'price_list_id', 'price list');
  ix.changes = map(data.menu.changes, 'change_id', 'menu change');
  ix.cartLines = map(data.cart.lines, 'line_id', 'cart line');
  ix.orders = map(data.orders, 'order_id', 'order');
  for (const o of data.orders) {
    for (const l of o.lines) add(l.line_id, 'order line');
    for (const r of o.refunds) add(r.refund_id, 'refund');
    for (const r of o.reports) add(r.report_id, 'report');
  }
  ix.credits = map(data.credits, 'credit_id', 'credit');
  ix.lots = map(data.lots, 'lot_id', 'lot');
  ix.ledger = map(data.ledger, 'entry_id', 'ledger entry');
  ix.offers = map(data.offers, 'offer_id', 'offer');
  ix.cards = map(data.gift_cards, 'gift_card_id', 'gift card');
  ix.txns = map(data.card_txns, 'txn_id', 'card transaction');
  ix.egifts = map(data.egifts, 'egift_id', 'eGift');
  ix.purchases = map(data.purchases, 'purchase_id', 'register purchase');
  ix.saved = map(data.saved, 'saved_id', 'saved order');
  return ix;
}

// Rule 1: a sequence mark is never below the largest numeric suffix of its prefix (event-named adj IDs live on refs).
function sequences(data, ix) {
  const high = {};
  const see = id => {
    const m = SEQUENCED.exec(id);
    if (m) high[m[1]] = Math.max(high[m[1]] || 0, Number(m[2]));
  };
  for (const id of ix.all.keys()) see(id);
  for (const l of data.lots) if (ADJUSTMENT.test(l.ref)) see(l.ref);
  for (const e of data.ledger) if (e.ref !== null && ADJUSTMENT.test(e.ref)) see(e.ref);
  for (const [prefix, mark] of Object.entries(data.sequences)) {
    if ((high[prefix] || 0) > mark) bad('Sequence ' + prefix + ' is ' + mark + ' but ' + prefix + '-' + String(high[prefix]).padStart(4, '0') + ' exists.');
  }
}

// Rule 2: the account and its owner are bound by the trusted binding.
function binding(ctx, data) {
  const b = ctx.binding || {people:[], accounts:[]};
  const person = b.people.some(p => p.person_id === data.owner_person_id);
  const account = b.accounts.some(a => a.app_id === ctx.app_id && a.account_id === data.account_id && a.owner_person_id === data.owner_person_id);
  if (!person || !account) bad('Account ' + data.account_id + ' and owner ' + data.owner_person_id + ' must be declared in the binding.');
  if (data.profile.person_id !== data.owner_person_id) bad('The profile must belong to the account owner ' + data.owner_person_id + '.');
}

const need = (map, id, what) => {if (!map.has(id)) bad(what + ' names unknown ' + id + '.');};
const pairOk = (p, what, ix, positive) => {
  if (typeof p[0] !== 'string' || !Number.isInteger(p[1]) || (positive && p[1] <= 0)) bad(what + ' has a malformed lot allocation ' + JSON.stringify(p) + '.');
  need(ix.lots, p[0], what);
};

// Rule 6 for App state: menu, stores, calendar and closures reference only known records.
function appState(data, ix) {
  need(ix.stores, data.profile.home_store_id, 'The profile home store');
  for (const it of data.menu.items) {
    const what = 'Item ' + it.item_id;
    if (it.season_id !== null) need(ix.seasons, it.season_id, what);
    for (const r of it.recipe) need(ix.ingredients, r.ingredient_id, what + ' recipe');
    for (const g of it.groups) {
      for (const id of g.option_ids) need(ix.options, id, what + ' group ' + g.group);
      if (g.default !== null && !g.option_ids.includes(g.default)) bad(what + ' group ' + g.group + ' defaults to ' + g.default + ', not one of its options.');
    }
  }
  for (const o of data.menu.options) {
    if (o.ingredient_id !== null) need(ix.ingredients, o.ingredient_id, 'Option ' + o.option_id);
    if (o.season_id !== null) need(ix.seasons, o.season_id, 'Option ' + o.option_id);
  }
  for (const pl of data.menu.price_lists) {
    for (const id of Object.keys(pl.items)) need(ix.items, id, 'Price list ' + pl.price_list_id);
    for (const id of Object.keys(pl.options)) need(ix.options, id, 'Price list ' + pl.price_list_id);
    for (const s of pl.sources) need(ix.items, s.item_id, 'Price list ' + pl.price_list_id + ' source');
  }
  for (const ch of data.menu.changes) {
    const rec = ix.items.get(ch.ref) || ix.options.get(ch.ref);
    if (!rec) bad('Menu change ' + ch.change_id + ' names unknown ' + ch.ref + '.');
    if (ch.kind === 'discontinue' && rec.discontinued_on !== ch.effective_on) bad(ch.ref + ' is discontinued on ' + rec.discontinued_on + ' but its change says ' + ch.effective_on + '.');
  }
  const days = new Set();
  for (const e of data.calendar) {
    if (e.store_id !== null) need(ix.stores, e.store_id, 'Calendar entry ' + e.entry_id);
    const key = (e.store_id || '*') + '|' + e.date;
    if (days.has(key)) bad('Two calendar entries for ' + (e.store_id || 'the chain') + ' on ' + e.date + '.');
    days.add(key);
  }
  for (const k of data.closures) need(ix.stores, k.store_id, 'Closure ' + k.closure_id);
  for (const s of data.stores) for (const x of s.sold_out) if (!ix.items.has(x.ref) && !ix.options.has(x.ref)) bad('Store ' + s.store_id + ' marks unknown ' + x.ref + ' sold out.');
}

// Price-list lookup: the list in force on local date D is the latest with effective_on <= D.
function priceListOn(lists, date) {
  let best = null;
  for (const pl of lists) if (pl.effective_on <= date && (!best || pl.effective_on > best.effective_on)) best = pl;
  return best;
}
// Hours on local date D: a store calendar entry, else a chain entry, else the weekly hours (null = closed).
function hoursOn(days, st, date) {
  const e = days.get(st.store_id + '|' + date) || days.get('*|' + date);
  if (e) return e.hours;
  return st.weekly[zone.weekday(date)];
}
const inSeason = (rec, ix, date) => {
  if (rec.season_id === null) return true;
  const s = ix.seasons.get(rec.season_id);
  return s.from <= date && date <= s.until;
};
const live = (rec, date) => rec.discontinued_on === null || date < rec.discontinued_on;
function buildRefs(build, ix, what) {
  need(ix.items, build.item_id, what);
  for (const o of build.options) need(ix.options, o.option_id, what);
  for (const id of build.removed) need(ix.ingredients, id, what);
}

// Rules 3 to 6 for orders.
function orders(data, ix) {
  const lists = data.menu.price_lists, tiers = new Set(data.program.tiers.map(t => String(t.tier)));
  const days = new Map(data.calendar.map(e => [(e.store_id || '*') + '|' + e.date, e]));
  const closures = new Map();
  for (const k of data.closures) {if (!closures.has(k.store_id)) closures.set(k.store_id, []); closures.get(k.store_id).push(k);}
  for (const o of data.orders) {
    const what = 'Order ' + o.order_id, st = ix.stores.get(o.store_id);
    if (!st) bad(what + ' names unknown store ' + o.store_id + '.');
    const pl = ix.priceLists.get(o.price_list_id);
    if (!pl) bad(what + ' names unknown price list ' + o.price_list_id + '.');
    const placedOn = zone.localDate(o.placed_at), inForce = priceListOn(lists, placedOn);
    if (!inForce || inForce.price_list_id !== o.price_list_id) bad(what + ' uses ' + o.price_list_id + ' but ' + (inForce ? inForce.price_list_id : 'no list') + ' was in force on ' + placedOn + '.');
    const scheduled = o.timing.kind === 'scheduled';
    if (scheduled && (o.timing.window_start === null || o.timing.window_end === null)) bad(what + ' is scheduled without a window.');
    const pickupOn = scheduled ? zone.localDate(o.timing.window_start) : placedOn;
    if (o.tender.kind === 'gift_card') need(ix.cards, o.tender.gift_card_id, what + ' tender');
    if (o.points.lot_id !== null) need(ix.lots, o.points.lot_id, what);
    for (const p of o.points.redeemed) pairOk(p, what + ' redeemed points', ix, true);
    let subtotal = 0, discount = 0, tax = 0, paid = 0, refunded = 0;
    const lineIds = new Set();
    o.lines.forEach((l, k) => {
      const lw = what + ' line ' + l.line_id;
      if (l.line_id !== o.order_id + '-' + (k + 1)) bad(what + ': line ' + (k + 1) + ' must be ' + o.order_id + '-' + (k + 1) + '.');
      lineIds.add(l.line_id);
      buildRefs(l, ix, lw);
      const it = ix.items.get(l.item_id), due = l.qty > l.cancelled_qty;
      if (due && (!inSeason(it, ix, pickupOn) || !live(it, pickupOn))) bad(lw + ': ' + l.item_id + ' was out of season or discontinued on its pickup date ' + pickupOn + '.');
      const sizes = pl.items[l.item_id];
      if (!sizes || !Number.isInteger(sizes[l.size])) bad(lw + ': ' + l.item_id + ' ' + l.size + ' has no price in ' + pl.price_list_id + '.');
      let unit = sizes[l.size];
      for (const x of l.options) {
        const opt = ix.options.get(x.option_id);
        if (due && (!inSeason(opt, ix, pickupOn) || !live(opt, pickupOn))) bad(lw + ': option ' + x.option_id + ' was out of season or discontinued on ' + pickupOn + '.');
        if (!Number.isInteger(pl.options[x.option_id])) bad(lw + ': option ' + x.option_id + ' has no price in ' + pl.price_list_id + '.');
        unit += pl.options[x.option_id] * x.qty;
      }
      const d = l.discount ? l.discount.cents : 0;
      if (l.unit_cents !== unit || l.price_cents !== unit * l.qty) bad(lw + ': unit ' + l.unit_cents + ' and price ' + l.price_cents + ' do not match ' + pl.price_list_id + ' (' + unit + ' x ' + l.qty + ').');
      if (d > l.price_cents || l.paid_cents !== l.price_cents - d) bad(lw + ': paid ' + l.paid_cents + ' is not price ' + l.price_cents + ' less discount ' + d + '.');
      if (l.tax_cents !== c.taxHalfUp(l.paid_cents, o.tax_bp)) bad(lw + ': tax ' + l.tax_cents + ' is not ' + c.taxHalfUp(l.paid_cents, o.tax_bp) + ' (' + o.tax_bp + ' bp, half up).');
      if (l.refunded_cents > l.paid_cents + l.tax_cents) bad(lw + ': refunded ' + l.refunded_cents + ' is more than paid and tax ' + (l.paid_cents + l.tax_cents) + '.');
      if (l.cancelled_qty > l.qty) bad(lw + ' cancels more units than it has.');
      if (l.discount) {
        const {kind, ref} = l.discount;
        if (kind === 'credit') need(ix.credits, ref, lw + ' discount');
        else if (kind === 'offer') need(ix.offers, ref, lw + ' discount');
        else if (kind === 'reward' && !tiers.has(ref)) bad(lw + ': reward tier ' + ref + ' is not a program tier.');
        else if (kind === 'birthday' && !BIRTHDAY_REF.test(ref)) bad(lw + ': birthday reward ref ' + ref + ' is not birthday-YYYY.');
        for (const p of l.discount.lots) pairOk(p, lw + ' discount', ix, true);
      }
      subtotal += l.price_cents; discount += d; tax += l.tax_cents; paid += l.paid_cents; refunded += l.refunded_cents;
    });
    const t = o.totals;
    if (t.subtotal_cents !== subtotal || t.discount_cents !== discount || t.tax_cents !== tax || t.total_cents !== paid + tax) {
      bad(what + ': totals ' + JSON.stringify(t) + ' do not add up (subtotal ' + subtotal + ', discount ' + discount + ', tax ' + tax + ', total ' + (paid + tax) + ').');
    }
    let refunds = 0;
    for (const r of o.refunds) {
      for (const id of r.line_ids) if (!lineIds.has(id)) bad(what + ' refund ' + r.refund_id + ' names unknown line ' + id + '.');
      if (r.to.kind === 'gift_card') need(ix.cards, r.to.gift_card_id, what + ' refund ' + r.refund_id);
      refunds += r.cents + r.tax_cents;
    }
    if (refunds !== refunded) bad(what + ': refunds total ' + refunds + ' but the lines record ' + refunded + ' refunded.');
    for (const r of o.reports) {
      if (!lineIds.has(r.line_id)) bad(what + ' report ' + r.report_id + ' names unknown line ' + r.line_id + '.');
      if (r.credit_id !== null) need(ix.credits, r.credit_id, what + ' report ' + r.report_id);
    }
    if (o.offer) {
      need(ix.offers, o.offer.offer_id, what + ' offer');
      if (o.offer.line_id !== null && !lineIds.has(o.offer.line_id)) bad(what + ' offer names unknown line ' + o.offer.line_id + '.');
    }
    // Rule 5: a scheduled order not yet ready keeps its window inside that date's hours and clear of closures.
    if (scheduled && OPEN_STATUSES.has(o.status)) {
      const ws = ms(o.timing.window_start), we = ms(o.timing.window_end), h = hoursOn(days, st, pickupOn);
      if (!h || ws < zone.atLocal(pickupOn, h.open) || we > zone.atLocal(pickupOn, h.close)) bad(what + ': its window is outside the hours of ' + o.store_id + ' on ' + pickupOn + '.');
      const hit = (closures.get(o.store_id) || []).find(k => ms(k.from) < we && ms(k.until) > ws);
      if (hit) bad(what + ': its window overlaps closure ' + hit.closure_id + '.');
    }
  }
}

// Rules 3 and 6 for loyalty: references, and the ledger invariants of DESIGN.md section 3 Loyalty.
function loyalty(data, ix) {
  const sums = new Map();
  let total = 0;
  for (const e of data.ledger) {
    if (e.ref !== null && !ix.all.has(e.ref) && !ADJUSTMENT.test(e.ref)) bad('Ledger entry ' + e.entry_id + ' names unknown ' + e.ref + '.');
    total += e.points;
    for (const p of e.lots) {
      pairOk(p, 'Ledger entry ' + e.entry_id, ix, false);
      sums.set(p[0], (sums.get(p[0]) || 0) + p[1]);
    }
  }
  let remaining = 0;
  for (const l of data.lots) {
    if (!ix.orders.has(l.ref) && !ix.purchases.has(l.ref) && !ADJUSTMENT.test(l.ref)) bad('Lot ' + l.lot_id + ' names unknown ' + l.ref + '.');
    if ((sums.get(l.lot_id) || 0) !== l.remaining) bad('Lot ' + l.lot_id + ' holds ' + l.remaining + ' but its ledger allocations sum to ' + (sums.get(l.lot_id) || 0) + '.');
    remaining += l.remaining;
  }
  if (total !== remaining - data.deficit) bad('Ledger points sum to ' + total + ' but lots hold ' + remaining + ' with a deficit of ' + data.deficit + '.');
  for (const cr of data.credits) {
    const what = 'Credit ' + cr.credit_id, o = ix.orders.get(cr.from.order_id);
    buildRefs({item_id:cr.item_id, options:cr.options, removed:[]}, ix, what);
    if (!o || !o.lines.some(l => l.line_id === cr.from.line_id) || !o.reports.some(r => r.report_id === cr.from.report_id)) bad(what + ' names an unknown order, line or report.');
    if (cr.used_in !== null) {
      const u = ix.orders.get(cr.used_in.order_id);
      if (!u || !u.lines.some(l => l.line_id === cr.used_in.line_id)) bad(what + ' is used on an unknown order line.');
    }
  }
  for (const offer of data.offers) {
    const what = 'Offer ' + offer.offer_id;
    for (const [kind, field] of Object.entries(OFFER_VALUE)) if ((offer[field] !== null) !== (offer.kind === kind)) bad(what + ' (' + offer.kind + ') must carry ' + OFFER_VALUE[offer.kind] + ' and no other value.');
    for (const id of offer.item_ids || []) need(ix.items, id, what);
    for (const id of offer.store_ids || []) need(ix.stores, id, what);
    for (const u of offer.uses) need(ix.orders, u.order_id, what + ' use');
  }
}

// Rules 3 and 6 for gift cards, eGifts, register purchases, saved orders and the cart.
function cards(data, ix) {
  const balance = new Map(), cap = data.program.card_cap_cents;
  for (const t of data.card_txns) {
    need(ix.cards, t.gift_card_id, 'Card transaction ' + t.txn_id);
    if (t.ref !== null && !ix.all.has(t.ref)) bad('Card transaction ' + t.txn_id + ' names unknown ' + t.ref + '.');
    if (t.status !== 'posted') continue;
    balance.set(t.gift_card_id, (balance.get(t.gift_card_id) || 0) + t.cents);
    if (CAPPED_TXNS.has(t.kind) && t.balance_after > cap) bad('Card transaction ' + t.txn_id + ' (' + t.kind + ') leaves ' + t.balance_after + ', above the ' + cap + ' cap.');
  }
  for (const g of data.gift_cards) {
    const what = 'Gift card ' + g.gift_card_id;
    if ((balance.get(g.gift_card_id) || 0) !== g.balance_cents) bad(what + ' holds ' + g.balance_cents + ' but its posted transactions sum to ' + (balance.get(g.gift_card_id) || 0) + '.');
    if (g.replaced_by !== null) need(ix.cards, g.replaced_by, what + ' replacement');
    if (g.origin.kind === 'replacement') need(ix.cards, g.origin.ref, what + ' origin');
    if (g.origin.kind === 'egift') need(ix.egifts, g.origin.ref, what + ' origin');
  }
  for (const e of data.egifts) if (e.added_to !== null) need(ix.cards, e.added_to, 'eGift ' + e.egift_id);
  for (const p of data.purchases) {
    need(ix.stores, p.store_id, 'Register purchase ' + p.purchase_id);
    if (p.tender.gift_card_id !== undefined) need(ix.cards, p.tender.gift_card_id, 'Register purchase ' + p.purchase_id);
  }
  for (const s of data.saved) {
    if (s.store_id !== null) need(ix.stores, s.store_id, 'Saved order ' + s.saved_id);
    s.lines.forEach((l, i) => buildRefs(l, ix, 'Saved order ' + s.saved_id + ' line ' + (i + 1)));
  }
  for (const l of data.cart.lines) buildRefs(l, ix, 'Cart line ' + l.line_id);
}

// Rule 7: activity instants are never after the clock (every other date may be); history is chronological.
function activity(data, nowMs, today) {
  const at = (value, what) => {if (value !== null && ms(value) > nowMs) bad(what + ' (' + value + ') is after the clock.');};
  const history = (h, what) => {
    let previous = -Infinity;
    for (const e of h) {
      const t = ms(e.at);
      if (t < previous) bad(what + ': history is out of order at ' + e.at + '.');
      if (t > nowMs) bad(what + ': history entry ' + e.action + ' (' + e.at + ') is after the clock.');
      previous = t;
    }
  };
  if (data.profile.member_since > today) bad('The profile member_since is after the clock.');
  history(data.history, 'Account history');
  history(data.cart.history, 'Cart');
  at(data.cart.updated_at, 'Cart updated_at');
  for (const l of data.cart.lines) at(l.added_at, 'Cart line ' + l.line_id);
  for (const s of data.stores) {
    history(s.history, 'Store ' + s.store_id);
    if (s.opened_on > today) bad('Store ' + s.store_id + ' opens after the clock.');
    for (const x of s.sold_out) {at(x.since, 'Store ' + s.store_id + ' sold-out ' + x.ref); at(x.until, 'Store ' + s.store_id + ' sold-out ' + x.ref + ' end');}
  }
  for (const k of data.closures) {at(k.from, 'Closure ' + k.closure_id); at(k.ended_at, 'Closure ' + k.closure_id + ' end');}
  for (const o of data.orders) {
    const w = 'Order ' + o.order_id;
    history(o.history, w);
    at(o.placed_at, w + ' placed_at'); at(o.ready_at, w + ' ready_at'); at(o.picked_up_at, w + ' picked_up_at');
    if (o.check_in) at(o.check_in.at, w + ' check-in');
    if (o.cancellation) at(o.cancellation.at, w + ' cancellation');
    for (const l of o.lines) if (l.cancellation) at(l.cancellation.at, w + ' line cancellation');
    for (const r of o.refunds) at(r.at, w + ' refund ' + r.refund_id);
    for (const r of o.reports) at(r.at, w + ' report ' + r.report_id);
  }
  for (const l of data.lots) at(l.posted_at, 'Lot ' + l.lot_id);
  for (const e of data.ledger) at(e.posted_at, 'Ledger entry ' + e.entry_id);
  for (const t of data.card_txns) at(t.at, 'Card transaction ' + t.txn_id);
  for (const p of data.purchases) {history(p.history, 'Register purchase ' + p.purchase_id); at(p.at, 'Register purchase ' + p.purchase_id);}
  for (const offer of data.offers) {
    history(offer.history, 'Offer ' + offer.offer_id);
    at(offer.issued_at, 'Offer ' + offer.offer_id + ' issued_at'); at(offer.activated_at, 'Offer ' + offer.offer_id + ' activated_at');
    for (const u of offer.uses) at(u.at, 'Offer ' + offer.offer_id + ' use');
  }
  for (const cr of data.credits) at(cr.issued_at, 'Credit ' + cr.credit_id);
  for (const e of data.egifts) {history(e.history, 'eGift ' + e.egift_id); at(e.received_at, 'eGift ' + e.egift_id + ' received_at'); at(e.added_at, 'eGift ' + e.egift_id + ' added_at');}
  for (const g of data.gift_cards) {history(g.history, 'Gift card ' + g.gift_card_id); at(g.created_at, 'Gift card ' + g.gift_card_id + ' created_at'); at(g.lost_at, 'Gift card ' + g.gift_card_id + ' lost_at');}
  for (const s of data.saved) {
    history(s.history, 'Saved order ' + s.saved_id);
    at(s.created_at, 'Saved order ' + s.saved_id + ' created_at'); at(s.updated_at, 'Saved order ' + s.saved_id + ' updated_at'); at(s.deleted_at, 'Saved order ' + s.saved_id + ' deleted_at');
  }
}

// Runs after the seed schema; every failure is invalid_seed (Core reports it as invalid_event after a call or event).
function validateSeed(ctx, data) {
  const nowMs = c.now(ctx);
  if (!Number.isFinite(nowMs)) bad('The clock ' + ctx.virtual_now + ' is not an instant.');
  binding(ctx, data);
  const ix = index(data);
  sequences(data, ix);
  appState(data, ix);
  orders(data, ix);
  loyalty(data, ix);
  cards(data, ix);
  activity(data, nowMs, zone.localDate(nowMs));
}

module.exports = {validateSeed, records, objects, references:() => [], RECORD_LISTS, priceListOn};
