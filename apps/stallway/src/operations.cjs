'use strict';
const u = require('./util.cjs'), {fail, copy, ms, fold, dollars, count, localDate, addDays, daysBetween, sayDate, sayDateYear, sayTime, APP, ZONE} = u;
const c = require('./catalog.cjs'), p = require('./pricing.cjs'), o = require('./orders.cjs'), r = require('./records.cjs'), lex = require('./words.cjs');
const MAX_QUANTITY = 10, CLAIM_WORDS = {not_received: 'has not arrived', damaged: 'arrived damaged', wrong_item: 'is not what was ordered', missing_item: 'was missing from the parcel'};
const page = (rows, args, fallback) => rows.slice(args.offset || 0, (args.offset || 0) + (args.limit || fallback));
const words = (value, label, max) => { const t = String(value).replace(/\r\n?/g, '\n').trim(); if (!t) fail('blank_text', label + ' is blank.'); if (t.length > max) fail('text_too_long', label + ' is longer than ' + max + ' characters.'); return t; };
const optional = (value, label, max) => value === undefined || value === null ? null : words(value, label, max);
const product = id => c.productById.get(id) || fail('not_found', 'No such product. stallway.products.search returns valid product IDs.');
const order = (data, id) => data.orders.find(x => x.order_id === id) || fail('not_found', 'No such order. stallway.orders.list returns valid order IDs.');
const address = (data, id) => data.addresses.find(a => a.address_id === (id ?? data.account.default_address_id)) || fail('not_found', 'No such address. stallway.account.get lists the saved addresses.');
const payment = (data, id) => data.payments.find(x => x.payment_id === (id ?? data.account.default_payment_id)) || fail('not_found', 'No such payment card. stallway.account.get lists the saved cards.');
const bagLines = (data, storeId) => data.bag.lines.filter(l => c.variantById.get(l.variant_id).product.store_id === storeId);
const bagCode = (data, storeId) => data.bag.codes.find(x => x.store_id === storeId)?.code || null;
const pictureOf = (prod, variant) => (prod.pictures.find(x => x.color !== null && x.color === variant?.color) || prod.pictures[0]).file;

function card(data, prod, now) {
  const offers = prod.variants.map(v => p.offer(data, v.variant_id, now)), prices = offers.map(x => x.price_cents), sale = offers[0].sale, rating = c.ratings.get(prod.product_id);
  return {product_id: prod.product_id, store_id: prod.store_id, store_name: p.store(prod.store_id).name, title: prod.title, brand: prod.brand, category: prod.category, picture: prod.pictures[0].file, price_from_cents: Math.min(...prices), price_to_cents: Math.max(...prices), regular_from_cents: Math.min(...offers.map(x => x.regular_cents)), sale_percent: sale ? sale.percent : null,
    colors: prod.options.find(x => x.name === 'Color')?.values.slice() || (prod.color ? [prod.color] : []), sizes: prod.options.find(x => x.name === 'Size')?.values.slice() || [], material: prod.material, rating: rating.average, rating_count: rating.count, review_count: rating.reviews, in_stock: offers.some(x => x.stock > 0), saved: data.saved.some(s => s.product_id === prod.product_id)};
}
function storeCard(data, s, now) {
  const rows = c.products.filter(x => x.store_id === s.store_id), score = c.storeRating(s.store_id), sale = p.salesNow(data, now).filter(x => x.store_id === s.store_id).sort((a, b) => b.percent - a.percent)[0] || null;
  return {store_id: s.store_id, name: s.name, city: s.city, tagline: s.tagline, picture: rows[0].pictures[0].file, categories: [...new Set(rows.map(x => x.category))], product_count: rows.length, rating: score.average, rating_count: score.count, review_count: score.reviews, followed: data.follows.some(f => f.store_id === s.store_id),
    sale: sale && {label: sale.label, percent: sale.percent, whole_store: sale.product_ids === null, ends_at: sale.ends_at}};
}
// What a product is: its title, category, brand, material and colors. The description only says more about it: a shoe with a "cup sole" is not a cup.
const names = x => [x.brand, x.material, x.color, ...x.options.flatMap(y => y.name === 'Color' ? y.values : [])].filter(Boolean).join(' ');
const index = new Map(c.products.map(x => [x.product_id, {title: lex.text(x.title), kind: lex.text(c.categoryLabel.get(x.category)), is: lex.text(names(x)), says: lex.text([x.description, ...x.details].join(' ')), groups: [c.storeById.get(x.store_id).name, c.departmentOf.get(x.category)].map(y => lex.query(y).map(w => w.stem))}]));
const known = new Set([...index.values()].flatMap(x => [...x.title.stems, ...x.kind.stems, ...x.is.stems, ...x.says.stems, ...x.groups.flat()]));
// Every word has to be found, and at least one of them in what the product is. The name of a store or a department counts when all of it is
// in the query, so "bag" does not find everything in "Shoes & bags". The category weighs most, then the title.
function matches(id, query) {
  const x = index.get(id), whole = new Set(x.groups.filter(g => g.every(s => query.some(w => w.stem === s))).flat()); let score = 0, is = false;
  for (const w of query) { const kind = lex.hit(x.kind, w, known), title = lex.hit(x.title, w, known), n = kind * 2 + title || lex.hit(x.is, w, known) || (whole.has(w.stem) ? 1 : 0); if (n) is = true; else if (lex.hit(x.says, w, known) < 2) return 0; score += n; }
  return is ? score + ([...x.kind.stems].every(s => query.some(w => w.stem === s || w.also === s)) ? 2 : 0) : 0;
}
const finds = (query, parts) => { const x = lex.text(parts.join(' ')); return query.every(w => lex.hit(x, w, known)); };

