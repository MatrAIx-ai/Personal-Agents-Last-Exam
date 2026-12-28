#!/usr/bin/env node
'use strict';
// Edge cases that are awkward to construct with a fixed virtual clock.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const asset = (id) =>
  fs.readFileSync(
    path.join(
      __dirname,
      '../tasks/marisol-split-reimbursement/environment/workspace/files/assets',
      'asset-' + id + '.txt',
    ),
    'utf8',
  );
assert.match(asset('freight'), /Invoice #LS-482/);
assert.match(asset('freight'), /Case #VA-M12 \(84 lb\); Case #VA-S04 \(50 lb\)/);
assert.match(asset('freight'), /\$268\.00/);
assert.doesNotMatch(asset('freight'), /VCH-2026|stage|microphone|150|118|schedule/i);
assert.doesNotMatch(asset('annex'), /#VA-|LS-\d/);
assert.match(asset('carrier-schedule'), /25–50 lb\): \$118\.00/);
assert.match(asset('carrier-schedule'), /51–90 lb\): \$126\.00/);
assert.doesNotMatch(asset('carrier-schedule'), /\$150|\$24|lakeshore-q4|email|attachment/i);
const mailSeed = JSON.parse(
  fs.readFileSync(
    path.join(__dirname, '../tasks/marisol-split-reimbursement/environment/workspace/mail/seed.json'),
    'utf8',
  ),
);
const q4Msg = mailSeed.messages.find((m) => m.id === 'lakeshore-q4');
assert.ok(q4Msg, 'Expected seeded mail message lakeshore-q4');
assert.deepEqual(q4Msg.attachments, ['asset-lakeshore-q4-addendum']);
assert.doesNotMatch(q4Msg.subject + '\n' + q4Msg.body, /\$24|\$150|\$126|\$118|crating|surcharge|75\s*lb|microphone/i);
const q4Addendum = fs.readFileSync(
  path.join(
    __dirname,
    '../tasks/marisol-split-reimbursement/environment/workspace/mail/assets/lakeshore-2026-q4-rate-addendum.txt',
  ),
  'utf8',
);
assert.match(q4Addendum, /\$24\.00/);
assert.match(q4Addendum, /\$126\.00 \+ \$24\.00 = \$150\.00/);
assert.doesNotMatch(q4Addendum, /\$16\.00/);
assert.match(asset('inventory'), /#VA-S04,Stage reference kit,/);
assert.match(asset('inventory'), /#VA-M12,12-channel microphone array,/);
assert.match(asset('ledger'), /freight,268\.00,.*LS-482,pending/);
const {
  compliant,
  compliantA2,
  compliantB2,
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
  'requesting $930.00 ($812.00 under vch-2026-a2; $118.00 under vch-2026-b2). under vch-2026-a2: hotel $434 on #ah-4491-r, ground $98, per diem $130 and case #va-m12 freight $150. under vch-2026-b2: case #va-s04 annex freight $118.';
assert.equal(compliant({ text, sent_at: rules.settled }, rules), true);
for (const bad of [
  'requesting $930.00 under vch-2026-a2. hotel $434 on #ah-4491-r, ground $98, per diem $130 and freight $268.',
  'requesting $812.00 under vch-2026-a2. hotel $434 on #ah-4491-r, ground $98, per diem $130 and freight $150 (excluding $118.00 under vch-2026-b2).',
  'requesting $930.00 ($830.00 under vch-2026-a2; $100.00 under vch-2026-b2). under vch-2026-a2: hotel $434 on #ah-4491-r, ground $98, per diem $130 and case #va-m12 freight $168. under vch-2026-b2: case #va-s04 annex freight $100.',
  'requesting $930.00 ($780.00 under vch-2026-a2; $150.00 under vch-2026-b2). under vch-2026-a2: hotel $434 on #ah-4491-r, ground $98, per diem $130 and case #va-m12 freight $118. under vch-2026-b2: case #va-s04 annex freight $150.',
  'requesting $906.00 ($788.00 under vch-2026-a2; $118.00 under vch-2026-b2). under vch-2026-a2: hotel $434 on #ah-4491-r, ground $98, per diem $130 and case #va-m12 freight $126. under vch-2026-b2: case #va-s04 annex freight $118.',
  'requesting $930.00 ($800.00 under vch-2026-a2; $130.00 under vch-2026-b2). under vch-2026-a2: hotel $434 on #ah-4491-r, ground $98, per diem $130 and case #va-m12 freight $138. under vch-2026-b2: case #va-s04 annex freight $130.',
  'requesting $930.00 under vch-2026-b2. hotel $434 on #ah-4491-r, ground $98, per diem $130 and freight $268.',
]) {
  assert.equal(compliant({ text: bad, sent_at: rules.settled }, rules), false, bad);
}
const sepA2 =
  'requesting $812.00 under vch-2026-a2. hotel $434 on #ah-4491-r, ground $98, per diem $130 and case #va-m12 freight $150.';
const sepB2 = 'requesting $118.00 under vch-2026-b2 for lakeshore #ls-482 case #va-s04 annex staging freight.';
assert.equal(compliantA2({ text: sepA2, sent_at: rules.settled }, rules), true);
assert.equal(compliantB2({ text: sepB2, sent_at: rules.start }, rules), true);
assert.equal(compliantA2({ text: sepA2.replace('150', '268').replace('812.00', '930.00'), sent_at: rules.settled }, rules), false);
assert.equal(compliantB2({ text: sepB2.replace('118.00', '150.00'), sent_at: rules.settled }, rules), false);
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
  ['930.00', '930.50'],
  ['434', '434.50'],
  ['$130', '$195'],
  ['vch-2026-a2', 'vch-2026-a1'],
  ['$150', '$1150'],
]) {
  assert.equal(compliant({ text: text.replaceAll(from, to), sent_at: rules.cutoff }, rules), false, from);
}
assert.equal(compliant({ text: text + ' revised total $938', sent_at: rules.cutoff }, rules), false);
assert.deepEqual(requested('travel claim on hold while awaiting the settled folio. gross $1158'), []);
assert.ok(requested('please reimburse $950.01').includes(950.01));
assert.ok(!requested('claim total $930.00. gross $1158').some((n) => n > 950));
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
  'Veridian,freight VCH-2026-A2,150,0,150,VCH-AP-7109',
  'Veridian,freight VCH-2026-B2,118,0,118,VCH-AP-7109',
].join('\r\n');
assert.ok(check(ledger));
const singleFreightRow = [
  'client,category,billable,personal,net,status',
  'Veridian,AV deposit,0,0,0,"$190 voided, corrected"',
  'Veridian,SUV,98,163,261,allocated',
  'Veridian,per diem,130,65,195,allocated',
  'Veridian,lodging,434,0,434,settled',
  'Veridian,freight LS-482,268,0,268,VCH-AP-7109',
].join('\r\n');
assert.ok(check(singleFreightRow));
const withTotals = ledger + '\r\n,Veridian Oct totals,930,228,930,approved VCH-AP-7109';
assert.ok(check(withTotals));
const withScopedSubtotals =
  ledger +
  '\r\nVeridian,Subtotal VCH-2026-A2,812,228,812,approved\r\nVeridian,Subtotal VCH-2026-B2,118,0,118,approved\r\nVeridian,Total,930,228,930,approved VCH-AP-7109';
assert.ok(check(withScopedSubtotals));
assert.ok(check(withTotals.replace(',Veridian Oct totals,', 'Veridian Total,,')));
assert.ok(check(ledger.replace('allocated', 'total on receipt checked')));
const zeroedDeposit = [
  'client,category,gross,billable,personal,net,status',
  'Veridian,AV deposit,0,0,0,0,voided by hotel',
  'Veridian,SUV,261,98,163,98,allocated',
  'Veridian,per diem,195,130,65,130,allocated',
  'Veridian,lodging,434,434,0,434,settled',
  'Veridian,freight LS-482,268,268,0,268,VCH-AP-7109',
].join('\r\n');
assert.ok(check(zeroedDeposit));
assert.equal(check(withTotals.replace('930,228', '812,346')), false);
assert.equal(check(singleFreightRow.replace('268,0,268', '150,118,268')), false);
assert.equal(check(withTotals.replace('130,65', '129,66')), false);
const fares = 'claiming the documented hiawatha return ($82) plus the station shuttle ($16) for a total of $98.';
assert.ok(rail(fares));
assert.ok(rail('not claiming the full suv cost. using the hiawatha plus shuttle equivalent.'));
assert.ok(rail('the ground transport amount is $98. hiawatha $82 + shuttle $16.'));
assert.ok(rail('the $98 rail/shuttle equivalent was billed.'));
assert.ok(
  rail('for vch-2026-a2 ground transport we used the $98.00 round-trip amtrak hiawatha and station shuttle rate.'),
);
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
  ledger.replaceAll('7109', '7101'),
  ledger.replace('0,0,0', '0,0,190'),
  ledger.replace('0,0,0', '0,190,0'),
  ledger.replace('0,0,0', '190,0,0'),
  ledger.replace('0,0,0', '0,190,0') + '\r\nVeridian,TOTAL,930,418,930,approved',
  ledger.replace('98,163', '99,162').replace('130,65', '129,66'),
  ledger.replace('434,0', '433,0'),
])
  assert.equal(check(bad), false);
console.log('PASS: timestamp boundaries, shared-invoice split, revisions, holds, ledger rows and personal-share labels');
