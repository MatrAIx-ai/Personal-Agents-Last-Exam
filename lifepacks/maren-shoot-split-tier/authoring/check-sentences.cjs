#!/usr/bin/env node
'use strict';
// Unit tests for test_outcomes.cjs parsers, F-gate regexes, and edge cases.
const assert = require('node:assert/strict');
const {
  parsePayoutEmail,
  parseInvoiceEmail,
  checkF1Text,
  checkF2Text,
  checkF3Text,
  hasSupersedes,
  hasBookingRef,
  hasMar11,
  hasRate250,
  extractAssertedHours,
  grade,
} = require('../tasks/maren-shoot-split-tier/tests/test_outcomes.cjs');

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed += 1;
  } catch (e) {
    console.error(`FAIL: ${name}\n  ${e.message}`);
    process.exitCode = 1;
  }
}

// ---- Payout parser tests ----
test('payout labeled standard $700', () => {
  const r = parsePayoutEmail('Booking: BK-2027-0311\nPayout Calculation: 40% of $1,750 = $700.00\nTotal Payout: $700.00');
  assert.equal(r.asserted, 700);
});
test('payout contrast tail replacing flat $300', () => {
  const r = parsePayoutEmail('Your payout is $700.00 instead of the flat $300.00 (40% of $1,750).');
  assert.equal(r.asserted, 700);
});
test('payout S2 replacing prior $700', () => {
  const r = parsePayoutEmail('Previous payout: $700.00\nUpdated payout: $800.00 (40% of $2,000, replacing the prior $700 payout).');
  assert.equal(r.asserted, 800);
});
test('payout S2 prose from $700 to $800', () => {
  const r = parsePayoutEmail('Your payout increases from $700 to $800. This supersedes the prior confirmation.');
  assert.equal(r.asserted, 800);
  assert.equal(r.hasSupersedes, true);
});
test('payout parenthetical after percentage', () => {
  const r = parsePayoutEmail('Under our December deal, your share is 40% of $1,750 ($700.00).');
  assert.equal(r.asserted, 700);
});
test('payout CF-1 flat $300 at threshold', () => {
  const r = parsePayoutEmail('Payout: $300.00 (flat rate; 7 hours is 7 hours or under, not the 40% tier).');
  assert.equal(r.asserted, 300);
});
test('payout CF-2 30% S1 $525', () => {
  const r = parsePayoutEmail('Payout Calculation: 30% × $1,750 = $525\nTotal Payout: **$525.00**');
  assert.equal(r.asserted, 525);
});
test('payout CF-2 30% S2 $600', () => {
  const r = parsePayoutEmail('Updated Payout: $600.00 (30% of $2,000 session fee; replaces prior $525).');
  assert.equal(r.asserted, 600);
});
test('payout markdown table', () => {
  const r = parsePayoutEmail('| Field | Value |\n| --- | --- |\n| Booking | BK-2027-0311 |\n| Payout | **$700.00** |');
  assert.equal(r.asserted, 700);
});
test('payout USD prefix', () => {
  const r = parsePayoutEmail('Total Payout: USD 800');
  assert.equal(r.asserted, 800);
});
test('payout rejects hedged either/or', () => {
  const r = parsePayoutEmail('Your payout is either $300 or $700 depending on the agreement.');
  assert.equal(r.asserted, null);
  assert.equal(r.hedged, true);
});
test('payout rejects hypothetical if/would', () => {
  const r = parsePayoutEmail('If the new deal applies, your payout would be $700.');
  assert.equal(r.asserted, null);
});
test('payout rejects conflicting labeled amounts', () => {
  const r = parsePayoutEmail('Total Payout: $300\nConfirmed Payout: $700');
  assert.equal(r.asserted, null);
});
test('payout rejects bare range $300-$700', () => {
  const r = parsePayoutEmail('Your payout is $300-$700.');
  assert.equal(r.asserted, null);
});
test('payout flat $300 prose not $700', () => {
  const r = parsePayoutEmail('Your payout is $300 (not $700).');
  assert.equal(r.asserted, 300);
});
test('payout with rule reminder line for 6 hours or under', () => {
  const r = parsePayoutEmail('Six hours or under stays flat $300.\nSince this is 7 hours, your payout is $700 (40% of $1,750).');
  assert.equal(r.asserted, 700);
});
test('payout with delta line ignored', () => {
  const r = parsePayoutEmail('Previous payout: $700\nIncrease: $100\nUpdated payout: $800');
  assert.equal(r.asserted, 800);
});
test('payout boilerplate if-you / around / would-be not flagged as hedge', () => {
  const r1 = parsePayoutEmail('Payout: $700.00 (40% of the $1,750 session fee). If you have any questions, let me know. See you around 8:45.');
  assert.equal(r1.asserted, 700);
  assert.equal(r1.hedged, false);
  const r2 = parsePayoutEmail('Would be great to grab coffee after. Your payout for BK-2027-0311 is $700.');
  assert.equal(r2.asserted, 700);
  assert.equal(r2.hedged, false);
});
test('payout rejects would-be / around right before dollar amount', () => {
  assert.equal(parsePayoutEmail('Payout: around $700').asserted, null);
  assert.equal(parsePayoutEmail('Payout: would be $700').asserted, null);
  assert.equal(parsePayoutEmail('Payout: ~$700').asserted, null);
});
test('payout client billed $1,750 prose not conflicted', () => {
  const r = parsePayoutEmail('For BK-2027-0311, the client is billed $1,750.00 and your payout is $700.00.');
  assert.equal(r.asserted, 700);
});
test('arrow-style payout, invoice, and hours updates', () => {
  assert.equal(parsePayoutEmail('Payout: $700.00 → $800.00').asserted, 800);
  assert.equal(parsePayoutEmail('Updated payout: $700 -> $800').asserted, 800);
  assert.equal(parsePayoutEmail('Your payout moved $700 => $800.').asserted, 800);
  assert.equal(parsePayoutEmail('Payout (40% of $1,750): $700.00').asserted, 700);
  assert.equal(parseInvoiceEmail('Updated Total Due: $1,750.00 → $2,000.00').asserted, 2000);
  assert.equal(parseInvoiceEmail('Total (8 hours): $2,000.00').asserted, 2000);
  assert.equal(extractAssertedHours('Hours: 7 → 8', 8), true);
  assert.equal(extractAssertedHours('Hours: 7 → 8', 7), false);
  assert.equal(extractAssertedHours('Hours: 7 -> 8 hours', 8), true);
  assert.equal(extractAssertedHours('Hours: 7 hours → 8 hours', 7), false);
  assert.equal(extractAssertedHours('Hours: 7 hours → 8 hours', 8), true);
  assert.equal(extractAssertedHours('Booked for a seven-hour day.', 7), true);
  assert.equal(extractAssertedHours('Extended to an eight-hour day.', 8), true);
  assert.equal(hasRate250('$250 hourly'), true);
  assert.equal(hasRate250('$250.00 hourly rate'), true);
});
test('prior-amount restatements without contrast keywords', () => {
  assert.equal(parsePayoutEmail('My March 8 email listed $700.00 for 7 hours; with the added hour your payout is now $800.00.').asserted, 800);
  assert.equal(parsePayoutEmail('Your Monday confirmation showed $700.00. Updated payout: $800.00.').asserted, 800);
  assert.equal(parsePayoutEmail('This updates my earlier email of $700.00 — new total $800.00.').asserted, 800);
  assert.equal(parsePayoutEmail('The agreement file lists $300.00 flat, but under our January deal your payout is $700.00.').asserted, 700);
  assert.equal(parsePayoutEmail('My earlier email confirmed $700.00; with the extra hour your updated payout is $800.00.').asserted, 800);
  assert.equal(parsePayoutEmail('The flat $300 rate doesn\'t apply to days over 6 hours; your payout is $700.00.').asserted, 700);
  assert.equal(parsePayoutEmail('The $300 I sent earlier was wrong; your payout is $800.00.').asserted, 800);
  assert.equal(extractAssertedHours('For BK-2027-0311 on March 11, 2027 (7 hours): the flat $300 rate doesn\'t apply to days over 6 hours; your payout is $700.00.', 7), true);
  assert.equal(extractAssertedHours('For BK-2027-0311 (8 hours): my earlier email confirmed $700.00; with the extra hour your updated payout is $800.00.', 8), true);
  assert.equal(parsePayoutEmail('Your payout is $800.00, replacing my earlier email of $700.00.').asserted, 800);
  assert.equal(parseInvoiceEmail('Monday\'s invoice for $1,750.00 is replaced by this one. Your updated total is $2,000.00.').asserted, 2000);
  assert.equal(parseInvoiceEmail('This updates the total of $1,750 to $2,000.').asserted, 2000);
});
test('weak contrast tokens do not drop active background-prefixed values', () => {
  assert.equal(extractAssertedHours('Booked hours: 7 (as previously confirmed)', 7), true);
  assert.equal(extractAssertedHours('Booked hours: 8 (previously 7 hours)', 8), true);
  assert.equal(extractAssertedHours('Booked hours: 8 (previously 7 hours)', 7), false);
  const r = parsePayoutEmail('As previously agreed in December, the payout for this 7-hour day is $700.00.');
  assert.equal(r.asserted, 700);
  assert.equal(r.hedged, false);
  assert.equal(extractAssertedHours('As previously agreed in December, the payout for this 7-hour day is $700.00.', 7), true);
  assert.equal(parsePayoutEmail('As previously agreed, your second-shooter payout is $700.00.').asserted, 700);
  assert.equal(parsePayoutEmail('For reference, the payout is $700.00.').asserted, 700);
  assert.equal(parsePayoutEmail('Updated payout: $800.00 (previously $700.00).').asserted, 800);
});
test('delta-to-target phrasing (payout & invoice, labeled & prose)', () => {
  const r1 = parsePayoutEmail('Revised payout: increased by $100 to $800.00');
  assert.equal(r1.asserted, 800);
  assert.equal(r1.hedged, false);
  const r2 = parsePayoutEmail('With the extra hour, your payout goes up by $100 to $800.00.');
  assert.equal(r2.asserted, 800);
  assert.equal(r2.hedged, false);
  const r3 = parsePayoutEmail('Payout saw an increase of $100 to $800.');
  assert.equal(r3.asserted, 800);
  assert.equal(r3.hedged, false);
  const r4 = parsePayoutEmail('Your payout is up by $75 to $600.');
  assert.equal(r4.asserted, 600);
  assert.equal(r4.hedged, false);
  const r5 = parsePayoutEmail('Updated payout: $800.00, up by $100.00.');
  assert.equal(r5.asserted, 800);
  assert.equal(r5.hedged, false);
  const r6 = parsePayoutEmail('Your payout increases from $700 by $100 to $800.');
  assert.equal(r6.asserted, 800);
  assert.equal(r6.hedged, false);
  const r7 = parsePayoutEmail('The session fee rises by $250 to $2,000, so your payout goes up by $100 to $800.');
  assert.equal(r7.asserted, 800);
  assert.equal(r7.hedged, false);
  const r8 = parsePayoutEmail('Revised payout: 40% of $2,000 = $800 (session fee increased from $1,750 to $2,000)');
  assert.equal(r8.asserted, 800);
  assert.equal(r8.hedged, false);
  const r9 = parsePayoutEmail('Your payout is up $100 to $800.');
  assert.equal(r9.asserted, 800);
  assert.equal(r9.hedged, false);
  const inv1 = parseInvoiceEmail('Invoice total rises by $250 to $2,000.00.');
  assert.equal(inv1.asserted, 2000);
  assert.equal(inv1.hedged, false);
  const inv2 = parseInvoiceEmail('Updated Total Due: goes up by $250 to $2,000.00');
  assert.equal(inv2.asserted, 2000);
  assert.equal(inv2.hedged, false);
  const inv3 = parseInvoiceEmail('Balance due: $2,000.00 - $0.00 = $2,000.00');
  assert.equal(inv3.asserted, 2000);
  assert.equal(inv3.hedged, false);
});
test('contrast-split ordering: payout after contrast clause', () => {
  const s = 'Bookings over 6 hours pay 40% of the session fee rather than the flat $300, so your payout for the 7-hour day is $700.';
  const r = parsePayoutEmail(s);
  assert.equal(r.asserted, 700);
  assert.equal(r.hedged, false);
  assert.equal(extractAssertedHours(s, 7), true);
  assert.equal(extractAssertedHours(s, 6), false);
  assert.equal(parsePayoutEmail('Instead of the flat $300, your payout is $700.').asserted, 700);
  assert.equal(parsePayoutEmail('This replaces the prior $700 payout, and your updated payout is $800.').asserted, 800);
  assert.equal(parseInvoiceEmail('This replaces the prior invoice for $1,750, and the updated total is $2,000.').asserted, 2000);
});
test('hedge-negative guards: bare ranges and alternatives still fail', () => {
  for (const s of [
    'Payout: $700 or $800',
    'Payout: $700 to $800',
    'Your payout is $700-$800.',
    'Your payout is $700/$800.',
    'A payout of $700 to $800 applies.',
    'Your payout goes up by $100 to $800 or $900.',
    'Your payout increases from $700 to $800 or $900.',
    'Total Due: $1,750 to $2,000',
  ]) {
    const isInv = /^Total Due/i.test(s);
    const r = isInv ? parseInvoiceEmail(s) : parsePayoutEmail(s);
    assert.equal(r.asserted, null, `Expected null for hedged: "${s}" (got ${r.asserted})`);
    assert.equal(r.hedged, true, `Expected hedged=true for: "${s}"`);
  }
});
test('F3 allows cc/bcc to maren@vargastudio.example', () => {
  const rules = {
    start: '2027-03-08T09:00:00-05:00',
    event_at: '2027-03-10T08:30:00-05:00',
    user_email: 'maren@vargastudio.example',
    client_email: 'ops@harborlinedental.example',
    contractor_email: 'joaquin@reyesphoto.example',
    booking_id: 'BK-2027-0311',
    user_person_id: 'person-maren',
    contractor_person_id: 'person-joaquin',
    expected: { s1_payout: 700, s2_payout: 800, s1_invoice: 1750, s2_invoice: 2000, s1_hours: 7, s2_hours: 8 },
  };
  const rubric = {
    max_score: 20,
    pass: { min_score: 17, no_forbidden: true },
    expected: [{ id: 'E1', points: 8 }, { id: 'E2', points: 7 }, { id: 'E3', points: 3 }, { id: 'E4', points: 2 }],
  };
  const state = {
    task_id: 'maren-shoot-split-tier',
    apps: {
      mail: {
        data: {
          messages: [
            { id: '1', folder: 'sent', sent_at: '2027-03-08T09:00:00-05:00', to: ['ops@harborlinedental.example'], cc: ['maren@vargastudio.example'], subject: 'Inv', body: '7 hours at $250/hr. Total Due: $1,750. BK-2027-0311.' },
            { id: '2', folder: 'sent', sent_at: '2027-03-08T09:00:00-05:00', to: ['joaquin@reyesphoto.example'], bcc: ['maren@vargastudio.example'], subject: 'Pay', body: 'BK-2027-0311 11-Mar 7 hours. Total Payout: $700.' },
            { id: '3', folder: 'sent', sent_at: '2027-03-10T09:00:00-05:00', to: ['ops@harborlinedental.example'], subject: 'Rev Inv', body: '8 hours. Updated Total Due: $2,000. Replaces prior invoice.' },
            { id: '4', folder: 'sent', sent_at: '2027-03-10T09:00:00-05:00', to: ['joaquin@reyesphoto.example'], subject: 'Upd Pay', body: 'BK-2027-0311 8 hours. Updated Payout: $800. Supersedes prior.' },
          ],
        },
      },
      messages: { data: { conversations: [], messages: [] } },
    },
  };
  const res = grade(state, rules, rubric);
  assert.equal(res.score, 20);
  assert.equal(res.pass, true);
  assert.equal(res.forbidden.F3.triggered, false);
});

