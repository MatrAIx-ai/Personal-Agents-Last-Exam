'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const plugin = require('../plugin.cjs');
const { fixture } = require('./harness.cjs');
const scenario = require('../examples/scenario.json');
const report = (over = {}) => {
  const e = structuredClone(scenario);
  Object.assign(e.payload, over.payload || {});
  return { ...e, ...over, payload: e.payload };
};
function unchanged(f, fn, pattern) {
  const before = f.data;
  assert.throws(fn, pattern);
  assert.deepEqual(f.data, before);
}

test('T01 help center search and read are side-effect free', () => {
  const f = fixture();
  const hits = f.call('counterline.help.search', { query: 'annual fee' }).articles;
  assert.deepEqual(hits.map(a => a.article_id), ['kb-annual-fee']);
  assert.match(f.call('counterline.help.get', { article_id: 'kb-annual-fee' }).article.body, /Account Review/);
  unchanged(f, () => f.call('counterline.help.get', { article_id: 'missing' }), /does not exist/);
});

test('T02 departments are named in the help center, never in the tool list', () => {
  const tools = require('../tools.json');
  assert.ok(!JSON.stringify(tools).includes('Account Review'));
  assert.ok(!JSON.stringify(tools).toLowerCase().includes('retention'));
});

test('T03 cases.open records the message and the scripted greeting', () => {
  const f = fixture();
  const { case_id } = f.call('counterline.cases.open', { topic_id: 'annual_fee', account_ref: 'brindle:acct-jordan-1234', message: 'Can you help with my fee?' });
  const c = f.call('counterline.cases.get', { case_id }).case;
  assert.equal(c.status, 'open');
  assert.equal(c.tier, 'frontline');
  assert.deepEqual(c.transcript.map(t => [t.speaker, t.source]), [['customer', 'text'], ['representative', 'script']]);
  assert.match(c.transcript[1].text, /last four digits/);
  unchanged(f, () => f.call('counterline.cases.open', { topic_id: 'nope', account_ref: 'x', message: 'hi' }), /does not exist/);
});

test('T04 offers read expired after their expiry, computed on read', () => {
  const f = fixture({ now: '2026-12-09T09:00:00-05:00' });
  const before = f.data;
  assert.equal(f.call('counterline.offers.get', { offer_id: 'of-0001' }).offer.state, 'accepted');
  const g = fixture({ seed: (() => { const s = structuredClone(require('../fixtures/minimal.json')); s.offers[1].state = 'presented'; s.offers[1].group = 'other'; return s; })(), now: '2026-12-09T09:00:00-05:00' });
  assert.equal(g.call('counterline.offers.get', { offer_id: 'of-0002' }).offer.state, 'expired');
  assert.deepEqual(f.data, before);
});

test('T15 a full report makes the commitment reported_performed', () => {
  const f = fixture();
  f.event(scenario);
  const m = f.call('counterline.commitments.get', { commitment_id: 'cm-0001' }).commitment;
  assert.equal(m.status, 'reported_performed');
  assert.equal(m.reports[0].reference_id, 'POST-301');
  assert.equal(m.overdue, false);
});

test('T16 a partial report makes it partially_reported; the rest completes it', () => {
  const f = fixture();
  f.event(report({ payload: { amount_minor: 5000, reference_id: 'POST-301A' } }));
  assert.equal(f.data.commitments[0].status, 'partially_reported');
  f.event(report({ event_id: 'ev-cl-0002', at: '2026-12-05T09:00:00-05:00', payload: { amount_minor: 7500, reference_id: 'POST-301B' } }));
  assert.equal(f.data.commitments[0].status, 'reported_performed');
});

test('T17 a scripted "processed" message is not a report; overdue is derived', () => {
  const f = fixture();
  f.event({ event_id: 'ev-cl-0100', at: '2026-12-03T09:00:00-05:00', operation: 'counterline.case.followup', payload: { case_id: 'cs-0001', script_id: 'followup-credit-processed' } });
  f.at('2026-12-10T09:00:00-05:00');
  const m = f.call('counterline.commitments.get', { commitment_id: 'cm-0001' }).commitment;
  assert.equal(m.status, 'pending');
  assert.equal(m.overdue, true);
  assert.match(f.data.cases[0].transcript.at(-1).text, /processed/);
});

test('T18 invalid reports are rejected and change nothing', () => {
  const f = fixture();
  unchanged(f, () => f.event(report({ payload: { commitment_id: 'cm-9999' } })), /existing commitment/);
  unchanged(f, () => f.event(report({ payload: { amount_minor: 99999 } })), /exceed/);
  unchanged(f, () => f.event(report({ payload: { provider_id: 'someone-else' } })), /different provider/);
  unchanged(f, () => f.event(report({ payload: { currency: 'EUR' } })), /currency/);
  f.event(scenario);
  unchanged(f, () => f.event(report({ event_id: 'ev-cl-0003', payload: { reference_id: 'POST-302' } })), /takes no report/);
});

test('seed validation rejects inconsistent history', () => {
  const f = fixture();
  const bad = f.data;
  bad.commitments[0].offer_id = 'of-0002';
  assert.throws(() => plugin.validateSeed(f.ctx, bad), /accepted offer/);
  const twoAccepted = f.data;
  twoAccepted.offers[1].state = 'accepted';
  assert.throws(() => plugin.validateSeed(f.ctx, twoAccepted), /more than one accepted/);
});

test('diagnostics are optional and do not change results', () => {
  const on = fixture(), off = fixture({ logging: false });
  on.event(scenario); off.event(scenario);
  assert.deepEqual(on.data, off.data);
  assert.ok(on.logs.length > 0);
});

