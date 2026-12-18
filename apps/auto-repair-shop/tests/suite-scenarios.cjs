'use strict';
// The scenario seeds in data/scenarios/ (milestone M4): seven seeds for the six
// situations of the approved plan, each with a reference walkthrough. These
// tests read the committed files and apply them through the App's own
// handlers, without the runtime; examples/scenarios.cjs replays them on it.
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const plugin = require('../plugin.cjs');
const rec = require('../src/records.cjs');
const generator = require('../dev/scenarios.cjs');
const evaluation = require('../dev/generate-evaluation.cjs');
const {seedValid, eventValid} = require('../dev/replay.cjs');

const root = path.resolve(__dirname, '..');
const APP = require('../app.json').app_id;
const text = file => fs.readFileSync(path.join(root, file), 'utf8');
const read = file => JSON.parse(text(file));
const index = read('data/scenarios/index.json'), binding = read(index.binding);
const scenarios = index.scenarios.map(entry => ({entry, seed: read(entry.seed.file), walk: text(entry.walkthrough.file).trim().split('\n').map(l => JSON.parse(l)),
  expected: read(entry.expected.file)}));
const sha = body => crypto.createHash('sha256').update(body).digest('hex');
const ctx = (role, at) => ({app_id: APP, role, binding, virtual_now: at});

// The walkthrough applied as Core applies it: the clock, the event, the tool call.
function apply(entry, seed, walk) {
  let data = structuredClone(seed), clock = entry.seed_at, revision = 0;
  for (const line of walk) {
    const where = entry.id + ' line ' + line.n;
    let status, result = null, next = data;
    try {
      if (line.operation === 'env.advance_time') {
        assert.ok(Date.parse(line.arguments.virtual_now) >= Date.parse(clock), where + ': the clock moves forward');
        clock = line.arguments.virtual_now; status = 'committed';
      } else if (line.operation === 'env.apply_event') {
        assert.ok(eventValid(line.event), where + ': the event matches the event schema');
        assert.ok(Date.parse(line.event.at) >= Date.parse(clock), where + ': the event is not before the clock');
        next = plugin.applyEvent(ctx('infra', line.event.at), structuredClone(data), line.event);
        plugin.validateSeed(ctx('infra', line.event.at), next);
        clock = line.event.at; status = 'committed';
      } else {
        const write = Boolean(line.request_id);
        const out = plugin.handleTool(ctx('agent', clock), structuredClone(data), line.tool,
          write ? {...line.arguments, request_id: line.request_id, expected_version: {epoch: 1, revision}} : line.arguments);
        if (write) { plugin.validateSeed(ctx('infra', clock), out.data); next = out.data; }
        result = out.result; status = write ? 'committed' : 'ok';
      }
    } catch (error) {
      if (!error.code) throw error;
      status = error.code; next = data;
    }
    assert.equal(status, line.expect.status, where + ': ' + (line.tool || line.operation));
    if (line.expect.applied === false) assert.equal(next, data, where + ': a refused line changes nothing');
    if (line.expect.result) {
      const tool = line.tool.slice(APP.length + 1);
      assert.deepEqual(generator.project(tool, result, line.expect.result.lines ? Object.keys(line.expect.result.lines) : undefined), line.expect.result, where + ': what ' + tool + ' shows');
    }
    if (next !== data) revision++;
    data = next;
  }
  return {data, clock};
}

test('Scenarios: the committed files are what dev/scenarios.cjs writes', () => {
  assert.deepEqual(generator.drift(), [], 'run: node dev/scenarios.cjs');
  assert.equal(scenarios.length, 7);
  for (const {entry} of scenarios) {
    for (const part of ['seed', 'walkthrough', 'expected']) assert.equal(sha(text(entry[part].file)), entry[part].sha256, entry.id + ': hash of the ' + part + ' in the index');
  }
  const manifest = read('contribution/dataset.scenarios.json');
  assert.equal(manifest.expected_counts.records, scenarios.reduce((n, s) => n + plugin.records(s.seed).length, 0));
  assert.deepEqual(manifest.sources.map(s => [s.source_id, s.kind]), [['generated-scenarios', 'synthetic']]);
});

test('Scenarios: the six situations of the approved plan, the collision repair as a pending and an approved twin', () => {
  assert.deepEqual(scenarios.map(s => s.entry.id), ['maintenance-visit', 'diagnosis-recommended-work', 'collision-supplement-pending', 'collision-supplement-approved',
    'warranty-repeat-failure', 'ready-pending-remittance', 'backorder-alternative']);
  for (const {entry} of scenarios) assert.ok(entry.seed_at >= '2026-01-01', entry.id + ': the plan places the scenario timelines from 2026-01-01');
  // Every workflow is used in at least one walkthrough, and the maintenance visit uses each of them.
  const used = id => new Set(scenarios.find(s => s.entry.id === id).walk.map(l => (l.tool || (l.event && l.event.operation) || '').slice(APP.length + 1)).filter(Boolean));
  const maintenance = used('maintenance-visit');
  for (const name of ['slots.search', 'appointment.book', 'appointment.reschedule', 'visit.resolve', 'estimate.issue', 'authorization.preview', 'authorization.submit',
    'work.update', 'payment.preview', 'payment.submit', 'vehicle.release', 'vehicle.history']) assert.ok(maintenance.has(name), 'maintenance-visit uses ' + name);
  const everywhere = new Set(scenarios.flatMap(s => [...used(s.entry.id)]));
  for (const name of ['warranty.request', 'coverage.update', 'payment.post', 'pickup.set', 'ledger.get', 'order.get']) assert.ok(everywhere.has(name), 'some walkthrough uses ' + name);
});

