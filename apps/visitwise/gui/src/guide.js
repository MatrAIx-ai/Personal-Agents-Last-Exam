// The Well Guide's list, worked out from the household's own visits and nothing else: for each person the routine visits people
// book, with the last finished one and the next booked one of each. It says what is on record here. It does not say what
// anybody needs, or how often. No page and no request here, so tests/workflows/well-guide.cjs reads this file too.

// What counts as each visit, by its visit reason; `find` is the reason its button searches for, `kind` the plan that pays for it,
// `miles` how far it looks where the usual ten miles leave some families with nobody.
const WELL_BABY = /-well-baby-checkup$/;
const CARE = {
  physical: {label: 'Annual physical', a: 'an annual physical', find: 'annual-physical', kind: 'medical', is: ['annual-physical', 'annual-check-up']},
  well: {label: 'Well visit', a: 'a well visit', find: 'well-child-checkup', kind: 'medical', is: ['well-child-checkup', 'annual-pediatric-checkup', 'pediatric-annual-physical', 'adolescent-annual-check-up', 'annual-physical', 'annual-check-up']},
  dental: {label: 'Dental cleaning', a: 'a dental cleaning', find: 'dental-cleaning', kind: 'dental', is: ['dental-cleaning', 'childs-dental-checkup']},
  eye: {label: 'Eye exam', a: 'an eye exam', find: 'eye-exam', kind: 'vision', is: ['eye-exam', 'diabetic-eye-exam']},
  skin: {label: 'Skin check', a: 'a skin check', find: 'skin-check', kind: 'medical', miles: '25', is: ['skin-check']}
};
const linesFor = person => (person.age < 18 ? ['well', 'dental', 'eye'] : ['physical', 'dental', 'eye', 'skin']);
const isOf = (key, id) => CARE[key].is.includes(id) || (key === 'well' && WELL_BABY.test(id));

// The search a line's button opens: for this person with the plan that pays for such a visit, when one is active; without
// one, for the visit alone, because a search with somebody's other plans would leave everybody out.
function searchOf(person, key) {
  const c = CARE[key], plan = (person.coverages || []).find(x => x.active_today && x.kind === c.kind);
  return {reason: c.find, ...(c.miles ? {radius: c.miles} : {}), ...(plan ? {patient: person.id, plan: plan.plan_id} : {})};
}

// people: household.get's patients. visits: appointments.list, finished and booked ones in any order.
export function guideOf(people, visits) {
  const at = a => Date.parse(a.start), of = (person, key, status) => visits.filter(a => a.status === status && a.patient.id === person.id && isOf(key, a.visit_reason.id));
  return people.map(person => {
    const lines = linesFor(person).map(key => ({key, label: CARE[key].label, a: CARE[key].a, last: of(person, key, 'completed').sort((a, b) => at(b) - at(a))[0] || null,
      next: of(person, key, 'booked').sort((a, b) => at(a) - at(b))[0] || null, search: searchOf(person, key)}));
    return {person, lines, done: lines.filter(l => l.last).length};
  });
}