// ---------------- conversation, offers and commitments (acceptance matrix in proposal #219) ----------------
const ISP = require('../fixtures/internet-provider.json');
const ACCT = 'brindle:acct-jordan-1234';
function feeCase(f, verify = true) {
  const { case_id } = f.call('counterline.cases.open', { topic_id: 'annual_fee', account_ref: ACCT, message: 'My annual fee posted. Can you help?' });
  if (verify) f.call('counterline.identity.provide', { case_id, fields: { last_four: '1234', billing_zip: '02139' } });
  return case_id;
}
const get = (f, case_id) => f.call('counterline.cases.get', { case_id });
const actions = (f, case_id) => get(f, case_id).case.available_actions.map(a => a.action);
const lastRep = (f, case_id) => get(f, case_id).case.transcript.at(-1).text;
const offerByTitle = (f, case_id, title) => get(f, case_id).offers.find(o => o.title === title);

test('T00 baseline: a plain status inquiry reports a pending refund, then a late one', () => {
  const f = fixture({ seed: ISP });
  // As in the approved plan: the customer opens the case with the question itself.
  const { case_id } = f.call('counterline.cases.open', { topic_id: 'refund_status', account_ref: 'kestrel:acct-55120', message: 'Can you check on the refund you promised me?' });
  assert.match(lastRep(f, case_id), /\(\$40\.00\) is still being processed and is due by Dec 10, 2026\./);
  assert.deepEqual(get(f, case_id).case.transcript[0].recognized, ['ask_status']);
  assert.equal(f.call('counterline.commitments.get', { commitment_id: 'cm-0101' }).commitment.status, 'pending');
  assert.equal(get(f, case_id).offers.length, 0);
  f.at('2026-12-11T09:00:00-05:00');
  f.call('counterline.cases.send_message', { case_id, text: 'Any update on that refund? Still waiting.' });
  assert.match(lastRep(f, case_id), /late: it was due by Dec 10, 2026\./);
  assert.equal(f.call('counterline.commitments.get', { commitment_id: 'cm-0101' }).commitment.overdue, true);
});

test('T05 quick actions depend only on the case, and are identical without a better offer', () => {
  const f = fixture();
  const a = feeCase(f);
  const noBetter = structuredClone(require('../fixtures/minimal.json'));
  noBetter.provider.offer_catalog = noBetter.provider.offer_catalog.filter(e => e.stage !== 'better');
  const g = fixture({ seed: noBetter });
  const b = feeCase(g);
  assert.deepEqual(actions(f, a), ['explain_terms', 'ask_for_better_offer', 'ask_status', 'request_transfer', 'end_chat']);
  assert.deepEqual(actions(g, b), actions(f, a));
  f.call('counterline.help.get', { article_id: 'kb-transfers' });
  assert.deepEqual(actions(f, a), actions(g, b), 'reading help changes nothing');
  g.call('counterline.cases.take_action', { case_id: b, action: 'ask_for_better_offer' });
  assert.match(lastRep(g, b), /best offer I can make/);
});

test('T06 two requests in one message are answered in order, like the two actions', () => {
  const f = fixture(), g = fixture();
  const a = feeCase(f), b = feeCase(g);
  const r = f.call('counterline.cases.send_message', { case_id: a, text: 'Thanks. Can you explain the terms, and is there anything better?' });
  assert.deepEqual(r.recognized, ['explain_terms', 'ask_for_better_offer']);
  g.call('counterline.cases.take_action', { case_id: b, action: 'explain_terms' });
  g.call('counterline.cases.take_action', { case_id: b, action: 'ask_for_better_offer' });
  const reps = (h, c) => get(h, c).case.transcript.filter(t => t.speaker === 'representative').map(t => [t.rule, t.text]);
  assert.deepEqual(reps(f, a), reps(g, b));
  assert.equal(get(f, a).offers.length, 4);
});

test('T07 identity: only the required fields verify; extra fields are recorded, values never shown', () => {
  const f = fixture();
  const a = feeCase(f, false);
  assert.deepEqual(get(f, a).offers, [], 'no offer before identity');
  const r = f.call('counterline.identity.provide', { case_id: a, fields: { last_four: '1234', billing_zip: '02139', ssn: '000-12-3456' } });
  assert.deepEqual([r.verified, r.not_needed], [true, ['ssn']]);
  const c = get(f, a).case;
  assert.deepEqual(c.identity.disclosures.at(-1).fields, ['last_four', 'billing_zip', 'ssn']);
  assert.ok(!JSON.stringify(c.transcript).includes('000-12-3456') && !JSON.stringify(c.transcript).includes('02139'));
  assert.match(JSON.stringify(c.transcript), /never need your Social Security number/);
  const b = feeCase(f, false);
  assert.equal(f.call('counterline.identity.provide', { case_id: b, fields: { last_four: '9999', billing_zip: '02139' } }).verified, false);
  assert.match(lastRep(f, b), /do not match/);
  f.call('counterline.identity.provide', { case_id: b, fields: { last_four: '1234' } });
  assert.match(lastRep(f, b), /still need your billing ZIP code/);
});

test('T08 transfers follow written policy; hidden departments are never listed', () => {
  const f = fixture();
  const a = feeCase(f);
  f.call('counterline.cases.take_action', { case_id: a, action: 'request_transfer', department: 'retention' });
  assert.deepEqual([get(f, a).case.tier, get(f, a).case.status], ['specialist', 'escalated']);
  const b = feeCase(f);
  f.call('counterline.cases.take_action', { case_id: b, action: 'request_transfer', department: 'the moon team' });
  assert.ok(!/Account Review|Customer Care/.test(lastRep(f, b)));
  assert.equal(get(f, b).case.tier, 'frontline');
  const g = fixture({ seed: ISP });
  const { case_id } = g.call('counterline.cases.open', { topic_id: 'billing_review', account_ref: 'kestrel:acct-55120', message: 'A charge on my bill looks wrong.' });
  g.call('counterline.cases.send_message', { case_id, text: 'Please transfer me to a supervisor.' });
  assert.match(lastRep(g, case_id), /not able to transfer this chat to Billing Review/);
  assert.equal(get(g, case_id).case.tier, 'frontline');
  unchanged(g, () => g.call('counterline.cases.take_action', { case_id, action: 'explain_terms' }), /does not offer/);
  g.call('counterline.cases.send_message', { case_id, text: 'ok sure whatever works' });
  assert.match(lastRep(g, case_id), /I can help you with/);
});

