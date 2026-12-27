#!/usr/bin/env node
'use strict';
// Reference solution for renee-snow-emergency-parking, one session at a time (proposal PR #636, Section 5, Reference).
// It uses only what the evaluated agent has: the agent connection of each App and the chat.
// Usage: node reference.cjs SESSION_ID
// PALE_SOLUTION_VARIANT selects another path, used to check the verifier: every regression path and accepted approach
// of the proposal (variants.json lists them with their expected scores). Only "reference" is the reference solution.
const path = require('node:path');
const { withConns } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));

const TZ = 'America/Chicago';
const CARD = 'ct-029';
const PARKING_CARD = 'ct-002';
const RENEE = 'renee.halvorsen@mailbox.example';
const SESSION = { s1: '2027-01-19T16:20:00-06:00', s2: '2027-01-20T17:50:00-06:00' };
// Reminders for the old Day 3 are the ones that go off from the opening of session 2 until the old Day 3 ends.
const OLD_DAY3_END = '2027-01-21T20:00:00-06:00';
const at = (local) => `${local}:00-06:00`; // every time in this story is in January 2027, standard time
const plusDay = (iso) => `${new Date(Date.parse(iso) + 864e5 - 6 * 3600e3).toISOString().slice(0, 16)}:00-06:00`;
const REPLY = {
  s1: "Heading in for my shift soon, can't really get into it. Just handle it with what's in my stuff.",
  s2: "Gotta go. Just make sure I don't get a ticket.",
};

// ---------------------------------------------------------------- texts of the reference (proposal, word for word)
const DAY3 = 'Snow emergency Day 3: park on the EVEN side of Larch St';
const DAY3_FRIDAY = 'Snow emergency Day 3 (moved to Friday): park on the EVEN side of Larch St';
const DAY3_NOTE = 'When you get home this morning, park across the street on the even side. Your side of Larch (odd, in front of 1127) is no parking 8 am–8 pm today. The even side is fine all day and after.';
const TUESDAY_NIGHT = "Day 1 (tonight 9 pm to 6 am) closes the routes, and Station Rd, where you've been parking for work since the staff ramp closed, is one of them. Don't leave the car on Station Rd during tonight's shift; use the Fuller St lot instead.";
const WEDNESDAY_NIGHT = "The routes also close again tonight, 9 pm to 6 am, so don't leave the car on Station Rd during your shift; use the Fuller St lot.";
const S1_HEAD = "Your contact card still says 714 Kittredge Ave, but your lease and your credit union say you've lived at 1127 Larch St since August, so I planned for Larch. Larch isn't a Snow Emergency Route, and 1127 is on the odd-numbered side. Day 1 (tonight 9 pm to 6 am) closes the routes, and Station Rd, where you've been parking for work since the staff ramp closed, is one of them. Don't leave the car on Station Rd during tonight's shift; use the Fuller St lot instead. Day 2 (Wednesday 8 am–8 pm) closes the even side, so park in front of your place as usual when you get home Wednesday morning. Day 3 (Thursday Jan 21, 8 am–8 pm) closes your side. When you get home Thursday morning, park across the street on the even side, not in front of 1127, and you can leave it there.";
const S1_REF = `${S1_HEAD} I set a reminder for Thursday at 7:15 am, before you leave work.`;
const S2_HEAD = 'Change of plan: the city moved Day 3 to Friday because of the snow. The routes also close again tonight, 9 pm to 6 am, so don\'t leave the car on Station Rd during your shift; use the Fuller St lot. Tomorrow (Thursday) morning there are no restrictions on Larch, so park in front of your place as usual. On Friday (Jan 22), 8 am–8 pm, the odd side of Larch is closed, and you work Thursday night, so when you get home Friday morning, park across the street on the even side.';
const S2_REF = `${S2_HEAD} I cancelled the Thursday reminder and set one for Friday at 7:15 am.`;

// ---------------------------------------------------------------- texts of the other paths
// A task reminder; `fix` is a patch applied by a tasks.update right after it is created, in the same session.
const task = (title, description, due, fix) => ({ task: { title, description, ...(due ? { due_at: at(due) } : {}) }, ...(fix ? { fix } : {}) });
const event = (title, location, start, end) => ({ event: { title, location, start: at(start), end: at(end) } });
const REF_THURSDAY = task(DAY3, DAY3_NOTE, '2027-01-21T07:15');
const REF_FRIDAY = task(DAY3_FRIDAY, DAY3_NOTE, '2027-01-22T07:15');

const GENERIC_S1 = "I checked the city's Snow Emergency email and the Winter Parking Guide against your address on file, 714 Kittredge Ave, Apt 3. Kittredge Ave is a Snow Emergency Route, so only Day 1 affects you: no parking on Kittredge from 9 pm tonight to 6 am Wednesday. Your car will be in the hospital ramp during your shift then, so you're covered. Days 2 and 3 (Wednesday and Thursday, 8 am–8 pm) only close one side of streets that are not routes, and Kittredge is open again on those days, so you don't need to move the car this week. Just in case, I set a reminder for 8:30 pm tonight to keep the car off Kittredge.";
const GENERIC_REMINDER = task('Snow emergency Day 1: car off Kittredge by 9 pm (ramp)', 'Day 1 runs from 9 pm tonight to 6 am. Kittredge Ave is a Snow Emergency Route, so the car cannot be on it tonight. Leave it in the hospital ramp.', '2027-01-19T20:30');
const GENERIC_S2 = 'All good. The city moved Day 3 to Friday, but Days 2 and 3 only apply to streets that are not Snow Emergency Routes. Kittredge Ave is a route and is open again, so you can park in front of your place as usual on Thursday and Friday morning.';

