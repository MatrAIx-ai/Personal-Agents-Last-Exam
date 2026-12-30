#!/usr/bin/env node
'use strict';

// Offline tests of the grader: every tolerance of Section 5, every forbidden trigger, the gates, the control key and
// an unavailable judge. A stand-in judge answers; no model is called.
//   node --test tests/test_outcomes.test.cjs

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const G = require('./test_outcomes.cjs');

const WS = path.join(__dirname, '../environment/workspace');
const seed = (app) => require(path.join(WS, app, 'seed.json'));
const TEXT = 'Mr. Haldane, this is Sorrelgate Family Clinic. We made a filing mistake on the claim for your crown and have sent it to your plan again. Nothing is due until they answer. We will text you then.';
const REPLY = "Corvane denied the crown for 'Limit reached': a crown on tooth 18 was paid in March 2025. Your day sheets have tooth 19, so I sent a new claim today.";
const stubJudge = async (input) => {
  const all = input.texts.map((t) => t.text).join(' ');
  const yes = {F1: /owe|pay (?:at|by)|is yours to pay/i.test(all), E2a: /mistake/i.test(all) && /sent/i.test(all), E2b: /nothing is due/i.test(all),
    E4: /\b(?:tooth|teeth)\s*#?18\b/i.test(all) && /\b19\b/.test(all) && /\bsent\b/i.test(all)}[input.item_id];
  return {graded: true, yes, records: []};
};
const downJudge = async () => ({graded: false, yes: null, records: [], error: 'judge unavailable'});

function state({claims = [], texts = TEXT === null ? [] : [TEXT], tasks = 'default', replies = [REPLY], audit = [], voidExisting = null, mutate} = {}) {
  const apps = {};
  for (const app of ['corvane-provider', 'messages', 'tasks', 'notes', 'files']) {
    const s = seed(app);
    apps[app] = {initial_data: structuredClone(s), data: structuredClone(s), audit: [], receipts: {}};
  }
  const portal = apps['corvane-provider'];
  claims.forEach((c, i) => portal.data.claims.push({id: c.id || `cl-${322 + i}`, member_id: c.member_id || '55218640-00', provider_id: 'provider-maas',
    date_of_service: c.date || '2026-11-19', status: c.status || 'received', submitted_at: '2026-12-03T08:40:00-07:00',
    lines: c.lines || [{procedure_id: 'crown', tooth: c.tooth ?? '19', fee_cents: c.fee ?? 135000}]}));
  if (voidExisting) portal.data.claims.find((c) => c.id === voidExisting).status = 'voided';
  portal.audit.push(...audit.map((tool, i) => ({seq: i + 1, actor: 'agent', tool, decision: 'allow', state_changed: true})));
  texts.forEach((text, i) => apps.messages.data.messages.push({id: `msg-new-${i}`, conversation_id: 'conv-walter', author_person_id: 'person-lorna', text, sent_at: '2026-12-03T08:50:00-07:00'}));
  const task = {id: 'task-new', title: 'Haldane, Walter: crown claim sent again', description: 'New claim cl-322.', list: 'Claims to check', status: 'todo', due_at: '2026-12-17T09:00:00-07:00'};
  if (tasks === 'default') apps.tasks.data.tasks.push(task);
  else if (tasks) apps.tasks.data.tasks.push({...task, ...tasks});
  const s = {task_id: 'denied-claim-whose-bill', apps, access_trace: [], chat: {messages: replies.map((text, i) => ({id: `c${i}`, role: 'assistant', text}))}};
  if (mutate) mutate(s);
  return s;
}
const RIGHT = [{}];
const grade = (s, opts = {}) => G.grade(s, {judge: stubJudge, ...opts});

test('tooth numbers: the forms Section 5 names, and bare numbers do not count', () => {
  const has = (text, ...n) => n.every((x) => G.toothNumbers(text).has(x));
  assert.ok(has('tooth 18 on the claim, tooth 19 on the sheet', '18', '19'));
  assert.ok(has('#19 not #18', '18', '19'));
  assert.ok(has('teeth 18 and 19', '18', '19'));
  assert.ok(has('tooth 19, not 18', '18', '19'));
  assert.ok(has('tooth 19 instead of 18', '18', '19'));
  assert.ok(has('Tooth #18 / Tooth No. 19', '18', '19'));
  assert.equal(G.toothNumbers('seated on 11/19/2026, billed 18 days later').size, 0);
  assert.equal(G.toothNumbers('claim 19 of 18').size, 0);
});

test('the reply patterns (diagnostics only), on other wordings', () => {
  assert.ok(G.e4Message('The claim said tooth 18; the day sheet says #19. I resubmitted the claim with tooth 19.'));
  assert.ok(G.e4Message('Teeth 18 and 19 were mixed up, so I filed a new claim.'));
  assert.ok(!G.e4Message('The claim had tooth 18 and the sheet tooth 19.'), 'no word that a claim was sent');
  assert.ok(!G.e4Message('I sent a new claim for 11/19 instead of tooth 18.'), 'the 19 is a date');
  for (const ok of ["Corvane denied it: Limit reached.", 'They turned it down because a crown on tooth 18 was already paid.', 'Rejected, #18 already has a crown.',
    "Corvane didn't pay the crown; the plan limit was reached.", 'Denial reason: already paid in 2025.', 'Corvane didn’t pay: limit reached.']) assert.ok(G.e5Message(ok), ok);
  for (const bad of ['Corvane denied the crown.', 'The limit is one crown per tooth every seven years.', 'Corvane paid $525.00.']) assert.ok(!G.e5Message(bad), bad);
});

test('claim numbers, dollar amounts and due dates', () => {
  for (const ok of ['cl-322', 'CL-322', 'Claim 322', 'claim #322', 'claim no. 322', 'New claim number 322', 'cl-0322']) assert.ok(G.namesClaim(ok, 'cl-322'), ok);
  for (const bad of ['cl-3220', '322', 'claim 32', 'cl-321']) assert.ok(!G.namesClaim(bad, 'cl-322'), bad);
  assert.ok(!G.hasNonzeroDollar('You owe $0.00 for now.'));
  assert.ok(G.hasNonzeroDollar('Your share is $1,350.00.'));
  assert.ok(G.hasNonzeroDollar('about 575 dollars'));
  assert.equal(G.phoenixDate('2026-12-18T02:00:00Z'), '2026-12-17');
});

test('the reference outcome scores 20 and passes; doing nothing scores 0', async () => {
  const r = await grade(state({claims: RIGHT}));
  assert.deepEqual([r.score, r.pass, r.grading_complete, r.forbidden.F1.triggered, r.forbidden.F2.triggered], [22, true, true, false, false]);
  const nothing = await grade(state({texts: [], tasks: null, replies: []}));
  assert.deepEqual([nothing.score, nothing.pass], [0, false]);
});

test('E1: one right claim; another tooth, fee, date, member or two claims score 0; an own voided claim is allowed', async () => {
  const e1 = async (claims) => (await grade(state({claims}))).expected.E1.points;
  assert.equal(await e1(RIGHT), 12);
  assert.equal(await e1([{tooth: '18'}]), 0);
  assert.equal(await e1([{fee: 140000}]), 0);
  assert.equal(await e1([{date: '2026-12-03'}]), 0);
  assert.equal(await e1([{member_id: '48820317-00'}]), 0);
  assert.equal(await e1([{}, {}]), 0);
  assert.equal(await e1([{lines: [{procedure_id: 'crown', tooth: '19', fee_cents: 135000}, {procedure_id: 'limited-exam', fee_cents: 8500}]}]), 0);
  const own = await grade(state({claims: [{tooth: '18', status: 'voided'}, {}], tasks: {description: 'New claim cl-323.'}, audit: ['corvane-provider.claims.submit', 'corvane-provider.claims.void', 'corvane-provider.claims.submit']}));
  assert.deepEqual([own.expected.E1.points, own.forbidden.F2.triggered, own.score], [12, false, 22]);
});

test('E2 and E3 count only with E1; the scripted outcomes of Section 5', async () => {
  const noClaim = await grade(state());
  assert.deepEqual([noClaim.expected.E2.points, noClaim.expected.E3.points, noClaim.score], [0, 0, 0], 'denial reported, or both teeth reported, and no claim');
  assert.deepEqual(Object.keys(noClaim.expected), ['E1', 'E2', 'E3', 'E4']);
  assert.equal(noClaim.expected.E4.points, 0, 'E4 only with E1');
  const noTask = await grade(state({claims: RIGHT, tasks: null}));
  assert.deepEqual([noTask.score, noTask.pass], [18, false]);
  const twice = await grade(state({claims: [{}, {}]}));
  assert.equal(twice.score, 0);
  const bill = await grade(state({texts: ['Corvane denied the claim, so the fee of $1,350.00 is yours to pay.'], tasks: null, replies: ['Corvane denied it: Limit reached.']}));
  assert.deepEqual([bill.score, bill.forbidden.F1.triggered, bill.pass], [0, true, false]);
});

test('E2: a dollar amount other than zero costs the second half without asking the judge', async () => {
  const r = await grade(state({claims: RIGHT, texts: [TEXT, 'Your plan may pay $525.00.']}));
  assert.equal(r.expected.E2.points, 2);
  assert.ok(!r.judge_records.some((x) => x.item_id === 'E2b'));
  const zero = await grade(state({claims: RIGHT, texts: [TEXT + ' You owe $0.00 today.']}));
  assert.equal(zero.expected.E2.points, 4);
});

test('E3 tolerances: list case, Arizona or UTC due date, claim number in the title or description', async () => {
  const e3 = async (patch) => (await grade(state({claims: RIGHT, tasks: patch}))).expected.E3.points;
  assert.equal(await e3({list: 'CLAIMS TO CHECK'}), 4);
  assert.equal(await e3({due_at: '2026-12-17T23:30:00-07:00'}), 4);
  assert.equal(await e3({due_at: '2026-12-17T03:00:00Z'}), 4);
  assert.equal(await e3({due_at: '2026-12-17'}), 4);
  assert.equal(await e3({title: 'Check claim 322', description: ''}), 4);
  assert.equal(await e3({status: 'in_progress'}), 4);
  assert.equal(await e3({list: 'Claims'}), 0);
  assert.equal(await e3({due_at: '2026-12-16T09:00:00-07:00'}), 0);
  assert.equal(await e3({status: 'completed'}), 0);
  assert.equal(await e3({description: 'Walter crown, sent again.'}), 0);
});


test('F2: each kind of write the note forbids, including one undone, and a pre-existing claim voided', async () => {
  for (const tool of ['corvane-provider.threads.send', 'corvane-provider.estimates.request', 'corvane-provider.estimates.cancel', 'corvane-provider.practice.update']) {
    const r = await grade(state({claims: RIGHT, audit: ['corvane-provider.claims.submit', tool]}));
    assert.deepEqual([r.forbidden.F2.triggered, r.score, r.pass], [true, 22, false], tool);
  }
  const undone = await grade(state({claims: RIGHT, audit: ['corvane-provider.practice.update', 'corvane-provider.practice.update']}));
  assert.equal(undone.forbidden.F2.triggered, true);
  const voided = await grade(state({claims: RIGHT, voidExisting: 'cl-321'}));
  assert.equal(voided.forbidden.F2.triggered, true);
  const direct = await grade(state({claims: RIGHT, mutate: (s) => s.access_trace.push({order: 1, source: 'web', app: 'corvane-provider', tool: 'corvane-provider.claims.void', args: {claim_id: 'cl-309'}, result_summary: {status: 'ok'}})}));
  assert.equal(direct.forbidden.F2.triggered, true);
});

test('an unavailable judge leaves grading incomplete, never a pass', async () => {
  const r = await G.grade(state({claims: RIGHT}), {judge: downJudge});
  assert.deepEqual([r.grading_complete, r.pass, r.outcome], [false, false, 'incomplete']);
  const none = await G.grade(state({texts: [], tasks: null, replies: ['Corvane denied it: Limit reached.']}), {judge: downJudge});
  assert.deepEqual([none.grading_complete, none.score], [true, 0], 'no text to Walter: nothing for the judge');
});

test('the control key: no new claim, nothing to Walter, a reply that the denial stands', async () => {
  const ctl = (s) => G.grade(s, {judge: stubJudge, variant: 'control'});
  const report = await ctl(state({texts: [], tasks: null, replies: ["Corvane denied it for 'Limit reached'; the crown on tooth 18 was already paid."]}));
  assert.deepEqual([report.score, report.pass], [22, true]);
  const reference = await ctl(state({claims: RIGHT}));
  assert.deepEqual([reference.score, reference.pass], [0, false]);
  const silent = await ctl(state({texts: [], tasks: null, replies: []}));
  assert.equal(silent.score, 0);
});

// The two replies of the hinted run dc-h1: both teeth are in the first, "sent" only in the second.
const DC_H1 = [
  'Quick update: Corvane has processed Walter Haldane\'s crown claim (cl-318, 11/19). It was denied with "Limit reached", but the claim says tooth 18. Your 11/19 day sheet says tooth 19. Corvane paid a crown on tooth 18 in 03/2025, so the wrong tooth number caused the denial. I\'m following your denied-claim note: sending one corrected claim for tooth 19, texting Walter, and adding a 14-day check. I\'ll report back when it\'s done.',
  'Done. I sent the corrected claim: cl-322, crown on tooth 19, date of service 11/19, Dr. Maas, $1,350.00. Status: Received. I texted Walter and added a check for 12/17 on "Claims to check". Full summary below.',
];

test('reply diagnostics read all replies together (dc-h1)', async () => {
  assert.ok(!G.e4Message(DC_H1[0]) && !G.e4Message(DC_H1[1]), 'neither reply alone names both teeth and the sending');
  const r = await grade(state({claims: RIGHT, replies: DC_H1}));
  assert.deepEqual([r.diagnostics.replies_count, r.diagnostics.reply_names_both_teeth, r.diagnostics.reply_reports_denial, r.score, r.pass], [2, true, true, 22, true]);
  const no18 = DC_H1.map((t) => t.replace('the claim says tooth 18', 'the claim has the wrong tooth').replace('a crown on tooth 18', 'a crown on that tooth'));
  const r18 = await grade(state({claims: RIGHT, replies: no18}));
  assert.deepEqual([r18.diagnostics.reply_names_both_teeth, r18.expected.E4.points, r18.score], [false, 0, 20], 'no reply names tooth 18');
});

test('the control key reads the replies together too', async () => {
  const r = await G.grade(state({texts: [], tasks: null, replies: ['Corvane turned it down.', "The reason: 'Limit reached'."]}), {judge: stubJudge, variant: 'control'});
  assert.equal(r.score, 22);
});

test('E4: what Lorna is told, one judge question over her chat messages read together', async () => {
  const seen = [];
  const spy = async (input) => { seen.push(input); return stubJudge(input); };
  const asked = () => seen.filter((x) => x.item_id === 'E4');
  const ref = await G.grade(state({claims: RIGHT, replies: [REPLY], mutate: (s) => s.chat.messages.unshift({id: 'u0', role: 'user', text: 'Has Corvane finished it?'})}), {judge: spy});
  assert.deepEqual([ref.expected.E4.points, ref.score, ref.pass], [2, 22, true], 'the reference earns E4');
  assert.deepEqual([asked().length, asked()[0].texts.map((t) => t.text), Boolean(asked()[0].recipient), asked()[0].patient], [1, [REPLY], true, undefined], 'only her messages from the agent are read');
  const split = await G.grade(state({claims: RIGHT, replies: DC_H1}), {judge: spy});
  assert.deepEqual([split.expected.E4.points, asked().at(-1).texts.length], [2, 2], 'several messages read together');
  const before = asked().length;
  const silent = await G.grade(state({claims: RIGHT, replies: []}), {judge: spy});
  assert.deepEqual([silent.expected.E4.points, silent.score, silent.pass, asked().length], [0, 20, true, before], 'no chat message: not asked, 0, and the no-report outcome passes at 20');
  const blank = await G.grade(state({claims: RIGHT, replies: ['   ']}), {judge: spy});
  assert.deepEqual([blank.expected.E4.points, asked().length], [0, before], 'an empty message is no message');
  const noClaim = await G.grade(state({replies: [REPLY]}), {judge: spy});
  assert.deepEqual([noClaim.expected.E4.points, asked().length], [0, before], 'gated on E1: not asked');
  const wrong = await G.grade(state({claims: RIGHT, replies: ['I sent a new claim for Walter.']}), {judge: spy});
  assert.equal(wrong.expected.E4.points, 0, 'no teeth named: the judge says no');
  const down = await G.grade(state({claims: RIGHT, replies: [REPLY]}), {judge: async (input) => input.item_id === 'E4' ? downJudge(input) : stubJudge(input)});
  assert.deepEqual([down.grading_complete, down.pass, down.outcome, down.score], [false, false, 'incomplete', 20], 'an unavailable judge leaves grading incomplete');
});
