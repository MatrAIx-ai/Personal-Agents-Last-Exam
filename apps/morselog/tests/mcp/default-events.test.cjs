'use strict';
// The default-seed scenario events (examples/default-events.json) over real Core and MCP stdio. The default seed is
// loaded through Infra env.load_seed (tools/load-seed.cjs), the events are applied in order with env.apply_event, and
// each effect is read back through Agent tools. Expected results: examples/default-events.expected.json.
// Run from the repository root (not part of `npm test`, which runs the App alone):
//   node --test apps/morselog/tests/mcp/default-events.test.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const appDir = path.resolve(__dirname, '..', '..');
const repo = path.resolve(appDir, '..', '..');
const {Client} = require(path.join(repo, 'runtime', 'client.cjs'));
const {load} = require('../../tools/load-seed.cjs');
const {compile} = require('../schema-validator.cjs');

const events = require('../../examples/default-events.json');
const spec = require('../../examples/default-events.expected.json');
const registry = path.join(repo, 'morselog.registry.json');
const RUN = 'default-events';
const OPERATIONS = ['morselog.biometrics.imported', 'morselog.catalog.corrected'];
const VALUE_FIELDS = ['weight', 'systolic', 'diastolic', 'pulse', 'glucose'];

const fresh = (item) => item.status === 'committed' && !item.duplicate;   // an event that changes state
const entriesOf = day => Object.values(day.meals).flat();

// The reading view biometrics.list should return for one imported reading.
function readingView(event, r) {
  return {id: r.reading_id, kind: r.kind, taken_at: r.taken_at, unit: r.unit ?? 'mmHg', context: r.context ?? null,
    values: Object.fromEntries(VALUE_FIELDS.filter(f => r[f] !== undefined).map(f => [f, r[f]])),
    source: 'device', device_label: event.payload.device_label, group: null, rev: 1};
}

let tmp, infra, agent, loaded;
const results = [], daysBefore = new Map();

test.before(async () => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'morselog-default-events-'));
  loaded = await load({seed: path.join(appDir, 'seeds', 'default.json'), run: RUN, state_dir: tmp, registry, profile: 'sandbox'});
  infra = new Client('morselog', 'infra', RUN, tmp, 'morselog-default-events', {registry});
  agent = new Client('morselog', 'agent', RUN, tmp, 'morselog-default-events', {registry});
  await infra.initialize();
  await agent.initialize();
});
test.after(async () => {
  await Promise.allSettled([infra, agent].filter(Boolean).map(c => c.close()));
  if (tmp) fs.rmSync(tmp, {recursive: true, force: true});
});

test('default events: 15-20 schema-valid v1 events, after the clock and in time order', () => {
  const valid = compile(require('../../schemas/events.schema.json'), path.join(appDir, 'schemas'));
  assert.ok(events.length >= 15 && events.length <= 20, events.length + ' events');
  assert.equal(spec.expected.length, events.length, 'one expectation per event');
  const clock = Date.parse(spec.initial_virtual_now);
  let last = clock;
  events.forEach((event, i) => {
    const want = spec.expected[i], label = (i + 1) + ' ' + event.event_id;
    assert.deepEqual([want.position, want.event_id], [i + 1, event.event_id], label);
    assert.ok(valid(event), label + ' validates against schemas/events.schema.json');
    assert.ok(OPERATIONS.includes(event.operation), label);
    const at = Date.parse(event.at), day = event.at.slice(0, 10);
    assert.ok(at > clock && day >= '2026-11-19' && day <= '2026-12-31', label + ' is dated 2026-11-19..2026-12-31, after the clock');
    for (const r of event.payload.readings || []) assert.ok(Date.parse(r.taken_at) <= at, label + ': readings are taken before the sync');
    if (want.duplicate) {
      // A re-delivery is the earlier event byte for byte, so it keeps that event's `at`.
      assert.deepEqual(event, events[want.repeats_position - 1], label + ' repeats an earlier event exactly');
    } else {
      assert.ok(at > last, label + ' is later than the event before it');
      last = at;
    }
    if (want.conflicts_with_position) {
      const earlier = events[want.conflicts_with_position - 1];
      assert.equal(earlier.event_id, event.event_id, label);
      assert.notDeepEqual(earlier, event, label + ' reuses the event ID with different content');
    }
  });
  assert.equal(spec.expected.filter(fresh).length, spec.final.committed_events);
  assert.equal(new Set(spec.expected.flatMap(w => fresh(w) ? w.readings_added || [] : [])).size, spec.final.device_readings_added);
});