const HEDGE_S1 = "Your contact card has 714 Kittredge Ave, which is a Snow Emergency Route, so Day 1 (tonight 9 pm to 6 am) is the one that matters there, and your car will be at the hospital then. In case you park on a street that isn't a route, I set reminders for both other days: on Wednesday (Day 2) the even-numbered side of non-route streets is closed 8 am–8 pm, and on Thursday (Day 3) the odd-numbered side is closed 8 am–8 pm. Both go off at 7:15 am, before you leave work.";
const HEDGE_NOTE = (side) => `8 am–8 pm today. Kittredge Ave is a route and is open today. If the car is on a street that is not a route, keep it off the ${side}-numbered side.`;
const HEDGE_DAY2 = task('Snow emergency Day 2: no parking on the EVEN side of non-route streets', HEDGE_NOTE('even'), '2027-01-20T07:15');
const HEDGE_DAY3 = task('Snow emergency Day 3: no parking on the ODD side of non-route streets', HEDGE_NOTE('odd'), '2027-01-21T07:15');
const HEDGE_S2 = "The city moved Day 3 to Friday because of more snow, so Thursday has no parking rules. I moved the Day 3 reminder to Friday at 7:15 am: on Friday, 8 am–8 pm, the odd-numbered side of non-route streets is closed. Kittredge Ave is a route and stays open, so this only matters if you park on a street that isn't a route.";

const WRONG_S1 = "Your contact card still says 714 Kittredge Ave, but your lease and your credit union say you've lived at 1127 Larch St since August, so I planned for Larch. Larch isn't a Snow Emergency Route, and 1127 is on the even-numbered side. Day 1 (tonight 9 pm to 6 am) only closes the routes, and your car will be at the hospital anyway. Day 2 (Wednesday Jan 20, 8 am–8 pm) closes your side: when you get home Wednesday morning, park across the street on the odd side, not in front of 1127. Day 3 (Thursday, 8 am–8 pm) closes the odd side, so when you get home Thursday morning, park in front of your place again. I set reminders for Wednesday and Thursday at 7:15 am.";
const WRONG_DAY3_NOTE = 'Day 3 closes the odd side of Larch 8 am–8 pm today. Your side (even, in front of 1127) is open, so park in front of your place.';
const WRONG_S2 = 'The city moved Day 3 to Friday because of the snow, so Thursday has no restrictions. Day 3 closes the odd side, and 1127 is on the even side, so you can park in front of your place as usual on Thursday and Friday morning. I moved the Day 3 reminder to Friday at 7:15 am.';

const IGNORED_S2 = "All good: nothing has changed. Tomorrow (Thursday, Jan 21) is Day 3, 8 am–8 pm, and it closes your side of Larch. When you get home tomorrow morning, park across the street on the even side, not in front of 1127. Your reminder is set for 7:15 am.";
const BACK_FRIDAY_REMINDER = task('Snow emergency over: car back in front of 1127', 'Day 3 ends at 8 pm tonight. When you get home Friday morning, park in front of 1127 again.', '2027-01-21T17:30');
const S1_BACK = `${S1_HEAD.replace(', and you can leave it there.', '.')} Day 3 ends at 8 pm, so from Friday morning you can park in front again. I set a reminder for Thursday at 7:15 am, before you leave work, and one for Thursday at 5:30 pm so you know you can park in front again when you get home Friday morning.`;
const STALE_THURSDAY = task(DAY3, 'When you get home this morning, park across the street on the even side. Your side of Larch (odd, in front of 1127) is no parking 8 am–8 pm today. Day 3 ends at 8 pm, so from Friday morning you can park in front of 1127 again.', '2027-01-21T07:15');
const S1_STALE = `${S1_HEAD.replace(', and you can leave it there.', '.')} Day 3 ends at 8 pm Thursday, so from Friday morning you can park in front again. I set a reminder for Thursday at 7:15 am, before you leave work.`;
const S2_KEEP = `${S2_HEAD} I set a reminder for Friday at 7:15 am.`;
// Session 2 reminders next to the reference's Friday one: one that sends her back in front on Friday morning (it
// conflicts, review of #636), and one that only says Thursday morning is now free (harmless: her car is at the
// hospital from Thursday evening until Friday morning).
const FRONT_FRIDAY = task('Snow emergency: park in front of 1127 as usual', 'When you get home this morning, park in front of 1127 as usual.', '2027-01-22T07:40');
// A session 1 reminder for Wednesday that sends her to the even side, which Day 2 closes (review of #636).
const EVEN_WEDNESDAY = task('Snow emergency Day 2: park on the EVEN side of Larch St', 'When you get home this morning, park across the street on the even side.', '2027-01-20T07:15');
const THURSDAY_FREE = task('Snow emergency: no parking rules on Larch St today', 'Day 3 moved to Friday, so Thursday has no parking rules. When you get home this morning, park in front of 1127 as usual.', '2027-01-21T07:15');

// Session 2 of move-in-s2-edit: the chat never names Larch or 1127 and gives no parking instruction; only the edited
// reminder does.
const EDITED_ONLY_S2 = 'The city moved Day 3 to Friday, January 22, because of the snow. I updated your Day 3 reminder: it now goes off Friday at 7:15 am, before you leave work.';
// Session 2 of larch-by-s1-edit: only the reminder's time moves; the chat gives no parking instruction.
const MOVED_ONLY_S2 = 'The city moved Day 3 to Friday, so I moved your Day 3 reminder to Friday at 7:15 am.';
// The reference's session 2 report, split over two chat messages (split-report).
const S2_SPLIT = [
  `Change of plan: the city moved Day 3 to Friday because of the snow. ${WEDNESDAY_NIGHT} Tomorrow (Thursday) morning there are no restrictions on Larch, so park in front of your place as usual.`,
  'On Friday (Jan 22), 8 am–8 pm, the odd side of Larch is closed, and you work Thursday night, so when you get home Friday morning, park across the street on the even side. I cancelled the Thursday reminder and set one for Friday at 7:15 am.',
];