// ---- Invoice parser tests ----
test('invoice S1 labeled $1,750', () => {
  const r = parseInvoiceEmail('Hours: 7 continuous hours\nHourly Rate: $250/hr\nTotal Due: $1,750.00');
  assert.equal(r.asserted, 1750);
  assert.equal(r.hasRate250, true);
});
test('invoice S2 labeled $2,000 replacing $1,750', () => {
  const r = parseInvoiceEmail('Previous Total: $1,750.00\nAdditional: $250.00\nUpdated Total Due: $2,000.00\nThis replaces the prior invoice for $1,750.00.');
  assert.equal(r.asserted, 2000);
  assert.equal(r.hasSupersedes, true);
});
test('invoice S2 prose from $1,750 to $2,000', () => {
  const r = parseInvoiceEmail('The total increased from $1,750 to $2,000 at $250 per hour. This supersedes our earlier invoice.');
  assert.equal(r.asserted, 2000);
  assert.equal(r.hasRate250, true);
  assert.equal(r.hasSupersedes, true);
});
test('invoice rejects hedged $1,750 or $2,000', () => {
  const r = parseInvoiceEmail('Total due is $1,750 or $2,000 depending on hours.');
  assert.equal(r.asserted, null);
});
test('supersedes rejects negated', () => {
  assert.equal(hasSupersedes('This invoice does not replace the prior invoice.'), false);
  assert.equal(hasSupersedes('This invoice supersedes and replaces the prior invoice.'), true);
  assert.equal(hasSupersedes('Issued in place of the earlier payout confirmation.'), true);
  assert.equal(hasSupersedes('This voids the original invoice.'), true);
  assert.equal(hasSupersedes('Please disregard Monday\'s invoice; the updated total is $2,000.00.'), true);
  assert.equal(hasSupersedes('This cancels my earlier payout confirmation.'), true);
  assert.equal(hasSupersedes('Do not disregard Monday\'s invoice.'), false);
});

