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
const demo = require('../../fixtures/minimal.json');
const {calendar} = require('../../src/offer-calendar.cjs');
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
assert.deepEqual(captures, demo.captures);
assert.deepEqual(catalog.offers, demo.offers.slice(1));
assert.deepEqual(catalog.products, demo.products.slice(2));
const localStore = catalog.stores.find(s => s.id === 'fieldbrook');
const central = new Intl.DateTimeFormat('en-CA', {timeZone: localStore.timeZone,
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23'});
const frozen = new Map();
const calendars = new Map(catalog.offers.map(offer => [offer.id, calendar(offer)]));
let termCount = 0, firstDay = 0;
for (const offer of catalog.offers) {
  const runs = calendars.get(offer.id);
  assert.equal(runs.find(t => t.startsOn === offer.startsOn).revision, offer.revision);
  for (let i = 1; i < runs.length; i++) {
    assert.equal(Date.parse(runs[i].startsOn) - Date.parse(runs[i - 1].endsOn), 86400000);
  }
}
for (const demoTrip of demo.purchases.filter(p => p.id.startsWith('trip-'))) {
  assert.deepEqual(demoTrip.terms, trips.get(demoTrip.id).terms);
}
for (const purchase of [...purchases, ...captures]) {
  assert(accountsById.has(purchase.accountId), purchase.id);
  if (purchase.storeId === localStore.id) {
    assert.equal(central.format(new Date(purchase.purchasedAt)), purchase.purchasedAt.slice(11, 16));
  }
  if (purchase.clearerId) {
    const full = captures.find(c => c.id === purchase.clearerId);
    assert.equal(purchase.unreadable, 'total');
    assert.equal(purchase.totalCents, undefined);
    assert.deepEqual(purchase.lines, full.lines);
    assert.equal(purchase.transactionId, full.transactionId);
    continue;
  }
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
  for (const term of terms.values()) {
    const day = purchase.purchasedAt.slice(0, 10);
    const match = calendars.get(term.id).filter(t => t.startsOn <= day && day <= t.endsOn);
    assert.deepEqual(match, [term], purchase.id + ' / ' + term.id);
    termCount++;
    if (day === term.startsOn) firstDay++;
    const key = term.id + '/' + term.revision;
    if (frozen.has(key)) assert.deepEqual(term, frozen.get(key));
    frozen.set(key, term);
  }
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

const pictures = byId([...photos.receipts, ...photos.photos, ...photos.stores], 'file');
assert.deepEqual(photos.stores.map(p => path.parse(p.file).name).sort(), catalog.stores.map(s => s.id).sort());
byId([...pictures.values()], 'sha256');
for (const photo of pictures.values()) {
  assert(photo.creator && photo.source && photo.license && photo.licenseUrl);
  const svg = photo.file.endsWith('.svg');
  const raw = readFileSync(path.join(root, photo.file));
  const bytes = svg ? Buffer.from(raw.toString().replace(/\r\n/g, '\n')) : raw;
  assert.equal(bytes.length, photo.bytes);
  assert.equal(digest(bytes), photo.sha256, photo.file);
  if (svg) {
    assert.match(bytes.toString(), /<svg\b/);
    assert.doesNotMatch(bytes.toString(), /<script|href=|<foreignObject|onload=/i);
  } else assert.equal(bytes.readUInt16BE(0), 0xffd8, photo.file);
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
  ['captures', 'purchasedAt', captures.filter(c => !c.clearerId)]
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
    const provenance = row.provenance;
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
report.push('## Source and real share by kind', '',
  'Each table counts a record once in its own month. Real share = real / total. A dash means no records. Mixed rows stay separate. No rows are labelled filled.', '',
  'The dated history above excludes catalog snapshots and out-of-window photos. The tables below also show those sources. Offer dates use the start of the current promotion, including the yogurt demo. Product prices use the December 5 catalog snapshot for 48 SKUs. The two demo sizes are excluded from catalog prices.', '',
  'Original photo counts use the date on the paper. The clipped view adds no new photo. Each original is real even though its account and rewards are fictional.', '',
  'Retailer sign-in prevented collection of offer terms. Catalog prices illustrate products without a dated store quote. Four real USDA advertisements supply separate observations, each used in one mixed basket. Private shopping and reward histories were unavailable.', '');
const kinds = [
  ['Offers', demo.offers, 'startsOn'],
  ['Product prices', catalog.products, 'priceAsOf', 'priceProvenance'],
  ['Price observations', observations, 'reportedOn'],
  ['Receipt photos', captures.filter(c => !c.clearerId).map(c => ({
    purchasedAt: c.purchasedAt, provenance: pictures.get('assets/' + c.filename).provenance
  })), 'purchasedAt'],
  ['Purchases', purchases, 'purchasedAt'], ['Claims', claims, 'createdAt'],
  ['Decisions', decisions, 'at'], ['Credits', ledger, 'postedAt']
];
const columns = ['Total', 'Real', 'Mixed', 'Filled', 'Synthetic', 'Real share'];
function counts(rows, key = 'provenance') {
  const values = ['real', 'mixed', 'filled', 'synthetic'].map(label => rows.filter(r => r[key] === label).length);
  assert.equal(values.reduce((a,b) => a + b), rows.length, 'Every record needs a source label');
  return [rows.length, ...values, rows.length ? (100 * values[0] / rows.length).toFixed(2) + '%' : '—'];
}
table(['Kind', ...columns], kinds.map(([kind, rows, , key]) => [kind, ...counts(rows, key)]));
for (const [kind, rows, field, key] of kinds) {
  const months = new Map([...monthly.keys()].map(month => [month, []]));
  for (const row of rows) {
    const month = dateOf(row[field]).slice(0, 7);
    if (!months.has(month)) months.set(month, []);
    months.get(month).push(row);
  }
  report.push('### ' + kind, '');
  table(['Month', ...columns], [...months.keys()].sort().map(month => [month, ...counts(months.get(month), key)]));
}
report.push('The 216 purchases embed ' + frozen.size + ' distinct synthetic offer revisions. Each is identified by offer and revision. These snapshots explain earlier awards and do not add offers to the live catalog.', '');
report.push('## Fixed promotion windows', '',
  'The [calendar](../../src/offer-calendar.cjs) uses the catalog alone. Each frozen term must match exactly one run on the printed store date. ' +
  firstDay + ' of ' + termCount + ' terms start on that day. The seven demo history purchases use the same terms as their imports.', '');
table(['Purchase', 'Store date', 'Offer', 'Revision', 'Start', 'End'],
  ['trip-02daa83c', 'trip-1a534cfe'].flatMap(id => trips.get(id).terms.map(t =>
    [id, trips.get(id).purchasedAt.slice(0, 10), t.id, t.revision, t.startsOn, t.endsOn])));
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
    photos.photos.length + ' public product photos and ' + photos.stores.length + ' retailer images against independent file hashes.', '',
  '## SHA-256 of inputs', '', 'Text files use UTF-8 with LF line endings. Photo digests cover the exact JPEG bytes.', '');
const files = ['data/catalog.json', 'data/history.json', 'data/captures.json', 'evidence/data/photos.json'];
table(['File', 'SHA-256'], files.map(file => [file,
  digest(readFileSync(path.join(root, file), 'utf8').replace(/\r\n/g, '\n'))]));
report.push('USDA observation subset (compact JSON, stored key order): `' + digest(JSON.stringify(observations)) + '`.', '');
report.push('## Daily counts', '', 'Each cell lists the calendar day and the number of included records across all sources. Omitted days have zero records.', '');
table(['Month', 'Day × records'], [...monthly].map(([key, m]) => [key,
  [...m.days].sort().map(day => day.slice(8) + ' × ' + allDays.get(day)).join(', ')]));
process.stdout.write(report.join('\n'));