function bagView(data, now) {
  const a = data.addresses.find(x => x.address_id === data.account.default_address_id), ids = [...new Set(data.bag.lines.map(l => c.variantById.get(l.variant_id).product.store_id))];
  return ids.map(id => {
    const lines = bagLines(data, id), q = p.quote(data, id, lines, now, {code: bagCode(data, id), state: a.state});
    return {store_id: id, store_name: p.store(id).name, items: q.items.map((i, n) => ({...itemView(i), added_at: lines[n].added_at, price_when_added_cents: lines[n].seen_price_cents})), code: q.code, money: q.money, free_shipping_away_cents: q.free_shipping_away_cents, method: q.method, problems: q.problems, warnings: q.warnings};
  });
}
function itemView(i) { const {product: prod, variant} = c.variantById.get(i.variant_id); return {...i, picture: pictureOf(prod, variant)}; }

function previewOf(data, now, args) {
  const s = p.store(args.id), lines = bagLines(data, s.store_id);
  if (!lines.length) fail('bag_empty', 'Nothing from ' + s.name + ' is in the bag.');
  const a = address(data, args.address_id), card = payment(data, args.payment_id), q = p.quote(data, s.store_id, lines, now, {code: bagCode(data, s.store_id), state: a.state, method_id: args.method_id, use_credit: args.use_credit === true});
  if (cardExpired(card, now)) q.problems.push({code: 'card_expired', variant_id: null, message: 'The card ending in ' + card.last4 + ' has expired.'});
  const gift = optional(args.gift_message, 'The gift message', 300);
  return {s, a, card, q, gift, quote_id: p.quoteId(data, q, [a, card.payment_id, args.use_credit === true, gift])};
}
const cardExpired = (x, now) => localDate(now).slice(0, 7) > x.expires;
const creditWallets = data => { const m = new Map([['stallway', 0]]); for (const e of data.credits) m.set(e.wallet, (m.get(e.wallet) || 0) + e.amount_cents); return [...m].filter(([w, v]) => w === 'stallway' || v).map(([wallet, balance_cents]) => ({wallet, name: wallet === 'stallway' ? 'Stallway credit' : p.store(wallet).name + ' credit', balance_cents})); };
function savedView(data, s, now) { return {...card(data, product(s.product_id), now), list: s.list, note: s.note, saved_at: s.saved_at}; }

