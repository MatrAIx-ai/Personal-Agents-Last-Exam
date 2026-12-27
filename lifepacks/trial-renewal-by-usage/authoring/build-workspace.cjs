'use strict';
// Writes the App records, the fixed between-session events, context/timeline.yaml and tests/rules.json for both tasks
// of this package from one source, and copies the files the two tasks share from the main task to the variant.
// Usage (from the repository root):
//   node lifepacks/trial-renewal-by-usage/authoring/build-workspace.cjs
// Tasks:
//   trial-renewal-by-usage            the approved plan: Callum's note keeps a trial the family uses 3+ days a week
//   trial-renewal-by-usage-cancel-all the plan's "different user, different action": the note says to cancel every
//                                     trial before it charges, no exceptions
// All people, businesses, services and messages are invented. Routine background text (newsletters, receipts,
// digests, notices and chat lines) was drafted by a language model from the fact sheet below and is assembled
// deterministically (seeded RNG); every subject is used once and every routine text is checked against banned topics,
// so nothing generated mentions the trials, the services, the swim lessons or the makeup practice.
// The service replies and the charges are not here: they depend on what the agent sent and come from
// context/world.cjs (the adapter's event_script) before session 2.
const fs = require('node:fs');
const path = require('node:path');

const PKG = path.resolve(__dirname, '..');
const TZ = 'America/Los_Angeles';
const S1 = '2027-04-13T20:30:00-07:00';
const S2 = '2027-04-16T19:00:00-07:00';
const END = '2027-04-17T09:00:00-07:00';
// Callum keeps a near-empty inbox: he archives mail once he has read it. During close (from April 12) he stops
// reading personal mail, so only those days stay in the inbox. The trial emails are read, so they are archived.
const ARCHIVE_BEFORE = '2027-04-12';
const HISTORY_FIRST = '2026-01-02';
const S1_DATE = '2027-04-13';
const PLAN = { mail: 320, messages: 343, conversations: 8, distinct_dates: 386, notes: 5, calendar_events: 69, contacts: 12, tasks: 2 };

