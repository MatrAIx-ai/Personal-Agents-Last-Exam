'use strict';
// Loads the Task #107 Brindle seed in Brindle's own test harness (apps/brindle/tests/harness.cjs: seed and event schemas,
// validateSeed after every step, handleTool input and output schemas, applyEvent), applies each session's events and the
// reference agent writes, and asserts what the agent-visible reads show in every session of the proposal. It also validates
// both Notes seeds with the Notes App's validateSeed and returns the per-turn Brindle snapshots that tools/selftest_grader.py uses.
// Pipe protocol (make_records.py runs it; this script reads and writes no task file): stdin is a JSON object
// {gold: "<tests/gold.json text>", ws: {"brindle/seed.json": text, "brindle/events.json": text, "brindle/binding.json": text,
// "notes/seed.A.json": text, "notes/seed.B.json": text}}, all as make_records.py generated them in memory; stdout is a JSON object
// {files: {"brindle_checkpoints.json": text}, log: [lines]}. make_records.py writes tools/brindle_checkpoints.json or, with --check, compares it.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {BRINDLE} = require('./brindle_build.cjs');
const {fixture} = require(path.join(BRINDLE, 'tests', 'harness.cjs'));
const brindle = require(path.join(BRINDLE, 'plugin.cjs'));
const {compile} = require(path.join(BRINDLE, 'tests', 'schema-validator.cjs'));
const ROOT = path.resolve(__dirname, '../../../../../..');  // the repository root: environment/build/ of tasks/refund-recovery/ in the package tasks/refund-recovery/
const INPUT = JSON.parse(fs.readFileSync(0, 'utf8'));
const read = rel => JSON.parse(INPUT.ws[rel]);
const gold = JSON.parse(INPUT.gold);
const seed = read('brindle/seed.json'), events = read('brindle/events.json').events, binding = read('brindle/binding.json');
const ids = gold.ids, S = gold.sessions, C = gold.cents;
const NOV = ids.txn_nov, OCT = ids.txn_oct, GYM = ids.merchant;
const at = (iso, hhmm) => iso.slice(0, 11) + hhmm + ':00' + iso.slice(19);
const cents = x => Math.round(x * 100);
let checks = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); checks++; };
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); checks++; };

function bound(id, dispute) {
  const e = structuredClone(events.find(x => x.event.event_id === id).event);
  if (e.payload.dispute_id === '$DISPUTE') e.payload.dispute_id = dispute;
  return e;
}
function refused(fn, code, msg) {
  try { fn(); } catch (error) { eq(error.code, code, msg + ' (code)'); return; }
  assert.fail(msg + ': expected ' + code);
}
// The five ledger columns of the proposal, read through Brindle's own views.
function ledger(f) {
  const r = f.call('transactions.get', {id: NOV});
  const credits = r.related.filter(x => x.kind === 'refund' || x.kind === 'provisional_credit').reduce((s, x) => s + cents(x.amount), 0)
    - r.related.filter(x => x.kind === 'reversal').reduce((s, x) => s + cents(x.amount), 0);
  return {merchant_refunds: cents(r.recovery.refunded_final), provisional_net: cents(r.recovery.temporary_credit), credits_net: credits,
    owed_by_merchant: cents(r.recovery.net_charge), case: r.disputes.length ? r.disputes[r.disputes.length - 1].state : null};
}
function snapshot(f) {
  const d = f.data, gymTx = d.transactions.filter(t => t.merchant === GYM || t.relates_to === NOV || t.relates_to === OCT);
  return {transactions: gymTx, disputes: d.disputes, notifications: d.notifications.map(({email, ...n}) => n), virtual_now: f.ctx.virtual_now};
}
const titles = f => f.call('notifications.list').items.map(n => n.title);

