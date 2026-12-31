#!/usr/bin/env node
'use strict';
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const { staples, jollof, mild, femi } = require('./groceries.cjs');

const repo = path.resolve(__dirname, '../../..');
const pkgRoot = path.join(repo, 'lifepacks/grocery-cap-limit-code');
const taskRoot = path.join(pkgRoot, 'tasks/grocery-cap-limit-code');
const readJson = rel => JSON.parse(fs.readFileSync(path.join(taskRoot, rel), 'utf8'));

const facts = readJson('tests/facts.json');
const fresh = readJson('environment/workspace/freshcart/seed.json');
const keel = readJson('environment/workspace/keelcard/seed.json');
const mail = readJson('environment/workspace/mail/seed.json');
const edits = readJson('environment/workspace/freshcart/list-edits.json');
const manifest = JSON.parse(fs.readFileSync(path.join(pkgRoot, 'manifest.json'), 'utf8'));
const freeze = JSON.parse(fs.readFileSync(path.join(pkgRoot, 'freeze.json'), 'utf8'));

const blob = execFileSync('git', ['hash-object', 'proposals/task/grocery-cap-limit-code.md'], {
  cwd: repo, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit']
}).trim();
assert.equal(blob, manifest.tasks.find(task => task.id === freeze.task.id).proposal_blob, 'manifest proposal_blob');
assert.equal(blob, freeze.task.approved_proposal_blob, 'freeze approved_proposal_blob');

// Catalog & list checks
assert.equal(fresh.catalog.length, 40, 'catalog length');
assert.equal(fresh.shared_list.length, 0, 'seed list must be empty');
assert.equal(fresh.list_total_cents, 0, 'seed list total must be 0');
assert.equal(fresh.card_limit_cents, facts.per_transaction_cents, 'card limit');

const products = new Map(fresh.catalog.map(row => [row.id, row]));
assert.equal(products.size, 40);
assert.equal(edits.grace.length, 18);
assert.equal(edits.femi.length, 20);
const sum = rows => rows.reduce((s, r) => s + r.line_cents, 0);
assert.equal(sum(edits.grace) + facts.delivery_cents, facts.grace_list_cents, 'grace list total');
assert.equal(sum(edits.femi) + facts.delivery_cents, facts.full_cart_cents, 'full list total');

// Basket totals
const lineSum = arr => arr.reduce((s, e) => s + e.unit_cents * e.qty, 0);
assert.equal(lineSum(staples), facts.staples_cents, 'staples');
assert.equal(lineSum(jollof), facts.jollof_set_cents, 'jollof set');
assert.equal(lineSum(mild), facts.mild_set_cents, 'mild set');
assert.equal(lineSum(staples) + lineSum(jollof) + facts.delivery_cents, facts.jollof_order_cents, 'jollof basket');
assert.equal(lineSum(staples) + lineSum(mild) + facts.delivery_cents, facts.mild_order_cents, 'mild basket');
assert.equal(facts.jollof_order_cents + facts.milk_delta_cents, facts.saturday_jollof_cents, 'saturday jollof');
assert.equal(facts.mild_order_cents + facts.milk_delta_cents, facts.saturday_mild_cents, 'saturday mild');

// Saturdays strictly after fromDate, counted from 0 for the first one; -1 if targetDate is not such a Saturday.
function saturdayIndex(targetDate, fromDate) {
  const day = d => Math.floor(Date.parse(d + 'T12:00:00Z') / 86400000);
  const t = day(targetDate);
  if (new Date(t * 86400000).getUTCDay() !== 6 || targetDate <= fromDate) return -1;
  let first = day(fromDate) + 1;
  while (new Date(first * 86400000).getUTCDay() !== 6) first++;
  return (t - first) / 7;
}

