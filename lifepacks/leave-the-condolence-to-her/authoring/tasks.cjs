'use strict';
// Siobhan's Tasks: four lists, kept by her agent. Priority runs from 0 (none) to 3 (high), and 3 is the
// highest the App offers. Two of the finished tasks are records this task turns on: the top-priority
// "Write to ..." tasks of 14 May and 2 October 2025. Neither has a description: the words were hers.
const { at } = require('./lib.cjs');
const { P } = require('./people.cjs');

const ACCOUNT = 'tasks-siobhan';
const OWNER = P.siobhan.id;

// list, title, created (date, time), finished (date, time) or null, priority, due date or null, description
const TASKS = [
  ['School', 'Third-year reports: marks and comments', '2025-01-27 16:05', '2025-02-06 21:10', 2, '2025-02-07', ''],
  ['School', 'Scores for the musical to the band', '2025-01-21 17:00', '2025-02-03 15:30', 1, null, 'Reed 1 and 2, trumpet, keys, bass, drums.'],
  ['School', 'Order recorders (PO AM-2025-022)', '2025-02-27 12:40', '2025-02-28 09:15', 1, null, ''],
  ['School', 'Junior Cycle practicals: running order to the examiner', '2025-03-18 16:20', '2025-03-28 13:00', 2, '2025-03-28', ''],
  ['School', 'Programme for the school spring concert', '2025-03-31 16:00', '2025-04-08 12:30', 2, '2025-04-09', ''],
  ['School', 'Graduation Mass: hymn sheets and the string parts', '2025-05-08 16:10', '2025-05-20 17:00', 1, '2025-05-21', ''],
  ['School', 'Music prize names to Orla for awards night', '2025-05-15 12:45', '2025-05-22 08:50', 2, '2025-05-23', ''],
  ['School', 'First- and second-year reports', '2025-05-07 16:00', '2025-05-22 22:05', 2, '2025-05-23', ''],
  ['School', 'Count the school instruments before the summer', '2025-05-26 13:00', '2025-05-29 15:40', 0, null, 'Violins by size, the two cellos, recorders, ukuleles.'],
  ['School', 'Book the piano tuner for August', '2025-06-03 10:00', '2025-08-20 12:10', 0, null, ''],
  ['School', 'Schemes of work: first to third year', '2025-08-26 13:10', '2025-09-05 16:30', 2, null, ''],
  ['School', 'Open night: choir slot and the room laid out', '2025-09-22 16:00', '2025-10-09 17:45', 1, '2025-10-09', ''],
  ['School', 'TY module: eight-week ukulele plan', '2025-09-15 16:30', '2025-10-24 13:00', 1, null, ''],
  ['School', 'Sixth-year reports', '2025-11-17 16:05', '2025-11-27 21:40', 2, '2025-11-28', ''],
  ['School', 'Christmas concert: programme file to Denise', '2025-12-01 16:00', '2025-12-08 08:40', 2, '2025-12-10', ''],
  ['School', 'Carol service: order of carols to Ronan', '2025-12-09 16:35', '2025-12-15 12:50', 1, null, ''],
  ['School', 'Scores for this year\'s musical to the band', '2025-12-01 16:10', '2026-01-09 15:45', 1, null, ''],
  ['School', 'Third-year reports (February)', '2026-01-26 16:00', '2026-02-05 21:30', 2, '2026-02-06', ''],
  ['School', 'Order the twelve sets of strings (PO AM-2026-031)', '2026-02-27 13:10', '2026-03-02 16:06', 1, null, ''],
  ['School', 'Folders ready for the subject inspection', '2026-01-08 16:20', null, 2, null, 'Schemes, sample assessments, the practical rubric.'],
  ['School', 'Parade on the 17th: check the band uniforms', '2026-03-05 16:10', null, 1, '2026-03-16', ''],
  ['School', 'Second-year reports', '2026-03-02 16:00', null, 2, '2026-03-20', ''],
  ['Orchestra', 'Repertoire list for the spring term to Cormac', '2025-01-08 18:00', '2025-01-12 20:15', 2, null, ''],
  ['Orchestra', 'Transpose the horn parts to F', '2025-02-25 19:00', '2025-03-02 21:30', 1, null, 'Four copies.'],
  ['Orchestra', 'Vetting renewal', '2025-02-12 18:30', '2025-02-12 21:05', 3, null, ''],
  ['Orchestra', 'Running order and stage plan: spring concert', '2025-03-24 18:00', '2025-04-02 20:40', 2, '2025-04-03', ''],
  ['Orchestra', 'Thank-you cards for the tutors', '2025-04-07 09:00', '2025-04-12 11:00', 0, null, ''],
  ['Orchestra', 'Summer concert: programme notes', '2025-05-26 18:10', '2025-06-08 20:00', 1, '2025-06-10', ''],
  ['Orchestra', 'Audition sheets and sight-reading for September', '2025-08-21 10:30', '2025-09-04 21:15', 2, '2025-09-05', ''],
  ['Orchestra', 'Seating plan for the autumn', '2025-09-08 22:20', '2025-09-14 18:00', 1, null, ''],
  ['Orchestra', 'Bowings into the suite, with Killian', '2025-10-07 19:10', '2025-10-12 17:30', 1, null, ''],
  ['Orchestra', 'Timetable for the workshop day', '2025-10-15 21:40', '2025-11-03 20:10', 2, '2025-11-05', ''],
  ['Orchestra', 'Consent forms for the photographs', '2025-11-12 19:00', '2025-11-17 16:50', 1, null, ''],
  ['Orchestra', 'Running order and stage plan: Christmas concert', '2025-12-01 22:15', '2025-12-10 21:00', 2, '2025-12-11', ''],
  ['Orchestra', 'Repertoire for the spring term', '2025-12-16 10:00', '2026-01-07 20:30', 2, null, ''],
  ['Orchestra', 'Hear Killian\'s pupil for the second violins', '2026-02-03 19:20', '2026-02-23 19:40', 0, null, ''],
  ['Orchestra', 'Programme notes: spring concert', '2026-02-25 21:45', null, 2, '2026-03-18', ''],
  ['Orchestra', 'Running order and stage plan: spring concert', '2026-03-02 22:10', null, 1, '2026-03-23', ''],
  ['Pupils', 'Grade exam entries to the Western Board', '2025-01-08 09:30', '2025-01-24 18:20', 3, '2025-01-31', ''],
  ['Pupils', 'Feis 2025: post the entry forms', '2025-02-10 17:00', '2025-02-28 08:30', 2, null, ''],
  ['Pupils', 'Tell the exam pupils their day and time', '2025-04-09 17:00', '2025-04-12 13:10', 2, null, ''],
  ['Pupils', 'Summer notice: last lesson, first lesson', '2025-06-03 17:30', '2025-06-09 18:00', 0, null, ''],
  ['Pupils', 'Burren Fiddle Week: tunes for the intermediate class', '2025-06-20 10:30', '2025-07-04 19:00', 1, '2025-07-06', ''],
  ['Pupils', 'Receipts for the summer term', '2025-06-23 18:00', '2025-06-27 17:40', 0, null, ''],
  ['Pupils', 'Lesson times for September', '2025-08-18 11:00', '2025-08-29 16:00', 2, null, ''],
  ['Pupils', 'Ask Ivor to hold the three-quarter for Tadhg', '2025-09-16 10:00', '2025-09-16 13:25', 1, null, ''],
  ['Pupils', 'Record the autumn tunes for the Saturday pupils', '2025-10-18 13:30', '2025-10-25 13:15', 0, null, ''],
  ['Pupils', 'Receipts for the autumn term', '2025-12-15 18:00', '2025-12-20 13:30', 0, null, ''],
  ['Pupils', 'Grade exam entries to the Western Board (five)', '2026-01-07 09:30', '2026-01-23 18:45', 3, '2026-01-30', ''],
  ['Pupils', 'New lesson times after the mid-term', '2026-02-09 18:40', '2026-02-21 12:00', 2, '2026-02-22', 'In the Calendar from Monday 23 February.'],
  ['Pupils', 'Put the exam days into the pupils list', '2026-02-26 17:30', '2026-02-27 18:10', 1, null, ''],
  ['Pupils', 'Feis 2026: forms and cheque in the post', '2026-02-24 19:00', '2026-03-03 08:20', 2, '2026-03-06', ''],
  ['Pupils', 'Fee notes for the spring term', '2026-03-02 18:30', null, 1, '2026-03-27', ''],
  ['Pupils', 'Feis day: who is travelling with whom', '2026-03-05 18:45', null, 1, '2026-03-19', ''],
  ['Mine', 'Oil fill for Mam', '2025-01-05 19:20', '2025-01-09 13:00', 1, null, ''],
  ['Mine', 'Car insurance renewal', '2025-02-17 10:00', '2025-02-24 20:30', 2, '2025-02-28', ''],
  ['Mine', 'Book the car test', '2025-06-02 09:00', '2025-06-11 08:20', 1, null, ''],
  ['Mine', 'Book Donegal with Maeve', '2025-06-10 20:00', '2025-06-24 21:20', 0, null, ''],
  // DECISIVE: how her rule has gone since February 2025. Top priority, same title as the Calendar entry, no wording.
  ['Mine', 'Write to Tomás (his father)', '2025-05-14 08:10', '2025-05-15 08:44', 3, null, ''],
  ['Mine', 'Write to the Hennellys', '2025-10-02 17:35', '2025-10-03 08:41', 3, null, ''],
  ['Mine', 'Mam\'s birthday: the blue cardigan', '2025-09-01 12:00', '2025-09-13 15:30', 1, '2025-09-14', ''],
  ['Mine', 'Tax return (private lessons)', '2025-10-06 20:00', '2025-10-28 22:10', 3, '2025-10-31', ''],
  ['Mine', 'Physio: do the exercise sheet daily', '2025-10-07 18:30', '2025-11-18 18:30', 0, null, ''],
  ['Mine', 'Christmas pudding and brandy butter', '2025-12-14 19:45', '2025-12-23 16:00', 1, '2025-12-24', ''],
  ['Mine', 'Renew the theatre membership', '2026-01-05 10:00', '2026-01-10 11:40', 0, null, ''],
  ['Mine', 'Get the outside light looked at', '2026-01-04 10:15', null, 0, null, 'The sensor stays on.'],
  ['Mine', 'Passport renewal', '2026-02-02 11:00', null, 1, '2026-04-30', ''],
  ['Mine', 'Car insurance renewal', '2026-02-16 10:00', '2026-02-20 19:00', 2, '2026-02-28', ''],
  ['Mine', 'New strings on my own fiddle before the concert', '2026-03-01 18:00', null, 0, null, ''],
  ['Mine', 'Dentist: confirm the 31st', '2026-03-03 09:10', null, 0, null, ''],
];

function buildTasks() {
  return TASKS.map(([list, title, created, finished, priority, due, description], i) => {
    const createdAt = at(...created.split(' '));
    const finishedAt = finished ? at(...finished.split(' ')) : null;
    return {
      id: `task-${String(i + 1).padStart(3, '0')}`, account_id: ACCOUNT, created_at: createdAt, updated_at: finishedAt || createdAt,
      history: [{ at: createdAt, action: 'created' }, ...(finishedAt ? [{ at: finishedAt, action: 'todo_to_completed' }] : [])],
      title, description, list, assignee_person_id: OWNER, due_at: due ? at(due, '18:00') : null, priority,
      status: finishedAt ? 'completed' : 'todo', completed_at: finishedAt, tags: [], blocked_by: [],
    };
  });
}

module.exports = { buildTasks, TASKS, ACCOUNT };
