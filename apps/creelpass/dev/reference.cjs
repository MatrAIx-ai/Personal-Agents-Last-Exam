'use strict';
// Real reference records shared by the smoke fixture and the evaluation seed:
// products, WDFW's published fee versions (R3) and pamphlet editions.
// Prices are in cents and include all fees, as WDFW publishes them.
const ARCHIVE = 'https://web.archive.org/web/';
const FEES = 'https://wdfw.wa.gov/licenses/fishing/types-fees';
const products = [
  {product_id: 'combination', kind: 'license', name: 'Annual Combination License', term: 'annual', covers: ['freshwater', 'saltwater', 'shellfish'], includes_card: 'fish',
    classes: ['resident', 'nonresident', 'senior', 'youth15'], vehicle_access_pass: true, wild_code: '23', youth_without_license: false,
    description: 'Fish in freshwater and saltwater and harvest shellfish and seaweed. Comes with a catch record card for salmon, steelhead and sturgeon. Puget Sound Dungeness crab also needs the crab endorsement.'},
  {product_id: 'freshwater', kind: 'license', name: 'Annual Freshwater License', term: 'annual', covers: ['freshwater'], includes_card: 'fish',
    classes: ['resident', 'nonresident', 'senior'], vehicle_access_pass: true, wild_code: '21', youth_without_license: false,
    description: 'Fish in freshwater only. Comes with a catch record card for salmon, steelhead and sturgeon.'},
  {product_id: 'saltwater', kind: 'license', name: 'Annual Saltwater License', term: 'annual', covers: ['saltwater'], includes_card: 'fish',
    classes: ['resident', 'nonresident', 'senior'], vehicle_access_pass: true, wild_code: '24', youth_without_license: false,
    description: 'Fish in saltwater only; no crab, shrimp, clams or other shellfish. Comes with a catch record card for salmon, steelhead and sturgeon.'},
  {product_id: 'shellfish', kind: 'license', name: 'Annual Shellfish/Seaweed License', term: 'annual', covers: ['shellfish'], includes_card: null,
    classes: ['resident', 'nonresident', 'senior'], vehicle_access_pass: false, wild_code: '25', youth_without_license: false,
    description: 'Harvest shellfish, razor clams and seaweed, including coastal and Puget Sound Dungeness crab (Puget Sound crab also needs the endorsement). No catch record card except for Puget Sound crab.'},
  {product_id: 'combination_short_term', kind: 'license', name: 'Short-Term Combination License', term: 'short_term', covers: ['freshwater', 'saltwater', 'shellfish'], includes_card: 'fish',
    classes: ['resident', 'nonresident', 'senior'], vehicle_access_pass: false, wild_code: null, youth_without_license: false,
    description: 'Works like a combination license for 1, 2 or 3 consecutive days. A catch record card, with halibut, is included.'},
  {product_id: 'youth_license', kind: 'license', name: 'Youth Fishing License (under 16)', term: 'annual', covers: [], includes_card: 'fish',
    classes: ['youth'], available_from: '2025-07-01', vehicle_access_pass: false, wild_code: null, youth_without_license: true,
    description: 'Free for anglers under 16, who need no fishing license. Comes with the catch record card (with halibut) that youth still need for salmon, steelhead, sturgeon and halibut.'},
  {product_id: 'ps_crab_annual', kind: 'endorsement', name: 'Puget Sound Crab Endorsement', term: 'annual', covers: [], includes_card: 'crab',
    requires_any: ['combination', 'shellfish'], classes: ['resident', 'nonresident', 'senior', 'youth15', 'youth'], vehicle_access_pass: false, wild_code: null, youth_without_license: true,
    description: 'Required for Puget Sound Dungeness crab in Marine Areas 4 east and 5-13, with an annual combination or shellfish/seaweed license. Comes with the summer crab catch record card (winter card from August 15). No fee for youth.'},
  {product_id: 'ps_crab_temporary', kind: 'endorsement', name: 'Puget Sound Crab Endorsement (short-term license)', term: 'short_term', covers: [], includes_card: 'crab',
    requires_any: ['combination_short_term'], classes: ['resident', 'nonresident', 'senior'], vehicle_access_pass: false, wild_code: null, youth_without_license: false,
    description: 'Puget Sound Dungeness crab endorsement to use with a short-term combination license.'},
  {product_id: 'two_pole', kind: 'endorsement', name: 'Two-Pole Endorsement', term: 'annual', covers: [], includes_card: null,
    requires_any: ['combination', 'freshwater', 'saltwater', 'combination_short_term'], classes: ['resident', 'nonresident', 'senior', 'youth15'], vehicle_access_pass: false, wild_code: null, youth_without_license: false,
    description: 'Fish with two poles where the rules allow it, mostly on lakes. Not offered to youth anglers.'},
  {product_id: 'crc', kind: 'card', name: 'Catch Record Card', term: 'annual', covers: [], card_kind: 'fish', classes: ['resident', 'nonresident', 'senior', 'youth15', 'youth'],
    vehicle_access_pass: false, wild_code: null, youth_without_license: true,
    description: 'Catch record card for salmon, steelhead and sturgeon (with halibut for youth). Required at every age. Additional cards for anglers who already have one.'},
  {product_id: 'crc_halibut', kind: 'card', name: 'Catch Record Card + Halibut', term: 'annual', covers: [], card_kind: 'halibut', requires_any: ['combination', 'saltwater', 'combination_short_term'],
    classes: ['resident', 'nonresident', 'senior'], available_from: '2025-07-01', vehicle_access_pass: false, wild_code: null, youth_without_license: false,
    description: 'Halibut catch record card, for a fee with an annual combination or saltwater license. Required only to fish for halibut.'},
  {product_id: 'crab_card_winter', kind: 'card', name: 'Puget Sound Crab Catch Record Card (winter)', term: 'season', covers: [], card_kind: 'crab_winter',
    requires_any: ['ps_crab_annual', 'ps_crab_temporary'], classes: ['resident', 'nonresident', 'senior', 'youth15', 'youth'], sale_window: {from: '08-15', to: '12-31'},
    vehicle_access_pass: false, wild_code: null, youth_without_license: false,
    description: 'Winter crab card, from the day after Labor Day to December 31. Free with the crab endorsement; available from August 15.'}
];
const row = (resident, nonresident, senior, youth15 = null, youth = null, extra = {}) => ({resident, nonresident, senior, youth15, youth, ...extra});
const after = {
  combination: row(7437, 17000, 2883), freshwater: row(3995, 11585, 959), saltwater: row(4071, 8170, 1035), shellfish: row(2158, 4739, 1399),
  combination_short_term: {days: {1: row(1490, 2705, 1490), 2: row(2098, 3919, 2098), 3: row(2553, 4830, 2553)}},
  youth_license: row(null, null, null, null, 0), ps_crab_annual: row(1189, 1189, 1189, null, 0), ps_crab_temporary: row(505, 505, 505), two_pole: row(2023, 2023, 809),
  crc: row(0, 0, 0, null, 0), crc_halibut: row(759, 759, 759), crab_card_winter: row(0, 0, 0, null, 0)
};
const fee_versions = [
  {fee_version_id: 'fv-2025-06', label: 'Fee table in force until June 30, 2025', effective_from: null, effective_until: '2025-06-30',
    source_url: ARCHIVE + '20250602072359/' + FEES,
    note: 'Archived 2025-06-02. Youth (age 15) bought the combination license; under 15 needed none. First catch record card free, additional cards $12.60 each.',
    prices: {combination: row(5535, 12465, 1905, 805), freshwater: row(2950, 8450, 750), saltwater: row(3005, 5975, 805), shellfish: row(1740, 3610, 750),
      combination_short_term: {days: {1: row(1135, 2015, 1135), 2: row(1575, 2895, 1575), 3: row(1905, 3555, 1905)}},
      ps_crab_annual: row(875, 875, 875, 875, 0), ps_crab_temporary: row(380, 380, 380), two_pole: row(1480, 1480, 600, 1480),
      crc: row(1260, 1260, 1260, 1260, 0, {first_free: true}), crab_card_winter: row(0, 0, 0, 0, 0)}},
  {fee_version_id: 'fv-2025-07', label: 'Fee table from July 1, 2025 (2025 c 328)', effective_from: '2025-07-01', effective_until: '2025-12-31',
    source_url: ARCHIVE + '20250716021056/' + FEES, note: 'Archived 2025-07-16. Youth is under 16; catch record cards are free; the halibut card is $7.59.', prices: after},
  {fee_version_id: 'fv-2026-01', label: 'Fee table from January 1, 2026', effective_from: '2026-01-01', effective_until: null,
    source_url: ARCHIVE + '20260716143813/' + FEES, note: 'Archived 2026-07-16. Fishing prices unchanged from July 2025; only package prices changed.', prices: after}
];
const PAMPHLET = 'https://www.eregulations.com/washington/fishing';
const editions = [
  {edition: '2024-25', title: 'Washington Sport Fishing Rules 2024-2025', in_force_from: '2024-07-01', in_force_until: '2025-06-30', source_url: PAMPHLET, errata_url: null},
  {edition: '2025-26', title: 'Washington Sport Fishing Rules 2025-2026', in_force_from: '2025-07-01', in_force_until: '2026-06-30', source_url: 'https://www.eregulations.com/assets/docs/resources/WA/25WAFW_LR6.pdf', errata_url: null},
  {edition: '2026-27', title: 'Washington Sport Fishing Rules 2026-2027', in_force_from: '2026-07-01', in_force_until: '2027-06-30', source_url: PAMPHLET, errata_url: null}
];
module.exports = {products, fee_versions, editions};