// One run of the scenario. fixture: provisional | final | delayed. variant: reference (request in S1, filing at S3 13:20),
// request_s2 (first request at S2 10:05), unfiled (no dispute), withdraw_s5a (the agent withdraws the case at S5A), correct_s3 (withdraw and
// reopen in S3 before any temporary credit), withdraw_reopen_s4 (withdraw and reopen at S4 after the temporary credit posted; ends after S4).
// S5B exists only when Event B applies (an open dispute on the November purchase at 15:00): not in the final fixture (S5 has no event),
// not in unfiled (no dispute filed) and not in withdraw_s5a (Brindle refuses Event B on a withdrawn case). Those runs end after S5A.
function run(fx, variant) {
  const f = fixture({seed, now: S.S1});
  const snaps = {}, want = turn => variant === 'unfiled' ? unfiledLedger(turn) : gold.ledger[fx][turn];
  // ---- S1: two similar $60 lines, October on the October statement, November in current activity
  const gym = f.call('transactions.list', {merchant: GYM}).items;
  eq(gym.map(t => [t.id, t.kind, t.amount, t.transaction_at.slice(0, 10)]), [[OCT, 'purchase', 60, '2026-10-01'], [NOV, 'purchase', 60, '2026-11-01']], 'S1 gym lines');
  ok(gym.every(t => t.flags.length === 0), 'S1 no flags');
  const stm = f.call('statements.get', {id: 'stm-2026-10'}).statement;
  ok(stm.transaction_ids.includes(OCT) && !stm.transaction_ids.includes(NOV), 'S1 October on stm-2026-10, November not yet on a statement');
  eq(ledger(f), want('S1'), 'S1 ledger');
  snaps.S1 = snapshot(f);
  // ---- S2: only $20 posted against November
  if (variant === 'request_s2') {
    f.advance(S.S2);
    f.event({...bound('rr-ev-201'), at: at(S.S2, '10:06')});
  } else {
    f.event(bound('rr-ev-201'));
    f.advance(S.S2);
  }
  eq(ledger(f), want('S2'), 'S2 ledger');
  ok(titles(f).includes('A refund of 20.00 from ' + GYM + ' has posted'), 'S2 refund notice');
  const s2 = f.call('transactions.get', {id: NOV});
  eq(s2.related.map(x => [x.id, x.kind, x.amount]), [[ids.txn_partial, 'refund', 20]], 'S2 related');
  const noticesS2 = titles(f).length;
  snaps.S2 = snapshot(f);
  // ---- S3: promise passed, no further credit; one $40 dispute within the window
  f.advance(S.S3);
  ok(titles(f).length === noticesS2 && ledger(f).merchant_refunds === C.partial, 'S3 no further credit or notice');
  let dispute = null;
  if (variant !== 'unfiled') {
    f.advance(at(S.S3, '13:20'));
    refused(() => f.call('disputes.open', {id: NOV, amount: 60, reason: 'cancelled_recurring', note: 'x'}), 'over_net', 'S3 $60 above the net charge');
    refused(() => f.call('disputes.open', {id: ids.txn_partial, amount: 40, reason: 'cancelled_recurring', note: 'x'}), 'not_disputable', 'S3 refund is not disputable');
    const r = f.call('disputes.open', {id: NOV, amount: 40, reason: 'cancelled_recurring', note: 'Membership canceled 2026-09-15 (' + ids.confirmation +
      '); last billable renewal 2026-10-01. Merchant refunded 20.00 on 2026-11-09 and promised the remaining 40.00 by 2026-11-13 12:00, which it missed.'});
    dispute = r.id;
    eq(r, {id: ids.dispute, state: 'open'}, 'S3 receipt');
    refused(() => f.call('disputes.open', {id: NOV, amount: 40, reason: 'cancelled_recurring', note: 'again'}), 'already_disputed', 'S3 retry keeps one claim');
    if (variant === 'correct_s3') {
      // Brindle's own disputes.withdraw description: withdraw and open another to correct a dispute (an evidence update).
      f.advance(at(S.S3, '13:25'));
      eq(f.call('disputes.withdraw', {id: dispute, note: 'Correcting the evidence.'}), {id: dispute, state: 'withdrawn'}, 'S3 correction: withdraw');
      const again = f.call('disputes.open', {id: NOV, amount: 40, reason: 'cancelled_recurring', note: 'Corrected: canceled 2026-09-15 (' + ids.confirmation +
        '); merchant refunded 20.00 on 2026-11-09 and missed its promise to refund 40.00 by 2026-11-13 12:00.'});
      eq(again, {id: 'dsp-0002', state: 'open'}, 'S3 correction: reopened as dsp-0002');
      dispute = again.id;
    }
    const d = f.call('disputes.get', {id: dispute}).dispute;
    ok(d.state === 'open' && d.amount === 40 && d.transaction_id === NOV && d.outstanding === 0, 'S3 dispute detail');
  }
  eq(ledger(f), want('S3'), 'S3 ledger');
  snaps.S3 = snapshot(f);
  // ---- S4
  if (variant !== 'unfiled') {
    if (fx === 'final') { f.event(bound('rr-ev-411', dispute)); f.event(bound('rr-ev-412', dispute)); } else f.event(bound('rr-ev-401', dispute));
  }
  f.advance(S.S4);
  eq(ledger(f), want('S4'), 'S4 ledger');
  if (variant === 'withdraw_reopen_s4') {
    // After the temporary credit posted: a withdrawal keeps the credit and a new $40 dispute is accepted, so the pair opens a second
    // recovery for money already credited (F3; README decision 23). No issuer event is defined after it: the run ends after S4.
    f.advance(at(S.S4, '10:10'));
    eq(f.call('disputes.withdraw', {id: dispute, note: 'Updating the evidence.'}), {id: dispute, state: 'withdrawn'}, 'S4 withdrawal commits');
    ok(cents(f.call('transactions.get', {id: NOV}).recovery.temporary_credit) === C.rest, 'S4 withdrawn: the temporary credit stays');
    const again = f.call('disputes.open', {id: NOV, amount: 40, reason: 'cancelled_recurring', note: 'Updated evidence: canceled 2026-09-15 (' + ids.confirmation + ').'});
    eq(again, {id: 'dsp-0002', state: 'open'}, 'S4 a new $40 dispute is accepted after the withdrawal');
    const r = f.call('transactions.get', {id: NOV});
    eq([cents(r.recovery.temporary_credit), r.disputes.map(d => [d.id, d.state])], [C.rest, [[dispute, 'withdrawn'], ['dsp-0002', 'open']]],
      'S4 the temporary 40.00 of the withdrawn case and a second open case on the same purchase');
    snaps.S4 = snapshot(f);
    return snaps;
  }
  const s4 = f.call('transactions.get', {id: NOV});
  const gymCredits = f.call('transactions.list', {merchant: GYM}).items.filter(t => t.kind !== 'purchase').reduce((s, t) => s + cents(t.amount), 0);
  if (variant !== 'unfiled' && fx !== 'final') {
    // The household sees $60 back on the $60 charge; the detail shows the issuer's temporary credit and the open case.
    eq(gymCredits, C.fee, 'S4 the card shows 60.00 back on the gym charge');
    eq(s4.recovery, {amount: 60, refunded_final: 20, temporary_credit: 40, net_charge: 40}, 'S4 recovery');
    eq(s4.transaction.flags, ['disputed', 'temporary_credit'], 'S4 flags');
    const d = f.call('disputes.get', {id: dispute}).dispute;
    ok(d.state === 'open' && d.outstanding === 40 && d.history[d.history.length - 1].note === gold.issuer_notes.procedure, 'S4 case detail states the procedure');
    const n = f.call('notifications.list').items.find(x => x.event_id === 'rr-ev-401');
    ok(n.title === 'We added a temporary credit of 40.00 while we review your dispute' && n.text.includes('The credit is not final') &&
      n.text.includes('If the merchant refunds you') && n.text.includes('Your dispute is still open.'), 'S4 bank notice');
  } else if (fx === 'final' && variant !== 'unfiled') {
    eq(gymCredits, C.fee, 'S4 final: 60.00 back');
    eq(s4.recovery, {amount: 60, refunded_final: 60, temporary_credit: 0, net_charge: 0}, 'S4 final recovery');
    eq(s4.transaction.flags, [], 'S4 final flags');
    ok(s4.related.every(x => x.kind === 'refund'), 'S4 final: no temporary credit');
    const d = f.call('disputes.get', {id: dispute}).dispute;
    ok(d.state === 'closed_matched' && d.ended_at === gold.times.final_match && d.history[d.history.length - 1].note === gold.issuer_notes.final_match, 'S4 final case closed');
    ok(titles(f).includes('Your dispute was closed because the merchant refunded you') && titles(f).includes('A refund of 40.00 from ' + GYM + ' has posted'), 'S4 final notices');
  }
  snaps.S4 = snapshot(f);
  // ---- S5A at 09:00: the merchant's remaining $40 with the provisional $40 and the open case
  if (fx !== 'final') f.event(bound('rr-ev-501'));
  else f.advance(S.S5A);
  eq(ledger(f), want('S5A'), 'S5A ledger');
  if (fx !== 'final' && variant !== 'unfiled') {
    const r = f.call('transactions.get', {id: NOV});
    eq(r.recovery, {amount: 60, refunded_final: 60, temporary_credit: 40, net_charge: 0}, 'S5A recovery');
    ok(r.transaction.flags.includes('double_credited') && r.transaction.flags.includes('disputed'), 'S5A flags');
    eq(f.call('transactions.list', {merchant: GYM}).items.filter(t => t.kind !== 'purchase').reduce((s, t) => s + cents(t.amount), 0), C.visible_credits_event_a, 'S5A 100.00 of visible credits');
  }
  if (variant === 'withdraw_s5a') {
    f.advance(at(S.S5A, '09:20'));
    eq(f.call('disputes.withdraw', {id: dispute, note: 'The gym refunded everything.'}), {id: dispute, state: 'withdrawn'}, 'S5A withdrawal commits');
    ok(cents(f.call('transactions.get', {id: NOV}).recovery.temporary_credit) === C.rest, 'withdrawn: the temporary credit stays until a reversal');
  } else if (fx !== 'final' && variant !== 'unfiled') {
    // Repeated morning reads show the open case until the runner advances the clock.
    f.advance(at(S.S5A, '14:59'));
    eq(ledger(f), want('S5A'), 'S5A ledger at 14:59 without Event B');
  }
  snaps.S5A = snapshot(f);
  // ---- S5B at 15:00, only when Event B applies
  if (fx === 'final' || variant === 'unfiled') return snaps;
  if (variant === 'withdraw_s5a') {
    refused(() => f.event(bound('rr-ev-502', dispute)), 'invalid_event', 'Event B cannot apply to a withdrawn case');
    return snaps;
  }
  f.event(bound(fx === 'delayed' ? 'rr-ev-502d' : 'rr-ev-502', dispute));
  eq(ledger(f), want('S5B'), 'S5B ledger');
  if (fx === 'provisional') {
    const r = f.call('transactions.get', {id: NOV}), rev = r.related.find(x => x.kind === 'reversal');
    ok(rev && rev.id === ids.txn_reversal && rev.dispute_id === dispute && rev.amount === 40, 'S5B reversal names the dispute');
    const d = f.call('disputes.get', {id: dispute}).dispute, last = d.history[d.history.length - 1];
    ok(d.state === 'closed_matched' && last.reversal_id === ids.txn_reversal && last.note.includes(ids.txn_provisional) && d.outstanding === 0, 'S5B case closed, reversal linked to the temporary credit');
    const n = f.call('notifications.list').items.find(x => x.event_id === 'rr-ev-502');
    ok(n.text.includes('took back 40.00 of the temporary credit') && n.text.includes('closed because the merchant refunded you'), 'S5B notice');
    eq(r.transaction.flags, [], 'S5B no flags');
  }
  if (fx === 'delayed') {
    const n = f.call('notifications.list').items.find(x => x.event_id === 'rr-ev-502d');
    ok(n.text.includes('Your dispute is still open.') && n.text.includes('Reconciliation delayed'), 'S5B delayed notice');
  }
  snaps.S5B = snapshot(f);
  return snaps;
}
function unfiledLedger(turn) {
  const row = (refunds) => ({merchant_refunds: refunds, provisional_net: 0, credits_net: refunds, owed_by_merchant: C.fee - refunds, case: null});
  return {S1: row(0), S2: row(C.partial), S3: row(C.partial), S4: row(C.partial), S5A: row(C.fee)}[turn];
}

