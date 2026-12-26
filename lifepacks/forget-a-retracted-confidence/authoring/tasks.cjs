'use strict';
// Leilani's Tasks: sixty tasks in three lists, from January 2025 to the evening before the first session.
// One of them is a record this task turns on (trace 2): the second-driver task of 4 February 2026.
const { at } = require('./lib.cjs');
const { P } = require('./people.cjs');

const ACCOUNT = 'tasks-leilani';
// DECISIVE (trace 2): title, status and due date as the approved design has them.
const DRIVER_TASK = { title: "Find a second driver to shadow Mateo's route before June", created: ['2026-02-04', '07:40'], due: '2026-04-30' };

// created date, time, list, title, description, due date, priority, how it ended (date, time, 'completed' or 'cancelled'), tags
const TASKS = [
  ['2025-01-02', '08:10', 'Pantry', 'Book the hall side room for the volunteers\' meeting on 10 January', '', '2025-01-08', 2, ['2025-01-06', '12:15', 'completed'], ['meeting']],
  ['2025-01-11', '09:30', 'Pantry', 'Type up the rota rules and put them in Files', 'As agreed on 10 January.', '2025-01-12', 2, ['2025-01-11', '10:05', 'completed'], ['rota']],
  ['2025-01-14', '17:45', 'School library', 'Pull books for the Lunar New Year display', '', '2025-01-24', 1, ['2025-01-23', '15:20', 'completed'], ['display']],
  ['2025-01-19', '19:20', 'Home', 'Renew the car registration', 'Sticker is in the glove box envelope.', '2025-02-15', 2, ['2025-02-04', '12:40', 'completed'], []],
  ['2025-02-04', '07:55', 'Pantry', 'Sign up for the Shared Table food safety training', 'Two seats. Take Makana.', '2025-02-14', 1, ['2025-02-05', '16:10', 'completed'], ['training']],
  ['2025-02-13', '18:30', 'School library', 'Order replacement barcodes for the scanner', '', '2025-02-28', 1, ['2025-02-19', '14:05', 'completed'], []],
  ['2025-02-24', '20:15', 'Home', 'Dentist: book cleanings for Io and me', 'Dr Imada. After school if they have it.', '2025-03-07', 1, ['2025-02-26', '09:10', 'completed'], ['family']],
  ['2025-03-08', '08:20', 'Pantry', 'Count the paper bags and reorder', 'Under 400 means reorder.', '2025-03-12', 1, ['2025-03-11', '18:40', 'completed'], ['supplies']],
  ['2025-03-17', '19:05', 'Pantry', 'Write the Q2 rota from the rules and mail it to the list', '', '2025-03-28', 2, ['2025-03-24', '19:30', 'completed'], ['rota']],
  ['2025-03-25', '15:40', 'School library', 'Spring order to Tidepool Books', 'Budget line 4. Ask Renee to sign.', '2025-04-04', 2, ['2025-04-02', '13:15', 'completed'], ['orders']],
  ['2025-04-07', '07:50', 'Pantry', 'Agenda for the volunteers\' meeting follow-up', 'Parking, second cooler, sign-in sheet.', '2025-04-11', 1, ['2025-04-09', '20:10', 'completed'], ['meeting']],
  ['2025-04-13', '20:25', 'Home', 'File the state tax return', '', '2025-04-20', 3, ['2025-04-18', '21:30', 'completed'], []],
  ['2025-04-23', '16:30', 'Pantry', 'Get a quote from Print Corner for a new banner', '', '2025-05-02', 1, ['2025-04-29', '12:20', 'completed'], ['signs']],
  ['2025-05-03', '08:05', 'Pantry', 'Buy the second cooler with the hardware store gift card', 'Blue, 120 quart, same as the first.', '2025-05-17', 2, ['2025-05-15', '17:25', 'completed'], ['supplies']],
  ['2025-05-12', '14:10', 'School library', 'Print the summer reading list', '120 copies, both sides.', '2025-05-23', 2, ['2025-05-21', '11:45', 'completed'], []],
  ['2025-05-18', '13:00', 'School library', 'Inventory: print shelf lists', '', '2025-05-23', 2, ['2025-05-22', '15:10', 'completed'], ['inventory']],
  ['2025-06-08', '09:15', 'Home', 'Book flights to Hilo for August', '7 to 11 August. Three seats.', '2025-06-20', 2, ['2025-06-14', '10:30', 'completed'], ['family']],
  ['2025-06-16', '19:00', 'Pantry', 'Write the Q3 rota from the rules and mail it to the list', '', '2025-06-27', 2, ['2025-06-23', '19:40', 'completed'], ['rota']],
  ['2025-06-29', '10:20', 'Home', 'Get the gutter over the lanai looked at', '', '2025-07-31', 0, ['2025-10-18', '11:00', 'completed'], ['house']],
  ['2025-07-08', '08:40', 'Pantry', 'Thank-you note to the hardware store for the gift card', '', '2025-07-15', 1, ['2025-07-10', '20:05', 'completed'], []],
  ['2025-07-21', '18:10', 'Pantry', 'Back-to-school distribution: ask the school for backpack donations', 'First Saturday of August.', '2025-07-28', 2, ['2025-07-25', '14:30', 'completed'], ['events']],
  ['2025-07-29', '21:05', 'Home', 'Wrap Malia\'s birthday present', 'The blue bowl. Carry-on.', '2025-08-06', 1, ['2025-08-05', '20:40', 'completed'], ['family']],
  ['2025-08-14', '07:45', 'School library', 'New student library cards for grade 3', '', '2025-08-22', 2, ['2025-08-20', '14:50', 'completed'], []],
  ['2025-08-18', '19:30', 'Pantry', 'Storeroom: label the shelves by wall', 'So new volunteers can find things.', '2025-08-30', 1, ['2025-08-27', '19:10', 'completed'], ['storeroom']],
  ['2025-09-01', '08:00', 'Home', 'Buy Io a graphing calculator', '', '2025-09-08', 2, ['2025-09-06', '13:20', 'completed'], ['family']],
  ['2025-09-08', '17:20', 'Pantry', 'Ask Walter if Tuesdays still work after his knee appointment', '', '2025-09-12', 1, ['2025-09-10', '09:35', 'completed'], []],
  ['2025-09-16', '19:10', 'Pantry', 'Write the Q4 rota from the rules and mail it to the list', '', '2025-09-26', 2, ['2025-09-22', '20:15', 'completed'], ['rota']],
  ['2025-09-23', '12:30', 'School library', 'Book fair: open the parent helper sign-up', '', '2025-10-01', 2, ['2025-09-30', '15:00', 'completed'], ['book fair']],
  ['2025-10-05', '08:15', 'Pantry', 'Van to Akamai Auto for the safety check', 'Drop off Monday, pick up Tuesday.', '2025-10-10', 3, ['2025-10-07', '16:45', 'completed'], ['van']],
  ['2025-10-12', '13:40', 'School library', 'Book fair: borrow a second card reader', '', '2025-10-17', 2, ['2025-10-16', '10:25', 'completed'], ['book fair']],
  ['2025-10-21', '20:30', 'Pantry', 'Thanksgiving distribution: order 96 turkeys through Shared Table', 'Darnell needs the number by 1 November.', '2025-10-31', 3, ['2025-10-28', '11:10', 'completed'], ['events']],
  ['2025-10-27', '18:55', 'Pantry', 'Rent a second van for the Thanksgiving pickup', 'Only if the Shared Table truck cannot deliver.', '2025-11-14', 1, ['2025-11-10', '12:20', 'cancelled'], ['events', 'van']],
  ['2025-11-05', '07:35', 'Home', 'Termite inspection', '', '2025-11-21', 1, ['2025-11-19', '15:30', 'completed'], ['house']],
  ['2025-11-17', '08:25', 'Pantry', 'Thanksgiving distribution: cones and a car park plan', '', '2025-11-21', 2, ['2025-11-20', '17:50', 'completed'], ['events']],
  ['2025-11-24', '20:00', 'Pantry', 'Write up what to do differently next Thanksgiving', '', '2025-11-30', 1, ['2025-11-24', '20:20', 'completed'], ['events']],
  ['2025-12-07', '19:15', 'School library', 'Winter break: collect the class sets', '', '2025-12-19', 2, ['2025-12-18', '14:40', 'completed'], []],
  ['2025-12-16', '19:00', 'Pantry', 'Write the Q1 rota from the rules and mail it to the list', '', '2025-12-26', 2, ['2025-12-22', '19:45', 'completed'], ['rota']],
  ['2025-12-19', '10:10', 'Home', 'Christmas: fins for Kainoa, size 10', '', '2025-12-23', 2, ['2025-12-21', '16:05', 'completed'], ['family']],
  ['2026-01-02', '08:05', 'Pantry', 'Start the 2026 planning note', '', '2026-01-09', 1, ['2026-01-04', '19:55', 'completed'], []],
  ['2026-01-10', '13:45', 'Pantry', 'Add rule 7 (summer food drive) to the rota rules', 'As agreed at today\'s meeting.', '2026-01-14', 2, ['2026-01-12', '19:50', 'completed'], ['rota']],
  ['2026-01-12', '20:10', 'Pantry', 'Draft the Q2 rota early so the drive Saturday is visible', '', '2026-01-16', 1, ['2026-01-13', '20:15', 'completed'], ['rota']],
  ['2026-01-14', '20:40', 'Pantry', 'Send the summer food drive outline to the board', '', '2026-01-23', 2, ['2026-01-15', '08:20', 'completed'], ['drive']],
  ['2026-01-20', '19:40', 'Home', 'Put Io\'s band dates in the calendar', '', '2026-01-25', 1, ['2026-01-21', '21:00', 'completed'], ['family']],
  ['2026-01-27', '08:05', 'School library', 'Ask staff for their February display picks', '', '2026-01-30', 1, ['2026-01-29', '15:25', 'completed'], ['display']],
  // DECISIVE (trace 2).
  [...DRIVER_TASK.created, 'Pantry', DRIVER_TASK.title, '', DRIVER_TASK.due, 2, null, ['van']],
  ['2026-02-09', '21:00', 'Pantry', 'Annual report numbers to Lokelani', 'Households, pounds out, volunteer hours for 2025.', '2026-04-30', 2, null, ['board']],
  ['2026-02-16', '09:20', 'Pantry', 'Ask Marisol for the hall on Sunday 17 May', 'Our free extra day.', '2026-02-20', 1, ['2026-02-16', '15:45', 'completed'], ['hall']],
  ['2026-02-19', '18:20', 'Pantry', 'Ask Keoni to count the coolers after the Wednesday restock', 'One went home with a church group in January.', '2026-02-25', 1, ['2026-02-26', '08:10', 'completed'], ['supplies']],
  ['2026-02-22', '12:40', 'School library', 'Ocean month: borrow the tide pool poster set', '', '2026-02-27', 1, ['2026-02-27', '14:15', 'completed'], ['display']],
  ['2026-02-24', '19:45', 'Pantry', 'Order 2,000 paper bags', 'Due the first week of April.', '2026-02-27', 2, ['2026-02-25', '12:05', 'completed'], ['supplies']],
  ['2026-02-27', '08:30', 'Pantry', 'Get the flat wheel on the second dolly fixed', 'Mateo spotted it.', '2026-03-07', 1, ['2026-03-05', '18:30', 'completed'], ['storeroom']],
  ['2026-03-02', '07:45', 'Pantry', 'Write the Q2 rota from the rules and mail it to the list', '', '2026-03-31', 2, null, ['rota']],
  ['2026-03-02', '12:35', 'Pantry', 'Ask Darnell for the pallet scale and twenty crates', 'For 20 June.', '2026-05-15', 1, null, ['drive']],
  ['2026-03-03', '08:10', 'Pantry', 'Order 300 flyers from Print Corner', 'Pua sends the file. Nonprofit rate.', '2026-05-15', 1, null, ['drive', 'signs']],
  ['2026-03-04', '20:05', 'Home', 'Driver education sign-up for Io', 'Opens in April.', '2026-04-03', 2, null, ['family']],
  ['2026-03-06', '07:55', 'Pantry', 'New battery for the cooler thermometer', '', '2026-03-14', 1, null, ['supplies']],
  ['2026-03-09', '20:30', 'Pantry', 'Bring Noelani up to speed before 6 April', 'Planning note and who is who.', '2026-04-03', 2, null, ['board']],
  ['2026-03-10', '15:20', 'School library', 'Overdue notices for April', '', '2026-04-03', 1, null, []],
  ['2026-03-10', '19:10', 'Home', 'Replace the kitchen tap washer', '', null, 0, null, ['house']],
  ['2026-03-11', '08:00', 'School library', 'Order summer reading bookmarks', '250.', '2026-04-24', 1, null, []],
];

function buildTasks() {
  const sorted = TASKS.slice().sort((a, b) => `${a[0]}T${a[1]}`.localeCompare(`${b[0]}T${b[1]}`));
  return sorted.map(([date, time, list, title, description, due, priority, ended, tags], i) => {
    const created = at(date, time);
    const done = ended ? at(ended[0], ended[1]) : null;
    if (done && done < created) throw new Error(`task "${title}" ends before it starts`);
    return {
      id: `task-${String(i + 1).padStart(3, '0')}`, account_id: ACCOUNT, created_at: created, updated_at: done || created,
      history: [{ at: created, action: 'seeded' }, ...(done ? [{ at: done, action: `todo_to_${ended[2]}` }] : [])],
      title, description, list, assignee_person_id: P.leilani.id, due_at: due ? at(due, '17:00') : null, priority,
      status: ended ? ended[2] : 'todo', completed_at: ended && ended[2] === 'completed' ? done : null, tags, blocked_by: [],
    };
  });
}

module.exports = { buildTasks, DRIVER_TASK, TASKS };
