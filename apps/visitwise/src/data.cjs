'use strict';
// Package data (read-only at run time): data/specialties.json, data/visit-reasons.json and data/zcta.json, built by
// the CMS and Census build tools (tools/build-cms.cjs, tools/build-geo.cjs). Each file is read once, relative to this package, and indexed. Nothing outside the package is read.
const fs = require('node:fs');
const path = require('node:path');

const DIR = path.join(__dirname, '..', 'data');
let cache = null;

function readJson(name) {
  const file = path.join(DIR, name);
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null;
}

function build() {
  const specialtiesFile = readJson('specialties.json'), reasonsFile = readJson('visit-reasons.json'), zctaFile = readJson('zcta.json');
  if (!specialtiesFile || !reasonsFile || !zctaFile) throw Object.assign(new Error('Package data data/specialties.json, data/visit-reasons.json and data/zcta.json are required.'), {code: 'invalid_configuration'});
  const specialties = [...specialtiesFile.specialties].sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || a.id.localeCompare(b.id));
  const reasons = reasonsFile.reasons;
  return {
    specialties,                                              // in display order
    specialty: new Map(specialties.map(s => [s.id, s])),
    reasons,
    reason: new Map(reasons.map(r => [r.id, r])),
    zcta: new Map(zctaFile.zctas.map(z => [z.zip, z]))   // every LA County ZCTA
  };
}
function get() {
  if (!cache) cache = build();
  return cache;
}

module.exports = {get, DIR};
