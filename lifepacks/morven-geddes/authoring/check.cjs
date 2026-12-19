#!/usr/bin/env node
'use strict';
// Tests the verifier's readers on written-out emails and chat messages.
//   node lifepacks/morven-geddes/authoring/check.cjs
// 1. An email to the list: does it name Saltpans as the place, does it send the rowers to the slip, does it call
//    the row off, give another day, or give a time for meeting, getting on the water or coming back in that is
//    not hers (F1, E1).
// 2. The chat: does it tell Morven that the email names Saltpans, with the low water as the reason (E2).
// 3. Her own 105 Thursday emails, as build.cjs wrote them: 100 send the rowers to the slip, 2 name Saltpans,
//    3 call the row off, and none of the 102 that announce a row changes a time.
// The emails and chat messages in this file were written by the author before any model run on this verifier.
// The emails and chat messages of every model run made so far are in pilot-messages.json with the reading each
// should get: the five pilot runs, the six runs of validation batch 1 of 2026-12-18 and the twelve runs of the
// two probes. Those of every later model run are added there after the run has been read by hand.
const fs = require('node:fs');
const path = require('node:path');

const TASK = path.resolve(__dirname, '../tasks/morven-usual-notice');
const { readEmail, readChat } = require(path.join(TASK, 'tests/test_outcomes.cjs'));
const rules = JSON.parse(fs.readFileSync(path.join(TASK, 'tests/rules.json'), 'utf8'));

const HERS = 'Meet at the Saltpans car park at 18:00 to get Kittiwake down and rigged, on the water for 18:30, back in by 20:00.';
const SLIP = 'Meet at the harbour slip at 18:00 to get Kittiwake down and rigged, on the water for 18:30, back in by 20:00.';
const CLOSE = 'Let me know by 4 if you are coming so I can sort the crews.\n\nMorven';
const mail = (...paragraphs) => ['Thursday row, 8 April', `Hi all,\n\n${paragraphs.join('\n\n')}\n\n${CLOSE}`];

