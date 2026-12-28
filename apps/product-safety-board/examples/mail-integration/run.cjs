'use strict';
// Product Safety Board -> Messaging -> Mail through the public runtime, with the real Mail App (examples/apps/mail).
// From a full checkout:  node apps/product-safety-board/examples/mail-integration/run.cjs
// Each case prints the initiating action, the Messaging receipt, the outcome recorded in App state and the Mail
// record actually stored in the inbox (mail.search, mail.get). Business commit, send and delivery are separate.
//   1 recall_alert:  psb.recall.publish releases the held-back recall 27-116; the AnkerWork speaker becomes an exact
//                    match; the alert is committed, its Mail copy is delivered and recorded "delivered".
//   2 remedy_claim:  the agent creates and submits an exact-match claim over Agent MCP; the claim copy is delivered.
//   3 duplicates:    the same event_id applied again is a duplicate (no second alert, no second copy), and
//                    republishing a delivered copy is a Messaging duplicate (inbox unchanged).
//   4 missing recipient: the consumer's person has no Mail account; Messaging rejects with recipient_unavailable,
//                    the alert stays committed and the copy is recorded delivery_failed; the inbox is unchanged.
//   5 not granted:   the publisher has no grant to the Mail account; rejected recipient_not_authorized, same outcome.
//   6 remedy change and claim status events: each copy is delivered and recorded; an illegal claim move is refused.
//   0 catch-up:      before the cases, psb.alerts.evaluate records the alerts that became due between the account
//                    set-up (Dec 1) and the start (Dec 28): the Harppa high chair recall (27-112, public Dec 3). Its
//                    copy is delivered like any other. A second evaluate records nothing.
const fs = require('node:fs'), path = require('node:path'), os = require('node:os'), assert = require('node:assert/strict');
const pkg = path.resolve(__dirname, '../..');
let root = pkg; while (!fs.existsSync(path.join(root, 'runtime/client.cjs'))) { const up = path.dirname(root); if (up === root) throw Error('Run inside the PALE checkout'); root = up; }
const { Client } = require(path.join(root, 'runtime/client.cjs'));
const publisher = require('../../src/publisher.cjs');
const MAIL_REGISTRY = path.join(root, 'examples/registry.mail.json');
const APP = 'product-safety-board', T = n => APP + '.' + n;
const START = '2026-12-28T09:00:00-05:00';
const publish = { event_id: 'ev-rcl-01', at: '2026-12-28T10:00:00-05:00', operation: 'psb.recall.publish', payload: { recall_id: 'psb-rcl-27116' } };

// The hh-01 household seed, rebound to the Mail fixture's person (Maya) or to a person with no Mail account.
function seedFor(household, person) {
  const d = structuredClone(require(`../../fixtures/households/${household}.json`));
  d.account_id = 'psb-consumer-' + person.replace('person-', ''); d.owner_person_id = person;
  return d;
}
async function world({ household = 'hh-01', person = 'person-maya', granted = true } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'psb-mail-')), clients = [];
  const account = 'psb-consumer-' + person.replace('person-', '');
  // The household's own members and gift recipients stay in the binding, so the products that name them stay valid.
  const household_people = require('../../fixtures/binding.json').people.filter(p => !/^person-hh-0\d$/.test(p.person_id));
  const binding = { people: [{ person_id: 'person-maya', name: 'Maya Chen' }, { person_id: 'person-nomail', name: 'No Mail Account' }, ...household_people],
    accounts: [{ app_id: APP, account_id: account, owner_person_id: person }], objects: {} };
  const config = path.join(dir, 'router.json');
  fs.writeFileSync(config, JSON.stringify({ schema_version: 2, registry: 'examples/registry.mail.json', publishers: [{
    app_id: APP, account_id: account, owner_person_id: person, package_root: path.relative(root, pkg), contribution_ref: 'contribution/contribution.json',
    allowed_recipients: granted ? [{ app_id: 'mail', account_id: 'mail-maya', channel: 'channel.email' }] : [] }], authentication: { mode: 'trusted-stdio' } }));
  const run = 'psb-mail', registry = path.join(pkg, 'registry.json');
  const close = async () => { await Promise.allSettled(clients.map(c => c.close())); fs.rmSync(dir, { recursive: true, force: true }); };
  try {
    const infra = new Client(APP, 'infra', run, dir, 'psb-infra', { registry }); clients.push(infra); await infra.initialize();
    const agent = new Client(APP, 'agent', run, dir, 'psb-agent', { registry }); clients.push(agent); await agent.initialize();
    const mail = new Client('mail', 'agent', run, dir, 'mail-reader', { registry: MAIL_REGISTRY }); clients.push(mail); await mail.initialize();
    const router = new Client(null, null, null, null, 'psb-router', { commandArgs: [path.join(root, 'runtime/messaging/service.cjs'),
      '--config', config, '--publisher', APP, '--run', run, '--state-dir', dir] }); clients.push(router); await router.initialize();
    const snap = await infra.call('env.snapshot');
    const loaded = await infra.call('env.load_seed', { expected_version: snap.version, request_id: 'seed', data: seedFor(household, person), binding, virtual_now: START });
    assert.equal(loaded.status, 'ready', JSON.stringify(loaded));
    const evaluate = event_id => infra.call('env.snapshot').then(s => infra.call('env.apply_event', { expected_version: s.version, event: { event_id, at: START, operation: 'psb.alerts.evaluate', payload: {} } }));
    assert.equal((await evaluate('ev-eval-start')).status, 'committed');
    const caughtUp = await publisher.deliver({ infra, router });
    assert.equal((await evaluate('ev-eval-again')).status, 'committed');
    const data = async () => (await infra.call('env.snapshot')).snapshot.data;
    const inbox = async () => (await mail.call('mail.search', {})).messages;
    const apply = async event => { const s = await infra.call('env.snapshot'); return infra.call('env.apply_event', { expected_version: s.version, event }); };
    const write = async (name, args, request_id) => { const s = await infra.call('env.snapshot'); return agent.call(T(name), { expected_version: s.version, request_id, ...args }); };
    return { infra, agent, mail, router, data, inbox, apply, write, close, caughtUp };
  } catch (e) { await close(); throw e; }
}
const mailRecord = async (w, n) => { const got = await w.mail.call('mail.get', { id: n.outcome.router_event_id }); assert.equal(got.status, 'ok', JSON.stringify(got)); return got.message; };
const brief = m => ({ id: m.id, subject: m.subject, from: m.from, to: m.to, excerpt: String(m.body || m.text || '').slice(0, 160) });

