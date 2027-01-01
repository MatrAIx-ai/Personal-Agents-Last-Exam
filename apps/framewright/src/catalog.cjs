'use strict';
// Workflow 1, reads: the account, the frame list with its filters, one frame, and the saved colors.
const c = require('./common.cjs');
const lenses = require('./lenses.cjs');
const {WORDS} = c;

const favoriteOf = (data, frameId, colorId) => data.favorites.find(v => v.frame_id === frameId && v.color_id === colorId) || null;
function colorView(data, f, x) {
  const v = favoriteOf(data, f.frame_id, x.color_id);
  return {...c.copy(x), stock_label:c.stockLabel(x.stock), available:c.available(x), favorite_id:v ? v.favorite_id : null, measurements_label:c.measurements(x), ...c.priceLabels(x)};
}
const sizeLabel = f => WORDS.size[f.size];
function summary(data, f) {
  return {id:f.frame_id, frame_id:f.frame_id, brand:f.brand, name:f.name, shape:f.shape, shape_label:WORDS.shape[f.shape], material_label:c.materialLabel(f), size:f.size, size_label:sizeLabel(f),
    price_cents:f.price_cents, list_price_cents:f.list_price_cents, ...c.priceLabels(f), badges:c.copy(f.badges), rating:f.rating, review_count:f.review_count, rating_label:c.ratingLabel(f), available:f.colors.some(c.available), colors:f.colors.map(x => colorView(data, f, x))};
}
function frameView(data, f) {
  return {id:f.frame_id, ...c.copy(f), colors:f.colors.map(x => colorView(data, f, x)), shape_label:WORDS.shape[f.shape], material_label:c.materialLabel(f), rim_label:f.rim === null ? 'Not stated' : WORDS.rim[f.rim], size_label:sizeLabel(f),
    measurements_label:c.measurements(f), ...c.priceLabels(f), gender_label:f.gender === null ? null : WORDS.gender[f.gender], rating_label:c.ratingLabel(f), rx_range_label:(s => s[0].toUpperCase() + s.slice(1))(c.rxRangeLabel(f.rx_range)), available:f.colors.some(c.available)};
}
function favoriteView(data, v) {
  const f = c.frame(data, v.frame_id), x = c.color(f, v.color_id);
  return {id:v.favorite_id, ...c.copy(v), brand:f.brand, name:f.name, color_name:x.name, color_family:x.family, price_cents:x.price_cents, list_price_cents:x.list_price_cents, ...c.priceLabels(x), stock:c.copy(x.stock), stock_label:c.stockLabel(x.stock), available:c.available(x), picture:x.picture};
}

const account = (ctx, data) => ({account:{id:data.account_id, account_id:data.account_id, customer:c.copy(data.account.customer), favorites:data.favorites.length, prescriptions:data.prescriptions.length, bag:data.cart.lines.filter(lenses.inBag).length, drafts:data.cart.lines.filter(l => !lenses.inBag(l)).length,
  orders:data.orders.length, open_orders:data.orders.filter(o => !['delivered', 'cancelled'].includes(o.status)).length, returns:data.returns.length,
  insurance:data.insurance ? c.plan(data, data.insurance.plan_id).name + ': ' + data.insurance.result.replace(/_/g, ' ') : null, wearers:c.copy(data.wearers),
  require_user_confirmation:data.settings.require_user_confirmation, timezone:data.settings.timezone, signed_out:data.account.signed_out}});
const paymentMethods = (ctx, data) => ({payment_methods:data.payment_methods.map(m => ({id:m.payment_method_id, ...c.copy(m), label:m.brand + ' ending in ' + m.last4}))});