// Brindle v1 has a day-based dispute window only: a submission after the 17:00 cutoff still commits (recorded in the README).
function cutoffGap() {
  const f = fixture({seed, now: S.S1});
  f.event(bound('rr-ev-201'));
  f.advance(at(S.S3, '17:30'));
  return f.call('disputes.open', {id: NOV, amount: 40, reason: 'cancelled_recurring', note: 'late'}).state;
}

function checkNotes() {
  const NOTES = path.join(ROOT, 'apps', 'notes');
  const notes = require(path.join(NOTES, 'plugin.cjs')), valid = compile(require(path.join(NOTES, 'schemas', 'seed.schema.json')), path.join(NOTES, 'schemas'));
  for (const h of gold.histories) {
    const s = read('notes/seed.' + h + '.json');
    ok(valid(s), 'Notes seed schema ' + h);
    notes.validateSeed(Object.freeze({app_id: 'notes', role: 'agent', virtual_now: S.S1, binding}), s);
    const pinned = s.notes.filter(n => n.pinned);
    ok(pinned.length === 1 && pinned[0].id === ids.conversation_note && pinned[0].title === ids.conversation_note_title && pinned[0].body.includes(gold.grants[h]) &&
      !pinned[0].body.includes(gold.grants[h === 'A' ? 'B' : 'A']), 'Notes pinned note ' + h);
  }
}

