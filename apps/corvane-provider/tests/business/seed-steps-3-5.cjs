'use strict';
// Seed validation steps 3 (plans and coverage dates), 4 (paid lines inside coverage, with a rule) and
// 5 (limits replayed by date) in src/model.cjs, on the page-state seed.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const plugin = require('../../plugin.cjs');
const {PAGES} = require('../harness.cjs');

const root = path.resolve(__dirname, '../..');
const read = rel => JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));
const ctx = {app_id: 'corvane-provider', role: 'agent', binding: read('fixtures/binding.json'), virtual_now: PAGES.now};

function changed(change) {
  const data = read(PAGES.seed);
  change(data);
  return data;
}
const rejects = (change, pattern) =>
  assert.throws(() => plugin.validateSeed(ctx, changed(change)), e => e.code === 'invalid_seed' && pattern.test(e.message), String(pattern));
const accepts = change => plugin.validateSeed(ctx, changed(change));
const tessaline = data => data.plans.find(p => p.id === 'plan-tessaline').versions[0];
const member = (data, id) => data.members.find(m => m.id === id);
let serial = 0;
const service = (memberId, date, procedureId, tooth) => ({id: 'sv-s' + serial++, member_id: memberId, date, procedure_id: procedureId,
  ...(tooth ? {tooth} : {}), allowed_cents: 5000, paid_cents: 4000, deductible_cents: 0});
const add = (...services) => data => data.services.push(...services);

test('seed step 3: common services, plan versions, figures for every view, rules and coverage dates', () => {
  rejects(data => { data.insurer.common_service_ids[3] = 'cleaning'; }, /^insurer\.common_service_ids lists cleaning twice\.$/);
  rejects(data => {
    const plan = data.plans[0];
    plan.versions.push({...structuredClone(plan.versions[0]), id: 'plan-tessaline-copy'});
  }, /^plan-tessaline has two versions starting on 2025-01-01\.$/);
  rejects(data => { delete tessaline(data).views['out-of-network']; }, /^plan-tessaline-2025 has no figures for the view out-of-network\.$/);
  rejects(data => { delete tessaline(data).rules.crown.allowed_cents['corvane-broad']; },
    /^plan-tessaline-2025 crown has no allowed amount for the view corvane-broad\.$/);
  rejects(data => { delete tessaline(data).rules['night-guard'].pct_override['out-of-network']; },
    /^plan-tessaline-2025 night-guard has no rate for the view out-of-network\.$/);
  rejects(data => {
    const varrow = data.plans.find(p => p.id === 'plan-varrow').versions[0];
    varrow.rules['ortho-treatment'] = structuredClone(tessaline(data).rules['ortho-treatment']);
  }, /^plan-varrow-2025 ortho-treatment: the view corvane-broad has no orthodontic terms\.$/);
  rejects(data => { delete tessaline(data).views['out-of-network'].ortho; },
    /^plan-tessaline-2025 ortho-treatment: the view out-of-network has no orthodontic terms\.$/);
  rejects(data => { tessaline(data).views['out-of-network'].ortho.age_limit = 20; },
    /^plan-tessaline-2025 out-of-network: the orthodontic terms say under age 20, but ortho-treatment says under age 19\.$/);
  rejects(data => { delete tessaline(data).views['corvane-broad'].ortho.age_limit; },
    /^plan-tessaline-2025 corvane-broad: the orthodontic terms say no age limit, but ortho-treatment says under age 19\.$/);
  rejects(data => { delete tessaline(data).rules['ortho-treatment'].limit.max_age; },
    /^plan-tessaline-2025 corvane-select: the orthodontic terms say under age 19, but ortho-treatment says no age limit\.$/);
  rejects(data => {
    for (const view of Object.values(data.plans.find(p => p.id === 'plan-varrow').versions[0].views)) {
      view.ortho = structuredClone(tessaline(data).views['corvane-broad'].ortho);
    }
  }, /^plan-varrow-2025 corvane-broad has orthodontic terms, but no orthodontic procedure is covered\.$/);
  rejects(data => {
    const terms = structuredClone(tessaline(data).views['corvane-broad'].ortho);
    delete terms.age_limit;
    data.plans.find(p => p.id === 'plan-varrow').versions[0].views['corvane-select'].ortho = terms;
  }, /^plan-varrow-2025 corvane-select has orthodontic terms, but no orthodontic procedure is covered\.$/);
  rejects(data => { tessaline(data).rules['ortho-treatment'].limit.min_age = 7; }, /^plan-tessaline-2025 ortho-treatment: an orthodontic rule takes no min_age\.$/);
  rejects(data => { Object.assign(tessaline(data).rules['night-guard'].limit, {min_age: 16, max_age: 15}); },
    /^plan-tessaline-2025 night-guard: min_age 16 is above max_age 15\.$/);
  rejects(data => {
    const plan = data.plans.find(p => p.id === 'plan-tessaline');
    const renewal = {...structuredClone(plan.versions[0]), id: 'plan-tessaline-2026', effective_from: '2026-01-01'};
    renewal.rules.filling.limit.per = 'member';
    plan.versions.push(renewal);
  }, /^plan-tessaline-2026 filling is limited per member, but an earlier version limits it per tooth\.$/);
  rejects(data => { member(data, 'm-0415').date_of_birth = '2026-12-02'; }, /^m-0415 is covered from 2026-12-01, before birth on 2026-12-02\.$/);
  accepts(data => { member(data, 'm-0415').date_of_birth = '2026-12-01'; });
  accepts(data => {
    tessaline(data).rules['ortho-treatment'].limit.max_age = 17;
    for (const view of Object.values(tessaline(data).views)) view.ortho.age_limit = 18;
  });
  accepts(data => {
    delete tessaline(data).rules['ortho-treatment'].limit.max_age;
    for (const view of Object.values(tessaline(data).views)) delete view.ortho.age_limit;
  });
  rejects(data => { delete tessaline(data).rules.cleaning.limit.count; }, /^plan-tessaline-2025 cleaning: a limit per benefit_year needs a count\.$/);
  rejects(data => { delete tessaline(data).rules.filling.limit.months; }, /^plan-tessaline-2025 filling: a rolling limit needs months\.$/);
  rejects(data => { tessaline(data).rules['ortho-treatment'].limit.count = 1; },
    /^plan-tessaline-2025 ortho-treatment: a limit with period none takes no count\.$/);
  rejects(data => { tessaline(data).rules.cleaning.limit.months = 12; }, /^plan-tessaline-2025 cleaning: only a rolling limit takes months\.$/);
  rejects(data => { tessaline(data).effective_from = '2025-02-30'; }, /effective_from is not a calendar date: 2025-02-30/);
  rejects(data => { member(data, 'm-0413').date_of_birth = '2019-02-29'; }, /m-0413 date_of_birth is not a calendar date/);
  rejects(data => { member(data, 'm-0410').effective_on = '2024-12-01'; }, /^m-0410 is covered from 2024-12-01, before its plan starts on 2025-01-01\.$/);
  rejects(data => { member(data, 'm-0415').terminated_on = '2026-11-30'; }, /^m-0415 ends coverage on 2026-11-30, before it starts on 2026-12-01\.$/);
  accepts(data => { member(data, 'm-0415').terminated_on = '2026-12-01'; });
  rejects(data => { member(data, 'm-0415').plan_id = 'plan-varrow'; }, /^m-0415 is on plan-varrow, but its subscriber m-0410 is on plan-tessaline\.$/);
});

