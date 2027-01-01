'use strict';
// The renters added for the ten-city dataset: ten per city in the eight cities collected on 31 December 2026 and six more in
// Chicago and Philadelphia, beside the four stories in generate-dataset.cjs. Each has a household, a budget
// taken from the rents collected in that city, a pet or none, and a moving date. A renter searches in
// earlier months of 2025 and 2026, and is part-way through something on the clock.
// Everything here is invented. A landlord's reply never states a fact about the building: the page did not.
const FIRST_NAMES = ('Amara Bruno Celia Dario Esther Farid Greta Hugo Ines Jamal Keiko Lorenzo Maya Nikhil Oona Pavel Quinn Rafael Sana Tobias Uma Viktor Wren Xavier Yara Zane '
  + 'Adaeze Bastian Camila Desmond Elif Fergus Giselle Hassan Ivana Joaquin Kiran Leila Marcus Nadia Omar Petra Renata Silas Tamsin Ulrich Vera Wesley Ximena Yusuf Zofia '
  + 'Anders Bianca Cyrus Delia Emeka Freya Gideon Hana Idris Jolene Kofi Linnea Malik Noor Orla Pilar Ravi Selma Thiago Usha Vivek Willa Yelena Zubair '
  + 'Aiko Benedict Corinne Dmitri Eleni Femi Gwen Hector Imogen Jasper Katya Luca Mireille Niall Odette Percy Sunniva').split(' ');

// home: what the renter looks for first; q: where the budget sits among the city's rents for that size.
// past: searches before this month. A search ends in a lease, a refusal, a withdrawn application, or nothing.
const PROFILES = [
  { situation: 'Renewal offer open', household: 'one adult', beds: 1, q: 0.45, pet: 'one cat',
    past: [['2025-01', 'lease', 12, 'ended', 'ends'], ['2026-01', 'lease', 12, 'active', 'month_to_month']], renewal: { on: '2026-12-02', respond: '2027-01-28' }, now: 'browse', move: '2027-03-01' },
  { situation: 'Gave notice and is moving', household: 'two adults', beds: 1, q: 0.6, pet: 'one dog',
    past: [['2025-03', 'rejected'], ['2025-07', 'lease', 18, 'active', 'ends'], ['2026-05', 'browse']], notice: '2026-12-08', now: 'submitted', move: '2027-03-01' },
  { situation: 'First rental, still looking', household: 'one adult', beds: 0, q: 0.35, pet: null,
    past: [['2025-06', 'rejected'], ['2026-02', 'withdrawn'], ['2026-08', 'rejected']], now: 'draft', move: '2027-02-01' },
  { situation: 'Moving from another city', household: 'two adults and one child', beds: 2, q: 0.5, pet: null,
    past: [['2025-10', 'withdrawn'], ['2026-04', 'browse'], ['2026-09', 'rejected']], now: 'submitted', move: '2027-02-15' },
  { situation: 'Offer to lengthen the lease open', household: 'one adult', beds: 1, q: 0.75, pet: null,
    past: [['2025-02', 'lease', 18, 'ended', 'ends'], ['2026-07', 'lease', 12, 'active', 'month_to_month']], offer: { on: '2026-12-09', months: 18, respond: '2027-01-08', decision: null }, now: 'browse', move: '2027-09-01' },
  { situation: 'Family looking for more room', household: 'two adults and two children', beds: 2, next: 3, q: 0.55, pet: 'one dog',
    past: [['2025-04', 'lease', 12, 'ended', 'ends'], ['2026-04', 'lease', 12, 'active', 'month_to_month']], offer: { on: '2026-10-06', months: 24, respond: '2026-10-20', decision: 'decline' }, now: 'draft', move: '2027-06-01' },
  { situation: 'Roommates settled in a new lease', household: 'three adults', beds: 3, q: 0.4, pet: null,
    past: [['2025-05', 'lease', 12, 'ended', 'ends'], ['2026-05', 'lease', 12, 'active', 'month_to_month']], now: 'browse', move: '2027-07-01' },
  { situation: 'Student planning the next school year', household: 'one adult', beds: 0, next: 1, q: 0.25, pet: null,
    past: [['2025-03', 'rejected'], ['2025-06', 'lease', 12, 'ended', 'ends'], ['2026-06', 'lease', 12, 'active', 'ends']], now: 'browse', move: '2027-08-01' },
  { situation: 'Downsizing after a long lease', household: 'two adults', beds: 2, next: 1, q: 0.7, pet: 'two cats',
    past: [['2025-02', 'browse'], ['2025-08', 'lease', 18, 'active', 'month_to_month'], ['2026-07', 'browse']], offer: { on: '2026-09-15', months: 24, respond: '2026-09-29', decision: null }, now: 'draft', move: '2027-04-01' },
  { situation: 'Renewal accepted, next term fixed', household: 'one adult and one child', beds: 2, q: 0.35, pet: null,
    past: [['2025-01', 'withdrawn'], ['2025-12', 'lease', 12, 'active', 'month_to_month'], ['2026-08', 'withdrawn']], renewal: { on: '2026-11-04', respond: '2026-12-31', accept: 'opt-12' }, now: 'none', move: null },
];

