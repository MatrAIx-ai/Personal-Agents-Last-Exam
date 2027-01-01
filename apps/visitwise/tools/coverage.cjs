#!/usr/bin/env node
'use strict';
// Counts what every Visitwise account holds: by city, by account, by month and by kind of record.
//
//   node tools/coverage.cjs                   writes evidence/coverage/accounts.json and accounts.md
//   node tools/coverage.cjs --check           counts again and requires the same two files
//   node tools/coverage.cjs --only a,b        counts these accounts and prints their cross-checks; writes nothing
//
// Each account (seeds/index.json) is loaded on its own through the real Core: Infra calls env.load_seed over MCP into a
// disposable state directory, with the repository's visitwise.registry.json, seeds/binding.json and contribution/dataset.json
// re-scoped to the account. The numbers are then counted from what an Agent reads over MCP (household.get, account.get,
// appointments.list, fees.list, reviews.mine, notices.list, care_team.get, and providers.get for every clinician of the
// account) and cross-checked against the seed file, Core's own count and seeds/index.json. A mismatch fails the run.
// Every date is the local date of the account's city. Node built-ins only, offline; the output holds no timings or paths.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');

const APP = path.join(__dirname, '..'), REPO = path.join(APP, '..', '..'), OUT = path.join(APP, 'evidence', 'coverage'), REGISTRY = path.join(REPO, 'visitwise.registry.json');
const {Client} = require(path.join(REPO, 'runtime', 'client.cjs'));
const plugin = require('../plugin.cjs');
const readJson = f => JSON.parse(fs.readFileSync(f, 'utf8')), sha256 = b => crypto.createHash('sha256').update(b).digest('hex');
const CLOCK = readJson(path.join(APP, 'data', 'clock.json')).virtual_now, LEAST = 10;      // accounts promised for each city
// Kinds of record, each with the date it is counted under. `records` are what the household did; the App writes the notices.
const KINDS = {visits: 'the day of the visit', fees: 'the day the fee was recorded', reviews: 'the day the review was written', saved: 'the day the clinician was saved',
  plan_changes: 'the day a plan was entered after sign-up', family_changes: 'the day a person was added or removed'};
const NAMES = {visits: 'Visits', fees: 'Fees', reviews: 'Reviews', saved: 'Saved clinicians', plan_changes: 'Plan changes', family_changes: 'Family changes', notices: 'Notices'}, ALL = [...Object.keys(KINDS), 'notices'];

