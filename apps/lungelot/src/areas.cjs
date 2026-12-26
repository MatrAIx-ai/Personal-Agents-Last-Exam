'use strict';
// Area registry. An area module src/areas/<name>.cjs exports {tools, events}: handlers keyed by the operation without the
// "lungelot." prefix. Read handler (ctx, data, args) -> result, where data is the effective state at the clock (a deep
// copy); write handler (ctx, data, args, trace) -> result; event handler (ctx, data, payload, trace). trace is {request_id}
// for a tool write and {event_id, party} for an event. An operation whose module or handler is missing answers
// not_implemented. Modules load on first use, so an area may require this file at top level and reach another area only
// through area(name) inside a function body.
const fs = require('node:fs'), path = require('node:path');
const c = require('./common.cjs');

const TOOL_AREAS = {
  'account.get':'account',
  'agreement.get':'agreement',
  'billing.list':'billing', 'billing.schedule':'billing', 'billing.receipt':'billing', 'billing.pay':'billing', 'billing.set_default_method':'billing',
  'plan.quote':'plan', 'plan.change':'plan', 'plan.withdraw_change':'plan',
  'household.list':'household', 'household.add':'household', 'household.remove':'household',
  'freeze.list':'freeze', 'freeze.quote':'freeze', 'freeze.request':'freeze', 'freeze.end':'freeze',
  'cancel.quote':'cancel', 'cancel.request':'cancel', 'cancel.reverse':'cancel',
  'guests.list':'guests', 'guests.issue':'guests', 'guests.cancel':'guests',
  'visits.list':'visits', 'visits.check_in':'visits',
  'clubs.list':'clubs',
  'notices.list':'notices',
  'pt.list':'pt', 'pt.slots':'pt', 'pt.ics':'pt', 'pt.book':'pt', 'pt.cancel':'pt'
};
const EVENT_AREAS = {
  'checkin.recorded':'visits', 'dues.charged':'billing', 'annual_fee.charged':'billing', 'price.change_notice':'agreement', 'club.hours_changed':'clubs',
  'pt.trainer_cancelled':'pt', 'freeze.processed':'freeze', 'cancellation.processed':'cancel', 'guest.visit_recorded':'guests'
};
const AREA_NAMES = [...new Set([...Object.values(TOOL_AREAS), ...Object.values(EVENT_AREAS)])];
const loaded = new Map();
function area(name) {
  if (!AREA_NAMES.includes(name)) throw new Error('Unknown area ' + name + '.');
  if (!loaded.has(name)) {
    const file = path.join(__dirname, 'areas', name + '.cjs');
    loaded.set(name, fs.existsSync(file) ? require(file) : {});
  }
  return loaded.get(name);
}
// not_implemented is not a business code (src/errors.cjs), so the stub sets the code itself; Core reports it as the status.
function stub(op) {
  return () => {throw Object.assign(new Error(c.PREFIX + op + ' is not implemented yet.'), {code:'not_implemented'});};
}
// {area, fn, stub} for an operation, or null when the operation is unknown.
function lookup(table, kind, op) {
  const name = Object.hasOwn(table, op) ? table[op] : null;
  if (!name) return null;
  const fn = (area(name)[kind] || {})[op];
  return typeof fn === 'function' ? {area:name, fn, stub:false} : {area:name, fn:stub(op), stub:true};
}
const tool = op => lookup(TOOL_AREAS, 'tools', op);
const event = op => lookup(EVENT_AREAS, 'events', op);

module.exports = {TOOL_AREAS, EVENT_AREAS, AREA_NAMES, area, tool, event};