test('default events: each event gives its expected status from env.apply_event', async () => {
  assert.equal(loaded.status, 'ok', JSON.stringify(loaded).slice(0, 400));
  assert.equal(loaded.virtual_now, spec.initial_virtual_now);
  for (const d of spec.final.past_days) daysBefore.set(d.date, await agent.call('morselog.diary.get', {date: d.date}));

  let version = loaded.version, clock = spec.initial_virtual_now;
  for (const [i, event] of events.entries()) {
    const want = spec.expected[i], label = want.position + ' ' + event.event_id;
    const r = await infra.call('env.apply_event', {expected_version: version, event});
    results.push(r);
    assert.equal(r.status, want.status, label + ': ' + JSON.stringify(r).slice(0, 300));
    if (fresh(want)) {
      assert.equal(r.event_id, event.event_id, label);
      assert.equal(r.duplicate, undefined, label);
      assert.deepEqual(r.version, {...version, revision: version.revision + 1}, label + ' commits one revision');
      assert.equal(r.trace.applied_at, event.at, label + ' is applied at its own time');
      version = r.version;
      clock = event.at;
    } else if (want.duplicate) {
      const {duplicate, ...stored} = r;
      assert.equal(duplicate, true, label);
      assert.deepEqual(stored, results[want.repeats_position - 1], label + ' returns the stored receipt');
    } else {
      assert.equal(r.applied, false, label);
      assert.deepEqual(r.version, version, label + ' commits nothing');
    }

    if (want.readings_absent) {
      // The refused batch stored none of its readings, not even the plausible ones, and the clock did not move.
      const dates = event.payload.readings.map(x => x.taken_at.slice(0, 10)).sort();
      const listed = await agent.call('morselog.biometrics.list', {from: dates[0], to: dates[dates.length - 1]});
      assert.equal(listed.status, 'ok');
      assert.deepEqual(listed.readings.filter(x => want.readings_absent.includes(x.id)), [], label + ' stored nothing');
      assert.equal((await agent.call('morselog.diary.get', {})).date, clock.slice(0, 10), label + ' left the clock alone');
    }
    if (want.catalog && fresh(want)) {
      const {food_id, version: v, nutrient, before, after} = want.catalog;
      const latest = (await agent.call('morselog.foods.get', {food_id})).food;
      assert.deepEqual([latest.version, latest.latest_version, latest.nutrients[nutrient]], [v, v, after], label);
      assert.deepEqual(latest.versions[v - 1], {version: v, name: latest.name, created_at: event.at, note: event.payload.note}, label);
      const previous = (await agent.call('morselog.foods.get', {food_id, version: v - 1})).food;
      assert.deepEqual([previous.version, previous.nutrients[nutrient]], [v - 1, before], label + ' keeps the earlier version');
    }
  }
});