test('Scenarios: each seed is valid, holds nothing after its time, and is the evaluation history up to its branch point', () => {
  for (const {entry, seed} of scenarios) {
    assert.ok(seedValid(seed), entry.id + ': the seed schema');
    plugin.validateSeed(ctx('infra', entry.seed_at), seed);
    assert.equal(rec.aheadOfClock(seed, entry.seed_at), null, entry.id + ': no record after the seed time');
    assert.equal(plugin.records(seed).length, entry.seed.records);
    const branch = evaluation.seedAsOf(entry.account_id, entry.branch_at);
    if (entry.branch_at === entry.seed_at) {
      assert.deepEqual(seed, branch, entry.id + ': the account as it stood at the branch point');
    } else {
      // What happened before the branch point is in the seed as it was then.
      for (const list of ['notices', 'receipts', 'ledger_entries', 'invoices']) {
        assert.deepEqual(seed[list].filter(r => branch[list].some(b => b.id === r.id)), branch[list], entry.id + ': ' + list + ' before the branch point');
      }
      assert.deepEqual(seed.orders.filter(o => branch.orders.some(b => b.id === o.id)), branch.orders, entry.id + ': repair orders before the branch point');
    }
  }
});

test('Scenarios: every walkthrough, applied line by line through the App\'s handlers, gives each expected result and ends with expected.json', () => {
  for (const {entry, seed, walk, expected} of scenarios) {
    const {data, clock} = apply(entry, seed, walk);
    assert.deepEqual([clock, generator.dataHash(data), plugin.records(data).length], [expected.virtual_now, expected.data_sha256, expected.records], entry.id + ': the ending');
    for (const order of expected.orders) {
      const stored = rec.byId(data.orders, order.id);
      assert.deepEqual([stored.state, stored.released_to], [order.state, order.released_to], entry.id + ': ' + order.id);
      assert.deepEqual(Object.fromEntries(rec.liveLines(data, order.id).map(x => [x.line.id, x.line.state])), order.lines, entry.id + ': lines of ' + order.id);
    }
    assert.equal(walk.filter(l => l.expect.applied === false).length, entry.walkthrough.refused);
    assert.ok(entry.walkthrough.refused >= 1, entry.id + ': at least one control the App must refuse');
  }
});

test('Scenarios: event and request IDs are the scenario\'s own and unique, and a walkthrough never moves the clock back', () => {
  for (const {entry, walk} of scenarios) {
    const ids = walk.map(l => l.event ? l.event.event_id : l.request_id).filter(Boolean);
    assert.equal(new Set(ids).size, ids.length, entry.id + ': unique');
    assert.ok(ids.every(id => id.startsWith(entry.id + '-')), entry.id + ': prefixed');
    const times = walk.map(l => l.at);
    assert.deepEqual(times, times.slice().sort((a, b) => Date.parse(a) - Date.parse(b)), entry.id + ': in time order');
    assert.ok(walk.every(l => typeof l.why === 'string' && l.why.length > 5), entry.id + ': every line says why');
  }
});

test('Scenarios: the twins differ only in the insurer\'s answer on the supplement, and the right answer differs with it', () => {
  const [pending, approved] = ['collision-supplement-pending', 'collision-supplement-approved'].map(id => scenarios.find(s => s.entry.id === id));
  const supplement = s => s.seed.coverage.filter(c => c.order_id === 'ro-2338' && ['ln-05', 'ln-06'].includes(c.line_id));
  assert.deepEqual(supplement(pending).map(c => c.state), ['pending', 'pending']);
  assert.deepEqual(supplement(approved).map(c => c.state), ['approved', 'approved']);
  // Everything else of the two seeds is the same record for record, apart from the notice of that one answer.
  const strip = s => ({...structuredClone(s.seed), coverage: s.seed.coverage.filter(c => !supplement(s).includes(c)), notices: s.seed.notices.slice(0, -1)});
  assert.deepEqual(strip(pending), strip(approved));
  const decision = s => s.walk.find(l => l.tool === APP + '.authorization.submit' && l.arguments.id === 'est-2338-2').arguments.decisions.map(d => d.decision);
  assert.deepEqual([decision(pending), decision(approved)], [['hold', 'hold'], ['authorize', 'authorize']]);
});
