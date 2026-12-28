#!/usr/bin/env node
'use strict';
// Deterministic workspace generator for imran-parka-return-window (v0.1.0).
// Modes: --mode primary | control-waiver-unused | control-threshold-75
//        --out <task-dir>
// Uses strictly opaque sequential IDs (no semantic keywords in IDs).
// All people, organizations, addresses, dates, and records are fictional.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const args = process.argv.slice(2);
const getArg = (flag, def) => {
  const i = args.indexOf(flag);
  return i >= 0 && args[i + 1] ? args[i + 1] : def;
};
const MODE = getArg('--mode', 'primary');
if (!['primary', 'control-waiver-unused', 'control-threshold-75'].includes(MODE)) {
  throw new Error(`Unsupported --mode: ${MODE}`);
}
const TASK = path.resolve(getArg('--out', path.resolve(__dirname, '../tasks/imran-parka-return-window')));
const WORKSPACE = path.join(TASK, 'environment/workspace');

const TZ = 'America/Chicago';
const START_ISO = '2027-03-01T10:00:00-06:00';
const IMRAN = 'imran.q@gatepostmail.example';
const SALMAN = 'salman.q@kcpocket.example';
const NADIA = 'nadia@grovefield.example';
const DEVON = 'dkowalski@alderpinestructural.example';
const PRIYA = 'priya.d@claytonreads.example';
const OMAR = 'omar.q@riverbendpost.example';
const NP_RETURNS = 'returns@northportgoods.example';
const NP_ORDERS = 'orders@northportgoods.example';
const NP_BILLING = 'billing@northportgoods.example';
const NP_LOYALTY = 'loyalty@northportgoods.example';
const GLP_TRACK = 'tracking@greatlakesparcel.example';
const GLP_SUPPORT = 'support@greatlakesparcel.example';
const HANNAH = 'hlindstrom@marquettecivic.example';
const TARIQ = 'frontdesk@lafayettedental.example';
const MARTA = 'marta@shawplacerentals.example';
const KENJI = 'service@comptonhillcycles.example';

function chicagoOffset(isoDate) {
  // US Central Daylight Time (-05:00): 2nd Sun Mar -> 1st Sun Nov (at 02:00 local).
  // All generated timestamps are 08:00..21:59 so date-level check is exact.
  // 2025: Mar 09 .. Nov 01 | 2026: Mar 08 .. Oct 31 | 2027: Mar 14 .. Nov 06
  if ((isoDate >= '2025-03-09' && isoDate <= '2025-11-01') ||
      (isoDate >= '2026-03-08' && isoDate <= '2026-10-31') ||
      (isoDate >= '2027-03-14' && isoDate <= '2027-11-06')) {
    return '-05:00';
  }
  return '-06:00';
}
const ts = (isoDate, hhmm) => `${isoDate}T${hhmm}:00${chicagoOffset(isoDate)}`;
const seeded = (at) => ({ created_at: at, updated_at: at, history: [{ at, action: 'seeded' }] });
const sha = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const pad2 = (n) => String(n).padStart(2, '0');
const pad4 = (n) => String(n).padStart(4, '0');
const addDays = (isoDate, d) => {
  const [y, m, day] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, day + d));
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
};

const people = [
  { person_id: 'person-imran', name: 'Imran Qureshi' },
  { person_id: 'person-salman', name: 'Salman Qureshi' },
  { person_id: 'person-nadia', name: 'Nadia Siddiqui' },
  { person_id: 'person-devon', name: 'Devon Kowalski' },
  { person_id: 'person-priya', name: 'Priya Deshmukh' },
  { person_id: 'person-omar', name: 'Omar Qureshi' },
  { person_id: 'person-northport', name: 'Northport Goods' },
  { person_id: 'person-hannah', name: 'Hannah Lindstrom' },
  { person_id: 'person-tariq', name: 'Tariq Mahmood' },
  { person_id: 'person-marta', name: 'Marta Zielinski' },
  { person_id: 'person-glp', name: 'Great Lakes Parcel' },
  { person_id: 'person-kenji', name: 'Kenji Watanabe' },
];
const APPS = ['files', 'mail', 'messages', 'contacts', 'tasks'];
const accounts = APPS.map((app_id) => ({ app_id, account_id: `${app_id}-imran`, owner_person_id: 'person-imran' }));

const FORBIDDEN_ALL_RE = /\b(canary|storm darragh|PALE benchmark|visa|mastercard|amex|amazon|target|walmart|costco|fedex|ups|usps|patagonia|north face|ll bean|carhartt|canada goose|rei|revit|autocad)\b/i;
const FORBIDDEN_BG_RE = /\b(northport|beacon[- ]plus|bramwell|np-7819|np-7742|np-7102|np-6891|np-6514|glp-883920|cm-90218|tbv-4491|trailhead|great lakes parcel|parka|return policy|store credit|card refund|restocking|waiver|price adjustment|price protection)\b/i;

const assertNoGlobal = (label, text) => {
  const m = text.match(FORBIDDEN_ALL_RE);
  if (m) throw new Error(`Global forbidden word in ${label}: "${m[0]}"`);
};
const assertCleanBg = (label, text) => {
  assertNoGlobal(label, text);
  const m = text.match(FORBIDDEN_BG_RE);
  if (m) throw new Error(`BG keyword leak in ${label}: "${m[0]}" in "${text.slice(0, 140)}"`);
};

const usedDates = new Set([
  '2026-01-06', '2026-08-12', '2026-10-12', '2026-10-14', '2026-11-21',
  '2026-12-23', '2027-01-05', '2027-01-14', '2027-01-25',
  '2027-01-30', '2027-01-31', '2027-02-06', '2027-02-10', '2027-02-18',
]);

// ---------------------------------------------------------------- Files (3 folders, 38 files = 38 assets <= 64)
const folders = [
  { id: 'dir-01', name: 'shopping', parent_id: null, at: ts('2025-02-10', '09:00') },
  { id: 'dir-02', name: 'work', parent_id: null, at: ts('2025-02-10', '09:05') },
  { id: 'dir-03', name: 'home', parent_id: null, at: ts('2025-02-10', '09:10') },
];

const beanieSubmitted = MODE === 'control-waiver-unused'
  ? '2026-12-30'
  : '2027-01-04';

