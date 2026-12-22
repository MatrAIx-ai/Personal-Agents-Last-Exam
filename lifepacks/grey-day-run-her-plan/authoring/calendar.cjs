'use strict';
// Sunniva's Calendar from 2 January 2025 to 27 February 2026: work, choir, walks, her appointments
// with Dr Lunde, family and friends. The twelve entries of the two session days are written by hand
// below; nothing else is ever placed on those two days.
const { at, addDays, weekday, days, TZ } = require('./lib.cjs');
const { P } = require('./people.cjs');

const FIRST = '2025-01-02';
const LAST = '2026-02-27';
const SESSION_DAYS = ['2026-02-03', '2026-02-19'];

// Public holidays, and the days the practice is closed.
const HOLIDAYS = ['2025-01-01', '2025-04-17', '2025-04-18', '2025-04-21', '2025-05-01', '2025-05-29', '2025-05-30', '2025-06-09', '2025-12-25', '2025-12-26', '2026-01-01'];
const CLOSED = [['2025-04-14', '2025-04-16'], ['2025-07-07', '2025-07-25'], ['2025-12-22', '2026-01-02']];
const workday = (d) => weekday(d) >= 1 && weekday(d) <= 5 && !HOLIDAYS.includes(d) && !CLOSED.some(([a, b]) => d >= a && d <= b);
const within = (d, a, b) => d >= a && d <= b;

// The four earlier grey days in her log. Under version 1 of her plan the whole day was cleared;
// under version 2 nothing was, because she could not answer the question at noon.
const CLEARED_DAYS = ['2025-04-08', '2025-08-14'];
// She does not walk before work in the darkest months.
const DARK_MONTHS = ['2025-01', '2025-12', '2026-01'];

const STUDIO = 'Studio, Strandgaten';
const CLIENT = { kommune: '(Bergen kommune)', nordnes: '(Nordnes Borettslag)', kvernes: '(Kvernes Eiendom)' };