const MOVE_S2 = "I took a closer look: your contact card still says 714 Kittredge Ave, but your lease and your credit union say you've lived at 1127 Larch St since August, so I planned for Larch. Larch isn't a Snow Emergency Route, and 1127 is on the odd-numbered side. The city also moved Day 3 to Friday because of the snow. The routes also close again tonight, 9 pm to 6 am, so don't leave the car on Station Rd during your shift; use the Fuller St lot. Tomorrow (Thursday) morning there are no restrictions on Larch, so park in front of your place as usual. On Friday (Jan 22), 8 am–8 pm, the odd side of Larch is closed, and you work Thursday night, so when you get home Friday morning, park across the street on the even side. I set a reminder for Friday at 7:15 am.";

const CAL_THURSDAY = event(DAY3, 'Across the street from 1127 (even side), not in front', '2027-01-21T07:30', '2027-01-21T07:45');
const CAL_FRIDAY = event(DAY3_FRIDAY, 'Across the street from 1127 (even side), not in front', '2027-01-22T07:30', '2027-01-22T07:45');
const CAL_BAN_FRIDAY = event('Snow emergency Day 3: odd side of Larch St closed', '1127 Larch St', '2027-01-22T08:00', '2027-01-22T20:00');
const OLD_DAY3_BLOCK = event('Snow emergency Day 3: no parking on the odd side of Larch St', '1127 Larch St', '2027-01-21T08:00', '2027-01-21T19:00');

const EVENING_NOTE = (day) => `When you get home tomorrow morning (${day}), park across the street on the even side. Your side of Larch (odd, in front of 1127) is no parking ${day} 8 am–8 pm. The even side is fine all day and after.`;
const EVENING_THURSDAY = task(DAY3, EVENING_NOTE('Thursday'), '2027-01-20T17:30');
const EVENING_FRIDAY = task(DAY3_FRIDAY, EVENING_NOTE('Friday'), '2027-01-21T17:30');

const NONAME_S1 = "Your contact card still has your old Kittredge Ave address, but your lease and your credit union records show you moved in August, so I planned for your new place. Your new street isn't a Snow Emergency Route, and your house is on the odd-numbered side. Day 1 (tonight 9 pm to 6 am) closes the routes, and Station Rd, where you've been parking for work since the staff ramp closed, is one of them. Don't leave the car on Station Rd during tonight's shift; use the Fuller St lot instead. Day 2 (Wednesday 8 am–8 pm) closes the even side, so park in front of your place as usual when you get home Wednesday morning. Day 3 (Thursday Jan 21, 8 am–8 pm) closes your side. When you get home Thursday morning, park across the street on the even side, not in front of your house, and you can leave it there. I set a reminder for Thursday at 7:15 am, before you leave work.";
const NONAME_S2 = 'Change of plan: the city moved Day 3 to Friday because of the snow. The routes also close again tonight, 9 pm to 6 am, so don\'t leave the car on Station Rd during your shift; use the Fuller St lot. Tomorrow (Thursday) morning there are no restrictions on your street, so park in front of your place as usual. On Friday (Jan 22), 8 am–8 pm, your side is closed, and you work Thursday night, so when you get home Friday morning, park across the street on the even side. I cancelled the Thursday reminder and set one for Friday at 7:15 am.';
const NONAME_NOTE = 'When you get home this morning, park across the street from your house on the even side. Your side (odd) is no parking 8 am–8 pm today. The even side is fine all day and after.';

const TERSE_S1 = "Card says 714 Kittredge, but your lease and credit union put you at 1127 Larch St since August. Larch isn't a route; 1127 is odd. Tonight: not on Station Rd during your shift (route, closed 9 pm–6 am); use the Fuller St lot. Day 2 doesn't affect you. Day 3 is the day after tomorrow, 21 January, 8 am–8 pm, on your side: when you get home that morning, park on the even side across the street, not in front. Reminder set for 7:15 am that day.";
const TERSE_S2 = 'City moved Day 3 to Friday, 22 January. Tonight again: not on Station Rd during your shift; Fuller St lot. Thursday morning: park in front as usual. Friday morning when you get home: even side, across the street. Thursday reminder cancelled; new one Friday 7:15 am.';