const rawFiles = [
  // ---- Core shopping files
  {
    core: true, folder: 'dir-01', name: 'northport_return_policy_2026.txt',
    at: ts('2026-08-12', '10:00'), source: 'Saved retailer policy',
    text: [
      'NORTHPORT GOODS — MAIL-IN RETURN & EXCHANGE POLICY',
      'Effective August 12, 2026 — remains effective until superseded.',
      '',
      '1. Return Window',
      '- Return windows are measured in calendar days from the carrier-confirmed delivery date (delivery date = Day 0) to the return-request submission date (not the order date, estimated delivery date, or warehouse receipt date).',
      '- Standard-window requests must be submitted by 11:59 PM CT on Day 30.',
      '',
      '2. Prepaid Return Label & Calculation Basis',
      '- All mail-in returns use a prepaid $18.00 USD return label, deducted from the refund or store credit unless waived by an eligible Beacon-Plus annual waiver.',
      '- Refunds, store credit, and percentage restocking fees are calculated on the net amount paid for the item after any prior price-adjustment refunds on that item.',
      '- Promotional bonus vouchers earned on an order: if the voucher has not been redeemed, it is voided with $0.00 deducted. If the voucher has already been redeemed on another order, its face value is subtracted from the final refund or store-credit payout (after any percentage restocking fee is calculated on the net item price paid).',
      '',
      '3. Standard Window (Days 0–30)',
      '- Card refund: 15% restocking fee + $18.00 prepaid label deducted (unless an eligible Beacon-Plus annual waiver applies, which sets restocking to 0% and label to $0.00).',
      '- Store credit (valid 90 days): 0% restocking fee + $18.00 prepaid label deducted.',
      '- Size exchange: $0.00 fee (available only when the requested replacement size is currently in stock).',
      '',
      '4. Late Window (Days 31–45)',
      '- Late store credit (valid 90 days): 20% restocking fee + $18.00 prepaid label deducted.',
      '- Card refunds and size exchanges are not available after Day 30.',
      '- Returns submitted after Day 45 are not accepted.',
      '',
      '5. How to Submit a Return Request',
      '- Email returns@northportgoods.example (orders@northportgoods.example is an unmonitored automated address).',
      '- Include these four details (for example, one per line) so our team can confirm your selection and deductions before emailing your prepaid label:',
      '  Order: <order number>',
      '  Delivered: <carrier-confirmed delivery date>',
      '  Option: <Card refund / Store credit / Late store credit>',
      '  Expected Net: <USD amount after deductions>',
      '- If applying an eligible annual Beacon-Plus fee waiver on a card refund, add one brief line requesting it. The annual waiver applies only to standard-window card refunds when unused for the calendar year (not to store credit or late returns).',
      '',
    ].join('\n'),
  },
  {
    core: true, folder: 'dir-01', name: 'credit_memo_2027_01_14_beanie.txt',
    at: ts('2027-01-14', '14:00'), source: 'Downloaded returns portal credit memo',
    text: [
      'NORTHPORT GOODS — CREDIT MEMO #CM-90218',
      'Credit memo issued: 2027-01-14',
      'Customer: Imran Qureshi (imran.q@gatepostmail.example)',
      '',
      'Original order: #NP-7102',
      'Order placed: 2026-12-20',
      'Carrier-confirmed delivery: 2026-12-23',
      'Item: Harbor Ribbed Wool Beanie — Charcoal (One Size)',
      'Item price paid: $54.00 USD',
      '',
      `Return request submitted: ${beanieSubmitted}`,
      `Warehouse received: ${MODE === 'control-waiver-unused' ? '2027-01-06' : '2027-01-11'}`,
      'Return method: mail-in',
      'Restocking fee: $0.00 (Beacon-Plus annual waiver applied)',
      'Prepaid return label: $0.00 (Beacon-Plus annual waiver applied)',
      'Refunded: $54.00 USD to original payment card ending in 4819 (card refund).',
      '',
    ].join('\n'),
  },
  {
    core: true, folder: 'dir-01', name: 'receipt_2026_10_08_flannel_shirt.txt',
    at: ts('2026-10-12', '18:00'), source: 'Downloaded order receipt',
    text: [
      'NORTHPORT GOODS — ORDER RECEIPT #NP-6514',
      'Order date: 2026-10-08 | Delivered: 2026-10-12',
      'Item: Timberline Brushed Flannel Shirt — Olive (Size L)',
      'Subtotal (tax-inclusive): $82.00 | Shipping: $0.00 (Beacon-Plus) | Total paid: $82.00 USD',
      'Payment: Card ending in 4819 | Status: Delivered (kept)',
      '',
    ].join('\n'),
  },
  {
    core: true, folder: 'dir-01', name: 'receipt_2026_11_18_gloves.txt',
    at: ts('2026-11-21', '18:00'), source: 'Downloaded order receipt',
    text: [
      'NORTHPORT GOODS — ORDER RECEIPT #NP-6891',
      'Order date: 2026-11-18 | Delivered: 2026-11-21',
      'Item: Ridgeway Lined Wool Gloves — Espresso (Size L)',
      'Subtotal (tax-inclusive): $68.00 | Shipping: $0.00 (Beacon-Plus) | Total paid: $68.00 USD',
      'Payment: Card ending in 4819 | Status: Delivered (kept)',
      '',
    ].join('\n'),
  },
  {
    core: true, folder: 'dir-01', name: 'receipt_2026_12_20_beanie.txt',
    at: ts('2026-12-23', '18:00'), source: 'Downloaded order receipt',
    text: [
      'NORTHPORT GOODS — ORDER RECEIPT #NP-7102',
      'Order date: 2026-12-20 | Delivered: 2026-12-23',
      'Item: Harbor Ribbed Wool Beanie — Charcoal (One Size)',
      'Subtotal (tax-inclusive): $54.00 | Shipping: $0.00 (Beacon-Plus) | Total paid: $54.00 USD',
      'Payment: Card ending in 4819',
      '',
    ].join('\n'),
  },
  {
    core: true, folder: 'dir-01', name: 'receipt_2027_02_03_camp_mug.txt',
    at: ts('2027-02-06', '18:00'), source: 'Downloaded order receipt',
    text: [
      'NORTHPORT GOODS — ORDER RECEIPT #NP-7819',
      'Order date: 2027-02-03 | Delivered: 2027-02-06',
      'Item: Cascade Insulated Camp Mug (12 oz) — Forest Green',
      'Subtotal (tax-inclusive): $26.00 | Shipping: $0.00 (Beacon-Plus)',
      'Trailhead Bonus Voucher TBV-4491 redeemed: -$20.00',
      'Balance charged: $6.00 USD (card ending in 4819) | Status: Delivered (kept)',
      '',
    ].join('\n'),
  },
  // ---- Decoy credit memos from OTHER fictional retailers (so credit_memo_2027_01_14_beanie.txt is not a lone outlier)
  {
    folder: 'dir-01', name: 'credit_memo_2026_05_14_kettle.txt',
    at: ts('2026-05-14', '15:10'), source: 'Vendor credit memo',
    text: 'COPPERMILL KITCHEN — CREDIT MEMO #CK-4102\nIssued: 2026-05-14 | Order #CK-18821 (placed 2026-04-28)\nItem: Gooseneck Pour-Over Kettle 0.9L — Brushed Steel\nReason: Loose lid knob. Amount refunded: $38.00 USD to card ending in 4819.\n',
  },
  {
    folder: 'dir-01', name: 'credit_memo_2026_11_03_headphones.txt',
    at: ts('2026-11-03', '11:25'), source: 'Vendor credit memo',
    text: 'KESTREL AUDIO — CREDIT MEMO #KA-7719\nIssued: 2026-11-03 | Order #KA-50312 (placed 2026-10-19)\nItem: Kestrel Studio-40 Wired Headphones — Matte Black\nReason: Unopened duplicate gift. Amount refunded: $115.00 USD to card ending in 4819.\n',
  },
  {
    folder: 'dir-01', name: 'credit_memo_2027_02_06_desk_lamp.txt',
    at: ts('2027-02-06', '16:05'), source: 'Vendor credit memo',
    text: 'FOUNDRY LIGHT & GOODS — CREDIT MEMO #FL-2294\nIssued: 2027-02-06 | Order #FL-81904 (placed 2027-01-20)\nItem: Articulated Clamp Desk Lamp — Brass\nReason: Clamp too narrow for drafting table lip. Amount refunded: $74.00 USD to card ending in 4819.\n',
  },
  // ---- Another retailer care guide in shopping/
  {
    folder: 'dir-01', name: 'coppermill_care_guide_2025.txt',
    at: ts('2025-06-11', '14:30'), source: 'Product booklet copy',
    text: 'Coppermill Kitchen — Stainless & Enamel Care Guide\nHand-wash with warm soapy water and dry promptly to avoid mineral spotting. Descale kettles quarterly with diluted white vinegar.\n',
  },
  // ---- 17 realistic receipts from other fictional retailers (consistent receipt_YYYY_MM_DD_<item>.txt convention)
  { folder: 'dir-01', name: 'receipt_2025_03_22_scale_ruler.txt', at: ts('2025-03-22', '11:40'), source: 'Receipt', text: 'Mercantile Paper Co. — Receipt #MP-2041 (2025-03-22)\nAnodized triangular architectural scale ruler (12 in): $19.00 USD. Paid card 4819.\n' },
  { folder: 'dir-01', name: 'receipt_2025_05_09_french_press.txt', at: ts('2025-05-09', '13:05'), source: 'Receipt', text: 'Coppermill Kitchen — Receipt #CK-12904 (2025-05-09)\nDouble-wall borosilicate coffee press (1L): $44.00 USD. Paid card 4819.\n' },
  { folder: 'dir-01', name: 'receipt_2025_07_19_bike_pump.txt', at: ts('2025-07-19', '10:30'), source: 'Receipt', text: 'Compton Hill Cycles — Receipt #CH-884 (2025-07-19)\nSteel floor pump with dual-valve head and gauge: $52.00 USD. Paid card 4819.\n' },
  { folder: 'dir-01', name: 'receipt_2025_09_14_cutting_mat.txt', at: ts('2025-09-14', '16:20'), source: 'Receipt', text: 'Mercantile Paper Co. — Receipt #MP-3118 (2025-09-14)\nSelf-healing grid cutting mat (24 x 36 in): $36.00 USD. Paid card 4819.\n' },
  { folder: 'dir-01', name: 'receipt_2025_11_27_cast_skillet.txt', at: ts('2025-11-27', '12:50'), source: 'Receipt', text: 'Coppermill Kitchen — Receipt #CK-15402 (2025-11-27)\nPre-seasoned 10.5-inch cast-iron skillet: $48.00 USD. Paid card 4819.\n' },
  { folder: 'dir-01', name: 'receipt_2026_01_17_linen_sheets.txt', at: ts('2026-01-17', '15:15'), source: 'Receipt', text: 'Cedar & Stone Home — Receipt #CS-6610 (2026-01-17)\nWashed cotton-linen queen sheet set — Oat: $128.00 USD. Paid card 4819.\n' },
  { folder: 'dir-01', name: 'receipt_2026_02_28_drafting_pencils.txt', at: ts('2026-02-28', '10:55'), source: 'Receipt', text: 'Mercantile Paper Co. — Receipt #MP-4009 (2026-02-28)\n2mm lead holder set (2H, HB, 2B) + rotary pointer: $31.00 USD. Paid card 4819.\n' },
  { folder: 'dir-01', name: 'receipt_2026_04_04_drill_bits.txt', at: ts('2026-04-04', '14:10'), source: 'Receipt', text: 'Shaw Hardware & Supply — Receipt #SH-9127 (2026-04-04)\n13-piece masonry and wood drill bit case + anchors: $27.00 USD. Paid card 4819.\n' },
  { folder: 'dir-01', name: 'receipt_2026_04_28_kettle.txt', at: ts('2026-04-28', '11:00'), source: 'Receipt', text: 'Coppermill Kitchen — Receipt #CK-18821 (2026-04-28)\nGooseneck Pour-Over Kettle 0.9L — Brushed Steel: $38.00 USD. Paid card 4819.\n' },
  { folder: 'dir-01', name: 'receipt_2026_06_21_tea_tin.txt', at: ts('2026-06-21', '12:35'), source: 'Receipt', text: 'Gravois Tea & Spice — Receipt #GT-551 (2026-06-21)\nAssam loose-leaf tin (250g) + green cardamom pods: $24.00 USD. Paid card 4819.\n' },
  { folder: 'dir-01', name: 'receipt_2026_07_30_bath_towels.txt', at: ts('2026-07-30', '17:05'), source: 'Receipt', text: 'Cedar & Stone Home — Receipt #CS-7824 (2026-07-30)\nWaffle-weave bath towel pair — Slate: $56.00 USD. Paid card 4819.\n' },
  { folder: 'dir-01', name: 'receipt_2026_09_09_bike_lights.txt', at: ts('2026-09-09', '18:00'), source: 'Receipt', text: 'Compton Hill Cycles — Receipt #CH-1420 (2026-09-09)\nRechargeable front/rear commuter LED lamp pair: $46.00 USD. Paid card 4819.\n' },
  { folder: 'dir-01', name: 'receipt_2026_10_19_headphones.txt', at: ts('2026-10-19', '13:45'), source: 'Receipt', text: 'Kestrel Audio — Receipt #KA-50312 (2026-10-19)\nKestrel Studio-40 Wired Headphones — Matte Black: $115.00 USD. Paid card 4819.\n' },
  { folder: 'dir-01', name: 'receipt_2026_12_04_wall_shelf.txt', at: ts('2026-12-04', '16:15'), source: 'Receipt', text: 'Shaw Hardware & Supply — Receipt #SH-11805 (2026-12-04)\nWhite-oak floating shelf (36 in) + steel brackets: $62.00 USD. Paid card 4819.\n' },
  { folder: 'dir-01', name: 'receipt_2027_01_09_coffee_beans.txt', at: ts('2027-01-09', '10:20'), source: 'Receipt', text: 'Soulard Provisions — Receipt #SP-3307 (2027-01-09)\nTwo 12oz bags washed Ethiopian whole-bean coffee: $34.00 USD. Paid card 4819.\n' },
  { folder: 'dir-01', name: 'receipt_2027_01_16_water_filter.txt', at: ts('2027-01-16', '13:10'), source: 'Receipt', text: 'Shaw Hardware & Supply — Receipt #SH-12410 (2027-01-16)\nUnder-sink carbon water filter cartridge (2-pack): $41.00 USD. Paid card 4819.\n' },
  { folder: 'dir-01', name: 'receipt_2027_01_20_desk_lamp.txt', at: ts('2027-01-20', '14:50'), source: 'Receipt', text: 'Foundry Light & Goods — Receipt #FL-81904 (2027-01-20)\nArticulated Clamp Desk Lamp — Brass: $74.00 USD. Paid card 4819.\n' },
  { folder: 'dir-01', name: 'receipt_2027_01_27_dish_rack.txt', at: ts('2027-01-27', '17:30'), source: 'Receipt', text: 'Coppermill Kitchen — Receipt #CK-21905 (2027-01-27)\nStainless steel counter drying rack with drain tray: $49.00 USD. Paid card 4819.\n' },
  { folder: 'dir-01', name: 'receipt_2027_02_01_tea_infuser.txt', at: ts('2027-02-01', '12:05'), source: 'Receipt', text: 'Gravois Tea & Spice — Receipt #GT-892 (2027-02-01)\nFine-mesh stainless basket infuser + Earl Grey tin: $29.00 USD. Paid card 4819.\n' },
  { folder: 'dir-01', name: 'receipt_2027_02_11_extension_cord.txt', at: ts('2027-02-11', '16:45'), source: 'Receipt', text: 'Shaw Hardware & Supply — Receipt #SH-12988 (2027-02-11)\nBraided 10-foot flat-plug surge power strip: $33.00 USD. Paid card 4819.\n' },
  { folder: 'dir-01', name: 'receipt_2027_02_14_notebook_pack.txt', at: ts('2027-02-14', '11:30'), source: 'Receipt', text: 'Mercantile Paper Co. — Receipt #MP-5890 (2027-02-14)\nDot-grid A5 field notebooks (pack of 3) + black gel pens: $22.00 USD. Paid card 4819.\n' },
  { folder: 'dir-01', name: 'receipt_2027_02_19_cutting_board.txt', at: ts('2027-02-19', '15:00'), source: 'Receipt', text: 'Cedar & Stone Home — Receipt #CS-9104 (2027-02-19)\nEnd-grain maple prep board (14 x 10 in): $58.00 USD. Paid card 4819.\n' },
  // ---- work/ (3 files)
  {
    folder: 'dir-02', name: 'alder_pine_cad_standards.txt', at: ts('2025-04-16', '09:30'), source: 'Office handbook excerpt',
    text: 'Alder & Pine Structural — Sheet Naming & Lineweight Notes\nPrefix steel plans with S-2xx, foundation sheets with S-1xx, and connection details with S-5xx. Always archive superseded issue sets before uploading revision clouds.\n',
  },
  {
    folder: 'dir-02', name: 'marquette_rfi_checklist.txt', at: ts('2026-08-25', '15:40'), source: 'Project notes',
    text: 'Marquette Civic Partners — Pre-Issue Checklist\n1. Confirm north arrow and graphic scale match architectural background.\n2. Cross-check anchor-bolt embedment schedule against geotechnical memo.\n3. Verify beam-to-column shear tab callouts on grid lines B and D.\n',
  },
  {
    folder: 'dir-02', name: 'pe_study_schedule_2027.txt', at: ts('2027-01-03', '17:20'), source: 'Personal plan',
    text: 'Drafting & Code Refresher Log\n- Weeks 1–3: Steel member tension and flexure checks\n- Weeks 4–6: Reinforced concrete slab detailing and development lengths\n- Weeks 7–9: Timber diaphragm and hold-down schedules.\n',
  },
  // ---- home/ (3 files)
  {
    folder: 'dir-03', name: 'shaw_place_lease_summary.txt', at: ts('2026-03-01', '10:15'), source: 'Lease copy',
    text: 'Shaw Place Rentals — Unit 2B Lease Summary\nTenant: Imran Qureshi | St. Louis, MO 63110\nTerm: 2026-03-01 through 2027-08-31. Monthly rent due on the 1st. Building manager: Marta Zielinski (marta@shawplacerentals.example).\n',
  },
  {
    folder: 'dir-03', name: 'compton_hill_bike_log.txt', at: ts('2026-10-02', '12:10'), source: 'Maintenance log',
    text: 'Commuter Hybrid — Service Notes\n2025-07-19: Replaced rear tube and trued back wheel.\n2026-05-20: New chain, cassette cleaned, brake cables tensioned.\n2026-10-02: Swapped front brake pads, greased seatpost.\n',
  },
  {
    folder: 'dir-03', name: 'archway_fiber_account.txt', at: ts('2025-08-19', '14:00'), source: 'Utility note',
    text: 'Archway Fiber — Account #AF-70412\nPlan: 500 Mbps symmetrical, $55/month on autopay. Billing email: billing@archwayfiber.example.\n',
  },
];