// Each filter is a test on one frame. A color filter, and in_stock_only, look at the frame's colors.
const FILTERS = {
  shape:(f, v) => f.shape === v,
  material:(f, v) => f.material_family === v,
  color:(f, v) => f.colors.some(x => x.family === v),
  size:(f, v) => f.size === v,
  brand:(f, v) => f.brand.toLowerCase() === v.toLowerCase()
};
const FACETS = {
  shape:f => [[f.shape, WORDS.shape[f.shape]]],
  material:f => f.material_family === null ? [] : [[f.material_family, WORDS.material[f.material_family]]],
  color:f => [...new Set(f.colors.map(x => x.family))].map(v => [v, WORDS.color[v]]),
  size:f => [[f.size, WORDS.size[f.size]]],
  brand:f => [[f.brand, f.brand]]
};
// recommended is the store's own order: the order of the catalogue.
const SORTS = {
  recommended:null,
  price_low:(a, b) => a.price_cents - b.price_cents,
  price_high:(a, b) => b.price_cents - a.price_cents,
  rating:(a, b) => (b.rating ?? -1) - (a.rating ?? -1) || b.review_count - a.review_count,
  newest:(a, b) => b.listed_on.localeCompare(a.listed_on)
};
// What a customer may type about a frame: its brand, model, shape and material, and each colour's name, colour family and
// barcode. Letters and digits only, so "rayban" finds Ray-Ban and "VE-1287" finds VE1287: each field is squeezed on its own, and a
// typed word must lie inside one field.
const squeeze = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '');
const searchText = f => [f.brand, f.maker, f.name, f.model_code, WORDS.shape[f.shape], f.material, f.material_family === null ? null : WORDS.material[f.material_family],
  ...f.colors.flatMap(x => [x.name, ...x.name.split(/[^A-Za-z0-9]+/), WORDS.color[x.family], x.code, x.sku, x.gtin])].filter(Boolean).map(squeeze).filter(Boolean).join(' ');
function framesSearch(ctx, data, args) {
  const words = (args.query || '').split(/\s+/).map(squeeze).filter(Boolean);
  if (args.price_min_cents !== undefined && args.price_max_cents !== undefined && args.price_min_cents > args.price_max_cents) c.fail('invalid_arguments', 'price_min_cents is above price_max_cents.');
  const base = f => {
    const text = searchText(f);
    return words.every(w => text.includes(w)) && (args.price_min_cents === undefined || f.price_cents >= args.price_min_cents) && (args.price_max_cents === undefined || f.price_cents <= args.price_max_cents)
      && (!args.in_stock_only || f.colors.some(c.available));
  };
  const chosen = Object.keys(FILTERS).filter(k => args[k] !== undefined);
  const passes = (f, except) => base(f) && chosen.every(k => k === except || FILTERS[k](f, args[k]));
  // A filter's own values are counted with every other filter applied, so the customer sees what choosing each would give.
  const facets = {};
  for (const k of Object.keys(FACETS)) {
    const counts = new Map();
    for (const f of data.frames) if (passes(f, k)) for (const [value, label] of FACETS[k](f)) counts.set(value, {value, label, count:(counts.get(value) || {count:0}).count + 1});
    facets[k] = [...counts.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
  }
  const sort = args.sort || 'recommended';
  const found = data.frames.filter(f => passes(f, null));
  if (SORTS[sort]) found.sort((a, b) => SORTS[sort](a, b) || a.frame_id.localeCompare(b.frame_id));
  const pageSize = args.page_size || 24, pages = Math.max(1, Math.ceil(found.length / pageSize)), page = Math.min(args.page || 1, pages);
  return {frames:found.slice((page - 1) * pageSize, page * pageSize).map(f => summary(data, f)), total:found.length, page, page_size:pageSize, pages, sort, facets};
}
const framesGet = (ctx, data, args) => ({frame:frameView(data, c.frame(data, args.id))});
const favoritesList = (ctx, data) => ({favorites:data.favorites.map((v, i) => [v, i]).sort((a, b) => c.parse(b[0].added_at) - c.parse(a[0].added_at) || b[1] - a[1]).map(([v]) => favoriteView(data, v))});

module.exports = {account, paymentMethods, framesSearch, framesGet, favoritesList, favoriteView, favoriteOf};