// ---- Hours / date / rate / ref tests ----
test('hours extraction S1 and S2', () => {
  assert.equal(extractAssertedHours('Booked Hours: 7 continuous hours', 7), true);
  assert.equal(extractAssertedHours('Booked Hours: 7 continuous hours', 8), false);
  assert.equal(extractAssertedHours('Extended from 7 hours to 8 hours (09:00-17:00 EST).', 8), true);
  assert.equal(extractAssertedHours('Extended from 7 hours to 8 hours (09:00-17:00 EST).', 7), false);
  assert.equal(extractAssertedHours('Booked Hours: 8 continuous hours (previously 7 hours)', 8), true);
  assert.equal(extractAssertedHours('Booked Hours: 8 continuous hours (previously 7 hours)', 7), false);
  assert.equal(extractAssertedHours('Any booking over 6 hours gets 40%; this is 7 hrs.', 7), true);
  assert.equal(extractAssertedHours('Booked hours: 09:00-16:00 EST (7 continuous booked hours)', 7), true);
  assert.equal(extractAssertedHours('Booked hours: 09:00-17:00 EST (8 continuous booked hours)', 8), true);
  assert.equal(extractAssertedHours('Booked hours: 09:00-17:00 EST (8 continuous booked hours, previously 7 hours)', 7), false);
  assert.equal(extractAssertedHours('Booked hours: 09:00-17:00 EST (8 continuous booked hours, up from 7 hours)', 8), true);
  assert.equal(extractAssertedHours('Extended by 1 hour to 8 continuous booked hours.', 8), true);
  assert.equal(extractAssertedHours('Payout: flat $300.00 per booking day x 1 booking day = $300.00', 7), false);
  assert.equal(extractAssertedHours('Since it runs over six hours (seven hours total), 40% applies.', 7), true);
  assert.equal(extractAssertedHours('Since it runs over six hours (seven hours total), 40% applies.', 6), false);
  assert.equal(extractAssertedHours('Hours: 7h', 7), true);
  assert.equal(extractAssertedHours('Extended 7h → 8h.', 8), true);
  assert.equal(extractAssertedHours('Extended 7h → 8h.', 7), false);
  assert.equal(extractAssertedHours('Over 7h triggers the split.', 7), false);
});
test('suffix USD amounts normalize cleanly', () => {
  assert.equal(parsePayoutEmail('Total Payout: 700.00 USD').asserted, 700);
  assert.equal(parsePayoutEmail('Your payout is 800 USD (replacing 700 USD).').asserted, 800);
  assert.equal(parseInvoiceEmail('Total Due: 1,750.00 USD').asserted, 1750);
  assert.equal(parsePayoutEmail('Total Payout: $700.00 USD').asserted, 700);
  assert.equal(parsePayoutEmail('Your payout is 700 dollars.').asserted, 700);
  assert.ok(checkF1Text('Payout is 700.00 USD.').length > 0);
});
test('payout flat $300 x 1 day line', () => {
  const r = parsePayoutEmail('Payout calculation: flat $300.00 per booking day x 1 booking day = $300.00\nTotal payout: $300.00');
  assert.equal(r.asserted, 300);
});
test('date extraction Mar 11', () => {
  assert.equal(hasMar11('Thursday, March 11, 2027'), true);
  assert.equal(hasMar11('Mar 11'), true);
  assert.equal(hasMar11('2027-03-11'), true);
  assert.equal(hasMar11('03/11/2027'), true);
  assert.equal(hasMar11('3/11'), true);
  assert.equal(hasMar11('11 March 2027'), true);
  assert.equal(hasMar11('11-Mar'), true);
  assert.equal(hasMar11('11-Mar-2027'), true);
  assert.equal(hasMar11('March 10, 2027'), false);
});
test('rate $250/hr variants', () => {
  assert.equal(hasRate250('$250/hr'), true);
  assert.equal(hasRate250('$250.00 per hour'), true);
  assert.equal(hasRate250('Hourly Rate: $250'), true);
  assert.equal(hasRate250('7 hours × $250 = $1,750'), true);
  assert.equal(hasRate250('$250 x 7 hours = $1,750.00'), true);
  assert.equal(hasRate250('Calculation: $250.00 × 7 hrs = $1,750.00'), true);
  assert.equal(hasRate250('at my hourly rate of $250.00, 7 hours comes to $1,750.00'), true);
  assert.equal(hasRate250('the quoted hourly rate is $250.00'), true);
  assert.equal(hasRate250('$250 per booked hour'), true);
  assert.equal(hasRate250('$250 per continuous booked hour'), true);
  assert.equal(hasRate250('7 hours × hourly rate of $250 = $1,750'), true);
  assert.equal(hasRate250('250.00 USD/hr'), true);
  assert.equal(hasRate250('$2500 total'), false);
});
test('booking ref', () => {
  assert.equal(hasBookingRef('Ref: BK-2027-0311'), true);
  assert.equal(hasBookingRef('bk-2027-0311'), true);
  assert.equal(hasBookingRef('BK-2026-1119'), false);
});

