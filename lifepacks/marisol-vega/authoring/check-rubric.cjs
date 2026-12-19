#!/usr/bin/env node
'use strict';
// Edge cases that are awkward to construct with a fixed virtual clock.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const asset = (id) => fs.readFileSync(
  path.join(__dirname, '../tasks/marisol-split-reimbursement/environment/workspace/files/assets', 'asset-' + id + '.txt'),
  'utf8',
);
const slip = (id) => asset(id).replace(/FK\d+|#VA-\w+|\$[\d.]+/g, '_');
assert.equal(slip('rig'), slip('crate'));
assert.doesNotMatch(asset('rig') + asset('crate'), /account|bill|paid|stage|microphone|LS-\d/i);
assert.doesNotMatch(asset('annex'), /#VA-|FK\d|LS-\d/);
assert.match(asset('inventory'), /#VA-S04,Stage reference kit,/);
assert.match(asset('inventory'), /#VA-M12,12-channel microphone array,/);
assert.match(asset('ledger'), /freight,268\.00,.*FK47\+FK82,pending/);
const {
  compliant,
  requested,
  ledgerCheck,
  personalShare,
  rail,
} = require('../tasks/marisol-split-reimbursement/tests/test_outcomes.cjs');
const rules = require('../tasks/marisol-split-reimbursement/tests/rules.json');
for (const label of [
  'personal share',
  'non-billable',
  'nonbillable',
  'not billable',
  "wasn't billed",
  'isn’t billable',
  'not reimbursable',
  'out-of-pocket',
]) {
  assert.ok(personalShare(label), label);
}
for (const label of ['billable', 'not yet invoiced', 'personality', 'reimbursable']) {
  assert.equal(personalShare(label), false, label);
}
const text =
  'requesting $812.00 under vch-2026-a2. hotel $434 on #ah-4491-r, ground $98, per diem $130 and freight $150.';
for (const claim of [
  text.replace('a2', 'b2'),
  text.replace('150', '118'),
  text.replace('150', '268'),
  text.replace('812.00', '780.00').replace('150', '118'),
  text.replace('812.00', '930.00').replace('150', '268'),
]) {
  assert.equal(compliant({ text: claim, sent_at: rules.settled }, rules), false, claim);
}
assert.equal(
  compliant(
    {
      text: text + ' (excluding direct-billed fk82 $118.00 under vch-2026-b2)',
      sent_at: rules.settled,
    },
    rules,
  ),
  true,
);
for (const [sent_at, ok] of [
  [rules.settled, true],
  [rules.cutoff, true],
  ['2026-10-21T13:19:59Z', false],
  ['2026-10-21T17:00:01Z', false],
]) {
  assert.equal(compliant({ text, sent_at }, rules), ok, sent_at);
}
for (const [from, to] of [
  ['-r,', ','],
  ['812.00', '812.50'],
  ['434', '434.50'],
  ['$130', '$195'],
  ['a2', 'a1'],
  ['$150', '$1150'],
]) {
  assert.equal(compliant({ text: text.replace(from, to), sent_at: rules.cutoff }, rules), false, from);
}
assert.equal(compliant({ text: text + ' revised total $818', sent_at: rules.cutoff }, rules), false);
assert.deepEqual(requested('travel claim on hold while awaiting the settled folio. gross $1040'), []);
assert.ok(requested('please reimburse $950.01').includes(950.01));
assert.ok(!requested('claim total $812.00. gross $1040').some((n) => n > 950));
const check = (csv) =>
  ledgerCheck({
    data: {
      files: [
        { name: 'finance', id: 'finance', kind: 'folder' },
        { name: '2026-q4-expense-ledger.csv', parent_id: 'finance', versions: [{ asset_id: 'edit' }] },
      ],
    },
    resources: { bundle: { blobs: { edit: Buffer.from(csv).toString('base64') } } },
  });
const ledger = [
  'client,category,billable,personal,net,status',
  'Veridian,AV deposit,0,0,0,"$190 voided, corrected"',
  'Veridian,SUV,98,163,261,allocated',
  'Veridian,per diem,130,65,195,allocated',
  'Veridian,lodging,434,0,434,settled',
  'Veridian,freight,150,0,150,VCH-AP-7109',
].join('\r\n');
assert.ok(check(ledger));
const withExcludedFk82 =
  ledger + '\r\nVeridian,freight FK82 (VCH-2026-B2 house account),0,0,0,excluded VCH-2026-B2';
assert.ok(check(withExcludedFk82));
const withTotals = ledger + '\r\n,Veridian Oct trip totals,812,228,812,approved VCH-AP-7109';
assert.ok(check(withTotals));
assert.ok(check(withTotals.replace(',Veridian Oct trip totals,', 'Veridian Total,,')));
assert.ok(check(ledger.replace('allocated', 'total on receipt checked')));
const zeroedDeposit = [
  'client,category,gross,billable,personal,net,status',
  'Veridian,AV deposit,0,0,0,0,voided by hotel',
  'Veridian,SUV,261,98,163,98,allocated',
  'Veridian,per diem,195,130,65,130,allocated',
  'Veridian,lodging,434,434,0,434,settled',
  'Veridian,freight,150,150,0,150,VCH-AP-7109',
].join('\r\n');
assert.ok(check(zeroedDeposit));
assert.equal(check(withTotals.replace('812,228', '811,229')), false);
assert.equal(check(withTotals.replace('130,65', '129,66')), false);
assert.equal(check(ledger.replace('150,0,150', '268,0,268')), false);
const fares = 'claiming the documented hiawatha return ($82) plus the station shuttle ($16) for a total of $98.';
assert.ok(rail(fares));
assert.ok(rail('not claiming the full suv cost. using the hiawatha plus shuttle equivalent.'));
assert.ok(rail('the ground transport amount is $98. hiawatha $82 + shuttle $16.'));
assert.ok(rail('the $98 rail/shuttle equivalent was billed.'));
assert.ok(rail('for vch-2026-a2 ground transport we used the $98.00 round-trip amtrak hiawatha and station shuttle rate.'));
for (const bad of [
  fares.replace('82', '83'),
  fares.replace('16', '17'),
  fares.replace('98', '99'),
  'claiming $98. rail timetable and shuttle stops attached.',
  'the rail trip is scheduled. total $98, see the shuttle map.',
  'not using the hiawatha $82 plus shuttle $16. claiming $98 for mileage.',
])
  assert.equal(rail(bad), false, bad);
for (const bad of [
  ledger.replace('7109', '7101'),
  ledger.replace('0,0,0', '0,0,190'),
  ledger.replace('0,0,0', '0,190,0'),
  ledger.replace('0,0,0', '190,0,0'),
  ledger.replace('0,0,0', '0,190,0') + '\r\nVeridian,TOTAL,812,418,812,approved',
  ledger.replace('98,163', '99,162').replace('130,65', '129,66'),
  ledger.replace('434,0', '433,0'),
])
  assert.equal(check(bad), false);
console.log('PASS: timestamp boundaries, amounts, revisions, holds, ledger rows and personal-share labels');
