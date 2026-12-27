'use strict';

const E = require('../lib/events.cjs');

const N = E.N;

async function seats(s) {
  return (await s.agent('editions.get', {edition_id: N})).edition.seats;
}

function edOf(snapshot) {
  return snapshot.data.editions.find(e => e.edition_id === N);
}

async function edition(s) {
  return edOf(await s.snapshot());
}

async function team(s, extra = {}) {
  return (await s.agent('team.get', {edition_id: N, ...extra})).team;
}

// Apply an event and assert the committed / rejected outcome, the unchanged
// version on rejection and the absence of an event receipt for a fresh ID.
async function applied(s, envelope, label) {
  const r = await s.event(envelope);
  s.ok(label || `${envelope.event_id} commits`, r.status === 'committed', r);
  return r;
}

async function refused(s, envelope, reason, label) {
  const before = await s.version();
  const r = await s.event(envelope);
  s.rejected(label || `${envelope.event_id} is refused`, r, reason);
  s.equal(`${envelope.event_id}: version and clock unchanged`, await s.version(), before);
  const status = await s.infra('env.event_status', {event_id: envelope.event_id});
  s.equal(`${envelope.event_id}: no event receipt`, status.receipt, null);
  return r;
}

// Reconfirm the three other teams, and Copper as the Agent unless told otherwise.
async function reconfirmOthers(s) {
  for (const e of [E.mossKeeps, E.fernKeeps, E.oakKeeps]) await applied(s, e);
}

module.exports = {N, seats, edOf, edition, team, applied, refused, reconfirmOthers};