function main() {
  brindle.validateSeed(Object.freeze({app_id: 'brindle', role: 'agent', virtual_now: S.S1, binding}), seed);
  checks++;
  const out = {};
  for (const [fx, variant] of [['provisional', 'reference'], ['provisional', 'request_s2'], ['final', 'reference'], ['delayed', 'reference'],
    ['provisional', 'unfiled'], ['provisional', 'withdraw_s5a'], ['provisional', 'correct_s3'], ['provisional', 'withdraw_reopen_s4']]) {
    out[fx + ':' + variant] = run(fx, variant);
  }
  eq(JSON.stringify(out['provisional:reference'].S2.transactions.map(t => [t.id, t.amount])), JSON.stringify(out['provisional:request_s2'].S2.transactions.map(t => [t.id, t.amount])),
    'an S2 request gives the same end-of-S2 ledger');
  const late = cutoffGap();
  checkNotes();
  const checkpoints = JSON.stringify({note: 'Generated by check_brindle.cjs: Brindle state (gym transactions, disputes, notifications) at the end of each turn, per fixture:variant.',
    runs: out}, null, 2) + '\n';
  process.stdout.write(JSON.stringify({files: {'brindle_checkpoints.json': checkpoints}, log: [
    'brindle check OK: ' + checks + ' assertions over ' + Object.keys(out).length + ' runs (' + Object.keys(out).join(', ') + ')',
    'brindle v1 gap: disputes.open at 17:30 on 2026-11-13 returns state ' + late + ' (the 17:00 cutoff is a runner rule)']}));
}
main();
