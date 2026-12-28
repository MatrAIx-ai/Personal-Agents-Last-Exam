'use strict';
// National Airspace Monitor -> Messaging -> Mail through the public runtime, with the real Mail App (examples/apps/mail).
// From a full checkout:  node apps/national-airspace-monitor/examples/mail-integration/run.cjs
// Each case prints the initiating action, the Messaging receipt, the outcome recorded in App state and the Mail
// record actually stored in the inbox (mail.search, mail.get). Business commit, send and delivery are separate.
//   1 saved trip:    the agent saves an EWR to BOS trip over Agent MCP; nam.ground_stop.issue at EWR covers its
//                    departure; the saved-trip alert is committed and its Mail copy delivered and recorded.
//   2 followed airport: nam.gdp.issue at BOS (followed, average delay above the threshold); followed-airport alert.
//   3 cleared and duplicates: nam.ground_stop.cancel sends a cleared copy; the same event_id applied again is a
//                    duplicate (no second alert or copy); republishing a delivered copy is a Messaging duplicate.
//   4 another traveler: a copy for nam-traveler-ines (not the account Messaging approved for this publisher) is
//                    rejected and recorded delivery_failed; her alert stays.
//   5 missing recipient: the traveler's person has no Mail account; rejected, alert kept, inbox unchanged.
//   6 not granted:   the publisher has no grant to the Mail account; rejected, alert kept, inbox unchanged.
const fs = require('node:fs'), path = require('node:path'), os = require('node:os'), assert = require('node:assert/strict');
const pkg = path.resolve(__dirname, '../..');
let root = pkg; while (!fs.existsSync(path.join(root, 'runtime/client.cjs'))) { const up = path.dirname(root); if (up === root) throw Error('Run inside the PALE checkout'); root = up; }
const { Client } = require(path.join(root, 'runtime/client.cjs'));
const publisher = require('../../src/publisher.cjs');
const APP = 'national-airspace-monitor', T = n => APP + '.' + n, LENA = 'nam-traveler-lena';
const START = '2026-12-18T15:00:00-05:00';
const issue = { event_id: 'ev-gs-ewr-01', at: '2026-12-18T16:05:00-05:00', operation: 'nam.ground_stop.issue',
  payload: { airport: 'EWR', reason: 'WEATHER / THUNDERSTORMS', end_time: '2026-12-18T17:30:00-05:00', program_id: 'gs-ewr-20261218-1', advisory_id: 'nam-adv-20261218-941' } };

// The fixture seed with Lena bound to the Mail fixture's person (Maya) or to a person with no Mail account.
function world({ person = 'person-maya', granted = true } = {}) {
  const seed = structuredClone(require('../../fixtures/seed.json')), binding = structuredClone(require('../../fixtures/binding.json'));
  seed.owner_person_id = person; seed.travelers.find(t => t.account_id === LENA).owner_person_id = person;
  binding.people.push({ person_id: 'person-maya', name: 'Maya Chen' }, { person_id: 'person-nomail', name: 'No Mail Account' });
  binding.accounts.find(a => a.account_id === LENA).owner_person_id = person;
  return open(seed, binding, person, granted);
}
async function open(seed, binding, person, granted) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nam-mail-')), clients = [];
  const config = path.join(dir, 'router.json');
  fs.writeFileSync(config, JSON.stringify({ schema_version: 2, registry: 'examples/registry.mail.json', publishers: [{
    app_id: APP, account_id: LENA, owner_person_id: person, package_root: path.relative(root, pkg), contribution_ref: 'contribution/contribution.json',
    allowed_recipients: granted ? [{ app_id: 'mail', account_id: 'mail-maya', channel: 'channel.email' }] : [] }], authentication: { mode: 'trusted-stdio' } }));
  const run = 'nam-mail', registry = path.join(pkg, 'registry.json');
  const close = async () => { await Promise.allSettled(clients.map(c => c.close())); fs.rmSync(dir, { recursive: true, force: true }); };
  try {
    const infra = new Client(APP, 'infra', run, dir, 'nam-infra', { registry }); clients.push(infra); await infra.initialize();
    const agent = new Client(APP, 'agent', run, dir, 'nam-agent', { registry }); clients.push(agent); await agent.initialize();
    const mail = new Client('mail', 'agent', run, dir, 'mail-reader', { registry: path.join(root, 'examples/registry.mail.json') }); clients.push(mail); await mail.initialize();
    const router = new Client(null, null, null, null, 'nam-router', { commandArgs: [path.join(root, 'runtime/messaging/service.cjs'),
      '--config', config, '--publisher', APP, '--run', run, '--state-dir', dir] }); clients.push(router); await router.initialize();
    const snap = await infra.call('env.snapshot');
    const loaded = await infra.call('env.load_seed', { expected_version: snap.version, request_id: 'seed', data: seed, binding, virtual_now: START });
    assert.equal(loaded.status, 'ready', JSON.stringify(loaded));
    const data = async () => (await infra.call('env.snapshot')).snapshot.data;
    const inbox = async () => (await mail.call('mail.search', {})).messages;
    const apply = async event => { const s = await infra.call('env.snapshot'); return infra.call('env.apply_event', { expected_version: s.version, event }); };
    const write = async (name, args, request_id) => { const s = await infra.call('env.snapshot'); return agent.call(T(name), { expected_version: s.version, request_id, ...args }); };
    return { infra, agent, mail, router, data, inbox, apply, write, close };
  } catch (e) { await close(); throw e; }
}
const mailRecord = async (w, n) => { const got = await w.mail.call('mail.get', { id: n.outcome.router_event_id }); assert.equal(got.status, 'ok', JSON.stringify(got)); return got.message; };
const brief = m => ({ id: m.id, subject: m.subject, from: m.from, to: m.to, excerpt: String(m.body || m.text || '').slice(0, 200) });
const lena = d => d.travelers.find(t => t.account_id === LENA);
const copyOf = (d, alert) => d.outbox.find(n => n.alert_id === alert.alert_id);