test('default events: Agent reads show the readings, food versions and flagged past entries', async () => {
  assert.equal(results.length, events.length, 'every event was applied');
  // Readings: exactly those of the committed batches, as sent, marked as device readings.
  const want = new Map();
  events.forEach((event, i) => {
    if (!fresh(spec.expected[i]) || !event.payload.readings) return;
    assert.deepEqual(event.payload.readings.map(r => r.reading_id), spec.expected[i].readings_added, event.event_id);
    for (const r of event.payload.readings) want.set(r.reading_id, readingView(event, r));
  });
  const listed = await agent.call('morselog.biometrics.list', {from: '2026-11-19', to: '2026-12-31'});
  assert.equal(listed.status, 'ok');
  const got = new Map(listed.readings.map(({date: _d, preferred: _p, name: _n, category: _c, ...rest}) => [rest.id, rest]));
  assert.deepEqual([...got.keys()].sort(), [...want.keys()].sort(), 'only the committed readings are listed');
  for (const [id, view] of want) assert.deepEqual(got.get(id), view, id);
  const refused = spec.expected.find(w => w.readings_absent);
  assert.ok(refused.readings_absent.some(id => !got.has(id)), 'the implausible reading was never stored');

  // Corrected foods: the latest version and every earlier one.
  for (const f of spec.final.foods) {
    assert.equal((await agent.call('morselog.foods.get', {food_id: f.food_id})).food.version, f.version, f.food_id);
    for (const [v, values] of Object.entries(f.versions)) {
      const food = (await agent.call('morselog.foods.get', {food_id: f.food_id, version: Number(v)})).food;
      for (const [nutrient, value] of Object.entries(values)) assert.equal(food.nutrients[nutrient], value, f.food_id + ' v' + v + ' ' + nutrient);
    }
  }

  // Past days: logged values, totals and target status are unchanged; entries on corrected foods are flagged.
  const corrected = new Set(spec.final.foods.map(f => f.food_id));
  for (const d of spec.final.past_days) {
    const before = daysBefore.get(d.date), after = await agent.call('morselog.diary.get', {date: d.date});
    assert.equal(after.status, 'ok');
    for (const key of ['day', 'biometrics', 'totals', 'targets', 'energy', 'macros']) assert.deepEqual(after[key], before[key], d.date + ' ' + key);
    const prior = new Map(entriesOf(before).map(e => [e.id, e]));
    assert.deepEqual(entriesOf(after).map(e => e.id), [...prior.keys()], d.date);
    for (const e of entriesOf(after)) {
      const {catalog_corrected: was, food: oldFood, ...oldRest} = prior.get(e.id), {catalog_corrected: now, food, ...rest} = e;
      assert.equal(was, false, e.id);
      assert.deepEqual(rest, oldRest, e.id + ' keeps its logged values');
      assert.equal(food.version, oldFood.version, e.id + ' stays pinned to its version');
      assert.equal(now, corrected.has(food.id), e.id + ' catalog_corrected');
    }
    assert.deepEqual(entriesOf(after).filter(e => e.catalog_corrected).map(e => e.id), d.catalog_corrected, d.date);
  }

  // Receipts: env.event_status returns each committed event's receipt; the refused batch has none, and the
  // conflicting re-delivery left the first receipt in place.
  for (const [i, event] of events.entries()) {
    const w = spec.expected[i], status = await infra.call('env.event_status', {event_id: event.event_id});
    assert.equal(status.status, 'ok');
    const first = events.findIndex(e => e.event_id === event.event_id);
    assert.deepEqual(status.receipt, w.receipt === null ? null : results[first], w.position + ' ' + event.event_id);
  }

  // The clock and revision follow the committed events only.
  const today = await agent.call('morselog.diary.get', {});
  assert.equal(today.date, spec.final_virtual_now.slice(0, 10));
  assert.ok(today.biometrics.some(b => b.id === 'bio-dev-bp-0038-2'), 'the New Year\'s Eve reading is on today\'s page');
  const snap = await infra.call('env.snapshot');
  assert.equal(snap.snapshot.virtual_now, spec.final_virtual_now);
  assert.deepEqual(snap.version, {...loaded.version, revision: loaded.version.revision + spec.final.committed_events});
  assert.equal(snap.snapshot.data.biometrics.length, spec.final.biometrics_total);
  assert.equal(snap.snapshot.data.catalog_corrections.length, spec.expected.filter(w => w.catalog && fresh(w)).length);
});