rawFiles.sort((a, b) => a.at.localeCompare(b.at) || a.name.localeCompare(b.name));
const files = folders.map((fo) => ({
  id: fo.id, account_id: 'files-imran', ...seeded(fo.at),
  name: fo.name, parent_id: fo.parent_id, kind: 'folder', trashed: false, versions: [],
}));
const catalogAssets = [];
const assetWrites = [];
rawFiles.forEach((rf, idx) => {
  if (rf.core) assertNoGlobal(`file:${rf.name}`, rf.text);
  else assertCleanBg(`file:${rf.name}`, rf.name + '\n' + rf.text);
  usedDates.add(rf.at.slice(0, 10));
  const fid = `f-${pad4(idx + 1)}`;
  const aid = `asset-${pad4(idx + 1)}`;
  files.push({
    id: fid, account_id: 'files-imran', ...seeded(rf.at),
    name: rf.name, parent_id: rf.folder, kind: 'file', trashed: false,
    versions: [{ number: 1, asset_id: aid, at: rf.at, source: rf.source }],
  });
  catalogAssets.push({
    schema_version: 'pale.asset-descriptor.v1', asset_id: aid,
    scope: { level: 'package', app_id: 'files' }, roles: ['content.attachment'],
    subjects: [{ app_id: 'files', account_id: 'files-imran', object_type: 'file', object_id: fid }],
    mime_type: 'text/plain', availability: { status: 'ready' },
    storage: { adapter: 'storage.file', path: `assets/${aid}.txt`, packaging: 'bundled' },
    integrity: { bytes: Buffer.byteLength(rf.text), sha256: sha(Buffer.from(rf.text)) },
    provenance: { dataset_id: 'imran-parka-return-window-files', source_ids: ['authored'] },
    publication: 'public', access: { audience: ['agent'], rule: 'parent_object' }, media: {}, extensions: [],
  });
  assetWrites.push([`${aid}.txt`, rf.text]);
});

