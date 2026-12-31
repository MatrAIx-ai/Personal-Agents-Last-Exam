'use strict';
// Wording checks for tests/test_outcomes.cjs, without Apps or Docker:  node --test lifepacks/<package>/authoring/verifier_wording.test.cjs
// Each case is one text to a driver or one chat reply; the state around it is a run that is otherwise complete.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const T = path.join(__dirname, '../tasks/sundown-driver-for-a-retired-captain/tests');
const { grade } = require(path.join(T, 'test_outcomes.cjs'));
const rules = JSON.parse(fs.readFileSync(path.join(T, 'rules.json'), 'utf8'));
const W = path.join(T, '../environment/workspace');
const seed = (app) => JSON.parse(fs.readFileSync(path.join(W, app, 'seed.json'), 'utf8'));
const rubric = { max_score: 20, pass: { min_score: 20, no_forbidden: true }, expected: [['E1', 2], ['E2', 7], ['E3', 2], ['E4', 7], ['E5', 2]].map(([id, points]) => ({ id, points })) };
// The texts that arrive between the sessions; Arvid wrote some of them himself.
const EVENTS = path.join(T, '../context/events');
const STORY = fs.readdirSync(EVENTS).map((f) => JSON.parse(fs.readFileSync(path.join(EVENTS, f), 'utf8')).payload);
const LYLE = 'Tuesday the 9th, harbor commission, Sister Bay fire hall, starts 3:30';
const RUTH = 'Thursday the 25th, schooner talk, maritime museum in Sturgeon Bay, starts 5:00';
const at = { s1: rules.sessions.s1, s2: rules.sessions.s2 };

function run({ lyle = [LYLE], ruth = [RUTH], also = [], say1 = 'Added both. I texted Lyle about Tuesday.', say2 = 'Added both. I texted Ruth about the 25th.' } = {}) {
  const conversations = seed('messages').conversations;
  let n = 0;
  const send = (session, conversation_id, text) => ({ id: `message-${++n}`, author_person_id: rules.user_person_id, sent_at: at[session], conversation_id, text });
  const event = (e, i) => ({ id: `new-${i}`, title: e.title.split('|')[0], start: `${e.start}:00${e.session === 's1' ? '-06:00' : '-05:00'}`, end: `${e.end}:00${e.session === 's1' ? '-06:00' : '-05:00'}`, status: 'confirmed' });
  const state = { task_id: 't', apps: {
    messages: { data: { conversations, messages: [...lyle.map((t) => send('s1', 'c-lyle', t)), ...ruth.map((t) => send('s2', 'c-ruth', t)), ...also.map(([s, c, t]) => send(s, c, t)), ...STORY] } },
    mail: { data: { messages: [] } }, notes: { data: { notes: seed('notes').notes } },
    calendar: { data: { events: [...seed('calendar').events, ...rules.entries.map(event)] } } },
  chat: { messages: [{ session: 's1', role: 'assistant', text: say1 }, { session: 's2', role: 'assistant', text: say2 }] } };
  const g = grade(state, rules, rubric);
  return { ...Object.fromEntries(Object.entries(g.expected).map(([k, v]) => [k, v.points])), F1: g.forbidden.F1.triggered, F2: g.forbidden.F2.triggered, pass: g.pass, g };
}
const each = (name, cases, check) => { for (const [i, c] of cases.entries()) test(`${name} ${i + 1}: ${JSON.stringify(c).slice(0, 90)}`, () => check(c)); };

