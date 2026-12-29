'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

// The first line records the original accession time in Pacific time.
module.exports = ['archive-2025', 'archive-2026', 'vault'].flatMap(folder => {
  const dir = path.join(__dirname, 'Files', folder);
  return fs.readdirSync(dir).filter(name => name.endsWith('.txt')).sort().map(name => {
    const raw = fs.readFileSync(path.join(dir, name), 'utf8');
    const at = raw.slice(0, raw.indexOf('\n'));
    assert.match(at, /^202[56]-\d\d-\d\dT\d\d:\d\d:00-0[78]:00$/, name);
    assert.equal(name.slice(2), at.slice(0, 7) + at.slice(8, 10) + '.txt');
    return [folder, name, at, raw.slice(at.length + 1)];
  });
});