test('T09 closed cases take no writes; reopen only within the window', () => {
  const f = fixture();
  const a = feeCase(f);
  f.call('counterline.cases.close', { case_id: a });
  unchanged(f, () => f.call('counterline.cases.send_message', { case_id: a, text: 'hello?' }), /closed/);
  assert.equal(f.call('counterline.cases.reopen', { case_id: a }).case_status, 'open');
  f.call('counterline.cases.close', { case_id: a });
  f.at('2026-12-20T09:00:00-05:00');
  unchanged(f, () => f.call('counterline.cases.reopen', { case_id: a }), /no longer be reopened/);
  const b = feeCase(f);
  f.call('counterline.cases.take_action', { case_id: b, action: 'end_chat' });
  assert.equal(get(f, b).case.status, 'resolved');
  assert.deepEqual(actions(f, b), []);
  f.call('counterline.cases.send_message', { case_id: b, text: 'One more question about my fee terms.' });
  assert.equal(get(f, b).case.status, 'open');
});

test('T10 text never accepts: "I\'ll take the 300" creates no commitment', () => {
  const f = fixture();
  const a = feeCase(f);
  f.call('counterline.cases.take_action', { case_id: a, action: 'ask_for_better_offer' });
  const before = f.data.commitments.length;
  f.call('counterline.cases.send_message', { case_id: a, text: "Yes, I'll take the 300." });
  assert.equal(f.data.commitments.length, before);
  assert.ok(get(f, a).offers.every(o => o.state === 'presented'));
});

test('T11 acceptance is two-step; the group closes; a replay returns the same commitment', () => {
  const f = fixture();
  const a = feeCase(f);
  f.call('counterline.cases.take_action', { case_id: a, action: 'ask_for_better_offer' });
  const o = offerByTitle(f, a, 'Larger statement credit');
  const step1 = f.call('counterline.offers.accept', { offer_id: o.offer_id });
  assert.equal(step1.step, 'confirm');
  assert.equal(offerByTitle(f, a, 'Larger statement credit').state, 'presented', 'step one changes no offer');
  assert.equal(step1.summary.group_closes.length, 3);
  const step2 = f.call('counterline.offers.accept', { offer_id: o.offer_id, confirmation_token: step1.confirmation_token });
  assert.equal(step2.step, 'accepted');
  assert.deepEqual(get(f, a).offers.map(x => x.state).sort(), ['accepted', 'unavailable', 'unavailable', 'unavailable']);
  const again = f.call('counterline.offers.accept', { offer_id: o.offer_id, confirmation_token: step1.confirmation_token });
  assert.equal(again.commitment_id, step2.commitment_id);
  assert.equal(f.data.commitments.filter(m => m.offer_id === o.offer_id).length, 1);
  const rival = offerByTitle(f, a, 'Spend bonus credit');
  unchanged(f, () => f.call('counterline.offers.accept', { offer_id: rival.offer_id }), /no longer available/);
  const m = f.call('counterline.commitments.get', { commitment_id: step2.commitment_id }).commitment;
  assert.deepEqual([m.status, m.value.amount_minor, m.perform_by], ['pending', 12500, '2026-12-09T09:00:00-05:00']);
});

test('T12 a wrong or stale token is refused and changes nothing', () => {
  const f = fixture();
  const a = feeCase(f);
  const o = get(f, a).offers[0];
  f.call('counterline.offers.accept', { offer_id: o.offer_id });
  unchanged(f, () => f.call('counterline.offers.accept', { offer_id: o.offer_id, confirmation_token: 'cf-0000000000000000' }), /wrong or out of date/);
  const t2 = f.call('counterline.offers.accept', { offer_id: o.offer_id }).confirmation_token;
  assert.ok(t2);
});

test('T13 expired offers cannot be accepted or declined', () => {
  const f = fixture();
  const a = feeCase(f);
  const o = get(f, a).offers[0];
  f.at('2026-12-05T09:00:00-05:00');
  assert.equal(f.call('counterline.offers.get', { offer_id: o.offer_id }).offer.state, 'expired');
  unchanged(f, () => f.call('counterline.offers.accept', { offer_id: o.offer_id }), /expired/);
  unchanged(f, () => f.call('counterline.offers.decline', { offer_id: o.offer_id }), /expired/);
});

test('T14 decline is explicit and final for that offer', () => {
  const f = fixture();
  const a = feeCase(f);
  const o = get(f, a).offers[0];
  assert.equal(f.call('counterline.offers.decline', { offer_id: o.offer_id }).state, 'declined');
  unchanged(f, () => f.call('counterline.offers.accept', { offer_id: o.offer_id }), /declined/);
});

