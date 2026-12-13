'use strict';
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const plugin = require('../plugin.cjs');
const { READS } = require('../src/operations.cjs');
const { PROJECTION } = require('../src/util.cjs');
const { applyDueTimers, hasDueTimers } = require('../src/timers.cjs');
const binding = require('../fixtures/binding.json');

const hash = data => createHash('sha256').update(JSON.stringify(data)).digest('hex');
const outcome = run => { try { return { result: run() }; } catch (e) { if (!e.code || e instanceof assert.AssertionError) throw e; return { code: e.code, message: e.message }; } };

function objectsOf(value, found = new Set()) {
  if (value === null || typeof value !== 'object' || found.has(value)) return found;
  found.add(value);
  for (const key of Reflect.ownKeys(value)) objectsOf(value[key], found);
  return found;
}

function fullCopyRead(ctx, data, name, args) {
  const copy = structuredClone(data);
  copy[PROJECTION] = true;
  const applied = applyDueTimers(copy, ctx.virtual_now).length;
  return { applied, outcome: outcome(() => READS[name](ctx, copy, args)) };
}

function reader(run = 'plateway-reads') {
  const seen = { reads: 0, due: 0, not_due: 0, refused: 0, names: new Set() };
  function read(data, now, name, args = {}) {
    const ctx = { app_id: 'plateway', run_id: run, role: 'agent', virtual_now: now, binding };
    const label = name + ' ' + JSON.stringify(args) + ' at ' + now;
    const before = hash(data);
    const full = fullCopyRead(ctx, data, name, structuredClone(args));
    const actual = outcome(() => plugin.handleTool(ctx, data, name, structuredClone(args)).result);
    assert.equal(hash(data), before, label + ': the read changed the stored state');
    assert.equal(Object.hasOwn(data, PROJECTION), false, label + ': the read marked the stored state as a projection');
    assert.deepEqual(actual, full.outcome, label + ': the result differs from a read of a full copy');
    assert.equal(hasDueTimers(data, now), full.applied > 0, label + ': hasDueTimers disagrees with applyDueTimers');
    const held = objectsOf(data);
    assert.ok([...objectsOf(actual)].every(one => !held.has(one)), label + ': the result shares an object with the stored state');
    seen.reads += 1;
    seen[full.applied ? 'due' : 'not_due'] += 1;
    if (actual.code) seen.refused += 1;
    seen.names.add(name);
    return actual;
  }
  return { seen, read };
}
module.exports = { reader, READS };
