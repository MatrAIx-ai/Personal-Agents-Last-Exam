'use strict';
// Area: saved orders (DESIGN.md sections 3 Cart and saved orders, 5 saved.*; W5). A deleted saved order stays as a
// tombstone: hidden from views and lookups, not counted toward the limit, its ID never reused.
const c = require('../common.cjs');
const areas = require('../areas.cjs');
const catalog = require('../engines/catalog.cjs');

const active = data => data.saved.filter(s => s.deleted_at === null);
function view(data, s, today) {
  const {unavailable} = areas.area('menu').helpers;
  return {saved_id:s.saved_id, name:s.name, store_id:s.store_id, mode:s.mode, created_at:s.created_at, updated_at:s.updated_at,
    lines:s.lines.map((l, index) => {
      const why = unavailable(data, l, today);
      return {index, item_id:l.item_id, name:c.itemName(data, l.item_id), size:l.size, options:c.optionLines(data, l.options), removed:[...l.removed], qty:l.qty,
        label:l.label, for_name:l.for_name, person_ref:l.person_ref, unavailable:why !== null, unavailable_reason:why ? why.reason : null};
    })};
}
const list = (ctx, data) => ({saved:active(data).map(s => view(data, s, c.localDate(c.now(ctx))))});

// not_found (saved order, source order, store, a line's item) -> invalid_arguments -> limit_reached -> invalid_build.
function save(ctx, data, args, actedBy) {
  const at = c.nowIso(ctx), today = c.localDate(at), p = args.patch, src = p.source, {lineFields} = areas.area('cart').helpers;
  const target = args.id !== undefined ? c.savedOrder(data, args.id) : null;
  const from = !src ? null : src.kind === 'order' ? c.order(data, src.order_id).lines : src.kind === 'cart' ? data.cart.lines : src.lines;
  const lines = from && from.map(lineFields);
  for (const l of lines || []) {
    const it = c.item(data, l.item_id);
    if (catalog.discontinued(it, today)) c.fail('not_found', it.name + ' was discontinued on ' + it.discontinued_on + '.');
  }
  if (p.store_id !== undefined && p.store_id !== null) c.store(data, p.store_id);
  if (!target && (p.name === undefined || !src)) c.fail('invalid_arguments', 'A new saved order needs patch.name and patch.source (lines, cart or order); pass id to edit one.');
  if (lines && !lines.length) c.fail('invalid_arguments', 'A saved order needs at least one line; the ' + (src.kind === 'lines' ? 'line list' : src.kind) + ' given has none.');
  const max = data.program.saved_max, n = active(data).length;
  if (!target && n >= max) c.fail('limit_reached', 'You can keep at most ' + max + ' saved orders and have ' + n + '. Delete one first.');
  (lines || []).forEach((l, i) => {
    try {catalog.validateBuild(data, l, today);} catch (e) {if (e.code === 'invalid_build') c.fail('invalid_build', 'Line ' + (i + 1) + ': ' + e.message); throw e;}
  });
  const fields = [];
  const s = target || {saved_id:c.nextId(data, 'so'), name:p.name, lines, store_id:null, mode:null, created_at:at, updated_at:at, deleted_at:null, history:[]};
  if (target && p.name !== undefined) {s.name = p.name; fields.push('name');}
  if (target && lines) {s.lines = lines; fields.push('lines');}
  if (p.store_id !== undefined) {s.store_id = p.store_id; fields.push('store_id');}
  if (p.mode !== undefined) {s.mode = p.mode; fields.push('mode');}
  if (target) {
    s.updated_at = at;
    c.record(s, at, 'updated', actedBy, {fields});
  } else {
    data.saved.push(s);
    c.record(s, at, 'created', actedBy, {source:src.kind, order_id:src.kind === 'order' ? src.order_id : null});
  }
  return {saved:view(data, s, today), created:!target};
}

function remove(ctx, data, args, actedBy) {
  const at = c.nowIso(ctx), s = c.savedOrder(data, args.id);
  s.deleted_at = at;
  c.record(s, at, 'deleted', actedBy, null);
  return {saved_id:s.saved_id, deleted_at:at};
}

module.exports = {tools:{'saved.list':list, 'saved.save':save, 'saved.delete':remove}, events:{}};