const READ = {
  'home.get'(data, now) {
    const active = o.parcels(data).map(x => o.parcelView(data, x.order, x.parcel, now)).filter(o.awaited).sort((a, b) => a.eta_date.localeCompare(b.eta_date) || a.parcel_id.localeCompare(b.parcel_id)), followed = new Set(data.follows.map(f => f.store_id));
    const sales = p.salesNow(data, now).map(s => ({sale_id: s.sale_id, store_id: s.store_id, store_name: p.store(s.store_id).name, label: s.label, percent: s.percent, whole_store: s.product_ids === null, ends_at: s.ends_at, followed: followed.has(s.store_id), picture: c.products.find(x => s.product_ids ? s.product_ids.includes(x.product_id) : x.store_id === s.store_id).pictures[0].file})).sort((a, b) => b.followed - a.followed || b.percent - a.percent || a.store_id.localeCompare(b.store_id));
    const again = [...new Map(data.orders.slice().sort((a, b) => ms(b.placed_at) - ms(a.placed_at)).filter(x => !x.cancelled).flatMap(x => x.items.map(i => [i.product_id, i]))).keys()].slice(0, 12);
    return {now, time_zone: ZONE, departments: copy(c.CATEGORIES), arriving: active.slice(0, 8), arriving_total: active.length, sales, followed_stores: data.follows.map(f => storeCard(data, p.store(f.store_id), now)), buy_again: again.map(id => card(data, product(id), now)), saved: data.saved.slice().sort((a, b) => ms(b.saved_at) - ms(a.saved_at)).slice(0, 8).map(s => savedView(data, s, now))};
  },
  'products.search'(data, now, a) {
    if (a.store_id) p.store(a.store_id);
    if (a.min_price_cents !== undefined && a.max_price_cents !== undefined && a.min_price_cents > a.max_price_cents) fail('invalid_filter', 'The lowest price, ' + dollars(a.min_price_cents) + ', is above the highest, ' + dollars(a.max_price_cents) + '.');
    const query = lex.query(a.query), rows = []; // null when the query holds no word at all: nothing is found
    for (const x of query ? c.products : []) {
      if (a.store_id && x.store_id !== a.store_id || a.category && x.category !== a.category || a.department && c.departmentOf.get(x.category) !== a.department || a.brand && fold(x.brand) !== fold(a.brand) || a.material && fold(x.material || '') !== fold(a.material)) continue;
      const score = query.length ? matches(x.product_id, query) : 1; if (!score) continue;
      if (a.max_width_in !== undefined && !(x.dimensions_in && x.dimensions_in.width <= a.max_width_in)) continue;
      const color = a.color && lex.grey(fold(a.color)), fits = x.variants.filter(v => (!color || lex.grey(fold(v.color ?? x.color ?? '')).includes(color)) && (!a.size || fold(v.size ?? '') === fold(a.size) || v.size === null && fold(x.size_note ?? '') === fold(a.size)));
      if (!fits.length) continue;
      const offers = fits.map(v => p.offer(data, v.variant_id, now)).filter(v => (!a.in_stock || v.stock > 0) && (a.min_price_cents === undefined || v.price_cents >= a.min_price_cents) && (a.max_price_cents === undefined || v.price_cents <= a.max_price_cents) && (!a.on_sale || v.sale));
      if (!offers.length) continue;
      const rating = c.ratings.get(x.product_id); if (a.min_rating !== undefined && !(rating.average >= a.min_rating)) continue;
      rows.push({x, score, price: Math.min(...offers.map(v => v.price_cents)), rating, look: color && pictureOf(x, offers[0].variant)});
    }
    const votes = y => y.rating.count || y.rating.reviews, by = {relevance: (m, n) => n.score - m.score || votes(n) - votes(m), price_low: (m, n) => m.price - n.price, price_high: (m, n) => n.price - m.price, rating: (m, n) => (n.rating.average ?? 0) - (m.rating.average ?? 0) || votes(n) - votes(m)}[a.sort || 'relevance'];
    rows.sort((m, n) => by(m, n) || m.x.product_id.localeCompare(n.x.product_id));
    const tally = f => { const m = new Map(); for (const y of rows) { const k = f(y.x); if (k) m.set(k, (m.get(k) || 0) + 1); } return [...m].sort((m1, m2) => m2[1] - m1[1] || m1[0].localeCompare(m2[0])); };
    return {products: page(rows, a, 24).map(y => ({...card(data, y.x, now), ...(y.look && {picture: y.look}), matching_price_cents: y.price})), total: rows.length, categories: tally(x => x.category).map(([category, n]) => ({category, label: c.categoryLabel.get(category), count: n})), stores: tally(x => x.store_id).map(([id, n]) => ({store_id: id, name: p.store(id).name, count: n})), brands: tally(x => x.brand).map(([brand, n]) => ({brand, count: n})), materials: tally(x => x.material).map(([material, n]) => ({material, count: n}))};
  },
  'products.get'(data, now, a) {
    const x = product(a.id), t = p.terms(data, x.store_id), home = address(data), low = p.cheapest(t), when = p.estimate(t, low, now, x.made_to_order), sale = p.saleFor(data, x, now), final = p.finalSale(t, x, sale);
    return {product: {...card(data, x, now), color: x.color, size_note: x.size_note, description: x.description, details: copy(x.details), dimensions_in: copy(x.dimensions_in), weight_lb: x.weight_lb, made_to_order: x.made_to_order, assembly: x.assembly, indoor_only: x.indoor_only, bulb_included: x.bulb_included, oversize: x.oversize, options: copy(x.options), pictures: copy(x.pictures),
      sale: sale && {label: sale.label, percent: sale.percent, ends_at: sale.ends_at}, final_sale: final !== null, saved_note: data.saved.find(s => s.product_id === x.product_id)?.note ?? null, saved_list: data.saved.find(s => s.product_id === x.product_id)?.list ?? null,
      variants: x.variants.map(v => { const f = p.offer(data, v.variant_id, now); return {variant_id: v.variant_id, color: v.color, size: v.size, price_cents: f.price_cents, regular_cents: f.regular_cents, stock: f.stock}; })},
      delivery: {address_label: home.label, city: home.city, state: home.state, ships: !t.shipping.no_ship_states.includes(home.state), method_name: low.name, price_cents: low.price_cents, free_over_cents: t.shipping.free_over_cents, oversize_fee_cents: x.oversize ? t.shipping.oversize_fee_cents : 0, ...when}, returns: copy(t.returns),
      bought_before: data.orders.filter(y => y.items.some(i => i.product_id === x.product_id)).map(y => ({order_id: y.order_id, number: y.number, placed_at: y.placed_at, recipient: y.address.name, options: y.items.filter(i => i.product_id === x.product_id).map(i => [i.color, i.size && 'size ' + i.size].filter(Boolean).join(', ') || 'one option').join('; '), note: y.note})),
      reviews: c.reviewsByProduct.get(x.product_id).slice(0, 3).map(reviewView)};
  },
  'reviews.list'(data, now, a) {
    const x = product(a.id), q = fold(a.query || ''), rows = c.reviewsByProduct.get(x.product_id).filter(v => (a.rating === undefined || v.rating === a.rating) && (!q || fold(v.text).includes(q)) && (!a.size || v.size === a.size));
    if (a.sort === 'lowest') rows.sort((m, n) => m.rating - n.rating || n.date.localeCompare(m.date)); if (a.sort === 'highest') rows.sort((m, n) => n.rating - m.rating || n.date.localeCompare(m.date));
    const all = c.reviewsByProduct.get(x.product_id), score = c.ratings.get(x.product_id);
    return {product_id: x.product_id, title: x.title, rating: score.average, rating_count: score.count, written_average: score.written, histogram: [5, 4, 3, 2, 1].map(n => ({rating: n, count: all.filter(v => v.rating === n).length})), reviews: page(rows, a, 20).map(reviewView), total: rows.length};
  },
  'stores.search'(data, now, a) {
    const q = lex.query(a.query);
    const rows = c.stores.filter(s => q && (a.followed === undefined || data.follows.some(f => f.store_id === s.store_id) === a.followed) && (!a.category || c.products.some(x => x.store_id === s.store_id && x.category === a.category)) && finds(q, [s.name, s.city, s.tagline, s.about, ...new Set(c.products.filter(x => x.store_id === s.store_id).map(x => c.categoryLabel.get(x.category)))])).map(s => storeCard(data, s, now)).filter(s => !a.on_sale || s.sale);
    return {stores: page(rows, a, 24), total: rows.length};
  },
  'stores.get'(data, now, a) {
    const s = p.store(a.id), changed = data.terms.find(t => t.store_id === s.store_id), past = data.orders.filter(x => x.store_id === s.store_id);
    return {store: {...storeCard(data, s, now), about: s.about, terms: copy(p.terms(data, s.store_id)), terms_changed_at: changed ? changed.changed_at : null, codes: p.codesOf(data, s.store_id).map(x => { const block = p.codeBlock(data, s.store_id, x, now); return {...x, usable: !block, why_not: block ? block[1] : null}; }), order_count: past.length, credit_cents: Math.max(0, r.balance(data, s.store_id))}};
  },
  'account.get'(data, now) {
    return {account: {account_id: data.account_id, name: data.account.name, time_zone: ZONE, joined_at: data.account.joined_at, default_address_id: data.account.default_address_id, default_payment_id: data.account.default_payment_id}, addresses: copy(data.addresses), payments: data.payments.map(x => ({...copy(x), expired: cardExpired(x, now)})), credit: creditWallets(data), now};
  },
  'saved.list'(data, now, a) {
    const lists = new Map(); for (const s of data.saved) lists.set(s.list, (lists.get(s.list) || 0) + 1);
    const rows = data.saved.filter(s => a.list === undefined || fold(s.list) === fold(a.list)).sort((m, n) => ms(n.saved_at) - ms(m.saved_at));
    return {items: page(rows, a, 50).map(s => savedView(data, s, now)), total: rows.length, lists: [...lists].map(([name, n]) => ({name, count: n})).sort((m, n) => m.name.localeCompare(n.name))};
  },
  'bag.get'(data, now) {
    const stores = bagView(data, now), a = data.addresses.find(x => x.address_id === data.account.default_address_id);
    return {stores, address_id: a.address_id, address_label: a.label, item_count: data.bag.lines.reduce((n, l) => n + l.quantity, 0), total_cents: stores.reduce((n, s) => n + s.money.total_cents, 0)};
  },
  'checkout.preview'(data, now, a) {
    const v = previewOf(data, now, a);
    return {quote_id: v.quote_id, can_place: v.q.problems.length === 0, store_id: v.s.store_id, store_name: v.s.name, items: v.q.items.map(itemView), address: copy(v.a), payment: {payment_id: v.card.payment_id, label: v.card.label, last4: v.card.last4}, methods: v.q.methods, method: v.q.method, code: v.q.code, money: v.q.money, free_shipping_away_cents: v.q.free_shipping_away_cents, problems: v.q.problems, warnings: v.q.warnings, gift_message: v.gift, cancellation_hours: p.terms(data, v.s.store_id).cancellation.window_hours, returns: copy(p.terms(data, v.s.store_id).returns)};
  },
  'orders.list'(data, now, a) {
    if (a.store_id) p.store(a.store_id);
    const q = lex.query(a.query), day = x => localDate(x.placed_at);
    const rows = data.orders.filter(x => q && (!a.store_id || x.store_id === a.store_id) && (!a.recipient || fold(x.address.name).includes(fold(a.recipient))) && (!a.placed_from || day(x) >= a.placed_from) && (!a.placed_to || day(x) <= a.placed_to) && finds(q, [x.number, x.order_id, p.store(x.store_id).name, x.note || '', x.gift_message || '', x.address.name, ...x.items.flatMap(i => [i.title, i.color || '', c.categoryLabel.get(i.category)])]))
      .map(x => o.summary(data, x, now)).filter(x => a.status === undefined || x.status === a.status).sort((m, n) => ms(n.placed_at) - ms(m.placed_at) || n.order_id.localeCompare(m.order_id));
    return {orders: page(rows, a, 20), total: rows.length};
  },
  'orders.get'(data, now, a) { return {order: o.full(data, order(data, a.id), now)}; },
  'parcels.list'(data, now, a) {
    const show = a.show || 'active', rows = o.parcels(data).map(x => o.parcelView(data, x.order, x.parcel, now)).filter(v => (!a.order_id || v.order_id === a.order_id) && (show === 'all' || (show === 'active' ? o.awaited(v) : show === 'delivered' ? v.status === 'delivered' : show === 'late' ? v.late : v.problem)));
    rows.sort(show === 'active' || show === 'late' ? (m, n) => m.eta_date.localeCompare(n.eta_date) || m.parcel_id.localeCompare(n.parcel_id) : (m, n) => ms(n.scans[n.scans.length - 1].at) - ms(m.scans[m.scans.length - 1].at) || m.parcel_id.localeCompare(n.parcel_id));
    return {parcels: page(rows, a, 20), total: rows.length};
  },
  'returns.preview'(data, now, a) {
    const x = order(data, a.id), rules = x.items.map(i => ({...o.returnable(data, x, i, now), title: i.title, color: i.color, size: i.size, ordered_quantity: i.quantity}));
    const picked = a.items ? checkReturn(data, x, a.items, now) : null;
    return {order_id: x.order_id, order_number: x.number, store_id: x.store_id, store_name: p.store(x.store_id).name, terms: copy(x.terms.returns), items: rules, refund: picked ? o.returnQuote(x, o.returnParts(data, x, picked, now)) : null, send_by: picked ? addDays(localDate(now), o.RETURN_SHIP_DAYS) : null};
  },
  'returns.list'(data, now, a) {
    const rows = data.returns.map(x => o.returnView(data, x, now)).filter(x => !a.status || x.status === a.status).sort((m, n) => ms(n.requested_at) - ms(m.requested_at)), claims = data.claims.map(x => claimView(data, x)).filter(x => !a.status).sort((m, n) => ms(n.opened_at) - ms(m.opened_at));
    return {returns: page(rows, a, 30), total: rows.length, claims: page(claims, a, 30), claim_total: claims.length};
  },
  'credits.history'(data, now, a) {
    const rows = data.credits.filter(e => !a.wallet || e.wallet === a.wallet).sort((m, n) => ms(n.at) - ms(m.at) || n.entry_id.localeCompare(m.entry_id));
    return {balances: creditWallets(data), entries: page(rows, a, 50).map(e => ({...copy(e), order_number: e.order_id ? order(data, e.order_id).number : null})), total: rows.length};
  },
  'notices.list'(data, now, a) {
    const q = fold(a.query || ''), rows = data.notices.filter(n => (!a.kind || n.kind === a.kind) && (!a.store_id || n.store_id === a.store_id) && (!a.order_id || n.order_id === a.order_id) && (!q || fold(n.text).includes(q))).map((n, i) => [n, i]).sort((m, n) => ms(n[0].at) - ms(m[0].at) || n[1] - m[1]).map(x => x[0]);
    return {notices: page(rows, a, 30).map(n => ({...copy(n), store_name: n.store_id ? p.store(n.store_id).name : null})), total: rows.length};
  }
};
const reviewView = v => ({review_id: v.review_id, rating: v.rating, author: v.author, date: v.date, color: v.color, size: v.size, text: v.text});
function claimView(data, x) { const y = order(data, x.order_id); return {...copy(x), store_id: y.store_id, store_name: p.store(y.store_id).name, order_number: y.number, items: x.items.map(i => { const l = o.item(y, i.item_id); return {...copy(i), title: l.title, color: l.color, size: l.size, picture: l.picture}; })}; }
function checkReturn(data, x, rows, now) {
  if (new Set(rows.map(i => i.item_id)).size !== rows.length) fail('duplicate_item', 'Each item can be named once.');
  for (const i of rows) { const line = o.item(x, i.item_id) || fail('not_found', 'Order ' + x.number + ' has no item ' + i.item_id + '.'), v = o.returnable(data, x, line, now);
    if (v.code !== 'ok') fail('not_returnable', line.title + ' cannot be returned. ' + v.message); if (i.quantity > v.returnable_quantity) fail('too_many', 'Only ' + count(v.returnable_quantity, 'unit') + ' of ' + line.title + ' can be returned.'); }
  return rows;
}

