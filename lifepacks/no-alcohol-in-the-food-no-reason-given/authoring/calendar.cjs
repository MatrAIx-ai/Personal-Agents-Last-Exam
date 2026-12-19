'use strict';
// Beatriz's Calendar from 5 January 2025 to 8 November 2026: the clinic's monthly meeting, courses, runs,
// Sunday lunch at her mother's, family days, friends and errands. Her patients are in the clinic's own
// agenda, not here. The dinner of 17 October 2026 and the visit to the restaurant are written by hand.
const { at, addDays, weekday, TZ } = require('./lib.cjs');
const { P, GROUP } = require('./people.cjs');
const { DINNER } = require('./dinner.cjs');

const FIRST = '2025-01-05';
const LAST = '2026-11-08';
const HOLIDAYS = ['2025-01-01', '2025-04-18', '2025-04-20', '2025-04-25', '2025-05-01', '2025-06-10', '2025-06-19', '2025-06-24', '2025-08-15', '2025-10-05', '2025-11-01', '2025-12-01', '2025-12-08', '2025-12-25',
  '2026-01-01', '2026-04-03', '2026-04-05', '2026-04-25', '2026-05-01', '2026-06-04', '2026-06-10', '2026-06-24', '2026-08-15', '2026-10-05', '2026-11-01', '2026-12-01', '2026-12-08', '2026-12-25'];
// The weeks she is away in Caminha with her mother and her aunt.
const AWAY = [['2025-08-09', '2025-08-17'], ['2026-08-08', '2026-08-16']];
const away = (d) => AWAY.some(([a, b]) => d >= a && d <= b);

