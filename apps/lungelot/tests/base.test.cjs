'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const zone = require('../src/zone.cjs');
const money = require('../src/money.cjs');
const ids = require('../src/ids.cjs');
const schema = require('../src/schema.cjs');

test('America/Denver offsets change on 2026-03-08 and 2026-11-01', () => {
  assert.equal(zone.iso('2026-03-08T08:59:59Z'), '2026-03-08T01:59:59-07:00');
  assert.equal(zone.iso('2026-03-08T09:00:00Z'), '2026-03-08T03:00:00-06:00');
  assert.equal(zone.iso('2026-11-01T07:59:59Z'), '2026-11-01T01:59:59-06:00');
  assert.equal(zone.iso('2026-11-01T08:00:00Z'), '2026-11-01T01:00:00-07:00');
  assert.equal(zone.iso(zone.atLocal('2026-03-08', '02:30')), '2026-03-08T03:30:00-06:00');
  assert.equal(zone.iso(zone.atLocal('2026-11-01', '01:30')), '2026-11-01T01:30:00-06:00');
  assert.equal(zone.daysBetween('2026-03-05', '2026-04-05'), 31);
  assert.equal(zone.longDate('2027-01-05'), 'January 5, 2027');
});

test('proration rounds once on the summed monthly total', () => {
  assert.equal(money.prorateTotal([3599, 1499, 1499], 18, 28), 4241);
  assert.equal([3599, 1499, 1499].reduce((s, c) => s + money.prorate(c, 18, 28), 0), 4242);
  assert.equal(money.format(4241 - 1000), '$32.41');
});

test('a cancellation confirmation number has the LGC pattern and is derived', () => {
  const a = ids.confirmation('LGC', 'acct-nadia', 'cxl-nadia-20261118', 'req-cancel-1');
  assert.match(a, new RegExp(ids.PATTERNS.cancellation_confirmation));
  assert.equal(ids.confirmation('LGC', 'acct-nadia', 'cxl-nadia-20261118', 'req-cancel-1'), a);
  assert.notEqual(ids.confirmation('LGC', 'acct-nadia', 'cxl-nadia-20261118', 'req-cancel-2'), a);
});

test('the package validator copy accepts and rejects a tiny schema', () => {
  const valid = schema.compile({type:'object', properties:{at:{type:'string', format:'date-time'}}, required:['at'],
    additionalProperties:false}, __dirname);
  assert.equal(valid({at:'2026-11-18T09:00:00-07:00'}), true);
  assert.equal(valid({at:'2026-11-18'}), false);
  const runtime = path.resolve(__dirname, '../../..', schema.SOURCE);
  if (fs.existsSync(runtime)) {
    const text = fs.readFileSync(runtime, 'utf8'), own = fs.readFileSync(require.resolve('../src/schema.cjs'), 'utf8');
    const block = text.slice(text.indexOf('const fs=require'), text.indexOf('module.exports={compile};'));
    assert.equal(own.slice(own.indexOf(schema.MARKERS.begin) + schema.MARKERS.begin.length, own.indexOf(schema.MARKERS.end)), block);
  }
});
