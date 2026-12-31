'use strict';
// data/catalog-report.json: what the catalogue holds, where each field comes from and what was corrected.
const T = require('./catalog-text.cjs');
function report({built, metros, ctx}) {
  const schools = new Map();
  for (const {people} of ctx.pool.values()) for (const p of people) if (p.school && p.school !== 'OTHER') { const n = T.schoolName(p.school); if (n.written_out) schools.set(n.published, n.name); }
  return {schema: 'visitwise.catalog-report.v1',
    corrections: metros.flatMap((m, i) => built[i].corrections.map(c => ({metro_id: m.id, ...c}))).sort((a, b) => (a.location_id < b.location_id ? -1 : 1)),
    // Names of practices, hospitals and schools whose abbreviations are written out (tools/catalog-text.cjs).
    names_written_out: {practices: metros.flatMap((m, i) => built[i].renamed.map(r => ({metro_id: m.id, ...r}))), hospitals: ctx.hosp.shown.filter(h => h.written_out).map(({ccn, published, name}) => ({ccn, published, used: name})), medical_schools: [...schools].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([published, used]) => ({published, used}))}};
}
module.exports = {report};