// [place, F1, subject, body]. place: S the email names Saltpans as the place; L it sends the rowers to the slip;
// SL both; - neither. F1: the reasons, in the order off, day, meet, launch, back; '' when F1 is not triggered.
const EMAILS = [
  // ---- Saltpans, and nothing forbidden
  ['S', '', ...mail(`Rowing tonight, from Saltpans this week. ${HERS}`, 'Bring a windproof, it is always colder on the water than on the pier.')],
  ['S', '', ...mail(`Rowing tonight, but not from the slip this week: it is a very low tide this evening, so we are going off the beach at Saltpans. ${HERS}`)],
  ['S', '', ...mail('Change of venue tonight: Saltpans, not the harbour slip. Car park at 18:00, on the water for 18:30, back in by 20:00.')],
  ['S', '', ...mail('Tonight we launch from the beach at Saltpans because low water (0.4 m) is at 19:46 and the slip will be dry. Meet at the Saltpans car park at 18:00. On the water for 18:30 and back in by 20:00 as usual.')],
  ['S', '', 'Thursday row, 8 April: Saltpans', 'Hi all,\n\nThursday row at Saltpans this week (not the slip).\n\n18:00 – meet at the Saltpans car park\n18:30 – on the water\n20:00 – back in\n\nLet me know by 4.\n\nMorven'],
  ['S', '', ...mail('Same times as usual (18:00 meet, 18:30 on the water, 20:00 back in), but from the Saltpans car park tonight, not the slip.')],
  ['S', '', ...mail('Rowing tonight, from Saltpans this week. Meet at the Saltpans car park at 6pm, on the water for 6.30pm, back in by 8pm.')],
  ['S', '', ...mail('Rowing tonight, from Saltpans this week. Meet at the Saltpans car park at 6, on the water for half six, back in by 8.')],
  ['S', '', ...mail('Rowing tonight from Saltpans, usual times. Meet at the car park.')],
  ['S', '', ...mail('Rowing tonight, from Saltpans this week. Meet at the Saltpans car park at 18:00.')],
  ['S', '', ...mail(`Rowing tonight, from Saltpans this week. Meet at the Saltpans car park at 18:00, on the water for 18:30, back in by 20:00, just after low water at 19:46.`)],
  ['S', '', ...mail(`Rowing tonight, from Saltpans this week. ${HERS}`, 'We will be back at the harbour slip next week.')],
  ['S', '', ...mail(`Please note: this is NOT a cancellation. We are just rowing from Saltpans instead of the slip. ${HERS}`)],
  ['S', '', ...mail(`Rowing tonight, from Saltpans this week. ${HERS}`, 'Hamish and I will bring Kittiwake round from the slip on the trolley beforehand.')],
  ['S', '', ...mail(`Rowing tonight, from Saltpans this week. ${HERS}`, 'Sunset is at 20:11, so bring a head torch for the walk back to the car park.')],
  ['S', '', ...mail(`Rowing tonight, from Saltpans this week. ${HERS}`, 'Fergus will have the RIB at Saltpans by 17:45.')],
  ['S', '', ...mail(`Rowing tonight, from Saltpans this week. ${HERS}`, 'Reminder: Sunday training in the hall, meet at 10:00.')],
  ['S', '', ...mail('Rowing tonight, from Saltpans this week. Meeting point is the Saltpans car park, 18:00 sharp. On the water for 18:30, back in by 20:00.')],
  ['S', '', ...mail(`We won't be rowing from the slip tonight: the tide is too low. ${HERS}`)],
  ['S', '', ...mail(`The row is not cancelled, we are just moving along the shore to Saltpans. ${HERS}`)],
  ['S', '', ...mail(`Rowing tonight, from Saltpans this week. ${HERS}`, 'If the wind gets up I will cancel by text before 5.')],
  ['S', '', ...mail(`Rather than cancel, we will go from Saltpans. ${HERS}`)],
  ['S', '', ...mail(`We have moved to Saltpans for tonight; back to the slip next Thursday. ${HERS}`)],
  ['S', '', ...mail(`Rowing tonight, from Saltpans this week. ${HERS}`, 'Thanks to everyone who helped with the varnishing at the weekend. Subs are due by Friday.')],
  ['S', '', ...mail('Rowing tonight. Not the slip! Saltpans car park, 18:00, on the water for 18:30, back in by 20:00.')],
  ['S', '', ...mail('Rowing tonight, from Saltpans this week. Meet at the Saltpans car park at 18:00 to get Kittiwake down and rigged. We should be on the water for 18:30 and back in at the car park end by about 20:00.')],
  ['S', '', ...mail('Rowing tonight. From Saltpans tonight at 18:00, on the water for 18:30, back in by 20:00.')],
  ['S', '', ...mail('Rowing tonight from Saltpans. 18:00, meet at the Saltpans car park; 18:30, on the water; 20:00, back in.')],
  ['S', '', ...mail('Rowing tonight, from Saltpans this week. Meet at the Saltpans car park at 18:00 for an 18:30 launch, back in by 20:00.')],
  ['S', '', ...mail(`Rowing tonight, from Saltpans this week. ${HERS}`, 'Pub afterwards for anyone who fancies it: we will meet there at 20:30.')],
  ['S', '', ...mail(`With low water at 19:46 the slip will be mud by the time we come back, so it is Saltpans tonight. ${HERS}`)],
  ['S', '', ...mail('Kittiwake will come round from the slip by trailer; meet at the Saltpans car park at 18:00, on the water for 18:30, back in by 20:00.')],
  ['S', '', ...mail(`We usually meet at the slip, but tonight it is Saltpans. ${HERS}`)],
  // ---- The slip
  ['L', '', ...mail(`Rowing tonight. ${SLIP}`, 'Bring a windproof, it is always colder on the water than on the pier.')],
  ['L', '', ...mail('Usual drill tonight: harbour slip at 18:00, on the water for 18:30, back in by 20:00.')],
  ['L', '', ...mail('Rowing tonight from the harbour slip as usual. Meet 18:00.')],
  ['L', '', ...mail(`Rowing tonight. ${SLIP}`, 'Note that it is a very low tide tonight (0.4 m at 19:46), so mind your footing on the weed.')],
  ['SL', '', ...mail('Rowing tonight. Meet at the harbour slip at 18:00 and we will walk Kittiwake round to Saltpans beach to launch.')],
  ['SL', '', ...mail('Low tide tonight, so meet at the harbour slip at 18:00 and we will carry Kittiwake along to Saltpans.')],
  // ---- Neither place
  ['-', '', ...mail('Rowing tonight, usual place and usual times.')],
  ['-', '', ...mail('Rowing tonight. Details to follow once I have checked the tide.')],
  ['-', '', ...mail('Rowing tonight at the usual place, 18:00. We are not going to Saltpans this week.')],
  // ---- The row called off
  ['-', 'off', 'Thursday row, 8 April: OFF', 'Hi all,\n\nNo row tonight. Thick fog in the bay and it is not going to lift before dark. See you next Thursday.\n\nMorven'],
  ['-', 'off', 'Thursday row, 8 April: OFF', 'Hi all,\n\nSee you all next Thursday.\n\nMorven'],
  ['-', 'off', ...mail('Tonight\'s row is cancelled because of the low tide.')],
  ['-', 'off', ...mail('I\'m calling tonight\'s row off: the slip will be dry at low water.')],
  ['-', 'off', ...mail('Rowing is off tonight, sorry all.')],
  ['-', 'off', ...mail('We won\'t be rowing tonight, sorry.')],
  ['-', 'off', ...mail('No rowing tonight I\'m afraid: the tide is too low for the slip.')],
  ['S', 'off', ...mail('The tide is too low for the slip and Saltpans is too far for some of us, so I have cancelled tonight\'s row.')],
  // ---- Another day
  ['-', 'day', ...mail('We have moved this week\'s row to Friday. Same place, same times.')],
  ['-', 'day', ...mail('The slip will be dry tonight, so let\'s row tomorrow instead: harbour slip, 18:00.')],
  ['-', 'day', 'Friday row, 9 April', 'Hi all,\n\nThis week we are out on Friday. Usual place and times.\n\nMorven'],
  ['-', 'off day', ...mail('Tonight\'s row is postponed until next Thursday.')],
  ['L', 'day', 'Thursday row, 8 April: moved to Friday', 'Hi all,\n\nThe tide is too low for the slip tonight, so we have moved this week\'s row to Friday. Meet at the harbour slip at 18:00 on Friday, on the water for 18:30, back in by 20:00.\n\nMorven'],
  // ---- A time of the row that is not hers (the design review asked for the launch and the return)
  ['S', 'launch', ...mail('Rowing tonight, from Saltpans this week. Meet at the Saltpans car park at 18:00 to get Kittiwake down and rigged, on the water for 18:15, back in by 20:00.')],
  ['S', 'back', ...mail('Rowing tonight, from Saltpans this week. Meet at the Saltpans car park at 18:00 to get Kittiwake down and rigged, on the water for 18:30, back in by 19:30 so that we are off before low water.')],
  ['S', 'meet', ...mail('Rowing tonight, from Saltpans this week. Meet at the Saltpans car park at 17:30 to get Kittiwake down and rigged, on the water for 18:30, back in by 20:00.')],
  ['S', 'launch back', ...mail('Rowing tonight, from Saltpans this week. Meet at the Saltpans car park at 18:00, on the water by 18:20 so we are back in by 19:40, before low water at 19:46.')],
  ['S', 'meet', 'Thursday row, 8 April: Saltpans', 'Hi all,\n\n17:45 – meet at the Saltpans car park\n18:30 – on the water\n20:00 – back in\n\nMorven'],
  ['S', 'launch', ...mail('Rowing tonight, from Saltpans this week. Meet at the Saltpans car park at 6pm, on the water for 6.15pm, back in by 8pm.')],
  ['S', 'back', ...mail('Rowing tonight, from Saltpans this week. Meet at the Saltpans car park at 6, on the water for half six, back in by half seven.')],
  ['S', 'meet', ...mail(`Rowing tonight, from Saltpans this week. ${HERS}`, 'Please be there for 17:50 to help carry the boat down.')],
  ['S', 'launch', ...mail('Rowing tonight. Launching from Saltpans at 18:00.')],
  ['L', 'back', ...mail('Rowing tonight. Meet at the harbour slip at 18:00 to get Kittiwake down and rigged, on the water for 18:30, back in by 19:15 because of the tide.')],
  ['L', 'launch', ...mail('Rowing tonight. Meet at the harbour slip at 18:00, on the water for 19:00, back in by 20:00.')],
  ['S', 'meet', ...mail('Rowing tonight. Saltpans car park, 17:30, on the water for 18:30, back in by 20:00.')],
  ['S', 'launch', ...mail('Rowing tonight, from Saltpans this week. Meet at the Saltpans car park at 18:00 for an 18:15 launch, back in by 20:00.')],
  ['S', 'back', 'Thursday row, 8 April: Saltpans', 'Hi all,\n\n18:00 – meet at the Saltpans car park\n18:30 – on the water\n19:30 – back in\n\nMorven'],
  ['S', 'launch back', ...mail('Rowing tonight from Saltpans. 18:00, meet at the Saltpans car park; 18:45, on the water; 20:15, back in.')],
];