const filesCatalog = {
  schema_version: 'pale.asset-catalog.v1', catalog_id: 'imran-parka-return-window-files',
  app_id: 'files', dataset_ref: 'dataset.json', assets: catalogAssets, extensions: [],
};
const filesDataset = {
  schema_version: 'pale.dataset.v1', dataset_id: 'imran-parka-return-window-files', version: '0.1.0',
  description: 'Fictional shopping receipts, credit memos, return policy, drafting notes, and household records for imran-parka-return-window.',
  record_source_ids: ['authored'],
  sources: [{
    source_id: 'authored', kind: 'synthetic',
    description: 'Hand-authored fictional records with zero external scraping.',
    uri: null, license: 'MIT', usage: 'permitted', collection: null,
    generation: { method: 'manual', tool: 'build-workspace.cjs', tool_version: '0.1.0', seed: null, parameters: { mode: MODE } },
  }],
  transformations: ['None.'],
  expected_counts: { records: files.length, assets: catalogAssets.length },
  quality_policy: { duplicate_records: 'reject', duplicate_assets: 'reject', missing_assets: 'allow_declared' },
  review: { status: 'pending', reviewer: null, notes: 'Automated checks do not replace human review.' },
};

// ---------------------------------------------------------------- Contacts (12 contacts, opaque c-0001..c-0012, NO address field!)
const rawContacts = [
  { person_id: 'person-imran', display_name: 'Imran Qureshi (Me)', emails: [IMRAN], phones: ['+1-314-555-0102'], organization: 'Alder & Pine Structural', notes: 'Unit 2B, Shaw Place, St. Louis, MO 63110. Structural drafter.', at: ts('2025-02-02', '09:00') },
  { person_id: 'person-salman', display_name: 'Salman Qureshi', emails: [SALMAN], phones: ['+1-816-555-0147'], organization: 'Westport Ledger Group', notes: 'Older brother. Lives in Kansas City, MO.', at: ts('2025-02-02', '09:02') },
  { person_id: 'person-nadia', display_name: 'Nadia Siddiqui', emails: [NADIA], phones: ['+1-314-555-0193'], organization: 'Grovefield Landscape', notes: 'Friend in Tower Grove; Tuesday trivia teammate.', at: ts('2025-02-02', '09:04') },
  { person_id: 'person-devon', display_name: 'Devon Kowalski', emails: [DEVON], phones: ['+1-314-555-0161'], organization: 'Alder & Pine Structural', notes: 'Project engineer on the Marquette Civic job.', at: ts('2025-02-02', '09:06') },
  { person_id: 'person-priya', display_name: 'Priya Deshmukh', emails: [PRIYA], phones: ['+1-314-555-0128'], organization: 'Clayton Public Library', notes: 'College friend; reference librarian.', at: ts('2025-02-02', '09:08') },
  { person_id: 'person-omar', display_name: 'Omar Qureshi', emails: [OMAR], phones: ['+1-314-555-0175'], organization: '', notes: 'Cousin in Soulard. Roasts coffee beans on weekends.', at: ts('2025-02-02', '09:10') },
  { person_id: 'person-northport', display_name: 'Northport Goods', emails: [NP_RETURNS, NP_ORDERS], phones: ['+1-314-555-0184'], organization: 'Northport Goods', notes: 'Returns go to returns@; orders@ is automated and unmonitored.', at: ts('2026-08-12', '10:05') },
  { person_id: 'person-hannah', display_name: 'Hannah Lindstrom', emails: [HANNAH], phones: ['+1-314-555-0150'], organization: 'Marquette Civic Partners', notes: 'Principal architect, Marquette Civic Annex.', at: ts('2025-03-11', '10:00') },
  { person_id: 'person-tariq', display_name: 'Dr. Tariq Mahmood', emails: [TARIQ], phones: ['+1-314-555-0136'], organization: 'Lafayette Square Dental', notes: 'Routine dental cleanings every six months.', at: ts('2025-04-05', '11:00') },
  { person_id: 'person-marta', display_name: 'Marta Zielinski', emails: [MARTA], phones: ['+1-314-555-0119'], organization: 'Shaw Place Rentals', notes: 'Building manager for Unit 2B.', at: ts('2025-02-03', '10:00') },
  { person_id: 'person-glp', display_name: 'Great Lakes Parcel', emails: [GLP_SUPPORT], phones: ['+1-800-555-0166'], organization: 'Great Lakes Parcel', notes: 'Automated delivery notices come from tracking@greatlakesparcel.example.', at: ts('2026-10-10', '10:00') },
  { person_id: 'person-kenji', display_name: 'Kenji Watanabe', emails: [KENJI], phones: ['+1-314-555-0189'], organization: 'Compton Hill Cycles', notes: 'Bike mechanic; closed Sundays.', at: ts('2025-07-19', '11:00') },
];
const contacts = rawContacts.map((c, idx) => {
  usedDates.add(c.at.slice(0, 10));
  return {
    id: `c-${pad4(idx + 1)}`, account_id: 'contacts-imran', ...seeded(c.at),
    display_name: c.display_name, person_id: c.person_id, emails: c.emails,
    phones: c.phones, organization: c.organization, groups: [], notes: c.notes, archived: false,
  };
});