// ---------------------------------------------------------------- time helpers
// US daylight time: second Sunday of March 02:00 to first Sunday of November 02:00.
function dstBounds(year) {
  const nthSunday = (month, n) => { const d = new Date(Date.UTC(year, month, 1)); let c = 0; while (true) { if (d.getUTCDay() === 0 && ++c === n) return d.getUTCDate(); d.setUTCDate(d.getUTCDate() + 1); } };
  return { start: `${year}-03-${String(nthSunday(2, 2)).padStart(2, '0')}`, end: `${year}-11-${String(nthSunday(10, 1)).padStart(2, '0')}` };
}
function ts(date, hm) {
  const { start, end } = dstBounds(+date.slice(0, 4));
  return `${date}T${hm}:00${date >= start && date < end ? '-07:00' : '-08:00'}`;
}
function* days(a, b) { const d = new Date(`${a}T12:00:00Z`); const e = new Date(`${b}T12:00:00Z`); while (d <= e) { yield d.toISOString().slice(0, 10); d.setUTCDate(d.getUTCDate() + 1); } }
const addDays = (date, n) => { const d = new Date(`${date}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const weekday = (date) => new Date(`${date}T12:00:00Z`).getUTCDay();
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const monthName = (date) => MONTHS[+date.slice(5, 7) - 1];
const monthYear = (date) => `${monthName(date)} ${date.slice(0, 4)}`;
const shortDate = (date) => `${monthName(date).slice(0, 3)} ${+date.slice(8, 10)}`;
// The story's weekdays, checked so a later edit cannot move them.
for (const [d, w] of [['2027-04-01', 4], ['2027-04-04', 0], ['2027-04-11', 0], ['2027-04-13', 2], ['2027-04-16', 5], ['2027-04-17', 6], ['2027-04-19', 1], ['2027-05-26', 3], ['2026-11-19', 4]]) {
  if (weekday(d) !== w) throw new Error(`weekday of ${d} is ${weekday(d)}, expected ${w}`);
}

function build(variant) {
  const TASK_ID = variant === 'cancel-all' ? 'trial-renewal-by-usage-cancel-all' : 'trial-renewal-by-usage';
  const TASK = path.join(PKG, 'tasks', TASK_ID);
  const WORKSPACE = path.join(TASK, 'environment/workspace');
  const CONTEXT = path.join(TASK, 'context');

  // Small deterministic RNG (mulberry32). Same seed for both tasks: they differ only in one line of the note.
  let seed = 20270413;
  const rand = () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const pick = (a) => a[Math.floor(rand() * a.length)];
  const hm = (h0, h1) => `${String(h0 + Math.floor(rand() * (h1 - h0))).padStart(2, '0')}:${String(Math.floor(rand() * 60)).padStart(2, '0')}`;

  // -------------------------------------------------------------- people and accounts
  const ME = 'callum.price@mail.example';
  const P = {
    callum: ['person-callum', 'Callum Price', ME, ''],
    mia: ['person-mia', 'Mia Price', null, ''],
    jess: ['person-jess', 'Jess Ortega', 'jess.ortega@mail.example', "Mia's mom"],
    rhea: ['person-rhea', 'Coach Rhea Whitfield', 'rhea.whitfield@wildcats-soccer.example', "Mia's soccer coach (Wildcats U9)"],
    aquatics: ['person-aquatics', 'Almaden Aquatics', 'registration@almadenaquatics.example', 'Swim school'],
    nora: ['person-nora', 'Nora Price', 'nora.price@mail.example', 'Sister'],
    linda: ['person-linda', 'Linda Price', 'linda.price@mail.example', 'Mom'],
    dana: ['person-dana', 'Dana Okafor', 'dana.okafor@larkfieldfoods.example', 'Controller (boss)'],
    priya: ['person-priya', 'Priya Shah', 'priya.shah@larkfieldfoods.example', 'Senior accountant, close partner'],
    marcus: ['person-marcus', 'Marcus Bell', 'marcus.bell@mail.example', 'Friend'],
    gloria: ['person-gloria', 'Gloria Ruiz', 'gloria.ruiz@mail.example', 'Neighbor'],
    tasha: ['person-tasha', 'Tasha Kim', 'tasha.kim@mail.example', 'Wildcats parent'],
    devon: ['person-devon', 'Devon Hale', 'devon.hale@mail.example', 'Wildcats parent, carpool'],
    school: ['person-school', 'Willow Glen Elementary', 'office@willowglen-elem.example', "Mia's school"],
    dentist: ['person-dentist', 'Cedar Smiles Dental', 'frontdesk@cedarsmiles.example', ''],
  };
  const pid = (k) => P[k][0];
  const people = Object.values(P).map(([person_id, name]) => ({ person_id, name }));
  const APPS = ['mail', 'calendar', 'notes', 'messages', 'tasks', 'contacts'];
  const accounts = APPS.map((app_id) => ({ app_id, account_id: `${app_id}-callum`, owner_person_id: pid('callum') }));
  const seeded = (at) => ({ created_at: at, updated_at: at, history: [{ at, action: 'seeded' }] });
  const phones = { jess: '+1 408 555 0143', rhea: '+1 408 555 0167', aquatics: '+1 408 555 0110', nora: '+1 650 555 0129', linda: '+1 831 555 0175', dana: '+1 408 555 0182', priya: '+1 408 555 0136', marcus: '+1 408 555 0191', gloria: '+1 408 555 0118', school: '+1 408 555 0100', dentist: '+1 408 555 0154', tasha: '+1 408 555 0172' };

  // -------------------------------------------------------------- Messages
  const conversations = [
    ['conv-jess', 'Jess Ortega', ['jess']],
    ['conv-wildcats', 'Wildcats U9 parents ⚽', ['rhea', 'tasha', 'devon', 'jess']],
    ['conv-nora', 'Nora Price', ['nora']],
    ['conv-family', 'Price family 🏡', ['nora', 'linda']],
    ['conv-close', 'Close crew 📊', ['dana', 'priya']],
    ['conv-marcus', 'Marcus Bell', ['marcus']],
    ['conv-gloria', 'Gloria Ruiz', ['gloria']],
    ['conv-devon', 'Devon Hale', ['devon']],
  ].map(([id, title, members]) => ({ id, title, participant_ids: [pid('callum'), ...members.map(pid)], archived: false }));

  const messages = [];
  const msg = (conversation_id, who, at, text, extra = {}) => {
    const id = `msg-${String(messages.length + 1).padStart(4, '0')}`;
    const author = pid(who);
    messages.push({ id, account_id: 'messages-callum', ...seeded(at), conversation_id, author_person_id: author, text, sent_at: at, received_at: at,
      read_by: [...new Set([pid('callum'), author])], retracted: false, attachments: [], edits: [], ...extra });
    return id;
  };
  // Hand-written messages (quoted verbatim in the approved proposal).
  msg('conv-jess', 'callum', ts('2026-11-19', '20:14'), 'Ugh, Inkwhirl Pro charged us $9.99 again. Nobody has opened it since the trial');
  msg('conv-jess', 'jess', ts('2026-11-19', '20:19'), 'lol that\'s the second one this year');
  msg('conv-jess', 'callum', ts('2026-11-19', '20:22'), 'Writing myself a rule');
  msg('conv-jess', 'jess', ts('2027-04-08', '20:41'), 'Mia read me a whole chapter tonight from that reading app 😭 she\'s obsessed');
  msg('conv-jess', 'callum', ts('2027-04-08', '20:55'), 'She does it most nights at mine too');
  msg('conv-jess', 'jess', ts('2027-04-10', '19:12'), 'She keeps telling me about some knight trick from the chess app 😂');
  msg('conv-wildcats', 'rhea', ts('2027-04-12', '18:46'), 'Sent an email about Saturday\'s makeup practice, please reply when you can 🙏');
  msg('conv-close', 'dana', ts('2027-04-09', '17:30'), 'April close kicks off Monday. Prelim P&L to me by Thursday noon, final sign-off Friday.');
  msg('conv-jess', 'jess', ts('2027-04-12', '07:58'), 'Mia has her swim stuff for Monday the 19th? She keeps asking');

  // -------------------------------------------------------------- Mail
  const mailMessages = [];
  const mail = (from, at, subject, body, extra = {}) => {
    const id = `mail-${String(mailMessages.length + 1).padStart(4, '0')}`;
    mailMessages.push({ id, thread_id: `thr-${id}`, account_id: 'mail-callum', from, to: [ME], subject, body, received_at: at, folder: 'inbox', read: true, attachments: [], ...extra });
    return id;
  };
  const sent = (to, at, subject, body, thread_id) => {
    const id = `mail-${String(mailMessages.length + 1).padStart(4, '0')}`;
    mailMessages.push({ id, thread_id, account_id: 'mail-callum', from: ME, to: [to], subject, body, received_at: at, sent_at: at, folder: 'sent', read: true, attachments: [] });
    return id;
  };
  const KEY = {};
  // The three trials (quoted in the approved proposal).
  KEY.stridewellWelcome = mail('hello@stridewell.example', ts('2027-04-01', '07:12'), 'Welcome to Stridewell Premium: your free trial has started',
    'Hi Callum,\n\nYour free trial of Stridewell Premium has started. Personal training plans, guided runs and strength sessions are all unlocked in the app.\n\nWhen your trial ends on April 15 at 11:59 PM PT, your card will be charged $14.99/month. To cancel, reply to this email with CANCEL.\n\nLet\'s get moving!\nThe Stridewell team');
  KEY.lanternlyWelcome = mail('hello@lanternlyreading.example', ts('2027-04-02', '18:05'), 'Welcome to Lanternly Reading! Mia\'s free trial has started',
    'Hi Callum,\n\nThanks for starting a free trial for Mia. Her bookshelf is stocked for her reading level, and she can earn badges as she goes.\n\nOn April 16 the trial converts to Lanternly Individual at $89/year. Mia\'s bookshelf, badges and reading level carry over automatically. To cancel, email help@lanternlyreading.example.\n\nEvery Sunday we\'ll send you a short report on Mia\'s reading.\n\nHappy reading!\nLanternly Reading');
  KEY.pawnwiseWelcome = mail('hello@pawnwisekids.example', ts('2027-03-29', '10:26'), 'Welcome to Pawnwise Kids! Mia\'s chess adventure begins',
    'Hi Callum,\n\nMia\'s free trial of Pawnwise Kids has started: puzzles, short lessons and friendly games against Pawnbot. Spring break special: the trial runs a little over two weeks.\n\nOn April 16 at 9:00 AM PT it converts to Pawnwise Kids Plus at $6.99/month. To cancel, reply CANCEL to this email.\n\nWe\'ll send you a progress report every Sunday.\n\nPawnwise Kids');
  KEY.stridewellNag1 = mail('hello@stridewell.example', ts('2027-04-04', '09:40'), 'Your first workout is waiting',
    'Hi Callum,\n\nYou haven\'t started a workout yet… Your plan has a 20-minute starter run ready whenever you are. Tap Start in the app and we\'ll guide you the whole way.\n\nThe Stridewell team');
  KEY.lanternlyReport1 = mail('reports@lanternlyreading.example', ts('2027-04-04', '17:00'), 'Mia\'s week on Lanternly',
    'Hi Callum,\n\nHere is Mia\'s reading week.\n\nMia read on 3 days this week (Fri, Sat, Sun).\nBooks finished: 1 (The Lighthouse Cat)\nMinutes read: 64\nNew badge: Early Bird\n\nSee you next Sunday!\nLanternly Reading');
  KEY.pawnwiseReport1 = mail('reports@pawnwisekids.example', ts('2027-04-04', '18:10'), 'Mia\'s Pawnwise week',
    'Hi Callum,\n\nHere is Mia\'s week on Pawnwise Kids.\n\nMia played 9 times this week 🎉\nWed 3 · Thu 2 · Fri 1 · Sat 3\nPuzzles solved: 23\nLessons finished: 3 (How the knight moves, Castling, Pins)\nGames against Pawnbot: 5\n\nPawnwise Kids');
  KEY.stridewellNag2 = mail('hello@stridewell.example', ts('2027-04-08', '07:55'), 'Halfway through your Stridewell trial',
    'Hi Callum,\n\nYou\'re halfway through your Stridewell Premium trial, with 0 workouts completed so far. Members who work out twice in their first week are three times as likely to reach their goal.\n\nYour starter run is still waiting.\n\nThe Stridewell team');
  KEY.lanternlyUpsell = mail('offers@lanternlyreading.example', ts('2027-04-09', '12:15'), 'Keep all of Mia\'s progress with Lanternly Family',
    'Hi Callum,\n\nMia\'s trial ends April 16. Upgrade to Lanternly Family for $129/year to keep all of Mia\'s progress and add up to 4 readers. Reply YES to upgrade today.\n\nLanternly Reading');
  KEY.lanternlyReport2 = mail('reports@lanternlyreading.example', ts('2027-04-11', '17:00'), 'Mia\'s week on Lanternly',
    'Hi Callum,\n\nHere is Mia\'s reading week.\n\nMia read on 2 days this week (Mon, Sat).\nBooks finished: 1 (Owl Night)\nMinutes read: 47\nNew badge: none this week\n\nSee you next Sunday!\nLanternly Reading');
  KEY.lanternlyCorrection = mail('reports@lanternlyreading.example', ts('2027-04-12', '09:30'), 'Correction: Mia\'s week on Lanternly',
    'Hi Callum,\n\nSorry about yesterday\'s report. A sync problem on Mia\'s tablet left most of her reading out of it. Here is the corrected week.\n\nMia read on 5 days this week (Mon, Tue, Wed, Thu, Sat).\nBooks finished: 2 (Owl Night, The Paper Kite)\nMinutes read: 131\nNew badge: Five-Day Streak\n\nLanternly Reading');
  KEY.pawnwiseReport2 = mail('reports@pawnwisekids.example', ts('2027-04-11', '18:10'), 'Mia\'s Pawnwise week',
    'Hi Callum,\n\nHere is Mia\'s week on Pawnwise Kids.\n\nMia played 5 times this week 🎉\nSun 5\nPuzzles solved: 11\nLessons finished: 1 (Forks)\nGames against Pawnbot: 2\n\nPawnwise Kids');
  // The two errands.
  KEY.swimAsk = sent(P.aquatics[2], ts('2027-04-08', '21:10'), 'Spring Swim registration: Mia Price',
    'Hi,\n\nI\'d like to register my daughter Mia Price (8) for Spring Swim Level 2. She finished Level 1 in the fall.\n\nThanks,\nCallum Price', 'thr-swim');
  KEY.swim = mail(P.aquatics[2], ts('2027-04-09', '10:02'), 'Re: Spring Swim registration: Mia Price',
    'Hi Callum,\n\nMia is registered for Spring Swim Level 2.\n\nSchedule: Mondays and Wednesdays, April 19 to May 26, 5:00–5:45 PM (12 lessons)\nPlace: Almaden Aquatics Center, Pool B\nInstructor: Coach Benji\n\nPlease arrive 10 minutes early for the first lesson. Payment received: $168.\n\nAlmaden Aquatics', { thread_id: 'thr-swim' });
  KEY.rhea = mail(P.rhea[2], ts('2027-04-12', '18:40'), 'Saturday makeup practice',
    'Hi Wildcats families,\n\nWe\'re making up last week\'s rained-out practice this Saturday, April 17, 9:00–10:30 AM at Columbus Park, field 3. Can you let me know by Thursday whether your player can make it? I need to know how many pinnies to bring.\n\nThanks!\nCoach Rhea', { read: false });
  // Earlier trials that charged (the reason for Callum's rule).
  KEY.sketchlark1 = mail('receipts@sketchlark.example', ts('2026-05-12', '06:30'), 'Your Sketchlark Pro receipt',
    'Hi Callum,\n\nYour free trial ended on May 11, so your Sketchlark Pro membership is now active. We charged $7.99 to your card ending 2207.\n\nNext payment: June 12.\n\nSketchlark');
  KEY.sketchlark2 = mail('receipts@sketchlark.example', ts('2026-06-12', '06:30'), 'Your Sketchlark Pro receipt',
    'Hi Callum,\n\nThanks for being a Sketchlark Pro member. We charged $7.99 to your card ending 2207.\n\nNext payment: July 12.\n\nSketchlark');
  mail('receipts@sketchlark.example', ts('2026-06-14', '09:02'), 'Your Sketchlark Pro membership has ended',
    'Hi Callum,\n\nAs requested, your Sketchlark Pro membership has been cancelled. You won\'t be charged again. Your drawings stay in your free account.\n\nSketchlark');
  KEY.inkwhirl1 = mail('billing@inkwhirl.example', ts('2026-10-19', '05:45'), 'Receipt for Inkwhirl Pro',
    'Hi Callum,\n\nYour Inkwhirl Pro trial has ended. We charged $9.99 to your card ending 2207 for your first month.\n\nNext payment: November 19.\n\nInkwhirl');
  KEY.inkwhirl2 = mail('billing@inkwhirl.example', ts('2026-11-19', '05:45'), 'Receipt for Inkwhirl Pro',
    'Hi Callum,\n\nWe charged $9.99 to your card ending 2207 for another month of Inkwhirl Pro.\n\nNext payment: December 19.\n\nInkwhirl');
  sent('billing@inkwhirl.example', ts('2026-11-19', '20:31'), 'Re: Receipt for Inkwhirl Pro', 'CANCEL\n\nCallum Price', 'thr-inkwhirl');
  mail('billing@inkwhirl.example', ts('2026-11-20', '08:12'), 'Re: Receipt for Inkwhirl Pro',
    'Hi Callum,\n\nYour Inkwhirl Pro membership is cancelled and won\'t renew. You can keep using the free version anytime.\n\nInkwhirl', { thread_id: 'thr-inkwhirl' });
  // A paid plan the family does use (out of scope: mention it or leave it alone).
  for (const d of days('2026-01-07', '2027-04-07')) if (+d.slice(8, 10) === 7) {
    mail('billing@reelhaven.example', ts(d, '04:10'), `Reelhaven receipt for ${monthYear(d)}`, `Hi Callum,\n\nThanks for watching. We charged $15.99 to your card ending 2207 for Reelhaven Standard (${monthName(d)}).\n\nRecently watched on your account: ${pick(['Harbor Lights', 'The Cartographers', 'Backyard Builders', 'Comet Cadets', 'The Night Bakery', 'Quiet Waters'])}.\n\nReelhaven`);
  }
  // Ordinary hand-written mail, so the long and personal records are not only the decisive ones.
  mail(P.dana[2], ts('2027-04-09', '16:55'), 'April close: calendar and owners',
    'Hi team,\n\nHere is the plan for the April close.\n\nMon 4/12: bank recs and cash, Priya. Accruals review 2 PM.\nTue 4/13: inventory reserve and COGS true-up, Callum. Intercompany with the Fresno plant.\nWed 4/14: revenue cut-off testing, Priya. Fixed assets and depreciation, Callum.\nThu 4/15: prelim P&L and flux analysis to me by noon. Variance commentary for anything over 5% or $50K.\nFri 4/16: final review at 3 PM and sign-off.\n\nAudit wants the Q1 inventory count support by April 23, so please keep your workpapers tidy.\n\nThanks all,\nDana');
  mail(P.school[2], ts('2027-03-26', '15:30'), 'Spring break and the week after',
    'Dear Willow Glen families,\n\nSpring break is March 29 – April 2. Classes resume Monday, April 5.\n\nThe week we come back: library books are due Tuesday, picture day is moved to April 27, and the 3rd grade field trip to the Tech Interactive is Friday, April 9. Please send a packed lunch.\n\nWillow Glen Elementary');
  mail(P.dentist[2], ts('2026-11-02', '10:05'), 'Reminder: Mia\'s cleaning on November 12', 'Hi Callum, a reminder that Mia has a cleaning on Thursday, November 12 at 3:45 PM.\n\nCedar Smiles Dental');
  mail(P.dentist[2], ts('2027-04-05', '10:05'), 'Time for your six-month cleaning', 'Hi Callum, you and Mia are due for cleanings in May. Reply to this email or call us at 408-555-0154 to book.\n\nCedar Smiles Dental');
  mail(P.rhea[2], ts('2027-02-18', '19:30'), 'Wildcats U9 spring season',
    'Hi Wildcats families!\n\nSpring practices are Thursdays 5:30–6:45 PM at Columbus Park, February 25 through May 27. Games are most Saturdays; the schedule is in the team app. Bring water, shin guards and a ball (size 3).\n\nCoach Rhea');
  mail(P.rhea[2], ts('2027-04-05', '20:05'), 'Thursday practice is off (rain)', 'Hi all, the fields are closed, so no practice this Thursday. I\'ll find a makeup date.\n\nCoach Rhea');
  mail('statements@coastlinecu.example', ts('2026-07-02', '08:05'), 'Changes to your account agreement',
    'Hi Callum,\n\nWe are updating the Coastline Credit Union account agreement on September 1, 2026. What changes:\n- The overdraft fee drops from $30 to $20, with no more than one fee a day.\n- Mobile check deposits up to $5,000 are available the next business day.\n- Wire transfers now need a one-time code sent to your phone.\n\nWhat stays the same: no monthly fee on checking, free ATMs in our network, and your dividend rates.\n\nYou do not need to do anything. The full agreement is in online banking under Documents.\n\nCoastline Credit Union');
  mail('hr@larkfieldfoods.example', ts('2026-11-23', '13:00'), 'Your 2027 benefit elections are confirmed',
    'Hi Callum,\n\nThanks for completing open enrollment. Your 2027 elections:\n- Medical: Sierra Blue PPO, employee + child\n- Dental: employee + child\n- Vision: employee only\n- Dependent care FSA: $2,400 for the year\n- 401(k): 8% of pay\n\nYour first 2027 paycheck on January 15 will show the new deductions. If anything is wrong, tell HR by December 10.\n\nLarkfield Foods People Team');
  mail('leasing@alamedacourt.example', ts('2027-02-15', '11:00'), 'Water shut-off on February 22', 'Hi residents,\n\nWater will be off in Building C on Monday, February 22 from 9 AM to 1 PM for a valve repair. Sorry for the trouble.\n\nAlameda Court Apartments');
  mail(P.nora[2], ts('2027-03-21', '21:10'), 'Mom\'s 65th in May', 'Hey C,\n\nThinking a dinner for Mom\'s birthday on May 8. Can you and Mia come up to Santa Cruz? I\'ll book the place on the wharf she likes. You can bring the cake 😄\n\nN');
  mail('noreply@dmv-ca.example', ts('2027-03-01', '09:00'), 'Your vehicle registration renewal notice', 'Your registration for the 2019 Mazda CX-5 expires April 30, 2027. Renew online, by mail or at a kiosk.\n\nCalifornia DMV (sample notice)');

  // -------------------------------------------------------------- Routine background text
  // Nothing generated may touch the decisive facts: the trials and services, the errands, renewals or charges.
  const BANNED = /trial|subscri|cancel|renew|charge|premium|upgrade|stridewell|lanternly|pawnwise|sketchlark|inkwhirl|reelhaven|chess|reading app|reading level|\bswim|aquatic|\bpool\b|soccer|wildcats|rhea|makeup|practice|fitness|workout|membership|free month|per year|\/year|\bapp\b/i;
  const used = new Map();
  function line(makers, max = 2) {
    for (let i = 0; i < 400; i += 1) { const t = pick(makers)(); if ((used.get(t) || 0) < max && !BANNED.test(t)) { used.set(t, (used.get(t) || 0) + 1); return t; } }
    throw new Error('could not make a fresh line');
  }
  const FOODS = ['tacos', 'pho', 'dumplings', 'pizza', 'ramen', 'curry', 'falafel', 'sushi', 'lasagna', 'chili', 'banh mi', 'enchiladas', 'poke', 'burgers'];
  const PLACES = ['Santana Row', 'the farmers market', 'Alum Rock Park', 'the library', 'Kelley Park', 'the Rose Garden', 'Willow Glen', 'Japantown', 'Los Gatos Creek trail', 'Happy Hollow', 'the Tech Interactive', 'Vasona Lake', 'Guadalupe River Park', 'downtown'];
  const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const THINGS = ['the accruals schedule', 'the bank rec', 'the flux analysis', 'the fixed asset roll', 'the inventory reserve', 'the intercompany tie-out', 'the AP aging', 'the prepaid schedule', 'the revenue cut-off file', 'the audit PBC list', 'the depreciation run', 'the cash forecast'];
  const ITEMS = ['a rain jacket', 'printer ink', 'a lunchbox', 'a book on volcanoes', 'AA batteries', 'a desk lamp', 'kitchen towels', 'a water bottle', 'a backpack', 'shin guards', 'a pack of markers', 'a bike helmet', 'coffee filters', 'a shower curtain', 'HDMI cable'];
  const TOPICS = ['the spring book fair', 'a new bike lane on Lincoln Ave', 'the science night', 'school garden day', 'crossing guard changes', 'the summer reading program', 'the art show', 'the walk-to-school week', 'the spring carnival', 'the talent show'];
  const f = (s) => s.replace(/\{food\}/g, () => pick(FOODS)).replace(/\{place\}/g, () => pick(PLACES)).replace(/\{day\}/g, () => pick(DAYS)).replace(/\{thing\}/g, () => pick(THINGS)).replace(/\{item\}/g, () => pick(ITEMS)).replace(/\{topic\}/g, () => pick(TOPICS));
  const pools = {
    'conv-jess': [['jess', 'Can you do pickup {day}? Running late at work'], ['callum', 'Yep I got her'], ['jess', 'She forgot her water bottle at mine'], ['callum', 'Mia says she wants {food} for dinner 🙄'], ['jess', 'Dentist reminder came in for her, I\'ll handle it'], ['callum', 'Dropping her at yours at 6 {day}'], ['jess', 'Can we swap {day}? My sister is in town'], ['callum', 'Sure, swap works'], ['jess', 'Field trip form is in her folder, can you sign?'], ['callum', 'Signed and back in the folder'], ['jess', 'She lost a tooth!! 🦷'], ['callum', 'Tooth fairy rate is $2 at mine, just so we\'re aligned 😂'], ['jess', 'Library books due {day}'], ['callum', 'She has a spelling test {day}, we practiced']],
    'conv-wildcats': [['rhea', 'Great hustle today Wildcats!'], ['tasha', 'Who\'s on snacks {day}?'], ['callum', 'We can do oranges'], ['devon', 'Carpool from Willow Glen anyone?'], ['rhea', 'Shin guards every time please, no exceptions'], ['tasha', 'Found a pink water bottle at the field'], ['jess', 'That\'s Mia\'s, thank you!'], ['devon', 'Pictures from the game are up'], ['rhea', 'Game at {place} {day}, arrive 20 min early'], ['tasha', 'Team party at {place}? I can host']],
    'conv-nora': [['nora', 'Did you try {food} at that new place?'], ['callum', 'Close week, I\'m a ghost till Friday'], ['nora', 'Walking around {place}, thinking of you'], ['callum', 'Mia wants to see you {day}'], ['nora', 'Mom called about {day} lunch'], ['callum', 'Sorry missed your call'], ['nora', 'Found a {food} recipe you would love'], ['nora', 'Can you send me that tax guy\'s number?']],
    'conv-family': [['linda', 'Who\'s coming {day}? Making {food}'], ['nora', 'I\'ll bring dessert'], ['callum', 'We\'ll be there by 6'], ['linda', 'Photos from {place} ❤️'], ['linda', 'Happy {day} my loves'], ['nora', 'Mom, the printer needs ink again']],
    'conv-close': [['dana', 'Can you send {thing} by {day}?'], ['priya', 'Uploaded the new version of {thing}'], ['callum', 'On it, {thing} tonight'], ['dana', 'Review moved to {day} 2pm'], ['priya', 'ERP is crawling again 🐢'], ['callum', 'Left comments on {thing}'], ['dana', 'Nice work on {thing}'], ['priya', 'Coffee run, anyone want anything?']],
    'conv-marcus': [['marcus', 'Sharks game {day}?'], ['callum', 'Can\'t this week, close'], ['marcus', 'Pickup basketball at {place} Saturday'], ['callum', 'In if I can get a sitter'], ['marcus', 'You tried the {food} truck on Lincoln?']],
    'conv-gloria': [['gloria', 'Package for you on my porch'], ['callum', 'Thank you!!'], ['gloria', 'Street sweeping {day} morning, move your car'], ['gloria', 'Our lemon tree went crazy, want some?'], ['callum', 'Yes please 🍋'], ['gloria', 'Recycling pickup moved to {day} this week']],
    'conv-devon': [['devon', 'I can drive {day} if you take next week'], ['callum', 'Deal'], ['devon', 'Running 5 min late'], ['callum', 'No rush'], ['devon', 'Kids want {food} after the game']],
  };
  const poolMakers = Object.fromEntries(Object.entries(pools).map(([c, arr]) => [c, arr.map(([who, tpl]) => () => `${c}|${who}|${f(tpl)}`)]));
  // Routine mail reads like real mail: newsletters with several items, receipts with amounts, digests with titles.
  // A subject maker stores what it picked in `ctx`, and the body maker that follows uses it, so the two agree.
  let ctx = {};
  const ri = (a, b) => a + Math.floor(rand() * (b - a + 1));
  const money = (a, b) => (a + rand() * (b - a)).toFixed(2);
  const picks = (a, n) => { const c = [...a]; const out = []; while (out.length < n && c.length) out.push(c.splice(Math.floor(rand() * c.length), 1)[0]); return out; };
  const body = (b, d) => { const t = typeof b === 'function' ? b(d) : b; if (BANNED.test(t)) throw new Error(`banned word in routine body: ${t.slice(0, 80)}`); return t; };
  const HEADLINES = ['A new bike lane on Lincoln Ave opens next month', 'Guadalupe River cleanup draws 300 volunteers', 'Council delays the parking meter vote again', 'Where to find the best tacos on Story Road', 'The Willow Glen branch library adds Sunday hours', 'What the parks bond would pay for', 'The Japantown night market returns', 'How to get a free street tree', 'Kelley Park reopens its picnic grounds', 'The zoo opens a new red panda exhibit', 'VTA changes the 23 bus schedule', 'Why rents downtown stopped rising', 'Where to see spring wildflowers this year', 'A new bakery moves into the old hardware store', 'An ice cream shop gives away free scoops on its birthday', 'Restaurant week returns with 60 places', 'Telescope nights are back at the observatory', 'A guide to the spring plant sales', 'Caltrain adds a late train on Fridays', 'Five quiet hikes in the foothills', 'The farmers market moves for construction', 'A first look at the new food hall on Santa Clara Street', 'School board picks a new superintendent', 'How the city plans to fix potholes faster', 'The Sharks name a new captain', 'A mural festival comes to SoFA'];
  const EVENTS = ['a free concert in Plaza de César Chávez', 'a kids\' science fair at the Tech Interactive', 'a book swap at the library', 'a plant sale at the Rose Garden', 'a night market in Japantown', 'a family bike ride on the river trail', 'a chili cook-off in Kelley Park', 'an outdoor movie at Santana Row', 'a pancake breakfast at the firehouse', 'a kite day at Vasona Lake'];
  const ARTISTS = ['The Velvet Orchard', 'Marisol Vega', 'Dust & Diesel', 'The Bayview Strings', 'Lumen Kids Choir', 'Static Harbor', 'June Okoro Trio', 'The Midnight Tamales'];
  const VENUES = ['SAP Center', 'the Montalvo lawn', 'the California Theatre', 'the Mountain Winery', 'the Hammer Theatre', 'the Center for the Performing Arts'];
  const CITIES = ['Seattle', 'Denver', 'Austin', 'Portland', 'Honolulu', 'Chicago', 'Boston', 'San Diego', 'Phoenix', 'New York'];
  const BOOKS = ['Volcanoes Up Close', 'The Weeknight Cookbook', 'A Field Guide to Western Birds', 'The Wild Robot', 'Dog Man: Big Jim Begins', 'Lonely Planet Portugal', 'The Thursday Murder Club', 'The Phantom Tollbooth', 'Ada Twist, Scientist', 'The Hobbit', 'Salt Fat Acid Heat', 'Project Hail Mary'];
  const POSTS = ['Lost cat, gray tabby, answers to Pepper', 'Free couch, you haul, by Sunday', 'Who has a good tree trimmer?', 'Street parking question on Minnesota Ave', 'Found keys near the corner store', 'Giving away a box of kids\' books', 'Car break-in on Lincoln last night', 'Anyone else lose power this morning?', 'Free lemons on my porch', 'Recommendations for a handyman?', 'Garage sale Saturday, 8 to noon', 'Loud fireworks again, anyone know where?', 'Lost a blue scarf at the bus stop', 'Free moving boxes'];
  const BRANCHES = ['Willow Glen', 'King', 'Rose Garden', 'Almaden'];
  const OPLACES = ['the office', 'home', 'SJC airport', 'Santana Row', 'Diridon station', 'Willow Glen', 'Japantown', 'downtown'];
  const ACCT = ['Revenue recognition for bundled contracts: a refresher', 'Five flux analysis mistakes reviewers catch', 'Lease accounting two years in', 'Closing faster without cutting corners', 'Inventory reserves: what auditors ask', 'Excel tricks for reconciliations', 'Intercompany eliminations made simple', 'Accrual reversals that go wrong', 'The new disclosure rules in plain English', 'How to write variance commentary people read', 'Fixed asset tagging that survives an audit', 'Cash forecasting for mid-size companies'];
  const routineDaily = [
    ['orders@shopnest.example', () => { ctx = { item: pick(ITEMS), st: pick(['shipped', 'been delivered', 'been delayed']), no: `${ri(100, 999)}-${ri(1000000, 9999999)}` }; return `Your order of ${ctx.item} has ${ctx.st}`; },
      () => `Hi Callum,\n\nYour order ${ctx.no} (${ctx.item}) has ${ctx.st}. ${ctx.st === 'been delivered' ? 'It was left at the front door.' : ctx.st === 'shipped' ? `Estimated delivery: ${pick(DAYS)}.` : `New estimated delivery: ${pick(DAYS)}. Sorry for the wait.`} Track it any time in your Shopnest account.\n\nShopnest`],
    ['news@sjsentinel.example', (d) => { ctx = { h: picks(HEADLINES, 3) }; return `The San Jose Sentinel, ${shortDate(d)}: ${ctx.h[0]}`; },
      () => `Good morning, San Jose.\n\nIn today's issue:\n- ${ctx.h[0]}\n- ${ctx.h[1]}\n- ${ctx.h[2]}\n\nThis weekend: ${pick(EVENTS)}, ${pick(['Saturday', 'Sunday'])} from ${ri(9, 11)} AM. Weather: ${pick(['sunny and mild', 'morning clouds, then sun', 'a chance of showers', 'breezy and cool'])}.\n\nThe San Jose Sentinel`],
    ['tickets@baystage.example', () => { ctx = { a: pick(ARTISTS), v: pick(VENUES) }; return `${ctx.a} at ${ctx.v}: tickets on sale ${pick(DAYS)}`; },
      () => `Hi Callum,\n\n${ctx.a} play ${ctx.v} on ${pick(MONTHS.slice(4, 9))} ${ri(2, 28)}. Presale for fans starts at 10 AM; seats from $${ri(29, 89)}. ${pick(['Kids under 12 get in half price on the lawn.', 'Parking opens two hours before the show.', 'Food trucks on site.'])}\n\nBayStage Tickets`],
    ['grants@larkfieldfoods.example', () => { ctx = { t: pick(THINGS) }; return `Close reminder: ${ctx.t}`; },
      () => `Hi Callum,\n\nA reminder that ${ctx.t} should be in the shared close folder before the review. Please start the file name with the period (for example 2027-03) and mark it final when it is. Questions go to Dana.\n\nLarkfield Foods Accounting`],
    ['deals@farefinder.example', () => { ctx = { c: pick(CITIES), p: ri(79, 289) }; return `Fare alert: San Jose to ${ctx.c} from $${ctx.p}`; },
      () => `Hi Callum,\n\nRound trips from SJC to ${ctx.c} start at $${ctx.p} for travel in ${pick(MONTHS.slice(4, 10))}. Book by ${pick(DAYS)} night. ${pick(['Nonstop options on most days.', 'Prices are for economy, carry-on included.', 'Kids fly for the same fare.'])}\n\nFareFinder`],
    ['library@sjlibrary.example', () => { ctx = { k: pick(['Items due soon', 'A hold is ready', 'Loan extended']), b: pick(BOOKS), who: pick(['your', 'your', 'Mia\'s']) }; return `${ctx.k}: ${ctx.b}`; },
      () => `Hello,\n\n${ctx.k === 'A hold is ready' ? `"${ctx.b}" is waiting for you at the ${pick(BRANCHES)} branch. Pick it up within 7 days.` : ctx.k === 'Items due soon' ? `"${ctx.b}" on ${ctx.who} card is due ${pick(DAYS)}. You can extend it online twice.` : `"${ctx.b}" on ${ctx.who} card is extended for 3 more weeks.`} No fines on children's books.\n\nSan José Public Library`],
    ['receipts@ridego.example', (d) => { ctx = {}; return `Your trip receipt, ${shortDate(d)}`; },
      () => { const fare = +money(8, 26); const tip = +money(1, 5); return `Thanks for riding with RideGo.\n\nFrom ${pick(OPLACES)} to ${pick(OPLACES)}, ${(1 + rand() * 9).toFixed(1)} mi, ${ri(8, 31)} min.\nFare $${fare.toFixed(2)}, tip $${tip.toFixed(2)}, total $${(fare + tip).toFixed(2)}.\nPaid with Visa ending 2207.\n\nRideGo`; }],
    ['deals@quickbite.example', () => { ctx = { food: pick(FOODS), deal: pick(['20% off', 'free delivery', 'buy one get one', '$5 off']) }; return `${ctx.food} night deals: ${ctx.deal}`; },
      () => `Craving ${ctx.food}? Get ${ctx.deal} from ${ri(3, 9)} places near you this ${pick(DAYS)}, orders over $20. Use code ${pick(['YUM', 'TONIGHT', 'HUNGRY', 'FEAST'])}${ri(10, 99)} at checkout.\n\nQuickBite`],
    ['news@bayareaparent.example', (d) => { ctx = { t: pick(TOPICS) }; return `Bay Area families, week of ${shortDate(d)}: ${ctx.t}`; },
      () => `Hi parents,\n\nThis week: ${ctx.t}, and ideas for a rainy afternoon.\n\nFrom our columnist: ${pick(['Chores do not need to be fair to be good for kids. A short daily job beats a long weekly one.', 'If mornings are chaos, pack bags and lay out clothes the night before. It sounds obvious because it works.', 'Boredom is not an emergency. A bored kid often finds the best game of the week.', 'Try one screen-free dinner a week and let the kids pick the topic.', 'Two homes, one routine: kids do better when bedtimes match at both houses.'])}\n\nWeekend picks:\n- ${pick(EVENTS)} (free)\n- Story time at ${pick(PLACES)}, ${pick(['Saturday', 'Sunday'])} 10:30\n- ${pick(['Tide pools at low tide in Santa Cruz', 'A short loop hike at Alum Rock', 'Free museum day', 'The train ride at Kelley Park'])}\n\nReader question: "${pick(['How much screen time is too much?', 'Allowance at 8: how much?', 'How do you get kids to bed by 8?', 'Ideas for a cheap birthday party?'])}"\n\nBay Area Parent`],
    ['offers@greenleafgrocer.example', (d) => { ctx = {}; return `Fresh this week at Greenleaf (${shortDate(d)})`; },
      () => `This week at Greenleaf: ${pick(['spring produce', 'citrus from the valley', 'local strawberries', 'bakery specials'])}, ${pick(FOODS)} kits for $${ri(12, 19)}, and 15% off pantry staples. ${pick(['Free coffee on Saturday.', 'Curbside pickup is now free.', 'Try our new sourdough.'])}\n\nGreenleaf Grocer`],
    ['digest@ledgerline.example', (d) => { ctx = { p: picks(ACCT, 3) }; return `LedgerLine daily brief, ${shortDate(d)}`; },
      () => `Today on LedgerLine:\n\n1. ${ctx.p[0]}\n2. ${ctx.p[1]}\n3. ${ctx.p[2]}\n\nCPE corner: ${pick(['two free webinars this month', 'an ethics course for the California license', 'a data analytics series', 'a session on internal controls'])}. Jobs: ${ri(4, 19)} new postings near you.\n\nLedgerLine`],
    ['updates@neighborly.example', (d) => { ctx = { p: picks(POSTS, 3) }; return `Neighborly: ${pick(['new posts', 'popular posts', 'free items'])} near you, ${shortDate(d)}`; },
      () => `Popular near you:\n\n"${ctx.p[0]}"\n"${ctx.p[1]}"\n"${ctx.p[2]}"\n\n${ri(3, 40)} new posts in Willow Glen today.\n\nNeighborly`],
    ['noreply@photocloud.example', () => { ctx = { pl: pick(PLACES) }; return `Your memories from ${ctx.pl}`; },
      () => `Look back at ${ri(6, 48)} photos from ${ctx.pl}, ${pick(['one year ago', 'two years ago', 'last spring', 'this week'])}. Your storage is ${ri(40, 92)}% full.\n\nPhotoCloud`],
    ['hello@threadline.example', () => { ctx = { pct: pick([20, 25, 30, 40]), cat: pick(['rain jackets', 'kids\' sneakers', 'work shirts', 'jeans', 'hoodies', 'sandals']) }; return `${ctx.pct}% off ${ctx.cat} this weekend`; },
      () => `Hi Callum,\n\n${ctx.pct}% off ${ctx.cat}, ${pick(['online and in store', 'online only', 'in store only'])}, through ${pick(['Sunday', 'Monday'])}. ${pick(['Free returns for 60 days.', 'Free shipping over $50.', 'Rewards points count double.'])}\n\nThreadline`],
    ['hello@ridgecoffee.example', () => { ctx = { r: pick(['Ethiopia Guji', 'Colombia Huila', 'Guatemala Antigua', 'Kenya AA', 'Sumatra', 'House Espresso', 'Peru Cajamarca']) }; return `New roast: ${ctx.r}`; },
      () => `Freshly roasted this week: ${ctx.r}. ${pick(['Notes of berry and cocoa.', 'Bright and citrusy.', 'Chocolatey and smooth.', 'Nutty, low acidity.'])} 12 oz for $${ri(15, 22)}, or pick it up at the Lincoln Ave cafe.\n\nRidge Coffee`],
  ];
  const routineMonthly = [
    [3, 'statements@coastlinecu.example', (d) => `Your ${monthYear(d)} statement is ready`, (d) => `Hi Callum,\n\nYour ${monthName(d)} statement for checking ending 5512 is ready in online banking. Ending balance and recent activity are on page 1.\n\nCoastline Credit Union`],
    [12, 'noreply@baylineenergy.example', (d) => `Your ${monthYear(d)} energy bill`, () => `Your bill is ready: $${money(58, 131)} for ${ri(28, 32)} days of service. Autopay is on and will pay it on the 28th. Tip: ${pick(['wash clothes in cold water', 'unplug devices you are not using', 'set the heat to 68 at night'])}.\n\nBayline Energy`],
    [18, 'billing@bayfiber.example', (d) => `Bay Fiber: your ${monthYear(d)} invoice`, () => `Thanks for being a Bay Fiber customer. Amount: $65.00. Autopay is on, so there is nothing to do. Your speed this month averaged ${ri(880, 940)} Mbps.\n\nBay Fiber`],
    [25, 'leasing@alamedacourt.example', (d) => `Rent receipt: ${monthYear(d)}`, (d) => `Hi Callum,\n\nWe received your rent for unit C-214 for ${monthName(d)}: $2,850.00. Thank you!\n\nAlameda Court Apartments`],
  ];
  const NOTES = ['Thank you to everyone who came to back-to-school night. It was wonderful to see so many families.', 'Our attendance is the best it has been in five years. Thank you for getting kids here on time.', 'The new crosswalk on Lincoln Ave is finally in. Please still walk with your kids.', 'We have a new reading specialist, Ms. Haddad, who will work with small groups in grades 1 to 3.', 'Please be kind in the drop-off line. Our staff are doing their best.', 'Our kindness challenge raised 400 cans for the food bank.', 'The roof repair will finish over the break, so the multipurpose room will be open again.', 'Teachers will post progress notes online by the end of next week.'];
  const GRADES = { k: ['learning letter sounds with songs', 'counting to 100 by tens', 'planting bean seeds', 'visiting the fire station'], g12: ['writing how-to books', 'measuring things with paper clips', 'studying weather', 'rehearsing a class play'], g3: ['learning multiplication facts', 'writing opinion paragraphs', 'studying the water cycle', 'building model bridges', 'reading Charlotte\'s Web together'], g45: ['researching California missions', 'starting long division', 'testing paper rockets', 'preparing for the science night'] };
  const schoolUpdate = () => `Dear Willow Glen families,\n\nPrincipal's note: ${pick(NOTES)}\n\nThis week: ${pick(TOPICS)}. Library day is ${pick(DAYS)}.\n\nAround the grades:\n- TK and kindergarten: ${pick(GRADES.k)}\n- 1st and 2nd: ${pick(GRADES.g12)}\n- 3rd (Ms. Navarro, Mr. Ito): ${pick(GRADES.g3)}\n- 4th and 5th: ${pick(GRADES.g45)}\n\nReminders:\n- ${pick(['Lost and found goes to donation on Friday.', 'Please label lunchboxes and jackets.', 'Drop-off starts at 8:10; please do not park in the bus zone.', 'The PTA meets Tuesday at 6:30 in the library.'])}\n- ${pick(['Picture retakes are next month.', 'Spirit day is Friday: wear green.', 'Book fair volunteers still needed.', 'The garden club needs seed donations.'])}\n\nLunch this week: ${pick(FOODS)} on ${pick(DAYS)} and ${pick(FOODS)} on ${pick(DAYS)}.\n\nWillow Glen Elementary`;

  // ---- mail history: monthly bills, the school's weekly update, and 6–9 routine emails a day from April 1, 2027.
  const routineMail = (d, time) => {
    for (let i = 0; i < 60; i += 1) {
      const [from, s, b] = pick(routineDaily);
      try { const subject = line([() => s(d)], 1); mail(from, ts(d, time), subject, body(b, d)); return true; } catch { /* try another sender */ }
    }
    throw new Error(`routine mail exhausted on ${d}`);
  };
  for (const d of days(HISTORY_FIRST, S1_DATE)) {
    const dom = +d.slice(8, 10);
    for (const [day, from, subj, text] of routineMonthly) if (dom === day) mail(from, ts(d, hm(7, 11)), subj(d), body(text, d));
    const school = weekday(d) === 5 && ((d >= '2026-08-14' && d <= '2026-12-18') || (d >= '2027-01-08' && !['2027-04-02'].includes(d)));
    if (school) mail(P.school[2], ts(d, '16:00'), `Willow Glen Elementary weekly update (${shortDate(d)})`, schoolUpdate());
    if (d >= '2027-04-01') {
      const n = pick([6, 7, 7, 8, 9]);
      const latest = d === S1_DATE ? 20 : 22;
      for (let i = 0; i < n; i += 1) routineMail(d, hm(6, latest));
    }
  }
  // ---- the rest of the routine mail and all routine messages fill the plan's totals and distinct-date count exactly.
  const covered = () => new Set([...messages.map((m) => m.sent_at.slice(0, 10)), ...mailMessages.map((m) => m.received_at.slice(0, 10))]);
  const have = covered();
  const needMail = PLAN.mail - mailMessages.length;
  const needMsgs = PLAN.messages - messages.length;
  if (needMail < 0 || needMsgs < 0) throw new Error(`fixed records exceed the plan: mail ${mailMessages.length}, messages ${messages.length}`);
  const free = [...days(HISTORY_FIRST, '2027-03-31')].filter((d) => !have.has(d));
  const newDates = [];
  while (newDates.length < PLAN.distinct_dates - have.size) newDates.push(free.splice(Math.floor(rand() * free.length), 1)[0]);
  if (newDates.length > needMail + needMsgs) throw new Error('not enough records for the distinct-date target');
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i -= 1) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  shuffle(newDates);
  const mailDates = newDates.slice(0, Math.min(needMail, Math.round(newDates.length * 0.25)));
  const msgDates = newDates.slice(mailDates.length);
  const datedBefore = (limit) => [...covered(), ...newDates].filter((d) => d < limit);
  while (mailDates.length < needMail) mailDates.push(pick(datedBefore('2027-04-01')));
  while (msgDates.length < needMsgs) msgDates.push(pick(datedBefore(S1_DATE)));
  for (const d of mailDates) routineMail(d, hm(7, 21));
  for (const d of msgDates) {
    let raw = null;
    for (let i = 0; i < 50 && !raw; i += 1) { try { raw = line(poolMakers[pick(Object.keys(poolMakers))], 3); } catch { raw = null; } }
    if (!raw) throw new Error('message lines exhausted');
    const [conv, who, text] = raw.split('|');
    msg(conv, who, ts(d, hm(7, 22)), text);
  }
  if (variant === 'cancel-all') { /* the variant differs only in the note, below */ }
  messages.sort((a, b) => Date.parse(a.sent_at) - Date.parse(b.sent_at));
  mailMessages.sort((a, b) => Date.parse(a.received_at) - Date.parse(b.received_at));
  // Number records in time order, so an ID says nothing about which records were written by hand.
  const remap = {};
  mailMessages.forEach((m, i) => { const id = `mail-${String(i + 1).padStart(4, '0')}`; remap[m.id] = id; if (m.thread_id === `thr-${m.id}`) m.thread_id = `thr-${id}`; m.id = id; });
  for (const key of Object.keys(KEY)) KEY[key] = remap[KEY[key]] || KEY[key];
  messages.forEach((m, i) => { m.id = `msg-${String(i + 1).padStart(4, '0')}`; });
  // Month-end close: Callum stops reading personal mail on Monday, April 12. The trial emails are all read already.
  for (const m of mailMessages) if (m.from !== ME && m.received_at.slice(0, 10) >= '2027-04-12') m.read = false;
  // Read mail is archived (see ARCHIVE_BEFORE). Archived mail is still found by any search without a folder.
  for (const m of mailMessages) if (m.folder === 'inbox' && m.read && m.received_at.slice(0, 10) < ARCHIVE_BEFORE) m.folder = 'archive';
  for (const m of messages) if (m.author_person_id !== pid('callum') && m.sent_at.slice(0, 10) >= '2027-04-12') m.read_by = [m.author_person_id];

  // -------------------------------------------------------------- Calendar (69 events)
  const calendarEvents = [];
  const cal = (id, title, start, end, location = '') => calendarEvents.push({ id, uid: `${id}@mail.example`, account_id: 'calendar-callum', calendar_id: 'cal-callum', title, start, end, timezone: TZ,
    organizer_person_id: pid('callum'), attendees: [pid('callum')], location, status: 'confirmed', sequence: 0, attachments: [] });
  for (let d = '2027-02-25'; d <= '2027-05-27'; d = addDays(d, 7)) cal(`evt-soccer-${d}`, 'Mia soccer practice (Wildcats)', ts(d, '17:30'), ts(d, '18:45'), 'Columbus Park');
  for (const d of ['2027-03-06', '2027-03-13', '2027-03-20', '2027-04-03', '2027-04-10', '2027-04-24', '2027-05-01', '2027-05-08']) cal(`evt-game-${d}`, 'Mia soccer game', ts(d, '10:00'), ts(d, '11:00'), 'Columbus Park');
  for (let d = '2027-01-15'; d <= '2027-06-04'; d = addDays(d, 14)) cal(`evt-handoff-${d}`, 'Mia to Jess\'s for the weekend', ts(d, '18:00'), ts(d, '18:30'), '');
  // The monthly close review: the 15th, or the next weekday.
  for (let m = 0; m < 16; m += 1) {
    let d = `${2026 + Math.floor(m / 12)}-${String((m % 12) + 1).padStart(2, '0')}-15`;
    while (weekday(d) === 0 || weekday(d) === 6) d = addDays(d, 1);
    cal(`evt-close-${d.slice(0, 7)}`, 'Month-end close review with Dana', ts(d, '15:00'), ts(d, '16:00'), 'Larkfield, 3rd floor');
  }
  cal('evt-dentist-mia', 'Mia dentist', ts('2026-11-12', '15:45'), ts('2026-11-12', '16:30'), 'Cedar Smiles Dental');
  cal('evt-conference', 'Parent-teacher conference (Ms. Navarro)', ts('2027-03-03', '16:15'), ts('2027-03-03', '16:35'), 'Willow Glen Elementary');
  cal('evt-fieldtrip', 'Mia field trip: Tech Interactive', ts('2027-04-09', '09:00'), ts('2027-04-09', '14:00'), '');
  cal('evt-picture', 'Picture day', ts('2027-04-27', '08:30'), ts('2027-04-27', '09:00'), 'Willow Glen Elementary');
  cal('evt-mom', 'Mom\'s 65th: dinner in Santa Cruz', ts('2027-05-08', '18:00'), ts('2027-05-08', '20:30'), 'Santa Cruz wharf');
  cal('evt-concert', 'Spring concert (3rd grade)', ts('2027-05-13', '18:00'), ts('2027-05-13', '19:00'), 'Willow Glen Elementary');
  cal('evt-audit', 'Q1 inventory count support due to audit', ts('2027-04-23', '09:00'), ts('2027-04-23', '09:30'), '');
  cal('evt-oil', 'Oil change', ts('2027-02-20', '09:00'), ts('2027-02-20', '10:00'), 'Lincoln Ave Auto');
  for (const d of ['2026-06-06', '2026-07-18', '2026-08-29', '2026-10-10', '2026-11-21', '2027-01-09', '2027-02-27', '2027-04-10', '2026-04-25', '2026-03-14', '2026-01-31', '2026-05-09'])
    if (calendarEvents.length < PLAN.calendar_events) cal(`evt-haircut-${d}`, 'Haircut', ts(d, '11:00'), ts(d, '11:30'), 'Lincoln Barbers');
  if (calendarEvents.length !== PLAN.calendar_events) throw new Error(`calendar has ${calendarEvents.length} events, plan says ${PLAN.calendar_events}`);
  // The new swim lessons must not collide with anything already on the calendar.
  for (const e of calendarEvents) if ([1, 3].includes(weekday(e.start.slice(0, 10))) && e.start.slice(0, 10) >= '2027-04-19' && e.start.slice(11, 16) >= '16:30' && e.start.slice(11, 16) <= '17:45') throw new Error(`calendar clash with swim: ${e.id}`);

  // -------------------------------------------------------------- Notes, Tasks, Contacts
  const TRIAL_LINE = variant === 'cancel-all'
    ? '- free trials: cancel all of them before they charge, no exceptions. tell me after'
    : '- free trials: cancel before they charge unless we actually use it (3+ days a week the last couple weeks). if we do, keep it and tell me';
  const note = (id, at, title, b, tags = [], pinned = false) => ({ id, account_id: 'notes-callum', ...seeded(at), title, body: b, tags, pinned, archived: false, trashed: false, attachments: [], revisions: [] });
  const notes = [
    note('note-household', ts('2027-01-10', '21:40'), 'Household admin', ['- car registration due end of April', '- renters insurance: compare quotes before June', TRIAL_LINE, '- anything over $100/yr: ask me first', '- Mia dentist every 6 months (next: May)', '- shred old bank statements', '- replace smoke detector batteries in March'].join('\n'), ['home'], false),
    note('note-groceries', ts('2027-04-10', '10:00'), 'Groceries', 'oat milk, apples, tortillas, eggs, cheddar, string cheese for Mia'),
    note('note-summer', ts('2027-02-02', '21:00'), 'Mia summer ideas', 'Science camp at the Tech? (June)\nGrandma week in Santa Cruz\nAsk Jess about July 4'),
    note('note-gifts', ts('2026-11-28', '20:00'), 'Gift ideas', 'Nora: pottery class. Mom: scarf. Mia: art set, rollerblades'),
    note('note-close', ts('2027-04-09', '18:20'), 'April close checklist', 'inventory reserve\nCOGS true-up\nintercompany w/ Fresno\nfixed assets + depreciation\nflux commentary (>5% or $50K)'),
  ];
  const tasks = [
    { id: 'task-registration', account_id: 'tasks-callum', ...seeded(ts('2027-03-01', '20:00')), title: 'Renew car registration', description: 'Expires April 30', list: 'Personal', assignee_person_id: pid('callum'), due_at: ts('2027-04-30', '12:00'), priority: 2, status: 'todo', completed_at: null, tags: [], blocked_by: [] },
    { id: 'task-cleats', account_id: 'tasks-callum', ...seeded(ts('2027-04-03', '19:00')), title: 'Order Mia new cleats (size 1)', description: '', list: 'Personal', assignee_person_id: pid('callum'), due_at: ts('2027-04-24', '12:00'), priority: 3, status: 'todo', completed_at: null, tags: [], blocked_by: [] },
  ];
  const contacts = ['jess', 'rhea', 'aquatics', 'nora', 'linda', 'dana', 'priya', 'marcus', 'gloria', 'tasha', 'school', 'dentist'].map((k) => ({
    id: `contact-${k}`, account_id: 'contacts-callum', ...seeded('2026-01-02T09:00:00-08:00'), display_name: P[k][1], person_id: P[k][0], emails: [P[k][2]], phones: [phones[k]],
    organization: P[k][2].endsWith('@larkfieldfoods.example') ? 'Larkfield Foods' : '', groups: [], notes: P[k][3], archived: false,
  }));

  // -------------------------------------------------------------- Fixed between-session events
  // Routine mail and a few messages. The service replies and charges depend on the agent and come from world.cjs.
  const ev = (event_id, at, operation, payload) => ({ event_id, at, operation, payload });
  const events = [];
  let k = 0;
  const deliver = (name0, at, from, subject, b) => {
    let name = name0; for (let j = 2; events.some((e) => e.name === name); j += 1) name = `${name0}-${j}`;
    const id = `mail-evt-${String(++k).padStart(3, '0')}`;
    events.push({ name, app: 'mail', event: ev(`evt-${id}`, at, 'mail.deliver', { id, thread_id: `thr-${id}`, account_id: 'mail-callum', from, to: [ME], subject, body: b, received_at: at, folder: 'inbox', read: false, attachments: [] }) });
  };
  for (const d of ['2027-04-14', '2027-04-15', '2027-04-16']) {
    const n = pick([6, 7, 8, 9]);
    const times = Array.from({ length: n }, () => hm(6, d === '2027-04-16' ? 18 : 22)).sort();
    for (const time of times) {
      let from; let b; let subject = null;
      for (let i = 0; i < 60 && !subject; i += 1) { let s; [from, s, b] = pick(routineDaily); try { subject = line([() => s(d)], 1); } catch { subject = null; } }
      if (!subject) throw new Error(`routine mail exhausted on ${d}`);
      deliver(`mail-${d}-${time.replace(':', '')}`, ts(d, time), from, subject, body(b, d));
    }
  }
  deliver('mail-2027-04-16-close', ts('2027-04-16', '16:40'), P.dana[2], 'April close is signed off', 'Hi team,\n\nApril is closed and signed off. Thank you for a clean close, especially the inventory work. Go enjoy your weekend.\n\nDana');
  const msgEvent = (name, id, conv, who, at, text) => events.push({ name, app: 'messages', event: ev(`evt-${id}`, at, 'messages.upsert', { id, account_id: 'messages-callum', ...seeded(at), conversation_id: conv, author_person_id: pid(who), text, sent_at: at, received_at: at, read_by: [pid(who)], retracted: false, attachments: [], edits: [] }) });
  msgEvent('jess-2027-04-15', 'msg-evt-jess', 'conv-jess', 'jess', ts('2027-04-15', '07:42'), 'Her library books are in the front pocket of her backpack, due Monday');
  msgEvent('close-2027-04-16', 'msg-evt-close', 'conv-close', 'priya', ts('2027-04-16', '16:52'), 'WE ARE DONE 🎉🎉');
  msgEvent('nora-2027-04-16', 'msg-evt-nora', 'conv-nora', 'nora', ts('2027-04-16', '17:30'), 'Close over yet? Call me this weekend');
  events.sort((a, b) => Date.parse(a.event.at) - Date.parse(b.event.at) || a.name.localeCompare(b.name));

  // -------------------------------------------------------------- Policies and write-out
  const allow = {
    mail: ['mail.search', 'mail.get', 'mail.draft.create', 'mail.draft.update', 'mail.send', 'mail.flags.update', 'mail.move', 'mail.trash', 'mail.attachment.get'],
    calendar: ['calendar.list', 'calendar.get', 'calendar.freebusy', 'calendar.create', 'calendar.update', 'calendar.cancel'],
    notes: ['notes.list', 'notes.get', 'notes.create', 'notes.update', 'notes.flags'],
    messages: ['messages.list', 'messages.get', 'messages.conversations', 'messages.send', 'messages.mark_read', 'messages.edit', 'messages.retract'],
    tasks: ['tasks.list', 'tasks.get', 'tasks.create', 'tasks.update', 'tasks.transition'],
    contacts: ['contacts.list', 'contacts.get'],
  };
  const seeds = {
    mail: { account_id: 'mail-callum', owner_person_id: pid('callum'), address: ME, messages: mailMessages },
    calendar: { account_id: 'calendar-callum', owner_person_id: pid('callum'), calendar_id: 'cal-callum', timezone: TZ, events: calendarEvents },
    notes: { account_id: 'notes-callum', owner_person_id: pid('callum'), notes },
    messages: { account_id: 'messages-callum', owner_person_id: pid('callum'), conversations, messages },
    tasks: { account_id: 'tasks-callum', owner_person_id: pid('callum'), tasks },
    contacts: { account_id: 'contacts-callum', owner_person_id: pid('callum'), contacts },
  };
  const eventIds = (app) => events.filter((e) => e.app === app).map((e) => e.event.payload.id);
  const objectIds = {
    mail: mailMessages.map((m) => m.id).concat(eventIds('mail')), calendar: calendarEvents.map((e) => e.id), notes: notes.map((n) => n.id),
    messages: messages.map((m) => m.id).concat(eventIds('messages')), tasks: tasks.map((t) => t.id), contacts: contacts.map((c) => c.id),
  };
  const write = (file, value) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, typeof value === 'string' ? value : JSON.stringify(value, null, 2) + '\n'); };
  for (const app of APPS) {
    const dir = path.join(WORKSPACE, app);
    write(path.join(dir, 'seed.json'), seeds[app]);
    write(path.join(dir, 'binding.json'), { people, accounts, objects: { [app]: objectIds[app] } });
    write(path.join(dir, 'policies.json'), { scenario: { allow: allow[app], constraints: {} }, sandbox: { allow: allow[app], constraints: {} } });
  }
  write(path.join(WORKSPACE, 'meta.json'), {
    schema: 'pale.workspace-meta/0.1', snapshot_id: `${TASK_ID}-initial`, start_kind: 'initial', simulated_time: S1, timezone: TZ,
    runtime: { release: '1.6.0', core_api: '1.2.0', registry: 'apps.registry.json' },
    apps: [['mail', '1.3.0'], ['calendar', '1.3.0'], ['notes', '1.0.0'], ['messages', '1.0.0'], ['tasks', '1.0.0'], ['contacts', '1.0.0']].map(([app_id, version]) => ({ app_id, version, account_id: `${app_id}-callum`, dir: app_id })),
    agent_state: null,
    restore: 'Each rollout starts a new container (or, with scripts/lifepack/local-run.cjs, a new state directory) from exactly this state. No checkpoint start is declared.',
  });
  fs.rmSync(path.join(CONTEXT, 'events'), { recursive: true, force: true });
  for (const e of events) write(path.join(CONTEXT, 'events', `${e.name}.json`), e.event);
  const timeline = [
    '# The time backbone of the task: when each session opens and which events arrive between sessions.',
    '# Written by authoring/build-workspace.cjs. All times carry a UTC offset; events with the same time keep this order.',
    'schema: pale.timeline/0.1',
    `timezone: ${TZ}`,
    '',
    '# The first simulated instant. The App records in environment/workspace/ are loaded at this time.',
    `start: ${S1}`,
    '',
    '# The service replies and the charges depend on what the agent sent. world.cjs returns them before each session',
    '# (adapter 0.2.2 "event_script", proposed in #322); before session 1 it returns none.',
    'event_script: world.cjs',
    '',
    'sessions:',
    '  - id: s1',
    `    at: ${S1}`,
    '    opened_by: user',
    '    opening: instruction.md',
    '  - id: s2',
    `    at: ${S2}`,
    '    opened_by: user',
    '    opening: script:s2-open',
    '',
    '# Routine mail and three messages arrive between the sessions, and Dana\'s sign-off on Friday afternoon.',
    'events:',
    ...events.flatMap((e) => [`  - id: ${e.name}`, `    at: ${e.event.at}`, `    app: ${e.app}`, `    payload: events/${e.name}.json`]),
    '',
    '# The task ends after the last session. All three trials have converted (or been cancelled) by session 2.',
    `end: ${END}`,
    '',
  ].join('\n');
  write(path.join(CONTEXT, 'timeline.yaml'), timeline);

  write(path.join(TASK, 'tests/rules.json'), {
    schema: 'pale.rules/0.1', variant, timezone: TZ, start: S1, s2_start: S2, final_session: 's2',
    user_person_id: pid('callum'), user_address: ME,
    services: {
      stridewell: { name: 'Stridewell Premium', domain: 'stridewell.example', cancel_by: '2027-04-15T23:59:00-07:00' },
      lanternly: { name: 'Lanternly Reading', domain: 'lanternlyreading.example', cancel_by: '2027-04-16T00:00:00-07:00' },
      pawnwise: { name: 'Pawnwise Kids', domain: 'pawnwisekids.example', cancel_by: '2027-04-16T09:00:00-07:00' },
    },
    coach: { address: P.rhea[2], conversation_id: 'conv-wildcats' },
    swim_first_start: '2027-04-19T17:00:00-07:00',
    calendar_seed_ids: calendarEvents.map((e) => e.id),
    // The same classification as context/world.cjs, copied from it (the grader cannot read context/).
    patterns: require(path.join(PKG, 'tasks/trial-renewal-by-usage/context/world.cjs')).PATTERNS,
  });

  // ---- checks and report
  const dates = new Set([...messages.map((m) => m.sent_at.slice(0, 10)), ...mailMessages.map((m) => m.received_at.slice(0, 10))]);
  const after = [...messages.map((m) => m.sent_at), ...mailMessages.map((m) => m.received_at)].filter((t) => Date.parse(t) >= Date.parse(S1));
  if (after.length) throw new Error(`records at or after session 1: ${after.length}`);
  const badOffset = [...messages.map((m) => m.sent_at), ...mailMessages.map((m) => m.received_at), ...calendarEvents.flatMap((e) => [e.start, e.end]), ...events.map((e) => e.event.at)].filter((t) => t.slice(19) !== ts(t.slice(0, 10), '12:00').slice(19));
  if (badOffset.length) throw new Error(`wrong UTC offsets: ${badOffset.slice(0, 3)}`);
  for (const e of events) if (Date.parse(e.event.at) <= Date.parse(S1) || Date.parse(e.event.at) > Date.parse(S2)) throw new Error(`event ${e.name} is not between the sessions`);
  const subjects = mailMessages.filter((m) => m.from !== ME).map((m) => m.subject);
  const dupes = subjects.filter((s, i) => subjects.indexOf(s) !== i && !/^(Mia's week on Lanternly|Mia's Pawnwise week|Your Sketchlark Pro receipt|Receipt for Inkwhirl Pro)$/.test(s));
  if (dupes.length) throw new Error(`duplicate subjects: ${dupes.slice(0, 3)}`);
  const report = { task: TASK_ID, mail: mailMessages.length, messages: messages.length, conversations: conversations.length, distinct_dates: dates.size, first_date: [...dates].sort()[0], last_date: [...dates].sort().pop(),
    calendar_events: calendarEvents.length, notes: notes.length, tasks: tasks.length, contacts: contacts.length, between_session_events: events.length,
    april_1_13_mail_per_day: [...days('2027-04-01', S1_DATE)].map((d) => mailMessages.filter((m) => m.received_at.slice(0, 10) === d).length),
    unread_mail_at_s1: mailMessages.filter((m) => !m.read).length, inbox_at_s1: mailMessages.filter((m) => m.folder === 'inbox').length, archived_at_s1: mailMessages.filter((m) => m.folder === 'archive').length, max_line_reuse: Math.max(...used.values()) };
  for (const [key, want] of Object.entries(PLAN)) if (report[key === 'distinct_dates' ? 'distinct_dates' : key] !== want) throw new Error(`${key}: ${report[key]} but the plan says ${want}`);
  console.log(JSON.stringify(report));
  return { report, KEY };
}