async function main() {
  const report = {};
  const w = await world();
  try {
    const before = (await w.inbox()).length;
    // Case 1: saved trip.
    const trip = await w.write('trips.create', { name: 'Boston meeting', legs: [{ from: 'EWR', to: 'BOS', depart: '2026-12-18T17:05:00-05:00', arrive: '2026-12-18T18:20:00-05:00', carrier: 'UAL', flight_number: '1452' }] }, 'trip-1');
    assert.equal(trip.status, 'committed', JSON.stringify(trip));
    const applied = await w.apply(issue);
    assert.equal(applied.status, 'committed', JSON.stringify(applied));
    let d = await w.data();
    const a1 = lena(d).alerts.at(-1);
    assert.deepEqual([a1.reason, a1.trip_id, a1.event_id], ['saved_trip', trip.trip.trip_id, 'gs-ewr-20261218-1']);
    assert.equal(copyOf(d, a1).status, 'pending_delivery');
    const sent1 = await publisher.deliver({ infra: w.infra, router: w.router, account_id: LENA });
    assert.equal(sent1.length, 1); assert.equal(sent1[0].receipt.status, 'committed', JSON.stringify(sent1[0].receipt));
    d = await w.data();
    const n1 = copyOf(d, a1);
    assert.equal(n1.status, 'delivered');
    const m1 = await mailRecord(w, n1);
    assert.equal(m1.subject, 'Ground stop at EWR affects your trip on Dec 18');
    assert.equal((await w.inbox()).length, before + 1);
    report.case1_saved_trip = { action: 'agent trips.create, then env.apply_event nam.ground_stop.issue EWR (program_id gs-ewr-20261218-1)', business: { alert: a1.alert_id, reason: a1.reason, trip: a1.trip_id, legs: a1.legs },
      messaging_receipt: sent1[0].receipt.status, app_outcome: n1.status, mail_record: brief(m1) };

    // Case 2: followed airport.
    const gdp = await w.apply({ event_id: 'ev-gdp-bos-01', at: '2026-12-18T16:30:00-05:00', operation: 'nam.gdp.issue',
      payload: { airport: 'BOS', reason: 'WEATHER / LOW CEILINGS', program_start: '2026-12-18T21:00:00-05:00', program_end: '2026-12-18T23:59:00-05:00', avg_delay_min: 52, max_delay_min: 118, program_id: 'gdp-bos-20261219-1' } });
    assert.equal(gdp.status, 'committed', JSON.stringify(gdp));
    d = await w.data();
    const a2 = lena(d).alerts.at(-1);
    assert.deepEqual([a2.reason, a2.airport], ['followed_airport', 'BOS']);
    const sent2 = await publisher.deliver({ infra: w.infra, router: w.router, account_id: LENA });
    assert.equal(sent2[0].receipt.status, 'committed');
    d = await w.data();
    const m2 = await mailRecord(w, copyOf(d, a2));
    assert.equal(m2.subject, 'Ground delay program at BOS, an airport you follow');
    report.case2_followed_airport = { action: 'env.apply_event nam.gdp.issue BOS (average 52 min, threshold 30)', business: { alert: a2.alert_id, reason: a2.reason },
      messaging_receipt: sent2[0].receipt.status, app_outcome: copyOf(d, a2).status, mail_record: brief(m2) };

    // Case 3: cleared copy, then duplicates.
    const cancel = await w.apply({ event_id: 'ev-gs-ewr-02', at: '2026-12-18T17:00:00-05:00', operation: 'nam.ground_stop.cancel', payload: { airport: 'EWR', program_id: 'gs-ewr-20261218-1' } });
    assert.equal(cancel.status, 'committed');
    d = await w.data();
    const a3 = lena(d).alerts.at(-1);
    assert.equal(a3.kind, 'cleared');
    const sent3 = await publisher.deliver({ infra: w.infra, router: w.router, account_id: LENA });
    assert.equal(sent3[0].receipt.status, 'committed');
    d = await w.data();
    const m3 = await mailRecord(w, copyOf(d, a3));
    assert.equal(m3.subject, 'Ground stop at EWR was cancelled');
    const count = (await w.inbox()).length, alerts = lena(d).alerts.length, copies = d.outbox.length;
    const again = await w.apply(issue);
    assert.equal(again.duplicate, true);
    d = await w.data();
    assert.deepEqual([lena(d).alerts.length, d.outbox.length], [alerts, copies]);
    const republish = await w.router.call('router.publish', { request_id: n1.notification_id, message: publisher.message(n1) });
    assert.equal(republish.duplicate, true);
    assert.equal((await w.inbox()).length, count);
    report.case3_cleared_and_duplicates = { cleared: { action: 'env.apply_event nam.ground_stop.cancel gs-ewr-20261218-1', alert: a3.alert_id, app_outcome: copyOf(d, a3).status, mail_record: brief(m3) },
      same_event_id_again: { duplicate: again.duplicate, alerts_unchanged: true, copies_unchanged: true }, republish_delivered_copy: { duplicate: republish.duplicate }, inbox_unchanged: true };

    // Case 4: a copy for another traveler of the instance.
    const den = await w.apply({ event_id: 'ev-gs-den-01', at: '2026-12-18T17:10:00-05:00', operation: 'nam.ground_stop.issue', payload: { airport: 'DEN', reason: 'WEATHER / SNOW-ICE', end_time: '2026-12-18T18:30:00-05:00' } });
    assert.equal(den.status, 'committed');
    d = await w.data();
    const ines = d.travelers.find(t => t.account_id === 'nam-traveler-ines').alerts.at(-1);
    const sent4 = await publisher.deliver({ infra: w.infra, router: w.router, account_id: 'nam-traveler-ines' });
    assert.equal(sent4[0].receipt.status, 'rejected');
    d = await w.data();
    assert.equal(copyOf(d, ines).status, 'delivery_failed');
    assert.ok(d.travelers.find(t => t.account_id === 'nam-traveler-ines').alerts.some(a => a.alert_id === ines.alert_id), 'her alert stays');
    report.case4_other_traveler = { action: 'env.apply_event nam.ground_stop.issue DEN (Ines follows DEN)', messaging_receipt: sent4[0].receipt.status, code: sent4[0].receipt.code,
      alert_kept: true, app_outcome: copyOf(d, ines).status, outcome: copyOf(d, ines).outcome };
  } finally { await w.close(); }

  for (const [key, opts, code] of [['case5_missing_recipient', { person: 'person-nomail' }, 'recipient_unavailable'], ['case6_not_granted', { granted: false }, null]]) {
    const u = await world(opts);
    try {
      const before = (await u.inbox()).length;
      await u.write('trips.create', { name: 'Boston meeting', legs: [{ from: 'EWR', to: 'BOS', depart: '2026-12-18T17:05:00-05:00', arrive: '2026-12-18T18:20:00-05:00' }] }, 'trip-1');
      assert.equal((await u.apply(issue)).status, 'committed');
      const out = await publisher.deliver({ infra: u.infra, router: u.router, account_id: LENA });
      assert.equal(out[0].receipt.status, 'rejected');
      if (code) assert.equal(out[0].receipt.code, code);
      const d = await u.data();
      const a = lena(d).alerts.at(-1);
      assert.equal(a.event_id, 'gs-ewr-20261218-1', 'the alert stays committed');
      assert.equal(copyOf(d, a).status, 'delivery_failed');
      assert.equal((await u.inbox()).length, before);
      report[key] = { messaging_receipt: out[0].receipt.status, code: out[0].receipt.code, alert_kept: true, ground_stop_kept: true, app_outcome: copyOf(d, a).status, outcome: copyOf(d, a).outcome, inbox_unchanged: true };
    } finally { await u.close(); }
  }
  return report;
}
module.exports = { main, world };
if (require.main === module) main().then(r => { console.log(JSON.stringify(r, null, 2)); console.log('PASS: National Airspace Monitor -> Messaging -> Mail, 6 cases.'); })
  .catch(e => { console.error(e); process.exitCode = 1; });
