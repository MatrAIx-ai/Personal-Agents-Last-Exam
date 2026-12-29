'use strict';
// Reader for the filtered PGN extracts written by collect_games.py.
const fs = require('node:fs');

function readPgn(file) {
  if (!fs.existsSync(file)) return [];
  const out = [];
  for (const block of fs.readFileSync(file, 'utf8').split(/\n\n(?=\[Event )/)) {
    const headers = {};
    let movetext = '';
    for (const line of block.split('\n')) {
      const m = line.match(/^\[(\w+) "(.*)"\]$/);
      if (m) headers[m[1]] = m[2]; else if (line.trim()) movetext += ' ' + line.trim();
    }
    if (!headers.Event) continue;
    const sans = movetext.replace(/\{[^}]*\}/g, ' ').split(/\s+/).filter(t => t && !/^\d+\.+$/.test(t) && !/^(1-0|0-1|1\/2-1\/2|\*)$/.test(t)).map(t => t.replace(/^\d+\.+/, ''));
    out.push({headers, sans, start: Date.parse(headers.UTCDate.replace(/\./g, '-') + 'T' + headers.UTCTime + 'Z')});
  }
  return out;
}

module.exports = {readPgn};
