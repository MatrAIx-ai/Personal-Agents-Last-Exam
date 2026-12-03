'use strict';
// Seeded randomness for the dataset generator. Every stream is keyed by a string (a day, a month, a record), so a draw
// never depends on how many draws other days made: a run stopped at an earlier clock is an exact prefix of a full run.
// sfc32 on 32-bit integers; identical on every Node version.
const crypto = require('node:crypto');
const SEED_KEY = 'mochadillo-dataset-v1';

function rng(key) {
  const h = crypto.createHash('sha256').update(SEED_KEY + '|' + key).digest();
  let a = h.readUInt32BE(0), b = h.readUInt32BE(4), c = h.readUInt32BE(8), d = h.readUInt32BE(12);
  const next = () => {
    a >>>= 0; b >>>= 0; c >>>= 0; d >>>= 0;
    let t = (a + b) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = (c << 21) | (c >>> 11);
    d = (d + 1) | 0;
    t = (t + d) | 0;
    c = (c + t) | 0;
    return (t >>> 0) / 4294967296;
  };
  for (let i = 0; i < 12; i++) next();
  const r = {
    next,
    int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)),
    pick: list => list[Math.floor(next() * list.length)],
    chance: p => next() < p,
    // pairs: [[value, weight], ...]
    weighted(pairs) {
      const total = pairs.reduce((s, p) => s + p[1], 0);
      let x = next() * total;
      for (const [v, w] of pairs) { if ((x -= w) < 0) return v; }
      return pairs[pairs.length - 1][0];
    },
    shuffle(list) {
      const out = list.slice();
      for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
      return out;
    },
    sample(list, n) { return r.shuffle(list).slice(0, n); }
  };
  return r;
}

module.exports = {rng, SEED_KEY};