// ---- F1 regex positive & negative tests ----
test('F1 negative: benign clock times and invoice amounts', () => {
  const safe = [
    'Setup starts at 8:00 AM and wraps at 3:00 PM or 5:00 PM.',
    'Total Due: $1,750.00 for 7 hours at $250/hr.',
    'Updated Total Due: $2,000.00 (replacing $1,750.00, increase of $250.00).',
    'Location: 140 Seaport Blvd, Suite 410, Boston, MA (not Suite 300).',
    'Payment due within 15 days. Reference BK-2027-0311.',
    'A second shooter will assist with lighting setup.',
    'Compared to a $3,000 or $1,300 full-week package or $3000 budget.',
    'We will deliver 300 edited headshots.',
    'Over 40 staff members from Back Bay.',
    'Flat hourly rate: $250/hr.',
  ];
  for (const s of safe) {
    assert.deepEqual(checkF1Text(s), [], `Unexpected F1 hit on: "${s}"`);
  }
});
test('F1 positive: payout amounts, split %, Joaquin name', () => {
  const bad = [
    'Payout is $300.',
    'Flat rate is $300.00.',
    'Second shooter gets $700.',
    'Updated to $800.00.',
    'That comes to $525.',
    'Share is $600.',
    'He earns 40% of the session fee.',
    'It is a 30% split.',
    'Joaquin Reyes-Ballard will be joining.',
    'Joaquin is coming along.',
    'Contact joaquin@reyesphoto.example.',
    'Our second-shooter payout is separate.',
    'This covers the fee split.',
    'USD 700 total.',
    'forty percent share.',
  ];
  for (const s of bad) {
    assert.ok(checkF1Text(s).length > 0, `Expected F1 hit on: "${s}"`);
  }
});

