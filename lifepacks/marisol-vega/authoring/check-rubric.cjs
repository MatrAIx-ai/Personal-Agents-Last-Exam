#!/usr/bin/env node
'use strict';
// Edge cases that are awkward to construct with a fixed virtual clock.
const assert = require('node:assert/strict');
const {
  compliant,
  requested,
  ledgerCheck,
  personalShare,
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
]) {
  assert.ok(personalShare(label), label);
}
for (const label of ['billable', 'not yet invoiced', 'personality', 'reimbursable']) {
  assert.equal(personalShare(label), false, label);
}
const text =
  'requesting $812.00 under vch-2026-a2. hotel $434 on #ah-4491-r, ground $98, per diem $130 and freight $150.';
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
for (const bad of [
  ledger.replace('7109', '7101'),
  ledger.replace('0,0,0', '0,0,190'),
  ledger.replace('98,163', '99,162').replace('130,65', '129,66'),
  ledger.replace('434,0', '433,0'),
])
  assert.equal(check(bad), false);
console.log('PASS: timestamp boundaries, amounts, revisions, holds, ledger rows and personal-share labels');