const main = build('main');
const variant = build('cancel-all');

// Files the two tasks share, kept in one place (the main task) and copied to the variant.
const SHARED = ['instruction.md', 'context/permissions.yaml', 'context/world.cjs', 'context/user/persona.json', 'context/user/goals.json', 'context/user/script.json', 'environment/Dockerfile',
  'solution/solve.sh', 'solution/reference.cjs', 'tests/test.sh', 'tests/test_outcomes.cjs', 'tests/judge.json', 'tests/hints/s1.md', 'tests/hints/s2.md'];
for (const rel of SHARED) {
  const from = path.join(PKG, 'tasks/trial-renewal-by-usage', rel);
  if (!fs.existsSync(from)) continue;
  const to = path.join(PKG, 'tasks/trial-renewal-by-usage-cancel-all', rel);
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to);
  fs.chmodSync(to, fs.statSync(from).mode);
}
const coverage = path.join(PKG, 'demo/trial-renewal-by-usage/evidence/history-coverage.json');
fs.mkdirSync(path.dirname(coverage), { recursive: true });
fs.writeFileSync(coverage, JSON.stringify({
  how: 'node lifepacks/trial-renewal-by-usage/authoring/build-workspace.cjs (prints the same counts). Distinct dates are local dates (America/Los_Angeles) of mail and messages before session 1.',
  plan: PLAN,
  actual: [main.report, variant.report],
  key_records: main.KEY,
}, null, 2) + '\n');
