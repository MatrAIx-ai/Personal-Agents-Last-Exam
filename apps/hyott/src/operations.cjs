'use strict';
// Agent operations. Reads never change data; every write is an explicit tool call. The Core supplies the
// expected_version and request_id checks; this module only applies the business rule.
const { fail, copy, localDate } = require('./util.cjs');
const C = require('./catalog.cjs');
const P = require('./pricing.cjs');

const APP = 'hyott';
const B = require('./booking.cjs');
// Declared in the approved proposal but not built in this version. Calls return not_implemented and change nothing.
const NOT_IMPLEMENTED = {};

const reservationView = r => copy(r);
// Tools that only read: they see the account as of now (stays past check-out completed) on a copy.
const READS = new Set(['hotels.search', 'catalog.get', 'hotels.quote', 'account.get', 'reservations.list', 'reservations.find', 'reservations.cancel_preview', 'reservations.modify_preview']);
function account(d, now, ctx) {
  const person = ctx.binding.people.find(p => p.person_id === d.owner_person_id);
  const tier = P.tierById(d.member.tier);
  const count = s => d.reservations.filter(r => r.status === s).length;
  return {
    account_id: d.account_id, as_of: now, program: P.rules().program,
    member: { ...copy(d.member), person_name: person?.name || null, tier_name: tier.name, tier_bonus_pct: tier.bonusPct },
    ledger: copy(d.ledger).reverse(), guest_profiles: copy(d.guest_profiles), preferences: copy(d.preferences),
    reservations: { upcoming: count('upcoming'), completed: count('completed'), cancelled: count('cancelled') }
  };
}
function list(d, a, now) {
  const today = now ? localDate(now) : null;
  let rows = d.reservations;
  if (a.status) rows = rows.filter(r => r.status === a.status);
  if (a.city) { const c = C.cityOrFail(a.city); rows = rows.filter(r => r.city_id === c.city_id); }
  rows = rows.slice().sort((x, y) => (y.check_in < x.check_in ? -1 : y.check_in > x.check_in ? 1 : 0));
  return { total: rows.length, reservations: rows.map(reservationView) };
}
function find(d, a, now) {
  const r = d.reservations.find(x => x.confirmation_code.toUpperCase() === a.confirmation_code.trim().toUpperCase());
  if (!r || r.guest.last_name.toLowerCase() !== a.last_name.trim().toLowerCase()) fail('not_found', 'No reservation matches that confirmation number and last name.');
  return { reservation: reservationView(r) };
}

const handlers = {
  'hotels.search': (d, now, a) => C.search(a, d, now),
  'catalog.get': (d, now, a) => C.catalog(a, d, now),
  'hotels.quote': (d, now, a) => C.quote(a, d, now),
  'account.get': (d, now, a, ctx) => ({ account: account(d, now, ctx) }),
  'reservations.list': (d, now, a) => list(d, a, now),
  'reservations.find': (d, now, a) => find(d, a, now),
  'reservations.create': (d, now, a) => B.create(d, now, a),
  'reservations.cancel_preview': (d, now, a) => B.cancelPreview(d, now, a),
  'reservations.cancel': (d, now, a) => B.cancel(d, now, a),
  'reservations.modify_preview': (d, now, a) => B.modifyPreview(d, now, a),
  'reservations.modify': (d, now, a) => B.modify(d, now, a)
};

function handleTool(ctx, data, name, args) {
  if (!name.startsWith(APP + '.')) fail('unknown_tool', `Unknown tool ${name}.`);
  const suffix = name.slice(APP.length + 1);
  if (NOT_IMPLEMENTED[suffix]) fail('not_implemented', `${name} is declared but not implemented in this version. ${NOT_IMPLEMENTED[suffix]}`);
  if (!ctx.virtual_now || Number.isNaN(Date.parse(ctx.virtual_now))) fail('invalid_configuration', 'Virtual now is missing.');
  const h = handlers[suffix];
  if (!h) fail('unknown_tool', `Unknown tool ${name}.`);
  const view = READS.has(suffix) ? B.settle(copy(data), ctx.virtual_now) : B.settle(data, ctx.virtual_now);
  const result = h(view, ctx.virtual_now, args, ctx);
  return { data, result };
}

module.exports = { handleTool, NOT_IMPLEMENTED };
