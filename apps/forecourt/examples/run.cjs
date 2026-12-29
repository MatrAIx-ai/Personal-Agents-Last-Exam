'use strict';
const { handleTool, validateSeed, applyEvent } = require('../plugin.cjs');
const ctx = {
  binding: require('../fixtures/binding.json'),
  virtual_now: require('../fixtures/clock.json').initial_time,
  role: 'agent',
};
let data = structuredClone(require('../fixtures/minimal.json'));
function call(name, args = {}) {
  const out = handleTool(ctx, data, 'forecourt.' + name, args);
  validateSeed(ctx, out.data);
  data = out.data;
  return out.result;
}
console.log('Before', call('account').available_balance);
console.log('Release A', call('release', { hold_id: 'H2' }));
console.log('Reserve C', call('reserve', { listing_id: 'F03', offer_id: 'F03-cash' }));
const event = require('./scenario.json');
ctx.virtual_now = event.at;
data = applyEvent({ ...ctx, role: 'infra' }, data, event);
console.log('After settlement', call('account').holds);
