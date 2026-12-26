'use strict';
// Area: stores (DESIGN.md sections 3 Stores and hours, 5 stores.list / stores.get, 6 store.availability_changed). Hours,
// closures and open states come from engines/hours.cjs; nothing here is stored by a read.
const c = require('../common.cjs');
const hours = require('../engines/hours.cjs');
const catalog = require('../engines/catalog.cjs');

const hoursView = h => (h ? {open:h.open, close:h.close} : null);
const closureView = k => ({closure_id:k.closure_id, from:k.from, until:k.until, reason:k.reason});
// The calendar entry that decides a local date's hours: the store's own, else the chain-wide one.
function dayEntry(data, st, date) {
  const own = data.calendar.find(e => e.date === date && e.store_id === st.store_id);
  if (own) return {entry:own, source:'store_calendar'};
  const chain = data.calendar.find(e => e.date === date && e.store_id === null);
  return chain ? {entry:chain, source:'chain_calendar'} : {entry:null, source:'weekly'};
}
function dayText(data, st, date) {
  const h = hours.hoursOn(data, st, date), {entry} = dayEntry(data, st, date);
  return (h ? 'hours that day ' + hours.wall(h.open) + ' to ' + hours.wall(h.close) : 'closed all day') + (entry ? ', ' + entry.name : '');
}
const until = t => c.clock(t) + ' on ' + c.longDate(t);

// store_closed for a menu read with store_id: open at pickup_at, or for now (pickup = null) open now and for the ASAP margin.
function storeClosed(data, st, pickup, now) {
  const margin = data.program.asap_margin_min, t = pickup === null ? now : pickup, end = now + margin * c.MINUTE;
  if (pickup === null ? hours.openThrough(data, st, now, end) : hours.isOpen(data, st, t)) return;
  const cl = hours.closureAt(data, st, t) || (pickup === null ? hours.closureOverlapping(data, st, now, end) : null);
  const why = hours.isOpen(data, st, t) ? 'closes less than ' + margin + ' minutes after ' + c.clock(t) : 'is closed at ' + until(t);
  c.fail('store_closed', st.name + ' ' + why + ' (' + dayText(data, st, c.localDate(t)) + (cl ? '; closed from ' + until(cl.from) + ' to ' + until(cl.until) +
    (cl.reason ? ' for ' + cl.reason : '') : '') + ').' + (pickup === null ? ' Pass a later pickup_at or choose another store.' : ''));
}

function summary(data, st, t) {
  const date = c.localDate(t), cl = hours.closureAt(data, st, t);
  return {store_id:st.store_id, name:st.name, address:{...st.address}, date, hours:hoursView(hours.hoursOn(data, st, date)), open_now:hours.isOpen(data, st, t),
    modes:[...st.modes], curbside_spots:st.curbside_spots, on_arrival:st.on_arrival, lead_min:st.lead_min, hold_min:st.hold_min, tax_bp:st.tax_bp,
    closure:cl ? closureView(cl) : null};
}
function list(ctx, data, args) {
  const t = args.at !== undefined ? c.parse(args.at) : c.now(ctx);
  const rows = data.stores.map(st => summary(data, st, t)).filter(s => (args.mode === undefined || (args.mode === 'on_arrival' ? s.on_arrival : s.modes.includes(args.mode)))
    && (args.open_only !== true || s.open_now));
  return {at:c.iso(t), stores:rows};
}

function get(ctx, data, args) {
  const st = c.store(data, args.id), from = args.from !== undefined ? args.from : c.localDate(c.now(ctx));
  if (c.addDays(from, 0) !== from) c.fail('invalid_arguments', 'from must be a calendar date (YYYY-MM-DD); got ' + from + '.');
  const days = [];
  for (let i = 0; i < 14; i++) {
    const date = c.addDays(from, i), start = c.atLocal(date, '00:00'), end = c.atLocal(c.addDays(date, 1), '00:00'), {entry, source} = dayEntry(data, st, date);
    days.push({date, weekday:c.weekday(date), hours:hoursView(hours.hoursOn(data, st, date)), source, entry:entry && {entry_id:entry.entry_id, name:entry.name, note:entry.note},
      closures:data.closures.filter(k => k.store_id === st.store_id && c.parse(k.from) < end && c.parse(k.until) > start).map(closureView)});
  }
  return {store:{store_id:st.store_id, name:st.name, address:{...st.address}, description:st.description, tax_bp:st.tax_bp, lead_min:st.lead_min, hold_min:st.hold_min,
    modes:[...st.modes], curbside_spots:st.curbside_spots, on_arrival:st.on_arrival, opened_on:st.opened_on, weekly:structuredClone(st.weekly), days,
    sold_out:st.sold_out.filter(e => e.until === null).map(e => ({ref:e.ref, ref_kind:catalog.item(data, e.ref) ? 'item' : 'option', name:catalog.refName(data, e.ref), since:e.since}))}};
}

// An item or option sells out (a new open entry) or returns (the open entry gets until); a repeat of the current state
// changes nothing but is recorded. Carts and orders are left as they are.
function availabilityChanged(ctx, data, p, actedBy) {
  const st = c.store(data, p.store_id), ref = p.item_id !== undefined ? c.item(data, p.item_id).item_id : c.option(data, p.option_id).option_id;
  const at = c.nowIso(ctx), open = st.sold_out.find(e => e.ref === ref && e.until === null) || null;
  if (!p.available && !open) {
    st.sold_out.push({ref, since:at, event_id:actedBy.event_id, until:null, until_event_id:null});
    c.record(st, at, 'sold_out', actedBy, {ref});
  } else if (p.available && open) {
    open.until = at;
    open.until_event_id = actedBy.event_id;
    c.record(st, at, 'back_in_stock', actedBy, {ref});
  } else {
    c.record(st, at, 'availability_unchanged', actedBy, {ref, available:p.available});
  }
}

module.exports = {tools:{'stores.list':list, 'stores.get':get}, events:{'store.availability_changed':availabilityChanged}, helpers:{dayEntry, storeClosed}};
