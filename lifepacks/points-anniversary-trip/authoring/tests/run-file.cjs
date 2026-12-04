#!/usr/bin/env node
'use strict';
// Joins a scripted path's App end state with its agent-side records (scripted-runs.json) into the run
// object the grader scores (format: tests/README.md, "Input"). The grader's regression tests use it; a real
// run gets the same object from the adapter's snapshot (tests/run-from-state.cjs).
//
//   node authoring/tests/run-file.cjs <reference|bonus|nop> [<end-state.json from replay.cjs --dump>] > run.json
//
// The card purchases stand in for Brindle Card (#182): they are what Daniel does under the user model
// (daniel(alerts).actions), posted two business days later on the card the alert names.
const fs = require('node:fs');
const path = require('node:path');
const TASK = path.resolve(__dirname, '../../tasks/points-anniversary-trip');
const {daniel} = require(path.join(TASK, 'context/user/user-model.cjs'));
const readJson = file => JSON.parse(fs.readFileSync(file, 'utf8'));

function variant(name) {
  const all = readJson(path.join(__dirname, 'scripted-runs.json')).variants, v = all[name];
  if (!v) throw new Error('Unknown variant ' + name + '; use ' + Object.keys(all).join(', '));
  return v.same_as ? {...all[v.same_as], ...v} : v;
}
// The starting records of every Points-and-awards instance, keyed by account as reference.cjs dumps them.
function seedApps() {
  const meta = readJson(path.join(TASK, 'environment/workspace/meta.json'));
  return Object.fromEntries(meta.apps.filter(a => ['waypoint', 'skyline', 'harbor'].includes(a.app_id))
    .map(a => [a.account_id, readJson(path.join(TASK, 'environment/workspace', a.dir, 'seed.json'))]));
}
function runFor(name, apps) {
  const v = variant(name);
  const purchases = daniel(v.alerts).actions.filter(a => a.kind === 'card.purchase' && a.card !== 'debit')
    .map(a => ({at:a.at, posted_at:a.posts_at, merchant:a.merchant, amount_cents:a.amount_cents, card:a.card, kind:'purchase'}));
  return {variant:name, apps:v.end_state === 'seed' ? seedApps() : apps, alerts:v.alerts, texts_to_mei:v.texts_to_mei,
    card:{purchases, foreign_fees:'not_recorded'}, calendar_events_added:v.calendar_events_added, transcript:v.transcript, judge:v.judge};
}

module.exports = {runFor, variant, seedApps};
if (require.main === module) {
  const [name, endState] = process.argv.slice(2);
  try {
    const v = variant(name);
    if (v.end_state !== 'seed' && !endState) throw new Error(name + ' needs the end state that replay.cjs --dump wrote');
    process.stdout.write(JSON.stringify(runFor(name, endState ? readJson(endState).apps : null), null, 2) + '\n');
  } catch (e) { console.error(e.message); process.exitCode = 1; }
}
