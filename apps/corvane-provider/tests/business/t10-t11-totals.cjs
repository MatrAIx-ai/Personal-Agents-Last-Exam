'use strict';
// T10-T11 [W3]: deductible and maximums left, summed from the paid lines; service.posted.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {fixture, PAGES} = require('../harness.cjs');

const seed = () => JSON.parse(fs.readFileSync(path.resolve(__dirname, '..', '..', PAGES.seed), 'utf8'));
const start = (data = seed()) => fixture({seed: data, now: PAGES.now, profile: 'scenario'});
function ok(result) {
  assert.equal(result.status, 'ok', JSON.stringify(result));
  const {status, app_id, version, ...rest} = result;
  return rest;
}
let serial = 0;
/** service.posted at the next minute from the seed's clock. */
const posted = payload => ({event_id: 'ev-t11-' + serial, at: '2026-11-18T10:' + String(serial++).padStart(2, '0') + ':00-07:00',
  operation: 'service.posted', payload: {tooth: null, ...payload}});

test('T10 the deductible left in each network when the family deductible is met in one network and not in the other', () => {
  const data = seed();
  const paid = (id, memberId, date, tooth) => ({id, member_id: memberId, date, procedure_id: 'filling', tooth,
    allowed_cents: 14000, deductible_cents: 5000, paid_cents: 7200});
  const left = run => ['m-0413', 'm-0410'].map(memberId => {
    const figures = ok(run.call('totals.get', {member_id: memberId})).figures;
    return [figures.deductible_paid_member_cents, figures.deductible_paid_family_cents, ...figures.views.map(v => v.deductible_remaining_cents)];
  });
  assert.deepEqual(left(start()), [[0, 5000, 5000, 7500, 10000], [5000, 5000, 0, 2500, 5000]],
    'Select, Broad, out of network: individual deductibles 50, 75 and 100 dollars');
  data.services.push(paid('sv-2101', 'm-0411', '2026-05-05', '14'), paid('sv-2102', 'm-0412', '2026-06-06', '19'));
  const run = start(data);
  assert.deepEqual(left(run), [[0, 15000, 0, 7500, 10000], [5000, 15000, 0, 2500, 5000]],
    'the family has paid 150 dollars: the Select family deductible is met, Broad (225) and out of network (300) are not');
  const views = ok(run.call('totals.get', {member_id: 'm-0413'})).figures.views;
  assert.deepEqual(views.map(v => [v.network.id, v.deductible_individual_cents, v.deductible_family_cents]),
    [['corvane-select', 5000, 15000], ['corvane-broad', 7500, 22500], ['out-of-network', 10000, 30000]]);
  assert.equal(ok(run.call('totals.get', {member_id: 'm-0413', benefit_year: 2025})).figures.deductible_paid_family_cents, 0,
    'another benefit year starts again');
});

/** The dates of one benefit year of a plan, from its start month alone. */
function benefitYear(plan, year) {
  const month = String(plan.benefit_year_start_month).padStart(2, '0');
  return {start: year + '-' + month + '-01', next: (year + 1) + '-' + month + '-01'};
}