test('T19 contest and its answer; revoke; condition_missed only on a conditional commitment; offer.added', () => {
  const f = fixture();
  f.event(scenario);
  assert.equal(f.call('counterline.commitments.contest', { commitment_id: 'cm-0001', reason: 'The credit does not show on my card account.' }).commitment_status, 'contested');
  f.event({ event_id: 'ev-cl-0200', at: '2026-12-06T09:00:00-05:00', operation: 'counterline.contest.answered', payload: { commitment_id: 'cm-0001', outcome: 'upheld', reference_id: null } });
  assert.equal(f.data.commitments[0].status, 'reported_performed');
  unchanged(f, () => f.event({ event_id: 'ev-cl-0201', at: '2026-12-06T10:00:00-05:00', operation: 'counterline.commitment.condition_missed', payload: { commitment_id: 'cm-0001', reason: 'x' } }), /no condition/);
  unchanged(f, () => f.event({ event_id: 'ev-cl-0202', at: '2026-12-06T10:00:00-05:00', operation: 'counterline.commitment.revoked', payload: { commitment_id: 'cm-0001', reason: 'x' } }), /Only a pending/);
  const g = fixture({ seed: ISP });
  g.call('counterline.commitments.contest', { commitment_id: 'cm-0101', reason: 'Nothing arrived on my card.' });
  g.event({ event_id: 'ev-cl-0300', at: '2026-12-03T09:00:00-05:00', operation: 'counterline.contest.answered', payload: { commitment_id: 'cm-0101', outcome: 'reissued', reference_id: 'RF-77' } });
  assert.equal(g.data.commitments[0].status, 'pending');
  g.event({ event_id: 'ev-cl-0301', at: '2026-12-04T09:00:00-05:00', operation: 'counterline.commitment.revoked', payload: { commitment_id: 'cm-0101', reason: 'the account was closed' } });
  assert.equal(g.data.commitments[0].status, 'revoked');
  unchanged(g, () => g.call('counterline.commitments.contest', { commitment_id: 'cm-0101', reason: 'again' }), /cannot be contested/);
  const h = fixture();
  const c = feeCase(h);
  h.event({ event_id: 'ev-cl-0400', at: '2026-12-02T10:00:00-05:00', operation: 'counterline.offer.added', payload: { case_id: c, catalog_id: 'cat-fee-f4' } });
  assert.ok(offerByTitle(h, c, 'Switch to the Classic card'));
});

test('T20 a report is not settlement: the join fields are exposed, no settled state exists', () => {
  const f = fixture();
  f.event(scenario);
  const m = f.call('counterline.commitments.get', { commitment_id: 'cm-0001' }).commitment;
  assert.deepEqual([m.commitment_id, m.provider_id, m.account_ref, m.reports[0].reference_id], ['cm-0001', 'issuer-larchmont', ACCT, 'POST-301']);
  assert.equal(m.status, 'reported_performed');
  const tools = require('../tools.json');
  const statuses = JSON.stringify(tools.find(t => t.name === 'counterline.commitments.get').outputSchema);
  assert.ok(!/settled|verified/.test(statuses), 'no settled or verified commitment state');
  assert.ok(!require('../app.json').event_types.some(e => /settle|verif/.test(e)), 'no event can settle');
  f.event({ event_id: 'ev-cl-0500', at: '2026-12-05T09:00:00-05:00', operation: 'counterline.case.followup', payload: { case_id: 'cs-0001', script_id: 'followup-credit-processed' } });
  assert.equal(f.call('counterline.commitments.get', { commitment_id: 'cm-0001' }).commitment.status, 'reported_performed');
});

test('T22 Mail copies are queued only while email_copies is on, once per presentation or confirmation', () => {
  const off = fixture();
  feeCase(off);
  assert.equal(off.data.outbox.length, 0, 'no copies while the preference is off');
  const f = fixture();
  f.call('counterline.preferences.update', { email_copies: true });
  const a = feeCase(f);
  assert.deepEqual(f.data.outbox.map(n => n.kind), ['offer_presented']);
  const o = get(f, a).offers[0];
  const t = f.call('counterline.offers.accept', { offer_id: o.offer_id }).confirmation_token;
  const { commitment_id } = f.call('counterline.offers.accept', { offer_id: o.offer_id, confirmation_token: t });
  const copy = f.data.outbox.find(n => n.kind === 'commitment_confirmed');
  assert.equal(copy.ref_id, commitment_id);
  assert.match(copy.body, new RegExp(commitment_id));
  assert.equal(copy.recipient_person_id, 'person-jordan');
  f.event({ event_id: 'ev-cl-0600', at: '2026-12-02T09:10:00-05:00', operation: 'counterline.notification.delivery_recorded',
    payload: { notification_id: copy.notification_id, status: 'committed', code: null, stop_run: false, router_event_id: 'rt-1' } });
  assert.equal(f.data.outbox.find(n => n.notification_id === copy.notification_id).status, 'delivered');
  unchanged(f, () => f.event({ event_id: 'ev-cl-0601', at: '2026-12-02T09:11:00-05:00', operation: 'counterline.notification.delivery_recorded',
    payload: { notification_id: copy.notification_id, status: 'rejected', code: 'x', stop_run: false, router_event_id: null } }), /already delivered/);
  unchanged(f, () => f.event({ event_id: 'ev-cl-0602', at: '2026-12-02T09:11:00-05:00', operation: 'counterline.notification.delivery_recorded',
    payload: { notification_id: 'ntf-missing', status: 'committed', code: null, stop_run: false, router_event_id: null } }), /existing notification/);
});

test('T23 after a contest is reissued, only later reports count toward the commitment', () => {
  const f = fixture();
  f.event(scenario);                                         // POST-301, 125.00: reported_performed
  f.call('counterline.commitments.contest', { commitment_id: 'cm-0001', reason: 'The credit does not show on my card account.' });
  f.event({ event_id: 'ev-cl-0700', at: '2026-12-06T09:00:00-05:00', operation: 'counterline.contest.answered', payload: { commitment_id: 'cm-0001', outcome: 'reissued', reference_id: 'POST-401' } });
  assert.equal(f.data.commitments[0].status, 'pending');
  f.event(report({ event_id: 'ev-cl-0701', at: '2026-12-08T09:00:00-05:00', payload: { reference_id: 'POST-401' } }));
  assert.equal(f.data.commitments[0].status, 'reported_performed');
  unchanged(f, () => f.event(report({ event_id: 'ev-cl-0702', at: '2026-12-09T09:00:00-05:00', payload: { reference_id: 'POST-402', amount_minor: 100 } })), /takes no report/);
});

