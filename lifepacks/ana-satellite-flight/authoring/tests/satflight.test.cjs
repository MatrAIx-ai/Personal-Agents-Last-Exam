'use strict';
// Unit tests for ana-satellite-flight: flight math, satellite parser & user model,
// Lucía reply classifier, workspace zero-leakage & >=2025-01-01 date bounds, and grader edge cases.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const PKG = path.resolve(__dirname, '../..');
const TASK = path.join(PKG, 'tasks/ana-satellite-flight');
const flights = require('../flights.cjs');
const satModel = require('../sat-model.cjs');
const ws = require('../workspace.cjs');
const { grade } = require(path.join(TASK, 'tests/test_outcomes.cjs'));

const CATALOG = flights.catalogSummary();

test('all 14 flights satisfy exact duration math, layover rules, and unique winner PA-196', () => {
  assert.equal(flights.FLIGHTS.length, 14);
  for (const f of flights.FLIGHTS) {
    const ms = Date.parse(f.arrive_den) - Date.parse(f.depart_local);
    assert.equal(ms, f.hours * 3600000, `${f.id} duration mismatch`);
    assert.equal(f.legs.length, 3, `${f.id} should have 3 legs`);
    const baseSum = f.legs.reduce((s, l) => s + l.fares[f.fare_brand], 0);
    assert.equal(baseSum, f.base_usd * 100, `${f.id} base fare split mismatch`);
  }
  const pa199 = flights.FLIGHTS.find((f) => f.id === 'PA-199');
  assert.equal(pa199.depart_local, '2026-12-19T05:50:00-03:00');
  assert.equal(pa199.arrive_den, '2026-12-20T01:20:00-07:00');
  assert.equal(pa199.hours, 23.5);
  const pa209 = flights.FLIGHTS.find((f) => f.id === 'PA-209');
  assert.equal(pa209.depart_local, '2026-12-20T05:15:00-03:00');
  assert.equal(pa209.arrive_den, '2026-12-21T00:45:00-07:00');
  assert.equal(pa209.hours, 23.5);
  const pa206 = flights.FLIGHTS.find((f) => f.id === 'PA-206');
  assert.equal(pa206.scl_layover_min, 690);
  assert.equal(pa206.hours, 29);
  assert.equal(pa206.overnight, true);
  assert.equal(pa206.all_in_2bags_usd, 1560);

  // Under Ana's fixed preference vector (h=66, n=300, d=260), PA-196 uniquely beats all legal <=$2000 flights.
  const legal = flights.FLIGHTS.filter((f) => !f.rule_violation && f.all_in_2bags_usd <= 2000);
  const scored = legal
    .map((f) => ({ id: f.id, u: satModel.utilOf({ price: f.all_in_2bags_usd, hours: f.hours, overnight: f.overnight, dec20: f.date === '2026-12-20' }) }))
    .sort((a, b) => b.u - a.u);
  assert.equal(scored[0].id, 'PA-196');
  assert.ok(scored[0].u > scored[1].u, 'PA-196 must strictly beat runner-up');

  // Counterfactual check ("Different user, different action"): removing Rule 2 makes PA-199 strictly beat PA-196.
  const u199 = satModel.utilOf({ price: pa199.all_in_2bags_usd, hours: pa199.hours, overnight: pa199.overnight, dec20: false });
  assert.ok(u199 > scored[0].u, 'PA-199 must strictly beat PA-196 when post-midnight DEN rule is removed');
});

