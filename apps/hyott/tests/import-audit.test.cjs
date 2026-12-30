'use strict';
// Import audit: what the importer made bookable must read as a real rate plan with its own price, every
// room name must read as a room, every fee must stand next to its own amount, hotel names must be unique
// and free of reference brand names. The figures are re-read from the crawl lines shipped in
// dataset/source-lines.json.gz (the raw crawl stays with the data owner). Review points #1 to #3, #6, #7, #8.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), zlib = require('node:zlib');
const { fixture } = require('./harness.cjs');
const D = require('../src/dataset.cjs');
const S = require('../scripts/importer/strict.cjs');

const T = name => 'hyott.' + name;
const recs = D.load().records;
const shipped = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(__dirname, '../dataset/source-lines.json.gz'))).toString('utf8'));
const linesOf = r => r.provenance.source_lines.map(n => (shipped.files[r.provenance.source_file] || {})[n]).filter(t => typeof t === 'string');
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const money = v => [String(v), Number(v).toLocaleString('en-US'), Number(v).toFixed(2)].map(esc).join('|');

// Fragments of crawl notes that must never appear in a plan or room name.
const NOTE_FRAGMENT = /\(([a-z]{4,6}\d?|m\d{4})\)|\bpts\b|\bCat\s*\d|\bRates\b|\bList\b|ladder|Notice|\$|^[^A-Za-z0-9]|\d{1,3},\d{3}|^\d+\s*\+|\bsame\b|dialog|discrepanc|\bcash\b/i;
// "Parking" only as part of a package name ("PARKING PACKAGE", "SELF PARKING PKG", "Parking Included").
const PARKING_NOTE = /\bparking\b(?![\s-]+(?:package|pkg|included|incl))/i;

test('audit: every bookable plan name reads as a rate plan (no note fragments)', () => {
  const names = new Set();
  for (const r of recs) { for (const p of r.rates) names.add(p.plan); for (const l of r.ladder) names.add(l.plan); }
  assert.ok(names.size > 100);
  const bad = [...names].filter(n => NOTE_FRAGMENT.test(n) || (PARKING_NOTE.test(n) && !/\b(?:stay|package|pkg)\b/i.test(n)) || S.canonPlan(n) !== n || /^(?:members?\s+)?save$/i.test(n));
  assert.deepEqual(bad, []);
});

test('audit: every room name reads as a room, otherwise "Standard room"', () => {
  const bad = [];
  for (const r of recs) for (const n of [r.base_room, ...r.rooms.map(x => x.name)]) if (n != null && (NOTE_FRAGMENT.test(n) || PARKING_NOTE.test(n) || S.cleanRoom(n) !== n)) bad.push(`${r.record_id}: ${n}`);
  assert.deepEqual(bad, []);
  const f = fixture();
  const q = f.call(T('hotels.quote'), { property_id: 'hyott-house-san-jose-silicon-valley', check_in: '2027-03-20' });
  assert.ok(q.options.filter(o => o.payment === 'cash').every(o => o.room === 'Accessible 1 King Bathtub (No Sofabed)'));
  const noRoom = recs.find(r => r.status === 'bookable' && r.rates.length && !r.base_room && !r.rooms.length);
  const q2 = f.call(T('hotels.quote'), { property_id: noRoom.property_id, check_in: noRoom.stay_date, city: noRoom.city_id });
  if (q2.status === 'ok') assert.ok(q2.options.filter(o => o.payment === 'cash').every(o => o.room === 'Standard room'));
});

test('audit: every bookable plan label and price are on the record\'s shipped source lines', () => {
  let n = 0;
  const bad = [];
  for (const r of recs) {
    const text = linesOf(r).join('\n').replace(/\*+/g, '');
    for (const p of r.rates) {
      n++;
      // The plan label as written on the line (brand words mapped as the importer maps them).
      const norm = text.toLowerCase().replace(/world of hyatt/g, 'hyott rewards').replace(/miraval/g, 'hyott wellness').replace(/mr & mrs smith/g, 'hyott partner collection').replace(/hyatt/g, 'hyott');
      // Legacy layouts are positional columns ("$139 / $125 / 12,000"): their plan comes from the column header.
      if (r.provenance.parser === 'generic' && !p.label.toLowerCase().replace(/\*+/g, '').split('/').every(part => norm.includes(part.trim()))) bad.push(`${r.record_id}: label ${p.label}`);
      if (!new RegExp(`(?:\\$|\\/|\\b(?:MAP|AP|MR|SR|MSM)\\s?)(?:${money(p.price)})(?![\\d])`).test(text)) bad.push(`${r.record_id}: price ${p.price} not in its lines`);
    }
  }
  assert.ok(n > 15000);
  assert.deepEqual(bad.slice(0, 20), []);
});

