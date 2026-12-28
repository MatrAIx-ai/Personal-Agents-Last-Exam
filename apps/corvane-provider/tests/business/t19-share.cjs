'use strict';
// T19 [W2-W3], the summary and lookup part: whose share each percentage is.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {fixture, PAGES} = require('../harness.cjs');
const {CATEGORIES} = require('../../src/contract.cjs');

const read = rel => JSON.parse(fs.readFileSync(path.resolve(__dirname, '..', '..', rel), 'utf8'));
function ok(result) {
  assert.equal(result.status, 'ok', JSON.stringify(result));
  const {status, app_id, version, ...rest} = result;
  return rest;
}

/** The plan's rate for a procedure in one view, read from the seed: the procedure's own rate, else its category's. */
function planRate(data, version, viewId, procedureId) {
  const procedure = data.procedures.find(p => p.id === procedureId);
  const view = version.views[viewId];
  if (procedure.orthodontic) return view.ortho.pct;
  const own = version.rules[procedureId].pct_override;
  return own && Object.hasOwn(own, viewId) ? own[viewId] : view.category_pct[procedure.category];
}

/** A member of the plan and a date on which the member is covered and the version is in force. */
function coveredDay(data, plan, version) {
  const next = plan.versions.map(v => v.effective_from).filter(d => d > version.effective_from).sort()[0];
  for (const member of data.members.filter(m => m.plan_id === plan.id)) {
    const date = member.effective_on > version.effective_from ? member.effective_on : version.effective_from;
    if ((!next || date < next) && (!member.terminated_on || date <= member.terminated_on)) return {member, date};
  }
  return null;
}

/** Every covered procedure shown online, in every view of every plan version: the two shares add up to 100. */
function checkShares(data) {
  const run = fixture({seed: data, now: PAGES.now});
  const checked = [];
  for (const plan of data.plans) {
    for (const version of plan.versions) {
      const day = coveredDay(data, plan, version);
      assert.ok(day, version.id + ': nobody is covered while it is in force');
      const covered = Object.keys(version.rules).filter(id => version.rules[id].shown_online);
      for (const viewId of [...plan.network_ids, 'out-of-network']) {
        const args = {member_id: day.member.id, date: day.date, network: viewId};
        const summary = ok(run.call('benefits.summary', args));
        const view = version.views[viewId];
        assert.equal(summary.plan_version.id, version.id);
        assert.deepEqual(summary.figures.categories.map(c => Object.keys(c)), Object.keys(CATEGORIES).map(() => ['id', 'name', 'corvane_pays_pct']));
        assert.deepEqual(summary.figures.categories.map(c => c.corvane_pays_pct), Object.keys(CATEGORIES).map(id => view.category_pct[id]),
          version.id + ' ' + viewId + ': the summary gives the rate Corvane pays');
        assert.equal(summary.figures.ortho === null ? null : summary.figures.ortho.corvane_pays_pct, view.ortho ? view.ortho.pct : null);
        for (let i = 0; i < covered.length; i += 10) {
          const lines = covered.slice(i, i + 10).map(id => ({procedure_id: id, tooth: version.rules[id].tooth_required ? '3' : null}));
          for (const line of ok(run.call('procedures.lookup', {...args, lines})).lines) {
            const where = version.id + ' ' + viewId + ' ' + line.procedure.id;
            assert.equal(line.answer, 'figures', where);
            assert.equal('corvane_pays_pct' in line, false, where);
            assert.equal(line.patient_pays_pct + planRate(data, version, viewId, line.procedure.id), 100, where);
            checked.push(where);
          }
        }
      }
    }
  }
  return checked;
}

test('T19 whose share: the summary gives the rate Corvane pays, the lookup the share the patient pays', () => {
  const run = fixture({seed: read(PAGES.seed), now: PAGES.now});
  const rate = (network, category) => ok(run.call('benefits.summary', {member_id: 'm-0410', network})).figures.categories
    .find(c => c.id === category).corvane_pays_pct;
  const share = (network, procedureId, tooth) => ok(run.call('procedures.lookup', {member_id: 'm-0410', network,
    lines: [{procedure_id: procedureId, tooth}]})).lines[0].patient_pays_pct;
  assert.deepEqual([rate('corvane-select', 'basic'), share('corvane-select', 'filling', '18')], [80, 20],
    'a filling at its category\'s 80%: Corvane pays 80, the patient 20');
  assert.deepEqual([rate('corvane-broad', 'preventive'), share('corvane-broad', 'sealant', '2')], [100, 20],
    'a sealant at its own 80% in a category paid at 100%');
});

test('T19 for every covered procedure, network and plan version in both seeds, the two shares add up to 100', () => {
  for (const rel of ['fixtures/minimal.json', PAGES.seed]) {
    const checked = checkShares(read(rel));
    assert.ok(checked.length >= 30, rel + ': ' + checked.length + ' lines');
  }
  const renewed = read(PAGES.seed);
  const tessaline = renewed.plans.find(p => p.id === 'plan-tessaline');
  const version = {...structuredClone(tessaline.versions[0]), id: 'plan-tessaline-2026', effective_from: '2026-01-01'};
  version.views['corvane-select'].category_pct.basic = 70;
  version.rules.sealant.pct_override = {'corvane-select': 85};
  tessaline.versions.push(version);
  const checked = checkShares(renewed);
  assert.ok(checked.some(c => c.startsWith('plan-tessaline-2026 corvane-broad sealant')));
  const run = fixture({seed: renewed, now: PAGES.now});
  const share = (date, network, procedureId) => ok(run.call('procedures.lookup', {member_id: 'm-0410', date, network,
    lines: [{procedure_id: procedureId, tooth: '2'}]})).lines[0].patient_pays_pct;
  assert.deepEqual([share('2025-12-31', 'corvane-select', 'filling'), share('2026-01-01', 'corvane-select', 'filling')], [20, 30]);
  assert.deepEqual([share('2025-12-31', 'corvane-broad', 'sealant'), share('2026-01-01', 'corvane-broad', 'sealant')], [20, 0],
    'without its own rate in Broad, the sealant takes its category\'s 100%');
});
