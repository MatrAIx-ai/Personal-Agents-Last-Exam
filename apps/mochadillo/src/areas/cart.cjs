'use strict';
// Area: cart (DESIGN.md sections 3 Cart and saved orders, 5 cart.*). The cart has no store: builds are checked on today's
// local date (discontinued items and options), while seasons and sold-out marks are flags for a store and pickup time.
const c = require('../common.cjs');
const areas = require('../areas.cjs');
const catalog = require('../engines/catalog.cjs');

const LABELS = ['label', 'for_name', 'person_ref'];
const stored = data => ({lines:structuredClone(data.cart.lines), line_count:data.cart.lines.length, updated_at:data.cart.updated_at});
// The build and label fields of a cart, saved or order line, labels null when absent.
const lineFields = l => ({item_id:l.item_id, size:l.size, options:l.options.map(o => ({option_id:o.option_id, qty:o.qty})), removed:[...l.removed], qty:l.qty,
  ...Object.fromEntries(LABELS.map(k => [k, l[k] === undefined ? null : l[k]]))});
function liveItem(data, itemId, date) {
  const it = c.item(data, itemId);
  if (catalog.discontinued(it, date)) c.fail('not_found', it.name + ' was discontinued on ' + it.discontinued_on + '.');
  return it;
}
function room(data, adding) {
  const max = data.program.cart_max_lines, n = data.cart.lines.length;
  if (n + adding > max) c.fail('limit_reached', 'The cart holds at most ' + max + ' lines; it has ' + n + (adding > 1 ? ' and this would add ' + adding : '') + '. Remove a line first.');
}
function append(data, line, at) {
  const full = {line_id:c.nextId(data, 'cl'), ...lineFields(line), added_at:at};
  data.cart.lines.push(full);
  return full.line_id;
}

function get(ctx, data, args) {
  const now = c.now(ctx), today = c.localDate(now), st = args.store_id !== undefined ? c.store(data, args.store_id) : null;
  const pickup = args.pickup_at !== undefined ? c.parse(args.pickup_at) : now, pl = catalog.priceListOn(data, today);
  let subtotal = 0;
  const lines = data.cart.lines.map(l => {
    let unit = null;
    try {unit = catalog.unitCents(data, l, today);} catch (e) {if (!e.code) throw e;}
    if (unit !== null) subtotal += unit * l.qty;
    return {line_id:l.line_id, item_id:l.item_id, name:c.itemName(data, l.item_id), size:l.size, options:c.optionLines(data, l.options), removed:[...l.removed], qty:l.qty,
      label:l.label, for_name:l.for_name, person_ref:l.person_ref, added_at:l.added_at, unit_cents:unit, price_cents:unit === null ? null : unit * l.qty,
      allergens:catalog.allergens(data, l), flags:catalog.availability(data, st, l, pickup).flags};
  });
  return {price_list_id:pl.price_list_id, store_id:st ? st.store_id : null, pickup_at:c.iso(pickup), line_count:lines.length, subtotal_cents:subtotal,
    updated_at:data.cart.updated_at, lines};
}

// not_found -> limit_reached (12 lines) -> invalid_build.
function addLine(ctx, data, args, actedBy) {
  const at = c.nowIso(ctx), today = c.localDate(at);
  liveItem(data, args.item_id, today);
  room(data, 1);
  const b = catalog.validateBuild(data, {...args, label:args.label === undefined ? null : args.label}, today);
  const lineId = append(data, {...args, qty:b.qty}, at);
  data.cart.updated_at = at;
  c.record(data.cart, at, 'line_added', actedBy, {line_id:lineId, item_id:args.item_id});
  return {line_id:lineId, cart:stored(data)};
}

// The patched fields change; the merged line is checked as a build of its (possibly new) item. Same ID and position.
function updateLine(ctx, data, args, actedBy) {
  const at = c.nowIso(ctx), line = c.cartLine(data, args.id), p = args.patch;
  const next = lineFields(Object.assign(lineFields(line), p));
  catalog.validateBuild(data, next, c.localDate(at));
  Object.assign(line, next);
  data.cart.updated_at = at;
  c.record(data.cart, at, 'line_updated', actedBy, {line_id:line.line_id, fields:Object.keys(p)});
  return {line_id:line.line_id, cart:stored(data)};
}

function removeLine(ctx, data, args, actedBy) {
  const at = c.nowIso(ctx), line = c.cartLine(data, args.id);
  data.cart.lines.splice(data.cart.lines.indexOf(line), 1);
  data.cart.updated_at = at;
  c.record(data.cart, at, 'line_removed', actedBy, {line_id:line.line_id, item_id:line.item_id});
  return {line_id:line.line_id, cart:stored(data)};
}

// not_found -> limit_reached. Lines whose item or an option is discontinued today are skipped and listed (0-based index);
// seasonal and sold-out lines are added for the preview to flag.
function addFrom(ctx, data, args, actedBy) {
  const at = c.nowIso(ctx), today = c.localDate(at), {unavailable} = areas.area('menu').helpers;
  const saved = data.saved.find(s => s.saved_id === args.id && s.deleted_at === null) || null, order = saved ? null : c.find(data.orders, 'order_id', args.id);
  if (!saved && !order) c.fail('not_found', 'There is no saved order or order ' + args.id + ' in this account.');
  const keep = [], skipped = [];
  (saved || order).lines.forEach((l, index) => {
    const why = unavailable(data, l, today);
    if (why) skipped.push({index, item_id:l.item_id, reason:why.reason, option_id:why.option_id});
    else keep.push(l);
  });
  room(data, keep.length);
  const added = keep.map(l => append(data, l, at));
  data.cart.updated_at = at;
  c.record(data.cart, at, 'lines_added', actedBy, {source_id:args.id, added, skipped:skipped.map(s => s.index)});
  return {added, skipped, cart:stored(data)};
}

module.exports = {tools:{'cart.get':get, 'cart.add_line':addLine, 'cart.update_line':updateLine, 'cart.remove_line':removeLine, 'cart.add_from':addFrom},
  events:{}, helpers:{lineFields}};
