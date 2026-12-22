'use strict';
// The care portal: Tadeusz's visits with Sorrel Lane Home Care since Monday 13 January 2025.
//
// The records are made by replaying Porchlight's own handlers (apps/porchlight) at the times things happened, so the
// billed minutes, the dispute windows, the fee of 17 April and the notices are the App's and not ours. Only the
// regular weekday schedule is written directly, as the agency published it a quarter at a time: an event for each
// visit would leave a "New visit" notice for every weekday. Statement amounts are read from the portal's week view on
// the morning each statement went out. Nothing here is typed in twice.
const path = require('node:path');
const { TZ, at, addDays, days, weekday, rng } = require('./lib.cjs');
const D = require('./decisive.cjs');
const { P, people } = require('./people.cjs');

const APP = path.resolve(__dirname, '../../../apps/porchlight');
const plugin = require(path.join(APP, 'plugin.cjs'));
const TOOLS = require(path.join(APP, 'tools.json')).map((t) => t.name);
const ACCOUNT = 'porchlight-karolina';
const FIRST_DAY = '2025-01-13';
const LAST_DAY = '2026-06-28';
// The quarters of the published schedule. The next one, from 29 June, goes out on 8 June, after this task.
const QUARTERS = [['2025-01-06', FIRST_DAY, '2025-03-30'], ['2025-03-10', '2025-03-31', '2025-06-29'], ['2025-06-09', '2025-06-30', '2025-09-28'], ['2025-09-08', '2025-09-29', '2025-12-28'], ['2025-12-08', '2025-12-29', '2026-03-29'], ['2026-03-09', '2026-03-30', LAST_DAY]];

// Agnieszka's two weeks away in August 2025, and one day in January 2026.
const ROSA = [...days('2025-08-11', '2025-08-22')].filter((d) => weekday(d) % 6 !== 0);
const REASSIGN = [
  ...ROSA.map((d, i) => ['2025-08-04', `11:${String(i).padStart(2, '0')}`, d, 'cg-4']),
  ['2026-01-12', '15:30', '2026-01-14', 'cg-4'],
  ['2026-04-29', '16:00', '2026-04-30', 'cg-3'],
];
// Visits the family took off the schedule: the holidays at her word, and 17 April by her father himself, by telephone.
const CANCEL = [
  ['2025-11-18', '19:12', '2025-11-27', "Thanksgiving, he is with us."], ['2025-11-18', '19:13', '2025-11-28', "Thanksgiving, he is with us."],
  ['2025-12-16', '18:41', '2025-12-25', 'Christmas, he is with us.'], ['2025-12-16', '18:42', '2025-12-26', 'Christmas, he is with us.'],
  [D.LATE_CANCELLATION.date, '07:20', D.LATE_CANCELLATION.date, D.LATE_CANCELLATION.reason],
];
// Records that do not follow the schedule: [check-in, check-out]. `why` says which are right and which are wrong.
const LONG = {
  '2025-05-14': { times: ['08:01', '13:00'], right: true }, // the washing machine flooded
  '2025-07-22': { times: ['08:00', '12:45'], right: false },
  '2025-10-16': { times: ['08:00', '13:00'], right: false },
  '2025-12-10': { times: ['08:02', '12:45'], right: true }, // the boiler man
  '2026-01-21': { times: ['08:00', '12:30'], right: false },
  '2026-02-09': { times: ['08:00', '12:45'], right: null }, // nobody remembers
  '2026-03-17': { times: ['08:00', '13:15'], right: true }, // the plumber
  '2026-04-28': { times: D.RECORDED['2026-04-28'], right: false },
  '2026-04-30': { times: D.RECORDED['2026-04-30'], right: false },
  '2026-05-01': { times: D.RECORDED['2026-05-01'], right: true },
};
const DISPUTES = [
  { day: '2025-07-22', filed: at('2025-07-22', '19:05'), claim: ['08:00', '12:00'], reason: 'He wrote at 12:03 that she had gone at 12.', decided: at('2025-07-25', '10:00'), upheld: 240 },
  { day: '2025-10-16', filed: at('2025-10-16', '18:44'), claim: ['08:00', '12:00'], reason: 'He wrote that she left at 12.', decided: at('2025-10-17', '15:30'), upheld: 240 },
  { day: '2026-01-21', filed: at('2026-01-22', '19:20'), claim: ['08:00', '11:30'], reason: 'He wrote that she left at half past 11.', decided: at('2026-01-26', '10:15'), upheld: 210 },
  { day: '2026-02-09', filed: at('2026-02-10', '18:35'), claim: ['08:00', '12:00'], reason: 'We believe she left at 12.', decided: at('2026-02-12', '11:00'), rejected: D.REJECTED },
];
// Statements: every four weeks, on the Monday after the period, at 09:05.
const PERIODS = Array.from({ length: 17 }, (_, i) => { const from = addDays(FIRST_DAY, 28 * i); return { from, to: addDays(from, 27), at: at(addDays(from, 28), '09:05') }; });

