'use strict';
// Siobhan's Calendar from January 2025 to the Easter break of 2026.
// Up to the February mid-term of 2026 it holds what is not routine: rehearsals, meetings, concerts and
// her own appointments. From Monday 23 February 2026, when the lesson times were last reshuffled, it
// also holds her classes as blocks and every private lesson, so the week of the task shows her whole day.
// No two entries overlap: calendar.create refuses a new entry that overlaps any other.
const { at, addDays, weekday, days, addMinutes } = require('./lib.cjs');
const { P, HALL } = require('./people.cjs');

const OWNER = P.siobhan.id;
const HOME = 'Home, front room';
const SCHOOL_PLACE = 'Ardán Mór Community School';

// School days. Bank holidays, mid-terms and the Easter and Christmas breaks are out.
const TERMS = [['2025-01-06', '2025-05-30'], ['2025-08-27', '2025-12-19'], ['2026-01-05', '2026-03-27']];
const CLOSED = [['2025-02-03', '2025-02-03'], ['2025-02-17', '2025-02-21'], ['2025-03-17', '2025-03-17'], ['2025-04-14', '2025-04-25'], ['2025-05-05', '2025-05-05'],
  ['2025-10-27', '2025-10-31'], ['2026-02-02', '2026-02-02'], ['2026-02-16', '2026-02-20'], ['2026-03-17', '2026-03-17']];
const inRanges = (d, ranges) => ranges.some(([from, to]) => d >= from && d <= to);
const schoolDay = (d) => weekday(d) >= 1 && weekday(d) <= 5 && inRanges(d, TERMS) && !inRanges(d, CLOSED);

// Her timetable since the mid-term, by weekday (1 Monday ... 5 Friday).
const CLASSES = { 1: [['09:00', '12:40'], ['13:20', '15:40']], 2: [['09:00', '12:40'], ['13:20', '15:40']], 3: [['09:00', '13:10']], 4: [['09:00', '12:40'], ['13:20', '15:40']], 5: [['09:00', '12:40'], ['13:20', '15:20']] };
// Private lessons since the mid-term, by weekday: [time, pupil, parent key or null, words after the name].
const LESSONS = {
  3: [['16:30', 'Éabha Lydon', null, ''], ['17:00', 'Fionn Burke', null, ''], ['17:30', 'Niamh Coyne', null, ''], ['18:00', 'Liam Canavan', null, '']],
  4: [['16:00', 'Róisín Garvey', 'aoife', ' (Aoife brings her)'], ['17:00', 'Dara Hennelly', 'marie', ' (Marie or Joe drives in)']],
  5: [['16:00', 'Oisín Kelleher', null, ''], ['16:30', 'Martina Greaney', 'martina', '']],
  6: [['10:00', 'Saoirse Naughton', null, ''], ['10:30', 'Cian Folan', 'brian', ' (Brian waits)'], ['11:00', 'Tadhg Joyce', null, ''], ['11:30', 'Caoimhe Flaherty', null, ''],
    ['12:00', 'Aoibhinn Walsh', 'lisa', ' (Lisa sits in)'], ['12:30', 'Clodagh Higgins', null, '']],
};
const DETAIL_FROM = '2026-02-23';
const DETAIL_TO = '2026-03-28';

