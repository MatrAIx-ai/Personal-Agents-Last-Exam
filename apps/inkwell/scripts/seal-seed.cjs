#!/usr/bin/env node
'use strict';
// For task authors. A seed must carry the SHA-256 of every document version,
// and the same value on each signature and completion record. Write the seed
// with any placeholder there, then run:
//   node scripts/seal-seed.cjs path/to/seed.json
// The file is rewritten with the computed hashes. Nothing else is changed, and
// env.load_seed still validates the result.
const fs = require('node:fs');
const { versionHash } = require('../src/hashing.cjs');

function seal(data) {
  for (const envelope of data.envelopes) {
    for (const version of envelope.versions) version.sha256 = versionHash(envelope.envelope_id, version);
    const final = envelope.versions[envelope.versions.length - 1];
    for (const signature of envelope.signatures) if (signature.version === final.version) signature.sha256 = final.sha256;
    if (envelope.completion && envelope.completion.version === final.version) envelope.completion.sha256 = final.sha256;
  }
  return data;
}

module.exports = { seal };
if (require.main === module) {
  const file = process.argv[2];
  if (!file) throw new Error('Usage: node scripts/seal-seed.cjs path/to/seed.json');
  fs.writeFileSync(file, JSON.stringify(seal(JSON.parse(fs.readFileSync(file, 'utf8'))), null, 2) + '\n');
  console.log('Sealed ' + file);
}