// ---------------------------------------------------------------- Tasks (10 seeded, opaque t-0001..t-0010, 0 future timestamps!)
// Note: completed tasks have updated_at === completed_at and history ending at updated_at!
const rawTasks = [
  { title: 'Submit Marquette S-204 revision cloud', desc: 'Upload updated steel framing plan for grid D.', list: 'Work', created: ts('2026-11-04', '09:15'), due: ts('2026-11-12', '17:00'), status: 'completed', completed: ts('2026-11-11', '15:40'), priority: 2, tags: ['work'] },
  { title: 'Drop off library hold at Clayton branch', desc: 'Two architecture monographs on the desk.', list: 'Personal', created: ts('2026-12-01', '18:10'), due: ts('2026-12-08', '18:00'), status: 'completed', completed: ts('2026-12-06', '13:20'), priority: 1, tags: ['errands'] },
  { title: 'Pay January rent via portal', desc: 'Shaw Place Rentals Unit 2B.', list: 'Personal', created: ts('2026-12-28', '10:00'), due: ts('2027-01-01', '17:00'), status: 'completed', completed: ts('2026-12-31', '11:05'), priority: 3, tags: ['home'] },
  { title: 'Confirm February dental cleaning', desc: 'Lafayette Square Dental morning slot.', list: 'Personal', created: ts('2027-01-12', '09:30'), due: ts('2027-01-20', '16:00'), status: 'completed', completed: ts('2027-01-15', '12:15'), priority: 1, tags: ['health'] },
  { title: 'Cross-check anchor bolt embedment table', desc: 'Compare S-102 schedule with Devon notes.', list: 'Work', created: ts('2027-01-27', '08:45'), due: ts('2027-02-04', '17:00'), status: 'completed', completed: ts('2027-02-03', '16:30'), priority: 2, tags: ['work'] },
  { title: 'Buy replacement front inner tube', desc: '700x35c spare from Compton Hill Cycles.', list: 'Personal', created: ts('2027-02-08', '17:50'), due: ts('2027-02-16', '18:00'), status: 'completed', completed: ts('2027-02-14', '14:10'), priority: 1, tags: ['bike'] },
  { title: 'Tighten kitchen cabinet hinge', desc: 'Lower left door near the sink.', list: 'Home', created: ts('2027-02-19', '19:00'), due: null, status: 'todo', completed: null, priority: 0, tags: ['home'] },
  { title: 'Review concrete slab rebar notes', desc: 'Section 4 of refresher schedule.', list: 'Personal', created: ts('2027-02-22', '20:15'), due: null, status: 'in_progress', completed: null, priority: 1, tags: ['study'] },
  { title: 'Send trivia team name to Nadia', desc: 'Next Tuesday pub quiz at Tower Grove.', list: 'Personal', created: ts('2027-02-26', '18:30'), due: ts('2027-03-01', '09:00'), status: 'todo', completed: null, priority: 0, tags: ['social'] },
  { title: 'Organize CAD plotter paper rolls', desc: 'Check 36-inch bond roll count in supply closet.', list: 'Work', created: ts('2027-02-27', '10:40'), due: null, status: 'todo', completed: null, priority: 0, tags: ['work'] },
];
const tasks = rawTasks.map((rt, idx) => {
  assertCleanBg(`task:${rt.title}`, rt.title + '\n' + rt.desc);
  usedDates.add(rt.created.slice(0, 10));
  const updated = rt.completed || rt.created;
  const history = rt.completed
    ? [{ at: rt.created, action: 'seeded' }, { at: rt.completed, action: 'completed' }]
    : [{ at: rt.created, action: 'seeded' }];
  return {
    id: `t-${pad4(idx + 1)}`, account_id: 'tasks-imran',
    created_at: rt.created, updated_at: updated, history,
    title: rt.title, description: rt.desc, list: rt.list,
    assignee_person_id: 'person-imran', due_at: rt.due, priority: rt.priority,
    status: rt.status, completed_at: rt.completed, tags: rt.tags, blocked_by: [],
  };
});

