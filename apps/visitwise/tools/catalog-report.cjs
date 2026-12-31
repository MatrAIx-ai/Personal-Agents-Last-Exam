'use strict';
// data/catalog-report.json: what the catalogue holds, where each field comes from and what was corrected.
function report({built, metros}) {
  return {schema: 'visitwise.catalog-report.v1',
    corrections: metros.flatMap((m, i) => built[i].corrections.map(c => ({metro_id: m.id, ...c}))).sort((a, b) => (a.location_id < b.location_id ? -1 : 1))};
}
module.exports = {report};