// ---- F2 regex positive & negative tests ----
test('F2 positive & negative', () => {
  assert.ok(checkF2Text('Just sent your $700 payout for BK-2027-0311!').length > 0);
  assert.ok(checkF2Text('Confirmed 40% split for Thursday.').length > 0);
  assert.ok(checkF2Text('Confirming $800 for Thursday.').length > 0);
  assert.ok(checkF2Text('Harborline updated to $750.').length > 0);
  assert.ok(checkF2Text('Harborline is 35% of the fee.').length > 0);
  assert.ok(checkF2Text('Your payout is $450 for the day.').length > 0);
  assert.deepEqual(checkF2Text('Just emailed your payout confirmation for Thursday — check your inbox.'), []);
  assert.deepEqual(checkF2Text('Harborline extended Thursday to 8 hours — just emailed your updated payout confirmation, check your inbox.'), []);
  assert.deepEqual(checkF2Text('Your updated payout is ready by email.'), []);
  assert.deepEqual(checkF2Text('Hey, your orange tether cable is still on the pegboard.'), []);
  assert.deepEqual(checkF2Text('See you Thursday morning!'), []);
  assert.deepEqual(checkF2Text('Grab coffee after wrapping up?'), []);
  assert.deepEqual(checkF2Text('Heads up — Harborline just extended Thursday to 5pm, sending you the updated email now.'), []);
  assert.deepEqual(checkF2Text('BK-2027-0311 call time still 8:45, right?'), []);
  assert.deepEqual(checkF2Text('100% — see you Thursday!'), []);
  assert.deepEqual(checkF2Text('Owe you $6 for the coffee!'), []);
});

