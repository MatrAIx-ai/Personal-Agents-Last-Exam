'use strict';
// Everything about money: the price of a variant now, what a code is worth, and the full quote of one store's part of the bag.
const {ms, fail, dollars, localDate, lastDay, addBusinessDays, sayDate, sayDateYear, split, hash, copy, count} = require('./util.cjs');
const c = require('./catalog.cjs');

// State sales-tax base rates in thousandths of a percent (state part only, no county or city part; clothing exemptions are not modelled).
const TAX = {AL: 4000, AK: 0, AZ: 5600, AR: 6500, CA: 7250, CO: 2900, CT: 6350, DE: 0, DC: 6000, FL: 6000, GA: 4000, HI: 4000, ID: 6000, IL: 6250, IN: 7000, IA: 6000, KS: 6500, KY: 6000, LA: 5000, ME: 5500, MD: 6000, MA: 6250, MI: 6000, MN: 6875, MS: 7000, MO: 4225, MT: 0, NE: 5500, NV: 6850, NH: 0, NJ: 6625, NM: 4875, NY: 4000, NC: 4750, ND: 5000, OH: 5750, OK: 4500, OR: 0, PA: 6000, RI: 7000, SC: 6000, SD: 4200, TN: 7000, TX: 6250, UT: 6100, VT: 6000, VA: 5300, WA: 6500, WV: 6000, WI: 5000, WY: 4000};
const store = id => c.storeById.get(id) || fail('not_found', 'No such store. stallway.stores.search returns valid store IDs.');
const terms = (data, id) => (data.terms.find(t => t.store_id === id) || c.storeById.get(id)).terms;
const live = (row, now) => (row.starts_at === null || ms(row.starts_at) <= ms(now)) && (row.ends_at === null || ms(now) < ms(row.ends_at));
const salesNow = (data, now) => data.sales.filter(s => live(s, now));
function saleFor(data, product, now) {
  let best = null;
  for (const s of data.sales) if (s.store_id === product.store_id && live(s, now) && (s.product_ids === null || s.product_ids.includes(product.product_id)) && (!best || s.percent > best.percent)) best = s;
  return best;
}
// price_cents is what the buyer pays now; regular_cents is the price without a sale.
function offer(data, variantId, now) {
  const found = c.variantById.get(variantId); if (!found) fail('not_found', 'No such variant. stallway.products.get returns the variants of a product.');
  const {product, variant} = found, row = data.offers.find(o => o.variant_id === variantId), regular = row ? row.price_cents : variant.price_cents, sale = saleFor(data, product, now);
  return {product, variant, regular_cents: regular, price_cents: sale ? Math.round(regular * (100 - sale.percent) / 100) : regular, sale, stock: row ? row.stock : variant.stock};
}
// The run keeps its own row only for variants whose price or stock has moved.
function setOffer(data, variantId, patch, now) {
  let row = data.offers.find(o => o.variant_id === variantId);
  if (!row) { const v = c.variantById.get(variantId).variant; row = {variant_id: variantId, price_cents: v.price_cents, stock: v.stock, updated_at: now}; data.offers.push(row); }
  Object.assign(row, patch, {updated_at: now}); return row;
}
const finalSale = (t, product, sale) => t.returns.window_days === 0 ? 'store' : t.returns.final_sale.categories.includes(product.category) ? 'category' : sale && t.returns.final_sale.on_sale ? 'sale' : null;