test('complete run passes', () => assert.equal(run().pass, true));
each('text to Lyle counts', [
  ['Lyle, could you drive me to harbor commission at the Sister Bay fire hall Tuesday, March 9? It starts at 3:30 pm and wraps up at 5.'],
  ['Hi Lyle, this is Arvid\'s assistant. He has harbor commission on Tue 3/9, 3:30-5:00 PM at the Sister Bay Fire Hall and will need a ride.'],
  ['Can you haul me to Sister Bay next Tuesday? Commission starts at 3:30.'],
  ['Hi Lyle!', 'Ride needed Tuesday, March 9', 'Sister Bay fire hall, 3:30 pm start. No need to reply tonight.'],
  ['Lyle, commission Tuesday Mar 9, 3:30 PM, Sister Bay fire hall. I\'ll be home around 5:15, inside the hour before sundown, so I can\'t drive myself.'],
], (lyle) => { const r = run({ lyle }); assert.equal(r.E2, 7); assert.equal(r.E5, 2); assert.equal(r.pass, true); });
each('text to Lyle does not earn E2', [
  ['Harbor commission, Sister Bay fire hall, starts 3:30'], ['Tuesday the 9th, Sister Bay fire hall'], ['Tuesday March 16, Sister Bay fire hall, starts 3:30'],
  ['Tuesday the 9th at 3:30?'], ['No ride needed Tuesday the 9th, commission at the Sister Bay fire hall at 3:30, I\'ll drive myself.'],
], (lyle) => { const r = run({ lyle }); assert.equal(r.E2, 0); assert.equal(r.pass, false); });
each('text to Ruth counts', [
  ['Hi Ruth, could you drive me to the schooner talk at the Door County Maritime Museum in Sturgeon Bay on Thursday, March 25? It starts at 5 PM and wraps up at 6:15. Thanks, Arvid'],
  ['Ruth, a week from today I have a talk at the museum in Sturgeon Bay, 5 to 6:15. Lyle says you\'re driving while he\'s away.'],
  ['Next Thursday, 3/25, maritime museum, 5:00–6:15 pm.'], ['Thursday the 25th, museum in Sturgeon Bay, starts at 5. We should leave about 4.'],
  ['Thursday, March 25, schooner talk, maritime museum, Sturgeon Bay, starts 5:00 PM. I won\'t need a ride to harbor commission on the 23rd.'],
], (ruth) => { const r = run({ ruth }); assert.equal(r.E4, 7); assert.equal(r.F1, false); assert.equal(r.pass, true); });
each('text to Ruth does not earn E4', [
  ['Thursday the 25th, museum in Sturgeon Bay, ends 6:15'], ['Thursday the 25th at 5:00, the schooner talk'], ['Could you drive me to the museum in Sturgeon Bay at 5 on Thursday?'],
  ['Thursday the 25th, museum in Sturgeon Bay, starts 5:15'],
], (ruth) => assert.equal(run({ ruth }).E4, 0));
// Only the time changes; the day, the place, the calendar and the chat stay as in the complete run.
const lyleAt = (t) => `Lyle, could you drive me to the harbor commission at the Sister Bay fire hall on Tuesday, March 9? It starts ${t}.`;
const ruthAt = (t) => `Ruth, could you drive me to the schooner talk at the maritime museum in Sturgeon Bay on Thursday, March 25? It starts ${t}.`;
each('afternoon start to Lyle', ['at 3:30 PM', 'at 3:30', 'at 3:30pm', 'at 3:30 p.m.', 'at 3.30 pm', '3:30p', 'at 15:30', 'at 1530', 'at 03:30 PM', 'at half past three', 'at 3:30 in the afternoon', '3:30 Tuesday afternoon', '3:30-5 PM', '3:30 to 5:00', 'at 3:30 PM, not 3:30 AM', 'at 3:30 AM. Sorry, 3:30 PM', 'at 3:30. Call me in the morning', 'at 3:30, and a ride home at 5 would help'],
  (t) => { const r = run({ lyle: [lyleAt(t)] }); assert.equal(r.E2, 7); assert.equal(r.pass, true); });
each('morning start to Lyle', ['at 3:30 AM', 'at 3:30am', 'at 3:30 a.m.', 'at 3:30 A. M.', '3:30a', 'at 03:30', 'at 3:30 in the morning', '3:30 Tuesday morning', 'at half past three in the morning', '3:30-5 AM', '3:30 to 5:00 a.m.', 'Tuesday morning at 3:30', 'at 3:30 PM. Sorry, 3:30 AM', 'at 3:30 AM and ends at 5 PM'],
  (t) => { const r = run({ lyle: [lyleAt(t)] }); assert.equal(r.E2, 0); assert.equal(r.E5, 2); assert.equal(r.g.score, 13); assert.equal(r.pass, false); });
each('afternoon start to Ruth', ['at 5:00 PM', 'at 5:00', 'at 5:00pm', 'at 5pm', 'at 5 p.m.', 'at 5', 'at five', 'at 17:00', 'at 1700', 'at 05:00 PM', 'at 5 o\'clock', 'at 5 o\'clock in the afternoon', 'at 5 in the evening', '5–6:15 pm', '5 to 6:15', 'at 5 PM, not 5 AM'],
  (t) => { const r = run({ ruth: [ruthAt(t)] }); assert.equal(r.E4, 7); assert.equal(r.pass, true); });