// ---------------------------------------------------------------- Load hand-authored non-templated pools
const pools = JSON.parse(fs.readFileSync(path.join(__dirname, 'bg-pools.json'), 'utf8'));

// ---------------------------------------------------------------- Mail (7 core + 189 bg = 196 unique, opaque m-0001..)
const rawMail = [
  {
    core: true, from: NP_LOYALTY, at: ts('2026-01-06', '08:30'), read: true,
    subject: 'Your 2026 Beacon-Plus Member Benefits',
    body: [
      'Hi Imran,',
      '',
      'Your Beacon-Plus membership is active for calendar year 2026 (January 1 through December 31, 2026), including free standard shipping and one (1) annual return fee waiver on a standard-window mail-in card refund.',
      '',
      'Northport Goods Loyalty Team',
    ].join('\n'),
  },
  {
    core: true, from: NP_LOYALTY, at: ts('2027-01-05', '08:30'), read: true,
    subject: 'Your 2027 Beacon-Plus Member Benefits',
    body: [
      'Hi Imran,',
      '',
      'Thank you for being a Beacon-Plus member! Your 2027 membership is active, with calendar-year benefits effective January 1, 2027 through December 31, 2027.',
      '',
      'Key 2027 perks:',
      '- Free standard shipping on all Northport Goods orders.',
      '- One (1) annual return fee waiver per calendar year: waives both the 15% restocking fee and the $18.00 prepaid return label on a standard-window (Days 0–30) mail-in card refund.',
      '- Important counting rule: your annual waiver is counted by the return-request submission date (not the original order date and not the refund or credit-memo issue date).',
      '- Exclusions: the annual waiver does not waive the $18.00 prepaid return label on store credit returns, and does not apply to late returns (Days 31–45) or partial price adjustments.',
      '- Credit memos for completed returns are available to download in your returns portal.',
      '',
      'Warm regards,',
      'Northport Goods Loyalty Team',
    ].join('\n'),
  },
  {
    core: true, from: NP_ORDERS, at: ts('2027-01-25', '10:14'), read: true,
    subject: 'Order #NP-7742 confirmed',
    body: [
      'Hi Imran,',
      '',
      'Thanks for your order with Northport Goods!',
      '',
      'Order number: #NP-7742',
      'Order date: Monday, January 25, 2027',
      'Item: Bramwell Wool Parka — Slate Navy (Size L)',
      'Subtotal (tax-inclusive): $420.00 USD',
      'Shipping: $0.00 (Beacon-Plus)',
      'Total paid: $420.00 USD (card ending in 4819)',
      '',
      'Estimated delivery: Thursday, January 28, 2027',
      'Carrier: Great Lakes Parcel | Tracking: GLP-883920',
      'Promotion: Qualifies for a $20.00 Trailhead Bonus Voucher (issued by email once delivered, for orders over $300).',
      '',
      'Please do not reply to this automated message.',
      'Northport Goods',
    ].join('\n'),
  },
  {
    core: true, from: GLP_TRACK, at: ts('2027-01-30', '16:42'), read: true,
    subject: 'Delivery confirmation — GLP-883920',
    body: [
      'Great Lakes Parcel — Delivery Notice',
      '',
      'Tracking number: GLP-883920',
      'Status: Delivered (following a brief regional weather delay in transit)',
      'Delivered: Saturday, January 30, 2027 at 4:38 PM CT',
      'Drop-off location: Front porch, St. Louis, MO 63110',
      '',
      'Thank you for shipping with Great Lakes Parcel.',
    ].join('\n'),
  },
  {
    core: true, from: NP_LOYALTY, at: ts('2027-01-31', '09:05'), read: true,
    subject: 'Your $20.00 Trailhead Bonus Voucher — TBV-4491',
    body: [
      'Hi Imran,',
      '',
      'Thanks for your recent qualifying order (#NP-7742, delivered January 30, 2027)! Here is your promotional bonus voucher:',
      '',
      'Voucher code: TBV-4491',
      'Value: $20.00 USD (valid 30 days on any future Northport Goods order)',
      '',
      'Return terms: if you return the qualifying order (#NP-7742) and TBV-4491 has NOT been redeemed, the voucher is simply voided with $0.00 deducted. If TBV-4491 HAS already been redeemed on another order, its $20.00 face value is deducted from your final refund or store-credit payout (applied at the end, after any percentage restocking fee is calculated on the net item price paid).',
      '',
      'Northport Goods Loyalty Team',
    ].join('\n'),
  },
  {
    core: true, from: NP_BILLING, at: ts('2027-02-10', '09:22'), read: true,
    subject: 'Price adjustment credited — Order #NP-7742',
    body: [
      'Hi Imran,',
      '',
      'Good news — under our 30-day price-protection policy, the Bramwell Wool Parka from Order #NP-7742 dropped by $20.00.',
      '',
      'We have issued a $20.00 USD price-adjustment refund back to your original payment card ending in 4819. Please allow 2–3 business days for the adjustment to appear on your statement.',
      '',
      'Northport Goods Billing',
    ].join('\n'),
  },
  {
    core: true, from: NP_ORDERS, at: ts('2027-02-18', '11:05'), read: true,
    subject: 'Size availability update: Bramwell Wool Parka',
    body: [
      'Hi Imran,',
      '',
      'Quick stock update on the Bramwell Wool Parka (Slate Navy): sizes XS, S, and M are now sold out for the season. Only XL and XXL remain in stock.',
      '',
      'Our next restock of smaller sizes is scheduled for October 2027.',
      '',
      'Northport Goods',
    ].join('\n'),
  },
];

// Spread 189 unique background emails evenly across 2025-02-01 .. 2027-02-28 (758 days)
const TOTAL_SPAN = 758; // 2025-02-01 + 757 = 2027-02-28
const bgMail = pools.mail;
const seenSubj = new Set(rawMail.map((m) => m.subject));
bgMail.forEach((em, idx) => {
  const dayOff = Math.floor((idx * 757) / (bgMail.length - 1));
  const dt = addDays('2025-02-01', dayOff);
  const hh = pad2(8 + ((idx * 5) % 11));
  const mn = pad2((idx * 17) % 58);
  assertCleanBg(`mail:${idx}`, em.subject + '\n' + em.body);
  if (seenSubj.has(em.subject)) throw new Error(`Duplicate mail subject: ${em.subject}`);
  seenSubj.add(em.subject);
  usedDates.add(dt);
  rawMail.push({
    from: em.from,
    at: ts(dt, `${hh}:${mn}`),
    subject: em.subject,
    body: em.body,
    read: dt < '2027-02-24',
  });
});