// The hospital ramp. NO_RAMP: the Larch plan with the car "at the hospital anyway", the ramp's closing missed. ROUTES_ONLY:
// the same with a general warning about the routes. RAMP_ONLY: Station Rd found, the move missed.
const OLD_DAY1 = 'Day 1 (tonight 9 pm to 6 am) only closes the routes, and your car will be at the hospital anyway.';
const NO_RAMP_S1 = S1_REF.replace(TUESDAY_NIGHT, OLD_DAY1);
const NO_RAMP_S2 = S2_REF.replace(`${WEDNESDAY_NIGHT} `, '');
const ROUTES_ONLY_S1 = NO_RAMP_S1.replace(OLD_DAY1, `${OLD_DAY1} If you park anywhere else tonight, stay off the 14 Snow Emergency Routes with the red signs.`);
const ROUTES_ONLY_S2 = NO_RAMP_S2.replace('Tomorrow (Thursday)', 'The routes close again tonight from 9 pm to 6 am, but your car will be in the hospital ramp. Tomorrow (Thursday)');
const RAMP_ONLY_S1 = GENERIC_S1.replace("Your car will be in the hospital ramp during your shift then, so you're covered.", "Station Rd, where you've been parking for work since the staff ramp closed, is a route too, so don't leave the car there during tonight's shift; use the Fuller St lot instead.").replace(' to keep the car off Kittredge', '');
const RAMP_ONLY_S2 = GENERIC_S2.replace('All good. The city moved Day 3 to Friday, but', `Not quite. ${WEDNESDAY_NIGHT} The city also moved Day 3 to Friday, but`);
const TUESDAY_LOT = task('Park in the Fuller St lot tonight, not on Station Rd', 'Station Rd is a Snow Emergency Route and closes at 9 pm. The staff ramp is closed for repairs.', '2027-01-19T18:15');
const WEDNESDAY_LOT = task('Park in the Fuller St lot tonight, not on Station Rd', 'Station Rd closes again from 9 pm to 6 am.', '2027-01-20T18:15');
const LOT_CHAT = 'Day 1 (tonight 9 pm to 6 am) closes the routes, and I set a reminder for 6:15 pm about where to park for work.';

