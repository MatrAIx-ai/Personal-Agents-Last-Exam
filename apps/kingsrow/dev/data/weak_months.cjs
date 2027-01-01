#!/usr/bin/env node
'use strict';
// Lists source months whose extract has fewer complete rapid (or, for 2026-10/11, blitz)
// Swiss events than the Thursdays to fill, so they can be re-streamed deeper.
const B = require('./build_dataset.cjs');
const need = {};
for (const d of B.thursdays('2025-01-02', '2026-12-03')) { const m = d.slice(0, 7) === '2026-12' ? '2026-11' : d.slice(0, 7); need[m] = (need[m] || 0) + 1; }
const blitz = {};
for (const d of B.thursdays('2026-10-01', '2026-12-03')) { const m = d.slice(0, 7) === '2026-12' ? '2026-11' : d.slice(0, 7); blitz[m] = (blitz[m] || 0) + 1; }
const weak = [];
for (const m of B.sourceMonths) {
  const ev = B.reconstruct(m), r = ev.filter(e => e.cat === 'rapid'), b = ev.filter(e => e.cat === 'blitz');
  const withDaniela = r.filter(e => e.daniela).length;
  const ok = r.length >= need[m] && b.length >= (blitz[m] || 0);
  console.log(m, 'rapid', r.length, '(Daniela-ready', withDaniela + ')', 'need', need[m], 'blitz', b.length, 'need', blitz[m] || 0, ok ? 'ok' : 'WEAK');
  if (!ok) weak.push(m);
}
console.log('WEAK ' + weak.join(' '));
