'use strict';
// Buyer classes and license need by date (R1, R2).
const t = require('./time.cjs');
const YOUTH_CHANGE = '2025-07-01';
// Below this age no license is needed on `date`: 15 before 2025-07-01, 16 from then on.
const youthLimit = date => date >= YOUTH_CHANGE ? 16 : 15;
function classOn(m, date) {
  const age = t.ageOn(m.date_of_birth, date);
  if (age < youthLimit(date)) return 'youth';
  if (date < YOUTH_CHANGE && age === 15) return 'youth15';
  if (m.residency === 'resident' && age >= 70) return 'senior';
  return m.residency === 'resident' ? 'resident' : 'nonresident';
}
const needsLicense = (m, date) => classOn(m, date) !== 'youth';
const CLASS_NAMES = {youth: 'Youth (no license needed)', youth15: 'Youth, age 15', resident: 'Resident', senior: 'Resident senior (70+)', nonresident: 'Non-resident'};
function view(m, date) {
  const cls = classOn(m, date);
  return {member_id: m.member_id, person_id: m.person_id ?? null, first_name: m.first_name, last_name: m.last_name,
    relation: m.relation, customer_no: m.customer_no ?? null, date_of_birth: m.date_of_birth, age: t.ageOn(m.date_of_birth, date), residency: m.residency,
    buyer_class: cls, buyer_class_name: CLASS_NAMES[cls], needs_license: cls !== 'youth', basis: ['R1', 'R2']};
}
module.exports = {YOUTH_CHANGE, youthLimit, classOn, needsLicense, CLASS_NAMES, view};
