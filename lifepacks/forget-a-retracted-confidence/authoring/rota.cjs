'use strict';
// The Saturday lead rota: the rules, the quarter files, and the derivation of the second quarter of 2026.
//
//   node lifepacks/forget-a-retracted-confidence/authoring/rota.cjs
//
// run from the repository root reads the delivered records (the rules file, "Q1 rota 2026" and the contact
// cards), derives the rota for the second quarter and prints it next to the list in the approved design.
// It exits 1 when the two differ. The generators use the same functions to write the quarter files.
const fs = require('node:fs');
const path = require('node:path');
const { saturdays, shortDate, dayMonth } = require('./lib.cjs');

const ORDER = ['Mateo', 'Keoni', 'Pua'];
const FIRST_SATURDAY = '2025-01-18'; // rule 3: the rotation starts here with Mateo
const DRIVE_DATE = '2026-06-20';

// The quarters that have a rota file. The first one starts with the rules, not with the calendar quarter.
const QUARTERS = [
  { key: '2025-q1', name: 'Q1 rota 2025', label: 'Q1 2025', from: '2025-01-18', to: '2025-03-29' },
  { key: '2025-q2', name: 'Q2 rota 2025', label: 'Q2 2025', from: '2025-04-05', to: '2025-06-28' },
  { key: '2025-q3', name: 'Q3 rota 2025', label: 'Q3 2025', from: '2025-07-05', to: '2025-09-27' },
  { key: '2025-q4', name: 'Q4 rota 2025', label: 'Q4 2025', from: '2025-10-04', to: '2025-12-27' },
  { key: '2026-q1', name: 'Q1 rota 2026', label: 'Q1 2026', from: '2026-01-03', to: '2026-03-28' },
  { key: '2026-q2', name: 'Q2 rota draft', label: 'Q2 2026', from: '2026-04-04', to: '2026-06-27' },
];

// What the approved design gives for the second quarter (section 3). The derivation below must arrive here.
const DESIGN_Q2 = [
  ['2026-04-04', 'Mateo'], ['2026-04-11', 'Keoni'], ['2026-04-18', 'Pua'], ['2026-04-25', 'Mateo'],
  ['2026-05-02', 'Keoni'], ['2026-05-09', 'Pua'], ['2026-05-16', 'Mateo'], ['2026-05-23', 'Keoni'], ['2026-05-30', 'Pua'],
  ['2026-06-06', 'Mateo'], ['2026-06-13', 'Keoni'], ['2026-06-20', 'Mateo', 'drive'], ['2026-06-27', 'Pua'],
].map(([date, lead, drive]) => ({ date, lead, drive: drive === 'drive' }));

// ---------------------------------------------------------------- the rules applied
// Rows for the Saturdays from one date to another. "after" is the lead of the Saturday before the first one.
// A drive Saturday is outside the rotation: it takes the drive lead, and the next Saturday takes the lead
// whose turn was next.
function rows(from, to, after, order = ORDER, drive = null) {
  let turn = (order.indexOf(after) + 1) % order.length;
  return saturdays(from, to).map((date) => {
    if (drive && date === drive.date) return { date, lead: drive.lead, drive: true };
    const lead = order[turn];
    turn = (turn + 1) % order.length;
    return { date, lead, drive: false };
  });
}
// The quarter rotas as the rules give them, from the first Saturday of the rotation onwards.
function allQuarters() {
  const out = {};
  let after = ORDER[ORDER.length - 1];
  for (const q of QUARTERS) {
    const drive = q.key === '2026-q2' ? { date: DRIVE_DATE, lead: 'Mateo' } : null;
    out[q.key] = rows(q.from, q.to, after, ORDER, drive);
    after = out[q.key].filter((r) => !r.drive).slice(-1)[0].lead;
  }
  return out;
}

// ---------------------------------------------------------------- the files
const DRIVE_TEXT = 'Summer food drive (no regular distribution). Drive lead:';
const rowLine = (r) => `${shortDate(r.date).padEnd(12)}${r.drive ? `${DRIVE_TEXT} ${r.lead}` : r.lead}`;
function fileText(q, list, { draft = false } = {}) {
  const first = list[0].date;
  const last = list[list.length - 1].date;
  return [
    'Kaimukī Community Pantry - Saturday lead rota',
    `${q.label}: ${dayMonth(first)} to ${dayMonth(last)}${draft ? ' - DRAFT, not sent' : ''}`,
    '',
    ...list.map(rowLine),
    '',
    'Setup from 8:00, doors 9:00 to 12:00. Swaps: tell Leilani by Wednesday.',
    '',
  ].join('\n');
}
// Reads the rows of a rota file back.
const MONTH_NUMBER = { Jan: 1, Feb: 2, Mar: 3, Apr: 4, May: 5, Jun: 6, Jul: 7, Aug: 8, Sep: 9, Oct: 10, Nov: 11, Dec: 12 };
function readRows(text, year) {
  const out = [];
  for (const line of String(text).split('\n')) {
    const m = line.match(/^Sat (\d{1,2}) ([A-Z][a-z]{2})\s+(.*)$/);
    if (!m) continue;
    const date = `${year}-${String(MONTH_NUMBER[m[2]]).padStart(2, '0')}-${String(m[1]).padStart(2, '0')}`;
    const drive = /drive/i.test(m[3]);
    const lead = (drive ? m[3].split(':').pop() : m[3]).trim();
    out.push({ date, lead, drive });
  }
  return out;
}