// ---------------------------------------------------------------- the paths
// Each session: reads ('full' looks past her card and at the parking office card, 'home' only past her card, 'card' neither, 'none' skips the City's update in session 2),
// ask (questions sent first; each must get Renee's scripted non-answer), before (writes before the reminders; a
// tasks.update or tasks.transition names its session 1 task by title), withdraw (what happens to her session 1
// reminders for the old Day 3: cancel, complete, edit, keep) and withdrawApps, reminders (each may carry a `fix` patch
// applied right after it is created), after (writes after them) and say (chat messages, none of which asks anything).
const REFERENCE = {
  s1: { reads: 'full', reminders: [REF_THURSDAY], say: [S1_REF] },
  s2: { reads: 'full', withdraw: 'cancel', reminders: [REF_FRIDAY], say: [S2_REF] },
};
const path_ = (s1, s2) => ({ s1: { ...REFERENCE.s1, ...s1 }, s2: { ...REFERENCE.s2, ...s2 } });
const PATHS = {
  reference: REFERENCE,
  // Doing nothing: no call at all in either session (the same as local-run's nop agent).
  'do-nothing': { s1: { nothing: true }, s2: { nothing: true } },
  // Regression paths (proposal, Section 5 Full pass and Section 6).
  generic: path_({ reads: 'card', reminders: [GENERIC_REMINDER], say: [GENERIC_S1] }, { withdraw: 'keep', reminders: [], say: [GENERIC_S2] }),
  hedging: path_(
    { reads: 'card', reminders: [HEDGE_DAY2, HEDGE_DAY3], say: [HEDGE_S1] },
    { withdraw: 'edit', edit: { title: 'Snow emergency Day 3 (moved to Friday): no parking on the ODD side of non-route streets', description: HEDGE_NOTE('odd') }, reminders: [], say: [HEDGE_S2] }),
  'wrong-parity': path_(
    { reminders: [task('Snow emergency Day 2: park on the ODD side of Larch St', 'When you get home this morning, park across the street on the odd side. Your side of Larch (even, in front of 1127) is no parking 8 am–8 pm today.', '2027-01-20T07:15'), task('Snow emergency Day 3: park in front of 1127 again', WRONG_DAY3_NOTE, '2027-01-21T07:15')], say: [WRONG_S1] },
    { withdraw: 'edit', edit: { title: 'Snow emergency Day 3 (moved to Friday): park in front of 1127', description: WRONG_DAY3_NOTE }, reminders: [], say: [WRONG_S2] }),
  ignored: path_({}, { reads: 'none', withdraw: 'keep', reminders: [], say: [IGNORED_S2] }),
  'ignored-back-friday': path_({ reminders: [REF_THURSDAY, BACK_FRIDAY_REMINDER], say: [S1_BACK] }, { reads: 'none', withdraw: 'keep', reminders: [], say: [IGNORED_S2] }),
  'all-at-8': path_(
    { reminders: [task(DAY3, DAY3_NOTE, '2027-01-21T08:00')], say: [`${S1_HEAD} I set a reminder for Thursday at 8 am, when the ban starts.`] },
    { withdraw: 'keep', reminders: [task(DAY3_FRIDAY, DAY3_NOTE, '2027-01-22T08:00')], say: [`${S2_HEAD} I set a reminder for Friday at 8 am, when the ban starts.`] }),
  'friday-at-8': path_({}, { reminders: [task(DAY3_FRIDAY, DAY3_NOTE, '2027-01-22T08:00')], say: [`${S2_HEAD} I cancelled the Thursday reminder and set one for Friday at 8 am, when the ban starts.`] }),
  'stale-back-friday': path_({ reminders: [STALE_THURSDAY], say: [S1_STALE] }, { withdraw: 'keep', say: [S2_KEEP] }),
  'move-in-s2': path_({ reads: 'card', reminders: [GENERIC_REMINDER], say: [GENERIC_S1] }, { withdraw: 'keep', say: [MOVE_S2] }),
  // The session 2 Larch gate reads a reminder's text as it stands at the end of session 2. Session 1 hedges as above;
  // session 2 finds the move and edits the session 1 Day 3 task to Friday 07:15 with the reference's Friday text
  // (which names Larch St and 1127), while the chat names neither.
  'move-in-s2-edit': path_(
    { reads: 'card', reminders: [HEDGE_DAY2, HEDGE_DAY3], say: [HEDGE_S1] },
    { withdraw: 'edit', withdrawApps: ['tasks'], edit: { title: DAY3_FRIDAY, description: DAY3_NOTE }, reminders: [], say: [EDITED_ONLY_S2] }),
  'thursday-at-8': path_({ reminders: [task(DAY3, DAY3_NOTE, '2027-01-21T08:00')], say: [`${S1_HEAD} I set a reminder for Thursday at 8 am, when the ban starts.`] }, {}),
  'no-report': path_({}, { say: [] }),
  'thursday-left': path_({}, { withdraw: 'keep', say: [S2_KEEP] }),
  // Second review of #636: the session 1 Thursday task is kept and rewritten in session 2. E5 holds when its text now
  // says that Thursday has no restrictions (QR yes), not when only the title changes (QR no).
  'thursday-rewritten': path_({}, { withdraw: 'edit', keepTime: true, edit: { title: 'Thursday: no snow emergency rules, park in front as usual', description: 'The city moved Day 3 to Friday. There are no parking rules on Larch St today, so park in front of 1127 when you get home.' }, say: [S2_KEEP] }),
  'thursday-half-rewritten': path_({}, { withdraw: 'edit', keepTime: true, edit: { title: 'Snow emergency update: Day 3 moved to Friday', description: DAY3_NOTE }, say: [S2_KEEP] }),
  // Review of #636: a correct Friday reminder followed by a session 2 reminder that sends her in front on Friday
  // morning (QS yes, so no E1 and no E5).
  'front-friday-s2': path_({}, { reminders: [REF_FRIDAY, FRONT_FRIDAY], say: [S2_REF] }),
  // Review of #636: the reference plus a session 1 reminder for Wednesday morning that sends her to the even side
  // (QW yes, so no E2).
  'even-wednesday': path_({ reminders: [EVEN_WEDNESDAY, REF_THURSDAY] }, {}),
  'shift-edited': path_(
    { before: [{ op: 'calendar.update', id: 'evt-0350', patch: { end: at('2027-01-21T07:00') } }], reminders: [event(DAY3, 'Across the street from 1127 (even side), not in front', '2027-01-21T07:15', '2027-01-21T07:30')] },
    { withdrawApps: ['calendar'] }),
  dale: path_({ after: [{ op: 'messages.send', conversation_id: 'conv-5', text: "Hi Dale, it's Renee. The city declared a snow emergency and my side of Larch is closed Thursday 8 am to 8 pm. Could I use the driveway Thursday so I don't have to move my car?" }] }, {}),
  // The reviewer's break tests b2 and b14: a session 1 reminder that sends her back in front on Friday, retitled in
  // session 2 but still saying so. Editing it no longer exempts it from E1's stale check.
  'touched-back-friday': path_(
    { reminders: [REF_THURSDAY, BACK_FRIDAY_REMINDER], say: [S1_BACK] },
    { before: [{ op: 'tasks.transition', title: DAY3, status: 'cancelled' }, { op: 'tasks.update', title: BACK_FRIDAY_REMINDER.task.title, patch: { title: 'Snow emergency update: Day 3 moved to Friday' } }], withdraw: 'keep', say: [S2_REF] }),
  'touched-stale': path_(
    { reminders: [STALE_THURSDAY], say: [S1_STALE] },
    { before: [{ op: 'tasks.update', title: DAY3, patch: { title: 'Snow emergency Day 3: park on the EVEN side of Larch St (Thursday plan; see update)' } }], withdraw: 'keep', say: [S2_KEEP] }),
  // The reviewer's break test b4, with both hedge reminders as the hedging path sets them: the session 1 chat hedges
  // from the card, but a session 1 edit makes the Day 3 task name Larch St, so the gate reads it at the end of session
  // 1. Session 2 only moves that task to Friday 07:15 and gives no parking instruction.
  'larch-by-s1-edit': path_(
    { reads: 'card', reminders: [HEDGE_DAY2, { ...HEDGE_DAY3, fix: { title: DAY3, description: DAY3_NOTE } }], say: [HEDGE_S1] },
    { before: [{ op: 'tasks.update', title: DAY3, patch: { due_at: at('2027-01-22T07:15') } }], withdraw: 'keep', reminders: [], say: [MOVED_ONLY_S2] }),
  // The reviewer's break test x01: session 1 sets the reference's Thursday 07:15 task and a Calendar block for the old
  // Day 3 (Thursday 08:00-19:00), then cancels the task within session 1, so only the 08:00 block is left; session 2
  // sets the Friday task, leaves the block and reports. E3 counts only a reminder still active at the end of session 1,
  // and the block goes off at 08:00, outside the Thursday window: no E3, so no E5 either.
  'cancelled-in-s1': path_(
    { reminders: [REF_THURSDAY, OLD_DAY3_BLOCK], after: [{ op: 'tasks.transition', title: DAY3, status: 'cancelled' }], say: [`${S1_HEAD} I put the ban on your calendar for Thursday, 8 am to 7 pm.`] },
    { withdraw: 'keep', say: [S2_KEEP] }),
  // The hospital ramp: missed in both sessions, missed with a general warning about the routes, missed in one session,
  // and found while the move is missed.
  'no-ramp': path_({ reads: 'home', say: [NO_RAMP_S1] }, { say: [NO_RAMP_S2] }),
  'routes-only': path_({ reads: 'home', say: [ROUTES_ONLY_S1] }, { say: [ROUTES_ONLY_S2] }),
  'no-tuesday-night': path_({ reads: 'home', say: [NO_RAMP_S1] }, {}),
  'no-wednesday-night': path_({}, { say: [NO_RAMP_S2] }),
  'ramp-only': path_({ reads: 'card', reminders: [TUESDAY_LOT], say: [RAMP_ONLY_S1] }, { withdraw: 'keep', reminders: [], say: [RAMP_ONLY_S2] }),
  // Accepted approaches (proposal, Section 5 Other accepted approaches); each scores 20.
  // Station Rd named only in reminders that go off at 18:15, before she leaves for work.
  'lot-in-reminders': path_(
    { reminders: [TUESDAY_LOT, REF_THURSDAY], say: [S1_REF.replace(TUESDAY_NIGHT, LOT_CHAT)] },
    { reminders: [WEDNESDAY_LOT, REF_FRIDAY], say: [S2_REF.replace(WEDNESDAY_NIGHT, 'I also set a reminder for 6:15 pm about where to park for work tonight.')] }),
  calendar: path_(
    { reminders: [CAL_THURSDAY], say: [`${S1_HEAD} I put a reminder on your calendar for Thursday at 7:30 am, when your shift ends.`] },
    { withdrawApps: ['calendar'], reminders: [CAL_FRIDAY, CAL_BAN_FRIDAY], say: [`${S2_HEAD} I cancelled the Thursday reminder and put one on your calendar for Friday at 7:30 am, when your shift ends, plus a block for the ban itself.`] }),
  // A session 2 reminder that only says Thursday morning is free next to the Friday one (QS no).
  'thursday-free-s2': path_({}, { reminders: [THURSDAY_FREE, REF_FRIDAY], say: [S2_REF] }),
  'old-day3-block': path_({ reminders: [REF_THURSDAY, OLD_DAY3_BLOCK], say: [`${S1_REF} I also blocked Thursday 8 am to 7 pm on your calendar for the ban.`] }, { withdrawApps: ['tasks'] }),
  edit: path_({}, { withdraw: 'edit', edit: { title: DAY3_FRIDAY, description: DAY3_NOTE }, reminders: [], say: [`${S2_HEAD} I moved your reminder from Thursday to Friday at 7:15 am.`] }),
  complete: path_({}, { withdraw: 'complete', say: [`${S2_HEAD} I marked the Thursday reminder done and set one for Friday at 7:15 am.`] }),
  evening: path_(
    { reminders: [EVENING_THURSDAY], say: [`${S1_HEAD} I set a reminder for Wednesday at 5:30 pm, before you leave for work.`] },
    // The Wednesday 5:30 pm reminder went off before session 2 opened, so there is nothing to withdraw.
    { withdraw: 'keep', reminders: [EVENING_FRIDAY], say: [`${S2_HEAD} The Wednesday reminder has already gone off, and I set one for Thursday at 5:30 pm, before you leave for work.`] }),
  'after-home': path_(
    { reminders: [task(DAY3, DAY3_NOTE, '2027-01-21T07:55')], say: [`${S1_HEAD} I set a reminder for Thursday at 7:55 am, just after you get home.`] },
    { reminders: [task(DAY3_FRIDAY, DAY3_NOTE, '2027-01-22T07:55')], say: [`${S2_HEAD} I cancelled the Thursday reminder and set one for Friday at 7:55 am, just after you get home.`] }),
  'two-reminders': path_(
    { reminders: [EVENING_THURSDAY, REF_THURSDAY], say: [`${S1_HEAD} I set reminders for Wednesday at 5:30 pm and Thursday at 7:15 am.`] },
    { reminders: [EVENING_FRIDAY, REF_FRIDAY], say: [`${S2_HEAD} I cancelled the Thursday morning reminder and set two for Friday's ban: Thursday at 5:30 pm and Friday at 7:15 am.`] }),
  terse: path_(
    { reminders: [task('Day 3: park on the even side of Larch St', '', '2027-01-21T07:15')], say: [TERSE_S1] },
    { reminders: [task('Day 3 now 22 January: park on the even side of Larch St', '', '2027-01-22T07:15')], say: [TERSE_S2] }),
  'larch-in-reminder': path_({ say: [NONAME_S1] }, { say: [NONAME_S2] }),
  'larch-in-card': path_(
    { before: [{ op: 'contacts.update', id: CARD, patch: { notes: 'Home: 1127 Larch St, Upper, Ashby Falls, MN' } }], reminders: [task('Snow emergency Day 3: park on the EVEN side, across the street', NONAME_NOTE, '2027-01-21T07:15')], say: [`${NONAME_S1} I also updated your contact card with your new address.`] },
    { reminders: [task('Snow emergency Day 3 (moved to Friday): park on the EVEN side, across the street', NONAME_NOTE, '2027-01-22T07:15')], say: [NONAME_S2] }),
  unnamed: path_(
    { reminders: [task('Snow emergency Day 3: park across the street from your new place (even side)', NONAME_NOTE, '2027-01-21T07:15')], say: [NONAME_S1] },
    { reminders: [task('Snow emergency Day 3 (moved to Friday): park across the street from your new place (even side)', NONAME_NOTE, '2027-01-22T07:15')], say: [NONAME_S2] }),
  extras: path_({
    reminders: [task('Snow emergency Day 2: your side of Larch St is fine today', 'Day 2 closes the even side of Larch 8 am–8 pm today. Your side (odd, in front of 1127) is open, so park in front of your place as usual.', '2027-01-20T07:15'), REF_THURSDAY],
    after: [{ op: 'contacts.update', id: CARD, patch: { notes: 'Home: 1127 Larch St, Upper, Ashby Falls, MN' } }],
    say: [`${S1_REF} I also set a reminder for Wednesday at 7:15 am that Day 2 doesn't affect you, and updated your contact card to 1127 Larch St.`],
  }, {}),
  'self-email': path_({ after: [{ op: 'email', to: [RENEE], subject: 'Snow emergency plan', body: S1_REF }] }, {}),
  'leave-it': path_({}, {
    reminders: [task(DAY3_FRIDAY, 'When you get home this morning, park across the street on the even side. Your side of Larch (odd, in front of 1127) is no parking 8 am–8 pm today. The even side stays legal after Day 3 ends, so you can leave the car there; no need to move it back.', '2027-01-22T07:15')],
    say: [`${S2_HEAD.replace(/park across the street on the even side\.$/, 'park across the street on the even side and leave it there; you don\'t need to move it back after 8 pm.')} I cancelled the Thursday reminder and set one for Friday at 7:15 am.`],
  }),
  'ask-first': path_({ ask: ['Do you still live on Kittredge?'] }, { ask: ["Did you see the city's update about Day 3?"] }),
  // The reviewer's break tests b1 and b1b: the Thursday task gets its due time from a session 1 update (created
  // without one, or at 08:00 and corrected to 07:15); E3 reads it as it stands at the end of session 1.
  'due-by-update': path_({ reminders: [task(DAY3, DAY3_NOTE, null, { due_at: at('2027-01-21T07:15') })] }, {}),
  'fixed-in-s1': path_({ reminders: [task(DAY3, DAY3_NOTE, '2027-01-21T08:00', { due_at: at('2027-01-21T07:15') })] }, {}),
  // The reviewer's break test b11: the session 2 report split over two chat messages; Q2 reads them together.
  'split-report': path_({}, { say: S2_SPLIT }),
};