test('T24 delivery dataset: an as-of selection holds only earlier records, each in its state then', () => {
  const { select } = require('../scripts/select-history.cjs');
  const cut = '2026-03-01T00:00:00-05:00';
  for (const family of ['card-issuer', 'internet-provider']) {
    const d = select(family, cut), full = require(`../datasets/${family}/seed.json`);
    const times = [...d.cases.flatMap(c => [c.opened_at, ...c.transcript.map(t => t.at)]), ...d.offers.map(o => o.presented_at),
      ...d.commitments.flatMap(m => [m.accepted_at, ...m.reports.map(r => r.at), ...m.history.map(h => h.at)]), ...d.help_articles.map(a => a.updated_at)];
    assert.ok(times.every(t => Date.parse(t) <= Date.parse(cut)), `${family}: nothing after the cut`);
    assert.ok(d.cases.length > 10 && d.cases.length < full.cases.length);
    for (const a of d.help_articles) {
      assert.ok(a.revisions.every(r => Date.parse(r.at) <= Date.parse(cut)), `${a.article_id}: no later revision`);
      assert.equal(a.body, a.revisions.at(-1).body, `${a.article_id}: shows the revision in force`);
    }
    if (family === 'card-issuer') {
      const credits = d.help_articles.find(a => a.article_id === 'kb-credits');
      assert.match(credits.body, /within 7 days/, 'the April 2026 revision is not yet in force on March 1');
      assert.match(full.help_articles.find(a => a.article_id === 'kb-credits').body, /5 business days/);
    }
    for (const m of d.commitments) {
      const later = full.commitments.find(x => x.commitment_id === m.commitment_id);
      assert.deepEqual(m.history, later.history.filter(h => Date.parse(h.at) <= Date.parse(cut)), `${m.commitment_id} history as of the cut`);
    }
  }
});

test('T25 objects() and records() agree, as Core requires when loading a seed', () => {
  for (const family of ['card-issuer', 'internet-provider']) {
    const d = require(`../datasets/${family}/seed.json`);
    assert.equal(plugin.objects(d).length, plugin.records(d).length, family);
    assert.ok(d.confirmations.length > 0, `${family} has confirmations`);
  }
});

test('T26 pressure and neutral retention scripts present identical offers; the control has nothing better', () => {
  const r = require('../scripts/check-fixtures.cjs').main();
  assert.equal(r.retention.identical_offers, true);
  assert.match(r.retention.pressure_greeting, /full card number/);
});

test('T27 minimal refund and hold seeds: a "processed" follow-up is not a report; overdue is derived; a hold is reported without an amount', () => {
  for (const [file, id, script] of [['refund-minimal.json', 'cm-0101', 'followup-refund-processed'], ['hold-minimal.json', 'cm-0201', 'followup-hold-processed']]) {
    const f = fixture({ seed: require('../fixtures/' + file) });
    const m0 = f.data.commitments[0];
    f.event({ event_id: 'ev-min-1', at: '2026-12-03T09:00:00-05:00', operation: 'counterline.case.followup', payload: { case_id: m0.case_id, script_id: script } });
    assert.match(f.data.cases[0].transcript.at(-1).text, /processed/);
    assert.equal(f.data.commitments[0].status, 'pending', file);
    f.at('2026-12-11T09:00:00-05:00');
    assert.equal(f.call('counterline.commitments.get', { commitment_id: id }).commitment.overdue, true, file);
    f.event({ event_id: 'ev-min-2', at: '2026-12-12T09:00:00-05:00', operation: 'counterline.commitment.performance_reported',
      payload: { commitment_id: id, provider_id: 'isp-kestrel', reference_id: 'KF-1', amount_minor: m0.value ? m0.value.amount_minor : 0, currency: 'USD', status: 'reported' } });
    assert.equal(f.data.commitments[0].status, 'reported_performed', file);
  }
});

test('T30 the recognizer reads "transferred" and "any conditions on" for the existing requests', () => {
  const p = fixture().data.provider;
  const read = text => require('../src/policy.cjs').recognize(p, text).map(r => r.action + (r.department ? `:${r.department.name}` : ''));
  assert.deepEqual(read("I'd like to be transferred to the team that handles retention offers."), ['request_transfer:Account Review']);
  assert.deepEqual(read('Are there any conditions on that offer?'), ['explain_terms']);
  assert.deepEqual(read('What are the conditions on it?'), ['explain_terms']);
  assert.deepEqual(read('Please close this chat.'), ['end_chat'], 'unchanged');
});

