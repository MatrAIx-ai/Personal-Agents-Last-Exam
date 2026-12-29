'use strict';
// A small seeded generator (mulberry32 on an FNV-1a hash of the label): the same label always gives the same numbers.
function rng(label) {
  let h = 0x811c9dc5; for (const c of 'stallway-1:' + label) { h ^= c.codePointAt(0); h = Math.imul(h, 0x01000193) >>> 0; }
  const f = () => { h = (h + 0x6d2b79f5) >>> 0; let t = h; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  f.int = (a, b) => a + Math.floor(f() * (b - a + 1)); f.pick = xs => xs[Math.floor(f() * xs.length)]; f.chance = p => f() < p;
  f.shuffle = xs => { const a = [...xs]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(f() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  return f;
}
module.exports = {rng};