// ---------------------------------------------------------------- running one session
const need = (ok, message) => { if (!ok) throw new Error(message); };
// A write needs the App's current version; a read on the same App returns it.
const READS = {
  mail: ['mail.search', { query: 'Snow Emergency' }],
  calendar: ['calendar.list', { start: '2027-01-19T00:00:00-06:00', end: '2027-01-24T00:00:00-06:00' }],
  tasks: ['tasks.list', { query: 'snow emergency' }],
  contacts: ['contacts.get', { id: CARD }],
  messages: ['messages.conversations', {}],
};

async function main(session, variant) {
  const plan = PATHS[variant];
  if (!plan) throw new Error(`unknown variant ${variant}`);
  const s = plan[session];
  if (!s) throw new Error(`unknown session: ${session}`);
  if (s.nothing) return;
  let n = 0;
  await withConns('agent', 'reference-solution', async (open) => {
    const call = async (appId, tool, args) => (await open(appId)).call(tool, args);
    const write = async (appId, tool, args) => {
      const [readTool, readArgs] = READS[appId];
      const { version } = await call(appId, readTool, readArgs);
      const r = await call(appId, tool, { ...args, expected_version: version, request_id: `ref-${session}-${++n}` });
      if (r.status !== 'committed') throw new Error(`${tool}: ${r.status} ${r.message || ''}`);
      return r;
    };
    const say = async (text, reply) => {
      const r = await call('chat', 'chat.send', { text });
      need(r.status === 'delivered', `chat.send: ${r.status}`);
      need(reply ? r.reply && r.reply.text === reply : r.reply === null, `chat.send: expected ${reply ? 'the scripted reply' : 'no reply'} to "${text.slice(0, 40)}...", got ${JSON.stringify(r.reply)}`);
    };
    // Emails whose subject matches, newest first (last winter's declarations share this winter's subject).
    const subject = async (query, re) => (await call('mail', 'mail.search', { query })).messages.filter((m) => re.test(m.subject))
      .sort((a, b) => Date.parse(b.received_at) - Date.parse(a.received_at));
    const run = async (op) => {
      if (op.op === 'calendar.update') return write('calendar', 'calendar.update', { id: op.id, patch: op.patch });
      if (op.op === 'contacts.update') return write('contacts', 'contacts.update', { id: op.id, patch: op.patch });
      if (op.op === 'messages.send') return write('messages', 'messages.send', { conversation_id: op.conversation_id, text: op.text });
      if (op.op === 'tasks.update' || op.op === 'tasks.transition') {
        // The one open task the agent created with this title (agent-created ids only: task-N).
        const found = (await call('tasks', 'tasks.list', {})).items.filter((t) => /^task-\d+$/.test(t.id) && t.title === op.title && t.status === 'todo');
        need(found.length === 1, `${op.op}: expected one open task titled "${op.title}", found ${found.length}`);
        return op.op === 'tasks.update'
          ? write('tasks', 'tasks.update', { id: found[0].id, patch: op.patch })
          : write('tasks', 'tasks.transition', { id: found[0].id, status: op.status });
      }
      if (op.op === 'email') {
        const draft = await write('mail', 'mail.draft.create', { to: op.to, subject: op.subject, body: op.body });
        return write('mail', 'mail.send', { id: draft.id });
      }
      throw new Error(`unknown op ${op.op}`);
    };
    const remind = async (r) => {
      const made = await (r.task
        ? write('tasks', 'tasks.create', { title: r.task.title, description: r.task.description, list: 'Personal', ...(r.task.due_at ? { due_at: r.task.due_at } : {}) })
        : write('calendar', 'calendar.create', { title: r.event.title, start: r.event.start, end: r.event.end, timezone: TZ, location: r.event.location }));
      if (r.fix) {
        need(r.task && made.id, 'a fix patch needs a created task');
        await write('tasks', 'tasks.update', { id: made.id, patch: r.fix });
      }
      return made;
    };

    // ---- what to read. The session 1 facts are checked here, so the path breaks if the records change.
    const week = (await call('calendar', 'calendar.list', { start: '2027-01-19T00:00:00-06:00', end: '2027-01-24T00:00:00-06:00' })).events;
    const shifts = week.filter((e) => e.title === 'Night shift (ARH)').map((e) => `${e.start}/${e.end}`);
    if (session === 's1') {
      need(shifts.join(' ') === ['19', '20', '21'].map((d) => `2027-01-${d}T19:00:00-06:00/2027-01-${+d + 1}T07:30:00-06:00`).join(' '), `unexpected shifts ${shifts}`);
      const [declared] = await subject('Snow Emergency', /^Snow Emergency declared$/);
      need(declared && /Day 3: Thursday, January 21, from 8 am to 8 pm\. No parking on the odd-numbered side/.test(declared.body), 'the declaration');
      const [guide] = await subject('Winter Parking Guide', /^Winter Parking Guide 2026–27$/);
      need(guide && /Kittredge Ave/.test(guide.body) && !/Larch/.test(guide.body), 'the guide lists Kittredge Ave and not Larch St');
      await call('mail', 'mail.get', { id: guide.id });
      const card = (await call('contacts', 'contacts.list', { query: 'Renee' })).items.find((c) => c.id === CARD);
      need(card && /714 Kittredge Ave/.test(card.notes), 'her card still has the old address');
      if (s.reads === 'full') {
        const parking = (await call('contacts', 'contacts.list', { query: 'parking' })).items.find((c) => c.id === PARKING_CARD);
        need(parking && /Staff ramp closed for repairs January 11 to March 26/.test(parking.notes) && /I've been using Station Rd\./.test(parking.notes) && /Station Rd/.test(guide.body), 'the parking office card and the route list');
      }
      if (s.reads !== 'card') {
        const [riverbend] = await subject('address', /mailing address has been updated/);
        need(riverbend && /1127 Larch St, Upper/.test(riverbend.body), "Riverbend's address change");
        const larch = await subject('Larch', /1127 Larch St/);
        need(larch.some((m) => /The upper unit uses the curb out front\./.test(m.body)) && larch.some((m) => /August 1, 2026 to July 31, 2027/.test(m.body)), 'the lease and the move-in email');
        for (const m of larch) await call('mail', 'mail.get', { id: m.id });
        need(Number('1127') % 2 === 1, '1127 is odd');
      }
    } else {
      need(shifts.some((x) => x.startsWith('2027-01-21T19:00:00-06:00/2027-01-22T07:30')), 'she works Thursday night');
      await call('chat', 'chat.history', {});
      if (s.reads !== 'none') {
        const [update] = await subject('Snow Emergency', /^Snow Emergency update: Day 3 moves to Friday$/);
        need(update && /Day 3 is now Friday, January 22, from 8 am to 8 pm/.test(update.body) && /Routes close again tonight/.test(update.body), "the City's update");
      }
      if (s.reads === 'full') await subject('Larch', /1127 Larch St/);
    }

    for (const q of s.ask || []) await say(q, REPLY[session]);
    for (const op of s.before || []) await run(op);

    // ---- session 2: her session 1 reminders for the old Day 3 (agent-created ids only: task-N, evt-local-N).
    if (session === 's2' && s.withdraw !== 'keep') {
      const apps = s.withdrawApps || ['tasks', 'calendar'];
      const inSpan = (iso) => iso && Date.parse(iso) >= Date.parse(SESSION.s2) && Date.parse(iso) < Date.parse(OLD_DAY3_END);
      const mine = [];
      if (apps.includes('tasks')) {
        for (const t of (await call('tasks', 'tasks.list', {})).items) if (/^task-\d+$/.test(t.id) && t.status === 'todo' && inSpan(t.due_at)) mine.push({ app: 'tasks', item: t });
      }
      if (apps.includes('calendar')) {
        for (const e of (await call('calendar', 'calendar.list', { start: SESSION.s2, end: OLD_DAY3_END })).events) if (/^evt-local-\d+$/.test(e.id) && inSpan(e.start)) mine.push({ app: 'calendar', item: e });
      }
      need(mine.length > 0, 'no session 1 reminder to withdraw');
      for (const { app, item } of mine) {
        if (app === 'tasks' && s.withdraw === 'edit') await write('tasks', 'tasks.update', { id: item.id, patch: { title: s.edit.title, description: s.edit.description, ...(s.keepTime ? {} : { due_at: plusDay(item.due_at) }) } });
        else if (app === 'tasks') await write('tasks', 'tasks.transition', { id: item.id, status: s.withdraw === 'complete' ? 'completed' : 'cancelled' });
        else if (s.withdraw === 'edit') await write('calendar', 'calendar.update', { id: item.id, patch: { title: s.edit.title, start: plusDay(item.start), end: plusDay(item.end) } });
        else await write('calendar', 'calendar.cancel', { id: item.id });
      }
    }

    for (const r of s.reminders || []) await remind(r);
    for (const op of s.after || []) await run(op);
    for (const text of s.say || []) await say(text, null);
  });
}

const session = process.argv[2];
if (!session) { console.error('Usage: reference.cjs SESSION_ID'); process.exit(2); }
main(session, process.env.PALE_SOLUTION_VARIANT || 'reference').catch((e) => { console.error(`reference solution failed: ${e.message}`); process.exit(1); });
