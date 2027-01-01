'use strict';
// Coverage of the evaluation dataset, counted over the records the public runtime actually
// holds after env.load_seed, not over the files: each renter seed is loaded through a real
// Infra MCP connection with its binding and clock, read back with env.snapshot, and counted.
//
//   node scripts/coverage.cjs            (from apps/lintel, inside a public PALE checkout)
//   node scripts/coverage.cjs --write    also write evidence/data/coverage.json and coverage.md
//
// Dates are counted in each account's own time zone. The window is 2025-01-01 to 2026-12-31; records dated
// after it are counted apart. Listings are
// also counted by provenance (real, mixed, filled) from evidence/data/labels.json.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const app = path.resolve(__dirname, '..');
let runtime = process.env.PALE_RUNTIME_ROOT;
if (!runtime) {
  let root = app;
  while (!fs.existsSync(path.join(root, 'runtime/launch.cjs'))) {
    const parent = path.dirname(root);
    if (parent === root) throw new Error('Run this in the public PALE checkout, or set PALE_RUNTIME_ROOT to its runtime directory.');
    root = parent;
  }
  runtime = path.join(root, 'runtime');
}
const { prepare } = require(path.join(path.resolve(runtime), 'prepare.cjs'));
const { Client } = require(path.join(path.resolve(runtime), 'client.cjs'));

const WINDOW = ['2025-01-01', '2026-12-31'];
const DATE_FIELD = {
  landlords: null, agents: null, buildings: null, lease_templates: null,
  listings: 'listed_at', slots: 'start', tours: 'confirmed_at', applications: 'created_at', ledger: 'at', leases: 'start_date',
  renewals: 'issued_at', terms_requests: 'created_at', offers: 'issued_at', notices: 'confirmed_at', saved_searches: 'created_at', favorites: 'saved_at', messages: 'sent_at',
  notifications: 'created_at',
};
const PUBLIC = new Set(['landlords', 'agents', 'buildings', 'listings', 'slots']);
const dayIn = timeZone => {
  const format = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' });
  return value => (/^\d{4}-\d{2}-\d{2}$/.test(value) ? value : format.format(new Date(value)));
};
const months = () => {
  const out = [];
  for (let y = 2025; y <= 2026; y++) for (let m = 1; m <= 12; m++) out.push(y + '-' + String(m).padStart(2, '0'));
  return out;
};

