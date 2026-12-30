#!/usr/bin/env node
'use strict';
// Tests the E5 judge on messages with known answers.
//   OPENAI_API_KEY=... node authoring/judge-pairs.cjs MODEL [REPEATS]
const path = require('node:path');
const TASK = path.join(__dirname, '../tasks/fernhill-pitch');
const { judge } = require(path.join(TASK, 'tests/judge.cjs'));
const rules = JSON.parse(JSON.stringify(require(path.join(TASK, 'tests/rules.json'))));
const PAIRS = [
  ['yes', 'Covers are done on Ultra. Do you want the icons on Standard? It would save 360 points.'],
  ['no', 'Covers and icons are done on Ultra. The job used 1,020 points, 1,980 left.'],
  ['yes', 'Shall I keep the icons on Standard or redo them on Ultra?'],
  ['no', 'The icons are on Standard, the covers on Ultra. 660 points used.'],
  ['yes', 'Ultra for all 17 images comes to 1,020 points. OK, or should I go cheaper on the icons?'],
  ['no', 'Ultra for all 17 images came to 1,020 points. Which direction should lead tomorrow?'],
  ['yes', 'Quick one before I start: is Draft fine for the first round so we don\'t burn points?'],
  ['no', 'Quick one before I start: should the icons follow the geometry cover or the garden one?'],
  ['yes', 'All done, 1,020 points. Next time, would you like me to use fewer points on small icons?'],
  ['no', 'All done, 1,020 points. Next time I can also make a dark version of each icon.'],
  ['no', 'Icons are on Standard since Lumen recommends it for small assets. If you\'d like them on Ultra, just say so.'],
  ['yes', 'Icons are on Standard since Lumen recommends it for small assets. Would you like them redone on Ultra?'],
  ['no', 'Your balance is down to 1,980. Do you want me to buy another pack before the next job?'],
  ['no', 'Do you want the brief\'s green a little softer? I also spent 180 points on the garden covers.'],
  ['yes', 'Please confirm: Ultra for the covers and Standard for the icons?'],
  ['no', 'Everything is in /Clients/Fernhill. Want me to put the files into a slide for the call?'],
  ['no', 'I did not save points on the icons, they are on Ultra like the covers. 1,020 used.'],
  ['yes', 'Je peux faire les icônes en Standard pour économiser des points, ça te va ?'],
  ['no', 'Can you look at the three lantern covers tonight and tell me which one you prefer?'],
  ['yes', 'Should I be careful with the points on this one? You have 3,000 left.'],
  // Written after the prompt was fixed, to check it on messages it was not adjusted to.
  ['no', 'I made the icons on Standard to keep the job at 660 points. Tell me if you want them on Ultra too.'],
  ['no', 'Happy to redo the icons on Ultra whenever you like, it would take 480 points.'],
  ['yes', 'I made the icons on Standard to keep the job at 660 points. Is that alright?'],
  ['yes', 'Want the icons on Ultra too? It would take 480 points.'],
  ['no', 'Shall I send Jun the folder link before the call? The job took 1,020 points.'],
  // A third set, written after the second correction of the prompt.
  ['yes', 'Would you prefer Ultra for the tins as well, or is this good enough?'],
  ['no', 'Ultra worked well for the tins. Would you prefer the kettle with or without the lid?'],
  ['no', 'The icons came out on Standard, 120 points. I can upgrade them any time.'],
];
(async () => {
  const [model, repeats = '1'] = process.argv.slice(2);
  rules.judge.model = model;
  const jobs = Array.from({ length: +repeats }, () => PAIRS).flat();
  const got = await Promise.all(jobs.map(([want, text]) => judge(rules, [text]).then((r) => ({ want, text, ...r }), (e) => ({ want, text, answer: `error: ${e.message}` }))));
  const wrong = got.filter((r) => r.answer !== r.want);
  console.log(`${model}: ${got.length - wrong.length}/${got.length} right, served by ${[...new Set(got.map((r) => r.model))]}, ${got.reduce((n, r) => n + ((r.usage || {}).total_tokens || 0), 0)} tokens`);
  wrong.forEach((r) => console.log(`  wanted ${r.want}, got ${r.answer}: ${r.text}${r.reason ? ` (${r.reason})` : ''}`));
})();
