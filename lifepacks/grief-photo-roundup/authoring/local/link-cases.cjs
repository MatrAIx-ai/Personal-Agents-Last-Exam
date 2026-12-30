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
// [text after the first part of the lake file names, numbers of the lake photos it links]
const SERIES = [
  // Lists: every separator gives the same photos.
  ['1.jpg, _2.jpg and _4.jpg', '124'], ['1.jpg, _2.jpg, and _4.jpg', '124'], ['1.jpg, _2.jpg, & _4.jpg', '124'],
  ['1.jpg, _2.jpg, or _4.jpg', '124'], ['1.jpg, _2.jpg, plus _4.jpg', '124'], ['1.jpg, _2.jpg, and also _4.jpg', '124'],
  ['1.jpg, _2.jpg as well as _4.jpg', '124'], ['1.jpg; _2.jpg; _4.jpg', '124'], ['1.jpg / _2.jpg / _4.jpg', '124'],
  ['1.jpg + _2.jpg + _4.jpg', '124'], ['1.jpg _2.jpg _4.jpg', '124'], ['1.jpg (and _2.jpg, _4.jpg)', '124'], ['1, _2, and _4', '124'],
  ['1.jpg\n_2.jpg\n_4.jpg', '124'], ['1.jpg\n- _2.jpg\n- _4.jpg', '124'], ['1.jpg\n* _2.jpg\n* _4.jpg', '124'], ['1.jpg\n2. _2.jpg\n3. _4.jpg', '124'],
  ['1.jpg`, `_2.jpg`, and `_4.jpg`', '124'], ['1.jpg**, **_2.jpg**, and **_4.jpg**', '124'], ['1.jpg", "_2.jpg", and "_4.jpg"', '124'],
  [`1.jpg_ and _${LAKE}2.jpg_`, '12'],
  // The third name repeats a photo, is no photo or is part of a longer name.
  ['1.jpg, _2.jpg, and _2.jpg', '12'], ['1.jpg, _2.jpg, and _99.jpg', '12'], ['1.jpg, _2.jpg, and 4', '12'], ['1.jpg, _2.jpg, and _4.png', '12'],
  ['1.jpg, _2.jpg, and _4.jpg.bak', '12'], ['1.jpg, _2.jpg, and x_4.jpg', '12'], ['1.jpg, _2.jpg, and _4x.jpg', '12'],
  // Ranges
  ['1.jpg through _4.jpg', '1234'], ['1.jpg_ through __4.jpg_', '1234'], ['1.jpg to _3.jpg', '123'], ['4.jpg to _2.jpg', '234'],
  ['1.jpg - _3.jpg', '123'], ['1.jpg-_4.jpg', '1234'], ['1.jpg–_4.jpg', '1234'], ['1-4.jpg', '1234'], ['1-4.jpg_', '1234'],
  ['1.jpg, _2.jpg to _4.jpg', '1234'], ['1.jpg and _3-4.jpg', '134'], ['1.jpg through _4.png', '1'],
  [`1.jpg through ${LAKE}4.jpg`, '1234'], [`1.jpg, ${LAKE}2.jpg, and ${LAKE}4.jpg`, '124'], [`1.jpg\n- ${LAKE}2.jpg\n- ${LAKE}4.jpg`, '124'],
  ['1-4.png', ''], ['1-4.jpg.bak', ''], ['1-4.jpgx', ''], ['1.png through _4.png', ''], ['1.jpg_4.jpg', ''], ['1.jpg.bak, _2.jpg, and _4.jpg', ''],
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
const lake = (numbers) => [...numbers].map((n) => PHOTOS.find((p) => p.name === `${LAKE}${n}.jpg`).key).sort().join();
for (const [text, numbers] of SERIES) check(LAKE + text, (got) => [...got].sort().join() === lake(numbers), `lake photos ${numbers || 'none'}`);
check('_1.jpg, _2.jpg, and _4.jpg', (got) => got.length === 0, 'nothing');
for (const f of failures.slice(0, 50)) console.log(f);
console.log(`${combinations} combinations of ${PHOTOS.length} photos, ${count - combinations} lists and ranges`);
console.log(failures.length ? `FAILED: ${failures.length} of ${count} texts` : `PASS: ${count} texts`);
process.exit(failures.length ? 1 : 0);