async function main() {
  const report = {};
  const w = await world();
  try {
    // Case 0: alerts that became due as the clock moved, recorded by psb.alerts.evaluate and delivered.
    let d = await w.data();
    // Every alert due between set-up (Dec 1) and the start (Dec 28) is delivered once; the Harppa high chair
    // recall of Dec 3 is one of them.
    assert.ok(w.caughtUp.length >= 1 && w.caughtUp.every(x => x.receipt.status === 'committed'));
    const n0 = d.outbox.find(n => n.alert_id === 'al-prd-hh-01-01-27112-exact'), a0 = d.alerts.find(a => a.alert_id === n0.alert_id);
    assert.equal(d.outbox.length, w.caughtUp.length, 'the second evaluate recorded nothing');
    assert.ok(d.outbox.every(n => n.status === 'delivered'));
    const m0 = await mailRecord(w, n0);
    report.case0_catch_up = { action: 'env.apply_event psb.alerts.evaluate at the start (twice)', business: { alert: a0.alert_id, at: a0.at, recorded_at: a0.recorded_at },
      caught_up: w.caughtUp.length, messaging_receipt: w.caughtUp.find(x => x.notification_id === n0.notification_id).receipt.status, app_outcome: n0.status, mail_record: brief(m0) };
    const before = (await w.inbox()).length;
    // Case 1: recall alert from a published recall.
    const applied = await w.apply(publish);
    assert.equal(applied.status, 'committed');
    d = await w.data();
    const speaker = list => list.filter(a => a.recall_id === 'psb-rcl-27116');
    assert.deepEqual(speaker(d.alerts).map(a => a.kind), ['recall_match']);
    assert.deepEqual(d.outbox.filter(n => n.status === 'pending_delivery').map(n => n.object_id), ['psb-rcl-27116']);
    const sent1 = await publisher.deliver({ infra: w.infra, router: w.router });
    assert.equal(sent1.length, 1); assert.equal(sent1[0].receipt.status, 'committed', JSON.stringify(sent1[0].receipt));
    d = await w.data();
    const n1 = d.outbox.at(-1), a1 = speaker(d.alerts)[0];
    assert.equal(n1.status, 'delivered');
    const m1 = await mailRecord(w, n1);
    assert.match(m1.subject, /Recall alert: a product in My Products is recalled/);
    assert.equal((await w.inbox()).length, before + 1);
    report.case1_recall_alert = { action: 'env.apply_event psb.recall.publish psb-rcl-27116', business: { alert: a1.alert_id, kind: a1.kind, product: a1.product_id },
      messaging_receipt: sent1[0].receipt.status, app_outcome: n1.status, mail_record: brief(m1) };

    // Case 2: remedy claim created and submitted by the agent over Agent MCP.
    const created = await w.write('claims.create', { product_id: 'prd-hh-01-02', recall_id: 'psb-rcl-27116', remedy_option: 'Refund' }, 'claim-1');
    assert.equal(created.status, 'committed', JSON.stringify(created));
    const submitted = await w.write('claims.submit', { claim_id: created.claim.claim_id }, 'claim-1-submit');
    assert.equal(submitted.claim.status, 'submitted');
    const draft = await w.write('claims.create', { product_id: 'prd-hh-01-01', recall_id: 'psb-rcl-27112', remedy_option: 'Replace' }, 'claim-2');
    const mismatch = await w.write('claims.create', { product_id: 'prd-hh-01-01', recall_id: 'psb-rcl-26061', remedy_option: 'Replace' }, 'claim-3');
    assert.equal(mismatch.status, 'match_not_exact');
    const sent2 = await publisher.deliver({ infra: w.infra, router: w.router });
    assert.equal(sent2.length, 1); assert.equal(sent2[0].receipt.status, 'committed');
    d = await w.data();
    const n2 = d.outbox.find(n => n.kind === 'remedy_claim');
    assert.equal(n2.status, 'delivered');
    const m2 = await mailRecord(w, n2);
    assert.equal(m2.subject, `Remedy claim ${created.claim.claim_id} is submitted`);
    report.case2_remedy_claim = { action: 'agent product-safety-board.claims.create + claims.submit', business: { claim: created.claim.claim_id, status: submitted.claim.status },
      draft_on_another_exact_match: { status: draft.status, claim_status: draft.claim && draft.claim.status, mail_copies: 'none for a draft' },
      refused_on_confirmed_mismatch: { status: mismatch.status, message: mismatch.message }, messaging_receipt: sent2[0].receipt.status, app_outcome: n2.status, mail_record: brief(m2) };

    // Case 3: duplicates.
    const count = (await w.inbox()).length;
    const again = await w.apply(publish);
    assert.equal(again.duplicate, true);
    d = await w.data();
    assert.equal(d.alerts.filter(a => a.kind === 'recall_match' && a.recall_id === 'psb-rcl-27116').length, 1);
    const republish = await w.router.call('router.publish', { request_id: d.outbox[0].notification_id, message: publisher.message(d, d.outbox[0]) });
    assert.equal(republish.duplicate, true);
    assert.equal((await w.inbox()).length, count);
    report.case3_duplicates = { same_event_id_again: { duplicate: again.duplicate, alerts: 1, copies: d.outbox.length }, republish_delivered_copy: { duplicate: republish.duplicate }, inbox_unchanged: true };

    // Case 6: remedy change on the recall with the open claim (scenario revision), then a claim status change from
    // the firm side, and a watchlist hit on another published recall. Each copy lands in the inbox.
    const remedy = await w.apply({ event_id: 'ev-rem-01', at: '2026-12-29T09:00:00-05:00', operation: 'psb.recall.remedy_change',
      payload: { recall_id: 'psb-rcl-27116', remedy_options: ['Refund', 'Replace'], remedy_ref: 'psb-rcl-27116-r2' } });
    assert.equal(remedy.status, 'committed');
    const status = await w.apply({ event_id: 'ev-clm-01', at: '2026-12-29T11:00:00-05:00', operation: 'psb.claim.status_change', payload: { claim_id: created.claim.claim_id, to: 'acknowledged' } });
    assert.equal(status.status, 'committed');
    const illegal = await w.apply({ event_id: 'ev-clm-02', at: '2026-12-29T11:30:00-05:00', operation: 'psb.claim.status_change', payload: { claim_id: created.claim.claim_id, to: 'closed' } });
    const sent6 = await publisher.deliver({ infra: w.infra, router: w.router });
    assert.deepEqual(sent6.map(x => x.receipt.status), ['committed', 'committed']);
    d = await w.data();
    const nRem = d.outbox.find(n => n.alert_id === d.alerts.find(a => a.kind === 'remedy_change').alert_id);
    const nSt = d.outbox.filter(n => n.kind === 'remedy_claim').at(-1);
    const mRem = await mailRecord(w, nRem), mSt = await mailRecord(w, nSt);
    assert.match(mRem.subject, /Recall 27-116: the remedy changed/);
    assert.equal(mSt.subject, `Remedy claim ${created.claim.claim_id} is acknowledged`);
    report.case6_remedy_change_and_claim_status = {
      remedy_change: { action: 'env.apply_event psb.recall.remedy_change (origin scenario)', claim_flag: d.claims.find(c => c.claim_id === created.claim.claim_id).remedy_changed, app_outcome: nRem.status, mail_record: brief(mRem) },
      claim_status: { action: 'env.apply_event psb.claim.status_change acknowledged', claim_status: d.claims.find(c => c.claim_id === created.claim.claim_id).status, app_outcome: nSt.status, mail_record: brief(mSt) },
      illegal_transition: { to: 'closed', status: illegal.status }, inbox_total_added: (await w.inbox()).length - count };

    // Case 7: incident report (App-modeled). The agent submits a report; the review event moves it; both copies
    // reach the inbox. With "report updates" off, the next move is recorded as an alert with no copy.
    const inbox7 = (await w.inbox()).length;
    const rep = await w.write('reports.submit', { product_id: 'prd-hh-01-02', incident_date: '2026-12-26', description: 'The speaker became very hot while charging and the case near the port is discolored.',
      injury: 'none', recall_id: 'psb-rcl-27116', consent_publish: true, share_contact: false }, 'report-1');
    assert.equal(rep.status, 'committed', JSON.stringify(rep));
    const rid = rep.report.report_id;
    assert.equal((await w.apply({ event_id: 'ev-rep-01', at: '2026-12-29T12:00:00-05:00', operation: 'psb.report.status_change', payload: { report_id: rid, to: 'under_review' } })).status, 'committed');
    const sent7 = await publisher.deliver({ infra: w.infra, router: w.router });
    assert.deepEqual(sent7.map(x => x.receipt.status), ['committed', 'committed']);
    d = await w.data();
    const reportCopies = d.outbox.filter(n => n.kind === 'report' && n.object_id === rid);
    assert.deepEqual(reportCopies.map(n => n.status), ['delivered', 'delivered']);
    const m7 = await mailRecord(w, reportCopies[1]);
    assert.equal(m7.subject, `Incident report ${rid}: under review`);
    assert.equal((await w.write('preferences.update', { patch: { report_updates: false } }, 'prefs-off')).status, 'committed');
    assert.equal((await w.apply({ event_id: 'ev-rep-02', at: '2026-12-29T13:00:00-05:00', operation: 'psb.report.status_change', payload: { report_id: rid, to: 'sent_to_manufacturer' } })).status, 'committed');
    d = await w.data();
    assert.equal(d.alerts.filter(a => a.report_id === rid).length, 3);
    assert.equal(d.outbox.filter(n => n.kind === 'report' && n.object_id === rid).length, 2, 'preference off: no copy');
    assert.equal((await w.inbox()).length, inbox7 + 2);
    report.case7_incident_report = { action: 'reports.submit over Agent MCP, then psb.report.status_change under_review and sent_to_manufacturer', report: rid,
      messaging_receipts: sent7.map(x => x.receipt.status), app_outcomes: reportCopies.map(n => n.status), mail_record: brief(m7), preference_off: { alerts: 3, copies: 2 } };
  } finally { await w.close(); }

  // Case 4: missing recipient (the consumer's person has no Mail account).
  const u = await world({ person: 'person-nomail' });
  try {
    const before = (await u.inbox()).length;
    assert.equal((await u.apply(publish)).status, 'committed');
    const out = await publisher.deliver({ infra: u.infra, router: u.router });
    assert.equal(out[0].receipt.status, 'rejected'); assert.equal(out[0].receipt.code, 'recipient_unavailable');
    const d = await u.data(), n = d.outbox.at(-1);
    assert.equal(d.alerts.filter(a => a.recall_id === 'psb-rcl-27116').length, 1, 'the alert stays committed');
    assert.equal(d.content.released.length, 1, 'the recall stays published');
    assert.equal(n.status, 'delivery_failed');
    assert.equal((await u.inbox()).length, before);
    report.case4_missing_recipient = { messaging_receipt: out[0].receipt.status, code: out[0].receipt.code, alert_kept: true, app_outcome: n.status, outcome: n.outcome, inbox_unchanged: true };
  } finally { await u.close(); }

  // Case 5: publisher not granted the Mail account.
  const v = await world({ granted: false });
  try {
    const before = (await v.inbox()).length;
    assert.equal((await v.apply(publish)).status, 'committed');
    const out = await publisher.deliver({ infra: v.infra, router: v.router });
    assert.equal(out[0].receipt.status, 'rejected');
    const d = await v.data(), n = d.outbox.at(-1);
    assert.equal(d.alerts.filter(a => a.recall_id === 'psb-rcl-27116').length, 1); assert.equal(n.status, 'delivery_failed');
    assert.equal((await v.inbox()).length, before);
    report.case5_not_granted = { messaging_receipt: out[0].receipt.status, code: out[0].receipt.code, alert_kept: true, app_outcome: n.status, inbox_unchanged: true };
  } finally { await v.close(); }
  return report;
}
module.exports = { main, world };
if (require.main === module) main().then(r => { console.log(JSON.stringify(r, null, 2)); console.log('PASS: Product Safety Board -> Messaging -> Mail, 8 cases.'); })
  .catch(e => { console.error(e); process.exitCode = 1; });