// ---- codes ----
const codesOf = (data, storeId) => [...c.storeById.get(storeId).codes.map(x => ({...x, issued: false})), ...data.codes.filter(x => x.store_id === storeId).map(({store_id, issued_at, ...x}) => ({...x, issued: true}))];
const findCode = (data, storeId, text) => codesOf(data, storeId).find(x => x.code === String(text).trim().toUpperCase());
function codeBlock(data, storeId, code, now) {
  const past = data.orders.filter(o => o.store_id === storeId && !o.cancelled); // an order cancelled as a whole, by either side, gives its code back
  if (code.starts_at !== null && ms(now) < ms(code.starts_at)) return ['code_not_started', 'The code ' + code.code + ' starts on ' + sayDate(localDate(code.starts_at), now) + '.'];
  if (code.ends_at !== null && ms(now) >= ms(code.ends_at)) return ['code_expired', 'The code ' + code.code + ' ended on ' + sayDateYear(lastDay(code.ends_at)) + '.'];
  if (code.first_order_only && past.length) return ['code_first_order_only', 'The code ' + code.code + ' is for a first order, and there is already an order from this store.'];
  if (code.once && past.some(o => o.code === code.code)) return ['code_used', 'The code ' + code.code + ' can be used once and was used before.'];
  return null;
}

// ---- shipping dates ----
function estimate(t, method, now, madeToOrder) {
  const from = localDate(now), extra = madeToOrder ? t.shipping.made_to_order_days : 0, [a, b] = t.shipping.processing_days, early = addBusinessDays(from, a + extra), late = addBusinessDays(from, b + extra);
  return {dispatch_by: late, arrive_from: addBusinessDays(early, method.days[0]), arrive_by: addBusinessDays(late, method.days[1])};
}
const cheapest = t => t.shipping.methods.reduce((x, y) => y.price_cents < x.price_cents ? y : x);