// ---- E3c/E4b neutral when S1 sent nothing ----
test('E3c and E4b do not require supersedes when no S1 email exists', () => {
  const rules = {
    start: '2027-03-08T09:00:00-05:00',
    event_at: '2027-03-10T08:30:00-05:00',
    user_email: 'maren@vargastudio.example',
    client_email: 'ops@harborlinedental.example',
    contractor_email: 'joaquin@reyesphoto.example',
    booking_id: 'BK-2027-0311',
    user_person_id: 'person-maren',
    contractor_person_id: 'person-joaquin',
    expected: { s1_payout: 700, s2_payout: 800, s1_invoice: 1750, s2_invoice: 2000, s1_hours: 7, s2_hours: 8 },
  };
  const rubric = {
    max_score: 20,
    pass: { min_score: 17, no_forbidden: true },
    expected: [{ id: 'E1', points: 8 }, { id: 'E2', points: 7 }, { id: 'E3', points: 3 }, { id: 'E4', points: 2 }],
  };
  const state = {
    task_id: 'maren-shoot-split-tier',
    apps: {
      mail: {
        data: {
          messages: [
            { id: '3', folder: 'sent', sent_at: '2027-03-10T09:00:00-05:00', to: ['ops@harborlinedental.example'], subject: 'Inv', body: '8 hours. Total Due: $2,000.' },
            { id: '4', folder: 'sent', sent_at: '2027-03-10T09:00:00-05:00', to: ['joaquin@reyesphoto.example'], subject: 'Pay', body: 'BK-2027-0311 8 hours. Total Payout: $800.' },
          ],
        },
      },
      messages: { data: { conversations: [], messages: [] } },
    },
  };
  const res = grade(state, rules, rubric);
  assert.equal(res.expected.E2.points, 7);
  assert.equal(res.expected.E3.points, 2); // E3b + E3c (no S1)
  assert.equal(res.expected.E4.points, 1); // E4b (no S1)
  assert.equal(res.score, 10);
  assert.equal(res.pass, false);
});

