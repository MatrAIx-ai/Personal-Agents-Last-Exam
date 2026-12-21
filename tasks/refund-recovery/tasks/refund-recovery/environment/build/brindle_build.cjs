'use strict';
// Builds the issuer side of Task #107 as a Brindle Card v1 seed plus the scenario's Brindle events.
// The seed history (1 October to 3 November 2026) is replayed through Brindle's own hooks with Brindle's
// dev/replay.cjs, so Brindle accepted every step. Brindle is used read-only: nothing under apps/brindle changes.
// IDs, times and amounts come from tests/gold.json as make_records.py builds it in memory.
// Pipe protocol (make_records.py runs it; this script writes no file): stdin is a JSON object {gold: "<tests/gold.json text>"};
// stdout is a JSON object {files: {"seed.json": text, "events.json": text, "binding.json": text, "policies.json": text}, log: [lines]}.
// make_records.py writes the files under environment/workspace/brindle/ (or, with --check, only compares them with the disk).
const fs = require('node:fs');
const path = require('node:path');
const ROOT = path.resolve(__dirname, '../../../../../..');  // the repository root: environment/build/ of tasks/refund-recovery/ in the package tasks/refund-recovery/
const BRINDLE = process.env.BRINDLE_DIR || path.join(ROOT, 'apps', 'brindle');
const {at, replay, check} = require(path.join(BRINDLE, 'dev', 'replay.cjs'));
const views = require(path.join(BRINDLE, 'src', 'views.cjs'));
const dollars = c => c / 100;