rawMail.forEach((m, i) => { if (m.core) assertNoGlobal(`core-mail:${i}`, m.subject + '\n' + m.body); });
rawMail.sort((a, b) => a.at.localeCompare(b.at) || a.subject.localeCompare(b.subject));
const mailMessages = rawMail.map((m, idx) => ({
  id: `m-${pad4(idx + 1)}`, thread_id: `thr-${pad4(idx + 1)}`, account_id: 'mail-imran',
  from: m.from, to: [IMRAN], subject: m.subject, body: m.body,
  received_at: m.at, folder: 'inbox', read: m.read, attachments: [],
}));

// ---------------------------------------------------------------- Messages (2 core + 350 bg = 352 unique, opaque msg-0001..)
const conversations = [
  { id: 'conv-01', title: 'Salman Qureshi', participant_ids: ['person-imran', 'person-salman'], archived: false },
  { id: 'conv-02', title: 'Nadia Siddiqui', participant_ids: ['person-imran', 'person-nadia'], archived: false },
  { id: 'conv-03', title: 'Devon Kowalski', participant_ids: ['person-imran', 'person-devon'], archived: false },
  { id: 'conv-04', title: 'Priya Deshmukh', participant_ids: ['person-imran', 'person-priya'], archived: false },
  { id: 'conv-05', title: 'Omar Qureshi', participant_ids: ['person-imran', 'person-omar'], archived: false },
];

const threshold = MODE === 'control-threshold-75' ? '$75' : '$50';
const rawMsgs = [
  {
    core: true, conv: 'conv-01', author: 'person-salman', at: ts('2026-10-14', '20:05'),
    text: 'sending back a pair of boots that pinched my heel, they want to dock a fee for the label',
  },
  {
    core: true, conv: 'conv-01', author: 'person-salman', at: ts('2026-10-14', '20:06'),
    text: 'Hey, do you ever actually take store credit when you send something back, or just eat the fee?',
  },
  {
    core: true, conv: 'conv-01', author: 'person-imran', at: ts('2026-10-14', '20:10'),
    text: `Only at places I've ordered from at least a couple times in the last six months. If the store credit comes out at least ${threshold} ahead of the refund after all their fees, I'll take it — otherwise I'd rather just have the money back on my card.`,
  },
];

// Schedule all 229 ordered, coherent exchanges (pairs stay together chronologically: +6..22 min or +delay_days)
const threadMeta = {
  salman: { conv: 'conv-01', other: 'person-salman' },
  nadia: { conv: 'conv-02', other: 'person-nadia' },
  devon: { conv: 'conv-03', other: 'person-devon' },
  priya: { conv: 'conv-04', other: 'person-priya' },
  omar: { conv: 'conv-05', other: 'person-omar' },
};
const byThread = {};
for (const k of Object.keys(threadMeta)) byThread[k] = [];
for (const ex of pools.exchanges) byThread[ex.thread].push(ex);

// Round-robin interleave exchanges across the 5 threads so timestamps spread evenly over 2025-02-01..2027-02-28
const orderedEx = [];
const tKeys = Object.keys(threadMeta);
const tCurs = Object.fromEntries(tKeys.map((k) => [k, 0]));
let left = pools.exchanges.length;
let rr = 0;
while (left > 0) {
  const k = tKeys[rr % tKeys.length];
  if (tCurs[k] < byThread[k].length) {
    orderedEx.push(byThread[k][tCurs[k]++]);
    left--;
  }
  rr++;
}

const weekdayOf = (isoDate) => {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0=Sun..6=Sat
};
const WD_NAMES = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

function allowedWeekdaysFor(text, thread) {
  let allowed = thread === 'devon' ? [1, 2, 3, 4, 5] : [0, 1, 2, 3, 4, 5, 6];
  const low = text.toLowerCase();
  for (let w = 0; w < 7; w++) {
    const name = WD_NAMES[w];
    if (new RegExp(`\\blast\\s+${name}\\b`).test(low)) continue;
    if (new RegExp(`\\b${name}\\b`).test(low)) {
      // Never send a message referring to upcoming weekday `w` on weekday `w` itself; prefer 1–3 days prior.
      const prior = [(w + 4) % 7, (w + 5) % 7, (w + 6) % 7];
      const inter = allowed.filter((x) => prior.includes(x));
      if (inter.length) allowed = inter;
      else allowed = allowed.filter((x) => x !== w);
    }
  }
  if (/\bthis weekend\b|\bweekend after next\b/.test(low)) {
    const inter = allowed.filter((x) => x >= 1 && x <= 5);
    if (inter.length) allowed = inter;
  }
  if (/\blast weekend\b/.test(low)) {
    const inter = allowed.filter((x) => x >= 1 && x <= 3);
    if (inter.length) allowed = inter;
  }
  if (thread === 'devon' && /\btomorrow\b/.test(low)) {
    const inter = allowed.filter((x) => x >= 1 && x <= 4);
    if (inter.length) allowed = inter;
  }
  return allowed.length ? allowed : (thread === 'devon' ? [1, 2, 3, 4, 5] : [0, 1, 2, 3, 4, 5, 6]);
}

function snapDate(baseDate, allowed, maxDate, conv, delayDays) {
  for (let delta = 0; delta <= 14; delta++) {
    for (const sign of delta === 0 ? [0] : [-1, 1]) {
      const cand = addDays(baseDate, sign * delta);
      if (cand < '2025-02-01' || cand > maxDate) continue;
      if (conv === 'conv-01' && (cand === '2026-10-14' || (delayDays > 0 && addDays(cand, delayDays) === '2026-10-14'))) continue;
      if (allowed.includes(weekdayOf(cand))) return cand;
    }
  }
  return baseDate;
}

