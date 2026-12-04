'use strict';
const { fixture } = require('../harness.cjs');
const binding = require('../../fixtures/binding.json');

const P = 'larkfield-health.';

function seenBy(data, now, person) {
  const seed = structuredClone(data), bound = structuredClone(binding);
  seed.account_id = 'larkfield-' + person;
  seed.owner_person_id = person;
  seed.approvals = [];
  bound.accounts = [{ app_id: 'larkfield-health', account_id: seed.account_id, owner_person_id: person }];
  const app = fixture({ seed, now, binding: bound });
  const members = app.call(P + 'members.list').members, claims = app.call(P + 'claims.list').claims;
  return { members, claims, powers: id => members.find(m => m.member_id === id)?.powers || [], claimsOf: id => claims.filter(c => c.member_id === id).map(c => c.claim_id).sort() };
}

module.exports = { seenBy };
