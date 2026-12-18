'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const minimal = require('../fixtures/minimal.json');
const {report} = require('../scripts/coverage-report.cjs');

const CLOCK = '2026-11-30T08:00:00-07:00';
const full = (patch = () => {}, events = []) => {
  const json = structuredClone(minimal);
  patch(json);
  return report({seeds:[{label:'t', scope:'test', clock:CLOCK, seed:{path:'minimal', sha256:'-', bytes:0, json}, schedule:{path:'s', sha256:'-', json:events}}]});
};
const run = (...args) => full(...args).seeds[0];

test('coverage report keeps scheduled dates, activity and staged events in separate columns and fails on activity after the clock', () => {
  const s = run(() => {}, [{event_id:'evt-x', at:'2026-12-01T09:15:00-07:00', operation:'classquatch.announcement.posted', payload:{}}]);
  const type = (name, column) => s.types.find(t => t.type === name && t.column === column);
  assert.equal(type('due_assignment', 'scheduled').after_clock > 0, true);
  assert.equal(s.types.some(t => t.column === 'activity' && t.latest > '2026-11-30'), false);
  assert.equal(s.per_month['2026-12'].activity, 0);
  assert.equal(s.per_month['2026-12'].scheduled > 0, true);
  assert.equal(s.per_month['2026-12'].staged, 1);
  assert.equal(type('term_calendar', 'scheduled').partition, 'real');
  assert.equal(s.checks.activity_not_after_clock.passed, true);
  assert.equal(s.checks.staged_events_not_before_clock.passed, true);

  const failed = full(d => {d.posts.find(p => p.post_id === 'post-hist205-w13-ravi').posted_at = '2026-12-01T10:00:00-07:00';});
  const bad = failed.seeds[0];
  assert.equal(failed.passed, false);
  assert.equal(bad.checks.activity_not_after_clock.passed, false);
  assert.deepEqual(bad.checks.activity_not_after_clock.violations.map(v => v.record_id), ['post-hist205-w13-ravi']);
});

test('quiet-period rates leave out an item published before it opens and count one published after', () => {
  const before = name => run(d => {
    const it = d.items.find(x => x.item_id === 'asg-envs310-lab5');
    it.published_at = '2026-08-20T09:00:00-06:00';
    if (name === 'decoy') it.available_from = '2026-08-19T09:00:00-06:00';
  }).quiet_periods.periods.find(p => p.name === 'Before Fall 2026');
  const advance = before('advance'), counted = before('decoy');
  assert.deepEqual([advance.activity, advance.advance_publications, advance.active_days], [0, 1, 0]);
  assert.deepEqual([counted.activity, counted.advance_publications, counted.active_days], [1, 0, 1]);
});

test('the default report labels USGS-quoting records mixed and reports the anchors by month and each slice', () => {
  const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'cq-coverage-'));
  try {
    assert.equal(require('../scripts/coverage-report.cjs').main(['--out', out]), 0);
    const r = JSON.parse(fs.readFileSync(path.join(out, 'coverage.json'), 'utf8'));
    const seed = r.seeds.find(s => s.label === 'Default seed');
    assert.equal(seed.types.find(t => t.type === 'due_assignment' && t.partition === 'mixed').entries > 0, true);
    assert.equal(r.sources.find(s => s.source.endsWith('#gauges/06752260')).per_month['2025-06'], 30);
    assert.equal(r.sources.find(s => s.source.endsWith('csu-academic-calendar.json#facts')).records, 38);
    assert.deepEqual(r.seeds.filter(s => s.label.startsWith('Slice ')).map(s => s.totals.seed_records), [581, 1991, 2521]);
  } finally {fs.rmSync(out, {recursive:true, force:true});}
});
