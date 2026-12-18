'use strict';
// Evaluation dataset (proposal §4 "Synthetic data and assets" checks): the committed files match their manifest, the default seed and an
// earlier slice pass the seed schema and validateSeed at their clocks. Reads the committed data/ files; never regenerates them.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const {compile} = require('./schema-validator.cjs');
const {validateSeed} = require('../src/model.cjs');
const S = require('../scripts/slice-seed.cjs');
const root = path.resolve(__dirname, '..'), data = rel => path.join(root, 'data', rel);
const seedValid = compile(require('../schemas/seed.schema.json'), path.join(root, 'schemas'));
const manifest = JSON.parse(fs.readFileSync(data('manifest.json'), 'utf8'));
const accept = (seed, clock) => {assert.ok(seedValid(seed), 'seed schema at ' + clock); validateSeed(S.context(clock), seed);};

const listed = dir => fs.readdirSync(dir, {withFileTypes:true}).flatMap(d => d.isDirectory() ? listed(path.join(dir, d.name)) : [path.relative(data(''), path.join(dir, d.name)).split(path.sep).join('/')]);

test('dataset: every data file is in data/manifest.json with its size and SHA-256 (text added without regenerating fails)', () => {
  assert.deepEqual(listed(data('')).filter(n => n !== 'manifest.json').sort(), Object.keys(manifest.files).sort());
  assert.ok(manifest.files['default-seed.json'] && manifest.files['timeline.json'] && manifest.files['staged-schedule.json']);
  for (const [name, f] of Object.entries(manifest.files)) {
    const bytes = fs.readFileSync(data(name));
    assert.deepEqual({bytes:bytes.length, sha256:crypto.createHash('sha256').update(bytes).digest('hex')}, f, name);
  }
});

test('dataset: the default seed is under 4,000,000 bytes and passes the schema and validateSeed at its clock; activity moved past the clock fails', () => {
  const bytes = fs.readFileSync(data('default-seed.json')), seed = JSON.parse(bytes);
  assert.ok(bytes.length < 4000000, bytes.length + ' bytes');
  accept(seed, manifest.clock);
  const late = structuredClone(seed), inst = late.instances.find(i => i.chat.length);
  inst.chat[inst.chat.length - 1].at = '2026-12-01T09:00:00-06:00';
  assert.throws(() => validateSeed(S.context(manifest.clock), late), e => e.code === 'invalid_seed' && /after the clock/.test(e.message));
});

test('dataset: the slice at 2026-04-14 passes the schema and validateSeed', () => {
  const clock = '2026-04-14T08:30:00-05:00', cut = S.slice(S.loadTimeline(), clock);
  accept(cut.seed, clock);
  assert.ok(cut.seed.instances.length > 100 && cut.later > 0, 'history before the slice clock, later steps left out');
});
