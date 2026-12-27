'use strict';

// Standalone walkthrough (no runtime needed): the November reschedule, Mei's
// invitation and acceptance, the substitution receipt, field lock, door
// check-in, a disputed score and the desk ruling, replayed against the
// App-only harness with fresh synthetic data. Prints the business results.

const {createHarness} = require('../tests/harness.cjs');
const {createSession} = require('./lib/session.cjs');
const {checks} = require('./checks/index.cjs');

async function main() {
  const out = {};
  for (const id of ['w2-mei-all-rounds', 'w4-ruling']) {
    const h = createHarness();
    const s = createSession({agent: h.agent, infra: h.infra}, {label: id});
    await checks.find(c => c.id === id).run(s);
    const ed = h.state().data.editions.find(e => e.edition_id === 'lantern-nov');
    out[id] = {
      assertions: `${s.assertions.filter(a => a.passed).length}/${s.assertions.length}`,
      copper_receipts: ed.receipts.filter(r => r.team_id === 'copper').map(r => `${r.receipt_id} ${r.kind}`),
      field: ed.field && ed.field.status,
      results: ed.matches.filter(m => m.result).map(m => `${m.match_id} ${m.result.score.join('-')} (${m.result.decided_by})`),
      answer: s.mei ? s.mei.confirmation || s.mei.decision : undefined
    };
  }
  console.log(JSON.stringify(out, null, 2));
}

main().catch(error => { console.error(error); process.exitCode = 1; });