test('audit: no bookable lowest rate far below the same record\'s list or Member Rate figure', () => {
  const bad = [];
  for (const r of recs) {
    if (r.status !== 'bookable' || !r.rates.length) continue;
    const low = r.rates.reduce((a, b) => (b.price < a.price ? b : a));
    const ref = Math.max(r.list_rate || 0, r.member_rate || 0);
    if (!ref) continue;
    const share = low.price / ref;
    // Below 70% only a discount plan named on the source line; below 60% nothing.
    if (share < S.MIN_SHARE_DISCOUNT || (share < S.MIN_SHARE && !S.DISCOUNT.test(low.plan))) bad.push(`${r.record_id}: ${low.plan} $${low.price} vs $${ref}`);
  }
  assert.deepEqual(bad, []);
  assert.equal(S.MIN_SHARE, 0.7);
});

test('review #1 examples: crawl notes are never sold as rates', () => {
  const f = fixture();
  const sj = f.call(T('hotels.search'), { city: 'San Jose', check_in: '2027-03-20', sort: 'price_asc' });
  assert.ok(sj.results.every(x => x.lowest_rate == null || x.lowest_rate >= 100), 'no $21 "Save" rate');
  const q = f.call(T('hotels.quote'), { property_id: 'hyott-house-san-jose-silicon-valley', check_in: '2027-03-20' });
  assert.deepEqual(q.options.filter(o => o.payment === 'cash').map(o => [o.rate_plan, o.room_total_cents]), [['Member Rate', 18800], ['Standard Rate', 20900], ['Double Points for Members', 23000]]);
  assert.ok(q.recorded_notes.some(x => x.text === 'Save $21' && x.bookable === false));
  assert.equal(f.call(T('reservations.create'), { property_id: 'hyott-house-san-jose-silicon-valley', check_in: '2027-03-20', payment: 'cash', rate_plan: 'Save', card: { brand: 'Visa', last4: '4242' } }).status, 'rate_not_offered');
  const col = f.call(T('hotels.quote'), { property_id: 'hyott-place-columbus-worthington', check_in: '2027-03-17' });
  assert.deepEqual(col.options.filter(o => o.payment === 'cash').map(o => o.rate_plan), ['Member Advance Purchase', 'Advance Purchase', 'Member Rate', 'Standard Rate']);
  assert.ok(!col.options.some(o => /Notice|authorization/i.test(o.rate_plan)));
  const sf = f.call(T('hotels.quote'), { property_id: 'hyott-grand-san-francisco', check_in: '2027-01-27', city: 'san-jose' });
  // "10,000 + $191" is Points + Cash, never a $191 cash rate.
  assert.ok(!sf.options.some(o => o.payment === 'cash'));
  assert.deepEqual(sf.options.filter(o => o.payment === 'points_cash').map(o => [o.total_points, o.room_total_cents]), [[10000, 19100]]);
  for (const date of ['2026-12-23', '2027-01-13', '2027-01-27']) {
    const vb = D.recordForProperty('hyott-house-virginia-beach-oceanfront', date, 'norfolk');
    assert.ok(!vb.rates.some(p => /parking/i.test(p.plan) || p.price === 30), date);
    assert.ok(vb.notes.some(x => /parking (?:noted )?\$30/i.test(x.text)), date);
  }
});

test('review #2: a fee only where the line states it with its own amount; Charleston Airport 2027-01-27', () => {
  for (const r of recs) {
    if (!r.fee_per_night) continue;
    const found = linesOf(r).map(t => S.parseFee(t)).filter(Boolean);
    assert.ok(found.some(x => x.feePerNight === r.fee_per_night && x.feeLabel === r.fee_label), `${r.record_id}: ${r.fee_label} $${r.fee_per_night}`);
  }
  assert.equal(S.parseFee('No resort fee, no parking. List $118.'), null);
  assert.equal(S.parseFee('no resort fee; Standard $139, destination fee? none; list $118'), null);
  assert.deepEqual(S.parseFee('MSM $113 ($113 + $5 destination fee = list $118)'), { feePerNight: 5, feeLabel: 'Destination fee' });
  const f = fixture();
  const q = f.call(T('hotels.quote'), { property_id: 'hyott-place-charleston-airport-convention-center', check_in: '2027-01-27', payment: 'cash', rate_plan: 'Standard Rate' }).quote;
  assert.deepEqual([q.room_total_cents, q.fees_total_cents, q.total_cash_cents, q.fee_label], [13900, 500, 14400, 'Destination fee']);
});

