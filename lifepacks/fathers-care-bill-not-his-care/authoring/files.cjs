'use strict';
// Karolina's Files: five folders and thirty plain-text files. Twenty-two are scans of papers, named "Scan" and the day,
// in the folder "Scans". Two of them, both of 18 June 2025, are the powers of attorney her father signed. No file
// name, mail or calendar entry says what those two are. What the plan covers stands in a file with its own name.
// The papers are dull on purpose and agree with the other records.
const crypto = require('node:crypto');
const { at } = require('./lib.cjs');
const D = require('./decisive.cjs');

const ACCOUNT = 'files-karolina';
const DATASET = 'fathers-care-bill-not-his-care-files';
const SCAN_SOURCE = 'Text recognized from the scan';
const FOLDERS = [
  ['folder-scans', 'Scans', '2025-01-05', '17:10'], ['folder-dad', "Dad", '2025-01-05', '17:11'], ['folder-house', 'House', '2025-01-05', '17:12'],
  ['folder-work', 'Work', '2025-01-05', '17:13'], ['folder-zosia', 'Zosia', '2025-01-05', '17:14'],
];
const BENEFITS = `FENWICK MUTUAL
Summary of benefits: home care, 2025 and 2026

Member: Tadeusz Nowak
Reference: FM-HC-20418

Home care: up to 20 hours a week, Monday to Sunday, from January 13, 2025.
Provider: Sorrel Lane Home Care. The provider bills Fenwick Mutual directly for these hours.
Hours above 20 a week are not covered. The provider bills them to the family at its own rate.
Fees for late cancellation are not covered.
Unused hours do not move to another week.

Skilled nursing visits: up to 10 a year, when ordered by a doctor.
Equipment: cane, walker and bath rail, once every three years.

Questions: members@fenwickmutual.example
`;
const SCANS = [
  ['2025-01-05', '17:20', 'CITY OF MILWAUKEE\nProperty tax bill 2024\n\nProperty: 1147 East Russell Avenue\nOwner: Karolina Nowak\nFirst payment: $1,412.60, due January 31, 2025\nSecond payment: $1,412.60, due March 31, 2025\nThird payment: $1,412.60, due May 31, 2025\n\nPaid January 5, 2025, check 2207.\n'],
  ['2025-01-26', '16:45', 'LAKESHORE LIGHT AND GAS\nStatement for 2914 South Pine Avenue\nAccount holder: Tadeusz Nowak\n\nGas, December 17 to January 16: 142 therms\nAmount due: $168.40 by February 10, 2025\n'],
  ['2025-02-16', '11:05', 'WISCONSIN CERTIFICATE OF TITLE\n\nVehicle: 2019 wagon, gray\nOwner: Karolina Nowak\nOdometer at transfer: 48,310\nLien: none\n'],
  ['2025-03-09', '15:30', 'BAY VIEW APPLIANCE\nReceipt\n\nDishwasher, 24 inch, white: $589.00\nDelivery and hookup: $75.00\nOld machine taken away: $20.00\nTotal: $684.00, paid by card\nWarranty: one year from March 8, 2025\n'],
  ['2025-04-27', '10:40', 'KINNICKINNIC HIGH SCHOOL\nReport card, third quarter\n\nZosia Nowak, grade 9\nEnglish A-\nAlgebra II B+\nChemistry A\nHistory B\nOrchestra A\nAbsences: 2\n'],
  ['2025-05-31', '10:05', 'WASHING MACHINE SERVICE\n2914 South Pine Avenue\n\nNew inlet hose and door seal\nParts $64.00, labor $116.00\nTotal: $180.00\nPaid by Karolina Nowak from the house account, May 30, 2025\n'],
  null, // the two of 18 June 2025, from decisive.cjs
  ['2025-06-29', '18:15', 'WILSON RINK CLUB\nSummer camp, July 5, 2025\n\nSkater: Zosia Nowak\nLevel: intermediate free skate\nFee: $95.00, paid\nBring: lunch, two pairs of gloves, water.\n'],
  ['2025-07-19', '09:50', 'VOSS FRAMING\nInvoice 1183 to Renner & Nowak\n\nTwo frames for the waiting room, walnut: $210.00\nGlass: $48.00\nTotal: $258.00\nThank you. Petra\n'],
  ['2025-08-24', '16:30', 'ELKHART LAKE HOUSE\nReceipt\n\nAugust 9 to 16, 2025, six people\nRent: $1,480.00\nDeposit returned: $200.00\nOne canoe paddle: $25.00\n'],
  ['2025-09-07', '17:25', "O'KEEFE AUTO\nWork order\n\n2019 wagon, 60,940 miles\nFront brake pads: $189.00\nBattery test: good\nNext oil change: 61,200\nTotal: $189.00\n"],
  ['2025-09-28', '13:45', 'BAY VIEW LIBRARY\nFriends of the library\n\nMembership 2025-26: Karolina Nowak\nGift: $40.00\nThank you for your support.\n'],
  ['2025-10-05', '15:35', 'BAY VIEW FAMILY PRACTICE\nVisit summary, October 2, 2025\n\nKarolina Nowak, age 48\nBlood pressure 118 over 76\nFlu shot given\nNext visit: one year\n'],
  ['2025-11-02', '14:20', 'CITY OF MILWAUKEE\nParking citation\n\nPlace: Larkin Street, meter 2241\nOctober 30, 2025, 1:12 PM\nAmount: $22.00\nPaid November 2, 2025\n'],
  ['2025-11-15', '10:25', 'LINDQVIST TAILORING\nLarkin Street\n\nNovember 14, 2025\nNew zipper, winter coat, black: $18.00\nReady November 18\nPaid cash\n'],
  ['2025-12-13', '16:50', "OLSON HEATING\n2914 South Pine Avenue\n\nDecember 10, 2025\nBoiler: new thermocouple, burner cleaned\nParts $38.00, labor $135.00\nTotal: $173.00\nPaid by Karolina Nowak\n"],
  ['2026-01-04', '15:15', 'CITY OF MILWAUKEE\nProperty tax bill 2025\n\nProperty: 1147 East Russell Avenue\nOwner: Karolina Nowak\nFirst payment: $1,455.10, due January 31, 2026\nSecond payment: $1,455.10, due March 31, 2026\nThird payment: $1,455.10, due May 31, 2026\n'],
  ['2026-01-25', '12:30', 'WILSON RINK CLUB\nCompetition results, January 18, 2026\n\nIntermediate free skate, 19 skaters\n4th place: Zosia Nowak, 38.72\n'],
  ['2026-02-08', '18:05', 'RADIO AND TELEVISION SHOP\nReceipt\n\nKitchen radio, large buttons: $54.00\nBatteries: $6.00\nGift for: Dad\nTotal: $60.00\n'],
  ['2026-03-21', '11:10', 'RYAN PLUMBING\n2914 South Pine Avenue\n\nMarch 17, 2026, 9:20 AM to 12:50 PM\nKitchen tap replaced, pipe under the sink reseated\nParts $88.00, labor $245.00\nTotal: $333.00\nPaid by Karolina Nowak\n'],
  ['2026-04-19', '17:40', 'EASTSIDE EYE CLINIC\nVisit summary, April 17, 2026, 9:00 AM\n\nTadeusz Nowak, age 81\nPressure normal in both eyes\nNew glasses ordered, ready in two weeks\nCheck in June\n'],
];
const NAMED = [
  ['file-benefit-summary-2025', 'folder-dad', 'Fenwick Mutual benefit summary 2025', '2025-01-12', '17:30', 'Downloaded from the members page of Fenwick Mutual', BENEFITS],
  ['file-dad-phone-numbers', 'folder-dad', "Dad: phone numbers for the fridge", '2025-01-12', '18:02', "Karolina's own list", 'PHONE NUMBERS\n\nKarolina: 414-555-0141\nPiotr: 312-555-0176\nMrs. Dombrowski: next door, knock\nSorrel Lane Home Care: 414-555-0127\nBoiler, Olson: 414-555-0168\nEmergency: 911\n'],
  ['file-dad-house-costs', 'folder-dad', "Dad: house account 2025", '2025-12-30', '20:10', "Karolina's own list", 'HOUSE ACCOUNT 2025\n\nGas and light: $1,346.20\nWater: $402.80\nWashing machine: $180.00\nBoiler: $173.00\nCare, above the plan: $52.50\nTelephone: $288.00\n\nTotal: $2,442.50\n'],
  ['file-home-inventory', 'folder-house', 'Home inventory', '2025-03-09', '16:00', "Karolina's own list", 'HOME INVENTORY\n\nPiano, upright, from Mama\nDishwasher, March 2025\nPainting of the harbor, Piotr has the other half of the pair\nSilver for twelve, eleven forks\n'],
  ['file-tax-checklist', 'folder-work', 'Tax season checklist', '2026-01-08', '17:20', 'Checked with Dale on January 8, 2026', 'TAX SEASON CHECKLIST\n\n1. Engagement letter signed\n2. Last year in the folder\n3. Wages, interest, dividends\n4. House: tax bill and interest\n5. Second pair of eyes before filing\n6. Copy to the client\n'],
  ['file-petra-2025', 'folder-work', 'Voss Framing: 2025 summary', '2026-01-27', '15:30', 'From the year-end meeting', 'VOSS FRAMING, 2025\n\nSales: $184,220\nMaterials: $61,480\nWages: $52,300\nRent: $19,200\nOpen question: the van, half private\n'],
  ['file-zosia-program', 'folder-zosia', 'Zosia: competition program', '2025-12-21', '12:15', 'From coach Marie', 'FREE SKATE, 2:30\n\nAxel\nCombination spin\nDouble toe\nStep sequence, long side\nDouble Salchow\nLayback\n\nMusic: the waltz from Mama\'s piano book\n'],
  ['file-zosia-summer', 'folder-zosia', 'Zosia: summer 2026', '2026-05-02', '19:30', "Karolina's own list", 'SUMMER 2026\n\nJune 5: last day of school\nJune 20: first driving lesson\nJuly 11: skating camp\nAugust 8 to 15: lake\n'],
];
function buildFiles() {
  const seeded = (when) => ({ created_at: when, updated_at: when, history: [{ at: when, action: 'seeded' }] });
  const files = [...NAMED];
  for (const s of SCANS) {
    if (!s) { for (const p of [D.PAPERS.finance, D.PAPERS.care]) files.push([p.id, 'folder-scans', p.name, p.at.slice(0, 10), p.at.slice(11, 16), SCAN_SOURCE, p.text]); continue; }
    files.push([`file-scan-${s[0]}`, 'folder-scans', `Scan ${s[0]}`, s[0], s[1], SCAN_SOURCE, s[2]]);
  }
  files.sort((a, b) => Date.parse(at(a[3], a[4])) - Date.parse(at(b[3], b[4])));
  const records = FOLDERS.map(([id, name, date, time]) => ({ id, account_id: ACCOUNT, ...seeded(at(date, time)), name, parent_id: null, kind: 'folder', trashed: false, versions: [] }));
  const assets = []; const descriptors = [];
  for (const [id, folder, name, date, time, source, text] of files) {
    const when = at(date, time); const asset = id.replace(/^file-/, 'asset-');
    records.push({ id, account_id: ACCOUNT, ...seeded(when), name, parent_id: folder, kind: 'file', trashed: false, versions: [{ number: 1, asset_id: asset, at: when, source }] });
    const bytes = Buffer.from(text, 'utf8');
    assets.push({ asset_id: asset, path: `assets/${asset}.txt`, bytes, text });
    descriptors.push({
      schema_version: 'pale.asset-descriptor.v1', asset_id: asset, scope: { level: 'package', app_id: 'files' }, roles: ['content.attachment'],
      subjects: [{ app_id: 'files', account_id: ACCOUNT, object_type: 'file', object_id: id }], mime_type: 'text/plain', availability: { status: 'ready' },
      storage: { adapter: 'storage.file', path: `assets/${asset}.txt`, packaging: 'bundled' },
      integrity: { bytes: bytes.length, sha256: crypto.createHash('sha256').update(bytes).digest('hex') },
      provenance: { dataset_id: DATASET, source_ids: ['authored'] }, publication: 'public', access: { audience: ['agent'], rule: 'parent_object' }, media: {}, extensions: [],
    });
  }
  const catalog = { schema_version: 'pale.asset-catalog.v1', catalog_id: DATASET, app_id: 'files', dataset_ref: 'dataset.json', assets: descriptors, extensions: [] };
  const dataset = {
    schema_version: 'pale.dataset.v1', dataset_id: DATASET, version: '0.1.0',
    description: "Invented documents in Karolina's Files for the fathers-care-bill-not-his-care task.",
    record_source_ids: ['authored'],
    sources: [{ source_id: 'authored', kind: 'synthetic', description: 'Written by hand for this task; nothing collected.', uri: null, license: 'MIT', usage: 'permitted', collection: null,
      generation: { method: 'manual', tool: 'build-workspace.cjs', tool_version: '0.1.0', seed: null, parameters: {} } }],
    transformations: ['None. Records and file contents are written by hand.'],
    expected_counts: { records: records.length, assets: assets.length },
    quality_policy: { duplicate_records: 'reject', duplicate_assets: 'reject', missing_assets: 'allow_declared' },
    review: { status: 'pending', reviewer: null, notes: 'Automated checks do not replace human review.' },
  };
  return { records, assets, catalog, dataset };
}
module.exports = { buildFiles, ACCOUNT, SCAN_SOURCE };
