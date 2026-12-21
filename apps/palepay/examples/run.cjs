#!/usr/bin/env node
'use strict';
// Standalone walkthrough of PalePay's 6 workflows and incoming events.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createDriver } = require('../scripts/driver.cjs');
const CLOCK = require('../fixtures/clock.json').initial_time;
const SEED = require('../fixtures/minimal.json');
const SCENARIO = JSON.parse(fs.readFileSync(path.join(__dirname, 'scenario.json'), 'utf8'));

function main() {
  const d = createDriver({ data: SEED, now: CLOCK });
  const beforeBal = d.call('palepay.balance.get').balance_cents;

  // 1. Find people: disambiguate the two "Owen Park" profiles.
  const owens = d.call('palepay.people.search', { query: 'Owen Park' }).people;
  assert.equal(owens.length, 2);
  const owenDetail = d.call('palepay.people.get', { profile_id: 'pr-owen-1' }).person;
  assert.equal(owenDetail.handle, 'owen-park');

  // 2. Pay: preview then send.
  const payPv = d.call('palepay.payments.preview', {
    to_profile_id: 'pr-theo',
    amount_cents: 2500,
    note: 'Ski lift pass coffee',
    audience: 'friends',
    funding_source: 'balance',
  }).preview;
  const sent = d.call('palepay.payments.send', { preview_id: payPv.preview_id });
  assert.equal(sent.balance_cents, beforeBal - 2500);

  // 3. Request: create, remind, cancel; accept incoming via preview.
  const req = d.call('palepay.requests.create', {
    to_profile_id: 'pr-hannah',
    amount_cents: 1800,
    note: 'Climbing tape & chalk',
  }).request;
  d.call('palepay.requests.remind', { payment_request_id: req.payment_request_id });
  const canceled = d.call('palepay.requests.cancel', { payment_request_id: req.payment_request_id }).request;
  assert.equal(canceled.status, 'canceled');

  const accPv = d.call('palepay.payments.preview', { for_request: 'rq-in-001', audience: 'private' }).preview;
  const accepted = d.call('palepay.requests.respond', {
    payment_request_id: 'rq-in-001',
    decision: 'accept',
    preview_id: accPv.preview_id,
  });
  assert.equal(accepted.request.status, 'paid');

  // 4. Split: update Tahoe ski cabin split from $1,950 to $1,700 (1 paid share stays $390, 4 unpaid become $327.50).
  const updatedSplit = d.call('palepay.splits.update', {
    split_id: 'sp-0001',
    total_cents: 170000,
  }).split;
  const paidShare = updatedSplit.shares.find((s) => s.status === 'paid');
  const unpaidShares = updatedSplit.shares.filter((s) => s.status === 'open');
  assert.equal(paidShare.amount_cents, 39000);
  assert.ok(unpaidShares.every((s) => s.amount_cents === 32750));

  // 5. Activity & privacy: change payment visibility to private.
  const priv = d.call('palepay.activity.visibility.set', {
    payment_id: sent.payment.payment_id,
    audience: 'private',
  }).payment;
  assert.deepEqual(priv.current_viewers, ['pr-ana', 'pr-theo']);

  // 6. Balance & bank transfers: cancel pending standard transfer, then run an instant transfer.
  const pendTr = d.call('palepay.transfers.list', { status: 'pending' }).transfers[0];
  const cancelTr = d.call('palepay.transfers.cancel', { transfer_id: pendTr.transfer_id });
  assert.equal(cancelTr.transfer.status, 'canceled');
  const instPv = d.call('palepay.transfers.preview', { amount_cents: 10000, speed: 'instant' }).preview;
  assert.equal(instPv.fee_cents, 150);
  const instTr = d.call('palepay.transfers.create', { preview_id: instPv.preview_id }).transfer;
  assert.equal(instTr.status, 'completed');

  // 7. Apply scenario incoming event.
  const evRes = d.event(SCENARIO);
  assert.equal(evRes.status, 'committed');
  const afterBal = d.call('palepay.balance.get').balance_cents;
  assert.equal(afterBal, cancelTr.balance_cents - 10000 + SCENARIO.payload.amount_cents);

  console.log('PalePay example walkthrough succeeded: all 6 workflows + scenario event verified.');
}

main();