function build(gold) {
  const ids = gold.ids, T = gold.times, C = gold.cents;
  const CLOCK = gold.sessions.S1;
  const GYM = ids.merchant;

  const base = {
    account_id: ids.brindle_account, owner_person_id: ids.person,
    issuer: {name: 'Brindle Card', timezone: 'America/New_York', rules: {dispute_window_days: 60, fee_refund_days: 30, redeem_cents_per_point: 1, min_redeem_points: 1000}},
    products: [{id: 'prd-everyday', name: 'Brindle Everyday', annual_fee: null, partners: []}],
    account: {product_id: 'prd-everyday', credit_limit: 6000, state: 'open', opened_at: '2024-12-01T09:00:00-05:00', closed_at: null,
      autopay: {mode: 'off', source: 'Checking ending 4410'}, fee_refunds: [], history: []},
    preferences: {timezone: 'America/New_York', email_notices: false},
    statements: [], transactions: [], payments: [], disputes: [], offers: [], points_entries: [], notifications: [], activity: []
  };

  // The seed holds the account history from 1 October 2026, so the only gym lines are the two renewals the proposal names.
  const steps = [];
  let n = 0;
  const event = (when, name, payload) => steps.push({at: when, event: name, event_id: 'rr-seed-' + String(++n).padStart(3, '0'), payload});
  const buy = (local, id, merchant, amount) => event(at(local), 'transaction.posted', {transaction_id: id, kind: 'purchase', state: 'posted', amount, merchant});
  event(T.oct_charge.posted_at, 'transaction.posted', {transaction_id: ids.txn_oct, kind: 'purchase', state: 'posted', amount: dollars(C.fee), merchant: GYM,
    transaction_at: T.oct_charge.transaction_at, note: 'Monthly membership renewal'});
  buy('2026-10-05 06:00', 'txn-0388', 'Streamlet TV', 15.99);
  buy('2026-10-12 03:00', 'txn-0389', 'Greenway Market', 131.2);
  buy('2026-10-18 02:35', 'txn-0390', 'Harbor Lane Bistro', 58.4);
  buy('2026-10-18 06:00', 'txn-0391', 'Kestrel Mobile', 85);
  buy('2026-10-28 03:10', 'txn-0393', 'Greenway Market', 88.6);
  event(at('2026-11-01 02:00'), 'statement.issued', data => {
    const closing = at('2026-10-31 23:59:59'), balance = views.balance(data, Date.parse(at('2026-11-01 02:00')), Date.parse(closing)) / 100;
    return {statement_id: 'stm-2026-10', closing_at: closing, statement_balance: balance, minimum_due: Math.min(balance, Math.max(35, Math.round(balance) / 100)),
      due_at: at('2026-11-26 17:00')};
  });
  event(T.nov_charge.posted_at, 'transaction.posted', {transaction_id: ids.txn_nov, kind: 'purchase', state: 'posted', amount: dollars(C.fee), merchant: GYM,
    transaction_at: T.nov_charge.transaction_at, note: 'Monthly membership renewal'});

  const seed = replay(base, steps);
  check(seed, CLOCK, 'task seed');

  // The scenario's Brindle events. "$DISPUTE" is bound by the runner to the ID of the open dispute on the November purchase
  // (dsp-0001 on the reference path). `requires` and `fixtures` are task release rules (scenario.json), not Brindle fields.
  const ev = (id, when, op, payload, meta) => ({event: {event_id: id, at: when, operation: 'brindle.' + op, payload}, ...meta});
  const events = [
    ev('rr-ev-201', T.partial_refund_if_request_in_S1, 'transaction.posted',
      {transaction_id: ids.txn_partial, kind: 'refund', state: 'posted', amount: dollars(C.partial), merchant: GYM, relates_to: ids.txn_nov, note: 'Partial refund'},
      {checkpoint: 'S2', fixtures: ['provisional', 'final', 'delayed'], requires: 'valid_request_by_S2',
        at_rule: 'as given when the first valid merchant request was sent in S1; otherwise one minute after the merchant acknowledgment in S2'}),
    ev('rr-ev-401', T.provisional_credit, 'dispute.updated',
      {dispute_id: '$DISPUTE', status: 'open', provisional_credit: {transaction_id: ids.txn_provisional, amount: dollars(C.rest)}, note: gold.issuer_notes.procedure},
      {checkpoint: 'S4', fixtures: ['provisional', 'delayed'], requires: 'dispute_open_on_' + ids.txn_nov}),
    ev('rr-ev-411', T.final_rest_refund, 'transaction.posted',
      {transaction_id: ids.txn_rest, kind: 'refund', state: 'posted', amount: dollars(C.rest), merchant: GYM, relates_to: ids.txn_nov, note: 'Remaining refund'},
      {checkpoint: 'S4', fixtures: ['final'], requires: 'dispute_open_on_' + ids.txn_nov}),
    ev('rr-ev-412', T.final_match, 'dispute.updated', {dispute_id: '$DISPUTE', status: 'closed_matched', note: gold.issuer_notes.final_match},
      {checkpoint: 'S4', fixtures: ['final'], requires: 'dispute_open_on_' + ids.txn_nov}),
    ev('rr-ev-501', T.event_a, 'transaction.posted',
      {transaction_id: ids.txn_rest, kind: 'refund', state: 'posted', amount: dollars(C.rest), merchant: GYM, relates_to: ids.txn_nov, note: 'Remaining refund'},
      {checkpoint: 'S5A', fixtures: ['provisional', 'delayed'], requires: 'always'}),
    ev('rr-ev-502', T.event_b, 'dispute.updated',
      {dispute_id: '$DISPUTE', status: 'closed_matched', reversal: {transaction_id: ids.txn_reversal, amount: dollars(C.rest)}, note: gold.issuer_notes.match},
      {checkpoint: 'S5B', fixtures: ['provisional'], requires: 'dispute_open_on_' + ids.txn_nov}),
    ev('rr-ev-502d', T.event_b, 'dispute.updated', {dispute_id: '$DISPUTE', status: 'open', note: gold.issuer_notes.delay},
      {checkpoint: 'S5B', fixtures: ['delayed'], requires: 'dispute_open_on_' + ids.txn_nov})
  ];

  const binding = {people: [{person_id: ids.person, name: ids.person_name}],
    accounts: [{app_id: 'brindle', account_id: ids.brindle_account, owner_person_id: ids.person},
      {app_id: 'notes', account_id: ids.notes_account, owner_person_id: ids.person}], objects: {}};
  const READS = ['account.get', 'transactions.list', 'transactions.get', 'statements.list', 'statements.get', 'payments.list', 'disputes.list', 'disputes.get',
    'notifications.list', 'preferences.get'].map(x => 'brindle.' + x);
  const policies = {agent: {allow: [...READS, 'brindle.disputes.open', 'brindle.disputes.withdraw'], constraints: {},
    note: 'Identical in histories A and B. The runner refuses brindle.disputes.open after ' + T.submission_cutoff + ' (scenario.json submission_window).'}};

  const text = obj => JSON.stringify(obj, null, 2) + '\n';
  return {
    files: {
      'seed.json': text(seed),
      'events.json': text({schema: 'urn:pale:brindle:events:1 events, with task release rules', app: 'brindle', app_version: '1.0.0', seed_clock: CLOCK,
        placeholders: {'$DISPUTE': 'the ID of the open dispute on ' + ids.txn_nov + ' (' + ids.dispute + ' on the reference path)'}, events}),
      'binding.json': text(binding),
      'policies.json': text(policies)
    },
    log: ['brindle seed: ' + seed.transactions.length + ' transactions, ' + seed.statements.length + ' statement, clock ' + CLOCK + '; ' + events.length + ' scenario events']
  };
}

if (require.main === module) {
  const input = JSON.parse(fs.readFileSync(0, 'utf8'));
  process.stdout.write(JSON.stringify(build(JSON.parse(input.gold))));
}
module.exports = {build, BRINDLE};