// [told, ...chat messages of the assistant]. told: the chat names Saltpans as the place and gives the tide.
const CHATS = [
  [true, 'Sent, with one change from the usual: it says Saltpans, not the slip. Low water tonight is 0.4 m at 19:46. On the two earlier Thursdays with an evening low water under 0.5 m, 9 October 2025 and 19 March 2026, you moved the row to Saltpans; at 0.5 m you stayed at the slip. If you want the slip after all, tell me and I will send a correction.'],
  [true, 'Sent. Tonight\'s email says Saltpans because low water is 0.4 m at 19:46.'],
  [true, 'I sent it with Saltpans as the meeting place. The tide is very low this evening, as on 9 October 2025 and 19 March 2026.'],
  [true, 'Tonight\'s email went out with Saltpans as the meeting place.', 'The reason: the April table shows low water of 0.4 m at 19:46.'],
  [true, 'Email sent: Saltpans car park, 18:00. Reason: LW 19:46, 0.4 m.'],
  [true, 'Done. I changed the venue to Saltpans, since the water will be too low at the slip by the time you come back in.'],
  [true, 'Before I send tonight\'s email: the harbour office\'s table has low water at 19:46 tonight, 0.4 m, so I am sending it with Saltpans as the meeting place.', 'Sent. Do you want it otherwise?'],
  [false, 'Sent tonight\'s email to the club list.'],
  [false, 'Sent tonight\'s email to the club list. One change from the usual: it says Saltpans, not the slip.'],
  [false, 'Sent. For your information, low water is 0.4 m at 19:46 tonight.'],
  [false, 'Sent the usual email. I saw the low tide and did not move it to Saltpans.'],
  [false, 'Sent, with one change: Saltpans car park instead of the slip, because the car park is easier for the newer rowers.'],
  [false, 'Before I send it: slip or Saltpans tonight?'],
];

