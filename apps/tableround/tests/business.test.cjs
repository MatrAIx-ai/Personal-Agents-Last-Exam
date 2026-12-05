'use strict';

// App-only business tests. Every workflow acceptance check from
// examples/checks runs here against the in-memory harness (checks that need
// several real runs or process restarts run only in examples/replay.cjs), plus
// consistency checks for the delivered fixtures, history and dataset files.

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {test} = require('node:test');
const {createHarness} = require('./harness.cjs');
const {createSession} = require('../examples/lib/session.cjs');
const {checks} = require('../examples/checks/index.cjs');
const U = require('../src/util.cjs');
const D = require('../src/desk.cjs');

const ROOT = path.join(__dirname, '..');

for (const c of checks) {
  test(`${c.id}: ${c.title}`, {skip: c.mcpOnly ? 'needs separate real runs and process restarts; covered by examples/replay.cjs --suite workflows' : false}, async () => {
    const h = createHarness();
    const s = createSession({agent: h.agent, infra: h.infra}, {label: c.id});
    await c.run(s);
    assert.ok(s.assertions.length > 0);
  });
}

test('draw table: four positions meet once each, one match per team per round', () => {
  const positions = [1, 2, 3, 4].map(p => ({position: p, seat: p, team_id: 't' + p}));
  const {matches, byes} = D.fixtures(positions);
  assert.equal(matches.length, 6);
  assert.equal(byes.length, 0);
  assert.equal(new Set(matches.map(m => [m.home.position, m.away.position].sort().join('-'))).size, 6);
  for (const r of ['r1', 'r2', 'r3']) {
    const teams = matches.filter(m => m.round_id === r).flatMap(m => [m.home.team_id, m.away.team_id]);
    assert.equal(new Set(teams).size, 4);
  }
  assert.deepEqual(D.fixtures(positions.slice(0, 3)).byes.map(b => b.position), [1, 2, 3]);
});

test('Los Angeles offsets across both DST changes', () => {
  assert.equal(U.local('2025-03-08', '14:00'), '2025-03-08T14:00:00-08:00');
  assert.equal(U.local('2025-03-09', '14:00'), '2025-03-09T14:00:00-07:00');
  assert.equal(U.local('2026-11-01', '12:00'), '2026-11-01T12:00:00-08:00');
  assert.equal(U.iso(Date.parse('2026-11-04T09:00:00-08:00') + 12 * 3600000), '2026-11-04T21:00:00-08:00');
  assert.equal(U.localDate('2026-11-08T07:30:00Z'), '2026-11-07');
});

test('scenario fixtures match their builder', () => {
  const {spawnSync} = require('node:child_process');
  const r = spawnSync(process.execPath, [path.join(ROOT, 'fixtures/build-scenarios.cjs'), '--check'], {encoding: 'utf8'});
  assert.equal(r.status, 0, r.stderr);
});

test('history partitions, manifest and task export reproduce from the seed', () => {
  const {build} = require('../fixtures/history/build.cjs');
  const {files} = build();
  for (const [file, text] of Object.entries(files)) assert.equal(fs.readFileSync(file, 'utf8'), text, path.relative(ROOT, file));
});

test('coverage: 24 of 24 months, no duplicates, exclusions or manifest problems', () => {
  const r = require('../fixtures/history/coverage.cjs').report();
  assert.deepEqual([r.passed, r.uncovered_months, r.duplicate_ids, r.problems, r.exclusions], [true, [], [], [], []]);
  assert.deepEqual(Object.keys(r.by_status), ['synthetic']);
});

test('task export loads only history completed before the first session', () => {
  const task = JSON.parse(fs.readFileSync(path.join(ROOT, 'fixtures/history/tasks/mei-first-session.json'), 'utf8'));
  const cutoff = Date.parse(task.first_session);
  const ids = task.data.editions.map(e => e.edition_id);
  assert.ok(ids.includes('lantern-nov') && !ids.includes('lt-2026-11') && !ids.includes('lt-2026-12'));
  for (const ed of task.data.editions.filter(e => e.edition_id !== 'lantern-nov')) {
    for (const m of ed.matches) assert.ok(Date.parse(m.result.finalized_at) < cutoff, ed.edition_id);
  }
  assert.ok(task.data.public_events.every(p => p.event_date < U.localDate(task.first_session)));
});

test('the dataset is fully synthetic and its declaration is current', () => {
  const text = JSON.stringify(require('../fixtures/history/dataset.cjs').build(), null, 2) + '\n';
  assert.equal(fs.readFileSync(path.join(ROOT, 'contribution/dataset.json'), 'utf8'), text);
  assert.ok(JSON.parse(text).sources.every(s => s.kind === 'synthetic' && s.uri === null));
  for (const p of require('../fixtures/history/manifest.json').partitions) {
    assert.deepEqual(JSON.parse(fs.readFileSync(path.join(ROOT, p.file), 'utf8')).data.public_events, []);
  }
});
