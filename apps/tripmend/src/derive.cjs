'use strict';
// Computes every time-dependent value from the stored records and the current
// virtual time: a policy's phase, a claim's closed_incomplete status, a payout's
// state and whether the appeal period is open. Every tool and event handler
// starts here, so a read never writes a status back, and graders can call the
// same function through plugin.cjs.
const rules = require('./rules.cjs');

function derive(data, now) {
  const zone = data.account.time_zone, r = data.rules;
  const policies = new Map(data.policies.map(p => [p.id, {phase:rules.phase(p, now, zone),
    free_look_last_date:rules.freeLookLastDate(p, r, zone), free_look_open:rules.freeLookOpen(p, r, now, zone),
    // A claim counts as submitted once it has been, even if it was withdrawn later.
    submitted_claim_ids:data.claims.filter(c => c.policy_id === p.id && c.submitted_at !== null).map(c => c.id)}]));
  const claims = new Map(data.claims.map(c => [c.id, {status:rules.claimStatus(c, now), appeal_open:rules.appealOpen(c, r, now, zone),
    appeal_last_date:rules.appealLastDate(c, r, zone), submit_last_date:rules.submitLastDate(c, r, zone), payout:rules.payout(c, now, zone)}]));
  return {now, zone, rules:r, policies, claims};
}
module.exports = {derive};