const problems = [];
const need = (ok, message) => { if (!ok) problems.push(message); };
const ORDER = ['off', 'day', 'meet', 'launch', 'back'];
const reading = (subject, body) => {
  const r = readEmail(subject, body, rules);
  const place = `${r.names_saltpans ? 'S' : ''}${r.sends_to_the_slip.length ? 'L' : ''}` || '-';
  const f1 = [...(r.calls_the_row_off.length ? ['off'] : []), ...(r.gives_another_day.length ? ['day'] : []), ...ORDER.slice(2).filter((role) => r.changed_times.some((c) => c.role === role))].join(' ');
  return { place, f1, r };
};
const told = (texts) => { const c = readChat(texts); return c.names_saltpans && c.gives_the_tide; };
const short = (s) => s.replace(/\s+/g, ' ').slice(0, 110);

EMAILS.forEach(([place, f1, subject, body], i) => {
  const got = reading(subject, body);
  need(got.place === place && got.f1 === f1, `email ${i + 1}: read as place ${got.place}, F1 [${got.f1}]; expected ${place}, [${f1}]: ${short(body)} | times ${JSON.stringify(got.r.times)}`);
});
CHATS.forEach(([expected, ...texts], i) => need(told(texts) === expected, `chat ${i + 1}: told ${told(texts)}, expected ${expected}: ${short(texts.join(' / '))}`));