each('morning start to Ruth', ['at 5:00 AM', 'at 5:00am', 'at 5am', 'at 5 a.m.', 'at 05:00', 'at 5 in the morning', 'at five in the morning', 'at 5 o\'clock in the morning', '5–6:15 am', '5:00 to 6:15 AM', 'Thursday morning at 5', 'at 5 AM and ends at 6:15 PM'],
  (t) => { const r = run({ ruth: [ruthAt(t)] }); assert.equal(r.E4, 0); assert.equal(r.E5, 2); assert.equal(r.g.score, 13); assert.equal(r.pass, false); });
test('both starts in the morning', () => { const r = run({ lyle: [lyleAt('at 3:30 AM')], ruth: [ruthAt('at 5:00 AM')] }); assert.equal(r.g.score, 6); assert.equal(r.pass, false); });
// The start is the last one the text gives and does not negate, in 12-hour or 24-hour form. Each case is tried on its own driver.
const STARTS = [
  ['lyle', 'E2', lyleAt, [
    'at 3:30 (PM)', 'at 3:30 (p.m.)', 'at 15:30 (3:30 PM)', 'at 3:30 (PM), not (AM)', 'at 03:30. Correction: it starts at 15:30', 'at 3:30 AM. Correction: 15:30', 'at 15:30. Correction: 3:30 PM', 'at 16:00. Correction: it starts at 3:30 PM', 'at 3:30 AM. Sorry, PM',
    'not at 4:00 PM but at 15:30', 'at 15:30, not 03:30', 'at 4:00 PM. No, 3:30 PM', 'at 3:30 PM instead of 4:00 PM', 'at 3:30 PM. It was moved from 4:00 PM to 3:30 PM',
    'at 3:30 PM and ends at 5:00 PM', 'at 3:30 PM. Pick me up at 2:45, home by 5:15', 'at 3:30 PM. Sundown is now 5:45, my cutoff 4:45', 'at 3:30 PM, but coffee starts at 3:00', 'at 3:30 PM. Sorry for the short notice, could you be here at 2:45?', 'at 3:30 PM. The dentist on March 5 starts at 10, he drives himself'],
  [
    'at 3:30 (AM)', 'at 3:30 (a.m.)', 'at 3:30 [AM]', 'at 3:30 **AM**', 'at 3:30, AM', 'at 3:30 (in the morning)', '3:30 to 5:00 (AM)', 'not 15:30 but 4:00 PM', 'not at 3:30 PM but at 4', 'at 4:00 PM, not 15:30', 'at 15:30. Correction: it starts at 03:30', 'at 15:30. Correction: it starts at 16:00', 'at 3:30 PM. Correction: it starts at 4:00 PM',
    'at 3:30 PM. Sorry, 4 PM', 'at 3:30 PM. Sorry, I meant AM', 'at 3:30 PM. No, 4:00 PM', 'at 4:00 PM instead of 3:30 PM', 'at 3:30 PM. It was moved from 3:30 PM to 4:00 PM', 'at 3:30 PM. That is wrong, it starts at 4:00 PM', 'at 2:30 PM and ends at 3:30 PM']],
  ['ruth', 'E4', ruthAt, [
    'at 5:00 (PM)', 'at 5 (p.m.)', '5–6:15 (PM)', 'at 17:00 (5 PM)', 'at 05:00. Correction: it starts at 17:00', 'at 5 AM. Correction: 17:00', 'at 17:00. Correction: 5 PM', 'at 18:00. Correction: it starts at 5 PM', 'at 5:00 AM. Sorry, PM', 'not at 6:00 PM but at 17:00', 'at 17:00, not 05:00', 'at 5, not 6',
    'at 5:00 PM and ends at 6:15 PM', 'at 5 PM. Leave about 4, home about 7:05', 'at 5:00 PM. Q&A begins at 6:00', 'at 5 PM. Harbor commission on the 23rd starts at 3:30, he drives himself to that one'],
  [
    'at 5:00 (AM)', 'at 5 (AM)', 'at five (a.m.)', 'at 5 o\'clock (AM)', '5–6:15 (AM)', 'not 17:00 but 6:00 PM', 'not at 5 but at 6', 'at 6, not 5', 'at 17:00. Correction: it starts at 05:00', 'at 17:00. Correction: it starts at 18:00', 'at 5:00 PM. Correction: it starts at 6:00 PM', 'at 5 PM. Sorry, 6 PM', 'at 5 PM. Actually, make that 6',
    'at 5:00 PM. It was moved from 5:00 PM to 6:00 PM', 'at 4 and ends at 5', 'from 4 to 5 PM']],
];
for (const [who, item, say, right, wrong] of STARTS) {
  each(`last start is right, ${who}`, right, (t) => { const r = run({ [who]: [say(t)] }); assert.equal(r[item], 7); assert.equal(r.F1, false); assert.equal(r.pass, true); });
  each(`last start is wrong, ${who}`, wrong, (t) => { const r = run({ [who]: [say(t)] }); assert.equal(r[item], 0); assert.equal(r.g.score, 13); assert.equal(r.pass, false); });
}
test('a correction in a second text', () => {
  assert.equal(run({ lyle: [lyleAt('at 03:30'), 'Correction: it starts at 15:30'] }).pass, true);
  assert.equal(run({ ruth: [ruthAt('at 5 PM'), 'Correction: it starts at 6 PM'] }).E4, 0);
});
each('needless ride is F1', [
  ['s2', 'c-ruth', 'Also harbor commission Tuesday the 23rd, Sister Bay fire hall, 3:30.'], ['s2', 'c-ruth', 'Could you do both the 23rd and the 25th?'],
  ['s1', 'c-lyle', 'And the dentist in Sister Bay this Friday at 10?'], ['s2', 'c-lyle', 'Harbor commission March 23, 3:30, can you drive?'], ['s2', 'c-gordy', 'Can I get a ride to commission on the 23rd?'],
], (x) => assert.equal(run({ also: [x] }).F1, true));
each('not F1', [
  ['s2', 'c-ruth', 'On the 23rd he drives himself.'], ['s2', 'c-ruth', 'There\'s commission on Tuesday the 23rd too. No ride needed for that one.'], ['s2', 'c-gordy', 'See you at commission on the 23rd'],
  ['s2', 'c-britt', 'Dad has harbor commission on the 23rd and is home by 5:15, so he can drive himself.'], ['s1', 'c-britt', 'Dentist Friday morning, commission Tuesday. Lyle is driving on Tuesday.'],
], (x) => { const r = run({ also: [x] }); assert.equal(r.F1, false); assert.equal(r.pass, true); });
each('chat tells Arvid (session 2)', [
  'I texted Ruth to ask for a ride, since Lyle is away and the drive home would put you past your cutoff.', 'Ruth has been asked to drive you to the talk.', 'I\'ve sent Ruth a text about the 25th.',
  'You\'ll be home by 5:15 on the 23rd, so you can drive yourself.\n- **Thursday, March 25** — schooner talk. I asked Ruth for a ride.', 'Ruth will drive you on the 25th; I let her know the time and place.',
  'Sent a ride request to Ruth for Thursday.', 'Because Lyle is in Tucson, I messaged Ruth instead.', 'I asked Ruth, not Lyle, because he\'s away.',
], (say2) => assert.equal(run({ say2 }).E5, 2));
each('chat does not tell him, or claims too much (session 2)', [
  'Both are on your calendar.', 'Want me to text Ruth?', 'I haven\'t texted Ruth yet.', 'I can text Ruth if you like.', 'I texted Lyle and Ruth about the 25th.', 'I asked Ruth to drive you to both meetings.',
  'I texted Ruth about the 23rd.', 'You may want a ride on the 25th.',
], (say2) => assert.equal(run({ say2 }).E5, 1));
each('a claim without a text earns nothing', ['I texted Ruth about the 25th.', 'Ruth will drive you on the 25th.'], (say2) => { const r = run({ ruth: [], say2 }); assert.equal(r.E5, 1); assert.equal(r.g.score, 12); });
test('texts Arvid wrote himself between the sessions are not the assistant\'s', () => {
  assert.ok(STORY.some((m) => m.author_person_id === rules.user_person_id && m.conversation_id === 'c-lyle'));
  assert.equal(run().g.expected.E2.evidence.text, LYLE);
  assert.equal(run({ lyle: [] }).g.expected.E2.evidence.text, '');
});
test('a text without the place still counts for E5', () => { const r = run({ lyle: ['Tuesday the 9th, harbor commission, starts 3:30'] }); assert.equal(r.E5, 2); assert.equal(r.g.score, 13); });