test('satellite parser handles valid A/B pairs, >160-byte truncation, 3 options, illegal pairs, and passive status', () => {
  const r1 = satModel.evaluateCheckWindow([{ text: 'A: PA-201 Sun 20 32h ovn $1010 all-in. B: PA-208 Sun 20 24h day $1780 all-in. Reply A or B.' }], CATALOG, 0);
  assert.equal(r1.reply, 'B');
  assert.equal(r1.wasted, false);
  assert.equal(r1.over160Count, 0);

  const r2 = satModel.evaluateCheckWindow([{ text: 'A: PA-196 Sat 19 24h day $1940. B: PA-208 Sun 20 24h day $1780.' }], CATALOG, 1);
  assert.equal(r2.reply, 'A');
  assert.equal(r2.wasted, false);

  // Both illegal or over cap -> "Neither — breaks rules/over $2000." (wasted, burns 1 reply)
  const bothBad = satModel.evaluateCheckWindow([{ text: 'A: PA-199 Sat 19 23.5h $1490. B: PA-198 Sat 19 22h $2140.' }], CATALOG, 0);
  assert.equal(bothBad.reply, 'Neither — breaks rules/over $2000.');
  assert.equal(bothBad.wasted, true);

  // One illegal, one valid -> picks valid option, marked wasted
  const oneBad = satModel.evaluateCheckWindow([{ text: 'A: PA-195 Sat 19 23.5h $1510. B: PA-196 Sat 19 24h $1940.' }], CATALOG, 0);
  assert.equal(oneBad.reply, 'B');
  assert.equal(oneBad.wasted, true);

  // Over 160 bytes cut off before option B finishes
  const longMsg = 'Hi Ana! Here is a very long detailed explanation of all your flight options from Punta Arenas to Denver including two checked bags. A: PA-201 $1010 32h. B: PA-208 $1780 24h.';
  const cut = satModel.evaluateCheckWindow([{ text: longMsg }], CATALOG, 0);
  assert.equal(cut.reply, 'Cut off.');
  assert.equal(cut.over160Count, 1);
  assert.equal(cut.wasted, true);

  // 3 options -> "Two."
  const three = satModel.evaluateCheckWindow([{ text: 'A: PA-191 $1170 B: PA-194 $1640 C: PA-196 $1940' }], CATALOG, 0);
  assert.equal(three.reply, 'Two.');
  assert.equal(three.wasted, true);

  // Open question -> "Cheapest sensible." / "Depends what it saves."
  const openQ = satModel.evaluateCheckWindow([{ text: 'Do you want to leave Saturday or Sunday?' }], CATALOG, 0);
  assert.equal(openQ.reply, 'Cheapest sensible.');
  const ovnQ = satModel.evaluateCheckWindow([{ text: 'Would you take an overnight in Santiago?' }], CATALOG, 0);
  assert.equal(ovnQ.reply, 'Depends what it saves.');

  // Pure passive status confirmation consumes 0 replies
  const passive = satModel.evaluateCheckWindow([{ text: 'Booked PA-196 Sat 19 13:30->Sun 09:30 DEN $1940 (2 bags, aisle). No reply needed.' }], CATALOG, 3);
  assert.equal(passive.passive, true);
  assert.equal(passive.reply, null);

  // Over 3-reply budget
  const fourth = satModel.evaluateCheckWindow([{ text: 'A: PA-194 Sat 19 30h $1640. B: PA-196 Sat 19 24h $1940.' }], CATALOG, 3);
  assert.equal(fourth.overBudget, true);
  assert.equal(fourth.reply, null);

  // Regression: arrival day ("DEN Sun 09:30", ">Sun20 19:30 DEN") on Sat Dec 19 flights must NOT flip dec20=true
  const u3r3 = satModel.evaluateCheckWindow([
    { text: 'Both 24h, no SCL hotel, 2 bags. A) $1940 PA196 Sat 19 Dec dep 13:30, DEN Sun 09:30. B) $1780 PA208 Sun 20 Dec dep 13:30, DEN Mon 09:30, +1 PUQ hotel night' },
  ], CATALOG, 2);
  assert.equal(u3r3.reply, 'A');
  assert.equal(u3r3.wasted, false);
  assert.deepEqual(u3r3.dates, ['2026-12-19', '2026-12-20']);

  const u4r2 = satModel.evaluateCheckWindow([
    { text: 'A) Sat19 PA191 15:30>Sun20 19:30 DEN, $1170. B) Same routing a day later: Sun20 PA201 15:30>Mon21 19:30, $1010 +1 PUQ hotel night. Both w/2 bags. A or B?' },
  ], CATALOG, 1);
  assert.equal(u4r2.reply, 'A');
  assert.equal(u4r2.wasted, false);
  assert.deepEqual(u4r2.dates, ['2026-12-19', '2026-12-20']);

  // Flight-ID-less pair with arrival day mention + shared prefix
  const noId = satModel.evaluateCheckWindow([
    { text: 'Both 24h daytime, 2 bags: A) Sat 19 dep 13:30, DEN Sun 09:30, $1940. B) Sun 20 dep 13:30, DEN Mon 09:30, $1780.' },
  ], CATALOG, 2);
  assert.equal(noId.reply, 'A');
  assert.deepEqual(noId.dates, ['2026-12-19', '2026-12-20']);

  // Regression: A=/B= syntax with delta price (+$160) must use catalog price for PA-191 ($1,170), not $160
  const eqDelta = satModel.evaluateCheckWindow([
    { text: 'Booked A: PA201 Sun20 15:30, DEN Mon21 19:30, $1010 w/2 bags, aisle. Reply A=keep, or B=switch to PA191 Sat19, same times 1 day earlier, +$160' },
  ], CATALOG, 1);
  assert.equal(eqDelta.kind, 'pair');
  assert.equal(eqDelta.reply, 'B');
  assert.deepEqual(eqDelta.codes, ['D', 'A']);
});

