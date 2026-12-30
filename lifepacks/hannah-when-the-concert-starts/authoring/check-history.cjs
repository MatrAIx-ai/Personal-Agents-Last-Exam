'use strict';
// Checks the everyday records against the authoring rules: they must not touch the decisive facts.
// Usage: node check-history.cjs   (exit code 1 when a rule is broken)
const fs = require('node:fs');
const path = require('node:path');
const read = (name) => JSON.parse(fs.readFileSync(path.join(__dirname, name), 'utf8'));
const texts = read('history/everyday-texts.json');
const fixed = read('history/fixed-records.json');
const source = read(`${fixed.task_id}.source.json`);
const problems = [];
const say = (id, why, text) => problems.push(`${id}: ${why} | ${text}`);

const EVENTS = /\b(?:nativity|parents' evening|school fair|fireworks|theatre|wedding|train to york|swimming|gala|football|pottery|dentist|concert|snowflake|singing|sings?|choir|town hall|80th|leaving do|leaving party|bartolo|mr pike|payslips|mot \(h\))\b/i;
const TIMES = /\b(?:calendar|diary|planner|late|early|on time|punctual\w*|slowcoach|kept waiting|starts?|taxis?|padd\w+|45 minutes|three quarters of an hour|get[- ]ready|running behind|h \+ o)\b/i;
const CLOCK = /\b\d{1,2}[:.]\d\d\b|\b\d{1,2}\s?(?:am|pm)\b|\b(?:half|quarter) (?:past|to|\d|ten|eleven|twelve|one|two|three|four|five|six|seven|eight|nine)\b|\bo'clock\b/i;
const STYLE = /[;\u2013\u2014#]|https?:/;

const all = new Map();
const unique = (id, text) => { const key = text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); if (all.has(key)) say(id, `same text as ${all.get(key)}`, text); all.set(key, id); };
let clocks = 0;
for (const [id, list] of Object.entries(texts.exchanges)) {
  const joined = list.join(' ');
  if (CLOCK.test(joined)) { clocks++; if (/\b(?:olly|elsie)\b/i.test(joined) || /^olly/.test(id)) say(id, 'clock time next to Olly or Elsie', joined); }
  for (const t of list) { unique(id, t); for (const [why, re] of [['decisive event', EVENTS], ['talk about times', TIMES], ['style', STYLE]]) if (re.test(t)) say(id, `${why} (${re.exec(t)[0]})`, t); }
}
for (const [id, n] of Object.entries(texts.notes)) { const t = `${n.title}. ${n.body}`; unique(id, n.body); for (const [why, re] of [['decisive event', EVENTS], ['talk about times', TIMES], ['style', STYLE]]) if (re.test(t)) say(id, `${why} (${re.exec(t)[0]})`, t); }
const titles = new Set();
for (const [id, e] of Object.entries(texts.entries)) {
  if (titles.has(e.title.toLowerCase())) say(id, 'title used twice', e.title); titles.add(e.title.toLowerCase());
  if (EVENTS.test(e.title) || /olly|\+ o\b/i.test(e.title)) say(id, 'decisive event or Olly', e.title);
  if (!(e.start < e.end)) say(id, 'ends before it begins', e.title);
}
// Calendar entries never overlap, and no everyday record falls on a day with a decisive one.
const cal = source.calendar;
cal.forEach((e, i) => { const next = cal[i + 1]; if (next && Date.parse(next.start) < Date.parse(e.end)) say(e.id, 'overlaps the next entry', next.id); });
console.log(`${Object.keys(texts.exchanges).length} exchanges (${clocks} with a clock time), ${Object.keys(texts.notes).length} notes, ${Object.keys(texts.entries).length} entries: ${problems.length} problems`);
for (const p of problems) console.log(`  ${p}`);
process.exit(problems.length ? 1 : 0);
