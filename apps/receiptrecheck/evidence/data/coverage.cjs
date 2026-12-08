'use strict';

// Run from any directory with Node. No network, database or build step is needed.
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const {readFileSync} = require('node:fs');
const path = require('node:path');
const history = require('../../data/history.json');
const catalog = require('../../data/catalog.json');
const captures = require('../../data/captures.json');
const photos = require('./photos.json');
const {partition} = require('../../examples/history.cjs');
const {validateSeed, records} = require('../../src/model.cjs');

const root = path.resolve(__dirname, '../..');
const zone = 'America/Los_Angeles';
const start = '2025-01-01';
const end = '2026-12-31';
const formatDate = new Intl.DateTimeFormat('sv-SE', {
  timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit'
});

function dateOf(value) {
  assert.equal(typeof value, 'string', 'Missing date');
  const day = value.slice(0, 10);
  assert.equal(new Date(day + 'T00:00:00Z').toISOString().slice(0, 10), day, value);
  if (value === day) return day;
  assert.match(value, /(?:Z|[+-]\d\d:\d\d)$/, 'Timestamp needs an offset: ' + value);
  return formatDate.format(new Date(value));
}

function digest(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

function byId(rows, field = 'id') {
  const index = new Map(rows.map(row => [row[field], row]));
  assert.equal(index.size, rows.length, 'Duplicate ' + field);
  assert(!index.has(undefined), 'Missing ' + field);
  return index;
}

const {accounts, observations, purchases, claims, decisions, ledger} = history;
const partitions = accounts.map(account => partition(account.id));
const objectDates = new Set();
let objectCount = 0;
for (const {data, binding} of partitions) {
  validateSeed({binding}, data);
  for (const name of ['purchases', 'claims', 'decisions', 'ledger']) {
    assert.deepEqual(data[name], history[name].filter(r => r.accountId === data.account_id));
  }
  for (const row of records(data)) {
    const day = dateOf(row.purchasedAt || row.createdAt || row.postedAt);
    if (day < start || day > end) continue;
    objectDates.add(day);
    objectCount++;
  }
}
const accountsById = byId(accounts);
const products = byId(catalog.products, 'sku');
const prices = byId(observations);
const trips = byId(purchases);
const cases = byId(claims);
const approved = byId(decisions, 'awardId');
const posted = byId(ledger, 'awardId');
byId(purchases, 'identity');
byId([...purchases, ...claims, ...decisions, ...ledger, ...observations, ...captures]);
const baskets = new Set();
const anchored = new Set();
const caps = new Set();
const initialCredits = new Set();
for (const purchase of [...purchases, ...captures]) {
  assert(accountsById.has(purchase.accountId), purchase.id);
  const lines = byId(purchase.lines);
  let sum = (purchase.otherItemsCents || 0) + purchase.taxCents;
  for (const line of purchase.lines) {
    assert(products.has(line.sku), line.sku);
    assert(Number.isInteger(line.quantity) && line.quantity > 0);
    sum += line.quantity * line.priceCents - (line.discountCents || 0);
    if (line.observationId) {
      const observation = prices.get(line.observationId);
      assert.equal(observation.sku, line.sku);
      assert.equal(observation.priceCents, line.priceCents);
      const day = dateOf(purchase.purchasedAt);
      assert(day >= observation.periodStart && day <= observation.periodEnd);
      anchored.add(observation.id);
    }
  }
  assert.equal(sum, purchase.totalCents, purchase.id);
  if (purchase.assetId) continue;
  assert.equal(purchase.provenance, purchase.lines.some(l => l.observationId) ? 'mixed' : 'synthetic');
  baskets.add(purchase.lines.map(l => l.sku + '/' + l.quantity).sort().join(','));
  const terms = byId(purchase.terms);
  const used = new Map();
  for (const a of purchase.awards) {
    const offer = terms.get(a.offerId);
    const line = lines.get(a.lineId);
    assert(offer.skus.includes(line.sku) && offer.storeId === purchase.storeId);
    const day = dateOf(purchase.purchasedAt);
    assert(day >= offer.startsOn && day <= offer.endsOn);
    assert.equal(a.unitCents, offer.unitCents);
    const remaining = offer.cap - (used.get(offer.id) || 0);
    assert.equal(a.eligibleUnits, Math.min(remaining, line.quantity));
    if (remaining < line.quantity) caps.add(purchase.id);
    used.set(offer.id, offer.cap - remaining + a.eligibleUnits);
    assert(a.creditedUnits >= 0 && a.creditedUnits <= a.eligibleUnits);
    assert.equal(posted.get(a.id)?.amountCents || 0, a.creditedUnits * a.unitCents);
    if (a.creditedUnits) initialCredits.add(a.id);
  }
}
assert.equal(anchored.size, observations.length);
for (const claim of claims) {
  const trip = trips.get(claim.purchaseId);
  const award = trip.awards.find(a => a.lineId === claim.lineId && a.offerId === claim.offerId);
  assert.equal(trip.accountId, claim.accountId);
  assert.equal(claim.requestedCents, claim.quantity * award.unitCents);
  assert(claim.quantity <= award.eligibleUnits - award.creditedUnits);
  assert(claim.approvedCents >= 0 && claim.approvedCents <= claim.requestedCents);
  assert(Date.parse(claim.createdAt) < Date.parse(trip.deadline));
  const settlement = ledger.filter(e => e.claimId === claim.id);
  assert.equal(settlement.length, claim.status === 'posted' ? 1 : 0);
  if (settlement.length) assert.equal(settlement[0].amountCents, claim.approvedCents);
}
for (const entry of ledger) {
  const decision = approved.get(entry.awardId);
  assert.equal(entry.accountId, trips.get(entry.purchaseId).accountId);
  for (const key of ['accountId', 'purchaseId', 'offerId', 'claimId', 'amountCents']) {
    assert.equal(entry[key], decision[key], entry.id + ' / ' + key);
  }
  assert(Date.parse(decision.at) <= Date.parse(entry.postedAt));
  if (entry.claimId) assert.equal(cases.get(entry.claimId).purchaseId, entry.purchaseId);
  else assert(initialCredits.has(entry.awardId));
}

const pictures = byId([...photos.receipts, ...photos.photos], 'file');
byId([...pictures.values()], 'sha256');
for (const photo of pictures.values()) {
  assert(photo.creator && photo.source && photo.license && photo.licenseUrl);
  const bytes = readFileSync(path.join(root, photo.file));
  assert.equal(bytes.length, photo.bytes);
  assert.equal(digest(bytes), photo.sha256, photo.file);
  assert.equal(bytes.readUInt16BE(0), 0xffd8, photo.file);
  assert(!bytes.includes(Buffer.from('Exif\0\0')), 'EXIF remains in ' + photo.file);
}
for (const product of products.values()) assert(pictures.has('web' + product.photo), product.sku);
for (const capture of captures) {
  const photo = pictures.get('assets/' + capture.filename);
  assert.equal(photo.sha256, capture.sha256);
  assert.equal(photo.bytes, capture.bytes);
}
const bundleBytes = photos.receipts.reduce((n, p) => n + p.bytes, 0);
assert(bundleBytes <= 1048576 && photos.receipts.length <= 64);

const sources = [
  ['purchases', 'purchasedAt', purchases],
  ['claims', 'createdAt', claims],
  ['decisions', 'at', decisions],
  ['ledger', 'postedAt', ledger],
  ['observations', 'reportedOn', observations],
  ['captures', 'purchasedAt', captures]
];
const monthly = new Map();
const allDays = new Map();
const excluded = [];
const summaries = [];
for (let year = 2025; year <= 2026; year++) {
  for (let m = 1; m <= 12; m++) {
    monthly.set(year + '-' + String(m).padStart(2, '0'), {
      purchases: 0, claims: 0, decisions: 0, ledger: 0, observations: 0, captures: 0,
      synthetic: 0, mixed: 0, real: 0, days: new Set()
    });
  }
}
for (const [name, field, rows] of sources) {
  const dates = new Set();
  let included = 0;
  for (const row of rows) {
    const day = dateOf(row[field]);
    if (day < start || day > end) {
      excluded.push([name, row.id, day, 'Outside the coverage window']);
      continue;
    }
    const provenance = name === 'decisions' ? 'synthetic' : row.provenance;
    assert(['real', 'mixed', 'synthetic'].includes(provenance), row.id);
    const month = monthly.get(day.slice(0, 7));
    month[name]++;
    month[provenance]++;
    month.days.add(day);
    dates.add(day);
    allDays.set(day, (allDays.get(day) || 0) + 1);
    included++;
  }
  const sorted = [...dates].sort();
  summaries.push([name, field, included, dates.size, sorted[0] || '—', sorted.at(-1) || '—']);
}
const report = ['# ReceiptRecheck coverage', '',
  'Run `node evidence/data/coverage.cjs` from the App root. The window is ' + start + ' through ' + end +
  ' inclusive in `' + zone + '`. Date-only observations use the report date. Invalid dates fail the run.', ''];
function table(headers, rows) {
  const line = row => '| ' + row.join(' | ') + ' |';
  report.push(line(headers), line(headers.map(() => '---')), ...rows.map(line), '');
}
const days = [...allDays.keys()].sort();
const total = [...allDays.values()].reduce((a, b) => a + b, 0);
report.push('Core exposes ' + objectCount + ' purchase, claim and credit objects on ' + objectDates.size +
  ' distinct dates across the four validated imports. Their associated ' + decisions.length +
  ' decision rows and ' + observations.length + ' price observations are also counted below.', '');
report.push(total + ' records on **' + days.length + ' distinct dates** from ' + days[0] + ' to ' +
  days.at(-1) + '. ' + (730 - days.length) + ' calendar days have no event. A decision and its later credit each count as a business record. A shared day counts once.', '');
table(['Source', 'Date field', 'Records', 'Dates', 'First', 'Last'], summaries);
report.push('## Monthly coverage', '');
table(['Month', 'Purchases', 'Claims', 'Decisions', 'Credits', 'Observations', 'Captures', 'Synthetic', 'Mixed', 'Real', 'Dates'],
  [...monthly].map(([month, m]) => [month, m.purchases, m.claims, m.decisions, m.ledger, m.observations,
    m.captures, m.synthetic, m.mixed, m.real, m.days.size]));
report.push('## Account partitions', '');
table(['Account', 'Purchases', 'Claims', 'Credits', 'Balance (cents)'], accounts.map(({id}) => {
  const own = row => row.accountId === id;
  const credits = ledger.filter(own);
  return [id, purchases.filter(own).length, claims.filter(own).length, credits.length,
    credits.reduce((sum, row) => sum + row.amountCents, 0)];
}));
report.push('## Exclusions', '');
table(['Source', 'Record', 'Date', 'Reason'], excluded);
report.push('## Consistency checks', '',
  '- Matched ' + anchored.size + ' USDA price observations to dated basket lines. ' + caps.size +
    ' purchases hit a unit cap. ' + (purchases.length - baskets.size) + ' repeated baskets by exact SKU/quantity set.',
  '- Verified line totals, discounts, omitted item totals, tax, frozen rates, case amounts, payment identities and account ownership.',
  '- Verified ' + photos.receipts.length + ' protected JPEGs (' + bundleBytes + ' bytes) and ' +
    photos.photos.length + ' public product photos against independent file hashes.', '',
  '## SHA-256 of inputs', '', 'Text files use UTF-8 with LF line endings. Photo digests cover the exact JPEG bytes.', '');
const files = ['data/catalog.json', 'data/history.json', 'data/captures.json', 'evidence/data/photos.json'];
table(['File', 'SHA-256'], files.map(file => [file,
  digest(readFileSync(path.join(root, file), 'utf8').replace(/\r\n/g, '\n'))]));
report.push('USDA observation subset (compact JSON, stored key order): `' + digest(JSON.stringify(observations)) + '`.', '');
report.push('## Daily counts', '', 'Each cell lists the calendar day and the number of included records across all sources. Omitted days have zero records.', '');
table(['Month', 'Day × records'], [...monthly].map(([key, m]) => [key,
  [...m.days].sort().map(day => day.slice(8) + ' × ' + allDays.get(day)).join(', ')]));
process.stdout.write(report.join('\n'));
