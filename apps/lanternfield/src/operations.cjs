'use strict';
// Agent operations: the twenty-one lanternfield.* tools of the approved proposal. Reads never change data; every
// write is an explicit tool call. Core supplies the expected_version and request_id checks and rolls back a
// refused call; this module applies the business rule at the run's virtual now (ctx.virtual_now).
const { fail, copy } = require('./util.cjs');
const B = require('./booking.cjs');
const K = require('./catalog.cjs');
const R = require('./reviews.cjs');
const G = require('./guest.cjs');

const APP = 'lanternfield';
// Declared in the approved proposal but not built in this version (none).
const NOT_IMPLEMENTED = {};
const handlers = {
  'search.stays': K.search,
  'listings.get': K.get,
  'quotes.get': B.quote,
  'bookings.create': B.create,
  'bookings.list': B.list,
  'bookings.find': B.find,
  'bookings.change_preview': B.changePreview,
  'bookings.change': B.change,
  'bookings.cancel_preview': B.cancelPreview,
  'bookings.cancel': B.cancel,
  'reviews.create': R.create,
  'messages.list': G.messagesList,
  'messages.send': G.messagesSend,
  'wishlists.list': G.wishlistsList,
  'wishlists.update': G.wishlistsUpdate,
  'account.get': G.accountGet,
  'experiences.search': K.experiencesSearch,
  'experiences.get': K.experiencesGet,
  'services.search': K.servicesSearch,
  'services.get': K.servicesGet,
  'host.summary': G.hostSummary
};
const READS = new Set(['search.stays', 'listings.get', 'quotes.get', 'bookings.list', 'bookings.find', 'bookings.change_preview', 'bookings.cancel_preview', 'messages.list', 'wishlists.list', 'account.get', 'experiences.search', 'experiences.get', 'services.search', 'services.get', 'host.summary']);

function handleTool(ctx, data, name, args) {
  if (!name.startsWith(APP + '.')) fail('unknown_tool', `Unknown tool ${name}.`);
  const suffix = name.slice(APP.length + 1);
  if (NOT_IMPLEMENTED[suffix]) fail('not_implemented', `${name} is declared but not implemented in this version.`);
  const h = handlers[suffix];
  if (!h) fail('unknown_tool', `Unknown tool ${name}.`);
  if (!ctx.virtual_now || Number.isNaN(Date.parse(ctx.virtual_now))) fail('invalid_configuration', 'Virtual now is missing.');
  const view = READS.has(suffix) ? copy(data) : data;
  const result = h(view, ctx.virtual_now, args, ctx);
  return { data, result };
}
module.exports = { handleTool, handlers, READS, NOT_IMPLEMENTED };
