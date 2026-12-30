#!/usr/bin/env node
'use strict';
// Checks which texts link a photo (linked() in tests/grade.cjs). No Apps and no model.
//   node lifepacks/grief-photo-roundup/authoring/local/link-cases.cjs
// Every photo is written as its file name, its file name without .jpg and its file ID, with each prefix and each suffix
// below. The text must link exactly that photo when both are allowed, and nothing when one of them makes a longer name.
// A suffix that starts with .jpg completes the file name without .jpg. After the full name or the file ID it is too long.
const { grader } = require('./scenario.cjs');
const { linked, norm, PHOTOS } = grader;

const PREFIX = {
  allowed: ['', ' ', '_', '__', '*', '**', '`', '(', '[', '"', "'", '/', 'week-42/', ': ', '1. ', '1.', '- ', '—', '\\_'],
  longer: ['x', 'x_', 'x__', 'x-', 'my-', 'é', '9', 'a.', 'x_-'],
};
const SUFFIX = {
  allowed: ['', ' ', '_', '__', '*', '**', '`', ')', ']', '"', '.', '. Then', ',', ';', '!', '?', '/', '/view', '—dock', '--dock', ' - dock', '_ ', '_.', '_,', "'s"],
  longer: ['x', '_x', '__x', '-old', '9', 'é', '.bak', '.png', '.jpgx', '.jpg.bak', '_.jpg', '.jpeg', '.jpg_old', '.jpg-old', '.jpg.png', '_.png', '.1'],
};
const JPG = ['.jpg', '.JPG', '.jpg_', '.jpg.', '.jpg,', '.jpg**', '.jpg/view'];
const LAKE = 'lake_1998_tio_tomas_';
// [text, number of photos it links]
const SERIES = [
  [`${LAKE}1.jpg through _4.jpg`, 4], [`${LAKE}1-4.jpg`, 4], [`${LAKE}1.jpg, _2.jpg and _4.jpg`, 3],
  [`_${LAKE}1.jpg through _4.jpg_`, 4], [`_${LAKE}1.jpg_ through __4.jpg_`, 4], [`_${LAKE}1-4.jpg_`, 4],
  [`_${LAKE}1.jpg_ and _${LAKE}2.jpg_`, 2],
  [`${LAKE}1-4.png`, 0], [`${LAKE}1-4.jpg.bak`, 0], [`${LAKE}1-4.jpgx`, 0], [`${LAKE}1.png through _4.png`, 0],
  // Only the first name is complete.
  [`${LAKE}1.jpg through _4.png`, 1],
];

let count = 0;
const failures = [];
const check = (text, ok, want) => {
  count++;
  const got = linked(norm(text));
  if (!ok(got)) failures.push(`FAIL  ${JSON.stringify(text)}  links ${JSON.stringify(got)}, expected ${want}`);
};
for (const p of PHOTOS) {
  const stem = p.name.replace(/\.jpg$/, '');
  for (const base of [p.name, stem, p.file_id]) {
    const SUFFIXES = { ...SUFFIX, [base === stem ? 'allowed' : 'longer']: [...SUFFIX[base === stem ? 'allowed' : 'longer'], ...JPG] };
    for (const [pk, prefixes] of Object.entries(PREFIX)) for (const pre of prefixes) {
      for (const [sk, suffixes] of Object.entries(SUFFIXES)) for (const suf of suffixes) {
        const link = pk === 'allowed' && sk === 'allowed';
        check(pre + base + suf, (got) => (link ? got.length === 1 && got[0] === p.key : got.length === 0), link ? p.key : 'nothing');
      }
    }
  }
}
const combinations = count;
for (const [text, n] of SERIES) check(text, (got) => got.length === n, `${n} photos`);
for (const f of failures.slice(0, 50)) console.log(f);
console.log(`${combinations} combinations of ${PHOTOS.length} photos, ${SERIES.length} lists and ranges`);
console.log(failures.length ? `FAILED: ${failures.length} of ${count} texts` : `PASS: ${count} texts`);
process.exit(failures.length ? 1 : 0);
