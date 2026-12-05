'use strict';
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

function dedupe(out, entries) {
  const seen = new Map();
  let removed = 0, bytes = 0;
  for (const entry of entries) {
    const moved = new Map();
    for (const shot of entry.screenshots) {
      const file = path.join(out, shot.file);
      const data = fs.readFileSync(file);
      const key = crypto.createHash('sha256').update(data).digest('hex');
      const first = seen.get(key);
      if (first === undefined) { seen.set(key, shot.file); continue; }
      if (first === shot.file) continue;
      fs.rmSync(file);
      removed += 1;
      bytes += data.length;
      moved.set(shot.file, first);
      shot.file = first;
    }
    if (moved.has(entry.shown_in)) entry.shown_in = moved.get(entry.shown_in);
  }
  return { removed, bytes, kept: seen.size };
}

const shownName = (entry, folder) => path.posix.dirname(entry.shown_in) === folder ? path.posix.basename(entry.shown_in) : entry.shown_in;

module.exports = { dedupe, shownName };
