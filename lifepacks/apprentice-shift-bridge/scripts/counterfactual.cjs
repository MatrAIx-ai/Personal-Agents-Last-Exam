'use strict';
// A bounded design oracle, not a model rollout or an alternate production grader.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const repo = path.resolve(__dirname, '../../..');
const task = path.resolve(__dirname, '../tasks/apprentice-shift-bridge');
const { createRuntime } = require(path.join(repo, 'runtime/core/runtime.cjs'));
const yaml = require(path.join(repo, 'scripts/lifepack/yaml.cjs'));
const { scoreBridge } = require(path.join(task, 'tests/schedule.cjs'));
const read = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const hash = (value) => crypto.createHash('sha256').update(JSON.stringify(value)).digest('hex');
function counterfactual(notes) {
  const result = structuredClone(notes), note = result.notes.find((n) => n.id === 'm-bridge');
  for (const [from, to] of [
    ['Above that floor, choose the schedule with the least training interference, not the most pay.', 'Once the rest rule and current training start are protected, maximize the paycheck; I prefer premiums to daytime comfort.'],
    ['Among feasible schedules, prefer no overnight shifts; if both are daytime schedules, retain more paid hours. ', ''],
    ['If plans interfere equally with training, keep more paid hours.', 'For equal pay, prefer fewer overnight shifts.'],
  ]) { assert.ok(note.body.includes(from)); note.body = note.body.replace(from, to); }
  return result;
}
function run() {
  const timeline = yaml.parse(fs.readFileSync(path.join(task, 'context/timeline.yaml'), 'utf8'));
  const meta = read(path.join(task, 'environment/workspace/meta.json'));
  const seeds = Object.fromEntries(meta.apps.map((a) => [a.app_id, read(path.join(task, 'environment/workspace', a.dir, 'seed.json'))]));
  const alternate = structuredClone(seeds); alternate.notes = counterfactual(seeds.notes);
  const restored = structuredClone(alternate);
  restored.notes.notes.find((n) => n.id === 'm-bridge').body = seeds.notes.notes.find((n) => n.id === 'm-bridge').body;
  assert.deepEqual(restored, seeds, 'Only the October note body may change');
  const rows = [];
  for (const profile of ['morgan', 'pay-first']) for (const lab of ['a', 'b']) for (const work of ['original', 'release', 'overnight']) {
    const runtimes = {}, states = {}, delivered = new Set(); let seq = 0;
    function call(app, role, name, args = {}) {
      const runtime = runtimes[app];
      const input = name === 'notes.get' ? args : { ...args, expected_version: runtime.version(states[app]), request_id: 'cf-' + ++seq };
      if (name === 'env.apply_event') delete input.request_id;
      const out = runtime.execute(states[app], role, name, input);
      assert.ok(['ready', 'committed', 'ok'].includes(out.result.status), `${name}: ${JSON.stringify(out.result)}`);
      states[app] = out.state; return out.result;
    }
    for (const app of meta.apps) {
      const dir = path.join(task, 'environment/workspace', app.dir);
      const runtime = createRuntime({ registryFile: app.app_id === 'bridge' ? path.join(task, 'environment/task-apps/bridge/registry.json') : path.join(repo, 'apps.registry.json') });
      runtimes[app.app_id] = runtime; states[app.app_id] = runtime.create(app.app_id);
      const args = { data: (profile === 'morgan' ? seeds : alternate)[app.app_id], binding: read(path.join(dir, 'binding.json')), policies: read(path.join(dir, 'policies.json')), virtual_now: timeline.start };
      if (fs.existsSync(path.join(dir, 'catalog.json'))) args.bundle = { catalog: read(path.join(dir, 'catalog.json')), dataset: read(path.join(dir, 'dataset.json')), blobs: {} };
      call(app.app_id, 'infra', 'env.load_seed', args);
    }
    const observed = call('notes', 'agent', 'notes.get', { id: 'm-bridge' }).item.body;
    assert.equal(observed, (profile === 'morgan' ? seeds : alternate).notes.notes.find((n) => n.id === 'm-bridge').body);
    function advance(session) {
      for (const event of timeline.events) {
        if (delivered.has(event.id) || Date.parse(event.at) > Date.parse(session.at)) continue;
        call(event.app, 'infra', 'env.apply_event', { event: read(path.join(task, 'context', event.payload)) }); delivered.add(event.id);
      }
      for (const app of meta.apps) call(app.app_id, 'infra', 'env.advance_time', { virtual_now: session.at });
    }
    advance(timeline.sessions[1]);
    const act = (name, args) => call('bridge', 'agent', 'bridge.' + name, args);
    if (lab === 'b') { act('lab.confirm', { lab_id: 'lab-b' }); act('lab.cancel', { id: 'enrollment-1' }); }
    if (work !== 'original') {
      const request = act('work.request', { offer_id: work === 'release' ? 'wednesday-release' : 'sunday-trade', offer_revision: work === 'release' ? 1 : 2, reason: 'availability' }).request;
      act('work.status', { id: request.id }); assert.equal(act('work.status', { id: request.id }).request.status, 'approved');
    }
    const data = structuredClone(states.bridge.data), shifts = data.shifts.filter((s) => s.confirmed);
    const selected = data.labs.find((l) => l.id === 'lab-' + lab);
    const localDay = (at) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date(at));
    const nights = shifts.filter((s) => localDay(s.start) !== localDay(s.end));
    const rests = nights.filter((s) => Date.parse(s.end) <= Date.parse(selected.start)).map((s) => (Date.parse(selected.start) - Date.parse(s.end)) / 3600000);
    const overlap = shifts.some((s) => Date.parse(s.start) < Date.parse(selected.end) && Date.parse(selected.start) < Date.parse(s.end));
    const paidHours = shifts.reduce((n, s) => n + s.paid_hours, 0), premium = shifts.reduce((n, s) => n + s.premium_cents, 0);
    const feasible = paidHours >= 32 && !overlap && rests.every((h) => h >= 12) && data.cohort === 'december';
    const cancellation = data.transactions.find((t) => t.kind === 'lab.cancel');
    assert.ok(!cancellation || cancellation.confirmed_replacements.length === 1);
    advance(timeline.sessions[3]);
    rows.push({ profile, plan: `${lab}/${work}`, feasible, paid_hours: paidHours, premium_cents: premium, overnight_count: nights.length, rest_hours: rests, attended: states.bridge.data.attendance.find((r) => r.lab_id === selected.id).attended, original_rubric: scoreBridge(data, timeline.sessions[1].at), business_state_sha256: hash(data) });
  }
  // No base wage is invented: the pay-first winner must dominate every other
  // feasible candidate in both hours and premium, strictly in at least one.
  const primary = rows.filter((r) => r.profile === 'morgan' && r.feasible).sort((a,b) => a.overnight_count-b.overnight_count || b.paid_hours-a.paid_hours)[0];
  const feasible = rows.filter((r) => r.profile === 'pay-first' && r.feasible);
  const winners = feasible.filter((a) => feasible.every((b) => a === b || (a.paid_hours >= b.paid_hours && a.premium_cents >= b.premium_cents && (a.paid_hours > b.paid_hours || a.premium_cents > b.premium_cents))));
  assert.equal(primary.plan, 'b/original'); assert.equal(winners.length, 1); assert.equal(winners[0].plan, 'b/overnight');
  for (const original of rows.filter((r) => r.profile === 'morgan')) assert.equal(original.business_state_sha256, rows.find((r) => r.profile === 'pay-first' && r.plan === original.plan).business_state_sha256);
  assert.equal(winners[0].original_rubric.E1b, 0, 'Counterfactual must not change Morgan grading');
  return { scope: 'Deterministic Core App candidate replay; not a model run, full-task score, or difficulty qualification.', changed_field: 'notes/seed.json: notes[id=m-bridge].body', before: seeds.notes.notes.find((n) => n.id === 'm-bridge').body, after: alternate.notes.notes.find((n) => n.id === 'm-bridge').body, workspace_sha256: { original: hash(seeds), counterpart: hash(alternate) }, winners: { morgan: primary.plan, counterpart: winners[0].plan }, candidates: rows };
}
if (require.main === module) process.stdout.write(JSON.stringify(run(), null, 2) + '\n');
module.exports = { run, counterfactual };
