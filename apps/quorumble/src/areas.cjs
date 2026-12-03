'use strict';
// Area registry. Area modules load lazily so they may require this file at top level; cross-area calls go through
// area(name) inside function bodies, never top-level requires of another area.
const c = require('./common.cjs');
const timeRules = require('./time-rules.cjs');

const NAMES = ['meetings', 'history', 'recordings', 'summaries', 'sharing', 'lifecycle', 'account'];
let cache = null;
function modules() {
  if (!cache) cache = Object.fromEntries(NAMES.map(n => [n, require('./' + n + '.cjs')]));
  return cache;
}
const area = name => modules()[name];
const list = () => NAMES.map(area);
const AREAS = {[Symbol.iterator]: function* () {yield* list();}};

// Placeholder for an operation or event an area has not implemented yet: throws not_implemented and changes nothing.
function stub(name) {
  const fn = () => c.fail('not_implemented', name + ' is not implemented yet.');
  fn.stub = true;
  return fn;
}
const isStub = fn => !!(fn && fn.stub);

// Stores every time-rule transition due at ctx.virtual_now (src/time-rules.cjs). Every write and event calls it first;
// reads compute the same facts with recordingAt and storage without storing them.
const settle = (ctx, data) => timeRules.settle(ctx, data);

module.exports = {NAMES, AREAS, area, list, stub, isStub, settle};
