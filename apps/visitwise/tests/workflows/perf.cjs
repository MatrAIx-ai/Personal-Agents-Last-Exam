'use strict';
// Speed on the package catalog. A run keeps one App process, so a city's file is read once, on the first call that needs
// it. The limits asserted here are loose so slow CI hosts do not fail; tests/perf.cjs prints detailed timings.
const test = require('node:test');
const assert = require('node:assert/strict');
const packageData = require('../../src/data.cjs');
const {fixture, T} = require('./util.cjs');

const ms = fn => { const t = process.hrtime.bigint(); const out = fn(); return [Number(process.hrtime.bigint() - t) / 1e6, out]; };

test('perf: a 14-day search over a whole city stays fast on the largest one', t => {
  packageData.useCatalog(null);
  const {store} = packageData.get(), largest = [...store.metros.keys()].sort((a, b) => store.part(b).list.length - store.part(a).list.length)[0];
  const f = fixture({packaged: true, logging: false, validateEachCall: false}), args = {metro: largest, date_from: '2027-01-04', date_to: '2027-01-17'};
  const [first, out] = ms(() => f.call(T('search'), args)), warm = Array.from({length: 5}, () => ms(() => f.call(T('search'), args))[0]).sort((a, b) => a - b)[2];
  t.diagnostic(`${largest}: ${store.part(largest).list.length} clinicians, ${out.total} found; first ${first.toFixed(1)} ms, then ${warm.toFixed(1)} ms (with the harness's own checks)`);
  assert.ok(out.total > 100);
  assert.ok(first < 1500 && warm < 700, first + ' / ' + warm);
});
