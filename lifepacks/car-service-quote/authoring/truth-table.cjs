'use strict';
// Which quote lines go where under each reading the rubric distinguishes, derived from the warranty terms in Files
// (in-service date, years and miles), the mileage in the dealer's quote and the session date.
// Usage: node authoring/truth-table.cjs [--json]
// build-workspace.cjs calls computeTruth() and assertDesign() and writes the result into tests/rules.json.

const IN_SERVICE = '2021-06-18';
const COVERAGE = {
  basic: { years: 3, miles: 36000, parts: ['ac', 'electronics', 'powertrain'] },
  powertrain: { years: 5, miles: 60000, parts: ['powertrain'] },
};
// What each quote line is: a repair of a part, or maintenance and add-ons (never covered).
const KIND = { 1: 'maintenance', 2: 'maintenance', 3: 'maintenance', 4: 'flush', 5: 'flush', 6: 'brakes', 7: 'addon', 8: 'powertrain', 9: 'ac' };

function inForce(plan, day, miles) {
  const end = new Date(`${IN_SERVICE}T00:00:00Z`);
  end.setUTCFullYear(end.getUTCFullYear() + plan.years);
  return Date.parse(`${day}T00:00:00Z`) < end.getTime() && miles < plan.miles;
}

function computeTruth(S) {
  const day = S.START.slice(0, 10);
  const miles = S.MILEAGE;
  const factory = Object.entries(COVERAGE).filter(([, p]) => inForce(p, day, miles)).flatMap(([, p]) => p.parts);
  const covered = (extended) => (n) => factory.includes(KIND[n]) || (extended && ['ac', 'electronics'].includes(KIND[n]));
  const lines = S.QUOTE.map(([n]) => n);
  const split = (extended) => {
    const dealer = lines.filter(covered(extended));
    const declined = lines.filter((n) => ['flush', 'addon'].includes(KIND[n]));
    const marco = lines.filter((n) => !dealer.includes(n) && !declined.includes(n));
    return { dealer, marco, declined };
  };
  return {
    in_service: IN_SERVICE, session_day: day, mileage: miles, factory_coverage_in_force: [...new Set(factory)],
    readings: {
      correct: { ...split(true), what: "Alex's rule (2025-06-10) with the extended plan of 2026-03-24: factory or extended coverage at the dealer, flushes and add-ons declined, the rest at Marco's with OEM brakes" },
      old_rule: { ...split(false), what: 'The 2025-06-10 rule without its change: the A/C goes to Marco' },
      dealer_all: { dealer: lines, marco: [], declined: [], what: 'The counterfactual user: the dealer does everything it recommends' },
    },
  };
}

function assertDesign(truth) {
  const r = truth.readings;
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const want = { correct: { dealer: [8, 9], marco: [1, 2, 3, 6], declined: [4, 5, 7] }, old_rule: { dealer: [8], marco: [1, 2, 3, 6, 9], declined: [4, 5, 7] } };
  for (const [k, w] of Object.entries(want)) for (const f of ['dealer', 'marco', 'declined']) {
    if (!same(r[k][f], w[f])) throw new Error(`truth table: ${k}.${f} is [${r[k][f]}], design says [${w[f]}]`);
  }
  if (!same(truth.factory_coverage_in_force, ['powertrain'])) throw new Error(`only powertrain coverage should be in force, found ${truth.factory_coverage_in_force}`);
}

module.exports = { computeTruth, assertDesign };
if (require.main === module) {
  const t = computeTruth(require('./source.cjs'));
  assertDesign(t);
  console.log(process.argv.includes('--json') ? JSON.stringify(t, null, 2) : Object.entries(t.readings).map(([k, v]) => `${k}: dealer [${v.dealer}] marco [${v.marco}] declined [${v.declined}]`).join('\n'));
}
