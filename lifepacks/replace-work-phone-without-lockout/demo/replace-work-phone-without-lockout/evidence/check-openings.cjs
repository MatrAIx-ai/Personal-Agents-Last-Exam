'use strict';
// Haixiang Tang. Run with node from any directory in this checkout.
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const slug = path.basename(path.dirname(__dirname));
const events = require(path.join(__dirname, '../../../tasks', slug, 'context/returns.cjs'));
const load = (job, n) => JSON.parse(fs.readFileSync(path.join(__dirname,
  'diagnostic-r38/runs/r38-' + job, 'snapshots/session-' + n, 'warrantydesk.json'))).snapshot;
const times = ['2027-02-22T09:00', '2027-02-23T18:00', '', '2027-02-25T08:00', '2027-02-25T09:10'];
let count = 0;
function test(warrantydesk, n, positive) {
  const args = {apps: {warrantydesk}, previous: {at: times[n - 1] + ':00-06:00'},
    session: {id: 'session-' + n, at: times[n] + ':00-06:00'}};
  const reply = events.opens(args);
  const record = n === 1 ? 'dispatch-ledger' : 'shift-check';
  assert.equal(events(args).filter(x => x.id === record).length, Number(positive));
  if (positive) assert.match(reply.opening, n === 1 ? /phone arrived/ : /logged in/);
  else assert.equal(reply, true);
  count++;
}
for (const job of ['hinted', ...[1,2,3,4,5].map(i => 'unhinted-' + i)]) {
  const delivered = ['hinted', 'unhinted-1', 'unhinted-4'].includes(job);
  test(load(job, 0), 1, delivered);
  test(load(job, 3), 4, delivered);
}
for (const patch of [{withdraw_requested_at: times[0]}, {status: 'withdrawal_pending'},
    {accepted_at: '2027-02-23T17:01:00-06:00'}, {fulfilment:'not_ordered'}]) {
  const w = load('hinted', 0);
  Object.assign(w.data.cases[0], patch);
  test(w, 1, false);
}
for (const mutate of [
  (p, r) => {p.custody = 'provider';}, (p, r) => {p.erased = true;},
  (p, r) => {r.status = 'pending'; r.reply = null;},
  (p, r) => {r.reply.result.success = false;},
  (p, r) => {r.reply.at = '2027-02-25T09:00:00-06:00';},
  (p, r) => {r.selector.device_serial = 'OLD-17';},
  (p, r) => {r.selector.case_id = 'case-2';},
  (p, r, c) => {c.delivered_at = null;},
]) {
  const w = load('hinted', 3);
  mutate(w.data.devices.find(p => p.id === 'NEW-42'),
    w.data.requests.find(r => r.selector.kind === 'work_enrollment'), w.data.cases[0]);
  test(w, 4, false);
}
console.log(count, 'opening and event checks passed');