// ---- the quote of one store's lines ----
// lines: [{variant_id, quantity}]. The free-shipping threshold is compared with the items after the discount, and it covers the store's cheapest method only.
function quote(data, storeId, lines, now, options = {}) {
  const s = store(storeId), t = terms(data, storeId), problems = [], warnings = [];
  const items = lines.map(l => { const o = offer(data, l.variant_id, now); return {variant_id: l.variant_id, product_id: o.product.product_id, title: o.product.title, color: o.variant.color, size: o.variant.size, quantity: l.quantity, unit_price_cents: o.price_cents, regular_price_cents: o.regular_cents,
    subtotal_cents: o.price_cents * l.quantity, discount_cents: 0, on_sale: !!o.sale, final_sale: finalSale(t, o.product, o.sale), made_to_order: o.product.made_to_order, oversize: o.product.oversize, stock: o.stock}; });
  for (const i of items) if (i.stock < i.quantity) problems.push({code: 'out_of_stock', variant_id: i.variant_id, message: i.stock ? 'Only ' + i.stock + ' left of ' + name(i) + '.' : name(i) + ' is sold out.'});
  const subtotal = items.reduce((n, i) => n + i.subtotal_cents, 0);
  let codeView = null, freeByCode = false;
  if (options.code) {
    const code = findCode(data, storeId, options.code), eligible = items.map(i => code && !(code.excludes_sale && i.on_sale) ? i.subtotal_cents : 0), base = eligible.reduce((a, b) => a + b, 0), block = code ? codeBlock(data, storeId, code, now) : ['code_unknown', 'The store does not know the code ' + options.code + '.'];
    codeView = {code: options.code, description: code ? code.description : null, applied: false, message: null};
    if (block) codeView.message = block[1];
    else if (subtotal < code.min_subtotal_cents) codeView.message = 'The code ' + code.code + ' needs ' + dollars(code.min_subtotal_cents) + ' of items; ' + dollars(code.min_subtotal_cents - subtotal) + ' more to go.';
    else if (!base && code.kind !== 'free_shipping') codeView.message = 'The code ' + code.code + ' does not cover sale prices, and everything here is on sale.';
    else { codeView.applied = true; if (code.kind === 'free_shipping') freeByCode = true; else split(code.kind === 'percent' ? Math.round(base * code.value / 100) : Math.min(code.value, base), eligible).forEach((d, i) => { items[i].discount_cents = d; }); }
  }
  const discount = items.reduce((n, i) => n + i.discount_cents, 0), net = subtotal - discount, low = cheapest(t), madeToOrder = items.some(i => i.made_to_order), oversize = items.reduce((n, i) => n + (i.oversize ? i.quantity : 0), 0);
  const state = options.state || null, blocked = state !== null && t.shipping.no_ship_states.includes(state);
  if (blocked) problems.push({code: 'no_delivery', variant_id: null, message: s.name + ' does not ship to ' + state + '.'});
  const methods = t.shipping.methods.map(m => { const free = m === low && (freeByCode || t.shipping.free_over_cents !== null && net >= t.shipping.free_over_cents); return {method_id: m.method_id, name: m.name, price_cents: free ? 0 : m.price_cents, free, ...estimate(t, m, now, madeToOrder)}; });
  const method = options.method_id ? methods.find(m => m.method_id === options.method_id) || fail('not_found', s.name + ' has no shipping method called ' + options.method_id + '. Its methods are ' + methods.map(m => m.method_id).join(', ') + '.') : methods.find(m => m.method_id === low.method_id);
  const oversizeFee = oversize * t.shipping.oversize_fee_cents, rate = state ? TAX[state] ?? 0 : 0, taxTotal = Math.round(net * rate / 100000);
  const taxes = split(taxTotal, items.map(i => i.subtotal_cents - i.discount_cents)); items.forEach((i, n) => { i.tax_cents = taxes[n]; });
  const total = net + method.price_cents + oversizeFee + taxTotal, balance = wallet => data.credits.reduce((n, e) => n + (e.wallet === wallet ? e.amount_cents : 0), 0);
  const storeCredit = options.use_credit ? Math.min(total, Math.max(0, balance(storeId))) : 0, stallwayCredit = options.use_credit ? Math.min(total - storeCredit, Math.max(0, balance('stallway'))) : 0;
  const away = t.shipping.free_over_cents !== null && !methods.some(m => m.free) ? t.shipping.free_over_cents - net : null;
  if (items.some(i => i.final_sale)) warnings.push(count(items.filter(i => i.final_sale).length, 'item') + ' cannot be returned to this store.');
  return {store_id: storeId, items, methods, method, code: codeView, free_shipping_away_cents: away,
    money: {items_cents: subtotal, discount_cents: discount, shipping_cents: method.price_cents, oversize_fee_cents: oversizeFee, tax_rate_percent: rate / 1000, tax_cents: taxTotal, total_cents: total, store_credit_cents: storeCredit, stallway_credit_cents: stallwayCredit, card_cents: total - storeCredit - stallwayCredit}, problems, warnings};
}
const name = i => i.title + ([i.color, i.size && 'size ' + i.size].filter(Boolean).length ? ' (' + [i.color, i.size && 'size ' + i.size].filter(Boolean).join(', ') + ')' : '');
// The quote ID carries the total and the arrival date in the clear, so that a refused order can say what moved.
function quoteId(data, q, who) { return ['q', q.money.total_cents, q.method.arrive_by.replace(/-/g, ''), hash([q.items.map(i => [i.variant_id, i.quantity, i.unit_price_cents, i.discount_cents, i.final_sale]), q.method.method_id, q.money, q.code, terms(data, q.store_id), who])].join('-'); }
function quoteChange(id, q) {
  const m = /^q-(\d+)-(\d{4})(\d{2})(\d{2})-/.exec(id), out = [];
  if (m) { if (+m[1] !== q.money.total_cents) out.push('the total was ' + dollars(+m[1]) + ' and is now ' + dollars(q.money.total_cents)); const was = m[2] + '-' + m[3] + '-' + m[4]; if (was !== q.method.arrive_by) out.push('arrival by ' + sayDate(was) + ' became ' + sayDate(q.method.arrive_by)); }
  return 'The order is not the one that was previewed' + (out.length ? ': ' + out.join(', and ') : ': the items, the address, the payment or the store\'s terms are different') + '. Preview it again.';
}
module.exports = {TAX, store, terms, live, salesNow, saleFor, offer, setOffer, finalSale, codesOf, findCode, codeBlock, estimate, cheapest, quote, quoteId, quoteChange, itemName: name, copy};