const WRITE = {
  'saved.set'(ctx, data, a) {
    const x = product(a.id), at = data.saved.findIndex(s => s.product_id === x.product_id);
    if (!a.saved) { if (at < 0) fail('not_saved', x.title + ' is not in your saved items.'); if (a.list !== undefined || a.note !== undefined) fail('invalid_input', 'A list or a note can only be given for an item that is saved.'); data.saved.splice(at, 1); return [x.product_id, {id: x.product_id, saved: false, list: null, note: null}]; }
    const old = at >= 0 ? data.saved[at] : null, row = {product_id: x.product_id, list: a.list !== undefined ? words(a.list, 'The list name', 60) : old ? old.list : 'Saved', note: a.note !== undefined ? optional(a.note, 'The note', 300) : old ? old.note : null, saved_at: old ? old.saved_at : ctx.virtual_now};
    const same = data.saved.find(s => fold(s.list) === fold(row.list)); if (same) row.list = same.list;
    if (old && old.list === row.list && old.note === row.note) fail('no_change', x.title + ' is already saved like that.');
    if (old) data.saved[at] = row; else data.saved.push(row);
    return [x.product_id, {id: x.product_id, saved: true, list: row.list, note: row.note}];
  },
  'stores.follow'(ctx, data, a) {
    const s = p.store(a.id), at = data.follows.findIndex(f => f.store_id === s.store_id);
    if (a.follow === at >= 0) fail('no_change', a.follow ? 'You already follow ' + s.name + '.' : 'You do not follow ' + s.name + '.');
    if (a.follow) data.follows.push({store_id: s.store_id, followed_at: ctx.virtual_now}); else data.follows.splice(at, 1);
    return [s.store_id, {id: s.store_id, followed: a.follow}];
  },
  'bag.add'(ctx, data, a) {
    const f = p.offer(data, a.id, ctx.virtual_now), line = data.bag.lines.find(l => l.variant_id === a.id), want = (line ? line.quantity : 0) + a.quantity;
    fits(f, want); if (line) { line.quantity = want; line.seen_price_cents = f.price_cents; } else data.bag.lines.push({variant_id: a.id, quantity: want, added_at: ctx.virtual_now, seen_price_cents: f.price_cents});
    return [a.id, {id: a.id, quantity: want, store_id: f.product.store_id, unit_price_cents: f.price_cents}];
  },
  'bag.update'(ctx, data, a) {
    const at = data.bag.lines.findIndex(l => l.variant_id === a.id); if (at < 0) fail('not_in_bag', 'That item is not in the bag.');
    if (a.quantity === undefined && a.new_id === undefined) fail('invalid_input', 'Give a quantity, a new_id, or both.');
    const line = data.bag.lines[at], id = a.new_id ?? a.id, want = a.quantity ?? line.quantity, f = p.offer(data, id, ctx.virtual_now), old = c.variantById.get(a.id);
    if (f.product.product_id !== old.product.product_id) fail('different_product', 'new_id must be another option of ' + old.product.title + '.');
    if (id === a.id && want === line.quantity) fail('no_change', 'The bag already holds ' + want + ' of it.');
    const twin = id !== a.id ? data.bag.lines.find(l => l.variant_id === id) : null, total = want + (twin ? twin.quantity : 0); if (id !== a.id || want > line.quantity) fits(f, total); // fewer of the same is always allowed, whatever is left
    if (twin) { twin.quantity = total; twin.seen_price_cents = f.price_cents; data.bag.lines.splice(at, 1); } else Object.assign(line, {variant_id: id, quantity: want, seen_price_cents: f.price_cents});
    return [id, {id, quantity: total, store_id: f.product.store_id, unit_price_cents: f.price_cents}];
  },
  'bag.remove'(ctx, data, a) {
    const at = data.bag.lines.findIndex(l => l.variant_id === a.id); if (at < 0) fail('not_in_bag', 'That item is not in the bag.');
    const storeId = c.variantById.get(a.id).product.store_id; data.bag.lines.splice(at, 1); if (!bagLines(data, storeId).length) data.bag.codes = data.bag.codes.filter(x => x.store_id !== storeId);
    return [a.id, {id: a.id, quantity: 0, store_id: storeId, unit_price_cents: null}];
  },
  'bag.apply_code'(ctx, data, a) {
    const s = p.store(a.id), had = bagCode(data, s.store_id);
    if (a.code === null) { if (!had) fail('no_change', 'No code is applied for ' + s.name + '.'); data.bag.codes = data.bag.codes.filter(x => x.store_id !== s.store_id); return [s.store_id, {id: s.store_id, code: null, applied: false, message: 'The code was removed.', discount_cents: 0}]; }
    if (!bagLines(data, s.store_id).length) fail('bag_empty', 'Nothing from ' + s.name + ' is in the bag.');
    const x = p.findCode(data, s.store_id, words(a.code, 'The code', 40)); if (!x) fail('code_unknown', s.name + ' does not know the code ' + String(a.code).trim().toUpperCase() + '. Codes work at one store only.');
    const block = p.codeBlock(data, s.store_id, x, ctx.virtual_now); if (block) fail(block[0], block[1]);
    if (had === x.code) fail('no_change', 'The code ' + x.code + ' is already applied.');
    data.bag.codes = [...data.bag.codes.filter(y => y.store_id !== s.store_id), {store_id: s.store_id, code: x.code}];
    const q = p.quote(data, s.store_id, bagLines(data, s.store_id), ctx.virtual_now, {code: x.code});
    return [s.store_id, {id: s.store_id, code: x.code, applied: q.code.applied, message: q.code.message, discount_cents: q.money.discount_cents}];
  },
  'checkout.place'(ctx, data, a) {
    const now = ctx.virtual_now, v = previewOf(data, now, a), {s, q} = v, t = p.terms(data, s.store_id);
    if (a.quote_id !== v.quote_id) fail('quote_changed', p.quoteChange(a.quote_id, q));
    if (q.problems.length) fail(q.problems[0].code, q.problems.map(x => x.message).join(' '));
    const id = r.nextId(data, 'order'), used = new Set(data.orders.map(x => x.number)); let n = 1000 + data.orders.filter(x => x.store_id === s.store_id).length * 7 + u.hash([s.store_id, id]).charCodeAt(0) % 7 + parseInt(u.hash([s.store_id]).slice(0, 3), 36) % 8000; while (used.has(s.prefix + '-' + n)) n += 1; const number = s.prefix + '-' + n;
    const items = q.items.map((i, n) => ({item_id: id + '-' + (n + 1), variant_id: i.variant_id, product_id: i.product_id, title: i.title, category: c.productById.get(i.product_id).category, color: i.color, size: i.size, picture: itemView(i).picture, quantity: i.quantity, cancelled_quantity: 0, unit_price_cents: i.unit_price_cents, regular_price_cents: i.regular_price_cents, discount_cents: i.discount_cents, tax_cents: i.tax_cents, final_sale: i.final_sale, made_to_order: i.made_to_order}));
    const m = q.money, {method_id, name, price_cents, dispatch_by, arrive_from, arrive_by} = q.method;
    data.orders.push({order_id: id, number, store_id: s.store_id, placed_at: now, items, address: copy(v.a), payment: {payment_id: v.card.payment_id, label: v.card.label, last4: v.card.last4}, shipping: {method_id, name, price_cents: price_cents + m.oversize_fee_cents, dispatch_by, arrive_from, arrive_by}, code: q.code && q.code.applied ? q.code.code : null, money: {...m}, terms: copy({returns: t.returns, cancellation: t.cancellation, claims: t.claims}), note: null, gift_message: v.gift, cancelled: null, parcels: []});
    for (const i of items) p.setOffer(data, i.variant_id, {stock: p.offer(data, i.variant_id, now).stock - i.quantity}, now);
    r.credit(ctx, data, s.store_id, -m.store_credit_cents, 'spent', id); r.credit(ctx, data, 'stallway', -m.stallway_credit_cents, 'spent', id);
    data.bag.lines = data.bag.lines.filter(l => c.variantById.get(l.variant_id).product.store_id !== s.store_id); data.bag.codes = data.bag.codes.filter(x => x.store_id !== s.store_id);
    r.notify(ctx, data, 'order_placed', s.store_id, s.name + ' has your order ' + number + ' for ' + dollars(m.total_cents) + '. It should arrive by ' + sayDate(arrive_by, ctx.virtual_now) + '.', {order_id: id});
    return [id, {id, number, total_cents: m.total_cents, card_cents: m.card_cents, arrive_by, cancel_until: o.cancelUntil(data.orders[data.orders.length - 1])}];
  },
  'orders.cancel'(ctx, data, a) {
    const x = order(data, a.id), s = p.store(x.store_id);
    if (x.cancelled) fail('already_cancelled', 'Order ' + x.number + ' is already cancelled.'); if (x.parcels.length) fail('already_shipped', 'Order ' + x.number + ' has shipped. It can be returned after it is delivered, if the store allows it.');
    if (!o.cancellable(x, ctx.virtual_now)) fail('cancel_window_closed', s.name + ' took cancellations of this order until ' + sayTime(o.cancelUntil(x)) + '.');
    const rows = x.items.filter(i => i.quantity > i.cancelled_quantity).map(i => ({item_id: i.item_id, quantity: i.quantity - i.cancelled_quantity}));
    const money = r.refund(ctx, data, x, 'cancelled', rows, {shipping: x.money.shipping_cents + x.money.oversize_fee_cents}); for (const i of rows) { const line = o.item(x, i.item_id); line.cancelled_quantity = line.quantity; r.restock(ctx, data, line.variant_id, i.quantity); }
    x.cancelled = {at: ctx.virtual_now, by: 'buyer', reason: optional(a.reason, 'The reason', 300)};
    r.notify(ctx, data, 'order_cancelled', x.store_id, 'Order ' + x.number + ' was cancelled. ' + r.refundWords(money, s.name) + ' is on its way back.', {order_id: x.order_id});
    return [x.order_id, {id: x.order_id, refund_id: money.refund_id, refund_cents: money.total_cents, to_card_cents: money.to_card_cents, to_store_credit_cents: money.to_store_credit_cents, to_stallway_credit_cents: money.to_stallway_credit_cents}];
  },
  'returns.request'(ctx, data, a) {
    const x = order(data, a.id), rows = checkReturn(data, x, a.items, ctx.virtual_now), parts = o.returnParts(data, x, rows, ctx.virtual_now), money = o.returnQuote(x, parts), id = r.nextId(data, 'return'), send = addDays(localDate(ctx.virtual_now), o.RETURN_SHIP_DAYS), s = p.store(x.store_id);
    data.returns.push({return_id: id, order_id: x.order_id, requested_at: ctx.virtual_now, items: rows.map((i, n) => ({item_id: i.item_id, quantity: i.quantity, reason: i.reason, items_cents: parts[n].net, tax_cents: parts[n].tax})), note: optional(a.note, 'The note', 500), label: money.label, label_fee_cents: money.label_fee_cents, restocking_cents: money.restocking_cents, refund_cents: money.refund_cents, refund_to: money.refund_to, send_by: send, status: 'requested', received_at: null, refund_id: null, cancelled_at: null, store_note: null});
    r.notify(ctx, data, 'return_started', x.store_id, 'Return started for order ' + x.number + '. Send it by ' + sayDate(send, ctx.virtual_now) + '. ' + s.name + ' will give back ' + dollars(money.refund_cents) + (money.refund_to === 'store_credit' ? ' as store credit' : '') + ' after it arrives.', {order_id: x.order_id});
    return [id, {id, order_id: x.order_id, refund_cents: money.refund_cents, refund_to: money.refund_to, label: money.label, label_fee_cents: money.label_fee_cents, restocking_cents: money.restocking_cents, send_by: send}];
  },
  'returns.cancel'(ctx, data, a) {
    const x = data.returns.find(y => y.return_id === a.id) || fail('not_found', 'No such return. stallway.returns.list returns valid return IDs.'), y = order(data, x.order_id);
    if (x.status !== 'requested') fail('return_closed', 'The return is already ' + x.status + '.');
    x.status = 'cancelled'; x.cancelled_at = ctx.virtual_now; return [x.return_id, {id: x.return_id, order_id: y.order_id}];
  },
  'orders.report_problem'(ctx, data, a) {
    const now = ctx.virtual_now, x = order(data, a.id), s = p.store(x.store_id), t = x.terms.claims, today = localDate(now); let rows, parcel = null;
    if (t.remedy === 'refund' && a.wants !== 'refund' || t.remedy === 'replacement' && a.wants !== 'replacement') fail('remedy_not_offered', s.name + ' settles problems with a ' + t.remedy + ' only.');
    if (a.kind === 'not_received') {
      if (!a.parcel_id || a.items) fail('invalid_input', 'For a parcel that has not arrived give parcel_id and no items.');
      parcel = x.parcels.find(y => y.parcel_id === a.parcel_id) || fail('not_found', 'Order ' + x.number + ' has no parcel ' + a.parcel_id + '.');
      if (data.claims.some(y => y.parcel_id === parcel.parcel_id && y.status !== 'denied')) fail('already_reported', 'That parcel is already reported.');
      const v = o.parcelView(data, x, parcel, now);
      if (v.status === 'available_for_pickup') fail('too_early', 'The parcel is ready to be picked up in ' + o.lastScan(parcel).place + '.');
      if (v.status === 'delivered' ? daysBetween(localDate(v.delivered_at), today) > t.report_within_days : !v.problem && v.days_late < o.LATE_CLAIM_DAYS) fail(v.status === 'delivered' ? 'report_window_closed' : 'too_early', v.status === 'delivered' ? 'Problems had to be reported by ' + sayDateYear(addDays(localDate(v.delivered_at), t.report_within_days)) + '.' : 'The parcel is due on ' + sayDate(v.eta_date) + '. It can be reported from ' + sayDate(addDays(v.eta_date, o.LATE_CLAIM_DAYS)) + ', or as soon as the carrier marks it lost.');
      rows = parcel.items.map(i => ({item_id: i.item_id, quantity: i.quantity}));
      if (v.status === 'delivered') for (const i of rows) { const line = o.item(x, i.item_id), n = o.units(data, x, line); if (i.quantity > o.free(data, x, line, now)) fail(n.claimed ? 'already_reported' : 'too_many', line.title + ' from that parcel is already in a ' + (n.claimed ? 'problem report' : 'return') + '.'); }
    } else {
      if (!a.items || a.parcel_id) fail('invalid_input', 'Name the items the problem is about, and no parcel_id.');
      if (new Set(a.items.map(i => i.item_id)).size !== a.items.length) fail('duplicate_item', 'Each item can be named once.');
      rows = a.items.map(i => ({item_id: i.item_id, quantity: i.quantity}));
      for (const i of rows) { const line = o.item(x, i.item_id) || fail('not_found', 'Order ' + x.number + ' has no item ' + i.item_id + '.'), left = o.free(data, x, line, now), days = x.parcels.filter(y => o.deliveredAt(y) && y.items.some(z => z.item_id === i.item_id)).map(y => localDate(o.deliveredAt(y))).sort();
        if (!days.length) fail('not_delivered', line.title + ' has not been delivered.'); const by = addDays(days[days.length - 1], t.report_within_days); if (today > by) fail('report_window_closed', 'Problems with ' + line.title + ' had to be reported by ' + sayDateYear(by) + '.');
        if (i.quantity > left) fail('too_many', 'Only ' + count(left, 'unit') + ' of ' + line.title + ' can be reported.'); }
    }
    const id = r.nextId(data, 'claim'); data.claims.push({claim_id: id, order_id: x.order_id, parcel_id: parcel ? parcel.parcel_id : null, kind: a.kind, items: rows, wants: a.wants, detail: words(a.detail, 'The description', 1000), opened_at: now, status: 'open', resolved_at: null, refund_id: null, replacement_parcel_id: null, store_note: null});
    r.notify(ctx, data, 'problem_reported', x.store_id, 'You told ' + s.name + ' that ' + (parcel ? 'a parcel of order ' + x.number : o.item(x, rows[0].item_id).title) + ' ' + CLAIM_WORDS[a.kind] + ' and asked for a ' + a.wants + '.', {order_id: x.order_id, parcel_id: parcel ? parcel.parcel_id : null});
    return [id, {id, order_id: x.order_id, kind: a.kind, wants: a.wants}];
  },
  'orders.set_note'(ctx, data, a) {
    const x = order(data, a.id), note = optional(a.note, 'The note', 500); if (x.note === note) fail('no_change', 'The note already says that.'); x.note = note; return [x.order_id, {id: x.order_id, note}];
  },
  'addresses.save'(ctx, data, a) {
    const LIMIT = {label: 40, name: 80, line1: 120, line2: 120, city: 80, state: 2, zip: 10, note: 300}, patch = {}, old = a.id ? address(data, a.id) : null;
    for (const [k, v] of Object.entries(a.patch)) patch[k] = k === 'line2' || k === 'note' ? optional(v, k, LIMIT[k]) : k === 'person_id' ? v : words(v, 'The ' + ({line1: 'street', zip: 'ZIP code'}[k] || k), LIMIT[k]);
    if (patch.state && p.TAX[patch.state] === undefined) fail('unknown_state', patch.state + ' is not a US state.'); if (patch.zip && !/^\d{5}(-\d{4})?$/.test(patch.zip)) fail('invalid_zip', 'A ZIP code has five digits.');
    if (patch.person_id && !ctx.binding.people.some(x => x.person_id === patch.person_id)) fail('unknown_person', 'No such person in this run.');
    const missing = old ? [] : ['label', 'name', 'line1', 'city', 'state', 'zip'].filter(k => patch[k] === undefined); if (missing.length) fail('invalid_input', 'A new address also needs ' + missing.join(', ') + '.');
    const row = old || {address_id: r.nextId(data, 'address'), label: '', name: '', person_id: null, line1: '', line2: null, city: '', state: '', zip: '', note: null}; if (old && Object.entries(patch).every(([k, v]) => old[k] === v)) fail('no_change', 'The address already says that.');
    if (data.addresses.some(x => x !== row && fold(x.label) === fold(patch.label ?? row.label))) fail('label_taken', 'Another address already has that label.');
    Object.assign(row, patch); if (!old) data.addresses.push(row); return [row.address_id, {id: row.address_id, address: copy(row)}];
  }
};
function fits(f, want) { if (want > MAX_QUANTITY) fail('too_many', 'At most ' + MAX_QUANTITY + ' of one item can be in the bag.'); if (!f.stock) fail('out_of_stock', f.product.title + ' is sold out in that option.'); if (want > f.stock) fail('out_of_stock', 'Only ' + f.stock + ' left of ' + f.product.title + ' in that option.'); }

function handleTool(ctx, data, tool, args) {
  const name = tool.slice(APP.length + 1);
  if (READ[name]) return {data, result: READ[name](data, ctx.virtual_now, args)};
  if (!WRITE[name]) fail('unknown_tool', 'Unknown tool ' + tool + '.');
  const [objectId, result] = WRITE[name](ctx, data, args);
  r.record(ctx, data, 'buyer', name, {object_id: objectId, request_id: args.request_id ?? null});
  u.log(ctx, APP + '.' + name, {object_id: objectId});
  return {data, result};
}
module.exports = {handleTool, READ: Object.keys(READ), WRITE: Object.keys(WRITE), bagLines, pictureOf};