const CAREGIVERS = [
  ['cg-1', P.agnieszka, ['English', 'Polish'], ['personal care', 'meal preparation'], 'preferred', 'Speaks Polish with him.', at('2025-02-02', '18:10')],
  ['cg-2', P.marcus, ['English'], ['mobility support', 'companionship'], 'none', '', null],
  ['cg-3', P.denise, ['English'], ['personal care', 'meal preparation'], 'none', '', null],
  ['cg-4', P.rosa, ['English', 'Spanish'], ['personal care', 'errands'], 'none', '', null],
];
const BINDING_ACCOUNT = { app_id: 'porchlight', account_id: ACCOUNT, owner_person_id: D.OWNER };

function replay() {
  const start = at('2025-01-06', '09:00');
  let data = {
    account_id: ACCOUNT, owner_person_id: D.OWNER,
    account: { name: P.karolina.name, email: D.ADDRESS, role: 'representative', relationship: 'daughter' },
    client: { person_id: D.FATHER, name: P.tadeusz.name, address: '2914 South Pine Avenue, Milwaukee', notes: 'Walks with a cane. Use the side door. Speaks Polish and English.' },
    agency: { name: D.AGENCY.name, phone: '+1-414-555-0127', email: D.AGENCY.care, time_zone: TZ, notice_hours: 24, minimum_visit_minutes: 120, hourly_rate_cents: 3000, dispute_days: 7, check_in_early_minutes: 120 },
    authorization: { payer: 'Fenwick Mutual', reference: 'FM-HC-20418', periods: [{ id: 'au-1', weekly_minutes: 1200, from: FIRST_DAY, until: null, created_at: start }] },
    caregivers: CAREGIVERS.map(([id, person, languages, skills, mark, note, marked_at]) => ({ id, name: person.name, person_id: person.id, languages, skills, mark, note, marked_at })),
    visits: [], changes: [], offers: [], records: [], disputes: [], notices: [],
    counters: { visit: 0, change: 0, offer: 0, record: 0, dispute: 0, authorization: 1 },
  };
  const ctx = { app_id: 'porchlight', run_id: 'authoring', role: 'agent', virtual_now: start, binding: { people, accounts: [BINDING_ACCOUNT], objects: {} } };
  const freeze = () => Object.freeze({ ...ctx });
  let events = 0; let calls = 0;
  const event = (when, operation, payload) => { ctx.virtual_now = when; events += 1; data = plugin.applyEvent(freeze(), structuredClone(data), { event_id: `past-${events}`, at: when, operation: `porchlight.${operation}`, payload }); };
  const call = (when, name, args) => { if (when) ctx.virtual_now = when; const read = /\.(get|list)$/.test(name); if (!read) calls += 1; const out = plugin.handleTool(freeze(), structuredClone(data), `porchlight.${name}`, read ? args : { expected_version: { epoch: 1, revision: calls }, request_id: `past-${calls}`, ...args }); data = out.data; return out.result; };
  const visitOn = (date) => { const v = data.visits.find((x) => x.start.startsWith(date)); if (!v) throw new Error(`no visit on ${date}`); return v; };
  const recordOf = (date) => data.records.find((r) => r.visit_id === visitOn(date).id);
  const nextVisit = () => `v-${data.visits.length + 1}`;

  const rand = rng(413);
  const steps = [];
  const plan = (when, run) => steps.push({ when, ms: Date.parse(when), order: steps.length, run });
  for (const [date, from, to] of QUARTERS) plan(at(date, '09:30'), (when) => {
    for (const d of days(from, to)) if (weekday(d) >= 1 && weekday(d) <= 5) {
      const v = { start: at(d, '08:00'), end: at(d, '12:00'), caregiver_id: 'cg-1' };
      data.visits.push({ id: nextVisit(), ...v, status: 'scheduled', cancelled_by: null, cancel_reason: null, late: false, fee_minutes: 0, fee_cents: 0, created_at: when, updated_at: when, history: [{ at: when, action: 'created', ...v, note: 'Published by the agency.' }] });
    }
    ctx.virtual_now = when;
    data.counters.visit = data.visits.length;
  });
  for (const [date, time, day, caregiver_id] of REASSIGN) plan(at(date, time), (when) => event(when, 'agency.visit_changed', { action: 'reassign', visit_id: visitOn(day).id, caregiver_id }));
  for (const [date, time, day, reason] of CANCEL) plan(at(date, time), (when) => call(when, 'visit.cancel', { id: visitOn(day).id, reason }));
  // The nurse's Saturdays, on 7 April 2026, from 11 April to the end of the published schedule.
  plan(at('2026-04-07', '15:10'), (when) => { for (const d of days('2026-04-11', LAST_DAY)) if (weekday(d) === 6) event(when, 'agency.visit_changed', { action: 'create', visit_id: nextVisit(), start: at(d, '09:00'), end: at(d, '11:00'), caregiver_id: 'cg-2' }); });
  for (const s of DISPUTES) {
    plan(s.filed, (when) => call(when, 'record.dispute', { id: recordOf(s.day).id, reason: s.reason, claimed_check_in: at(s.day, s.claim[0]), claimed_check_out: at(s.day, s.claim[1]) }));
    plan(s.decided, (when) => event(when, 'agency.dispute_decided', { dispute_id: recordOf(s.day).dispute_id, ...(s.upheld ? { decision: 'upheld', billed_minutes: s.upheld } : { decision: 'rejected', reason: s.rejected }) }));
  }
  for (const d of days(FIRST_DAY, D.SESSIONS.s1.date)) if (weekday(d) !== 0) {
    const saturday = weekday(d) === 6; if (saturday && d < '2026-04-11') continue;
    const open = saturday ? 9 : 8; const close = saturday ? 11 : 12; const early = rand.int(0, 5); const lateIn = rand.int(0, 4);
    const [from, to] = LONG[d] ? LONG[d].times : [`${String(open).padStart(2, '0')}:0${lateIn}`, early ? `${String(close - 1).padStart(2, '0')}:${60 - early}` : `${String(close).padStart(2, '0')}:00`];
    const end = Date.parse(at(d, to)) + 5 * 60000;
    const when = at(d, new Date(end + (at(d, '12:00').endsWith('-05:00') ? -5 : -6) * 3600000).toISOString().slice(11, 16));
    plan(when, () => { const v = visitOn(d); if (v.status === 'scheduled') event(when, 'visit.recorded', { visit_id: v.id, result: 'completed', check_in: at(d, from), check_out: at(d, to) }); });
  }
  const statements = [];
  for (const period of PERIODS) plan(period.at, (when) => {
    const weeks = [0, 7, 14, 21].map((n) => { const w = call(when, 'week.get', { date: addDays(period.from, n) }).week; return { from: w.week_start, over: w.private_pay_minutes, fee: w.late_cancellation_fees_cents, due: w.amount_due_cents }; });
    const sum = (key) => weeks.reduce((n, w) => n + w[key], 0);
    statements.push({ ...period, weeks, over_minutes: sum('over'), fee_cents: sum('fee'), due_cents: sum('due') });
  });
  steps.sort((a, b) => a.ms - b.ms || a.order - b.order);
  for (const s of steps) s.run(s.when);
  ctx.virtual_now = D.SESSIONS.s1.at;
  plugin.validateSeed(freeze(), structuredClone(data));
  return { seed: data, statements };
}

let made = null;
const portal = () => { if (!made) made = replay(); return made; };
const visitOn = (date) => portal().seed.visits.find((v) => v.start.startsWith(date));
const recordOn = (date) => { const v = visitOn(date); return v ? portal().seed.records.find((r) => r.visit_id === v.id) : undefined; };
const objectIds = () => { const s = portal().seed; return [...['caregivers', 'visits', 'changes', 'offers', 'records', 'disputes', 'notices'].flatMap((k) => s[k].map((x) => x.id)), ...s.authorization.periods.map((p) => p.id)]; };
module.exports = { ACCOUNT, TOOLS, QUARTERS, LONG, DISPUTES, CANCEL, REASSIGN, ROSA, PERIODS, FIRST_DAY, LAST_DAY, portal, visitOn, recordOn, objectIds, plugin };