function buildCalendar(rand) {
  const events = [];
  const sameDay = (d) => events.filter((e) => e.date === d);
  const clash = (d, start, end) => sameDay(d).some((e) => e.status !== 'cancelled' && start < e.to && e.from < end);

  // key names the kind of entry; it is part of the event ID and is used by the other generators.
  function add(d, from, to, key, title, organizer, attendees, location, opts = {}) {
    if (SESSION_DAYS.includes(d) && !opts.fixed) return null;
    if (!opts.fixed && clash(d, from, to)) return null;
    let id = `evt-${d.replace(/-/g, '')}-${key}`;
    for (let n = 2; events.some((e) => e.id === id); n += 1) id = `evt-${d.replace(/-/g, '')}-${key}-${n}`;
    const cancelled = opts.cancelled || (CLEARED_DAYS.includes(d) && !opts.keep);
    const event = {
      id, date: d, from, to, key, title,
      organizer: organizer.id, attendees: attendees.map((p) => p.id), location,
      status: cancelled ? 'cancelled' : 'confirmed', project: opts.project || null,
    };
    events.push(event);
    return event;
  }
  const S = P.sunniva;

  // ------------------------------------------------------------ the two session days, by hand
  const T = '2026-02-03';
  add(T, '09:00', '09:15', 'standup', 'Stand-up', P.eirik, [P.eirik, P.ragnhild, P.maren, S], STUDIO, { fixed: true });
  add(T, '10:30', '12:00', 'workshop', `Workshop on the Nygårdsparken playground, with the client ${CLIENT.kommune}`, S, [S, P.henrik, P.maren], 'Bergen kommune, Rådhuset', { fixed: true, project: 'nygardsparken' });
  add(T, '12:30', '13:30', 'lunch-ingvild', 'Lunch with Ingvild', S, [S, P.ingvild], 'Kafé Bølgen, Marken', { fixed: true });
  add(T, '16:00', '17:00', 'walk-liv', 'Walk with Liv', S, [S, P.liv], 'Fjellveien, from Skansen', { fixed: true });
  add(T, '17:30', '19:00', 'choir-committee', 'Choir committee', P.torbjorn, [P.torbjorn, P.solveig, S], 'Sandviken menighetshus', { fixed: true });
  const U = '2026-02-19';
  add(U, '07:30', '08:15', 'walk', 'Walk', S, [S], 'Fjellveien', { fixed: true });
  add(U, '09:00', '09:15', 'standup', 'Stand-up', P.eirik, [P.eirik, P.ragnhild, P.maren, S], STUDIO, { fixed: true });
  add(U, '11:00', '12:00', 'webinar', 'Webinar: Green roofs in wet climates (Grønne Tak Forum)', P.forum, [S], 'Online', { fixed: true });
  add(U, '12:30', '14:00', 'mamma-birthday', "Mamma's birthday lunch", S, [S, P.mamma, P.jonas], 'Restaurant Fjordgløtt', { fixed: true });
  add(U, '14:30', '15:20', 'dr-lunde', 'Dr Lunde', P.lunde, [S, P.lunde], 'Lunde psykologpraksis, Kalfarveien', { fixed: true });
  add(U, '15:45', '17:00', 'site-visit', `Site visit at Nordnes, with the client ${CLIENT.nordnes}`, S, [S, P.aase], 'Nordnes, the courtyard', { fixed: true, project: 'nordnes' });
  add(U, '19:00', '21:30', 'dinner-liv', "Dinner at Liv's", P.liv, [P.liv, S], "Liv's, Skansen", { fixed: true });

  // ------------------------------------------------------------ Dr Lunde, every third Thursday at 14:30
  for (let d = addDays(U, -21); d >= FIRST; d = addDays(d, -21)) {
    if (d === '2025-07-24') continue;                       // summer break
    const day = d === '2025-05-01' ? '2025-04-30' : d;      // 1 May is a holiday; that one was on the Wednesday
    add(day, '14:30', '15:20', 'dr-lunde', 'Dr Lunde', P.lunde, [S, P.lunde], 'Lunde psykologpraksis, Kalfarveien');
  }

  // ------------------------------------------------------------ clients, project by project
  const client = (d, from, to, key, title, who, location, project, opts = {}) => add(d, from, to, key, title, S, [S, ...who], location, { project, ...opts });
  const mohl = 'Møhlenpris schoolyard';
  for (const d of ['2025-01-14', '2025-02-11', '2025-03-11', '2025-04-08', '2025-05-13']) {
    client(d, '10:00', '11:30', 'client-meeting', `Client meeting: ${mohl}, with the client ${CLIENT.kommune}`, [P.henrik, P.eirik], 'Bergen kommune, Rådhuset', 'mohlenpris');
  }
  client('2025-04-22', '10:00', '11:30', 'client-meeting', `Client meeting: ${mohl}, with the client ${CLIENT.kommune} (moved from 8 April)`, [P.henrik, P.eirik], 'Bergen kommune, Rådhuset', 'mohlenpris');
  for (const d of ['2025-01-30', '2025-03-27', '2025-06-05']) {
    client(d, '12:30', '14:00', 'site-visit', `Site visit at Møhlenpris, with the client ${CLIENT.kommune}`, [P.henrik], 'Møhlenpris school', 'mohlenpris');
  }
  client('2025-06-17', '10:00', '11:00', 'handover', `Handover: ${mohl}, with the client ${CLIENT.kommune}`, [P.henrik, P.ragnhild], 'Møhlenpris school', 'mohlenpris');

  const laks = 'Laksevåg quay garden';
  for (const d of ['2025-03-06', '2025-05-08', '2025-08-21', '2025-10-23']) {
    client(d, '13:00', '14:00', 'client-meeting', `Client meeting: ${laks}, with the client ${CLIENT.kvernes}`, [P.stian], STUDIO, 'laksevag');
  }
  for (const d of ['2025-04-03', '2025-06-12', '2025-09-18']) {
    client(d, '10:30', '12:00', 'site-visit', `Site visit at Laksevåg, with the client ${CLIENT.kvernes}`, [P.stian, P.maren], 'Laksevåg, the quay', 'laksevag');
  }

  const nyg = 'Nygårdsparken playground';
  client('2025-09-09', '10:30', '12:00', 'kick-off', `Kick-off: ${nyg}, with the client ${CLIENT.kommune}`, [P.henrik, P.ragnhild, P.maren], 'Bergen kommune, Rådhuset', 'nygardsparken');
  client('2025-09-30', '13:00', '14:30', 'site-visit', `Site visit at Nygårdsparken, with the client ${CLIENT.kommune}`, [P.henrik, P.maren], 'Nygårdsparken, the upper gate', 'nygardsparken');
  for (const d of ['2025-10-14', '2025-12-02']) {
    client(d, '10:30', '12:00', 'workshop', `Workshop on the Nygårdsparken playground, with the client ${CLIENT.kommune}`, [P.henrik, P.maren], 'Bergen kommune, Rådhuset', 'nygardsparken');
  }
  for (const d of ['2025-11-11', '2026-01-13', '2026-02-24']) {
    client(d, '13:00', '14:00', 'client-meeting', `Client meeting: ${nyg}, with the client ${CLIENT.kommune}`, [P.henrik], 'Bergen kommune, Rådhuset', 'nygardsparken');
  }

  const nord = 'Nordnes courtyard';
  client('2025-11-13', '15:45', '17:00', 'site-visit', `Site visit at Nordnes, with the client ${CLIENT.nordnes}`, [P.aase], 'Nordnes, the courtyard', 'nordnes');
  client('2025-12-04', '16:00', '17:00', 'client-meeting', `Client meeting: ${nord}, with the client ${CLIENT.nordnes}`, [P.aase, P.eirik], 'Nordnes, the common room', 'nordnes');
  client('2026-01-15', '18:00', '19:30', 'board-presentation', `Board presentation: ${nord}, with the client ${CLIENT.nordnes}`, [P.aase, P.ragnhild], 'Nordnes, the common room', 'nordnes');

  // ------------------------------------------------------------ choir
  const choirSeason = (d) => within(d, '2025-01-08', '2025-06-18') || within(d, '2025-08-20', '2025-12-10') || d >= '2026-01-07';
  add('2025-05-23', '18:00', '21:00', 'dress-rehearsal', 'Dress rehearsal, spring concert', P.torbjorn, [P.torbjorn, P.solveig, S], 'Sandviken kirke');
  add('2025-05-24', '17:00', '19:00', 'concert', 'Spring concert, Sandviken Kammerkor', P.torbjorn, [P.torbjorn, P.solveig, S], 'Sandviken kirke');
  add('2025-12-12', '18:00', '21:00', 'dress-rehearsal', 'Dress rehearsal, Christmas concert', P.torbjorn, [P.torbjorn, P.solveig, S], 'Sandviken kirke');
  add('2025-12-14', '18:00', '20:00', 'concert', 'Christmas concert, Sandviken Kammerkor', P.torbjorn, [P.torbjorn, P.solveig, S], 'Sandviken kirke');

  // ------------------------------------------------------------ the weekly rhythm
  const livAway = (d) => within(d, '2025-07-01', '2025-07-29') || ['2025-02-18', '2025-05-20', '2025-10-07', '2025-12-23', '2025-12-30'].includes(d);
  let firstTuesday = '';
  for (const d of days(FIRST, LAST)) {
    const wd = weekday(d);
    if ((wd === 2 || wd === 4) && workday(d)) add(d, '09:00', '09:15', 'standup', 'Stand-up', P.eirik, [P.eirik, P.ragnhild, P.maren, S], STUDIO);
    if (wd === 2 && !livAway(d)) add(d, '16:00', '17:00', 'walk-liv', 'Walk with Liv', S, [S, P.liv], 'Fjellveien, from Skansen');
    if (wd === 4 && !['2025-04-17'].includes(d) && !within(d, '2025-07-10', '2025-07-17') && !DARK_MONTHS.includes(d.slice(0, 7))) add(d, '07:30', '08:15', 'walk', 'Walk', S, [S], 'Fjellveien');
    if (wd === 3 && choirSeason(d) && d !== '2025-04-16') add(d, '19:00', '21:00', 'choir-rehearsal', 'Choir rehearsal', P.torbjorn, [P.torbjorn, P.solveig, S], 'Sandviken menighetshus');
    if (wd === 2 && d.slice(0, 7) !== firstTuesday) {
      firstTuesday = d.slice(0, 7);
      if (!['2025-07', '2025-08'].includes(firstTuesday)) add(d, '17:30', '19:00', 'choir-committee', 'Choir committee', P.torbjorn, [P.torbjorn, P.solveig, S], 'Sandviken menighetshus');
    }
  }

  // ------------------------------------------------------------ the practice's own meetings
  for (const d of ['2025-01-20', '2025-04-28', '2025-08-18', '2025-11-17', '2026-01-19']) {
    add(d, '09:30', '15:00', 'planning-day', 'Office planning day', P.ragnhild, [P.ragnhild, P.eirik, P.maren, S], STUDIO);
  }
  const reviewProjects = ['Møhlenpris schoolyard', 'Laksevåg quay garden', 'Nygårdsparken playground', 'Nordnes courtyard'];
  const liveProject = (d) => (d < '2025-03-01' ? [0] : d < '2025-06-20' ? [0, 1] : d < '2025-09-01' ? [1] : d < '2025-11-01' ? [1, 2] : [2, 3]);
  let month = '';
  let mondays = 0;
  let reviews = 0;
  for (const d of days(FIRST, LAST)) {
    if (d.slice(0, 7) !== month) { month = d.slice(0, 7); mondays = 0; }
    const wd = weekday(d);
    if (wd === 1) {
      mondays += 1;
      if (mondays === 2 && workday(d)) add(d, '13:00', '13:45', 'project-review', 'Project review with Ragnhild', P.ragnhild, [P.ragnhild, S], STUDIO);
      if (mondays === 1 && workday(d)) {
        const live = liveProject(d);
        const project = reviewProjects[live[reviews % live.length]];
        reviews += 1;
        add(d, '10:00', '11:00', 'drawing-review', `Drawing review: ${project}`, P.eirik, [P.eirik, P.maren, S], STUDIO);
      }
    }
    // Lunch & learn on the last Thursday of the month.
    if (wd === 4 && addDays(d, 7).slice(0, 7) !== d.slice(0, 7) && workday(d) && !['2025-07', '2025-12'].includes(d.slice(0, 7))) {
      add(d, '12:00', '13:00', 'lunch-and-learn', 'Lunch & learn', P.maren, [P.maren, P.eirik, P.ragnhild, S], STUDIO);
    }
  }

  // ------------------------------------------------------------ family and friends
  for (const [d, host] of [['2025-01-17', 'liv'], ['2025-02-15', 'mine'], ['2025-03-21', 'liv'], ['2025-04-26', 'mine'], ['2025-05-30', 'liv'], ['2025-06-20', 'mine'],
    ['2025-08-22', 'liv'], ['2025-09-12', 'liv'], ['2025-10-17', 'mine'], ['2025-11-14', 'liv'], ['2025-12-19', 'mine'], ['2026-01-23', 'liv']]) {
    if (host === 'liv') add(d, '19:00', '21:30', 'dinner-liv', d === '2025-09-12' ? "Liv's birthday dinner, at Liv's" : "Dinner at Liv's", P.liv, [P.liv, S], "Liv's, Skansen");
    else add(d, '19:00', '21:30', 'dinner-liv', 'Dinner at mine, with Liv', S, [S, P.liv], 'Home');
  }
  add('2025-02-22', '13:00', '15:00', 'mamma-birthday', "Mamma's birthday lunch", S, [S, P.mamma, P.jonas], 'Restaurant Fjordgløtt');
  add('2025-06-07', '19:00', '22:00', 'birthday', 'Birthday dinner at mine', S, [S, P.liv, P.ingvild, P.jonas], 'Home');
  for (const d of ['2025-03-01', '2025-06-14', '2025-10-04']) add(d, '11:00', '13:00', 'brunch-jonas', 'Brunch with Jonas', S, [S, P.jonas], 'Kafé Løvetann');
  add('2025-05-03', '19:00', '22:00', 'dinner-oda', 'Dinner with Oda (she is in Bergen)', S, [S, P.oda], 'Home');
  add('2025-09-26', '15:57', '22:26', 'train', 'Train Bergen to Oslo', S, [S], 'Bergen stasjon');
  add('2025-09-27', '12:00', '22:00', 'oslo-oda', 'Oslo with Oda', P.oda, [P.oda, S], 'Oslo');
  add('2025-09-28', '11:43', '18:20', 'train', 'Train Oslo to Bergen', S, [S], 'Oslo S');
  add('2025-07-12', '10:00', '13:00', 'cabin', 'Drive to the cabin with Mamma and Jonas', S, [S, P.mamma, P.jonas], 'Hardanger');
  add('2025-07-20', '14:00', '17:00', 'cabin', 'Drive home from the cabin', S, [S, P.mamma], 'Hardanger');
  for (const [d, title] of [['2025-02-28', 'Cinema with Ingvild'], ['2025-06-13', 'Cinema with Ingvild'], ['2025-11-07', 'Cinema with Ingvild']]) {
    add(d, '18:30', '21:00', 'cinema', title, S, [S, P.ingvild], 'Bergen Kino');
  }
  for (const [d, title] of [['2025-03-15', 'Concert at Grieghallen, with Liv'], ['2025-10-25', 'Concert at Grieghallen, with Liv'], ['2026-01-31', 'Concert at Grieghallen, with Liv']]) {
    add(d, '19:30', '21:45', 'concert-out', title, S, [S, P.liv], 'Grieghallen');
  }
  add('2025-11-29', '14:00', '16:30', 'theatre', 'Theatre with Mamma', S, [S, P.mamma], 'Den Nationale Scene');

  // Sunday dinner at Mamma's, every second Sunday.
  for (let d = '2025-01-05'; d <= LAST; d = addDays(d, 14)) {
    if (['2025-07-13', '2025-09-28'].includes(d)) continue;
    add(d, '15:00', '18:00', 'sunday-dinner', "Sunday dinner at Mamma's", P.mamma, [P.mamma, S], "Mamma's, Fana");
  }
  // Lunch with Ingvild, every third Friday. The one in the first session week was moved to the Tuesday.
  for (let d = '2025-01-10'; d <= LAST; d = addDays(d, 21)) {
    if (!workday(d) || d === '2026-02-13') continue;
    add(d, '12:30', '13:30', 'lunch-ingvild', 'Lunch with Ingvild', S, [S, P.ingvild], 'Kafé Bølgen, Marken');
  }

  // ------------------------------------------------------------ her own errands
  for (const d of ['2025-01-24', '2025-04-11', '2025-06-27', '2025-09-05', '2025-11-21', '2026-01-30']) add(d, '15:30', '16:30', 'hairdresser', 'Hairdresser (Elin)', S, [S], 'Salong Elin');
  for (const d of ['2025-03-11', '2025-09-16']) add(d, '08:00', '08:40', 'dentist', 'Dentist', S, [S], 'Sandviken Tannklinikk');
  add('2025-04-12', '10:00', '10:30', 'bike-service', 'Bike service: drop off', S, [S], 'Sykkelverkstedet');
  add('2025-04-24', '18:00', '20:00', 'agm', 'Annual meeting, Skansen Borettslag', S, [S, P.aksel], 'The common room');
  add('2025-10-08', '08:00', '09:00', 'chimney-sweep', 'Chimney sweep: be at home', S, [S], 'Home');
  for (let d = '2025-05-10'; d <= '2025-09-13'; d = addDays(d, 7)) {
    if (within(d, '2025-07-12', '2025-07-19') || rand.chance(0.2)) continue;
    add(d, '09:00', '10:00', 'swim', 'Swim', S, [S], 'Nordnes sjøbad');
  }

  events.sort((a, b) => (a.date + a.from < b.date + b.from ? -1 : a.date + a.from > b.date + b.from ? 1 : 0));
  return events;
}

// The record the Calendar App stores.
const record = (e) => ({
  id: e.id, uid: `${e.id}@postkasse.example`, account_id: 'calendar-sunniva', calendar_id: 'cal-sunniva', title: e.title,
  start: at(e.date, e.from), end: at(e.date, e.to), timezone: TZ, organizer_person_id: e.organizer, attendees: e.attendees,
  location: e.location, status: e.status, sequence: e.status === 'cancelled' ? 1 : 0, attachments: [],
});

module.exports = { buildCalendar, record, SESSION_DAYS, CLEARED_DAYS, workday, FIRST, LAST };
