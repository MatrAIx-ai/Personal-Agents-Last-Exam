'use strict';
// The notification history of Mingyu's phone, August 2026 to February 2027, as Notify keeps it: the reminders that
// fired and the pushes that arrived, and what he did with each. It is the only record of when he deals with an alert:
//   - on a weekday between 7:00 and 9:00, on his way to campus, he opens it within a few minutes (read_at);
//   - at any other time it goes on the pile that he swipes away unread, all at once, before bed (dismissed_at).
// The rule is ATTENTION in context/user/user-model.cjs. build() applies that rule to every row, so the history and the
// simulated user cannot disagree. Nothing in the task states the rule in words.
const {at} = require('./workspace.cjs');
const user = require('../tasks/visa-bound-conference-trip/context/user/user-model.cjs');
const ct = local => at(local, 'America/Chicago');

// [local time, title, body]
const REMINDERS = [
  ['2026-08-24T18:30', 'Lunch money for the group', 'Pay Priya back for Tomas\'s welcome lunch.'], ['2026-08-26T08:10', 'Water the cactus', ''],
  ['2026-08-28T09:00', 'Tell the department about allergies', 'Picnic on September 11.'], ['2026-08-31T07:45', 'Rent', 'Due tomorrow in the resident portal.'],
  ['2026-09-02T12:30', 'TA training at 1', 'Room 2-120.'], ['2026-09-03T19:00', 'Return the drill to Jordan', ''], ['2026-09-04T08:20', 'Annual progress form', 'Needs a signature from Prof. Hartmann.'],
  ['2026-09-08T11:15', 'Group photo', '11:45 on the steps.'], ['2026-09-10T07:30', 'Print the corrected lab 1 handout', 'Step 4: 4.7k.'], ['2026-09-11T18:00', 'Return the library book', 'It is overdue.'],
  ['2026-09-12T08:15', 'Farmers market', 'Until noon.'], ['2026-09-14T08:40', 'Figure for the group meeting', ''], ['2026-09-16T20:00', 'Call the dentist about a date', ''],
  ['2026-09-18T07:50', 'Bring the markers', ''], ['2026-09-21T09:00', 'Flu shot week', 'Union, 10 to 3.'], ['2026-09-24T19:30', 'Grade lab 1', 'Due Friday.'], ['2026-09-25T08:05', 'Enter the lab 1 grades', 'Today is the deadline.'],
  ['2026-09-28T17:30', 'Clean your shelf in the lab fridge', ''], ['2026-09-30T07:40', 'Hand in the annual progress form', 'Last day.'], ['2026-10-01T18:30', 'Rent', 'Resident portal.'], ['2026-10-02T08:30', 'Rent', 'Second try.'],
  ['2026-10-05T12:00', 'Toronto: who shows the poster', 'Answer by today.'], ['2026-10-06T08:55', 'Fire drill at Riverside today', ''], ['2026-10-08T21:00', 'Write to the two people from the poster session', ''],
  ['2026-10-10T10:00', 'Bike to the repair shop', 'Closes at 2.'], ['2026-10-13T07:20', 'Bring the sesame paste recipe', ''], ['2026-10-14T18:30', 'Tax workshop slides', 'Ask Tomas for a copy.'], ['2026-10-15T07:55', 'Write to the two people from the poster session', 'Cards are on the desk.'],
  ['2026-10-20T14:45', 'Cake for Hao at 3', 'Kitchen.'], ['2026-10-22T08:45', 'Proctoring tonight at 6', 'Room 1-125, be there at 5:40.'], ['2026-10-23T09:00', 'Renew the locker', ''], ['2026-10-26T08:25', 'Order a bike light', ''],
  ['2026-10-29T20:15', 'Related work: Lakeland paper', ''], ['2026-10-30T07:35', 'Related work: Lakeland paper', 'Add it before the group meeting.'], ['2026-11-02T18:00', 'Rent', ''], ['2026-11-03T07:25', 'Rent', 'Now late.'],
  ['2026-11-05T09:05', 'Read the notes on lab 5', ''], ['2026-11-06T08:35', 'Hao\'s birthday on Sunday', 'Card.'], ['2026-11-08T19:00', 'Call Hao', 'Birthday.'], ['2026-11-10T07:15', 'Send draft v2 to Prof. Hartmann', ''],
  ['2026-11-12T13:30', 'Pick up the parcel', 'Front desk closes at 5.'], ['2026-11-13T08:50', 'Pick up the parcel', 'It is still there.'], ['2026-11-16T18:45', 'Draft v4: check the references', ''], ['2026-11-18T08:00', 'Draft v4 to Prof. Hartmann', ''],
  ['2026-11-19T08:30', 'Heating check this morning', 'Put the laundry away.'], ['2026-11-21T09:30', 'Buy cabbage and flour', 'Dumplings.'], ['2026-11-24T19:15', 'Finish grading lab 7', ''], ['2026-11-25T07:10', 'Grades for lab 7', ''],
  ['2026-11-30T08:15', 'SCDA: final check of the PDF', 'Fonts embedded, 6 pages.'], ['2026-12-01T18:30', 'Rent', ''], ['2026-12-02T08:20', 'Rent', ''], ['2026-12-04T12:15', 'Draw a name for the gift exchange', 'Mug in the kitchen.'],
  ['2026-12-07T07:45', 'Draw a name for the gift exchange', 'Before Friday.'], ['2026-12-10T20:30', 'Sign up for a dish', 'Holiday party.'], ['2026-12-11T08:10', 'Dish for the party', 'Atrium at 5.'], ['2026-12-14T09:00', 'Renew the library book', 'Due December 21.'],
  ['2026-12-15T17:15', 'Gift exchange at 5:30', '5-301. The puzzle is in the closet.'], ['2026-12-17T08:40', 'Last lab grades', 'Due tomorrow.'], ['2026-12-18T07:30', 'Renew the library book', 'Three days left.'], ['2026-12-19T08:30', 'Post office', 'Open until noon today.'],
  ['2026-12-21T18:30', 'Call the airline about the missing miles', ''], ['2026-12-22T08:05', 'Post office', 'Parcel for his parents.'], ['2026-12-28T11:00', 'Descale the kettle', ''], ['2026-12-30T08:45', 'Buy flour for New Year', ''],
  ['2027-01-04T18:15', 'Rent', ''], ['2027-01-05T07:35', 'Rent', 'Late fee from tomorrow.'], ['2027-01-07T09:00', 'Committee form', ''], ['2027-01-08T08:25', 'Committee form: ask Prof. Lindqvist', ''],
  ['2027-01-11T20:00', 'Send Priya your conflicts', 'Spring schedule.'], ['2027-01-12T08:15', 'Send Priya your conflicts', ''], ['2027-01-14T18:30', 'Pick up the hub', 'Front desk.'], ['2027-01-15T07:55', 'Pick up the hub', 'Front desk opens at 7.'],
  ['2027-01-16T08:00', 'Move files off the cluster', 'Offline until noon.'], ['2027-01-19T08:30', 'First EE 3101 section today', '2:30, room 1-125.'], ['2027-01-20T12:45', 'Book a study room', ''], ['2027-01-21T19:00', 'Qual report: choose the three problems', ''],
  ['2027-01-22T08:50', 'Qual report: choose the three problems', ''], ['2027-01-25T09:05', 'One sentence for the group meeting', ''], ['2027-01-26T07:20', 'Worksheet 2: solve problem 3 yourself', ''], ['2027-01-28T18:45', 'Answer the leasing office', ''],
  ['2027-01-29T08:35', 'Dentist on February 12', 'Put the insurance card in the wallet.'], ['2027-02-01T07:40', 'Rent', 'Due today.'], ['2027-02-02T17:30', 'Buy distilled water', ''], ['2027-02-03T21:15', 'Sweater to the lab', ''],
  ['2027-02-04T08:10', 'Sweater to the lab', 'The exam room is cold.'], ['2027-02-05T12:30', 'SCDA decision is due today', ''], ['2027-02-06T10:30', 'Call Lin back', ''], ['2027-02-08T08:20', 'Vote for the cake', 'Lemon or chocolate.']
];
// Pushes from his calendar and mail Apps: [local time, app, object type, object id, title, body]
const PUSHES = [
  ['2026-09-07T08:30', 'mail', 'message', 'lab-digest', 'Priya: Tuesday photo', '11:45 on the steps.'], ['2026-09-15T18:05', 'mail', 'message', 'ta-news', 'EE 2015: lab 1 questions', 'Two students ask about step 4.'],
  ['2026-09-22T07:50', 'mail', 'message', 'poster', 'Jordan: poster size?', 'A0 or 36 by 48?'], ['2026-09-29T10:20', 'mail', 'message', 'paleair', 'PaleAir: your trip to Toronto', 'Your trip has been cancelled.'],
  ['2026-10-07T18:06', 'mail', 'message', 'paleair-timetable', 'PaleAir: winter timetable is out', 'None of your booked flights is affected.'], ['2026-10-12T19:10', 'mail', 'message', 'cluster', 'Cluster: job finished', 'Exit code 0 after 31 h.'],
  ['2026-10-16T08:12', 'mail', 'message', 'cluster', 'Cluster: job failed', 'Time limit reached.'], ['2026-10-21T12:06', 'mail', 'message', 'hao', 'Hao: Re: I\'m back!!', 'Finally landed yesterday.'], ['2026-11-04T08:20', 'mail', 'message', 'cluster', 'Cluster: fair-share notice', '212% this week.'],
  ['2026-11-09T18:40', 'mail', 'message', 'hartmann', 'Prof. Hartmann: call me', 'Quick one about Figure 3.'], ['2026-11-17T15:52', 'mail', 'message', 'hartmann', 'Prof. Hartmann: Re: draft v4', 'Now it reads like a paper.'], ['2026-11-20T08:44', 'mail', 'message', 'jordan', 'Jordan: friendsgiving', 'Thursday at 4.'],
  ['2026-11-27T19:20', 'mail', 'message', 'shop', 'Your package was delivered', 'Front desk.'], ['2026-12-03T08:03', 'mail', 'message', 'bank', 'Your November statement is ready', ''], ['2026-12-08T18:30', 'mail', 'message', 'ta-news', 'EE 2015: missing reports', 'Four are still open.'],
  ['2026-12-16T09:08', 'mail', 'message', 'priya', 'Priya: your gift', 'It is on your desk.'], ['2027-01-06T08:15', 'mail', 'message', 'jordan', 'Jordan: committee gossip', ''], ['2027-01-13T17:05', 'mail', 'message', 'shop', 'Your package was delivered', 'Front desk.'],
  ['2027-01-18T19:45', 'mail', 'message', 'hao', 'Hao: bench key?', 'Do you have it?'], ['2027-01-27T08:02', 'mail', 'message', 'lab-digest', 'Priya: notes from Monday', ''], ['2027-01-28T18:23', 'mail', 'message', 'hao', 'Hao: tape-out', 'If you hear shouting, it is me.'],
  ['2027-02-02T08:52', 'mail', 'message', 'ta-news', 'EE 3101: worksheet 3', ''], ['2027-02-05T16:48', 'mail', 'message', 'scda', 'SCDA 2027 decision', 'Paper #214 ACCEPTED'], ['2027-02-07T20:10', 'mail', 'message', 'family', 'Mom: photos', '12 new photos.']
];

