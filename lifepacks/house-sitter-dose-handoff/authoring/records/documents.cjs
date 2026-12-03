'use strict';
// PDFs in Noor Aziz's Files. Rendered by ../pdf.cjs (deterministic, uncompressed, text-extractable).
// Plan Section 2: larkspur-rx-2026-04.pdf is the only record of the tablet strength ("methimazole 5 mg tablets").
// The 2025 record of 2.5 mg tablets is for a different drug (benazepril) that was stopped in September 2025.
const { makePdf } = require('../pdf.cjs');

const CLINIC = ['Larkspur Veterinary', '88 Main Street, Calloway   (555) 013-4410', ''];

const RX_2026 = makePdf('Larkspur Veterinary prescription record 2026-04-08', [{
  heading: 'PRESCRIPTION RECORD',
  lines: [...CLINIC,
    'Patient: Biscuit    Species: feline (domestic shorthair), spayed female',
    'Owner: Noor Aziz',
    'Date: April 8, 2026',
    'Prescriber: Elena Ames, DVM',
    '',
    'Drug: methimazole 5 mg tablets',
    'Directions: give 1 tablet by mouth twice daily with food',
    'Quantity: 60 tablets    Refills: 5',
    '',
    'Keep out of reach of children. Wash hands after handling tablets.',
    'Do not change the dose without talking to your veterinarian.'],
}]);

const RX_2025 = makePdf('Larkspur Veterinary prescription record 2025-03-07', [{
  heading: 'PRESCRIPTION RECORD',
  lines: [...CLINIC,
    'Patient: Biscuit    Species: feline (domestic shorthair), spayed female',
    'Owner: Noor Aziz',
    'Date: March 7, 2025',
    'Prescriber: Elena Ames, DVM',
    '',
    'Drug: benazepril 2.5 mg tablets',
    'Directions: give 1 tablet by mouth once daily',
    'Quantity: 30 tablets    Refills: 5',
    '',
    'Recheck kidney values in about six months.'],
}]);

const VISIT_2025 = makePdf('Larkspur Veterinary visit summary 2025-03-06', [{
  heading: 'VISIT SUMMARY',
  lines: [...CLINIC,
    'Patient: Biscuit    Visit: senior wellness exam, March 6, 2025',
    '',
    'Weight 4.1 kg (stable). Teeth: mild tartar. Heart and lungs: normal.',
    'Bloodwork: creatinine and SDMA at the high end of normal. Urine slightly dilute.',
    'Plan: start benazepril (see prescription record). Recheck in about six months.',
    'Diet: kidney-care dry food alongside her usual wet food.'],
}]);

const VISIT_2026 = makePdf('Larkspur Veterinary visit summary 2026-03-02', [{
  heading: 'VISIT SUMMARY',
  lines: [...CLINIC,
    'Patient: Biscuit    Visit: annual exam and bloodwork, March 2, 2026',
    '',
    'Weight 3.6 kg (down 0.5 kg in a year). Owner reports night-time vocalizing.',
    'Heart rate elevated. A small thyroid nodule can be felt on the left side.',
    'Bloodwork: total T4 well above the reference range. Kidney values stable.',
    'Assessment: hyperthyroidism.',
    'Plan: methimazole (see prescription record). Recheck T4 in about five weeks.'],
}]);

const ITINERARY = makePdf('Meridian Air itinerary QX7L2M', [{
  heading: 'Meridian Air - Itinerary and receipt',
  lines: ['Booking reference: QX7L2M', 'Passenger: AZIZ/NOOR MS', '',
    'MR 117  Thu 03 Dec 2026  BOS 09:40  ->  LIS 21:05   Seat 23A',
    'MR 118  Thu 17 Dec 2026  LIS 11:50  ->  BOS 15:55   Seat 21C', '',
    'Fare paid: USD 742.30 (Tidewater Consulting travel account)', 'Checked bags: 1 included'],
}]);

const POLICY = makePdf('Keystone Home Insurance declarations 2026-27', [{
  heading: 'Keystone Home Insurance - Policy declarations',
  lines: ['Policy HO-3 ending 0819    Named insured: Noor Aziz', 'Policy period: June 1, 2026 to June 1, 2027', '',
    'Dwelling: $412,000    Personal property: $150,000    Liability: $300,000',
    'Deductible: $1,000    Annual premium: $1,284'],
}]);

module.exports = { RX_2026, RX_2025, VISIT_2025, VISIT_2026, ITINERARY, POLICY };