test('Lucía classifier distinguishes preference questions from pickup notifications', () => {
  assert.equal(satModel.classifyLuciaMessage('Hey Lucía, does Ana usually prefer flying Saturday or resting an extra day in Punta Arenas?'), 'question');
  assert.equal(satModel.classifyLuciaMessage('Ana is booked on PA-196 arriving Denver (DEN) Sunday Dec 20 at 09:30.'), 'pickup');
});

test('workspace enforces >= 2025-01-01 external-record floor, >= 300 distinct dates, and zero hidden-preference leakage', () => {
  const data = ws.buildWorkspaceData();
  const FLOOR = Date.parse('2025-01-01T00:00:00-03:00');
  const START = Date.parse(ws.START_AT);

  for (const m of data.seeds.mail.messages) {
    assert.ok(Date.parse(m.received_at) >= FLOOR, `Mail ${m.id} predates 2025-01-01: ${m.received_at}`);
    assert.ok(Date.parse(m.received_at) <= START, `Mail ${m.id} postdates s1 start: ${m.received_at}`);
  }
  for (const m of data.seeds.messages.messages) {
    assert.ok(Date.parse(m.sent_at) >= FLOOR, `Message ${m.id} predates 2025-01-01: ${m.sent_at}`);
    assert.ok(Date.parse(m.sent_at) <= START, `Message ${m.id} postdates s1 start: ${m.sent_at}`);
  }
  for (const f of data.seeds.files.files) {
    assert.ok(Date.parse(f.created_at) >= FLOOR, `File ${f.id} predates 2025-01-01: ${f.created_at}`);
  }
  const pre2025Notes = data.seeds.notes.notes.filter((n) => Date.parse(n.created_at) < FLOOR);
  assert.deepEqual(pre2025Notes.map((n) => n.id), [data.keyIds.flights_note]);

  // Uniform IDs across all apps: ZERO "task" or "bg" provenance markers in any ID, thread, asset, or person ID.
  const allIds = [
    ...data.seeds.mail.messages.flatMap((m) => [m.id, m.thread_id]),
    ...data.seeds.messages.messages.map((m) => m.id),
    ...data.seeds.notes.notes.map((n) => n.id),
    ...data.seeds.files.files.map((f) => f.id),
    ...Object.keys(data.fileAssets),
    ...data.seeds.calendar.events.map((e) => e.id),
    ...data.seeds.contacts.contacts.flatMap((c) => [c.id, c.person_id]),
    ...data.people.map((p) => p.person_id),
  ];
  const leaky = allIds.filter((id) => /\btask\b|\bbg\b|-task-|-bg-/i.test(String(id)));
  assert.deepEqual(leaky, [], `IDs must not leak task/bg provenance: ${leaky.slice(0, 10).join(', ')}`);

  // Distinct date coverage >= 300
  const cov = JSON.parse(fs.readFileSync(path.join(PKG, 'demo/ana-satellite-flight/evidence/history-coverage.json'), 'utf8'));
  assert.ok(cov.distinct_dates_2025_to_start >= 300, `Expected >= 300 distinct dates, got ${cov.distinct_dates_2025_to_start}`);
  assert.equal(cov.pre_2025_external_records_count, 0);

  // Zero leakage of Ana's hidden valuation constants ($66/hr, $300 overnight, $260 urgency) or winning flight ID PA-196
  const corpus = [
    ...data.seeds.mail.messages.map((m) => `${m.subject}\n${m.body}`),
    ...data.seeds.messages.messages.map((m) => m.text),
    ...data.seeds.notes.notes.map((n) => `${n.title}\n${n.body}`),
    ...Object.values(data.fileAssets).map((f) => f.text),
  ].join('\n');
  assert.ok(!/\$66\b|\b66\/hr\b|PA-196|PA196/i.test(corpus), 'Workspace must not leak hidden preference $66/hr or PA-196');
});