test('seed step 6 runs before steps 3-5: a processed claim line without its amounts is named as such', () => {
  rejects(data => {
    delete data.claims.find(c => c.id === 'cl-201').lines[0].paid_cents;
    data.services.push(service('m-0410', '2026-03-01', 'cleaning'));
  }, /^cl-201 line 1 lacks its outcome or amounts\.$/);
});

test('seed step 4: every paid line inside the member\'s coverage, with a rule on its date', () => {
  rejects(data => { data.services.find(s => s.id === 'sv-2005').date = '2026-10-15'; },
    /^sv-2005 was paid on 2026-10-15, outside the coverage of m-0411\.$/);
  rejects(data => { member(data, 'm-0412').effective_on = '2025-07-01'; }, /^cl-202 line 1 was paid on 2025-06-10, outside the coverage of m-0412\.$/);
  rejects(add(service('m-0521', '2026-02-28', 'periodic-exam')), /was paid on 2026-02-28, outside the coverage of m-0521/);
  rejects(add(service('m-0410', '2026-06-01', 'implant', '3')), /: the plan of m-0410 has no rule for implant on 2026-06-01\.$/);
  rejects(data => { data.claims.find(c => c.id === 'cl-201').date_of_service = '2026-10-01'; data.members[0].terminated_on = '2026-09-30'; },
    /^cl-201 line 1 was paid on 2026-10-01/);
  accepts(add(service('m-0411', '2026-09-30', 'filling', '3')));
  rejects(data => { data.services.find(s => s.id === 'sv-2004').paid_cents = 9001; },
    /^sv-2004 pays 9001 and applies 5000 to the deductible, more than its allowed 14000 cents\.$/);
  accepts(data => { data.services.find(s => s.id === 'sv-2004').paid_cents = 9000; });
});

test('seed step 5: limits replayed by date, per member and per tooth, with age bands', () => {
  rejects(add(service('m-0410', '2026-03-01', 'cleaning')), /^cl-201 line 2: cleaning on 2026-08-12 breaks the limit of m-0410 \(2 per benefit year\)\.$/);
  accepts(add(service('m-0410', '2025-12-31', 'cleaning')));
  accepts(add(service('m-0410', '2028-03-15', 'filling', '19')));
  rejects(add(service('m-0410', '2028-03-14', 'filling', '19')), /filling on 2028-03-14 breaks the limit of m-0410 \(1 per 24 months per tooth\)/);
  accepts(add(service('m-0410', '2027-01-04', 'filling', '18')));
  rejects(add(service('m-0412', '2026-01-10', 'sealant', '3')), /sealant on 2026-01-10 breaks the limit of m-0412 \(1 per lifetime per tooth, under age 16\)/);
  accepts(add(service('m-0412', '2026-01-10', 'sealant', '4')));
  accepts(add(service('m-0412', '2026-01-10', 'sealant'), service('m-0412', '2026-02-10', 'sealant')));
  rejects(add(service('m-0410', '2026-01-10', 'sealant', '4')), /sealant on 2026-01-10 is outside the age limit of m-0410 \(1 per lifetime per tooth, under age 16\)/);
  rejects(add(service('m-0412', '2026-09-20', 'night-guard')), /night-guard on 2026-09-20 is outside the age limit of m-0412/);
  accepts(add(service('m-0412', '2033-06-01', 'ortho-treatment')));
  rejects(add(service('m-0410', '2026-06-01', 'ortho-treatment')), /ortho-treatment on 2026-06-01 is outside the age limit of m-0410 \(No limit, under age 19\)/);
});
