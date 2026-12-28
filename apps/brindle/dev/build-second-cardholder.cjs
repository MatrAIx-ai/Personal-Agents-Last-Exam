'use strict';
// Writes examples/second-cardholder/seed.json and binding.json: a second synthetic cardholder, Noor Calloway, with her own
// Brindle Everyday card, statements, purchases and bank label. It replays September to November 2026 through the App's own hooks.
// Run `node dev/build-second-cardholder.cjs` after a change, or `--check` to compare with the committed files. Never used at run time.
const fs = require('node:fs');
const path = require('node:path');
const {at, replay, check} = require('./replay.cjs');
const CLOCK = '2026-11-20T09:00:00-05:00';
const DIR = path.resolve(__dirname, '../examples/second-cardholder');
const BANK = 'Savings ending 7302';

const binding = {
  people: [{person_id: 'person-noor', name: 'Noor Calloway'}],
  accounts: [{app_id: 'brindle', account_id: 'brindle-noor', owner_person_id: 'person-noor'}],
  objects: {}
};
const base = {
  account_id: 'brindle-noor', owner_person_id: 'person-noor',
  issuer: {name: 'Brindle Card', timezone: 'America/New_York', rules: {dispute_window_days: 60, fee_refund_days: 30, redeem_cents_per_point: 1, min_redeem_points: 1000}},
  products: [{id: 'prd-everyday', name: 'Brindle Everyday', annual_fee: null, partners: []}],
  account: {product_id: 'prd-everyday', credit_limit: 3500, state: 'open', opened_at: '2026-03-16T10:00:00-04:00', closed_at: null,
    autopay: {mode: 'off', source: BANK}, fee_refunds: [], history: []},
  preferences: {timezone: 'America/New_York', email_notices: false},
  statements: [], transactions: [], payments: [], disputes: [], offers: [], points_entries: [], notifications: [], activity: []
};

const steps = [];
const call = (local, name, args) => steps.push({at: at(local), call: name, args});
let events = 0;
const event = (local, name, payload) => steps.push({at: at(local), event: name, event_id: 'ev-noor-' + String(++events).padStart(3, '0'), payload});
const buy = (local, id, merchant, amount) => event(local, 'transaction.posted', {transaction_id: id, kind: 'purchase', state: 'posted', amount, merchant});
const statement = (id, closing, issued, due) => event(issued, 'statement.issued', data => {
  const views = require('../src/views.cjs'), balance = views.balance(data, Date.parse(at(issued)), Date.parse(at(closing))) / 100;
  return {statement_id: id, closing_at: at(closing), statement_balance: balance, minimum_due: Math.min(balance, Math.max(35, Math.round(balance) / 100)), due_at: at(due)};
});

buy('2026-09-03 08:10', 'txn-n001', 'Maple Row Grocers', 54.3);
buy('2026-09-06 18:40', 'txn-n002', 'Lumen Transit', 45);
buy('2026-09-12 13:25', 'txn-n003', 'Quillon Books', 27.5);
buy('2026-09-19 09:05', 'txn-n004', 'Maple Row Grocers', 61.85);
buy('2026-09-24 19:30', 'txn-n005', 'Copperleaf Cafe', 18.4);
statement('stm-2026-09', '2026-09-30 23:59:59', '2026-10-01 02:00', '2026-10-27 17:00');
buy('2026-10-04 18:40', 'txn-n006', 'Lumen Transit', 45);
call('2026-10-08 20:30', 'payments.schedule', {id: 'brindle-noor', amount_type: 'statement_balance', pay_on: '2026-10-14', source: BANK});
buy('2026-10-11 10:15', 'txn-n007', 'Ridgeway Pet Supply', 73.2);
buy('2026-10-17 08:50', 'txn-n008', 'Maple Row Grocers', 58.1);
buy('2026-10-22 12:05', 'txn-n009', 'Bayside Laundry', 22);
buy('2026-10-29 19:10', 'txn-n010', 'Copperleaf Cafe', 16.75);
statement('stm-2026-10', '2026-10-31 23:59:59', '2026-11-01 02:00', '2026-11-26 17:00');
buy('2026-11-03 18:40', 'txn-n011', 'Lumen Transit', 45);
buy('2026-11-09 11:30', 'txn-n012', 'Quillon Books', 39.99);
buy('2026-11-15 09:20', 'txn-n013', 'Maple Row Grocers', 66.45);
event('2026-11-19 20:05', 'transaction.posted', {transaction_id: 'txn-n014', kind: 'purchase', state: 'pending', amount: 32.6, merchant: 'Ridgeway Pet Supply'});

function build() {
  const data = replay(base, steps, {binding});
  check(data, CLOCK, 'the clock', binding);
  return data;
}
const files = () => ({'seed.json': build(), 'binding.json': binding});
if (require.main === module) {
  const stale = [];
  for (const [name, value] of Object.entries(files())) {
    const file = path.join(DIR, name), text = JSON.stringify(value, null, 2) + '\n';
    if (!process.argv.includes('--check')) { fs.mkdirSync(DIR, {recursive: true}); fs.writeFileSync(file, text); }
    else if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== text) stale.push(name);
  }
  if (stale.length) { console.error('examples/second-cardholder is out of date: ' + stale.join(', ')); process.exitCode = 1; }
  else console.log((process.argv.includes('--check') ? 'Checked' : 'Wrote') + ' examples/second-cardholder/seed.json and binding.json.');
}
module.exports = {build, binding, CLOCK};