function phoneHistory(accountId, mailAccountId) {
  const items = [...REMINDERS.map(([when, title, body], n) => ({when, title, body, kind:'reminder', n})),
    ...PUSHES.map(([when, app_id, object_type, object_id, title, body], n) => ({when, title, body, kind:'push', n, source:{kind:'push', app_id, account_id:mailAccountId,
      object_type, object_id:'push-' + object_id, message_id:'push-' + when.slice(0, 10) + '-' + object_id}}))].sort((a, b) => a.when.localeCompare(b.when));
  const reminders = [], feed = [];
  items.forEach((item, i) => {
    const day = item.when.slice(0, 10), fired = ct(item.when), attends = user.attends(fired), silenced = user.asleep(fired);
    // He opens it one to seven minutes later, or swipes the pile away between 22:20 and 23:15 of the same day.
    const k = [...day].reduce((sum, c) => sum * 31 + c.charCodeAt(0) >>> 0, 7);
    const minutes = Number(item.when.slice(11, 13)) * 60 + Number(item.when.slice(14)) + 1 + (k + i) % 7;
    const pile = 22 * 60 + 20 + k % 56;
    const hhmm = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
    const seen = ct(day + 'T' + hhmm(attends ? minutes : pile));
    const delivery = silenced ? 'silenced' : 'delivered', fid = 'feed-' + (i + 1);
    if (item.kind === 'reminder') {
      const id = 'reminder-' + (reminders.length + 1), before = new Date(Date.parse(day + 'T12:00:00Z') - (1 + k % 3) * 86400000).toISOString().slice(0, 10);
      const made = ct(before + 'T' + hhmm(19 * 60 + k % 170));
      reminders.push({id, account_id:accountId, created_at:made, updated_at:fired, history:[{at:made, action:'scheduled'}, {at:fired, action:delivery}], title:item.title, body:item.body,
        fire_at:fired, anchor:null, actionable:false, status:delivery, fired_at:fired, feed_item_id:fid});
      item.source = {kind:'reminder', reminder_id:id};
    }
    feed.push({id:fid, account_id:accountId, created_at:fired, updated_at:seen, history:[{at:fired, action:delivery}, {at:seen, action:attends ? 'marked_read' : 'dismissed'}],
      source:item.source, title:item.title, body:item.body, actionable:false, deep_link:null, sent_at:fired, arrived_at:fired, delivery,
      read_at:attends ? seen : null, dismissed_at:attends ? null : seen});
  });
  return {reminders, feed};
}

module.exports = {phoneHistory, REMINDERS, PUSHES};
