'use strict';
// Clinical record summary (optional workflow 5, read-only): released test results, medications, allergies,
// immunizations, health issues, letters and the pharmacy on file. The portal shows them on its Health Summary, Test
// Results, Medications and Letters pages the way the modeled product does; nothing here changes through the portal,
// and no event touches these records in this version. Every list item carries `id` next to its own key, like the
// other views.
const copy = v => structuredClone(v);
const withId = (list, key) => list.map(r => ({id:r[key], ...copy(r)}));
function get(ctx, data) {
  const r = data.records;
  return {records:{
    results:withId(r.results, 'result_id'), medications:withId(r.medications, 'medication_id'), allergies:withId(r.allergies, 'allergy_id'),
    immunizations:withId(r.immunizations, 'immunization_id'), health_issues:withId(r.health_issues, 'issue_id'), letters:withId(r.letters, 'letter_id'),
    pharmacy:copy(r.pharmacy)
  }};
}
module.exports = {get};
