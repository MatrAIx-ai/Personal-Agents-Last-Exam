'use strict';
// App-owned domain utilities. No persistence, authentication or platform runtime.
const fail = (code, message, extra) => { throw Object.assign(new Error(message), {code}, extra || {}); };
const copy = value => structuredClone(value);
// A named entry of a lookup table. Names every object inherits, such as
// "constructor", are not entries.
const entry = (table, name) => Object.hasOwn(table, name) ? table[name] : undefined;
// The account this instance serves must be the one the trusted binding names.
function references(ctx, data) {
  const person = ctx.binding.people.some(p => p.person_id === data.owner_person_id);
  const account = ctx.binding.accounts.some(a => a.app_id === ctx.app_id && a.account_id === data.account_id && a.owner_person_id === data.owner_person_id);
  if (!person || !account) fail('invalid_seed', 'Account and owner must exist in the supplied binding.');
}
module.exports = {fail, copy, entry, references};