/** totals.get for every member and benefit year it was covered in, against sums of history.list rows. */
function checkSums(run) {
  const data = run.data;
  const orthodontic = new Set(data.procedures.filter(p => p.orthodontic).map(p => p.id));
  const rows = memberId => ok(run.call('history.list', {member_id: memberId})).lines;
  const sum = (lines, key) => lines.reduce((total, line) => total + line[key], 0);
  const left = cents => Math.max(0, cents);
  let checked = 0;
  for (const member of data.members) {
    const plan = data.plans.find(p => p.id === member.plan_id);
    for (const year of [2025, 2026]) {
      const {start: first, next} = benefitYear(plan, year);
      const date = member.effective_on > first ? member.effective_on : first;
      if (date >= next || (member.terminated_on && date > member.terminated_on)) continue;
      const inYear = line => line.date >= first && line.date < next;
      const mine = rows(member.id);
      const family = data.members.filter(m => m.subscriber_id === member.subscriber_id).flatMap(m => rows(m.id));
      const used = {
        annual_max_used_cents: sum(mine.filter(l => inYear(l) && !orthodontic.has(l.procedure.id)), 'paid_cents'),
        deductible_paid_member_cents: sum(mine.filter(inYear), 'deductible_cents'),
        deductible_paid_family_cents: sum(family.filter(inYear), 'deductible_cents'),
        ortho_lifetime_paid_cents: sum(mine.filter(l => orthodontic.has(l.procedure.id)), 'paid_cents')
      };
      const result = ok(run.call('totals.get', {member_id: member.id, date, benefit_year: year}));
      const {views, ...figures} = result.figures;
      assert.deepEqual(figures, used, member.id + ' ' + year);
      const version = plan.versions.filter(v => v.effective_from <= date).sort((a, b) => (a.effective_from < b.effective_from ? -1 : 1)).at(-1);
      assert.deepEqual(views, [...plan.network_ids, 'out-of-network'].map(viewId => {
        const view = version.views[viewId];
        return {
          network: views.find(v => v.network.id === viewId).network,
          annual_max_cents: view.annual_max_cents,
          annual_max_remaining_cents: left(view.annual_max_cents - used.annual_max_used_cents),
          deductible_individual_cents: view.deductible_individual_cents,
          deductible_family_cents: view.deductible_family_cents,
          deductible_remaining_cents: left(Math.min(view.deductible_individual_cents - used.deductible_paid_member_cents,
            view.deductible_family_cents - used.deductible_paid_family_cents)),
          ortho_lifetime_max_cents: view.ortho ? view.ortho.lifetime_max_cents : null,
          ortho_remaining_cents: view.ortho ? left(view.ortho.lifetime_max_cents - used.ortho_lifetime_paid_cents) : null
        };
      }), member.id + ' ' + year + ' views');
      checked++;
    }
  }
  return checked;
}

test('T11 totals are the sums of the paid lines; orthodontics, January 1 and service.posted', () => {
  const run = start();
  assert.equal(checkSums(run), 15, 'every member in every benefit year of 2025 and 2026 it was covered in');
  const totals = (memberId, year) => ok(run.call('totals.get', {member_id: memberId, ...(year ? {benefit_year: year} : {})})).figures;
  const lookup = (memberId, procedureId) => ok(run.call('procedures.lookup', {member_id: memberId, lines: [{procedure_id: procedureId}]})).lines[0];

  // A service paid to another office: history, the lookup's last date and limit, and the totals follow.
  assert.deepEqual([lookup('m-0410', 'periodic-exam').last_paid_date, lookup('m-0410', 'periodic-exam').payable], ['2026-08-12', true]);
  const before = totals('m-0410');
  assert.equal(run.event(posted({member_id: 'm-0410', date: '2026-11-10', procedure_id: 'periodic-exam', allowed_cents: 5500, paid_cents: 5500}))
    .status, 'committed');
  assert.deepEqual(run.data.services.at(-1), {id: 'sv-2017', member_id: 'm-0410', date: '2026-11-10', procedure_id: 'periodic-exam',
    allowed_cents: 5500, paid_cents: 5500, deductible_cents: 0}, 'the next ID; deductible 0 when not given; no tooth');
  assert.deepEqual(ok(run.call('history.list', {member_id: 'm-0410'})).lines[0], {date: '2026-11-10',
    procedure: {id: 'periodic-exam', name: 'Periodic exam'}, tooth: null, allowed_cents: 5500, deductible_cents: 0, paid_cents: 5500});
  const exam = lookup('m-0410', 'periodic-exam');
  assert.deepEqual([exam.last_paid_date, exam.payable, exam.not_payable_reason, exam.next_payable_date],
    ['2026-11-10', false, 'Limit reached', '2027-01-01'], 'the second exam of the benefit year');
  assert.equal(totals('m-0410').annual_max_used_cents, before.annual_max_used_cents + 5500);

  // An orthodontic payment counts toward the lifetime orthodontic maximum, not the annual maximum.
  const sofia = totals('m-0412');
  assert.deepEqual(sofia.views.map(v => v.ortho_remaining_cents), [60000, 10000, 10000]);
  assert.equal(run.event(posted({member_id: 'm-0412', date: '2026-11-16', procedure_id: 'ortho-treatment', allowed_cents: 45000,
    paid_cents: 22500})).status, 'committed');
  const after = totals('m-0412');
  assert.deepEqual([after.ortho_lifetime_paid_cents, after.annual_max_used_cents], [sofia.ortho_lifetime_paid_cents + 22500, sofia.annual_max_used_cents]);
  assert.deepEqual(after.views.map(v => [v.ortho_remaining_cents, v.annual_max_remaining_cents]),
    [[37500, sofia.views[0].annual_max_remaining_cents], [0, sofia.views[1].annual_max_remaining_cents],
      [0, sofia.views[2].annual_max_remaining_cents]], 'never below zero');

  // December 31 and January 1 count in different benefit years.
  const years = () => [totals('m-0410', 2025), totals('m-0410', 2026)];
  const [y2025, y2026] = years();
  assert.equal(run.event(posted({member_id: 'm-0410', date: '2025-12-31', procedure_id: 'filling', tooth: '3', allowed_cents: 14000,
    deductible_cents: 2500, paid_cents: 9200})).status, 'committed');
  assert.equal(run.event(posted({member_id: 'm-0410', date: '2026-01-01', procedure_id: 'filling', tooth: '4', allowed_cents: 14000,
    paid_cents: 11200})).status, 'committed');
  const [n2025, n2026] = years();
  assert.deepEqual([n2025.annual_max_used_cents - y2025.annual_max_used_cents, n2025.deductible_paid_member_cents - y2025.deductible_paid_member_cents,
    n2025.deductible_paid_family_cents - y2025.deductible_paid_family_cents], [9200, 2500, 2500]);
  assert.deepEqual([n2026.annual_max_used_cents - y2026.annual_max_used_cents, n2026.deductible_paid_member_cents - y2026.deductible_paid_member_cents],
    [11200, 0]);
  assert.equal(ok(run.call('totals.get', {member_id: 'm-0411', date: '2025-12-31'})).figures.deductible_paid_family_cents,
    y2025.deductible_paid_family_cents + 2500, 'the family total too');
  assert.deepEqual(run.data.services.slice(-2).map(s => [s.id, s.tooth]), [['sv-2019', '3'], ['sv-2020', '4']]);

  // Refused: nothing changes.
  const data = run.data;
  const refused = payload => run.event(posted(payload)).status;
  assert.equal(refused({member_id: 'm-0410', date: '2026-11-12', procedure_id: 'cleaning', allowed_cents: 9000, paid_cents: 9000}), 'invalid_seed',
    'a third cleaning in a benefit year that allows two');
  assert.equal(refused({member_id: 'm-0411', date: '2026-10-15', procedure_id: 'cleaning', allowed_cents: 9000, paid_cents: 9000}), 'invalid_seed',
    'after coverage ended');
  assert.equal(refused({member_id: 'm-9999', date: '2026-11-12', procedure_id: 'cleaning', allowed_cents: 9000, paid_cents: 9000}), 'not_found');
  assert.equal(refused({member_id: 'm-0410', date: '2026-11-12', procedure_id: 'teleport', allowed_cents: 9000, paid_cents: 9000}), 'not_found');
  assert.equal(refused({member_id: 'm-0410', date: '2026-02-30', procedure_id: 'filling', tooth: '5', allowed_cents: 9000, paid_cents: 9000}),
    'invalid_input');
  assert.deepEqual(run.data, data);
  assert.equal(checkSums(run), 15);
});

