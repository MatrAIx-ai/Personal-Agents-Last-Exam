'use strict';

// Measures the generator patterns the 2026-12-05 and 2026-12-09 reviews pointed out, on the delivered history.
// Usage: node apps/gatereturn/tests/patterns.cjs [OUT.json]   (prints JSON; writes OUT.json when given)
const fs = require('node:fs');
const {buildHistory} = require('../fixtures/build-history.cjs');

const DESK = -8 * 3600 * 1000;
const hourOf = value => new Date(Date.parse(value) + DESK).getUTCHours();
const count = list => list.reduce((map, key) => map.set(key, (map.get(key) || 0) + 1), new Map());
const top = (map, n = 3) => [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, n);

function measure(data) {
  const filed = data.reports.map(row => row.revisions[0].at);
  const filedHours = count(filed.map(hourOf));
  const evidence = data.intake_evidence;
  const marks = evidence.map(row => row.fields.distinctive_marking).filter(Boolean);
  const contents = evidence.map(row => row.fields.contents_reference).filter(Boolean);
  const addresses = data.accounts.flatMap(row => row.addresses);
  const pickups = data.arrangements.filter(row => row.terms.pickup_window).map(row => row.terms.pickup_window.start);
  const pickupStarts = count(pickups.map(value => { const d = new Date(Date.parse(value) + DESK); return String(d.getUTCHours()).padStart(2, '0') + ':' + String(d.getUTCMinutes()).padStart(2, '0'); }));
  const stamped = [...data.claims.flatMap(row => [row.at, row.decided_at]), ...data.reports.flatMap(row => row.revisions.map(rev => rev.at)),
    ...data.arrangements.map(row => row.at), ...data.notices.map(row => row.at), ...data.receipts.map(row => row.at)].filter(Boolean);
  const phones = data.accounts.map(row => row.profile?.phone).filter(Boolean);
  const descriptions = data.reports.map(row => row.revisions[0].description);
  const firstWords = count(descriptions.map(text => text.split(/\s+/)[0]));
  const benches = descriptions.length && data.reports.map(row => row.revisions[0].location.details || '').filter(text => /Bench between carousels/.test(text));
  return {
    reports: data.reports.length,
    filing_hours: Object.fromEntries([...filedHours.entries()].sort((a, b) => a[0] - b[0])),
    filed_00_to_06: filed.filter(value => hourOf(value) < 6).length,
    filed_08_to_20: filed.filter(value => hourOf(value) >= 8 && hourOf(value) < 20).length,
    distinctive_marking: {rows: marks.length, distinct: new Set(marks).size, most_repeated: top(count(marks), 2)},
    contents_reference: {rows: contents.length, distinct: new Set(contents).size, most_repeated: top(count(contents), 2)},
    address_expiry: {addresses: addresses.length, distinct: new Set(addresses.map(row => row.expires_at)).size, most_common: top(count(addresses.map(row => row.expires_at)), 2)},
    pickup_starts: {pickups: pickups.length, distinct: pickupStarts.size, most_common: top(pickupStarts, 3)},
    timestamps_with_milliseconds: stamped.filter(value => !/:00(\.000)?(Z|[+-]\d{2}:\d{2})$/.test(value)).length,
    timestamps_checked: stamped.length,
    phones: {accounts: data.accounts.length, with_phone: phones.length, fictional_555_01xx: phones.filter(value => /555-01\d\d/.test(value)).length},
    description_first_words: top(firstWords, 6), distinct_descriptions: new Set(descriptions).size,
    carousel_benches: {count: benches.length, non_adjacent: benches.filter(text => { const [a, b] = text.match(/\d+/g).map(Number); return b !== a + 1; }).length}
  };
}

// Photos the pages show for every report (gui/src/ui.js itemPhoto): a photo keyed to a maker ('maker|colour') must
// only appear for that maker. The AirPods Max photos are keyed to Apple.
const BRANDED = {'headphones-sony': 'sony', 'headphones-bose': 'bose', 'headphones-beats': 'beats', 'headphones-sennheiser': 'sennheiser',
  'headphones-gray': 'apple', 'headphones-midnight': 'apple', 'headphones-skyblue': 'apple', 'headphones-silver': 'apple', 'headphones-pastel': 'apple',
  'backpack-kanken-olive': 'fjällräven', 'backpack-kanken-red': 'fjällräven', 'backpack-highsierra': 'high sierra', 'backpack-herschel': 'herschel'};
async function photos(data) {
  // ui.js is a browser ES module with no imports; load its text as a module.
  const source = fs.readFileSync(require.resolve('../gui/src/ui.js'), 'utf8');
  const {itemPhoto} = await import('data:text/javascript,' + encodeURIComponent(source));
  const rows = data.reports.map(report => {
    const item = report.revisions.at(-1).item || {};
    const file = itemPhoto(report.revisions.at(-1).category, item.color || '', item.brand || '').replace(/^.*\/|\.jpg$/g, '');
    return {brand: (item.brand || '').toLowerCase(), color: (item.color || '').toLowerCase(), file};
  });
  const wrong = rows.filter(row => BRANDED[row.file] && !row.brand.includes(BRANDED[row.file].replace('ä', 'a')) && !row.brand.includes(BRANDED[row.file]));
  const used = count(rows.map(row => row.file));
  return {reports: rows.length, distinct_photos: used.size, branded_photo_for_other_maker: wrong.length, examples: wrong.slice(0, 5),
    by_photo: Object.fromEntries([...used.entries()].sort())};
}

if (require.main === module) (async () => {
  const data = buildHistory().data;
  const result = {...measure(data), photos: await photos(data)};
  const text = JSON.stringify(result, null, 1) + '\n';
  if (process.argv[2]) fs.writeFileSync(process.argv[2], text);
  process.stdout.write(text);
})();
module.exports = {measure, photos};