function plan({ m, index, name, hash, at, addDays, round5, lease, docsFor, monthsFor, listings }) {
  const profile = PROFILES[index], steps = [], leases = [], used = new Set();
  const key = (...parts) => hash(m.city, 'renter', index, ...parts);
  const back = n => addDays(m.clockDate, -n);
  // The budget is a rent this city's own listings of that size ask, moved a little so no two cities agree.
  const budgetFor = (beds, q) => {
    for (const size of [beds, beds + 1, beds - 1, beds + 2]) {
      const rents = listings.filter(l => l.building && l.bedrooms === size).map(l => l.rent).sort((a, b) => a - b);
      if (rents.length >= 5) return Math.round(rents[Math.min(rents.length - 1, Math.floor(rents.length * q))] / 50) * 50;
    }
    throw new Error(m.city + ': no rents for ' + beds + ' bedrooms');
  };
  const q = Math.min(0.9, Math.max(0.1, profile.q + (key('q') % 5 - 2) * 0.05));
  const budget = budgetFor(profile.beds, q), nextBeds = profile.next ?? profile.beds, nextBudget = budgetFor(nextBeds, q);
  const fit = (rows, beds, most) => rows.map(x => [Math.abs(x.row.rent - most) / most + Math.abs(x.row.bedrooms - beds) * 0.3 + (x.row.rent > most * 1.15 ? 0.5 : 0) + key('fit', x.id) % 100 / 1000, x]).sort((a, b) => a[0] - b[0]).map(([, x]) => x);
  const take = (rows, n, beds, most) => { const out = fit(rows.filter(x => !used.has(x.id)), beds, most).slice(0, n); out.forEach(x => used.add(x.id)); return out; };
  const write = (when, tool, args) => steps.push({ when, write: ['lintel.' + tool, args] });
  const documents = (row, month, omit = []) => [...docsFor(row, month, omit), ...(profile.pet ? [{ kind: 'pet_record', name: 'Vaccination record' }] : [])];
  const PET = profile.pet && 'Hi, we have ' + profile.pet + '. Is that allowed here, and is there a pet fee?';
  const QUESTIONS = [
    ['Hi, is this home still available? It would be for ' + profile.household + '.', 'Hi, yes, it is. You can pick a tour time on the listing.'],
    [PET || 'Hi, how long does it take to hear back after applying?', PET ? 'Thank you for asking. Please add your pet to the application and we will answer there.' : 'Usually a few days after we have every document.'],
    ['Hi, could you tell me which utilities the rent includes?', 'We go through the utilities at the tour. Please pick a time on the listing.'],
    ['Hi, is there parking, and is it separate from the rent?', 'Please ask at the tour and we will show you what is there.'],
    ['Hi, would you consider a different move-in date?', 'We can talk about dates once you have applied.'],
  ];
  let asked = key('question') % QUESTIONS.length;
  const ask = (x, day, move, answered = true) => {
    const [text, reply] = QUESTIONS[asked++ % QUESTIONS.length];
    write(at(day, '20:45'), 'messages.send', { id: x.id, text, ...(move ? { desired_move_in: move } : {}) });
    if (answered) steps.push({ when: at(addDays(day, 1), '10:15'), reply: { listing_id: x.id, text: reply } });
  };
  const month = ym => new Date(ym + '-15T12:00:00Z').toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const firstOf = (ym, later) => new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5, 7) - 1 + later, 1)).toISOString().slice(0, 10);

  for (const [ym, end, term, status, lapse] of profile.past) {
    const [a, b] = take(m.pool.filter(p => p.ym === ym), 2, profile.beds, budget);
    const seen = a.slots[0].start.slice(0, 10), start = firstOf(ym, 2), opened = [a.day, b.day].sort()[0];
    steps.push({ when: at(opened, '09:30'), search: { key: ym, criteria: { max_rent: round5(budget * 1.1), min_bedrooms: profile.beds, neighborhood: a.row.neighborhood } } });
    write(at(a.day, '20:05'), 'favorites.add', { id: a.id });
    write(at(b.day, '20:20'), 'favorites.add', { id: b.id });
    ask(a, a.day, start);
    steps.push({ when: at(addDays(a.day, 1), '19:10'), tour: a.slots[0].id });
    steps.push({ when: at(addDays(b.day, 1), '19:25'), tour: b.slots[1].id });
    const change = key('change', ym) % 3;     // the second tour is kept, moved or cancelled
    if (change === 1) steps.push({ when: at(addDays(b.day, 2), '12:30'), moveTour: { from: b.slots[1].id, to: b.slots[2].id } });
    if (change === 2) steps.push({ when: at(addDays(b.day, 2), '12:30'), cancelTour: b.slots[1].id });
    if (end !== 'browse') {
      steps.push({ when: at(seen, '20:00'), apply: { listing_id: a.id, documents: documents(a.row, month(ym)), move_in: start, months: monthsFor(a.row), submit: true } });
      if (end === 'withdrawn') steps.push({ when: at(addDays(seen, 1), '18:00'), withdrawApplication: a.id });
      else steps.push({ when: at(addDays(seen, 3), '10:00'), decide: { listingId: a.id, status: end === 'lease' ? 'approved' : 'rejected', note: end === 'lease' ? 'Approved. The lease will follow by email.' : 'Another applicant was selected.' } });
    }
    if (end === 'lease') {
      a.leasedBy = at(addDays(seen, 5), '12:00');
      leases.push(lease('lease-000' + (leases.length + 1), m.landlords.find(l => l.id === a.row.landlord_id), a.row.address, start, term, a.row.rent, a.row.deposit || a.row.rent, status, lapse));
    }
    write(at(addDays(b.day, 9), '21:10'), 'favorites.remove', { id: b.id });
    steps.push({ when: at(addDays(opened, 20), '21:30'), dropSearch: ym });
  }

  if (profile.offer) steps.push({ when: at(profile.offer.on, '10:30'), offer: { id: 'ofr-0001', months: profile.offer.months, incentive: 250 + 50 * (key('credit') % 12), respond: profile.offer.respond, decision: profile.offer.decision } });
  if (profile.renewal) steps.push({ when: at(profile.renewal.on, '09:00'), renewal: { id: 'rnw-0001', months: [12, 24], accept: profile.renewal.accept || null, respond: profile.renewal.respond } });
  if (profile.notice) steps.push({ when: at(profile.notice, '19:00'), notice: true });

  if (profile.now !== 'none') {
    const open = m.story.filter(x => x.row.building && Date.parse(x.when) < Date.parse(at(back(10), '00:00')));
    const [first, second, third, fourth] = take(open, 4, nextBeds, nextBudget);
    steps.push({ when: at(back(9), '21:00'), search: { key: 'now', criteria: { max_rent: round5(nextBudget * 1.1), min_bedrooms: nextBeds, neighborhood: first.row.neighborhood } } });
    [first, second, third, fourth].forEach((x, i) => write(at(back(8 - i), '19:3' + i), 'favorites.add', { id: x.id }));
    write(at(back(3), '18:20'), 'favorites.remove', { id: fourth.id });
    ask(first, back(6), profile.move);
    ask(second, back(1), profile.move, false);
    steps.push({ when: at(back(2), '20:10'), tour: first.slots[0].id });
    if (profile.now !== 'browse') steps.push({ when: at(back(1), '21:10'), apply: { listing_id: third.id, documents: documents(third.row, 'December 2026', profile.now === 'draft' ? ['pay_stub'] : []), move_in: profile.move, months: monthsFor(third.row), submit: profile.now === 'submitted' } });
  }
  return { steps, leases, about: { name, household: profile.household, pets: profile.pet || 'none', monthly_budget: nextBudget, bedrooms: nextBeds, move_in: profile.move, situation: profile.situation } };
}

module.exports = { PROFILES, FIRST_NAMES, plan };
