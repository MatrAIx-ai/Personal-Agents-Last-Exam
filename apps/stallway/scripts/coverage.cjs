'use strict';
// Counts the delivered records by kind, month and origin, and writes COVERAGE.md. With --check it only compares.
// Every date is the time the record itself carries, taken in America/Chicago; nothing is read from file dates.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), {localDate} = require('../src/util.cjs'), {shop} = require('../tests/harness.cjs');
const root = path.resolve(__dirname, '..'), read = f => JSON.parse(fs.readFileSync(path.join(root, f), 'utf8')), sha = f => crypto.createHash('sha256').update(fs.readFileSync(path.join(root, f))).digest('hex');
const FILES = ['fixtures/minimal.json', 'fixtures/schedules/late-2026.json', 'data/catalog/products.json', 'data/catalog/stores.json', 'data/catalog/reviews.json', 'data/sources/abo/products.json', 'data/sources/abo/pictures.json', 'data/sources/amazon-2023/prices.json'];
const seed = read(FILES[0]), rows = read(FILES[1]), schedule = Array.isArray(rows) ? rows : rows.events, products = read(FILES[2]), reviews = read(FILES[4]), pictures = read(FILES[6]), sources = read(FILES[5]), clock = read('fixtures/clock.json').initial_time;
const s = shop(); for (const e of schedule) s.apply(e); const end = s.data;
const KINDS = [['Orders', 'orders[].placed_at', d => d.orders.map(x => x.placed_at)], ['Parcel scans', 'orders[].parcels[].scans[].at', d => d.orders.flatMap(x => x.parcels.flatMap(p => p.scans.map(y => y.at)))], ['Returns', 'returns[].requested_at', d => d.returns.map(x => x.requested_at)], ['Problem reports', 'claims[].opened_at', d => d.claims.map(x => x.opened_at)], ['Refunds', 'refunds[].at', d => d.refunds.map(x => x.at)], ['Credit entries', 'credits[].at', d => d.credits.map(x => x.at)], ['Notices', 'notices[].at', d => d.notices.map(x => x.at)], ['Saved items', 'saved[].saved_at', d => d.saved.map(x => x.saved_at)], ['Store sales', 'sales[].starts_at', d => d.sales.map(x => x.starts_at)], ['Codes sent', 'codes[].issued_at', d => d.codes.map(x => x.issued_at)]];
const months = []; for (let y = 2025; y <= 2026; y++) for (let m = 1; m <= 12; m++) months.push(y + '-' + String(m).padStart(2, '0'));
const day = at => at.length === 10 ? at : localDate(at), all = KINDS.map(([name, field, get]) => ({name, field, days: get(end).map(day), before: get(seed).length})); all.push({name: 'Reviews', field: 'reviews.json [].date', days: reviews.map(r => r.date), before: reviews.length});
const inside = d => d >= '2025-01-01' && d <= '2026-12-31', per = (days, m) => days.filter(d => d.startsWith(m)).length, distinct = days => new Set(days.filter(inside)).size, account = all.slice(0, -1).flatMap(k => k.days).filter(inside), dates = [...new Set(account)].sort();
let gap = ['', '', 0]; for (let i = 1; i < dates.length; i++) { const n = Math.round((Date.parse(dates[i]) - Date.parse(dates[i - 1])) / 86400000) - 1; if (n > gap[2]) gap = [dates[i - 1], dates[i], n]; }
const outside = all.map(k => [k.name, k.days.filter(d => !inside(d)).length]).filter(x => x[1]), line = c => '| ' + c.join(' | ') + ' |', count = (list, f) => list.reduce((n, x) => n + f(x), 0);
const asked = Object.values(read(FILES[7])), basis = b => count(asked, x => x.prices.filter(y => y.basis === b).length), rated = asked.filter(x => x.rating).length;
const picked = new Set(sources.flatMap(p => p.rows.map(r => r.item_id)));
const text = `# What the dataset covers

Written by \`node scripts/coverage.cjs\`; \`--check\` compares this file with the data. Dates are counted in **America/Chicago** from the time each record carries. The window is 2025-01-01 to 2026-12-31.

- **Before the clock** (${day(clock)}): the records of the seed, \`fixtures/minimal.json\`.
- **After the clock**: the ${schedule.length} events of \`fixtures/schedules/late-2026.json\`, ${day(schedule[0].at)} to ${day(schedule.at(-1).at)}. The counts below are read from the App's state after all of them were applied, so they are records and not a list of dates. Until its event is applied, a later record cannot be read.
- The account has something on **${dates.length} different days**, from ${dates[0]} to ${dates.at(-1)}. The longest time without anything is ${gap[2]} days (${gap[0]} to ${gap[1]}).

## By kind

${line(['Record', 'Date field', 'In the seed', 'With the events', 'Different days', 'First', 'Last'])}
${line(Array(7).fill('---'))}
${all.map(k => line([k.name, '`' + k.field + '`', k.before, k.days.length, distinct(k.days), k.days.slice().sort()[0], k.days.slice().sort().at(-1)])).join('\n')}

${outside.length ? 'Outside the window: ' + outside.map(([n, c]) => c + ' of ' + n.toLowerCase()).join(', ') + '. They are kept and not counted as coverage.' : 'No record is outside the window.'}

## By month

${line(['Month', ...all.map(k => k.name)])}
${line(Array(all.length + 1).fill('---'))}
${months.map(m => line([m, ...all.map(k => per(k.days, m))])).join('\n')}

Months with no order: ${months.filter(m => !per(all[0].days, m)).join(', ') || 'none'}. Returns, problem reports and codes are rare in one household and have empty months; that is not filled up.

## Real and synthetic

${line(['Part', 'Records', 'Origin'])}
${line(Array(3).fill('---'))}
${line(['Products: title, brand, color, size, material, measurements, description', products.length + ' products from ' + picked.size + ' source listings', 'Real, shortened: Amazon Berkeley Objects, CC BY 4.0'])}
${line(['Product pictures', pictures.length, 'Real, made smaller: same source'])}
${line(['Prices, the product\'s own', basis('own'), 'Real: the price of that product in Amazon Reviews 2023'])}
${line(['Prices, of a similar product', basis('similar'), 'Real, but asked for a like product and not for this one: same source; each names the product it comes from'])}
${line(['Ratings: average and number', rated + ' products', 'Real: same source. The other ' + (products.length - rated) + ' products show the average of their written reviews, or none'])}
${line(['Stock, sales and price changes over time', count(products, p => p.variants.length) + ' variants', 'Synthetic'])}
${line(['Stores and their terms', read(FILES[3]).length, 'Synthetic, written one by one'])}
${line(['Written reviews', reviews.length, 'Synthetic: no real review text is used'])}
${line(['Orders, parcels, returns, reports, refunds, credit, notices, sales, codes, saved items', count(all.slice(0, -1), k => k.days.length), 'Synthetic: replayed through the App\'s own tools and events'])}

The source listings carry no date and the prices and ratings are of 2023, so no real record is counted in a month above. Everything in the monthly table is synthetic.

## Known gaps

- The catalog is one state of the products. A product does not appear or disappear over the two years; its price and stock do change (${seed.offers.length} variants differ from the catalog at the clock).
- A person who shops at 24 stores in this way is invented. No public source shows a private shopping history, so none was used.
- December 2026 ${end.orders.length > seed.orders.length ? '' : 'has no new orders: an order is something the buyer does, so the schedule brings only what stores and carriers do (parcels, answers, refunds, sales, codes and messages).'}

## Can it be read?

\`npm run test\` applies the whole schedule and reads every order back. \`tests/mcp.integration.cjs\` does the same on the runtime over MCP. By hand, for example: \`stallway.orders.list {"placed_from":"2025-03-01","placed_to":"2025-03-31"}\` returns the ${per(all[0].days, '2025-03')} orders of March 2025.

## Files

${line(['File', 'SHA-256'])}
${line(Array(2).fill('---'))}
${FILES.map(f => line(['`' + f + '`', '`' + sha(f) + '`'])).join('\n')}
`;
const file = path.join(root, 'COVERAGE.md');
if (process.argv.includes('--check')) { if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== text) { console.error('COVERAGE.md does not match the data. Run node scripts/coverage.cjs.'); process.exitCode = 1; } else console.log('COVERAGE.md matches the data.'); }
else { fs.writeFileSync(file, text); console.log(dates.length + ' days, ' + account.length + ' dated records'); }