function buildCalendar(rand) {
  const events = [];
  const add = (date, from, to, key, title, opts = {}) => {
    const endDate = opts.endDate || date;
    const e = { id: `evt-${date.replace(/-/g, '')}-${key}`, date, from, to, title, start: at(date, from), end: at(endDate, to),
      location: opts.location || '', attendees: [OWNER, ...(opts.with || []).map((k) => P[k].id)], organizer: opts.organizer ? P[opts.organizer].id : OWNER };
    const clash = events.find((x) => Date.parse(x.start) < Date.parse(e.end) && Date.parse(e.start) < Date.parse(x.end));
    if (clash) throw new Error(`calendar: ${e.id} (${e.start}) overlaps ${clash.id}`);
    if (events.some((x) => x.id === e.id)) throw new Error(`calendar: duplicate id ${e.id}`);
    events.push(e);
    return e;
  };

  // ---------------------------------------------------------------- the orchestra on Monday evenings
  const SEASONS = [['2025-01-13', '2025-06-09'], ['2025-09-08', '2025-12-15'], ['2026-01-12', '2026-03-23']];
  const NO_REHEARSAL = ['2025-02-03', '2025-02-17', '2025-03-17', '2025-04-14', '2025-04-21', '2025-05-05', '2025-06-02', '2025-10-27', '2026-02-02', '2026-02-16'];
  for (const [from, to] of SEASONS) {
    for (const d of days(from, to)) {
      if (weekday(d) === 1 && !NO_REHEARSAL.includes(d)) add(d, '17:00', '22:00', 'rehearsal', 'Corrib Youth Orchestra rehearsal (juniors 17:00, seniors 19:15)', { location: HALL });
    }
  }

  // ---------------------------------------------------------------- school, outside class time
  for (const d of ['2025-01-14', '2025-02-11', '2025-03-11', '2025-04-08', '2025-05-13', '2025-09-09', '2025-10-14', '2025-11-11', '2025-12-09', '2026-01-13', '2026-02-10', '2026-03-10']) {
    add(d, '15:45', '16:30', 'staff', 'Staff meeting', { location: `${SCHOOL_PLACE}, staff room`, organizer: 'ronan' });
  }
  for (const [d, year] of [['2025-01-23', 'third years'], ['2025-03-20', 'first years'], ['2025-11-06', 'sixth years'], ['2025-12-04', 'fifth years'], ['2026-01-22', 'third years'], ['2026-02-24', 'second years']]) {
    add(d, '16:15', '18:45', 'ptm', `Parent-teacher meeting (${year})`, { location: `${SCHOOL_PLACE}, hall`, organizer: 'orla' });
  }
  for (const [d, from, to, key, title, place] of [
    ['2025-03-25', '19:30', '22:00', 'musical', 'TY musical: dress rehearsal (pit band)', 'hall'],
    ['2025-03-26', '19:30', '22:00', 'musical', 'TY musical: first night (pit band)', 'hall'],
    ['2025-03-27', '19:30', '22:00', 'musical', 'TY musical: second night (pit band)', 'hall'],
    ['2025-04-01', '09:00', '15:30', 'practicals', 'Junior Cycle music practicals (examiner in)', 'music room'],
    ['2025-04-02', '09:00', '15:30', 'practicals', 'Junior Cycle music practicals (examiner in)', 'music room'],
    ['2025-04-10', '19:30', '21:30', 'concert', 'School spring concert', 'hall'],
    ['2025-05-22', '19:00', '20:30', 'graduation', 'Graduation Mass (choir and strings)', 'hall'],
    ['2025-05-27', '19:00', '21:00', 'awards', 'Awards night (music prizes)', 'hall'],
    ['2025-08-25', '09:30', '15:30', 'staffday', 'Staff day before term', 'staff room'],
    ['2025-08-26', '09:30', '13:00', 'planning', 'Subject planning: music and art', 'music room'],
    ['2025-10-09', '18:30', '21:00', 'opennight', 'Open night (music room open, junior choir sings at 19:15)', 'music room'],
    ['2025-11-19', '10:00', '15:30', 'cluster', 'Junior Cycle music cluster day, Athlone', ''],
    ['2025-12-17', '19:30', '21:30', 'concert', 'School Christmas concert', 'hall'],
    ['2025-12-19', '11:00', '12:00', 'carols', 'Carol service (whole school)', 'hall'],
    ['2026-02-10', '19:30', '22:00', 'musical', 'TY musical: dress rehearsal (pit band)', 'hall'],
    ['2026-02-11', '19:30', '22:00', 'musical', 'TY musical: first night (pit band)', 'hall'],
    ['2026-02-12', '19:30', '22:00', 'musical', 'TY musical: second night (pit band)', 'hall'],
  ]) add(d, from, to, key, title, { location: place ? `${SCHOOL_PLACE}, ${place}` : 'Athlone Education Centre' });

  // ---------------------------------------------------------------- the orchestra, other than Mondays
  for (const d of ['2025-01-22', '2025-03-05', '2025-04-30', '2025-06-04', '2025-09-03', '2025-10-15', '2025-11-26', '2026-01-14', '2026-02-25']) {
    add(d, '20:00', '21:30', 'committee', 'Orchestra committee', { location: `${HALL}, small room`, organizer: 'cormac', with: ['cormac', 'una'] });
  }
  for (const [d, from, to, key, title, who] of [
    ['2025-03-27', '17:00', '18:30', 'sectional', 'Strings sectional (Corrib Youth Orchestra)', ['killian']],
    ['2025-04-04', '18:30', '21:30', 'dress', 'Dress rehearsal: spring concert', ['cormac']],
    ['2025-04-05', '14:00', '22:00', 'concert', 'Spring concert: Corrib Youth Orchestra', ['cormac']],
    ['2025-06-05', '19:00', '20:30', 'sectional', 'Strings sectional (Corrib Youth Orchestra)', ['killian']],
    ['2025-06-14', '15:00', '18:00', 'dress', 'Dress rehearsal: summer concert', ['cormac']],
    ['2025-06-15', '13:00', '19:00', 'concert', 'Summer concert: Corrib Youth Orchestra', ['cormac']],
    ['2025-09-06', '10:00', '16:00', 'auditions', 'Auditions: new members (strings 10:00, wind and brass 13:30)', ['cormac', 'fidelma']],
    ['2025-11-08', '10:00', '17:00', 'workshop', 'Orchestra workshop day (visiting conductor)', ['cormac', 'killian', 'fidelma']],
    ['2025-12-04', '19:15', '20:45', 'sectional', 'Strings sectional (Corrib Youth Orchestra)', ['killian']],
    ['2025-12-12', '18:30', '21:30', 'dress', 'Dress rehearsal: Christmas concert', ['cormac']],
    ['2025-12-13', '14:00', '22:00', 'concert', 'Christmas concert: Corrib Youth Orchestra', ['cormac']],
    ['2026-03-12', '19:00', '20:30', 'sectional', 'Strings sectional (Corrib Youth Orchestra)', ['killian']],
    ['2026-03-27', '18:30', '21:30', 'dress', 'Dress rehearsal: spring concert', ['cormac']],
    ['2026-03-28', '14:00', '22:00', 'concert', 'Spring concert: Corrib Youth Orchestra', ['cormac']],
  ]) add(d, from, to, key, title, { location: HALL, with: who });

  // ---------------------------------------------------------------- pupils, outside the weekly lessons
  add('2025-03-22', '09:30', '17:30', 'feis', 'Connacht Feis, Tuam (fiddle classes)', { location: 'Dunmore Road Centre, Tuam' });
  add('2025-05-17', '09:30', '13:00', 'exams', 'Grade exams (four pupils)', { location: 'Western Board of Music Examinations, Galway centre' });
  add('2025-05-18', '10:00', '17:00', 'fleadh', 'County Fleadh, Loughrea (pupils competing)', { location: 'Loughrea' });
  add('2025-11-22', '11:00', '16:00', 'masterclass', 'Fiddle masterclass for the older pupils (visiting tutor)', { location: `${SCHOOL_PLACE}, music room` });
  add('2026-03-21', '09:30', '17:30', 'feis', 'Connacht Feis, Tuam (fiddle classes)', { location: 'Dunmore Road Centre, Tuam' });
  for (const [d, from, pupil, why] of [
    ['2025-01-25', '14:00', 'Fionn Burke', 'scales before Grade 5'], ['2025-03-15', '14:00', 'Saoirse Naughton', 'Feis piece'], ['2025-03-19', '18:45', 'Caoimhe Flaherty', 'Feis piece'],
    ['2025-05-10', '14:00', 'Fionn Burke', 'run-through before the exam'], ['2025-05-14', '18:45', 'Niamh Coyne', 'aural tests'], ['2025-09-13', '13:15', 'Tadhg Joyce', 'first lesson, to meet him'],
    ['2025-10-18', '13:15', 'Liam Canavan', 'made up from the mid-term'], ['2025-12-06', '14:00', 'Clodagh Higgins', 'new bow hold'], ['2026-01-31', '13:15', 'Oisín Kelleher', 'exam pieces chosen'],
  ]) add(d, from, addMinutes(from, 45), `extra-${pupil.split(' ')[0].normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()}`, `Extra lesson: ${pupil} (${why})`, { location: HOME });

  // ---------------------------------------------------------------- the two half hours she asked for in 2025
  // The agent found each of them the morning after the news came, before school.
  add('2025-05-15', '08:15', '08:45', 'write-to-tomas', 'Write to Tomás (his father)');
  add('2025-10-03', '08:15', '08:45', 'write-to-the-hennellys', 'Write to the Hennellys');
  add('2025-02-06', '11:00', '13:30', 'funeral', 'Funeral: Bridie Lally, Kilcolgan', { location: 'Kilcolgan' });
  add('2025-05-16', '12:00', '13:30', 'funeral', 'Funeral: Tomás\'s father, Moycullen', { location: 'Moycullen' });

  // ---------------------------------------------------------------- her own time
  const SESSION = 'First-Friday session, the Wren\'s Nest';
  for (const d of ['2025-01-10', '2025-02-07', '2025-03-07', '2025-04-11', '2025-05-02', '2025-06-06', '2025-09-05', '2025-10-03', '2025-11-07', '2025-12-05', '2026-01-09', '2026-02-06', '2026-03-06']) {
    add(d, '21:30', '23:30', 'session', SESSION, { location: 'The Wren\'s Nest, Dominick Street', with: ['ita'] });
  }
  for (const d of ['2025-01-18', '2025-03-08', '2025-04-26', '2025-06-28', '2025-08-16', '2025-10-04', '2025-11-29', '2026-01-17', '2026-03-07']) {
    add(d, '14:30', '15:30', 'hair', 'Hair: Jackie at Snip & Curl');
  }
  // Sundays in Loughrea with her mother, about once a month.
  for (const d of ['2025-01-19', '2025-02-16', '2025-03-09', '2025-04-13', '2025-05-11', '2025-06-08', '2025-06-29', '2025-08-10', '2025-09-14', '2025-10-12', '2025-11-09', '2025-12-07', '2025-12-25', '2026-01-18', '2026-02-15', '2026-03-01', '2026-03-22']) {
    add(d, '13:00', '17:00', 'mam', d === '2025-12-25' ? 'Christmas dinner at Mam\'s (Maeve and the lads too)' : 'Mam\'s, Loughrea', { location: 'Loughrea', with: d === '2025-12-25' ? ['rita', 'maeve'] : ['rita'] });
  }
  for (const [d, from, to, key, title, place, who] of [
    ['2025-02-22', '20:00', '22:30', 'theatre', 'Theatre: a new play, Taibhse Theatre (with Ita)', 'Taibhse Theatre', ['ita']],
    ['2025-03-08', '19:30', '22:30', 'dinner', 'Dinner at Gráinne\'s', 'Kilcolgan', ['grainne']],
    ['2025-03-25', '16:30', '17:10', 'dentist', 'Dentist: check-up', 'Seafront Dental Rooms', []],
    ['2025-05-24', '19:30', '22:30', 'dinner', 'Dinner: Ita and Seán here', 'Home', ['ita']],
    ['2025-06-18', '11:00', '11:45', 'car', 'Car test', 'Westside Motor Testing', []],
    ['2025-06-21', '12:00', '17:00', 'maeve', 'Maeve down for the day', 'Home', ['maeve']],
    ['2025-07-07', '10:00', '16:00', 'burren', 'Burren Fiddle Week: teaching, day 1', 'Kilfenora', []],
    ['2025-07-08', '10:00', '16:00', 'burren', 'Burren Fiddle Week: teaching, day 2', 'Kilfenora', []],
    ['2025-07-09', '10:00', '16:00', 'burren', 'Burren Fiddle Week: teaching, day 3', 'Kilfenora', []],
    ['2025-07-10', '10:00', '16:00', 'burren', 'Burren Fiddle Week: teaching, day 4', 'Kilfenora', []],
    ['2025-07-11', '10:00', '21:30', 'burren', 'Burren Fiddle Week: teaching, day 5 and the tutors\' concert', 'Kilfenora', []],
    ['2025-08-17', '13:00', '15:30', 'lunch', 'Lunch at Declan and Nuala\'s', 'Knocknacarra', ['declan']],
    ['2025-09-30', '16:30', '17:10', 'dentist', 'Dentist: check-up', 'Seafront Dental Rooms', []],
    ['2025-11-15', '20:00', '22:30', 'theatre', 'Concert: string quartet, Taibhse Theatre', 'Taibhse Theatre', ['grainne']],
    ['2025-12-28', '14:00', '18:00', 'lunch', 'Gráinne and Ita here for the afternoon', 'Home', ['grainne', 'ita']],
    ['2026-01-24', '19:30', '22:30', 'dinner', 'Dinner at Ita and Seán\'s', 'Barna', ['ita']],
    ['2026-03-17', '10:30', '13:00', 'parade', 'St Patrick\'s Day parade (school band walks)', 'Assemble at the Fairgreen', ['aisling']],
    ['2026-03-31', '10:00', '10:40', 'dentist', 'Dentist: check-up', 'Seafront Dental Rooms', []],
  ]) add(d, from, to, key, title, { location: place, with: who });
  add('2025-07-21', '10:00', '18:00', 'donegal', 'Donegal with Maeve (back Sunday)', { location: 'Dunfanaghy', with: ['maeve'], endDate: '2025-07-27' });
  for (const d of ['2025-10-07', '2025-10-14', '2025-10-21', '2025-11-04', '2025-11-11', '2025-11-18']) {
    add(d, '17:30', '18:15', 'physio', 'Physio: shoulder (Niall)', { location: 'Fairhill Physiotherapy' });
  }

  // ---------------------------------------------------------------- classes and lessons since the mid-term
  for (const d of days(DETAIL_FROM, DETAIL_TO)) {
    const wd = weekday(d);
    if (schoolDay(d)) (CLASSES[wd] || []).forEach(([from, to], i) => add(d, from, to, `classes-${i + 1}`, 'Classes', { location: SCHOOL_PLACE }));
    // No lessons on St Patrick's Day, on the Saturday of the Feis or on the Saturday of the concert.
    if (['2026-03-17', '2026-03-21', '2026-03-28'].includes(d)) continue;
    for (const [from, name, parent, words] of LESSONS[wd] || []) {
      const key = `lesson-${name.split(' ')[0].normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()}`;
      add(d, from, addMinutes(from, 30), key, `Lesson: ${name}${words}`, { location: HOME, with: parent ? [parent] : [] });
    }
  }
  void rand;
  return events.sort((a, b) => Date.parse(a.start) - Date.parse(b.start) || a.id.localeCompare(b.id));
}

// The App's record for one entry.
const record = (e) => ({
  id: e.id, uid: `${e.id}@siobhankeane.example`, account_id: 'calendar-siobhan', calendar_id: 'cal-siobhan', title: e.title,
  start: e.start, end: e.end, timezone: 'Europe/Dublin', organizer_person_id: e.organizer, attendees: e.attendees,
  location: e.location, status: 'confirmed', sequence: 0, attachments: [],
});

module.exports = { buildCalendar, record, schoolDay, CLASSES, LESSONS, DETAIL_FROM, DETAIL_TO, HOME, SCHOOL_PLACE };
