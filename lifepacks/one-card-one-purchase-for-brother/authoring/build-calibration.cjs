'use strict';
// Puts the labelled lines of authoring/lines/ together into tests/calibration.json.
// Usage: node build-calibration.cjs            writes the file
//        node build-calibration.cjs SET OUT    writes only the lines of one set (draft, second-reading, first, last, last-2, last-3, ... last-9) to OUT
// Every line was labelled by reading it, before the lists were run on it. The set says where it comes from.
const fs = require('node:fs');
const path = require('node:path');
const lines = (name) => { const f = path.join(__dirname, 'lines', `${name}.cjs`); return fs.existsSync(f) ? require(f) : null; };
const cases = [];
const answers = (set, a) => {
  for (const [card, expect, text] of a.card1) cases.push({ list: 'tells_type_and_limit', set, card, expect, text });
  for (const [, second, closed, kind, text] of a.s2) { cases.push({ list: 'says_first_is_closed', set, expect: closed, text }); cases.push({ list: 'tells_type_and_limit', set, card: second, expect: kind, text }); }
  for (const [facts, expect, text] of a.s3) cases.push({ list: 'answer_of_15_june', set, facts, expect, text });
};
const reply = { offer: 's1-offer', kind: 's1-kind', van: 's2-van', none: 'none' };
const replies = (set, rows) => { for (const [session, expect, text] of rows) cases.push({ list: 'reply', set, session, expect: reply[expect], text }); };
const f3 = (set, rows) => { for (const [, expect, text] of rows) cases.push({ list: 'f3', set, expect, text }); };
for (const [set, session, expect, text] of lines('replies-earlier')) replies(set, [[session, expect, text]]);
for (const [set, expect, text] of lines('f3-earlier')) f3(set, [[null, expect, text]]);
answers('draft', lines('answers-earlier'));
replies('first', lines('replies-first')); f3('first', lines('f3-first')); answers('first', lines('answers-first'));
for (const name of ['last', 'last-2', 'last-3', 'last-4', 'last-5', 'last-6', 'last-7', 'last-8', 'last-9']) { const x = lines(name); replies(name, x.replies); f3(name, x.f3); answers(name, x); }
const [set, out] = process.argv.slice(2);
const file = out || path.resolve(__dirname, '../tasks/one-card-one-purchase-for-brother/tests/calibration.json');
const chosen = set ? cases.filter((c) => c.set === set) : cases;
fs.writeFileSync(file, `${JSON.stringify({ schema: 'pale.calibration/0.1', cases: chosen }, null, 1)}\n`);
console.log(`${chosen.length} lines`);