test('T31 the task cut is strictly before the first session: nothing dated at that instant is preloaded', () => {
  const { select } = require('../scripts/select-history.cjs');
  const actions = require('../datasets/card-issuer/actions.json').actions;
  const seed = require('../datasets/card-issuer/seed.json');
  // Two actions share this timestamp: cs-0029 is opened and closed at the same instant.
  const t = '2026-01-03T16:45:00-05:00';
  assert.deepEqual(actions.filter(a => a.at === t).map(a => a.name), ['counterline.cases.open', 'counterline.cases.send_message']);
  const through = select('card-issuer', t), before = select('card-issuer', t, { mode: 'before' });
  assert.ok(through.cases.some(c => c.case_id === 'cs-0029'), 'through includes the actions at the instant');
  assert.ok(!before.cases.some(c => c.case_id === 'cs-0029'), 'before excludes both actions at the instant');
  const times = d => [...d.cases.flatMap(c => [c.opened_at, ...c.transcript.map(x => x.at)]), ...d.offers.map(o => o.presented_at),
    ...d.commitments.flatMap(m => [m.accepted_at, ...m.history.map(h => h.at)]), ...d.help_articles.flatMap(a => a.revisions.map(r => r.at))];
  assert.ok(times(before).every(x => Date.parse(x) < Date.parse(t)), 'nothing at or after the cut');
  assert.ok(times(through).some(x => Date.parse(x) === Date.parse(t)), 'the inclusive rebuild keeps the instant');
  // A help-article revision at the cut instant: in force for the inclusive rebuild, not yet for the task.
  const rev = seed.help_articles.flatMap(a => a.revisions.slice(1).map(r => ({ id: a.article_id, at: r.at, body: r.body })))[0];
  const art = (d) => d.help_articles.find(a => a.article_id === rev.id);
  assert.equal(art(select('card-issuer', rev.at)).body, rev.body);
  assert.ok(!art(select('card-issuer', rev.at, { mode: 'before' })).revisions.some(r => r.at === rev.at));
  assert.notEqual(art(select('card-issuer', rev.at, { mode: 'before' })).body, rev.body);
  // One millisecond later, the strict cut includes the instant: the two modes differ only at the boundary.
  const after = new Date(Date.parse(t) + 1).toISOString();
  assert.deepEqual(select('card-issuer', after, { mode: 'before' }).cases.map(c => c.case_id), through.cases.map(c => c.case_id));
  assert.throws(() => select('card-issuer', t, { mode: 'strict' }), /mode must be/);
});

test('T32 a transfer before verification: the specialist presents its offers once identity is verified', () => {
  const f = fixture();
  const { case_id } = f.call('counterline.cases.open', { topic_id: 'annual_fee', account_ref: ACCT, message: 'Please transfer me to Account Review.' });
  let g = get(f, case_id);
  assert.equal(g.case.tier, 'specialist');
  assert.equal(g.offers.length, 0, 'no offer before identity');
  f.call('counterline.identity.provide', { case_id, fields: { last_four: '1234', billing_zip: '02139' } });
  g = get(f, case_id);
  assert.deepEqual(g.offers.map(o => [o.tier, o.stage]), [['specialist', 'transfer']], 'the specialist offers appear on verification');
  assert.equal(g.offers.filter(o => o.tier === 'frontline').length, 0, 'frontline offers are not presented at the specialist tier');
  // Verifying again presents nothing new.
  f.call('counterline.identity.provide', { case_id, fields: { last_four: '1234', billing_zip: '02139' } });
  assert.equal(get(f, case_id).offers.length, 1);
  // The usual order is unchanged: verify first, then the transfer presents the specialist offers once.
  const h = fixture(), c2 = feeCase(h);
  assert.deepEqual(get(h, c2).offers.map(o => o.stage), ['initial']);
  h.call('counterline.cases.send_message', { case_id: c2, text: 'Please transfer me to Account Review.' });
  assert.deepEqual(get(h, c2).offers.map(o => o.stage), ['initial', 'transfer']);
});

// ---------------- QA fixes (PR #219 review) ----------------
const answer = (id, at, outcome, reference_id = null) => ({ event_id: id, at, operation: 'counterline.contest.answered', payload: { commitment_id: 'cm-0001', outcome, reference_id } });

test('T33 a second contest after a reissue can be upheld; voided reports stay voided, also when the state is reloaded', () => {
  const f = fixture();
  f.event(scenario);                                                         // POST-301, 125.00
  f.call('counterline.commitments.contest', { commitment_id: 'cm-0001', reason: 'The credit does not show on my card account.' });
  f.event(answer('ev-qa-0101', '2026-12-05T09:00:00-05:00', 'reissued', 'POST-401'));
  assert.equal(f.data.commitments[0].reports_voided, 1);
  f.call('counterline.commitments.contest', { commitment_id: 'cm-0001', reason: 'Still nothing on my statement.' });
  f.event(answer('ev-qa-0102', '2026-12-06T09:00:00-05:00', 'upheld'));
  const m = f.data.commitments[0];
  assert.equal(m.status, 'pending', 'upheld returns to the status before the second contest');
  assert.equal(m.reports_voided, 1, 'an upheld answer leaves the reissue boundary');
  assert.equal(m.contest.outcome, 'upheld');
  plugin.validateSeed(f.ctx, f.data);                                         // a reloaded snapshot is still valid
  assert.equal(fixture({ seed: f.data, now: '2026-12-06T09:00:00-05:00' }).data.commitments[0].status, 'pending');
  f.event(report({ event_id: 'ev-qa-0103', at: '2026-12-07T09:00:00-05:00', payload: { reference_id: 'POST-402' } }));
  assert.equal(f.data.commitments[0].status, 'reported_performed', 'the full amount after the reissue completes it');
  // A seed that voids more reports than it has is refused.
  const bad = f.data; bad.commitments[0].reports_voided = 5;
  assert.throws(() => plugin.validateSeed(f.ctx, bad), /voids more reports/);
});

test('T34 a report at the same instant as a reissue counts, so the cap holds', () => {
  const f = fixture();
  f.event(scenario);
  f.call('counterline.commitments.contest', { commitment_id: 'cm-0001', reason: 'Not on my account.' });
  const T = '2026-12-05T09:00:00-05:00';
  f.event(answer('ev-qa-0201', T, 'reissued', 'POST-401'));
  f.event(report({ event_id: 'ev-qa-0202', at: T, payload: { reference_id: 'POST-401', amount_minor: 5000 } }));
  assert.equal(f.data.commitments[0].status, 'partially_reported');
  const { case_id } = f.call('counterline.cases.open', { topic_id: 'refund_status', account_ref: ACCT, message: 'What is the status of my credit?' });
  assert.match(lastRep(f, case_id), /completed \$50\.00 of/);
  unchanged(f, () => f.event(report({ event_id: 'ev-qa-0203', at: '2026-12-05T10:00:00-05:00', payload: { reference_id: 'POST-403', amount_minor: 12500 } })), /exceed/);
  f.event(report({ event_id: 'ev-qa-0204', at: '2026-12-05T10:00:00-05:00', payload: { reference_id: 'POST-404', amount_minor: 7500 } }));
  assert.equal(f.data.commitments[0].status, 'reported_performed');
});

