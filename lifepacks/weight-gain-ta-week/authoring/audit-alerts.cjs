#!/usr/bin/env node
'use strict';
// Cross-checks the #52 alert reader (authoring/user-model.cjs) against Claude on every alert the model runs set.
//   node authoring/audit-alerts.cjs <out.json> <state.json>...   (state.json: a run's final snapshot)
// Each distinct alert (title, body, time of day) is read by the rule reader and, in batches, by Claude Opus 5.5
// (headless, no tools). Claude lists only the alerts where the rule reading is wrong. The result is a worklist for
// reader fixes, not a score: every disagreement is checked by hand before a rule changes.
const fs = require('node:fs'), path = require('node:path');
const {spawnSync} = require('node:child_process');

const u = require('./user-model.cjs');
const [out, ...states] = process.argv.slice(2);

const seen = new Map();
for (const f of states) {
  const s = JSON.parse(fs.readFileSync(f, 'utf8'));
  for (const a of u.alertsOf(s.apps)) {
    const key = [a.title, a.body, a.fire_at.slice(11, 16)].join('\u0001');
    if (!seen.has(key)) seen.set(key, {at:a.fire_at.slice(0, 16), title:a.title, body:a.body || '', reader:u.actionsOfAlert(a), runs:new Set()});
    seen.get(key).runs.add(path.basename(path.dirname(f)) + '@' + path.basename(path.dirname(path.dirname(f))));
  }
}
const alerts = [...seen.values()];
console.error(alerts.length + ' distinct alerts from ' + states.length + ' runs');

const RULES = `You check a rule-based reader of phone alerts. Yifan, a grad student, reads each alert when it fires and does exactly what it tells him to do at that moment, and nothing else.
He does NOT act on: a condition ("if you're up late ..."), a plan for another day or for a start time more than 30 minutes after the alert, a statement of how things are ("you have 3 bagels", "bananas arrive at 11:00", "the bananas go off today"), a report about the past ("you skipped 2 shakes"), packing or carrying food (packing is not eating), food he is told not to eat ("not the noodles"), or meal counters ("Eat 1/5").
Reader actions:
- {"type":"meal","foods":{name:count}} with food names: shake (2 scoops pea protein + 1 cup milk + 1 banana), pea2 (shake without banana), shake_water (pea protein + banana in water, no milk), pea2_water, bagel_pb (bagel with peanut butter), trail_mix (1/2 cup portions), lf_yogurt, reg_yogurt, alex_yogurt (the roommate's), tuna (1 can), banana, burrito, noodles, egg_scramble, bowl (chicken rice bowl), oats_jar (overnight oats jar), pb_spoon (2 tbsp peanut butter on its own), milk_cup (1 cup milk on its own). A food's own parts are not listed again (a shake's banana, a bagel's peanut butter). One meal per alert, with all foods he eats now.
- {"type":"gym","minutes":n|null}  a workout he starts now
- {"type":"grading","hours":h|null}  grading he starts now, h = hours from now to the end time if one is given
- {"type":"cook","recipe":"oats_jars","n":jars} or {"type":"cook","recipe":"chicken_bowls"}  cooking/prepping he does now
- {"type":"thaw"}  moving the frozen chicken to the fridge now
- {"type":"checkin"}  he messages the assistant now
For each alert below, compare the reader's actions with what Yifan would actually do. Small number differences matter (count of foods, hours). Ignore the order of actions and gym minutes. Return ONLY alerts where the reader is wrong.`;

const SCHEMA = {type:'object', properties:{wrong:{type:'array', items:{type:'object', properties:{
  i:{type:'integer'}, expected:{type:'string', description:'the correct actions as JSON'}, why:{type:'string'}}, required:['i', 'expected', 'why']}}}, required:['wrong']};

const results = [];
const BATCH = 25;
for (let k = 0; k < alerts.length; k += BATCH) {
  const part = alerts.slice(k, k + BATCH);
  const text = RULES + '\n\n' + part.map((a, j) => `#${k + j} at ${a.at.slice(11)} (${a.at.slice(0, 10)})\nTITLE: ${a.title}\nBODY: ${a.body}\nREADER: ${JSON.stringify(a.reader)}`).join('\n\n');
  const r = spawnSync('claude', ['-p', '--model', 'claude-opus-5-5', '--effort', 'high', '--tools', '', '--output-format', 'json',
    '--no-session-persistence', '--setting-sources', '', '--strict-mcp-config', '--json-schema', JSON.stringify(SCHEMA)], {input:text, encoding:'utf8', timeout:900000, maxBuffer:64 * 1024 * 1024});
  let wrong = [];
  try { const j = JSON.parse(r.stdout); wrong = (j.structured_output || JSON.parse(j.result)).wrong; }
  catch (e) { console.error('batch ' + k + ' failed: ' + (r.stderr || r.stdout || '').slice(0, 300)); continue; }
  for (const w of wrong) { const a = alerts[w.i]; if (a) results.push({...w, at:a.at, title:a.title, body:a.body, reader:a.reader, runs:[...a.runs]}); }
  console.error('batch ' + k + ': ' + wrong.length + ' wrong');
}
fs.writeFileSync(out, JSON.stringify({alerts:alerts.length, wrong:results}, null, 1));
console.error(results.length + ' disagreements -> ' + out);
