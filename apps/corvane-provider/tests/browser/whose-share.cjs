'use strict';
// T19, the page part: whose share a percentage is. The Benefits summary gives each rate as
// the share Corvane pays, under "Corvane pays"; the procedure lookup gives each line's rate
// as the share the patient pays, under "Patient pays (coinsurance)", with its note. For one
// member, date and network, a line's share and the plan's rate for its procedure add up to
// 100%: the category's "Corvane pays" figure unless the procedure has its own rate. Values
// come from the example scene; each procedure's category and own rate, from the page seed.
const { isDeepStrictEqual } = require('node:util');
const { printed, answersFor } = require('./support/pages.cjs');
const seed = require('../fixtures/pages.seed.json');

const CORVANE_PAYS = 'Corvane pays';
const PATIENT_PAYS = 'Patient pays (coinsurance)';
const PATIENT_PAYS_NOTE = "The patient's share of the allowed amount. Corvane pays the rest.";

// Every percentage the tables in `scope` show: the row's first cell, the heading of the
// percentage's column, the field the value is bound to and the text shown.
const percentages = (scope) => scope.locator('tbody tr').evaluateAll((trs) => trs.flatMap((tr) => Array.from(tr.cells)
  .filter((cell) => /%$/.test(cell.textContent.trim()))
  .map((cell) => {
    const holder = cell.hasAttribute('data-field') ? cell : cell.querySelector('[data-field]');
    return {
      row: tr.cells[0].textContent.trim(),
      heading: cell.closest('table').tHead.rows[0].cells[cell.cellIndex].textContent.trim(),
      field: holder ? holder.dataset.field : null,
      text: cell.textContent.trim(),
    };
  })));

const lineParam = (line) => (line.tooth ? `${line.procedure_id}.${line.tooth}` : line.procedure_id);
const shownPct = (text) => Number(text.slice(0, -1));

module.exports = [
  {
    name: 'T19, whose share: the summary gives what Corvane pays and the lookup what the patient pays; for one member, date and network a line\'s share and its procedure\'s rate add up to 100%',
    scene: 't19-whose-share',
    async run(t) {
      const { page } = t;
      const summary = t.call('benefits.summary');
      const lookup = t.call('procedures.lookup');
      const { member, date, network } = summary.result;
      t.check('The two reads are for one member, date and network', member.member_id === lookup.result.member.member_id
        && date === lookup.result.date && network.id === lookup.result.network.id);

      await t.open(`/patients/${member.member_id}/benefits`);
      t.check('The summary answers for the date and the network', (await answersFor(page)).includes(printed(date)) && (await answersFor(page)).includes(network.name));
      const rates = await percentages(page.getByRole('tabpanel'));
      t.check('Every percentage on the summary is under "Corvane pays" and bound to a corvane_pays_pct', rates.length > 0
        && rates.every((rate) => rate.heading === CORVANE_PAYS && /(^|\.)corvane_pays_pct$/.test(rate.field)));
      const { categories } = summary.result.figures;
      t.check('Each category shows the share Corvane pays, as read', isDeepStrictEqual(rates.filter((rate) => rate.field.startsWith('figures.categories.')),
        categories.map((category, index) => ({ row: category.name, heading: CORVANE_PAYS, field: `figures.categories.${index}.corvane_pays_pct`, text: `${category.corvane_pays_pct}%` }))));

      await t.open(`/patients/${member.member_id}/lookup?${lookup.arguments.lines.map((line) => `line=${lineParam(line)}`).join('&')}`);
      t.check('The lookup answers for the same date and network', (await answersFor(page)).includes(printed(date)) && (await answersFor(page)).includes(network.name));
      const table = page.getByRole('table', { name: /^Answers under / });
      const shares = await percentages(table);
      const answered = lookup.result.lines.map((line, index) => ({ line, index })).filter(({ line }) => line.answer === 'figures');
      t.check('Every percentage on the lookup is under "Patient pays (coinsurance)" and bound to the patient_pays_pct of its line, as read', answered.length > 0
        && isDeepStrictEqual(shares, answered.map(({ line, index }) => ({ row: String(index + 1), heading: PATIENT_PAYS, field: `lines.${index}.patient_pays_pct`, text: `${line.patient_pays_pct}%` }))));
      t.check('"Patient pays (coinsurance)" is described by its note', (await table.locator('thead th').nth(3).evaluate((th) => {
        const note = document.getElementById(th.getAttribute('aria-describedby'));
        return note && note.checkVisibility() ? note.textContent : null;
      })) === PATIENT_PAYS_NOTE);

      const version = seed.plans.flatMap((plan) => plan.versions).find((item) => item.id === summary.result.plan_version.id);
      const categoryOf = (id) => seed.procedures.find((procedure) => procedure.id === id).category;
      const sums = answered.map(({ line, index }) => {
        const own = (version.rules[line.procedure.id].pct_override || {})[network.id];
        const at = categories.findIndex((category) => category.id === categoryOf(line.procedure.id));
        return {
          procedure: line.procedure.id,
          own: own === undefined ? null : own,
          category: shownPct(rates.find((rate) => rate.field === `figures.categories.${at}.corvane_pays_pct`).text),
          patient: shownPct(shares.find((share) => share.row === String(index + 1)).text),
        };
      });
      t.check('For each line, the share shown on the lookup and the procedure\'s rate (its own, or its category\'s on the summary) add up to 100%',
        sums.every((sum) => sum.patient + (sum.own === null ? sum.category : sum.own) === 100));
      t.check('A procedure at its category\'s rate of 80% shows 20% on the lookup', sums.some((sum) => sum.own === null && sum.category === 80 && sum.patient === 20));
      t.check('A procedure with its own rate shows the rest of that rate while the summary shows its category\'s', sums.some((sum) => sum.own !== null
        && sum.own !== sum.category && sum.patient === 100 - sum.own && sum.patient + sum.category !== 100));
    },
  },
];