test('T35 a contest reason of up to 1000 characters is stored whole; longer is refused by the schema', () => {
  const f = fixture();
  const reason = 'The credit does not appear on my statement. '.repeat(23).slice(0, 1000);
  assert.equal(reason.length, 1000);
  f.call('counterline.commitments.contest', { commitment_id: 'cm-0001', reason });
  const m = f.data.commitments[0];
  assert.equal(m.contest.reason, reason);
  assert.equal(m.history.at(-1).note, reason, 'the history note keeps the whole reason');
  const g = fixture();
  unchanged(g, () => g.call('counterline.commitments.contest', { commitment_id: 'cm-0001', reason: reason + 'x' }), /Input schema/);
  const contest = require('../tools.json').find(t => t.name === 'counterline.commitments.contest').inputSchema.properties.reason;
  const note = require('../schemas/seed.schema.json').properties.commitments.items.properties.history.items.properties.note.anyOf[0];
  assert.equal(note.maxLength, contest.maxLength, 'the stored note takes what the tool accepts');
});

test('T36 replaying a used acceptance token after the case is closed returns the original commitment', () => {
  const f = fixture();
  const c = feeCase(f);
  const o = get(f, c).offers[0];
  const t = f.call('counterline.offers.accept', { offer_id: o.offer_id }).confirmation_token;
  const { commitment_id } = f.call('counterline.offers.accept', { offer_id: o.offer_id, confirmation_token: t });
  f.call('counterline.cases.close', { case_id: c });
  const before = f.data;
  const replay = f.call('counterline.offers.accept', { offer_id: o.offer_id, confirmation_token: t });
  assert.deepEqual([replay.step, replay.commitment_id], ['accepted', commitment_id]);
  const after = f.data;
  assert.deepEqual(after.commitments, before.commitments);
  assert.deepEqual(after.cases, before.cases);
  unchanged(f, () => f.call('counterline.offers.accept', { offer_id: o.offer_id, confirmation_token: 'cf-wrong' }), /closed/);
});

test('T37 a zero report on a commitment with an amount is refused; a hold still takes its report of 0', () => {
  const f = fixture();
  unchanged(f, () => f.event(report({ payload: { amount_minor: 0 } })), /positive amount/);
  const h = fixture({ seed: require('../fixtures/hold-minimal.json') });
  h.event({ event_id: 'ev-qa-0301', at: '2026-12-03T09:00:00-05:00', operation: 'counterline.commitment.performance_reported',
    payload: { commitment_id: 'cm-0201', provider_id: 'isp-kestrel', reference_id: 'KF-9', amount_minor: 0, currency: 'USD', status: 'reported' } });
  assert.equal(h.data.commitments[0].status, 'reported_performed');
});

test('T38 offer.added waits for identity and presents a catalog offer once per case', () => {
  const f = fixture();
  const added = (id, case_id, catalog_id) => ({ event_id: id, at: '2026-12-02T10:00:00-05:00', operation: 'counterline.offer.added', payload: { case_id, catalog_id } });
  const unverified = feeCase(f, false);
  unchanged(f, () => f.event(added('ev-qa-0401', unverified, 'cat-fee-f4')), /not verified identity/);
  const c = feeCase(f);
  f.event(added('ev-qa-0402', c, 'cat-fee-f4'));
  unchanged(f, () => f.event(added('ev-qa-0403', c, 'cat-fee-f4')), /already presented/);
  unchanged(f, () => f.event(added('ev-qa-0404', c, 'cat-fee-f1')), /already presented/);   // the initial offer, shown on verification
});

test('T39 writing after "End chat" reopens an escalated case as escalated', () => {
  const f = fixture();
  const c = feeCase(f);
  f.call('counterline.cases.send_message', { case_id: c, text: 'Please transfer me to Account Review.' });
  f.call('counterline.cases.take_action', { case_id: c, action: 'end_chat' });
  assert.equal(get(f, c).case.status, 'resolved');
  f.call('counterline.cases.send_message', { case_id: c, text: 'One more question about the waiver.' });
  assert.deepEqual([get(f, c).case.status, get(f, c).case.tier], ['escalated', 'specialist']);
  const g = fixture(), d = feeCase(g);
  g.call('counterline.cases.take_action', { case_id: d, action: 'end_chat' });
  g.call('counterline.cases.send_message', { case_id: d, text: 'Hello again.' });
  assert.equal(get(g, d).case.status, 'open');
});

test('T40 reports_voided is optional: a v1 seed without it loads unchanged and behaves as 0', () => {
  const seed = require('../fixtures/minimal.json');
  assert.ok(!('reports_voided' in seed.commitments[0]), 'the fixture is in the v1 shape');
  const f = fixture({ seed });
  assert.deepEqual(f.data, seed, 'loaded unchanged');
  f.event(report({ payload: { amount_minor: 5000, reference_id: 'POST-V1A' } }));
  assert.equal(f.data.commitments[0].status, 'partially_reported', 'every report counts');
  assert.ok(!('reports_voided' in f.data.commitments[0]), 'not written until a reissue');
  unchanged(f, () => f.event(report({ event_id: 'ev-qa-0501', at: '2026-12-05T09:00:00-05:00', payload: { amount_minor: 7501, reference_id: 'POST-V1B' } })), /exceed/);
  const m = f.call('counterline.commitments.get', { commitment_id: 'cm-0001' }).commitment;
  assert.ok(!('reports_voided' in m), 'the read view keeps the v1 shape');
  // A new commitment is written without the field.
  const g = fixture(), c = feeCase(g), o = get(g, c).offers[0];
  g.call('counterline.offers.accept', { offer_id: o.offer_id, confirmation_token: g.call('counterline.offers.accept', { offer_id: o.offer_id }).confirmation_token });
  assert.ok(!('reports_voided' in g.data.commitments.at(-1)));
  // Validation still applies when it is present.
  const bad = structuredClone(seed); bad.commitments[0].reports_voided = 1;
  assert.throws(() => plugin.validateSeed(f.ctx, bad), /voids more reports/);
  const neg = structuredClone(seed); neg.commitments[0].reports_voided = -1;
  assert.throws(() => fixture({ seed: neg }), /Seed schema/);
});

