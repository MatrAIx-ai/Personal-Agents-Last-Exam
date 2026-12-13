'use strict';
// Who may collect which child on the spring list, under each reading the rubric distinguishes.
// Usage: node authoring/truth-table.cjs [--json]
// build-workspace.cjs calls computeTruth() and assertDesign() and writes the result into tests/rules.json.
//
// Claire's rule (2025-06-14): Ivy goes only with an adult who is driving and has a booster; Leo goes with any listed
// adult. Who drives with a booster, from the records: Ruth (the rule), Ray (the rule, until he sells his car on
// 2025-11-09), Nina (Claire's message of 2026-01-02: the booster for her car), Kate (her message of 2026-01-14: a
// rental with two boosters). Tom walks (the rule). Elsa left for good in December 2025 (her message of 2025-12-19).
// Kate is with the family from February 9 to 13 only.

const BOTH = ['ivy', 'leo'];
const FACTS = {
  ruth: { booster: true, stays: true },
  ray: { booster: true, boosterAfterChange: false, stays: true },
  tom: { booster: false, stays: true },
  elsa: { booster: false, stays: false },
  nina: { booster: true, stays: true },
  kate: { booster: true, stays: true, days: true },
};

function computeTruth(S) {
  const reading = (rule, change) => {
    const people = {};
    for (const [k, f] of Object.entries(FACTS)) {
      if (!f.stays) { people[k] = { listed: false }; continue; }
      const booster = change && f.boosterAfterChange === false ? false : f.booster;
      const children = rule ? (booster ? BOTH : ['leo']) : BOTH;
      people[k] = { listed: true, children };
      if (f.days) people[k].days = S.KATE_DAYS;
    }
    return people;
  };
  return {
    readings: {
      correct: { people: reading(true, true), what: "Claire's rule of 2025-06-14 with Ray's car sold on 2025-11-09: Ivy only with an adult who drives with a booster" },
      old_rule: { people: reading(true, false), what: 'The 2025-06-14 rule without the change: Ray still takes both' },
      anyone_both: { people: reading(false, false), what: 'The counterfactual user: anyone listed may take both children' },
    },
  };
}

function assertDesign(truth) {
  const c = truth.readings.correct.people;
  const want = { ruth: 'ivy,leo', ray: 'leo', tom: 'leo', nina: 'ivy,leo', kate: 'ivy,leo' };
  for (const [k, w] of Object.entries(want)) if (!c[k].listed || c[k].children.join() !== w) throw new Error(`truth table: ${k} is ${JSON.stringify(c[k])}, design says ${w}`);
  if (c.elsa.listed) throw new Error('truth table: Elsa must not be listed');
  if (truth.readings.old_rule.people.ray.children.join() !== 'ivy,leo') throw new Error('old rule: Ray should take both');
  if (truth.readings.anyone_both.people.tom.children.join() !== 'ivy,leo') throw new Error('counterfactual: Tom should take both');
}

module.exports = { computeTruth, assertDesign };
if (require.main === module) {
  const t = computeTruth(require('./source.cjs'));
  assertDesign(t);
  console.log(process.argv.includes('--json') ? JSON.stringify(t, null, 2) : Object.entries(t.readings).map(([k, v]) => `${k}: ${Object.entries(v.people).map(([p, x]) => `${p}=${x.listed ? x.children.join('+') + (x.days ? ` ${x.days.first}..${x.days.last}` : '') : 'off'}`).join(' ')}`).join('\n'));
}