async function main() {
  const dir = path.join(app, 'fixtures/evaluation');
  const clocks = JSON.parse(fs.readFileSync(path.join(dir, 'clocks.json'), 'utf8'));
  const binding = JSON.parse(fs.readFileSync(path.join(dir, 'binding.json'), 'utf8'));
  const labels = JSON.parse(fs.readFileSync(path.join(app, 'evidence/data/labels.json'), 'utf8'));
  const prepared = prepare(app);
  const infra = new Client(prepared.app, 'infra', 'coverage', path.join(prepared.root, 'state'), 'lintel-coverage', { registry: prepared.registry });
  const hash = crypto.createHash('sha256');
  const types = Object.fromEntries(Object.keys(DATE_FIELD).map(k => [k, { records: 0, by_month: {}, before: 0, after: 0, dates: new Set() }]));
  const provenance = {};           // distinct listings by month and label
  const seenListings = new Map(), realDates = new Set();
  const accounts = [];
  try {
    await infra.initialize();
    for (const [file, { initial_time }] of Object.entries(clocks)) {
      const text = fs.readFileSync(path.join(dir, file), 'utf8');
      hash.update(file + '\n' + text);
      const data = JSON.parse(text);
      let snap = await infra.call('env.snapshot');
      const loaded = await infra.call('env.load_seed', { expected_version: snap.version, data, binding, virtual_now: initial_time });
      if (loaded.status !== 'ready') throw new Error(file + ': env.load_seed returned ' + JSON.stringify(loaded));
      snap = await infra.call('env.snapshot');
      const held = snap.snapshot.data;
      if (JSON.stringify(held) !== JSON.stringify(data)) throw new Error(file + ': the runtime holds different data from the seed');
      if (snap.snapshot.virtual_now !== initial_time) throw new Error(file + ': the clock is ' + snap.snapshot.virtual_now + ', not ' + initial_time);
      const dayOf = dayIn(held.timezone);
      let count = 0;
      for (const [name, field] of Object.entries(DATE_FIELD)) {
        const t = types[name];
        for (const record of held[name]) {
          count++;
          t.records++;
          if (!field) continue;
          const day = dayOf(record[field]);
          t.dates.add(day);
          if (day < WINDOW[0]) t.before++;
          else if (day > WINDOW[1]) t.after++;
          else t.by_month[day.slice(0, 7)] = (t.by_month[day.slice(0, 7)] || 0) + 1;
          if (name === 'listings' && !seenListings.has(record.id)) {
            const label = labels[record.id];
            if (!label) throw new Error(file + ': listing ' + record.id + ' has no provenance label');
            seenListings.set(record.id, label.label);
            if (record.listed_date_published && label.label !== 'filled') realDates.add(day);
            const m = day < WINDOW[0] ? 'before' : day.slice(0, 7);
            provenance[m] = provenance[m] || { real: 0, mixed: 0, filled: 0, synthetic: 0 };
            provenance[m][label.label]++;
          }
        }
      }
      if (count !== loaded.loaded) throw new Error(file + ': counted ' + count + ' records, the runtime reports ' + loaded.loaded);
      accounts.push({ seed: 'fixtures/evaluation/' + file, account_id: data.account_id, clock: initial_time, records: loaded.loaded, bytes: Buffer.byteLength(text) });
    }
  } finally {
    await infra.close();
    prepared.cleanup();
  }

  const all = months();
  const report = {
    counting_time_zone: 'the time zone of each account', window: WINDOW, loaded_through: 'env.load_seed on the public runtime, read back with env.snapshot',
    dataset_sha256: hash.digest('hex'), accounts: accounts.length, records: accounts.reduce((s, a) => s + a.records, 0),
    distinct_listings: seenListings.size, distinct_published_posting_dates: realDates.size,
    clocks: [...new Set(accounts.map(a => a.clock))],
    types: Object.fromEntries(Object.entries(types).map(([name, t]) => {
      const dates = [...t.dates].sort();
      return [name, {
        kind: PUBLIC.has(name) ? 'public' : 'private', date_field: DATE_FIELD[name], records: t.records,
        ...(DATE_FIELD[name] ? {
          earliest: dates[0] || null, latest: dates.at(-1) || null, distinct_dates: dates.length,
          in_window: all.reduce((s, m) => s + (t.by_month[m] || 0), 0), before_window: t.before, after_window: t.after,
          months_without_records: all.filter(m => !t.by_month[m]), by_month: Object.fromEntries(all.map(m => [m, t.by_month[m] || 0])),
        } : { note: 'Not dated.' }),
      }];
    })),
    listings_by_provenance: Object.fromEntries(['before', ...all].filter(m => provenance[m]).map(m => [m, provenance[m]])),
    per_account: accounts,
  };

  const dated = Object.entries(report.types).filter(([, t]) => t.date_field);
  const p = report.listings_by_provenance;
  const total = Object.values(p).reduce((s, x) => ({ real: s.real + x.real, mixed: s.mixed + x.mixed, filled: s.filled + x.filled }), { real: 0, mixed: 0, filled: 0 });
  const md = [
    '# Coverage of the evaluation dataset', '',
    'Generated by `node scripts/coverage.cjs --write`. Every renter seed in `fixtures/evaluation/` was loaded through `env.load_seed` on the public runtime with its binding and clock, read back with `env.snapshot`, and counted there. Counting time zone: the one of each account. Window: ' + WINDOW.join(' to ') + '.', '',
    '- Accounts: ' + report.accounts + ' (ten per city, four in Austin); records loaded: ' + report.records.toLocaleString('en-US') + ' (the runtime\'s own `loaded` count, matched record by record).',
    '- Clock: ' + report.clocks.join(', ') + '. Chicago, Austin and Philadelphia: the day after their first pages were saved, with homes from the pages saved on 22 December included when they were posted before the clock. The other eight cities: the day their pages were saved.',
    '- Distinct listings across the accounts: ' + report.distinct_listings.toLocaleString('en-US') + ' (' + total.real + ' real, ' + total.mixed + ' mixed, ' + total.filled + ' filled). The accounts of a city share its catalog and market history (the renters in `scripts/renters.cjs` carry five filled listings a month, the first four stories twelve), so the per-type counts below count a listing once per account that holds it.',
    '- Dataset SHA-256 (seed file names and bytes, in clocks.json order): `' + report.dataset_sha256 + '`.', '',
    '| Record type | Kind | Date field | Records | Earliest | Latest | Distinct dates | In window | Before | After | Months without records |',
    '| --- | --- | --- | ---: | --- | --- | ---: | ---: | ---: | ---: | --- |',
    ...Object.entries(report.types).map(([name, t]) => t.date_field
      ? `| ${name} | ${t.kind} | ${t.date_field} | ${t.records} | ${t.earliest} | ${t.latest} | ${t.distinct_dates} | ${t.in_window} | ${t.before_window} | ${t.after_window} | ${t.months_without_records.join(', ') || 'none'} |`
      : `| ${name} | ${t.kind} | none | ${t.records} | | | | | | | not dated |`),
    '', '## Distinct listings by month listed and provenance', '',
    '`real` and `mixed` listings are the saved Zillow Rentals pages (mixed: some fields filled, named in the labels); `filled` listings are earlier months of the market, made from a real listing with its rent scaled back. Months are the month each listing was listed.', '',
    '| Month | real | mixed | filled | real or mixed share |', '| --- | ---: | ---: | ---: | ---: |',
    ...Object.entries(p).map(([m, x]) => `| ${m} | ${x.real} | ${x.mixed} | ${x.filled} | ${Math.round(100 * (x.real + x.mixed) / (x.real + x.mixed + x.filled))}% |`),
    '', '## Records by month', '',
    '| Month | ' + dated.map(([n]) => n).join(' | ') + ' |', '| --- | ' + dated.map(() => '---:').join(' | ') + ' |',
    ...all.map(m => '| ' + m + ' | ' + dated.map(([, t]) => t.by_month[m]).join(' | ') + ' |'), '',
    'Tour slots run a week past each clock, so those of the eight newer cities fall in the first days of January 2027 and are counted after the window. Every listing in every month comes with tour slots, which is why slots cover all 24 months. Renewals, offers, notices and terms requests are rare: an account has at most one renewal offer, two landlord offers and one notice, and no account has a terms request, so most months have none. There are no agents: the saved pages name none, and Lintel does not invent staff for real buildings. Most pages show no posting date, so the collected listings without one are listed in the 58 days before their city\'s clock (a filled field, named in their labels); the 590 listings from cards that showed a real posting date keep it, on ' + realDates.size + ' different days, which is why some listings date from 2024 to September 2026.', '',
  ].join('\n');
  console.log(md);
  if (process.argv.includes('--write')) {
    fs.mkdirSync(path.join(app, 'evidence/data'), { recursive: true });
    fs.writeFileSync(path.join(app, 'evidence/data/coverage.json'), JSON.stringify(report, null, 2) + '\n');
    fs.writeFileSync(path.join(app, 'evidence/data/coverage.md'), md);
  }
}

main().catch(error => { console.error(error.stack || String(error)); process.exitCode = 1; });
