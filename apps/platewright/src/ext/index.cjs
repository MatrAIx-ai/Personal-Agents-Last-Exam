'use strict';
// Joins the four extension groups. Each group owns its own file; this list is the only shared line.
const GROUPS = ['g1-recipes', 'g2-organizers', 'g3-planner', 'g4-shopping'].map(g => require('./' + g + '.cjs'));
const merge = key => {
  const out = {};
  for (const g of GROUPS) for (const [k, v] of Object.entries(g[key])) { if (out[k]) throw Error('Duplicate operation ' + k); out[k] = v; }
  return out;
};
module.exports = {
  READS: merge('READS'), WRITES: merge('WRITES'),
  validateSeed: (ctx, data) => GROUPS.forEach(g => g.validateSeed(ctx, data)),
  records: data => GROUPS.flatMap(g => g.records(data)),
  objects: data => GROUPS.flatMap(g => g.objects(data)),
  codes: GROUPS.flatMap(g => g.codes)
};
