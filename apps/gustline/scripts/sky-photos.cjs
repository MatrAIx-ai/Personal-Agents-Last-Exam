#!/usr/bin/env node
// Sky photo inventory for the Gustline GUI.
// Cross-checks gui/assets/sky/*.jpg against gui/assets/credits.json and
// prints a one-line JSON summary. With --check it exits non-zero when a
// photo lacks a credit (or has several), a credit points at a missing file,
// a credit field is empty, a source is not a Wikimedia Commons file page, or
// a sky kind lacks one of its three variants (<kind>.jpg, <kind>-2.jpg,
// <kind>-3.jpg).
'use strict';

const fs = require('fs');
const path = require('path');

const GUI = path.join(__dirname, '..', 'gui');
const SKY_DIR = path.join(GUI, 'assets', 'sky');
const CREDITS = path.join(GUI, 'assets', 'credits.json');
const KINDS = [
  'sunny', 'mostly_sunny', 'partly_sunny', 'cloudy', 'rain', 'thunder',
  'night_thunder', 'snow', 'smoke', 'fog', 'night_clear', 'night_partly',
  'night_cloudy',
];
const VARIANTS = ['', '-2', '-3'];
const REQUIRED = ['file', 'shows', 'title', 'source', 'author', 'license'];
const SOURCE_PREFIX = 'https://commons.wikimedia.org/wiki/File:';

const problems = [];
const credits = JSON.parse(fs.readFileSync(CREDITS, 'utf8'));
const photos = fs.readdirSync(SKY_DIR).filter((f) => f.endsWith('.jpg')).sort();

const byFile = new Map();
for (const entry of credits) {
  for (const key of REQUIRED) {
    if (typeof entry[key] !== 'string' || entry[key].trim() === '') {
      problems.push(`${entry.file || '(no file)'}: empty ${key}`);
    }
  }
  if (typeof entry.source === 'string' && !entry.source.startsWith(SOURCE_PREFIX)) {
    problems.push(`${entry.file}: source is not a Commons file page`);
  }
  if (typeof entry.file === 'string') {
    if (!fs.existsSync(path.join(GUI, entry.file))) problems.push(`${entry.file}: file missing`);
    byFile.set(entry.file, (byFile.get(entry.file) || 0) + 1);
  }
}

for (const photo of photos) {
  const n = byFile.get(`assets/sky/${photo}`) || 0;
  if (n !== 1) problems.push(`assets/sky/${photo}: ${n} credit entries`);
}

const missing = [];
for (const kind of KINDS) {
  for (const v of VARIANTS) {
    if (!photos.includes(`${kind}${v}.jpg`)) missing.push(`${kind}${v}.jpg`);
  }
}
for (const m of missing) problems.push(`assets/sky/${m}: variant missing`);

const summary = {
  photos: photos.length,
  credits: credits.length,
  sky_credits: credits.filter((e) => String(e.file).startsWith('assets/sky/')).length,
  kinds: KINDS.length,
  missing_variants: missing.length,
  problems,
  ok: problems.length === 0,
};
console.log(JSON.stringify(summary));
if (process.argv.includes('--check') && problems.length) process.exit(1);