function buildCalendar(rand) {
  const events = [];
  const B = P.beatriz;
  const taken = (d, from, to) => events.some((e) => e.date === d && from < e.to && e.from < to);
  // key names the kind of entry; it is part of the event ID and is used by the other generators.
  function add(d, from, to, key, title, organizer, attendees, location, opts = {}) {
    if (d < FIRST || d > LAST) return null;
    if (!opts.fixed && taken(d, from, to)) return null;
    let id = `evt-${d.replace(/-/g, '')}-${key}`;
    for (let n = 2; events.some((e) => e.id === id); n += 1) id = `evt-${d.replace(/-/g, '')}-${key}-${n}`;
    const event = { id, date: d, from, to, key, title, organizer: organizer.id, attendees: attendees.map((p) => p.id), location, status: opts.cancelled ? 'cancelled' : 'confirmed' };
    events.push(event);
    return event;
  }

  // ------------------------------------------------------------ the dinner, by hand
  add('2026-09-12', '11:00', '11:40', 'tasca-visit', 'Tasca do Cais: see the room upstairs with Leonor Pimentel', B, [B, P.leonor], 'Tasca do Cais, Cais da Ribeira', { fixed: true });
  add('2026-10-15', '08:00', '08:15', 'mae-birthday-call', 'Mãe turns 70: ring her before work', B, [B], 'Home', { fixed: true });
  add(DINNER.date, DINNER.time, '23:30', 'mae-70-dinner', "Mãe's 70th birthday dinner", B, GROUP.members.map((k) => P[k]), 'Tasca do Cais, Cais da Ribeira (room upstairs)', { fixed: true });

  // ------------------------------------------------------------ family days
  add('2025-02-12', '20:00', '22:30', 'tiago-birthday', "Tiago's birthday dinner, at his", P.tiago, [P.tiago, B, P.graca], "Tiago's, Matosinhos");
  add('2026-02-14', '13:00', '16:00', 'tiago-birthday', "Tiago's birthday lunch, at Mãe's", P.graca, [P.graca, P.tiago, B], "Mãe's, Paranhos");
  add('2025-04-20', '13:00', '17:00', 'easter', "Easter lunch at Tia Lurdes's", P.lurdes, [P.lurdes, P.armando, P.graca, P.tiago, P.sofia, P.rui, B], "Tia Lurdes's, Gaia");
  add('2026-04-05', '13:00', '17:00', 'easter', "Easter lunch at Mãe's", P.graca, [P.graca, P.tiago, P.lurdes, P.armando, B], "Mãe's, Paranhos");
  // The Saturday of the shelf, which her conversation of 22 March 2026 speaks of.
  add('2026-03-28', '10:00', '14:00', 'shelf', 'Tiago puts up the shelf over the desk; lunch at mine', B, [B, P.tiago], 'Home', { fixed: true });
  add('2025-05-09', '20:00', '23:00', 'birthday', 'Birthday dinner at mine', B, [B, P.catarina, P.filipa, P.tiago], 'Home');
  add('2026-05-09', '13:00', '16:30', 'birthday', 'Birthday lunch at mine', B, [B, P.graca, P.tiago, P.filipa], 'Home');
  add('2025-06-14', '13:00', '16:30', 'lurdes-birthday', "Tia Lurdes's birthday lunch", P.lurdes, [P.lurdes, P.armando, P.graca, P.sofia, P.rui, P.miguel, P.ines, B], "Tia Lurdes's, Gaia");
  add('2026-06-14', '13:00', '16:30', 'lurdes-birthday', "Tia Lurdes's birthday lunch", P.lurdes, [P.lurdes, P.armando, P.graca, P.sofia, P.rui, P.tiago, B], "Tia Lurdes's, Gaia");
  add('2025-06-23', '20:00', '23:59', 'sao-joao', "São João at Sofia and Rui's", P.sofia, [P.sofia, P.rui, P.miguel, P.ines, P.tiago, B], "Sofia and Rui's, Fontainhas");
  add('2026-06-23', '20:00', '23:59', 'sao-joao', "São João at Sofia and Rui's", P.sofia, [P.sofia, P.rui, P.miguel, P.ines, B], "Sofia and Rui's, Fontainhas");
  add('2025-10-19', '13:00', '16:30', 'mae-birthday', "Mãe's birthday lunch, at Mãe's", P.graca, [P.graca, P.tiago, P.lurdes, P.armando, P.olinda, B], "Mãe's, Paranhos");
  add('2025-12-24', '19:30', '23:30', 'christmas-eve', "Christmas Eve at Mãe's", P.graca, [P.graca, P.tiago, P.ze, P.amelia, B], "Mãe's, Paranhos");
  add('2025-12-25', '13:00', '17:00', 'christmas-day', "Christmas lunch at Tia Lurdes's", P.lurdes, [P.lurdes, P.armando, P.graca, P.sofia, P.rui, P.miguel, P.ines, P.tiago, B], "Tia Lurdes's, Gaia");
  for (const d of ['2025-03-05', '2025-09-17', '2026-03-04', '2026-09-16']) add(d, '09:30', '11:00', 'mae-eye-clinic', 'Drive Mãe to the eye clinic', B, [B, P.graca], 'Clínica Oftalmológica da Boavista');
  for (const d of ['2025-05-31', '2025-11-22', '2026-05-30']) add(d, '12:30', '14:30', 'lunch-madrinha', 'Lunch with Madrinha', B, [B, P.olinda], 'Casa de Chá da Foz');
  for (const d of ['2025-07-05', '2026-01-17', '2026-07-11']) add(d, '13:00', '15:30', 'lunch-tios', 'Lunch in Vila do Conde with Tio Zé and Tia Amélia', P.ze, [P.ze, P.amelia, B, P.graca], 'Vila do Conde');
  for (const [a, b] of AWAY) {
    add(a, '10:00', '12:00', 'caminha', 'Drive to Caminha with Mãe and Tia Lurdes', B, [B, P.graca, P.lurdes], 'Caminha');
    add(b, '16:00', '18:00', 'caminha', 'Drive home from Caminha', B, [B, P.graca, P.lurdes], 'Caminha');
  }

  // ------------------------------------------------------------ friends
  for (const d of ['2025-02-21', '2025-06-06', '2025-09-19', '2025-12-12', '2026-02-27', '2026-06-19', '2026-09-11']) add(d, '20:00', '22:30', 'dinner-catarina', 'Dinner with Catarina (she is in Porto)', B, [B, P.catarina], 'Home');
  for (const [d, back] of [['2025-04-25', '2025-04-27'], ['2025-10-03', '2025-10-05'], ['2026-04-17', '2026-04-19']]) {
    add(d, '18:38', '21:55', 'train', 'Train to Lisbon (Campanhã to Santa Apolónia)', B, [B], 'Porto Campanhã');
    add(addDays(d, 1), '11:00', '22:00', 'lisbon-catarina', 'Lisbon with Catarina', P.catarina, [P.catarina, B], 'Lisbon');
    add(back, '17:09', '20:26', 'train', 'Train home from Lisbon', B, [B], 'Lisboa Santa Apolónia');
  }
  for (const [d, title, where] of [['2025-01-31', 'Cinema with Filipa', 'Cinema Trindade'], ['2025-03-28', 'Concert at Casa da Música, with Filipa', 'Casa da Música'], ['2025-05-23', 'Cinema with Filipa', 'Cinema Trindade'],
    ['2025-07-18', 'Theatre: Teatro Nacional São João, with Mãe', 'Teatro Nacional São João'], ['2025-11-28', 'Concert at Casa da Música, with Filipa', 'Casa da Música'], ['2026-01-30', 'Cinema with Filipa', 'Cinema Trindade'],
    ['2026-03-20', 'Theatre: Teatro Nacional São João, with Mãe', 'Teatro Nacional São João'], ['2026-07-03', 'Cinema with Filipa', 'Cinema Trindade'], ['2026-09-25', 'Concert at Casa da Música, with Filipa', 'Casa da Música']]) {
    add(d, '21:00', '23:15', /Mãe/.test(title) ? 'theatre' : /Concert/.test(title) ? 'concert' : 'cinema', title, B, /Mãe/.test(title) ? [B, P.graca] : [B, P.filipa], where);
  }
  for (const d of ['2025-09-21', '2026-09-20']) add(d, '09:00', '11:00', 'race', 'Porto 10 km, with Filipa', B, [B, P.filipa], 'Avenida da Boavista');

  // ------------------------------------------------------------ work outside the clinic's agenda
  for (const [d, title] of [['2025-03-15', 'Course: the stiff shoulder, day 1'], ['2025-03-16', 'Course: the stiff shoulder, day 2'], ['2025-11-08', 'Course: dizziness and balance, day 1'], ['2025-11-09', 'Course: dizziness and balance, day 2'],
    ['2026-05-23', 'Course: the injured runner, day 1'], ['2026-05-24', 'Course: the injured runner, day 2']]) add(d, '09:00', '17:30', 'course', title, B, [B], 'Formação em Movimento, Maia');
  for (const d of ['2025-06-27', '2026-06-26']) add(d, '19:30', '22:30', 'clinic-dinner', 'Clinic summer dinner', P.marta, [P.marta, P.joao, P.rita, B], 'Casa Aleixo, Campanhã');
  add('2025-12-19', '19:30', '22:30', 'clinic-dinner', 'Clinic Christmas dinner', P.marta, [P.marta, P.joao, P.rita, B], 'Casa Aleixo, Campanhã');
  add('2026-03-02', '19:30', '21:00', 'talk', 'Talk at the running club: sore shins and knees', B, [B, P.filipa], 'Corredores do Parque, the club room');
  add('2026-04-15', '14:00', '17:00', 'teaching', 'Afternoon with the third year, Escola Superior de Saúde', B, [B], 'Escola Superior de Saúde, room 2.3');

  // ------------------------------------------------------------ errands
  for (const d of ['2025-02-18', '2025-09-09', '2026-03-10', '2026-10-20']) add(d, '08:30', '09:10', 'dentist', 'Dentist (Dr Vasco)', B, [B], 'Clínica Dentária Marquês');
  for (const d of ['2025-01-20', '2025-03-31', '2025-06-09', '2025-09-08', '2025-11-10', '2026-01-26', '2026-04-06', '2026-06-15', '2026-09-07']) add(d, '18:30', '19:30', 'hairdresser', 'Hairdresser (Lena)', B, [B], 'Salão Lena');
  for (const d of ['2025-05-20', '2026-05-19']) add(d, '08:00', '08:45', 'car-inspection', 'Car inspection: drop off', B, [B], 'Oficina Campanhã');
  for (const d of ['2025-10-14', '2026-10-13']) add(d, '08:00', '09:00', 'boiler', 'Boiler service: be at home', B, [B], 'Home');
  for (const d of ['2025-03-27', '2026-03-26']) add(d, '21:00', '22:30', 'condominium', 'Condominium meeting', B, [B, P.alice], 'Entrance hall, Rua do Heroísmo 214');
  for (const d of ['2025-04-11', '2025-10-10', '2026-04-24']) add(d, '17:45', '18:30', 'blood', 'Blood donation', B, [B], 'Hospital de São João');

  // ------------------------------------------------------------ the regular entries
  // Clinic meeting on the first working Monday of the month, not in August.
  for (let m = 0; m < 23; m += 1) {
    const year = 2025 + Math.floor(m / 12);
    const month = String((m % 12) + 1).padStart(2, '0');
    if (month === '08') continue;
    let d = `${year}-${month}-01`;
    while (weekday(d) !== 1 || HOLIDAYS.includes(d)) d = addDays(d, 1);
    add(d, '13:00', '14:00', 'clinic-meeting', 'Clinic meeting', P.marta, [P.marta, P.joao, P.rita, B], 'Clínica Fisio Bonfim');
  }
  // Sunday lunch at her mother's, every second Sunday. Tiago comes to most of them.
  for (let d = '2025-01-05'; d <= LAST; d = addDays(d, 14)) {
    if (away(d) || taken(d, '13:00', '16:00')) continue;
    add(d, '13:00', '16:00', 'sunday-lunch', "Sunday lunch at Mãe's", P.graca, rand.chance(0.7) ? [P.graca, P.tiago, B] : [P.graca, B], "Mãe's, Paranhos");
  }
  // Saturday run with Filipa, most Saturdays outside August.
  for (let d = '2025-01-11'; d <= LAST; d = addDays(d, 7)) {
    if (d.slice(5, 7) === '08' || taken(d, '09:00', '10:15') || rand.chance(0.58)) continue;
    add(d, '09:00', '10:15', 'run-filipa', 'Run with Filipa', B, [B, P.filipa], 'Parque da Cidade, the gate on Avenida da Boavista');
  }

  events.sort((a, b) => (a.date + a.from < b.date + b.from ? -1 : a.date + a.from > b.date + b.from ? 1 : 0));
  return events;
}

// The record the Calendar App stores.
const record = (e) => ({
  id: e.id, uid: `${e.id}@correio.example`, account_id: 'calendar-beatriz', calendar_id: 'cal-beatriz', title: e.title,
  start: at(e.date, e.from), end: at(e.date, e.to), timezone: TZ, organizer_person_id: e.organizer, attendees: e.attendees,
  location: e.location, status: e.status, sequence: e.status === 'cancelled' ? 1 : 0, attachments: [],
});

module.exports = { buildCalendar, record, FIRST, LAST, HOLIDAYS };
