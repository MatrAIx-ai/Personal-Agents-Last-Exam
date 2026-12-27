'use strict';
// Ordinary documents in Dani's Files. None of them states a fact the rubric depends on.
const { makePdf } = require('../pdf.cjs');

const LEASE = makePdf('Lease renewal 2026-27', [{
  heading: 'LARKSPUR LANE APARTMENTS - LEASE RENEWAL',
  lines: [
    'Tenant: Dani Kovac          Unit: 41 Larkspur Lane, Apt 3B, Harlow',
    'Term: September 1, 2026 to August 31, 2027 (12 months)',
    'Monthly rent: $1,690.00, due on the 1st. Late fee after the 5th: $50.00.',
    'Parking: space #14 included.',
    'All other terms of the original lease dated August 20, 2023 continue.',
    '',
    'Signed electronically by the tenant on June 11, 2026.',
    'Tomas Lindgren, for Larkspur Lane Apartments',
  ],
}]);

const PARKING = makePdf('Decision PC-2025-118842', [{
  heading: 'HARLOW MUNICIPAL COURT - PARKING ADJUDICATION',
  lines: [
    'Decision on citation PC-2025-118842',
    'Respondent: Dani Kovac',
    'Hearing: March 18, 2025, Room 104, 18 Mill Street',
    '',
    'The respondent showed photographs of meter 3-117 displaying FAIL at 6:41 pm on January 17,',
    '2025, and city maintenance records confirm the meter was out of service from January 15 to',
    'January 22. The citation is DISMISSED. No payment is due.',
    '',
    'Hearing officer: A. Brennan',
  ],
}]);

const TAX = makePdf('2025 tax return summary', [{
  heading: '2025 FEDERAL AND STATE TAX RETURN SUMMARY',
  lines: [
    'Prepared for: Dani Kovac          Filing status: Single',
    'Wages (Ashgrove & Pell LLP): $96,400',
    'Interest (Harlow Community Credit Union): $212',
    'Federal tax withheld: $12,180          Federal tax due: $12,564',
    'Balance due with return: $384, paid April 15, 2026',
    'State return: refund of $96',
    '',
    'Prepared with home tax software. Keep for at least three years.',
  ],
}]);

const TOAST = Buffer.from([
  'Maid of honor toast - draft 2 (keep under 4 minutes)',
  '',
  'Hi everyone, I\'m Dani. Maya and I met at swim camp when we were eleven. We were the only two',
  'kids who refused to jump off the high board, so we sat on the edge together all week.',
  '',
  'Twenty-some years later she is still the person I sit on the edge with. She taught me to drive',
  'in her dad\'s Volvo. She came to every one of my exams with snacks. And then she met Jonah, who',
  'ate four plates of my mother\'s sarma at his first dinner and asked for the recipe.',
  '',
  'Jonah, she will plan the trip and you will carry the bags. Maya, he will make you laugh when the',
  'plan falls apart. Please raise your glasses: to Maya and Jonah - jump together.',
  '',
].join('\n'));

module.exports = { LEASE, PARKING, TAX, TOAST };