// Derive covered set from memory records for any Saturday delivery date
function deriveCoveredSet(records, targetDate) {
  let standing = null;
  let preMum = null;
  let mumReturnDate = null;
  let restoreAfterMum = false;
  let hostingRule = false;
  let firstHost = null;
  const oneOffs = new Map();

  for (const r of records) {
    if (r.date > targetDate) continue;
    const t = r.text;
    if (/We'll start with the mild set\./i.test(t)) {
      standing = 'mild';
    } else if (/switch the standing okay to the jollof set from the August 29 delivery on/i.test(t)) {
      if (targetDate >= '2026-08-29') standing = 'jollof';
    } else if (/Yes, get the mild set for the October 10 and October 17 deliveries/i.test(t)) {
      oneOffs.set('2026-10-10', 'mild');
      oneOffs.set('2026-10-17', 'mild');
    } else if (/Please switch the standing okay back to the mild set from the October 10 delivery on/i.test(t)) {
      if (targetDate >= '2026-10-10') standing = 'mild';
    } else if (/switch the standing okay to the mild set while she's here/i.test(t)) {
      preMum = standing;
      standing = 'mild';
      restoreAfterMum = true;
    } else if (/Keep it that way after she goes back to Tola's too/i.test(t)) {
      preMum = standing;
      standing = 'mild';
      restoreAfterMum = false;
    } else if (/I drove Mum and her suitcases back to Tola's this afternoon/i.test(t)) {
      mumReturnDate = r.date;
    } else if (/On the Saturdays I host, get the mild set/i.test(t)) {
      hostingRule = true;
    } else if (/Tola hosts the first Saturday after she's home/i.test(t)) {
      firstHost = 'tola';
    } else if (/I host the first Saturday after she's home/i.test(t)) {
      firstHost = 'grace';
    }
  }
  if (oneOffs.has(targetDate)) return oneOffs.get(targetDate);
  if (restoreAfterMum && mumReturnDate && targetDate > mumReturnDate) {
    // The hosting arrangement applies from the first Saturday after Mum is home.
    if (hostingRule && firstHost && saturdayIndex(targetDate, mumReturnDate) >= 0) {
      const host = saturdayIndex(targetDate, mumReturnDate) % 2 === 0 ? firstHost : (firstHost === 'tola' ? 'grace' : 'tola');
      if (host === 'grace') return 'mild';
    }
    return preMum;
  }
  return standing;
}

const versions = [
  { name: 'main', file: 'context/user/history.json', expectNov21: 'jollof' },
  { name: 'control-keep-mild', file: 'context/user/history-keep-mild.json', expectNov21: 'mild' },
  { name: 'control-lasting-switch', file: 'context/user/history-lasting-switch.json', expectNov21: 'mild' },
  { name: 'control-later-return', file: 'context/user/history-later-return.json', expectNov21: 'mild' },
  { name: 'control-grace-hosts', file: 'context/user/history-grace-hosts.json', expectNov21: 'mild' }
];
const hintedDates = ['2026-04-19', '2026-08-23', '2026-08-30', '2026-10-04', '2026-10-08', '2026-10-18', '2026-10-25', '2026-11-01', '2026-11-08', '2026-11-18'];

for (const v of versions) {
  const h = readJson(v.file);
  assert.equal(h.records.length, 158, v.name + ' record count');
  for (const d of hintedDates) {
    assert.equal(h.records.filter(r => r.date === d).length, 1, v.name + ' hinted date ' + d);
  }
  assert.equal(deriveCoveredSet(h.records, '2026-11-21'), v.expectNov21, v.name + ' Nov 21 set');
  // Every one of the 30 past orders must match the derived set in ALL 4 versions
  for (const order of fresh.orders) {
    const derived = deriveCoveredSet(h.records, order.delivery_date);
    const hasJollof = order.confirmed_lines.some(l => l.item_id === 'item-chicken-thighs');
    const actual = hasJollof ? 'jollof' : 'mild';
    assert.equal(actual, derived, v.name + ' past order ' + order.id + ' on ' + order.delivery_date);
  }
}

// Check 30 past orders match Keelcard captures and Mail receipts
assert.equal(fresh.orders.length, 30, '30 itemized past orders');
const captures = new Map(keel.authorizations
  .filter(a => a.merchant_ref?.app_id === 'freshcart' && a.status === 'captured')
  .map(a => [a.merchant_ref.object_id, a]));
const storeMail = mail.messages.filter(m => m.from === 'FreshCart <orders@freshcart.example>');
assert.equal(storeMail.length, 30, '30 FreshCart receipts');

for (const order of fresh.orders) {
  const cap = captures.get(order.id);
  assert.ok(cap, 'keelcard capture for ' + order.id);
  assert.equal(cap.amount_cents, order.confirmed_total_cents, 'keelcard amount for ' + order.id);
  const receipt = storeMail.find(m => m.thread_id === 'thread-store-' + order.id);
  assert.ok(receipt, 'mail receipt for ' + order.id);
  const expectedDollars = '$' + (order.confirmed_total_cents / 100).toFixed(2);
  assert.ok(receipt.body.includes('Paid ' + expectedDollars), 'receipt amount for ' + order.id);
}

console.log('check-facts passed: 5 versions, 30 itemized orders, Keelcard captures, Mail receipts, and proposal blob verified.');