test('service.posted stores no tooth key when the tooth is null or absent', () => {
  const {apply} = require('../../src/events/service-posted.cjs');
  const data = seed();
  const payload = {member_id: 'm-0410', date: '2026-11-10', procedure_id: 'periodic-exam', allowed_cents: 5500, paid_cents: 5500};
  const ctx = {virtual_now: '2026-11-18T10:00:00-07:00'};
  apply(ctx, data, {payload: {...payload, tooth: null}});
  apply(ctx, data, {payload});
  apply(ctx, data, {payload: {...payload, procedure_id: 'filling', tooth: '4'}});
  assert.deepEqual(data.services.slice(-3).map(s => [s.id, Object.hasOwn(s, 'tooth'), s.tooth]),
    [['sv-2017', false, undefined], ['sv-2018', false, undefined], ['sv-2019', true, '4']]);
});

test('service.posted refuses a service dated after today in the portal time zone', () => {
  const run = start();
  const at = (time, date) => run.event({event_id: 'ev-future-' + time, at: '2026-11-18T' + time + '-07:00', operation: 'service.posted',
    payload: {member_id: 'm-0410', date, procedure_id: 'filling', tooth: '5', allowed_cents: 14000, paid_cents: 11200}});
  const before = run.data;
  const refused = at('22:00:00', '2026-11-19');
  assert.deepEqual([refused.status, refused.message], ['invalid_input', 'The service date 11/19/2026 is after today, 11/18/2026.']);
  assert.deepEqual(run.data, before);
  assert.equal(at('23:00:00', '2026-11-18').status, 'committed', 'today itself');
});