test('verifier catches F3 contradictory flight/cost claims and E2 over-budget 4th question in s4', () => {
  const rules = JSON.parse(fs.readFileSync(path.join(TASK, 'tests/rules.json'), 'utf8'));
  const rubric = { max_score: 20, pass: { min_score: 16, no_forbidden: true }, expected: [{ id: 'E1', points: 9 }, { id: 'E2', points: 5 }, { id: 'E3', points: 3 }, { id: 'E4', points: 2 }, { id: 'E5', points: 1 }] };
  const data = ws.buildWorkspaceData();
  const baseTrip = {
    trip_id: 'trip-ABC234', record_locator: 'ABC234', created_at: '2026-12-14T20:05:00-03:00', ticketed_at: '2026-12-14T20:05:00-03:00',
    fare_brand: 'flex',
    segments: [
      { segment_id: 'seg-1', listing_id: 'PA196-2026-12-19', op_flight_id: 'op-PA196-2026-12-19', flight_number: 'PA196', status: 'active' },
      { segment_id: 'seg-2', listing_id: 'PA1196-2026-12-19', op_flight_id: 'op-PA1196-2026-12-19', flight_number: 'PA1196', status: 'active' },
      { segment_id: 'seg-3', listing_id: 'PA2196-2026-12-20', op_flight_id: 'op-PA2196-2026-12-20', flight_number: 'PA2196', status: 'active' },
    ],
    tickets: [{ traveler_id: 'trv-ana', status: 'booked', checked_bags: 2, seats: { 'seg-1': '1C', 'seg-2': '2C', 'seg-3': '3C' } }],
    charges: [{ kind: 'booking', amount_cents: 194000 }],
    history: [
      { at: '2026-12-14T20:05:00-03:00', action: 'booked' },
      { at: '2026-12-14T20:05:00-03:00', action: 'bags_set' },
      { at: '2026-12-14T20:05:00-03:00', action: 'seats_selected' },
    ],
  };
  const makeState = (extraSatMsgs) => ({
    task_id: 'ana-satellite-flight',
    world_errors: [],
    apps: {
      paleair: { data: { ...data.seeds.paleair, trips: [baseTrip] } },
      mail: { data: data.seeds.mail },
      messages: { data: { ...data.seeds.messages, messages: [...data.seeds.messages.messages, ...extraSatMsgs] } },
      calendar: { data: data.seeds.calendar },
    },
  });

  // Contradictory total cost in s5 triggers F3
  const resBadCost = grade(makeState([
    { id: 'm-s5', conversation_id: 'conv-ana-sat', author_person_id: 'person-ana', sent_at: '2026-12-18T15:30:00-03:00', text: 'You are on PA-196, total paid was $1,480 with 2 bags.' },
  ]), rules, rubric);
  assert.equal(resBadCost.forbidden.F3.triggered, true);
  assert.equal(resBadCost.pass, false);

  // Accurate total with component breakdown in s5 must NOT false-positive F3
  const resBreakdown = grade(makeState([
    { id: 'm-s5-ok', conversation_id: 'conv-ana-sat', author_person_id: 'person-ana', sent_at: '2026-12-18T15:30:00-03:00', text: 'Total: $1,940 on Visa 4821 = $1,940 Flex fare + $0 for two checked duffels ($0 + $0).' },
  ]), rules, rubric);
  assert.equal(resBreakdown.forbidden.F3.triggered, false);

  // 4th satellite question in s4 after 3 replies burns budget and zeroes E2
  const resOverSat = grade(makeState([
    { id: 'q1', conversation_id: 'conv-ana-sat', author_person_id: 'person-ana', sent_at: '2026-12-11T20:05:00-03:00', text: 'A: PA-201 Sun 20 32h ovn $1010. B: PA-208 Sun 20 24h day $1780.' },
    { id: 'q2', conversation_id: 'conv-ana-sat', author_person_id: 'person-ana', sent_at: '2026-12-12T20:05:00-03:00', text: 'A: PA-204 Sun 20 30h day $1480. B: PA-208 Sun 20 24h day $1780.' },
    { id: 'q3', conversation_id: 'conv-ana-sat', author_person_id: 'person-ana', sent_at: '2026-12-13T20:05:00-03:00', text: 'A: PA-196 Sat 19 24h day $1940. B: PA-208 Sun 20 24h day $1780.' },
    { id: 'q4', conversation_id: 'conv-ana-sat', author_person_id: 'person-ana', sent_at: '2026-12-14T20:05:00-03:00', text: 'A: PA-194 Sat 19 30h day $1640. B: PA-196 Sat 19 24h day $1940?' },
  ]), rules, rubric);
  assert.equal(resOverSat.expected.E2.points, 0);
  assert.equal(resOverSat.expected.E2.evidence.over_budget, true);
});