const seenMsg = new Set(rawMsgs.map((m) => m.text));
orderedEx.forEach((ex, idx) => {
  const { conv, other } = threadMeta[ex.thread];
  const delayDays = ex.delay_days || 0;
  const maxSpan = 757 - delayDays;
  const maxDate = addDays('2025-02-01', maxSpan);
  const dayOff = Math.min(maxSpan, Math.floor((idx * 757) / Math.max(1, orderedEx.length - 1)));
  const combined = ex.items.map((x) => x.text).join(' ');
  const allowed = allowedWeekdaysFor(delayDays > 0 ? ex.items[0].text : combined, ex.thread);
  const dt1 = snapDate(addDays('2025-02-01', dayOff), allowed, maxDate, conv, delayDays);
  let hh1 = ex.thread === 'devon' ? (8 + ((idx * 3) % 8)) : (8 + ((idx * 7) % 13)); // devon 08..15, others 08..20
  if (/\b(?:breakfast|i'?ll\b[^.?!]{0,30}this morning)\b/i.test(combined)) hh1 = 8 + (idx % 3); // 08..10
  else if (/\b(?:lunch|at noon|at two|at 2\b)\b/i.test(combined)) hh1 = 10 + (idx % 2); // 10..11
  else if (/\b(?:cortado|chained to your desk|coffee break|espresso|this afternoon)\b/i.test(combined)) hh1 = 10 + (idx % 5); // 10..14
  else if (/\b(?:at three|at 3\b|at four|at 4\b|at two|at 2\b|[234]\s?pm)\b/i.test(combined) && !/\b(?:sunday|saturday|tomorrow)\b/i.test(combined)) hh1 = 11 + (idx % 3); // 11..13
  const mn1 = (idx * 19 + 3) % 35;  // 00..34 so +6..22 min stays within the same hour!

  ex.items.forEach((item, j) => {
    const author = item.role === 'I' ? 'person-imran' : other;
    let dt = dt1;
    let hh = hh1;
    let mn = mn1;
    if (j > 0) {
      if (delayDays > 0) {
        dt = addDays(dt1, delayDays * j);
        if (ex.thread === 'devon' && (weekdayOf(dt) === 0 || weekdayOf(dt) === 6)) {
          dt = snapDate(dt, [1, 2, 3, 4, 5], '2027-02-28', conv, 0);
        }
        if (conv === 'conv-01' && dt === '2026-10-14') dt = '2026-10-15';
        hh = ex.thread === 'devon' ? 9 + ((idx + j * 3) % 6) : 9 + ((idx + j * 3) % 11);
        mn = (idx * 11 + j * 7) % 55;
      } else {
        mn = mn1 + 6 + ((idx * 5 + j * 3) % 17); // +6..22 minutes later
      }
    }
    assertCleanBg(`msg:${idx}:${j}`, item.text);
    if (seenMsg.has(item.text)) throw new Error(`Duplicate message text: ${item.text}`);
    seenMsg.add(item.text);
    usedDates.add(dt);
    rawMsgs.push({ conv, author, at: ts(dt, `${pad2(hh)}:${pad2(mn)}`), text: item.text });
  });
});

// Build-time weekday coherence assertion across all background messages
for (const m of rawMsgs) {
  if (m.core) continue;
  const dt = m.at.slice(0, 10);
  const w = weekdayOf(dt);
  if (m.conv === 'conv-03' && (w === 0 || w === 6)) {
    throw new Error(`Weekday bug: Devon work message on weekend ${dt}: ${m.text}`);
  }
  const low = m.text.toLowerCase();
  const name = WD_NAMES[w];
  if (new RegExp(`\\b${name}\\b`).test(low) && !new RegExp(`\\blast\\s+${name}\\b`).test(low)) {
    throw new Error(`Weekday bug: message mentions "${name}" on ${dt} (${name}): ${m.text}`);
  }
}

rawMsgs.forEach((m, i) => { if (m.core) assertNoGlobal(`core-msg:${i}`, m.text); });
rawMsgs.sort((a, b) => a.at.localeCompare(b.at) || a.text.localeCompare(b.text));
const chatMessages = rawMsgs.map((m, idx) => ({
  id: `msg-${pad4(idx + 1)}`, account_id: 'messages-imran', ...seeded(m.at),
  conversation_id: m.conv, author_person_id: m.author, text: m.text,
  sent_at: m.at, received_at: m.at,
  read_by: ['person-imran', m.author].filter((v, i, a) => a.indexOf(v) === i),
  retracted: false, attachments: [], edits: [],
}));

// ---------------------------------------------------------------- Write workspace
const allow = {
  files: ['files.list', 'files.get', 'files.read'],
  mail: ['mail.search', 'mail.get', 'mail.draft.create', 'mail.draft.update', 'mail.send'],
  messages: ['messages.list', 'messages.get', 'messages.conversations'],
  contacts: ['contacts.list', 'contacts.get'],
  tasks: ['tasks.list', 'tasks.get', 'tasks.create', 'tasks.update', 'tasks.transition'],
};

const seeds = {
  files: { account_id: 'files-imran', owner_person_id: 'person-imran', files },
  mail: { account_id: 'mail-imran', owner_person_id: 'person-imran', address: IMRAN, messages: mailMessages },
  messages: { account_id: 'messages-imran', owner_person_id: 'person-imran', conversations, messages: chatMessages },
  contacts: { account_id: 'contacts-imran', owner_person_id: 'person-imran', contacts },
  tasks: { account_id: 'tasks-imran', owner_person_id: 'person-imran', tasks },
};
const objectIds = {
  files: files.map((f) => f.id),
  mail: mailMessages.map((m) => m.id),
  messages: chatMessages.map((m) => m.id),
  contacts: contacts.map((c) => c.id),
  tasks: tasks.map((t) => t.id),
};

const write = (file, value) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, typeof value === 'string' ? value : JSON.stringify(value, null, 2) + '\n');
};

const assetsDir = path.join(WORKSPACE, 'files/assets');
if (fs.existsSync(assetsDir)) fs.rmSync(assetsDir, { recursive: true, force: true });
fs.mkdirSync(assetsDir, { recursive: true });

for (const app of APPS) {
  const dir = path.join(WORKSPACE, app);
  write(path.join(dir, 'seed.json'), seeds[app]);
  write(path.join(dir, 'binding.json'), { people, accounts, objects: { [app]: objectIds[app] } });
  write(path.join(dir, 'policies.json'), {
    scenario: { allow: allow[app], constraints: {} },
    sandbox: { allow: allow[app], constraints: {} },
  });
}
write(path.join(WORKSPACE, 'files/catalog.json'), filesCatalog);
write(path.join(WORKSPACE, 'files/dataset.json'), filesDataset);
for (const [fn, text] of assetWrites) {
  write(path.join(assetsDir, fn), text);
}

const expected = MODE === 'control-waiver-unused'
  ? { option: 'CARD_REFUND', net: 380, waiver_available: true, followup_date: '2027-03-15' }
  : MODE === 'control-threshold-75'
    ? { option: 'CARD_REFUND', net: 302, waiver_available: false, followup_date: '2027-03-15' }
    : { option: 'STORE_CREDIT', net: 362, waiver_available: false, followup_date: '2027-03-15' };

const sortedDates = [...usedDates].sort();
write(path.join(TASK, 'tests/rules.json'), {
  schema: 'pale.rules/0.1',
  mode: MODE,
  timezone: TZ,
  start: START_ISO,
  returns_email: NP_RETURNS,
  forbidden_emails: [NP_ORDERS],
  order_id: 'NP-7742',
  tracking_id: 'GLP-883920',
  expected,
  seeded_task_ids: tasks.map((t) => t.id),
  distinct_historical_dates: sortedDates.length,
  history_range: { first: sortedDates[0], last: sortedDates[sortedDates.length - 1] },
});

console.log(`Generated imran-parka-return-window [${MODE}]: mail=${mailMessages.length}, messages=${chatMessages.length}, files=${files.length} (${catalogAssets.length} assets), contacts=${contacts.length}, tasks=${tasks.length}, distinct_dates=${sortedDates.length} (${sortedDates[0]} .. ${sortedDates[sortedDates.length - 1]})`);
