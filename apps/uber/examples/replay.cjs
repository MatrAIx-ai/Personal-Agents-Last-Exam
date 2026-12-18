'use strict';
const assert = require('node:assert/strict');
const {instant} = require('../src/domain.cjs');
const initialTime = require('../fixtures/clock.json').initial_time;
const scenarios = ['completed', 'free-cancellation', 'paid-cancellation', 'unavailable-retry'].map(id => require('./' + id + '.json'));
function subset(actual, expected) {
  if (expected && typeof expected === 'object' && !Array.isArray(expected)) {
    for (const [key, value] of Object.entries(expected)) subset(actual?.[key], value);
  } else assert.deepEqual(actual, expected);
}
function resolve(value, saved) {
  if (typeof value === 'string' && value.startsWith('@')) {
    const result = value.slice(1).split('.').reduce((v, key) => v?.[key], saved);
    assert.notEqual(result, undefined, 'Unknown scenario reference ' + value); return result;
  }
  if (Array.isArray(value)) return value.map(v => resolve(v, saved));
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, resolve(v, saved)]));
  return value;
}
async function replay(adapter, scenario) {
  const saved = {}, trace = [];
  for (const [index, step] of scenario.steps.entries()) {
    const at = instant(initialTime, step.at_s);
    let result;
    if (step.event) {
      result = await adapter.event({event_id: scenario.id + '-event-' + index, at, ...resolve(step.event, saved)});
    } else {
      await adapter.advance(at, scenario.id + '-clock-' + index);
      result = await adapter.call(step.tool, resolve(step.args, saved), scenario.id + '-call-' + index);
    }
    if (step.expect) subset(result, step.expect);
    if (step.save) saved[step.save] = result;
    trace.push({at, operation: step.tool || step.event.operation, result});
  }
  const final = await adapter.snapshot();
  assert.deepEqual(final.data.trips.map(t => t.status), scenario.expected.statuses);
  assert.deepEqual(final.data.trips.map(t => t.history.map(h => h.status)), scenario.expected.history);
  assert.deepEqual(final.data.receipts.map(r => r.amount_cents), scenario.expected.receipts_cents);
  assert.equal(final.data.receipts.length, final.data.trips.filter(t => ['completed', 'cancelled'].includes(t.status)).length);
  const history = await adapter.call('uber.rides.list', {}, scenario.id + '-history');
  assert.deepEqual(history.items, final.data.trips);
  return {data: final.data, virtual_now: final.virtual_now, trace};
}
module.exports = {scenarios, replay, subset};