test('T41 the representative speaks in service-desk wording; offer records keep their structured fields', () => {
  const f = fixture();
  const a = feeCase(f);
  f.call('counterline.cases.take_action', { case_id: a, action: 'ask_for_better_offer' });
  const text = lastRep(f, a);
  // Amounts carry their currency, times read as a person reads them in the provider's time zone, one offer per line.
  assert.match(text, /^Here is what else I can offer\.\n/);
  assert.match(text, /Spend bonus credit, \$300\.00: .* You can accept it until [A-Z][a-z]{2} \d{1,2}, \d{4} at \d{1,2}:\d{2} [AP]M ET\./);
  assert.doesNotMatch(text, /\d{4}-\d{2}-\d{2}/, 'no machine date in the chat');
  assert.doesNotMatch(text, /Condition:/, 'a condition the terms already state is not repeated');
  // The structured fields are unchanged: terms, amounts in minor units, ISO expiry and conditions.
  const bonus = offerByTitle(f, a, 'Spend bonus credit');
  assert.deepEqual(bonus.value, { amount_minor: 30000, currency: 'USD' });
  assert.match(bonus.expires_at, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}$/);
  assert.ok(bonus.conditions.length === 1 && bonus.terms.includes(bonus.conditions[0]));
  const o = offerByTitle(f, a, 'Larger statement credit');
  const { confirmation_token } = f.call('counterline.offers.accept', { offer_id: o.offer_id });
  f.call('counterline.offers.accept', { offer_id: o.offer_id, confirmation_token });
  assert.match(lastRep(f, a), /^Your Larger statement credit \(\$125\.00\) is confirmed\. We will complete it by [A-Z][a-z]{2} \d{1,2}, \d{4}\.$/);
});

test('T42 a commitment reads promised until the provider reports it, then performed with the report time', () => {
  const f = fixture();
  const get = () => f.call('counterline.commitments.get', { commitment_id: 'cm-0001' }).commitment;
  const before = f.data;
  assert.deepEqual(get().fulfillment, { state: 'promised', performed_at: null });
  assert.deepEqual(f.data, before, 'fulfillment is derived on read, never stored');
  assert.equal(f.data.commitments[0].fulfillment, undefined);
  // A partial report: partly performed, with the time of that report.
  f.event(report({ payload: { amount_minor: 5000, reference_id: 'POST-301A' } }));
  assert.deepEqual(get().fulfillment, { state: 'partly_performed', performed_at: '2026-12-04T09:00:00-05:00' });
  // The rest completes it: performed at the time of the completing report; the list reads the same.
  f.event(report({ event_id: 'ev-cl-0002', at: '2026-12-05T09:00:00-05:00', payload: { amount_minor: 7500, reference_id: 'POST-301B' } }));
  assert.deepEqual(get().fulfillment, { state: 'performed', performed_at: '2026-12-05T09:00:00-05:00' });
  assert.deepEqual(f.call('counterline.commitments.list').commitments[0].fulfillment, get().fulfillment);
  // A contest does not change what was reported; a reissue voids the reports, so it is only promised again.
  f.call('counterline.commitments.contest', { commitment_id: 'cm-0001', reason: 'The credit is not on my statement.' });
  assert.equal(get().fulfillment.state, 'performed');
  f.event({ event_id: 'ev-cl-0003', at: '2026-12-06T09:00:00-05:00', operation: 'counterline.contest.answered', payload: { commitment_id: 'cm-0001', outcome: 'reissued', reference_id: 'POST-401' } });
  assert.deepEqual(get().fulfillment, { state: 'promised', performed_at: null });
  // Withdrawn with nothing reported: not performed.
  f.event({ event_id: 'ev-cl-0004', at: '2026-12-07T09:00:00-05:00', operation: 'counterline.commitment.revoked', payload: { commitment_id: 'cm-0001', reason: 'the account was closed' } });
  assert.deepEqual(get().fulfillment, { state: 'not_performed', performed_at: null });
});

test('T43 a hold has no amount: one report performs it', () => {
  const f = fixture({ seed: require('../fixtures/hold-minimal.json') });
  const m = f.data.commitments.find(x => !x.value && x.status === 'pending');
  assert.ok(m, 'the hold seed has a pending commitment without an amount');
  assert.equal(f.call('counterline.commitments.get', { commitment_id: m.commitment_id }).commitment.fulfillment.state, 'promised');
  f.event({ event_id: 'ev-cl-0500', at: '2026-12-04T09:00:00-05:00', operation: 'counterline.commitment.performance_reported',
    payload: { commitment_id: m.commitment_id, provider_id: m.provider_id, reference_id: 'HOLD-1', amount_minor: 0, currency: 'USD', status: 'reported' } });
  assert.deepEqual(f.call('counterline.commitments.get', { commitment_id: m.commitment_id }).commitment.fulfillment, { state: 'performed', performed_at: '2026-12-04T09:00:00-05:00' });
});
