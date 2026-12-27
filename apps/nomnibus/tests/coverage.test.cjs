'use strict';
// Coverage report (proposal §4 check) on the minimal fixture: dated types, a staged event apart, gaps only on closures; the CLI exits 1
// when a seed holds activity after its clock. Pure functions only (no Core process); never regenerates the dataset.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {report, main} = require('../scripts/coverage-report.cjs');
const minimal = require('../fixtures/minimal.json');

const CLOCK = '2026-12-02T09:00:00-06:00';
const staged = {event_id:'evt-cov-1', at:'2026-12-02T12:41:00-06:00', operation:'nomnibus.order.status', payload:{order_id:'ord-2026-12-02', kind:'delivered'}};

test('coverage report: proposal date fields typed by column, the staged event apart, gaps only on closures', () => {
  const r = report({seeds:[{label:'t', scope:'evaluation dataset (test)', clock:CLOCK, seed:{path:'minimal', sha256:'-', bytes:0, json:minimal},
    schedule:{path:'s', sha256:'-', bytes:0, json:{events:[staged]}}}]}), s = r.seeds[0], type = name => s.types.find(t => t.type === name);
  assert.equal(r.passed, true);
  assert.equal(s.types.filter(t => t.proposal_date_field).length, 13);
  assert.deepEqual([type('order').column, type('delivery').column, type('event:order.status:delivered').entries], ['calendar', 'activity', 1]);
  assert.ok(type('day').after_clock === 0 && type('day').latest > CLOCK.slice(0, 10), 'delivery dates may follow the clock');
  assert.equal(s.per_month['2026-12'].staged, 1);
  assert.equal(s.gaps.closures_in_window, 19);
  assert.deepEqual(s.gaps.days.missing_business_days, []);
});

test('coverage report: the CLI exits 1 when a notice is dated after the clock', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nomnibus-coverage-'));
  try {
    const late = structuredClone(minimal), n = late.notices[late.notices.length - 1];
    n.created_at = '2026-12-02T10:00:00-06:00';
    fs.writeFileSync(path.join(dir, 'late.json'), JSON.stringify(late));
    assert.equal(await main(['--seed', path.join(dir, 'late.json'), '--clock', CLOCK, '--out', dir, '--no-core']), 1);
    const r = JSON.parse(fs.readFileSync(path.join(dir, 'coverage.json'), 'utf8'));
    assert.deepEqual(r.seeds[0].checks.activity_not_after_clock.violations.map(v => v.id), [n.notice_id]);
  } finally {fs.rmSync(dir, {recursive:true, force:true});}
});