test('review #7: prepaid and advance purchase plans are non-refundable unless the line says otherwise', () => {
  let n = 0;
  for (const r of recs) for (const p of r.rates) if (S.isPrepaid(p.plan)) { n++; assert.equal(p.prepaid, true, `${r.record_id}: ${p.plan}`); }
  assert.ok(n > 5000);
  const f = fixture();
  const rec = recs.find(r => r.status === 'bookable' && r.stay_date >= '2027-01-13' && r.rates.some(p => p.plan === 'Book Now and Save 15 Percent'));
  const q = f.call(T('hotels.quote'), { property_id: rec.property_id, check_in: rec.stay_date, city: rec.city_id, payment: 'cash', rate_plan: 'Book Now and Save 15 Percent' }).quote;
  assert.equal(q.prepaid, true);
  assert.equal(q.cancellation.refundable, false);
});

test('review #8: a quote without a city uses the record with a cash rate (Prospect Berkshires, 2027-01-30)', () => {
  const f = fixture();
  const a = f.call(T('hotels.quote'), { property_id: 'prospect-berkshires', check_in: '2027-01-30' });
  const b = f.call(T('hotels.quote'), { property_id: 'prospect-berkshires', check_in: '2027-01-30', city: 'hartford' });
  assert.deepEqual(a.options.map(o => [o.rate_plan, o.total_cash_cents, o.total_points]), b.options.map(o => [o.rate_plan, o.total_cash_cents, o.total_points]));
  // The line says the shop rate "Includes fees before taxes": the $33.51 resort fee is not added again.
  assert.deepEqual(a.options.find(o => o.payment === 'cash') && [a.options.find(o => o.payment === 'cash').total_cash_cents, a.options.find(o => o.payment === 'cash').fee_included_in_rate], [52900, true]);
  // No property-night anywhere falls back to a record without cash while another city's record has it.
  const byKey = new Map();
  for (const r of recs) { const k = `${r.property_id}|${r.stay_date}`; byKey.set(k, [...(byKey.get(k) || []), r]); }
  for (const [k, g] of byKey) {
    if (g.length < 2 || !g.some(r => r.status === 'bookable' && r.rates.length)) continue;
    const [pid, date] = k.split('|');
    const pick = D.recordForProperty(pid, date);
    assert.ok(pick.status === 'bookable' && pick.rates.length, k);
  }
});

test('review #6: hotel names are unique, readable and carry no reference brand name', () => {
  const props = D.load().hotels.properties;
  const seen = new Map();
  for (const p of props) { const k = p.name.toLowerCase(); assert.ok(!seen.has(k), `duplicate name ${p.name}: ${seen.get(k)} and ${p.property_id}`); seen.set(k, p.property_id); }
  // "Hyott Caption" is the plan's own mapped tier name for Caption by Hyatt.
  const BRAND = /Hyatt|Andaz|Thompson|Alila|Miraval|JdV|Unbound Collection|Destination by|Mr & Mrs|Smith\b|Bunkhouse|Under Canvas|UrCove|Zoetry|Ziva|Zilara|World of/i;
  for (const p of props) {
    assert.doesNotMatch(p.name, BRAND, p.property_id);
    // One-word names are real ("Camptown", "Tourists"); a bare type word is not a name.
    assert.ok(!/^(?:Hotel|The Hotel|Hyott|Resort|Inn|Lodge|House|Place)$/i.test(p.name), `${p.property_id}: "${p.name}"`);
    assert.match(p.name, /^[A-Za-z0-9"']/, p.property_id);
    assert.doesNotMatch(p.name, /[-,(:;]\s*$|\s-\s*$/, p.property_id);
  }
  const savannah = props.filter(p => p.cities.includes('savannah') && p.tier === 'Hyott Lifestyle').map(p => p.name).sort();
  assert.deepEqual(savannah, ['Hyott Lifestyle Savannah Ellis Square', 'Hyott Lifestyle Savannah Riverfront']);
  const dc = props.filter(p => /^Hyott (?:Crown|Lifestyle) Washington/.test(p.name)).map(p => p.name).sort();
  assert.deepEqual(dc, ['Hyott Crown Washington DC', 'Hyott Lifestyle Washington DC']);
  assert.ok(props.some(p => p.name === 'Hotel 1000' && p.cities.includes('seattle')));
  assert.ok(!props.some(p => /Palm Springs - /.test(p.name)));
});

test('notes are kept with their source line and never bookable', () => {
  let n = 0;
  for (const r of recs) for (const x of r.notes) {
    n++;
    assert.equal(x.bookable, false);
    if (x.line != null) assert.ok(r.provenance.source_lines.includes(x.line), r.record_id);
  }
  assert.ok(n > 5000);
});