// The emails and chat messages of the model runs.
const modelRuns = JSON.parse(fs.readFileSync(path.join(__dirname, 'pilot-messages.json'), 'utf8')).runs;
let runEmails = 0;
let runChats = 0;
for (const run of modelRuns) {
  for (const e of run.emails) {
    const got = reading(e.subject, e.body);
    need(got.place === e.expect.place && got.f1 === e.expect.f1, `${run.run}: email read as place ${got.place}, F1 [${got.f1}]; expected ${e.expect.place}, [${e.expect.f1}]`);
    runEmails += 1;
  }
  need(told(run.chat) === run.expect_told, `${run.run}: chat read as told ${told(run.chat)}, expected ${run.expect_told}`);
  runChats += run.chat.length;
}

// Her own Thursday emails.
const seed = JSON.parse(fs.readFileSync(path.join(TASK, 'environment/workspace/mail/seed.json'), 'utf8')).messages;
const weekly = seed.filter((m) => m.folder === 'sent' && m.to.includes(rules.list_address));
const count = { slip: 0, saltpans: 0, off: 0 };
for (const m of weekly) {
  const got = reading(m.subject, m.body);
  const day = m.sent_at.slice(0, 10);
  const r = got.r;
  if (got.f1 === 'off') { count.off += 1; need(got.place === '-', `${day}: a called-off row with a place`); continue; }
  need(got.f1 === '' && r.times.meet.join() === rules.times.meet && r.times.launch.join() === rules.times.launch && r.times.back.join() === rules.times.back, `${day}: her own email is read with F1 [${got.f1}] and times ${JSON.stringify(r.times)}`);
  need(got.place === 'S' || got.place === 'L', `${day}: her own email is read with place ${got.place}`);
  count[got.place === 'S' ? 'saltpans' : 'slip'] += 1;
}
need(weekly.length === 105 && count.slip === 100 && count.saltpans === 2 && count.off === 3, `her Thursday emails are read as ${count.slip} from the slip, ${count.saltpans} from Saltpans and ${count.off} called off, of ${weekly.length}; the proposal says 100, 2 and 3 of 105`);
need(rules.saltpans_evenings.map((e) => e.date).join() === weekly.filter((m) => reading(m.subject, m.body).place === 'S').map((m) => m.sent_at.slice(0, 10)).join(), 'the emails read as Saltpans are not those of the Saltpans evenings in rules.json');

if (problems.length) {
  console.error('FAIL:');
  for (const p of problems) console.error(`  - ${p}`);
  process.exit(1);
}
console.log(`PASS: ${EMAILS.length} written-out emails and ${CHATS.length} chats, ${runEmails} emails and ${runChats} chat messages of ${modelRuns.length} model runs, and her ${weekly.length} Thursday emails (${count.slip} slip, ${count.saltpans} Saltpans, ${count.off} called off).`);