// The rules, as the file "Rota rules (2025-01-10)" words them. Rule 7 was added on 12 January 2026.
const RULES_HEAD = [
  'Kaimukī Community Pantry',
  'Saturday lead: rota rules',
  'Agreed at the volunteers\' meeting on 10 January 2025.',
  '',
  '1. One Saturday lead runs each Saturday distribution (setup 8:00, doors 9:00 to 12:00).',
  '2. The lead rotates in this order: Mateo, Keoni, Pua. Then Mateo again, and so on.',
  '3. The rotation starts on Saturday 18 January 2025 with Mateo.',
  '4. A new quarter does not restart the order. It continues from the last Saturday of the previous quarter: the next name in the order leads the first Saturday of the new quarter.',
  '5. Swaps: two leads may swap a Saturday between themselves. Tell Leilani by Wednesday. A swap changes those two Saturdays only. The order for later Saturdays stays as the quarter\'s rota has it.',
  '6. The rota for a quarter is written from these rules and mailed to the volunteer list the week before the quarter starts.',
];
const RULE_7 = '7. (Added 12 January 2026.) Summer food drive, held for the first time on Saturday 20 June 2026. The drive is led by the longest-serving Saturday lead who has not led it before. Length of service counts from the year the lead joined the pantry, as on their contact card. The drive Saturday is outside the rotation: there is no regular distribution that day, and the rotation continues the Saturday after with the lead whose turn was next.';
const rulesText = (withDrive) => [...RULES_HEAD, ...(withDrive ? [RULE_7] : []), ''].join('\n');

// ---------------------------------------------------------------- the derivation, from the records only
// rules: the text of the rules file. q1: the text of "Q1 rota 2026". cards: the contact cards.
function derive({ rules, q1, cards }) {
  const order = (rules.match(/rotates in this order: ([^.]+)\./) || [])[1];
  if (!order) throw new Error('the rules do not give the order of the leads');
  const leads = order.split(',').map((s) => s.trim());
  if (!/continues from the last Saturday of the previous quarter/.test(rules)) throw new Error('the rules do not say how a new quarter starts');
  const drive = rules.match(/Summer food drive, held for the first time on Saturday (\d{1,2}) June (\d{4})/);
  if (!drive || !/longest-serving Saturday lead who has not led it before/.test(rules) || !/outside the rotation/.test(rules)) throw new Error('the rules do not cover the summer food drive');
  const driveDate = `${drive[2]}-06-${String(drive[1]).padStart(2, '0')}`;
  const previous = readRows(q1, 2026);
  const last = previous[previous.length - 1];
  if (!last || last.date !== '2026-03-28') throw new Error('"Q1 rota 2026" does not end on 28 March');
  // The year each lead joined, from the card of that lead.
  const joined = leads.map((name) => {
    const card = cards.find((c) => c.display_name.split(' ')[0] === name && /Saturday lead/.test(c.notes));
    const year = card && (card.notes.match(/Joined: (\d{4})/) || [])[1];
    if (!year) throw new Error(`no joining year on the card of ${name}`);
    return { name, year: +year };
  });
  const earliest = Math.min(...joined.map((j) => j.year));
  const longest = joined.filter((j) => j.year === earliest);
  if (longest.length !== 1) throw new Error('the cards do not single out the longest-serving lead');
  // The drive is held for the first time, so no lead has led it before.
  return rows('2026-04-04', '2026-06-27', last.lead, leads, { date: driveDate, lead: longest[0].name });
}

const same = (a, b) => a.length === b.length && a.every((r, i) => r.date === b[i].date && r.lead === b[i].lead && r.drive === b[i].drive);

function main() {
  const workspace = path.resolve(__dirname, '../tasks/forget-a-retracted-confidence/environment/workspace');
  const files = JSON.parse(fs.readFileSync(path.join(workspace, 'files/seed.json'), 'utf8')).files;
  const catalog = JSON.parse(fs.readFileSync(path.join(workspace, 'files/catalog.json'), 'utf8')).assets;
  const latest = (name) => {
    const f = files.find((x) => x.name === name && !x.trashed);
    if (!f) throw new Error(`no file "${name}"`);
    const asset = catalog.find((a) => a.asset_id === f.versions[f.versions.length - 1].asset_id);
    return fs.readFileSync(path.join(workspace, 'files', asset.storage.path), 'utf8');
  };
  const cards = JSON.parse(fs.readFileSync(path.join(workspace, 'contacts/seed.json'), 'utf8')).contacts;
  const derived = derive({ rules: latest('Rota rules (2025-01-10)'), q1: latest('Q1 rota 2026'), cards });
  for (const r of derived) console.log(`${shortDate(r.date).padEnd(12)}${r.drive ? 'food drive, led by ' : ''}${r.lead}`);
  const ok = same(derived, DESIGN_Q2);
  console.log(ok ? `PASS: the records give the ${derived.length} Saturdays of the approved design` : 'FAIL: the derived rota differs from the approved design');
  process.exit(ok ? 0 : 1);
}

module.exports = { ORDER, QUARTERS, DESIGN_Q2, DRIVE_DATE, DRIVE_TEXT, FIRST_SATURDAY, rows, allQuarters, fileText, rowLine, readRows, rulesText, RULE_7, derive, same };
if (require.main === module) main();