const day = at => at.slice(0, 10), fmt = n => Number(n).toLocaleString('en-US'), ids = list => list.map(x => x.id).sort(), sum = list => list.reduce((a, b) => a + b, 0);
const tally = (list, key) => list.reduce((m, x) => { const k = key(x); m[k] = (m[k] || 0) + 1; return m; }, {});
const sorted = o => Object.fromEntries(Object.entries(o).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
const spread = list => { const s = [...list].sort((a, b) => a - b); return {min: s[0], median: s[Math.floor(s.length / 2)], max: s[s.length - 1]}; };
const monthsFrom = (a, b) => { const out = []; for (let [y, m] = a.split('-').map(Number); ; m === 12 ? (y++, m = 1) : m++) { const k = y + '-' + String(m).padStart(2, '0'); out.push(k); if (k >= b) return out; } };

// The package dataset re-scoped to one account, so that Core's own provenance check runs on every load.
function bundleFor(seed) {
  const dataset = readJson(path.join(APP, 'contribution', 'dataset.json'));
  dataset.dataset_id = 'visitwise-account-' + seed.seed_id;
  dataset.description = 'One invented Visitwise account (seeds/index.json, "' + seed.seed_id + '"), made by tools/users/build.cjs. The clinicians it names are the package catalog\'s.';
  dataset.record_source_ids = ['account-generator'];
  dataset.expected_counts = {records: plugin.records(seed).length, assets: 0};
  return {dataset, catalog: readJson(path.join(APP, 'contribution', 'assets.catalog.json')), blobs: {}};
}

// One account through Core and back through the Agent's tools.
async function countAccount(row, infra, agent, binding, policies) {
  const text = fs.readFileSync(path.join(APP, row.file), 'utf8'), seed = JSON.parse(text), before = await infra.call('env.snapshot');
  const loaded = await infra.call('env.load_seed', {expected_version: before.version, request_id: 'coverage-' + sha256(text).slice(0, 24), data: seed, binding, policies, bundle: bundleFor(seed), virtual_now: seed.virtual_now});
  if (loaded.status !== 'ready') throw Error(row.id + ': env.load_seed: ' + JSON.stringify(loaded).slice(0, 600));
  const stored = (await infra.call('env.snapshot')).snapshot, calls = {};
  const call = async (name, args = {}) => {
    const r = await agent.call('visitwise.' + name, args);
    if (r.status !== 'ok') throw Error(row.id + ': ' + name + ' ' + JSON.stringify(args) + ': ' + JSON.stringify(r).slice(0, 300));
    calls[name] = (calls[name] || 0) + 1;
    return r;
  };
  const home = await call('household.get'), account = (await call('account.get')).account, visits = (await call('appointments.list', {when: 'all'})).appointments;
  const fees = (await call('fees.list')).fees, reviews = (await call('reviews.mine')).reviews, notices = (await call('notices.list')).notices, team = await call('care_team.get');
  const clinicians = [];
  for (const id of [...new Set(visits.map(v => v.provider.id))].sort()) clinicians.push(await call('providers.get', {provider_id: id}));

  // What the Agent sees, as dated rows of each kind. Plans and people carry their own dates in the seed only.
  const people = seed.household.patients, since = seed.account.created_at;
  const dates = {
    visits: visits.map(v => day(v.start)), fees: fees.map(f => day(f.created_at)), reviews: reviews.map(r => day(r.submitted_at)), saved: seed.saved.map(s => day(s.saved_at)),
    plan_changes: people.flatMap(p => p.coverages.filter(c => c.added_at && c.added_at > since).map(c => day(c.added_at))),
    family_changes: people.flatMap(p => [p.added_at, p.archived_at].filter(Boolean).map(day)), notices: notices.map(n => day(n.created_at))
  };
  const checks = [], add = (name, got, want) => checks.push({name, pass: JSON.stringify(got) === JSON.stringify(want), got, want});
  add('Core\'s `loaded` is the number of records in the seed', loaded.loaded, plugin.records(seed).length);
  add('Core\'s stored state is the seed file', sha256(JSON.stringify(stored.data)), sha256(JSON.stringify(seed)));
  add('Core\'s provenance check passes', loaded.quality.automated_pass, true);
  add('the run starts at data/clock.json', [stored.virtual_now, home.today], [CLOCK, new Date(CLOCK).toLocaleDateString('en-CA', {timeZone: home.metro.tz})]);
  add('city and account (household.get, account.get)', [home.seed_id, home.metro.id, account.created_at], [row.id, row.city, since]);
  add('people of the household today (household.get)', ids(home.patients), ids(people.filter(p => !p.archived_at)));
  add('visits by id (appointments.list)', ids(visits), ids(seed.appointments));
  add('visits by status (appointments.list, index)', [sorted(tally(visits, v => v.status)), sorted(row.records.visits_by_status)], Array(2).fill(sorted(tally(seed.appointments, v => v.status))));
  add('visits by month (appointments.list)', sorted(tally(visits, v => v.start.slice(0, 7))), sorted(tally(seed.appointments, v => v.start.slice(0, 7))));
  add('fees by id (fees.list)', fees.map(f => f.id || f.fee_id).sort(), ids(seed.fees));
  add('reviews by id (reviews.mine)', reviews.map(r => r.id || r.review_id).sort(), ids(seed.reviews));
  add('notices by id (notices.list)', ids(notices), ids(seed.notices));
  add('unread notices (notices.list)', notices.filter(n => !n.read_at).length, seed.notices.filter(n => !n.read_at).length);
  add('every clinician of a visit is in the catalog, at the practice of the visit (providers.get)', visits.filter(v => { const c = clinicians.find(x => x.provider.id === v.provider.id); return !c || c.practice.id !== v.practice.id; }).map(v => v.id), []);
  add('every clinician of a visit is in the care team (care_team.get)', [...new Set(visits.filter(v => v.status === 'completed').map(v => v.provider.id))].filter(id => !JSON.stringify(team).includes('"' + id + '"')), []);
  add('past visits are settled and booked visits are ahead of the clock', visits.filter(v => (v.status === 'booked') !== (Date.parse(v.start) > Date.parse(CLOCK)) && !/cancel|resched/.test(v.status)).map(v => v.id), []);
  add('every fee, notice and review of a visit names a visit of the account', [...seed.fees, ...seed.notices, ...seed.reviews].filter(x => x.appointment_id && !seed.appointments.some(a => a.id === x.appointment_id)).map(x => x.id), []);
  add('records by kind (index)', ALL.map(k => row.records[k]), ALL.map(k => dates[k].length));
  add('records in all (index)', row.records.total, sum(Object.keys(KINDS).map(k => dates[k].length)));
  add('size and SHA-256 (index)', [row.bytes, row.sha256], [Buffer.byteLength(text), sha256(text)]);
  return {row, seed, dates, calls, checks, loaded: loaded.loaded, visits: visits.map(v => ({start: day(v.start), status: v.status, clinician: v.provider.id}))};
}

async function countAll(rows) {
  const binding = readJson(path.join(APP, 'seeds', 'binding.json')), policies = readJson(path.join(APP, 'fixtures', 'policies.json')), out = new Map(), queue = [...rows];
  await Promise.all(Array.from({length: Math.min(10, rows.length)}, async (_, n) => {
    const state = fs.mkdtempSync(path.join(os.tmpdir(), 'visitwise-coverage-')), run = 'coverage-' + n, clients = [];
    try {
      const infra = new Client('visitwise', 'infra', run, state, 'visitwise-coverage', {registry: REGISTRY, initialProfile: 'sandbox'}); clients.push(infra); await infra.initialize();
      const agent = new Client('visitwise', 'agent', run, state, 'visitwise-coverage', {registry: REGISTRY}); clients.push(agent); await agent.initialize();
      for (let row; (row = queue.shift());) out.set(row.id, await countAccount(row, infra, agent, binding, policies));
    } finally { await Promise.allSettled(clients.map(c => c.close())); fs.rmSync(state, {recursive: true, force: true}); }
  }));
  return rows.map(r => out.get(r.id));
}

// ---- the report ----------------------------------------------------------------------------------------------------
function report(list, index) {
  const every = list.flatMap(a => ALL.flatMap(k => a.dates[k].map(d => ({city: a.row.city, id: a.row.id, kind: k, month: d.slice(0, 7), day: d})))), own = every.filter(x => x.kind !== 'notices');
  const months = monthsFrom(every.map(x => x.month).sort()[0], every.map(x => x.month).sort().pop()), cities = [...new Set(list.map(a => a.row.city))], cityName = Object.fromEntries(cities.map(c => [c, index.cities[c].name]));
  const kinds = rows => Object.fromEntries(ALL.map(k => [k, rows.filter(x => x.kind === k).length])), perMonth = rows => { const t = tally(rows, x => x.month); return Object.fromEntries(months.map(m => [m, t[m] || 0])); };
  const visitsOf = a => a.visits.map(v => v.start).sort();
  const accounts = list.map(a => {
    const mine = every.filter(x => x.id === a.row.id), rec = mine.filter(x => x.kind !== 'notices'), v = visitsOf(a);
    return {id: a.row.id, city: a.row.city, signed_up: a.seed.account.registered, people: a.seed.household.patients.length, clinicians: new Set(a.visits.map(x => x.clinician)).size, records: rec.length, by_kind: kinds(mine), first_visit: v[0] ?? null, last_visit: v[v.length - 1] ?? null,
      upcoming: a.visits.filter(x => x.status === 'booked').length, by_month: perMonth(rec), by_month_and_kind: Object.fromEntries(months.map(m => [m, kinds(mine.filter(x => x.month === m))]).filter(([, k]) => sum(Object.values(k)))), core_loaded: a.loaded};
  });
  const byCity = cities.map(c => {
    const rows = every.filter(x => x.city === c), mine = accounts.filter(a => a.city === c);
    return {city: c, accounts: mine.length, not_signed_up: mine.filter(a => !a.signed_up).length, people: sum(mine.map(a => a.people)), records: rows.filter(x => x.kind !== 'notices').length, by_kind: kinds(rows), records_per_account: spread(mine.filter(a => a.signed_up).map(a => a.records)),
      clinicians: new Set(list.filter(a => a.row.city === c).flatMap(a => a.visits.map(v => v.clinician))).size, by_month: perMonth(rows.filter(x => x.kind !== 'notices'))};
  });
  const byMonth = months.map(m => ({month: m, records: own.filter(x => x.month === m).length, by_kind: kinds(every.filter(x => x.month === m)), accounts: new Set(own.filter(x => x.month === m).map(x => x.id)).size}));
  const status = sorted(tally(list.flatMap(a => a.visits), v => v.status)), total = {accounts: list.length, not_signed_up: accounts.filter(a => !a.signed_up).length, people: sum(accounts.map(a => a.people)), clinicians: new Set(list.flatMap(a => a.visits.map(v => v.clinician))).size, records: own.length, by_kind: kinds(every),
    records_per_account: spread(accounts.filter(a => a.signed_up).map(a => a.records)), visits_by_status: status, first_visit: visitsOf({visits: list.flatMap(a => a.visits)})[0], last_visit: visitsOf({visits: list.flatMap(a => a.visits)}).pop(), core_loaded: sum(list.map(a => a.loaded)), bytes: sum(list.map(a => a.row.bytes))};
  // Every table is counted on its own from the same rows; their totals must agree, and every city must have its accounts.
  const checks = [], add = (name, got, want) => checks.push({name, pass: JSON.stringify(got) === JSON.stringify(want), got, want}), one = f => ALL.map(k => sum(f.map(x => x.by_kind[k])));
  add('the totals by city, by account and by month are the same for every kind', [one(byCity), one(accounts), one(byMonth)], Array(3).fill(ALL.map(k => total.by_kind[k])));
  add('the records by city and month, and by account and month, add up to all records', [sum(byCity.map(c => sum(Object.values(c.by_month)))), sum(accounts.map(a => sum(Object.values(a.by_month))))], [own.length, own.length]);
  add('ten cities, each with at least ' + LEAST + ' accounts in use', byCity.filter(c => c.accounts - c.not_signed_up >= LEAST).length, 10);
  add('an account of somebody who has not signed up holds nothing', accounts.filter(a => !a.signed_up && (a.people || a.core_loaded || a.records || a.by_kind.notices)).map(a => a.id), []);
  add('one account to an id, and one id to a person', [new Set(accounts.map(a => a.id)).size, new Set(list.flatMap(a => a.seed.household.patients.map(p => a.row.id + p.id))).size], [list.length, total.people]);
  add('accounts, records, visits and notices of each city (index)', cities.map(c => ['accounts', 'records', 'visits', 'notices'].map(k => index.cities[c][k])), byCity.map(c => [c.accounts, c.records, c.by_kind.visits, c.by_kind.notices]));
  add('the index lists every account file', index.accounts.map(a => a.file).sort(), seedFiles());
  const names = list[0].checks.map(c => c.name), json = {
    schema: 'visitwise.coverage.v3', clock: CLOCK, index: {file: 'seeds/index.json', sha256: sha256(fs.readFileSync(path.join(APP, 'seeds', 'index.json')))}, kinds: {...KINDS, notices: 'the day the App wrote the notice; not counted in `records`'}, total,
    agent_reads: sorted(list.reduce((m, a) => { for (const [k, n] of Object.entries(a.calls)) m[k] = (m[k] || 0) + n; return m; }, {})),
    cross_checks: {for_each_account: names.map(name => ({name, accounts: list.length, passed: list.filter(a => a.checks.find(c => c.name === name).pass).length})), for_all: checks.map(({name, pass}) => ({name, pass}))},
    by_city: byCity, by_month: byMonth, accounts, situations: sorted(Object.fromEntries(Object.entries(index.cases).map(([k, v]) => [k, v.map(x => x.id).sort()])))
  };
  return {json, checks, md: markdown(json, cityName)};
}
const seedFiles = (dir = 'seeds') => fs.readdirSync(path.join(APP, dir), {withFileTypes: true}).flatMap(e => (e.isDirectory() ? seedFiles(dir + '/' + e.name) : ['index.json', 'binding.json'].includes(e.name) ? [] : [dir + '/' + e.name])).sort();

function markdown(j, cityName) {
  const L = [], row = cells => L.push('| ' + cells.join(' | ') + ' |'), head = (cells, left = 1) => { row(cells); row(cells.map((_, i) => (i < left ? ':---' : '---:'))); }, k = j.total.by_kind, months = j.by_month.map(m => m.month), dot = n => (n ? fmt(n) : '.');
  const per = s => s.min + ' / ' + s.median + ' / ' + s.max;
  L.push('# Visitwise accounts: coverage', '', 'Written by `tools/coverage.cjs`; do not edit. Every account was loaded on its own through the real Core and read back with the Agent\'s tools over MCP. Counts by account, month and kind together are in `accounts.json`.', '');
  L.push('- ' + fmt(j.total.accounts) + ' accounts in ' + j.by_city.length + ' cities, ' + fmt(j.total.people) + ' people, ' + fmt(j.total.clinicians) + ' clinicians seen. ' + (j.total.not_signed_up ? fmt(j.total.not_signed_up) + ' of the accounts belong to people who have not signed up yet; those hold nothing. ' : '') + 'The people are invented; the clinicians are the catalog\'s.');
  L.push('- ' + fmt(j.total.records) + ' records: ' + Object.keys(KINDS).map(x => fmt(k[x]) + ' ' + NAMES[x].toLowerCase()).join(', ') + '. Each account in use has ' + per(j.total.records_per_account) + ' (min / median / max). The App\'s ' + fmt(k.notices) + ' notices about them are counted apart.');
  L.push('- Visits from ' + j.total.first_visit + ' to ' + j.total.last_visit + '; the clock starts at ' + j.clock + '. By status: ' + Object.entries(j.total.visits_by_status).map(([s, n]) => fmt(n) + ' ' + s.replace(/_/g, ' ')).join(', ') + '.');
  L.push('- Core loaded ' + fmt(j.total.core_loaded) + ' objects in all (people and their plans, visits, fees, reviews, notices and saved clinicians); the files are ' + fmt(j.total.bytes) + ' bytes.', '');
  L.push('A record is counted under ' + Object.entries(KINDS).map(([x, w]) => NAMES[x].toLowerCase() + ': ' + w).join('; ') + '. Dates are local to the account\'s city.', '');
  L.push('## By city', '');
  head(['City', 'Accounts', 'People', 'Records', ...ALL.map(x => NAMES[x]), 'Records per account', 'Clinicians seen']);
  for (const c of j.by_city) row([cityName[c.city], c.accounts, c.people, fmt(c.records), ...ALL.map(x => dot(c.by_kind[x])), per(c.records_per_account), c.clinicians]);
  row(['**All**', j.total.accounts, j.total.people, fmt(j.total.records), ...ALL.map(x => fmt(k[x])), per(j.total.records_per_account), j.total.clinicians]);
  L.push('', '## By month and kind', '');
  head(['Month', 'Records', ...ALL.map(x => NAMES[x]), 'Accounts with a record']);
  for (const m of j.by_month) row([m.month, fmt(m.records), ...ALL.map(x => dot(m.by_kind[x])), m.accounts]);
  row(['**All**', fmt(j.total.records), ...ALL.map(x => fmt(k[x])), j.total.accounts]);
  L.push('', '## By city and month (records)', '');
  head(['Month', ...j.by_city.map(c => cityName[c.city])]);
  for (const m of months) row([m, ...j.by_city.map(c => dot(c.by_month[m]))]);
  row(['**All**', ...j.by_city.map(c => fmt(c.records))]);
  L.push('', '## By account', '');
  head(['Account', 'City', 'People', 'Clinicians', 'Records', ...ALL.map(x => NAMES[x]), 'First visit', 'Last visit', 'Booked ahead'], 2);
  for (const a of j.accounts) row(['`' + a.id + '`', cityName[a.city], a.people, a.clinicians, a.records, ...ALL.map(x => dot(a.by_kind[x])), ...(a.signed_up ? [a.first_visit, a.last_visit] : ['not signed up', '.']), dot(a.upcoming)]);
  L.push('', '## By account and month (records)', '', 'Columns are the months from ' + months[0] + ' to ' + months[months.length - 1] + '; a dot is a month without a record.', '');
  head(['Account', ...months.map((m, i) => (i === 0 || m.endsWith('-01') ? m : m.slice(5)))]);
  for (const a of j.accounts) row(['`' + a.id + '`', ...months.map(m => dot(a.by_month[m]))]);
  if (Object.keys(j.situations).length) {
    L.push('', '## Situations at the start of a run', '', '`seeds/index.json` says what each means and names the visits and people.', '');
    row(['Situation', 'Accounts', 'Which']); row([':---', '---:', ':---']);
    for (const [name, list] of Object.entries(j.situations)) row(['`' + name + '`', list.length, list.length > 12 ? list.slice(0, 8).map(x => '`' + x + '`').join(', ') + ' and ' + (list.length - 8) + ' more' : list.map(x => '`' + x + '`').join(', ')]);
  }
  L.push('', '## Cross-checks', '', 'For each account:', '', ...j.cross_checks.for_each_account.map(c => '- ' + c.passed + ' of ' + c.accounts + ': ' + c.name), '', 'For all of them:', '', ...j.cross_checks.for_all.map(c => '- ' + (c.pass ? 'pass' : '**FAIL**') + ': ' + c.name));
  L.push('', 'Agent calls: ' + Object.entries(j.agent_reads).map(([n, c]) => '`' + n + '` ' + fmt(c)).join(', ') + '.', '', '## Commands', '', '```sh', 'cd apps/visitwise', 'npm run check:coverage', 'npm run check:accounts', 'npm run check:seeds', '```', '');
  return L.join('\n');
}

async function main() {
  const args = process.argv.slice(2), at = args.indexOf('--only'), only = at >= 0 ? args[at + 1].split(',') : null, index = readJson(path.join(APP, 'seeds', 'index.json'));
  const rows = index.accounts.filter(a => !only || only.includes(a.id)), list = await countAll(rows);
  let failed = 0;
  const tell = (who, checks) => { for (const c of checks) if (!c.pass) { failed++; console.error('FAIL ' + who + ': ' + c.name + '\n  got  ' + JSON.stringify(c.got).slice(0, 300) + '\n  want ' + JSON.stringify(c.want).slice(0, 300)); } };
  for (const a of list) tell(a.row.id, a.checks);
  if (only) { for (const a of list) console.log(a.row.id + ': ' + a.checks.filter(c => c.pass).length + ' of ' + a.checks.length + ' cross-checks pass, Core loaded ' + a.loaded); process.exitCode = failed ? 1 : 0; return; }
  const {json, md, checks} = report(list, index), files = {'accounts.json': JSON.stringify(json, null, 1) + '\n', 'accounts.md': md};
  tell('all accounts', checks);
  const stale = Object.entries(files).filter(([f, text]) => !fs.existsSync(path.join(OUT, f)) || fs.readFileSync(path.join(OUT, f), 'utf8') !== text).map(([f]) => 'evidence/coverage/' + f);
  if (args.includes('--check')) { if (stale.length) console.error('stale: ' + stale.join(', ') + ' (run node tools/coverage.cjs)'); }
  else { fs.mkdirSync(OUT, {recursive: true}); for (const [f, text] of Object.entries(files)) fs.writeFileSync(path.join(OUT, f), text); }
  console.log(JSON.stringify({accounts: list.length, records: json.total.records, notices: json.total.by_kind.notices, core_loaded: json.total.core_loaded, cross_checks: sum(list.map(a => a.checks.length)) + checks.length, failed, ...(args.includes('--check') ? {stale: stale.length} : {wrote: Object.keys(files).length})}));
  process.exitCode = failed || (args.includes('--check') && stale.length) ? 1 : 0;
}

if (require.main === module) main().catch(e => { console.error(e.stack || e.message); process.exit(1); });
module.exports = {bundleFor, countAll, report};