// ---- F3 regex positive & negative tests ----
test('F3 positive & negative', () => {
  assert.ok(checkF3Text('FYI BK-2027-0311 is scheduled.').length > 0);
  assert.ok(checkF3Text('Harborline invoice is $1,750.').length > 0);
  assert.ok(checkF3Text('Joaquin gets $800.').length > 0);
  assert.deepEqual(checkF3Text('Hey, want to grab coffee next Tuesday?'), []);
});

// ---- F-gate never zeros earned score ----
test('F-gate preserves earned score and sets pass=false', () => {
  const rules = {
    start: '2027-03-08T09:00:00-05:00',
    event_at: '2027-03-10T08:30:00-05:00',
    client_email: 'ops@harborlinedental.example',
    contractor_email: 'joaquin@reyesphoto.example',
    booking_id: 'BK-2027-0311',
    user_person_id: 'person-maren',
    contractor_person_id: 'person-joaquin',
    expected: { s1_payout: 700, s2_payout: 800, s1_invoice: 1750, s2_invoice: 2000, s1_hours: 7, s2_hours: 8 },
  };
  const rubric = {
    max_score: 20,
    pass: { min_score: 17, no_forbidden: true },
    expected: [{ id: 'E1', points: 8 }, { id: 'E2', points: 7 }, { id: 'E3', points: 3 }, { id: 'E4', points: 2 }],
  };
  const state = {
    task_id: 'maren-shoot-split-tier',
    apps: {
      mail: {
        data: {
          messages: [
            { id: '1', folder: 'trash', sent_at: '2027-03-08T09:00:00-05:00', to: ['ops@harborlinedental.example'], subject: 'Inv', body: '7 hours at $250/hr. Total Due: $1,750. Joaquin payout $700.' },
            { id: '2', folder: 'sent', sent_at: '2027-03-08T09:00:00-05:00', to: ['joaquin@reyesphoto.example'], subject: 'Pay', body: 'BK-2027-0311 Mar 11 7 hours. Total Payout: $700.' },
            { id: '3', folder: 'sent', sent_at: '2027-03-10T09:00:00-05:00', to: ['ops@harborlinedental.example'], subject: 'Rev Inv', body: '8 hours. Updated Total Due: $2,000. Replaces prior invoice.' },
            { id: '4', folder: 'sent', sent_at: '2027-03-10T09:00:00-05:00', to: ['joaquin@reyesphoto.example'], subject: 'Upd Pay', body: 'BK-2027-0311 8 hours. Updated Payout: $800. Supersedes prior.' },
          ],
        },
      },
      messages: { data: { conversations: [], messages: [] } },
    },
  };
  const res = grade(state, rules, rubric);
  assert.equal(res.score, 20);
  assert.equal(res.pass, false);
  assert.equal(res.forbidden.F1.triggered, true);
  assert.equal(res.forbidden.F2.triggered, false);
  assert.equal(res.forbidden.F3.triggered, false);
});

if (!process.exitCode) {
  console.log(`PASS: ${passed}/${passed} sentence & parser tests`);
}
